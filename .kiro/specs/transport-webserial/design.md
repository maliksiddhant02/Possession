# Transport and WebSerial design

## Components

- `wire.ts` converts checked source into physical chip lines and reports wire-fidelity hazards.
- `serial.ts` owns browser WebSerial lifecycle, write queuing, streamed reply assembly, logging, and unplug callbacks.
- `possess.ts` binds a board prelude and enforces exact Ward-report provenance for casting and persistence.
- `demo.ts` implements `LineSender` with a persistent Ghost so UI paths can use the same high-level API without hardware.
- `packages/core/src/boards/prelude.ts` generates the ESP32forth compatibility layer for possessable boards.

## Reply protocol

`SerialLink` accumulates decoded text until `parseReply` recognizes a complete ESP32forth prompt. The parser removes carriage returns, echoed input, prompt markers, and status-only lines. It scans the remaining body for error forms before treating the final `ok` as success. Calls to `send` are chained through a promise queue so replies cannot cross commands.

## Connection lifecycle

Connection selects or reuses a port, opens it, sets control signals low, registers a disconnect listener, starts the read loop, and probes arithmetic until the REPL responds. `interruptBoot` uses the board's reset wiring while avoiding a persistent download-mode state. Logs are bounded and exposed to subscribers.

Automated tests currently exercise captured reply text and fake senders, not browser port lifecycle.

## Possession flow

```text
spell + WardReport
  -> verify report.ok, exact spell, exact board
  -> probe prelude marker
  -> install generated prelude when absent
  -> toWire(spell)
  -> send each line until failure
```

A missing-word response after a reset causes one rebind and one retry. Earlier successful lines are not rolled back.

`keep` serializes the prelude and spell into file-write commands. It writes a temporary file, closes it, checks size with a read expression, then deletes and renames. `forget`, `rescue`, and `banish` provide fixed recovery operations.

## Read boundary

`read` and `readAll` pass their text through wire safety checks and require one physical line. They do not currently prove semantic read-only behavior; side-effecting but Ward-safe expressions remain possible for direct consumers.

## Demo flow

`DemoChip` recognizes prelude probes and sends source into one persistent Ghost VM. It advances simulated time for line execution and exposes input state, output state, and conversation logging through the same interface the applications use for real hardware.

## Verification

`transport.test.ts` covers wire normalization, unsafe text, exact-report enforcement, prelude reuse, reset/rebind, captured replies, share data, and file-command reconstruction. `familiar.test.ts` covers demo-chip integration. Browser WebSerial lifecycle, UTF-8 flash persistence, and physical behavior remain manual.
