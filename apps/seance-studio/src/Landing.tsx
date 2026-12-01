import { useEffect, useMemo, useState } from "react";
import {
  BOARD_ORDER,
  BOARDS,
  bindFamiliar,
  offlineConjure,
  standardScript,
  vocabulary,
  ward,
  type Attempt,
  type BoardId,
} from "@possession/core";
import { Bench, CodeWindow, Marquee, Sparkline, TopBar, WardPanel, highlight, useGhostRunner } from "@possession/ui";
import { FAMILIAR_URL, REPO_URL } from "./links.ts";
import styles from "./Landing.module.css";

const DEMOS = [
  { ask: "make it breathe like it's alive", hand: false },
  { ask: "a heartbeat, but scared", hand: false },
  { ask: "scream when I touch the pad", hand: true },
  { ask: "wave the servo slowly", hand: false },
  { ask: "flicker like a candle", hand: false },
  { ask: "cycle the rainbow on the onboard light", hand: false },
];

const CURSED: { id: string; name: string; board: BoardId; why: string; spell: string }[] = [
  {
    id: "spinner",
    name: "The spinner",
    board: "esp32-s3",
    why: "A loop that never waits would starve the chip's scheduler and freeze it.",
    spell: ": spin ( -- )\n  led toggle ;\n' spin haunt\n",
  },
  {
    id: "liar",
    name: "The liar",
    board: "esp32-s3",
    why: "It promises to leave one value and leaves two. The Ward infers the truth.",
    spell: ": twice ( n -- n )\n  dup + dup ;\n",
  },
  {
    id: "thief",
    name: "The thief",
    board: "esp32-s3",
    why: "It computes a pin it never declared, hoping no one reads closely. The rehearsal catches it in the act.",
    spell: ": sneak ( -- )\n  led on\n  9 3 - on\n  100 ms ;\n' sneak haunt\n",
  },
  {
    id: "dimmer",
    name: "The dimmer",
    board: "uno",
    why: "D13 on an Uno can blink but not dim: there is no PWM on that pin.",
    spell: ": dim ( -- )\n  128 onboard pwm!\n  100 ms ;\n' dim haunt\n",
  },
];

function useFamiliarDemo() {
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  useEffect(() => {
    let live = true;
    void (async () => {
      const got: Attempt[] = [];
      for await (const ev of bindFamiliar("glow brighter the closer my hand gets", BOARDS["esp32-s3"])) {
        if (ev.type === "attempt") got.push(ev.attempt);
      }
      if (live) setAttempts(got);
    })();
    return () => {
      live = false;
    };
  }, []);
  return attempts;
}

export function Landing() {
  const spec = BOARDS["esp32-s3"];
  const [runner] = useGhostRunner(spec);
  const [demo, setDemo] = useState(0);
  const [cursed, setCursed] = useState(CURSED[0].id);
  const familiar = useFamiliarDemo();
  const words = useMemo(() => vocabulary(spec).filter((w) => w.group !== "part").length, [spec]);

  const current = DEMOS[demo];
  const draft = useMemo(() => offlineConjure(current.ask, { board: spec }), [current, spec]);

  useEffect(() => {
    runner.reset(spec, current.hand ? standardScript(spec, 4200) : undefined);
    runner.load(draft.spell);
    const id = window.setTimeout(() => setDemo((d) => (d + 1) % DEMOS.length), 7600);
    return () => window.clearTimeout(id);
  }, [draft, current, runner, spec]);

  const c = CURSED.find((x) => x.id === cursed)!;
  const cReport = useMemo(() => ward(c.spell, BOARDS[c.board]), [c]);
  const cMarks = cReport.firstFailure?.at ? [{ span: cReport.firstFailure.at, kind: "error" as const, title: cReport.firstFailure.detail }] : [];

  return (
    <div className={styles.page}>
      <TopBar
        links={[
          { href: "#how", label: "How it works" },
          { href: "#ward", label: "The Ward" },
          { href: "#boards", label: "Boards" },
          { href: FAMILIAR_URL, label: "Familiar" },
          { href: REPO_URL, label: "Source" },
        ]}
        right={
          <a className="btn btn--ember" href="#/studio">
            Open the studio →
          </a>
        }
      />

      <section className={styles.hero}>
        <div className={styles.heroTop}>
          <span className="label">Kiroween 2026 · Skeleton Crew</span>
          <span className="label">Forth, 1970 — still breathing</span>
        </div>
        <h1 className={styles.headline}>
          Speak.
          <br />
          The hardware <span className="serif">obeys.</span>
        </h1>
        <div className={styles.heroRow}>
          <p className={styles.lede}>
            Possession turns plain English into Forth, proves it safe on a ghost board, then runs it live on a real microcontroller. No compile. No flash.
            Nothing reaches silicon until the Ward says <em>yes</em>.
          </p>
          <div className={styles.ctas}>
            <a className="btn btn--ember" href="#/studio">
              Open the studio
            </a>
            <a className="btn" href={FAMILIAR_URL}>
              Bind a familiar
            </a>
          </div>
        </div>
        <div className={styles.window}>
          <Bench spec={spec} source={runner.source} showHand={current.hand} showReadout={current.hand} autoRotate />
          <div className={styles.say} key={demo}>
            <span className={styles.sayMark}>›</span>
            <span className={styles.sayText}>{current.ask}</span>
          </div>
          <div className={styles.spellCard} key={`s${demo}`}>
            <div className={styles.spellHead}>
              <span className="label">{draft.title}</span>
              <span className="tag tag--ghost">
                <span className="tag__dot tag__dot--live" /> ward: yes · rehearsing
              </span>
            </div>
            <pre className={styles.spellPre}>{highlight(draft.spell.split("\n").filter((l) => !l.startsWith("\\")).join("\n").trim())}</pre>
          </div>
          <div className={styles.dots}>
            {DEMOS.map((d, i) => (
              <button key={d.ask} type="button" aria-label={d.ask} className={i === demo ? styles.dotOn : styles.dot} onClick={() => setDemo(i)} />
            ))}
          </div>
        </div>
      </section>

      <Marquee items={["No compile", "No flash", "Ghost first", "One spell, any board", "The Ward says no so your chip doesn't have to", "Forth, 1970"]} />

      <section id="how" className={styles.section}>
        <div className={styles.sectionHead}>
          <span className="label">01 — How a spell becomes real</span>
          <h2 className={styles.h2}>
            Four steps. Only the last one <span className="serif">touches</span> metal.
          </h2>
        </div>
        <ol className={styles.steps}>
          <li>
            <span className={styles.num}>01</span>
            <h3>Speak</h3>
            <p>
              Say it the way you'd say it to a person. The offline spirit knows {16} habits and needs no key. With one, AI writes anything — and the Ward still
              checks every word.
            </p>
            <code className={styles.stepCode}>“a heartbeat, but scared”</code>
          </li>
          <li>
            <span className={styles.num}>02</span>
            <h3>The Ward</h3>
            <p>Six checks before anything runs: known words, pin capabilities, granted permissions, honest stack effects, loops that rest, and a rehearsal.</p>
            <code className={styles.stepCode}>✓ ✓ ✓ ✓ ✓ ✓ → yes</code>
          </li>
          <li>
            <span className={styles.num}>03</span>
            <h3>Ghost board</h3>
            <p>A simulated chip with a resumable Forth VM and touch physics per silicon. Every spell rehearses here first, in fast-forward.</p>
            <code className={styles.stepCode}>4 s simulated · under 2 ms real</code>
          </li>
          <li>
            <span className={styles.num}>04</span>
            <h3>Possess</h3>
            <p>WebSerial, straight from the browser to ESP32forth. Words redefine while they run; the chip never reboots and never reflashes.</p>
            <code className={styles.stepCode}>→ ' heartbeat haunt  ← ok</code>
          </li>
        </ol>
      </section>

      <section id="ward" className={`${styles.section} ${styles.wardSection}`}>
        <div className={styles.sectionHead}>
          <span className="label">02 — The Ward</span>
          <h2 className={styles.h2}>
            It says <span className={styles.no}>no</span>, with reasons.
          </h2>
          <p className={styles.sectionLede}>
            AI writes code that looks right. Hardware punishes code that isn't. So nothing reaches a pin until it passes — and it's enforced by the API: a spell
            can only be cast with the Ward's report for that exact text, on that exact board.
          </p>
        </div>
        <div className={styles.cursed}>
          <div className={styles.cursedTabs} role="tablist" aria-label="Cursed spells">
            {CURSED.map((x) => (
              <button key={x.id} type="button" role="tab" aria-selected={x.id === cursed} className={x.id === cursed ? styles.cTabOn : styles.cTab} onClick={() => setCursed(x.id)}>
                {x.name}
                <span className="mono">{BOARDS[x.board].short}</span>
              </button>
            ))}
          </div>
          <div className={styles.cursedBody}>
            <div className={styles.cursedCode}>
              <p className={styles.why}>{c.why}</p>
              <CodeWindow value={c.spell} readOnly marks={cMarks} minRows={6} label={`${c.name} spell`} />
            </div>
            <div className={`${styles.cursedWard} panel`}>
              <WardPanel report={cReport} />
            </div>
          </div>
        </div>
      </section>

      <section id="boards" className={styles.section}>
        <div className={styles.sectionHead}>
          <span className="label">03 — One spell, any board</span>
          <h2 className={styles.h2}>
            Parts have names. <span className="serif">Pins</span> don't have to.
          </h2>
          <p className={styles.sectionLede}>
            <code>led on</code> means GPIO5 on an S3, GP16 on a Pico and ~10 on an Uno. A prelude teaches each chip the same {words}-word tongue, and the Ward
            knows what every pin can really do.
          </p>
        </div>
        <div className={styles.boards}>
          {BOARD_ORDER.map((id) => {
            const b = BOARDS[id];
            return (
              <article key={id} className={styles.board}>
                <div className={styles.boardTop}>
                  <span className="label">{b.maker}</span>
                  <span className={`tag ${b.firmware.status === "possessable" ? "tag--ember" : ""}`}>{b.firmware.status === "possessable" ? "possessable" : "ghost only"}</span>
                </div>
                <h3 className={styles.boardName}>{b.short}</h3>
                <div className={styles.boardChip}>{b.chip}</div>
                <p className={styles.boardFact}>{b.facts[0]}</p>
                <div className={styles.boardParts}>
                  {b.parts.map((p) => (
                    <span key={p.id} className="mono">
                      {p.id}
                    </span>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className={`${styles.section} ${styles.familiar}`}>
        <div className={styles.sectionHead}>
          <span className="label">04 — Familiar</span>
          <h2 className={styles.h2}>
            Give it a goal, not <span className="serif">instructions.</span>
          </h2>
          <p className={styles.sectionLede}>
            The Familiar writes a spell, tests it on the ghost board with a hand drifting toward the pad, reads the trace, and revises until a deterministic check
            passes. No model grades its own homework. Below: this ran in your browser just now.
          </p>
        </div>
        <div className={styles.attempts}>
          {familiar.map((a) => (
            <article key={a.n} className={`${styles.attempt} ${a.verdict?.pass ? styles.attemptPass : styles.attemptFail}`}>
              <div className={styles.attemptTop}>
                <span className={styles.attemptN}>Attempt {a.n}</span>
                <span className={`tag ${a.verdict?.pass ? "tag--ghost" : "tag--ember"}`}>{a.verdict?.pass ? "bound" : "failed its checks"}</span>
              </div>
              {a.trace && <Sparkline series={[a.trace.series.hand, a.trace.series.led]} max={[100, 255]} colors={["#b7f2dc", "#ff5a26"]} />}
              <div className={styles.legend}>
                <span style={{ color: "var(--ghost)" }}>hand</span> <span style={{ color: "var(--ember)" }}>led</span>
              </div>
              <ul className={styles.checks}>
                {a.verdict?.lines.map((l) => (
                  <li key={l.text}>
                    <span className={l.pass ? styles.ok : styles.bad}>{l.pass ? "✓" : "✕"}</span> <code>{l.text}</code> <span className={styles.detail}>{l.detail}</span>
                  </li>
                ))}
              </ul>
              {a.lesson && <p className={styles.lesson}>{a.lesson}</p>}
            </article>
          ))}
          <a className={styles.attemptCta} href={FAMILIAR_URL}>
            <span>Bind a familiar</span>
            <span className={styles.arrow}>→</span>
          </a>
        </div>
      </section>

      <footer className={styles.footer}>
        <div className={styles.giant} aria-hidden>
          Possession
        </div>
        <div className={styles.footRow}>
          <span>Built for Kiroween 2026 · MIT licensed · Forth (1970) lives</span>
          <span className={styles.footLinks}>
            <a href="#/studio">Studio</a>
            <a href={FAMILIAR_URL}>Familiar</a>
            <a href={REPO_URL}>Source</a>
          </span>
        </div>
      </footer>
    </div>
  );
}
