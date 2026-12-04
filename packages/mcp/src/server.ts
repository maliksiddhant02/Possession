#!/usr/bin/env node
// possession-mcp: gives an AI agent (Kiro, or any MCP client) hands on a real microcontroller,
// under the same rules as the apps. Every path to the chip goes through the Ward: there is no
// tool that writes unchecked text to the serial port.
//
//   board_select   pick the board spec (esp32-s3, esp32, pico, uno)
//   ward_check     run the seven checks on a spell
//   ghost_run      rehearse a spell on the ghost board and report pins, output, faults
//   serial_list    list serial ports
//   serial_open    open one (115200 baud by default)
//   cast           Ward → prelude (once) → send; refuses anything the Ward refuses
//   read           evaluate a read-only expression on the chip (`pad touch@`) and return the number
//   banish         stop the chip's background habit
//   board_reset    pulse EN (RTS) like esptool does
//   serial_drain   whatever the chip printed since last time

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { BOARDS, BOARD_ORDER } from "../../core/src/boards/boards.ts";
import type { BoardId } from "../../core/src/boards/types.ts";
import { ward, type WardReport } from "../../core/src/ward/ward.ts";
import { Ghost } from "../../core/src/ghost/runtime.ts";
import { standardScript } from "../../core/src/ghost/board.ts";
import { Possession } from "../../core/src/transport/possess.ts";
import { NodeLink } from "./node-link.ts";

let boardId: BoardId = (process.env.POSSESSION_BOARD as BoardId) || "esp32-s3";
let link: NodeLink | undefined;
let possession: Possession | undefined;

const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
const fail = (t: string) => ({ content: [{ type: "text" as const, text: t }], isError: true });

function summary(r: WardReport): string {
  const lines = r.checks.map((c) => `${c.ok ? (c.warn ? "!" : "✓") : "✕"} ${c.label}: ${c.detail}`);
  const perms = r.requested.map((p) => `${p.part ?? p.name} (${p.name}): ${p.caps.join("+")}`).join(", ");
  return [`Ward verdict: ${r.ok ? "YES" : "NO"} on ${BOARDS[r.board].name}`, ...lines, perms ? `Permissions requested: ${perms}` : ""].filter(Boolean).join("\n");
}

const server = new McpServer({ name: "possession", version: "0.1.0" });

server.registerTool(
  "board_select",
  {
    title: "Select board",
    description: "Choose which board spells are checked for and cast on.",
    inputSchema: { board: z.enum(BOARD_ORDER as [BoardId, ...BoardId[]]) },
  },
  async ({ board }) => {
    boardId = board;
    possession = link ? new Possession(link, BOARDS[board]) : undefined;
    const b = BOARDS[board];
    return text(`Board: ${b.name}. Parts: ${b.parts.map((p) => `${p.id}=${p.pin}`).join(", ")}. Firmware: ${b.firmware.name} (${b.firmware.status}).`);
  },
);

server.registerTool(
  "ward_check",
  {
    title: "Ward check",
    description: "Run the Ward's seven checks (wire format, words, pin capabilities, permissions, stack effects, loops rest, ghost rehearsal) on a Forth spell.",
    inputSchema: { spell: z.string().describe("Forth source"), requireEffects: z.boolean().optional() },
  },
  async ({ spell, requireEffects }) => text(summary(ward(spell, BOARDS[boardId], { requireEffects }))),
);

server.registerTool(
  "ghost_run",
  {
    title: "Rehearse on the ghost board",
    description: "Run a spell on the simulated board for a while (a scripted hand drifts to the touch pad) and report output, pin activity and faults.",
    inputSchema: { spell: z.string(), ms: z.number().int().min(10).max(60_000).optional() },
  },
  async ({ spell, ms = 3000 }) => {
    const spec = BOARDS[boardId];
    const ghost = new Ghost(spec, { script: standardScript(spec) });
    const res = ghost.load(spell);
    if (!res.ok) return fail(`Didn't compile: ${res.errors.map((e) => e.message).join("; ")}`);
    const errs = ghost.advance(ms);
    const byPin = new Map<number, { n: number; last: number; kind: string }>();
    for (const e of ghost.board.events) byPin.set(e.pin, { n: (byPin.get(e.pin)?.n ?? 0) + 1, last: e.value, kind: e.kind });
    const pins = [...byPin.entries()].map(([pin, v]) => `pin ${pin}: ${v.n} ${v.kind} changes, last ${v.last}`).join("\n");
    return text([`Ran ${ms} ms on the ghost ${spec.short}.`, ghost.output ? `Output: ${ghost.output.trim()}` : "No output.", pins || "No pin activity.", errs.length ? `Faults: ${errs.map((e) => e.message).join("; ")}` : "No faults."].join("\n"));
  },
);

server.registerTool(
  "serial_list",
  { title: "List serial ports", description: "List serial ports (look for a CP210x / CH340 / USB JTAG device)." },
  async () => {
    const ports = await NodeLink.list();
    return text(ports.length ? ports.map((p) => `${p.path}  ${p.manufacturer ?? ""} ${p.vendorId ? `vid=${p.vendorId}` : ""}`).join("\n") : "No serial ports found.");
  },
);

server.registerTool(
  "serial_open",
  { title: "Open a serial port", description: "Open the board's serial port.", inputSchema: { path: z.string(), baud: z.number().int().optional() } },
  async ({ path, baud }) => {
    try {
      if (link) await link.close();
      link = await NodeLink.open(path, baud ?? 115200);
      possession = new Possession(link, BOARDS[boardId]);
      return text(`Opened ${path}. Use cast to send a spell; the prelude is loaded on first cast.`);
    } catch (e) {
      return fail(`Couldn't open ${path}: ${(e as Error).message}`);
    }
  },
);

server.registerTool(
  "cast",
  {
    title: "Cast a spell on the real chip",
    description: "Ward-check a spell and, only if it passes, send it to the chip (loading the Possession prelude first if needed).",
    inputSchema: { spell: z.string() },
  },
  async ({ spell }) => {
    if (!possession) return fail("No serial port open. Use serial_list then serial_open.");
    const report = ward(spell, BOARDS[boardId], { requireEffects: true });
    if (!report.ok) return fail(`Refused.\n${summary(report)}`);
    const res = await possession.cast(spell, report);
    if (!res.ok) {
      const f = res.lines[res.failedAt ?? 0];
      return fail(`The chip didn't accept line ${(res.failedAt ?? 0) + 1}: ${f?.line}\n→ ${f?.result.error}`);
    }
    return text(`Cast ${res.lines.length} line${res.lines.length === 1 ? "" : "s"}.\n${summary(report)}`);
  },
);

server.registerTool(
  "read",
  {
    title: "Read a value from the chip",
    description: "Evaluate a read-only expression on the chip and return the number it leaves, e.g. `pad touch@` or `led pwm@`. The expression is Ward-checked too.",
    inputSchema: { expr: z.string() },
  },
  async ({ expr }) => {
    if (!possession) return fail("No serial port open.");
    const report = ward(`${expr} .`, BOARDS[boardId]);
    if (!report.ok) return fail(`Refused: ${report.reasons[0]}`);
    const v = await possession.read(expr);
    return v === undefined ? fail("No number came back.") : text(String(v));
  },
);

server.registerTool("banish", { title: "Banish", description: "Stop the chip's background habit." }, async () => {
  if (!possession) return fail("No serial port open.");
  const r = await possession.banish();
  return r.ok ? text("Banished.") : fail(r.error ?? "No answer.");
});

server.registerTool("board_reset", { title: "Reset the board", description: "Pulse EN over RTS, like esptool." }, async () => {
  if (!link) return fail("No serial port open.");
  await link.reset();
  possession = new Possession(link, BOARDS[boardId]);
  return text(`Reset. ${link.drain().trim().slice(-400)}`);
});

server.registerTool("serial_drain", { title: "Read the chip's output", description: "Everything the chip printed since the last drain." }, async () => {
  if (!link) return fail("No serial port open.");
  return text(link.drain() || "(nothing)");
});

await server.connect(new StdioServerTransport());
