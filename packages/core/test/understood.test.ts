import { describe, expect, it } from "vitest";
import { detectIntent, understood } from "../src/spirits/offline.ts";

describe("understood", () => {
  it("knows when Blink is only the fallback", () => {
    expect(understood("hisdasd")).toBe(false);
    expect(understood("blink the light")).toBe(true);
    expect(understood("a heartbeat, but scared")).toBe(true);
  });
});

describe("everyday requests", () => {
  it.each([
    ["turn on the light", "steady"],
    ["turn the light on and off", "blink"],
    ["blink the light on the board", "blink"],
    ["turn off the light", "banish"],
    ["turn on when I touch it", "touch-light"],
    ["alarm if someone touches it", "touch-alarm"],
    ["beep", "siren"],
    ["make the motor spin", "wave"],
    ["turn it red", "colour"],
  ])("'%s' → %s", (request, intent) => {
    expect(detectIntent(request).id).toBe(intent);
    expect(understood(request)).toBe(true);
  });
});
