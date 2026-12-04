# Transport and WebSerial tasks

- [x] Normalize Forth into chip-safe physical lines and reject wire-fidelity hazards.
- [x] Parse captured ESP32forth success and error replies, including errors followed by `ok`.
- [x] Implement WebSerial selection, 115200-baud opening, control signals, queued sends, timeout results, logs, and unplug callbacks.
- [x] Enforce failed-report, changed-spell, and wrong-board refusals in `Possession.cast`.
- [x] Bind and rebind board preludes and stop a cast at its first failed line.
- [x] Route `read` and `readAll` through one safe normalized line.
- [x] Implement temporary-file startup persistence, forgetting, rescue, and banishing.
- [x] Implement the persistent demo-chip transport.
- [x] Test wire conversion, report binding, fake-chip casting, captured replies, rebind, and file-command reconstruction.
- [ ] Add mocked browser tests for port choice, opening, control signals, chunked reads, send serialization, timeout, disconnect, unplug, and boot interruption.
- [ ] Clear all writer state on disconnect and test sends after disconnect.
- [ ] Make flash chunking, command limits, and file-size verification UTF-8-byte accurate.
- [ ] Define and enforce whether read expressions must be semantically side-effect free.
- [ ] Add current real-board evidence for the browser `SerialLink` path.
