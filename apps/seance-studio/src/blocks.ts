// The builder's catalogue: parts you can add and behaviours you can drop on them.

import type { BoardSpec, IntentId, PartId } from "@possession/core";
import { partPins } from "@possession/core";

export interface PartBlock {
  id: Exclude<PartId, "onboard">;
  name: string;
}

export const PARTS: PartBlock[] = [
  { id: "led", name: "LED" },
  { id: "buzzer", name: "Buzzer" },
  { id: "servo", name: "Servo motor" },
  { id: "pad", name: "Touch pad" },
  { id: "button", name: "Push button" },
];

export interface Behaviour {
  intent: IntentId;
  name: string;
  about: string;
  /** Parts it needs on the bench. "light" means the LED (or the onboard light, if chosen). */
  needs: (PartId | "light")[];
  speed?: boolean;
  word?: boolean;
  colour?: boolean;
  /** Only boards with an onboard RGB light. */
  rgb?: boolean;
}

export const BEHAVIOURS: Behaviour[] = [
  { intent: "blink", name: "Blink", about: "Switches the light on and off.", needs: ["light"], speed: true },
  { intent: "breathe", name: "Breathe", about: "Fades slowly up and down.", needs: ["light"], speed: true },
  { intent: "heartbeat", name: "Heartbeat", about: "Two quick pulses, then a pause.", needs: ["light"], speed: true },
  { intent: "candle", name: "Candle", about: "Flickers like a flame.", needs: ["light"], speed: true },
  { intent: "morse", name: "Morse code", about: "Taps out a word in dots and dashes.", needs: ["light"], speed: true, word: true },
  { intent: "possessed", name: "Glitch", about: "Random flickers and twitches.", needs: ["light"], speed: true },
  { intent: "siren", name: "Siren", about: "Sweeps the buzzer up and down.", needs: ["buzzer", "led"], speed: true },
  { intent: "wave", name: "Wave", about: "Swings the servo arm back and forth.", needs: ["servo"], speed: true },
  { intent: "touch-glow", name: "Glow when near", about: "Brighter as your hand gets closer.", needs: ["pad", "light"] },
  { intent: "touch-light", name: "Light on touch", about: "Lights up while the pad is touched.", needs: ["pad", "light"] },
  { intent: "touch-alarm", name: "Alarm on touch", about: "Beeps and lights when touched.", needs: ["pad", "buzzer", "light"] },
  { intent: "button-toggle", name: "Button switch", about: "Each press flips the light.", needs: ["button", "light"] },
  { intent: "rainbow", name: "Rainbow", about: "Cycles the onboard light through colours.", needs: [], speed: true, rgb: true },
  { intent: "colour", name: "Colour", about: "Sets the onboard light to one colour.", needs: [], colour: true, rgb: true },
];

export const behaviour = (id: IntentId) => BEHAVIOURS.find((b) => b.intent === id);

/** Why a block can't be used on this board, or undefined if it can. */
export function unavailable(b: Behaviour | PartBlock, board: BoardSpec): string | undefined {
  const pins = partPins(board);
  if ("intent" in b) {
    if (b.rgb && board.rgbPin === undefined) return `The ${board.short} has no onboard RGB light`;
    const missing = b.needs.find((n) => n !== "light" && !(n in pins));
    if (missing) return `The ${board.short} has no ${missing === "pad" ? "touch sensing" : missing}`;
    return undefined;
  }
  return b.id in pins ? undefined : `The ${board.short} has no ${b.id === "pad" ? "touch sensing" : b.name.toLowerCase()}`;
}

/** Parts that are built into the board (not added from the palette). */
export function builtIn(board: BoardSpec): PartId[] {
  return board.parts.filter((p) => p.onboard).map((p) => p.id);
}

export const COLOURS: Record<string, string> = {
  red: "#ff2d2d",
  orange: "#ff7a00",
  yellow: "#ffd000",
  green: "#22c55e",
  cyan: "#06d6e0",
  blue: "#2563ff",
  purple: "#8b3dff",
  pink: "#ff3d9a",
  white: "#ffffff",
};
