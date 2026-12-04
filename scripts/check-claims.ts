// Every number the README states is checked against the code and the test run.
// In the README a claim looks like <!--claim:tests-->49<!--/claim-->. Run: npm run check-claims
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BOARDS, BOARD_ORDER } from "../packages/core/src/boards/boards.ts";
import { INTENTS } from "../packages/core/src/spirits/offline.ts";
import { vocabulary } from "../packages/core/src/spirits/prompt.ts";
import { ward } from "../packages/core/src/ward/ward.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const testDir = join(root, "packages", "core", "test");
const reportPath = join(tmpdir(), "possession-claims.json");
const vitestCli = join(root, "node_modules", "vitest", "vitest.mjs");

execFileSync(process.execPath, [vitestCli, "run", "--reporter=json", `--outputFile=${reportPath}`], { cwd: root, stdio: "ignore" });
const run = JSON.parse(readFileSync(reportPath, "utf8")) as { numTotalTests: number; numPassedTests: number };
const testSources = readdirSync(testDir).map((f) => readFileSync(join(testDir, f), "utf8")).join("\n");
const server = readFileSync(join(root, "packages", "mcp", "src", "server.ts"), "utf8");

const actual: Record<string, number> = {
  tests: run.numPassedTests,
  properties: (testSources.match(/fc\.assert\(/g) ?? []).length,
  words: vocabulary(BOARDS["esp32-s3"]).filter((w) => w.group !== "part").length,
  habits: INTENTS.length,
  boards: BOARD_ORDER.length,
  checks: ward(": a ( -- ) 1 ms ; ' a haunt", BOARDS["esp32-s3"]).checks.length,
  tools: (server.match(/registerTool\(/g) ?? []).length,
};

if (run.numPassedTests !== run.numTotalTests) {
  console.error(`✕ ${run.numTotalTests - run.numPassedTests} test(s) failing`);
  process.exit(1);
}

const readme = readFileSync(join(root, "README.md"), "utf8");
const claims = [...readme.matchAll(/<!--claim:(\w+)-->(\d+)<!--\/claim-->/g)];
let bad = 0;
for (const [, key, stated] of claims) {
  const real = actual[key];
  const ok = real === Number(stated);
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✕"} ${key.padEnd(11)} README says ${stated.padStart(3)}, code says ${real ?? "?"}`);
}
if (!claims.length) {
  console.error("✕ no claims found in README.md");
  process.exit(1);
}
console.log(bad ? `\n${bad} claim(s) out of date.` : `\nAll ${claims.length} claims match the code.`);
process.exit(bad ? 1 : 0);
