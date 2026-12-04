# Ward requirements

## Scope

These requirements document `packages/core/src/ward`, which decides whether exact Forth source for an exact board and manifest may proceed to a ghost rehearsal and then to transport.

## Report contract

1. WHEN the Ward checks a spell, THE SYSTEM SHALL return the exact spell, board ID, ordered checks, human-readable reasons, requested capabilities, effective manifest, word effects, haunted words, compile result, and optional rehearsal evidence.
2. WHEN any check fails or the complete seven-check sequence is not reached, THE SYSTEM SHALL set `ok` to false and identify the first failure.
3. WHEN a rejection is produced, THE SYSTEM SHALL give a one-sentence primary reason suitable for display to a person.

## Static checks

4. WHEN source contains terminal control bytes, a line break inside a `."` string, or a normalized chip line over 200 UTF-8 bytes, THE SYSTEM SHALL reject it before transport.
5. WHEN source is malformed, uses an unknown word, or names a part absent from the selected board, THE SYSTEM SHALL reject it and point to the source location where available.
6. WHEN a board operation uses a literal pin or named part, THE SYSTEM SHALL verify that the selected board supports the requested capability.
7. WHEN a board operation's pin is computed at runtime rather than appearing directly before that operation, THE SYSTEM SHALL reject it because the touched hardware cannot be proved statically.
8. WHEN an explicit manifest omits a requested pin capability, THE SYSTEM SHALL reject that use.
9. WHEN no manifest is supplied, THE SYSTEM SHALL derive one from statically recognized pin uses and return it in the report.
10. WHEN a word has a declared stack effect and concrete inference disagrees, THE SYSTEM SHALL reject it.
11. WHEN `requireEffects` is enabled and a concretely inferred definition lacks a declaration, THE SYSTEM SHALL reject it.
12. WHEN a path around a loop or through a directly haunted word can avoid both `ms` and `pause`, THE SYSTEM SHALL reject it.

## Rehearsal

13. WHEN all static checks pass, THE SYSTEM SHALL run the spell on a fresh ghost board with deterministic inputs, a pin-capability guard, a manifest guard, and a configurable operation budget.
14. WHEN rehearsal touches a missing, incapable, or ungranted pin or produces another VM error, THE SYSTEM SHALL reject the spell and retain rehearsal metrics and unique errors.
15. WHEN options omit rehearsal limits, THE SYSTEM SHALL rehearse 4,000 simulated milliseconds with a 4,000,000-operation budget.

## Soundness limits

16. WHEN a board operation is reached through `execute` or a deferred word, or a deferred word is set from a value worked out at runtime, THE SYSTEM SHALL reject it because the touched hardware cannot be proved statically.
17. WHEN stack inference is unknown because of recursion, deferred execution, or a data-dependent primitive, THE SYSTEM SHALL distinguish that uncertainty from a proved effect; current reports warn but may still pass.
