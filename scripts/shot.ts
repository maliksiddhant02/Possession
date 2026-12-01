// Screenshot a page (dev aid): node scripts/shot.ts <url> <out.png> [width] [height] [waitMs] [actions-json]
import { chromium } from "playwright";
const [url, out, w = "1600", h = "1000", wait = "4000", actions = "[]"] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: 1 });
const logs: string[] = [];
page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") logs.push(`[${m.type()}] ${m.text()}`); });
page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));
await page.goto(url, { waitUntil: "load" });
for (const a of JSON.parse(actions) as { click?: string; fill?: [string, string]; press?: string; wait?: number; eval?: string }[]) {
  if (a.click) await page.click(a.click);
  if (a.fill) await page.fill(a.fill[0], a.fill[1]);
  if (a.press) await page.keyboard.press(a.press);
  if (a.eval) await page.evaluate(a.eval);
  if (a.wait) await page.waitForTimeout(a.wait);
}
await page.waitForTimeout(Number(wait));
await page.screenshot({ path: out });
console.log(logs.slice(0, 25).join("\n") || "(no console errors)");
await browser.close();
