// Summon (folder apps/familiar): give it a goal. It writes a program, tries it in the simulator with a hand moving
// toward the touch pad, measures what happened, and keeps improving until the checks pass.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BOARDS,
  Possession,
  SerialLink,
  bindFamiliar,
  describeLine,
  detectIntent,
  httpSpirit,
  parseCheck,
  partPins,
  proposeCheck,
  standardScript,
  suggestions,
  type Attempt,
  type BoardId,
  type BoardSpec,
  type FamiliarOptions,
  type PartId,
  type SpellDraft,
  type Trace,
} from "@possession/core";
import { Bench, BoardSelect, CodeWindow, Guide, guideSeen, I, Sparkline, Splitter, Toolbar, TopBar, useGhostRunner, type BenchApi, type GuideStep } from "@possession/ui";
import styles from "./Familiar.module.css";

const STUDIO_URL: string = import.meta.env.VITE_STUDIO_URL ?? (import.meta.env.DEV ? "http://localhost:5173/" : "/");
const remote = httpSpirit();
const SAMPLE_MS = 5000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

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
  { target: "start", title: "Press Start", body: "Summon writes the code and tests it. If a check fails, it works out why, rewrites the code and tries again, up to four times." },
  { target: "stage", title: "Watch the test", body: "A hand moves toward the touch pad the same way every time, and the light is measured, so every attempt gets a fair test." },
  { target: "attempts", title: "See what it learned", body: "Each attempt lists which checks passed and what it changed. When one works, you can upload it to your board." },
];

type Run = { attempts: Attempt[]; shown: number; playing?: number; progress: number; done?: { bound: boolean } };

export function App() {
  const [boardId, setBoardId] = useState<BoardId>(() => (localStorage.getItem("possession.board") as BoardId) || "esp32-s3");
  const spec = BOARDS[boardId];
  const [runner] = useGhostRunner(spec);
  const [goal, setGoal] = useState("glow brighter the closer my hand gets");
  const [guide, setGuide] = useState(() => !guideSeen("summon"));
  const [check, setCheck] = useState(() => proposeCheck("glow brighter the closer my hand gets", BOARDS[boardId]));
  const [edited, setEdited] = useState(false);
  const [watch, setWatch] = useState(true);
  const [online, setOnline] = useState(false);
  const [run, setRun] = useState<Run>({ attempts: [], shown: 0, progress: 0 });
  const [busy, setBusy] = useState(false);
  const [api, setApi] = useState<BenchApi | null>(null);
  const [toast, setToast] = useState<string>();
  const [link, setLink] = useState<"none" | "busy" | "live">("none");
  const cancel = useRef(0);
  const linkRef = useRef<SerialLink | null>(null);

  useEffect(() => localStorage.setItem("possession.board", boardId), [boardId]);
  useEffect(() => void remote.status().then((s) => setOnline(s.online)), []);
  useEffect(() => {
    if (!edited) setCheck(proposeCheck(goal, spec));
  }, [goal, spec, edited]);
  useEffect(() => {
    cancel.current++;
    runner.reset(spec, standardScript(spec, SAMPLE_MS));
    setRun({ attempts: [], shown: 0, progress: 0 });
    setBusy(false);
  }, [spec, runner]);

  const parsed = useMemo(() => parseCheck(check), [check]);
  const say = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast((t) => (t === m ? undefined : t)), 4200);
  };

  const onStart = useCallback(async () => {
    if (parsed.errors.length) return say(`One check can't be read: ${parsed.errors[0]}`);
    const token = ++cancel.current;
    setBusy(true);
    setRun({ attempts: [], shown: 0, progress: 0 });
    const attempts: Attempt[] = [];
    let bound = false;
    try {
      for await (const ev of bindFamiliar(goal, spec, { check, naive: true, sampleMs: SAMPLE_MS, remote: online ? remoteFamiliar(spec, check) : undefined })) {
        if (ev.type === "attempt") attempts.push(ev.attempt);
        if (ev.type === "done") bound = ev.bound;
      }
    } catch (e) {
      say((e as Error).message);
      setBusy(false);
      return;
    }
    for (let i = 0; i < attempts.length; i++) {
      if (cancel.current !== token) return;
      const a = attempts[i];
      setRun({ attempts, shown: i, playing: i, progress: 0 });
      runner.reset(spec, standardScript(spec, SAMPLE_MS));
      if (a.report.ok) runner.load(a.draft.spell);
      if (watch && a.report.ok) {
        const t0 = performance.now();
        while (performance.now() - t0 < SAMPLE_MS) {
          if (cancel.current !== token) return;
          setRun({ attempts, shown: i, playing: i, progress: (performance.now() - t0) / SAMPLE_MS });
          await sleep(60);
        }
      } else await sleep(watch ? 600 : 100);
      setRun({ attempts, shown: i + 1, playing: i, progress: 1 });
      if (watch) await sleep(700);
    }
    setRun({ attempts, shown: attempts.length, playing: attempts.length - 1, progress: 1, done: { bound } });
    setBusy(false);
  }, [parsed, goal, spec, check, online, runner, watch]);

  const onSkip = () => {
    cancel.current++;
    setRun((r) => ({ ...r, shown: r.attempts.length, progress: 1, done: { bound: !!r.attempts.at(-1)?.verdict?.pass } }));
    setBusy(false);
  };

  const winner = run.done?.bound ? run.attempts.at(-1) : undefined;
  const onUpload = async () => {
    if (!winner) return;
    if (spec.firmware.status !== "possessable") return say(`You can't send to the ${spec.short} yet.`);
    if (!SerialLink.supported()) return say("Uploading needs Chrome or Edge on a computer.");
    try {
      setLink("busy");
      if (!linkRef.current?.open) {
        linkRef.current = new SerialLink();
        await linkRef.current.connect();
      }
      const res = await new Possession(linkRef.current, spec).cast(winner.draft.spell, winner.report);
      setLink(res.ok ? "live" : "none");
      say(res.ok ? "Running on your board. Bring your hand to the pad." : `The board didn't accept it: ${res.lines[res.failedAt ?? 0]?.result.error}`);
    } catch (e) {
      setLink("none");
      say((e as Error).message);
    }
  };

  const playing = run.playing !== undefined ? run.attempts[run.playing] : undefined;
  const shownParts = playing ? partsUsed(playing.draft.spell) : (["led", "pad"] as PartId[]).filter((p) => p in partPins(spec));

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
            <button type="button" className="btn btn--icon" onClick={() => setGuide(true)} title="Show the guide" aria-label="Show the guide">
              ?
            </button>
          </>
        }
      />
      <main className={styles.grid}>
        <Splitter name="familiar-left" side="left" initial={330} label="Resize the left panel" />
        <Splitter name="familiar-right" side="right" initial={360} label="Resize the right panel" />
        <aside className={styles.left}>
          <h2 className={styles.h2}>What's the goal?</h2>
          <p className={styles.intro}>Summon writes the code, tests it on the practice board by reading its sensors, and rewrites it until the goal is met. You just watch the attempts on the right.</p>
          <textarea className="textarea" value={goal} onChange={(e) => setGoal(e.target.value)} rows={3} aria-label="Goal" data-guide="goal" />
          <div className={styles.actions}>
            <button type="button" className="btn btn--primary btn--lg" onClick={() => void onStart()} disabled={busy || !goal.trim()} data-guide="start">
              <I.play size={18} /> {busy ? "Working…" : "Start"}
            </button>
            {busy && (
              <button type="button" className="btn btn--lg" onClick={onSkip}>
                Skip to the end
              </button>
            )}
          </div>

          <p className={styles.or}>Or try one</p>
          <div className={styles.examples}>
            {suggestions(spec)
              .filter((s) => !/stop|possessed|SOS/.test(s))
              .slice(0, 4)
              .map((s) => (
                <button key={s} type="button" className={styles.example} onClick={() => setGoal(s)}>
                  {s}
                </button>
              ))}
          </div>

          <details className={styles.more}>
            <summary>
              How it knows it worked <span className={styles.count}>{parsed.lines.length} checks</span>
            </summary>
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
            <label className={styles.toggle}>
              <input type="checkbox" checked={watch} onChange={(e) => setWatch(e.target.checked)} />
              Show each attempt as it happens
            </label>
          </details>
        </aside>

        <section className={styles.stage} data-guide="stage">
          <Bench spec={spec} source={runner.source} parts={shownParts} onReady={setApi} showHand={"pad" in partPins(spec)} possessed={link === "live"} />
          <div className={styles.status}>
            {playing ? `Attempt ${playing.n} of ${run.attempts.length}${run.done ? (run.done.bound ? ": it works" : ": didn't work") : ": testing"}` : "A hand moves toward the pad the same way each time, so every attempt gets a fair test."}
          </div>
          {playing?.trace && (
            <div className={styles.chart}>
              <Sparkline
                series={[playing.trace.series.hand.slice(0, Math.ceil(run.progress * playing.trace.series.hand.length)), playing.trace.series.led.slice(0, Math.ceil(run.progress * playing.trace.series.led.length))]}
                max={[100, 255]}
                colors={["#7fd8d0", "#ea6b7e"]}
              />
              <div className={styles.legend}>
                <span>
                  <i style={{ background: "#7fd8d0" }} /> How close the hand is
                </span>
                <span>
                  <i style={{ background: "#ea6b7e" }} /> How bright the light is
                </span>
              </div>
            </div>
          )}
          <div className={styles.toolbar}>
            <Toolbar api={api} />
          </div>
        </section>

        <aside className={styles.right} data-guide="attempts">
          <h2 className={styles.h2}>Attempts</h2>
          {run.attempts.length === 0 && <p className={styles.empty}>Press Start. Each attempt shows up here, with what happened and what it learned.</p>}
          {run.done && (
            <div className={run.done.bound ? styles.win : styles.lose}>
              <strong>{run.done.bound ? `It works (attempt ${run.attempts.length})` : "It couldn't get there"}</strong>
              <p>{run.done.bound ? "Every check passed on the practice board." : "Try a different goal or edit the checks."}</p>
              {run.done.bound && (
                <button type="button" className="btn btn--primary" onClick={() => void onUpload()} disabled={link === "busy"}>
                  <I.upload size={16} /> {link === "live" ? "Running on your board" : "Upload to board"}
                </button>
              )}
            </div>
          )}
          {run.attempts
            .slice(0, Math.max(run.shown, run.playing !== undefined ? run.playing + 1 : 0))
            .map((a, i) => {
              const revealed = i < run.shown;
              const pass = !!a.verdict?.pass;
              return (
                <article key={a.n} className={styles.attempt}>
                  <div className={styles.aTop}>
                    <strong>Attempt {a.n}</strong>
                    <span className={!revealed ? styles.badge : pass ? styles.badgeOk : styles.badgeBad}>{!revealed ? "Testing…" : !a.report.ok ? "Blocked" : pass ? "Worked" : "Missed"}</span>
                  </div>
                  {revealed && (
                    <>
                      {a.trace && <Sparkline series={[a.trace.series.hand, a.trace.series.led]} max={[100, 255]} colors={["#7fd8d0", "#ea6b7e"]} height={40} />}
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
                      {a.lesson && !pass && (
                        <p className={styles.lesson}>
                          <strong>What it learned:</strong> {a.lesson}
                        </p>
                      )}
                      <details className={styles.code}>
                        <summary>Show code</summary>
                        <CodeWindow value={a.draft.spell} readOnly minRows={3} label={`Attempt ${a.n} code`} />
                      </details>
                    </>
                  )}
                </article>
              );
            })}
        </aside>
      </main>
      <Guide id="summon" steps={GUIDE} open={guide} onClose={() => setGuide(false)} />
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
