"use client";

import { useEffect, useRef } from "react";
import type { FaceDriver } from "./voice";

/**
 * Ava's face: a layered SVG portrait animated every frame from a shared driver.
 * Lip shapes follow the letters being spoken (synced to speech boundary events
 * where the browser sends them), plus blinking, eye movement, breathing, head
 * sway, nods while listening and a thinking look while a reply is prepared.
 * Nothing here causes a React render after mount.
 */

type Viseme = { open: number; wide: number };
const V: Record<string, Viseme> = {
  rest: { open: 0, wide: 0.5 },
  a: { open: 1, wide: 0.62 },
  e: { open: 0.55, wide: 0.85 },
  i: { open: 0.35, wide: 0.95 },
  o: { open: 0.8, wide: 0.25 },
  u: { open: 0.45, wide: 0.12 },
  mbp: { open: 0, wide: 0.45 },
  fv: { open: 0.12, wide: 0.6 },
  th: { open: 0.25, wide: 0.6 },
  cons: { open: 0.3, wide: 0.55 },
  wq: { open: 0.3, wide: 0.1 },
};

// Devanagari: vowel letters and vowel signs (matras) map to mouth shapes; a consonant
// with no sign after it carries the inherent "a" sound.
const DEVA_A = /[अआा]/;
const DEVA_E = /[एऐेै]/;
const DEVA_I = /[इईिी]/;
const DEVA_O = /[ओऔोौ]/;
const DEVA_U = /[उऊुू]/;
const DEVA_LIPS = /[मबभपफ]/;
const DEVA_CONSONANT = /[\u0915-\u0939\u0958-\u095F]/;
const DEVA_SIGN = /[\u093E-\u094D\u0901-\u0903]/;

function devanagariViseme(ch: string, next: string): Viseme | null {
  if (DEVA_A.test(ch)) return V.a!;
  if (DEVA_E.test(ch)) return V.e!;
  if (DEVA_I.test(ch)) return V.i!;
  if (DEVA_O.test(ch)) return V.o!;
  if (DEVA_U.test(ch)) return V.u!;
  if (DEVA_LIPS.test(ch)) return V.mbp!;
  if (ch === "व") return V.wq!;
  if (DEVA_CONSONANT.test(ch)) return DEVA_SIGN.test(next) ? V.cons! : { open: 0.7, wide: 0.6 };
  if (/[\u0900-\u097F]/.test(ch)) return V.cons!;
  return null;
}

function visemeFor(text: string, i: number): Viseme {
  const ch = text[i]?.toLowerCase() ?? " ";
  const next = text[i + 1]?.toLowerCase() ?? "";
  if (/[ ,.!?;:—।-]/.test(ch)) return V.rest!;
  const deva = devanagariViseme(ch, next);
  if (deva) return deva;
  if ("a".includes(ch)) return V.a!;
  if ("e".includes(ch)) return V.e!;
  if ("iy".includes(ch)) return V.i!;
  if (ch === "o") return V.o!;
  if (ch === "u") return V.u!;
  if ("mbp".includes(ch)) return V.mbp!;
  if ("fv".includes(ch)) return V.fv!;
  if (ch === "t" && next === "h") return V.th!;
  if ("wq".includes(ch)) return V.wq!;
  return V.cons!;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function mouthPaths(open: number, wide: number, smile: number) {
  const w = 19 + wide * 9; // half width
  const o = open * 15; // opening
  const c = -smile * 6; // corner lift
  const upperOuter = `M ${-w} ${c} C ${-w * 0.55} ${-5 + c * 0.3}, -6 ${-6.8}, 0 ${-4} C 6 ${-6.8}, ${w * 0.55} ${-5 + c * 0.3}, ${w} ${c}`;
  const upperInner = `C ${w * 0.5} ${0.8 + o * 0.08}, ${-w * 0.5} ${0.8 + o * 0.08}, ${-w} ${c} Z`;
  const lowerInnerY = 0.9 + o;
  const lower = `M ${-w} ${c} C ${-w * 0.5} ${lowerInnerY}, ${w * 0.5} ${lowerInnerY}, ${w} ${c} C ${w * 0.62} ${lowerInnerY + 8.5}, ${-w * 0.62} ${lowerInnerY + 8.5}, ${-w} ${c} Z`;
  const inner = `M ${-w + 1} ${c} C ${-w * 0.5} ${0.8 + o * 0.08}, ${w * 0.5} ${0.8 + o * 0.08}, ${w - 1} ${c} C ${w * 0.5} ${lowerInnerY}, ${-w * 0.5} ${lowerInnerY}, ${-w + 1} ${c} Z`;
  return { upper: `${upperOuter} ${upperInner}`, lower, inner };
}

const REST_MOUTH = mouthPaths(0, 0.5, 0.6);

export function Avatar({ driver, className }: { driver: FaceDriver; className?: string }) {
  const head = useRef<SVGGElement>(null);
  const headBack = useRef<SVGGElement>(null);
  const body = useRef<SVGGElement>(null);
  const brows = useRef<SVGGElement>(null);
  const irisL = useRef<SVGGElement>(null);
  const irisR = useRef<SVGGElement>(null);
  const lidL = useRef<SVGRectElement>(null);
  const lidR = useRef<SVGRectElement>(null);
  const upper = useRef<SVGPathElement>(null);
  const lower = useRef<SVGPathElement>(null);
  const inner = useRef<SVGPathElement>(null);
  const teeth = useRef<SVGRectElement>(null);
  const glow = useRef<SVGCircleElement>(null);

  useEffect(() => {
    let raf = 0;
    const m = { open: 0, wide: 0.5, smile: 0.6 };
    const gaze = { x: 0, y: 0, tx: 0, ty: 0, next: 0 };
    let blinkAt = performance.now() + 1500;
    let blinkPhase = -1;
    let brow = 0;
    let nod = 0;
    let lastNod = 0;
    let t0 = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - t0) / 1000);
      t0 = now;
      const s = now / 1000;
      const d = driver;
      d.hearing = Math.max(0, d.hearing - dt * 1.5);

      // Mouth: target viseme from the character being spoken now.
      let target: Viseme = V.rest!;
      let smileT = d.state === "listening" ? 0.85 : 0.6;
      if (d.state === "speaking" && d.text) {
        const idx = Math.floor(d.index + ((now - d.at) / 1000) * d.cps);
        if (idx < d.text.length + 2) {
          target = visemeFor(d.text, idx);
          // Natural variation so repeated vowels don't look mechanical.
          target = { open: target.open * (0.75 + 0.25 * Math.sin(s * 23)), wide: target.wide };
        }
        smileT = 0.45;
      }
      const k = 1 - Math.exp(-dt * 28);
      m.open = lerp(m.open, target.open, k);
      m.wide = lerp(m.wide, target.wide, k);
      m.smile = lerp(m.smile, smileT, 1 - Math.exp(-dt * 4));
      const p = mouthPaths(m.open, m.wide, m.smile);
      upper.current?.setAttribute("d", p.upper);
      lower.current?.setAttribute("d", p.lower);
      inner.current?.setAttribute("d", p.inner);
      teeth.current?.setAttribute("opacity", String(Math.min(1, m.open * 2.2)));

      // Eyes: small saccades; look up and aside while thinking.
      if (now > gaze.next) {
        const thinking = d.state === "thinking";
        gaze.tx = thinking ? 3.5 + Math.random() * 1.5 : (Math.random() - 0.5) * (d.state === "listening" ? 2 : 4);
        gaze.ty = thinking ? -3 - Math.random() : (Math.random() - 0.5) * 1.6;
        gaze.next = now + (thinking ? 900 : 600 + Math.random() * 2600);
      }
      gaze.x = lerp(gaze.x, gaze.tx, 1 - Math.exp(-dt * 30));
      gaze.y = lerp(gaze.y, gaze.ty, 1 - Math.exp(-dt * 30));
      const g = `translate(${gaze.x.toFixed(2)} ${gaze.y.toFixed(2)})`;
      irisL.current?.setAttribute("transform", g);
      irisR.current?.setAttribute("transform", g);

      // Blink: quick close and open, sometimes twice.
      if (blinkPhase < 0 && now > blinkAt) blinkPhase = 0;
      let lid = 0;
      if (blinkPhase >= 0) {
        blinkPhase += dt / 0.15;
        lid = blinkPhase < 0.5 ? blinkPhase * 2 : Math.max(0, 2 - blinkPhase * 2);
        if (blinkPhase >= 1) {
          blinkPhase = -1;
          blinkAt = now + (Math.random() < 0.15 ? 180 : 2200 + Math.random() * 3800);
        }
      }
      const lidH = 2 + lid * 24 + (d.state === "thinking" ? 3 : 0);
      lidL.current?.setAttribute("height", lidH.toFixed(2));
      lidR.current?.setAttribute("height", lidH.toFixed(2));

      // Brows lift on questions and while thinking.
      const asking = d.state === "speaking" && /\?\s*$/.test(d.text) && (now - d.at) / 1000 > (d.text.length / d.cps) * 0.6;
      const browT = d.state === "thinking" ? 1 : asking ? 0.8 : d.state === "listening" ? 0.25 : 0;
      brow = lerp(brow, browT + Math.max(0, Math.sin(s * 0.7)) * 0.1, 1 - Math.exp(-dt * 6));
      brows.current?.setAttribute("transform", `translate(0 ${(-brow * 4).toFixed(2)})`);

      // Nods while the candidate talks.
      if (d.nodAt > lastNod) {
        lastNod = d.nodAt;
        nod = 1;
      }
      nod = Math.max(0, nod - dt * 1.6);
      const nodAngle = Math.sin((1 - nod) * Math.PI * 2) * nod * 3;

      // Head sway and breathing.
      const rot = Math.sin(s * 0.53) * 1.6 + Math.sin(s * 1.31) * 0.6 + (d.state === "listening" ? 2.2 : 0) + (d.state === "thinking" ? -1.8 : 0);
      const tx = Math.sin(s * 0.41) * 2.2;
      const ty = Math.sin(s * 0.77) * 1.2 + (d.state === "speaking" ? Math.sin(s * 5.1) * m.open * 0.8 : 0);
      const headT = `translate(${tx.toFixed(2)} ${ty.toFixed(2)}) rotate(${rot.toFixed(2)} 200 330) rotate(${nodAngle.toFixed(2)} 200 260)`;
      head.current?.setAttribute("transform", headT);
      headBack.current?.setAttribute("transform", headT);
      body.current?.setAttribute("transform", `translate(${(tx * 0.3).toFixed(2)} ${(Math.sin(s * 1.7) * 1.4).toFixed(2)})`);
      glow.current?.setAttribute("opacity", (d.state === "speaking" ? 0.5 : d.state === "listening" ? 0.25 + d.hearing * 0.3 : 0.15).toFixed(2));

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [driver]);

  return (
    <svg viewBox="0 0 400 480" preserveAspectRatio="xMidYMax meet" overflow="visible" className={className} role="img" aria-label="Ava, your interviewer">
      <defs>
        <radialGradient id="av-bg" cx="50%" cy="30%" r="85%">
          <stop offset="0" stopColor="#4d4038" />
          <stop offset="0.6" stopColor="#2c2521" />
          <stop offset="1" stopColor="#1b1715" />
        </radialGradient>
        <radialGradient id="av-skin" cx="44%" cy="36%" r="72%">
          <stop offset="0" stopColor="#f1c7a3" />
          <stop offset="0.55" stopColor="#dfa47e" />
          <stop offset="1" stopColor="#bd7f5b" />
        </radialGradient>
        <linearGradient id="av-neck" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b8774f" />
          <stop offset="0.45" stopColor="#d99c76" />
          <stop offset="1" stopColor="#e2aa85" />
        </linearGradient>
        <linearGradient id="av-hair" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3b261a" />
          <stop offset="0.55" stopColor="#22150e" />
          <stop offset="1" stopColor="#140c08" />
        </linearGradient>
        <linearGradient id="av-hair-back" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#24170f" />
          <stop offset="1" stopColor="#0f0906" />
        </linearGradient>
        <linearGradient id="av-hair-shine" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8a5a3c" stopOpacity="0" />
          <stop offset="0.5" stopColor="#a8714d" stopOpacity="0.6" />
          <stop offset="1" stopColor="#8a5a3c" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="av-blazer" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#34465a" />
          <stop offset="1" stopColor="#1b2633" />
        </linearGradient>
        <linearGradient id="av-top" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6efe6" />
          <stop offset="1" stopColor="#ddd3c6" />
        </linearGradient>
        <radialGradient id="av-iris" cx="45%" cy="38%" r="62%">
          <stop offset="0" stopColor="#9a6a3e" />
          <stop offset="0.65" stopColor="#4f3019" />
          <stop offset="1" stopColor="#1f130a" />
        </radialGradient>
        <radialGradient id="av-cheek" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#e07a66" stopOpacity="0.32" />
          <stop offset="1" stopColor="#e07a66" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="av-light" cx="36%" cy="28%" r="62%">
          <stop offset="0" stopColor="#fff4e8" stopOpacity="0.24" />
          <stop offset="1" stopColor="#fff4e8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="av-lip" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c7625f" />
          <stop offset="1" stopColor="#a6474b" />
        </linearGradient>
        <filter id="av-blur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="18" />
        </filter>
        <filter id="av-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.4" />
        </filter>
        <clipPath id="av-eyeL">
          <path d="M149 224 C 158 210, 184 208, 195 222 C 185 232, 160 234, 149 224 Z" />
        </clipPath>
        <clipPath id="av-eyeR">
          <path d="M205 222 C 216 208, 242 210, 251 224 C 240 234, 215 232, 205 222 Z" />
        </clipPath>
        <clipPath id="av-mouth">
          <path ref={inner} d="M -18 0 C -9 1, 9 1, 18 0 C 9 1, -9 1, -18 0 Z" />
        </clipPath>
      </defs>

      {/* Warm office background, out of focus */}
      <rect x="-1200" y="-600" width="2800" height="1600" fill="#1b1715" />
      <rect x="-200" y="-100" width="800" height="680" fill="url(#av-bg)" />
      <g filter="url(#av-blur)" opacity="0.75">
        <rect x="10" y="30" width="120" height="210" rx="10" fill="#f0cf9c" opacity="0.28" />
        <rect x="296" y="60" width="86" height="120" rx="8" fill="#8c7a68" opacity="0.4" />
        <circle cx="342" cy="250" r="34" fill="#f2c27f" opacity="0.3" />
        <ellipse cx="56" cy="340" rx="40" ry="60" fill="#46624a" opacity="0.55" />
      </g>
      <circle ref={glow} cx="200" cy="230" r="150" fill="#dc9066" opacity="0.15" filter="url(#av-blur)" />

      {/* Long hair behind the neck and shoulders; moves with the head */}
      <g ref={headBack}>
        <path d="M200 74 C 126 74, 94 136, 98 214 C 100 280, 84 330, 94 382 C 102 414, 150 416, 172 402 L 228 402 C 250 416, 298 414, 306 382 C 316 330, 300 280, 302 214 C 306 136, 274 74, 200 74 Z" fill="url(#av-hair-back)" />
      </g>

      <g ref={body}>
        {/* Neck and collarbone */}
        <path d="M176 292 C 176 324, 172 346, 162 366 C 178 394, 222 394, 238 366 C 228 346, 224 324, 224 292 Z" fill="url(#av-neck)" />
        <path d="M176 308 C 188 326, 212 326, 224 308 L 224 292 L 176 292 Z" fill="#9c5f40" opacity="0.5" filter="url(#av-soft)" />
        {/* Top with a soft scoop neck */}
        <path d="M132 380 C 150 372, 156 368, 162 366 C 178 396, 222 396, 238 366 C 244 368, 250 372, 268 380 L 276 500 L 124 500 Z" fill="url(#av-top)" />
        {/* Fine gold chain */}
        <path d="M170 372 C 182 394, 218 394, 230 372" fill="none" stroke="#d9b56c" strokeWidth="1.3" opacity="0.9" />
        <circle cx="200" cy="389.5" r="2.6" fill="#e6c27a" />
        {/* Blazer */}
        <path d="M18 520 C 26 424, 86 386, 152 368 C 156 410, 168 452, 186 520 Z" fill="url(#av-blazer)" />
        <path d="M382 520 C 374 424, 314 386, 248 368 C 244 410, 232 452, 214 520 Z" fill="url(#av-blazer)" />
        {/* Lapels */}
        <path d="M152 368 C 146 378, 138 390, 134 402 L 156 428 L 146 440 L 186 520 C 168 452, 156 410, 152 368 Z" fill="#283646" />
        <path d="M248 368 C 254 378, 262 390, 266 402 L 244 428 L 254 440 L 214 520 C 232 452, 244 410, 248 368 Z" fill="#283646" />
        <path d="M152 368 C 156 410, 168 452, 186 520" fill="none" stroke="#4b6078" strokeWidth="1.2" opacity="0.7" />
        <path d="M248 368 C 244 410, 232 452, 214 520" fill="none" stroke="#4b6078" strokeWidth="1.2" opacity="0.7" />
      </g>

      <g ref={head}>
        {/* Face */}
        <path d="M200 116 C 246 116, 272 152, 272 206 C 272 258, 248 302, 200 318 C 152 302, 128 258, 128 206 C 128 152, 154 116, 200 116 Z" fill="url(#av-skin)" />
        {/* Jaw and cheek shading */}
        <path d="M132 238 C 144 286, 172 312, 200 318 C 228 312, 256 286, 268 238 C 258 280, 234 304, 200 308 C 166 304, 142 280, 132 238 Z" fill="#ad6c4b" opacity="0.35" filter="url(#av-soft)" />
        <ellipse cx="160" cy="260" rx="21" ry="13" fill="url(#av-cheek)" />
        <ellipse cx="240" cy="260" rx="21" ry="13" fill="url(#av-cheek)" />

        {/* Eyes */}
        {[
          { clip: "av-eyeL", cx: 172, lid: lidL, iris: irisL, d: "M149 224 C 158 210, 184 208, 195 222 C 185 232, 160 234, 149 224 Z" },
          { clip: "av-eyeR", cx: 228, lid: lidR, iris: irisR, d: "M205 222 C 216 208, 242 210, 251 224 C 240 234, 215 232, 205 222 Z" },
        ].map((e) => (
          <g key={e.clip}>
            <path d={e.d} fill="#b97452" opacity="0.45" transform="translate(0 -4)" filter="url(#av-soft)" />
            <path d={e.d} fill="#f8f4ef" />
            <g clipPath={`url(#${e.clip})`}>
              <g ref={e.iris}>
                <circle cx={e.cx} cy="221" r="10.5" fill="url(#av-iris)" />
                <circle cx={e.cx} cy="221" r="4.8" fill="#0c0705" />
                <circle cx={e.cx + 3.4} cy="217.2" r="2.4" fill="#fff" opacity="0.92" />
                <circle cx={e.cx - 3} cy="224.5" r="1.1" fill="#fff" opacity="0.4" />
              </g>
              <rect ref={e.lid} x={e.cx - 26} y="205" width="52" height="2" fill="#d1946f" />
            </g>
            {/* Lash line and the lid crease */}
            <path d={e.d.split(" C ").slice(0, 2).join(" C ")} fill="none" stroke="#1a0f09" strokeWidth="3" strokeLinecap="round" />
            <path d={e.d.split(" C ").slice(0, 2).join(" C ")} fill="none" stroke="#a76546" strokeWidth="1.3" strokeLinecap="round" opacity="0.6" transform="translate(0 -7)" />
          </g>
        ))}

        {/* Eyebrows: tapered */}
        <g ref={brows}>
          <path d="M145 205 C 154 191, 178 187, 195 195 C 194 198, 181 196, 160 198 C 154 199, 150 202, 147 207 Z" fill="#24150d" />
          <path d="M255 205 C 246 191, 222 187, 205 195 C 206 198, 219 196, 240 198 C 246 199, 250 202, 253 207 Z" fill="#24150d" />
        </g>

        {/* Nose */}
        <path d="M195 242 C 194 250, 192 256, 191 261" fill="none" stroke="#a9694a" strokeWidth="1.5" strokeLinecap="round" opacity="0.4" />
        <path d="M189 263 C 194 270, 206 270, 211 263" fill="none" stroke="#9b5c40" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
        <path d="M187 262 C 192 272, 208 272, 213 262" fill="#9c5f40" opacity="0.3" filter="url(#av-soft)" />
        <path d="M204 232 C 206 244, 207 252, 206 258" fill="none" stroke="#fff" strokeWidth="2.2" opacity="0.2" strokeLinecap="round" />

        {/* Mouth */}
        <g transform="translate(200 289)">
          <path d="M -18 0 C -9 1, 9 1, 18 0 C 9 1, -9 1, -18 0 Z" fill="#3a1315" clipPath="url(#av-mouth)" />
          <rect x="-30" y="-1" width="60" height="30" fill="#3a1315" clipPath="url(#av-mouth)" />
          <rect ref={teeth} x="-15" y="-1" width="30" height="5.5" rx="2" fill="#f5f2ed" clipPath="url(#av-mouth)" opacity="0" />
          <path ref={lower} d={REST_MOUTH.lower} fill="url(#av-lip)" />
          <path ref={upper} d={REST_MOUTH.upper} fill="#b4524f" />
        </g>

        {/* Key light */}
        <path d="M200 116 C 246 116, 272 152, 272 206 C 272 258, 248 302, 200 318 C 152 302, 128 258, 128 206 C 128 152, 154 116, 200 116 Z" fill="url(#av-light)" pointerEvents="none" />

        {/* Front hair: side part, a swept fringe and locks framing the face */}
        <path d="M168 98 C 138 104, 120 146, 124 208 C 128 178, 136 156, 150 144 C 156 128, 162 112, 168 98 Z" fill="url(#av-hair)" />
        <path d="M168 98 C 226 86, 284 120, 276 212 C 270 186, 260 166, 240 156 C 214 146, 184 148, 152 160 C 146 156, 150 140, 156 128 C 160 116, 164 106, 168 98 Z" fill="url(#av-hair)" />
        <path d="M176 112 C 210 104, 248 118, 266 152" fill="none" stroke="url(#av-hair-shine)" strokeWidth="8" strokeLinecap="round" />
        <path d="M160 146 C 186 136, 222 136, 250 150" fill="none" stroke="#3d281b" strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />
        <path d="M130 160 C 112 220, 116 300, 104 360 C 100 386, 114 406, 136 404 C 128 376, 134 328, 140 290 C 136 262, 130 236, 129 206 C 129 186, 130 172, 132 164 Z" fill="url(#av-hair)" />
        <path d="M270 160 C 288 220, 284 300, 296 360 C 300 386, 286 406, 264 404 C 272 376, 266 328, 260 290 C 264 262, 270 236, 271 206 C 271 186, 270 172, 268 164 Z" fill="url(#av-hair)" />
        <path d="M128 200 C 122 250, 122 310, 114 356" fill="none" stroke="url(#av-hair-shine)" strokeWidth="4" strokeLinecap="round" opacity="0.6" />
        <path d="M272 200 C 278 250, 278 310, 286 356" fill="none" stroke="url(#av-hair-shine)" strokeWidth="4" strokeLinecap="round" opacity="0.6" />
      </g>
    </svg>
  );
}
