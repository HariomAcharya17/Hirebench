import "server-only";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Interview, Job } from "@/db/schema";
import { isUuid } from "@/lib/text";
import type { IntegrityLog } from "@/lib/types";
import { buildReport, evaluateAnswer, MAX_FOLLOW_UPS, planInterview } from "./interview";
import { logEvent, moveTo, updateApplication } from "./pipeline";

export interface TurnView {
  turnId: string;
  question: string;
  kind: "question" | "follow_up";
  index: number; // planned question number, 0-based
  total: number;
}

export interface InterviewView {
  status: "active" | "completed" | "expired";
  turn: TurnView | null;
  deadlineAt: number;
  serverNow: number;
  history: { question: string; answer: string }[];
  reply?: string;
}

/** Loads an application only if it belongs to the user. */
export async function ownedApplication(userId: string, applicationId: string) {
  if (!isUuid(applicationId)) return null;
  const app = await db.query.applications.findFirst({
    where: and(eq(schema.applications.id, applicationId), eq(schema.applications.userId, userId)),
  });
  if (!app) return null;
  const job = await db.query.jobs.findFirst({ where: eq(schema.jobs.id, app.jobId) });
  return job ? { app, job } : null;
}

export async function viewOf(iv: Interview, reply?: string): Promise<InterviewView> {
  const turns = await db.query.interviewTurns.findMany({ where: eq(schema.interviewTurns.interviewId, iv.id), orderBy: asc(schema.interviewTurns.seq) });
  const open = turns.find((t) => t.answer === null);
  return {
    status: iv.status,
    deadlineAt: iv.deadlineAt.getTime(),
    serverNow: Date.now(),
    history: turns.filter((t) => t.answer !== null).map((t) => ({ question: t.question, answer: t.answer! })),
    turn:
      iv.status === "active" && open
        ? { turnId: open.id, question: open.question, kind: open.kind, index: open.planIndex, total: iv.plan.length }
        : null,
    reply,
  };
}

export async function startInterview(applicationId: string, user: { id: string; name: string; email: string }) {
  const owned = await ownedApplication(user.id, applicationId);
  if (!owned) throw new Error("Application not found.");
  const { app, job } = owned;
  const existing = await db.query.interviews.findFirst({ where: eq(schema.interviews.applicationId, app.id) });
  if (existing) return existing;
  if (app.stage !== "interview") throw new Error("This application isn't at the interview step.");

  const { mode, plan } = await planInterview(job, app.resumeProfile ?? null, app.resumeText);
  const now = Date.now();
  let iv: Interview;
  try {
    [iv] = (await db
      .insert(schema.interviews)
      .values({ applicationId: app.id, mode, plan, startedAt: new Date(now), deadlineAt: new Date(now + job.interviewMinutes * 60_000) })
      .returning()) as [Interview];
  } catch (e) {
    // Started from two tabs at once: use the one that won.
    const row = await db.query.interviews.findFirst({ where: eq(schema.interviews.applicationId, app.id) });
    if (row) return row;
    throw e;
  }
  await db.insert(schema.interviewTurns).values({ interviewId: iv.id, seq: 0, planIndex: 0, kind: "question", question: plan[0]!.question, askedAt: new Date() });
  await logEvent(app.id, "interview_started", "You started the AI interview.");
  await logEvent(app.id, "interview_mode", mode === "ai" ? "Interview planned by AI from the resume and role." : "AI unavailable: interview uses the standard question bank and needs manual scoring.", "internal");
  return iv;
}

async function loadOwnedInterview(userId: string, interviewId: string) {
  if (!isUuid(interviewId)) return null;
  const iv = await db.query.interviews.findFirst({ where: eq(schema.interviews.id, interviewId) });
  if (!iv) return null;
  const owned = await ownedApplication(userId, iv.applicationId);
  return owned ? { iv, ...owned } : null;
}

export async function answerTurn(
  user: { id: string; name: string; email: string },
  interviewId: string,
  turnId: string,
  answer: string,
  source: "text" | "voice",
): Promise<InterviewView> {
  const ctx = await loadOwnedInterview(user.id, interviewId);
  if (!ctx) throw new Error("Interview not found.");
  const { iv, app, job } = ctx;
  if (iv.status !== "active") return viewOf(iv);

  if (Date.now() > iv.deadlineAt.getTime() + 15_000) {
    // A short grace period covers network delay; after that the answer doesn't count.
    const done = await finishInterview(iv, job, { app, user }, "expired");
    return viewOf(done);
  }

  // Claim the turn atomically: a double submit or a second tab can't answer twice.
  const claimed = await db
    .update(schema.interviewTurns)
    .set({ answer, source, answeredAt: new Date() })
    .where(and(eq(schema.interviewTurns.id, turnId), eq(schema.interviewTurns.interviewId, iv.id), isNull(schema.interviewTurns.answer)))
    .returning();
  const turn = claimed[0];
  if (!turn) return viewOf(iv);

  const item = iv.plan[turn.planIndex]!;
  const result = await evaluateAnswer(
    { job, item, question: turn.question, answer, isFollowUp: turn.kind === "follow_up", followUpsLeft: MAX_FOLLOW_UPS - iv.followUpsUsed },
    iv.mode,
  );
  await db.update(schema.interviewTurns).set({ evaluation: result.evaluation }).where(eq(schema.interviewTurns.id, turn.id));

  let nextQuestion: { planIndex: number; kind: "question" | "follow_up"; question: string } | null = null;
  let followUpsUsed = iv.followUpsUsed;
  let cursor = iv.cursor;
  if (result.followUp) {
    nextQuestion = { planIndex: turn.planIndex, kind: "follow_up", question: result.followUp };
    followUpsUsed++;
  } else if (turn.planIndex + 1 < iv.plan.length) {
    cursor = turn.planIndex + 1;
    nextQuestion = { planIndex: cursor, kind: "question", question: iv.plan[cursor]!.question };
  }

  if (!nextQuestion) {
    const done = await finishInterview(iv, job, { app, user }, "completed");
    return viewOf(done, result.reply);
  }

  const [updated] = await db.update(schema.interviews).set({ cursor, followUpsUsed }).where(eq(schema.interviews.id, iv.id)).returning();
  await db.insert(schema.interviewTurns).values({ interviewId: iv.id, seq: turn.seq + 1, planIndex: nextQuestion.planIndex, kind: nextQuestion.kind, question: nextQuestion.question, askedAt: new Date() });
  return viewOf(updated!, result.reply);
}

/** Ends the interview once: scores it, stores the report and moves the application on. */
export async function finishInterview(
  iv: Interview,
  job: Job,
  ctx: { app: typeof schema.applications.$inferSelect; user: { name: string; email: string } },
  status: "completed" | "expired",
): Promise<Interview> {
  const [claimed] = await db
    .update(schema.interviews)
    .set({ status, completedAt: new Date() })
    .where(and(eq(schema.interviews.id, iv.id), eq(schema.interviews.status, "active")))
    .returning();
  if (!claimed) return (await db.query.interviews.findFirst({ where: eq(schema.interviews.id, iv.id) }))!;

  const turns = await db.query.interviewTurns.findMany({ where: eq(schema.interviewTurns.interviewId, iv.id), orderBy: asc(schema.interviewTurns.seq) });
  const report = await buildReport(job, iv.plan, turns, iv.mode);
  const [final] = await db.update(schema.interviews).set({ report, score: report.score }).where(eq(schema.interviews.id, iv.id)).returning();

  const flags = new Set(ctx.app.flags);
  if (turns.some((t) => t.evaluation?.injection)) flags.add("Interview answer tried to instruct the AI");
  if (status === "expired") flags.add("Interview ran out of time");
  await updateApplication(ctx.app.id, { interviewScore: report.score, flags: [...flags] });
  await logEvent(ctx.app.id, "interview_done", status === "expired" ? "Your interview time ended. Your answers were saved." : "You completed the AI interview.");
  await logEvent(ctx.app.id, "interview_scored", report.score === null ? "Interview needs manual scoring." : `Interview score ${report.score}/10 (pass mark ${report.threshold}).`, "internal");

  const who = { name: ctx.user.name, email: ctx.user.email, job, applicationId: ctx.app.id };
  const current = { id: ctx.app.id, stage: "interview" as const };
  if (report.passed && job.codingProblems.length) await moveTo(current, "coding", who, { reason: "passed interview" });
  else await moveTo(current, "review", who, { reason: report.passed ? "passed interview" : report.passed === false ? "below interview mark" : "needs manual scoring", quiet: report.passed !== true });
  return final!;
}

/** Adds to the integrity counters, capped so a script can't flood them. */
export function mergeIntegrity(current: IntegrityLog, delta: IntegrityLog): IntegrityLog {
  const add = (a = 0, b = 0, cap: number) => Math.min(cap, a + Math.max(0, Math.min(b, cap)));
  return {
    tabSwitches: add(current.tabSwitches, delta.tabSwitches, 500),
    pastes: add(current.pastes, delta.pastes, 500),
    pastedChars: add(current.pastedChars, delta.pastedChars, 1_000_000),
    focusLostMs: add(current.focusLostMs, delta.focusLostMs, 24 * 3_600_000),
  };
}

export async function recordInterviewIntegrity(userId: string, interviewId: string, delta: IntegrityLog) {
  const ctx = await loadOwnedInterview(userId, interviewId);
  if (!ctx || ctx.iv.status !== "active") return;
  await db.update(schema.interviews).set({ integrity: mergeIntegrity(ctx.iv.integrity, delta) }).where(eq(schema.interviews.id, interviewId));
}

/** Called when a page loads: closes interviews whose time ran out while the candidate was away. */
export async function expireIfOverdue(iv: Interview, job: Job, app: typeof schema.applications.$inferSelect, user: { name: string; email: string }) {
  if (iv.status === "active" && Date.now() > iv.deadlineAt.getTime() + 15_000) return finishInterview(iv, job, { app, user }, "expired");
  return iv;
}
