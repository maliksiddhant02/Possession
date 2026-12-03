// A small, resumable Forth VM. It compiles source to op arrays and runs them as cooperative tasks
// on a simulated clock, so `ms` never blocks: the ghost board advances time frame by frame, and
// the Ward fast-forwards it to rehearse a spell in microseconds of real time.
//
// The vocabulary is a portable "Possession tongue": standard Forth plus board words (`on`, `pwm!`,
// `touch@`…) and named parts (`led`, `pad`…). On real hardware the same words come from a prelude
// sent to the chip (see boards/prelude.ts), so one spell runs on any board that has the parts.

import { parseNumber, parseStackComment, tokenize, type Span, type Token } from "./tokenize.ts";
import { HABITS } from "../boards/prelude.ts";
import type { Cap } from "../boards/types.ts";

export type { Span };

export type Op =
  | { k: "lit"; v: number; at?: Span }
  | { k: "call"; w: Word; at?: Span }
  | { k: "jmp"; to: number; at?: Span }
  | { k: "jz"; to: number; at?: Span }
  | { k: "do"; at?: Span }
  | { k: "loop"; to: number; at?: Span }
  | { k: "plusloop"; to: number; at?: Span }
  | { k: "i"; at?: Span }
  | { k: "j"; at?: Span }
  | { k: "str"; s: string; at?: Span }
  | { k: "xt"; w: Word; at?: Span }
  | { k: "is"; w: Word; at?: Span }
  | { k: "setconst"; w: Word; at?: Span }
  | { k: "spirit"; n: number; at?: Span }
  | { k: "exit"; at?: Span };

export type WordKind = "prim" | "colon" | "const" | "var" | "defer";
export type WordGroup = "stack" | "math" | "logic" | "control" | "memory" | "io" | "time" | "board" | "spirit" | "part" | "user";

export interface StackEffect {
  in: string[];
  out: string[];
}

export interface Word {
  name: string;
  kind: WordKind;
  xt: number;
  group: WordGroup;
  run?: (vm: VM, t: Task) => void;
  /** For primitives: how many cells it takes and leaves, or "dynamic" when that depends on the data. */
  arity?: [number, number] | "dynamic";
  /** Board words: which stack slot (from the top, 0-based) holds the pin, and what the pin must be able to do. */
  pin?: { slot: number; cap: Cap };
  /** Declared with `( a b -- c )` right after the name. */
  effect?: StackEffect;
  code?: Op[];
  value?: number;
  target?: Word;
  doc?: string;
  user?: boolean;
  at?: Span;
}

export interface Frame {
  code: Op[];
  ip: number;
  word?: Word;
  loopBase: number;
}

export interface LoopFrame {
  index: number;
  limit: number;
}

export type TaskState = "ready" | "sleeping" | "done" | "error";

export interface Task {
  id: number;
  kind: "main" | "spirit";
  ds: number[];
  us: number[];
  rs: Frame[];
  ls: LoopFrame[];
  wake: number;
  state: TaskState;
  error?: ForthError;
  at?: Span;
  word?: Word;
  sliceOps: number;
}

export type ForthErrorCode =
  | "unknown"
  | "compile"
  | "underflow"
  | "overflow"
  | "div0"
  | "address"
  | "busy"
  | "budget"
  | "pin"
  | "nodevice"
  | "defer";

export class ForthError extends Error {
  readonly code: ForthErrorCode;
  readonly at?: Span;
  constructor(code: ForthErrorCode, message: string, at?: Span) {
    super(message);
    this.code = code;
    this.at = at;
  }
}

/** What board words drive. The ghost board implements it; so could a recorder or a real link. */
export interface BoardIO {
  digitalWrite(pin: number, level: 0 | 1): void;
  toggle(pin: number): void;
  pwmWrite(pin: number, duty: number): void;
  pwmRead(pin: number): number;
  touchRead(pin: number): number;
  pressed(pin: number): boolean;
  tone(pin: number, freq: number): void;
  quiet(pin: number): void;
  servo(pin: number, angle: number): void;
  rgb(r: number, g: number, b: number): void;
}

export interface VMOptions {
  io?: BoardIO;
  /** Named parts: `led` → 5, `pad` → 4… (from the board). */
  parts?: Record<string, number>;
  /** The onboard addressable RGB pin, if the board has one (`rgb!` uses it). */
  rgbPin?: number;
  /** Called before a board word touches a pin; throw to forbid it. */
  guard?: (pin: number, cap: Cap, word: string, at?: Span) => void;
  out?: (text: string) => void;
  seed?: number;
  maxDepth?: number;
  /** Ops one task may run without waiting before it counts as a busy loop that would freeze the chip. */
  sliceLimit?: number;
}

export interface CompileError {
  message: string;
  at?: Span;
}

export interface CompileResult {
  ok: boolean;
  errors: CompileError[];
  main: Op[];
  defined: Word[];
  tokens: Token[];
}

const CONTROL = new Set(["if", "else", "then", "begin", "until", "again", "while", "repeat", "do", "loop", "+loop", "i", "j", "exit", "recurse"]);
const PARSING = new Set([":", ";", "'", "[']", "is", "variable", "constant", "defer"]);
/** Words handled by the compiler rather than the dictionary, for the editor and the Ward. */
export const COMPILER_WORDS = [...CONTROL, ...PARSING];

export class VM {
  readonly dict = new Map<string, Word>();
  readonly xts: Word[] = [];
  readonly mem: number[] = [];
  tasks: Task[] = [];
  now = 0;
  /** Total ops run since the last reset (the Ward's rehearsal budget counts these). */
  ops = 0;
  opBudget = Infinity;
  /** The habits running side by side. The chip has the same number of places for them. */
  private spirits: (Word | undefined)[] = [];
  private souls = 0;
  io?: BoardIO;
  parts: Record<string, number>;
  rgbPin?: number;
  guard?: VMOptions["guard"];
  out: (text: string) => void;
  maxDepth: number;
  sliceLimit: number;
  private seed: number;
  private nextTaskId = 1;
  private spiritTasks: Task[] = [];

  constructor(opts: VMOptions = {}) {
    this.io = opts.io;
    this.parts = opts.parts ?? {};
    this.rgbPin = opts.rgbPin;
    this.guard = opts.guard;
    this.out = opts.out ?? (() => {});
    this.seed = (opts.seed ?? 0x5eed) >>> 0;
    this.maxDepth = opts.maxDepth ?? 64;
    this.sliceLimit = opts.sliceLimit ?? 200_000;
    installPrimitives(this);
    for (const [name, pin] of Object.entries(this.parts)) {
      this.define({ name, kind: "const", value: pin, group: "part", doc: `the ${name} on this board (pin ${pin})` });
    }
  }

  // ── dictionary ──────────────────────────────────────────────────────────

  define(w: Omit<Word, "xt">): Word {
    const word = { ...w, xt: this.xts.length } as Word;
    this.xts.push(word);
    this.dict.set(word.name.toLowerCase(), word);
    return word;
  }

  find(name: string): Word | undefined {
    return this.dict.get(name.toLowerCase());
  }

  // ── stack helpers (used by primitives) ─────────────────────────────────

  push(t: Task, n: number) {
    if (t.ds.length >= this.maxDepth) throw new ForthError("overflow", `stack overflow: more than ${this.maxDepth} values`, t.at);
    t.ds.push(n | 0);
  }

  pop(t: Task, word = "?"): number {
    const v = t.ds.pop();
    if (v === undefined) throw new ForthError("underflow", `stack underflow in \`${word}\`: it needs a value and the stack is empty`, t.at);
    return v;
  }

  need(t: Task, n: number, word: string) {
    if (t.ds.length < n) {
      throw new ForthError(
        "underflow",
        `stack underflow in \`${word}\`: it needs ${n} value${n > 1 ? "s" : ""}, found ${t.ds.length}`,
        t.at,
      );
    }
  }

  random(n: number): number {
    // mulberry32: deterministic, so a rehearsal replays exactly.
    this.seed = (this.seed + 0x6d2b79f5) >>> 0;
    let x = this.seed;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    const r = ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    return n <= 0 ? 0 : Math.floor(r * n);
  }

  checkPin(t: Task, pin: number, cap: Cap, word: string) {
    if (!this.io) throw new ForthError("nodevice", `\`${word}\` needs a board, and none is attached`, t.at);
    this.guard?.(pin, cap, word, t.at);
  }

  // ── compiler ───────────────────────────────────────────────────────────

  compile(src: string): CompileResult {
    const tokens = tokenize(src);
    const errors: CompileError[] = [];
    const main: Op[] = [];
    const defined: Word[] = [];
    let cur: { word: Word; code: Op[] } | null = null;
    const cs: { kind: "if" | "else" | "begin" | "while" | "do"; at: number; span: Span; word: string }[] = [];
    const code = () => (cur ? cur.code : main);
    const emit = (op: Op) => code().push(op);
    const err = (message: string, at?: Span) => errors.push({ message, at });

    const words = tokens.filter((t) => t.kind !== "linecomment");
    for (let i = 0; i < words.length; i++) {
      const tok = words[i];
      if (tok.kind === "comment") continue;
      if (tok.kind === "string") {
        emit({ k: "str", s: tok.text, at: tok });
        continue;
      }
      if (tok.kind === "number") {
        emit({ k: "lit", v: parseNumber(tok.text)!, at: tok });
        continue;
      }
      const name = tok.text.toLowerCase();
      const nextName = (what: string): Token | undefined => {
        const n = words[i + 1];
        if (!n || n.kind !== "word") {
          err(`\`${tok.text}\` needs ${what} after it`, tok);
          return undefined;
        }
        i++;
        return n;
      };
      const needDef = () => {
        if (!cur) {
          err(`\`${tok.text}\` only works inside a definition (between \`:\` and \`;\`)`, tok);
          return false;
        }
        return true;
      };

      switch (name) {
        case ":": {
          if (cur) {
            err(`\`:\` inside the definition of \`${cur.word.name}\`: close it with \`;\` first`, tok);
            break;
          }
          const n = nextName("a name");
          if (!n) break;
          const word: Word = { name: n.text, kind: "colon", xt: -1, group: "user", code: [], user: true, at: n };
          const c = words[i + 1];
          if (c && c.kind === "comment") {
            const eff = parseStackComment(c.text);
            if (eff) word.effect = eff;
          }
          cur = { word, code: word.code! };
          break;
        }
        case ";": {
          if (!cur) {
            err("`;` without a matching `:`", tok);
            break;
          }
          if (cs.length) {
            const open = cs[cs.length - 1];
            err(`\`${open.word}\` in \`${cur.word.name}\` is never closed`, open.span);
            cs.length = 0;
          }
          emit({ k: "exit", at: tok });
          const w = this.define({ ...cur.word });
          // Ops that recursed captured the provisional object; point them at the real word.
          for (const op of w.code!) if (op.k === "call" && op.w === cur.word) op.w = w;
          defined.push(w);
          cur = null;
          break;
        }
        case "'":
        case "[']": {
          const n = nextName("a word name");
          if (!n) break;
          const w = this.find(n.text);
          if (!w) err(`unknown word \`${n.text}\``, n);
          else emit({ k: "xt", w, at: n });
          break;
        }
        case "is": {
          const n = nextName("the name of a deferred word");
          if (!n) break;
          const w = this.find(n.text);
          if (!w || w.kind !== "defer") err(`\`is\` needs a deferred word; \`${n.text}\` isn't one`, n);
          else emit({ k: "is", w, at: n });
          break;
        }
        case "variable":
        case "constant":
        case "defer": {
          if (cur) {
            err(`define \`${tok.text}\`s outside definitions`, tok);
            break;
          }
          const n = nextName("a name");
          if (!n) break;
          if (name === "variable") {
            this.mem.push(0);
            defined.push(this.define({ name: n.text, kind: "var", value: this.mem.length - 1, group: "user", user: true, at: n }));
          } else if (name === "constant") {
            const w = this.define({ name: n.text, kind: "const", value: 0, group: "user", user: true, at: n });
            defined.push(w);
            emit({ k: "setconst", w, at: n });
          } else {
            defined.push(this.define({ name: n.text, kind: "defer", group: "user", user: true, at: n }));
          }
          break;
        }
        case "if":
          if (!needDef()) break;
          cs.push({ kind: "if", at: code().length, span: tok, word: "if" });
          emit({ k: "jz", to: -1, at: tok });
          break;
        case "else": {
          if (!needDef()) break;
          const c = cs.pop();
          if (!c || c.kind !== "if") {
            err("`else` without `if`", tok);
            break;
          }
          cs.push({ kind: "else", at: code().length, span: tok, word: "if" });
          emit({ k: "jmp", to: -1, at: tok });
          (code()[c.at] as { to: number }).to = code().length;
          break;
        }
        case "then": {
          if (!needDef()) break;
          const c = cs.pop();
          if (!c || (c.kind !== "if" && c.kind !== "else")) {
            err("`then` without `if`", tok);
            break;
          }
          (code()[c.at] as { to: number }).to = code().length;
          break;
        }
        case "begin":
          if (!needDef()) break;
          cs.push({ kind: "begin", at: code().length, span: tok, word: "begin" });
          break;
        case "until":
        case "again": {
          if (!needDef()) break;
          const c = cs.pop();
          if (!c || c.kind !== "begin") {
            err(`\`${tok.text}\` without \`begin\``, tok);
            break;
          }
          emit(name === "until" ? { k: "jz", to: c.at, at: tok } : { k: "jmp", to: c.at, at: tok });
          break;
        }
        case "while":
          if (!needDef()) break;
          if (cs[cs.length - 1]?.kind !== "begin") {
            err("`while` without `begin`", tok);
            break;
          }
          cs.push({ kind: "while", at: code().length, span: tok, word: "while" });
          emit({ k: "jz", to: -1, at: tok });
          break;
        case "repeat": {
          if (!needDef()) break;
          const w = cs.pop();
          const b = cs.pop();
          if (!w || w.kind !== "while" || !b || b.kind !== "begin") {
            err("`repeat` without `begin … while`", tok);
            break;
          }
          emit({ k: "jmp", to: b.at, at: tok });
          (code()[w.at] as { to: number }).to = code().length;
          break;
        }
        case "do":
          if (!needDef()) break;
          emit({ k: "do", at: tok });
          cs.push({ kind: "do", at: code().length, span: tok, word: "do" });
          break;
        case "loop":
        case "+loop": {
          if (!needDef()) break;
          const c = cs.pop();
          if (!c || c.kind !== "do") {
            err(`\`${tok.text}\` without \`do\``, tok);
            break;
          }
          emit(name === "loop" ? { k: "loop", to: c.at, at: tok } : { k: "plusloop", to: c.at, at: tok });
          break;
        }
        case "i":
        case "j":
          if (!needDef()) break;
          emit({ k: name, at: tok });
          break;
        case "exit":
          if (!needDef()) break;
          emit({ k: "exit", at: tok });
          break;
        case "recurse":
          if (!needDef()) break;
          emit({ k: "call", w: cur!.word, at: tok });
          break;
        default: {
          const w = this.find(tok.text);
          if (!w) err(`unknown word \`${tok.text}\``, tok);
          else emit({ k: "call", w, at: tok });
        }
      }
    }
    if (cur) err(`the definition of \`${cur.word.name}\` is never closed with \`;\``, cur.word.at);
    return { ok: errors.length === 0, errors, main, defined, tokens };
  }

  // ── running ────────────────────────────────────────────────────────────

  /** Compile and queue `src` as a task. Definitions take effect immediately. */
  run(src: string): CompileResult & { task?: Task } {
    const res = this.compile(src);
    if (!res.ok) return res;
    if (!res.main.length) return res;
    const task = this.spawn("main", res.main);
    return { ...res, task };
  }

  spawn(kind: Task["kind"], code: Op[]): Task {
    const task: Task = {
      id: this.nextTaskId++,
      kind,
      ds: [],
      us: [],
      rs: [{ code, ip: 0, loopBase: 0 }],
      ls: [],
      wake: this.now,
      state: "ready",
      sliceOps: 0,
    };
    this.tasks.push(task);
    return task;
  }

  /** Run this word over and over, instead of any others. */
  haunt(word: Word) {
    this.banish();
    this.hauntToo(word);
  }

  /** Run this word over and over, alongside the others. */
  hauntToo(word: Word) {
    const n = this.souls++ % HABITS;
    this.spirits[n] = word;
    const t = this.spiritTasks[n];
    if (!t || t.state === "done" || t.state === "error") this.spiritTasks[n] = this.spawn("spirit", [{ k: "spirit", n }, { k: "jmp", to: 0 }]);
  }

  banish() {
    this.spirits = [];
    this.souls = 0;
  }

  get spirit(): Word | undefined {
    return this.spirits[0];
  }

  get spiritTaskState(): Task | undefined {
    return this.spiritTasks[0];
  }

  /** Run every task whose time has come, up to simulated time `target` (ms). */
  advance(target: number): ForthError[] {
    const errors: ForthError[] = [];
    for (;;) {
      let next: Task | undefined;
      for (const t of this.tasks) {
        if ((t.state === "ready" || t.state === "sleeping") && t.wake <= target && (!next || t.wake < next.wake)) next = t;
      }
      if (!next) break;
      this.now = Math.max(this.now, next.wake);
      next.state = "ready";
      next.sliceOps = 0;
      try {
        this.exec(next);
      } catch (e) {
        const fe = e instanceof ForthError ? e : new ForthError("compile", String(e), next.at);
        next.state = "error";
        next.error = fe;
        errors.push(fe);
        if (fe.code === "budget") break;
      }
    }
    this.now = Math.max(this.now, target);
    this.tasks = this.tasks.filter((t) => t.state === "ready" || t.state === "sleeping" || this.spiritTasks.includes(t));
    return errors;
  }

  /** True while any task still has work (sleeping counts). */
  get busy(): boolean {
    return this.tasks.some((t) => t.state === "ready" || t.state === "sleeping");
  }

  sleep(t: Task, ms: number) {
    t.wake = this.now + Math.max(0, ms | 0);
    t.state = "sleeping";
  }

  private callWord(t: Task, w: Word) {
    switch (w.kind) {
      case "prim":
        t.word = w;
        w.run!(this, t);
        return;
      case "colon":
        if (t.rs.length > 256) throw new ForthError("overflow", `return stack overflow in \`${w.name}\` (runaway recursion?)`, t.at);
        t.rs.push({ code: w.code!, ip: 0, word: w, loopBase: t.ls.length });
        return;
      case "const":
        this.push(t, w.value!);
        return;
      case "var":
        this.push(t, w.value!);
        return;
      case "defer":
        if (!w.target) throw new ForthError("defer", `deferred word \`${w.name}\` was never set with \`is\``, t.at);
        this.callWord(t, w.target);
        return;
    }
  }

  private exec(t: Task) {
    while (t.state === "ready") {
      const frame = t.rs[t.rs.length - 1];
      if (!frame) {
        t.state = "done";
        return;
      }
      if (frame.ip >= frame.code.length) {
        t.rs.pop();
        t.ls.length = frame.loopBase;
        continue;
      }
      const op = frame.code[frame.ip++];
      t.at = op.at ?? t.at;
      if (++this.ops > this.opBudget) throw new ForthError("budget", "rehearsal budget spent: this spell does too much work", t.at);
      if (++t.sliceOps > this.sliceLimit) {
        throw new ForthError("busy", "busy loop: this code never waits (`ms`), so the chip would freeze", t.at);
      }
      switch (op.k) {
        case "lit":
          this.push(t, op.v);
          break;
        case "call":
          this.callWord(t, op.w);
          break;
        case "jmp":
          frame.ip = op.to;
          break;
        case "jz":
          if (this.pop(t, "if") === 0) frame.ip = op.to;
          break;
        case "do": {
          this.need(t, 2, "do");
          const start = t.ds.pop()!;
          const limit = t.ds.pop()!;
          t.ls.push({ index: start, limit });
          break;
        }
        case "loop":
        case "plusloop": {
          const lf = t.ls[t.ls.length - 1];
          if (!lf) throw new ForthError("compile", "`loop` without a running `do`", op.at);
          const step = op.k === "loop" ? 1 : this.pop(t, "+loop");
          const before = lf.index - lf.limit;
          lf.index = (lf.index + step) | 0;
          const after = lf.index - lf.limit;
          if (before < 0 === after < 0 && step !== 0) frame.ip = op.to;
          else t.ls.pop();
          break;
        }
        case "i":
        case "j": {
          const lf = t.ls[t.ls.length - (op.k === "i" ? 1 : 2)];
          if (!lf) throw new ForthError("compile", `\`${op.k}\` outside a \`do\` loop`, op.at);
          this.push(t, lf.index);
          break;
        }
        case "str":
          this.out(op.s);
          break;
        case "xt":
          this.push(t, op.w.xt);
          break;
        case "is": {
          const xt = this.pop(t, "is");
          const w = this.xts[xt];
          if (!w) throw new ForthError("address", `\`is\`: ${xt} is not an execution token`, op.at);
          op.w.target = w;
          break;
        }
        case "setconst":
          op.w.value = this.pop(t, "constant");
          break;
        case "spirit": {
          // Run the haunted word, then rest one tick before the next round (the prelude does
          // `begin habits n cells + @ execute pause again` on the chip).
          const w = this.spirits[op.n];
          if (w) t.rs.push({ code: [{ k: "call", w }, { k: "call", w: this.find("pause")! }], ip: 0, loopBase: t.ls.length });
          else this.sleep(t, 10);
          break;
        }
        case "exit":
          t.rs.pop();
          t.ls.length = frame.loopBase;
          break;
      }
    }
  }
}

// ── primitives ────────────────────────────────────────────────────────────

type PrimDef = {
  name: string;
  group: Word["group"];
  arity: [number, number] | "dynamic";
  doc: string;
  run: (vm: VM, t: Task) => void;
  pin?: { slot: number; cap: Cap };
  aliases?: string[];
};

function installPrimitives(vm: VM) {
  const P = (d: PrimDef) => {
    const word = vm.define({ name: d.name, kind: "prim", group: d.group, arity: d.arity, doc: d.doc, run: d.run, pin: d.pin });
    for (const a of d.aliases ?? []) vm.dict.set(a, word);
  };
  const pop = (t: Task, name: string) => vm.pop(t, name);
  const bin = (name: string, group: Word["group"], doc: string, f: (a: number, b: number) => number) =>
    P({
      name,
      group,
      arity: [2, 1],
      doc,
      run: (v, t) => {
        v.need(t, 2, name);
        const b = t.ds.pop()!;
        const a = t.ds.pop()!;
        v.push(t, f(a, b));
      },
    });
  const un = (name: string, group: Word["group"], doc: string, f: (a: number) => number) =>
    P({ name, group, arity: [1, 1], doc, run: (v, t) => v.push(t, f(pop(t, name))) });
  const flag = (b: boolean) => (b ? -1 : 0);

  // stack
  P({ name: "dup", group: "stack", arity: [1, 2], doc: "( a -- a a ) copy the top", run: (v, t) => { v.need(t, 1, "dup"); v.push(t, t.ds[t.ds.length - 1]); } });
  P({ name: "drop", group: "stack", arity: [1, 0], doc: "( a -- ) throw the top away", run: (_v, t) => { pop(t, "drop"); } });
  P({ name: "swap", group: "stack", arity: [2, 2], doc: "( a b -- b a )", run: (v, t) => { v.need(t, 2, "swap"); const n = t.ds.length; [t.ds[n - 1], t.ds[n - 2]] = [t.ds[n - 2], t.ds[n - 1]]; } });
  P({ name: "over", group: "stack", arity: [2, 3], doc: "( a b -- a b a )", run: (v, t) => { v.need(t, 2, "over"); v.push(t, t.ds[t.ds.length - 2]); } });
  P({ name: "rot", group: "stack", arity: [3, 3], doc: "( a b c -- b c a )", run: (v, t) => { v.need(t, 3, "rot"); const a = t.ds.splice(t.ds.length - 3, 1)[0]; t.ds.push(a); } });
  P({ name: "-rot", group: "stack", arity: [3, 3], doc: "( a b c -- c a b )", run: (v, t) => { v.need(t, 3, "-rot"); const c = t.ds.pop()!; t.ds.splice(t.ds.length - 2, 0, c); } });
  P({ name: "nip", group: "stack", arity: [2, 1], doc: "( a b -- b )", run: (v, t) => { v.need(t, 2, "nip"); t.ds.splice(t.ds.length - 2, 1); } });
  P({ name: "tuck", group: "stack", arity: [2, 3], doc: "( a b -- b a b )", run: (v, t) => { v.need(t, 2, "tuck"); const b = t.ds[t.ds.length - 1]; t.ds.splice(t.ds.length - 2, 0, b); } });
  P({ name: "2dup", group: "stack", arity: [2, 4], doc: "( a b -- a b a b )", run: (v, t) => { v.need(t, 2, "2dup"); const n = t.ds.length; v.push(t, t.ds[n - 2]); v.push(t, t.ds[n - 1]); } });
  P({ name: "2drop", group: "stack", arity: [2, 0], doc: "( a b -- )", run: (v, t) => { v.need(t, 2, "2drop"); t.ds.length -= 2; } });
  P({ name: "?dup", group: "stack", arity: "dynamic", doc: "( a -- a a | 0 ) copy the top unless it is zero", run: (v, t) => { v.need(t, 1, "?dup"); const a = t.ds[t.ds.length - 1]; if (a !== 0) v.push(t, a); } });
  P({ name: "depth", group: "stack", arity: "dynamic", doc: "( -- n ) how many values are on the stack", run: (v, t) => v.push(t, t.ds.length) });
  P({ name: ">r", group: "stack", arity: [1, 0], doc: "( a -- ) move to the return stack", run: (_v, t) => { t.us.push(pop(t, ">r")); } });
  P({ name: "r>", group: "stack", arity: [0, 1], doc: "( -- a ) move back from the return stack", run: (v, t) => { const a = t.us.pop(); if (a === undefined) throw new ForthError("underflow", "`r>` with nothing on the return stack", t.at); v.push(t, a); } });
  P({ name: "r@", group: "stack", arity: [0, 1], doc: "( -- a ) copy from the return stack", run: (v, t) => { const a = t.us[t.us.length - 1]; if (a === undefined) throw new ForthError("underflow", "`r@` with nothing on the return stack", t.at); v.push(t, a); } });

  // math
  bin("+", "math", "( a b -- a+b )", (a, b) => (a + b) | 0);
  bin("-", "math", "( a b -- a-b )", (a, b) => (a - b) | 0);
  bin("*", "math", "( a b -- a*b )", (a, b) => Math.imul(a, b));
  const div = (name: string, f: (a: number, b: number) => number) =>
    P({
      name,
      group: "math",
      arity: [2, 1],
      doc: name === "/" ? "( a b -- a/b ) whole-number division" : "( a b -- remainder )",
      run: (v, t) => {
        v.need(t, 2, name);
        const b = t.ds.pop()!;
        const a = t.ds.pop()!;
        if (b === 0) throw new ForthError("div0", `division by zero in \`${name}\``, t.at);
        v.push(t, f(a, b));
      },
    });
  div("/", (a, b) => Math.trunc(a / b) | 0);
  div("mod", (a, b) => a % b | 0);
  P({
    name: "*/",
    group: "math",
    arity: [3, 1],
    doc: "( a b c -- a*b/c ) scale without overflowing in between",
    run: (v, t) => {
      v.need(t, 3, "*/");
      const c = t.ds.pop()!;
      const b = t.ds.pop()!;
      const a = t.ds.pop()!;
      if (c === 0) throw new ForthError("div0", "division by zero in `*/`", t.at);
      v.push(t, Math.trunc((a * b) / c) | 0);
    },
  });
  un("negate", "math", "( a -- -a )", (a) => -a | 0);
  un("abs", "math", "( a -- |a| )", (a) => Math.abs(a) | 0);
  un("1+", "math", "( a -- a+1 )", (a) => (a + 1) | 0);
  un("1-", "math", "( a -- a-1 )", (a) => (a - 1) | 0);
  un("2*", "math", "( a -- a*2 )", (a) => (a << 1) | 0);
  un("2/", "math", "( a -- a/2 )", (a) => a >> 1);
  bin("min", "math", "( a b -- smaller )", Math.min);
  bin("max", "math", "( a b -- larger )", Math.max);
  P({
    name: "random",
    group: "math",
    arity: [1, 1],
    doc: "( n -- r ) a random number from 0 to n-1",
    run: (v, t) => v.push(t, v.random(pop(t, "random"))),
  });

  // logic
  bin("=", "logic", "( a b -- flag ) equal?", (a, b) => flag(a === b));
  bin("<>", "logic", "( a b -- flag ) different?", (a, b) => flag(a !== b));
  bin("<", "logic", "( a b -- flag ) a less than b?", (a, b) => flag(a < b));
  bin(">", "logic", "( a b -- flag ) a greater than b?", (a, b) => flag(a > b));
  bin("<=", "logic", "( a b -- flag )", (a, b) => flag(a <= b));
  bin(">=", "logic", "( a b -- flag )", (a, b) => flag(a >= b));
  un("0=", "logic", "( a -- flag ) zero?", (a) => flag(a === 0));
  un("0<", "logic", "( a -- flag ) negative?", (a) => flag(a < 0));
  un("0>", "logic", "( a -- flag ) positive?", (a) => flag(a > 0));
  bin("and", "logic", "( a b -- a&b )", (a, b) => a & b);
  bin("or", "logic", "( a b -- a|b )", (a, b) => a | b);
  bin("xor", "logic", "( a b -- a^b )", (a, b) => a ^ b);
  un("invert", "logic", "( a -- ~a ) flip every bit", (a) => ~a);
  bin("lshift", "logic", "( a n -- a<<n )", (a, n) => a << n);
  bin("rshift", "logic", "( a n -- a>>>n )", (a, n) => (a >>> n) | 0);
  P({ name: "true", group: "logic", arity: [0, 1], doc: "( -- -1 )", run: (v, t) => v.push(t, -1) });
  P({ name: "false", group: "logic", arity: [0, 1], doc: "( -- 0 )", run: (v, t) => v.push(t, 0) });
  P({
    name: "within",
    group: "logic",
    arity: [3, 1],
    doc: "( n lo hi -- flag ) lo <= n < hi?",
    run: (v, t) => {
      v.need(t, 3, "within");
      const hi = t.ds.pop()!;
      const lo = t.ds.pop()!;
      const n = t.ds.pop()!;
      v.push(t, flag(n >= lo && n < hi));
    },
  });

  // memory
  const addr = (v: VM, t: Task, a: number, name: string) => {
    if (a < 0 || a >= v.mem.length) throw new ForthError("address", `\`${name}\`: ${a} is not a variable's address`, t.at);
    return a;
  };
  P({ name: "@", group: "memory", arity: [1, 1], doc: "( addr -- n ) read a variable", run: (v, t) => v.push(t, v.mem[addr(v, t, pop(t, "@"), "@")]) });
  P({ name: "!", group: "memory", arity: [2, 0], doc: "( n addr -- ) write a variable", run: (v, t) => { v.need(t, 2, "!"); const a = addr(v, t, t.ds.pop()!, "!"); v.mem[a] = t.ds.pop()!; } });
  P({ name: "+!", group: "memory", arity: [2, 0], doc: "( n addr -- ) add to a variable", run: (v, t) => { v.need(t, 2, "+!"); const a = addr(v, t, t.ds.pop()!, "+!"); v.mem[a] = (v.mem[a] + t.ds.pop()!) | 0; } });

  // io
  P({ name: ".", group: "io", arity: [1, 0], doc: "( n -- ) print a number", run: (v, t) => v.out(`${pop(t, ".")} `) });
  P({ name: ".s", group: "io", arity: [0, 0], doc: "( -- ) show the stack without changing it", run: (v, t) => v.out(`<${t.ds.length}> ${t.ds.join(" ")} `) });
  P({ name: "emit", group: "io", arity: [1, 0], doc: "( c -- ) print a character", run: (v, t) => v.out(String.fromCharCode(pop(t, "emit"))) });
  P({ name: "cr", group: "io", arity: [0, 0], doc: "( -- ) new line", run: (v) => v.out("\n") });
  P({ name: "space", group: "io", arity: [0, 0], doc: "( -- ) print a space", run: (v) => v.out(" ") });
  P({ name: "execute", group: "control", arity: "dynamic", doc: "( xt -- ) run a word from its execution token", run: (v, t) => { const xt = pop(t, "execute"); const w = v.xts[xt]; if (!w) throw new ForthError("address", `\`execute\`: ${xt} is not an execution token`, t.at); t.rs.push({ code: [{ k: "call", w }], ip: 0, loopBase: t.ls.length }); } });

  // time
  P({ name: "ms", group: "time", arity: [1, 0], doc: "( n -- ) wait n milliseconds (other tasks run meanwhile)", run: (v, t) => v.sleep(t, pop(t, "ms")) });
  P({ name: "pause", group: "time", arity: [0, 0], doc: "( -- ) let other tasks run for a moment", run: (v, t) => v.sleep(t, 1) });
  P({ name: "ticks", group: "time", arity: [0, 1], doc: "( -- ms ) milliseconds since the spirit woke", run: (v, t) => v.push(t, Math.floor(v.now)) });

  // board
  const pinned = (name: string, cap: Cap, arity: [number, number], doc: string, aliases: string[], f: (v: VM, t: Task, pin: number) => void) =>
    P({
      name,
      group: "board",
      arity,
      doc,
      aliases,
      pin: { slot: 0, cap },
      run: (v, t) => {
        v.need(t, arity[0], name);
        const pin = t.ds.pop()!;
        v.checkPin(t, pin, cap, name);
        f(v, t, pin);
      },
    });
  pinned("on", "out", [1, 0], "( pin -- ) switch a pin on", [], (v, _t, p) => v.io!.digitalWrite(p, 1));
  pinned("off", "out", [1, 0], "( pin -- ) switch a pin off", [], (v, _t, p) => v.io!.digitalWrite(p, 0));
  pinned("toggle", "out", [1, 0], "( pin -- ) flip a pin", [], (v, _t, p) => v.io!.toggle(p));
  pinned("pwm!", "pwm", [2, 0], "( duty pin -- ) dim a pin: 0 is off, 255 is full", ["glow"], (v, t, p) =>
    v.io!.pwmWrite(p, Math.max(0, Math.min(255, t.ds.pop()!))),
  );
  pinned("pwm@", "pwm", [1, 1], "( pin -- duty ) the last value written to a pin: brightness, tone or angle", [], (v, t, p) => v.push(t, v.io!.pwmRead(p)));
  pinned("touch@", "touch", [1, 1], "( pin -- n ) read a capacitive touch pad", ["feel"], (v, t, p) => v.push(t, v.io!.touchRead(p)));
  pinned("pressed?", "in", [1, 1], "( pin -- flag ) is the button held down?", [], (v, t, p) => v.push(t, v.io!.pressed(p) ? -1 : 0));
  pinned("tone", "out", [2, 0], "( freq pin -- ) play a square-wave tone", ["wail"], (v, t, p) => v.io!.tone(p, Math.max(0, t.ds.pop()!)));
  pinned("quiet", "out", [1, 0], "( pin -- ) stop the tone", ["hush"], (v, _t, p) => v.io!.quiet(p));
  pinned("servo!", "out", [2, 0], "( angle pin -- ) turn a servo, 0 to 180 degrees", [], (v, t, p) =>
    v.io!.servo(p, Math.max(0, Math.min(180, t.ds.pop()!))),
  );
  P({
    name: "rgb!",
    group: "board",
    arity: [3, 0],
    doc: "( r g b -- ) colour the onboard RGB LED, each 0 to 255",
    run: (v, t) => {
      v.need(t, 3, "rgb!");
      const b = t.ds.pop()!;
      const g = t.ds.pop()!;
      const r = t.ds.pop()!;
      if (v.rgbPin === undefined) throw new ForthError("pin", "this board has no onboard RGB LED", t.at);
      v.checkPin(t, v.rgbPin, "rgb", "rgb!");
      const c = (n: number) => Math.max(0, Math.min(255, n));
      v.io!.rgb(c(r), c(g), c(b));
    },
  });

  // spirit
  const habit = (name: string, doc: string, start: (v: VM, w: Word) => void) =>
    P({
      name,
      group: "spirit",
      arity: [1, 0],
      doc,
      run: (v, t) => {
        const xt = pop(t, name);
        const w = v.xts[xt];
        if (!w) throw new ForthError("address", `\`${name}\`: ${xt} is not an execution token (use \`' word ${name}\`)`, t.at);
        start(v, w);
      },
    });
  habit("haunt", "( xt -- ) run a word over and over in the background: the spirit's habit", (v, w) => v.haunt(w));
  habit("haunt-too", "( xt -- ) run another word in the background, alongside the ones already there", (v, w) => v.hauntToo(w));
  P({ name: "banish", group: "spirit", arity: [0, 0], doc: "( -- ) stop every background habit", run: (v) => v.banish() });
}
