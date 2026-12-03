# Possession film: script

Eighth cut, 3 Dec 2026. 85 s, 16:9, 1080p, 60 fps, no voiceover, music "Arcade" (credit in `CREDITS.md`).

**The idea:** the chip is the star, not the website. It starts in daylight as a dead board, the lights fail, and it gets possessed. Most shots are the product's own 3D board on a set. The real app only shows up as close-ups.

- `src/Film.tsx` is the edit: every shot, in order, timed in beats (122 BPM, 1 beat = 0.49 s). `src/Stage.tsx` is the 3D set. `src/kit.tsx` has the type, camera and panel helpers.
- Sound effects: `python scripts/make-sfx.py` builds them into `public/sfx/fx/`. The music ducks under the loud ones.
- Preview: `npm run studio`. Render: `npm run render` (writes `out/possession.mp4`).
- Stills at given beats: `node scripts/stills.mjs s 4 42.2 76`, then `python scripts/sheet.py out/sheet.jpg 4 out/s*.jpg`.

| Beat | Time | Picture | Words |
|---|---|---|---|
| 0 | 0:00 | The chip drops into its board, wired to a light. **The music stops** and the light does nothing. Then the lights fail | "turn on the light" / "…please?" / This chip doesn't speak English. / So we possessed it. |
| 15 | 0:07 | The planchette stares at you in the dark | Possession |
| 19 | 0:09 | Typed on crimson | Type what you want. "a heartbeat, but scared" |
| 23 | 0:11 | Overhead, chasing the planchette as it spells, faster and faster | HEARTBEAT |
| 27 | 0:13 | The real Forth program for that wish | It writes the code. |
| 32 | 0:15 | A scan line, an x-ray board, a charge running down the USB cable | Checks it. / Tests it on a 3D copy. / Sends it to the chip. |
| 39 | 0:19 | A ring of LEDs lights one by one round the chip, the chip lifts and spins, and the light swallows the frame |  |
| 47 | 0:23 | **The drop:** the LED beats with the kick drum | It's alive. |
| 51 | 0:25 | **Real footage:** the board beating in time with the music | On a real chip. |
| 55 | 0:27 | LED, servo, buzzer, a different set each | "flicker like a candle" / "wave at me" / "now scream" |
| 67 | 0:32 | The text box close up, a cursor clicks Make it, then the whole Studio | Type it. / Click. / That's the whole tutorial. |
| 75 | 0:36 | **The drums stop.** Code that would freeze the chip | What if the code is bad? / This would freeze the chip. |
| 79 | 0:38 | **Second drop:** the planchette slams onto NO, twice | All code gets checked first. |
| 84 | 0:41 | The chip, floating, unbothered | The chip is fine. |
| 86 | 0:42 | Typed on paper | Or give it a goal. "glow brighter the closer my hand gets" |
| 91 | 0:44 | A pixel hand comes down and waits. The light's bar stays empty | Try 1. / The light stays off. |
| 97 | 0:47 | Summon's real attempts panel | So it works out why. |
| 103 | 0:50 | The word turns the right way round | It read the sensor backwards. |
| 107 | 0:52 | **The drums stop** | oh. / It rewrites its own code. |
| 112 | 0:55 | The hand comes down again and the light and its bar come up with it | Try 2: new code. / Now it works. |
| 119 | 0:58 | **Real footage, one take:** the website and the real chip side by side, joined by the cable. The click runs down the cable and the real light comes on | Our website / A real chip. Make the light flicker like a candle. / Click “Candle”. / The real light flickers. |
| 129 | 1:03 | Kiro driving the chip through the MCP server: check, test, send | Kiro can use it too. |
| 135 | 1:06 | A chat. The reply is a wall of code that runs off the screen | Can't I just ask a chatbot? / Sure! Here's the code. |
| 143 | 1:10 | The chip slides in. Everything that code still needs, dropped on the chip block by block | Install software, Install a driver, Pick your board… / The light? Still off. |
| 155 | 1:16 | **Ending drop at 159:** the ring of LEDs beats | A chatbot gives you code. / Possession gives you a heartbeat. |
| 163 | 1:20 | The planchette goes to GOOD BYE and the camera stops above its eye |  |
| 167 | 1:22 | **Last hit:** the planchette becomes the logo. It keeps beating to the end | Possession. Type what you want. A real chip does it. |

## Still to do

1. **Kiro.** The film says Kiro can run the chip, which is true of the MCP server (`ward_check` and `ghost_run` tested; `cast` needs the real board). Run it once from Kiro on the real chip before submitting. It does not say Kiro built the project.

## Real-board footage

Sid's phone videos are `public/real/*.mov`. `python scripts/real-clips.py` cuts `heartbeat.mp4` and `switching.mp4` from them. The touch pad, servo and buzzer shots stay 3D: we don't have those parts.

## Re-recording the app close-ups

`node scripts/capture.ts studio-make summon-run`, with Studio on :5173, Summon on :5174 and `CHROME` set to a Chrome binary. Check `StudioPanel` and `Missed` in `src/Film.tsx` afterwards: they rely on the clip timings.
