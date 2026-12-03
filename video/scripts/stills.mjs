// Stills at film beats, fast (one bundle): node scripts/stills.mjs <prefix> <beat> <beat> ...
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";
const [prefix, ...beats] = process.argv.slice(2);
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), webpackOverride: (c) => ({ ...c, resolve: { ...c.resolve, modules: [path.resolve("node_modules"), "node_modules"] } }) });
const opts = { serveUrl, chromiumOptions: { gl: "angle" } };
const composition = await selectComposition({ ...opts, id: "Possession" });
await Promise.all([0, 1, 2, 3].map(async (w) => {
  for (let i = w; i < beats.length; i += 4) await renderStill({ ...opts, composition, frame: Math.round((Number(beats[i]) * 60 * 60) / 122), output: `out/${prefix}${beats[i].padStart(5, "0")}.jpg`, imageFormat: "jpeg", scale: 0.4 });
}));
