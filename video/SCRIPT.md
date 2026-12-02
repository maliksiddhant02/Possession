# Possession demo video: script and shot list

Second cut, 3 Dec 2026. **1:14**, 16:9, 1080p, 30 fps, music "Arcade" (CC BY 3.0, credit in `CREDITS.md`). It's cut like our Orange film:
- every shot full-bleed, with the camera always moving and pushing in on what matters;
- a few big Mona Sans words on the beat instead of subtitles;
- the real chip lands on the music's first drop.

- The edit is `AD` in `src/Film.tsx`. The film is the 150 beats of `public/sfx/music.wav` (122 BPM, 1 beat = 0.49 s): the build starts on beat 10, the drop is beat 42, the bridge 106, the ending 138 and the final hit 146. If you change a shot length, keep the total at 150 and the real chip on beat 42.
- Preview: `npm run studio`. Render: `npm run render` writes `out/possession.mp4`.

| Time | Beat | Shot | On screen | Words |
|---|---|---|---|---|
| 0:00 | 0 | Hook | The 3D board, dimmed and soft. "Compile. Flash. Wait." pop in on three beats and get struck through in crimson | **Or just say it.** |
| 0:05 | 10 | Studio (punch cut, the build starts) | Pushed in on the text box while "a heartbeat, but scared" is typed; Enter; across to the board pulsing; over to the Forth in the code panel | **Say it.** · **Rehearsed.** It writes the code and runs it on a 3D copy of your board first. · **In Forth, from 1970.** |
| 0:18 | 36 | Upload | The "Send it to a chip" chooser, pushing in on My board, tap | **Upload.** |
| 0:21 | 42 | Real chip (punch cut, the drop) | **Sid's footage**: the S3 doing the heartbeat. Until it's in, a stand-in LED | **Possessed.** Running on a real ESP32 in under a second. No compiling, no flashing. |
| 0:27 | 54 | The Ward | The landing's Ward demo, pushed in: three bad ideas, each blocked | **Blocked.** ×3: It would freeze the chip. / That pin can't dim. / It never asked for that pin. |
| 0:36 | 74 | Summon | Wide, in to the board with the hand rings, over to Attempts: Missed and what it learned, then It works | **Or give it a goal.** · **Missed.** It works out why and rewrites its code. · **Works.** |
| 0:52 | 106 | Kiro (the bridge) | **Placeholder** title card | **Built with Kiro.** |
| 1:00 | 122 | No chip | The 3D board | **No chip?** Every step but the last runs on the 3D board, free, in your browser. |
| 1:08 | 138 | End | Mark, POSSESSION a letter at a time, tagline, URL. On the final hit the planchette's eye pulses and two crimson rings spread out | Type what you want. **A real chip does it.** |

## Still to do

1. **Real-chip footage (Sid, phone).** Devpost requires the video to show it running on the device. Put the clip at `public/real/upload-real.mp4` and it replaces the stand-in on its own.
   - Landscape 16:9, 1080p or better, steady, room lights low so the LED glows, no other logos.
   - The S3 on the breadboard with the LED, close enough that the LED and board fill the frame.
   - Start the clip the moment Upload goes through (My board pressed), so the heartbeat starts in the first second. About 6 s.
2. **The Kiro section** (0:52, 8 s): decide what it says, then replace the `kiro` shot.

## Re-capturing the UI clips

The clips in `public/ui/` were recorded on 3 Dec from the dev servers at 1440×810, 2× pixel density, so they stay sharp when the film pushes in. Re-record after UI changes:

```
node scripts/capture.ts                  # all clips
node scripts/capture.ts summon-run       # one clip
```

It needs Studio on :5173 and Summon on :5174 (or set `STUDIO` / `SUMMON`), and `CHROME` set to a Chrome binary, such as `C:/Program Files/Google/Chrome/Application/chrome.exe`. The camera moves and word timings in `AD` follow the clip timings noted in the comments there, so check them after a re-record.
