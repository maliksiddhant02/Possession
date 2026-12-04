// The Ward: nothing reaches real hardware unless it passes here. Seven checks, each with a reason a
// person can read:
//   wire       the chip receives the same complete lines the Ward checked
//   words      every word exists (and a missing part gets a suggestion)
//   caps       every pin it names can do what it asks (no dimming D13 on an Uno)
//   pins       it only touches pins it declared (its manifest), like app permissions
//   stack      each definition leaves the stack the way its ( before -- after ) comment says
//   loops      every loop and every haunted word waits (`ms`), so the chip can't freeze
//   rehearsal  it runs on the ghost board for a few simulated seconds without an error

import { VM, ForthError, type CompileResult, type Op, type Span, type Word } from "../forth/vm.ts";
import { parseStackComment } from "../forth/tokenize.ts";
import type { BoardSpec, Cap, PartId } from "../boards/types.ts";
import { capVerb, capWords, partPins, pinName, pinTable } from "../boards/boards.ts";
import { Ghost } from "../ghost/runtime.ts";
import { standardScript, type InputScript } from "../ghost/board.ts";
import { wireSafetyReasons } from "../transport/wire.ts";

export type CheckId = "wire" | "words" | "caps" | "pins" | "stack" | "loops" | "rehearsal";

export interface WardCheck {
  id: CheckId;
  label: string;
  ok: boolean;
  /** Passed, but with something worth knowing. */
  warn?: boolean;
  detail: string;
  at?: Span;
  items?: string[];
}

/** Pins a spell may use, and how. */
export type Manifest = Record<number, Cap[]>;

export interface PinUse {
  pin: number;
  cap: Cap;
  word: string;
  part?: PartId;
  at?: Span;
}

export interface PinRequest {
  pin: number;
  name: string;
  caps: Cap[];
  part?: PartId;
  words: string[];
}

export interface WordInfo {
  name: string;
  declared?: string;
  inferred?: string;
  ok: boolean;
  note?: string;
  at?: Span;
}

export interface Rehearsal {
  ms: number;
  ops: number;
  events: number;
  output: string;
  errors: string[];
  pinsTouched: number[];
}

export interface WardReport {
  ok: boolean;
  /** Exactly the text that was checked, and for which board: casting anything else is refused. */
  spell: string;
  board: BoardSpec["id"];
  checks: WardCheck[];
  reasons: string[];
  requested: PinRequest[];
  manifest: Manifest;
  words: WordInfo[];
  hauntedWords: string[];
  dynamicPins: boolean;
  rehearsal?: Rehearsal;
  compile: CompileResult;
  /** The first failing check, for the planchette's "NO". */
  firstFailure?: WardCheck;
}

export interface WardOptions {
  /** Pins granted to the spell. Omit to grant exactly what the spell names (the UI shows them). */
  manifest?: Manifest;
  rehearsalMs?: number;
  script?: InputScript;
  /** Fail definitions that have no ( -- ) comment. Conjured spells must declare; hand-typed may not. */
  requireEffects?: boolean;
  opBudget?: number;
}

const LABELS: Record<CheckId, string> = {
  wire: "Chip receives what was checked",
  words: "Every word is known",
  caps: "Pins can do what's asked",
  pins: "Only granted pins",
  stack: "Stack effects add up",
  loops: "Every loop rests",
  rehearsal: "Ghost rehearsal",
};

const PART_HINT: Record<PartId, string> = {
  led: "external LED",
  onboard: "onboard LED",
  pad: "touch pad (no capacitive touch)",
  button: "button",
  buzzer: "buzzer",
  servo: "servo",
};

export function ward(spell: string, board: BoardSpec, opts: WardOptions = {}): WardReport {
  const checks: WardCheck[] = [];
  const add = (c: Omit<WardCheck, "label">) => checks.push({ ...c, label: LABELS[c.id] });
  const pins = pinTable(board);
  const parts = partPins(board);
  const partByPin = new Map(Object.entries(parts).map(([k, v]) => [v, k as PartId]));
  let requested: PinRequest[] = [];
  let manifest: Manifest = {};
  const words: WordInfo[] = [];
  const hauntedWords: string[] = [];
  let dynamicPins = false;

  const vm = new VM({ parts, rgbPin: board.rgbPin });
  const compile = vm.compile(spell);

  // 1 · wire format ────────────────────────────────────────────────────────
  const wireProblems = wireSafetyReasons(spell);
  if (wireProblems.length) {
    add({ id: "wire", ok: false, detail: wireProblems[0], items: wireProblems });
    return finish();
  }
  add({ id: "wire", ok: true, detail: "the chip receives complete lines with no terminal control characters" });

  // 2 · words ──────────────────────────────────────────────────────────────
  if (!compile.ok) {
    const items = compile.errors.map((e) => {
      const m = /^unknown word `(.+)`$/.exec(e.message);
      const missing = m?.[1].toLowerCase() as PartId | undefined;
      if (missing && missing in PART_HINT && !(missing in parts)) {
        const alt = missing === "pad" && parts.button !== undefined ? " Try `button` instead." : "";
        return `${board.name} has no ${PART_HINT[missing]}, so \`${m![1]}\` doesn't exist here.${alt}`;
      }
      return e.message;
    });
    add({ id: "words", ok: false, detail: items[0], items, at: compile.errors[0].at });
    return finish();
  }
  add({ id: "words", ok: true, detail: `${compile.defined.length} definition${compile.defined.length === 1 ? "" : "s"}, all words known` });

  const codes: { owner: string; code: Op[] }[] = [
    { owner: "(top level)", code: compile.main },
    ...compile.defined.filter((w) => w.kind === "colon").map((w) => ({ owner: w.name, code: w.code! })),
  ];

  // Board primitives read their pin from the stack, so reaching one through dispatch the Ward can't
  // follow (`execute`, or a deferred word) hides which pin is touched. Find every `' word is defer`.
  const isBoardPrim = (w: Word) => w.kind === "prim" && (!!w.pin || w.name === "rgb!");
  const deferBindings = new Map<Word, Word[]>();
  const deferComputed = new Set<Word>();
  for (const { code } of codes) {
    code.forEach((op, i) => {
      if (op.k !== "is") return;
      const prev = code[i - 1];
      if (prev?.k === "xt") deferBindings.set(op.w, [...(deferBindings.get(op.w) ?? []), prev.w]);
      else deferComputed.add(op.w);
    });
  }

  // 3 · caps (static pin uses) ─────────────────────────────────────────────
  const uses: PinUse[] = [];
  const dynamicPinProblems: { msg: string; at?: Span }[] = [];
  for (const { code } of codes) {
    code.forEach((op, i) => {
      if (op.k !== "call") return;
      const w = op.w;
      if (w.name === "rgb!") {
        if (board.rgbPin !== undefined) uses.push({ pin: board.rgbPin, cap: "rgb", word: "rgb!", part: "onboard", at: op.at });
        return;
      }
      if (!w.pin) return;
      const prev = code[i - 1];
      const pin = prev?.k === "lit" ? prev.v : prev?.k === "call" && prev.w.kind === "const" && prev.w.group === "part" ? prev.w.value : undefined;
      if (pin === undefined) {
        dynamicPins = true;
        dynamicPinProblems.push({
          msg: `The pin for \`${w.name}\` is computed while the program runs, so the Ward cannot prove which hardware it will touch.`,
          at: op.at,
        });
        return;
      }
      uses.push({ pin, cap: w.pin.cap, word: w.name, part: partByPin.get(pin), at: op.at });
    });
  }
  // Indirect board dispatch the Ward can't trace to a pin.
  const indirect: { msg: string; at?: Span }[] = [];
  let executeAt: Span | undefined;
  let boardXt: { w: Word; at?: Span } | undefined;
  for (const { code } of codes) {
    for (const op of code) {
      if (op.k === "call" && op.w.name === "execute") executeAt ??= op.at;
      if (op.k === "xt" && isBoardPrim(op.w)) boardXt ??= { w: op.w, at: op.at };
    }
  }
  if (executeAt && boardXt) {
    indirect.push({ msg: `This spell runs the board word \`${boardXt.w.name}\` through \`execute\`, so the Ward can't prove which pin it touches.`, at: boardXt.at ?? executeAt });
  }
  for (const [d, targets] of deferBindings) {
    const bp = targets.find(isBoardPrim);
    if (bp) indirect.push({ msg: `This spell points the deferred word \`${d.name}\` at the board word \`${bp.name}\`, so the Ward can't prove which pin it touches.`, at: d.at });
  }
  for (const d of deferComputed) {
    indirect.push({ msg: `This spell sets the deferred word \`${d.name}\` from a value worked out while it runs, so the Ward can't prove what it becomes.`, at: d.at });
  }

  const capProblems: { msg: string; at?: Span }[] = [...dynamicPinProblems, ...indirect];
  for (const u of uses) {
    const p = pins.get(u.pin);
    if (!p) capProblems.push({ msg: `${board.short} has no pin ${u.pin} (in \`${u.word}\`)`, at: u.at });
    else if (!p.caps.includes(u.cap)) {
      const why = p.note ? ` (${p.note})` : "";
      capProblems.push({ msg: `${pinName(board, u.pin)} can't ${capWords(u.cap)} on the ${board.short}${why}`, at: u.at });
    }
  }
  if (capProblems.length) {
    add({ id: "caps", ok: false, detail: capProblems[0].msg, items: capProblems.map((c) => c.msg), at: capProblems[0].at });
  } else {
    add({
      id: "caps",
      ok: true,
      detail: uses.length
        ? `${new Set(uses.map((u) => u.pin)).size} pin${new Set(uses.map((u) => u.pin)).size === 1 ? "" : "s"}, all capable`
        : "no pins used",
    });
  }

  // 4 · pins (manifest) ────────────────────────────────────────────────────
  const requestedMap = new Map<number, PinRequest>();
  for (const u of uses) {
    const r = requestedMap.get(u.pin) ?? { pin: u.pin, name: pinName(board, u.pin), caps: [], part: u.part, words: [] };
    if (!r.caps.includes(u.cap)) r.caps.push(u.cap);
    if (!r.words.includes(u.word)) r.words.push(u.word);
    requestedMap.set(u.pin, r);
  }
  requested = [...requestedMap.values()].sort((a, b) => a.pin - b.pin);
  manifest = opts.manifest ?? Object.fromEntries(requested.map((r) => [r.pin, r.caps]));
  const ungranted = uses.filter((u) => !(manifest[u.pin] ?? []).includes(u.cap));
  if (ungranted.length) {
    const msgs = ungranted.map((u) => `\`${u.word}\` wants to ${capVerb(u.cap)} ${pinName(board, u.pin)}, which wasn't granted`);
    add({ id: "pins", ok: false, detail: msgs[0], items: [...new Set(msgs)], at: ungranted[0].at });
  } else {
    add({
      id: "pins",
      ok: true,
      detail: requested.length ? requested.map((r) => `${r.part ?? r.name}: ${r.caps.join("+")}`).join(" · ") : "asks for no pins",
    });
  }

  // 5 · stack effects ──────────────────────────────────────────────────────
  const effects = new Map<Word, Effect | null>();
  // A deferred word bound exactly once to a concrete word takes that word's stack effect, so an
  // imbalance hidden behind `defer`/`is` is still caught. Several bindings stay unknown.
  for (const [d, targets] of deferBindings) {
    if (targets.length === 1) effects.set(d, effectOf(targets[0], effects));
  }
  const stackProblems: { msg: string; at?: Span }[] = [];
  for (const w of compile.defined) {
    if (w.kind !== "colon") continue;
    const inf = inferWord(w, effects);
    const declared = w.effect;
    const info: WordInfo = { name: w.name, ok: true, at: w.at, declared: declared ? fmt(declared.in.length, declared.out.length, declared) : undefined };
    if ("error" in inf) {
      info.ok = false;
      info.note = inf.error;
      stackProblems.push({ msg: `\`${w.name}\`: ${inf.error}`, at: inf.at ?? w.at });
    } else if ("unknown" in inf) {
      info.note = `can't prove: ${inf.unknown}`;
    } else {
      info.inferred = fmt(inf.in, inf.out);
      if (declared && (declared.in.length !== inf.in || declared.out.length !== inf.out)) {
        info.ok = false;
        info.note = `declared ${info.declared}, but it really does ${info.inferred}`;
        stackProblems.push({ msg: `\`${w.name}\` says ${info.declared} but does ${info.inferred}`, at: w.at });
      } else if (!declared && opts.requireEffects) {
        info.ok = false;
        info.note = "no ( before -- after ) comment";
        stackProblems.push({ msg: `\`${w.name}\` has no stack comment; it does ${info.inferred}`, at: w.at });
      }
    }
    words.push(info);
  }
  const mainEff = infer(compile.main, effects);
  if ("error" in mainEff) stackProblems.push({ msg: `top level: ${mainEff.error}`, at: mainEff.at });
  else if (!("unknown" in mainEff) && mainEff.in > 0) {
    stackProblems.push({ msg: `the top level needs ${mainEff.in} value${mainEff.in > 1 ? "s" : ""} that nothing provides`, at: compile.main[0]?.at });
  }
  const undeclared = words.filter((w) => !w.declared && w.ok).length;
  if (stackProblems.length) add({ id: "stack", ok: false, detail: stackProblems[0].msg, items: stackProblems.map((s) => s.msg), at: stackProblems[0].at });
  else
    add({
      id: "stack",
      ok: true,
      warn: undeclared > 0,
      detail: undeclared ? `balanced; ${undeclared} definition${undeclared > 1 ? "s" : ""} without a ( -- ) comment` : "every definition matches its comment",
    });

  // 6 · loops rest ─────────────────────────────────────────────────────────
  const rests = new Map<Word, boolean>();
  const loopProblems: { msg: string; at?: Span }[] = [];
  for (const { owner, code } of codes) {
    code.forEach((op, i) => {
      if ((op.k === "jmp" || op.k === "jz" || op.k === "loop" || op.k === "plusloop") && op.to <= i) {
        if (!loopAlwaysRests(code, op.to, i, rests)) {
          loopProblems.push({
            msg: `Not every path around a loop in \`${owner}\` reaches \`ms\` or \`pause\`, so the chip could freeze.`,
            at: op.at,
          });
        }
      }
      if (op.k === "call" && (op.w.name === "haunt" || op.w.name === "haunt-too")) {
        const prev = code[i - 1];
        if (prev?.k === "xt") {
          hauntedWords.push(prev.w.name);
          if (!wordAlwaysRests(prev.w, rests)) {
            loopProblems.push({
              msg: `Not every path through haunted word \`${prev.w.name}\` reaches \`ms\` or \`pause\`, so the chip could freeze.`,
              at: prev.at,
            });
          }
        }
      }
    });
  }
  if (loopProblems.length) add({ id: "loops", ok: false, detail: loopProblems[0].msg, items: loopProblems.map((l) => l.msg), at: loopProblems[0].at });
  else add({ id: "loops", ok: true, detail: hauntedWords.length ? `haunts \`${hauntedWords.join("`, `")}\`, which rests each round` : "no endless loops" });

  if (checks.some((c) => !c.ok)) return finish();

  // 7 · rehearsal ──────────────────────────────────────────────────────────
  const ms = opts.rehearsalMs ?? 4000;
  const touched = new Set<number>();
  const ghost = new Ghost(board, {
    script: opts.script ?? standardScript(board),
    opBudget: opts.opBudget ?? 4_000_000,
    guard: (pin, cap, word, at) => {
      const p = pins.get(pin);
      if (!p) throw new ForthError("pin", `\`${word}\` reached for pin ${pin}, which the ${board.short} doesn't have`, at);
      if (!p.caps.includes(cap)) throw new ForthError("pin", `\`${word}\`: ${pinName(board, pin)} can't ${capWords(cap)}`, at);
      if (!(manifest[pin] ?? []).includes(cap)) {
        throw new ForthError("pin", `\`${word}\` tried to ${capVerb(cap)} ${pinName(board, pin)}, which this spell never asked for`, at);
      }
      touched.add(pin);
    },
  });
  const load = ghost.load(spell);
  const errs = load.ok ? ghost.advance(ms) : [];
  const rehearsal: Rehearsal = {
    ms,
    ops: ghost.vm.ops,
    events: ghost.board.events.length,
    output: ghost.output,
    errors: errs.map((e) => e.message),
    pinsTouched: [...touched].sort((a, b) => a - b),
  };
  if (errs.length) {
    add({ id: "rehearsal", ok: false, detail: errs[0].message, items: [...new Set(rehearsal.errors)], at: errs[0].at });
  } else {
    add({
      id: "rehearsal",
      ok: true,
      detail: `${(ms / 1000).toFixed(0)} s on the ghost ${board.short}: ${rehearsal.events} pin change${rehearsal.events === 1 ? "" : "s"}, ${rehearsal.ops.toLocaleString("en")} ops, no faults`,
    });
  }
  return finish(rehearsal);

  function finish(rehearsalResult?: Rehearsal): WardReport {
    const failures = checks.filter((c) => !c.ok);
    return {
      ok: failures.length === 0 && checks.length === Object.keys(LABELS).length,
      spell,
      board: board.id,
      checks,
      reasons: failures.map((f) => f.detail),
      requested,
      manifest,
      words,
      hauntedWords,
      dynamicPins,
      rehearsal: rehearsalResult,
      compile,
      firstFailure: failures[0],
    };
  }
}

// ── stack-effect inference ──────────────────────────────────────────────────

export type Effect = { in: number; out: number };
type Inferred = Effect | { unknown: string } | { error: string; at?: Span };

const fmt = (i: number, o: number, names?: { in: string[]; out: string[] }) =>
  names ? `( ${[...names.in, "--", ...names.out].join(" ")} )` : `( ${"x ".repeat(i)}-- ${"x ".repeat(o)})`.replace(/\s+\)/, " )");

function effectOf(w: Word, memo: Map<Word, Effect | null>): Effect | null {
  switch (w.kind) {
    case "const":
    case "var":
      return { in: 0, out: 1 };
    case "defer":
      return memo.has(w) ? memo.get(w)! : null;
    case "prim":
      return w.arity === "dynamic" || !w.arity ? null : { in: w.arity[0], out: w.arity[1] };
    case "colon": {
      if (memo.has(w)) return memo.get(w)!;
      memo.set(w, null); // recursion → unknown
      const r = inferWord(w, memo);
      const e = "in" in r ? r : w.effect ? { in: w.effect.in.length, out: w.effect.out.length } : null;
      memo.set(w, e);
      return e;
    }
  }
}

function inferWord(w: Word, memo: Map<Word, Effect | null>): Inferred {
  if (memo.has(w) && memo.get(w)) return memo.get(w)!;
  return infer(w.code ?? [], memo, w);
}

/** Abstract interpretation over stack depth: every path must agree, loops must not drift. */
export function infer(code: Op[], memo: Map<Word, Effect | null>, self?: Word): Inferred {
  const depthAt = new Map<number, number>();
  const work: [number, number][] = [[0, 0]];
  let min = 0;
  let exit: number | undefined;
  let exitAt: Span | undefined;
  let guard = 0;
  while (work.length) {
    if (++guard > 100_000) return { unknown: "too complex" };
    const [ip, d] = work.pop()!;
    if (ip >= code.length) {
      if (exit === undefined) exit = d;
      else if (exit !== d) return { error: "different paths leave different numbers of values", at: exitAt };
      continue;
    }
    const seen = depthAt.get(ip);
    if (seen !== undefined) {
      if (seen !== d) {
        const op = code[ip];
        return { error: op.k === "jmp" || op.k === "jz" || op.k === "loop" || op.k === "plusloop" ? "a loop changes the stack depth every time round" : "branches leave different numbers of values", at: op.at };
      }
      continue;
    }
    depthAt.set(ip, d);
    const op = code[ip];
    const go = (to: number, nd: number, low = nd) => {
      min = Math.min(min, low);
      work.push([to, nd]);
    };
    switch (op.k) {
      case "lit":
      case "i":
      case "j":
      case "xt":
        go(ip + 1, d + 1);
        break;
      case "str":
        go(ip + 1, d);
        break;
      case "call": {
        if (op.w === self) return { unknown: "recursive" };
        const e = effectOf(op.w, memo);
        if (!e) return { unknown: `\`${op.w.name}\` has a data-dependent effect` };
        go(ip + 1, d - e.in + e.out, d - e.in);
        break;
      }
      case "jmp":
        go(op.to, d);
        break;
      case "jz":
        go(ip + 1, d - 1);
        go(op.to, d - 1);
        break;
      case "do":
        go(ip + 1, d - 2);
        break;
      case "loop":
        go(op.to, d);
        go(ip + 1, d);
        break;
      case "plusloop":
        go(op.to, d - 1);
        go(ip + 1, d - 1);
        break;
      case "is":
      case "setconst":
        go(ip + 1, d - 1);
        break;
      case "spirit":
        return { unknown: "spirit" };
      case "exit":
        if (exit === undefined) {
          exit = d;
          exitAt = op.at;
        } else if (exit !== d) return { error: "different paths leave different numbers of values", at: op.at };
        break;
    }
  }
  const out = exit ?? 0;
  return { in: -min, out: out - min };
}

// ── does it rest? ────────────────────────────────────────────────────────────

const RESTING = new Set(["ms", "pause"]);

function nextOps(code: Op[], ip: number): number[] {
  const op = code[ip];
  switch (op.k) {
    case "jmp":
      return [op.to];
    case "jz":
    case "loop":
    case "plusloop":
      return [ip + 1, op.to];
    case "exit":
      return [];
    default:
      return [ip + 1];
  }
}

/** True when some execution can reach a failure point without resting first. */
function hasPathWithoutRest(
  code: Op[],
  start: number,
  failure: (ip: number) => boolean,
  within: (ip: number) => boolean,
  memo: Map<Word, boolean>,
): boolean {
  const visiting = new Set<number>();
  const safe = new Set<number>();
  const visit = (ip: number): boolean => {
    if (failure(ip)) return true;
    if (!within(ip)) return false;
    const op = code[ip];
    if (op.k === "call" && wordAlwaysRests(op.w, memo)) return false;
    if (visiting.has(ip)) return true;
    if (safe.has(ip)) return false;
    visiting.add(ip);
    const unsafe = nextOps(code, ip).some(visit);
    visiting.delete(ip);
    if (!unsafe) safe.add(ip);
    return unsafe;
  };
  return visit(start);
}

function loopAlwaysRests(code: Op[], start: number, back: number, memo: Map<Word, boolean>): boolean {
  return !hasPathWithoutRest(code, start, (ip) => ip === back, (ip) => ip >= start && ip <= back, memo);
}

function wordAlwaysRests(w: Word, memo: Map<Word, boolean>): boolean {
  if (RESTING.has(w.name)) return true;
  if (w.kind !== "colon") return false;
  if (memo.has(w)) return memo.get(w)!;
  memo.set(w, false);
  const code = w.code ?? [];
  const rests = !hasPathWithoutRest(code, 0, (ip) => ip >= code.length || code[ip]?.k === "exit", (ip) => ip >= 0 && ip < code.length, memo);
  memo.set(w, rests);
  return rests;
}

export { parseStackComment };
