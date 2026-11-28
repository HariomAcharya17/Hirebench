"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { assertUser, createSession, destroyAllSessions, destroySession, isStaff } from "@/lib/server/auth";
import { burnPasswordCheck, hashPassword, verifyPassword } from "@/lib/server/password";
import { clientIp, rateLimit, RateLimitError } from "@/lib/server/ratelimit";

export type FormState = { error?: string; fields?: Record<string, string>; ok?: string } | undefined;

const email = z.string().trim().toLowerCase().email("Enter a valid email address.").max(200);
const password = z
  .string()
  .min(10, "Use at least 10 characters.")
  .max(200, "That password is too long.")
  .refine((p) => /[a-zA-Z]/.test(p) && /[^a-zA-Z]/.test(p), "Mix letters with numbers or symbols.");

/** Only allow redirects to paths on this site. */
function safeNext(next: FormDataEntryValue | null, fallback: string) {
  const s = typeof next === "string" ? next : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : fallback;
}

export async function signup(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z
    .object({ name: z.string().trim().min(2, "Enter your name.").max(80), email, password })
    .safeParse({ name: form.get("name"), email: form.get("email"), password: form.get("password") });
  const fields = { name: String(form.get("name") ?? ""), email: String(form.get("email") ?? "") };
  if (!parsed.success) return { error: parsed.error.issues[0]!.message, fields };

  try {
    await rateLimit(`signup:${await clientIp()}`, 10, 3600);
  } catch (e) {
    if (e instanceof RateLimitError) return { error: e.message, fields };
    throw e;
  }

  const existing = await db.query.users.findFirst({ where: eq(schema.users.email, parsed.data.email), columns: { id: true } });
  if (existing) return { error: "An account with this email already exists. Sign in instead.", fields };

  // Everyone signs up as a candidate. Recruiter access is granted by an admin.
  const [user] = await db
    .insert(schema.users)
    .values({ name: parsed.data.name, email: parsed.data.email, passwordHash: await hashPassword(parsed.data.password), role: "candidate" })
    .returning({ id: schema.users.id });
  await createSession(user!.id);
  redirect(safeNext(form.get("next"), "/dashboard"));
}

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z.object({ email, password: z.string().min(1, "Enter your password.").max(200) }).safeParse({
    email: form.get("email"),
    password: form.get("password"),
  });
  const fields = { email: String(form.get("email") ?? "") };
  if (!parsed.success) return { error: parsed.error.issues[0]!.message, fields };

  try {
    // Per account and per network, so neither guessing one password nor spraying many accounts works.
    await rateLimit(`login:${parsed.data.email}`, 8, 900);
    await rateLimit(`login-ip:${await clientIp()}`, 40, 900);
  } catch (e) {
    if (e instanceof RateLimitError) return { error: e.message, fields };
    throw e;
  }

  const user = await db.query.users.findFirst({ where: eq(schema.users.email, parsed.data.email) });
  if (!user) {
    await burnPasswordCheck(parsed.data.password);
    return { error: "Email or password is incorrect.", fields };
  }
  if (!(await verifyPassword(parsed.data.password, user.passwordHash))) return { error: "Email or password is incorrect.", fields };

  await createSession(user.id);
  redirect(safeNext(form.get("next"), isStaff(user) ? "/recruit" : "/dashboard"));
}

export async function logout() {
  await destroySession();
  redirect("/");
}

export async function updateProfile(_: FormState, form: FormData): Promise<FormState> {
  const user = await assertUser();
  const parsed = z
    .object({ name: z.string().trim().min(2, "Enter your name.").max(80), headline: z.string().trim().max(120) })
    .safeParse({ name: form.get("name"), headline: form.get("headline") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0]!.message };
  await db.update(schema.users).set({ name: parsed.data.name, headline: parsed.data.headline || null }).where(eq(schema.users.id, user.id));
  return { ok: "Profile saved." };
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const user = await assertUser();
  const parsed = z.object({ current: z.string().min(1, "Enter your current password."), next: password }).safeParse({
    current: form.get("current"),
    next: form.get("next"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]!.message };
  try {
    await rateLimit(`pw:${user.id}`, 5, 900);
  } catch (e) {
    if (e instanceof RateLimitError) return { error: e.message };
    throw e;
  }
  const row = await db.query.users.findFirst({ where: eq(schema.users.id, user.id) });
  if (!row || !(await verifyPassword(parsed.data.current, row.passwordHash))) return { error: "Your current password is incorrect." };
  await db.update(schema.users).set({ passwordHash: await hashPassword(parsed.data.next) }).where(eq(schema.users.id, user.id));
  // Sign out other devices, keep this one.
  await destroyAllSessions(user.id);
  await createSession(user.id);
  return { ok: "Password changed. Other devices were signed out." };
}
