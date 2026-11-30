import { bigint, doublePrecision, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type {
  CodingResult,
  InterviewPlanItem,
  InterviewReport,
  PracticeReport,
  ResumeData,
  ResumeProfile,
  ScreeningResult,
  TurnEvaluation,
  IntegrityLog,
} from "@/lib/types";
import { INTERVIEW_LANGUAGES } from "@/lib/languages";

const id = () => uuid("id").primaryKey().defaultRandom();
const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const createdAt = () => ts("created_at").notNull().defaultNow();

export const ROLES = ["candidate", "recruiter", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ROLES }).notNull().default("candidate"),
  headline: text("headline"),
  createdAt: createdAt(),
});

export const sessions = pgTable(
  "sessions",
  {
    // SHA-256 of the cookie token, so a leaked database cannot be used to log in.
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: ts("expires_at").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const JOB_STATUS = ["draft", "open", "closed"] as const;
export const WORK_MODES = ["remote", "hybrid", "onsite"] as const;
export const LEVELS = ["intern", "entry", "mid", "senior", "lead"] as const;

export const jobs = pgTable(
  "jobs",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    company: text("company").notNull(),
    location: text("location").notNull(),
    workMode: text("work_mode", { enum: WORK_MODES }).notNull().default("remote"),
    level: text("level", { enum: LEVELS }).notNull().default("entry"),
    employmentType: text("employment_type").notNull().default("Full-time"),
    salaryMin: integer("salary_min"),
    salaryMax: integer("salary_max"),
    currency: text("currency").notNull().default("INR"),
    summary: text("summary").notNull(),
    description: text("description").notNull(),
    skills: jsonb("skills").$type<string[]>().notNull(),
    niceToHave: jsonb("nice_to_have").$type<string[]>().notNull().default([]),
    // Pass marks for each stage. Below a mark the application goes to a person, never auto-rejected.
    screenThreshold: integer("screen_threshold").notNull().default(60),
    interviewThreshold: doublePrecision("interview_threshold").notNull().default(6),
    interviewQuestions: integer("interview_questions").notNull().default(6),
    interviewMinutes: integer("interview_minutes").notNull().default(30),
    codingProblems: jsonb("coding_problems").$type<string[]>().notNull().default([]),
    codingMinutes: integer("coding_minutes").notNull().default(45),
    status: text("status", { enum: JOB_STATUS }).notNull().default("draft"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("jobs_status_idx").on(t.status)],
);

export const STAGES = ["screening", "interview", "coding", "review", "hr", "offer", "hired", "rejected", "withdrawn"] as const;
export type Stage = (typeof STAGES)[number];

export const applications = pgTable(
  "applications",
  {
    id: id(),
    jobId: uuid("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    stage: text("stage", { enum: STAGES }).notNull().default("screening"),
    resumeFileName: text("resume_file_name"),
    resumeText: text("resume_text").notNull(),
    resumeProfile: jsonb("resume_profile").$type<ResumeProfile>(),
    screening: jsonb("screening").$type<ScreeningResult>(),
    screenScore: doublePrecision("screen_score"),
    interviewScore: doublePrecision("interview_score"),
    codingScore: doublePrecision("coding_score"),
    overallScore: doublePrecision("overall_score"),
    flags: jsonb("flags").$type<string[]>().notNull().default([]),
    hrSchedule: jsonb("hr_schedule").$type<{
      when: string;
      mode: string;
      location: string;
      note?: string;
    }>(),
    decisionNote: text("decision_note"),
    createdAt: createdAt(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    // One application per person per job: re-applying to reroll the AI score is not possible.
    uniqueIndex("applications_job_user_uq").on(t.jobId, t.userId),
    index("applications_stage_idx").on(t.stage),
  ],
);

export const INTERVIEW_STATUS = ["active", "completed", "expired"] as const;

export const interviews = pgTable("interviews", {
  id: id(),
  applicationId: uuid("application_id")
    .notNull()
    .unique()
    .references(() => applications.id, { onDelete: "cascade" }),
  status: text("status", { enum: INTERVIEW_STATUS }).notNull().default("active"),
  mode: text("mode", { enum: ["ai", "bank"] }).notNull(),
  // Language the candidate chose for the conversation.
  language: text("language", { enum: INTERVIEW_LANGUAGES }).notNull().default("en"),
  // The plan holds the rubric for each question. It never leaves the server.
  plan: jsonb("plan").$type<InterviewPlanItem[]>().notNull(),
  cursor: integer("cursor").notNull().default(0),
  followUpsUsed: integer("follow_ups_used").notNull().default(0),
  startedAt: ts("started_at").notNull(),
  deadlineAt: ts("deadline_at").notNull(),
  completedAt: ts("completed_at"),
  score: doublePrecision("score"),
  report: jsonb("report").$type<InterviewReport>(),
  integrity: jsonb("integrity").$type<IntegrityLog>().notNull().default({}),
});

// question: a planned question. follow_up: a deeper probe on the same topic.
// clarify: the interviewer explained or corrected something. aside: the candidate asked
// something outside the interview and the interviewer answered it.
export const TURN_KINDS = ["question", "follow_up", "clarify", "aside"] as const;

export const interviewTurns = pgTable(
  "interview_turns",
  {
    id: id(),
    interviewId: uuid("interview_id")
      .notNull()
      .references(() => interviews.id, { onDelete: "cascade" }),
    seq: integer("seq").notNull(),
    planIndex: integer("plan_index").notNull(),
    kind: text("kind", { enum: TURN_KINDS }).notNull(),
    question: text("question").notNull(),
    answer: text("answer"),
    source: text("source", { enum: ["text", "voice"] }),
    evaluation: jsonb("evaluation").$type<TurnEvaluation>(),
    askedAt: ts("asked_at").notNull(),
    answeredAt: ts("answered_at"),
  },
  (t) => [uniqueIndex("turns_seq_uq").on(t.interviewId, t.seq)],
);

export const codingRounds = pgTable("coding_rounds", {
  id: id(),
  applicationId: uuid("application_id")
    .notNull()
    .unique()
    .references(() => applications.id, { onDelete: "cascade" }),
  problems: jsonb("problems").$type<string[]>().notNull(),
  status: text("status", { enum: ["active", "completed", "expired"] }).notNull().default("active"),
  startedAt: ts("started_at").notNull(),
  deadlineAt: ts("deadline_at").notNull(),
  completedAt: ts("completed_at"),
  score: doublePrecision("score"),
  // Latest draft per problem, so a refresh or crash never loses work.
  drafts: jsonb("drafts")
    .$type<Record<string, { language: string; code: string }>>()
    .notNull()
    .default({}),
  integrity: jsonb("integrity").$type<IntegrityLog>().notNull().default({}),
});

export const submissions = pgTable(
  "submissions",
  {
    id: id(),
    roundId: uuid("round_id")
      .notNull()
      .references(() => codingRounds.id, { onDelete: "cascade" }),
    problemId: text("problem_id").notNull(),
    language: text("language").notNull(),
    code: text("code").notNull(),
    kind: text("kind", { enum: ["run", "submit"] }).notNull(),
    passed: integer("passed").notNull(),
    total: integer("total").notNull(),
    result: jsonb("result").$type<CodingResult>().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("submissions_round_idx").on(t.roundId, t.problemId)],
);

export const events = pgTable(
  "events",
  {
    id: id(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    message: text("message").notNull(),
    // Internal notes are for the hiring team only.
    visibility: text("visibility", { enum: ["candidate", "internal"] }).notNull().default("candidate"),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("events_app_idx").on(t.applicationId)],
);

// Mock interviews a candidate runs for practice. Not linked to any job or application.
export const practiceSessions = pgTable(
  "practice_sessions",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleKey: text("role_key").notNull(),
    roleTitle: text("role_title").notNull(),
    level: text("level", { enum: LEVELS }).notNull(),
    skills: jsonb("skills").$type<string[]>().notNull(),
    focus: text("focus").notNull(),
    resumeText: text("resume_text"),
    status: text("status", { enum: INTERVIEW_STATUS }).notNull().default("active"),
    mode: text("mode", { enum: ["ai", "bank"] }).notNull(),
    // Holds the rubric. Shown to the candidate only in the report, after the session ends.
    plan: jsonb("plan").$type<InterviewPlanItem[]>().notNull(),
    startedAt: ts("started_at").notNull(),
    deadlineAt: ts("deadline_at").notNull(),
    completedAt: ts("completed_at"),
    score: doublePrecision("score"),
    report: jsonb("report").$type<PracticeReport>(),
  },
  (t) => [index("practice_user_idx").on(t.userId)],
);

export const practiceTurns = pgTable(
  "practice_turns",
  {
    id: id(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => practiceSessions.id, { onDelete: "cascade" }),
    seq: integer("seq").notNull(),
    planIndex: integer("plan_index").notNull(),
    kind: text("kind", { enum: TURN_KINDS }).notNull(),
    question: text("question").notNull(),
    answer: text("answer"),
    source: text("source", { enum: ["text", "voice"] }),
    evaluation: jsonb("evaluation").$type<TurnEvaluation>(),
    askedAt: ts("asked_at").notNull(),
    answeredAt: ts("answered_at"),
  },
  (t) => [uniqueIndex("practice_turns_seq_uq").on(t.sessionId, t.seq)],
);

// One resume per user from the resume builder.
export const resumeDrafts = pgTable("resume_drafts", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  template: text("template").notNull().default("classic"),
  data: jsonb("data").$type<ResumeData>().notNull(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  windowStart: bigint("window_start", { mode: "number" }).notNull(),
  count: integer("count").notNull(),
});

export type User = typeof users.$inferSelect;
export type Job = typeof jobs.$inferSelect;
export type Application = typeof applications.$inferSelect;
export type Interview = typeof interviews.$inferSelect;
export type InterviewTurn = typeof interviewTurns.$inferSelect;
export type CodingRound = typeof codingRounds.$inferSelect;
export type Submission = typeof submissions.$inferSelect;
export type PracticeSession = typeof practiceSessions.$inferSelect;
export type PracticeTurn = typeof practiceTurns.$inferSelect;
