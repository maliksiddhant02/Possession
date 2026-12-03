// A simulated chip for people without a board (judges, mostly). It gets exactly the lines a real
// ESP32 gets, one at a time, runs them, and answers the way the firmware does, so anything that
// talks to a real chip can talk to this one.

import { PRELUDE_MARK, preludeFor } from "../boards/prelude.ts";
import type { BoardSpec } from "../boards/types.ts";
import { partPins } from "../boards/boards.ts";
import { Ghost } from "../ghost/runtime.ts";
import type { LineSender } from "./possess.ts";
import type { LinkEntry } from "./serial.ts";

export interface DemoChip extends LineSender {
  /** Move the simulated hand: 0 is away from the touch pad, 1 is on it. */
  hand(near: number): void;
  press(held: boolean): void;
}

export function demoChip(board: BoardSpec, log: (e: LinkEntry) => void = () => {}): DemoChip {
  // A wire on a touch pin shifts its readings (up on the S3, down on the classic ESP32). On purpose, a
  // demo chip's pad is always far enough off the datasheet that Summon's first try misses and it has to
  // learn the pad: that's the part worth showing.
  const shift = 0.45 + Math.random() * 0.45;
  const t = board.touch;
  const wired = t && (t.touched > t.idle ? 1 + shift : 1 - shift / 1.8);
  let said = "";
  const ghost = new Ghost(t && wired ? { ...board, touch: { ...t, idle: Math.round(t.idle * wired), touched: Math.round(t.touched * wired) } } : board, { out: (s) => (said += s) });
  const pins = partPins(board);
  ghost.load(`: calm ( -- ) ${"led" in pins ? "0 led pwm!" : ""} ${"buzzer" in pins ? "buzzer quiet" : ""} ${board.rgbPin !== undefined ? "0 0 0 rgb!" : ""} ;`);

  // The simulator already speaks the prelude, so those lines are only acknowledged.
  let knows = !preludeFor(board);
  let last = Date.now();
  log({ dir: "sys", text: "Demo chip: simulated, no board connected. It gets the same lines a real board would.", t: last });

  const run = (line: string) => {
    if (line.includes(`: ${PRELUDE_MARK}`)) knows = true;
    else if (line === PRELUDE_MARK) return knows ? { ok: true, out: "possessed" } : { ok: false, out: `${PRELUDE_MARK} ERROR: not found`, error: "not found" };
    else if (knows) {
      said = "";
      const res = ghost.load(line);
      if (!res.ok) return { ok: false, out: `ERROR: ${res.errors[0]?.message}`, error: res.errors[0]?.message };
      ghost.advance(1, 1);
      return { ok: true, out: said.trim() };
    }
    return { ok: true, out: "" };
  };

  return {
    hand: (near) => void (ghost.board.hand = near),
    press: (held) => {
      if (pins.button === undefined) return;
      if (held) ghost.board.held.add(pins.button);
      else ghost.board.held.delete(pins.button);
    },
    async send(line) {
      log({ dir: "tx", text: line, t: Date.now() });
      // About as quick as a real S3 over USB, so it reads at the same pace.
      await new Promise((r) => setTimeout(r, 8 + Math.random() * 14));
      const now = Date.now();
      ghost.advance(Math.min(now - last, 10_000));
      last = now;
      const reply = run(line.trim());
      log({ dir: "rx", text: reply.ok ? `${reply.out} ok`.trim() : reply.out, t: now });
      return reply;
    },
  };
}
