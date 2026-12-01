# Tasks: ward

> Generated in Kiro by the team on 2026-12-04. `[x]` means built and in the repo. `[ ]` means still open.

- [x] 1. The six checks (plan T5)
  - [x] 1.1 Every word is known, with suggestions
  - [x] 1.2 Pins can do what's asked (capability table per board)
  - [x] 1.3 Only granted pins, static and dynamic
  - [x] 1.4 Stack effects add up, with the branch and loop rules
  - [x] 1.5 Every loop rests (`ms` or `pause`), including haunted words
  - [x] 1.6 Ghost rehearsal with an operation budget
  - _Requirements: 1.1, 2.1, 3.1, 3.2, 4.1, 5.1, 6.1_

- [x] 2. Readable reasons
  - [x] 2.1 One sentence per rejection
  - [x] 2.2 `firstFailure` for the planchette
  - _Requirements: 7.1, 7.2_

- [x] 3. Property tests (`packages/core/test/ward.prop.test.ts`)
  - [x] 3.1 Soundness: accepted spells touch only granted pins
  - [x] 3.2 Haunted words that never wait are rejected
  - [x] 3.3 Stack-effect inference matches the VM
  - [x] 3.4 Unbalanced branches are found
  - _Requirements: 8.1, 8.2, 8.3_

- [ ] 4. Red-team escapes become property-test cases (plan T13)
  - [ ] 4.1 Run the `ward-redteam` agent and commit `docs/redteam-findings.md`
  - [ ] 4.2 Each escape becomes a fixed case in a test file
  - _Requirements: 8.1_
