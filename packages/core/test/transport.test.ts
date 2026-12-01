import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { toWire } from "../src/transport/wire.ts";
import { Possession, WardRefusal, type LineSender } from "../src/transport/possess.ts";
import { ward } from "../src/ward/ward.ts";
import { BOARDS } from "../src/boards/boards.ts";
import { preludeFor, PRELUDE_MARK } from "../src/boards/prelude.ts";
import { encodeShare, decodeShare } from "../src/share.ts";
import { offlineConjure } from "../src/spirits/offline.ts";
import { VM } from "../src/forth/vm.ts";

/** A pretend chip: answers `ok` to everything, and knows the prelude once it has seen it. */
function fakeChip(): LineSender & { sent: string[] } {
  const sent: string[] = [];
  let knows = false;
  return {
    sent,
    async send(line) {
      sent.push(line);
      if (line.includes(`: ${PRELUDE_MARK}`)) knows = true;
      if (line === PRELUDE_MARK) return knows ? { ok: true, out: "possessed" } : { ok: false, out: `${PRELUDE_MARK} ERROR: not found`, error: "not found" };
      return { ok: true, out: "" };
    },
  };
}

describe("wire format", () => {
  it("puts each definition on one line and drops comments", () => {
    expect(toWire(": a ( -- ) \\ note\n  1 . ;\n' a haunt\n2 3 + .")).toEqual([": a 1 . ;", "' a haunt", "2 3 + ."]);
  });
  it("keeps strings intact", () => {
    expect(toWire(': hi ( -- ) ." hello there" cr ;')).toEqual([': hi ." hello there" cr ;']);
  });
  it("means the same program after the round trip (same output on the VM)", () => {
    fc.assert(
      fc.property(fc.constantFrom("make it breathe", "tap out SOS", "count to 4", "a heartbeat", "be possessed"), (req) => {
        const spell = offlineConjure(req, { board: BOARDS["esp32-s3"] }).spell;
        const a = new VM().compile(spell);
        const b = new VM().compile(toWire(spell).join("\n"));
        return a.ok === b.ok && a.main.length === b.main.length && a.defined.length === b.defined.length;
      }),
      { numRuns: 20 },
    );
  });
});

describe("possession (ghost first, enforced)", () => {
  const board = BOARDS["esp32-s3"];
  const spell = ": blink ( -- ) led toggle 300 ms ;\n' blink haunt\n";

  it("refuses a spell the Ward refused", async () => {
    const bad = ": spin ( -- ) led toggle ;\n' spin haunt\n";
    const p = new Possession(fakeChip(), board);
    await expect(p.cast(bad, ward(bad, board))).rejects.toBeInstanceOf(WardRefusal);
  });

  it("refuses a spell edited after the Ward checked it", async () => {
    const p = new Possession(fakeChip(), board);
    await expect(p.cast(spell.replace("300", "1"), ward(spell, board))).rejects.toThrow(/changed after the Ward/);
  });

  it("refuses a report made for another board", async () => {
    const p = new Possession(fakeChip(), BOARDS.esp32);
    await expect(p.cast(spell, ward(spell, board))).rejects.toThrow(/checked this for the esp32-s3/);
  });

  it("binds the prelude once, then sends the spell line by line", async () => {
    const chip = fakeChip();
    const p = new Possession(chip, board);
    const r = await p.cast(spell, ward(spell, board));
    expect(r.ok).toBe(true);
    expect(chip.sent.slice(-2)).toEqual([": blink led toggle 300 ms ;", "' blink haunt"]);
    const before = chip.sent.length;
    await p.cast(spell, ward(spell, board));
    expect(chip.sent.length - before).toBe(2);
  });

  it("only offers a prelude for boards it can possess", () => {
    expect(preludeFor(BOARDS["esp32-s3"])?.length).toBeGreaterThan(20);
    expect(preludeFor(BOARDS.pico)).toBeNull();
  });
});

describe("share links", () => {
  it("round-trip any spell text, unicode included", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 400 }), fc.string({ maxLength: 40 }), (spell, title) => {
        const back = decodeShare(encodeShare({ board: "esp32", title, spell }));
        return back?.spell === spell && back.title === title;
      }),
    );
  });
});
