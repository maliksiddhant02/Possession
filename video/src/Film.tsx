// The Possession film. This file is the edit: the shots in order, each timed in beats of the music (122 BPM, see kit.tsx).
// Shots are either the product's own 3D board on a set (Stage.tsx), type on a flat colour, or a close-up of the real app.
// Script in words: video/SCRIPT.md.
//
// Music: "Arcade" by Flanzen (CC BY 3.0, credit in CREDITS.md), public/sfx/music.wav, with 16 beats of its bridge repeated twice: a hit on beat 15,
// a build, drop at 47, the drums stop at 75, drop at 79, stop at 107, a quiet bridge from 111, the ending drop at 175 and the
// last hit at 183. Jokes go where the drums stop; "can't I just ask a chatbot?" is the bridge.
import { Audio } from "@remotion/media";
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { AbsoluteFill, continueRender, delayRender, OffthreadVideo, Sequence, staticFile, useVideoConfig } from "remotion";
import * as THREE from "three";
import { B, C, FELL, Flash, inOut, k, kick, lerp, lub, Mark, MONO, out, Panel, path, SANS, ShotLen, Slam, Typed, useBeat } from "./kit.tsx";
import { AT, CX, Led, PIXELS, spot, Stage, VIGNETTE } from "./Stage.tsx";

const IT = { fontStyle: "italic" } as const;
const [lx, , lz] = AT.led, [px, , pz] = AT.pad, [sx, , sz] = AT.servo, [bx, , bz] = AT.buzzer, [cx] = AT.chip;

// ---------------------------------------------------------------- 0 to 15: the problem, in daylight

/** Somebody talks to a chip. It's a chip. */
const Hook = () => {
  const b = useBeat();
  const fall = b < 0.9 ? 1 - (b / 0.9) ** 2 : Math.max(0, Math.sin((b - 0.9) * 5.5)) * 0.1 * Math.exp(-(b - 0.9) * 3);
  // the lights fail just before the hit
  const dark = (b > 13.1 && b < 13.3) || (b > 13.7 && b < 13.82) || b > 14.1;
  // the chip and the light it should turn on, then the light doing nothing, then the chip
  const cam = b < 4 ? path(b, [[0, { pos: [-8, 100, 190], look: [-12, 36, 0], fov: 32 }], [4, { pos: [-12, 90, 172], look: [-12, 34, 0], fov: 32 }]])
    : b < 8 ? path(b, [[4, { pos: [lx + 18, 31, lz + 70], look: [lx, 23, lz], fov: 32, roll: 0.05 }], [8, { pos: [lx + 9, 27, lz + 50], look: [lx, 22, lz], fov: 32, roll: 0.05 }]])
    : b < 11 ? path(b, [[8, { pos: [cx + 2, 158, 28], look: [cx, 12, -16], fov: 30, roll: -0.1 }], [11, { pos: [cx - 2, 148, 24], look: [cx, 12, -16], fov: 30, roll: -0.04 }]])
    : path(b, [[11, { pos: [-34, 78, 160], look: [-20, 30, 0], fov: 32 }], [15, { pos: [-40, 62, 136], look: [-20, 26, 0], fov: 32 }]], out);
  return (
    <>
      <Stage bg={dark ? C.deep : C.paper} light={dark ? 0.05 : 1} table={false}
        lift={fall * 46} turn={[fall * 0.5, fall * 0.4, fall * 0.3]} cam={cam} />
      <Slam at={1} off={4} size={230} font={FELL} y={0.18} color={C.ink} style={IT}>“turn on the light”</Slam>
      <Slam at={5.6} off={8} size={230} font={FELL} y={0.17} color={C.ink} style={IT}>“…please?”</Slam>
      <Slam at={8} off={11} size={112} y={0.14} color={C.ink}>This chip doesn't speak English.</Slam>
      <Slam at={11} size={160} y={0.19} color={dark ? C.rose : C.crimson}>So we possessed it.</Slam>
    </>
  );
};

// ---------------------------------------------------------------- 15 to 47: the séance

const Name = () => {
  const b = useBeat();
  return (
    <>
      <Stage light={0.22 + kick(b, 0, 1.5) * 0.9} parts={[]} breadboard={false} bg={C.deep}
        chip={false} planchette={{ x: CX, z: 70, y: 3, eye: "#ff5a70" }}
        cam={path(b, [[0, { pos: [CX - 10, 74, 190], look: [CX, 17, 40], fov: 30 }], [4, { pos: [CX + 10, 56, 168], look: [CX, 19, 40], fov: 30 }]], out)} />
      <AbsoluteFill style={{ background: "linear-gradient(rgba(11,2,6,0.92) 30%, transparent 62%)" }} />
      <Slam size={330} font={FELL} y={0.27}>Possession</Slam>
      <Flash at={0} color={C.crimson} />
    </>
  );
};

const Wish = () => (
  <AbsoluteFill style={{ background: C.crimson }}>
    <Slam at={0} size={84} y={0.15}>Type what you want.</Slam>
    <Typed text={"“a heartbeat,\nbut scared”"} at={0.3} per={0.09} size={290} y={0.56} />
  </AbsoluteFill>
);

const WORD = "HEARTBEAT";
const HOP = (n: number) => 0.74 * 0.82 ** n; // each letter comes faster than the last
const LETTER = [...WORD].map((_, n) => Array.from({ length: n }, (_, i) => HOP(i)).reduce((a, v) => a + v, 0));
/** Overhead, chasing the planchette from letter to letter, faster and faster. */
const Spell = () => {
  const b = useBeat();
  const i = Math.max(0, LETTER.findLastIndex((t) => b >= t)), d = HOP(i), u = k(b - LETTER[i], 0, d * 0.7, inOut);
  const from = i ? spot(WORD[i - 1]) : [CX, 60], to = spot(WORD[i]);
  const x = lerp(from[0], to[0], u), z = lerp(from[1], to[1], u), follow = lerp(0.85, 0.35, k(b, 0.5, 3, inOut));
  return (
    <>
      <Stage light={0.75} parts={[]} breadboard={false} chip={false} planchette={{ x, z: z + 1.6, y: 3 + Math.sin(u * Math.PI) * 4, turn: (to[0] - from[0]) * -0.0035 * Math.sin(u * Math.PI) }}
        cam={{ pos: [lerp(CX, x, follow), lerp(165, 270, k(b, 0.5, 3.4, inOut)), lerp(z + 72, 60, 1 - follow)], look: [lerp(CX, x, follow), 0, lerp(z + 20, -10, 1 - follow)], fov: 34, roll: b * 0.02 }} />
      <AbsoluteFill style={{ background: "linear-gradient(transparent 60%, rgba(11,2,6,0.92))" }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 60, display: "flex", justifyContent: "center", gap: 26, fontFamily: FELL, fontSize: 170, lineHeight: 1, color: C.bone }}>
        {[...WORD].map((ch, n) => { const at = LETTER[n] + HOP(n) * 0.6; return <span key={n} style={{ opacity: k(b, at, at + 0.1), translate: `0 ${(1 - k(b, at, at + 0.4)) * 50}px`, color: n === i && b < 3.4 ? C.rose : C.bone }}>{ch}</span>; })}
      </div>
    </>
  );
};

/** The real program for that wish, on paper. */
const CODE = [": beat ( duty -- )", "  led pwm! 72 ms", "  0 led pwm! ;", ": heartbeat ( -- )", "  255 beat 60 ms", "  140 beat 350 ms ;"];
const Code = () => {
  const b = useBeat();
  return (
    <AbsoluteFill style={{ background: C.paper, overflow: "hidden" }}>
      <Slam size={178} x={0.07} y={0.14} align="left" color={C.ink}>It writes the code.</Slam>
      <div style={{ position: "absolute", left: 134, top: 268, fontFamily: MONO, fontWeight: 600, fontSize: 100, lineHeight: 1.26, letterSpacing: "-0.03em", color: C.ink, whiteSpace: "pre" }}>
        {CODE.map((line, n) => { const at = 0.6 + n * 0.5, v = k(b, at, at + 0.5); return <div key={n} style={{ opacity: k(b, at, at + 0.08), translate: `${(1 - v) * 160}px 0`, color: n === 0 || n === 3 ? C.crimson : C.ink }}>{line}</div>; })}
      </div>
    </AbsoluteFill>
  );
};

const Checked = () => {
  const b = useBeat();
  const scan = lerp(-60, 60, k(b, 0, 2, inOut));
  return (
    <>
      <Stage light={0.5} breadboard={false} table={false} bg={C.deep} parts={[]} cam={path(b, [[0, { pos: [cx - 8, 140, 42], look: [cx, 10, -13], fov: 30, roll: 0.06 }], [2, { pos: [cx + 6, 128, 38], look: [cx, 10, -13], fov: 30, roll: 0 }]], out)}>
        <mesh position={[cx + scan * 0.7, 26, 0]}><boxGeometry args={[0.7, 0.5, 70]} /><meshBasicMaterial color={C.green} toneMapped={false} /></mesh>
        <pointLight position={[cx + scan * 0.7, 30, 0]} color={C.green} intensity={5000} distance={60} />
      </Stage>
      <Slam size={170} y={0.1}>Checks it.</Slam>
    </>
  );
};

/** The rehearsal: the same board as its own ghost. */
const Rehearsed = () => {
  const b = useBeat();
  return (
    <AbsoluteFill style={{ background: C.bone }}>
      <AbsoluteFill style={{ filter: "invert(1) grayscale(1) contrast(1.25)" }}>
        <Stage light={0.8} table={false} bg="#000000" led={lub(b * 1.5)} cam={path(b, [[0, { pos: [70, 100, 220], look: [0, -14, 0], fov: 34 }], [2, { pos: [20, 90, 190], look: [0, -14, 0], fov: 34 }]], out)} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: C.crimson, mixBlendMode: "screen", opacity: 0.35 }} />
      <Slam size={176} y={0.82} color={C.crimson}>Tests it on a 3D copy.</Slam>
    </AbsoluteFill>
  );
};

/** The spell runs down the cable. The room goes black as it reaches the chip. */
const Sent = () => {
  const b = useBeat();
  const c = lerp(0.56, 1, k(b, 0, 2.6, inOut)), on = b < 2.5 ? 0 : 0.75 + kick(b, 2.5, 0.5);
  return (
    <>
      <Stage light={0.5} cable={Math.min(c, 0.999)} led={on} bg={C.deep}
        cam={path(b, [[0, { pos: [-250, 34, 120], look: [-190, 2, 40], fov: 38, roll: -0.12 }], [2.6, { pos: [-128, 26, 52], look: [-84, 12, 0], fov: 36 }]], inOut)} />
      <Slam size={170} y={0.13}>Sends it to the chip.</Slam>
    </>
  );
};

/** Twelve LEDs stood in a circle round the chip. `v(i)`: how bright each one is. */
const Ring = ({ v, r = 58 }: { v: (i: number) => number; r?: number }) => {
  const all = Array.from({ length: 12 }, (_, i) => v(i)), sum = all.reduce((a, x) => a + x, 0) / 12;
  return (
    <>
      {all.map((x, i) => { const a = (i / 12) * Math.PI * 2 - Math.PI / 2; return <Led key={i} v={x} color="#ff3b2a" lamp={false} at={[cx + Math.cos(a) * r, 0, Math.sin(a) * r]} />; })}
      <pointLight position={[cx, 30, 0]} color="#ff3b2a" intensity={sum * 14000} distance={420} decay={1.8} />
    </>
  );
};

/** The build: the ring lights one by one, the chip lifts and turns, and the light swallows the frame on the drop. */
const Ritual = () => {
  const b = useBeat(), up = k(b, 3.6, 7.4, inOut), shake = Math.max(0, b - 5) * 0.35;
  const cam = b < 4 ? path(b, [[0, { pos: [cx - 96, 15, 84], look: [cx - 4, 11, 0], fov: 34 }], [4, { pos: [cx - 34, 24, 118], look: [cx, 12, 0], fov: 36 }]], inOut)
    : path(b, [[4, { pos: [cx, 236, 60], look: [cx, 0, 4], fov: 36, roll: -0.5 }], [8, { pos: [cx, 92, 12], look: [cx, 18, 1], fov: 40, roll: 1 }]], inOut, 0.3, shake);
  return (
    <>
    <Stage bg={C.deep} breadboard={false} parts={[]} light={0.6 - k(b, 0, 4) * 0.42 + up * 0.1} lift={up * 30 - 8} cam={cam}
      turn={[Math.sin(b * 47) * 0.03 * shake, k(b, 4, 8, (t) => t * t * t) * Math.PI * 4, Math.sin(b * 39) * 0.04 * shake]}>
      <Ring v={(i) => { const at = i * 0.5; return b < at ? 0 : 0.65 + 0.5 * kick(b, at, 0.5) + Math.sin(b * 17 + i * 2) * 0.08; }} />
    </Stage>
      <AbsoluteFill style={{ background: C.rose, opacity: k(b, 6.8, 8, (t) => t * t * t) }} />
    </>
  );
};

// ---------------------------------------------------------------- 47 to 75: alive

const Alive = () => {
  const b = useBeat(), v = lub(b);
  return (
    <>
      <Stage bg={C.deep} light={0.05} led={v} cam={path(b, [[0, { pos: [lx + 34, 17, 46], look: [lx + 10, 15, lz], fov: 34, roll: 0.05 }], [4, { pos: [lx - 14, 34, 62], look: [lx + 14, 15, lz], fov: 34, roll: -0.03 }]], out, 0.2, v * 0.12)} />
      <AbsoluteFill style={{ scale: String(1 + v * 0.03) }}><Slam size={270} x={0.53} y={0.5} align="left">{"It's\nalive."}</Slam></AbsoluteFill>
      <Flash at={0} color={C.rose} strength={1} />
    </>
  );
};

/** The real board, steadied. Its heartbeat lands on the music's (scripts/real-clips.py). */
const RealChip = () => (
  <>
    <OffthreadVideo src={staticFile("real/heartbeat.mp4")} muted style={{ width: 1920, height: 1080, filter: "contrast(1.12) saturate(1.15)" }} />
    <AbsoluteFill style={{ background: "linear-gradient(transparent 55%, rgba(11,2,6,0.95) 84%)" }} />
    <Slam size={190} y={0.85}>On a real chip.</Slam>
  </>
);

const Ask = ({ children, color = C.bone }: { children: ReactNode; color?: string }) => <Slam size={150} font={FELL} y={0.15} color={color} style={{ fontStyle: "italic" }}>{children}</Slam>;

const Candle = () => {
  const b = useBeat();
  const v = 0.62 + Math.sin(b * 9.1) * 0.16 + Math.sin(b * 21.7) * 0.1 + Math.sin(b * 4.3) * 0.1;
  return (
    <>
        <Stage bg={C.deep} light={0.06} led={v} ledColor="#ff9a3c" cam={path(b, [[0, { pos: [lx - 34, 16, 58], look: [lx, 19, lz], fov: 30 }], [4, { pos: [lx + 6, 18, 60], look: [lx, 19, lz], fov: 30 }]], out)} />
      <Ask>“flicker like a candle”</Ask>
    </>
  );
};

const Wave = () => {
  const b = useBeat();
  return (
    <>
        <Stage bg={C.crimson} table={false} parts={["servo", "led"]} servo={90 + 62 * Math.sin(b * Math.PI)} cam={path(b, [[0, { pos: [sx + 26, 78, 92], look: [sx + 5, 22, sz], fov: 34 }], [4, { pos: [sx - 8, 70, 88], look: [sx + 5, 22, sz], fov: 34 }]], out)} />
      <Ask>“wave at me”</Ask>
    </>
  );
};

const Scream = () => {
  const b = useBeat(), hot = Math.floor(b * 2) % 2 === 0;
  return (
    <>
        <Stage bg={hot ? C.blood : C.deep} table={false} parts={["buzzer", "led"]} led={hot ? 1 : 0} siren={b * B} light={hot ? 0.9 : 0.5}
          cam={path(b, [[0, { pos: [bx - 22, 66, 84], look: [bx, 14, bz], fov: 34, roll: -0.12 }], [4, { pos: [bx - 10, 48, 62], look: [bx, 14, bz], fov: 34, roll: 0.1 }]], out, 0.4, 0.8)} />
      <AbsoluteFill style={{ background: "linear-gradient(rgba(11,2,6,0.9) 12%, transparent 42%)" }} />
      <AbsoluteFill style={{ transform: `translate(${Math.sin(b * 70) * 7}px, ${Math.sin(b * 83) * 6}px)` }}><Slam size={230} font={FELL} y={0.16} style={IT}>“now scream”</Slam></AbsoluteFill>
    </>
  );
};

/** Type it, click it, watch it. The close-up of the text box is redrawn over the recording (same place, same size) so it's sharp. */
const CLICK = 4.5, BOX = { x: 0, y: 72, w: 290, h: 212 }; // in the app's own pixels (1440 x 810)
const StudioPanel = () => {
  const b = useBeat(), { fps } = useVideoConfig();
  const v = k(b, 0, 1), m = k(b, CLICK + 0.35, CLICK + 1.35, inOut), press = b > CLICK && b < CLICK + 0.25;
  const text = "a heartbeat, but scared", n = Math.max(0, Math.min(text.length, Math.floor((b - 0.5) / 0.115)));
  const z = lerp(3.95, 1.05, m), left = lerp(700, 204, m), top = lerp(122, 190, m);
  const go = k(b, 2.7, CLICK - 0.45, inOut), away = k(b, CLICK + 0.3, CLICK + 0.8);
  const hx = lerp(1990, left + 222 * z, go), hy = lerp(1120, top + (238 - BOX.y * (1 - m)) * z, go);
  return (
    <AbsoluteFill style={{ background: C.paper }}>
      <AbsoluteFill style={{ filter: "drop-shadow(0 50px 70px rgba(20,2,8,0.4))", translate: `0 ${(1 - v) * 1000}px`, rotate: `${lerp(1.6, 0, m) - b * 0.12}deg` }}>
        <div style={{ position: "absolute", left, top: top - BOX.y * (1 - m) * z, width: 1440, height: 810, transformOrigin: "0 0", scale: String(z), clipPath: `inset(${lerp(BOX.y, 0, m)}px ${lerp(1440 - BOX.w, 0, m)}px ${lerp(810 - BOX.y - BOX.h, 0, m)}px 0 round 8px)` }}>
          <OffthreadVideo src={staticFile("ui/studio-make.mp4")} trimBefore={Math.round((5.1 - CLICK * B) * fps)} muted style={{ width: 1440, height: 810 }} />
          <div style={{ position: "absolute", left: 0, top: 60, width: 289, height: 226, background: "#1a0810", opacity: 1 - k(m, 0.6, 1) }}>
            <div style={{ position: "absolute", left: 16, top: 19, fontFamily: FELL, fontSize: 24, lineHeight: 1.1, color: C.bone }}>What should it do?</div>
            <div style={{ position: "absolute", left: 16, top: 60, width: 257, height: 149, borderRadius: 5, background: "#0b0206", border: "1px solid #c72c41", boxShadow: "0 0 0 3px rgba(199,44,65,0.28)", boxSizing: "border-box" }}>
              <div style={{ position: "absolute", left: 12, top: 14, fontFamily: FELL, fontSize: 19, lineHeight: 1.3, color: C.bone, whiteSpace: "pre" }}>{text.slice(0, n)}<span style={{ display: "inline-block", width: 1.5, height: 22, marginLeft: 1, verticalAlign: -5, background: "#ea4a60", opacity: n < text.length || Math.floor(b * 2) % 2 ? 1 : 0 }} /></div>
              <div style={{ position: "absolute", right: 12, bottom: 10, width: 83, height: 38, borderRadius: 4, background: press ? "#8f1d30" : C.crimson, scale: press ? "0.94" : "1", color: C.bone, fontFamily: SANS, fontWeight: 650, fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center" }}>Make it</div>
            </div>
          </div>
        </div>
      </AbsoluteFill>
      <svg viewBox="0 0 17 19" style={{ position: "absolute", left: hx, top: hy + away * 900, width: 170, height: 190, translate: "-38% 0", transformOrigin: "38% 0", scale: press ? "0.86" : "1", overflow: "visible", opacity: b < 2.7 ? 0 : 1 }} shapeRendering="crispEdges">
        {PIXELS.flatMap((line, y) => [...line].flatMap((c, x) => (c === "." ? [] : [<rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={c === "x" ? C.deep : c === "c" ? C.crimson : C.bone} />])))}
      </svg>
      <Slam at={0.2} off={CLICK + 0.4} size={68} x={0.05} y={0.36} align="left" color={C.crimson}>App 1: Studio</Slam>
      <Slam at={0.4} off={3.1} size={155} x={0.05} y={0.5} align="left" color={C.ink}>Type it.</Slam>
      <Slam at={3.2} off={CLICK + 0.4} size={155} x={0.05} y={0.5} align="left" color={C.ink}>Click.</Slam>
      <Slam at={CLICK + 1} size={116} y={0.1} color={C.crimson}>That's the whole tutorial.</Slam>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 75 to 87: the drums stop. Somebody types something stupid.

const BadIdea = () => (
  <AbsoluteFill style={{ background: C.deep }}>
    <Slam at={0} size={84} y={0.3} color={C.rose}>What if the code is bad?</Slam>
    <AbsoluteFill style={{ fontFamily: MONO, fontWeight: 600, fontSize: 88, letterSpacing: "-0.04em", color: C.bone, alignItems: "center", justifyContent: "center" }}><BadLine /></AbsoluteFill>
    <Slam at={2.2} size={84} y={0.7} color="#c9b3b8">This would freeze the chip.</Slam>
  </AbsoluteFill>
);
const BadLine = () => {
  const b = useBeat(), s = ": spin led toggle ;  ' spin haunt", n = Math.max(0, Math.floor((b - 0.3) / 0.055));
  return <span style={{ whiteSpace: "pre" }}>{s.slice(0, n)}<span style={{ background: C.crimson }}> </span><span style={{ opacity: 0 }}>{s.slice(n)}</span></span>;
};

const No = () => {
  const b = useBeat();
  const [nx, nz] = spot("no"), two = b >= 2, s = kick(b, two ? 2 : 0, 0.9); // it says it twice
  return (
    <>
      <Stage light={0.85} parts={[]} breadboard={false} chip={false} planchette={{ x: nx, z: nz + 33 + s * 5, y: 3 + s * 7, turn: Math.sin(b * 40) * s * 0.25, eye: C.orange }}
        cam={two ? path(b, [[2, { pos: [nx + 5, 88, nz + 52], look: [nx, 0, nz + 4], fov: 40, roll: 0.1 }], [5, { pos: [nx - 2, 104, nz + 58], look: [nx, 0, nz + 4], fov: 40, roll: 0.02 }]], out, 0.2, s * 4)
          : path(b, [[0, { pos: [nx - 3, 44, nz + 24], look: [nx, 0, nz + 3], fov: 36, roll: -0.12 }], [2, { pos: [nx + 2, 50, nz + 28], look: [nx, 0, nz + 3], fov: 36, roll: -0.06 }]], out, 0.2, s * 4)} />
      <AbsoluteFill style={{ background: "linear-gradient(transparent 68%, rgba(11,2,6,0.9) 90%)" }} />
      <Slam size={92} y={0.9} at={2}>All code gets checked first.</Slam>
      <Flash at={0} color={C.orange} strength={1} />
    </>
  );
};

const Saved = () => {
  const b = useBeat();
  return (
    <>
      <Stage bg={C.green} table={false} breadboard={false} parts={[]} turn={[0, b * 0.12, 0]} lift={4 + Math.sin(b * 1.6) * 2} cam={{ pos: [cx, 84, 150], look: [cx, 30, 0], fov: 30 }} />
      <Slam size={150} y={0.2} color={C.ink}>The chip is fine.</Slam>
    </>
  );
};

// ---------------------------------------------------------------- 87 to 119: Summon

const Goal = () => (
  <AbsoluteFill style={{ background: C.paper }}>
    <Slam at={0} size={68} y={0.12} color={C.crimson}>App 2: Summon</Slam>
    <Slam at={0} size={110} y={0.24} color={C.ink}>Give it a goal.</Slam>
    <Typed text={"“glow brighter\nthe closer my hand gets”"} at={0.3} per={0.075} size={190} y={0.56} color={C.ink} caret={C.crimson} />
  </AbsoluteFill>
);

const padCam = (b: number, len: number) => path(b, [[0, { pos: [px + 10, 46, 110], look: [(lx + px) / 2 - 9, 34, -6], fov: 36 }], [len, { pos: [px - 26, 36, 96], look: [(lx + px) / 2 - 9, 32, -6], fov: 36 }]], inOut);

/** How bright the light is. It stays empty in try 1 and fills as the hand comes down in try 2. */
const LightBar = ({ v }: { v: number }) => (
  <div style={{ position: "absolute", left: 115, top: 236, display: "flex", alignItems: "center", gap: 32, fontFamily: SANS, fontWeight: 700, fontSize: 60, letterSpacing: "-0.03em", color: C.bone }}>
    Light
    <div style={{ width: 560, height: 60, borderRadius: 30, background: "rgba(244,227,227,0.16)", overflow: "hidden" }}><div style={{ width: `${v * 100}%`, height: "100%", background: "#ff5a48" }} /></div>
  </div>
);

/** The hand comes down and waits. Nothing happens. */
const Try1 = () => {
  const b = useBeat();
  return (
    <>
      <Stage bg={C.deep} light={0.4} parts={["led", "pad"]} hand={k(b, 0.2, 2.6, inOut)} led={0} cam={padCam(b, 6)} />
      <Slam at={0} off={2.9} size={110} x={0.06} y={0.13} align="left">Try 1.</Slam>
      <Slam at={3} size={100} x={0.06} y={0.13} align="left" color={C.orange}>The light stays off.</Slam>
      <LightBar v={0} />
    </>
  );
};

/** The real Summon, working out why. */
const Missed = () => {
  const b = useBeat(), v = k(b, 0, 0.9), z = k(b, 1.2, 2.4, inOut); // the whole app, then in on its attempts
  return (
    <AbsoluteFill style={{ background: C.paper, perspective: 1700 }}>
      <Panel src="summon-run" from={8.6} crop={[lerp(0.576, 0.875, z), lerp(0.5, 0.224, z), lerp(0.72, 2.42, z)]} w={1170} h={775} style={{ left: 660, top: 150, transform: `translateX(${(1 - v) * 1300}px) rotateY(${-16 + b * 2.4}deg) rotateZ(${1.5 - b * 0.4}deg)` }} />
      <Slam at={0.5} size={122} x={0.04} y={0.5} align="left" color={C.ink}>{"So it\nworks out\nwhy."}</Slam>
    </AbsoluteFill>
  );
};

/** The word flips round as it lands, then stays readable. */
const Backwards = () => {
  const b = useBeat(), turn = k(b, 0.5, 1.1);
  return (
    <AbsoluteFill style={{ background: C.crimson, perspective: 1600 }}>
      <Slam size={150} y={0.3}>The sensor was</Slam>
      <AbsoluteFill style={{ transform: `rotateY(${180 * (1 - turn)}deg)` }}><Slam at={0.5} size={285} y={0.55}>backwards.</Slam></AbsoluteFill>
    </AbsoluteFill>
  );
};

/** One beat of "oh.", then a line gets typed and corrected: the caret goes back and adds "re". */
const LINE = "writes its own code.";
const Oh = () => {
  const b = useBeat();
  const typed = Math.max(0, Math.floor((b - 1.05) / 0.052)), re = b > 2.85 ? "re" : b > 2.65 ? "r" : "", back = b > 2.45;
  const caret = <span style={{ display: "inline-block", width: 0 }}><span style={{ position: "absolute", width: 9, height: 138, marginTop: -118, background: C.crimson, opacity: b < 3 || Math.floor(b * 2) % 2 ? 1 : 0 }} /></span>;
  return (
    <AbsoluteFill style={{ background: C.deep }}>
      {b < 1 ? <Slam size={330} drift={0.1} font={FELL} style={IT}>oh.</Slam> : (
        <div style={{ position: "absolute", left: "50%", top: "50%", translate: "-50% -50%", scale: String(1 + (b - 1) * 0.02), fontFamily: SANS, fontWeight: 750, fontSize: 150, lineHeight: 1, letterSpacing: "-0.04em", color: C.bone, whiteSpace: "pre" }}>
          <span style={{ opacity: 0 }}>It re{LINE}</span>
          <span style={{ position: "absolute", left: 0, top: 0 }}>{"It ".slice(0, typed)}<span style={{ color: C.rose }}>{re}</span>{back && caret}{LINE.slice(0, Math.max(0, typed - 3))}{!back && caret}</span>
        </div>
      )}
    </AbsoluteFill>
  );
};

/** The held shot: the hand comes down, and this time the light comes up with it. */
const Try2 = () => {
  const b = useBeat();
  const h = k(b, 0.2, 5, inOut);
  return (
    <>
        <Stage bg={C.deep} light={0.4 - h * 0.28} parts={["led", "pad"]} hand={h} led={h ** 1.4} cam={path(b, [[0, { pos: [px - 34, 36, 96], look: [(lx + px) / 2 - 9, 33, -6], fov: 36 }], [7, { pos: [px + 4, 50, 118], look: [(lx + px) / 2 - 9, 31, -6], fov: 36 }]], inOut)} />
      <LightBar v={h ** 1.4} />
      <Slam at={0} off={4.2} size={92} x={0.06} y={0.13} align="left">Try 2: new code.</Slam>
      <Slam at={4.5} size={110} x={0.06} y={0.13} align="left" color={C.green}>Now it works.</Slam>
    </>
  );
};

// ---------------------------------------------------------------- 119 to 139: the real board

/** A square of the upright phone video. x, y: its top left corner in the video, w: how much of it to show. */
const PICK = 2.99; // seconds into the take. Up to the click it's slowed down, so there's time to read; the click and the light are at real speed
const Cut = ({ x, y, w, left, style }: { x: number; y: number; w: number; left: number; style?: CSSProperties }) => {
  const { fps } = useVideoConfig(), at = Math.round(11.24 * B * fps);
  const take = { src: staticFile("real/switching.mp4"), muted: true, style: { position: "absolute", width: (1080 * 700) / w, maxWidth: "none", left: (-x * 700) / w, top: (-y * 700) / w, filter: "contrast(1.1) saturate(1.1)" } } as const;
  return (
    <div style={{ position: "absolute", left, top: 170, width: 700, height: 700, overflow: "hidden", borderRadius: 22, boxShadow: "0 60px 120px rgba(0,0,0,0.5)", ...style }}>
      <Sequence layout="none" durationInFrames={at}><OffthreadVideo {...take} playbackRate={(PICK * fps) / at} /></Sequence>
      <Sequence layout="none" from={at}><OffthreadVideo {...take} trimBefore={Math.round(PICK * fps)} /></Sequence>
    </div>
  );
};
const FLOW = [360, 440, 520, 600, 680].map((y, n) => `M 820 ${y} C 960 ${y}, 960 ${470 + n * 14}, 1110 ${470 + n * 14}`); // they meet at the chip's plug
/** The website on the left and the chip on the right, cut from the same take, with lines flowing from one to the other. One thing at a time: click Candle at 11.24 and the real light comes on at 12. */
const RealBoard = () => {
  const b = useBeat(), site = k(b, 0, 0.9), chip = k(b, 1.8, 2.7), on = kick(b, 12, 0.8), go = k(b, 11.24, 12, (t) => t);
  const near = k(b, 6.6, 9, inOut), far = k(b, 12.8, 15, inOut); // in on the list for the click, then out to the whole board
  const crop = (a: number, c: number, d: number) => lerp(lerp(a, c, near), d, far);
  return (
    <AbsoluteFill style={{ background: C.velvet }}>
      <svg width={1920} height={1080} style={{ position: "absolute", opacity: k(b, 3, 4) * (0.6 + 0.4 * kick(b, 11.24, 2.5)) }} fill="none" strokeLinecap="round">
        {FLOW.map((d, n) => <g key={d} stroke={C.rose} strokeWidth={3}><path d={d} opacity={0.3} /><path d={d} pathLength={1} strokeDasharray="0.3 0.7" strokeDashoffset={-(b * 0.3 + go * 0.8 + n * 0.37)} /></g>)}
      </svg>
      <Cut x={crop(0, 22, 0)} y={crop(180, 340, 60)} w={crop(690, 400, 800)} left={130} style={{ translate: `${(1 - site) * -900}px 0` }} />
      <Cut x={415} y={1500} w={380} left={1090} style={{ translate: `${(1 - chip) * 900}px 0`, scale: String(1 + on * 0.03) }} />
      <Slam at={0.4} size={76} x={0.25} y={0.1} drift={0.001}>Our website</Slam>
      <Slam at={2.2} size={76} x={0.75} y={0.1} drift={0.001}>A real chip</Slam>
      <Slam at={4.2} off={7.9} size={104} y={0.9}>Make the light flicker like a candle.</Slam>
      <Slam at={8} off={11.9} size={110} y={0.9}>Click “Candle”.</Slam>
      <Slam at={12} size={110} y={0.9}>The real light flickers.</Slam>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 139 to 151: Kiro

const USED = ["Wrote the core code in it.", "Gave it rules to follow.", "Gave it tools to control the chip."]; // the last two are in .kiro
const Kiro = () => {
  const b = useBeat(), on = b >= 6, v = on ? 0.25 + lub(b) * 0.75 : 0;
  return (
    <>
      <Stage bg={C.deep} light={on ? 0.06 : 0.2} led={v} cam={path(b, [[0, { pos: [lx - 16, 31, lz + 66], look: [lx - 15, 30, lz], fov: 34 }], [12, { pos: [lx - 11, 28, lz + 57], look: [lx - 12, 27.5, lz], fov: 34 }]], inOut, 0.2)} />
      <Slam size={170} x={0.06} y={0.13} align="left">How we used Kiro</Slam>
      {USED.map((t, n) => b < 1.2 + n * 2.4 ? null : (
        <div key={t} style={{ position: "absolute", left: 120, top: 250 + n * 122, fontFamily: FELL, fontSize: 108, lineHeight: 1, color: C.green, whiteSpace: "pre", translate: `${(1 - k(b, 1.2 + n * 2.4, 1.7 + n * 2.4)) * -80}px 0` }}>{t}</div>
      ))}
    </>
  );
};

// ---------------------------------------------------------------- 151 to 175: "can't I just ask a chatbot?"

const SKETCH = `#include <Arduino.h>

const int LED_PIN = 2;
const int FREQ = 5000;
const int RESOLUTION = 8;

unsigned long lastBeat = 0;
int phase = 0;

void setup() {
  Serial.begin(115200);
  while (!Serial) { delay(10); }
  ledcAttach(LED_PIN, FREQ, RESOLUTION);
  Serial.println("Heartbeat ready");
}

void pulse(int peak, int ms) {
  for (int d = 0; d <= peak; d += 5) {
    ledcWrite(LED_PIN, d);
    delayMicroseconds(ms * 10);
  }
  for (int d = peak; d >= 0; d -= 5) {
    ledcWrite(LED_PIN, d);
    delayMicroseconds(ms * 10);
  }
}

void loop() {
  unsigned long now = millis();
  if (now - lastBeat > 420) {
    lastBeat = now;
    pulse(255, 60);
    delay(60);
    pulse(140, 60);
    phase = (phase + 1) % 4;
  }
}`.split("\n");

const Bubble = ({ at, mine, y, children }: { at: number; mine?: boolean; y: number; children: ReactNode }) => {
  const b = useBeat(), v = k(b, at, at + 0.6);
  if (b < at) return null;
  return <div style={{ position: "absolute", [mine ? "right" : "left"]: 130, top: y, padding: "44px 64px 50px", borderRadius: 64, [mine ? "borderBottomRightRadius" : "borderBottomLeftRadius"]: 12, background: mine ? C.crimson : "#fff8f6", color: mine ? C.bone : C.ink, fontFamily: SANS, fontWeight: 650, fontSize: 138, lineHeight: 1.05, letterSpacing: "-0.035em", scale: String(lerp(0.6, 1, v)), transformOrigin: mine ? "100% 100%" : "0% 100%", whiteSpace: "pre" }}>{children}</div>;
};

/** The obvious question, and the obvious answer: a wall of code. */
const Chatbot = () => {
  const b = useBeat(), go = k(b, 3.9, 7.4, (t) => t * t * 0.6 + t * 0.4), up = k(b, 3.9, 4.7, inOut);
  return (
    <AbsoluteFill style={{ background: C.paper, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: VIGNETTE }} />
      <AbsoluteFill style={{ translate: `0 ${-up * 900 - b * 16}px` }}>
        <Bubble at={0} mine y={130}>{"Can't I just ask\na chatbot?"}</Bubble>
        {b < 2.4 && <Bubble at={1.1} y={660}>{[0, 1, 2].map((i) => <span key={i} style={{ display: "inline-block", width: 34, height: 34, margin: "36px 12px", borderRadius: 17, background: C.ink, opacity: 0.45, translate: `0 ${-Math.max(0, Math.sin(b * 7 - i)) * 26}px` }} />)}</Bubble>}
        <Bubble at={2.4} y={660}>Sure! Here's the code.</Bubble>
      </AbsoluteFill>
      {b > 3.9 && <div style={{ position: "absolute", left: 130, top: 0, translate: `0 ${lerp(1100, -SKETCH.length * 105 - 80, go)}px`, fontFamily: MONO, fontWeight: 600, fontSize: 74, lineHeight: 1.42, letterSpacing: "-0.03em", color: C.ink, whiteSpace: "pre" }}>{SKETCH.map((l, n) => <div key={n} style={{ height: 105 }}>{l}</div>)}</div>}
    </AbsoluteFill>
  );
};

const CHORES = ["Install software", "Install a driver", "Pick your board", "Find the port", "Build the code", "Fix the error", "Build it again", "Hold a button", "Load it on", "Unplug. Replug."];
const DROPS = [0, 1, 2, 3, 4, 5, 5.5, 6, 6.5, 7]; // in step with pile.wav
const STILL = 9.6;
const SLAB = { w: 78, h: 12.5, d: 26 };
const slabFace = (text: string, hot: boolean) => {
  const c = document.createElement("canvas"); c.width = 1248; c.height = 200;
  const g = c.getContext("2d")!;
  g.fillStyle = hot ? C.crimson : C.ink; g.fillRect(0, 0, 1248, 200);
  g.fillStyle = C.bone; g.font = "750 122px 'Mona Sans'"; g.textAlign = "center"; g.textBaseline = "middle"; g.letterSpacing = "-4px"; g.fillText(text, 624, 106);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
};
/** Everything the code still needs, dropped on the chip one block at a time. */
const Pile = () => {
  const raw = useBeat(), b = raw - 1, slide = k(raw, 0, 0.8);
  const faces = useMemo(() => CHORES.map((t, i) => slabFace(t, i === 5)), []);
  const landed = DROPS.filter((t) => b >= t + 0.35).length, last = DROPS[Math.max(0, landed - 1)] + 0.35;
  const top = DROPS.reduce((a, t) => a + k(b, t, t + 0.9, inOut), 0) * SLAB.h, hit = landed ? kick(b, last, 0.35) : 0;
  if (raw > STILL) return <StillOff />;
  return (
    <Stage bg={C.paper} table={false} breadboard={false} parts={[]} slide={(slide - 1) * 190} turn={[0, (slide - 1) * 0.9, 0]}
      cam={{ pos: [cx - 34 + b * 5, 44 + top * 0.62, 116 + top * 1.2], look: [cx, 16 + top * 0.48 + Math.sin(b * 70) * hit * 1.2, 0], fov: 34, roll: Math.sin(b * 55) * hit * 0.012 }}>
      {CHORES.map((_, i) => {
        const t = DROPS[i], u = Math.min(1, Math.max(0, (b - t) / 0.35));
        if (b < t) return null;
        const sway = Math.sin(b * 2.6) * 0.0022 * i * i * k(b, 4, 8), squash = i === landed - 1 ? hit * 0.22 : 0;
        return (
          <mesh key={i} position={[cx + Math.sin(i * 2.4) * 4.5 + sway * 22, 21 + i * SLAB.h + (1 - u * u) * 80, 0]} rotation={[0, Math.sin(i * 1.7) * 0.13, (1 - u) * 0.25 - sway]} scale={[1 + squash * 0.3, 1 - squash, 1]}>
            <boxGeometry args={[SLAB.w, SLAB.h - 0.5, SLAB.d]} />
            {[0, 1, 2, 3, 4, 5].map((f) => <meshBasicMaterial key={f} attach={`material-${f}`} toneMapped={false} {...(f === 4 ? { map: faces[i] } : { color: i === 5 ? (f === 2 ? "#db4257" : "#8f1d30") : f === 2 ? "#4a2430" : "#0d0307" })} />)}
          </mesh>
        );
      })}
    </Stage>
  );
};
const StillOff = () => {
  const b = useBeat() - STILL;
  return (
    <>
      <Stage bg={C.paper} table={false} parts={["led"]} led={0} cam={path(b, [[0, { pos: [lx - 12, 26, 58], look: [lx + 8, 17, lz], fov: 34 }], [3, { pos: [lx - 8, 25, 52], look: [lx + 8, 17, lz], fov: 34 }]], out)} />
      <Slam at={STILL} size={165} x={0.53} y={0.27} align="left" color={C.ink}>{"The light?\nStill off."}</Slam>
    </>
  );
};

const GivesCode = () => {
  const b = useBeat();
  return (
    <AbsoluteFill style={{ background: C.deep }}>
      <div style={{ position: "absolute", inset: 0, overflow: "hidden", opacity: 0.1, fontFamily: MONO, fontWeight: 600, fontSize: 40, lineHeight: 1.4, color: C.bone, whiteSpace: "pre", padding: "0 130px", translate: `0 ${-b * 60}px` }}>{SKETCH.join("\n")}</div>
      <Slam size={190}>{"A chatbot\ngives you code."}</Slam>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 175 to the end

/** The answer: the same ring, beating. */
const GivesHeart = () => {
  const b = useBeat(), v = lub(b);
  return (
    <>
      <Stage bg={C.deep} breadboard={false} parts={[]} light={0.1 + v * 0.12} lift={-8 + v * 3} cam={path(b, [[0, { pos: [cx, 40, 132], look: [cx, 24, 0], fov: 38 }], [4, { pos: [cx, 62, 158], look: [cx, 26, 0], fov: 38 }]], out, 0.2, v * 0.3)}>
        <Ring v={() => 0.12 + v * 0.75} />
      </Stage>
      <AbsoluteFill style={{ background: "linear-gradient(rgba(11,2,6,0.85) 20%, transparent 62%)" }} />
      <Slam size={190} y={0.25}>{"Possession gives\nyou a heartbeat."}</Slam>
      <Flash at={0} color={C.rose} strength={1} />
    </>
  );
};

// The planchette says goodbye and the camera ends square above its eye. The logo is the same planchette, so on the last hit
// the drawing takes over in the same place, the eye's crimson floods the room, and the name is dealt out from behind it.
const EYE_Z = -4 * 1.15;
const GoodBye = () => {
  const b = useBeat();
  const u = k(b, 0, 2.2, inOut), [gx, gz] = spot(" "), z = gz + 34;
  return (
    <Stage light={0.85} parts={[]} breadboard={false} chip={false} planchette={{ x: lerp(CX - 110, gx, u) + Math.sin(u * 3.14) * 50, z: lerp(-50, z, u), turn: Math.sin(u * 6) * 0.3 * (1 - u) }}
      cam={path(b, [[0, { pos: [CX, 230, 110], look: [CX, 0, 30], fov: 36 }], [2, { pos: [CX, 170, 150], look: [CX, 0, 96], fov: 36 }], [4, { pos: [gx, 116, z + EYE_Z + 0.5], look: [gx, 6, z + EYE_Z], fov: 36 }]], inOut, 0)} />
  );
};

const NAME = [..."Possession"];
const End = () => {
  const b = useBeat();
  const flood = k(b, 0, 0.7), go = k(b, 0.3, 1.3, inOut), slam = kick(b, 0, 0.5);
  const size = lerp(820, 300, go), x = lerp(960, 385, go), y = lerp(540, 400, go);
  const heart = b > 2 ? lub(b) : 0, beat = heart * 0.12;
  return (
    <AbsoluteFill style={{ background: C.deep, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: C.crimson, clipPath: `circle(${flood * 1160}px at 960px 540px)` }} />
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${x}px ${y}px, #ff6a7c, transparent 62%)`, opacity: heart * 0.4 }} />
      <AbsoluteFill style={{ translate: `${Math.sin(b * 60) * slam * 16}px ${Math.sin(b * 71) * slam * 16}px`, scale: String(1 + b * 0.005) }}>
        <div style={{ position: "absolute", left: 566, top: 400, translate: "0 -50%", fontFamily: FELL, fontSize: 290, lineHeight: 1, letterSpacing: "-0.02em", color: C.bone, display: "flex" }}>
          {NAME.map((ch, n) => { const at = 0.75 + n * 0.09, v = k(b, at, at + 0.6); return <span key={n} style={{ opacity: k(b, at, at + 0.08), translate: `${(1 - v) * -220}px ${-Math.sin(v * Math.PI) * 70}px`, rotate: `${(1 - v) * -14}deg` }}>{ch}</span>; })}
        </div>
        {/* the drawn planchette starts stretched to the 3D one's shape, with its eye on the same spot */}
        <div style={{ position: "absolute", left: x, top: y, width: size, height: size, translate: `-50% ${lerp(-55.6, -50, go)}%`, transformOrigin: "50% 55.6%", scale: `${lerp(0.78, 1, k(b, 0, 0.6)) * (1 + beat)} ${lerp(1.22, 1, k(b, 0, 0.6)) * (1 + beat)}` }}><Mark size={size} pupil={C.deep} /></div>
      </AbsoluteFill>
      <Slam at={1.4} size={76} drift={0.005} y={0.62}>Type what you want. A real chip does it.</Slam>
      <Slam at={1.9} size={68} drift={0.005} y={0.74}>possession-studio.vercel.app</Slam>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- the edit

type Sfx = [beat: number, file: string, volume?: number];
type Shot = { name: string; beats: number; el: ReactNode; sfx?: Sfx[]; creep?: number };
const keys = (from: number, n: number, per: number, vol = 0.8): Sfx[] => Array.from({ length: n }, (_, i) => [from + i * per + ((i * 7) % 3) * per * 0.1, `type${1 + ((i * 5) % 3)}`, vol]);
const every = (n: number, file: string, vol = 1, from = 0): Sfx[] => Array.from({ length: n }, (_, i) => [from + i, file, vol]);

// The effects are built by scripts/make-sfx.py. The music ducks under the ones in LOUD.
export const AD: Shot[] = [
  { name: "hook", beats: 15, el: <Hook />, sfx: [[0, "fall", 0.8], [0.9, "clack"], [1, "pop", 0.8], [4, "tapestop", 0.61], [4.9, "crickets", 0.55], [5.6, "pop"], [6.2, "crickets", 0.55], [7, "whoosh", 0.7], [8, "thump"], [8, "whip", 0.6], [9.9, "whoosh", 0.6], [11, "slam", 0.9], [11.1, "suck"], [13.1, "flicker"], [13.7, "flicker"], [14.1, "powerdown"]] },
  { name: "name", beats: 4, el: <Name />, sfx: [[0, "boom", 0.9], [0.2, "drone", 0.8], [3.2, "whoosh", 0.7]] }, // 15
  { name: "wish", beats: 4, el: <Wish />, sfx: [[0, "thump", 0.8], ...keys(0.3, 26, 0.09), [2.9, "clack"], [3.4, "whoosh", 0.7]] }, // 19
  { name: "spell", beats: 4, el: <Spell />, sfx: [...LETTER.map((t, n): Sfx => [t + HOP(n) * 0.25, "slide", 0.95]), [3.5, "whip", 0.8]] }, // 23
  { name: "code", beats: 5, el: <Code />, sfx: [[0, "slam", 0.9], ...CODE.flatMap((_, n): Sfx[] => [[0.6 + n * 0.5, "whip", 0.45], [0.7 + n * 0.5, "type2"]]), [3.6, "count", 0.7]] }, // 27
  { name: "checked", beats: 2, el: <Checked />, sfx: [[0, "scan", 0.8], [0, "thump", 0.8]] }, // 32
  { name: "rehearsed", beats: 2, el: <Rehearsed />, sfx: [[0, "xray", 0.9], [0, "thump", 0.8]] }, // 34
  { name: "sent", beats: 3, el: <Sent />, sfx: [[0, "zap"], [0, "thump", 0.8], [2.5, "touch"]] }, // 36
  { name: "ritual", beats: 8, el: <Ritual />, sfx: [[0, "ring"], [4, "whoosh", 0.6]] }, // 39
  { name: "alive", beats: 4, el: <Alive />, sfx: [[0, "boom", 0.9], ...every(4, "lub", 0.9)] }, // 47, the drop
  { name: "real chip", beats: 4, el: <RealChip />, sfx: [[0, "slam", 0.8], [0, "lub"], [2.03, "lub"]] }, // 51
  { name: "candle", beats: 4, el: <Candle />, sfx: [[0, "whip", 0.6], [0, "flame", 1.1]] }, // 55
  { name: "wave", beats: 4, el: <Wave />, sfx: [[0, "whip", 0.6], [0, "servo", 0.9]] }, // 59
  { name: "scream", beats: 4, el: <Scream />, sfx: [[0, "whip", 0.6], [0, "siren"]] }, // 63
  { name: "studio", beats: 8, el: <StudioPanel />, sfx: [[0, "whoosh", 0.8], [0.4, "thump", 0.8], ...keys(0.5, 23, 0.115, 1), [3.2, "whip", 0.8], [CLICK, "clack"], [CLICK, "switch", 0.9], [CLICK + 0.4, "whoosh"], [CLICK + 1, "slam", 0.8], ...every(2, "lub", 1, 6)] }, // 67
  { name: "bad idea", beats: 4, el: <BadIdea />, sfx: [...keys(0.3, 30, 0.06), [2.2, "thump", 0.6], [2, "suck", 0.8]] }, // 75, the drums stop
  { name: "no", beats: 5, el: <No />, sfx: [[0, "boom", 0.65], [0, "no", 0.65], [2, "no", 0.8], [3, "slide", 0.8], [3.5, "slide", 0.7], [4, "drone", 0.5], [4.2, "whoosh", 0.8]] }, // 79, second drop
  { name: "saved", beats: 2, el: <Saved />, sfx: [[0, "yes"], [0.7, "letters"]] }, // 84
  { name: "goal", beats: 5, el: <Goal />, sfx: [[0, "thump", 0.8], ...keys(0.3, 38, 0.075), [3.4, "clack"], [4.2, "whoosh", 0.8]] }, // 86
  { name: "try 1", beats: 6, el: <Try1 />, sfx: [[0, "theremin1"], [2.6, "touch", 0.9], [3, "fail"]] }, // 91
  { name: "missed", beats: 6, el: <Missed />, sfx: [[0, "whoosh", 0.8], [0.5, "thump", 0.8], [1.5, "untouch"], [2.25, "untouch"], [3, "touch", 0.8], [5.4, "whoosh", 0.8]] }, // 97
  { name: "backwards", beats: 4, el: <Backwards />, sfx: [[0, "slam", 0.8], [0.5, "whoosh"], [1, "thump"], [2, "suck", 0.9]] }, // 103
  { name: "oh", beats: 5, el: <Oh />, sfx: [[0, "pop"], [0, "thump", 0.8], ...keys(1.05, 23, 0.052, 1), [2.65, "type2", 1.2], [2.85, "clack"], [3, "suck", 0.7]] }, // 107, the drums stop again
  { name: "try 2", beats: 7, el: <Try2 />, sfx: [[0, "theremin2", 0.7], [4.5, "touch", 0.8], [4.6, "yes"], ...every(2, "lub", 0.7, 5)] }, // 112, the bridge
  { name: "real board", beats: 20, creep: 0.002, el: <RealBoard />, sfx: [[0, "whoosh", 0.8], [0.4, "thump", 0.7], [1.8, "whoosh", 0.8], [2.2, "thump", 0.7], [4.2, "thump", 0.9], [8, "thump", 0.9], [8, "pop", 0.6], [11.24, "clack"], [11.3, "whip", 0.8], [12, "switch"], [12, "yes", 0.8], [19, "whoosh", 0.7]] }, // 119
  { name: "kiro", beats: 12, creep: 0.004, el: <Kiro />, sfx: [[0, "slam", 0.8], ...USED.flatMap((_, n): Sfx[] => [[1.2 + n * 2.4, "type2", 1.2], [1.2 + n * 2.4, "whip", 0.5]]), [6, "boom", 0.7], ...every(5, "lub", 1, 7)] }, // 139
  { name: "chatbot", beats: 8, el: <Chatbot />, sfx: [[0, "pop"], [0.05, "thump", 0.8], [1.1, "pop", 0.5], [2.4, "pop"], [2.45, "thump", 0.8], [3.8, "whoosh"], [3.9, "spew", 1.2]] }, // 151
  { name: "pile", beats: 12, el: <Pile />, sfx: [[0, "whoosh"], [0.55, "clack", 0.7], [1, "pile"], [STILL, "whip", 0.6], [STILL + 0.1, "fail", 0.8], [STILL + 1.2, "crickets"]] }, // 159
  { name: "gives code", beats: 4, el: <GivesCode />, sfx: [[0, "slam"], [0.2, "drone", 0.7], [2, "suck"]] }, // 171
  { name: "gives heart", beats: 4, el: <GivesHeart />, sfx: [[0, "boom", 0.9], ...every(4, "lub")] }, // 175, the music's ending
  { name: "good bye", beats: 4, el: <GoodBye />, sfx: [[0, "drone", 0.7], [0, "slide"], [0.6, "slide", 0.8], [1.3, "slide", 0.8], [2, "clack", 0.9], [2, "suck"]] }, // 179
  { name: "end", beats: 6, el: <End />, sfx: [[0, "finale", 0.85], [0.7, "letters", 0.8], ...every(4, "lub", 0.6, 2)] }, // 183, the last hit
];
const LOUD = new Set(["boom", "finale", "no", "ring", "pile", "siren", "yes", "fail", "slam", "powerdown"]);
const startOf = (i: number) => AD.slice(0, i).reduce((a, s) => a + s.beats, 0);
export const BEATS = startOf(AD.length);

// The board's lettering is drawn onto a canvas once, so nothing renders until the fonts are in.
const FONTS: [string, string, FontFaceDescriptors?][] = [["Mona Sans", "mona-sans-latin-standard-normal", { weight: "200 900", stretch: "75% 125%" }], ["IM Fell English", "im-fell-english-latin-400-normal"], ["IM Fell English", "im-fell-english-latin-400-italic", { style: "italic" }], ["Monaspace Neon", "monaspace-neon-latin-600-normal", { weight: "600" }]];
export const useFonts = () => {
  const [ready, set] = useState(false);
  const [h] = useState(() => delayRender("fonts"));
  useEffect(() => { void Promise.all(FONTS.map(([n, f, d]) => new FontFace(n, `url(${staticFile(`fonts/${f}.woff2`)})`, d).load().then((x) => document.fonts.add(x)))).then(() => { set(true); continueRender(h); }); }, [h]);
  return ready;
};

/** The music, stepping back for the loud effects. */
const DUCKS = AD.flatMap((s, i) => (s.sfx ?? []).filter(([, f]) => LOUD.has(f)).map(([at]) => startOf(i) + at));
// The music in pieces: [film beat it starts, film beat it ends, beat of the track it starts on, fade in, fade out].
// It winds down (the tapestop effect) while the light does nothing. loop.wav is the track with 16 beats of its bridge repeated twice.
const MUSIC = [[0, 4.06, 0, 0, 0.06], [8, Infinity, 3, 0.4, 0]];
const Music = () => {
  const { fps } = useVideoConfig(), fr = (beat: number) => Math.round(beat * B * fps);
  const vol = (b: number) => 0.39 * (1 - 0.5 * Math.max(0, ...DUCKS.map((d) => (b < d ? k(b, d - 0.2, d) : kick(b, d, 1.6)))));
  const line = (t: number) => t;
  return MUSIC.map(([from, to, track, fadeIn, fadeOut]) => (
    <Audio key={from} name="Music" src={staticFile("sfx/loop.wav")} from={fr(from)} trimBefore={fr(track)} durationInFrames={to < Infinity ? fr(to) - fr(from) : undefined}
      volume={(f) => { const b = from + f / fps / B; return vol(b) * (fadeIn ? k(b, from, from + fadeIn, line) : 1) * (fadeOut ? 1 - k(b, to - fadeOut, to, line) : 1); }} />
  ));
};

/** A slow push in, so a held shot is never a still. */
const Creep = ({ by = 0.008, children }: { by?: number; children: ReactNode }) => <AbsoluteFill style={{ scale: String(1 + useBeat() * by) }}>{children}</AbsoluteFill>;

export const Film = () => {
  const { fps } = useVideoConfig();
  const fr = (beat: number) => Math.round(beat * B * fps);
  if (!useFonts()) return null;
  return (
    <AbsoluteFill style={{ background: C.deep }}>
      {AD.map((s, i) => (
        <Sequence key={s.name} name={s.name} from={fr(startOf(i))} durationInFrames={fr(startOf(i + 1)) - fr(startOf(i))}>
          <ShotLen.Provider value={s.beats}>{i < AD.length - 2 ? <Creep by={s.creep}>{s.el}</Creep> : s.el}</ShotLen.Provider>
        </Sequence>
      ))}
      <Music />
      {AD.flatMap((s, i) => (s.sfx ?? []).map(([at, file, volume = 1], n) => (
        <Audio key={`${s.name}-${n}`} name={file} from={fr(startOf(i) + at)} src={staticFile(`sfx/fx/${file}.wav`)} volume={volume * 0.64} />
      )))}
    </AbsoluteFill>
  );
};
