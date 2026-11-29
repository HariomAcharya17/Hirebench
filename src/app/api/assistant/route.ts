import { z } from "zod";
import { AIError } from "@/lib/server/ai";
import { assistantReply, MAX_HISTORY, MAX_MESSAGE_CHARS } from "@/lib/server/assistant";
import { getUser } from "@/lib/server/auth";
import { clientIp, rateLimit, RateLimitError } from "@/lib/server/ratelimit";

export const maxDuration = 60;

const Input = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(MAX_MESSAGE_CHARS * 3) }))
    .min(1)
    .max(40)
    .refine((m) => m[m.length - 1]!.role === "user", "Ask a question first.")
    .refine((m) => m[m.length - 1]!.content.length <= MAX_MESSAGE_CHARS, `Messages can be up to ${MAX_MESSAGE_CHARS} characters.`),
});

/** Streams the help assistant's reply as plain text. Open to visitors, rate limited per account or network. */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return Response.json({ error: "Bad origin." }, { status: 403 });

  const parsed = Input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message ?? "Bad request." }, { status: 400 });

  const user = await getUser();
  try {
    await rateLimit(`assistant:${user ? user.id : await clientIp()}`, 40, 3600);
  } catch (e) {
    if (e instanceof RateLimitError) return Response.json({ error: e.message }, { status: 429 });
    throw e;
  }

  const history = parsed.data.messages.slice(-MAX_HISTORY);
  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of assistantReply(history, req.signal)) controller.enqueue(enc.encode(chunk));
      } catch (e) {
        if (!(e instanceof AIError)) console.error(e);
        const msg = e instanceof AIError ? e.message : "Something went wrong. Please try again.";
        try {
          controller.enqueue(enc.encode(`\n\n${msg}`));
        } catch {
          /* client went away */
        }
      } finally {
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
