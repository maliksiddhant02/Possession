// The Familiar: a closed loop. Goal → spell → Ward → ghost board (with a scripted hand) → sampled
// trace → deterministic goal check → if it failed, revise using what the trace showed, up to four
// times. Offline, revision is honest engineering rather than magic: it calibrates touch readings
// from the trace and adjusts timing. Online, the AI gets the trace and the failed lines.

import type { BoardSpec } from "../boards/types.ts";
import { partPins } from "../boards/boards.ts";
import { Ghost } from "../ghost/runtime.ts";
import { standardScript, type InputScript } from "../ghost/board.ts";
import { ward, type WardReport } from "../ward/ward.ts";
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
  /** Start like a textbook that only knows the classic ESP32 (the honest default for a fresh spirit). */
  naive?: boolean;
  /** Use an AI to write and revise instead of the offline spirit. */
  remote?: { first: (goal: string, board: BoardSpec) => Promise<SpellDraft>; revise: RemoteReviser };
}

export type FamiliarEvent =
  | { type: "check"; check: string }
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
  if (Math.abs(touched - idle) < 3) return undefined;
  return { idle, touched };
}

export async function* bindFamiliar(goal: string, board: BoardSpec, opts: FamiliarOptions = {}): AsyncGenerator<FamiliarEvent> {
  const check = opts.check ?? proposeCheck(goal, board);
  yield { type: "check", check };
  const parsed = parseCheck(check);
  const max = opts.maxAttempts ?? 4;
  const attempts: Attempt[] = [];
  let calibration: Calibration | undefined;
  let speed = 1;

  let draft: SpellDraft = opts.remote ? await opts.remote.first(goal, board) : offlineConjure(goal, { board, naive: opts.naive ?? true });

  for (let n = 1; n <= max; n++) {
    const report = ward(draft.spell, board, { rehearsalMs: 2000 });
    const attempt: Attempt = { n, draft, report };
    attempts.push(attempt);
    if (report.ok) {
      attempt.trace = sample(draft.spell, board, { ms: opts.sampleMs, every: opts.everyMs, script: opts.script });
      attempt.verdict = parsed.errors.length ? { pass: false, lines: parsed.errors.map((e) => ({ text: e, pass: false, detail: "fix the check" })) } : evaluate(parsed.lines, attempt.trace);
    }
    if (report.ok && attempt.verdict?.pass) {
      yield { type: "attempt", attempt };
      yield { type: "done", bound: true, attempts, summary: `Bound on attempt ${n}: every check passed on the ghost ${board.short}.` };
      return;
    }

    // Learn from this attempt.
    if (n === max) {
      attempt.lesson = "Out of attempts.";
      yield { type: "attempt", attempt };
      break;
    }
    if (opts.remote) {
      attempt.lesson = report.ok ? "Sent the failed checks and the trace back to the spirit." : `The Ward refused it: ${report.reasons[0]}`;
      yield { type: "attempt", attempt };
      draft = await opts.remote.revise({ goal, board, previous: attempt, check });
      continue;
    }
    const lessons: string[] = [];
    const cal = attempt.trace ? calibrate(attempt.trace) : undefined;
    const usesPad = /\bpad touch@/.test(draft.spell);
    if (usesPad && cal && (!calibration || cal.idle !== calibration.idle)) {
      const rising = cal.touched > cal.idle;
      const believed = draft.params.idle !== undefined ? `${draft.params.idle} → ${draft.params.touched}` : "?";
      lessons.push(
        `On this board the touch reading goes ${rising ? "up" : "down"} when touched (${cal.idle} → ${cal.touched}), not ${believed} as assumed. Adjusted the numbers.`,
      );
      calibration = cal;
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
    draft = offlineConjure(goal, { board, naive: !calibration && (opts.naive ?? true), calibration, tweak: { speed } });
  }
  const last = attempts[attempts.length - 1];
  yield {
    type: "done",
    bound: false,
    attempts,
    summary: last?.verdict ? `Not bound after ${attempts.length} attempt${attempts.length === 1 ? "" : "s"}: the spirit could not learn this body.` : "Not bound: the Ward refused every spell.",
  };
}
