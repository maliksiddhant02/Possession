# Product: Possession

AI-native development for microcontrollers. A user says what the hardware should do in English. An AI writes Forth, the Ward checks it, it's rehearsed on a ghost board in the browser, and then it runs live on a real ESP32 running ESP32forth, with no compiling or flashing.

- **App 1, Séance Studio:** education. Type what it should do or pick a behaviour, see the Forth, the Ward's verdict and a ghost-board rehearsal, then Upload to a real board (or the Demo chip, a simulated board for judges without an ESP32). Set up board flashes ESP32forth from the browser; Keep on board saves the program so it runs on power-up.
- **App 2, Summon** (folder `apps/familiar`, its old name): a closed-loop agent. Goal → spell → sensors read back → deterministic goal check → revise (at most 4 tries).
- **Audience:** makers, STEM students and educators, embedded developers prototyping.
- **Thesis:** AI agents need a safe, live, verifiable bridge to physical hardware. Forth (1970) is small, interactive and can be redefined while it runs, which makes it that bridge.
- **Hackathon:** Kiroween 2026. Category: Skeleton Crew (fallback: Resurrection).

Full requirements are in `docs/plan.md` §14.1 (R1–R12). Copy is plain English first; the Ouija look carries the spooky part. The landing (`#/`) is a scroll story over the 3D board.
