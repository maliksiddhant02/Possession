// What every shot is made of: beat time, easing, camera paths, words and framed UI.
import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import { AbsoluteFill, Easing, interpolate, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { CamPose } from "./Stage.tsx";

export const B = 60 / 122; // one beat of the music, in seconds
export const C = { velvet: "#12040a", deep: "#0b0206", crimson: "#c72c41", blood: "#6d1022", bone: "#f4e3e3", paper: "#f1dcd9", ink: "#1c060d", rose: "#ea6b7e", orange: "#ff8a5b", green: "#6fe0a3" };
export const SANS = "'Mona Sans'", FELL = "'IM Fell English'", MONO = "'Monaspace Neon'";

/** Beats since the shot started. Every time in the film is in beats. */
export const useBeat = () => { const { fps } = useVideoConfig(); return useCurrentFrame() / fps / B; };
export const ShotLen = createContext(0);

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const out = Easing.bezier(0.16, 1, 0.3, 1);
export const inOut = Easing.bezier(0.65, 0, 0.2, 1);
export const k = (b: number, from: number, to: number, easing = out) => interpolate(b, [from, to], [0, 1], { ...clamp, easing });
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 1 at `at`, dying away: for flashes, shakes and kicks. */
export const kick = (b: number, at: number, len = 0.6) => (b < at ? 0 : Math.exp((-(b - at) / len) * 3));
/** A double heartbeat on every beat of the kick drum. */
export const lub = (b: number) => { const u = b % 1; return Math.min(1, Math.exp(-u * 7) + (u > 0.32 ? 0.6 * Math.exp(-(u - 0.32) * 9) : 0)); };

type Key = [beat: number, pose: CamPose];
/** The camera between keys. Half the move is eased and half is steady, so it never arrives early and sits still until the cut. */
export const path = (b: number, keys: Key[], ease = inOut, sway = 0.5, shake = 0): CamPose => {
  let i = 0;
  while (i < keys.length - 2 && b > keys[i + 1][0]) i++;
  const [b0, p] = keys[i], [b1, q] = keys[Math.min(i + 1, keys.length - 1)];
  const t = b1 > b0 ? (k(b, b0, b1, ease) + k(b, b0, b1, Easing.linear)) / 2 : 0;
  const n = (f: number) => Math.sin(b * f) * sway, s = (f: number) => Math.sin(b * f) * shake;
  return {
    pos: [lerp(p.pos[0], q.pos[0], t) + n(0.7) + s(61), lerp(p.pos[1], q.pos[1], t) + n(0.9) + s(73), lerp(p.pos[2], q.pos[2], t) + n(0.5)],
    look: [lerp(p.look[0], q.look[0], t) + s(57), lerp(p.look[1], q.look[1], t) + s(67), lerp(p.look[2], q.look[2], t)],
    fov: lerp(p.fov ?? 27, q.fov ?? 27, t), roll: lerp(p.roll ?? 0, q.roll ?? 0, t),
  };
};

/** Words that land on a beat and leave before the next thing. Only centred words scale: from one edge it looks lopsided. x, y: 0-1 of the frame, the anchor of the text. */
export const Slam = ({ at = 0, off, size = 190, color = C.bone, x = 0.5, y = 0.5, align = "center", font = SANS, drift = 0.004, style, children }: { drift?: number; at?: number; off?: number; size?: number; color?: string; x?: number; y?: number; align?: "left" | "center" | "right"; font?: string; style?: CSSProperties; children: ReactNode }) => {
  const b = useBeat(), len = useContext(ShotLen);
  const end = off ?? len + 9;
  if (b < at || b > end) return null;
  const v = k(b, at, at + 0.7), o = k(b, end - 0.25, end);
  const tx = align === "left" ? 0 : align === "right" ? -100 : -50;
  return (
    <div style={{ position: "absolute", left: `${x * 100}%`, top: `${y * 100}%`, width: "max-content", textAlign: align, fontFamily: font, fontWeight: font === SANS ? 750 : 400, fontSize: size, lineHeight: 0.98, letterSpacing: font === SANS ? "-0.04em" : "-0.02em", color, opacity: k(b, at, at + 0.12) * (1 - o), transform: `translate(${tx}%, -50%) translateY(${(1 - v) * 60 - o * 24}px) scale(${align === "center" ? lerp(1.12, 1, v) + (b - at) * drift : 1})`, transformOrigin: `${-tx}% 50%`, whiteSpace: "pre", ...style }}>
      {children}
    </div>
  );
};

/** A wish being typed, in the board's own voice. */
export const Typed = ({ text, at, per = 0.11, size = 150, color = C.bone, x = 0.5, y = 0.5, caret = C.ink }: { text: string; at: number; per?: number; size?: number; color?: string; x?: number; y?: number; caret?: string }) => {
  const b = useBeat();
  const n = Math.max(0, Math.min(text.length, Math.floor((b - at) / per)));
  const typing = n < text.length;
  return (
    <div style={{ position: "absolute", left: `${x * 100}%`, top: `${y * 100}%`, transform: `translate(-50%, -50%) scale(${1 + b * 0.004})`, width: "max-content", fontFamily: FELL, fontStyle: "italic", fontSize: size, lineHeight: 1.08, letterSpacing: "-0.015em", color, whiteSpace: "pre", textAlign: "center" }}>
      {text.slice(0, n)}
      <span style={{ display: "inline-block", width: 0 }}><span style={{ display: "inline-block", width: size * 0.06, height: size * 0.8, marginLeft: size * 0.06, verticalAlign: "-0.12em", background: caret, opacity: typing || Math.floor(b * 2) % 2 === 0 ? 1 : 0 }} /></span>
      <span style={{ opacity: 0 }}>{text.slice(n)}</span>
    </div>
  );
};

/** A piece of the real app, cropped close and thrown into space. crop: centre (0-1) and zoom of the recording. */
export const Panel = ({ src, from, rate = 1, crop, w, h, style }: { src: string; from: number; rate?: number; crop: [number, number, number]; w: number; h: number; style?: CSSProperties }) => {
  const { fps } = useVideoConfig();
  const [cx, cy, z] = crop, vw = 1920 * z, vh = 1080 * z;
  return (
    <div style={{ position: "absolute", width: w, height: h, overflow: "hidden", borderRadius: 22, boxShadow: "0 60px 120px rgba(20,2,8,0.5)", background: C.deep, ...style }}>
      <OffthreadVideo src={staticFile(`ui/${src}.mp4`)} trimBefore={Math.round(from * fps)} playbackRate={rate} muted style={{ position: "absolute", width: vw, height: vh, maxWidth: "none", left: w / 2 - cx * vw, top: h / 2 - cy * vh }} />
    </div>
  );
};

/** A full-frame flash, gone in a third of a beat. */
export const Flash = ({ at, color = C.bone, strength = 0.8 }: { at: number; color?: string; strength?: number }) => {
  const b = useBeat();
  return <AbsoluteFill style={{ background: color, opacity: b < at ? 0 : strength * (1 - k(b, at, at + 0.5)) }} />;
};

export const Mark = ({ size, color = C.bone, pupil = C.crimson }: { size: number; color?: string; pupil?: string }) => (
  <svg viewBox="0 0 32 32" width={size} height={size} style={{ overflow: "visible", display: "block" }}>
    <path fillRule="evenodd" fill={color} d="M16 2.5c5.2 6.2 12.5 12.6 12.5 19.2A7.8 7.8 0 0 1 16 27.9a7.8 7.8 0 0 1-12.5-6.2C3.5 15.1 10.8 8.7 16 2.5Zm0 11a4.3 4.3 0 1 0 0 8.6 4.3 4.3 0 0 0 0-8.6Z" />
    <ellipse cx="16" cy="17.8" rx="4.3" ry="4.3" fill={pupil} />
  </svg>
);
