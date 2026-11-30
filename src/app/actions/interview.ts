"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertUser, AuthError } from "@/lib/server/auth";
import { INTERVIEW_LANGUAGES } from "@/lib/languages";
import { AIError } from "@/lib/server/ai";
import { recordInterviewIntegrity, startInterview, viewOf, type InterviewView } from "@/lib/server/interviewFlow";
import { rateLimit, RateLimitError } from "@/lib/server/ratelimit";

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

function fail(e: unknown): { ok: false; error: string } {
  if (e instanceof AuthError || e instanceof RateLimitError || e instanceof AIError) return { ok: false, error: e.message };
  if (e instanceof Error && e.message.length < 120) return { ok: false, error: e.message };
  console.error(e);
  return { ok: false, error: "Something went wrong. Please try again." };
}

export async function beginInterview(applicationId: string, language: string = "en"): Promise<Result<InterviewView>> {
  try {
    const user = await assertUser();
    await rateLimit(`iv-start:${user.id}`, 10, 3600);
    const iv = await startInterview(z.string().uuid().parse(applicationId), user, z.enum(INTERVIEW_LANGUAGES).catch("en").parse(language));
    revalidatePath(`/applications/${applicationId}`);
    return { ok: true, data: await viewOf(iv) };
  } catch (e) {
    return fail(e);
  }
}

const Integrity = z.object({
  tabSwitches: z.number().int().min(0).max(100).optional(),
  pastes: z.number().int().min(0).max(100).optional(),
  pastedChars: z.number().int().min(0).max(100_000).optional(),
  focusLostMs: z.number().int().min(0).max(3_600_000).optional(),
});

export async function reportInterviewIntegrity(interviewId: string, delta: z.input<typeof Integrity>) {
  const user = await assertUser();
  const d = Integrity.safeParse(delta);
  if (!d.success || !z.string().uuid().safeParse(interviewId).success) return;
  await rateLimit(`iv-int:${user.id}`, 120, 3600).catch(() => null);
  await recordInterviewIntegrity(user.id, interviewId, d.data);
}
