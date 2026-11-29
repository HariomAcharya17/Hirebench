"use server";

import { revalidatePath } from "next/cache";
import { AIError } from "@/lib/server/ai";
import { assertUser, AuthError } from "@/lib/server/auth";
import { finishPractice, ownedPractice, PracticeInput, startPractice } from "@/lib/server/practice";
import { rateLimit, RateLimitError } from "@/lib/server/ratelimit";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

function fail(e: unknown): { ok: false; error: string } {
  if (e instanceof AuthError || e instanceof RateLimitError || e instanceof AIError) return { ok: false, error: e.message };
  if (e instanceof Error && e.name === "ZodError") return { ok: false, error: "Check the options and try again." };
  if (e instanceof Error && e.message.length < 120) return { ok: false, error: e.message };
  console.error(e);
  return { ok: false, error: "Something went wrong. Please try again." };
}

export async function beginPractice(input: unknown): Promise<Result<{ id: string }>> {
  try {
    const user = await assertUser();
    await rateLimit(`practice-start:${user.id}`, 12, 3600);
    const s = await startPractice(user, PracticeInput.parse(input));
    revalidatePath("/practice");
    return { ok: true, data: { id: s.id } };
  } catch (e) {
    return fail(e);
  }
}

/** Ends a mock interview early and builds the report from what was answered. */
export async function endPractice(id: string): Promise<Result<null>> {
  try {
    const user = await assertUser();
    const s = await ownedPractice(user.id, id);
    if (!s) return { ok: false, error: "Mock interview not found." };
    await finishPractice(s, "completed");
    revalidatePath(`/practice/${id}`);
    return { ok: true, data: null };
  } catch (e) {
    return fail(e);
  }
}
