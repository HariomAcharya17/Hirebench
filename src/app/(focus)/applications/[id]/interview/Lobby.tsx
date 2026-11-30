"use client";

import { AlertCircle, CheckCircle2, Clock, Headphones, Keyboard, Mic, MicOff, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { beginInterview } from "@/app/actions/interview";
import { Button, Callout, Card, cn } from "@/components/ui";
import { INTERVIEW_LANGUAGES, type InterviewLanguage, LANGUAGE_LABELS } from "@/lib/languages";

export function Lobby({ applicationId, job }: { applicationId: string; job: { title: string; company: string; questions: number; minutes: number } }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [mic, setMic] = useState<"idle" | "testing" | "ok" | "denied">("idle");
  const [level, setLevel] = useState(0);
  const [language, setLanguage] = useState<InterviewLanguage>("en");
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
      const r = await beginInterview(applicationId, language);
      if (!r.ok) setError(r.error);
      else router.refresh();
    });

  const rules = [
    { icon: Clock, text: `${job.questions} questions, ${job.minutes} minutes. The timer starts when you begin and keeps running if you leave.` },
    { icon: Mic, text: "It's a live voice conversation, like a video call. Just talk: Ava replies when you pause. You can also type at any time." },
    { icon: Keyboard, text: "Not sure of an answer? Say so. Ava will explain it and help you work through it. You can ask her questions too." },
    { icon: Headphones, text: "Use Chrome, Edge or Safari, a quiet room and headphones. Think out loud: explain your reasoning and trade-offs." },
    { icon: ShieldCheck, text: "Use your own words. Tab switches and pasted text are noted for the hiring team." },
  ];

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-12 sm:py-16">
      <div className="text-[13px] text-muted">{job.company} · {job.title}</div>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">Your AI interview</h1>
      <p className="mt-2 text-muted">You&apos;ll talk with Ava, an AI interviewer who has read your resume. She&apos;ll ask about your projects, internships, skills and certifications, and about this role.</p>

      <Card className="mt-8 divide-y divide-border">
        {rules.map((r) => (
          <div key={r.text} className="flex gap-3.5 p-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-text"><r.icon className="size-4" /></span>
            <p className="pt-1.5 text-[14px] leading-relaxed">{r.text}</p>
          </div>
        ))}
      </Card>

      <Card className="mt-4 flex flex-wrap items-center gap-4 p-4">
        <div className="flex-1">
          <div className="text-[14px] font-medium">Interview language</div>
          <div className="text-[13px] text-muted">Ava will ask and listen in this language. In Hindi you can mix in English (Hinglish) anytime.</div>
        </div>
        <div role="radiogroup" aria-label="Interview language" className="flex rounded-full bg-surface-3 p-1">
          {INTERVIEW_LANGUAGES.map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={language === l}
              onClick={() => setLanguage(l)}
              className={cn("rounded-full px-4 py-1.5 text-[13.5px] font-medium transition", language === l ? "bg-accent text-[#fffefc] shadow-sm dark:text-[#131211]" : "text-muted hover:text-text")}
            >
              {LANGUAGE_LABELS[l].native}
            </button>
          ))}
        </div>
      </Card>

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
