// Runs a ghost in real time (requestAnimationFrame) and publishes a light snapshot ~12 times a
// second for the panels. The 3D bench reads the ghost directly every frame.

import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { Ghost, type BoardSpec, type ForthError, type GhostOptions, type InputScript, type Span } from "@possession/core";
import { ghostSource, type BenchSource } from "../bench/source.ts";

export interface RunnerSnapshot {
  now: number;
  running: boolean;
  spiritWord?: string;
  active?: Span;
  output: string;
  errors: string[];
  version: number;
}

export class GhostRunner {
  ghost: Ghost;
  private raf = 0;
  private last = 0;
  private listeners = new Set<() => void>();
  private snap: RunnerSnapshot = { now: 0, running: false, output: "", errors: [], version: 0 };
  private lastPublish = 0;
  readonly source: BenchSource;
  onError?: (e: ForthError) => void;

  constructor(spec: BoardSpec, script?: InputScript) {
    this.ghost = new Ghost(spec, { script });
    this.source = ghostSource(() => this.ghost);
  }

  reset(spec: BoardSpec, script?: InputScript, guard?: GhostOptions["guard"]) {
    const hand = this.ghost.board.hand;
    this.ghost = new Ghost(spec, { script, guard });
    this.ghost.board.hand = hand;
    this.publish(true);
  }

  load(src: string) {
    const r = this.ghost.load(src);
    this.publish(true);
    return r;
  }

  /** Where your hand is heading: 0 away from the pad, 1 on it. It eases there. */
  private handTarget?: number;
  setHand = (v: number) => {
    this.handTarget = Math.max(0, Math.min(1, v));
  };

  start() {
    if (this.raf) return;
    this.last = performance.now();
    const tick = (t: number) => {
      const dt = Math.min(250, t - this.last);
      this.last = t;
      const b = this.ghost.board;
      if (this.handTarget !== undefined && !b.script) b.hand += (this.handTarget - b.hand) * 0.12;
      const errs = this.ghost.advance(dt, 10);
      for (const e of errs) this.onError?.(e);
      this.publish(errs.length > 0);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private publish(force: boolean) {
    const t = performance.now();
    if (!force && t - this.lastPublish < 80) return;
    this.lastPublish = t;
    const vm = this.ghost.vm;
    const spiritTask = vm.spiritTaskState;
    this.snap = {
      now: vm.now,
      running: !!vm.spirit,
      spiritWord: vm.spirit?.name,
      active: spiritTask?.at,
      output: this.ghost.output,
      errors: this.ghost.errors.map((e) => e.message),
      version: this.snap.version + 1,
    };
    for (const l of this.listeners) l();
  }

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  getSnapshot = () => this.snap;
}

export function useGhostRunner(spec: BoardSpec, script?: InputScript): [GhostRunner, RunnerSnapshot] {
  const ref = useRef<GhostRunner | null>(null);
  if (!ref.current) ref.current = new GhostRunner(spec, script);
  const runner = ref.current;
  useEffect(() => {
    runner.start();
    return () => runner.stop();
  }, [runner]);
  const snap = useSyncExternalStore(runner.subscribe, runner.getSnapshot);
  return useMemo(() => [runner, snap] as [GhostRunner, RunnerSnapshot], [runner, snap]);
}

/** Plays the ghost buzzer through Web Audio (a soft square wave), when sound is on. */
export function useBuzzerSound(source: BenchSource, pin: number | undefined, enabled: boolean) {
  useEffect(() => {
    if (!enabled || pin === undefined) return;
    const ctx = new AudioContext();
    // Browsers keep sound off until you click something on the page.
    const wake = () => void ctx.resume();
    window.addEventListener("pointerdown", wake);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = "square";
    filter.type = "lowpass";
    filter.frequency.value = 2400;
    gain.gain.value = 0;
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start();
    let raf = 0;
    const tick = () => {
      const f = source.freq(pin);
      const t = ctx.currentTime;
      if (f > 0) {
        osc.frequency.setTargetAtTime(Math.min(f, 5000), t, 0.005);
        gain.gain.setTargetAtTime(0.035, t, 0.01);
      } else {
        gain.gain.setTargetAtTime(0, t, 0.015);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointerdown", wake);
      void ctx.close();
    };
  }, [source, pin, enabled]);
}

/** `#/studio?x=1` → { path: "/studio", query }. */
export function useHashRoute(): { path: string; query: URLSearchParams } {
  const hash = useSyncExternalStore(
    (l) => {
      window.addEventListener("hashchange", l);
      return () => window.removeEventListener("hashchange", l);
    },
    () => window.location.hash,
  );
  const raw = hash.replace(/^#/, "") || "/";
  const [path, q] = raw.split("?");
  return { path: path || "/", query: new URLSearchParams(q ?? "") };
}
