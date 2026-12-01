# Tasks: core-vm

> Generated in Kiro by the team on 2026-12-04. `[x]` means built and in the repo. `[ ]` means still open.

- [x] 1. Forth VM with the published vocabulary (plan T4)
  - [x] 1.1 Tokenizer keeps source spans and stack comments
  - [x] 1.2 Stack, math, logic, memory, output and control words
  - [x] 1.3 Definitions: `: ; ' ['] is variable constant defer`
  - _Requirements: 1.1, 1.2, 1.3, 1.4_

- [x] 2. Bounded runs
  - [x] 2.1 Stack depth limit of 64
  - [x] 2.2 Operation budget with the `budget` error
  - _Requirements: 2.1, 2.2_

- [x] 3. Simulated time and board state
  - [x] 3.1 `ms` and `pause` on a simulated clock
  - [x] 3.2 Board words act on the ghost board
  - [x] 3.3 Touch model for S3 (rises) and classic ESP32 (falls)
  - _Requirements: 3.1, 3.2, 3.3, 3.4_

- [x] 4. Background habits
  - [x] 4.1 `haunt` and `banish`
  - [x] 4.2 `haunt-too`, up to four habits
  - [ ] 4.3 Confirm live redefinition under `is` and `defer` with a test that runs the habit across a redefinition
  - _Requirements: 4.1, 4.2, 4.3_

- [x] 5. Errors that explain
  - [x] 5.1 Messages with source spans
  - [x] 5.2 Round-trip property for token positions
  - _Requirements: 5.1, 5.2_

- [x] 6. Property-based tests (`packages/core/test/vm.prop.test.ts`)
  - _Requirements: 1.1, 2.2, 3.1, 5.2_

- [ ] 7. Differential test, ghost against chip (plan R9.1, Night Watch)
  - _Requirements: 6.1, 6.2_
