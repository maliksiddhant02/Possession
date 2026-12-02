// Save a program to the board's flash, reset it, and check it comes back running on its own.
import { NodeLink } from "../packages/mcp/src/node-link.ts";
import { Possession } from "../packages/core/src/transport/possess.ts";
import { BOARDS } from "../packages/core/src/boards/boards.ts";
import { ward } from "../packages/core/src/ward/ward.ts";
import { composeSpell } from "../packages/core/src/spirits/offline.ts";
import type { BlockChoice } from "../packages/core/src/spirits/offline.ts";

const port = process.argv[2] ?? "/dev/cu.usbmodem1101";
const intent = (process.argv[3] ?? "rainbow") as BlockChoice["intent"];
const board = BOARDS["esp32-s3"];
const link = await NodeLink.open(port);
await new Promise((r) => setTimeout(r, 1200));
link.drain();
const p = new Possession(link, board);
const spell = composeSpell(board, { intent, light: "onboard", speed: Number(process.argv.find((a, i) => i > 3 && !a.startsWith("--")) ?? 1) }).spell;
const report = ward(spell, board);
await p.cast(spell, report);
const t0 = performance.now();
const kept = await p.keep(spell, report);
console.log(kept.ok ? `✓ saved ${kept.bytes} bytes to flash in ${Math.round(performance.now() - t0)} ms` : `✕ save failed ${JSON.stringify(kept.lines[kept.failedAt ?? 0] ?? kept)}`);
await link.reset();
await new Promise((r) => setTimeout(r, 2500));
const boot = link.drain();
const mark = await link.send("possession-v2");
const habit = await link.send("spirit-xt @ ' rest = .");
console.log(/possessed/.test(mark.out) ? "✓ after reset the prelude loaded itself from flash" : `✕ prelude missing after reset: ${mark.out}`);
console.log(habit.out.trim() === "0" ? `✓ the ${intent} habit is running on its own` : `✕ no habit after reset: ${habit.out}`);
if (/ERROR/.test(boot)) console.log("boot log errors:", boot.split("\n").filter((l) => /ERROR/.test(l)).slice(0, 3));
if (process.argv.includes("--rescue")) {
  console.log((await p.rescue()) ? "✓ rescue: reset, skipped the saved program, deleted it, REPL answers" : "✕ rescue failed");
}
await link.close();
