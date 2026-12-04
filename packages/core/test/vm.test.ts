import { describe, expect, it } from "vitest";
import { VM } from "../src/forth/vm.ts";
import { Ghost } from "../src/ghost/runtime.ts";
import { BOARDS } from "../src/boards/boards.ts";
import { tokenize, parseStackComment } from "../src/forth/tokenize.ts";

/** Run `src` to completion on a fresh VM and return what it printed. */
function run(src: string, ms = 10_000): { out: string; vm: VM; errors: string[] } {
  let out = "";
  const vm = new VM({ out: (s) => (out += s) });
  const res = vm.run(src);
  if (!res.ok) return { out, vm, errors: res.errors.map((e) => e.message) };
  const errors = vm.advance(ms).map((e) => e.message);
  return { out, vm, errors };
}

describe("tokenizer", () => {
  it("keeps positions, comments and strings", () => {
    const t = tokenize(': x ( a -- b ) ." hi there" 1+ ; \\ done');
    expect(t.map((k) => k.kind)).toEqual(["word", "word", "comment", "string", "word", "word", "linecomment"]);
    expect(t[3].text).toBe("hi there");
    expect(t[4]).toMatchObject({ line: 1, col: 29 });
  });
  it("reads numbers in decimal and $hex", () => {
    expect(tokenize("42 -7 $ff foo").map((k) => k.kind)).toEqual(["number", "number", "number", "word"]);
  });
  it("parses stack comments", () => {
    expect(parseStackComment("( duty pin -- )")).toEqual({ in: ["duty", "pin"], out: [] });
    expect(parseStackComment("( just a note )")).toBeUndefined();
  });
});

describe("vm", () => {
  it("does arithmetic and prints", () => {
    expect(run("2 3 + . 10 3 - . 6 7 * . 17 5 / . 17 5 mod . -7 abs .").out).toBe("5 7 42 3 2 7 ");
  });

  it("compiles control flow", () => {
    const src = `
      : sign ( n -- ) dup 0< if drop ." neg " else 0= if ." zero " else ." pos " then then ;
      : count ( n -- ) 0 do i . loop ;
      : down ( -- ) 0 5 do i . -1 +loop ;
      : until5 ( -- ) 0 begin 1+ dup 5 = until . ;
      : while5 ( -- ) 0 begin dup 5 < while 1+ repeat . ;
      -3 sign 0 sign 9 sign 4 count down until5 while5`;
    expect(run(src).out).toBe("neg zero pos 0 1 2 3 5 4 3 2 1 0 5 5 ");
  });

  it("supports recursion, variables, constants and deferred words", () => {
    const src = `
      : fact ( n -- n! ) dup 1 > if dup 1- recurse * then ;
      variable total  5 total !  3 total +!
      7 constant seven
      defer greet  : hi ( -- ) ." hi " ;  ' hi is greet
      6 fact . total @ . seven . greet`;
    expect(run(src).out).toBe("720 8 7 hi ");
  });

  it("waits on the simulated clock without blocking", () => {
    const vm = new VM();
    let out = "";
    vm.out = (s) => (out += s);
    vm.run("1 . 500 ms 2 . 500 ms 3 .");
    vm.advance(0);
    expect(out).toBe("1 ");
    vm.advance(499);
    expect(out).toBe("1 ");
    vm.advance(500);
    expect(out).toBe("1 2 ");
    vm.advance(1000);
    expect(out).toBe("1 2 3 ");
  });

  it("haunts and banishes a background word", () => {
    const g = new Ghost(BOARDS["esp32-s3"]);
    g.load(": blink ( -- ) led toggle 100 ms ; ' blink haunt");
    g.advance(1000);
    const changes = g.board.events.filter((e) => e.pin === 5).length;
    expect(changes).toBeGreaterThanOrEqual(9);
    g.load("banish");
    g.advance(20);
    const before = g.board.events.length;
    g.advance(1000);
    expect(g.board.events.length).toBe(before);
  });

  it("updates a deferred word while its haunted behaviour is running", () => {
    let out = "";
    const vm = new VM({ out: (s) => (out += s) });
    const started = vm.run(`
      defer greeting
      : first ( -- ) ." first " ;
      : second ( -- ) ." second " ;
      ' first is greeting
      : speak ( -- ) greeting 1 ms ;
      ' speak haunt`);

    expect(started.ok).toBe(true);
    expect(vm.advance(0)).toEqual([]);
    expect(out).toBe("first ");
    const spiritTaskId = vm.spiritTaskState?.id;
    expect(spiritTaskId).toBeDefined();
    const outputBeforeChange = out.length;

    const changed = vm.run("' second is greeting");
    expect(changed.ok).toBe(true);
    expect(vm.advance(20)).toEqual([]);
    expect(out.slice(outputBeforeChange)).toMatch(/^(second )+$/);
    expect(vm.spiritTaskState?.id).toBe(spiritTaskId);
  });

  it("explains its errors", () => {
    expect(run("+").errors[0]).toMatch(/underflow in `\+`/);
    expect(run("1 0 /").errors[0]).toMatch(/division by zero/);
    expect(run(": spin ( -- ) begin again ; spin").errors[0]).toMatch(/busy loop/);
    expect(run("frobnicate").errors[0]).toMatch(/unknown word `frobnicate`/);
    expect(run("if").errors[0]).toMatch(/only works inside a definition/);
    expect(run(": x ( -- ) 1").errors[0]).toMatch(/never closed/);
  });

  it("drives the ghost board through board words", () => {
    const g = new Ghost(BOARDS.esp32);
    g.load("200 led pwm! onboard on 440 buzzer tone 90 servo servo!");
    g.advance(1);
    expect(g.board.brightness(25)).toBe(200);
    expect(g.board.brightness(2)).toBe(255);
    expect(g.board.state(18).freq).toBe(440);
    expect(g.board.state(13).angle).toBe(90);
  });

  it("models touch the way each chip reads it", () => {
    for (const [id, rises] of [["esp32-s3", true], ["esp32", false]] as const) {
      const g = new Ghost(BOARDS[id]);
      g.board.hand = 0;
      const idle = g.board.touchRead(4);
      g.board.hand = 1;
      const touched = g.board.touchRead(4);
      expect(touched > idle).toBe(rises);
    }
  });
});
