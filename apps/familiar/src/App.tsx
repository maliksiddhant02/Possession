// Summon (folder apps/familiar): give it a goal. It writes a program, runs it on a chip (yours, or a
// simulated one), measures what the chip reports, and keeps fixing the code until the checks pass.

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BOARDS,
  NoReplyError,
  Possession,
  SerialLink,
  bindFamiliar,
  RESTING,
  SpiritReply,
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
  type CheckLine,
  type Cue,
  type DemoChip,
  type FamiliarOptions,
  type PartId,
  type Reading,
  type SpellDraft,
  type Trace,
} from "@possession/core";
import { Bench, BoardSelect, ChooseChip, Guide, guideSeen, I, Sparkline, Splitter, Toolbar, ToolButton, TopBar, tryHint, TryButtons, useBuzzerSound, useGhostRunner, type BenchApi, type BenchSource, type GuideStep } from "@possession/ui";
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
  { target: "attempts", title: "See what it learned", body: "First, how it will know it worked. Then it reads the chip back while the code runs. If a check fails, it works out why, fixes the code and tries again, up to four times." },
];

/** Ready-made goals. Each one has been run to a pass on the demo chip. */
const GOALS: { name: string; goal: string; needs?: PartId }[] = [
  { name: "Glow when near", goal: "glow brighter the closer my hand gets", needs: "pad" },
  { name: "Light on touch", goal: "light up when I touch the pad", needs: "pad" },
  { name: "Alarm on touch", goal: "scream when I touch the pad", needs: "pad" },
  { name: "Button switch", goal: "toggle the light when I press the button", needs: "button" },
  { name: "Breathe", goal: "make it breathe like it's alive" },
  { name: "Heartbeat", goal: "a heartbeat, but scared" },
  { name: "Candle", goal: "flicker like a candle" },
  { name: "Glitch", goal: "glitch like a broken light" },
  { name: "Blink", goal: "blink slowly" },
  { name: "Siren", goal: "wail like a siren", needs: "buzzer" },
  { name: "Wave", goal: "wave the servo", needs: "servo" },
];

/** What to do right now, on your own board and on the demo chip. */
const CUES: Record<Cue, [real: string, demo: string]> = {
  away: ["Take your hand off the pad", "The demo hand is off the pad"],
  touch: ["Touch the pad and hold", "The demo hand touches the pad"],
  release: ["Let go of the button", "The demo button is up"],
  press: ["Hold the button down", "The demo button is held down"],
  watch: ["Reading the chip", "Reading the chip"],
};

const NTH = ["First", "Second", "Third", "Fourth"];

type Target = { kind: "real" | "demo"; chip: Possession; link?: SerialLink; demo?: DemoChip };
type Run = { goal?: string; attempts: Attempt[]; testing?: Attempt; cue?: Cue; live: Reading[]; done?: { bound: boolean } };
const EMPTY: Run = { attempts: [], live: [] };

export function App() {
  const [boardId, setBoardId] = useState<BoardId>(() => (localStorage.getItem("possession.board") as BoardId) || "esp32-s3");
  const spec = BOARDS[boardId];
  const [runner] = useGhostRunner(spec);
  const [goal, setGoal] = useState("glow brighter the closer my hand gets");
  const [guide, setGuide] = useState(() => !guideSeen("summon"));
  const [check, setCheck] = useState(() => proposeCheck("glow brighter the closer my hand gets", BOARDS[boardId]));
  const [online, setOnline] = useState(false);
  const [run, setRun] = useState<Run>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [sound, setSound] = useState(true);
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
  useEffect(() => setCheck(proposeCheck(goal, spec)), [goal, spec]);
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
      freq: (p) => (mirror.current && p === pins.buzzer ? mirror.current.buzzer : runner.source.freq(p)),
      angle: (p) => (mirror.current && p === pins.servo ? mirror.current.servo : runner.source.angle(p)),
      held: (p) => (mirror.current && p === pins.button ? !!mirror.current.button : runner.source.held(p)),
    };
  }, [runner, spec]);

  const parsed = useMemo(() => parseCheck(check), [check]);
  const say = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast((t) => (t === m ? undefined : t)), Math.max(4200, m.length * 60));
  };

  /** Check the goal makes sense before asking for a chip. */
  const onStart = () => {
    if (!online && !understood(goal)) return say("I don't know how to do that yet. Try a light that breathes, flickers, beats like a heart, or glows when you touch the pad.");
    if (!chipCanTest(parsed.lines, online ? undefined : offlineConjure(goal, { board: spec }).spell)) return say("Summon can't read that back from a chip, so it can't test it. Studio can make it.");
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
    setRun({ ...EMPTY, goal });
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
        if (ev.type === "resting") say(RESTING);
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
      else if (e instanceof SpiritReply) say(e.message);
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
  const url = winner && new URL(`${STUDIO_URL}#/studio?s=${encodeShare({ board: boardId, title: winner.draft.title, spell: winner.draft.spell, pad: winner.trace && calibrate(winner.trace) })}`, location.href).href;
  const onShare = async () => {
    if (!url) return;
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
  /** The result, while the goal is still the one it was for. */
  const done = run.goal === goal ? run.done : undefined;
  const tries = [...run.attempts, ...(run.testing ? [run.testing] : [])];
  useBuzzerSound(source, pins.buzzer, sound && shownParts.includes("buzzer"));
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

          <div className={styles.goals}>
            {GOALS.filter((g) => !g.needs || g.needs in pins).map((g) => (
              <button key={g.name} type="button" className="plaque" aria-pressed={goal === g.goal} title={`“${g.goal}”`} onClick={() => setGoal(g.goal)}>
                {g.name}
              </button>
            ))}
          </div>
        </aside>

        <section className={styles.stage} data-guide="stage">
          <Bench spec={spec} source={source} parts={shownParts} onReady={setApi} onHand={runner.setHand} showHand={"pad" in pins} possessed={!!run.testing && !isDemo} />
          {!busy && !done && (
            <div className={styles.status}>
              <strong>Press Start, then watch</strong>
              <span>Summon writes the code and tests it on a chip. Then you get a turn.</span>
            </div>
          )}
          {hint && done && (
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
          {run.testing && <Readings live={run.live} spell={run.testing.draft.spell} />}
          <div className={styles.toolbar}>
            <Toolbar api={api}>
              {hint && <TryButtons runner={runner} pad={uses("pad")} button={uses("button") ? pins.button : undefined} />}
              {shownParts.includes("buzzer") && <ToolButton label={sound ? "Sound on" : "Sound off"} onClick={() => setSound((s) => !s)} icon={<I.buzzer size={18} />} />}
            </Toolbar>
          </div>
        </section>

        <aside className={styles.right} data-guide="attempts">
          {!done && (
            <>
              <h2 className={styles.h2}>It works when</h2>
              <ul className={styles.checks}>
                {parsed.lines.map((l, i) => (
                  <Check key={i} line={l} locked={busy} onChange={(text) => setCheck(parsed.lines.map((x, k) => (k === i ? text : x.text)).join("\n"))} />
                ))}
              </ul>
            </>
          )}
          {done && (
            <div className={done.bound ? styles.win : styles.lose}>
              <strong>{done.bound ? "It works" : "It couldn't get there"}</strong>
              <p>{!done.bound ? "Try again, or try a different goal." : isDemo ? "That was the demo chip, which is simulated." : `It's still running on your ${spec.short}.`}</p>
              {url && (
                <div className={styles.next}>
                  {!isDemo ? (
                    <button type="button" className="btn btn--primary" onClick={() => void onKeep()} disabled={keeping} title="Save it to the board, so it runs whenever the board has power, with no computer">
                      {keeping ? "Saving…" : "Keep on board"}
                    </button>
                  ) : (
                    spec.firmware.status === "possessable" && (
                      <button type="button" className="btn btn--primary" onClick={() => void onChoose("real")} disabled={!SerialLink.supported()} title={SerialLink.supported() ? "Test it again on an ESP32 plugged in by USB" : "Needs Chrome or Edge on a computer"}>
                        Test it on my board
                      </button>
                    )
                  )}
                  <a href={url} title="Opens this in Studio, where you can add more behaviours to it">
                    Add to it in Studio
                  </a>
                </div>
              )}
            </div>
          )}
          {(busy || done) && tries.map((a, i) => {
            const pass = !!a.verdict?.pass;
            const next = tries[i + 1];
            return (
              <article key={a.n} className={styles.try}>
                <h3>
                  {NTH[i]} try{" "}
                  {a === run.testing ? <em>is running</em> : <span className={pass ? styles.good : styles.bad}>{!a.report.ok ? "was blocked" : pass ? "worked" : "missed"}</span>}
                </h3>
                {a !== run.testing &&
                  a.verdict?.lines.map((l) => !l.pass && <s key={l.text}>{describeLine(parseCheck(l.text).lines[0])}</s>)}
                {a !== run.testing && !a.report.ok && <p>{a.report.reasons[0]}</p>}
                {a.lesson && !pass && <p>{a.lesson}</p>}
                {next && <Change from={a.draft.spell} to={next.draft.spell} />}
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
        demo={`No board? A simulated chip runs the same code${"pad" in pins ? ", with a simulated hand. Its touch pad reads differently than expected, so you can watch Summon learn it" : ""}.`}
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

/** The lines of code that changed between two tries, with the old parts struck out. */
function Change({ from, to }: { from: string; to: string }) {
  const code = (s: string) => s.split("\n").map((l) => l.replace(/\( .*?\) | ;$/g, "").trim()).filter((l) => l && !l.startsWith("\\"));
  const old = code(from);
  const rows = code(to).filter((l, i) => l !== old[i]);
  if (!rows.length || old.length !== code(to).length) return null;
  return (
    <pre className={styles.change}>
      {rows.map((line) => {
        const was = old[code(to).indexOf(line)].split(" ");
        return (
          <code key={line}>
            {line.split(" ").map((w, k) => (
              <span key={k}>
                {w !== was[k] && <del>{was[k]}</del>}
                {w !== was[k] ? <ins>{w}</ins> : w}{" "}
              </span>
            ))}
          </code>
        );
      })}
    </pre>
  );
}

/** A check as a sentence. Its numbers can be changed in place. */
function Check({ line, locked, onChange }: { line: CheckLine; locked: boolean; onChange: (text: string) => void }) {
  const sentence = describeLine(line);
  return (
    <li>
      {sentence.split(/(\d+)/).map((bit, i) =>
        i % 2 === 0 || line.kind === "when" ? (
          bit
        ) : (
          <input
            key={i}
            type="text"
            inputMode="numeric"
            readOnly={locked}
            aria-label={sentence}
            value={bit}
            style={{ width: `${bit.length + 0.6}ch` }}
            onChange={(e) => {
              let n = 0;
              const to = e.target.value.replace(/\D/g, "").slice(0, 5) || "0";
              onChange(line.text.replace(/\d+/g, (old) => (n++ === (i - 1) / 2 ? String(Number(to)) : old)));
            }}
          />
        ),
      )}
    </li>
  );
}

/** Colour and full scale for each thing a chip reports. */
const TRACKS = [
  { id: "pad", name: "Touch pad", colour: "#7fd8d0" },
  { id: "led", name: "Light", colour: "#ea6b7e", max: 255 },
  { id: "buzzer", name: "Buzzer", colour: "#7aa8ff", max: 1500, unit: " Hz" },
  { id: "servo", name: "Servo", colour: "#f2c879", max: 180, unit: "°" },
] as const;

/** What the chip is reporting, as it arrives. */
function Readings({ live, spell }: { live: Reading[]; spell: string }) {
  const now = live.at(-1);
  if (!now) return null;
  const recent = live.slice(-120);
  const uses = (id: string) => new RegExp(`\\b${id}\\b`).test(spell);
  const shown = TRACKS.filter((t) => uses(t.id));
  const low = Math.min(...recent.map((r) => r.pad));
  return (
    <div className={styles.chart}>
      <Sparkline
        series={shown.map((t) => recent.map((r) => (t.id === "pad" ? r.pad - low : r[t.id])))}
        max={shown.map((t) => ("max" in t ? t.max : Math.max(1, ...recent.map((r) => r.pad - low))))}
        colors={shown.map((t) => t.colour)}
      />
      <div className={styles.legend}>
        {shown.map((t) => (
          <span key={t.id}>
            <i style={{ background: t.colour }} /> {t.name} {now[t.id].toLocaleString("en")}
            {"unit" in t && t.unit}
          </span>
        ))}
        {uses("button") && <span>Button {now.button ? "down" : "up"}</span>}
      </div>
    </div>
  );
}
