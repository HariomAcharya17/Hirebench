import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Application, Job, Stage } from "@/db/schema";
import { STAGE_INFO } from "@/lib/stages";

export async function logEvent(applicationId: string, type: string, message: string, visibility: "candidate" | "internal" = "candidate", actorId?: string) {
  await db.insert(schema.events).values({ applicationId, type, message, visibility, actorId: actorId ?? null });
}

/** Weighted overall score out of 100 from the stages that have a score. */
export function overallScore(a: Pick<Application, "screenScore" | "interviewScore" | "codingScore">): number | null {
  const parts: [number, number][] = [];
  if (a.screenScore != null) parts.push([a.screenScore, 0.2]);
  if (a.interviewScore != null) parts.push([a.interviewScore * 10, 0.45]);
  if (a.codingScore != null) parts.push([a.codingScore, 0.35]);
  if (!parts.length) return null;
  const w = parts.reduce((s, [, x]) => s + x, 0);
  return Math.round(parts.reduce((s, [v, x]) => s + v * x, 0) / w);
}

export async function updateApplication(id: string, patch: Partial<Application>) {
  const [row] = await db
    .update(schema.applications)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(schema.applications.id, id))
    .returning();
  if (row && ("screenScore" in patch || "interviewScore" in patch || "codingScore" in patch)) {
    await db.update(schema.applications).set({ overallScore: overallScore(row) }).where(eq(schema.applications.id, id));
  }
  return row;
}

// Which moves a recruiter may make from each stage.
export const ALLOWED_MOVES: Record<Stage, Stage[]> = {
  screening: ["interview", "review", "rejected"],
  interview: ["coding", "review", "rejected"],
  coding: ["review", "rejected"],
  review: ["interview", "coding", "hr", "offer", "rejected"],
  hr: ["offer", "review", "rejected"],
  offer: ["hired", "rejected"],
  hired: [],
  rejected: ["review"],
  withdrawn: [],
};

interface StageCandidate {
  name: string;
  email: string;
  job: Pick<Job, "title" | "company">;
  applicationId: string;
}

/** Moves an application and records it on the timeline. The candidate sees the update on their application page. */
export async function moveTo(app: Pick<Application, "id" | "stage">, to: Stage, who: StageCandidate, opts: { actorId?: string; reason?: string } = {}) {
  await updateApplication(app.id, { stage: to });
  await logEvent(app.id, "stage", `${STAGE_INFO[app.stage].label} → ${STAGE_INFO[to].label}${opts.reason ? `: ${opts.reason}` : ""}`, "internal", opts.actorId);
  const candidateLine = CANDIDATE_LINE[to]?.(who.job);
  if (candidateLine) await logEvent(app.id, "update", candidateLine, "candidate", opts.actorId);
}

const CANDIDATE_LINE: Partial<Record<Stage, (job: StageCandidate["job"]) => string>> = {
  interview: () => "You're invited to the AI interview.",
  coding: () => "You're invited to the coding round.",
  review: () => "Your application is with the hiring team for review.",
  hr: () => "Your HR conversation is scheduled.",
  offer: (j) => `${j.company} would like to make you an offer.`,
  hired: () => "Hired. Congratulations!",
  rejected: () => "The team decided not to move forward this time.",
};
