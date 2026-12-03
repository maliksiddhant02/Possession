// The ghost board: a simulated microcontroller with its parts. It implements the VM's BoardIO,
// keeps pin state for the 3D bench to draw, logs every change with its simulated time, and
// models the touch pad like the real silicon (S3 readings rise, classic ESP32 readings fall).

import type { BoardIO } from "../forth/vm.ts";
import type { BoardSpec } from "../boards/types.ts";
import { partPins } from "../boards/boards.ts";

export type PinMode = "idle" | "out" | "pwm" | "tone" | "servo" | "rgb";

export interface PinState {
  mode: PinMode;
  level: 0 | 1;
  duty: number;
  freq: number;
  angle: number;
}

export type GhostEventKind = "level" | "duty" | "tone" | "servo" | "rgb";

export interface GhostEvent {
  t: number;
  pin: number;
  kind: GhostEventKind;
  value: number;
}

/** Inputs over time: how close a hand is to the pad (0..1) and which buttons are held. */
export interface GhostInputs {
  hand: number;
  held: number[];
}

export type InputScript = (t: number) => GhostInputs;

const idleState = (): PinState => ({ mode: "idle", level: 0, duty: 0, freq: 0, angle: 90 });

export class GhostBoard implements BoardIO {
  readonly spec: BoardSpec;
  readonly pins = new Map<number, PinState>();
  rgbColor: [number, number, number] = [0, 0, 0];
  hand = 0;
  held = new Set<number>();
  events: GhostEvent[] = [];
  /** Bumped on every change, so renderers can skip frames where nothing moved. */
  version = 0;
  script?: InputScript;
  private clock: () => number;
  private seed: number;
  private maxEvents: number;
  private parts: Record<string, number>;

  constructor(spec: BoardSpec, clock: () => number, opts: { seed?: number; maxEvents?: number } = {}) {
    this.spec = spec;
    this.clock = clock;
    this.seed = (opts.seed ?? 7) >>> 0;
    this.maxEvents = opts.maxEvents ?? 20_000;
    this.parts = partPins(spec);
  }

  reset() {
    this.pins.clear();
    this.rgbColor = [0, 0, 0];
    this.events = [];
    this.version++;
  }

  state(pin: number): PinState {
    let s = this.pins.get(pin);
    if (!s) {
      s = idleState();
      this.pins.set(pin, s);
    }
    return s;
  }

  /** 0..255: what a light on this pin would show. */
  brightness(pin: number): number {
    const s = this.pins.get(pin);
    if (!s) return 0;
    if (s.mode === "pwm") return s.duty;
    if (s.mode === "out") return s.level ? 255 : 0;
    return 0;
  }

  /** Apply the input script for the current time (called by whoever advances the clock). */
  applyInputs(t = this.clock()) {
    if (!this.script) return;
    const inp = this.script(t);
    this.hand = Math.max(0, Math.min(1, inp.hand));
    this.held = new Set(inp.held);
  }

  private log(pin: number, kind: GhostEventKind, value: number) {
    this.events.push({ t: this.clock(), pin, kind, value });
    if (this.events.length > this.maxEvents) this.events.splice(0, this.events.length - this.maxEvents);
    this.version++;
  }

  private noise(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296 - 0.5;
  }

  // ── BoardIO ──────────────────────────────────────────────────────────────

  digitalWrite(pin: number, level: 0 | 1) {
    const s = this.state(pin);
    s.mode = "out";
    s.level = level;
    s.duty = level ? 255 : 0;
    this.log(pin, "level", level);
  }

  toggle(pin: number) {
    const s = this.state(pin);
    const lit = s.mode === "pwm" ? s.duty > 0 : s.level === 1;
    this.digitalWrite(pin, lit ? 0 : 1);
  }

  pwmWrite(pin: number, duty: number) {
    const s = this.state(pin);
    s.mode = "pwm";
    s.duty = duty;
    s.level = duty > 0 ? 1 : 0;
    this.log(pin, "duty", duty);
  }

  /** The last value written to a pin: a brightness, a tone in Hz or a servo angle. Same as on the chip. */
  pwmRead(pin: number): number {
    const s = this.pins.get(pin);
    if (s?.mode === "tone") return s.freq;
    if (s?.mode === "servo") return s.angle;
    return this.brightness(pin);
  }

  touchRead(pin: number): number {
    const t = this.spec.touch;
    if (!t) return 0;
    const near = this.parts.pad === pin ? this.hand : 0;
    // Capacitance grows faster as the finger closes in.
    const v = t.idle + (t.touched - t.idle) * Math.pow(near, 1.6) + this.noise() * 2 * t.noise;
    return Math.round(v);
  }

  pressed(pin: number): boolean {
    return this.held.has(pin);
  }

  tone(pin: number, freq: number) {
    const s = this.state(pin);
    s.mode = "tone";
    s.freq = freq;
    s.level = freq > 0 ? 1 : 0;
    this.log(pin, "tone", freq);
  }

  quiet(pin: number) {
    const s = this.state(pin);
    s.freq = 0;
    s.level = 0;
    this.log(pin, "tone", 0);
  }

  servo(pin: number, angle: number) {
    const s = this.state(pin);
    s.mode = "servo";
    s.angle = angle;
    this.log(pin, "servo", angle);
  }

  rgb(r: number, g: number, b: number) {
    this.rgbColor = [r, g, b];
    if (this.spec.rgbPin !== undefined) {
      const s = this.state(this.spec.rgbPin);
      s.mode = "rgb";
      s.duty = Math.max(r, g, b);
      this.log(this.spec.rgbPin, "rgb", (r << 16) | (g << 8) | b);
    }
  }
}

/** A hand that drifts in to touch the pad and away again; buttons pressed twice. Used by
 *  rehearsals and by the Familiar when it tests a spell on the ghost board. */
export function standardScript(board: BoardSpec, periodMs = 5000): InputScript {
  const button = partPins(board).button;
  return (t) => {
    const phase = (t % periodMs) / periodMs;
    // In over 40%, hold 20%, out over 40%.
    const hand = phase < 0.4 ? phase / 0.4 : phase < 0.6 ? 1 : 1 - (phase - 0.6) / 0.4;
    const held: number[] = [];
    const inPress = (from: number) => phase >= from && phase < from + 0.06;
    if (button !== undefined && (inPress(0.2) || inPress(0.7))) held.push(button);
    return { hand: smooth(hand), held };
  };
}

function smooth(x: number): number {
  return x * x * (3 - 2 * x);
}
