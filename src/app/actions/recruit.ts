"use server";

import { and, asc, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, isUniqueViolation, schema } from "@/db";
import { STAGES, type Stage } from "@/db/schema";
import { assertStaff, AuthError } from "@/lib/server/auth";
import { hashPassword } from "@/lib/server/password";
import { questionScores } from "@/lib/server/interview";
import { sendMail } from "@/lib/server/mail";
import { ALLOWED_MOVES, logEvent, moveTo, updateApplication } from "@/lib/server/pipeline";
import { PROBLEMS } from "@/lib/server/problems";
import { STAGE_INFO } from "@/lib/stages";
import { formatDateTime, isUuid, slugify } from "@/lib/text";

type Result = { ok: true; message?: string } | { ok: false; error: string };
export type JobFormState = { error?: string; fieldErrors?: Record<string, string> } | undefined;

const list = (v: FormDataEntryValue | null) =>
  String(v ?? "")
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);
const num = (v: FormDataEntryValue | null) => (String(v ?? "").trim() === "" ? null : Number(v));

const JobSchema = z
  .object({
    title: z.string().trim().min(3, "Add a job title.").max(120),
    company: z.string().trim().min(2, "Add the company name.").max(80),
    location: z.string().trim().min(2, "Add a location.").max(80),
    workMode: z.enum(schema.WORK_MODES),
    level: z.enum(schema.LEVELS),
    employmentType: z.string().trim().min(2).max(60),
    salaryMin: z.number().int().min(0).max(1e9).nullable(),
    salaryMax: z.number().int().min(0).max(1e9).nullable(),
    currency: z.enum(["INR", "USD", "EUR", "GBP"]),
    summary: z.string().trim().min(20, "Write a one-line summary (at least 20 characters).").max(240),
    description: z.string().trim().min(80, "The description should be at least 80 characters.").max(8000),
    skills: z.array(z.string().max(40)).min(1, "Add at least one required skill."),
    niceToHave: z.array(z.string().max(40)),
    screenThreshold: z.number().int().min(0).max(100),
    interviewThreshold: z.number().min(0).max(10),
    interviewQuestions: z.number().int().min(4).max(10),
    interviewMinutes: z.number().int().min(10).max(90),
    codingProblems: z.array(z.string()).max(4),
    codingMinutes: z.number().int().min(15).max(180),
    status: z.enum(schema.JOB_STATUS),
  })
  .refine((j) => j.salaryMin == null || j.salaryMax == null || j.salaryMin <= j.salaryMax, { message: "Minimum salary is above the maximum.", path: ["salaryMin"] });

export async function saveJob(_: JobFormState, form: FormData): Promise<JobFormState> {
  let user;
  try {
    user = await assertStaff();
  } catch (e) {
    return { error: e instanceof AuthError ? e.message : "Not allowed." };
  }
  const id = String(form.get("id") ?? "") || null;
  if (id && !isUuid(id)) return { error: "That job no longer exists." };
  const parsed = JobSchema.safeParse({
    title: form.get("title"),
    company: form.get("company"),
    location: form.get("location"),
    workMode: form.get("workMode"),
    level: form.get("level"),
    employmentType: form.get("employmentType") || "Full-time",
    salaryMin: num(form.get("salaryMin")),
    salaryMax: num(form.get("salaryMax")),
    currency: form.get("currency") || "INR",
    summary: form.get("summary"),
    description: form.get("description"),
    skills: list(form.get("skills")),
    niceToHave: list(form.get("niceToHave")),
    screenThreshold: Number(form.get("screenThreshold")),
    interviewThreshold: Number(form.get("interviewThreshold")),
    interviewQuestions: Number(form.get("interviewQuestions")),
    interviewMinutes: Number(form.get("interviewMinutes")),
    codingProblems: form.getAll("codingProblems").map(String).filter((p) => PROBLEMS.some((x) => x.id === p)),
    codingMinutes: Number(form.get("codingMinutes")),
    status: form.get("status"),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { error: "Please fix the highlighted fields.", fieldErrors };
  }
  const data = parsed.data;

  if (id) {
    const exists = await db.query.jobs.findFirst({ where: eq(schema.jobs.id, id), columns: { id: true } });
    if (!exists) return { error: "That job no longer exists." };
    await db.update(schema.jobs).set(data).where(eq(schema.jobs.id, id));
  } else {
    // Unique, readable link: add a short suffix if the slug is taken.
    let slug = slugify(`${data.title} ${data.company}`) || "role";
    if (await db.query.jobs.findFirst({ where: eq(schema.jobs.slug, slug), columns: { id: true } })) slug = `${slug}-${crypto.randomUUID().slice(0, 6)}`;
    await db.insert(schema.jobs).values({ ...data, slug, createdBy: user.id });
  }
  revalidatePath("/recruit/jobs");
  revalidatePath("/jobs");
  redirect("/recruit/jobs?saved=1");
}

async function loadApp(id: string) {
  if (!isUuid(id)) throw new Error("Application not found.");
  const app = await db.query.applications.findFirst({ where: eq(schema.applications.id, id) });
  if (!app) throw new Error("Application not found.");
  const [job, user] = await Promise.all([
    db.query.jobs.findFirst({ where: eq(schema.jobs.id, app.jobId) }),
    db.query.users.findFirst({ where: eq(schema.users.id, app.userId), columns: { name: true, email: true } }),
  ]);
  if (!job || !user) throw new Error("Application data is incomplete.");
  return { app, job, user };
}

function failure(e: unknown): Result {
  if (e instanceof AuthError || e instanceof z.ZodError) return { ok: false, error: e instanceof z.ZodError ? e.issues[0]!.message : e.message };
  if (e instanceof Error && e.message.length < 140) return { ok: false, error: e.message };
  console.error(e);
  return { ok: false, error: "Something went wrong." };
}

export async function moveStage(applicationId: string, to: Stage, reason?: string): Promise<Result> {
  try {
    const staff = await assertStaff();
    z.enum(STAGES).parse(to);
    const { app, job, user } = await loadApp(applicationId);
    if (!ALLOWED_MOVES[app.stage].includes(to)) return { ok: false, error: `Can't move from ${STAGE_INFO[app.stage].label} to ${STAGE_INFO[to].label}.` };
    if (to === "coding" && !job.codingProblems.length) return { ok: false, error: "This role has no coding round. Add problems to the job first." };
    // Sending someone back to a stage they already finished gives them a fresh attempt.
    if (to === "interview") await db.delete(schema.interviews).where(eq(schema.interviews.applicationId, app.id));
    if (to === "coding") await db.delete(schema.codingRounds).where(eq(schema.codingRounds.applicationId, app.id));
    await moveTo(app, to, { ...user, job, applicationId: app.id }, { actorId: staff.id, reason: reason?.slice(0, 300) || `by ${staff.name}` });
    if (reason?.trim()) await updateApplication(app.id, { decisionNote: reason.trim().slice(0, 1000) });
    revalidatePath(`/recruit/candidates/${app.id}`);
    return { ok: true, message: `Moved to ${STAGE_INFO[to].label}.` };
  } catch (e) {
    return failure(e);
  }
}

const HrSchema = z.object({
  when: z.string().refine((s) => !Number.isNaN(Date.parse(s)) && Date.parse(s) > Date.now() - 3600_000, "Pick a date and time in the future."),
  mode: z.enum(["Video call", "Phone call", "In person"]),
  location: z.string().trim().min(3, "Add a meeting link, phone number or address.").max(300),
  note: z.string().trim().max(600).optional(),
});

export async function scheduleHr(applicationId: string, input: z.input<typeof HrSchema>): Promise<Result> {
  try {
    const staff = await assertStaff();
    const hr = HrSchema.parse(input);
    const { app, job, user } = await loadApp(applicationId);
    if (!["review", "hr"].includes(app.stage)) return { ok: false, error: "Schedule the HR round from Team review." };
    await updateApplication(app.id, { stage: "hr", hrSchedule: hr });
    await logEvent(app.id, "stage", `HR round scheduled for ${formatDateTime(hr.when)} by ${staff.name}`, "internal", staff.id);
    await logEvent(app.id, "update", `Your HR conversation is scheduled for ${formatDateTime(hr.when)}.`, "candidate", staff.id);
    await sendMail({
      to: user.email,
      subject: `Your HR conversation for ${job.title} at ${job.company}`,
      paragraphs: [
        `Hi ${user.name.split(" ")[0]},`,
        `Great news: you've cleared the earlier rounds for ${job.title}. We'd like to invite you to a conversation with our HR team.`,
        ...(hr.note ? [hr.note] : []),
        "If the time doesn't work, reply to the recruiter who contacted you and we'll find another slot.",
      ],
      details: [
        ["When", formatDateTime(hr.when)],
        ["How", hr.mode],
        ["Where", hr.location],
      ],
      action: { label: "See your application", path: `/applications/${app.id}` },
    });
    revalidatePath(`/recruit/candidates/${app.id}`);
    return { ok: true, message: "HR round scheduled and the candidate was emailed." };
  } catch (e) {
    return failure(e);
  }
}

export async function addNote(applicationId: string, text: string): Promise<Result> {
  try {
    const staff = await assertStaff();
    const note = z.string().trim().min(1, "Write a note first.").max(2000).parse(text);
    await loadApp(applicationId);
    await logEvent(applicationId, "note", `${staff.name}: ${note}`, "internal", staff.id);
    revalidatePath(`/recruit/candidates/${applicationId}`);
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}

/** Manual score for an interview answer (question-bank mode, or to override the AI). */
export async function scoreTurn(turnId: string, score: number, note: string): Promise<Result> {
  try {
    const staff = await assertStaff();
    const s = z.number().min(0).max(10).parse(score);
    if (!isUuid(turnId)) return { ok: false, error: "Answer not found." };
    const turn = await db.query.interviewTurns.findFirst({ where: eq(schema.interviewTurns.id, turnId) });
    if (!turn) return { ok: false, error: "Answer not found." };
    const iv = await db.query.interviews.findFirst({ where: eq(schema.interviews.id, turn.interviewId) });
    if (!iv) return { ok: false, error: "Interview not found." };
    const prev = turn.evaluation;
    await db
      .update(schema.interviewTurns)
      .set({
        evaluation: {
          score: s,
          quality: s >= 8 ? "strong" : s >= 6 ? "adequate" : s >= 3 ? "weak" : "no_answer",
          covered: prev?.covered ?? [],
          missed: prev?.missed ?? [],
          note: `${note.trim().slice(0, 300) || "Scored by reviewer"} (${staff.name}${prev?.score != null ? `, was ${prev.score}` : ""})`,
          injection: prev?.injection ?? false,
        },
      })
      .where(eq(schema.interviewTurns.id, turnId));

    // Recompute the interview score once every answer has a score.
    const turns = await db.query.interviewTurns.findMany({ where: eq(schema.interviewTurns.interviewId, iv.id), orderBy: asc(schema.interviewTurns.seq) });
    const per = questionScores(iv.plan, turns);
    if (iv.status !== "active" && per.every((q) => q.score !== null)) {
      const total = Math.round((per.reduce((a, q) => a + (q.score ?? 0), 0) / per.length) * 10) / 10;
      const job = await db
        .select({ t: schema.jobs.interviewThreshold })
        .from(schema.jobs)
        .innerJoin(schema.applications, eq(schema.applications.jobId, schema.jobs.id))
        .where(eq(schema.applications.id, iv.applicationId));
      const threshold = job[0]?.t ?? 6;
      await db
        .update(schema.interviews)
        .set({ score: total, report: { ...(iv.report ?? { summary: "", strengths: [], concerns: [] }), method: "manual", score: total, perQuestion: per, passed: total >= threshold, threshold } })
        .where(eq(schema.interviews.id, iv.id));
      await updateApplication(iv.applicationId, { interviewScore: total });
      await logEvent(iv.applicationId, "interview_scored", `Interview score updated to ${total}/10 by ${staff.name}.`, "internal", staff.id);
    }
    revalidatePath(`/recruit/candidates/${iv.applicationId}`);
    return { ok: true, message: "Score saved." };
  } catch (e) {
    return failure(e);
  }
}

export async function setUserRole(userId: string, role: "candidate" | "recruiter" | "admin"): Promise<Result> {
  try {
    const staff = await assertStaff();
    if (staff.role !== "admin") return { ok: false, error: "Only admins can change roles." };
    if (userId === staff.id) return { ok: false, error: "You can't change your own role." };
    if (!isUuid(userId)) return { ok: false, error: "User not found." };
    z.enum(schema.ROLES).parse(role);
    if (role !== "admin") {
      const others = await db.query.users.findFirst({ where: and(eq(schema.users.role, "admin"), ne(schema.users.id, userId)), columns: { id: true } });
      if (!others) return { ok: false, error: "There must be at least one admin." };
    }
    await db.update(schema.users).set({ role }).where(eq(schema.users.id, userId));
    // Role changes take effect immediately: end the user's sessions.
    await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
    revalidatePath("/recruit/team");
    return { ok: true, message: "Role updated." };
  } catch (e) {
    return failure(e);
  }
}

async function assertAdmin() {
  const staff = await assertStaff();
  if (staff.role !== "admin") throw new AuthError("Only admins can do that.");
  return staff;
}

export async function setJobStatus(jobId: string, status: "draft" | "open" | "closed"): Promise<Result> {
  try {
    await assertStaff();
    z.enum(schema.JOB_STATUS).parse(status);
    const [row] = await db.update(schema.jobs).set({ status }).where(eq(schema.jobs.id, z.string().uuid().parse(jobId))).returning({ id: schema.jobs.id });
    if (!row) return { ok: false, error: "Job not found." };
    revalidatePath("/recruit/jobs");
    revalidatePath("/jobs");
    return { ok: true, message: status === "open" ? "Job is live." : status === "closed" ? "Job closed to new applicants." : "Job moved to drafts." };
  } catch (e) {
    return failure(e);
  }
}

export async function duplicateJob(jobId: string): Promise<Result> {
  try {
    const staff = await assertStaff();
    const job = await db.query.jobs.findFirst({ where: eq(schema.jobs.id, z.string().uuid().parse(jobId)) });
    if (!job) return { ok: false, error: "Job not found." };
    const { id: _id, createdAt: _c, slug, ...rest } = job;
    void _id;
    void _c;
    await db.insert(schema.jobs).values({ ...rest, title: `${job.title} (copy)`, slug: `${slug}-${crypto.randomUUID().slice(0, 6)}`, status: "draft", createdBy: staff.id });
    revalidatePath("/recruit/jobs");
    return { ok: true, message: "Copied as a draft." };
  } catch (e) {
    return failure(e);
  }
}

/** Recruiters can delete jobs nobody has applied to. Admins can delete any job and its applications. */
export async function deleteJob(jobId: string): Promise<Result> {
  try {
    const staff = await assertStaff();
    const id = z.string().uuid().parse(jobId);
    const [{ n } = { n: 0 }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.applications).where(eq(schema.applications.jobId, id));
    if (n > 0 && staff.role !== "admin") return { ok: false, error: `${n} people applied to this job. Close it instead, or ask an admin to delete it.` };
    const [row] = await db.delete(schema.jobs).where(eq(schema.jobs.id, id)).returning({ id: schema.jobs.id });
    if (!row) return { ok: false, error: "Job not found." };
    revalidatePath("/recruit/jobs");
    revalidatePath("/jobs");
    return { ok: true, message: n ? `Job and ${n} applications deleted.` : "Job deleted." };
  } catch (e) {
    return failure(e);
  }
}

export async function deleteApplication(applicationId: string): Promise<Result> {
  try {
    await assertAdmin();
    const [row] = await db.delete(schema.applications).where(eq(schema.applications.id, z.string().uuid().parse(applicationId))).returning({ id: schema.applications.id });
    if (!row) return { ok: false, error: "Application not found." };
    revalidatePath("/recruit/candidates");
    return { ok: true };
  } catch (e) {
    return failure(e);
  }
}

const NewUser = z.object({
  name: z.string().trim().min(2, "Enter a name.").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  role: z.enum(schema.ROLES),
  password: z.string().min(10, "Temporary password needs at least 10 characters.").max(200),
});

export async function createUser(input: z.input<typeof NewUser>): Promise<Result> {
  try {
    await assertAdmin();
    const u = NewUser.parse(input);
    try {
      await db.insert(schema.users).values({ name: u.name, email: u.email, role: u.role, passwordHash: await hashPassword(u.password) });
    } catch (e) {
      if (isUniqueViolation(e)) return { ok: false, error: "An account with that email already exists. Change its role instead." };
      throw e;
    }
    revalidatePath("/recruit/team");
    return { ok: true, message: `Account created for ${u.email}. Share the temporary password with them privately.` };
  } catch (e) {
    return failure(e);
  }
}

export async function updateUser(userId: string, input: { name: string }): Promise<Result> {
  try {
    await assertAdmin();
    const name = z.string().trim().min(2, "Enter a name.").max(80).parse(input.name);
    await db.update(schema.users).set({ name }).where(eq(schema.users.id, z.string().uuid().parse(userId)));
    revalidatePath("/recruit/team");
    return { ok: true, message: "Saved." };
  } catch (e) {
    return failure(e);
  }
}

export async function deleteUser(userId: string): Promise<Result> {
  try {
    const admin = await assertAdmin();
    const id = z.string().uuid().parse(userId);
    if (id === admin.id) return { ok: false, error: "You can't delete your own account here." };
    const target = await db.query.users.findFirst({ where: eq(schema.users.id, id), columns: { role: true } });
    if (!target) return { ok: false, error: "User not found." };
    if (target.role === "admin") {
      const others = await db.query.users.findFirst({ where: and(eq(schema.users.role, "admin"), ne(schema.users.id, id)), columns: { id: true } });
      if (!others) return { ok: false, error: "There must be at least one admin." };
    }
    // Their applications, sessions and history are removed with them.
    await db.delete(schema.users).where(eq(schema.users.id, id));
    revalidatePath("/recruit/team");
    return { ok: true, message: "User deleted." };
  } catch (e) {
    return failure(e);
  }
}
