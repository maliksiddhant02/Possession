# Core VM tasks

- [x] Implement positioned tokenization for numbers, comments, strings, and LF/CR line endings.
- [x] Implement compilation for definitions, values, deferred words, control flow, loops, execution tokens, and recursion.
- [x] Implement the stack, arithmetic, logic, memory, output, time, board, and spirit vocabularies present in `vm.ts`.
- [x] Implement cooperative tasks, simulated sleeping, background spirits, banishing, and live deferred reassignment.
- [x] Implement deterministic ghost-board output, inputs, touch behavior, events, and bounded histories.
- [x] Test arithmetic and stack laws with fast-check.
- [x] Test timing, control flow, recursion, errors, board I/O, haunting, banishing, and live deferred reassignment.
- [ ] Add direct tests for configured operation-budget exhaustion, data-stack overflow, return-stack overflow, and guard/device failures.
- [ ] Define and test a finite default whole-run operation budget if callers should rely on one outside the Ward.
- [ ] Add an automated differential suite comparing Ward-accepted programs on the ghost VM and ESP32forth.
- [ ] Resolve or document intentional semantic differences such as ghost-relative `ticks` versus chip uptime.
