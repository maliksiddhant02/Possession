# Tasks: familiar-loop (Summon)

> Generated in Kiro by the team on 2026-12-04. `[x]` means built and in the repo. `[ ]` means still open.

- [x] 1. Goal checks (plan T11, part 1)
  - [x] 1.1 Line grammar and parser, with errors for unreadable lines
  - [x] 1.2 Evaluator with Spearman correlation
  - [x] 1.3 Property: rank correlation is ±1 for monotone maps
  - [x] 1.4 Inconclusive conditions fail
  - _Requirements: 1.2, 3.1, 3.2, 3.3_

- [x] 2. The loop (plan T11, part 2)
  - [x] 2.1 Proposed check, confirmed once by the user
  - [x] 2.2 Up to four attempts with Ward, ghost sample and evaluation
  - [x] 2.3 Lessons sent back to the spirit
  - [x] 2.4 "could not learn this body" after four attempts
  - _Requirements: 1.1, 1.3, 1.4, 1.5, 2.1, 2.2, 2.4, 4.1, 4.2, 4.3_

- [x] 3. Chip testing and pad calibration
  - [x] 3.1 Chip sample for 5 seconds (`chip.ts`)
  - [x] 3.2 Calibrate idle and touched values from the trace
  - [x] 3.3 Stop when the pad never feels a hand
  - _Requirements: 2.3, 5.1, 5.2_

- [x] 4. Timeline UI (plan T11, UI)
  - [x] 4.1 Attempt timeline with spell, sparkline and verdict
  - [x] 4.2 Goal check shown
  - _Requirements: 6.1, 6.2_

- [ ] 5. Gate G3 on real hardware
  - [ ] 5.1 Run Summon on the real ESP32-S3 with a wire on GPIO4 (`node scripts/hw-test.ts` first)
  - [ ] 5.2 Record a goal met in four tries or fewer on the real chip
  - _Requirements: 2.3, 4.1_
