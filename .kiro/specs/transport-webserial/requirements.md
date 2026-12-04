# Transport and WebSerial requirements

## Wire protocol

1. WHEN Forth source is prepared for a chip, THE SYSTEM SHALL remove comments, keep each colon definition on one physical line, preserve string content, and emit other top-level statements by source line.
2. WHEN source contains CR, LF, or CRLF, THE SYSTEM SHALL treat each as a chip line boundary.
3. WHEN source contains terminal control bytes, a line break inside a string, or a normalized line over 200 UTF-8 bytes, THE SYSTEM SHALL provide a safety reason and prevent checked casting.

## Serial link

4. WHEN WebSerial is available and connection is requested, THE SYSTEM SHALL reuse one authorized port when unambiguous or open the browser chooser filtered for supported board vendors.
5. WHEN a port opens, THE SYSTEM SHALL use 115200 baud by default, hold RTS and DTR low, start its read loop, and require a successful ESP32forth handshake.
6. WHEN a line is sent, THE SYSTEM SHALL serialize writes, wait for a complete prompt, remove input echo and status text, and return structured output or an error.
7. WHEN ESP32forth prints an error followed by `ok`, THE SYSTEM SHALL report failure rather than accepting the trailing prompt.
8. WHEN no complete prompt arrives by the configured timeout, THE SYSTEM SHALL return a timeout result without intentionally closing the connection.
9. WHEN the physical port disconnects, THE SYSTEM SHALL clear active port state, log the event, and notify subscribers.

## Possession safety boundary

10. WHEN `cast` receives a failed report, changed spell text, or a report for another board, THE SYSTEM SHALL throw `WardRefusal` before sending code.
11. WHEN a board lacks the Possession prelude, THE SYSTEM SHALL send the selected board's prelude before the spell.
12. WHEN a cast reports a missing prelude after reset, THE SYSTEM SHALL bind again once and retry the same normalized spell once.
13. WHEN lines are sent, THE SYSTEM SHALL stop at the first failed line and identify its index.
14. WHEN `read` or `readAll` is used, THE SYSTEM SHALL normalize through `toWire`, reject unsafe or multi-line input, and parse trailing numeric results.
15. WHEN a spell is kept on board, THE SYSTEM SHALL write a temporary startup file, verify its reported size, and replace the old startup file only after the write completes.
16. WHEN rescue is available, THE SYSTEM SHALL interrupt boot, remove the saved startup file, and probe the interpreter before reporting success.

## Demo transport

17. WHEN no real board is selected, THE SYSTEM SHALL offer a demo `LineSender` backed by a persistent Ghost and the same `Possession` casting path.

## Known limits

18. WHEN serial lifecycle behavior is changed, THE SYSTEM SHALL have automated port-level tests; those tests do not yet exist.
19. WHEN Unicode is persisted to flash, chunking and byte counts SHALL use UTF-8 bytes; current persistence code counts UTF-16 code units.
