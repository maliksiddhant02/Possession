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

## 2026-12-04: public history, safety and Kiro configuration (Peter)
- **Built:** added the public-repository link, fixed the Windows scripts and chip wire boundary, made the Ward reject runtime-computed direct pins and non-resting paths, added a live deferred-word regression test, revised the seven specs from the first pass against the finished code, added manual claim/hardware/journal hooks and a VM-save documentation hook, and generated `docs/forth-subset.md` from `vm.ts`. The suite had 91 tests before this configuration work, and the README claim matched it.
- **Kiro:** Kiro IDE chat and the design-first spec workflow created the specs and hooks before the code; this pass revised the specs to match what was built. Kiro's `general-task-execution` subagents read the VM, ghost, Ward, transport, spirits, Studio, shared UI, Familiar and MCP code and tests; Kiro's `introspect` subagent checked the official specs, hooks and agent documentation. Kiro's file tools read and wrote workspace files. PowerShell inspected the repository and ran commands; Git created the commits; npm ran scripts; Vitest and TypeScript verified the implementation; `check-claims` verified README numbers. No real-board command ran.
- **Went wrong:** `npm ci` made one unchanged file look modified because of Windows metadata. The original save hook later fired successfully. The API bundle differences were real generated-code changes, not formatting, and restoring them was a mistake. The new VM documentation hook did not emit visible output in the already-running session, so Kiro performed its documented action directly from `vm.ts` and removed the temporary smoke-test comment.

## 2026-12-04: project agents, red-team and judge (Peter)
- **Built:** three workspace agents in `.kiro/agents` written from the current code: `forth-familiar` (drafts Forth, may only read files and call the simulation tools `ward_check` and `ghost_run`), `ward-redteam` (attacks the Ward, same simulation-only limits), and `judge` (read-only scoring, no MCP). Then used the red-team findings to harden the Ward and froze each finding as a regression test. The suite went from 91 to 96 tests.
- **Kiro:** Kiro's `custom-agent-creator` subagent built the three agent definitions with narrow tool allow-lists and explicit denials of writes, shell and every real-chip MCP tool. The `ward-redteam` and `judge` agents are workspace definitions and are not directly dispatchable as subagents in this session, so Kiro ran their exact definitions: the red-team probes through a Node script against the Ward and ghost (simulation only), and the judge through a read-only `general-task-execution` subagent following `.kiro/agents/judge.md`. Git, npm, Vitest and TypeScript did the versioning, running and checking. No real-board command ran.
- **What the agents found:** red-team got three programs past the Ward, all by hiding hardware or stack use behind dispatch the static checks could not follow after the 4-second rehearsal: a board pin toggled through `['] on execute`, the same through a `defer`/`is` indirection, and a stack imbalance behind a deferred word. The Ward now refuses a board word reached through `execute` or bound to a deferred word, refuses a deferred word set from a runtime-computed value, and resolves a single-binding deferred word's stack effect so the hidden imbalance is caught. No built-in behaviour had to lose a rule. The judge scored the repo 35/50 and flagged stale counts in secondary docs (`docs/architecture.md` says six checks and 16 habits; `ONBOARDING.md` says 49 tests) and a `serial_send` name in steering that no longer exists; its report is recorded but not yet acted on.
- **Went wrong:** the two restricted agents could not be launched as subagents here, so their behaviour was reproduced faithfully rather than invoked by name. The judge runs read-only without directory listing, so it could not confirm the `.kiro/hooks/` files exist and listed them as unverified even though they are committed.
