# Tasks: night-watch

> Generated in Kiro by the team on 2026-12-04 from the plan. **Nothing here is built.** The repo is `possession-night-watch`, which doesn't exist yet.

- [ ] 1. Separate repo and skeleton (plan T14)
  - [ ] 1.1 Create `possession-night-watch` and add `.kiro/` to it, not in `.gitignore`
  - [ ] 1.2 Connect it to `possession-mcp`
  - _Requirements: 1.3_

- [ ] 2. Differential run (plan R9.1)
  - [ ] 2.1 Generate random Ward-accepted spells (reuse the Ward and property-test generators from `packages/core`)
  - [ ] 2.2 Run each spell on the ghost board and on the chip, and compare output and stack
  - _Requirements: 1.1, 1.2_

- [ ] 3. Scheduled run and report (plan R9.2)
  - [ ] 3.1 Schedule the run
  - [ ] 3.2 Post to Discord and save under `reports/`
  - [ ] 3.3 Post one real report before submission
  - _Requirements: 2.1, 2.2, 2.3_
