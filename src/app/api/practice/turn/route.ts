import { after } from "next/server";
import { z } from "zod";
import { AIError } from "@/lib/server/ai";
import { getUser } from "@/lib/server/auth";
import { MAX_ANSWER_CHARS } from "@/lib/server/interview";
import { respondPracticeTurn } from "@/lib/server/practice";
import { rateLimit, RateLimitError } from "@/lib/server/ratelimit";

export const maxDuration = 60;

const Input = z.object({
  interviewId: z.string().uuid(),
  turnId: z.string().uuid(),
  answer: z.string().trim().min(1, "Say or type something first.").max(MAX_ANSWER_CHARS, `Replies can be up to ${MAX_ANSWER_CHARS} characters.`),
  source: z.enum(["text", "voice"]),
});

/** Same stream format as /api/interview/turn, for mock interviews. `interviewId` is the practice session id. */
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return Response.json({ error: "Bad origin." }, { status: 403 });

  const parsed = Input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message ?? "Bad request." }, { status: 400 });
  try {
    await rateLimit(`practice-answer:${user.id}`, 150, 3600);
  } catch (e) {
    if (e instanceof RateLimitError) return Response.json({ error: e.message }, { status: 429 });
    throw e;
  }

  const background: Promise<unknown>[] = [];
  after(async () => {
    for (let i = 0; i < background.length; i++) await background[i];
  });

  const { interviewId, turnId, answer, source } = parsed.data;
  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (obj: unknown) => {
        try {
          controller.enqueue(enc.encode(JSON.stringify(obj) + "\n"));
        } catch {
          /* client went away */
        }
      };
      try {
        const view = await respondPracticeTurn(user, interviewId, turnId, answer, source, { onText: (v) => send({ t: "text", v }), defer: (p) => void background.push(p) });
        send({ t: "done", view });
      } catch (e) {
        const msg = e instanceof AIError || (e instanceof Error && e.message.length < 120) ? (e as Error).message : "Something went wrong. Please try again.";
        if (!(e instanceof AIError)) console.error(e);
        send({ t: "error", error: msg });
      } finally {
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" } });
}
