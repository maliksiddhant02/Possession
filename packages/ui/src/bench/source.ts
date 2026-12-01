// What the 3D bench reads every frame. A ghost board is one source; tests or a recorded trace
// could be others. Kept outside React so 60 fps never re-renders a component.

import { createContext, useContext } from "react";
import type { Ghost } from "@possession/core";

export interface BenchSource {
  brightness(pin: number): number;
  rgb(): [number, number, number];
  freq(pin: number): number;
  angle(pin: number): number;
  touch(pin: number): number;
  hand(): number;
  held(pin: number): boolean;
  setHeld(pin: number, held: boolean): void;
  /** Whether a scripted hand is driving the pad (Familiar) rather than the person. */
  scripted(): boolean;
}

export function ghostSource(get: () => Ghost | null | undefined): BenchSource {
  return {
    brightness: (p) => get()?.board.brightness(p) ?? 0,
    rgb: () => get()?.board.rgbColor ?? [0, 0, 0],
    freq: (p) => get()?.board.pins.get(p)?.freq ?? 0,
    angle: (p) => get()?.board.pins.get(p)?.angle ?? 90,
    touch: (p) => get()?.board.touchRead(p) ?? 0,
    hand: () => get()?.board.hand ?? 0,
    held: (p) => get()?.board.held.has(p) ?? false,
    setHeld: (p, h) => {
      const b = get()?.board;
      if (!b) return;
      if (h) b.held.add(p);
      else b.held.delete(p);
    },
    scripted: () => !!get()?.board.script,
  };
}

export const SourceContext = createContext<BenchSource | null>(null);

export function useSource(): BenchSource {
  const s = useContext(SourceContext);
  if (!s) throw new Error("bench source missing");
  return s;
}
