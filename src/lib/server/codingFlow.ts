import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CodingRound } from "@/db/schema";
import { isUuid } from "@/lib/text";
import type { CodingResult, IntegrityLog } from "@/lib/types";
import { ownedApplication, mergeIntegrity } from "./interviewFlow";
import { logEvent, moveTo, updateApplication } from "./pipeline";
import { getProblem, publicProblem, type PublicProblem } from "./problems";
import { runCode, type Language } from "./runner";

export const MAX_SUBMITS_PER_PROBLEM = 15;
const GRACE_MS = 15_000;

export interface CodingView {
  roundId: string;
  status: CodingRound["status"];
  deadlineAt: number;
  serverNow: number;
  problems: (PublicProblem & { best: { passed: number; total: number } | null; submitsLeft: number })[];
  drafts: Record<string, { language: string; code: string }>;
}

async function loadOwnedRound(userId: string, roundId: string) {
  if (!isUuid(roundId)) return null;
  const round = await db.query.codingRounds.findFirst({ where: eq(schema.codingRounds.id, roundId) });
  if (!round) return null;
  const owned = await ownedApplication(userId, round.applicationId);
  return owned ? { round, ...owned } : null;
}

export async function startCoding(applicationId: string, userId: string) {
  const owned = await ownedApplication(userId, applicationId);
  if (!owned) throw new Error("Application not found.");
  const { app, job } = owned;
  const existing = await db.query.codingRounds.findFirst({ where: eq(schema.codingRounds.applicationId, app.id) });
  if (existing) return existing;
  if (app.stage !== "coding") throw new Error("This application isn't at the coding step.");
  const problems = job.codingProblems.filter((id) => getProblem(id));
  if (!problems.length) throw new Error("This role has no coding problems set up.");
  const now = Date.now();
  try {
    const [round] = await db
      .insert(schema.codingRounds)
      .values({ applicationId: app.id, problems, startedAt: new Date(now), deadlineAt: new Date(now + job.codingMinutes * 60_000) })
      .returning();
    await logEvent(app.id, "coding_started", "You started the coding round.");
    return round!;
  } catch (e) {
    const row = await db.query.codingRounds.findFirst({ where: eq(schema.codingRounds.applicationId, app.id) });
    if (row) return row;
    throw e;
  }
}

export async function codingView(round: CodingRound): Promise<CodingView> {
  const stats = await db
    .select({
      problemId: schema.submissions.problemId,
      best: sql<number>`max(${schema.submissions.passed}::float8 / ${schema.submissions.total})::float8`,
      total: sql<number>`max(${schema.submissions.total})::int`,
      count: sql<number>`count(*)::int`,
    })
    .from(schema.submissions)
    .where(and(eq(schema.submissions.roundId, round.id), eq(schema.submissions.kind, "submit")))
    .groupBy(schema.submissions.problemId);
  return {
    roundId: round.id,
    status: round.status,
    deadlineAt: round.deadlineAt.getTime(),
    serverNow: Date.now(),
    drafts: round.drafts,
    problems: round.problems.map((id) => {
      const p = getProblem(id)!;
      const s = stats.find((x) => x.problemId === id);
      return {
        ...publicProblem(p),
        best: s ? { passed: Math.round(s.best * s.total), total: s.total } : null,
        submitsLeft: MAX_SUBMITS_PER_PROBLEM - (s?.count ?? 0),
      };
    }),
  };
}

export class CodingError extends Error {}

export async function executeCode(userId: string, roundId: string, problemId: string, language: Language, code: string, kind: "run" | "submit"): Promise<CodingResult> {
  const ctx = await loadOwnedRound(userId, roundId);
  if (!ctx) throw new CodingError("Coding round not found.");
  const { round } = ctx;
  if (round.status !== "active") throw new CodingError("This coding round has ended.");
  if (Date.now() > round.deadlineAt.getTime() + GRACE_MS) throw new CodingError("Time is up. Your last submissions were saved.");
  if (!round.problems.includes(problemId)) throw new CodingError("That problem isn't part of this round.");
  const problem = getProblem(problemId)!;

  if (kind === "submit") {
    const [{ n } = { n: 0 }] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.submissions)
      .where(and(eq(schema.submissions.roundId, round.id), eq(schema.submissions.problemId, problemId), eq(schema.submissions.kind, "submit")));
    // Caps how much a candidate can learn about hidden tests by trial and error.
    if (n >= MAX_SUBMITS_PER_PROBLEM) throw new CodingError(`You've used all ${MAX_SUBMITS_PER_PROBLEM} submissions for this problem.`);
  }

  const result = await runCode(problem, language, code, kind);
  await db.insert(schema.submissions).values({ roundId: round.id, problemId, language, code, kind, passed: result.passed, total: result.total, result });
  await saveDraft(userId, roundId, problemId, language, code);
  return result;
}

export async function saveDraft(userId: string, roundId: string, problemId: string, language: string, code: string) {
  const ctx = await loadOwnedRound(userId, roundId);
  if (!ctx || ctx.round.status !== "active" || !ctx.round.problems.includes(problemId)) return;
  const drafts = { ...ctx.round.drafts, [problemId]: { language, code: code.slice(0, 50_000) } };
  await db.update(schema.codingRounds).set({ drafts }).where(eq(schema.codingRounds.id, roundId));
}

export async function recordCodingIntegrity(userId: string, roundId: string, delta: IntegrityLog) {
  const ctx = await loadOwnedRound(userId, roundId);
  if (!ctx || ctx.round.status !== "active") return;
  await db.update(schema.codingRounds).set({ integrity: mergeIntegrity(ctx.round.integrity, delta) }).where(eq(schema.codingRounds.id, roundId));
}

/** Score: average over problems of the best hidden+sample pass rate, out of 100. */
export async function finishCoding(userId: string, roundId: string, reason: "completed" | "expired") {
  const ctx = await loadOwnedRound(userId, roundId);
  if (!ctx) throw new CodingError("Coding round not found.");
  const [claimed] = await db
    .update(schema.codingRounds)
    .set({ status: reason, completedAt: new Date() })
    .where(and(eq(schema.codingRounds.id, roundId), eq(schema.codingRounds.status, "active")))
    .returning();
  if (!claimed) return ctx.round;

  const best = await Promise.all(
    claimed.problems.map(async (pid) => {
      const [s] = await db
        .select()
        .from(schema.submissions)
        .where(and(eq(schema.submissions.roundId, roundId), eq(schema.submissions.problemId, pid), eq(schema.submissions.kind, "submit")))
        .orderBy(desc(sql`${schema.submissions.passed}::float8 / ${schema.submissions.total}`))
        .limit(1);
      return s ? s.passed / s.total : 0;
    }),
  );
  const score = Math.round((best.reduce((a, b) => a + b, 0) / Math.max(1, best.length)) * 100);
  const [final] = await db.update(schema.codingRounds).set({ score }).where(eq(schema.codingRounds.id, roundId)).returning();

  const { app, job } = ctx;
  await updateApplication(app.id, { codingScore: score });
  await logEvent(app.id, "coding_done", reason === "expired" ? "Your coding round time ended. Your submissions were saved." : "You finished the coding round.");
  await logEvent(app.id, "coding_scored", `Coding score ${score}/100 from hidden tests.`, "internal");
  const user = await db.query.users.findFirst({ where: eq(schema.users.id, userId), columns: { name: true, email: true } });
  if (app.stage === "coding" && user) await moveTo({ id: app.id, stage: "coding" }, "review", { ...user, job, applicationId: app.id }, { reason: "finished coding round" });
  return final!;
}

export async function expireCodingIfOverdue(round: CodingRound, userId: string) {
  if (round.status === "active" && Date.now() > round.deadlineAt.getTime() + GRACE_MS) return finishCoding(userId, round.id, "expired");
  return round;
}
