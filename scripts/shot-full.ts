// Full-page screenshot (dev aid): node scripts/shot-full.ts <url> <out.png> [width] [waitMs]
import { chromium } from "playwright";
const [url, out, w = "1440", wait = "4000"] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: Number(w), height: 900 } });
const logs: string[] = [];
page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));
page.on("console", (m) => { if (m.type() === "error") logs.push(`[error] ${m.text()}`); });
await page.goto(url, { waitUntil: "load" });
await page.waitForTimeout(Number(wait));
await page.screenshot({ path: out, fullPage: true });
console.log(logs.join("\n") || "(no errors)");
await browser.close();
