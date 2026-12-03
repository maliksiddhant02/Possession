# Possession film: script

Eighth cut, 3 Dec 2026. 81 s, 16:9, 1080p, 60 fps, no voiceover, music "Arcade" (credit in `CREDITS.md`).

**The idea:** the chip is the star, not the website. It starts in daylight as a dead board, the lights fail, and it gets possessed. Most shots are the product's own 3D board on a set. The real app only shows up as close-ups.

- `src/Film.tsx` is the edit: every shot, in order, timed in beats (122 BPM, 1 beat = 0.49 s). `src/Stage.tsx` is the 3D set. `src/kit.tsx` has the type, camera and panel helpers.
- Sound effects: `python scripts/make-sfx.py` builds them into `public/sfx/fx/`. The music ducks under the loud ones.
- Preview: `npm run studio`. Render: `npm run render` (writes `out/possession.mp4`).
- Stills at given beats: `node scripts/stills.mjs s 4 42.2 76`, then `python scripts/sheet.py out/sheet.jpg 4 out/s*.jpg`.

| Beat | Time | Picture | Words |
|---|---|---|---|
| 0 | 0:00 | The chip drops into its board, wired to a light. **The music stops** and the light does nothing. Then the lights fail | "turn on the light" / "…please?" / It doesn't speak English. / So we possessed it. |
| 15 | 0:07 | The planchette stares at you in the dark | Possession |
| 19 | 0:09 | Typed on crimson | Say what you want. "a heartbeat, but scared" |
| 23 | 0:11 | Overhead, chasing the planchette as it spells, faster and faster | HEARTBEAT |
| 27 | 0:13 | The real Forth program for that wish | It writes the code. |
| 32 | 0:15 | A scan line, an x-ray board, a charge running down the USB cable | Checked. / Rehearsed. / Sent. |
| 39 | 0:19 | A ring of LEDs lights one by one round the chip, the chip lifts and spins, and the light swallows the frame |  |
| 47 | 0:23 | **The drop:** the LED beats with the kick drum | It's alive. |
| 51 | 0:25 | The chip spins in front of the words (Sid's footage goes here) | On a real chip. |
| 55 | 0:27 | LED, servo, buzzer, a different set each | "flicker like a candle" / "wave at me" / "now scream" |
| 67 | 0:32 | The text box close up, a cursor clicks Make it, then the whole Studio | Type it. / Click. / That's the whole tutorial. |
| 75 | 0:36 | **The drums stop.** Code that would freeze the chip | Then someone tries this. |
| 79 | 0:38 | **Second drop:** the planchette slams onto NO, twice | Every spell gets checked first. |
| 84 | 0:41 | The chip, floating, unbothered | Chip: completely fine. |
| 86 | 0:42 | Typed on paper | Or give it a goal. "glow brighter the closer my hand gets" |
| 91 | 0:44 | A pixel hand pokes the pad. Two bars: the hand moves, the light doesn't | Try 1. / The light ignores it. |
| 98 | 0:48 | Summon's real attempts panel | So it works out why. |
| 103 | 0:50 | The word turns the right way round | It had the sensor backwards. |
| 107 | 0:52 | **The drums stop** | oh. / It rewrites its own code. |
| 112 | 0:55 | The hand comes down again and both bars rise together | Try 2: new code. / Now it works. |
| 119 | 0:58 | Kiro driving the chip through the MCP server: check, rehearse, send | Kiro can run it too. |
| 127 | 1:02 | **The music stops.** A chat. The reply is a wall of code that runs off the screen | Can't I just ask a chatbot? / Sure! Here's the code. |
| 135 | 1:06 | The chip slides in. Everything that code still needs, dropped on the chip block by block | Install the IDE, Install the driver, Pick your board… / The light? Still off. |
| 147 | 1:12 | **Ending drop at 151:** the ring of LEDs beats | A chatbot gives you code. / Possession gives you a heartbeat. |
| 155 | 1:16 | The planchette goes to GOOD BYE and the camera stops above its eye |  |
| 159 | 1:18 | **Last hit:** the planchette becomes the logo. It keeps beating to the end | Possession. Type what you want. A real chip does it. |

## Still to do

1. **Real-chip footage (Sid).** Devpost requires it. Put clips in `public/real/` and each one replaces its 3D shot by itself. Landscape, steady, dark room, the board and the part filling the frame, already running when the clip starts.

   | File | On screen | What to film |
   |---|---|---|
   | `heartbeat.mp4` (must have) | 2 s, beat 51 | "a heartbeat, but scared" |
   | `hand.mp4` (must have) | 3.5 s, beat 112 | "glow brighter the closer my hand gets": the hand comes down over 2.5 s and stays |
   | `candle.mp4` | 2 s, beat 55 | "flicker like a candle" |
   | `wave.mp4`, `scream.mp4` | 2 s each | the servo and the buzzer, if you have them |
   "On a real chip." sits over a 3D render until `heartbeat.mp4` is in. For `hand.mp4`, run the goal in Summon with "My board", a wire on the touch pin.
2. **Kiro.** The film says Kiro can run the chip, which is true of the MCP server (`ward_check` and `ghost_run` tested; `cast` needs the real board). Run it once from Kiro on the real chip before submitting. It does not say Kiro built the project.

## Re-recording the app close-ups

`node scripts/capture.ts studio-make summon-run`, with Studio on :5173, Summon on :5174 and `CHROME` set to a Chrome binary. Check `StudioPanel` and `Missed` in `src/Film.tsx` afterwards: they rely on the clip timings.
