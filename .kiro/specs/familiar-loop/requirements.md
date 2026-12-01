# Requirements: familiar-loop (Summon)

> Generated in Kiro by the team on 2026-12-04 from the code and `docs/plan.md` §14 (R7, T11).  The app is now called **Summon**. Only the visible name changed (Dec 3): the folder `apps/familiar` and the code names `bindFamiliar` and `familiar/` keep the old name. Where the code and the plan differ, this file describes the code and says so under *Differences from the plan*.

## Introduction

Summon is the closed-loop agent. The user states a physical goal; the system writes a spell, runs it on the ghost board and on a chip, reads the sensors back, checks the goal with a deterministic rule, and revises. The AI proposes and revises. It never judges whether the goal was met. Code: `packages/core/src/familiar/` (`familiar.ts`, `check.ts`, `chip.ts`), `apps/familiar/src/App.tsx`.

## Requirements

### Requirement 1: A goal in plain words, a check in lines

**User Story:** As a student, I want to say what the hardware should do, and to confirm exactly what "done" means.

#### Acceptance Criteria

1. WHEN the user states a goal THEN the system SHALL propose a goal check written as lines a machine can evaluate.
2. The check SHALL use only these forms: `expect X tracks Y` (or `-Y`), `when A op n expect B op m`, `expect X changes at least n`, `expect X reaches op n`, and `expect X between lo hi`.
3. The user SHALL confirm the check once before the loop starts.
4. THE proposed check SHALL use only signals the board has.
5. The AI SHALL NOT decide whether the goal was met (see requirement 3).

### Requirement 2: Each attempt is checked and tested

**User Story:** As a student, I want every attempt tried on the ghost board and then on the chip before it counts.

#### Acceptance Criteria

1. WHEN an attempt is drafted THEN the Ward SHALL check it before anything else runs.
2. WHEN the Ward passes THEN the spell SHALL run on the ghost board for 5 seconds of simulated time, sampling each signal.
3. WHEN a chip is connected THEN the spell SHALL also run on the chip, and the sensors and outputs SHALL be read back for the same 5 seconds (`measure` callback).
4. The check SHALL be evaluated over the trace, with no AI in the loop.

### Requirement 3: A deterministic verdict

**User Story:** As a judge, I want the verdict to be reproducible.

#### Acceptance Criteria

1. Each check line SHALL pass or fail from the trace alone.
2. A line that can't be read SHALL fail, with the reason, and an inconclusive condition SHALL fail rather than pass.
3. `tracks` SHALL use Spearman rank correlation and pass at 0.8 or above, or −0.8 or below for `-Y`.

### Requirement 4: At most four attempts

**User Story:** As a student, I want the loop to stop, and to say when it can't do the job.

#### Acceptance Criteria

1. THE loop SHALL make at most four attempts.
2. WHEN an attempt fails THEN the system SHALL send the trace and the failed checks back to the spirit, and SHALL say what it learned.
3. WHEN the fourth attempt fails THEN the system SHALL report "the spirit could not learn this body" with each attempt's spell and verdict.

### Requirement 5: Learn the real touch pad

**User Story:** As a student with a real pad, I want the spell to use my pad's numbers, not the textbook ones.

#### Acceptance Criteria

1. WHEN a spell reads the pad and the trace shows different idle and touched values from the ones assumed THEN the loop SHALL calibrate to the measured values and say so.
2. WHEN the pad never changes, THEN the loop SHALL say the pad never felt a hand, and SHALL stop rather than rewrite the spell.

### Requirement 6: The loop is visible

**User Story:** As a judge, I want to watch the loop run.

#### Acceptance Criteria

1. THE UI SHALL show each attempt as a timeline entry: its spell, a trace sparkline and its verdict.
2. THE UI SHALL show the goal check the user confirmed.

## Differences from the plan

- R7.2 in the plan gives the goal check as JSON. The build uses the line grammar above, which reads better aloud and is easier to confirm.
- R7.3 in the plan asks for a 5-second sample on the chip. The build's chip test is in `chip.ts`, and it is not yet run on the real S3 for Summon (see tasks).
- Each attempt's ghost-board Ward rehearsal is 2 seconds (`rehearsalMs: 2000`).
