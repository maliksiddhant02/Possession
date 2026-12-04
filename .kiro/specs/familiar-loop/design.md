# Familiar closed-loop design

## Components

- `packages/core/src/familiar/check.ts` parses the check DSL, evaluates traces, computes rank correlation, and describes checks.
- `packages/core/src/familiar/familiar.ts` proposes checks, samples the ghost, calibrates touch, and orchestrates up to four attempts.
- `packages/core/src/familiar/chip.ts` determines chip measurability and samples through `Possession`.
- `apps/familiar/src/App.tsx` manages goal/check editing, online status, device choice, cues, attempts, success, persistence, and Studio handoff.

## Check model

A trace sample carries time plus hand, pad, LED, onboard, buzzer, servo, and button values. Check lines express tracking/inverse tracking, conditional expectations, changes, reached thresholds, or ranges. Evaluation uses Spearman correlation for tracking, minimum matching samples for conditions, and an 85 percent conditional pass threshold.

Checks are a line DSL proposed from detected intent, not AI-proposed JSON. Starting the loop is the current confirmation gesture.

## Attempt state machine

`bindFamiliar` keeps an array of attempts. Each iteration obtains a draft from offline generation or a remote revision callback, runs a two-second Ward rehearsal, then invokes the supplied measurement only for accepted reports. Failed verdicts trigger online revision or supported offline learning. Success returns immediately; otherwise the loop ends after four attempts or a terminal diagnosis.

Offline learning currently supports touch median calibration, no-signal diagnosis, and slower/faster behavior adjustment when change counts are too low.

## Chip path

`testOnChip` casts the exact report, then samples through `Possession.readAll`. Pad and button tests use explicit phases and cues; other checks use a five-second watch. The demo pace can shorten real waits while preserving signal phases. Onboard RGB is not readable and is excluded.

## UI path

The app persists selected board, blocks unknown offline goals, creates either a demo chip or serial connection, streams readings into the shared Bench, and displays attempts and lessons. On success it can keep the spell on a real board and encode spell/calibration for Studio.

The completed-attempt cards do not retain every requested sparkline, and the online adapter compresses trace data to selected ranges/averages.

## Verification

`familiar.test.ts` covers every check form, ghost binding, demo-chip measurement, touch calibration/retry, missing touch, several behaviors, and current measurability rules. No React/browser or online-adapter test exists.
