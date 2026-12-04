// Possessing a real board: bind the prelude once, then cast spells. `cast` takes the Ward report
// for the exact spell text, and refuses anything else, so "ghost first" is enforced by the API,
// not by convention. The MCP server and both apps go through here.

import type { BoardSpec } from "../boards/types.ts";
import { PRELUDE_MARK, preludeFor } from "../boards/prelude.ts";

const AUTOEXEC = "/spiffs/autoexec.fs";
const TEMP = "/spiffs/possession.tmp";

/** Commands that append `text` to an open file `poss-file`, in chunks that never contain a quote. */
export function writeLineCommands(text: string): string[] {
  const out: string[] = [];
  const parts = text.split('"');
  parts.forEach((part, i) => {
    for (let k = 0; k < part.length; k += 60) out.push(`s" ${part.slice(k, k + 60)}" poss-file write-file throw`);
    if (i < parts.length - 1) out.push("poss-q 1 poss-file write-file throw");
  });
  out.push("poss-nl 1 poss-file write-file throw");
  return out;
}
import type { WardReport } from "../ward/ward.ts";
import { toWire, wireSafetyReasons } from "./wire.ts";
import type { SendResult } from "./serial.ts";

export interface LineSender {
  send(line: string, timeoutMs?: number): Promise<SendResult>;
  /** Reset the board and keep it from running its saved program, so a bad one can be removed. */
  interruptBoot?(): Promise<void>;
}

export interface CastResult {
  ok: boolean;
  lines: { line: string; result: SendResult }[];
  failedAt?: number;
}

export class WardRefusal extends Error {}

export class Possession {
  readonly board: BoardSpec;
  private link: LineSender;
  bound = false;

  constructor(link: LineSender, board: BoardSpec) {
    this.link = link;
    this.board = board;
  }

  /** Load the prelude unless the chip already speaks it. */
  async bind(onLine?: (i: number, total: number, line: string) => void): Promise<CastResult> {
    const probe = await this.link.send(PRELUDE_MARK, 1500);
    if (probe.ok && /possessed/.test(probe.out)) {
      this.bound = true;
      return { ok: true, lines: [{ line: PRELUDE_MARK, result: probe }] };
    }
    const prelude = preludeFor(this.board);
    if (!prelude) return { ok: false, lines: [], failedAt: -1 };
    // A chip with an older prelude may still be running a habit from it. A fresh one just says "not found".
    await this.link.send("banish calm", 1500);
    const lines: CastResult["lines"] = [];
    for (let i = 0; i < prelude.length; i++) {
      const line = toWire(prelude[i])[0];
      if (!line) continue;
      onLine?.(i, prelude.length, line);
      const result = await this.link.send(line);
      lines.push({ line, result });
      if (!result.ok) return { ok: false, lines, failedAt: i };
    }
    this.bound = true;
    return { ok: true, lines };
  }

  async cast(spell: string, report: WardReport): Promise<CastResult> {
    if (!report.ok) throw new WardRefusal(`the Ward refused this spell: ${report.reasons[0]}`);
    if (report.spell !== spell) throw new WardRefusal("this spell changed after the Ward checked it; rehearse it again");
    if (report.board !== this.board.id) throw new WardRefusal(`the Ward checked this for the ${report.board}, not the ${this.board.id}`);
    if (!this.bound) {
      const b = await this.bind();
      if (!b.ok) return b;
    }
    const first = await this.send(toWire(spell));
    // A board that reset (unplugged, or the port reopened) forgets the prelude: bind again, once.
    if (!first.ok && /NOT FOUND/i.test(first.lines[first.failedAt ?? 0]?.result.out ?? "")) {
      this.bound = false;
      const b = await this.bind();
      if (!b.ok) return b;
      return this.send(toWire(spell));
    }
    return first;
  }

  private async send(wire: string[]): Promise<CastResult> {
    const lines: CastResult["lines"] = [];
    for (let i = 0; i < wire.length; i++) {
      const result = await this.link.send(wire[i]);
      lines.push({ line: wire[i], result });
      if (!result.ok) return { ok: false, lines, failedAt: i };
    }
    return { ok: true, lines };
  }

  /**
   * Save the prelude and this spell to the board's flash as autoexec.fs, so it runs on power-up
   * with no computer attached. Same rule as cast: only with the Ward's report for this exact text.
   */
  async keep(spell: string, report: WardReport): Promise<CastResult & { bytes?: number }> {
    if (!report.ok) throw new WardRefusal(`the Ward refused this spell: ${report.reasons[0]}`);
    if (report.spell !== spell || report.board !== this.board.id) throw new WardRefusal("rehearse this exact spell first");
    const prelude = preludeFor(this.board);
    if (!prelude) return { ok: false, lines: [], failedAt: -1 };
    const content = [...prelude.flatMap((l) => toWire(l)), ...toWire(spell)];
    const bytes = content.reduce((n, l) => n + l.length + 1, 0);
    // Written to a temporary file and renamed only when complete: a half-written autoexec.fs would
    // run at every boot and could leave the board unresponsive.
    const commands = [
      `s" ${TEMP}" w/o create-file throw value poss-file`,
      "create poss-nl 10 c,  create poss-q 34 c,",
      ...content.flatMap(writeLineCommands),
      "poss-file close-file throw",
    ];
    const res = await this.send(commands);
    if (!res.ok) return res;
    // ESP32forth's file-size leaves a single-cell size (not a double).
    const size = await this.read(`s" ${TEMP}" r/o open-file throw dup file-size throw swap close-file throw`);
    if (size !== bytes) return { ...res, ok: false, bytes: size };
    const swap = await this.send([`s" ${AUTOEXEC}" delete-file drop`, `s" ${TEMP}" s" ${AUTOEXEC}" rename-file throw`]);
    return { ...swap, lines: [...res.lines, ...swap.lines], bytes: size };
  }

  /** Remove the saved program: the board starts empty again on power-up. */
  async forget(): Promise<SendResult> {
    return this.link.send(`s" ${AUTOEXEC}" delete-file drop`);
  }

  /** For a board that won't answer: reset it, skip its saved program, and delete that program. */
  async rescue(): Promise<boolean> {
    if (!this.link.interruptBoot) return false;
    await this.link.interruptBoot();
    await this.link.send(`s" ${AUTOEXEC}" delete-file drop`);
    this.bound = false;
    const r = await this.link.send("2 3 + .");
    return r.ok && r.out.trim() === "5";
  }

  /** Stop the habit and put every light, tone and servo signal to rest. */
  async banish(): Promise<SendResult> {
    // A habit finishes its round before it stops, and may leave a light or tone on: so, quiet it twice.
    return this.link.send(this.bound ? "banish calm 600 ms calm" : "banish");
  }

  /** Read a number from the chip, e.g. `pad touch@ .` → 31402. */
  async read(expr: string): Promise<number | undefined> {
    const r = await this.link.send(this.checkedReadLine(`${expr} .`), 1000);
    const m = /(-?\d+)\s*$/.exec(r.out.trim());
    return r.ok && m ? Number(m[1]) : undefined;
  }

  /** Read several numbers in one go, e.g. `["led pwm@", "pad touch@"]` → [128, 31402]. */
  async readAll(exprs: string[]): Promise<number[] | undefined> {
    const r = await this.link.send(this.checkedReadLine(exprs.map((e) => `${e} .`).join(" ")), 1000);
    const got = (r.out.match(/-?\d+/g) ?? []).slice(-exprs.length).map(Number);
    return r.ok && got.length === exprs.length ? got : undefined;
  }

  private checkedReadLine(source: string): string {
    const reasons = wireSafetyReasons(source);
    if (reasons.length) throw new WardRefusal(`the Ward refused this read: ${reasons[0]}`);
    const wire = toWire(source);
    if (wire.length > 1) throw new WardRefusal("a read must become one chip line because later lines would run as unchecked commands");
    return wire[0];
  }
}
