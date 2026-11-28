"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, isUniqueViolation, schema } from "@/db";
import { assertUser, AuthError, isStaff } from "@/lib/server/auth";
import { logEvent, moveTo, updateApplication } from "@/lib/server/pipeline";
import { rateLimit, RateLimitError } from "@/lib/server/ratelimit";
import { cleanResumeText, extractResumeText, ResumeError } from "@/lib/server/resume";
import { screenResume } from "@/lib/server/screening";
import { isUuid } from "@/lib/text";

export type ApplyState = { error?: string; applicationId?: string } | undefined;

export async function applyToJob(prev: ApplyState, form: FormData): Promise<ApplyState> {
  const out = await submit(prev, form);
  // Redirect here (outside the try block) so the confirmation banner shows once.
  if (out?.applicationId) redirect(`/applications/${out.applicationId}?new=1`);
  return out;
}

async function submit(_: ApplyState, form: FormData): Promise<ApplyState> {
  try {
    const user = await assertUser();
    if (isStaff(user)) return { error: "Hiring staff accounts can't apply to roles." };
    if (form.get("consent") !== "on") return { error: "Please confirm the resume is yours and accurate." };

    const jobId = String(form.get("jobId") ?? "");
    if (!isUuid(jobId)) return { error: "This role isn't accepting applications." };
    const job = await db.query.jobs.findFirst({ where: eq(schema.jobs.id, jobId) });
    if (!job || job.status !== "open") return { error: "This role isn't accepting applications." };

    const already = await db.query.applications.findFirst({
      where: and(eq(schema.applications.jobId, job.id), eq(schema.applications.userId, user.id)),
      columns: { id: true },
    });
    if (already) return { applicationId: already.id };

    await rateLimit(`apply:${user.id}`, 8, 3600);

    const file = form.get("resume");
    const pasted = String(form.get("resumeText") ?? "");
    let text: string;
    let fileName: string | null = null;
    if (file instanceof File && file.size > 0) {
      text = await extractResumeText(file);
      fileName = file.name.slice(0, 120);
    } else if (pasted.trim()) {
      text = cleanResumeText(pasted);
    } else {
      return { error: "Upload your resume or paste it as text." };
    }

    let app: typeof schema.applications.$inferSelect;
    try {
      [app] = (await db
        .insert(schema.applications)
        .values({ jobId: job.id, userId: user.id, resumeText: text, resumeFileName: fileName, stage: "screening" })
        .returning()) as [typeof schema.applications.$inferSelect];
    } catch (e) {
      // Two tabs submitting at once: the unique index lets only one through.
      if (isUniqueViolation(e)) {
        const row = await db.query.applications.findFirst({
          where: and(eq(schema.applications.jobId, job.id), eq(schema.applications.userId, user.id)),
          columns: { id: true },
        });
        if (row) return { applicationId: row.id };
      }
      throw e;
    }
    await logEvent(app.id, "applied", `Applied for ${job.title} at ${job.company}.`);

    const { result, profile } = await screenResume(job, text);
    const flags = result.injection.length ? ["Possible prompt injection in resume"] : [];
    await updateApplication(app.id, { screening: result, screenScore: result.score, resumeProfile: profile, flags });
    await logEvent(
      app.id,
      "screened",
      `Screening score ${result.score}/100 (${result.method === "ai" ? "AI rubric + skill match" : "skill match only"}). Pass mark ${result.threshold}.`,
      "internal",
    );

    const who = { name: user.name, email: user.email, job, applicationId: app.id };
    if (result.passed) {
      await moveTo(app, "interview", who, { reason: "passed screening" });
    } else {
      // Never auto-reject: a person reviews anything below the mark or with a flag.
      await moveTo(app, "review", who, { reason: result.injection.length ? "flagged for review" : "below screening mark", quiet: true });
    }
    revalidatePath("/dashboard");
    return { applicationId: app.id };
  } catch (e) {
    if (e instanceof ResumeError || e instanceof RateLimitError || e instanceof AuthError) return { error: e.message };
    console.error("apply failed", e);
    return { error: "Something went wrong while submitting. Please try again." };
  }
}

export async function withdrawApplication(applicationId: string) {
  const user = await assertUser();
  if (!isUuid(applicationId)) throw new Error("Application not found.");
  const app = await db.query.applications.findFirst({
    where: and(eq(schema.applications.id, applicationId), eq(schema.applications.userId, user.id)),
  });
  if (!app) throw new Error("Application not found.");
  if (["hired", "rejected", "withdrawn"].includes(app.stage)) return;
  await updateApplication(app.id, { stage: "withdrawn" });
  await logEvent(app.id, "withdrawn", "You withdrew this application.");
  revalidatePath(`/applications/${app.id}`);
  revalidatePath("/dashboard");
}
