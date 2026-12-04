// The landing page is one scroll story over one fixed 3D scene. Native scroll is read without React
// (scroll.ts); each [data-cam] section owns a camera keyframe. The camera holds while you read and
// swings round the board between sections, critically damped, so a wheel step never jerks it.

import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { easing } from "maath";
import { BOARD_ORDER, BOARDS, composeSpell, standardScript, ward, type BlockChoice, type BoardSpec, type PartId } from "@possession/core";
import { Bench, benchLayout, TopBar, useGhostRunner, type PlanchetteState } from "@possession/ui";
import { FAMILIAR_URL, REPO_URL } from "./links.ts";
import { scroll, trackScroll, within } from "./scroll.ts";
import styles from "./Landing.module.css";

type Pick = { name: string; wish: string; block: BlockChoice };

const PICKS: Pick[] = [
  { name: "Breathe", wish: "breathe like it's alive", block: { intent: "breathe", light: "led" } },
  { name: "Heartbeat", wish: "a heartbeat, but scared", block: { intent: "heartbeat", light: "led", speed: 0.5 } },
  { name: "Glow when near", wish: "glow brighter as my hand gets closer", block: { intent: "touch-glow", light: "led" } },
  { name: "Siren", wish: "sound a siren", block: { intent: "siren" } },
];

const BLOCKED = [
  { title: "Blink forever, with no pause", why: "It never pauses, so the chip would freeze.", spell: ": spin ( -- ) led toggle ;\n' spin haunt\n", board: "esp32-s3" as const },
  { title: "Dim a pin that can't dim", why: "Pin 13 on an Arduino Uno can only be on or off.", spell: ": dim ( -- ) 128 onboard pwm! 100 ms ;\n' dim haunt\n", board: "uno" as const },
  { title: "Sneak onto another pin", why: "It tried to use a pin it never asked for.", spell: ": sneak ( -- ) 9 3 - on 100 ms ;\n' sneak haunt\n", board: "esp32-s3" as const },
];

// Section order: a video, then something on the 3D board, all the way down. Each <section data-cam> gets the camera keyframe at the same index.
const HERO = 0, DEMO = 1, WHY = 2, PROOF = 3, BOARDS_AT = 4, MAKE = 5, SPELL = 6, BUILD = 7, WARD = 8, SHARE = 9, REAL = 10, GOAL = 11;
/** Sections with their copy on the right: the board moves to the left and the camera swings round to face it. */
const RIGHT = new Set([WHY, MAKE, SPELL, SHARE, REAL]);
/** How fast the code types itself once you reach the spelling section, in ms per letter. */
const TYPE_MS = 28;

const PART_WORDS: PartId[] = ["led", "pad", "buzzer", "servo", "button"];
const partsIn = (spell: string) => PART_WORDS.filter((p) => new RegExp(`\\b${p}\\b`).test(spell));
const withoutComments = (spell: string) =>
  spell
    .split("\n")
    .filter((l) => !l.trim().startsWith("\\"))
    .join("\n")
    .trim();

export function Landing() {
  const spec = BOARDS["esp32-s3"];
  const [runner] = useGhostRunner(spec);
  const [cast, setCast] = useState(() => fromPick(spec, PICKS[0]));
  const [pick, setPick] = useState(0);
  const code = useMemo(() => withoutComments(cast.spell), [cast]);
  const codeRef = useRef(code);
  codeRef.current = code;
  const spelled = useRef<HTMLElement>(null);
  const shown = useRef(0);
  const asked = useRef(0);
  const scrim = useRef<HTMLDivElement>(null);

  // The board always runs the current wish, with a hand drifting over the pad now and then.
  useEffect(() => {
    runner.reset(spec, standardScript(spec, 6000));
    if (ward(cast.spell, spec).ok) runner.load(cast.spell);
  }, [cast, runner, spec]);

  // Reaching the spelling section starts the code typing itself, here and on the board. Scrolling
  // only starts it: the letters run on their own clock, so nobody has to scroll through the code.
  useEffect(() => {
    const instant = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let start: number | null = null;
    let raf = 0;
    const tick = (now: number) => {
      const c = codeRef.current;
      if (start === null && scroll.f >= SPELL + 0.25) start = now;
      const n = start === null ? 0 : instant ? c.length : Math.min(c.length, Math.floor((now - start) / TYPE_MS));
      shown.current = n;
      const el = spelled.current;
      if (el && el.textContent?.length !== n) el.textContent = c.slice(0, n);
      if (n < c.length) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [code]);

  const planchette = useMemo(
    () => (): PlanchetteState => {
      if (scroll.f >= WARD && scroll.f < WARD + 1) {
        // Each bad idea you pick lifts the planchette, which comes back down on NO.
        return { char: " ", verdict: within(WARD) > 0.25 && performance.now() - asked.current > 350 ? "no" : null };
      }
      if (scroll.f >= SPELL && scroll.f < SPELL + 1) {
        const c = codeRef.current;
        if (shown.current >= c.length) return { char: " ", verdict: "yes" };
        return { char: c[Math.max(0, shown.current - 1)] ?? " ", verdict: null };
      }
      return { char: " ", verdict: null };
    },
    [],
  );

  const choose = (next: { wish: string; spell: string; parts: PartId[] }, i: number) => {
    setPick(i);
    setCast(next);
  };

  return (
    <div className={styles.page}>
      <div className={styles.stage} aria-hidden>
        <Bench spec={spec} source={runner.source} parts={[...new Set<PartId>([...cast.parts, "pad"])]} showHand controls={false} planchette={planchette}>
          <ScrollRig spec={spec} scrim={scrim} />
        </Bench>
      </div>
      <div ref={scrim} className={styles.scrim} aria-hidden />

      <div className={styles.nav}>
        <TopBar
          left={
            <div className={styles.links}>
              <nav aria-label="Sections">
                <a href="#why">Why it's different</a>
                <a href="#boards">Boards</a>
                <a href="#spell">How it works</a>
                <a href="#ward">Safety</a>
                <a href={REPO_URL}>GitHub</a>
              </nav>
              <div className={styles.open}>
                <a className="btn" href={FAMILIAR_URL}>
                  <span>Open </span>Summon
                </a>
                <a className="btn btn--primary" href="#/studio">
                  <span>Open </span>Studio
                </a>
              </div>
            </div>
          }
        />
      </div>

      <main>
        <Section i={HERO} className={styles.hero}>
          <h1 className={styles.display}>
            Type what you want.
            <br />
            A real chip does it.
          </h1>
          <p className={styles.lede}>Describe what a light, buzzer or motor should do. Possession writes the code, and a real ESP32 chip runs it in under a second. Made for students, teachers and makers. No chip needed to try.</p>
          <Wish
            onWish={(text) => {
              location.hash = `#/studio?wish=${encodeURIComponent(text)}`;
            }}
          />
          <div className={styles.picks} role="group" aria-label="Or try one of these">
            {PICKS.map((p, i) => (
              <button key={p.name} type="button" className={styles.pick} aria-pressed={i === pick} onClick={() => choose(fromPick(spec, p), i)}>
                {p.name}
              </button>
            ))}
          </div>
          <p className="visually-hidden" aria-live="polite">
            The board is running “{cast.wish}”.
          </p>
        </Section>

        <Section i={DEMO} id="demo" className={styles.proof}>
          <h2 className={styles.display2}>Watch the demo</h2>
          {/* A web-sized copy of the film in video/out; it only downloads when someone presses play. */}
          <video className={styles.clip} src="demo.mp4" poster="demo.jpg" width={1600} height={900} controls preload="none" playsInline aria-label="The Possession demo film, about a minute and a half, with sound" />
        </Section>

        <Section i={WHY} id="why">
          <h2 className={styles.display2}>Why not just ask a chatbot?</h2>
          <p className={styles.body}>A chatbot gives you code. Then, every time you change a word, you:</p>
          <ul className={styles.list}>
            <li>copy it into the Arduino tools</li>
            <li>compile it and flash the chip</li>
            <li>wait 30 to 90 seconds</li>
            <li>find out if it freezes</li>
          </ul>
          <p className={styles.body}>With Possession you just change the word. The new code is checked, tried on the 3D board and running on the chip in under a second.</p>
        </Section>

        <Section i={PROOF} className={styles.proof}>
          <h2 className={styles.display2}>Yes, it really works</h2>
          <video
            className={styles.clip}
            src="real-board.mp4"
            width={1280}
            height={640}
            autoPlay={!matchMedia("(prefers-reduced-motion: reduce)").matches}
            controls
            muted
            loop
            playsInline
            aria-label="Studio next to a real ESP32. Picking Candle, then Blink, changes the light on the real board."
          />
          <p className={styles.body}>Our own ESP32, filmed in one take. Pick a behaviour in Studio on the left, and the real light on the right does it.</p>
        </Section>

        <Section i={BOARDS_AT} id="boards">
          <h2 className={styles.display2}>Works with the boards you have</h2>
          <p className={styles.body}>Shown to scale. Both ESP32s run your code for real. The Pico and the Uno work on the 3D board for now.</p>
          <div className={styles.boardRow}>
            {BOARD_ORDER.map((id) => {
              const b = BOARDS[id];
              const real = b.firmware.status === "possessable";
              return (
                <figure key={id}>
                  <Footprint spec={b} />
                  <figcaption>
                    <strong>{b.name}</strong>
                    <span className={real ? styles.real : styles.sim}>{real ? "3D board and real chip" : "3D board only"}</span>
                  </figcaption>
                </figure>
              );
            })}
          </div>
        </Section>

        <Section i={MAKE} clip="make" shows="Studio. Someone types “scream when I touch the pad” and presses Make it. When the cursor reaches the touch pad, the buzzer sounds.">
          <h2 className={styles.display2}>Say it, and it happens</h2>
          <p className={styles.said}>“scream when I touch the pad”</p>
          <p className={styles.body}>This is Studio. Type what you want in your own words, and the board does it. Your cursor is the hand, so you can set it off yourself.</p>
          <a className="btn btn--primary btn--lg" href={`#/studio?wish=${encodeURIComponent("scream when I touch the pad")}`}>
            Try this one
          </a>
        </Section>

        <Section i={SPELL} id="spell">
          <h2 className={styles.display2}>It writes the code for you</h2>
          <p className={styles.said}>“{cast.wish}”</p>
          <p className={styles.body}>Your words become a short program in Forth, a language small enough for the chip to run the moment it arrives. The planchette spells it out, like at a séance.</p>
          <pre className={styles.code}>
            <code ref={spelled} />
            <span className={styles.caret} aria-hidden />
          </pre>
          <span className="visually-hidden">{code}</span>
        </Section>

        <Section i={BUILD} clip="parts" shows="Studio. A buzzer and a servo motor are dragged onto the 3D board, then Heartbeat, Wave and Siren are picked and all run together.">
          <h2 className={styles.display2}>Build it on a 3D board</h2>
          <p className={styles.body}>The board on screen runs the same code a real chip would, so you can try anything without one:</p>
          <ul className={styles.list}>
            <li>drag on a light, buzzer, motor or touch pad</li>
            <li>run several behaviours together</li>
            <li>touch the pad and press the button</li>
            <li>hear the buzzer</li>
          </ul>
        </Section>

        <Section i={WARD} id="ward">
          <h2 className={styles.display2}>A safety check stops bad code</h2>
          <p className={styles.body}>We call it the Ward. It reads every program before your chip does, and refuses anything that could freeze the chip or use the wrong pin. Try to get one of these past it.</p>
          <WardDemo onAsk={() => (asked.current = performance.now())} />
        </Section>

        <Section i={SHARE} clip="share" shows="Studio. Someone presses Share. The link opens on another screen with the same board already running.">
          <h2 className={styles.display2}>Send it to a friend</h2>
          <p className={styles.body}>Press Share, and you get a link. It opens on their 3D board, already running, with no account and no chip. They can change it and send it back.</p>
        </Section>

        <Section i={REAL}>
          <h2 className={styles.display2}>Put it on your own chip</h2>
          <p className={styles.body}>Your code has passed the safety check and run on the 3D board. To run it for real:</p>
          <ol className={styles.list}>
            <li>Plug an ESP32 into USB, in Chrome or Edge.</li>
            <li>Press Set up board, and pick your chip when the browser asks. You only do this once.</li>
            <li>Press Upload. It runs in under a second, and updates as you change your words.</li>
            <li>Press Keep on board, and it runs with no computer at all.</li>
          </ol>
        </Section>

        <Section i={GOAL} clip="summon" shows="Summon. Its first try misses, so it corrects the touch pad's numbers in the code. The second try works.">
          <h2 className={styles.display2}>Or give it a goal</h2>
          <p className={styles.said}>“glow brighter the closer my hand gets”</p>
          <p className={styles.body}>That's a job for Summon, our second app. It:</p>
          <ol className={styles.list}>
            <li>writes a program</li>
            <li>runs it on your chip, or a demo one</li>
            <li>reads the touch pad and the light back</li>
            <li>fixes the code, and tries again until it works</li>
          </ol>
          <a className="btn btn--primary btn--lg" href={FAMILIAR_URL}>
            Try Summon
          </a>
        </Section>
      </main>

      <footer className={styles.footer}>
        <h2 className={styles.display2}>Try it now. No chip needed.</h2>
        <a className="btn btn--primary btn--lg" href="#/studio">
          Open Studio
        </a>
        <div className={styles.fine}>
          <span>Made for Kiroween 2026. Open source, MIT licence.</span>
          <span>
            Film music: <a href="https://soundcloud.com/flanzen">“Arcade” by Flanzen</a>, shortened, <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>
          </span>
          <a href={REPO_URL}>GitHub</a>
        </div>
      </footer>
    </div>
  );
}

function fromPick(spec: BoardSpec, p: Pick) {
  const spell = composeSpell(spec, p.block).spell;
  return { wish: p.wish, spell, parts: partsIn(spell) };
}

/** A section: one screen, its copy centred and printed in when reached. `clip` puts a recording of the
 *  real app beside the copy (recorded by video/scripts/capture.ts), and `shows` says what happens in it. */
function Section({ i, id, className, clip, shows, children }: { i: number; id?: string; className?: string; clip?: string; shows?: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Watch the copy, not the section, and wait until it's a fifth of the way up the screen, so the
    // reveal plays where you can see it.
    const io = new IntersectionObserver(([e]) => e.isIntersecting && el.classList.add(styles.printed), { rootMargin: "0px 0px -20% 0px" });
    io.observe(el.firstElementChild!);
    return () => io.disconnect();
  }, []);
  return (
    <section ref={ref} id={id} data-cam={i} className={`${styles.section} ${RIGHT.has(i) ? styles.right : ""} ${clip ? styles.beside : ""} ${className ?? ""}`}>
      <div className={styles.copy}>{children}</div>
      {clip && <Clip name={clip} shows={shows} />}
    </section>
  );
}

/** Plays like a GIF while it's on screen. Nothing downloads but the picture until then. */
function Clip({ name, shows }: { name: string; shows?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? el.play().catch(() => {}) : el.pause()), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <video ref={ref} className={styles.clip} src={`clips/${name}.mp4`} poster={`clips/${name}.jpg`} width={1380} height={1104} preload="none" controls muted loop playsInline aria-label={shows} />;
}

function Wish({ onWish }: { onWish: (text: string) => void }) {
  const [text, setText] = useState("");
  const placeholder = "make it breathe like it's alive";
  return (
    <form
      className={styles.wish}
      onSubmit={(e) => {
        e.preventDefault();
        onWish(text.trim() || placeholder);
      }}
    >
      <label htmlFor="wish" className="visually-hidden">
        What should the board do?
      </label>
      <input id="wish" value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} autoComplete="off" />
      <button type="submit" className="btn btn--primary btn--lg">
        Try it
      </button>
    </form>
  );
}

/** Pick a bad idea: the planchette goes to NO, the idea is crossed out, and the board says why. */
function WardDemo({ onAsk }: { onAsk: () => void }) {
  const [i, setI] = useState(0);
  const b = BLOCKED[i];
  const blocked = useMemo(() => !ward(b.spell, BOARDS[b.board]).ok, [b]);
  return (
    <>
      <div className={styles.bad} role="group" aria-label="Bad ideas">
        {BLOCKED.map((x, k) => (
          <button
            key={x.title}
            type="button"
            aria-pressed={k === i}
            className={k === i && blocked ? styles.struck : undefined}
            onClick={() => {
              setI(k);
              onAsk();
            }}
          >
            {x.title}
          </button>
        ))}
      </div>
      <p className={styles.refusal} aria-live="polite">
        <span key={i}>
          <strong>{blocked ? "No." : "Yes."}</strong> {b.why}
        </span>
      </p>
    </>
  );
}

/** A board's outline at true relative size, in its own PCB colour, with its header pins. */
function Footprint({ spec }: { spec: BoardSpec }) {
  const { w, h, rowSpacing, pcb, silk } = spec.dims;
  const count = Math.floor((h - 6) / 2.54);
  const x0 = (h - (count - 1) * 2.54) / 2;
  const rows = [(w - rowSpacing) / 2, (w + rowSpacing) / 2];
  return (
    <svg viewBox={`-1 -1 ${h + 2} ${w + 2}`} style={{ width: `calc(${h} * var(--mm))` }} aria-hidden>
      <rect width={h} height={w} rx={2} fill={pcb} />
      <rect x={0.8} y={0.8} width={h - 1.6} height={w - 1.6} rx={1.4} fill="none" stroke={silk} strokeOpacity={0.35} strokeWidth={0.3} />
      {rows.map((y) => Array.from({ length: count }, (_, k) => <circle key={`${y}-${k}`} cx={x0 + k * 2.54} cy={y} r={0.75} fill="#d9c4c7" />))}
      <rect x={h * 0.38} y={w / 2 - 6} width={12} height={12} rx={1} fill="#111" />
    </svg>
  );
}

// ── the camera ────────────────────────────────────────────────────────────────

/** What the camera looks at (mm) and where it stands: degrees round from the front (minus is the left
 *  side), degrees up, and how far back. */
type Key = { at: [number, number, number]; round: number; up: number; far: number; light: string; glow: number };

const WARM = "#f6e6c8";

/** One keyframe per section. `c` is the bench centre. */
function keys(c: number): Key[] {
  return [
    { at: [c, 0, -10], round: 16, up: 37, far: 410, light: WARM, glow: 0 }, // hero: the whole board
    { at: [c - 58, 0, 0], round: -10, up: 46, far: 640, light: WARM, glow: 0 }, // demo: stands back while the film plays
    { at: [c - 12, 6, 0], round: -42, up: 30, far: 275, light: WARM, glow: 0 }, // why: the chip, from the left
    { at: [c - 58, 0, 0], round: 16, up: 40, far: 600, light: WARM, glow: 0 }, // proof: stands back while the real one plays
    { at: [c, 0, 0], round: 8, up: 62, far: 560, light: WARM, glow: 0 }, // boards: high and wide
    { at: [c - 40, 0, 0], round: -8, up: 50, far: 620, light: WARM, glow: 0 }, // make: stands back for its clip
    { at: [c - 15, 0, -75], round: -14, up: 48, far: 390, light: WARM, glow: 0 }, // spell: over the alphabet
    { at: [c - 40, 0, 0], round: 24, up: 46, far: 620, light: WARM, glow: 0 }, // build: stands back for its clip
    { at: [c + 62, 0, -120], round: 18, up: 58, far: 260, light: "#ff6a55", glow: 1.4 }, // ward: down onto NO, red
    { at: [c - 40, 0, 0], round: 14, up: 48, far: 620, light: WARM, glow: 0 }, // share: stands back for its clip
    { at: [c - 28, 8, 0], round: -54, up: 28, far: 265, light: "#bcd6ff", glow: 0.6 }, // real: the chip and its USB cable
    { at: [c + 40, 0, 0], round: -20, up: 46, far: 620, light: WARM, glow: 0 }, // goal: stands back for its clip
  ];
}

const smooth = (x: number) => x * x * (3 - 2 * x);
/** Hold while a section is being read, and move in the gap before the next. 0 and 1 are the middles of the two sections. */
const hold = (t: number) => smooth(Math.min(1, Math.max(0, (t - 0.2) / 0.6)));
const RAD = Math.PI / 180;

function ScrollRig({ spec, scrim }: { spec: BoardSpec; scrim: RefObject<HTMLDivElement | null> }) {
  const L = useMemo(() => benchLayout(spec), [spec]);
  const centre = (L.bounds.minX + L.bounds.maxX) / 2;
  const K = useMemo(() => keys(centre), [centre]);
  // `?snap` in the URL jumps straight to each keyframe, for tuning shots and recording the video.
  const reduce = useMemo(() => matchMedia("(prefers-reduced-motion: reduce)").matches || location.search.includes("snap"), []);
  const tint = useMemo(() => ({ a: new THREE.Color(), b: new THREE.Color() }), []);
  // The camera's own numbers, eased one by one, so moving between sections swings it round the board.
  const now = useRef<Record<"x" | "y" | "z" | "round" | "up" | "far" | "side", number> | null>(null);
  const light = useRef<THREE.PointLight>(null);

  useEffect(() => trackScroll(), []);

  useFrame(({ camera, size }, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30);
    const at = Math.min(K.length - 1, Math.max(0, scroll.f - 0.5));
    const i = Math.min(Math.floor(at), K.length - 2);
    const t = reduce ? Math.round(at - i) : hold(at - i);
    const k0 = K[i];
    const k1 = K[i + 1];
    const mix = (a: number, b: number) => a + (b - a) * t;
    const goal = {
      x: mix(k0.at[0], k1.at[0]),
      y: mix(k0.at[1], k1.at[1]),
      z: mix(k0.at[2], k1.at[2]),
      round: mix(k0.round, k1.round),
      up: mix(k0.up, k1.up),
      far: mix(k0.far, k1.far),
      side: mix(RIGHT.has(i) ? -1 : 1, RIGHT.has(i + 1) ? -1 : 1),
    };
    const n = (now.current ??= { ...goal });
    for (const key of Object.keys(goal) as (keyof typeof goal)[]) easing.damp(n, key, goal[key], reduce ? 0.001 : 0.45, dt);

    // Narrow screens put the copy below the board, so stand further back and raise the board instead.
    const narrow = size.width < 760;
    const far = n.far * (narrow ? 1.5 : 1);
    const flat = Math.cos(n.up * RAD) * far;
    camera.position.set(n.x + Math.sin(n.round * RAD) * flat, n.y + Math.sin(n.up * RAD) * far, n.z + Math.cos(n.round * RAD) * flat);
    camera.lookAt(n.x, n.y, n.z);
    // Slide the picture, not the camera, to clear the copy: the board stays what we're looking at.
    const { width: w, height: h } = size;
    (camera as THREE.PerspectiveCamera).setViewOffset(w, h, narrow ? 0 : -n.side * w * 0.21, narrow ? h * 0.24 : 0, w, h);
    scrim.current?.style.setProperty("--side", n.side.toFixed(3));

    const l = light.current;
    if (l) {
      easing.dampC(l.color, tint.a.set(k0.light).lerp(tint.b.set(k1.light), t), 0.4, dt);
      l.intensity += (k0.glow + (k1.glow - k0.glow) * t - l.intensity) * Math.min(1, dt * 4);
    }
  });

  return <pointLight ref={light} position={[centre, 120, -80]} distance={600} decay={0} intensity={0} />;
}
