import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { BOARD_ORDER, BOARDS, composeSpell, offlineConjure, standardScript, ward, type BlockChoice, type BoardSpec, type PartId } from "@possession/core";
import { Bench, I, Logo, useGhostRunner } from "@possession/ui";
import { FAMILIAR_URL, REPO_URL } from "./links.ts";
import styles from "./Landing.module.css";

type Pick = { name: string; wish: string; block: BlockChoice };

const PICKS: Pick[] = [
  { name: "Breathe", wish: "breathe like it's alive", block: { intent: "breathe", light: "led" } },
  { name: "Glow when near", wish: "glow brighter as my hand gets closer", block: { intent: "touch-glow", light: "led" } },
  { name: "Siren", wish: "sound a siren", block: { intent: "siren" } },
  { name: "Wave", wish: "wave the arm back and forth", block: { intent: "wave", speed: 0.7 } },
  { name: "Rainbow", wish: "cycle through the rainbow", block: { intent: "rainbow" } },
];

const BLOCKED = [
  { title: "Blink forever, with no pause", why: "It never stops to breathe, so the board would freeze.", spell: ": spin ( -- ) led toggle ;\n' spin haunt\n", board: "esp32-s3" as const },
  { title: "Dim a pin that can't dim", why: "Pin 13 on an Arduino Uno can only be on or off.", spell: ": dim ( -- ) 128 onboard pwm! 100 ms ;\n' dim haunt\n", board: "uno" as const },
  { title: "Sneak onto another pin", why: "It tried to use a pin it never asked for.", spell: ": sneak ( -- ) 9 3 - on 100 ms ;\n' sneak haunt\n", board: "esp32-s3" as const },
];

const STEPS = [
  { name: "You say it", text: "Type what you want, in your own words." },
  { name: "It writes the code", text: "In Forth, a tiny language from 1970 that a chip can run straight away." },
  { name: "The Ward checks it", text: "Anything that could freeze or hurt the board is stopped, and you're told why." },
  { name: "A practice run", text: "It plays on a 3D copy of your board first, so you see it work." },
  { name: "Your board obeys", text: "Plug in an ESP32 by USB. It runs in under a second." },
];

const PLACEHOLDER = "make it breathe like it's alive";
const PART_WORDS: PartId[] = ["led", "pad", "buzzer", "servo", "button"];
const partsIn = (spell: string) => PART_WORDS.filter((p) => new RegExp(`\\b${p}\\b`).test(spell));

/** Reveals `text` a few letters at a time, the way a planchette spells. */
function useSpelling(text: string, start = true, perSecond = 110, nonce = 0) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    if (!text || !start) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setN(text.length);
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(text.length, Math.floor(((t - t0) / 1000) * perSecond));
      setN(k);
      if (k < text.length) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, start, perSecond, nonce]);
  return { shown: text.slice(0, n), done: !!text && n >= text.length };
}

function Planchette({ recoil }: { recoil?: boolean }) {
  return (
    <svg className={`${styles.planchette} ${recoil ? styles.recoil : ""}`} viewBox="0 0 26 30" aria-hidden>
      <path d="M13 2C20 2 24 8 23.5 15.5 23 23 18.5 28 13 28S3 23 2.5 15.5C2 8 6 2 13 2Z" />
      <circle cx="13" cy="12" r="4.4" />
    </svg>
  );
}

/** Starts once the element scrolls into view. */
function useSeen<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, seen] as const;
}

export function Landing() {
  return (
    <div className={styles.page}>
      <header className={styles.nav}>
        <Logo />
        <nav className={styles.links} aria-label="Sections">
          <a href="#how">How it works</a>
          <a href="#safety">Safety</a>
          <a href="#boards">Boards</a>
          <a href={FAMILIAR_URL}>Familiar</a>
          <a href={REPO_URL}>GitHub</a>
        </nav>
        <a className="btn btn--primary" href="#/studio">
          Open Studio
        </a>
      </header>
      <Hero />
      <How />
      <Safety />
      <Boards />
      <Familiar />
      <footer className={styles.footer}>
        <h2>Make something move.</h2>
        <p>Free, in your browser. No board needed to start.</p>
        <a className="btn btn--primary btn--lg" href="#/studio">
          Open Studio
        </a>
        <div className={styles.fine}>
          <Logo />
          <span>Made for Kiroween 2026. Open source, MIT licence.</span>
          <a href={REPO_URL}>GitHub</a>
        </div>
      </footer>
    </div>
  );
}

function Hero() {
  const spec = BOARDS["esp32-s3"];
  const [runner] = useGhostRunner(spec);
  const [wish, setWish] = useState("");
  const [cast, setCast] = useState<{ wish: string; spell: string; parts: PartId[]; key: number }>(() => ({ ...fromPick(spec, PICKS[0]), key: 0 }));
  const [pick, setPick] = useState(0);
  const [touched, setTouched] = useState(false);
  const report = useMemo(() => ward(cast.spell, spec), [cast, spec]);
  const { shown, done } = useSpelling(cast.spell, true, 110, cast.key);

  // The board obeys once the planchette has finished spelling, and only if the Ward agrees.
  useEffect(() => {
    if (!done) return;
    runner.reset(spec, cast.parts.includes("pad") ? standardScript(spec, 4200) : undefined);
    if (report.ok) runner.load(cast.spell);
  }, [done, cast, report, runner, spec]);

  // Until someone takes over, keep showing what it can do.
  useEffect(() => {
    if (touched || !done) return;
    const id = window.setTimeout(() => {
      const next = (pick + 1) % PICKS.length;
      setPick(next);
      setCast((c) => ({ ...fromPick(spec, PICKS[next]), key: c.key + 1 }));
    }, 5200);
    return () => window.clearTimeout(id);
  }, [touched, done, pick, spec]);

  const choose = (i: number) => {
    setTouched(true);
    setPick(i);
    setWish("");
    setCast((c) => ({ ...fromPick(spec, PICKS[i]), key: c.key + 1 }));
  };
  const submit = () => {
    const text = wish.trim() || PLACEHOLDER;
    setTouched(true);
    setPick(-1);
    const d = offlineConjure(text, { board: spec });
    setCast((c) => ({ wish: text, spell: d.spell, parts: partsIn(d.spell), key: c.key + 1 }));
  };

  return (
    <section className={styles.hero}>
      <div className={styles.heroText}>
        <h1>
          Say it.
          <br />
          Your board
          <br />
          does it.
        </h1>
        <p className={styles.lede}>Type what you want a light, buzzer or motor to do. Possession writes the code, checks it's safe, and runs it on a real ESP32 in under a second.</p>
        <form
          className={styles.wish}
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <label htmlFor="wish" className="visually-hidden">
            What should the board do?
          </label>
          <input id="wish" value={wish} onChange={(e) => setWish(e.target.value)} placeholder={PLACEHOLDER} autoComplete="off" />
          <button type="submit" className="btn btn--primary btn--lg">
            Try it
          </button>
        </form>
        <div className={styles.picks} role="group" aria-label="Or pick one">
          <span>Or pick one:</span>
          {PICKS.map((p, i) => (
            <button key={p.name} type="button" className={styles.pick} aria-pressed={i === pick} onClick={() => choose(i)}>
              {p.name}
            </button>
          ))}
        </div>
        <p className={styles.trust}>Free. Runs in your browser. No board needed to try it.</p>
      </div>

      <div className={styles.stage}>
        <Bench
          spec={spec}
          source={runner.source}
          parts={cast.parts}
          showHand={cast.parts.includes("pad")}
          planchette={{ char: shown.at(-1) ?? " ", verdict: !done ? null : report.ok ? "yes" : "no" }}
          autoRotate
        />
        <div className={styles.spelling} aria-live="polite">
          <p className={styles.said}>“{cast.wish}”</p>
          <pre key={cast.key} className={styles.code}>
            <code>{shown}</code>
            <Planchette recoil={done && !report.ok} />
          </pre>
          <p className={!done ? styles.verdict : report.ok ? styles.yes : styles.no}>
            {!done ? (
              "Spelling it out…"
            ) : report.ok ? (
              <>
                <I.check size={16} /> Safe. Running on the practice board.
              </>
            ) : (
              <>
                <I.cross size={16} /> Blocked. {report.reasons[0]}
              </>
            )}
          </p>
        </div>
      </div>
    </section>
  );
}

function fromPick(spec: BoardSpec, p: Pick) {
  const spell = composeSpell(spec, p.block).spell;
  return { wish: p.wish, spell, parts: partsIn(spell) };
}

function How() {
  return (
    <section id="how" className={styles.how}>
      <div className={styles.head}>
        <h2>From words to wires</h2>
        <p>Nothing touches your board until it has been checked and practised.</p>
      </div>
      <ol className={styles.trace} style={{ "--n": STEPS.length } as CSSProperties}>
        <span className={styles.pulse} aria-hidden />
        {STEPS.map((s, i) => (
          <li key={s.name} style={{ "--i": i } as CSSProperties}>
            <span className={styles.pad} aria-hidden />
            <h3>{s.name}</h3>
            <p>{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Safety() {
  const [ref, seen] = useSeen<HTMLElement>();
  const [i, setI] = useState(0);
  const b = BLOCKED[i];
  const report = useMemo(() => ward(b.spell, BOARDS[b.board]), [b]);
  const { shown, done } = useSpelling(b.spell, seen, 60);
  const go = useCallback((k: number) => setI(k), []);

  return (
    <section id="safety" ref={ref} className={styles.safety}>
      <div className={styles.head}>
        <h2>It won't let you break your board</h2>
        <p>Every program goes past the Ward, a safety check, before it can run. Pick a bad idea and watch it get blocked.</p>
        <div className={styles.bad} role="group" aria-label="Bad ideas">
          {BLOCKED.map((x, k) => (
            <button key={x.title} type="button" aria-pressed={k === i} onClick={() => go(k)}>
              <I.cross size={16} /> {x.title}
            </button>
          ))}
        </div>
      </div>
      <div className={styles.receipt} aria-live="polite">
        <div className={styles.receiptTop}>
          <span>U2 · WARD</span>
          <span>{BOARDS[b.board].name}</span>
        </div>
        <pre key={i}>
          <code>{shown}</code>
          <Planchette recoil={done && !report.ok} />
        </pre>
        <div className={`${styles.stamp} ${done ? styles.stampOn : ""}`}>
          <strong>
            <I.cross size={18} /> Blocked
          </strong>
          <span>{b.why}</span>
        </div>
      </div>
    </section>
  );
}

function Boards() {
  return (
    <section id="boards" className={styles.boards}>
      <div className={styles.head}>
        <h2>Works with the boards you have</h2>
        <p>Drawn to scale. Both ESP32s run your code for real. The Pico and Uno work on the practice board for now.</p>
      </div>
      <div className={styles.boardRow}>
        {BOARD_ORDER.map((id) => {
          const b = BOARDS[id];
          const real = b.firmware.status === "possessable";
          return (
            <figure key={id}>
              <Footprint spec={b} />
              <figcaption>
                <strong>{b.name}</strong>
                <span>{b.chip.split("·")[0].trim()}</span>
                <span className={real ? styles.real : styles.sim}>{real ? "Practice board + your board" : "Practice board only"}</span>
              </figcaption>
            </figure>
          );
        })}
      </div>
    </section>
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
      {rows.map((y) =>
        Array.from({ length: count }, (_, k) => <circle key={`${y}-${k}`} cx={x0 + k * 2.54} cy={y} r={0.75} fill="#d8ad57" />),
      )}
      <rect x={h * 0.38} y={w / 2 - 6} width={12} height={12} rx={1} fill="#111" />
    </svg>
  );
}

function Familiar() {
  return (
    <section className={styles.familiar}>
      <div className={styles.loop} aria-hidden>
        <svg viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="78" className={styles.loopTrace} />
          <circle cx="100" cy="100" r="78" className={styles.loopPulse} pathLength={100} />
        </svg>
        <span style={{ "--a": "0deg" } as CSSProperties}>Try</span>
        <span style={{ "--a": "120deg" } as CSSProperties}>Watch</span>
        <span style={{ "--a": "240deg" } as CSSProperties}>Learn</span>
      </div>
      <div className={styles.head}>
        <h2>Or just give it a goal</h2>
        <p className={styles.goal}>“glow brighter the closer my hand gets”</p>
        <ul className={styles.loopSteps}>
          <li>
            <strong>Try.</strong> Familiar writes a program for your goal.
          </li>
          <li>
            <strong>Watch.</strong> It runs it on the practice board while a hand moves toward the touch pad, and measures the light.
          </li>
          <li>
            <strong>Learn.</strong> If the light didn't do what you asked, it works out why and tries again, until every check passes.
          </li>
        </ul>
        <a className="btn btn--primary btn--lg" href={FAMILIAR_URL}>
          Try Familiar
        </a>
      </div>
    </section>
  );
}
