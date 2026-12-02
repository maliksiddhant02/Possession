# Product


## Platform

web

## Users
- Makers, students and curious people with a microcontroller (or none yet) who want it to do something without learning an IDE, a compiler or a flashing tool.
- Kiroween 2026 hackathon judges, who give it about a minute on a laptop and decide whether it is real.

## Product Purpose
Say what you want a small board to do in plain words. Possession writes a short Forth program, checks it is safe (the Ward), runs it on a simulated board in the browser, then sends it to a real ESP32 over USB in under a second. No compiling, no flashing, nothing to install. Success: a first-time visitor makes a light on a board do something they asked for within a minute.

## Positioning
The only tool where the code runs live on the chip with no compile step, and where nothing reaches the hardware until it has been checked and rehearsed on a practice board first. Familiar goes further: give it a goal and it keeps trying, measuring and revising until the goal is met.

## Operating Context
- Three surfaces: the landing page, Studio (build by dragging parts and behaviours or by describing it), Familiar (give a goal, watch attempts improve).
- Runs in Chrome or Edge on a laptop for upload (WebSerial). The simulator works anywhere, including phones.
- Supported boards: ESP32-S3 and ESP32 (simulator and upload), Raspberry Pi Pico and Arduino Uno (simulator only).

## Capabilities and Constraints
- Names that stay: Possession, Studio, Familiar, the Ward (the safety check), the ghost board (the simulator), Forth.
- Every path to real hardware goes through the Ward and a ghost-board rehearsal first.
- The AI step works offline with built-in recipes; an online model is optional.

## Brand Commitments
- The concept: a Ouija board possessing real hardware. The planchette spells the code as it arrives and recoils when the Ward blocks a spell.
- Language is plain and short across every surface. Explain any technical name the first time it appears.
- The 3D bench (the board, breadboard and parts rendered live) is the product's signature and stays.

## Evidence on Hand
- Working simulator, Ward, Studio, Familiar and MCP server, with tests in `packages/core`.
- Real Ward refusals (endless loop, dimming a pin that can't dim, using a pin it never asked for).
- No user numbers, testimonials or benchmarks yet. Do not invent any.

## Product Principles
- Show it working before saying anything about it.
- Safe by default, and say why in plain words when something is blocked.
- Real hardware is the point; the simulator is the rehearsal.
- Nothing to install, nothing to learn first.

## Accessibility & Inclusion
Keyboard access to every control, reduced-motion support, readable contrast on the dark stage.
