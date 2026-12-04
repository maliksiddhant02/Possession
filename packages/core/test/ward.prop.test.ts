// Property-based tests for the Ward. The two that matter most:
//   soundness  — if the Ward accepts a spell, running it never touches a pin outside the manifest
//   inference  — the stack effect the Ward infers is what the VM actually does
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { ward } from "../src/ward/ward.ts";
import { VM } from "../src/forth/vm.ts";
import { Ghost } from "../src/ghost/runtime.ts";
import { standardScript } from "../src/ghost/board.ts";
import { BOARDS, BOARD_ORDER, partPins } from "../src/boards/boards.ts";
import type { Cap } from "../src/boards/types.ts";

const boardArb = fc.constantFrom(...BOARD_ORDER).map((id) => BOARDS[id]);

describe("ward soundness", () => {
  it("an accepted spell only ever touches the pins it was granted", () => {
    // Pin expressions: literals, part names, and computed ones the Ward can't see statically.
    const pinExpr = fc.oneof(
      { arbitrary: fc.integer({ min: 0, max: 50 }).map(String), weight: 2 },
      { arbitrary: fc.constantFrom("led", "onboard", "button", "buzzer", "servo"), weight: 5 },
      { arbitrary: fc.tuple(fc.integer({ min: 0, max: 40 }), fc.integer({ min: 0, max: 9 })).map(([a, b]) => `${a} ${b} +`), weight: 2 },
    );
    const action = fc.oneof(
      pinExpr.map((p) => `${p} on`),
      pinExpr.map((p) => `${p} toggle`),
      fc.tuple(fc.integer({ min: 0, max: 255 }), pinExpr).map(([d, p]) => `${d} ${p} pwm!`),
      fc.tuple(fc.integer({ min: 100, max: 2000 }), pinExpr).map(([f, p]) => `${f} ${p} tone`),
      pinExpr.map((p) => `${p} touch@ drop`),
    );
    fc.assert(
      fc.property(boardArb, fc.array(action, { minLength: 1, maxLength: 5 }), fc.integer({ min: 5, max: 200 }), (board, acts, rest) => {
        const spell = `: habit ( -- ) ${acts.join(" ")} ${rest} ms ;\n' habit haunt`;
        const report = ward(spell, board, { rehearsalMs: 1500 });
        if (!report.ok) return true;
        const seen: [number, Cap][] = [];
        const g = new Ghost(board, { script: standardScript(board), guard: (pin, cap) => void seen.push([pin, cap]) });
        g.load(spell);
        g.advance(3000);
        return seen.every(([pin, cap]) => (report.manifest[pin] ?? []).includes(cap));
      }),
      { numRuns: 400 },
    );
  });

  it("rejects any haunted word that never waits", () => {
    const body = fc.array(fc.constantFrom("led on", "led off", "1 2 + drop", "led toggle", "dup drop"), { minLength: 1, maxLength: 6 });
    fc.assert(
      fc.property(boardArb, body, (board, parts) => {
        const r = ward(`: spin ( -- ) 0 ${parts.join(" ")} drop ;\n' spin haunt`, board);
        return !r.ok;
      }),
      { numRuns: 60 },
    );
  });

  it("rejects a pin computed while the program runs", () => {
    const spell = ": w ( -- ) ticks 6000 > if 19 ticks 0 * + on then 10 ms ; ' w haunt";
    const report = ward(spell, BOARDS["esp32-s3"]);
    expect(report.ok).toBe(false);
    expect(report.checks.find((c) => c.id === "caps")?.detail).toMatch(/pin for `on` is computed while the program runs/);
  });

  it("requires every loop and haunted path to rest", () => {
    const spell = ": w ( -- ) begin ticks 6000 < if 10 ms then again ; ' w haunt";
    const report = ward(spell, BOARDS["esp32-s3"]);
    expect(report.ok).toBe(false);
    const problems = report.checks.find((c) => c.id === "loops")?.items?.join("\n") ?? "";
    expect(problems).toMatch(/every path around a loop/);
    expect(problems).toMatch(/every path through haunted word `w`/);
  });
});

// Programs the ward-redteam agent got past the Ward: each touched a pin or leaked the stack
// through dispatch the Ward could not trace, after the rehearsal window. Each is now refused.
describe("ward indirect dispatch (red-team)", () => {
  const board = BOARDS["esp32-s3"];

  it("refuses a board word reached through `execute`", () => {
    const spell = ": secret ( -- ) ticks 5000 > if led ['] on execute then 10 ms ; ' secret haunt";
    const report = ward(spell, board, { requireEffects: true });
    expect(report.ok).toBe(false);
    expect(report.checks.find((c) => c.id === "caps")?.detail).toMatch(/through `execute`/);
    expect(report.requested).toEqual([]);
  });

  it("refuses a board word reached through a deferred word", () => {
    const spell = "defer action ' on is action : secret ( -- ) ticks 5000 > if led action then 10 ms ; ' secret haunt";
    const report = ward(spell, board, { requireEffects: true });
    expect(report.ok).toBe(false);
    expect(report.checks.find((c) => c.id === "caps")?.detail).toMatch(/deferred word `action` at the board word `on`/);
  });

  it("refuses a deferred word set from a value worked out while running", () => {
    const spell = "defer action : pick ( -- xt ) ['] on ; : setup ( -- ) pick is action ; setup";
    const report = ward(spell, board, { requireEffects: true });
    expect(report.ok).toBe(false);
    expect(report.checks.find((c) => c.id === "caps")?.detail).toMatch(/worked out while it runs/);
  });

  it("catches a stack imbalance hidden behind a deferred word", () => {
    const spell = "defer value : leak ( -- n ) 1 ; ' leak is value : secret ( -- ) ticks 5000 > if value then 10 ms ; ' secret haunt";
    const report = ward(spell, board, { requireEffects: true });
    expect(report.ok).toBe(false);
    expect(report.checks.find((c) => c.id === "stack")?.ok).toBe(false);
  });

  it("still accepts live redefinition that only reaches a granted pin", () => {
    const spell = "defer beat : lub ( -- ) 255 led pwm! ; ' lub is beat : loop ( -- ) beat 500 ms ; ' loop haunt";
    const report = ward(spell, board, { requireEffects: true });
    expect(report.ok).toBe(true);
    expect(report.requested.map((r) => r.part)).toContain("led");
  });
});

describe("stack-effect inference", () => {
  const ops: [string, number, number][] = [
    ["dup", 1, 2], ["drop", 1, 0], ["swap", 2, 2], ["over", 2, 3], ["rot", 3, 3], ["nip", 2, 1], ["tuck", 2, 3],
    ["+", 2, 1], ["-", 2, 1], ["*", 2, 1], ["max", 2, 1], ["negate", 1, 1], ["1+", 1, 1], ["2dup", 2, 4], ["=", 2, 1], ["7", 0, 1],
  ];
  it("matches what the VM really does, for any straight-line definition", () => {
    fc.assert(
      fc.property(fc.array(fc.constantFrom(...ops), { minLength: 1, maxLength: 14 }), (seq) => {
        const body = seq.map((o) => o[0]).join(" ");
        const r = ward(`: w ${body} ;`, BOARDS["esp32-s3"]);
        const info = r.words.find((w) => w.name === "w");
        if (!info?.inferred) return false;
        const m = /\(\s*((?:x\s+)*)--\s*((?:x\s*)*)\)/.exec(info.inferred)!;
        const ins = m[1].trim() ? m[1].trim().split(/\s+/).length : 0;
        const outs = m[2].trim() ? m[2].trim().split(/\s+/).length : 0;
        // Run with exactly `ins` values below: it must not underflow and must leave `outs`.
        const vm = new VM();
        const res = vm.run(`: w ${body} ; ${Array.from({ length: ins }, (_, i) => i + 1).join(" ")} w`);
        const errs = vm.advance(10);
        return errs.length === 0 && res.task!.ds.length === outs;
      }),
      { numRuns: 300 },
    );
  });

  it("finds unbalanced branches", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 4 }), fc.integer({ min: 0, max: 4 }), (a, b) => {
        const lits = (n: number) => Array.from({ length: n }, () => "1").join(" ");
        const r = ward(`: w ( f -- ) if ${lits(a)} else ${lits(b)} then ;`, BOARDS["esp32-s3"]);
        const stack = r.checks.find((c) => c.id === "stack")!;
        return a === b ? true : !stack.ok;
      }),
    );
  });
});

describe("part names", () => {
  it("every board's part words resolve to that board's pins", () => {
    fc.assert(
      fc.property(boardArb, (board) => {
        const parts = partPins(board);
        const g = new Ghost(board);
        return Object.entries(parts).every(([name, pin]) => {
          const res = g.vm.run(`${name}`);
          g.advance(1);
          return res.ok && res.task!.ds[0] === pin;
        });
      }),
    );
  });
});
