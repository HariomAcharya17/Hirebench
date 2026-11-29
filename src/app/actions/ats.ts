"use server";

import { z } from "zod";
import { keywordsFor, scoreResume, type AtsResult } from "@/lib/ats";
import { roleByKey } from "@/lib/practiceRoles";
import { atsAdvice, type AtsAdvice } from "@/lib/server/atsAdvice";
import { getUser } from "@/lib/server/auth";
import { getJobBySlug } from "@/lib/server/queries";
import { clientIp, rateLimit, RateLimitError } from "@/lib/server/ratelimit";
import { cleanResumeText, extractResumeText, ResumeError } from "@/lib/server/resume";

export type AtsResponse = { ok: true; result: AtsResult; advice: AtsAdvice | null; text: string } | { ok: false; error: string };

const Target = z.object({
  roleKey: z.string().max(40).optional(),
  jobSlug: z.string().max(120).optional(),
  jobDescription: z.string().max(12_000).optional(),
});

/** Scores a resume (upload or pasted text) against a role, an open job or a pasted job description. */
export async function checkAts(form: FormData): Promise<AtsResponse> {
  try {
    const user = await getUser();
    await rateLimit(`ats:${user ? user.id : await clientIp()}`, 20, 3600);

    const file = form.get("resume");
    const pasted = String(form.get("resumeText") ?? "");
    const text = file instanceof File && file.size > 0 ? await extractResumeText(file) : pasted.trim() ? cleanResumeText(pasted) : null;
    if (!text) return { ok: false, error: "Upload your resume or paste it as text." };

    const t = Target.parse({
      roleKey: form.get("roleKey") || undefined,
      jobSlug: form.get("jobSlug") || undefined,
      jobDescription: String(form.get("jobDescription") ?? "").trim() || undefined,
    });

    let target = "your resume";
    let keywords: string[] = [];
    let jd = "";
    if (t.jobDescription && t.jobDescription.length > 80) {
      jd = t.jobDescription;
      target = "the job description";
      keywords = keywordsFor(jd);
    } else if (t.jobSlug) {
      const job = await getJobBySlug(t.jobSlug);
      if (job && job.status === "open") {
        jd = `${job.title}\n${job.description}\nSkills: ${job.skills.join(", ")}`;
        target = `${job.title} at ${job.company}`;
        keywords = keywordsFor(jd, [...job.skills, ...job.niceToHave]);
      }
    } else if (t.roleKey) {
      const role = roleByKey(t.roleKey);
      if (role) {
        target = role.title;
        keywords = [...role.skills, ...role.niceToHave];
        jd = `${role.title}. ${role.focus}`;
      }
    }
    if (!keywords.length) return { ok: false, error: jd ? "We couldn't find skills in that job description. Paste the full posting, or pick a role instead." : "Pick a target role, an open job, or paste a job description." };

    const result = scoreResume(text, { keywords, target });
    const advice = await atsAdvice(text, result, jd);
    return { ok: true, result, advice, text };
  } catch (e) {
    if (e instanceof ResumeError || e instanceof RateLimitError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "Something went wrong while checking. Please try again." };
  }
}
