import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://localhost:5173/#/studio");
await page.waitForTimeout(1500);
await page.click("text=Got it").catch(() => {});
await page.click("text=Glow when near");
await page.waitForTimeout(800);
// hold the hand button for 2 s and screenshot while held
const btn = page.locator("button", { hasText: "Hold hand over pad" });
const box = (await btn.boundingBox())!;
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.mouse.down();
await page.waitForTimeout(2200);
await page.screenshot({ path: "/tmp/b3.png" });
await page.mouse.up();
// drag the buzzer card onto the canvas (HTML5 drag and drop)
await page.dragAndDrop("text=Buzzer", "canvas");
await page.waitForTimeout(800);
// drag the LED in 3D: find it roughly, mouse drag across canvas
await page.screenshot({ path: "/tmp/b4.png" });
console.log(await page.locator("text=Safe to run").count(), "safe;", await page.locator("text=On the board").count(), "parts on board");
await browser.close();
