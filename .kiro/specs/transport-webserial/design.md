# Design: transport-webserial

> Generated in Kiro by the team on 2026-12-04 from the code. Describes what is built.

## Where it lives

| Piece | File |
|---|---|
| WebSerial link, queue, timeout, unplug handling | `packages/core/src/transport/serial.ts` |
| Cast, refusal rules, prelude bind, keep on board | `packages/core/src/transport/possess.ts` |
| Wire format (one line per definition, string escapes) | `packages/core/src/transport/wire.ts` |
| Demo chip (same protocol, simulated) | `packages/core/src/transport/demo.ts` |
| Share links | `packages/core/src/share.ts` |
| Prelude for each board, habit slots | `packages/core/src/boards/prelude.ts` (`PRELUDE_MARK = "possession-v3"`, `HABITS = 4`) |
| Node link for MCP and scripts | `packages/mcp/src/node-link.ts` |
| Browser flasher (esptool-js) | `apps/seance-studio/src/flasher.ts`, `SetupBoard.tsx` |
| Firmware build | `firmware/build.sh`, `firmware/ESP32forth/userwords.h` |

## Key decisions

- **Refusal is structural.** `Possession.cast(spell, report)` takes the Ward report, not just text, and compares it with the spell it is about to send. There is no other way to write to the port.
- **Serial is a queue.** Each line waits for its reply before the next is sent, and every exchange is logged.
- **Errors first.** ESP32forth prints ` ok` after errors, so the reply parser checks for an error before it accepts the prompt.
- **Keep on board is ordinary Forth.** It writes `autoexec.fs` over the same REPL, so no new firmware protocol is needed beyond the seven C words in `userwords.h`.

## Hardware facts this design relies on

- ESP32forth's `ledc` words take mHz, not Hz.
- On the ESP32-S3's native USB, RTS is wired to reset.
- `file-size` returns a single cell.
- A reset board forgets the prelude, so re-binding is automatic.
