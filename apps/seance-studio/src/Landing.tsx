import { useEffect, useMemo, useState } from "react";
import { BOARD_ORDER, BOARDS, composeSpell, standardScript, ward, type BlockChoice, type PartId } from "@possession/core";
import { Bench, I, Logo, useGhostRunner } from "@possession/ui";
import { FAMILIAR_URL, REPO_URL } from "./links.ts";
import styles from "./Landing.module.css";

const DEMOS: { name: string; block: BlockChoice; parts: PartId[]; hand?: boolean }[] = [
  { name: "Breathe", block: { intent: "breathe", light: "led" }, parts: ["led"] },
  { name: "Glow when near", block: { intent: "touch-glow", light: "led" }, parts: ["led", "pad"], hand: true },
  { name: "Siren", block: { intent: "siren" }, parts: ["led", "buzzer"] },
  { name: "Wave", block: { intent: "wave", speed: 0.7 }, parts: ["servo"] },
  { name: "Rainbow", block: { intent: "rainbow" }, parts: [] },
];

const BLOCKED = [
  { title: "A loop that never pauses", why: "It would freeze the board.", code: ": spin ( -- ) led toggle ;  ' spin haunt", spell: ": spin ( -- ) led toggle ;\n' spin haunt\n", board: "esp32-s3" as const },
  { title: "Dimming a pin that can't dim", why: "Pin 13 on an Arduino Uno has no dimming.", code: ": dim ( -- ) 128 onboard pwm! 100 ms ;", spell: ": dim ( -- ) 128 onboard pwm! 100 ms ;\n' dim haunt\n", board: "uno" as const },
  { title: "Sneaking onto another pin", why: "It tried to use a pin it never asked for.", code: ": sneak ( -- ) 9 3 - on 100 ms ;", spell: ": sneak ( -- ) 9 3 - on 100 ms ;\n' sneak haunt\n", board: "esp32-s3" as const },
];

export function Landing() {
  const spec = BOARDS["esp32-s3"];
  const [runner] = useGhostRunner(spec);
  const [demo, setDemo] = useState(0);
  const d = DEMOS[demo];

  useEffect(() => {
    runner.reset(spec, d.hand ? standardScript(spec, 4200) : undefined);
    runner.load(composeSpell(spec, d.block).spell);
    const id = window.setTimeout(() => setDemo((n) => (n + 1) % DEMOS.length), 6500);
    return () => window.clearTimeout(id);
  }, [d, runner, spec]);

  const blocked = useMemo(() => BLOCKED.map((b) => ({ ...b, report: ward(b.spell, BOARDS[b.board]) })), []);

  return (
    <div className={styles.page}>
      <header className={styles.nav}>
        <Logo />
        <nav className={styles.links}>
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <a href="#boards">Boards</a>
          <a href={REPO_URL}>GitHub</a>
        </nav>
        <div className={styles.navRight}>
          <a className="btn" href={FAMILIAR_URL}>
            Try Familiar
          </a>
          <a className="btn btn--primary" href="#/studio">
            Open Studio
          </a>
        </div>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroText}>
          <h1>Program a microcontroller by describing it.</h1>
          <p className={styles.lede}>
            Drag behaviours onto a 3D board, or just say what you want. Possession writes the code, checks that it's safe, shows it running, then uploads it to a real ESP32.
          </p>
          <div className={styles.ctas}>
            <a className="btn btn--primary btn--lg" href="#/studio">
              Open Studio
            </a>
            <a className="btn btn--lg" href={FAMILIAR_URL}>
              Try Familiar
            </a>
          </div>
          <p className={styles.trust}>Free. Runs in your browser. No hardware needed to try it.</p>
        </div>
        <div className={styles.preview}>
          <Bench spec={spec} source={runner.source} parts={d.parts} showHand={!!d.hand} autoRotate />
          <div className={styles.demoTabs}>
            {DEMOS.map((x, i) => (
              <button key={x.name} type="button" className={i === demo ? styles.demoOn : styles.demo} onClick={() => setDemo(i)}>
                {x.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section id="features" className={styles.section}>
        <h2>Everything you need, nothing you don't</h2>
        <div className={styles.features}>
          <article>
            <span className={styles.fIcon}>
              <I.breathe />
            </span>
            <h3>Drag, drop, done</h3>
            <p>Pick parts and behaviours like you'd build a web page. Tune them with sliders. It runs instantly in a live 3D simulator.</p>
          </article>
          <article>
            <span className={styles.fIcon}>
              <I.check />
            </span>
            <h3>Checked before it runs</h3>
            <p>Every program is tested in the simulator first. Anything that could freeze or damage the board is blocked, with the reason in plain words.</p>
          </article>
          <article>
            <span className={styles.fIcon}>
              <I.upload />
            </span>
            <h3>Runs on a real board</h3>
            <p>Plug in an ESP32 and click Upload. There's no compiling and no flashing, and changes take effect in under a second.</p>
          </article>
        </div>
      </section>

      <section id="how" className={`${styles.section} ${styles.alt}`}>
        <h2>How it works</h2>
        <ol className={styles.steps}>
          <li>
            <span className={styles.num}>1</span>
            <h3>Build or describe</h3>
            <p>Drag a behaviour onto the board, or type what you want, e.g. “a scared heartbeat”.</p>
          </li>
          <li>
            <span className={styles.num}>2</span>
            <h3>Watch it run</h3>
            <p>The 3D simulator shows the lights, sounds and motors working before anything touches real hardware.</p>
          </li>
          <li>
            <span className={styles.num}>3</span>
            <h3>Upload</h3>
            <p>Connect your board by USB and click Upload. Edit and re-upload as often as you like.</p>
          </li>
        </ol>
      </section>

      <section className={styles.section}>
        <h2>It won't let you break your board</h2>
        <p className={styles.sub}>Real examples the safety check refuses, and why.</p>
        <div className={styles.blocked}>
          {blocked.map((b) => (
            <article key={b.title}>
              <h3>{b.title}</h3>
              <code>{b.code}</code>
              {!b.report.ok && (
                <p className={styles.no}>
                  <I.cross size={16} /> Blocked: {b.why}
                </p>
              )}
            </article>
          ))}
        </div>
      </section>

      <section id="boards" className={`${styles.section} ${styles.alt}`}>
        <h2>Works with the boards you have</h2>
        <div className={styles.boards}>
          {BOARD_ORDER.map((id) => {
            const b = BOARDS[id];
            const real = b.firmware.status === "possessable";
            return (
              <article key={id}>
                <h3>{b.name}</h3>
                <p>{b.chip}</p>
                <span className={real ? styles.badgeOk : styles.badge}>{real ? "Simulator + upload" : "Simulator"}</span>
              </article>
            );
          })}
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.familiar}>
          <div>
            <h2>Or just give it a goal</h2>
            <p className={styles.sub}>
              Familiar takes a goal like “glow brighter the closer my hand gets”, tries a program, measures the result in the simulator, and keeps improving it until it works.
            </p>
          </div>
          <a className="btn btn--primary btn--lg" href={FAMILIAR_URL}>
            Try Familiar
          </a>
        </div>
      </section>

      <footer className={styles.footer}>
        <Logo />
        <span>Built for Kiroween 2026. Open source, MIT licence.</span>
        <a href={REPO_URL}>GitHub</a>
      </footer>
    </div>
  );
}
