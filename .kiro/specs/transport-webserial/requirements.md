# Requirements: transport-webserial

> Generated in Kiro by the team on 2026-12-04 from the code and `docs/plan.md` §14 (R1, T1, T9).  Where the code and the plan differ, this file describes the code and says so under *Differences from the plan*.

## Introduction

The transport is how a spell reaches a real board: WebSerial in the browser, `serialport` for `possession-mcp`, and a demo chip for people without hardware. Every path to the chip goes through the Ward first. Code: `packages/core/src/transport/`, `apps/seance-studio/src/flasher.ts`, `packages/mcp/src/node-link.ts`.

## Requirements

### Requirement 1: Connect

**User Story:** As a maker, I want to click once and have my board connected.

#### Acceptance Criteria

1. WHEN the user chooses a board THEN the transport SHALL request a serial port and open it at 115200 baud.
2. WHEN the port is closed or unplugged THEN the transport SHALL show "the spirit has left" and the app SHALL fall back to the ghost board.
3. WHEN the user has no board THEN the app SHALL offer a demo chip that uses the same line protocol.

### Requirement 2: Read the REPL correctly

**User Story:** As a developer, I want a reply read correctly, including errors.

#### Acceptance Criteria

1. WHEN a line is sent THEN the transport SHALL read until the ESP32forth ` ok` prompt or an error, and return the output without the echoed input.
2. WHEN the output contains an error THEN the transport SHALL report an error even if ` ok` also appears (ESP32forth prints ` ok` after errors).
3. IF no prompt arrives within the timeout (2.5 seconds by default) THEN the transport SHALL report a timeout and stay connected.

### Requirement 3: Ghost first, enforced

**User Story:** As a student, I want the app to refuse a spell that hasn't been checked, even if I try to force it.

#### Acceptance Criteria

1. WHEN a spell is cast THEN the transport SHALL refuse it unless it has a passing Ward report for that exact text and that board.
2. WHEN the spell text changes after the Ward checked it THEN the transport SHALL refuse it.
3. WHEN a report was made for another board THEN the transport SHALL refuse it.
4. WHEN the chip has not yet got the prelude THEN the transport SHALL load it once, then send the spell line by line.
5. WHEN the board has reset and forgotten the prelude THEN the transport SHALL re-bind once and retry.

### Requirement 4: Keep the program

**User Story:** As a student, I want my program to run when the board is powered on.

#### Acceptance Criteria

1. WHEN the user presses Keep on board THEN the transport SHALL save the prelude and the spell to the board's flash as `autoexec.fs`.
2. WHEN a quote appears in the spell THEN the file write SHALL NOT break the `s" … "` string (round-trip property).
3. WHEN a board is stuck after flashing THEN the rescue path SHALL reset it into normal mode.

### Requirement 5: Flash from the browser

**User Story:** As a student with a fresh board, I want to install ESP32forth from the page.

#### Acceptance Criteria

1. WHEN the user chooses Set up board THEN the app SHALL flash the firmware image with esptool-js, using the images in `apps/seance-studio/public/firmware/`.
2. After flashing, the transport SHALL reset the board with a watchdog reset, so it does not stay in download mode.

### Requirement 6: Share links without a backend

**User Story:** As a teacher, I want to share a spell as a link.

#### Acceptance Criteria

1. THE share link SHALL carry the spell in the URL fragment, round-tripping any text, including unicode.
2. A share link SHALL carry the touch calibration a program was tuned to, so it still works on the 3D copy.

### Requirement 7: Chip-side facts

**User Story:** As a maintainer, I want the parser tested against replies captured from a real board.

#### Acceptance Criteria

1. The reply parser SHALL be tested against replies captured from a real ESP32-S3 (`transport.test.ts`).

## Differences from the plan

- R1.3 in the plan says 2 seconds. The built default is 2.5 seconds (`serial.ts`, `send(line, timeoutMs = 2500)`).
- The plan's R1.2 "return the output, excluding the echoed input" is implemented, with the error check first.
