# Design: ward

> Generated in Kiro by the team on 2026-12-04 from the code. Describes what is built.

## Where it lives

- `packages/core/src/ward/ward.ts`: `ward(spell, board, opts) → WardReport`. Each check appends a `WardCheck` with `ok`, an optional `warn`, a `detail`, and optional `items` and `at` (source span).
- Pin tables and part names: `packages/core/src/boards/boards.ts` (`pinTable`, `partPins`, `capWords`).
- Rehearsal: `packages/core/src/ghost/runtime.ts` and `board.ts` (`standardScript`).

## Key decisions

- **Abstract interpretation for stack depth.** Every path must agree on depth at each join point, and a loop must not drift. This is how the Ward infers effects without running the code.
- **The report is the proof.** `WardReport.spell` is the exact text checked and `board` is the board it was checked for. The transport refuses a report whose text or board doesn't match what it is about to send.
- **Checks run in order and all of them run.** The UI can show every reason, and `firstFailure` picks the one to highlight.
- **Conjured spells must declare effects** (`requireEffects`). Hand-typed spells may omit them.

## Interfaces the other specs use

```
ward(spell: string, board: BoardSpec, opts?: WardOptions): WardReport
WardReport { ok, spell, board, checks[], reasons[], requested[], manifest, words[], hauntedWords[], rehearsal?, firstFailure? }
```

## Open items

- Red-team escapes are not yet turned into property-test cases (see `ward-redteam` agent and tasks).
