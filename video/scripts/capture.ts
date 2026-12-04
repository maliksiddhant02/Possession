// Records the UI clips the film cuts from, as mp4, into public/ui/. Needs Studio and Summon running locally.
// Frames come from Chrome's screencast (no Playwright ffmpeg needed) and are stitched by Remotion's ffmpeg.
//   node scripts/capture.ts [clip ...]        (no names = all clips)
// The site-* clips are the ones on the landing page: cropped, with a cursor, into apps/seance-studio/public/clips/.
// STUDIO / SUMMON override the URLs (defaults: the dev servers); CHROME points at a Chrome binary.
import { chromium, type Page } from "playwright";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const STUDIO = process.env.STUDIO ?? "http://localhost:5173/";
const SUMMON = process.env.SUMMON ?? "http://localhost:5174/";
// A smaller viewport at 2x: the UI reads bigger on video and stays sharp when the film pushes in.
const W = 1440, H = 810, DPR = 2;

const typeSlowly = (p: Page, label: string, text: string) => p.getByLabel(label).pressSequentially(text, { delay: 70 });

// ---- the landing page's clips
const SITE = { w: 1280, h: 796, dpr: 1.5, cw: 1280, ch: 720 };
const PAD = [717, 392]; // the touch pad on the 3D board, at that size
let at = [640, 700];
/** Move like a hand: quick in the middle, slow at the ends. */
async function glide(p: Page, x: number, y: number, ms = 600) {
  const [x0, y0] = at, n = Math.round(ms / 16);
  for (let i = 1; i <= n; i++) {
    const t = i / n, k = t * t * (3 - 2 * t);
    await p.mouse.move(x0 + (x - x0) * k, y0 + (y - y0) * k);
    await p.waitForTimeout(12);
  }
  at = [x, y];
}
async function press(p: Page, name: string | RegExp, role: "button" | "tab" = "button") {
  const b = (await p.getByRole(role, { name, exact: typeof name === "string" }).first().boundingBox())!;
  await glide(p, b.x + Math.min(b.width / 2, 70), b.y + b.height / 2);
  await p.waitForTimeout(120);
  await p.mouse.click(at[0], at[1]);
}
async function drag(p: Page, name: string, x: number, y: number) {
  const b = (await p.getByRole("button", { name, exact: true }).first().boundingBox())!;
  await glide(p, b.x + 50, b.y + b.height / 2);
  await p.mouse.down();
  await glide(p, x, y, 1500);
  await p.waitForTimeout(350);
  await p.mouse.up();
}
/** Playwright's mouse is invisible, so draw one. It's a popover, to stay above dialogs. */
const drawCursor = () => {
  addEventListener("DOMContentLoaded", () => {
    const c = document.createElement("div");
    c.popover = "manual";
    c.style.cssText = "position:fixed;inset:0 auto auto 0;margin:0;padding:0;border:0;background:none;overflow:visible;pointer-events:none;width:26px;height:26px";
    c.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2v17l4.6-4.3 3 6.8 3.1-1.4-3-6.6H18z" fill="#fff" stroke="#12040a" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.body.append(c);
    let top: Element | null = null;
    const move = (e: MouseEvent) => {
      const d = document.querySelector("dialog[open]");
      if (d !== top || !c.matches(":popover-open")) {
        top = d;
        if (c.matches(":popover-open")) c.hidePopover();
        c.showPopover();
      }
      c.style.transform = `translate(${e.clientX - 4}px,${e.clientY - 2}px)`;
    };
    for (const ev of ["mousemove", "dragover"] as const) addEventListener(ev, move as (e: Event) => void, true);
  });
};

const CLIPS: Record<string, { url: string; run: (p: Page) => Promise<void>; /** Landing page clips: the crop's left and top, and what to do before recording. */ crop?: [number, number]; before?: (p: Page) => Promise<void> }> = {
  "site-make": {
    url: STUDIO + "#/studio",
    crop: [0, 60],
    before: (p) => p.getByRole("button", { name: "Reset", exact: true }).click(),
    run: async (p) => {
      await p.waitForTimeout(500);
      await glide(p, 120, 160);
      await p.mouse.click(120, 160);
      await p.keyboard.type("scream when I touch the pad", { delay: 55 });
      await press(p, "Make it");
      await p.waitForTimeout(700);
      for (let i = 0; i < 2; i++) {
        await glide(p, PAD[0], PAD[1], 900);
        await p.waitForTimeout(1100);
        await glide(p, 640, 560, 600);
        await p.waitForTimeout(400);
      }
    },
  },
  "site-parts": {
    url: STUDIO + "#/studio",
    crop: [0, 60],
    before: async (p) => {
      await p.getByRole("button", { name: "Reset", exact: true }).click();
      await p.getByRole("button", { name: "Parts", exact: true }).click();
      await p.getByRole("button", { name: "Zoom out" }).click(); // so the servo fits
      await p.waitForTimeout(600);
    },
    run: async (p) => {
      await p.waitForTimeout(400);
      await drag(p, "Buzzer", 700, 425);
      await p.waitForTimeout(300);
      await drag(p, "Servo motor", 870, 430);
      await p.waitForTimeout(300);
      await press(p, "Behaviours");
      for (const b of ["Heartbeat", "Wave", "Siren"]) {
        await press(p, b);
        await p.waitForTimeout(500);
      }
      await glide(p, 420, 620);
      await p.waitForTimeout(2600);
    },
  },
  "site-share": {
    url: STUDIO + "#/studio",
    crop: [0, 0],
    before: async (p) => {
      await p.getByRole("button", { name: "Reset", exact: true }).click();
      for (const b of ["Glow when near", "Rainbow"]) await p.getByRole("button", { name: b, exact: true }).click();
    },
    run: async (p) => {
      await p.waitForTimeout(700);
      await press(p, "Share");
      await p.waitForTimeout(1500);
      const url = await p.evaluate(() => navigator.clipboard.readText());
      // The friend's side: a message with the link in it, which they click. The address shown is the live site's.
      await p.evaluate((u) => {
        const d = document.createElement("div");
        d.style.cssText = "position:fixed;inset:0;z-index:9999;display:grid;place-content:center;justify-items:center;gap:28px;background:#f4e3e3;color:#12040a;font:400 52px/1.1 var(--display)";
        d.innerHTML = '<span>Your friend gets the link</span><a id="link" style="font:500 24px/1.3 var(--font);color:#c72c41;text-decoration:underline;text-underline-offset:5px"></a>';
        d.querySelector("a")!.textContent = `possession-studio.vercel.app/${u.slice(u.indexOf("#"), u.indexOf("#") + 22)}…`;
        document.body.append(d);
      }, url);
      await p.waitForTimeout(1300);
      const b = (await p.locator("#link").boundingBox())!;
      await glide(p, b.x + 190, b.y + b.height / 2, 800);
      await p.waitForTimeout(450);
      // Same page but for the part after the #, so it has to be reloaded to open like a fresh visit.
      await p.evaluate((u) => ((location.href = u), location.reload()), url);
      await p.getByText("Someone shared this with you.").waitFor();
      await p.waitForTimeout(1900);
      await glide(p, PAD[0], PAD[1], 900);
      await p.waitForTimeout(1600);
      await glide(p, 640, 600, 600);
      await p.waitForTimeout(700);
    },
  },
  "site-summon": {
    url: SUMMON,
    crop: [0, 60],
    run: async (p) => {
      await p.waitForTimeout(500);
      await p.keyboard.press("Escape");
      await p.getByRole("button", { name: "Start", exact: true }).click();
      await p.waitForTimeout(500);
      await press(p, /Demo chip/);
      await glide(p, 640, 640);
      await p.getByText("It works", { exact: true }).waitFor({ timeout: 60000 });
      await p.waitForTimeout(900);
      await glide(p, PAD[0], PAD[1], 900);
      await p.waitForTimeout(1500);
      await glide(p, 640, 600, 600);
      await p.waitForTimeout(800);
    },
  },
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
const ARGS = ["--ignore-gpu-blocklist", "--enable-gpu-rasterization", ...(process.platform === "win32" ? ["--use-angle=d3d11"] : [])];
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ARGS });
for (const name of names) {
  const clip = CLIPS[name];
  const dir = `out/rec-${name}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const size = clip.crop ? SITE : { w: W, h: H, dpr: DPR };
  // Screencasts ignore an emulated pixel ratio, so the site clips use a real one. The window is bigger than the page by its frame.
  const own = clip.crop && (await chromium.launch({ executablePath: process.env.CHROME, args: [...ARGS, `--force-device-scale-factor=${size.dpr}`, `--window-size=${size.w + 16},${size.h + 95}`] }));
  const context = await (own ?? browser).newContext({ ...(own ? { viewport: null } : { viewport: { width: size.w, height: size.h }, deviceScaleFactor: size.dpr }), permissions: ["clipboard-read", "clipboard-write"] });
  const page = await context.newPage();
  if (clip.crop) await page.addInitScript(drawCursor);
  // Seen already: the first-visit guides would cover everything.
  if (clip.crop) await page.addInitScript(() => ["studio", "summon"].forEach((id) => localStorage.setItem(`possession.guide.${id}`, "1")));
  page.on("pageerror", (e) => console.log(`[${name}] ${e.message}`));
  await page.goto(clip.url, { waitUntil: "load" });
  await page.waitForTimeout(800);
  await page.keyboard.press("Escape"); // skip the first-visit guide
  await page.waitForTimeout(clip.crop ? 2000 : 0);
  await clip.before?.(page);
  await page.waitForTimeout(clip.before ? 600 : 0);
  at = [640, 700];
  const cdp = await page.context().newCDPSession(page);
  const frames: { file: string; t: number }[] = [];
  cdp.on("Page.screencastFrame", (f) => {
    const file = `f${String(frames.length).padStart(5, "0")}.jpg`;
    writeFileSync(`${dir}/${file}`, Buffer.from(f.data, "base64"));
    frames.push({ file, t: f.metadata.timestamp ?? Date.now() / 1000 });
    void cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: size.w * size.dpr, maxHeight: size.h * size.dpr });
  await clip.run(page);
  await cdp.send("Page.stopScreencast");
  if (!clip.crop) await page.screenshot({ path: `public/ui/${name}.png` });
  await context.close();
  await own?.close();
  // Each frame is held until the next one arrived, so the clip plays in real time.
  const list = frames.map((f, i) => `file '${f.file}'\nduration ${((frames[i + 1]?.t ?? f.t + 1 / 30) - f.t).toFixed(4)}`).join("\n");
  writeFileSync(`${dir}/list.txt`, list + `\nfile '${frames.at(-1)!.file}'\n`);
  const site = clip.crop && [clip.crop[0], clip.crop[1]].map((v) => v * SITE.dpr);
  const dest = site ? `../apps/seance-studio/public/clips/${name.slice(5)}` : `public/ui/${name}`;
  mkdirSync("../apps/seance-studio/public/clips", { recursive: true });
  const fit = site ? ["-vf", `"scale=${SITE.w * SITE.dpr}:-2,crop=${SITE.cw * SITE.dpr}:${SITE.ch * SITE.dpr}:${site[0]}:${site[1]}"`, "-movflags", "+faststart", "-preset", "slow"] : [];
  execFileSync("npx", ["remotion", "ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-i", `${dir}/list.txt`, "-r", "30", ...fit, "-c:v", "libx264", "-crf", site ? "27" : "20", "-pix_fmt", "yuv420p", `${dest}.mp4`], { stdio: "inherit", shell: true });
  if (site) execFileSync("npx", ["remotion", "ffmpeg", "-y", "-loglevel", "error", "-i", `${dest}.mp4`, "-frames:v", "1", "-q:v", "4", `${dest}.jpg`], { stdio: "inherit", shell: true });
  console.log(`${name}: ${dest}.mp4 (${frames.length} frames, ${(frames.at(-1)!.t - frames[0].t).toFixed(1)} s)`);
}
await browser.close();
