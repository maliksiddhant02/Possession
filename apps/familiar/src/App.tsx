// Summon (folder apps/familiar): give it a goal. It writes a program, runs it on a chip (yours, or a
// simulated one), measures what the chip reports, and keeps fixing the code until the checks pass.

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BOARDS,
  NoReplyError,
  Possession,
  SerialLink,
  bindFamiliar,
  calibrate,
  chipCanTest,
  demoChip,
  describeLine,
  detectIntent,
  encodeShare,
  httpSpirit,
  offlineConjure,
  parseCheck,
  partPins,
  pinName,
  proposeCheck,
  testOnChip,
  understood,
  withPad,
  type Attempt,
  type BoardId,
  type BoardSpec,
  type Cue,
  type DemoChip,
  type FamiliarOptions,
  type PartId,
  type Reading,
  type SpellDraft,
  type Trace,
} from "@possession/core";
import { Bench, BoardSelect, ChooseChip, CodeWindow, Guide, guideSeen, I, Sparkline, Splitter, Toolbar, TopBar, tryHint, TryButtons, useGhostRunner, type BenchApi, type BenchSource, type GuideStep } from "@possession/ui";
import styles from "./Familiar.module.css";

const STUDIO_URL: string = import.meta.env.VITE_STUDIO_URL ?? (import.meta.env.DEV ? "http://localhost:5173/" : "/");
const remote = httpSpirit();

function summarize(t: Trace): string {
  const s = t.series;
  const near = s.hand.map((h, i) => (h > 85 ? i : -1)).filter((i) => i >= 0);
  const avg = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length));
  return [`hand ${Math.min(...s.hand)}→${Math.max(...s.hand)}`, `pad ${Math.min(...s.pad)}..${Math.max(...s.pad)}`, `led ${Math.min(...s.led)}..${Math.max(...s.led)}`, near.length ? `led while hand>85 averaged ${avg(near.map((i) => s.led[i]))}` : ""]
    .filter(Boolean)
    .join("; ");
}

function remoteFamiliar(board: BoardSpec, check: string): FamiliarOptions["remote"] {
  const draftOf = (r: { title: string; spell: string; explanation: string }, goal: string): SpellDraft => ({
    title: r.title,
    intent: detectIntent(goal).id,
    spell: r.spell.trim() + "\n",
    explanation: r.explanation,
    source: "llm",
    notes: [],
    params: {},
  });
  return {
    first: async (goal) => draftOf(await remote.ask({ request: goal, board: board.id, check }), goal),
    revise: async ({ goal, previous }) => {
      const reasons = previous.report.ok ? (previous.verdict?.lines ?? []).filter((l) => !l.pass).map((l) => `${l.text} — ${l.detail}`) : previous.report.reasons;
      return draftOf(
        await remote.ask({ request: goal, board: board.id, check, previous: { spell: previous.draft.spell, reasons }, trace: previous.trace ? summarize(previous.trace) : undefined }),
        goal,
      );
    },
  };
}

/** Parts to show for a spell: whatever it uses. */
function partsUsed(spell: string): PartId[] {
  return (["led", "pad", "buzzer", "servo", "button"] as PartId[]).filter((p) => new RegExp(`\\b${p}\\b`).test(spell));
}

const GUIDE: GuideStep[] = [
  { target: "goal", title: "Say what you want", body: "Write a goal, like “glow brighter the closer my hand gets”, or pick an example below." },
  { target: "start", title: "Press Start", body: "Use your own ESP32, or the demo chip if you don't have one. Summon writes the code and runs it there." },
  { target: "stage", title: "Help it test", body: "On your own board, it tells you when to touch the pad or press the button. On the demo chip, a simulated hand does it. When it works, you get a turn: your cursor is the hand." },
  { target: "attempts", title: "See what it learned", body: "It reads the chip back while the code runs. If a check fails, it works out why, fixes the code and tries again, up to four times." },
];

/** Ready-made goals. Each one has been run to a pass on the demo chip. */
const GOALS: { name: string; goal: string; needs?: PartId }[] = [
  { name: "Glow when near", goal: "glow brighter the closer my hand gets", needs: "pad" },
  { name: "Light on touch", goal: "light up when I touch the pad", needs: "pad" },
  { name: "Button switch", goal: "toggle the light when I press the button", needs: "button" },
  { name: "Breathe", goal: "make it breathe like it's alive" },
  { name: "Heartbeat", goal: "a heartbeat, but scared" },
  { name: "Candle", goal: "flicker like a candle" },
  { name: "Glitch", goal: "glitch like a broken light" },
  { name: "Blink", goal: "blink slowly" },
];

/** What to do right now, on your own board and on the demo chip. */
const CUES: Record<Cue, [real: string, demo: string]> = {
  away: ["Take your hand off the pad", "The demo hand is off the pad"],
  touch: ["Touch the pad and hold", "The demo hand touches the pad"],
  release: ["Let go of the button", "The demo button is up"],
  press: ["Hold the button down", "The demo button is held down"],
  watch: ["Reading the light", "Reading the light"],
};

type Target = { kind: "real" | "demo"; chip: Possession; link?: SerialLink; demo?: DemoChip };
type Run = { attempts: Attempt[]; testing?: Attempt; cue?: Cue; live: Reading[]; done?: { bound: boolean } };
const EMPTY: Run = { attempts: [], live: [] };

export function App() {
  const [boardId, setBoardId] = useState<BoardId>(() => (localStorage.getItem("possession.board") as BoardId) || "esp32-s3");
  const spec = BOARDS[boardId];
  const [runner] = useGhostRunner(spec);
  const [goal, setGoal] = useState("glow brighter the closer my hand gets");
  const [guide, setGuide] = useState(() => !guideSeen("summon"));
  const [check, setCheck] = useState(() => proposeCheck("glow brighter the closer my hand gets", BOARDS[boardId]));
  const [edited, setEdited] = useState(false);
  const [online, setOnline] = useState(false);
  const [run, setRun] = useState<Run>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [leftTab, setLeftTab] = useState<"goals" | "checks">("goals");
  const [api, setApi] = useState<BenchApi | null>(null);
  const [toast, setToast] = useState<string>();
  const [choosing, setChoosing] = useState(false);
  const [target, setTarget] = useState<Target | null>(null);
  const [keeping, setKeeping] = useState(false);
  const stop = useRef<AbortController | null>(null);
  /** While a chip is being tested, the 3D board shows what that chip reports. */
  const mirror = useRef<Reading | null>(null);

  useEffect(() => localStorage.setItem("possession.board", boardId), [boardId]);
  useEffect(() => void remote.status().then((s) => setOnline(s.online)), []);
  useEffect(() => {
    if (!edited) setCheck(proposeCheck(goal, spec));
  }, [goal, spec, edited]);
  useEffect(() => {
    stop.current?.abort();
    runner.reset(spec);
    setRun(EMPTY);
    setTarget((t) => {
      void t?.link?.disconnect().catch(() => undefined);
      return null;
    });
  }, [spec, runner]);

  const source = useMemo<BenchSource>(() => {
    const pins = partPins(spec);
    let near = 0;
    return {
      ...runner.source,
      brightness: (p) => (mirror.current && p === pins.led ? mirror.current.led : runner.source.brightness(p)),
      hand: () => (mirror.current ? (near += (mirror.current.hand / 100 - near) * 0.12) : (near = runner.source.hand())),
      held: (p) => (mirror.current && p === pins.button ? !!mirror.current.button : runner.source.held(p)),
    };
  }, [runner, spec]);

  const parsed = useMemo(() => parseCheck(check), [check]);
  const say = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast((t) => (t === m ? undefined : t)), 4200);
  };

  /** Check the goal makes sense before asking for a chip. */
  const onStart = () => {
    if (parsed.errors.length) return say(`One check can't be read: ${parsed.errors[0]}`);
    if (!online && !understood(goal)) return say("I don't know how to do that yet. Try a light that breathes, flickers, beats like a heart, or glows when you touch the pad.");
    if (!chipCanTest(parsed.lines, online ? undefined : offlineConjure(goal, { board: spec }).spell)) return say("Summon can only read the LED, touch pad and button so far, so it can't test that. Studio can make it.");
    if (target && (target.kind === "demo" || target.link?.open)) return void go(target);
    setChoosing(true);
  };

  const onChoose = async (kind: "real" | "demo") => {
    if (kind === "demo") {
      const demo = demoChip(spec);
      const t: Target = { kind, demo, chip: new Possession(demo, spec) };
      setTarget(t);
      return go(t);
    }
    setBusy(true);
    try {
      const link = new SerialLink();
      await link.connect();
      const t: Target = { kind, link, chip: new Possession(link, spec) };
      setTarget(t);
      await go(t);
    } catch (e) {
      const { name, message } = e as Error;
      if (e instanceof NoReplyError) say("Your board needs Possession's firmware first. Open Studio and press Set up board.");
      else if (name === "NotFoundError") say("No board picked. No board? Press Start and pick the demo chip.");
      else if (name === "NetworkError" || name === "InvalidStateError") say("Something else is using the board. Close Studio's tab, then try again.");
      else say(message);
      setBusy(false);
    }
  };

  const go = async (t: Target) => {
    const abort = new AbortController();
    stop.current = abort;
    setBusy(true);
    setRun(EMPTY);
    const measure: FamiliarOptions["measure"] = (spell, report) =>
      testOnChip(t.chip, spell, report, {
        signal: abort.signal,
        pace: t.kind === "demo" ? 0.6 : 1,
        onCue: (cue) => {
          t.demo?.hand(cue === "touch" ? 1 : 0);
          t.demo?.press(cue === "press");
          setRun((r) => ({ ...r, cue }));
        },
        onReading: (reading) => {
          mirror.current = reading;
          setRun((r) => ({ ...r, live: [...r.live, reading] }));
        },
      });
    try {
      for await (const ev of bindFamiliar(goal, spec, { check, measure, remote: online ? remoteFamiliar(spec, check) : undefined })) {
        if (abort.signal.aborted) break;
        if (ev.type === "testing") setRun((r) => ({ ...r, testing: ev.attempt, live: [] }));
        if (ev.type === "attempt") setRun((r) => ({ ...r, attempts: [...r.attempts, ev.attempt], testing: undefined, cue: undefined }));
        if (ev.type === "done") {
          setRun((r) => ({ ...r, done: { bound: ev.bound } }));
          const last = ev.attempts.at(-1);
          runner.reset(withPad(spec, last?.trace && calibrate(last.trace)));
          if (ev.bound && last) runner.load(last.draft.spell);
        }
      }
    } catch (e) {
      setRun((r) => ({ ...r, testing: undefined, cue: undefined }));
      if (abort.signal.aborted) await t.chip.banish().catch(() => undefined);
      else {
        say((e as Error).message);
        setTarget(null);
        await t.link?.disconnect().catch(() => undefined);
      }
    } finally {
      mirror.current = null;
      if (stop.current === abort) setBusy(false);
    }
  };

  const winner = run.done?.bound ? run.attempts.at(-1) : undefined;
  const onKeep = async () => {
    if (!winner || !target) return;
    setKeeping(true);
    const res = await target.chip.keep(winner.draft.spell, winner.report).catch(() => undefined);
    setKeeping(false);
    say(res?.ok ? "Saved to the board. It will run this whenever it has power, even with no computer." : "Couldn't save it to the board. Try again.");
  };

  /** The link opens in Studio, which is where shared programs run. */
  const onShare = async () => {
    if (!winner) return;
    const url = new URL(`${STUDIO_URL}#/studio?s=${encodeShare({ board: boardId, title: winner.draft.title, spell: winner.draft.spell, pad: winner.trace && calibrate(winner.trace) })}`, location.href).href;
    try {
      await navigator.clipboard.writeText(url);
      say("Link copied.");
    } catch {
      say(url);
    }
  };

  const pins = partPins(spec);
  const current = run.testing ?? run.attempts.at(-1);
  const shownParts = current ? partsUsed(current.draft.spell) : (["led", "pad"] as PartId[]).filter((p) => p in pins);
  const isDemo = target?.kind === "demo";
  const uses = (id: PartId) => !busy && !!winner && id in pins && new RegExp(`\\b${id}\\b`).test(winner.draft.spell);
  const hint = tryHint(uses("pad"), uses("button"));

  return (
    <div className={styles.app}>
      <TopBar
        home={`${STUDIO_URL}#/`}
        apps={[
          { href: `${STUDIO_URL}#/studio`, label: "Studio", about: "You describe it, it writes the code" },
          { href: "#", label: "Summon", about: "You set a goal, it tests until it works", active: true },
        ]}
        right={
          <>
            <BoardSelect value={boardId} onChange={setBoardId} />
            <a className="btn" href={`${STUDIO_URL}#/studio?install`} title="Install Possession's firmware on an ESP32 or ESP32-S3. Opens in Studio.">
              Set up board
            </a>
            <button type="button" className="btn" onClick={() => void onShare()} disabled={!winner} title={winner ? "Copy a link that opens this, running, on anyone's computer" : "Reach a goal first, then share what Summon made"}>
              <I.share size={16} /> Share
            </button>
            <button type="button" className="btn btn--icon" onClick={() => setGuide(true)} title="Show the guide" aria-label="Show the guide">
              ?
            </button>
          </>
        }
      />
      <main className={styles.grid}>
        <Splitter name="familiar-left" side="left" initial={346} label="Resize the left panel" />
        <Splitter name="familiar-right" side="right" initial={376} label="Resize the right panel" />
        <aside className={styles.left}>
          <h2 className={styles.h2}>What's the goal?</h2>
          <form
            className="ask"
            data-guide="goal"
            onSubmit={(e) => {
              e.preventDefault();
              if (!busy && goal.trim()) onStart();
            }}
          >
            <textarea
              value={goal}
              rows={3}
              onChange={(e) => setGoal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder="Say what you want to happen, like “glow when my hand is near”"
              aria-label="Goal"
            />
            <div className="ask__foot">
              {busy && (
                <button type="button" className="btn" onClick={() => stop.current?.abort()}>
                  Stop
                </button>
              )}
              <button type="submit" className="btn btn--primary" disabled={busy || !goal.trim()} data-guide="start">
                {busy ? "Testing…" : "Start"}
              </button>
            </div>
          </form>

          <div className="segment" role="group" aria-label="Show">
            <button type="button" aria-pressed={leftTab === "goals"} onClick={() => setLeftTab("goals")}>
              Goals
            </button>
            <button type="button" aria-pressed={leftTab === "checks"} onClick={() => setLeftTab("checks")}>
              Checks
            </button>
          </div>
          {leftTab === "goals" ? (
            <div className={styles.goals}>
              {GOALS.filter((g) => !g.needs || g.needs in pins).map((g) => (
                <button key={g.name} type="button" className="plaque" aria-pressed={goal === g.goal} title={`“${g.goal}”`} onClick={() => setGoal(g.goal)}>
                  {g.name}
                </button>
              ))}
            </div>
          ) : (
            <>
              <p className={styles.empty}>It keeps trying until the chip passes all of these.</p>
              <ul className={styles.checks}>
                {parsed.lines.map((l) => (
                  <li key={l.text}>
                    <I.check size={16} /> {describeLine(l)}
                  </li>
                ))}
                {parsed.errors.map((e) => (
                  <li key={e} className={styles.bad}>
                    <I.cross size={16} /> {e}
                  </li>
                ))}
              </ul>
              <details className={styles.edit}>
                <summary>Edit checks</summary>
                <textarea
                  className={`textarea ${styles.mono}`}
                  value={check}
                  spellCheck={false}
                  rows={4}
                  onChange={(e) => {
                    setCheck(e.target.value);
                    setEdited(true);
                  }}
                />
                {edited && (
                  <button type="button" className="btn" onClick={() => setEdited(false)}>
                    Use the suggested checks
                  </button>
                )}
              </details>
            </>
          )}
        </aside>

        <section className={styles.stage} data-guide="stage">
          <Bench spec={spec} source={source} parts={shownParts} onReady={setApi} onHand={runner.setHand} showHand={"pad" in pins} possessed={!!run.testing && !isDemo} />
          {!busy && !run.done && (
            <div className={styles.status}>
              <strong>Press Start, then watch</strong>
              <span>Summon writes the code and tests it on a chip. Then you get a turn.</span>
            </div>
          )}
          {hint && (
            <div className={styles.status} role="status">
              <strong>Your turn</strong>
              <span>{hint}</span>
            </div>
          )}
          {run.testing && run.cue && (
            <div className={styles.status} role="status">
              <strong>{CUES[run.cue][isDemo ? 1 : 0]}</strong>
              {isDemo && <span>Summon is testing it by itself</span>}
              {!isDemo && run.cue === "touch" && pins.pad !== undefined && <span>It's the wire on {pinName(spec, pins.pad)}</span>}
            </div>
          )}
          {run.testing && <Readings live={run.live} button={/\bbutton\b/.test(run.testing.draft.spell)} pad={/\bpad\b/.test(run.testing.draft.spell)} />}
          <div className={styles.toolbar}>
            <Toolbar api={api}>{hint && <TryButtons runner={runner} pad={uses("pad")} button={uses("button") ? pins.button : undefined} />}</Toolbar>
          </div>
        </section>

        <aside className={styles.right} data-guide="attempts">
          <h2 className={styles.h2}>Attempts</h2>
          {!run.attempts.length && !run.testing && <p className={styles.empty}>Press Start. Each attempt shows up here, with what the chip did and what Summon learned.</p>}
          {run.done && (
            <div className={run.done.bound ? styles.win : styles.lose}>
              <strong>{run.done.bound ? "It works" : "It couldn't get there"}</strong>
              <p>
                {!run.done.bound
                  ? "Try again, or try a different goal."
                  : isDemo
                    ? "It passed every check on the demo chip, which is simulated."
                    : `It passed every check on your ${spec.short}, and it's still running there.`}
              </p>
              {run.done.bound &&
                (isDemo ? (
                  spec.firmware.status === "possessable" && (
                    <button type="button" className="btn btn--primary" onClick={() => void onChoose("real")} disabled={!SerialLink.supported()} title={SerialLink.supported() ? "Test it again on an ESP32 plugged in by USB" : "Needs Chrome or Edge on a computer"}>
                      Test it on my board
                    </button>
                  )
                ) : (
                  <button type="button" className="btn btn--primary" onClick={() => void onKeep()} disabled={keeping} title="Save it to the board, so it runs whenever the board has power, with no computer">
                    {keeping ? "Saving…" : "Keep on board"}
                  </button>
                ))}
            </div>
          )}
          {[...run.attempts, ...(run.testing ? [run.testing] : [])].map((a) => {
            const testing = a === run.testing;
            const pass = !!a.verdict?.pass;
            return (
              <article key={a.n} className={styles.attempt}>
                <div className={styles.aTop}>
                  <strong>Attempt {a.n}</strong>
                  <span className={testing ? styles.badge : pass ? styles.badgeOk : styles.badgeBad}>{testing ? "Testing…" : !a.report.ok ? "Blocked" : pass ? "Worked" : "Missed"}</span>
                </div>
                {!testing && (
                  <ul className={styles.results}>
                    {!a.report.ok && (
                      <li className={styles.bad}>
                        <I.cross size={15} /> {a.report.reasons[0]}
                      </li>
                    )}
                    {a.verdict?.lines.map((l, k) => {
                      const line = parsed.lines[k];
                      return (
                        <li key={l.text} className={l.pass ? styles.good : styles.bad}>
                          {l.pass ? <I.check size={15} /> : <I.cross size={15} />} {line ? describeLine(line) : l.text}
                        </li>
                      );
                    })}
                  </ul>
                )}
                {a.lesson && !pass && <p className={styles.lesson}>{a.lesson}</p>}
                <details className={styles.code}>
                  <summary>Show code</summary>
                  <CodeWindow value={a.draft.spell} readOnly minRows={3} label={`Attempt ${a.n} code`} />
                </details>
              </article>
            );
          })}
        </aside>
      </main>
      <ChooseChip
        open={choosing}
        onClose={() => setChoosing(false)}
        onChoose={(which) => void onChoose(which)}
        title="Test it on a chip"
        board={spec}
        real={`An ESP32 plugged in by USB.${"pad" in pins ? ` To test touch, put a wire on ${pinName(spec, pins.pad)}.` : ""}`}
        demo="No board? A simulated chip runs the same code, with a simulated hand. Its touch pad is set up to read differently than expected, so you can watch Summon learn it."
      />
      <Guide id="summon" steps={GUIDE} open={guide} onClose={() => setGuide(false)} />
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}

/** What the chip is reporting, as it arrives. */
function Readings({ live, pad, button }: { live: Reading[]; pad: boolean; button: boolean }) {
  const now = live.at(-1);
  if (!now) return null;
  const recent = live.slice(-120);
  const pads = recent.map((r) => r.pad);
  const low = Math.min(...pads);
  return (
    <div className={styles.chart}>
      <Sparkline series={[...(pad ? [pads.map((p) => p - low)] : []), recent.map((r) => r.led)]} max={[...(pad ? [Math.max(1, ...pads) - low || 1] : []), 255]} colors={[...(pad ? ["#7fd8d0"] : []), "#ea6b7e"]} />
      <div className={styles.legend}>
        {pad && (
          <span>
            <i style={{ background: "#7fd8d0" }} /> Touch pad {now.pad.toLocaleString("en")}
          </span>
        )}
        <span>
          <i style={{ background: "#ea6b7e" }} /> Light {now.led}
        </span>
        {button && <span>Button {now.button ? "down" : "up"}</span>}
      </div>
    </div>
  );
}
