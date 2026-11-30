import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { AIError, transcribe } from "@/lib/server/ai";
import { getUser } from "@/lib/server/auth";
import { vocabularyFor } from "@/lib/server/interview";
import { ownedApplication } from "@/lib/server/interviewFlow";
import { ownedPractice, practiceJob } from "@/lib/server/practice";
import { rateLimit, RateLimitError } from "@/lib/server/ratelimit";
import { isUuid } from "@/lib/text";

const MAX_AUDIO = 10 * 1024 * 1024;

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please sign in again." }, { status: 401 });

  // Same-origin only.
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return Response.json({ error: "Bad origin." }, { status: 403 });
  if (Number(req.headers.get("content-length") || 0) > MAX_AUDIO + 100_000) return Response.json({ error: "Recording is too long. Keep answers under 3 minutes." }, { status: 413 });

  try {
    await rateLimit(`stt:${user.id}`, 60, 3600);
  } catch (e) {
    if (e instanceof RateLimitError) return Response.json({ error: e.message }, { status: 429 });
    throw e;
  }

  const form = await req.formData().catch(() => null);
  const audio = form?.get("audio");
  const interviewId = String(form?.get("interviewId") ?? "");
  const practice = form?.get("kind") === "practice";
  if (!(audio instanceof Blob) || audio.size === 0) return Response.json({ error: "No recording received." }, { status: 400 });
  if (audio.size > MAX_AUDIO) return Response.json({ error: "Recording is too long. Keep answers under 3 minutes." }, { status: 413 });
  if (!/^audio\/|^video\/webm/.test(audio.type)) return Response.json({ error: "Unsupported recording format." }, { status: 415 });

  if (!isUuid(interviewId)) return Response.json({ error: "This interview isn't active." }, { status: 403 });

  if (practice) {
    const s = await ownedPractice(user.id, interviewId);
    if (!s || s.status !== "active") return Response.json({ error: "This interview isn't active." }, { status: 403 });
    try {
      return Response.json({ text: await transcribe(audio, vocabularyFor(practiceJob(s), null)) });
    } catch (e) {
      if (e instanceof AIError) return Response.json({ error: e.message }, { status: e.status });
      console.error(e);
      return Response.json({ error: "Couldn't transcribe that recording." }, { status: 500 });
    }
  }

  const iv = await db.query.interviews.findFirst({ where: eq(schema.interviews.id, interviewId) });
  const owned = iv ? await ownedApplication(user.id, iv.applicationId) : null;
  if (!iv || !owned || iv.status !== "active") return Response.json({ error: "This interview isn't active." }, { status: 403 });

  try {
    const text = await transcribe(audio, vocabularyFor(owned.job, owned.app.resumeProfile ?? null), iv.language);
    return Response.json({ text });
  } catch (e) {
    if (e instanceof AIError) return Response.json({ error: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ error: "Couldn't transcribe that recording." }, { status: 500 });
  }
}
