// Property-based tests for the Forth VM: algebraic laws that must hold for any input.
import { describe, it } from "vitest";
import fc from "fast-check";
import { VM } from "../src/forth/vm.ts";
import { tokenize } from "../src/forth/tokenize.ts";

const int32 = fc.integer({ min: -(2 ** 31), max: 2 ** 31 - 1 });
const small = fc.integer({ min: -1000, max: 1000 });

function stackAfter(src: string): number[] | string {
  const vm = new VM();
  const res = vm.run(src);
  if (!res.ok) return res.errors[0].message;
  const errs = vm.advance(1000);
  if (errs.length) return errs[0].message;
  return res.task!.ds;
}

describe("vm laws", () => {
  it("`dup drop` and `swap swap` change nothing", () => {
    fc.assert(
      fc.property(fc.array(int32, { minLength: 2, maxLength: 20 }), (xs) => {
        const lits = xs.join(" ");
        const a = stackAfter(`${lits}`);
        return JSON.stringify(stackAfter(`${lits} dup drop`)) === JSON.stringify(a) && JSON.stringify(stackAfter(`${lits} swap swap`)) === JSON.stringify(a);
      }),
    );
  });

  it("arithmetic matches 32-bit two's-complement", () => {
    fc.assert(
      fc.property(int32, int32, (a, b) => {
        const s = stackAfter(`${a} ${b} + ${a} ${b} - ${a} ${b} *`) as number[];
        return s[0] === ((a + b) | 0) && s[1] === ((a - b) | 0) && s[2] === Math.imul(a, b);
      }),
    );
  });

  it("`/` and `mod` rebuild the dividend", () => {
    fc.assert(
      fc.property(small, small.filter((b) => b !== 0), (a, b) => {
        const [q, r] = stackAfter(`${a} ${b} / ${a} ${b} mod`) as number[];
        return q * b + r === a;
      }),
    );
  });

  it("`do … loop` runs limit − start times, `+loop` counts down inclusively", () => {
    fc.assert(
      fc.property(fc.integer({ min: -50, max: 50 }), fc.integer({ min: 1, max: 60 }), (start, n) => {
        const up = stackAfter(`: c ( -- n ) 0 ${start + n} ${start} do 1+ loop ; c`) as number[];
        const down = stackAfter(`: c ( -- n ) 0 ${start} ${start + n} do 1+ -1 +loop ; c`) as number[];
        return up[0] === n && down[0] === n + 1;
      }),
    );
  });

  it("`ms` wakes a task exactly on time", () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 500 }), { minLength: 1, maxLength: 8 }), (waits) => {
        const vm = new VM();
        const stamps: number[] = [];
        vm.out = () => stamps.push(vm.now);
        vm.run(waits.map((w) => `${w} ms 0 .`).join(" "));
        vm.advance(10_000);
        let t = 0;
        return waits.every((w, i) => {
          t += w;
          return stamps[i] === t;
        });
      }),
    );
  });

  it("tokens point back at their source text", () => {
    fc.assert(
      fc.property(fc.array(fc.constantFrom("dup", "1", "-7", "pwm!", "( a -- b )", "\\ note\n", '." hi"', "\n", "  "), { maxLength: 30 }), (parts) => {
        const src = parts.join(" ");
        return tokenize(src).every((t) => {
          const slice = src.slice(t.start, t.end);
          return t.kind === "string" ? slice.startsWith('."') : t.kind === "linecomment" ? slice.startsWith("\\") : slice === t.text;
        });
      }),
    );
  });
});
