"use client";

import { AlertCircle, CheckCircle2, Clock, Headphones, Keyboard, Mic, MicOff, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { beginInterview } from "@/app/actions/interview";
import { Button, Callout, Card, cn } from "@/components/ui";

export function Lobby({ applicationId, job, voice }: { applicationId: string; job: { title: string; company: string; questions: number; minutes: number }; voice: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [mic, setMic] = useState<"idle" | "testing" | "ok" | "denied">("idle");
  const [level, setLevel] = useState(0);
  const stopRef = useRef<() => void>(() => {});

  useEffect(() => () => stopRef.current(), []);

  const testMic = async () => {
    setMic("testing");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      ctx.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      let raf = 0;
      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (const v of data) peak = Math.max(peak, Math.abs(v - 128));
        setLevel(peak / 128);
        raf = requestAnimationFrame(tick);
      };
      tick();
      setMic("ok");
      stopRef.current = () => {
        cancelAnimationFrame(raf);
        stream.getTracks().forEach((t) => t.stop());
        void ctx.close();
      };
      setTimeout(() => stopRef.current(), 8000);
    } catch {
      setMic("denied");
    }
  };

  const go = () =>
    start(async () => {
      setError(null);
      stopRef.current();
      const r = await beginInterview(applicationId);
      if (!r.ok) setError(r.error);
      else router.refresh();
    });

  const rules = [
    { icon: Clock, text: `${job.questions} questions, ${job.minutes} minutes. The timer starts when you begin and keeps running if you leave.` },
    { icon: voice ? Mic : Keyboard, text: voice ? "Answer by speaking or typing. You can review and edit a voice answer before sending it." : "Type your answers. Voice answers aren't available on this site right now." },
    { icon: Headphones, text: "Find a quiet place. Think out loud: explain your reasoning, trade-offs and what you'd do differently." },
    { icon: ShieldCheck, text: "Use your own words. Tab switches and pasted text are noted for the hiring team." },
  ];

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-12 sm:py-16">
      <div className="text-[13px] text-muted">{job.company} · {job.title}</div>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">Your AI interview</h1>
      <p className="mt-2 text-muted">You&apos;ll talk with Ava, an AI interviewer. She&apos;ll ask about your projects and the skills this role needs, and may ask a short follow-up.</p>

      <Card className="mt-8 divide-y divide-border">
        {rules.map((r) => (
          <div key={r.text} className="flex gap-3.5 p-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-text"><r.icon className="size-4" /></span>
            <p className="pt-1.5 text-[14px] leading-relaxed">{r.text}</p>
          </div>
        ))}
      </Card>

      {voice && (
        <Card className="mt-4 flex flex-wrap items-center gap-4 p-4">
          <div className="flex-1">
            <div className="text-[14px] font-medium">Microphone check</div>
            <div className="text-[13px] text-muted">
              {mic === "ok" ? "Say something: the bar should move." : mic === "denied" ? "Microphone blocked. Allow it in your browser, or type your answers." : "Optional, but recommended for voice answers."}
            </div>
            {mic === "ok" && (
              <div className="mt-2 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-surface-3">
                <div className="h-full rounded-full bg-good transition-[width] duration-75" style={{ width: `${Math.min(100, level * 260)}%` }} />
              </div>
            )}
          </div>
          <Button onClick={testMic} disabled={mic === "testing"} icon={mic === "denied" ? <MicOff /> : mic === "ok" ? <CheckCircle2 className="text-good" /> : <Mic />}>
            {mic === "ok" ? "Test again" : "Test microphone"}
          </Button>
        </Card>
      )}

      {error && <Callout tone="bad" icon={<AlertCircle />} className="mt-4">{error}</Callout>}

      <div className={cn("mt-8 flex flex-col items-center gap-3")}>
        <Button variant="primary" size="lg" className="w-full sm:w-auto sm:min-w-64" loading={pending} onClick={go}>
          {pending ? "Preparing your questions…" : "I'm ready, start the interview"}
        </Button>
        <p className="text-[12.5px] text-faint">Preparing takes a few seconds: questions are tailored to your resume.</p>
      </div>
    </div>
  );
}
