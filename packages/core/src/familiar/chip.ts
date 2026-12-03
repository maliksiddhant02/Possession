// Testing a program on a chip instead of in the simulator: send it, ask for a hand or a button press,
// and read back what the chip says as it runs. Works the same on a real ESP32 and on the demo chip.

import { partPins } from "../boards/boards.ts";
import type { Possession } from "../transport/possess.ts";
import type { WardReport } from "../ward/ward.ts";
import { SIGNALS, type CheckLine, type Signal, type Trace } from "./check.ts";

/** What the person (or the demo hand) should be doing right now. */
export type Cue = "away" | "touch" | "release" | "press" | "watch";

export interface Reading {
  hand: number;
  pad: number;
  led: number;
  /** Hz, 0 when quiet. */
  buzzer: number;
  /** Degrees. */
  servo: number;
  button: number;
}

export interface ChipTestOptions {
  onCue?: (cue: Cue) => void;
  onReading?: (r: Reading) => void;
  signal?: AbortSignal;
  /** Time per step: 1 suits a person's reactions, less suits the demo hand. */
  pace?: number;
}

/** A chip can report these. Its RGB light isn't one of them. */
const MEASURED: Signal[] = ["hand", "pad", "led", "buzzer", "servo", "button"];
const OUTPUTS = ["led", "buzzer", "servo"] as const;

/** Can this goal be judged from what a chip reports? */
export function chipCanTest(lines: CheckLine[], spell?: string): boolean {
  const used = lines.flatMap((l): Signal[] => (l.kind === "tracks" ? [l.sig, l.other] : l.kind === "when" ? [l.cond[0], l.expect[0]] : [l.sig]));
  return used.every((s) => MEASURED.includes(s)) && (spell === undefined || OUTPUTS.some((p) => new RegExp(`\\b${p}\\b`).test(spell)));
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, Math.max(0, ms)));
const EVERY = 50;

export async function testOnChip(chip: Possession, spell: string, report: WardReport, opts: ChipTestOptions = {}): Promise<Trace> {
  const sent = await chip.cast(spell, report);
  if (!sent.ok) throw new Error(`The chip didn't accept the code: ${sent.lines[sent.failedAt ?? 0]?.result.error ?? "no answer"}`);

  const parts = partPins(chip.board);
  const pad = parts.pad !== undefined && /\bpad\b/.test(spell);
  const button = parts.button !== undefined && /\bbutton\b/.test(spell);
  const pace = opts.pace ?? 1;
  // Each step starts with time to react, which isn't measured.
  const steps: { cue: Cue; ms: number; react: number }[] = pad
    ? (["away", "touch", "away", "touch"] as const).map((cue) => ({ cue, ms: 2400, react: 1000 }))
    : button
      ? (["release", "press", "release", "press"] as const).map((cue) => ({ cue, ms: 1500, react: 0 }))
      : [{ cue: "watch", ms: 5000, react: 0 }];

  const trace: Trace = { t: [], series: Object.fromEntries(SIGNALS.map((s) => [s, [] as number[]])) as Record<Signal, number[]> };
  const outputs = OUTPUTS.filter((p) => parts[p] !== undefined && new RegExp(`\\b${p}\\b`).test(spell));
  const ask = [...outputs.map((p) => `${p} pwm@`), ...(pad ? ["pad touch@"] : []), ...(button ? ["button pressed?"] : [])];
  const begun = Date.now();
  let missed = 0;
  for (const step of steps) {
    opts.onCue?.(step.cue);
    const start = Date.now();
    while (Date.now() - start < step.ms * pace) {
      opts.signal?.throwIfAborted();
      const tick = Date.now();
      const got = await chip.readAll(ask);
      if (!got) {
        if (++missed >= 3) throw new Error("The chip stopped answering.");
        continue;
      }
      missed = 0;
      const out = (p: (typeof OUTPUTS)[number]) => got[outputs.indexOf(p)] ?? 0;
      const r: Reading = { hand: step.cue === "touch" ? 100 : 0, led: out("led"), buzzer: out("buzzer"), servo: out("servo"), pad: pad ? got[outputs.length] : 0, button: button && got[got.length - 1] ? 1 : 0 };
      opts.onReading?.(r);
      if (tick - start >= step.react * pace) {
        trace.t.push(tick - begun);
        for (const s of SIGNALS) trace.series[s].push((r as unknown as Partial<Record<Signal, number>>)[s] ?? 0);
      }
      await sleep(EVERY - (Date.now() - tick));
    }
  }
  return trace;
}
