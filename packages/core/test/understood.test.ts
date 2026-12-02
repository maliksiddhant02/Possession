import { describe, expect, it } from "vitest";
import { understood } from "../src/spirits/offline.ts";

describe("understood", () => {
  it("knows when Blink is only the fallback", () => {
    expect(understood("hisdasd")).toBe(false);
    expect(understood("blink the light")).toBe(true);
    expect(understood("a heartbeat, but scared")).toBe(true);
  });
});
