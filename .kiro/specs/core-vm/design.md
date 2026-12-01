# Design: core-vm

> Generated in Kiro by the team on 2026-12-04 from the code. Describes what is built.

## Where it lives

| Piece | File |
|---|---|
| Tokenizer, stack-comment parser | `packages/core/src/forth/tokenize.ts` |
| VM: compiler, interpreter, tasks, budget, errors | `packages/core/src/forth/vm.ts` |
| Ghost runtime (loads a spell, advances the clock) | `packages/core/src/ghost/runtime.ts` |
| Ghost board (pins, touch model, input script) | `packages/core/src/ghost/board.ts` |
| Vocabulary, built from the live dictionary | `packages/core/src/spirits/prompt.ts` (`vocabulary()`) |

## Key decisions

- **One dictionary.** Every word is a `Word` with a group, an arity or `"dynamic"`, a doc string and a `run` function. The AI prompt and the docs are generated from this list, so they can't drift from the VM.
- **Cooperative tasks.** `ms` and `pause` move a task into `sleeping` and return to a scheduler on a simulated clock. This is what lets `haunt` run alongside the main spell.
- **Budgets are counted, not timed.** `opBudget` counts operations so the Ward's rehearsal is deterministic on any machine.
- **Board words go through an interface** (`BoardIO`), so the same VM drives the ghost board in the browser and the test harness.

## Properties this design depends on

`packages/core/test/vm.prop.test.ts`: `dup drop` and `swap swap` change nothing; 32-bit arithmetic; `/` and `mod` rebuild the dividend; `do … loop` counts; `ms` wakes on time; tokens point at their source.

## Open items

- Differential test against ESP32forth (see requirement 6.2).
- Live redefinition is tested in `vm.test.ts`, but the claim "the heartbeat changes without stopping" has only been checked in the browser, not in a test.
