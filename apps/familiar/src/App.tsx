// Familiar: give a goal, not instructions. The agent writes a spell, the Ward checks it, the ghost
// board runs it with a hand drifting to the pad, a deterministic check reads the trace, and the
// agent revises from what the trace showed. Each attempt is replayed on the bench so you can watch.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BOARDS,
  Possession,
  SerialLink,
  bindFamiliar,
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
  type SpellDraft,
  type Trace,
} from "@possession/core";
import { Bench, BoardPicker, CodeWindow, Icon, Sparkline, TopBar, useGhostRunner } from "@possession/ui";
import styles from "./Familiar.module.css";

const STUDIO_URL: string = import.meta.env.VITE_STUDIO_URL ?? (import.meta.env.DEV ? "http://localhost:5173/" : "/");
const remote = httpSpirit();
const SAMPLE_MS = 5000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function summarize(t: Trace): string {
  const s = t.series;
  const near = s.hand.map((h, i) => (h > 85 ? i : -1)).filter((i) => i >= 0);
  const avg = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length));
  return [
    `hand ${Math.min(...s.hand)}→${Math.max(...s.hand)}`,
    `pad ${Math.min(...s.pad)}..${Math.max(...s.pad)}`,
    `led ${Math.min(...s.led)}..${Math.max(...s.led)}`,
    near.length ? `led while hand>85 averaged ${avg(near.map((i) => s.led[i]))}` : "",
  ]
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

type Run = { attempts: Attempt[]; shown: number; playing?: number; progress: number; done?: { bound: boolean; summary: string } };

export function App() {
  const [boardId, setBoardId] = useState<BoardId>(() => (localStorage.getItem("possession.board") as BoardId) || "esp32-s3");
  const spec = BOARDS[boardId];
  const [runner] = useGhostRunner(spec);
  const [goal, setGoal] = useState("glow brighter the closer my hand gets");
  const [check, setCheck] = useState(() => proposeCheck("glow brighter the closer my hand gets", BOARDS[boardId]));
  const [checkTouched, setCheckTouched] = useState(false);
  const [naive, setNaive] = useState(true);
  const [watch, setWatch] = useState(true);
  const [spirit, setSpirit] = useState<{ online: boolean; model?: string; use: "offline" | "online" }>({ online: false, use: "offline" });
  const [run, setRun] = useState<Run>({ attempts: [], shown: 0, progress: 0 });
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string>();
  const [link, setLink] = useState<"none" | "busy" | "possessed">("none");
  const cancel = useRef(0);
  const linkRef = useRef<SerialLink | null>(null);

  useEffect(() => {
    localStorage.setItem("possession.board", boardId);
  }, [boardId]);
  useEffect(() => {
    void remote.status().then((s) => setSpirit({ ...s, use: s.online ? "online" : "offline" }));
  }, []);
  // Keep the proposed check in step with the goal until the person edits it.
  useEffect(() => {
    if (!checkTouched) setCheck(proposeCheck(goal, spec));
  }, [goal, spec, checkTouched]);
  useEffect(() => {
    runner.reset(spec, standardScript(spec, SAMPLE_MS));
    setRun({ attempts: [], shown: 0, progress: 0 });
  }, [spec, runner]);

  const parsed = useMemo(() => parseCheck(check), [check]);
  const say = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast((t) => (t === m ? undefined : t)), 4200);
  };

  const onBind = useCallback(async () => {
    if (parsed.errors.length) return say(`Fix the check first: ${parsed.errors[0]}`);
    const token = ++cancel.current;
    setBusy(true);
    setRun({ attempts: [], shown: 0, progress: 0 });
    const attempts: Attempt[] = [];
    let done: Run["done"];
    try {
      const opts: FamiliarOptions = { check, naive, sampleMs: SAMPLE_MS, remote: spirit.use === "online" ? remoteFamiliar(spec, check) : undefined };
      for await (const ev of bindFamiliar(goal, spec, opts)) {
        if (ev.type === "attempt") attempts.push(ev.attempt);
        if (ev.type === "done") done = { bound: ev.bound, summary: ev.summary };
      }
    } catch (e) {
      say((e as Error).message);
      setBusy(false);
      return;
    }
    // Replay each attempt on the bench, in real time if watching.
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
      } else {
        await sleep(watch ? 700 : 120);
      }
      setRun({ attempts, shown: i + 1, playing: i, progress: 1 });
      if (watch) await sleep(900);
    }
    setRun({ attempts, shown: attempts.length, playing: attempts.length - 1, progress: 1, done });
    setBusy(false);
  }, [parsed, check, naive, spirit.use, spec, goal, runner, watch]);

  const onSkip = () => {
    cancel.current++;
    setRun((r) => ({ ...r, shown: r.attempts.length, progress: 1, done: r.done ?? { bound: !!r.attempts.at(-1)?.verdict?.pass, summary: "" } }));
    setBusy(false);
  };

  const bound = run.done?.bound ? run.attempts.at(-1) : undefined;

  const onPossess = async () => {
    if (!bound) return;
    if (spec.firmware.status !== "possessable") return say(`The ${spec.short} is ghost-only for now.`);
    if (!SerialLink.supported()) return say("Possessing a real board needs WebSerial (desktop Chrome or Edge).");
    try {
      setLink("busy");
      if (!linkRef.current?.open) {
        linkRef.current = new SerialLink();
        await linkRef.current.connect();
      }
      const res = await new Possession(linkRef.current, spec).cast(bound.draft.spell, bound.report);
      setLink(res.ok ? "possessed" : "none");
      say(res.ok ? "Bound to the real chip. Bring your hand to the pad." : `The chip refused a line: ${res.lines[res.failedAt ?? 0]?.result.error}`);
    } catch (e) {
      setLink("none");
      say((e as Error).message);
    }
  };

  const playing = run.playing !== undefined ? run.attempts[run.playing] : undefined;
  const parts = partPins(spec);

  return (
    <div className={styles.app}>
      <TopBar
        sub="Familiar"
        links={[
          { href: STUDIO_URL, label: "How it works" },
          { href: `${STUDIO_URL}#/studio`, label: "Studio" },
          { href: "#", label: "Familiar", active: true },
        ]}
        right={
          <>
            <button
              type="button"
              className={`tag ${spirit.use === "online" ? "tag--ember" : "tag--ghost"}`}
              style={{ cursor: spirit.online ? "pointer" : "default", background: "transparent" }}
              onClick={() => spirit.online && setSpirit((s) => ({ ...s, use: s.use === "online" ? "offline" : "online" }))}
            >
              <span className="tag__dot" /> {spirit.use === "online" ? `online spirit · ${spirit.model}` : "offline spirit"}
            </button>
            <BoardPicker value={boardId} onChange={setBoardId} />
          </>
        }
      />
      <main className={styles.grid}>
        <section className={`${styles.left} panel`}>
          <div className={styles.block}>
            <div className="label">01 · The goal</div>
            <textarea className={styles.goal} value={goal} onChange={(e) => setGoal(e.target.value)} rows={2} aria-label="Goal" />
            <div className="chips">
              {suggestions(spec)
                .filter((s) => !/stop|possessed/.test(s))
                .slice(0, 5)
                .map((s) => (
                  <button key={s} type="button" className="chip-suggest" onClick={() => setGoal(s)}>
                    {s}
                  </button>
                ))}
            </div>
          </div>
          <div className={`${styles.block} ${styles.grow}`}>
            <div className={styles.row}>
              <div className="label">02 · How we'll know</div>
              {checkTouched && (
                <button type="button" className="btn btn--sm btn--quiet" onClick={() => setCheckTouched(false)}>
                  reset
                </button>
              )}
            </div>
            <p className={styles.hint}>
              Deterministic checks over a 5-second trace: a hand drifts in to the pad and away, the button is pressed twice. No model decides if the goal was met.
            </p>
            <textarea
              className={styles.check}
              value={check}
              spellCheck={false}
              onChange={(e) => {
                setCheck(e.target.value);
                setCheckTouched(true);
              }}
              rows={Math.max(4, check.split("\n").length + 1)}
              aria-label="Checks"
            />
            <div className={styles.parse}>
              {parsed.errors.length ? (
                parsed.errors.map((e) => (
                  <span key={e} className={styles.bad}>
                    ✕ {e}
                  </span>
                ))
              ) : (
                <span className={styles.ok}>✓ {parsed.lines.length} check{parsed.lines.length === 1 ? "" : "s"} understood</span>
              )}
            </div>
            <details className={styles.grammar}>
              <summary>Check grammar</summary>
              <pre>{`expect led tracks hand            follows it (rank corr ≥ 0.8)
expect led tracks -pad            moves against it
when hand > 85 expect led > 170   whenever…, then…
expect servo changes at least 4   it does something
expect buzzer reaches >= 1000     at some point
expect led between 130 255        stays in range
signals: hand pad led onboard buzzer servo button`}</pre>
            </details>
            <label className={styles.toggle}>
              <input type="checkbox" checked={naive} onChange={(e) => setNaive(e.target.checked)} />
              <span>Start as a textbook spirit (knows only the classic ESP32)</span>
            </label>
            <label className={styles.toggle}>
              <input type="checkbox" checked={watch} onChange={(e) => setWatch(e.target.checked)} />
              <span>Watch each attempt in real time</span>
            </label>
            <div className={styles.actions}>
              <button type="button" className="btn btn--ember" onClick={() => void onBind()} disabled={busy || !goal.trim()}>
                {busy ? "Binding…" : "Bind the familiar"}
              </button>
              {busy && (
                <button type="button" className="btn btn--quiet" onClick={onSkip}>
                  Skip replay
                </button>
              )}
            </div>
          </div>
        </section>

        <section className={styles.stage}>
          <Bench spec={spec} source={runner.source} showHand={"pad" in parts} showReadout={"pad" in parts} possessed={link === "possessed"} />
          <div className={styles.status}>
            {playing ? (
              <>
                <div className={styles.statusBig}>
                  Attempt {playing.n}
                  <span className={styles.of}>/ {run.attempts.length}</span>
                </div>
                <div className={styles.statusSub}>{playing.draft.title} · {playing.report.ok ? "rehearsing on the ghost" : "refused by the Ward"}</div>
              </>
            ) : (
              <>
                <div className={styles.statusBig}>
                  Give it a goal, <span className="serif">not instructions.</span>
                </div>
                <div className={styles.statusSub}>The hand is scripted so every attempt is judged on the same five seconds.</div>
              </>
            )}
          </div>
          {playing?.trace && (
            <div className={styles.liveChart}>
              <Sparkline
                series={[playing.trace.series.hand.slice(0, Math.ceil(run.progress * playing.trace.series.hand.length)), playing.trace.series.led.slice(0, Math.ceil(run.progress * playing.trace.series.led.length))]}
                max={[100, 255]}
                colors={["#b7f2dc", "#ff5a26"]}
              />
              <div className={styles.legend}>
                <span style={{ color: "var(--ghost)" }}>hand</span>
                <span style={{ color: "var(--ember)" }}>led</span>
                <span className="mono">{(run.progress * 5).toFixed(1)} / 5.0 s</span>
              </div>
            </div>
          )}
        </section>

        <aside className={`${styles.right} panel`}>
          <div className="label">03 · Attempts</div>
          {run.attempts.length === 0 && <p className={styles.empty}>Each attempt appears here with its spell, the trace, every check, and what the familiar learned.</p>}
          {run.attempts.slice(0, run.shown + (run.playing !== undefined && run.shown <= run.playing ? 1 : 0)).map((a, i) => {
            const revealed = i < run.shown;
            return (
              <article key={a.n} className={`${styles.attempt} ${revealed ? (a.verdict?.pass ? styles.pass : styles.fail) : styles.pending}`}>
                <div className={styles.aTop}>
                  <span className={styles.aN}>#{a.n}</span>
                  <span className={styles.aTitle}>{a.draft.title}</span>
                  <span className={`tag ${!revealed ? "" : !a.report.ok ? "tag--ember" : a.verdict?.pass ? "tag--ghost" : "tag--ember"}`}>
                    {!revealed ? "running" : !a.report.ok ? "ward: no" : a.verdict?.pass ? "bound" : "missed"}
                  </span>
                </div>
                <details className={styles.aSpell}>
                  <summary>spell</summary>
                  <CodeWindow value={a.draft.spell} readOnly minRows={3} label={`Attempt ${a.n} spell`} />
                </details>
                {revealed && a.trace && <Sparkline series={[a.trace.series.hand, a.trace.series.led]} max={[100, 255]} colors={["#b7f2dc", "#ff5a26"]} />}
                {revealed && (
                  <ul className={styles.lines}>
                    {!a.report.ok && <li className={styles.bad}>✕ {a.report.reasons[0]}</li>}
                    {a.verdict?.lines.map((l) => (
                      <li key={l.text}>
                        <span className={l.pass ? styles.ok : styles.bad}>{l.pass ? "✓" : "✕"}</span> <code>{l.text}</code>
                        <div className={styles.detail}>{l.detail}</div>
                      </li>
                    ))}
                  </ul>
                )}
                {revealed && a.lesson && <p className={styles.lesson}>{a.lesson}</p>}
              </article>
            );
          })}
          {run.done && (
            <div className={`${styles.verdict} ${run.done.bound ? styles.vBound : styles.vNot}`}>
              <div className={styles.vBig}>{run.done.bound ? "Bound." : "Not bound."}</div>
              <p>{run.done.summary}</p>
              {run.done.bound && (
                <button type="button" className="btn btn--ember" onClick={() => void onPossess()} disabled={link === "busy"}>
                  <Icon.plug /> {link === "possessed" ? "Possessing the chip" : "Cast it on the real chip"}
                </button>
              )}
            </div>
          )}
        </aside>
      </main>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
