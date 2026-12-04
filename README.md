# Possession

![The Possession board: an ESP32 on a Ouija board, with its light glowing red](docs/thumbnail-youtube.png)

**Type what you want a light, motor or buzzer to do, and a real chip does it in under a second.**

You write "a heartbeat, but scared". Possession turns it into a small program, checks it, tries it on a 3D copy of your board, then runs it on the real one. You don't need to know any code. On the live site, an AI (Claude) writes the code for anything you describe; if it's unavailable, the built-in behaviours take over.

**Try it now, no chip and no login:** [open Studio](https://possession-studio.vercel.app/#/studio) or [open Summon](https://possession-familiar.vercel.app). The demo video is near the top of [the landing page](https://possession-studio.vercel.app).

## The problem

Change one number in a gadget and you usually wait 30 to 90 seconds to find out if it worked, which puts beginners off. We made this for students, teachers and people who tinker at home, and you don't need a chip to start.

## Try it

1. Open [Studio](https://possession-studio.vercel.app/#/studio), type "a scared heartbeat" and press **Make it**. Watch it run on the 3D board.
2. Pick **Glow when near**, which adds a touch pad to the board. Move your cursor to the pad and the light gets brighter.
3. Open [Summon](https://possession-familiar.vercel.app), press **Start** and choose **Demo chip**. It gets the first try wrong, then fixes its own code.

Got an ESP32? Follow [the hardware guide](docs/hardware.md).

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

### Build your own app

You can use the template to make your own app. This is the smallest one: it turns "a scared heartbeat" into code, checks that it's safe, and runs it on a pretend chip.

```ts
import { BOARDS, Possession, demoChip, offlineConjure, ward } from "@possession/core";

const board = BOARDS["esp32-s3"];                                  // pick your board
const { spell } = offlineConjure("a scared heartbeat", { board }); // turn plain English into code
const report = ward(spell, board);                                 // check it's safe
await new Possession(demoChip(board), board).cast(spell, report);  // run it on the pretend chip
```

To use a real chip, replace `demoChip(board)` with a USB connection (`SerialLink`).

## How it works

The AI works: ask for something new in your own words and it writes a program for your board.

The code is written in Forth, a language from 1970. It's small enough to live on the chip and change while it's running, so you don't compile anything and the chip doesn't restart. We haven't seen anyone else put it behind plain English.

Before any code reaches your chip, it has to get past the Ward, our safety check. It runs <!--claim:checks-->7<!--/claim--> checks, and it'll refuse code that never pauses (which freezes the chip), or that uses a pin you didn't allow. Then the 3D board runs the program first, as a rehearsal.

## What it can't do yet

- Summon can read the light, buzzer, servo, touch pad and button, but not the onboard light.
- We've run Studio on a real ESP32-S3. So far, Summon has only been tested on the demo chip.
- The classic ESP32 works on the 3D board and has firmware, but we haven't run it on a real chip.

## Built with Kiro

Everything in Possession was built with [Kiro](https://kiro.dev) for Kiroween 2026. [KIRO_JOURNEY.md](KIRO_JOURNEY.md) is our daily log of what we built, which Kiro feature did the work, and what went wrong.

- The [steering files](.kiro/steering/) tell Kiro what we're building. They also hold the one rule it can't break: nothing reaches a real chip until it's been checked and rehearsed.
- Each [spec](.kiro/specs/) has a design and a task list.
- One of our [hooks](.kiro/hooks/) runs the tests when we save core code. Another updates the Forth reference.
- We have three [agents](.kiro/agents/). One drafts Forth, one tries to sneak bad programs past the Ward, and one scores the project.
- Kiro can write to a real chip and read it back through our [MCP server](packages/mcp/), which has <!--claim:tools-->10<!--/claim--> tools and the same safety check.
- Our <!--claim:properties-->17<!--/claim--> [property-based tests](packages/core/test/) throw hundreds of random cases at the code. One caught us writing a program that an Arduino Uno couldn't run.

## Run it yourself

You need Node 24.

```sh
npm ci
npm run dev            # Studio and the landing page, http://localhost:5173
npm run dev:familiar   # Summon, http://localhost:5174
npm test
```

There are <!--claim:tests-->98<!--/claim--> tests. To switch the AI on, put `ANTHROPIC_API_KEY=your-key` in a `.env` file in this folder. Without a key, or if the AI fails, both apps fall back to the built-in behaviours and say so. If you want to read the code, start with [the architecture notes](docs/architecture.md).

## Credits

Made by Siddhant Malik and Peter Ma.

The chip runs [ESP32forth](https://esp32forth.appspot.com/ESP32forth.html) (Apache-2.0), which existed before this project. We added seven words to it.

The music in the demo video is "Arcade" by [Flanzen](https://soundcloud.com/flanzen), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), shortened for the film.

MIT licence, see [LICENSE](LICENSE).
