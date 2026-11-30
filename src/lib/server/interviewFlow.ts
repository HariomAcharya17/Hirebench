import "server-only";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Interview, InterviewTurn, Job } from "@/db/schema";
import type { InterviewLanguage } from "@/lib/languages";
import { isUuid } from "@/lib/text";
import type { IntegrityLog } from "@/lib/types";
import { aiConfigured, AIError } from "./ai";
import { converse, HARD_EXTRAS_PER_TOPIC, type ConversationAction } from "./conversation";
import { buildReport, NEUTRAL, NEUTRAL_HI, planInterview, scoreExchange } from "./interview";
import { logEvent, moveTo, updateApplication } from "./pipeline";

export interface TurnView {
  turnId: string;
  question: string;
  kind: InterviewTurn["kind"];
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

export async function startInterview(applicationId: string, user: { id: string; name: string; email: string }, language: InterviewLanguage = "en") {
  const owned = await ownedApplication(user.id, applicationId);
  if (!owned) throw new Error("Application not found.");
  const { app, job } = owned;
  const existing = await db.query.interviews.findFirst({ where: eq(schema.interviews.applicationId, app.id) });
  if (existing) return existing;
  if (app.stage !== "interview") throw new Error("This application isn't at the interview step.");

  const { mode, plan } = await planInterview(job, app.resumeProfile ?? null, app.resumeText, language);
  const now = Date.now();
  let iv: Interview;
  try {
    [iv] = (await db
      .insert(schema.interviews)
      .values({ applicationId: app.id, mode, language, plan, startedAt: new Date(now), deadlineAt: new Date(now + job.interviewMinutes * 60_000) })
      .returning()) as [Interview];
  } catch (e) {
    // Started from two tabs at once: use the one that won.
    const row = await db.query.interviews.findFirst({ where: eq(schema.interviews.applicationId, app.id) });
    if (row) return row;
    throw e;
  }
  const first = user.name.split(/\s+/)[0] || "there";
  const greeting =
    language === "hi"
      ? `नमस्ते ${first}, मैं Ava हूँ, और आज ${job.company} में ${job.title} role के लिए आपका interview लूँगी। समय निकालने के लिए धन्यवाद। यह आपके experience और इस role की skills के बारे में एक आराम की बातचीत है। अगर किसी चीज़ पर doubt हो तो बेझिझक बोलिए, हम साथ में समझ लेंगे। और आप बीच में मुझसे कुछ भी पूछ सकते हैं। तो चलिए शुरू करते हैं। ${plan[0]!.question}`
      : `Hi ${first}, I'm Ava, and I'll be your interviewer today for the ${job.title} role at ${job.company}. Thanks for making the time. This is a relaxed conversation about your experience and the skills the role needs. If you're unsure about something, just say so and we'll work through it together. And feel free to ask me anything along the way. So, let's begin. ${plan[0]!.question}`;
  await db.insert(schema.interviewTurns).values({ interviewId: iv.id, seq: 0, planIndex: 0, kind: "question", question: greeting, askedAt: new Date() });
  await logEvent(app.id, "interview_started", language === "hi" ? "You started the AI interview in Hindi." : "You started the AI interview.");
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

/** Exchanges on one planned question, for scoring the topic as a whole. */
function exchangeFor(turns: InterviewTurn[], planIndex: number) {
  return turns.filter((t) => t.planIndex === planIndex && t.answer !== null).map((t) => ({ ai: t.question, candidate: t.answer! }));
}

/** Scores a finished topic and stores the result on its main question turn. */
async function scoreTopic(iv: Interview, job: Job, planIndex: number) {
  const turns = await db.query.interviewTurns.findMany({ where: eq(schema.interviewTurns.interviewId, iv.id), orderBy: asc(schema.interviewTurns.seq) });
  const main = turns.find((t) => t.planIndex === planIndex && t.kind === "question");
  const item = iv.plan[planIndex];
  if (!main?.answer || !item) return;
  const evaluation = await scoreExchange(job, item, exchangeFor(turns, planIndex), iv.mode);
  if (main.evaluation?.injection) evaluation.injection = true;
  await db.update(schema.interviewTurns).set({ evaluation }).where(eq(schema.interviewTurns.id, main.id));
}

const INJECTION_NOTE = "This reply tried to instruct the interviewer.";
const LINES = {
  en: {
    transitions: ["Okay, let's move on.", "Alright, let's keep going.", "Got it. Let's look at something else."],
    neutral: NEUTRAL,
    covered: "Thanks, that's everything I wanted to cover.",
    goodbye: "Thank you, that's all my questions. The hiring team will review our conversation, and you'll see the next step on your application page.",
  },
  hi: {
    transitions: ["ठीक है, आगे बढ़ते हैं।", "अच्छा, चलिए आगे चलते हैं।", "समझ गई। अब कुछ और देखते हैं।"],
    neutral: NEUTRAL_HI,
    covered: "धन्यवाद, मुझे जो पूछना था वह सब हो गया।",
    goodbye: "धन्यवाद, मेरे सारे सवाल हो गए। Hiring team हमारी बातचीत review करेगी, और अगला step आपको अपने application page पर दिखेगा।",
  },
} satisfies Record<InterviewLanguage, unknown>;
const pickOne = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)]!;

/**
 * Answers the open turn and streams Ava's spoken reply through `onText`.
 * `defer` receives background work (topic scoring) that must not delay the voice.
 */
export async function respondTurn(
  user: { id: string; name: string; email: string },
  interviewId: string,
  turnId: string,
  answer: string,
  source: "text" | "voice",
  io: { onText: (t: string) => void; defer: (p: Promise<unknown>) => void; signal?: AbortSignal },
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

  const turns = await db.query.interviewTurns.findMany({ where: eq(schema.interviewTurns.interviewId, iv.id), orderBy: asc(schema.interviewTurns.seq) });
  const current = turn.planIndex;
  const isLast = current + 1 >= iv.plan.length;
  const extrasUsed = turns.filter((t) => t.planIndex === current && t.kind !== "question").length;
  const minutesLeft = (iv.deadlineAt.getTime() - Date.now()) / 60_000;
  const nextQuestion = iv.plan[current + 1]?.question ?? null;
  const lines = LINES[iv.language];

  let action: ConversationAction;
  let text = "";
  let injection = false;
  const say = (t: string) => {
    text += t;
    io.onText(t);
  };

  if (iv.mode === "ai" && aiConfigured()) {
    try {
      const out = await converse(
        {
          job,
          candidateName: user.name,
          profile: app.resumeProfile ?? null,
          resumeText: app.resumeText,
          plan: iv.plan,
          current,
          extrasUsed,
          minutesLeft,
          history: turns.filter((t) => t.answer !== null).map((t) => ({ ai: t.question, candidate: t.answer!, planIndex: t.planIndex })),
          language: iv.language,
        },
        say,
        io.signal,
      );
      action = out.action;
      injection = out.injection;
    } catch (e) {
      if (!(e instanceof AIError)) throw e;
      console.warn("Live interviewer reply failed:", e.message);
      action = "next";
    }
  } else {
    action = "next";
  }

  // Keep the interview moving whatever the model chose.
  if (action === "next" && isLast) action = "end";
  if ((action === "follow_up" || action === "clarify" || action === "aside") && extrasUsed >= HARD_EXTRAS_PER_TOPIC) {
    action = isLast ? "end" : "next";
    say(`${text ? " " : ""}${isLast ? lines.covered : `${pickOne(lines.transitions)} ${nextQuestion}`}`);
  } else if (!text.trim()) {
    // Model failed or bank mode: a neutral line plus the next planned question.
    if (action !== "end" && action !== "next") action = isLast ? "end" : "next";
    say(action === "end" ? lines.goodbye : `${pickOne(lines.neutral)} ${nextQuestion}`);
  }

  if (injection) {
    await db
      .update(schema.interviewTurns)
      .set({ evaluation: { score: null, quality: null, covered: [], missed: [], note: INJECTION_NOTE, injection: true } })
      .where(eq(schema.interviewTurns.id, turn.id));
  }

  if (action === "next") io.defer(scoreTopic(iv, job, current).catch((e) => console.error("Topic scoring failed", e)));

  if (action === "end") {
    const done = await finishInterview(iv, job, { app, user }, "completed");
    return viewOf(done, text.trim());
  }

  const planIndex = action === "next" ? current + 1 : current;
  const kind = action === "next" ? "question" : action;
  const [updated] = await db
    .update(schema.interviews)
    .set({ cursor: planIndex, followUpsUsed: iv.followUpsUsed + (action === "next" ? 0 : 1) })
    .where(eq(schema.interviews.id, iv.id))
    .returning();
  await db.insert(schema.interviewTurns).values({ interviewId: iv.id, seq: turn.seq + 1, planIndex, kind, question: text.trim(), askedAt: new Date() });
  return viewOf(updated!);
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

  // Score topics that were answered but not scored yet (the last one, or ones
  // whose background scoring hasn't finished).
  let turns = await db.query.interviewTurns.findMany({ where: eq(schema.interviewTurns.interviewId, iv.id), orderBy: asc(schema.interviewTurns.seq) });
  const unscored = turns.filter((t) => t.kind === "question" && t.answer !== null && (!t.evaluation || t.evaluation.note === INJECTION_NOTE));
  if (unscored.length) {
    await Promise.all(unscored.map((t) => scoreTopic(iv, job, t.planIndex)));
    turns = await db.query.interviewTurns.findMany({ where: eq(schema.interviewTurns.interviewId, iv.id), orderBy: asc(schema.interviewTurns.seq) });
  }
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
  else await moveTo(current, "review", who, { reason: report.passed ? "passed interview" : report.passed === false ? "below interview mark" : "needs manual scoring" });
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
