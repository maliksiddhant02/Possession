// The prelude teaches a real chip the Possession tongue, so a spell rehearsed on the ghost board
// means the same thing on silicon. For ESP32forth it is built from words its docs list (ledc*,
// pinMode, digitalWrite, task/start-task/pause, ms-ticks); `touch@` and `rgb!` need one-line
// bindings (touchRead, neopixelWrite) that stock ESP32forth lacks. Every line is one complete
// definition, so the transport can report exactly which line a firmware didn't like.
// VERIFY ON HARDWARE (T1): see docs/hardware.md.

import type { BoardSpec } from "./types.ts";

export const PRELUDE_MARK = "possession-v1";

export function preludeFor(board: BoardSpec): string[] | null {
  if (board.firmware.status !== "possessable") return null;
  const parts = board.parts.map((p) => `${p.pin} constant ${p.id}`);
  const rgb = board.rgbPin !== undefined
    ? [`: rgb! ( r g b -- ) >r >r >r ${board.rgbPin} r> r> r> neopixelWrite ;   \\ needs the neopixelWrite binding`]
    : [];
  return [
    "forth definitions",
    "ledc",
    "create duties 64 cells allot",
    ": chan ( pin -- ch ) 15 and ;",
    ": attach ( pin -- ) dup chan dup 5000 8 ledcSetup drop ledcAttachPin ;",
    ": pwm! ( duty pin -- ) 2dup cells duties + ! dup attach chan swap ledcWrite ;",
    ": pwm@ ( pin -- duty ) cells duties + @ ;",
    ": on ( pin -- ) 255 over cells duties + ! dup ledcDetachPin dup OUTPUT pinMode HIGH digitalWrite ;",
    ": off ( pin -- ) 0 over cells duties + ! dup ledcDetachPin dup OUTPUT pinMode LOW digitalWrite ;",
    ": toggle ( pin -- ) dup pwm@ if off else on then ;",
    ": pressed? ( pin -- flag ) dup INPUT_PULLUP pinMode digitalRead 0= ;",
    ": touch@ ( pin -- n ) touchRead ;   \\ needs the touchRead binding",
    ": tone ( freq pin -- ) dup attach chan swap ledcWriteTone drop ;",
    ": quiet ( pin -- ) chan 0 ledcWrite ;",
    ": servo! ( angle pin -- ) >r 2000 180 */ 500 + 65536 20000 */ r@ chan 50 16 ledcSetup drop r@ r@ chan ledcAttachPin r> chan swap ledcWrite ;",
    ...rgb,
    "variable seed  ms-ticks seed !",
    ": random ( n -- r ) seed @ 1103515245 * 12345 + dup seed ! 16 rshift 32767 and swap mod ;",
    ": ticks ( -- ms ) ms-ticks ;",
    "variable spirit-xt",
    ": rest ( -- ) 10 ms ;",
    "' rest spirit-xt !",
    ": spirit-loop ( -- ) begin spirit-xt @ execute pause again ;",
    "' spirit-loop 100 100 task spirit",
    "spirit start-task",
    ": haunt ( xt -- ) spirit-xt ! ;",
    ": banish ( -- ) ['] rest spirit-xt ! ;",
    ...parts,
    `: ${PRELUDE_MARK} ( -- ) ." possessed " ;`,
  ];
}
