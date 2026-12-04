import { afterEach, describe, expect, it, vi } from "vitest";
import fc from "fast-check";
import { bindFamiliar, calibrate, proposeCheck, sample, type Attempt } from "../src/familiar/familiar.ts";
import { evaluate, parseCheck, spearman } from "../src/familiar/check.ts";
import { chipCanTest, testOnChip } from "../src/familiar/chip.ts";
import { demoChip } from "../src/transport/demo.ts";
import { Possession } from "../src/transport/possess.ts";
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
  it.each(["esp32-s3", "esp32"] as const)("binds on the %s at once when the pad reads as the datasheet says", async (id) => {
    const { attempts, bound } = await bind("glow brighter the closer my hand gets", id);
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

describe("testing on a chip", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  /** Run a goal on the demo chip with time sped up. `shift` (0..1) is how far its pad is from the datasheet. */
  async function onDemo(goal: string, id: keyof typeof BOARDS, shift: number, touches = true) {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(shift);
    const board = BOARDS[id];
    const demo = demoChip(board);
    const chip = new Possession(demo, board);
    const attempts: Attempt[] = [];
    let bound = false;
    const run = (async () => {
      const measure = (spell: string, report: Attempt["report"]) =>
        testOnChip(chip, spell, report, {
          onCue: (c) => {
            demo.hand(c === "touch" && touches ? 1 : 0);
            demo.press(c === "press");
          },
        });
      for await (const ev of bindFamiliar(goal, board, { measure })) {
        if (ev.type === "attempt") attempts.push(ev.attempt);
        if (ev.type === "done") bound = ev.bound;
      }
    })();
    await Promise.all([run, vi.advanceTimersByTimeAsync(60_000)]);
    return { attempts, bound };
  }

  it.each([
    ["esp32-s3", 0],
    ["esp32-s3", 0.999],
    ["esp32", 0],
    ["esp32", 0.999],
  ] as const)("always misses once on the demo chip, then learns its pad (%s, %d)", async (id, shift) => {
    const { attempts, bound } = await onDemo("glow brighter the closer my hand gets", id, shift);
    expect(attempts[0].verdict?.pass).toBe(false);
    expect(attempts[0].lesson).toMatch(/your pad's numbers/);
    expect(bound).toBe(true);
    expect(attempts.length).toBe(2);
  });

  it("says so and stops when the pad never feels a hand", async () => {
    const { attempts, bound } = await onDemo("glow brighter the closer my hand gets", "esp32-s3", 0.5, false);
    expect(bound).toBe(false);
    expect(attempts.length).toBe(1);
    expect(attempts[0].lesson).toMatch(/never changed.*GPIO4/);
  });

  it.each([
    ["make it breathe like it's alive", "esp32-s3"],
    ["a heartbeat, but scared", "esp32-s3"],
    ["flicker like a candle", "esp32-s3"],
    ["toggle the light when I press the button", "pico"],
  ] as const)("measures '%s' on the demo %s", async (goal, id) => {
    expect((await onDemo(goal, id, 0.4)).bound).toBe(true);
  });

  it("knows which goals a chip can't report on", () => {
    expect(chipCanTest(parseCheck("expect led changes at least 4").lines)).toBe(true);
    expect(chipCanTest(parseCheck("expect buzzer reaches >= 1000").lines)).toBe(true);
    expect(chipCanTest(parseCheck("expect onboard changes at least 4").lines)).toBe(false);
    expect(chipCanTest(parseCheck("expect led changes at least 4").lines, "0 0 255 rgb!")).toBe(false);
  });
});

describe("when the online spirit fails", () => {
  it("falls back to the offline spirit and says so", async () => {
    const down = () => Promise.reject(new Error("402 spend limit reached"));
    const events: string[] = [];
    let bound = false;
    for await (const ev of bindFamiliar("make the led breathe", BOARDS["esp32"], { remote: { first: down, revise: down } })) {
      events.push(ev.type);
      if (ev.type === "done") bound = ev.bound;
    }
    expect(events).toContain("resting");
    expect(bound).toBe(true);
  });
});
