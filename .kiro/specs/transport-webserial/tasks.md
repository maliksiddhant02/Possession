# Tasks: transport-webserial

> Generated in Kiro by the team on 2026-12-04. `[x]` means built and in the repo. `[ ]` means still open.

- [x] 1. WebSerial link (plan T1, gate G0)
  - [x] 1.1 Open at 115200, queue lines, read to the prompt
  - [x] 1.2 Error check before the ` ok` prompt
  - [x] 1.3 Timeout and unplug handling
  - _Requirements: 1.1, 1.2, 2.1, 2.2, 2.3_

- [x] 2. Ghost-first refusal and prelude
  - [x] 2.1 `cast` takes the Ward report and refuses mismatches
  - [x] 2.2 Prelude bound once, re-bound after a reset
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

- [x] 3. Keep on board and rescue
  - [x] 3.1 Save `autoexec.fs`
  - [x] 3.2 Escape-safe string writes (property test)
  - [x] 3.3 Rescue a stuck board; watchdog reset after flashing
  - _Requirements: 4.1, 4.2, 4.3, 5.2_

- [x] 4. Browser flasher
  - [x] 4.1 esptool-js with the S3 and classic images
  - _Requirements: 5.1_

- [x] 5. Share links and demo chip
  - [x] 5.1 Spell in the fragment, touch calibration carried along
  - [x] 5.2 Demo chip for judges without hardware
  - _Requirements: 1.3, 6.1, 6.2_

- [x] 6. Possession on real hardware (plan T9 groundwork)
  - [x] 6.1 `scripts/hw-test.ts` and `scripts/hw-keep.ts` pass on the ESP32-S3-DevKitC-1 (2026-12-03)
  - [x] 6.2 Captured replies in `transport.test.ts`
  - _Requirements: 7.1_

- [ ] 7. Reconfirm on hardware before filming
  - [ ] 7.1 Run `node scripts/hw-test.ts` against the current firmware and record the output
  - _Requirements: 6.2_
