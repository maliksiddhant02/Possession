// Behaviours picked one after another run side by side, instead of replacing each other.
import { describe, expect, it } from "vitest";
import { BOARDS, BOARD_ORDER, partPins } from "../src/boards/boards.ts";
import type { PartId } from "../src/boards/types.ts";
import { Ghost } from "../src/ghost/runtime.ts";
import { claims, composeSpells, INTENTS, type BlockChoice } from "../src/spirits/offline.ts";
import { ward } from "../src/ward/ward.ts";

const all = new Set<PartId>(["led", "onboard", "buzzer", "servo", "pad", "button"]);

describe("behaviours together", () => {
  it("screams on touch while the LED keeps blinking", () => {
    const board = BOARDS["esp32-s3"];
    const pins = partPins(board);
    const g = new Ghost(board);
    g.load(composeSpells(board, [{ intent: "touch-alarm" }, { intent: "blink" }], all));
    const seen = () => {
      const lit = new Set<number>();
      let loud = false;
      for (let i = 0; i < 60; i++) {
        g.advance(50);
        lit.add(g.board.brightness(pins.led));
        loud ||= g.board.state(pins.buzzer).freq > 0;
      }
      return { blinks: lit.size > 1, loud };
    };
    expect(seen()).toEqual({ blinks: true, loud: false });
    g.board.hand = 1;
    expect(seen()).toEqual({ blinks: true, loud: true });
  });

  it("every pair that needs different parts passes the Ward", () => {
    const ids = INTENTS.map((i) => i.id).filter((id) => !["banish", "count", "steady"].includes(id));
    for (const id of BOARD_ORDER) {
      for (const a of ids) {
        for (const b of ids) {
          const pair: BlockChoice[] = [{ intent: a }, { intent: b }];
          if (claims(pair[0]).own === claims(pair[1]).own) continue;
          const spell = composeSpells(BOARDS[id], pair, all);
          const r = ward(spell, BOARDS[id], { rehearsalMs: 400 });
          expect(r.reasons, `${id}: ${a} + ${b}\n${spell}`).toEqual([]);
        }
      }
    }
  });

  it("adds to a program you already have, and leaves its parts alone", () => {
    const board = BOARDS["esp32-s3"];
    const base = { spell: ": glow ( -- ) 90 led pwm! 20 ms ;\n' glow haunt\n", uses: ["led"] as PartId[] };
    const spell = composeSpells(board, [{ intent: "siren" }], all, base);
    const g = new Ghost(board);
    g.load(spell);
    g.advance(900);
    expect(g.board.brightness(partPins(board).led)).toBe(90);
    expect(g.board.state(partPins(board).buzzer).freq).toBeGreaterThan(0);
  });
});
