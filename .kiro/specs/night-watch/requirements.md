# Requirements: night-watch (Kiro Crew app)

> Generated in Kiro by the team on 2026-12-04 from `docs/plan.md` §13 and §14 (R9, T14). **Status: not started.** Night Watch is a separate repository (`possession-night-watch`) and is not in this repo. This spec records the plan so the Kiro Crew entry can be checked against it.

## Introduction

Night Watch is the Kiro Crew app. On a schedule it runs a differential test: random spells that the Ward accepts run on both the ghost board and the real chip through `possession-mcp`, and the outputs and stacks are compared. It posts a report.

## Requirements

### Requirement 1: Scheduled differential run

**User Story:** As a maintainer, I want to know every night whether the ghost board still predicts the chip.

#### Acceptance Criteria

1. ON a schedule THE app SHALL generate N random spells that pass the Ward.
2. THE app SHALL run each spell on the ghost board and on the real chip through `possession-mcp`, and compare the output and the stack.
3. THE app SHALL use only `possession-mcp` to reach the chip, so the Ward applies.

### Requirement 2: Report

**User Story:** As a judge, I want a record I can read.

#### Acceptance Criteria

1. THE app SHALL post a report to a Discord webhook with the pass count and the first difference found.
2. THE app SHALL save the same report under `reports/`.
3. WHEN the webhook is not set THEN the app SHALL still save the report and say the post was skipped.
