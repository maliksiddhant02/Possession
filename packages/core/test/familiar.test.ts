import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { bindFamiliar, calibrate, proposeCheck, sample, type Attempt } from "../src/familiar/familiar.ts";
import { evaluate, parseCheck, spearman } from "../src/familiar/check.ts";
import { BOARDS } from "../src/boards/boards.ts";

async function bind(goal: string, id: keyof typeof BOARDS) {
  const attempts: Attempt[] = [];
  let bound = false;
  for await (const ev of bindFamiliar(goal, BOARDS[id])) {
    if (ev.type === "attempt") attempts.push(ev.attempt);
    if (ev.type === "done") bound = ev.bound;
  }
  return { attempts, bound };
}

describe("goal checks", () => {
  it("parses every line form and reports what it can't read", () => {
    const { lines, errors } = parseCheck(
      "expect led tracks hand\nexpect led tracks -pad\nwhen hand > 80 expect led >= 200\nexpect led changes at least 3\nexpect servo reaches >= 170\nexpect led between 0 255\nnonsense here",
    );
    expect(lines.map((l) => l.kind)).toEqual(["tracks", "tracks", "when", "changes", "reaches", "between"]);
    expect(errors).toEqual(['can\'t read "nonsense here"']);
  });

  it("rank correlation is 1 for any increasing map and −1 for any decreasing one", () => {
    fc.assert(
      fc.property(fc.uniqueArray(fc.integer({ min: -1000, max: 1000 }), { minLength: 3, maxLength: 40 }), (xs) => {
        const up = xs.map((x) => x * 3 + 7);
        const down = xs.map((x) => -(x ** 3));
        return Math.abs(spearman(xs, up) - 1) < 1e-9 && Math.abs(spearman(xs, down) + 1) < 1e-9;
      }),
    );
  });

  it("an inconclusive condition fails rather than passes", () => {
    const trace = { t: [0, 1, 2], series: { hand: [0, 0, 0], pad: [0, 0, 0], led: [0, 0, 0], onboard: [0, 0, 0], buzzer: [0, 0, 0], servo: [0, 0, 0], button: [0, 0, 0] } };
    const r = evaluate(parseCheck("when hand > 80 expect led > 100").lines, trace);
    expect(r.pass).toBe(false);
    expect(r.lines[0].detail).toMatch(/inconclusive/);
  });
});

describe("familiar loop", () => {
  it("binds on the S3 by learning that its touch readings rise", async () => {
    const { attempts, bound } = await bind("glow brighter the closer my hand gets", "esp32-s3");
    expect(bound).toBe(true);
    expect(attempts.length).toBe(2);
    expect(attempts[0].verdict?.pass).toBe(false);
    expect(attempts[0].lesson).toMatch(/goes up when touched/);
  });

  it("binds on the classic ESP32 at once, because the textbook was right there", async () => {
    const { attempts, bound } = await bind("glow brighter the closer my hand gets", "esp32");
    expect(bound).toBe(true);
    expect(attempts.length).toBe(1);
  });

  it("calibration reads the real idle and touched values off a trace", () => {
    const trace = sample(": show ( -- ) pad touch@ drop 20 ms ; ' show haunt", BOARDS["esp32-s3"]);
    const cal = calibrate(trace)!;
    expect(cal.touched).toBeGreaterThan(cal.idle);
    const classic = calibrate(sample(": show ( -- ) 20 ms ; ' show haunt", BOARDS.esp32))!;
    expect(classic.touched).toBeLessThan(classic.idle);
  });

  it.each(["make it breathe like it's alive", "a heartbeat, but scared", "wave the servo slowly", "sing like a siren", "flicker like a candle", "toggle the light when I press the button"])(
    "binds '%s' on the ghost S3",
    async (goal) => {
      expect((await bind(goal, "esp32-s3")).bound).toBe(true);
    },
  );

  it("proposes checks only over signals the board has", () => {
    expect(proposeCheck("glow when my hand is near", BOARDS.pico)).not.toMatch(/hand|pad/);
  });
});
