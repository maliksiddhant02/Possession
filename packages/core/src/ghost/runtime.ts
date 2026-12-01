// A ghost: one VM wired to one ghost board. The apps tick it from requestAnimationFrame; the Ward
// and the Familiar fast-forward it.

import { VM, type CompileResult, type ForthError, type VMOptions } from "../forth/vm.ts";
import type { BoardSpec } from "../boards/types.ts";
import { partPins } from "../boards/boards.ts";
import { GhostBoard, type InputScript } from "./board.ts";

export interface GhostOptions {
  guard?: VMOptions["guard"];
  script?: InputScript;
  seed?: number;
  out?: (text: string) => void;
  opBudget?: number;
}

export class Ghost {
  readonly spec: BoardSpec;
  readonly vm: VM;
  readonly board: GhostBoard;
  output = "";
  errors: ForthError[] = [];
  private outCb?: (text: string) => void;

  constructor(spec: BoardSpec, opts: GhostOptions = {}) {
    this.spec = spec;
    this.outCb = opts.out;
    this.vm = new VM({
      parts: partPins(spec),
      rgbPin: spec.rgbPin,
      guard: opts.guard,
      seed: opts.seed,
      out: (s) => {
        this.output += s;
        if (this.output.length > 20_000) this.output = this.output.slice(-10_000);
        this.outCb?.(s);
      },
    });
    this.board = new GhostBoard(spec, () => this.vm.now, { seed: opts.seed });
    this.board.script = opts.script;
    this.vm.io = this.board;
    if (opts.opBudget !== undefined) this.vm.opBudget = opts.opBudget;
  }

  get now() {
    return this.vm.now;
  }

  load(src: string): CompileResult {
    return this.vm.run(src);
  }

  /** Advance simulated time by `ms`, refreshing inputs every `step` ms. Returns new errors. */
  advance(ms: number, step = 10): ForthError[] {
    const end = this.vm.now + ms;
    const errs: ForthError[] = [];
    while (this.vm.now < end) {
      const next = Math.min(end, this.vm.now + step);
      this.board.applyInputs(this.vm.now);
      const e = this.vm.advance(next);
      if (e.length) {
        errs.push(...e);
        if (e.some((x) => x.code === "budget")) break;
      }
    }
    this.errors.push(...errs);
    return errs;
  }
}
