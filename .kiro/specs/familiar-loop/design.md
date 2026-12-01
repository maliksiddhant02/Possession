# Design: familiar-loop (Summon)

> Generated in Kiro by the team on 2026-12-04 from the code. Describes what is built.

## Where it lives

| Piece | File |
|---|---|
| Loop (`bindFamiliar`, an async generator of events) | `packages/core/src/familiar/familiar.ts` |
| Goal-check grammar, parser and evaluator, Spearman | `packages/core/src/familiar/check.ts` |
| Chip test (reads sensors back for 5 s) | `packages/core/src/familiar/chip.ts` |
| Offline or online revision | `packages/core/src/spirits/` (`offlineConjure`, the remote spirit's `revise`) |
| UI | `apps/familiar/src/App.tsx`, `Familiar.module.css` |
| Demo chip used for judges | `packages/core/src/transport/demo.ts` |

## Flow

```
goal → proposeCheck → user confirms check
  for attempt 1..4:
    draft spell → Ward (2 s rehearsal) → ghost sample (5 s) → chip sample (5 s, if connected)
    → evaluate(check, trace)  (no AI)
    → pass: done
    → fail: lesson (calibration, or the trace) → revise, or stop on attempt 4
```

## Key decisions

- **The loop is a generator.** Each step yields an event (`check`, `testing`, `attempt`, `done`), so the UI timeline and the tests read the same stream.
- **The AI only drafts and revises.** `evaluate` is a pure function of the trace.
- **Inconclusive fails.** A condition with no data can't pass by accident.
- **Calibration is measured, not guessed.** `calibrate` reads idle and touched values from the trace and feeds them back.

## Tests

`packages/core/test/familiar.test.ts`: parsing every line form; rank correlation is ±1 for any monotone map (property); inconclusive fails; calibration from a trace; the chip test stops when the pad never feels a hand.
