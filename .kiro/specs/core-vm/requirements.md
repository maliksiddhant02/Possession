# Requirements: core-vm

> Generated in Kiro by the team on 2026-12-04 from the code and `docs/plan.md` §14 (R2, T4).  Where the code and the plan differ, this file describes the code and says so under *Differences from the plan*.

## Introduction

The Forth VM runs spells in TypeScript with zero runtime dependencies. It is the **ghost board**: a spell runs here first, so nothing reaches a real chip unrehearsed. Code: `packages/core/src/forth/`, `packages/core/src/ghost/`.

## Requirements

### Requirement 1: A small, fixed vocabulary

**User Story:** As a maker, I want the words a spell may use to be a small fixed set, so that an AI writes against a vocabulary we know works on the chip.

#### Acceptance Criteria

1. WHEN a spell uses a word from the published vocabulary THEN the VM SHALL run it with the stack effect that word's documentation states.
2. THE VM SHALL provide these groups: stack (`dup drop swap over rot -rot nip tuck 2dup 2drop ?dup depth >r r> r@`), math (`+ - * / mod */ negate abs 1+ 1- 2* 2/ min max random`), logic (`= <> < > <= >= 0= 0< 0> and or xor invert lshift rshift true false within`), memory (`@ ! +!`), output (`. .s emit cr space`), control (`execute`), time (`ms pause ticks`), board (`on off toggle pwm! pwm@ touch@ pressed? tone quiet servo! rgb!`), spirit (`haunt haunt-too banish`) and parts (`led onboard pad button buzzer servo`).
3. THE VM SHALL compile control flow (`if else then begin until again while repeat do loop +loop i j exit recurse`) and definitions (`: ; ' ['] is variable constant defer`).
4. WHEN a word is not in the vocabulary THEN the VM SHALL report that word by name and SHALL NOT guess at it.

### Requirement 2: Bounded runs

**User Story:** As a person with a chip on my desk, I want a runaway spell to stop with a reason, so that it can't wedge the board or the rehearsal.

#### Acceptance Criteria

1. WHEN a run's data stack exceeds 64 values THEN the VM SHALL stop the run with an error that names the stack.
2. WHEN a run exceeds its operation budget THEN the VM SHALL stop with a `budget` error reading "rehearsal budget spent: this spell does too much work". The Ward's default budget is 4,000,000 operations.

### Requirement 3: Simulated time and board state

**User Story:** As a student, I want time to pass on the ghost board the way it does on the chip, so that a rehearsal predicts the real run.

#### Acceptance Criteria

1. WHEN a task calls `ms` THEN the VM SHALL suspend that task and wake it exactly on time on the simulated clock, without blocking other tasks.
2. WHEN a task calls `pause` THEN the VM SHALL yield to other tasks.
3. WHEN a board word runs THEN it SHALL act on the ghost board's state and advance the simulated clock, not real time.
4. WHEN `touch@` is read on the ghost board THEN it SHALL return values shaped like the chip being modelled: the S3's reading rises when touched, the classic ESP32's falls.

### Requirement 4: Background habits

**User Story:** As a maker, I want a behaviour to keep running after my spell finishes, and to change while it runs.

#### Acceptance Criteria

1. WHEN a word is started as a habit with `haunt` THEN it SHALL run repeatedly in its own task until `banish` stops it.
2. WHEN `haunt-too` adds a habit THEN it SHALL run alongside the existing habits, up to four at once.
3. WHEN a spell redefines a word with `is` or `defer` THEN habits that call that word SHALL use the new definition without restarting.

### Requirement 5: Errors that point at the source

**User Story:** As a student, I want an error to say what went wrong and where.

#### Acceptance Criteria

1. WHEN a spell fails to compile or run THEN the VM SHALL report a message and the source span of the token responsible.
2. Every token SHALL keep a position that points back to its text in the spell (round-trip property).

### Requirement 6: Same behaviour as the chip

**User Story:** As a judge, I want to trust that a rehearsal predicts the real board.

#### Acceptance Criteria

1. WHEN the same spell runs on the ghost board and on a real ESP32-S3 THEN the output and stack SHALL match.
2. THE project SHALL keep this claim checked by a differential test (ghost against chip). **Status: open.** Today the chip side is `scripts/hw-test.ts` on real hardware. The planned nightly differential run belongs to `night-watch`.

## Differences from the plan

- `docs/plan.md` R2.3 gives a 100,000-step budget. The built VM counts operations, with a 4,000,000-operation budget for the Ward's rehearsal.
- The plan's word names (`digitalWrite`, `ledcWrite`, `touchRead`) are replaced by the built names (`on`, `off`, `pwm!`, `touch@`).
- `defer` and `is` exist, but the user-facing live redefinition is `haunt` and `haunt-too`.
