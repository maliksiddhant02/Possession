// The Possession demo film (73.8 s), cut like the Orange film: full-bleed shots, a camera that keeps moving, and a few
// big words on the beat. This file is the edit: the shot list (AD), timed in beats of the music, plus what each shot draws.
// Script and shot list in words: video/SCRIPT.md.
//
// Music: "Arcade" by Flanzen (CC BY 3.0, credit in the YouTube description: video/CREDITS.md), public/sfx/music.wav,
// the 150-beat cut made for the Orange film: the build starts on beat 10, the first drop is beat 42, the bridge 106,
// the ending 138, the final hit 146. The shots below sit on those beats.
import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Audio, continueRender, delayRender, Easing, getStaticFiles, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";

export const FPS = 30;
export const B = 60 / 122; // one beat, s
const f = (s: number) => Math.round(s * FPS);
const W = 1920, H = 1080;

const C = { velvet: "#12040a", deep: "#0b0206", lit: "#26101a", bone: "#f4e3e3", soft: "#d9c4c7", muted: "#a88f95", crimson: "#c72c41", crimsonText: "#ea6b7e", safe: "#6fe0a3", blocked: "#ff8a5b" };
const SANS = "'Mona Sans', system-ui, sans-serif";

// The product's own face (DESIGN.md), copied from the repo's @fontsource package into public/fonts.
if (typeof document !== "undefined") {
  const h = delayRender("fonts");
  new FontFace("Mona Sans", `url(${staticFile("fonts/mona-sans-latin-standard-normal.woff2")})`, { weight: "200 900", stretch: "75% 125%" })
    .load()
    .then((x) => document.fonts.add(x))
    .then(() => continueRender(h));
}

// Type: one family, the Orange film's roles. DISPLAY = one idea, TITLE = a sentence, BODY = support.
const T = {
  display: { fontFamily: SANS, fontSize: 168, fontWeight: 700, letterSpacing: "-0.035em", lineHeight: 1 },
  title: { fontFamily: SANS, fontSize: 96, fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1.05 },
  body: { fontFamily: SANS, fontSize: 44, fontWeight: 500, letterSpacing: "-0.01em", lineHeight: 1.3 },
} satisfies Record<string, CSSProperties>;

const inOut = Easing.bezier(0.45, 0, 0.2, 1);
const expoOut = Easing.bezier(0.16, 1, 0.3, 1);
const k = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: expoOut });
const rise = (t: number, s: number, d = 0.6): CSSProperties => ({ opacity: k(t, s, s + d * 0.5), transform: `translateY(${(1 - k(t, s, s + d)) * 28}px)` });
// in at s, out at e
const fade = (t: number, s: number, e: number): CSSProperties => {
  const o = k(t, e, e + 0.4);
  return { opacity: k(t, s, s + 0.3) * (1 - o), transform: `translateY(${(1 - k(t, s, s + 0.6)) * 28 - o * 14}px)` };
};

// ---------------------------------------------------------------------------------------------------------------
// Pieces

/** The planchette mark (Mark in packages/ui/src/components/Chrome.tsx). */
const Mark = ({ size, eye = 1 }: { size: number; eye?: number }) => (
  <svg viewBox="0 0 32 32" width={size} height={size} style={{ overflow: "visible" }}>
    <path fillRule="evenodd" fill={C.bone} d="M16 2.5c5.2 6.2 12.5 12.6 12.5 19.2A7.8 7.8 0 0 1 16 27.9a7.8 7.8 0 0 1-12.5-6.2C3.5 15.1 10.8 8.7 16 2.5Zm0 11a4.3 4.3 0 1 0 0 8.6 4.3 4.3 0 0 0 0-8.6Z" />
    <circle cx="16" cy="17.8" r={2.1 * eye} fill={C.crimson} />
  </svg>
);

/** A camera over a UI recording, always full-bleed. Keys: [t, scale, focus x, focus y] (focus as 0-1 of the clip):
 *  the focus point is brought to the middle of the frame, but the clip never slides off its edges. */
type Key = [number, number, number, number];
const Cam = ({ t, src, from = 0, rate = 1, keys, dim = 0, blur = 0 }: { t: number; src: string; from?: number; rate?: number; keys: Key[]; dim?: number; blur?: number }) => {
  const at = (n: number) => (keys.length > 1 ? interpolate(t, keys.map((q) => q[0]), keys.map((q) => q[n]), { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: inOut }) : keys[0][n]);
  const s = at(1) * (1 + 0.006 * t); // a slow creep, so it's never a still frame
  const tx = Math.min(0, Math.max(W - W * s, W / 2 - at(2) * W * s));
  const ty = Math.min(0, Math.max(H - H * s, H / 2 - at(3) * H * s));
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: C.velvet }}>
      <div style={{ width: W, height: H, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${s})`, filter: blur ? `blur(${blur}px)` : undefined }}>
        <OffthreadVideo src={staticFile(`ui/${src}.mp4`)} trimBefore={f(from)} playbackRate={rate} muted style={{ width: W, height: H }} />
      </div>
      {dim > 0 && <AbsoluteFill style={{ background: C.velvet, opacity: dim }} />}
    </AbsoluteFill>
  );
};

/** A word on the beat, in a corner, with an optional line under it (the Orange film's "Snap." / "Plug."). */
type Corner = "tr" | "tl" | "bl" | "br";
const Word = ({ t, at, until, text, sub, color = C.bone, corner = "tr", size = "display", subWidth = 940 }: { t: number; at: number; until: number; text?: ReactNode; sub?: string; color?: string; corner?: Corner; size?: "display" | "title"; subWidth?: number }) => {
  if (t < at - 0.05 || t > until + 0.5) return null;
  const right = corner[1] === "r", bottom = corner[0] === "b";
  // a soft dark falloff from the corner, so the words read over a busy shot
  const scrim = <AbsoluteFill style={{ background: `radial-gradient(70% 75% at ${right ? "100%" : "0%"} ${bottom ? "100%" : "0%"}, rgba(11,2,6,0.82), rgba(11,2,6,0) 70%)`, opacity: fade(t, at, until).opacity }} />;
  return (
    <>
    {scrim}
    <AbsoluteFill style={{ padding: "70px 110px 84px", alignItems: right ? "flex-end" : "flex-start", justifyContent: bottom ? "flex-end" : "flex-start", textAlign: right ? "right" : "left" }}>
      {text && <div style={{ ...T[size], color, maxWidth: 1300, textShadow: "0 4px 40px rgba(11,2,6,0.85)", ...fade(t, at, until) }}>{text}</div>}
      {sub && <div style={{ ...T.body, color: C.soft, maxWidth: subWidth, marginTop: 18, textShadow: "0 2px 24px rgba(11,2,6,0.95)", ...fade(t, at + 0.25, until) }}>{sub}</div>}
    </AbsoluteFill>
    </>
  );
};

/** Real-chip footage: plays public/real/<name>.mp4 once it's there; until then a stand-in LED doing the heartbeat. */
const Real = ({ t, name }: { t: number; name: string }) => {
  const file = `real/${name}.mp4`;
  if (getStaticFiles().some((s) => s.name === file)) return <OffthreadVideo src={staticFile(file)} muted style={{ width: W, height: H, objectFit: "cover" }} />;
  const ph = (t % 1.1) / 1.1, beat = Math.exp(-((ph - 0.05) ** 2) / 0.002) + 0.7 * Math.exp(-((ph - 0.25) ** 2) / 0.002); // two quick pulses, then a pause
  return (
    <AbsoluteFill style={{ background: `radial-gradient(60% 70% at 66% 55%, ${C.lit}, ${C.deep})` }}>
      <div style={{ position: "absolute", left: 1270 - 60, top: 600 - 60, width: 120, height: 120, borderRadius: 60, background: `rgb(${180 + 75 * beat},${40 + 60 * beat},${50 + 50 * beat})`, boxShadow: `0 0 ${80 + 220 * beat}px ${30 + 120 * beat}px rgba(199,44,65,${0.2 + 0.6 * beat})` }} />
      <div style={{ position: "absolute", right: 30, bottom: 24, fontFamily: SANS, fontSize: 20, color: C.blocked }}>stand-in: the real chip clip goes in public/{file}</div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------------------------
// Shots that draw more than a camera and words

/** The hook, over the practice board: the usual loop, struck out. */
const Hook = ({ t }: { t: number }) => {
  const strike = k(t, 4.2 * B, 4.2 * B + 0.3);
  return (
    <AbsoluteFill>
      <Cam t={t} src="landing-hero" from={1} keys={[[0, 1.9, 0.8, 0.5], [10 * B, 2.05, 0.8, 0.5]]} dim={0.62} blur={3} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 34 }}>
        <div style={{ position: "relative", display: "flex", gap: 46, ...T.title, color: `rgba(244,227,227,${1 - 0.55 * strike})` }}>
          {["Compile.", "Flash.", "Wait."].map((w, i) => <span key={w} style={rise(t, (0.6 + i) * B, 0.45)}>{w}</span>)}
          <span style={{ position: "absolute", left: "-3%", top: "52%", width: `${106 * strike}%`, height: 10, borderRadius: 5, background: C.crimson }} />
        </div>
        <div style={{ ...T.display, color: C.crimsonText, ...rise(t, 5.6 * B, 0.6) }}>Or just say it.</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Kiro = ({ t }: { t: number }) => (
  <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 26, background: `radial-gradient(100% 90% at 50% 40%, ${C.lit}, ${C.velvet} 60%, ${C.deep})` }}>
    <div style={{ ...T.display, color: C.bone, ...rise(t, 0.1) }}>Built with Kiro.</div>
    <div style={{ ...T.body, color: C.soft, ...rise(t, 0.5) }}>Specs, hooks, and Kiro itself running code on the chip.</div>
    <div style={{ position: "absolute", right: 30, bottom: 24, fontFamily: SANS, fontSize: 20, color: C.blocked }}>placeholder: the Kiro section is decided later</div>
  </AbsoluteFill>
);

/** The name, then on the track's final hit the planchette's eye pulses and rings spread out. */
const HIT = 8 * B; // beat 146 of the music, 8 beats into this shot
const End = ({ t }: { t: number }) => {
  const u = t - HIT, bump = u > 0 ? Math.sin(u * 15) * Math.exp(-u * 5.5) : 0;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", background: `radial-gradient(100% 90% at 50% 45%, ${C.lit}, ${C.velvet} 60%, ${C.deep})` }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 40, transform: `scale(${1 + 0.03 * bump})` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 48 }}>
          <div style={{ position: "relative", opacity: k(t, 0, 0.3), transform: `scale(${0.4 + 0.6 * k(t, 0, 0.6)})` }}>
            <Mark size={190} eye={1 + 0.6 * bump} />
            {u > 0 && [0, 0.16].map((d) => {
              const v = k(t, HIT + d, HIT + d + 1.6), r = 30 + 1500 * v, o = Math.pow(1 - v, 1.3);
              return <div key={d} style={{ position: "absolute", left: 95, top: 107, width: 2 * r, height: 2 * r, margin: -r, borderRadius: "50%", border: `10px solid rgba(199,44,65,${o})`, boxShadow: `0 0 44px 8px rgba(234,107,126,${0.45 * o})` }} />;
            })}
          </div>
          <div style={{ display: "flex", fontFamily: SANS, fontWeight: 700, fontStretch: "125%", letterSpacing: "0.06em", fontSize: 150, color: C.bone }}>
            {[..."POSSESSION"].map((ch, n) => { const s = 0.4 + n * (B / 4); return <span key={n} style={{ opacity: k(t, s, s + 0.08), transform: `translateY(${(1 - k(t, s, s + 0.35)) * 40}px)` }}>{ch}</span>; })}
          </div>
        </div>
        <div style={{ ...T.title, fontSize: 72, color: C.bone, ...rise(t, 3.4) }}>Type what you want. <span style={{ color: C.crimsonText }}>A real chip does it.</span></div>
        <div style={{ ...T.body, fontSize: 34, color: C.muted, ...rise(t, HIT + 0.5) }}>possession-studio.vercel.app</div>
      </div>
      <div style={{ position: "absolute", bottom: 30, fontFamily: SANS, fontSize: 20, color: C.muted, ...rise(t, HIT + 0.8) }}>Made for Kiroween 2026 · Open source, MIT · Music: “Arcade” by Flanzen, CC BY 3.0</div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------------------------
// The edit. beats = length; t in draw is seconds into the shot. punch = a blurred zoom-through cut into this shot.
// sfx: [s into the shot, file in public/sfx, volume].
type Shot = { name: string; beats: number; punch?: boolean; draw: (t: number) => ReactNode; sfx?: [number, string, number][] };
const keys = (from: number, to: number, n: number, vol = 0.35): [number, string, number][] => Array.from({ length: n }, (_, i) => [from + ((to - from) * (i + 0.3 * ((i * 7) % 3))) / n, "key" + (1 + ((i * 5) % 3)), vol]);
const verdict = (c: number) => c + 0.45; // a Ward verdict lands just after its click

export const AD: Shot[] = [
  // beat 0: the usual loop, struck out
  { name: "hook", beats: 10, draw: (t) => <Hook t={t} />, sfx: [[0.6 * B, "pop", 0.5], [1.6 * B, "pop", 0.5], [2.6 * B, "pop", 0.5], [4.2 * B, "strike", 0.7], [5.6 * B, "hit", 0.8]] },
  {
    // beat 10, the music's build: Studio. studio-make.mp4 from 2.6 s: typing 0.3-1.9, Enter 2.3, Code tab 9.7.
    name: "studio", beats: 26, punch: true,
    draw: (t) => (
      <>
        <Cam t={t} src="studio-make" from={2.6} keys={[[0, 2.5, 0.12, 0.3], [2.4, 2.5, 0.12, 0.3], [3.4, 2.1, 0.5, 0.47], [9, 2.1, 0.5, 0.47], [10, 2.3, 0.86, 0.55], [12.8, 2.4, 0.86, 0.55]]} />
        <Word t={t} at={0.2} until={2.2} text="Say it." />
        <Word t={t} at={3.5} until={8.8} text="Rehearsed." sub="It writes the code and runs it on a 3D copy of your board first." corner="bl" />
        <Word t={t} at={10.2} until={12.4} text="In Forth, from 1970." sub="Small enough to run on the chip the moment it arrives." corner="bl" size="title" />
      </>
    ),
    sfx: [...keys(0.3, 1.9, 14), [2.3, "tap", 0.8], [3.5, "pop", 0.5], [10.2, "pop", 0.5]],
  },
  {
    // beat 36: Upload. studio-upload.mp4 from 3.1 s, the chooser already up; push in on "My board".
    name: "upload", beats: 6,
    draw: (t) => (
      <>
        <Cam t={t} src="studio-upload" from={3.1} keys={[[0, 1.5, 0.5, 0.48], [2.2, 2.6, 0.38, 0.43], [6 * B, 2.7, 0.38, 0.43]]} />
        <Word t={t} at={0.15} until={2.6} text="Upload." />
      </>
    ),
    sfx: [[0.15, "pop", 0.5], [2.5, "tap", 0.9]],
  },
  {
    // beat 42, the first drop: the real chip.
    name: "real", beats: 12, punch: true,
    draw: (t) => (
      <>
        <Real t={t} name="upload-real" />
        <Word t={t} at={0} until={5.4} text="Possessed." color={C.crimsonText} sub="Running on a real ESP32 in under a second. No compiling, no flashing." corner="tl" />
      </>
    ),
    sfx: [[0, "plug", 0.9], [0.02, "hit", 0.9]],
  },
  {
    // beat 54: the Ward. landing-ward.mp4 from 2.6 s at 1.5x: the three bad ideas are clicked at about 0.9, 3.9 and 6.9 s.
    name: "ward", beats: 20,
    draw: (t) => (
      <>
        <Cam t={t} src="landing-ward" from={2.6} rate={1.5} keys={[[0, 1.5, 0.3, 0.5], [0.9, 1.95, 0.2, 0.63], [9.8, 2.05, 0.2, 0.63]]} />
        {([["It would freeze the chip.", 0.9], ["That pin can't dim.", 3.9], ["It never asked for that pin.", 6.9]] as const).map(([why, c], i) => (
          <Word key={why} t={t} at={verdict(c)} until={i < 2 ? verdict(c) + 2.4 : 9.6} text="Blocked." color={C.blocked} sub={why} />
        ))}
      </>
    ),
    sfx: [0.9, 3.9, 6.9].flatMap((c): [number, string, number][] => [[c, "tap", 0.7], [verdict(c), "strike", 0.6]]),
  },
  {
    // beat 74: Summon. summon-run.mp4 from 2 s: attempt 1 misses at 5.8 s, attempt 2 passes at 11.8 s ("It works" at 12.5).
    name: "summon", beats: 32,
    draw: (t) => (
      <>
        <Cam t={t} src="summon-run" from={2} keys={[[0, 1.3, 0.4, 0.45], [1.5, 2.1, 0.57, 0.47], [5.2, 2.1, 0.57, 0.47], [6.1, 2.3, 0.87, 0.3], [11.6, 2.3, 0.87, 0.3], [12.4, 2.1, 0.87, 0.26], [15.7, 2.15, 0.87, 0.26]]} />
        <Word t={t} at={0.2} until={5.0} text="Or give it a goal." sub="Summon tests it with a hand over the pad, and reads the sensors back." corner="tl" size="title" />
        <Word t={t} at={6.0} until={11.4} text="Missed." color={C.blocked} sub="It works out why and rewrites its code." subWidth={640} corner="bl" />
        <Word t={t} at={12.4} until={15.6} text="Works." color={C.safe} sub="Every check passed. Ready for your board." subWidth={640} corner="bl" />
      </>
    ),
    sfx: [[0.2, "pop", 0.5], [6.0, "strike", 0.6], [12.4, "notify", 0.7]],
  },
  // beat 106, the bridge
  { name: "kiro", beats: 16, draw: (t) => <Kiro t={t} />, sfx: [[0.1, "hit", 0.7]] },
  {
    // beat 122: no chip needed
    name: "browser", beats: 16,
    draw: (t) => (
      <>
        <Cam t={t} src="landing-hero" from={0.5} keys={[[0, 1.9, 0.8, 0.55], [16 * B, 2.05, 0.8, 0.52]]} />
        <AbsoluteFill style={{ background: "linear-gradient(90deg, rgba(11,2,6,0.92), rgba(11,2,6,0.55) 45%, rgba(11,2,6,0) 70%)" }} />
        <Word t={t} at={0.2} until={7.4} text="No chip?" corner="tl" />
        <Word t={t} at={1.6} until={7.4} sub="Every step but the last runs on the 3D board, free, in your browser." corner="bl" />
      </>
    ),
    sfx: [[0.2, "pop", 0.5], [1.6, "pop", 0.4]],
  },
  // beat 138: the music's ending; its final hit is beat 146
  { name: "end", beats: 12, draw: (t) => <End t={t} />, sfx: [[0.4, "hit", 0.7], ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n): [number, string, number] => [0.4 + n * (B / 4), "key" + (1 + (n % 3)), 0.3]), [3.4, "pop", 0.5], [HIT, "tap", 1]] },
];

const beatsTo = (i: number) => AD.slice(0, i).reduce((a, s) => a + s.beats, 0);
export const LENGTH_BEATS = beatsTo(AD.length); // 150 beats = 73.8 s, the length of music.wav

// punch: the shot before pushes in and blurs over its last 0.35 s; this one settles back out of the blur.
const ShotView = ({ n }: { n: number }) => {
  const s = AD[n], t = useCurrentFrame() / FPS, dur = s.beats * B;
  const zo = AD[n + 1]?.punch && t > dur - 0.35 ? Math.pow((t - (dur - 0.35)) / 0.35, 3) : 0;
  const zi = s.punch && t < 0.6 ? 1 - expoOut(t / 0.6) : 0;
  const scale = (1 + 2.2 * zo) * (1 + 0.5 * zi), blur = 34 * zo + 26 * zi;
  return <AbsoluteFill style={{ transform: `scale(${scale})`, filter: blur > 0.2 ? `blur(${blur}px)` : undefined }}>{s.draw(t)}</AbsoluteFill>;
};

export const Film = () => {
  const T0 = useCurrentFrame() / FPS;
  return (
    <AbsoluteFill style={{ background: C.velvet }}>
      <AbsoluteFill style={{ opacity: interpolate(T0, [0, 0.5], [0, 1], { extrapolateRight: "clamp" }) }}>
        {AD.map((s, n) => (
          <Sequence key={s.name} name={s.name} from={f(beatsTo(n) * B)} durationInFrames={f(beatsTo(n + 1) * B) - f(beatsTo(n) * B)}>
            <ShotView n={n} />
          </Sequence>
        ))}
      </AbsoluteFill>
      <Grain />
      {/* quieter under the opening line, up on the build */}
      <Audio src={staticFile("sfx/music.wav")} volume={(fr) => 0.5 * interpolate(fr / FPS, [10 * B - 0.6, 10 * B + 0.2], [0.65, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
      {AD.flatMap((s, n) => (s.sfx ?? []).map(([at, name, vol], q) => (
        <Sequence key={`${n}-${q}`} from={f(beatsTo(n) * B + at)} layout="none">
          <Audio src={staticFile(`sfx/${name}.wav`)} volume={vol} />
        </Sequence>
      )))}
    </AbsoluteFill>
  );
};

const Grain = () => {
  const fr = useCurrentFrame();
  return (
    <AbsoluteFill style={{ pointerEvents: "none", mixBlendMode: "screen", opacity: 0.045 }}>
      <svg width={W} height={H}>
        <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={Math.floor(fr / 2)} stitchTiles="stitch" /><feColorMatrix type="saturate" values="0" /></filter>
        <rect width={W} height={H} filter="url(#grain)" />
      </svg>
    </AbsoluteFill>
  );
};
