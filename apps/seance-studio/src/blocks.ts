// The builder's catalogue: parts you can add and behaviours you can drop on them.

import type { BoardSpec, IntentId, PartId } from "@possession/core";
import { partPins } from "@possession/core";

export type IconName =
  | "led" | "buzzer" | "servo" | "pad" | "button" | "onboard"
  | "blink" | "breathe" | "heartbeat" | "candle" | "morse" | "glitch" | "siren" | "wave" | "near" | "alarm" | "toggle" | "rainbow" | "colour";

export interface PartBlock {
  id: Exclude<PartId, "onboard">;
  name: string;
  icon: IconName;
}

export const PARTS: PartBlock[] = [
  { id: "led", name: "LED", icon: "led" },
  { id: "buzzer", name: "Buzzer", icon: "buzzer" },
  { id: "servo", name: "Servo motor", icon: "servo" },
  { id: "pad", name: "Touch pad", icon: "pad" },
  { id: "button", name: "Push button", icon: "button" },
];

export interface Behaviour {
  intent: IntentId;
  name: string;
  about: string;
  icon: IconName;
  /** Parts it needs on the bench. "light" means the LED (or the onboard light, if chosen). */
  needs: (PartId | "light")[];
  speed?: boolean;
  word?: boolean;
  colour?: boolean;
  /** Only boards with an onboard RGB light. */
  rgb?: boolean;
}

export const BEHAVIOURS: Behaviour[] = [
  { intent: "blink", name: "Blink", about: "Switches the light on and off.", icon: "blink", needs: ["light"], speed: true },
  { intent: "breathe", name: "Breathe", about: "Fades slowly up and down.", icon: "breathe", needs: ["light"], speed: true },
  { intent: "heartbeat", name: "Heartbeat", about: "Two quick pulses, then a pause.", icon: "heartbeat", needs: ["light"], speed: true },
  { intent: "candle", name: "Candle", about: "Flickers like a flame.", icon: "candle", needs: ["light"], speed: true },
  { intent: "morse", name: "Morse code", about: "Taps out a word in dots and dashes.", icon: "morse", needs: ["light"], speed: true, word: true },
  { intent: "possessed", name: "Glitch", about: "Random flickers and twitches.", icon: "glitch", needs: ["light"], speed: true },
  { intent: "siren", name: "Siren", about: "Sweeps the buzzer up and down.", icon: "siren", needs: ["buzzer", "led"], speed: true },
  { intent: "wave", name: "Wave", about: "Swings the servo arm back and forth.", icon: "wave", needs: ["servo"], speed: true },
  { intent: "touch-glow", name: "Glow when near", about: "Brighter as your hand gets closer.", icon: "near", needs: ["pad", "light"] },
  { intent: "touch-light", name: "Light on touch", about: "Lights up while the pad is touched.", icon: "pad", needs: ["pad", "light"] },
  { intent: "touch-alarm", name: "Alarm on touch", about: "Beeps and lights when touched.", icon: "alarm", needs: ["pad", "buzzer", "light"] },
  { intent: "button-toggle", name: "Button switch", about: "Each press flips the light.", icon: "toggle", needs: ["button", "light"] },
  { intent: "rainbow", name: "Rainbow", about: "Cycles the onboard light through colours.", icon: "rainbow", needs: [], speed: true, rgb: true },
  { intent: "colour", name: "Colour", about: "Sets the onboard light to one colour.", icon: "colour", needs: [], colour: true, rgb: true },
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
