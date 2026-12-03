// Hardware test: run on a real board with Possession's ESP32forth. node scripts/hw-test.ts [port] [board]
// Loads the prelude, casts Ward-approved spells, reads values back, and reports timings.
import { NodeLink } from "../packages/mcp/src/node-link.ts";
import { Possession } from "../packages/core/src/transport/possess.ts";
import { BOARDS } from "../packages/core/src/boards/boards.ts";
import { ward } from "../packages/core/src/ward/ward.ts";
import { composeSpell } from "../packages/core/src/spirits/offline.ts";
import type { BoardId } from "../packages/core/src/boards/types.ts";
import { preludeFor } from "../packages/core/src/boards/prelude.ts";

const port = process.argv[2] ?? (await NodeLink.list()).find((p) => /usbmodem|usbserial|SLAB|wchusb/.test(p.path))?.path;
const board = BOARDS[(process.argv[3] as BoardId) ?? "esp32-s3"];
if (!port) throw new Error("no board port found");
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const ok = (cond: boolean, what: string, extra = "") => {
  if (!cond) fails++;
  console.log(`${cond ? "✓" : "✕"} ${what}${extra ? `  ${extra}` : ""}`);
};

console.log(`port ${port}, board ${board.name}`);
const link = await NodeLink.open(port);
await pause(1200);
link.drain();
const p = new Possession(link, board);

const r0 = await link.send("2 3 + .");
ok(r0.ok && r0.out.trim() === "5", "REPL answers", JSON.stringify(r0.out));

let t = performance.now();
const bind = await p.bind();
ok(bind.ok, `prelude bound (${preludeFor(board)!.length} lines)`, `${Math.round(performance.now() - t)} ms`);
if (!bind.ok) {
  const f = bind.lines[bind.failedAt ?? 0];
  console.log("   failed line:", f?.line, "→", f?.result);
  process.exit(1);
}
const again = await p.bind();
ok(again.ok && again.lines.length === 1, "second bind is a no-op (prelude remembered)");

async function cast(label: string, spell: string, holdMs = 0) {
  const report = ward(spell, board, { requireEffects: false });
  if (!report.ok) return ok(false, `${label}: Ward refused`, report.reasons[0]);
  const t0 = performance.now();
  const res = await p.cast(spell, report);
  const ms = Math.round(performance.now() - t0);
  ok(res.ok, `${label} cast`, `${ms} ms${res.ok ? "" : " → " + JSON.stringify(res.lines[res.failedAt ?? 0])}`);
  if (holdMs) await pause(holdMs);
  return res.ok;
}

// The S3's onboard light is an addressable RGB LED.
for (const [name, rgb] of [["red", "255 0 0"], ["green", "0 255 0"], ["blue", "0 0 255"]] as const) {
  await cast(`onboard RGB ${name}`, `${rgb} rgb!`, 700);
}
await cast("rainbow (haunted habit)", composeSpell(board, { intent: "rainbow" }).spell, 3000);
await cast("live redefinition → breathe the onboard light", composeSpell(board, { intent: "breathe", light: "onboard" }).spell, 3000);
await cast("heartbeat, scared", composeSpell(board, { intent: "heartbeat", light: "onboard", speed: 0.5 }).spell, 3000);
await cast("colour: purple", composeSpell(board, { intent: "colour", colour: "purple" }).spell, 1000);

// Reading values back.
const touch = await p.read("pad touch@");
ok(typeof touch === "number", "touch@ on the pad pin reads a number", String(touch));
const boot = await p.read("button pressed?");
ok(boot === 0 || boot === -1, "BOOT button reads (0 = up, -1 = held)", String(boot));
const duty = await p.read("led pwm@");
ok(typeof duty === "number", "pwm@ shadow reads back", String(duty));
const both = await p.readAll(["led pwm@", "pad touch@"]);
ok(both?.length === 2, "Summon reads the light and the pad in one line", JSON.stringify(both));

// Errors come back as errors, and the board survives them.
const bad = await link.send("frobnicate");
ok(!bad.ok, "unknown word reported as an error", JSON.stringify(bad.error));
const after = await link.send("1 1 + .");
ok(after.ok && after.out.trim() === "2", "REPL still fine after an error");

// Round-trip latency.
const lat: number[] = [];
for (let i = 0; i < 10; i++) {
  const t1 = performance.now();
  await link.send("1 drop");
  lat.push(performance.now() - t1);
}
lat.sort((a, b) => a - b);
ok(lat[5] < 200, "line round-trip", `median ${Math.round(lat[5])} ms`);

// The board resets (cable wiggle, port reopened): RAM is wiped, Possession must re-bind by itself.
await link.reset();
link.drain();
await cast("after a board reset, casting re-binds automatically", composeSpell(board, { intent: "colour", colour: "green" }).spell, 800);

const calm = await p.banish();
ok(calm.ok, "banish + calm", JSON.stringify(calm.out));
await link.close();
console.log(fails ? `\n${fails} problem(s).` : "\nAll hardware checks passed.");
process.exit(fails ? 1 : 0);
