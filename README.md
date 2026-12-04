# Possession

![The Possession board: an ESP32 on a Ouija board, with its light glowing red](docs/thumbnail-youtube.png)

**Type what you want a light, motor or buzzer to do, and a real chip does it in under a second.**

You write "a heartbeat, but scared". Possession turns it into a small program, checks it, tries it on a 3D copy of your board, then runs it on the real one. You don't need to know any code.

**Try it now, no chip and no login:** [open Studio](https://possession-studio.vercel.app/#/studio) or [open Summon](https://possession-familiar.vercel.app). The demo video is near the top of [the landing page](https://possession-studio.vercel.app).

## One template, two apps

This is our **Skeleton Crew** entry for Kiroween 2026. The skeleton is `packages/core`. It does the four jobs any app like this needs: turn plain English into code, check the code, rehearse it on a 3D board, and run it on a chip. It has no dependencies.

We built two different apps on it, each in its own folder:

```
apps/
  seance-studio/   App 1: Studio (and the landing page)
  familiar/        App 2: Summon (it used to be called Familiar)
packages/
  core/            the template: both apps are built on this
  ui/              the 3D board and the controls they share
  mcp/             lets an AI agent use the same chip
```

| | Studio | Summon |
|---|---|---|
| You give it | An instruction: "beep when I touch it" | A goal: "glow brighter the closer my hand gets" |
| Who's in charge | You are. Change the speed, swap parts or edit the code | It is. It tests its code on the chip, reads the touch pad and the light back, and rewrites what's wrong |
| It's finished when | You like it | The chip's readings match the goal |

Starting a third app takes a few lines, and they already include the safety check:

```ts
import { BOARDS, Possession, demoChip, offlineConjure, ward } from "@possession/core";

const board = BOARDS["esp32-s3"];
const { spell } = offlineConjure("a scared heartbeat", { board }); // plain English to code
const report = ward(spell, board);                                 // check it and rehearse it
await new Possession(demoChip(board), board).cast(spell, report);  // run it
```

Swap `demoChip` for a connected `SerialLink` and it runs on a real chip (tested on an ESP32-S3). Our MCP server is built on the same template too, and it has no screen at all.

## The problem

Making gadgets is fun. Changing one number, then waiting 30 to 90 seconds to find out if it worked, isn't.

That wait puts beginners off. Asking a chatbot for the code doesn't help much either, because you still have to install the tools and load the code yourself, and if it's wrong, your chip can freeze.

So we made this for students, teachers and people who tinker at home. You don't have to own a chip to start, since the 3D board works by itself.

## Try it in two minutes

1. Open [Studio](https://possession-studio.vercel.app/#/studio), type "a scared heartbeat" and press **Make it**.
2. Pick **Glow when near**, then move your cursor to the touch pad. Your cursor is the hand.
3. Press **Upload to board** and choose **Demo chip**. It gets the same lines a real chip would.
4. Press **Share** and send someone the link. It opens on their 3D board, already running, with no account and no chip.
5. Open [Summon](https://possession-familiar.vercel.app), press **Start** and choose **Demo chip**. We set its touch pad up to read differently than expected, so the first try misses. The second one works.

Got an ESP32? Plug it in, open Studio in Chrome or Edge, and press **Set up board** once. There's more in [the hardware guide](docs/hardware.md).

## How it works

The trick is **Forth**, a language from 1970. It's small enough to live on the chip and change while it's running, so there's nothing to compile and the chip never restarts. We haven't seen anyone else put it behind plain English.

Before any code reaches your chip, it has to get past the **Ward**, our safety check. It runs <!--claim:checks-->7<!--/claim--> checks, and it'll refuse code that never pauses (which freezes the chip), or that uses a pin you didn't allow. Then the 3D board runs the program first, as a rehearsal.

The Ouija board isn't just for Halloween, by the way. On the landing page, the planchette spells out the code letter by letter, then slides to YES or NO when the Ward decides.

## Which boards work

Both the ESP32-S3 and the classic ESP32 work on the 3D board. Only the ESP32-S3 has been tested on a real chip. The classic ESP32 has firmware and pin maps, but we haven't run it on hardware yet.

## What it can't do yet

- The live sites don't have an AI key, so they know <!--claim:habits-->17<!--/claim--> kinds of request. Add a key and the AI can write new programs.
- Summon can read the light, buzzer, servo, touch pad and button, but not the onboard light.
- We've run Studio on a real ESP32-S3. So far, Summon has only been tested on the demo chip.

## Built with Kiro

Everything in Possession was built with [Kiro](https://kiro.dev) for Kiroween 2026. That covers the code, the specs, the steering and the chat that produced them. Siddhant worked on the hardware and core, Peter on the UI, the AI and the film.

[KIRO_JOURNEY.md](KIRO_JOURNEY.md) is our daily log. Each entry says what we built, which Kiro feature did the work, and what went wrong.

Parts of the repo that live in `.kiro/`:

- **Steering**, in [`.kiro/steering/`](.kiro/steering/). Four files tell Kiro what we're building and how the repo is laid out. They also hold the one rule it can't break: nothing reaches a real chip until it's been checked and rehearsed.
- **Specs**, in [`.kiro/specs/`](.kiro/specs/), each with requirements, design and tasks: [core-vm](.kiro/specs/core-vm/), [ward](.kiro/specs/ward/), [transport-webserial](.kiro/specs/transport-webserial/), [conjure](.kiro/specs/conjure/), [studio-ui](.kiro/specs/studio-ui/), [familiar-loop](.kiro/specs/familiar-loop/), [possession-mcp](.kiro/specs/possession-mcp/), [hot-swap-deferred-behaviour](.kiro/specs/hot-swap-deferred-behaviour/) and [windows-script-portability](.kiro/specs/windows-script-portability/).
- **Hooks**, in [`.kiro/hooks/`](.kiro/hooks/). Saving a file in `packages/core` runs the tests. Changing the VM updates the Forth reference in `docs/forth-subset.md`. Three run on demand: the README claim check, the real-board hardware suite and the journal entry.
- **Agents**, in [`.kiro/agents/`](.kiro/agents/). `forth-familiar` drafts Forth and can only read files and rehearse on the ghost board. `ward-redteam` tries to get programs past the Ward, also simulation only. `judge` scores the project from the repo, read-only.
- The MCP server, in `packages/mcp/` and registered in `.kiro/settings/mcp.json`. It has <!--claim:tools-->10<!--/claim--> tools, so Kiro can write to a real chip and read it back. It goes through the same safety check as everything else.
- Property-based tests, in `packages/core/test/`. <!--claim:properties-->17<!--/claim--> tests throw hundreds of random cases at the code. One caught us writing a program that an Arduino Uno couldn't run.

## Run it yourself

You need Node 24.

```sh
npm ci
npm run dev            # Studio and the landing page, http://localhost:5173
npm run dev:familiar   # Summon, http://localhost:5174
npm test
```

There are <!--claim:tests-->96<!--/claim--> tests. To switch the AI on, put `ANTHROPIC_API_KEY=your-key` in a `.env` file in this folder. If you want to read the code, start with [the architecture notes](docs/architecture.md).

## Credits

Made by Siddhant Malik and Peter Ma.

The chip runs [ESP32forth](https://esp32forth.appspot.com/ESP32forth.html) (Apache-2.0), which existed before this project. We added seven words to it.

The music in the demo video is "Arcade" by [Flanzen](https://soundcloud.com/flanzen), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), shortened for the film.

MIT licence, see [LICENSE](LICENSE).
