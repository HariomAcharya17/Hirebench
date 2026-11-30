"use client";

import { AlertCircle, Captions, CaptionsOff, Clock, Hand, Loader2, Mic, MicOff, PhoneCall, Send, Square, Video, VideoOff, Volume2, VolumeX } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { reportInterviewIntegrity } from "@/app/actions/interview";
import { mmss, useCountdown, useIntegrity, useRecorder } from "@/components/hooks";
import { Avatar } from "@/components/interview/Avatar";
import { Listener, newDriver, recognitionSupported, Speaker, ttsSupported, warmVoices } from "@/components/interview/voice";
import { LogoMark } from "@/components/Logo";
import { cn } from "@/components/ui";
import type { InterviewLanguage } from "@/lib/languages";
import type { InterviewView } from "@/lib/server/interviewFlow";

const MAX = 4000;
const noop = () => () => {};

type Phase = "lobby" | "speaking" | "listening" | "thinking" | "paused" | "ended";
interface Line {
  who: "ava" | "you";
  text: string;
}

export function InterviewRoom({
  interviewId,
  initial,
  job,
  whisper,
  candidate,
  practice = false,
  headerAction,
  language = "en",
}: {
  applicationId?: string;
  interviewId: string;
  initial: InterviewView;
  job: { title: string; company: string };
  whisper: boolean;
  candidate: string;
  /** A mock interview: different endpoint, no integrity tracking. */
  practice?: boolean;
  /** Extra control in the top bar, such as ending a mock interview early. */
  headerAction?: ReactNode;
  /** Language Ava speaks and listens in. */
  language?: InterviewLanguage;
}) {
  const router = useRouter();
  const [view, setView] = useState(initial);
  const [phase, setPhase] = useState<Phase>("lobby");
  const [live, setLive] = useState(""); // what the candidate is saying right now
  const [streaming, setStreaming] = useState<string | null>(null); // Ava's reply as it arrives
  const [caption, setCaption] = useState("");
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [captions, setCaptions] = useState(true);
  const [muted, setMuted] = useState(false);
  const [handsFree, setHandsFree] = useState(true);
  const [camera, setCamera] = useState(false);
  const [micDenied, setMicDenied] = useState(false);
  const srOk = useSyncExternalStore(noop, recognitionSupported, () => true);
  const canHear = srOk && !micDenied;
  const left = useCountdown(view.deadlineAt, view.serverNow);
  const recorder = useRecorder(180);
  const [transcribing, setTranscribing] = useState(false);

  const driver = useMemo(newDriver, []);
  const speaker = useRef<Speaker | null>(null);
  const listener = useRef<Listener | null>(null);
  const viewRef = useRef(view);
  const busy = useRef(false);
  const handsFreeRef = useRef(handsFree);
  const video = useRef<HTMLVideoElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const turn = view.turn;

  useEffect(() => {
    viewRef.current = view;
  }, [view]);
  useEffect(() => {
    handsFreeRef.current = handsFree;
  }, [handsFree]);

  useIntegrity((d) => void reportInterviewIntegrity(interviewId, d), view.status === "active" && !practice);

  // ── Engines ────────────────────────────────────────────────────────
  const listen = useCallback(() => {
    const l = listener.current;
    if (!l || viewRef.current.status !== "active" || !handsFreeRef.current) {
      setPhase(viewRef.current.status === "active" ? "paused" : "ended");
      return;
    }
    setLive("");
    setPhase("listening");
    l.start();
  }, []);

  const submit = useCallback(
    async (text: string, source: "text" | "voice") => {
      const v = viewRef.current;
      const answer = text.trim().slice(0, MAX);
      if (!v.turn || !answer || busy.current) return;
      busy.current = true;
      listener.current?.stop();
      speaker.current?.cancel();
      setError(null);
      setLive("");
      setPhase("thinking");
      driver.state = "thinking";
      // Show the candidate's words right away.
      setView((cur) => ({ ...cur, history: [...cur.history, { question: cur.turn!.question, answer }], turn: cur.turn ? { ...cur.turn, question: "" } : null }));
      setStreaming("");

      const sp = speaker.current!;
      sp.begin();
      let got = "";
      try {
        const res = await fetch(practice ? "/api/practice/turn" : "/api/interview/turn", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ interviewId, turnId: v.turn.turnId, answer, source }),
        });
        if (!res.ok || !res.body) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error || "Couldn't reach the interviewer. Check your connection and try again.");
        }
        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
        let buf = "";
        let final: InterviewView | null = null;
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += value;
          let nl: number;
          while ((nl = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, nl);
            buf = buf.slice(nl + 1);
            if (!line.trim()) continue;
            const msg = JSON.parse(line) as { t: "text"; v: string } | { t: "done"; view: InterviewView } | { t: "error"; error: string };
            if (msg.t === "text") {
              got += msg.v;
              setStreaming(got);
              sp.push(msg.v);
            } else if (msg.t === "done") final = msg.view;
            else throw new Error(msg.error);
          }
        }
        if (!final) throw new Error("The connection dropped. Reload the page to continue where you left off.");
        viewRef.current = final;
        setView(final);
        setStreaming(null);
        // Ready before the last sentence ends, so listening starts the moment Ava stops.
        busy.current = false;
        if (got) sp.end();
        else sp.speakAll(final.turn?.question || final.reply || "");
      } catch (e) {
        sp.cancel();
        driver.state = "idle";
        setStreaming(null);
        setError(e instanceof Error ? e.message : "Something went wrong.");
        // Put the open question back so the candidate can try again.
        setView(v);
        setPhase("paused");
      } finally {
        busy.current = false;
      }
    },
    [driver, interviewId, practice],
  );

  useEffect(() => {
    warmVoices();
    const sp = new Speaker(driver, language);
    sp.onSentence = (s) => setCaption(s);
    sp.onIdle = () => {
      setCaption("");
      if (busy.current) return;
      if (viewRef.current.status !== "active") {
        setPhase("ended");
        setTimeout(() => router.refresh(), 1200);
        return;
      }
      listen();
    };
    speaker.current = sp;
    const l = new Listener(driver, language);
    l.onUpdate = (t) => setLive(t);
    l.onTurn = (t) => void submit(t, "voice");
    l.onError = (kind) => {
      if (kind === "denied") {
        setMicDenied(true);
        setError("Microphone access is blocked. Allow it in your browser's site settings, or type your replies below.");
        setPhase("paused");
      } else if (kind === "network") setError("Speech recognition lost its connection. Keep talking, or type your reply.");
    };
    listener.current = l;
    return () => {
      sp.cancel();
      l.stop();
    };
  }, [driver, language, listen, router, submit]);

  useEffect(() => {
    if (speaker.current) speaker.current.muted = muted;
  }, [muted]);

  // Webcam self-view (never recorded or uploaded).
  useEffect(() => {
    if (!camera) return;
    let stream: MediaStream | null = null;
    navigator.mediaDevices
      ?.getUserMedia({ video: { width: 640, height: 360, facingMode: "user" } })
      .then((s) => {
        stream = s;
        if (video.current) video.current.srcObject = s;
      })
      .catch(() => {
        setCamera(false);
        setError("Camera is blocked or not available. The interview works without it.");
      });
    return () => stream?.getTracks().forEach((t) => t.stop());
  }, [camera]);

  // Keep the transcript scrolled to the latest line.
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [view.history.length, streaming, live]);

  // When time runs out, reload after the grace period so the server closes the interview.
  useEffect(() => {
    if (left === 0 && view.status === "active") {
      const t = setTimeout(() => router.refresh(), 16000);
      return () => clearTimeout(t);
    }
  }, [left, view.status, router]);

  // Spacebar: interrupt Ava, or send now while you're talking.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || (e.target as HTMLElement)?.closest("textarea,input,button")) return;
      e.preventDefault();
      if (phase === "speaking" || driver.state === "speaking") interrupt();
      else if (phase === "listening" && listener.current?.text) listener.current.finishTurn();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Speaking phase follows the speaker.
  useEffect(() => {
    const t = setInterval(() => {
      if (driver.state === "speaking" && phase !== "speaking" && phase !== "lobby") setPhase("speaking");
    }, 120);
    return () => clearInterval(t);
  }, [driver, phase]);

  const join = () => {
    setPhase("speaking");
    const q = viewRef.current.turn?.question;
    // Speaking from the click itself unlocks audio in every browser.
    if (q) speaker.current?.speakAll(q);
    else listen();
  };

  const interrupt = () => {
    speaker.current?.cancel();
    setCaption("");
    listen();
  };

  const toggleMic = () => {
    if (phase === "listening") {
      listener.current?.stop();
      setHandsFree(false);
      handsFreeRef.current = false;
      setPhase("paused");
    } else {
      setHandsFree(true);
      handsFreeRef.current = true;
      speaker.current?.cancel();
      listen();
    }
  };

  const sendTyped = () => {
    if (!typed.trim()) return;
    const t = typed;
    setTyped("");
    void submit(t, "text");
  };

  // Fallback for browsers without live recognition (Firefox): record, then transcribe.
  const toggleRecord = async () => {
    setError(null);
    if (recorder.state === "recording") {
      const blob = await recorder.stop();
      if (!blob || blob.size < 2000) return setError("That recording was too short. Try again, or type instead.");
      setTranscribing(true);
      try {
        const form = new FormData();
        form.append("audio", blob, "answer.webm");
        form.append("interviewId", interviewId);
        if (practice) form.append("kind", "practice");
        const res = await fetch("/api/transcribe", { method: "POST", body: form });
        const data = (await res.json()) as { text?: string; error?: string };
        if (!res.ok || !data.text) throw new Error(data.error || "We couldn't hear anything. Try again or type your answer.");
        void submit(data.text, "voice");
      } catch (e) {
        setError(e instanceof Error ? e.message : "Transcription failed.");
      } finally {
        setTranscribing(false);
      }
    } else {
      speaker.current?.cancel();
      const ok = await recorder.start();
      if (!ok) setError("Microphone access is blocked. Allow it in your browser settings, or type your answer.");
    }
  };

  const transcript: Line[] = [];
  view.history.forEach((h) => {
    if (h.question) transcript.push({ who: "ava", text: h.question });
    transcript.push({ who: "you", text: h.answer });
  });
  if (streaming !== null) {
    if (streaming) transcript.push({ who: "ava", text: streaming });
  } else if (turn?.question) transcript.push({ who: "ava", text: turn.question });
  if (!turn && view.reply && streaming === null) transcript.push({ who: "ava", text: view.reply });

  const lowTime = left <= 120;
  const progress = turn ? (turn.index + 0.5) / turn.total : 1;
  const first = candidate.split(/\s+/)[0] ?? "You";
  const status =
    phase === "speaking" ? "Ava is speaking" : phase === "listening" ? (live ? "Listening…" : "Your turn: speak whenever you're ready") : phase === "thinking" ? "Ava is thinking" : phase === "ended" ? "Interview complete" : phase === "lobby" ? "Ready when you are" : "Microphone paused";

  return (
    <div className="dark flex flex-1 flex-col bg-[#121110] text-[#ece8e1]">
      {/* Top bar */}
      <header className="flex items-center gap-3 border-b border-white/8 px-4 py-3 sm:px-6">
        <LogoMark className="size-7" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[14px] font-medium">{job.title}</div>
          <div className="truncate text-[12px] text-white/55">{job.company} · {practice ? "Mock interview" : "Live AI interview"}</div>
        </div>
        {turn && (
          <div className="hidden w-48 sm:block">
            <div className="flex justify-between text-[11.5px] text-white/55">
              <span>Topic {turn.index + 1} of {turn.total}</span>
              <span>{turn.kind === "clarify" ? "Discussing" : turn.kind === "follow_up" ? "Follow-up" : turn.kind === "aside" ? "Your question" : ""}</span>
            </div>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-[#dc9066] transition-[width] duration-700" style={{ width: `${progress * 100}%` }} />
            </div>
          </div>
        )}
        <span className="flex items-center gap-1.5 rounded-md bg-red-500/15 px-2 py-1 text-[11.5px] font-medium text-red-300">
          <span className="size-1.5 animate-pulse rounded-full bg-red-400" /> LIVE
        </span>
        <div className={cn("flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-[13px] tabular-nums", lowTime ? "bg-red-500/15 text-red-300" : "bg-white/6 text-white/75")} aria-live="polite" title="Time left">
          <Clock className="size-3.5" /> {mmss(left)}
        </div>
        {headerAction}
      </header>

      <div className="grid flex-1 gap-4 p-3 sm:p-5 lg:grid-cols-[1fr_380px] lg:overflow-hidden">
        {/* Stage */}
        <div className="flex min-h-0 flex-col gap-3">
          <div className="relative min-h-[360px] flex-1 overflow-hidden rounded-2xl bg-[#1c1a18] ring-1 ring-white/8 sm:min-h-[440px] lg:min-h-0">
            <div className={cn("absolute inset-0 transition-shadow duration-300", phase === "speaking" && "shadow-[inset_0_0_0_3px_#dc9066]")} />
            <Avatar driver={driver} className="absolute inset-0 size-full" />

            {/* Name plate */}
            <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-lg bg-black/55 px-2.5 py-1.5 text-[12.5px] backdrop-blur">
              <Bars active={phase === "speaking"} />
              <span className="font-medium">Ava</span>
              <span className="text-white/55">Senior interviewer · AI</span>
            </div>

            {/* Self view */}
            <div className="absolute top-3 right-3 aspect-video w-32 overflow-hidden rounded-xl bg-[#1b2333] ring-1 ring-white/10 sm:w-44">
              {camera ? (
                <video ref={video} autoPlay muted playsInline className="size-full -scale-x-100 object-cover" />
              ) : (
                <div className="grid size-full place-items-center">
                  <span className={cn("grid size-11 place-items-center rounded-full bg-[#3a3632] text-[15px] font-semibold transition", phase === "listening" && live && "ring-4 ring-[#e3b268]/50")}>{first.slice(0, 1).toUpperCase()}</span>
                </div>
              )}
              <span className="absolute bottom-1 left-1.5 rounded bg-black/55 px-1.5 text-[11px]">{first}</span>
            </div>

            {/* Captions */}
            {captions && (caption || (phase === "listening" && live)) && (
              <div className="absolute inset-x-0 bottom-14 flex justify-center px-4">
                <p className="max-w-2xl rounded-lg bg-black/70 px-3 py-2 text-center text-[15px] leading-snug text-balance backdrop-blur">
                  {phase === "listening" && live ? <span className="text-[#9ff0c8]">{live}</span> : caption}
                </p>
              </div>
            )}

            {/* Join overlay */}
            {phase === "lobby" && view.status === "active" && (
              <div className="absolute inset-0 grid place-items-center bg-[#121110]/70 backdrop-blur-sm">
                <div className="max-w-sm px-6 text-center">
                  <div className="text-[19px] font-semibold">Ava is ready for you</div>
                  <p className="mt-2 text-[13.5px] text-white/65">
                    Talk naturally, as on a video call. Ava listens, replies out loud and waits while you think. Use headphones for the best experience.
                  </p>
                  <button type="button" onClick={join} className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-[#a85a32] px-6 text-[14.5px] font-medium text-white transition hover:bg-[#b9683e]">
                    <PhoneCall className="size-4" /> Join interview
                  </button>
                  {!canHear && (
                    <p className="mt-3 text-[12.5px] text-amber-300/90">
                      {whisper ? "Live listening needs Chrome, Edge or Safari. Here you can record each reply or type it." : "Live listening needs Chrome, Edge or Safari. Here you can type your replies."}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-[#1c1a18] px-3 py-2.5 ring-1 ring-white/8">
            <span className="mr-auto hidden items-center gap-2 text-[12.5px] text-white/60 md:flex">
              {phase === "thinking" ? <Loader2 className="size-3.5 animate-spin" /> : <span className={cn("size-2 rounded-full", phase === "listening" ? "animate-pulse bg-[#e3b268]" : phase === "speaking" ? "bg-[#dc9066]" : "bg-white/30")} />}
              {status}
            </span>
            {canHear ? (
              <Ctl onClick={toggleMic} active={phase === "listening"} danger={!handsFree} label={phase === "listening" ? "Pause microphone" : "Turn microphone on"} disabled={phase === "thinking" || phase === "lobby" || phase === "ended"}>
                {handsFree ? <Mic /> : <MicOff />}
              </Ctl>
            ) : (
              whisper && (
                <Ctl onClick={toggleRecord} active={recorder.state === "recording"} label={recorder.state === "recording" ? `Stop and send (${mmss(recorder.seconds)})` : "Record reply"} disabled={transcribing || phase === "thinking" || phase === "lobby"}>
                  {transcribing ? <Loader2 className="animate-spin" /> : recorder.state === "recording" ? <Square className="fill-current" /> : <Mic />}
                </Ctl>
              )
            )}
            {/* One fixed-size slot, always present: if these buttons came and went, the bar could
                wrap onto a second line and shrink the stage, which made Ava appear to zoom. */}
            <div className="flex min-w-36 justify-center">
              {phase === "speaking" ? (
                <button type="button" onClick={interrupt} className="inline-flex h-11 items-center gap-2 rounded-full bg-white/10 px-4 text-[13px] font-medium hover:bg-white/15" title="Interrupt (Space)">
                  <Hand className="size-4" /> Interrupt
                </button>
              ) : phase === "listening" && live ? (
                <button type="button" onClick={() => listener.current?.finishTurn()} className="inline-flex h-11 items-center gap-2 rounded-full bg-[#a85a32] px-4 text-[13px] font-medium text-white hover:bg-[#b9683e]" title="Send now (Space)">
                  <Send className="size-4" /> Done speaking
                </button>
              ) : (
                <span aria-hidden className="h-11" />
              )}
            </div>
            <Ctl onClick={() => setMuted((m) => !m)} active={!muted} label={muted ? "Unmute Ava" : "Mute Ava"} disabled={!ttsSupported()}>
              {muted ? <VolumeX /> : <Volume2 />}
            </Ctl>
            <Ctl onClick={() => setCaptions((c) => !c)} active={captions} label={captions ? "Hide captions" : "Show captions"}>
              {captions ? <Captions /> : <CaptionsOff />}
            </Ctl>
            <Ctl onClick={() => setCamera((c) => !c)} active={camera} label={camera ? "Turn camera off" : "Turn camera on (only you see it)"}>
              {camera ? <Video /> : <VideoOff />}
            </Ctl>
          </div>
          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-red-500/12 px-3.5 py-2.5 text-[13px] text-red-200 ring-1 ring-red-400/20">
              <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error}
            </div>
          )}
          {lowTime && left > 0 && view.status === "active" && <div className="rounded-xl bg-amber-400/10 px-3.5 py-2 text-[13px] text-amber-200 ring-1 ring-amber-300/20">Less than two minutes left. Ava will wrap up soon.</div>}
        </div>

        {/* Transcript */}
        <aside className="flex min-h-[320px] flex-col overflow-hidden rounded-2xl bg-[#1c1a18] ring-1 ring-white/8 lg:min-h-0">
          <div className="border-b border-white/8 px-4 py-3 text-[13px] font-medium">Conversation</div>
          <div ref={scroller} className="scroll-thin flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {transcript.map((l, i) => (
              <div key={i} className={cn("flex flex-col", l.who === "you" && "items-end")}>
                <span className="mb-1 text-[11px] text-white/45">{l.who === "ava" ? "Ava" : first}</span>
                <p className={cn("max-w-[92%] rounded-2xl px-3.5 py-2 text-[13.5px] leading-relaxed whitespace-pre-line", l.who === "ava" ? "rounded-tl-sm bg-white/7" : "rounded-tr-sm bg-[#a85a32] text-white")}>{l.text}</p>
              </div>
            ))}
            {phase === "thinking" && !streaming && (
              <div className="flex items-center gap-1.5 px-1 text-white/50" aria-label="Ava is thinking">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="size-1.5 animate-bounce rounded-full bg-current" style={{ animationDelay: `${i * 120}ms` }} />
                ))}
              </div>
            )}
            {phase === "listening" && live && (
              <div className="flex flex-col items-end">
                <span className="mb-1 text-[11px] text-white/45">{first} · speaking</span>
                <p className="max-w-[92%] rounded-2xl rounded-tr-sm bg-[#a85a32]/45 px-3.5 py-2 text-[13.5px] leading-relaxed text-white/90 italic">{live}</p>
              </div>
            )}
          </div>
          <div className="border-t border-white/8 p-3">
            <div className="flex items-end gap-2 rounded-xl bg-white/6 p-1.5 ring-1 ring-white/10 focus-within:ring-[#dc9066]">
              <textarea
                value={typed}
                onChange={(e) => setTyped(e.target.value.slice(0, MAX))}
                onFocus={() => {
                  if (phase === "listening") {
                    listener.current?.stop();
                    setPhase("paused");
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendTyped();
                  }
                }}
                rows={2}
                disabled={phase === "thinking" || phase === "lobby" || phase === "ended" || !turn}
                placeholder="Type a reply or a question…"
                className="block max-h-40 min-h-11 flex-1 resize-none bg-transparent px-2 py-1.5 text-[13.5px] placeholder:text-white/35 focus:outline-none"
                aria-label="Type a reply"
              />
              <button type="button" onClick={sendTyped} disabled={!typed.trim() || phase === "thinking"} className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#a85a32] text-white transition hover:bg-[#b9683e] disabled:opacity-40" aria-label="Send">
                <Send className="size-4" />
              </button>
            </div>
            <p className="mt-2 text-[11.5px] text-white/40">Not sure? Say so. Ava will explain and help you work through it. Space: interrupt or send.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Ctl({ children, onClick, active, danger, label, disabled }: { children: React.ReactNode; onClick: () => void; active?: boolean; danger?: boolean; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={cn(
        "grid size-11 place-items-center rounded-full transition disabled:opacity-40 [&_svg]:size-[18px]",
        danger ? "bg-red-500 text-white hover:bg-red-400" : active ? "bg-white/14 text-white hover:bg-white/20" : "bg-white/6 text-white/70 hover:bg-white/12",
      )}
    >
      {children}
    </button>
  );
}

function Bars({ active }: { active: boolean }) {
  return (
    <span className="flex h-3.5 items-end gap-[2px]" aria-hidden>
      {[0, 1, 2].map((i) => (
        <span key={i} className={cn("w-[3px] rounded-full bg-[#dc9066]", active ? "animate-[eq_.9s_ease-in-out_infinite]" : "h-1")} style={active ? { animationDelay: `${i * 150}ms`, height: "100%" } : undefined} />
      ))}
    </span>
  );
}
