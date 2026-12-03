# Possession

**Speak, and the hardware obeys.** Possession turns plain English into Forth, proves it safe on a ghost board, then runs it live on a real microcontroller. No compile. No flash. Nothing reaches silicon until the Ward says yes.

Kiroween 2026 · **Skeleton Crew**: one template (`packages/core`), two very different apps built on it (`apps/seance-studio`, `apps/familiar`).

**Live:** [possession-studio.vercel.app](https://possession-studio.vercel.app) (landing + Studio) · [possession-familiar.vercel.app](https://possession-familiar.vercel.app) (Summon). No login, no hardware needed.

---

## Judges, 60 seconds

Open the live links above, or run it locally:

```sh
npm ci && npm run dev            # Séance Studio → http://localhost:5173
npm run dev:familiar             # Summon      → http://localhost:5174
```

1. **Studio** (`#/studio`): it opens running *Breathe*. Click **Glow when near** in the left panel (or drag it onto the board). A touch pad appears, wired up. Hold **Hold hand over pad** in the toolbar and the LED brightens as the hand comes down.
2. Drag any part around the breadboard; the wire follows. Click it, then **Remove from board**. The safety check on the right says *Blocked: Add the LED to the board first.*
3. Type “a scared heartbeat” in the box at the top left and press **Make it**.
4. **Summon**: press **Start** and pick **Demo chip** (or your own ESP32). It runs the code on the chip and reads the touch pad and light back. Real pads all read differently, so the demo chip's pad is set up to be off: attempt 1 misses, then Summon learns that pad's numbers and attempt 2 works.
5. **Real hardware**: [`docs/hardware.md`](docs/hardware.md). In Chrome or Edge, press **Set up board** once to install the firmware, then **Upload to board**. No board? **Upload to board** offers a demo upload to a simulated chip.

## Why

Getting code onto a microcontroller means editing, compiling and flashing again, 30–90 s per change. AI makes that loop *worse*: every confident wrong guess costs another flash, and some freeze the board. And AI agents are starting to act in the physical world without a safe, live, checkable way to touch hardware.

Possession is that way:

- **The spirit** turns intent into Forth. Forth (1970) is small, interactive and redefinable while running, so the chip never reboots.
- **The Ward** proves the spell before it runs.
- **The ghost board** rehearses it in simulated time.
- **Possession** casts it over WebSerial. It only accepts the Ward's report for that exact text, on that exact board.

**For** makers, students and teachers (no kit needed: the ghost board is the whole experience) and embedded developers prototyping. **Also for** AI agents: `possession-mcp` gives Kiro hands on a real chip under the same rules.

## Two apps, one template

| | Séance Studio (App 1) | Summon (App 2) |
|---|---|---|
| You give it | an instruction: "a heartbeat, but scared" | a **goal**: "glow brighter the closer my hand gets" |
| It does | conjure → Ward → ghost → possess | conjure → Ward → run on a chip (yours or a simulated one) → read it back → **deterministic check** → revise (≤ 4) |
| Shows off | the Ouija rail, live redefinition, pin permissions, the Grimoire | closed-loop learning from a trace, honest failure |

Both use `@possession/core` (the template, zero runtime dependencies) and `@possession/ui` (the bench).

## The Ward: <!--claim:checks-->6<!--/claim--> checks

| Check | Refuses, for example |
|---|---|
| Every word is known | `pad` on a Pico ("no touch pad here; try `button`") |
| Pins can do what's asked | dimming D13 on an Uno (no PWM there), driving input-only GPIO34 |
| Only granted pins | a pin the person revoked |
| Stack effects add up | `: twice ( n -- n ) dup + dup ;` (it really leaves two) |
| Every loop rests | `: spin ( -- ) led toggle ; ' spin haunt` (would freeze the chip) |
| Ghost rehearsal | `9 3 - on` (a computed pin the spell never declared) |

## Boards: <!--claim:boards-->4<!--/claim-->

| Board | Status | Quirk the ghost models |
|---|---|---|
| ESP32-S3-DevKitC-1 | possessable (ESP32forth) | touch readings **rise** when touched; RGB LED on GPIO48/38 |
| ESP32 DevKit V1 | possessable (ESP32forth) | touch readings **fall**; GPIO34–39 input only |
| Raspberry Pi Pico | ghost only (zeptoforth prelude to come) | no capacitive touch |
| Arduino Uno R3 | ghost only (FlashForth prelude to come) | PWM only on ~3 5 6 9 10 11 |

Parts have names (`led`, `pad`, `button`, `buzzer`, `servo`, `onboard`), so one spell runs on any board. The vocabulary is <!--claim:words-->73<!--/claim--> words.

## Numbers (checked by `npm run check-claims`)

- <!--claim:tests-->73<!--/claim--> tests, including <!--claim:properties-->17<!--/claim--> fast-check properties. Among them:
  - **Ward soundness:** an accepted spell never touches an ungranted pin.
  - Stack-effect inference matches the VM.
  - The offline spirit never writes a spell the Ward refuses. This property found a real bug: "be possessed on the onboard led" on an Uno.
- <!--claim:habits-->17<!--/claim--> offline habits.
- <!--claim:tools-->10<!--/claim--> MCP tools.

## Run it

```sh
npm ci
npm run dev            # Studio + landing (5173)
npm run dev:familiar   # Summon (5174)
npm test               # unit + property tests
npm run check-claims   # verify every number in this README
npm run mcp            # possession-mcp over stdio
cp .env.example .env   # optional: ANTHROPIC_API_KEY wakes the online spirit
```

Architecture: [`docs/architecture.md`](docs/architecture.md). Hardware: [`docs/hardware.md`](docs/hardware.md).

## Provenance

Possession was built in Kiro by both of us (Sid on the core, hardware and first build of both apps; Peter on the UI, the redesigns and the film). Each day's work is logged in `KIRO_JOURNEY.md`. ESP32forth (Apache-2.0) is pre-existing firmware we flash, not part of this repo.

| Kiro feature | What is in this repo | Where |
|---|---|---|
| Steering | Four files: product, tech, structure, ghost-first | `.kiro/steering/` |
| MCP | `possession-mcp`, 10 tools, registered for Kiro. Tested on a real ESP32-S3 with `serial_open`, `cast`, `read pad touch@` and `banish` | `.kiro/settings/mcp.json`, `packages/mcp/` |
| Property-based testing | 17 fast-check properties. One found a real bug: the offline spirit wrote "be possessed on the onboard led" on an Uno | `packages/core` tests |
| Specs | Not committed yet. The build spec they come from is `docs/plan.md` §14 | `docs/plan.md` |
| Hooks, custom agents, powers | Not in the repo yet | — |

## Credits

Music in the demo video: "Arcade" by [Flanzen](https://soundcloud.com/flanzen), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), shortened for the film.

## License

MIT, see [LICENSE](LICENSE).
