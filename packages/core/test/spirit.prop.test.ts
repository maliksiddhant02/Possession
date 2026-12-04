// The offline spirit must never write a spell the Ward would refuse, on any board.
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { offlineConjure, suggestions, INTENTS, composeSpell, COLOUR_NAMES } from "../src/spirits/offline.ts";
import { ward } from "../src/ward/ward.ts";
import { BOARDS, BOARD_ORDER } from "../src/boards/boards.ts";

const REQUESTS = [
  "make it breathe like it's alive", "a heartbeat, but scared", "flicker like a candle", "tap out SOS", "morse say boo",
  "glow brighter the closer my hand gets", "scream when I touch the pad", "light up when I touch it",
  "toggle the light when I press the button", "cycle the rainbow on the onboard light", "turn it purple", "turn on the light", "a dim night light",
  "wave the servo slowly", "be possessed", "count to 7", "stop", "blink the onboard led faster", "sing like a siren", "do a little dance",
];

const modifiers = ["", " faster", " very fast", " slowly", " on the onboard led", " calmly", " but scared"];

describe("offline spirit", () => {
  it("every spell it writes passes the Ward, on every board, with any modifier", () => {
    fc.assert(
      fc.property(fc.constantFrom(...BOARD_ORDER), fc.constantFrom(...REQUESTS), fc.constantFrom(...modifiers), (id, req, mod) => {
        const draft = offlineConjure(req + mod, { board: BOARDS[id] });
        const report = ward(draft.spell, BOARDS[id], { requireEffects: true });
        return report.ok;
      }),
      { numRuns: 250 },
    );
  });

  it("every request × modifier × board passes, exhaustively (the property test found Uno D13 + possessed)", () => {
    const failures: string[] = [];
    for (const id of BOARD_ORDER)
      for (const req of REQUESTS)
        for (const mod of modifiers) {
          const r = ward(offlineConjure(req + mod, { board: BOARDS[id] }).spell, BOARDS[id], { requireEffects: true });
          if (!r.ok) failures.push(`${id}: "${req + mod}" → ${r.reasons[0]}`);
        }
    expect(failures).toEqual([]);
  });

  it("every builder block passes the Ward, on every board, at any speed and colour", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...BOARD_ORDER),
        fc.constantFrom(...INTENTS.map((i) => i.id)),
        fc.constantFrom("led" as const, "onboard" as const),
        fc.oneof(fc.double({ min: 0.25, max: 3, noNaN: true }), fc.constantFrom(Number.NaN, Infinity, -1, 0, 1e9)),
        fc.constantFrom(...COLOUR_NAMES),
        fc.stringMatching(/^[a-z]{1,8}$/),
        (id, intent, light, speed, colour, word) => {
          const d = composeSpell(BOARDS[id], { intent, light, speed, colour, word });
          return ward(d.spell, BOARDS[id], { requireEffects: true }).ok;
        },
      ),
      { numRuns: 300 },
    );
  });

  it("covers every habit it advertises", () => {
    const seen = new Set(REQUESTS.map((r) => offlineConjure(r, { board: BOARDS["esp32-s3"] }).intent));
    for (const i of INTENTS) expect(seen.has(i.id) || i.id === "blink").toBe(true);
  });

  it("swaps parts a board doesn't have, and says so", () => {
    const d = offlineConjure("glow brighter the closer my hand gets", { board: BOARDS.pico });
    expect(d.intent).toBe("button-toggle");
    expect(d.notes.join(" ")).toMatch(/can't sense touch/);
    const u = offlineConjure("cycle the rainbow", { board: BOARDS.uno });
    expect(u.intent).toBe("breathe");
  });

  it("suggests things each board can actually do", () => {
    for (const id of BOARD_ORDER) {
      for (const s of suggestions(BOARDS[id])) expect(ward(offlineConjure(s, { board: BOARDS[id] }).spell, BOARDS[id]).ok).toBe(true);
    }
  });
});

describe("Studio's default light", () => {
  it("is the onboard one unless the words ask for the external LED", () => {
    const board = BOARDS["esp32-s3"];
    expect(offlineConjure("blink fast", { board, preferOnboard: true }).params.light).toBe("onboard");
    expect(offlineConjure("blink the external led fast", { board, preferOnboard: true }).params.light).toBe("led");
    expect(offlineConjure("blink fast", { board }).params.light).toBe("led"); // Summon measures the LED
  });
});
