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

function visemeFor(text: string, i: number): Viseme {
  const ch = text[i]?.toLowerCase() ?? " ";
  const next = text[i + 1]?.toLowerCase() ?? "";
  if (/[ ,.!?;:—-]/.test(ch)) return V.rest!;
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
  const c = -smile * 3.2; // corner lift
  const upperOuter = `M ${-w} ${c} C ${-w * 0.55} ${-7 + c * 0.3}, -6 ${-8.5}, 0 ${-5.2} C 6 ${-8.5}, ${w * 0.55} ${-7 + c * 0.3}, ${w} ${c}`;
  const upperInner = `C ${w * 0.5} ${0.8 + o * 0.08}, ${-w * 0.5} ${0.8 + o * 0.08}, ${-w} ${c} Z`;
  const lowerInnerY = 0.9 + o;
  const lower = `M ${-w} ${c} C ${-w * 0.5} ${lowerInnerY}, ${w * 0.5} ${lowerInnerY}, ${w} ${c} C ${w * 0.62} ${lowerInnerY + 8.5}, ${-w * 0.62} ${lowerInnerY + 8.5}, ${-w} ${c} Z`;
  const inner = `M ${-w + 1} ${c} C ${-w * 0.5} ${0.8 + o * 0.08}, ${w * 0.5} ${0.8 + o * 0.08}, ${w - 1} ${c} C ${w * 0.5} ${lowerInnerY}, ${-w * 0.5} ${lowerInnerY}, ${-w + 1} ${c} Z`;
  return { upper: `${upperOuter} ${upperInner}`, lower, inner };
}

export function Avatar({ driver, className }: { driver: FaceDriver; className?: string }) {
  const head = useRef<SVGGElement>(null);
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
      head.current?.setAttribute("transform", `translate(${tx.toFixed(2)} ${ty.toFixed(2)}) rotate(${rot.toFixed(2)} 200 330) rotate(${nodAngle.toFixed(2)} 200 260)`);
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
        <radialGradient id="av-bg" cx="50%" cy="35%" r="80%">
          <stop offset="0" stopColor="#3b4a63" />
          <stop offset="1" stopColor="#141a26" />
        </radialGradient>
        <radialGradient id="av-skin" cx="42%" cy="38%" r="70%">
          <stop offset="0" stopColor="#f3cdb0" />
          <stop offset="0.55" stopColor="#e4ae8b" />
          <stop offset="1" stopColor="#c48765" />
        </radialGradient>
        <linearGradient id="av-neck" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b97a59" />
          <stop offset="0.5" stopColor="#d79d7b" />
        </linearGradient>
        <linearGradient id="av-hair" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3a2519" />
          <stop offset="0.6" stopColor="#21140d" />
          <stop offset="1" stopColor="#120a06" />
        </linearGradient>
        <linearGradient id="av-hair-shine" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6b4630" stopOpacity="0" />
          <stop offset="0.5" stopColor="#8a5c40" stopOpacity="0.55" />
          <stop offset="1" stopColor="#6b4630" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="av-blazer" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2c3a57" />
          <stop offset="1" stopColor="#151d2e" />
        </linearGradient>
        <radialGradient id="av-iris" cx="45%" cy="40%" r="60%">
          <stop offset="0" stopColor="#8a5a34" />
          <stop offset="0.7" stopColor="#4a2e17" />
          <stop offset="1" stopColor="#21140a" />
        </radialGradient>
        <radialGradient id="av-cheek" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#e0806a" stopOpacity="0.35" />
          <stop offset="1" stopColor="#e0806a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="av-light" cx="35%" cy="30%" r="60%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="av-lip" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b8555a" />
          <stop offset="1" stopColor="#9a3f45" />
        </linearGradient>
        <filter id="av-blur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="18" />
        </filter>
        <filter id="av-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <clipPath id="av-eyeL">
          <path d="M152 222 C 160 210, 182 209, 190 221 C 182 230, 160 231, 152 222 Z" />
        </clipPath>
        <clipPath id="av-eyeR">
          <path d="M210 221 C 218 209, 240 210, 248 222 C 240 231, 218 230, 210 221 Z" />
        </clipPath>
        <clipPath id="av-mouth">
          <path ref={inner} d="M -18 0 C -9 1, 9 1, 18 0 C 9 1, -9 1, -18 0 Z" />
        </clipPath>
      </defs>

      {/* Office background, out of focus */}
      <rect x="-1200" y="-600" width="2800" height="1600" fill="#1a2232" />
      <rect x="-200" y="-100" width="800" height="680" fill="url(#av-bg)" />
      <g filter="url(#av-blur)" opacity="0.7">
        <rect x="18" y="40" width="110" height="190" rx="8" fill="#6f87ad" opacity="0.55" />
        <rect x="290" y="30" width="90" height="140" rx="8" fill="#8fa6c9" opacity="0.4" />
        <circle cx="330" cy="260" r="40" fill="#d9b98a" opacity="0.35" />
        <circle cx="60" cy="330" r="30" fill="#4f7a5a" opacity="0.5" />
      </g>
      <circle ref={glow} cx="200" cy="230" r="150" fill="#7c9cff" opacity="0.15" filter="url(#av-blur)" />

      <g ref={body}>
        {/* Hair falling behind the shoulders */}
        <path d="M112 200 C 100 300, 108 360, 128 400 L 272 400 C 292 360, 300 300, 288 200 Z" fill="url(#av-hair)" />
        {/* Neck */}
        <path d="M172 300 C 172 330, 168 352, 160 372 L 200 412 L 240 372 C 232 352, 228 330, 228 300 Z" fill="url(#av-neck)" />
        <path d="M172 318 C 186 334, 214 334, 228 318 L 228 300 L 172 300 Z" fill="#a8694b" opacity="0.45" filter="url(#av-soft)" />
        {/* Shirt and blazer */}
        <path d="M20 520 C 30 418, 92 384, 160 368 L 200 420 L 240 368 C 308 384, 370 418, 380 520 Z" fill="url(#av-blazer)" />
        <path d="M160 368 L 200 440 L 240 368 L 226 364 L 200 400 L 174 364 Z" fill="#eef2f8" />
        <path d="M160 368 L 186 470 L 150 480 L 128 392 Z" fill="#243150" />
        <path d="M240 368 L 214 470 L 250 480 L 272 392 Z" fill="#243150" />
        <path d="M174 364 L 200 400 L 226 364" fill="none" stroke="#cfd8e6" strokeWidth="1.5" />
        <circle cx="282" cy="420" r="3" fill="#c9a24a" opacity="0.8" />
      </g>

      <g ref={head}>
        {/* Back hair volume */}
        <path d="M118 210 C 104 120, 160 72, 206 74 C 262 76, 304 122, 286 214 C 282 240, 276 262, 272 280 L 128 280 C 124 262, 120 240, 118 210 Z" fill="url(#av-hair)" />
        {/* Ears */}
        <ellipse cx="124" cy="232" rx="11" ry="19" fill="#d29a77" />
        <ellipse cx="276" cy="232" rx="11" ry="19" fill="#d29a77" />
        <circle cx="124" cy="252" r="2.6" fill="#e8d6a8" />
        <circle cx="276" cy="252" r="2.6" fill="#e8d6a8" />
        {/* Face */}
        <path d="M200 112 C 248 112, 278 150, 278 206 C 278 262, 252 310, 200 322 C 148 310, 122 262, 122 206 C 122 150, 152 112, 200 112 Z" fill="url(#av-skin)" />
        {/* Jaw and cheek shading */}
        <path d="M128 240 C 140 290, 170 316, 200 322 C 230 316, 260 290, 272 240 C 262 284, 236 306, 200 310 C 164 306, 138 284, 128 240 Z" fill="#b5785a" opacity="0.35" filter="url(#av-soft)" />
        <ellipse cx="160" cy="262" rx="22" ry="14" fill="url(#av-cheek)" />
        <ellipse cx="240" cy="262" rx="22" ry="14" fill="url(#av-cheek)" />

        {/* Eyes */}
        {[
          { clip: "av-eyeL", cx: 171, lid: lidL, iris: irisL, d: "M152 222 C 160 210, 182 209, 190 221 C 182 230, 160 231, 152 222 Z" },
          { clip: "av-eyeR", cx: 229, lid: lidR, iris: irisR, d: "M210 221 C 218 209, 240 210, 248 222 C 240 231, 218 230, 210 221 Z" },
        ].map((e) => (
          <g key={e.clip}>
            <path d={e.d} fill="#c98f6e" opacity="0.5" transform="translate(0 -3)" filter="url(#av-soft)" />
            <path d={e.d} fill="#f7f3ef" />
            <g clipPath={`url(#${e.clip})`}>
              <g ref={e.iris}>
                <circle cx={e.cx} cy="220.5" r="9.6" fill="url(#av-iris)" />
                <circle cx={e.cx} cy="220.5" r="4.4" fill="#0d0805" />
                <circle cx={e.cx + 3} cy="217" r="2.2" fill="#fff" opacity="0.9" />
                <circle cx={e.cx - 3} cy="224" r="1" fill="#fff" opacity="0.4" />
              </g>
              <rect ref={e.lid} x={e.cx - 22} y="204" width="44" height="2" fill="#dca283" />
            </g>
            <path d={e.d.split(" C ").slice(0, 2).join(" C ")} fill="none" stroke="#1d120b" strokeWidth="2.4" strokeLinecap="round" />
            <path d={e.d.split(" C ").slice(0, 2).join(" C ")} fill="none" stroke="#b98063" strokeWidth="1.2" strokeLinecap="round" opacity="0.6" transform="translate(0 -6)" />
          </g>
        ))}

        {/* Eyebrows */}
        <g ref={brows}>
          <path d="M148 204 C 158 194, 176 192, 190 198" fill="none" stroke="#2b1a10" strokeWidth="4.2" strokeLinecap="round" />
          <path d="M210 198 C 224 192, 242 194, 252 204" fill="none" stroke="#2b1a10" strokeWidth="4.2" strokeLinecap="round" />
        </g>

        {/* Nose */}
        <path d="M197 226 C 194 246, 190 258, 192 266 C 196 270, 204 270, 208 266" fill="none" stroke="#b37455" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
        <path d="M188 264 C 192 270, 208 270, 212 264" fill="#a8694b" opacity="0.35" filter="url(#av-soft)" />
        <ellipse cx="193" cy="266" rx="2.6" ry="1.5" fill="#7a4532" opacity="0.6" />
        <ellipse cx="207" cy="266" rx="2.6" ry="1.5" fill="#7a4532" opacity="0.6" />
        <path d="M204 232 C 206 244, 207 252, 206 258" fill="none" stroke="#fff" strokeWidth="2" opacity="0.18" strokeLinecap="round" />

        {/* Mouth */}
        <g transform="translate(200 288)">
          <path d="M -18 0 C -9 1, 9 1, 18 0 C 9 1, -9 1, -18 0 Z" fill="#3b1416" clipPath="url(#av-mouth)" />
          <rect x="-30" y="-1" width="60" height="30" fill="#3b1416" clipPath="url(#av-mouth)" />
          <rect ref={teeth} x="-15" y="-1" width="30" height="5.5" rx="2" fill="#f4f1ec" clipPath="url(#av-mouth)" opacity="0" />
          <path ref={lower} fill="url(#av-lip)" />
          <path ref={upper} fill="#a8464c" />
        </g>

        {/* Front hair: side part and fringe */}
        <path d="M206 92 C 160 92, 126 128, 122 196 C 132 160, 150 132, 182 120 C 196 140, 236 150, 272 150 C 282 164, 284 182, 280 200 C 296 140, 266 92, 206 92 Z" fill="url(#av-hair)" />
        <path d="M150 118 C 176 104, 228 102, 262 128" fill="none" stroke="url(#av-hair-shine)" strokeWidth="9" strokeLinecap="round" />
        <path d="M122 196 C 116 236, 118 280, 132 300 C 128 270, 128 236, 134 200 Z" fill="url(#av-hair)" />
        <path d="M280 196 C 288 236, 284 282, 270 302 C 274 270, 274 236, 268 200 Z" fill="url(#av-hair)" />

        {/* Key light */}
        <path d="M200 112 C 248 112, 278 150, 278 206 C 278 262, 252 310, 200 322 C 148 310, 122 262, 122 206 C 122 150, 152 112, 200 112 Z" fill="url(#av-light)" pointerEvents="none" />
      </g>
    </svg>
  );
}
