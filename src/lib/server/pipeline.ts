import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Application, Job, Stage } from "@/db/schema";
import { STAGE_INFO } from "@/lib/stages";
import { sendMail } from "./mail";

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

interface StageMail {
  name: string;
  email: string;
  job: Pick<Job, "title" | "company">;
  applicationId: string;
}

/** Moves an application, records it on the timeline and tells the candidate. */
export async function moveTo(app: Pick<Application, "id" | "stage">, to: Stage, who: StageMail, opts: { actorId?: string; reason?: string; quiet?: boolean } = {}) {
  await updateApplication(app.id, { stage: to });
  await logEvent(app.id, "stage", `${STAGE_INFO[app.stage].label} → ${STAGE_INFO[to].label}${opts.reason ? `: ${opts.reason}` : ""}`, "internal", opts.actorId);
  const candidateLine = CANDIDATE_LINE[to]?.(who.job);
  if (candidateLine) await logEvent(app.id, "update", candidateLine, "candidate", opts.actorId);
  if (!opts.quiet) await notify(to, who);
}

const CANDIDATE_LINE: Partial<Record<Stage, (job: StageMail["job"]) => string>> = {
  interview: () => "You're invited to the AI interview.",
  coding: () => "You're invited to the coding round.",
  review: () => "Your application is with the hiring team for review.",
  hr: () => "Your HR conversation is scheduled.",
  offer: (j) => `${j.company} would like to make you an offer.`,
  hired: () => "Hired. Congratulations!",
  rejected: () => "The team decided not to move forward this time.",
};

async function notify(to: Stage, w: StageMail) {
  const first = w.name.split(" ")[0] || "there";
  const role = `${w.job.title} at ${w.job.company}`;
  const path = `/applications/${w.applicationId}`;
  const mails: Partial<Record<Stage, () => Promise<unknown>>> = {
    interview: () =>
      sendMail({
        to: w.email,
        subject: `Next step: your interview for ${role}`,
        paragraphs: [
          `Hi ${first},`,
          `Thanks for applying for ${role}. Your resume matches what the team is looking for, so you're invited to a short AI interview.`,
          "It takes about 25 minutes. Answer by voice or by typing, in a quiet place, in one sitting. Once you start, the timer keeps running.",
        ],
        action: { label: "Open your interview", path: `${path}/interview` },
      }),
    coding: () =>
      sendMail({
        to: w.email,
        subject: `Next step: coding round for ${role}`,
        paragraphs: [
          `Hi ${first},`,
          "Nice work in the interview. The next step is a timed coding round in your browser. You can use JavaScript or Python.",
          "Your code runs against hidden tests, so focus on correct, efficient solutions. Drafts save automatically.",
        ],
        action: { label: "Open the coding round", path: `${path}/coding` },
      }),
    review: () =>
      sendMail({
        to: w.email,
        subject: `Update on your application for ${role}`,
        paragraphs: [`Hi ${first},`, "Thanks for completing every step. The hiring team is now reviewing your application and will get back to you."],
        action: { label: "See your application", path },
      }),
    offer: () =>
      sendMail({
        to: w.email,
        subject: `Good news about ${role}`,
        paragraphs: [`Hi ${first},`, `${w.job.company} would like to make you an offer for ${w.job.title}. The team will contact you with the details.`],
        action: { label: "See your application", path },
      }),
    rejected: () =>
      sendMail({
        to: w.email,
        subject: `Your application for ${role}`,
        paragraphs: [
          `Hi ${first},`,
          `Thank you for your time and interest in ${role}. After careful review, the team has decided not to move forward with your application this time.`,
          "This isn't a judgment of your potential. We'd be glad to see you apply for future roles.",
        ],
      }),
  };
  await mails[to]?.();
}
