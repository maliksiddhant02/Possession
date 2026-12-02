// Possessing a real board: bind the prelude once, then cast spells. `cast` takes the Ward report
// for the exact spell text, and refuses anything else, so "ghost first" is enforced by the API,
// not by convention. The MCP server and both apps go through here.

import type { BoardSpec } from "../boards/types.ts";
import { PRELUDE_MARK, preludeFor } from "../boards/prelude.ts";
import type { WardReport } from "../ward/ward.ts";
import { toWire } from "./wire.ts";
import type { SendResult } from "./serial.ts";

export interface LineSender {
  send(line: string, timeoutMs?: number): Promise<SendResult>;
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

  /** Stop the habit and put every light, tone and servo signal to rest. */
  async banish(): Promise<SendResult> {
    return this.link.send(this.bound ? "banish calm" : "banish");
  }

  /** Read a number from the chip, e.g. `pad touch@ .` → 31402. */
  async read(expr: string): Promise<number | undefined> {
    const r = await this.link.send(`${expr} .`, 1000);
    const m = /(-?\d+)\s*$/.exec(r.out.trim());
    return r.ok && m ? Number(m[1]) : undefined;
  }
}
