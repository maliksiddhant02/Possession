import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://localhost:5173/#/studio");
await page.waitForTimeout(1500);
await page.click("text=Got it").catch(() => {});
await page.dragAndDrop("text=Buzzer", "canvas");
await page.waitForTimeout(1000);
await page.screenshot({ path: "/tmp/d0.png" });
await page.mouse.move(802, 474);
await page.mouse.down();
for (let i = 1; i <= 12; i++) { await page.mouse.move(802 + i * 12, 474 + i * 9); await page.waitForTimeout(30); }
await page.mouse.up();
await page.waitForTimeout(600);
await page.screenshot({ path: "/tmp/d1.png" });
console.log("selected panel:", await page.locator("h3").allTextContents());
await browser.close();
