# Tasks: possession-mcp

> Generated in Kiro by the team on 2026-12-04. `[x]` means built and in the repo. `[ ]` means still open.

- [x] 1. Server and ghost tools (plan T9, part 1)
  - [x] 1.1 `board_select`, `ward_check`, `ghost_run`
  - [x] 1.2 `serial_list`, `serial_open`
  - _Requirements: 1.1, 1.2, 1.3_

- [x] 2. Chip tools behind the Ward (plan T9, part 2)
  - [x] 2.1 `cast` refuses anything the Ward refuses
  - [x] 2.2 `read` Ward-checks its expression
  - [x] 2.3 `banish`, `board_reset`, `serial_drain`
  - _Requirements: 2.1, 2.2, 2.3_

- [x] 3. Approvals in `.kiro/settings/mcp.json`
  - _Requirements: 3.1, 3.2_

- [x] 4. Tested on the real ESP32-S3 (2026-12-03)
  - [x] 4.1 `serial_open`, `cast`, `read pad touch@` and `banish` worked (see `KIRO_JOURNEY.md`)
  - _Requirements: 4.1_

- [ ] 5. Evidence for the submission
  - [ ] 5.1 Screenshot of Kiro calling `cast` on the board, committed under `docs/`
  - [ ] 5.2 Note the Kiro session in `docs/kiro-sessions/`
  - _Requirements: 4.2_
