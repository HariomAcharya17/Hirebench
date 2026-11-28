"use client";

import { AlertCircle, ChevronDown, Clock, Loader2, Mic, Send, Square, Volume2, VolumeX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { reportInterviewIntegrity, sendAnswer } from "@/app/actions/interview";
import { mmss, useCountdown, useIntegrity, useRecorder, useSpeaker } from "@/components/hooks";
import { Button, Callout, Card, cn, Kbd, Progress } from "@/components/ui";
import type { InterviewView } from "@/lib/server/interviewFlow";

const MAX = 4000;

export function InterviewRoom({
  applicationId,
  interviewId,
  initial,
  job,
  voice,
  candidate,
}: {
  applicationId: string;
  interviewId: string;
  initial: InterviewView;
  job: { title: string; company: string };
  voice: boolean;
  candidate: string;
}) {
  const router = useRouter();
  const [view, setView] = useState(initial);
  const [answer, setAnswer] = useState("");
  const [source, setSource] = useState<"text" | "voice">("text");
  const [sending, setSending] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tts, setTts] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const left = useCountdown(view.deadlineAt, view.serverNow);
  const recorder = useRecorder(180);
  const speaker = useSpeaker();
  const box = useRef<HTMLTextAreaElement>(null);
  const turn = view.turn;

  useIntegrity((d) => void reportInterviewIntegrity(interviewId, d), view.status === "active");

  // Read each new question aloud, prefixed by Ava's short reply to the last answer.
  const spokenFor = useRef<string | null>(null);
  useEffect(() => {
    if (!turn || spokenFor.current === turn.turnId) return;
    spokenFor.current = turn.turnId;
    if (tts) speaker.speak([view.reply, turn.question].filter(Boolean).join(" "));
    box.current?.focus();
  }, [turn, view.reply, tts, speaker]);

  useEffect(() => {
    if (view.status !== "active") router.refresh();
  }, [view.status, router]);

  // When time runs out, reload after the grace period so the server closes the interview.
  useEffect(() => {
    if (left === 0 && view.status === "active") {
      const t = setTimeout(() => router.refresh(), 16000);
      return () => clearTimeout(t);
    }
  }, [left, view.status, router]);

  const submit = useCallback(async () => {
    if (!turn || sending) return;
    const text = answer.trim();
    if (!text) {
      setError("Type or record an answer first. If you don't know, it's fine to say so and explain how you'd find out.");
      return;
    }
    setSending(true);
    setError(null);
    speaker.cancel();
    const r = await sendAnswer({ interviewId, turnId: turn.turnId, answer: text, source });
    setSending(false);
    if (!r.ok) return setError(r.error);
    setAnswer("");
    setSource("text");
    setView(r.data);
  }, [turn, sending, answer, interviewId, source, speaker]);

  const toggleRecord = async () => {
    setError(null);
    if (recorder.state === "recording") {
      const blob = await recorder.stop();
      if (!blob || blob.size < 2000) return setError("That recording was too short. Hold the button a little longer, or type instead.");
      setTranscribing(true);
      try {
        const form = new FormData();
        form.append("audio", blob, "answer.webm");
        form.append("interviewId", interviewId);
        const res = await fetch("/api/transcribe", { method: "POST", body: form });
        const data = (await res.json()) as { text?: string; error?: string };
        if (!res.ok || !data.text) throw new Error(data.error || "We couldn't hear anything. Try again or type your answer.");
        setAnswer((a) => (a.trim() ? `${a.trim()} ${data.text}` : data.text!).slice(0, MAX));
        setSource("voice");
        box.current?.focus();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Transcription failed.");
      } finally {
        setTranscribing(false);
      }
    } else {
      speaker.cancel();
      const ok = await recorder.start();
      if (!ok) setError("Microphone access is blocked. Allow it in your browser settings, or type your answer.");
    }
  };

  if (!turn) {
    return (
      <div className="grid flex-1 place-items-center p-10 text-muted">
        <div className="flex items-center gap-2"><Loader2 className="size-4 animate-spin" /> Wrapping up your interview…</div>
      </div>
    );
  }

  const lowTime = left <= 120;
  const progress = (turn.index + (turn.kind === "follow_up" ? 0.5 : 0)) / turn.total;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-6 sm:py-10">
      {/* Status bar */}
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between text-[12.5px] text-muted">
            <span className="truncate">{job.company} · {job.title}</span>
            <span>Question {turn.index + 1} of {turn.total}{turn.kind === "follow_up" && " · follow-up"}</span>
          </div>
          <Progress value={progress} className="mt-2" />
        </div>
        <div className={cn("flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[13px] tabular-nums", lowTime ? "border-bad/30 bg-bad-soft text-bad" : "border-border bg-surface text-muted")} aria-live="polite" title="Time left">
          <Clock className="size-3.5" /> {mmss(left)}
        </div>
      </div>

      {/* Interviewer */}
      <div className="mt-8 flex gap-4">
        <div className="relative shrink-0">
          <div className={cn("grid size-12 place-items-center rounded-full bg-gradient-to-br from-accent to-[#7c3aed] text-[15px] font-semibold text-white transition", speaker.speaking && "ring-4 ring-accent/25")}>A</div>
          {speaker.speaking && <span className="absolute -right-0.5 -bottom-0.5 size-3.5 animate-pulse rounded-full border-2 border-bg bg-good" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[13px] text-muted">
            <span className="font-medium text-text">Ava</span> AI interviewer
            {speaker.supported && (
              <button type="button" onClick={() => (tts ? (speaker.cancel(), setTts(false)) : (setTts(true), speaker.speak(turn.question)))} className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12.5px] hover:bg-surface-2 hover:text-text" aria-pressed={tts}>
                {tts ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />} {tts ? "Voice on" : "Voice off"}
              </button>
            )}
          </div>
          {view.reply && <p className="mt-2 text-[14.5px] text-muted">{view.reply}</p>}
          <p key={turn.turnId} className="mt-2 animate-[fadein_.4s_ease] text-[21px] leading-snug font-medium tracking-tight text-balance sm:text-[23px]">{turn.question}</p>
          {speaker.supported && !speaker.speaking && (
            <button type="button" onClick={() => speaker.speak(turn.question)} className="mt-2 text-[12.5px] text-accent hover:underline">
              Hear the question again
            </button>
          )}
        </div>
      </div>

      {/* Answer */}
      <Card className="mt-8 overflow-hidden focus-within:border-accent focus-within:ring-4 focus-within:ring-[var(--ring)]">
        <textarea
          ref={box}
          value={answer}
          onChange={(e) => {
            setAnswer(e.target.value.slice(0, MAX));
            if (!e.target.value) setSource("text");
          }}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              void submit();
            }
          }}
          rows={7}
          disabled={sending}
          placeholder={voice ? "Speak with the microphone or type your answer…" : "Type your answer…"}
          className="block w-full resize-none bg-transparent px-4 pt-4 text-[15.5px] leading-relaxed placeholder:text-faint focus:outline-none"
          aria-label="Your answer"
        />
        <div className="flex flex-wrap items-center gap-2 border-t border-border bg-surface-2/60 px-3 py-2.5">
          {voice && (
            <Button
              variant={recorder.state === "recording" ? "danger" : "secondary"}
              onClick={toggleRecord}
              disabled={sending || transcribing}
              loading={transcribing}
              icon={recorder.state === "recording" ? <Square className="fill-current" /> : <Mic />}
              className={cn(recorder.state === "recording" && "recording")}
            >
              {transcribing ? "Transcribing…" : recorder.state === "recording" ? `Stop · ${mmss(recorder.seconds)}` : answer ? "Add by voice" : "Answer by voice"}
            </Button>
          )}
          <span className="text-[12px] text-faint tabular-nums">{answer.length > MAX * 0.8 ? `${answer.length}/${MAX}` : source === "voice" ? "Transcribed: check and edit before sending" : ""}</span>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-[12px] text-faint sm:inline"><Kbd>⌘</Kbd> <Kbd>Enter</Kbd></span>
            <Button variant="primary" onClick={submit} loading={sending} disabled={recorder.state === "recording" || transcribing} icon={<Send />}>
              {sending ? "Sending" : "Send answer"}
            </Button>
          </div>
        </div>
      </Card>

      {error && <Callout tone="bad" icon={<AlertCircle />} className="mt-3">{error}</Callout>}
      {lowTime && left > 0 && <Callout tone="warn" icon={<Clock />} className="mt-3">Less than two minutes left. Send what you have.</Callout>}
      {left === 0 && <Callout tone="warn" icon={<Clock />} className="mt-3">Time&apos;s up. Send your answer now, it will still be saved for a few seconds.</Callout>}

      <p className="mt-4 text-center text-[12.5px] text-faint">Tip: explain your reasoning. &ldquo;I don&apos;t know, but here&apos;s how I&apos;d find out&rdquo; is a good answer too.</p>

      {view.history.length > 0 && (
        <div className="mt-8">
          <button type="button" onClick={() => setShowHistory((s) => !s)} className="flex items-center gap-1.5 text-[13px] text-muted hover:text-text" aria-expanded={showHistory}>
            <ChevronDown className={cn("size-4 transition", showHistory && "rotate-180")} /> Your previous answers ({view.history.length})
          </button>
          {showHistory && (
            <div className="mt-3 space-y-3">
              {view.history.map((h, i) => (
                <div key={i} className="rounded-xl border border-border bg-surface p-4 text-[13.5px]">
                  <div className="font-medium">{h.question}</div>
                  <p className="mt-1.5 whitespace-pre-line text-muted">{h.answer}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <span className="sr-only">Interview for {candidate}, application {applicationId}</span>
    </div>
  );
}
