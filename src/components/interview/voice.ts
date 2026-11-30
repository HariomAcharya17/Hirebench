"use client";

/**
 * Browser voice engine for the live interview.
 * - Speech out: the Web Speech API, fed sentence by sentence while the reply is
 *   still streaming, so Ava starts talking after the first sentence arrives.
 * - Speech in: SpeechRecognition with interim results, so captions appear while
 *   the candidate talks and the reply is sent as soon as they pause.
 * Both are free and run in the browser. Chrome, Edge and Safari support both.
 */

/** Shared, mutable state the avatar reads every frame. Never put it in React state. */
export interface FaceDriver {
  state: "idle" | "listening" | "thinking" | "speaking";
  /** Sentence being spoken now, for lip-sync. */
  text: string;
  /** Character index known at `at` (from a boundary event or the sentence start). */
  index: number;
  at: number;
  /** Characters per second, estimated from the speech rate. */
  cps: number;
  /** Candidate's microphone activity, 0–1, decays over time. */
  hearing: number;
  /** Time of the last nod request. */
  nodAt: number;
}

/** Interview language. Kept as a plain union so this file has no server imports. */
export type VoiceLang = "en" | "hi";

export const newDriver = (): FaceDriver => ({ state: "idle", text: "", index: 0, at: 0, cps: 15, hearing: 0, nodAt: 0 });

// ── Speech out ───────────────────────────────────────────────────────

const VOICE_PREFS_HI = [
  /Swara.*(Natural|Online)/i,
  /(Natural|Neural).*Hindi|Hindi.*(Natural|Neural)/i,
  /Google हिन्दी|Google Hindi/i,
  /Lekha|Kiyara|Aditi|Kalpana|Hemant/i,
  /female/i,
];

const VOICE_PREFS = [
  /Ava.*(Natural|Online)/i,
  /Aria.*(Natural|Online)/i,
  /Jenny.*(Natural|Online)/i,
  /Emma.*(Natural|Online)/i,
  /(Natural|Neural)/i,
  /Google US English/i,
  /Google UK English Female/i,
  /Samantha|Ava \(Premium\)|Ava \(Enhanced\)|Zoe|Allison/i,
  /Neerja|Heera|Veena/i,
  /female/i,
];

const MALE = /\b(Guy|Davis|Tony|Eric|Andrew|Brian|Christopher|Roger|Steffan|Ryan|Daniel|Fred|Alex|Aaron|Arthur|Prabhat|Ravi|Rishi|Thomas|Madhur|Hemant|Male)\b/i;
const cached: Partial<Record<VoiceLang, SpeechSynthesisVoice | null>> = {};

export function pickVoice(lang: VoiceLang = "en"): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  if (cached[lang]) return cached[lang]!;
  const all = window.speechSynthesis.getVoices().filter((v) => new RegExp(`^${lang}[-_]`, "i").test(v.lang));
  // Prefer a female voice, but a male Hindi voice beats an English voice reading Hindi.
  const voices = all.filter((v) => !MALE.test(v.name));
  for (const re of lang === "hi" ? VOICE_PREFS_HI : VOICE_PREFS) {
    const v = voices.find((x) => re.test(x.name));
    if (v) return (cached[lang] = v);
  }
  return voices.find((v) => v.default) ?? voices[0] ?? all[0] ?? null;
}

/** Voices load asynchronously in Chrome; call once early. */
export function warmVoices() {
  if (!ttsSupported()) return;
  window.speechSynthesis.getVoices();
  window.speechSynthesis.addEventListener?.("voiceschanged", () => {
    delete cached.en;
    delete cached.hi;
    pickVoice();
  });
}

export const ttsSupported = () => typeof window !== "undefined" && "speechSynthesis" in window;

/** Splits off complete sentences from a growing buffer. */
function takeSentences(buf: string, final: boolean): { out: string[]; rest: string } {
  const out: string[] = [];
  let rest = buf;
  // "।" is the Hindi full stop.
  const re = /^([\s\S]+?[.!?…।]+["')\]]?)(\s+|$)/;
  for (;;) {
    const m = rest.match(re);
    // Only split when more text follows, unless the stream has ended.
    if (!m || (!final && m[0].length === rest.length && !/\s$/.test(rest))) break;
    out.push(m[1]!.trim());
    rest = rest.slice(m[0].length);
  }
  // A very long clause without a full stop: split at a comma so speech starts sooner.
  if (!final && rest.length > 180) {
    const c = rest.lastIndexOf(", ", 160);
    if (c > 40) {
      out.push(rest.slice(0, c + 1).trim());
      rest = rest.slice(c + 2);
    }
  }
  if (final && rest.trim()) {
    out.push(rest.trim());
    rest = "";
  }
  return { out: out.filter(Boolean), rest };
}

export class Speaker {
  private buf = "";
  private pending = 0;
  private streamDone = true;
  private gen = 0;
  private watchdogs = new Set<ReturnType<typeof setTimeout>>();
  rate = 1.04;
  muted = false;
  onSentence: (s: string) => void = () => {};
  onIdle: () => void = () => {};

  constructor(
    private face: FaceDriver,
    private lang: VoiceLang = "en",
  ) {}

  get busy() {
    return this.pending > 0 || !this.streamDone;
  }

  /** Begin a reply that will arrive in pieces. */
  begin() {
    this.cancel();
    this.streamDone = false;
  }

  push(chunk: string) {
    this.buf += chunk;
    const { out, rest } = takeSentences(this.buf, false);
    this.buf = rest;
    out.forEach((s) => this.say(s));
  }

  end() {
    const { out } = takeSentences(this.buf, true);
    this.buf = "";
    out.forEach((s) => this.say(s));
    this.streamDone = true;
    if (this.pending === 0) this.idle();
  }

  /** Speak a whole text at once. */
  speakAll(text: string) {
    this.begin();
    this.push(text);
    this.end();
  }

  cancel() {
    this.gen++;
    this.buf = "";
    this.pending = 0;
    this.streamDone = true;
    this.watchdogs.forEach(clearTimeout);
    this.watchdogs.clear();
    if (ttsSupported()) window.speechSynthesis.cancel();
    if (this.face.state === "speaking") this.face.state = "idle";
    this.face.text = "";
  }

  private idle() {
    if (this.face.state === "speaking") this.face.state = "idle";
    this.face.text = "";
    this.onIdle();
  }

  private say(sentence: string) {
    const gen = this.gen;
    this.pending++;
    // Devanagari packs more sound per character than English letters.
    const cps = (this.lang === "hi" ? 11 : 14.5) * this.rate;
    const finish = () => {
      if (gen !== this.gen) return;
      this.pending = Math.max(0, this.pending - 1);
      if (this.pending === 0 && this.streamDone) this.idle();
    };

    if (!ttsSupported() || this.muted) {
      // Silent mode still animates the face and paces captions like speech.
      this.onSentence(sentence);
      Object.assign(this.face, { state: "speaking", text: sentence, index: 0, at: performance.now(), cps });
      const t = setTimeout(() => {
        this.watchdogs.delete(t);
        finish();
      }, (sentence.length / cps) * 1000 + 150);
      this.watchdogs.add(t);
      return;
    }

    const u = new SpeechSynthesisUtterance(sentence);
    u.voice = pickVoice(this.lang);
    u.lang = u.voice?.lang ?? (this.lang === "hi" ? "hi-IN" : "en-US");
    u.rate = this.rate;
    u.pitch = 1.02;
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      clearTimeout(dog);
      this.watchdogs.delete(dog);
      finish();
    };
    // Some voices never fire "end". Don't let that freeze the conversation.
    const dog = setTimeout(end, (sentence.length / cps) * 1000 * 2 + 4000);
    this.watchdogs.add(dog);
    u.onstart = () => {
      if (gen !== this.gen) return;
      this.onSentence(sentence);
      Object.assign(this.face, { state: "speaking", text: sentence, index: 0, at: performance.now(), cps });
    };
    u.onboundary = (e) => {
      if (gen !== this.gen) return;
      this.face.index = e.charIndex;
      this.face.at = performance.now();
    };
    u.onend = end;
    u.onerror = end;
    window.speechSynthesis.speak(u);
  }
}

// ── Speech in ────────────────────────────────────────────────────────

interface SRResult {
  isFinal: boolean;
  0: { transcript: string };
}
interface SREvent {
  resultIndex: number;
  results: ArrayLike<SRResult>;
}
interface SR {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: SREvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onspeechstart: (() => void) | null;
}

type SRCtor = new () => SR;

function srCtor(): SRCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const recognitionSupported = () => Boolean(srCtor());

const FILLER_END = /\b(um+|uh+|so|and|but|because|like|the|a|an|or|with|to|of|is|i mean|you know)$/i;
// \b doesn't work with Devanagari, so Hindi fillers are matched after a space or at the start.
const FILLER_END_HI = /(^|\s)(उम्म?|अं+|तो|और|लेकिन|क्योंकि|मतलब|जैसे|कि|या|के|का|की|है|यानी)$/;

/**
 * Listens continuously and calls `onTurn` with the full utterance once the
 * candidate stops talking. Pauses are measured, not guessed: a reply ending in
 * "um" or "and" waits longer than a finished sentence.
 */
export class Listener {
  private rec: SR | null = null;
  private wanted = false;
  private committed = "";
  private sessionFinal = "";
  private interim = "";
  private silence: ReturnType<typeof setTimeout> | null = null;
  private restarts = 0;
  onUpdate: (text: string) => void = () => {};
  onTurn: (text: string) => void = () => {};
  onError: (kind: "denied" | "unsupported" | "network") => void = () => {};
  /** Extra wait after a pause before sending, in ms. */
  pauseMs = 1100;

  constructor(
    private face: FaceDriver,
    private lang: VoiceLang = "en",
  ) {}

  get listening() {
    return this.wanted;
  }

  get text() {
    return `${this.committed} ${this.sessionFinal} ${this.interim}`.replace(/\s+/g, " ").trim();
  }

  start() {
    const Ctor = srCtor();
    if (!Ctor) return this.onError("unsupported");
    this.wanted = true;
    this.committed = "";
    this.sessionFinal = "";
    this.interim = "";
    this.restarts = 0;
    this.face.state = "listening";
    this.spawn(Ctor);
  }

  private spawn(Ctor: SRCtor) {
    const rec = new Ctor();
    const lang = this.lang === "hi" ? "hi-IN" : typeof navigator !== "undefined" && /^en-(IN|GB|AU|CA|US)/i.test(navigator.language) ? navigator.language : "en-US";
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      let fin = "";
      let mid = "";
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i]!;
        if (r.isFinal) fin += r[0].transcript + " ";
        else mid += r[0].transcript + " ";
      }
      this.sessionFinal = fin.trim();
      this.interim = mid.trim();
      this.face.hearing = 1;
      if (Math.random() < 0.12) this.face.nodAt = performance.now();
      this.onUpdate(this.text);
      this.armSilence();
    };
    rec.onspeechstart = () => {
      this.face.hearing = 1;
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        this.wanted = false;
        this.onError("denied");
      } else if (e.error === "network") {
        this.onError("network");
      }
    };
    rec.onend = () => {
      // Chrome ends sessions on its own after a while; keep what was heard and carry on.
      this.committed = `${this.committed} ${this.sessionFinal} ${this.interim}`.trim();
      this.sessionFinal = "";
      this.interim = "";
      if (this.wanted && this.rec === rec && this.restarts++ < 200) {
        try {
          this.spawn(Ctor);
        } catch {
          /* ignore */
        }
      }
    };
    this.rec = rec;
    try {
      rec.start();
    } catch {
      /* already started */
    }
  }

  private armSilence() {
    if (this.silence) clearTimeout(this.silence);
    const t = this.text;
    if (!t) return;
    const words = t.split(" ").length;
    // Unfinished-sounding endings and very short replies get more time.
    const wait = FILLER_END.test(t) || FILLER_END_HI.test(t) ? this.pauseMs + 1300 : words < 3 ? this.pauseMs + 700 : this.interim ? this.pauseMs + 250 : this.pauseMs;
    this.silence = setTimeout(() => this.finishTurn(), wait);
  }

  /** Send what has been heard now, without waiting for a pause. */
  finishTurn() {
    const t = this.text;
    this.stop();
    if (t) this.onTurn(t);
  }

  stop() {
    this.wanted = false;
    if (this.silence) clearTimeout(this.silence);
    this.silence = null;
    const rec = this.rec;
    this.rec = null;
    try {
      rec?.abort();
    } catch {
      /* ignore */
    }
    if (this.face.state === "listening") this.face.state = "idle";
  }
}
