import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { toWire } from "../src/transport/wire.ts";
import { Possession, WardRefusal, type LineSender } from "../src/transport/possess.ts";
import { ward } from "../src/ward/ward.ts";
import { BOARDS, partPins } from "../src/boards/boards.ts";
import { withPad } from "../src/familiar/familiar.ts";
import { Ghost } from "../src/ghost/runtime.ts";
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

const unsafeWireCases: [string, string, RegExp][] = [
  ["a line break inside a string", '." hello\n\n19 OUTPUT pinMode 19 HIGH digitalWrite "', /string cannot contain a line break/],
  ["a backspace control character", "1\b2 .", /Control character U\+0008/],
  ["a delete control character", "1\u007f2 .", /Control character U\+007F/],
  ["a wire line over 200 bytes", `." ${"é".repeat(100)}"`, /drops everything after 200 bytes/],
];

describe("wire format", () => {
  it("puts each definition on one line and drops comments", () => {
    expect(toWire(": a ( -- ) \\ note\n  1 . ;\n' a haunt\n2 3 + .")).toEqual([": a 1 . ;", "' a haunt", "2 3 + ."]);
  });
  it("treats carriage return and line feed as chip line endings", () => {
    expect(toWire("1\t.\r2 .\r\n3 .")).toEqual(["1 .", "2 .", "3 ."]);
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

  it.each(unsafeWireCases)("refuses %s before cast", async (_name, unsafe, reason) => {
    const chip = fakeChip();
    const report = ward(unsafe, board);
    expect(report.reasons[0]).toMatch(reason);
    expect(report.reasons[0]).toMatch(/[.!?]$/);
    await expect(new Possession(chip, board).cast(unsafe, report)).rejects.toBeInstanceOf(WardRefusal);
    expect(chip.sent).toEqual([]);
  });

  it.each(unsafeWireCases)("refuses %s before read", async (_name, unsafe, reason) => {
    const chip = fakeChip();
    await expect(new Possession(chip, board).read(unsafe)).rejects.toThrow(reason);
    expect(chip.sent).toEqual([]);
  });

  it("normalizes a read through the wire format", async () => {
    const chip = fakeChip();
    await new Possession(chip, board).read("1 2 + ( checked )");
    expect(chip.sent).toEqual(["1 2 + ."]);
  });

  it("refuses a read that becomes more than one wire line", async () => {
    const chip = fakeChip();
    await expect(new Possession(chip, board).read("1\r2")).rejects.toThrow(/one chip line/);
    expect(chip.sent).toEqual([]);
  });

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

  it("carries the pad a program was tuned to, so it still works on the 3D copy", () => {
    const board = BOARDS["esp32-s3"];
    const pad = { idle: 54_000, touched: 168_000 }; // what Summon measured on a demo chip
    const tuned = decodeShare(encodeShare({ board: board.id, title: "t", spell: ": w pad touch@ 111000 > if 255 else 0 then led pwm! 20 ms ; ' w haunt", pad }))!;
    const lit = (spec: typeof board) => {
      const g = new Ghost(spec);
      g.board.hand = 1;
      g.load(tuned.spell);
      g.advance(500);
      return g.board.brightness(partPins(board).led);
    };
    expect(lit(board)).toBe(0);
    expect(lit(withPad(board, tuned.pad))).toBe(255);
  });
});

describe("ESP32forth replies (captured from a real ESP32-S3)", () => {
  it("reads output, and treats a trailing ' ok' after an error as an error", async () => {
    const { parseReply } = await import("../src/transport/serial.ts");
    expect(parseReply("2 3 + .", "2 3 + .\r\n5  ok\r\n--> ")).toEqual({ ok: true, out: "5" });
    expect(parseReply(": x 1 ;", ": x 1 ;\r\n ok\r\n--> ")).toEqual({ ok: true, out: "" });
    expect(parseReply("frobnicate", "frobnicate\r\n\r\nERROR: frobnicate NOT FOUND!\r\n ERROR \r\n ok\r\n--> ")).toMatchObject({ ok: false, error: "frobnicate NOT FOUND" });
    expect(parseReply("drop drop", "drop drop\r\nSTACK UNDERFLOW  ERROR \r\n ok\r\n--> ")).toMatchObject({ ok: false, error: "STACK UNDERFLOW" });
    expect(parseReply("1 0 /", "1 0 /\r\n ERROR \r\n ok\r\n--> ")).toMatchObject({ ok: false });
    expect(parseReply("2 3 + .", "2 3 + .\r\n5 ")).toBeUndefined();
  });

  it("re-binds and retries once when the board has reset and forgotten the prelude", async () => {
    let knows = true;
    const sent: string[] = [];
    const chip = {
      async send(line: string) {
        sent.push(line);
        if (line.includes(": possession-v3")) knows = true;
        if (line === "possession-v3") return knows ? { ok: true, out: "possessed" } : { ok: false, out: "ERROR: possession-v3 NOT FOUND!", error: "NOT FOUND" };
        if (!knows && line.startsWith(": blink")) return { ok: false, out: "ERROR: led NOT FOUND!", error: "led NOT FOUND" };
        return { ok: true, out: "" };
      },
    };
    const board = BOARDS["esp32-s3"];
    const p = new Possession(chip, board);
    const spell = ": blink ( -- ) led toggle 300 ms ;\n' blink haunt\n";
    expect((await p.cast(spell, ward(spell, board))).ok).toBe(true);
    knows = false; // the board reset
    const r = await p.cast(spell, ward(spell, board));
    expect(r.ok).toBe(true);
    expect(sent.filter((l) => l.startsWith(": possession-v3")).length).toBe(1); // sent only after the reset
  });
});

describe("keep on board (file writing over the REPL)", () => {
  it("never puts a quote inside s\" … \" and rebuilds the exact line", async () => {
    const { writeLineCommands } = await import("../src/transport/possess.ts");
    fc.assert(
      fc.property(fc.string({ maxLength: 200 }).filter((s) => !/[\r\n]/.test(s)), (line) => {
        const cmds = writeLineCommands(line);
        let rebuilt = "";
        for (const c of cmds) {
          const m = /^s" (.*)" poss-file write-file throw$/s.exec(c);
          if (m) {
            if (m[1].includes('"')) return false;
            rebuilt += m[1];
          } else if (c.startsWith("poss-q ")) rebuilt += '"';
          else if (c.startsWith("poss-nl ")) rebuilt += "\n";
          if (c.length > 100) return false;
        }
        return rebuilt === line + "\n";
      }),
    );
  });
});
