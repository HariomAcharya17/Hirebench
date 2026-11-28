"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertUser, AuthError } from "@/lib/server/auth";
import { CodingError, codingView, executeCode, finishCoding, recordCodingIntegrity, saveDraft, startCoding, type CodingView } from "@/lib/server/codingFlow";
import { rateLimit, RateLimitError } from "@/lib/server/ratelimit";
import type { CodingResult } from "@/lib/types";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

function fail(e: unknown): { ok: false; error: string } {
  if (e instanceof AuthError || e instanceof RateLimitError || e instanceof CodingError) return { ok: false, error: e.message };
  console.error(e);
  return { ok: false, error: "Something went wrong. Please try again." };
}

export async function beginCoding(applicationId: string): Promise<Result<CodingView>> {
  try {
    const user = await assertUser();
    const round = await startCoding(z.string().uuid().parse(applicationId), user.id);
    revalidatePath(`/applications/${applicationId}`);
    return { ok: true, data: await codingView(round) };
  } catch (e) {
    if (e instanceof Error && !(e instanceof z.ZodError)) return { ok: false, error: e.message };
    return fail(e);
  }
}

const RunInput = z.object({
  roundId: z.string().uuid(),
  problemId: z.string().max(60),
  language: z.enum(["javascript", "python"]),
  code: z.string().max(50_000, "Code is too long (50,000 characters max)."),
  kind: z.enum(["run", "submit"]),
});

export async function runSolution(input: z.input<typeof RunInput>): Promise<Result<CodingResult>> {
  try {
    const user = await assertUser();
    const p = RunInput.safeParse(input);
    if (!p.success) return { ok: false, error: p.error.issues[0]!.message };
    await rateLimit(`code:${user.id}`, 40, 600);
    return { ok: true, data: await executeCode(user.id, p.data.roundId, p.data.problemId, p.data.language, p.data.code, p.data.kind) };
  } catch (e) {
    return fail(e);
  }
}

export async function saveCodeDraft(input: { roundId: string; problemId: string; language: string; code: string }) {
  const user = await assertUser();
  const p = RunInput.omit({ kind: true }).safeParse(input);
  if (!p.success) return;
  await rateLimit(`draft:${user.id}`, 400, 3600).catch(() => null);
  await saveDraft(user.id, p.data.roundId, p.data.problemId, p.data.language, p.data.code);
}

export async function endCoding(roundId: string): Promise<Result<null>> {
  try {
    const user = await assertUser();
    await finishCoding(user.id, z.string().uuid().parse(roundId), "completed");
    return { ok: true, data: null };
  } catch (e) {
    return fail(e);
  }
}

export async function reportCodingIntegrity(roundId: string, delta: { tabSwitches?: number; pastes?: number; pastedChars?: number; focusLostMs?: number }) {
  const user = await assertUser();
  const d = z
    .object({
      tabSwitches: z.number().int().min(0).max(100).optional(),
      pastes: z.number().int().min(0).max(100).optional(),
      pastedChars: z.number().int().min(0).max(100_000).optional(),
      focusLostMs: z.number().int().min(0).max(3_600_000).optional(),
    })
    .safeParse(delta);
  if (!d.success || !z.string().uuid().safeParse(roundId).success) return;
  await recordCodingIntegrity(user.id, roundId, d.data);
}
