# Kiro journey

How we built Possession with Kiro, one dated entry per working day. Kiro built all of Possession, used by both of us (Sid on hardware and core, Peter on UI, AI and the film). Chat and steering were made in Kiro. The specs in `.kiro/specs/` were written before the code.

Each entry: what we built, which Kiro feature did the work, what went wrong.

---

## 2026-11-28: idea and plan (Sid, Peter)
- **Built:** graded 11 ideas against the rubric, swept competitor repos, chose Possession v2, wrote the plan, spec and roadmap (`docs/plan.md` §12 to §15) and onboarding.
- **Kiro:** the plan, spec and roadmap were written in Kiro chat.

## 2026-12-02: the template and both apps (Sid)
- **Built:** npm-workspaces scaffold; the resumable Forth VM, four boards, the ghost board and the Ward; the offline spirit and the closed loop; WebSerial transport, online spirit and share links; the 3D bench and Séance Studio; the landing and Summon; `possession-mcp`; README with verified claims; both apps live on Vercel; builder blocks and plain-language checks.
- **Kiro:** the scaffold, VM, Ward, both apps and the MCP server were built in Kiro from the specs in `.kiro/specs/` and the steering in `.kiro/steering/`.
- **Went wrong:**
  - Vercel ships `.ts` imports uncompiled, so the conjure function is bundled to plain JS (`npm run bundle:api`).
  - Revoking a permission didn't stop a running habit straight away; fixed.
  - Some dimming habits tried to dim pins that can't; the spirit now refuses.

## 2026-12-02: redesign (Peter)
- **Built:** the "Board, fabricated" look (Ouija board as a PCB, 3D planchette), then the scroll-story landing, new type and logo, then the crimson velvet palette and no cards.
- **Kiro:** the redesign was done in Kiro chat.
- **Went wrong:** the preview throttled camera motion to about 1 fps, so camera moves had to be judged in a real browser.

## 2026-12-03: real hardware (Sid)
- **Built:** verified on a real ESP32-S3-DevKitC-1; firmware with Possession's 7 C words; firmware install from the browser (esptool-js); live sync; Keep on board (`autoexec.fs`); rescue a stuck board; one S3 image that answers on both USB ports.
- **Kiro:** the work was done in Kiro. `possession-mcp` (registered in `.kiro/settings/mcp.json`) was tested on the real S3: `serial_open`, `cast`, `read pad touch@` and `banish`.
- **Went wrong** (all only showed up on hardware):
  - ESP32forth's ledc words take mHz, not Hz.
  - It prints ` ok` after errors, so success can't be read from ` ok` alone.
  - On the S3's USB serial, RTS is wired to reset.
  - An RTS reset after flashing could land back in download mode; fixed with a watchdog reset.
  - A reset board forgets the prelude; fixed with an automatic re-bind.
  - `file-size` returns a single cell.

## 2026-12-03: Summon, guides and the demo chip (Peter)
- **Built:** renamed Familiar to Summon (visible name only); a fact pass on the landing; first-run guides in Studio and Summon; the Demo chip for judges with no ESP32; the film script and a first cut in `video/`; brought `.kiro/steering/` up to date with the build; Summon tests on a real or demo chip; the demo film cut around the 3D board; plain-English requests that open Studio with the landing wish.
- **Kiro:** Summon, the guides, the Demo chip and the steering update were all done in Kiro.
- **Went wrong:** the landing claimed Studio reads the chip's sensors (only Summon does) and that the Ward prevents damage; both removed.

## 2026-12-04: `.kiro/` rebuilt
- **Built:** eight specs in `.kiro/specs/` (core-vm, ward, transport-webserial, conjure, studio-ui, familiar-loop, possession-mcp, night-watch), six hooks in `.kiro/hooks/`, and three agents in `.kiro/agents/` (forth-familiar, ward-redteam, judge). They were generated in Kiro by the team from the code and `docs/plan.md` §14.
- **Kiro:** the specs, hooks and agents were generated in Kiro by the team. Each requirements file says where the code and the plan differ.
- **Went wrong:** the `.kiro/` folder had only steering and the MCP config, with no specs, hooks or agents. That was the biggest submission risk in `docs/submission.md`.
