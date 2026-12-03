// The prelude teaches a real chip the Possession tongue, so a spell rehearsed on the ghost board
// means the same thing on silicon. It's built on seven C words that firmware/ESP32forth/userwords.h
// adds to ESP32forth (possWrite, possPwm, possTone, possServo, possRgb, possPressed, touchRead),
// so there's no unit juggling in Forth: each pin gets its own LEDC channel and timer in C.
// Every line is one complete definition, so the transport can say exactly which line failed.

import type { BoardSpec } from "./types.ts";

export const PRELUDE_MARK = "possession-v3";

/** How many habits can run side by side. One for each thing a board can move: LED, onboard light, buzzer, servo. */
export const HABITS = 4;

export function preludeFor(board: BoardSpec): string[] | null {
  if (board.firmware.status !== "possessable") return null;
  const parts = board.parts.map((p) => `${p.pin} constant ${p.id}`);
  const rgb = board.rgbPin !== undefined ? [`: rgb! ( r g b -- ) ${board.rgbPin} possRgb ;`] : [`: rgb! ( r g b -- ) drop drop drop ;`];
  const outputs = board.parts.filter((p) => p.id !== "button" && p.id !== "pad" && p.pin !== board.rgbPin).map((p) => p.pin);
  return [
    "only forth definitions also tasks",
    "create duties 64 cells allot  duties 64 cells 0 fill",
    ": pwm! ( duty pin -- ) 2dup cells duties + ! possPwm ;",
    ": glow ( duty pin -- ) pwm! ;",
    ": pwm@ ( pin -- duty ) cells duties + @ ;",
    ": on ( pin -- ) 255 over cells duties + ! 1 swap possWrite ;",
    ": off ( pin -- ) 0 over cells duties + ! 0 swap possWrite ;",
    ": toggle ( pin -- ) dup pwm@ if off else on then ;",
    ": pressed? ( pin -- flag ) possPressed ;",
    ": touch@ ( pin -- n ) touchRead ;",
    ": feel ( pin -- n ) touch@ ;",
    ": tone ( freq pin -- ) 2dup cells duties + ! possTone ;",
    ": wail ( freq pin -- ) tone ;",
    ": quiet ( pin -- ) 0 swap tone ;",
    ": hush ( pin -- ) quiet ;",
    ": servo! ( angle pin -- ) 2dup cells duties + ! possServo ;",
    ...rgb,
    "variable seed  ms-ticks seed !",
    ": random ( n -- r ) seed @ 1103515245 * 12345 + dup seed ! 16 rshift 32767 and swap mod ;",
    ": ticks ( -- ms ) ms-ticks ;",
    ": rest ( -- ) 10 ms ;",
    // Each habit has its own task, so they take turns whenever one of them waits.
    `create habits ${HABITS} cells allot  variable souls`,
    `: banish ( -- ) 0 souls ! ${HABITS} 0 do ['] rest habits i cells + ! loop ;`,
    "banish",
    ": haunt-too ( xt -- ) souls @ " + (HABITS - 1) + " and cells habits + ! 1 souls +! ;",
    ": haunt ( xt -- ) banish haunt-too ;",
    ...Array.from({ length: HABITS }, (_, n) => [
      `: spirit-loop${n} ( -- ) begin habits ${n} cells + @ execute pause again ;`,
      `' spirit-loop${n} 100 100 task spirit${n}`,
      `spirit${n} start-task`,
    ]).flat(),
    ...parts,
    // Everything dark and quiet: what Stop means on a real board.
    `: calm ( -- ) ${outputs.map((p) => `0 ${p} possPwm ${p} quiet`).join(" ")} 0 0 0 rgb! ;`,
    `: ${PRELUDE_MARK} ( -- ) ." possessed " ;`,
  ];
}
