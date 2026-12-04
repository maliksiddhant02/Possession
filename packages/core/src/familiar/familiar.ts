// The Familiar: a closed loop. Goal → spell → Ward → run it and measure (on a chip, see chip.ts, or
// on the ghost board with a scripted hand) → deterministic goal check → if it failed, revise using
// what was measured, up to four times. Offline, revision is honest engineering rather than magic: it calibrates touch readings
// from the trace and adjusts timing. Online, the AI gets the trace and the failed lines.

import type { BoardSpec } from "../boards/types.ts";
import { partPins, pinName } from "../boards/boards.ts";
import { Ghost } from "../ghost/runtime.ts";
import { standardScript, type InputScript } from "../ghost/board.ts";
import { ward, type WardReport } from "../ward/ward.ts";
import { SpiritReply } from "../spirits/conjure.ts";
import { detectIntent, offlineConjure, type Calibration, type IntentId, type SpellDraft } from "../spirits/offline.ts";
import { evaluate, parseCheck, SIGNALS, type CheckResult, type Signal, type Trace } from "./check.ts";

export interface Attempt {
  n: number;
  draft: SpellDraft;
  report: WardReport;
  trace?: Trace;
  verdict?: CheckResult;
  /** Why the next attempt changes what it changes. */
  lesson?: string;
}

export interface RemoteReviser {
  (input: { goal: string; board: BoardSpec; previous: Attempt; check: string }): Promise<SpellDraft>;
}

export interface FamiliarOptions {
  check?: string;
  maxAttempts?: number;
  sampleMs?: number;
  everyMs?: number;
  script?: InputScript;
  /** Run the spell somewhere else and return what was measured, e.g. on a chip. Default: the ghost board. */
  measure?: (spell: string, report: WardReport) => Promise<Trace>;
  /** Use an AI to write and revise instead of the offline spirit. */
  remote?: { first: (goal: string, board: BoardSpec) => Promise<SpellDraft>; revise: RemoteReviser };
}

export type FamiliarEvent =
  | { type: "check"; check: string }
  | { type: "resting" }
  | { type: "testing"; attempt: Attempt }
  | { type: "attempt"; attempt: Attempt }
  | { type: "done"; bound: boolean; attempts: Attempt[]; summary: string };

/** The default check for a goal, written as lines the person can edit. */
export function proposeCheck(goal: string, board: BoardSpec): string {
  const parts = partPins(board);
  let id = detectIntent(goal).id;
  // Mirror the offline spirit's substitution: no touch pad means the button stands in.
  if (!("pad" in parts) && id.startsWith("touch")) id = "button-toggle";
  const light = /\b(onboard|built-in|builtin)\b/i.test(goal) && "onboard" in parts ? "onboard" : "led";
  const byIntent: Partial<Record<IntentId, string[]>> = {
    "touch-glow": [`expect ${light} tracks hand`, `when hand > 85 expect ${light} > 170`, `when hand < 10 expect ${light} < 50`],
    "touch-light": [`when hand > 85 expect ${light} > 200`, `when hand < 10 expect ${light} < 20`],
    "touch-alarm": ["when hand > 85 expect buzzer > 0", "when hand < 10 expect buzzer = 0"],
    "button-toggle": [`expect ${light} changes at least 2`],
    blink: [`expect ${light} changes at least 6`],
    heartbeat: [`expect ${light} changes at least 8`, `expect ${light} reaches >= 200`],
    breathe: [`expect ${light} reaches >= 240`, `expect ${light} reaches <= 10`, `expect ${light} changes at least 40`],
    candle: [`expect ${light} between 130 255`, `expect ${light} changes at least 30`],
    morse: [`expect ${light} changes at least 6`],
    steady: [`expect ${light} between 50 255`],
    siren: ["expect buzzer reaches >= 1000", "expect buzzer reaches <= 600"],
    wave: ["expect servo reaches >= 170", "expect servo reaches <= 10"],
    rainbow: ["expect onboard changes at least 20"],
    possessed: [`expect ${light} changes at least 20`],
  };
  return (byIntent[id] ?? [`expect ${light} changes at least 4`]).join("\n");
}

/** Run a spell on the ghost board under the scripted inputs and sample every signal. */
export function sample(spell: string, board: BoardSpec, opts: { ms?: number; every?: number; script?: InputScript } = {}): Trace {
  const ms = opts.ms ?? 5000;
  const every = opts.every ?? 50;
  const ghost = new Ghost(board, { script: opts.script ?? standardScript(board, ms) });
  ghost.load(spell);
  const parts = partPins(board);
  const series = Object.fromEntries(SIGNALS.map((s) => [s, [] as number[]])) as Record<Signal, number[]>;
  const t: number[] = [];
  for (let now = 0; now < ms; now += every) {
    ghost.advance(every, 10);
    const b = ghost.board;
    t.push(ghost.now);
    series.hand.push(Math.round(b.hand * 100));
    series.pad.push(parts.pad !== undefined ? b.touchRead(parts.pad) : 0);
    series.led.push(parts.led !== undefined ? b.brightness(parts.led) : 0);
    series.onboard.push(parts.onboard !== undefined ? (board.rgbPin === parts.onboard ? Math.max(...b.rgbColor) : b.brightness(parts.onboard)) : 0);
    series.buzzer.push(parts.buzzer !== undefined ? b.state(parts.buzzer).freq : 0);
    series.servo.push(parts.servo !== undefined ? b.state(parts.servo).angle : 0);
    series.button.push(parts.button !== undefined && b.held.has(parts.button) ? 1 : 0);
  }
  return { t, series };
}

/** Read idle and touched pad values off a trace, using the scripted hand as ground truth. */
export function calibrate(trace: Trace): Calibration | undefined {
  const { hand, pad } = trace.series;
  const far = pad.filter((_, i) => hand[i] <= 5);
  const near = pad.filter((_, i) => hand[i] >= 95);
  if (far.length < 2 || near.length < 2) return undefined;
  const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  const idle = median(far);
  const touched = median(near);
  if (Math.abs(touched - idle) < Math.max(3, idle * 0.05)) return undefined;
  return { idle, touched };
}

/** The board with its touch pad reading like the one that was measured, so code tuned to that pad works on the 3D copy. */
export const withPad = (board: BoardSpec, pad?: Calibration): BoardSpec => (pad && board.touch ? { ...board, touch: { ...board.touch, ...pad } } : board);

/** Shown when the online spirit fails and the offline one takes over. */
export const RESTING = "The AI is resting, so this used the built-in behaviours instead.";

export async function* bindFamiliar(goal: string, board: BoardSpec, opts: FamiliarOptions = {}): AsyncGenerator<FamiliarEvent> {
  const check = opts.check ?? proposeCheck(goal, board);
  yield { type: "check", check };
  const parsed = parseCheck(check);
  const max = opts.maxAttempts ?? 4;
  const attempts: Attempt[] = [];
  let calibration: Calibration | undefined;
  let speed = 1;

  // The AI is optional: if it fails (spend limit, rate limit, outage), carry on with the offline spirit.
  let remote = opts.remote;
  let draft: SpellDraft;
  try {
    draft = remote ? await remote.first(goal, board) : offlineConjure(goal, { board });
  } catch (e) {
    if (e instanceof SpiritReply) throw e;
    remote = undefined;
    draft = offlineConjure(goal, { board });
    yield { type: "resting" };
  }

  for (let n = 1; n <= max; n++) {
    const report = ward(draft.spell, board, { rehearsalMs: 2000 });
    const attempt: Attempt = { n, draft, report };
    attempts.push(attempt);
    if (report.ok) {
      yield { type: "testing", attempt };
      attempt.trace = opts.measure ? await opts.measure(draft.spell, report) : sample(draft.spell, board, { ms: opts.sampleMs, every: opts.everyMs, script: opts.script });
      attempt.verdict = parsed.errors.length ? { pass: false, lines: parsed.errors.map((e) => ({ text: e, pass: false, detail: "fix the check" })) } : evaluate(parsed.lines, attempt.trace, opts.measure ? 0 : undefined);
    }
    if (report.ok && attempt.verdict?.pass) {
      yield { type: "attempt", attempt };
      yield { type: "done", bound: true, attempts, summary: `Bound on attempt ${n}: every check passed.` };
      return;
    }

    // Learn from this attempt.
    if (n === max) {
      attempt.lesson = "Out of attempts.";
      yield { type: "attempt", attempt };
      break;
    }
    if (remote) {
      attempt.lesson = report.ok ? "Sent the failed checks and the trace back to the spirit." : `The Ward refused it: ${report.reasons[0]}`;
      try {
        const next = await remote.revise({ goal, board, previous: attempt, check });
        yield { type: "attempt", attempt };
        draft = next;
        continue;
      } catch {
        remote = undefined;
        yield { type: "resting" };
        attempt.lesson = `${RESTING} ${report.ok ? "" : `The Ward refused it: ${report.reasons[0]}`}`.trim();
        yield { type: "attempt", attempt };
        draft = offlineConjure(goal, { board, calibration, tweak: { speed } });
        continue;
      }
    }
    const lessons: string[] = [];
    const cal = attempt.trace ? calibrate(attempt.trace) : undefined;
    const usesPad = /\bpad touch@/.test(draft.spell);
    if (usesPad && cal && (!calibration || cal.idle !== calibration.idle)) {
      const n = (v: unknown) => Number(v).toLocaleString("en");
      lessons.push(
        `This touch pad reads ${n(cal.idle)} with no hand and ${n(cal.touched)} when touched. The code expected ${n(draft.params.idle)} and ${n(draft.params.touched)}, so it now uses your pad's numbers.`,
      );
      calibration = cal;
    }
    // Nothing moved because the pad never felt a hand: no amount of rewriting fixes that.
    if (usesPad && attempt.trace && !cal && partPins(board).pad !== undefined) {
      attempt.lesson = `The touch reading never changed, so it can't tell when the pad is touched. Check the wire on ${pinName(board, partPins(board).pad)}, then try again.`;
      yield { type: "attempt", attempt };
      break;
    }
    const tooFew = attempt.verdict?.lines.some((l) => !l.pass && /changes/.test(l.text));
    if (tooFew) {
      speed *= 0.5;
      lessons.push("Too little happened in five seconds, so it doubled the pace.");
    }
    if (!report.ok) lessons.push(`The Ward refused it: ${report.reasons[0]}`);
    if (!lessons.length) {
      attempt.lesson = "Nothing in the measurements says what to change, so it stopped instead of guessing.";
      yield { type: "attempt", attempt };
      break;
    }
    attempt.lesson = lessons.join(" ");
    yield { type: "attempt", attempt };
    draft = offlineConjure(goal, { board, calibration, tweak: { speed } });
  }
  const last = attempts[attempts.length - 1];
  yield {
    type: "done",
    bound: false,
    attempts,
    summary: last?.verdict ? `Not bound after ${attempts.length} attempt${attempts.length === 1 ? "" : "s"}: the spirit could not learn this body.` : "Not bound: the Ward refused every spell.",
  };
}
