"use client";

import { ArrowUp, MessageSquareText, RotateCcw, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "./ui";

interface Msg {
  role: "user" | "assistant";
  content: string;
}

const MAX_CHARS = 1000;
const SUGGESTIONS = ["Remote jobs for React developers", "Internships for freshers", "How does the AI interview work?", "Tips to prepare for the coding round"];
const GREETING: Msg = { role: "assistant", content: "Hi, I can help you find a role that fits and explain how applying works. What kind of job are you looking for?" };

/** Renders markdown links to pages on this site, list items and line breaks. Nothing else is interpreted. */
function RichText({ text }: { text: string }) {
  const lines = text.split("\n");
  const inline = (line: string, key: number): ReactNode[] => {
    const out: ReactNode[] = [];
    const re = /\[([^\]]+)\]\((\/[^)\s]*)\)|\*\*([^*]+)\*\*/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(line))) {
      if (m.index > last) out.push(line.slice(last, m.index));
      if (m[1] && m[2] && !m[2].startsWith("//"))
        out.push(
          <Link key={`${key}-${m.index}`} href={m[2]} className="font-medium text-highlight underline decoration-highlight/30 underline-offset-2 hover:decoration-highlight">
            {m[1]}
          </Link>,
        );
      else if (m[3]) out.push(<strong key={`${key}-${m.index}`} className="font-semibold">{m[3]}</strong>);
      else out.push(m[0]);
      last = m.index + m[0].length;
    }
    if (last < line.length) out.push(line.slice(last));
    return out;
  };
  return (
    <div className="space-y-1.5">
      {lines.map((l, i) => {
        const item = /^\s*(?:[-*•]|\d+\.)\s+(.*)$/.exec(l);
        if (item) return <div key={i} className="flex gap-2 pl-0.5"><span className="mt-[9px] size-1 shrink-0 rounded-full bg-faint" />{<span>{inline(item[1]!, i)}</span>}</div>;
        if (!l.trim()) return null;
        return <p key={i} className={cn(/^\s/.test(l) && "pl-3 text-muted")}>{inline(l, i)}</p>;
      })}
    </div>
  );
}

export function AssistantWidget() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([GREETING]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const abort = useRef<AbortController | null>(null);

  // The site layout stays mounted across page changes, so the conversation does too.
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [msgs, open]);
  useEffect(() => {
    if (open) field.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function send(text: string) {
    const q = text.trim().slice(0, MAX_CHARS);
    if (!q || busy) return;
    const history = [...msgs.filter((m, i) => !(i === 0 && m.content === GREETING.content) && m.content.trim()), { role: "user" as const, content: q }];
    setMsgs([...msgs, { role: "user", content: q }, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);
    const ctrl = new AbortController();
    abort.current = ctrl;
    const write = (content: string) => setMsgs((cur) => [...cur.slice(0, -1), { role: "assistant", content }]);
    try {
      const res = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: history }), signal: ctrl.signal });
      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => null);
        write(err?.error ?? "Something went wrong. Please try again.");
        return;
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let acc = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        acc += value;
        write(acc);
      }
      if (!acc.trim()) write("I didn't catch that. Could you ask again?");
    } catch {
      if (!ctrl.signal.aborted) write("Couldn't reach the assistant. Check your connection and try again.");
    } finally {
      setBusy(false);
      abort.current = null;
    }
  }

  function reset() {
    abort.current?.abort();
    setMsgs([GREETING]);
    setBusy(false);
  }

  const fresh = msgs.length === 1;

  return (
    <>
      <div
        role="dialog"
        aria-label="Job search assistant"
        aria-hidden={!open}
        inert={!open}
        className={cn(
          "fixed right-3 bottom-20 z-50 flex h-[min(600px,calc(100dvh-7rem))] w-[calc(100vw-1.5rem)] origin-bottom-right flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-pop transition-[opacity,transform] duration-200 ease-out sm:right-6 sm:bottom-24 sm:w-[400px]",
          open ? "translate-y-0 scale-100 opacity-100" : "pointer-events-none translate-y-2 scale-[0.98] opacity-0",
        )}
      >
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <span className="grid size-8 place-items-center rounded-lg bg-highlight/12 text-highlight"><Sparkles className="size-4" /></span>
          <div className="min-w-0 flex-1">
            <div className="text-[14px] font-semibold">Job search assistant</div>
            <div className="text-[12px] text-muted">Finds roles and answers questions about applying</div>
          </div>
          {!fresh && (
            <button type="button" onClick={reset} className="grid size-8 place-items-center rounded-md text-muted transition-colors hover:bg-surface-2 hover:text-text" aria-label="Start a new conversation" title="New conversation">
              <RotateCcw className="size-4" />
            </button>
          )}
          <button type="button" onClick={() => setOpen(false)} className="grid size-8 place-items-center rounded-md text-muted transition-colors hover:bg-surface-2 hover:text-text" aria-label="Close assistant">
            <X className="size-4" />
          </button>
        </div>

        <div ref={scroller} className="scroll-thin flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 text-[14px] leading-relaxed" aria-live="polite">
          {msgs.map((m, i) =>
            m.role === "user" ? (
              <div key={i} className="flex justify-end">
                <p className="max-w-[85%] rounded-xl rounded-br-sm bg-accent px-3.5 py-2 whitespace-pre-wrap text-[#fffefc] dark:text-[#131211]">{m.content}</p>
              </div>
            ) : (
              <div key={i} className="max-w-[92%] text-text">
                {m.content ? (
                  <RichText text={m.content} />
                ) : (
                  <span className="inline-flex gap-1 py-2" aria-label="Thinking">
                    {[0, 1, 2].map((d) => <span key={d} className="size-1.5 animate-pulse rounded-full bg-faint" style={{ animationDelay: `${d * 150}ms` }} />)}
                  </span>
                )}
              </div>
            ),
          )}
          {fresh && (
            <div className="flex flex-wrap gap-2 pt-1">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" onClick={() => send(s)} className="rounded-md border border-border px-2.5 py-1.5 text-left text-[12.5px] text-muted transition-colors hover:border-border-strong hover:bg-surface-2 hover:text-text">
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        <form
          className="border-t border-border p-3"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <div className="flex items-end gap-2 rounded-lg border border-border bg-bg p-1.5 transition-colors focus-within:border-border-strong">
            <textarea
              ref={field}
              rows={1}
              value={input}
              maxLength={MAX_CHARS}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
              placeholder="Ask about jobs, skills or the process"
              aria-label="Message"
              className="max-h-28 min-h-9 flex-1 resize-none bg-transparent px-2 py-1.5 text-[14px] [field-sizing:content] placeholder:text-faint focus:outline-none"
            />
            <button type="submit" disabled={!input.trim() || busy} aria-label="Send" className="grid size-9 shrink-0 place-items-center rounded-md bg-accent text-[#fffefc] transition-opacity disabled:opacity-35 dark:text-[#131211]">
              <ArrowUp className="size-4" />
            </button>
          </div>
          <p className="mt-2 px-1 text-[11.5px] text-faint">AI can make mistakes. Check the job page before you apply.</p>
        </form>
      </div>

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={open ? "Close job search assistant" : "Open job search assistant"}
        className="fixed right-3 bottom-4 z-50 inline-flex h-12 items-center gap-2 rounded-full bg-accent pr-5 pl-4 text-[14px] font-medium text-[#fffefc] shadow-pop transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0 sm:right-6 sm:bottom-6 dark:text-[#131211]"
      >
        {open ? <X className="size-5" /> : <MessageSquareText className="size-5" />}
        <span>{open ? "Close" : "Ask about jobs"}</span>
      </button>
    </>
  );
}
