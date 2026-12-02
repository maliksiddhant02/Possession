// The landing page is one scroll story over one fixed 3D scene. Native scroll is read without React
// (scroll.ts); each [data-cam] section owns a camera keyframe. The camera holds while you read and
// moves in the last part of each section, critically damped, so a wheel step never jerks it.

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { easing } from "maath";
import { BOARD_ORDER, BOARDS, composeSpell, offlineConjure, standardScript, ward, type BlockChoice, type BoardSpec, type PartId } from "@possession/core";
import { Bench, benchLayout, I, Logo, useGhostRunner, type PlanchetteState } from "@possession/ui";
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

/** What a chatbot leaves you to do, and what Possession does instead. */
const VERSUS = [
  {
    chatbot: "You install the Arduino tools, then compile and flash the chip: 30 to 90 seconds every time you change one word.",
    us: "The code goes straight to the chip while it runs. Under a second, nothing to install.",
  },
  {
    chatbot: "If the code is wrong, you find out when the chip freezes or the wrong pin switches on.",
    us: "The Ward checks it against your exact board first, and it runs on a 3D copy before the real chip.",
  },
  {
    chatbot: "It can't see your hardware, so it can't tell you whether the light actually did what you asked.",
    us: "Familiar reads the chip's sensors back and keeps fixing the code until it does.",
  },
];

const BLOCKED = [
  { title: "Blink forever, with no pause", why: "It never stops to breathe, so the board would freeze.", spell: ": spin ( -- ) led toggle ;\n' spin haunt\n", board: "esp32-s3" as const },
  { title: "Dim a pin that can't dim", why: "Pin 13 on an Arduino Uno can only be on or off.", spell: ": dim ( -- ) 128 onboard pwm! 100 ms ;\n' dim haunt\n", board: "uno" as const },
  { title: "Sneak onto another pin", why: "It tried to use a pin it never asked for.", spell: ": sneak ( -- ) 9 3 - on 100 ms ;\n' sneak haunt\n", board: "esp32-s3" as const },
];

/** Set this to a video URL once there's footage of a real ESP32 obeying. */
const REAL_CLIP: string | null = null;

// Section order. Each <section data-cam> gets the camera keyframe at the same index.
const HERO = 0, WHY = 1, SPELL = 2, WARD = 3, PRACTICE = 4, REAL = 5, BOARDS_AT = 6, GOAL = 7;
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
      if (start === null && scroll.f >= SPELL - 0.3) start = now;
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
      if (scroll.f >= WARD && scroll.f < PRACTICE) return { char: " ", verdict: within(WARD) > 0.25 ? "no" : null };
      if (scroll.f >= SPELL && scroll.f < WARD) {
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
    document.getElementById("spell")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return (
    <div className={styles.page}>
      <div className={styles.stage} aria-hidden>
        <Bench spec={spec} source={runner.source} parts={[...new Set<PartId>([...cast.parts, "pad"])]} showHand controls={false} planchette={planchette}>
          <ScrollRig spec={spec} />
        </Bench>
      </div>
      <div className={styles.scrim} aria-hidden />

      <header className={styles.nav}>
        <Logo />
        <nav className={styles.links} aria-label="Sections">
          <a href="#why">Why it's different</a>
          <a href="#spell">How it works</a>
          <a href="#ward">Safety</a>
          <a href="#boards">Boards</a>
          <a href={FAMILIAR_URL}>Familiar</a>
          <a href={REPO_URL}>GitHub</a>
        </nav>
        <a className="btn btn--primary" href="#/studio">
          Open Studio
        </a>
      </header>

      <main>
        <Section i={HERO} className={styles.hero}>
          <h1 className={styles.display}>
            Type what you want.
            <br />
            A real chip does it.
          </h1>
          <p className={styles.lede}>Describe what a light, buzzer or motor should do. Possession writes the code, checks it can't freeze or damage the chip, and runs it on a real ESP32 in under a second. You never have to read or write code.</p>
          <Wish
            onWish={(text) => {
              const d = offlineConjure(text, { board: spec });
              choose({ wish: text, spell: d.spell, parts: partsIn(d.spell) }, -1);
            }}
          />
          <div className={styles.picks} role="group" aria-label="Or pick one">
            <span>Or pick one:</span>
            {PICKS.map((p, i) => (
              <button key={p.name} type="button" className={styles.pick} aria-pressed={i === pick} onClick={() => choose(fromPick(spec, p), i)}>
                {p.name}
              </button>
            ))}
          </div>
          <p className={styles.note}>An ESP32 is a $10 computer the size of a stick of gum. No chip? Try every step on the 3D copy on this page, free.</p>
        </Section>

        <Section i={WHY} id="why">
          <h2 className={styles.display2}>Why not just ask a chatbot?</h2>
          <p className={styles.body}>Possession uses AI to write the code too. The difference is what happens after the code exists.</p>
          <dl className={styles.versus}>
            {VERSUS.map((v) => (
              <div key={v.us}>
                <dt>
                  <span>A chatbot</span>
                  {v.chatbot}
                </dt>
                <dd>
                  <span>Possession</span>
                  {v.us}
                </dd>
              </div>
            ))}
          </dl>
          <p className={styles.note}>One-time setup: put the free ESP32forth firmware on your chip once. After that, you never flash it again.</p>
        </Section>

        <Section i={SPELL} id="spell">
          <h2 className={styles.display2}>First, it writes the code</h2>
          <p className={styles.said}>“{cast.wish}”</p>
          <p className={styles.body}>Your words become a short program in Forth, a language small enough for the chip to run the moment it arrives. Nothing to compile or install. The planchette spells it out letter by letter, like at a séance.</p>
          <pre className={styles.code}>
            <code ref={spelled} />
            <span className={styles.caret} aria-hidden />
          </pre>
          <span className="visually-hidden">{code}</span>
        </Section>

        <Section i={WARD} id="ward">
          <h2 className={styles.display2}>A safety check stops bad code</h2>
          <p className={styles.body}>We call it the Ward. It reads every program before your chip does, and anything that could freeze the chip or use the wrong pin is blocked, with the reason in plain words. Pick a bad idea to see it caught.</p>
          <WardDemo />
        </Section>

        <Section i={PRACTICE}>
          <h2 className={styles.display2}>It tries it on a 3D copy</h2>
          <p className={styles.body}>The board on this page is a working copy of a real one. Every program runs here first, so you see what will happen before your chip does it. That light is running the code you just watched being spelled.</p>
        </Section>

        <Section i={REAL}>
          <h2 className={styles.display2}>Then your real chip does it</h2>
          <p className={styles.body}>Plug an ESP32 into USB and press Upload in Chrome or Edge. It runs in under a second. Change your words and it updates while it's running.</p>
          <RealClip />
        </Section>

        <Section i={BOARDS_AT} id="boards">
          <h2 className={styles.display2}>Works with the boards you have</h2>
          <p className={styles.body}>Shown to scale. Both ESP32s run your code for real. The Pico and the Uno work on the 3D copy for now.</p>
          <div className={styles.boardRow}>
            {BOARD_ORDER.map((id) => {
              const b = BOARDS[id];
              const real = b.firmware.status === "possessable";
              return (
                <figure key={id}>
                  <Footprint spec={b} />
                  <figcaption>
                    <strong>{b.name}</strong>
                    <span className={real ? styles.real : styles.sim}>{real ? "3D copy and real chip" : "3D copy only"}</span>
                  </figcaption>
                </figure>
              );
            })}
          </div>
        </Section>

        <Section i={GOAL}>
          <h2 className={styles.display2}>Or give it a goal</h2>
          <p className={styles.said}>“glow brighter the closer my hand gets”</p>
          <p className={styles.body}>That's Familiar, our second app. It writes a program, tests it by moving a hand toward the touch pad, measures the light, and keeps fixing the code until it works. The rings over the pad are that hand.</p>
          <a className="btn btn--primary btn--lg" href={FAMILIAR_URL}>
            Try Familiar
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

/** A section: tall enough to read, its copy pinned while the camera holds, printed in when reached. */
function Section({ i, id, className, children }: { i: number; id?: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && el.classList.add(styles.printed), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <section ref={ref} id={id} data-cam={i} className={`${styles.section} ${className ?? ""}`}>
      <div className={styles.copy}>{children}</div>
    </section>
  );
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

function WardDemo() {
  const [i, setI] = useState(0);
  const b = BLOCKED[i];
  const report = useMemo(() => ward(b.spell, BOARDS[b.board]), [b]);
  return (
    <>
      <div className={styles.bad} role="group" aria-label="Bad ideas">
        {BLOCKED.map((x, k) => (
          <button key={x.title} type="button" aria-pressed={k === i} onClick={() => setI(k)}>
            {x.title}
          </button>
        ))}
      </div>
      <div className={styles.receipt} aria-live="polite">
        <div className={styles.receiptTop}>
          <span>The Ward read</span>
          <span>{BOARDS[b.board].short}</span>
        </div>
        <pre>
          <code>{b.spell.trim()}</code>
        </pre>
        <div className={styles.stamp} key={i}>
          <strong>{report.ok ? "Allowed" : "Blocked"}</strong>
          <span>{b.why}</span>
        </div>
      </div>
    </>
  );
}

function RealClip() {
  if (REAL_CLIP) return <video className={styles.clip} src={REAL_CLIP} autoPlay muted loop playsInline aria-label="A real ESP32 running a program from Possession" />;
  if (!import.meta.env.DEV) return null;
  return <div className={styles.clipSlot}>Dev only: a 6–10 s clip of the real ESP32 obeying goes here. Set REAL_CLIP in Landing.tsx.</div>;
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

type Key = { pos: [number, number, number]; look: [number, number, number]; light: string; glow: number };

/** One keyframe per section, in mm around the bench. `c` is the bench centre, `p` the touch pad. */
function keys(c: number, p: [number, number]): Key[] {
  return [
    { pos: [c + 30, 250, 300], look: [c - 75, 0, -15], light: "#f6e6c8", glow: 0 }, // hero: whole board, right of the copy
    { pos: [c + 120, 120, 170], look: [c - 100, 4, 0], light: "#f6e6c8", glow: 0 }, // why: low and close on the chip and its USB lead
    { pos: [c - 10, 150, 150], look: [c - 70, 0, -60], light: "#f6e6c8", glow: 0 }, // spell: over the alphabet
    { pos: [c + 10, 300, 70], look: [c - 50, 0, -100], light: "#ff6a55", glow: 1.4 }, // ward: down onto YES / NO, red
    { pos: [c + 130, 75, 120], look: [c - 75, 6, 0], light: "#f6e6c8", glow: 0 }, // practice: low along the breadboard
    { pos: [c - 150, 85, 130], look: [c - 95, 6, -5], light: "#bcd6ff", glow: 0.6 }, // real: the chip and its USB cable
    { pos: [c + 10, 480, 220], look: [c - 115, 0, 0], light: "#f6e6c8", glow: 0 }, // boards: high and wide
    { pos: [p[0] + 70, 70, p[1] + 100], look: [p[0] - 60, 2, p[1]], light: "#f6e6c8", glow: 0 }, // goal: the pad and its rings
  ];
}

const smooth = (x: number) => x * x * (3 - 2 * x);
/** Hold for the first half of a section, then move. */
const hold = (t: number) => smooth(Math.min(1, Math.max(0, (t - 0.5) / 0.5)));

function ScrollRig({ spec }: { spec: BoardSpec }) {
  const L = useMemo(() => benchLayout(spec), [spec]);
  const centre = (L.bounds.minX + L.bounds.maxX) / 2;
  const pad = L.parts.pad ?? [0, 0, 0];
  const K = useMemo(() => keys(centre, [pad[0], pad[2]]), [centre, pad]);
  // `?snap` in the URL jumps straight to each keyframe, for tuning shots and recording the video.
  const reduce = useMemo(() => matchMedia("(prefers-reduced-motion: reduce)").matches || location.search.includes("snap"), []);
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), pos: new THREE.Vector3(), look: new THREE.Vector3(), ca: new THREE.Color(), cb: new THREE.Color() }), []);
  const look = useRef<THREE.Vector3 | null>(null);
  const light = useRef<THREE.PointLight>(null);

  useEffect(() => trackScroll(), []);

  useFrame(({ camera, size }, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30);
    const i = Math.max(0, Math.min(Math.floor(scroll.f), K.length - 2));
    const t = reduce ? Math.round(Math.min(1, scroll.f - i)) : hold(Math.min(1, scroll.f - i));
    const k0 = K[i];
    const k1 = K[i + 1];
    tmp.pos.lerpVectors(tmp.a.fromArray(k0.pos), tmp.b.fromArray(k1.pos), t);
    tmp.look.lerpVectors(tmp.a.fromArray(k0.look), tmp.b.fromArray(k1.look), t);
    // Narrow screens: the copy sits below the board, not beside it, so undo the sideways offset,
    // pull back to fit the width, and raise the subject into the top half.
    if (size.width < 760) {
      tmp.look.x += 70;
      tmp.look.z += 45;
      tmp.pos.sub(tmp.look).multiplyScalar(1.9).add(tmp.look);
    }
    if (!look.current) {
      look.current = tmp.look.clone();
      camera.position.copy(tmp.pos);
    }
    const st = reduce ? 0.001 : 0.5;
    easing.damp3(camera.position, tmp.pos, st, dt);
    easing.damp3(look.current, tmp.look, st, dt);
    camera.lookAt(look.current);
    const l = light.current;
    if (l) {
      easing.dampC(l.color, tmp.ca.set(k0.light).lerp(tmp.cb.set(k1.light), t), 0.4, dt);
      l.intensity += (k0.glow + (k1.glow - k0.glow) * t - l.intensity) * Math.min(1, dt * 4);
    }
  });

  return <pointLight ref={light} position={[centre, 120, -80]} distance={600} decay={0} intensity={0} />;
}
