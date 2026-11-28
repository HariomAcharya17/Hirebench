"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Seconds left until a server deadline, corrected for the gap between server and browser clocks. */
export function useCountdown(deadlineAt: number, serverNow: number) {
  // First render uses the server's clock only, so server and browser output match.
  const [left, setLeft] = useState(() => Math.max(0, Math.round((deadlineAt - serverNow) / 1000)));
  useEffect(() => {
    const offset = serverNow - Date.now();
    const tick = () => setLeft(Math.max(0, Math.round((deadlineAt - (Date.now() + offset)) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
    // The offset is measured once per server snapshot.
  }, [deadlineAt, serverNow]);
  return left;
}

export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Counts tab switches, time away and pasted text, and reports them in batches. */
export function useIntegrity(report: (d: { tabSwitches?: number; pastes?: number; pastedChars?: number; focusLostMs?: number }) => void, enabled = true) {
  const pending = useRef({ tabSwitches: 0, pastes: 0, pastedChars: 0, focusLostMs: 0 });
  const hiddenAt = useRef<number | null>(null);
  const reportRef = useRef(report);
  useEffect(() => {
    reportRef.current = report;
  });

  useEffect(() => {
    if (!enabled) return;
    const flush = () => {
      const p = pending.current;
      if (p.tabSwitches || p.pastes || p.focusLostMs) {
        reportRef.current({ ...p });
        pending.current = { tabSwitches: 0, pastes: 0, pastedChars: 0, focusLostMs: 0 };
      }
    };
    const onVis = () => {
      if (document.hidden) {
        hiddenAt.current = Date.now();
        pending.current.tabSwitches++;
      } else if (hiddenAt.current) {
        pending.current.focusLostMs += Date.now() - hiddenAt.current;
        hiddenAt.current = null;
        flush();
      }
    };
    const onPaste = (e: ClipboardEvent) => {
      const text = e.clipboardData?.getData("text") ?? "";
      pending.current.pastes++;
      pending.current.pastedChars += text.length;
    };
    document.addEventListener("visibilitychange", onVis);
    document.addEventListener("paste", onPaste, true);
    const t = setInterval(flush, 15000);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      document.removeEventListener("paste", onPaste, true);
      clearInterval(t);
      flush();
    };
  }, [enabled]);
}

/** Records audio from the microphone with MediaRecorder. */
export function useRecorder(maxSeconds = 180) {
  const [state, setState] = useState<"idle" | "recording" | "denied">("idle");
  const [seconds, setSeconds] = useState(0);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const resolver = useRef<((b: Blob | null) => void) | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = useCallback((): Promise<Blob | null> => {
    const r = rec.current;
    if (!r || r.state === "inactive") return Promise.resolve(null);
    return new Promise((resolve) => {
      resolver.current = resolve;
      r.stop();
    });
  }, []);

  const start = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const type = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
      const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timer.current) clearInterval(timer.current);
        setState("idle");
        const blob = chunks.current.length ? new Blob(chunks.current, { type: r.mimeType || "audio/webm" }) : null;
        resolver.current?.(blob);
        resolver.current = null;
      };
      rec.current = r;
      r.start(1000);
      setSeconds(0);
      setState("recording");
      const startedAt = Date.now();
      timer.current = setInterval(() => {
        const s = Math.round((Date.now() - startedAt) / 1000);
        setSeconds(s);
        if (s >= maxSeconds) void stop();
      }, 250);
      return true;
    } catch {
      setState("denied");
      return false;
    }
  }, [maxSeconds, stop]);

  useEffect(
    () => () => {
      if (rec.current?.state === "recording") rec.current.stop();
    },
    [],
  );

  return { state, seconds, start, stop };
}

/** Reads text aloud with the browser's built-in speech synthesis. */
export function useSpeaker() {
  const [speaking, setSpeaking] = useState(false);
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  const speak = useCallback(
    (text: string) => {
      if (!supported) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      u.voice =
        voices.find((v) => /en[-_](US|GB|IN)/i.test(v.lang) && /natural|neural|samantha|google|aria|jenny/i.test(v.name)) ??
        voices.find((v) => v.lang.startsWith("en")) ??
        null;
      u.rate = 1;
      u.onstart = () => setSpeaking(true);
      u.onend = () => setSpeaking(false);
      u.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(u);
    },
    [supported],
  );
  const cancel = useCallback(() => {
    if (supported) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [supported]);
  useEffect(() => () => cancel(), [cancel]);
  return { speak, cancel, speaking, supported };
}
