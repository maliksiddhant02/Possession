// Records the UI clips the film cuts from, as mp4, into public/ui/. Needs Studio and Summon running locally.
// Frames come from Chrome's screencast (no Playwright ffmpeg needed) and are stitched by Remotion's ffmpeg.
//   node scripts/capture.ts [clip ...]        (no names = all clips)
// STUDIO / SUMMON override the URLs (defaults: the dev servers); CHROME points at a Chrome binary.
import { chromium, type Page } from "playwright";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const STUDIO = process.env.STUDIO ?? "http://localhost:5173/";
const SUMMON = process.env.SUMMON ?? "http://localhost:5174/";
// A smaller viewport at 2x: the UI reads bigger on video and stays sharp when the film pushes in.
const W = 1440, H = 810, DPR = 2;

const typeSlowly = (p: Page, label: string, text: string) => p.getByLabel(label).pressSequentially(text, { delay: 70 });

const CLIPS: Record<string, { url: string; run: (p: Page) => Promise<void> }> = {
  // Studio: type a wish, Make it, the practice board runs it.
  "studio-make": {
    url: STUDIO + "#/studio",
    run: async (p) => {
      await p.waitForTimeout(2500);
      await p.getByLabel("Describe what it should do").click();
      await typeSlowly(p, "Describe what it should do", "a heartbeat, but scared");
      await p.waitForTimeout(400);
      await p.keyboard.press("Enter");
      await p.waitForTimeout(7000);
      await p.getByRole("tab", { name: "Code" }).click();
      await p.waitForTimeout(4000);
    },
  },
  // Studio: Upload to board (with no board, the demo upload).
  "studio-upload": {
    url: STUDIO + "#/studio",
    run: async (p) => {
      await p.waitForTimeout(3000);
      await p.getByRole("button", { name: /Upload to board/ }).click();
      await p.waitForTimeout(5000); // hold the chooser so the film can push in on "My board"
      await p.getByText("Demo chip").click();
      await p.waitForTimeout(8000);
    },
  },
  // Landing: the code spelled letter by letter.
  "landing-spell": {
    url: STUDIO + "?snap#spell",
    run: async (p) => {
      await p.waitForTimeout(1500);
      await p.evaluate(() => document.getElementById("spell")?.scrollIntoView());
      await p.waitForTimeout(9000);
    },
  },
  // Landing: the Ward catches a bad idea.
  "landing-ward": {
    url: STUDIO + "?snap#ward",
    run: async (p) => {
      await p.waitForTimeout(1500);
      await p.evaluate(() => document.getElementById("ward")?.scrollIntoView());
      await p.waitForTimeout(2500);
      for (const bad of ["Blink forever, with no pause", "Dim a pin that can't dim", "Sneak onto another pin"]) {
        await p.getByText(bad).first().click();
        await p.waitForTimeout(4500);
      }
    },
  },
  "landing-hero": {
    url: STUDIO + "?snap",
    run: async (p) => {
      await p.waitForTimeout(8000);
    },
  },
  // Summon: the closed loop on "glow brighter the closer my hand gets".
  "summon-run": {
    url: SUMMON,
    run: async (p) => {
      await p.waitForTimeout(2500);
      await p.getByRole("button", { name: /Start/ }).click();
      await p.waitForTimeout(22000);
    },
  },
};

const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CLIPS);
mkdirSync("public/ui", { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ["--ignore-gpu-blocklist", "--enable-gpu-rasterization"] });
for (const name of names) {
  const clip = CLIPS[name];
  const dir = `out/rec-${name}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: DPR });
  page.on("pageerror", (e) => console.log(`[${name}] ${e.message}`));
  await page.goto(clip.url, { waitUntil: "load" });
  await page.waitForTimeout(800);
  await page.keyboard.press("Escape"); // skip the first-visit guide
  const cdp = await page.context().newCDPSession(page);
  const frames: { file: string; t: number }[] = [];
  cdp.on("Page.screencastFrame", (f) => {
    const file = `f${String(frames.length).padStart(5, "0")}.jpg`;
    writeFileSync(`${dir}/${file}`, Buffer.from(f.data, "base64"));
    frames.push({ file, t: f.metadata.timestamp ?? Date.now() / 1000 });
    void cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: W * DPR, maxHeight: H * DPR });
  await clip.run(page);
  await cdp.send("Page.stopScreencast");
  await page.screenshot({ path: `public/ui/${name}.png` });
  await page.close();
  // Each frame is held until the next one arrived, so the clip plays in real time.
  const list = frames.map((f, i) => `file '${f.file}'\nduration ${((frames[i + 1]?.t ?? f.t + 1 / 30) - f.t).toFixed(4)}`).join("\n");
  writeFileSync(`${dir}/list.txt`, list + `\nfile '${frames.at(-1)!.file}'\n`);
  execFileSync("npx", ["remotion", "ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-i", `${dir}/list.txt`, "-r", "30", "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", `public/ui/${name}.mp4`], { stdio: "inherit", shell: true });
  console.log(`${name}: public/ui/${name}.mp4 (${frames.length} frames, ${(frames.at(-1)!.t - frames[0].t).toFixed(1)} s)`);
}
await browser.close();
