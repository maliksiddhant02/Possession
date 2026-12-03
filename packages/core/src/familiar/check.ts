// Goal checks: the Familiar never asks an AI whether a goal was met. It writes the goal down as
// lines a machine can evaluate over a sampled trace, the person confirms them once, and the
// verdict is deterministic.
//
//   expect led tracks hand              the LED follows the hand (rank correlation ≥ 0.8)
//   expect led tracks -hand             … or moves against it
//   when hand > 80 expect led > 180     whenever the hand is close, the LED is bright
//   expect led changes at least 6       it actually does something
//   expect buzzer reaches >= 1000       at some point it gets there
//   expect servo between 0 180          it stays in range

export type Signal = "hand" | "pad" | "led" | "onboard" | "buzzer" | "servo" | "button";
export const SIGNALS: Signal[] = ["hand", "pad", "led", "onboard", "buzzer", "servo", "button"];

export interface Trace {
  t: number[];
  series: Record<Signal, number[]>;
}

type Op = ">" | "<" | ">=" | "<=" | "=" | "!=";

export type CheckLine =
  | { kind: "tracks"; sig: Signal; other: Signal; inverse: boolean; text: string }
  | { kind: "when"; cond: [Signal, Op, number]; expect: [Signal, Op, number]; text: string }
  | { kind: "changes"; sig: Signal; n: number; text: string }
  | { kind: "reaches"; sig: Signal; op: Op; n: number; text: string }
  | { kind: "between"; sig: Signal; lo: number; hi: number; text: string };

export interface LineResult {
  text: string;
  pass: boolean;
  detail: string;
}

export interface CheckResult {
  pass: boolean;
  lines: LineResult[];
}

const SIG = `(${SIGNALS.join("|")})`;
const OP = "(>=|<=|!=|>|<|=)";
const NUM = "(-?\\d+(?:\\.\\d+)?)";

export function parseCheck(src: string): { lines: CheckLine[]; errors: string[] } {
  const lines: CheckLine[] = [];
  const errors: string[] = [];
  for (const raw of src.split("\n")) {
    const text = raw.trim();
    if (!text || text.startsWith("#") || text.startsWith("\\")) continue;
    let m: RegExpExecArray | null;
    if ((m = new RegExp(`^expect ${SIG} tracks (-?)${SIG}$`).exec(text))) {
      lines.push({ kind: "tracks", sig: m[1] as Signal, other: m[3] as Signal, inverse: m[2] === "-", text });
    } else if ((m = new RegExp(`^when ${SIG} ${OP} ${NUM} expect ${SIG} ${OP} ${NUM}$`).exec(text))) {
      lines.push({ kind: "when", cond: [m[1] as Signal, m[2] as Op, +m[3]], expect: [m[4] as Signal, m[5] as Op, +m[6]], text });
    } else if ((m = new RegExp(`^expect ${SIG} changes(?: at least)? (\\d+)(?: times)?$`).exec(text))) {
      lines.push({ kind: "changes", sig: m[1] as Signal, n: +m[2], text });
    } else if ((m = new RegExp(`^expect ${SIG} reaches ${OP} ${NUM}$`).exec(text))) {
      lines.push({ kind: "reaches", sig: m[1] as Signal, op: m[2] as Op, n: +m[3], text });
    } else if ((m = new RegExp(`^expect ${SIG} between ${NUM} ${NUM}$`).exec(text))) {
      lines.push({ kind: "between", sig: m[1] as Signal, lo: +m[2], hi: +m[3], text });
    } else {
      errors.push(`can't read "${text}"`);
    }
  }
  if (!lines.length && !errors.length) errors.push("no checks written");
  return { lines, errors };
}

const cmp = (a: number, op: Op, b: number) =>
  op === ">" ? a > b : op === "<" ? a < b : op === ">=" ? a >= b : op === "<=" ? a <= b : op === "=" ? a === b : a !== b;

/** Rank correlation (Spearman), robust to the curve's shape. */
export function spearman(a: number[], b: number[]): number {
  const rank = (xs: number[]) => {
    const idx = xs.map((x, i) => [x, i] as const).sort((p, q) => p[0] - q[0]);
    const r = new Array<number>(xs.length);
    for (let i = 0; i < idx.length; ) {
      let j = i;
      while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
      const avg = (i + j) / 2;
      for (let k = i; k <= j; k++) r[idx[k][1]] = avg;
      i = j + 1;
    }
    return r;
  };
  const ra = rank(a);
  const rb = rank(b);
  const n = a.length;
  const ma = ra.reduce((s, x) => s + x, 0) / n;
  const mb = rb.reduce((s, x) => s + x, 0) / n;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < n; i++) {
    num += (ra[i] - ma) * (rb[i] - mb);
    da += (ra[i] - ma) ** 2;
    db += (rb[i] - mb) ** 2;
  }
  return da === 0 || db === 0 ? 0 : num / Math.sqrt(da * db);
}

/** `lag` is how many samples the spell gets to react (a loop with `20 ms` lags one sample at 50 ms). */
export function evaluate(lines: CheckLine[], trace: Trace, lag = 2): CheckResult {
  const results = lines.map((line): LineResult => {
    const s = (sig: Signal) => trace.series[sig] ?? [];
    switch (line.kind) {
      case "tracks": {
        const a = s(line.sig).slice(lag);
        const b = s(line.other).slice(0, a.length);
        const rho = spearman(a, b);
        const target = line.inverse ? -rho : rho;
        const flat = new Set(a).size <= 1;
        return {
          text: line.text,
          pass: target >= 0.8,
          detail: flat ? `${line.sig} never changed (stuck at ${a[0] ?? "?"})` : `correlation ${rho.toFixed(2)} (needs ${line.inverse ? "≤ −0.80" : "≥ 0.80"})`,
        };
      }
      case "when": {
        const [cs, cop, cn] = line.cond;
        const [es, eop, en] = line.expect;
        const c = s(cs);
        const e = s(es);
        let hits = 0;
        let good = 0;
        let worst: number | undefined;
        for (let i = 0; i < c.length; i++) {
          if (!cmp(c[i], cop, cn)) continue;
          hits++;
          const window = e.slice(i, i + lag + 1);
          if (window.some((v) => cmp(v, eop, en))) good++;
          else worst = e[i];
        }
        if (hits < 3) return { text: line.text, pass: false, detail: `inconclusive: ${cs} ${cop} ${cn} happened only ${hits} time${hits === 1 ? "" : "s"}` };
        const frac = good / hits;
        return {
          text: line.text,
          pass: frac >= 0.85,
          detail: `${Math.round(frac * 100)}% of ${hits} moments${frac < 0.85 && worst !== undefined ? `; e.g. ${es} was ${worst}` : ""}`,
        };
      }
      case "changes": {
        const v = s(line.sig);
        let n = 0;
        for (let i = 1; i < v.length; i++) if (v[i] !== v[i - 1]) n++;
        return { text: line.text, pass: n >= line.n, detail: `${n} change${n === 1 ? "" : "s"}` };
      }
      case "reaches": {
        const v = s(line.sig);
        const best = line.op.includes(">") ? Math.max(...v) : Math.min(...v);
        return { text: line.text, pass: v.some((x) => cmp(x, line.op, line.n)), detail: `${line.op.includes(">") ? "peaked" : "bottomed"} at ${best}` };
      }
      case "between": {
        const v = s(line.sig);
        const out = v.filter((x) => x < line.lo || x > line.hi).length;
        return { text: line.text, pass: out === 0, detail: out ? `${out} sample${out === 1 ? "" : "s"} out of range` : "always in range" };
      }
    }
  });
  return { pass: results.length > 0 && results.every((r) => r.pass), lines: results };
}

const NOUN: Record<Signal, string> = { hand: "your hand", pad: "the touch reading", led: "the LED", onboard: "the onboard light", buzzer: "the buzzer", servo: "the servo", button: "the button" };
const OPW: Record<Op, string> = { ">": "above", "<": "below", ">=": "at least", "<=": "at most", "=": "exactly", "!=": "not" };

function phrase(sig: Signal, op: Op, n: number): string {
  if (sig === "hand") return op.includes(">") ? "your hand is close" : "your hand is away";
  if (sig === "button") return n ? "the button is pressed" : "the button is released";
  if (sig === "buzzer" && n === 0 && op === "=") return "the buzzer is silent";
  if (sig === "buzzer" && op.includes(">") && n === 0) return "the buzzer sounds";
  if (sig === "led" || sig === "onboard") return op.includes(">") ? `${NOUN[sig]} is bright` : `${NOUN[sig]} is dim`;
  return `${NOUN[sig]} is ${OPW[op]} ${n}`;
}

/** A check line in plain words, for people who don't want to read the grammar. */
export function describeLine(line: CheckLine): string {
  const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
  switch (line.kind) {
    case "tracks":
      return cap(`${NOUN[line.sig]} ${line.inverse ? "moves against" : "follows"} ${NOUN[line.other]}`);
    case "when":
      return cap(`when ${phrase(...line.cond)}, ${phrase(...line.expect)}`);
    case "changes":
      return cap(`${NOUN[line.sig]} changes at least ${line.n} times`);
    case "reaches":
      return cap(`${NOUN[line.sig]} gets ${line.op.includes(">") ? "up" : "down"} to ${line.n}`);
    case "between":
      return cap(`${NOUN[line.sig]} stays between ${line.lo} and ${line.hi}`);
  }
}
