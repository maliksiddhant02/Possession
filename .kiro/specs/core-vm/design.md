# Core VM design

## Components

- `packages/core/src/forth/tokenize.ts` converts source into positioned tokens and parses numeric and stack-comment forms.
- `packages/core/src/forth/vm.ts` defines words, operations, compilation, cooperative tasks, scheduling, errors, and the built-in vocabulary.
- `packages/core/src/ghost/board.ts` implements `BoardIO`, virtual pin state, output events, and scripted inputs.
- `packages/core/src/ghost/runtime.ts` binds a VM and ghost board, advances both, and retains output and errors.
- `packages/core/src/boards/*` supplies board capabilities, named parts, touch characteristics, and the real-chip prelude.

## Compilation model

The compiler performs one source pass. Colon words own operation arrays; top-level operations form the main task. Calls retain `Word` objects, so deferred words can resolve their current `target` at execution time. Control-flow words compile to jumps whose destinations are patched when closing words are read. Compilation returns errors and token evidence rather than throwing ordinary source mistakes.

Definitions are installed as they are encountered. Compilation is therefore not transactional: a valid definition before a later error remains in that VM instance.

## Runtime model

A task has data, user-return, call-frame, and loop stacks. `VM.advance(target)` repeatedly selects a ready or sleeping task whose wake time is due. `ms` and `pause` set a wake time and yield. A per-task slice limit catches code that does not yield, while `opBudget` lets callers impose a whole-run rehearsal limit.

The spirit scheduler stores up to the firmware-compatible number of background words. Each spirit task executes its current word and then pauses before its next round. `haunt` replaces existing spirits; `haunt-too` adds one; `banish` clears assignments.

## Board boundary

Board primitives describe required pin capabilities. Before using a pin, `VM.checkPin` calls the optional guard and then `BoardIO`. The VM itself does not grant permissions. The Ward supplies the guard during rehearsal.

`GhostBoard` stores one `PinState` per pin and appends `BoardEvent` records for output changes. Touch combines the board profile's idle/touched direction, hand distance, and seeded noise. `standardScript` provides deterministic input phases for rehearsal.

## Limits and errors

- Data stack default: 64 cells.
- Return-call stack: 256 frames.
- Non-yielding slice default: 200,000 operations.
- Whole-run operation budget: caller-controlled and infinite unless configured.
- Event and output histories are bounded.

Runtime faults become `ForthError`s on the failing task and are returned by `advance`. A budget fault ends the current advance cycle.

## Verification

`vm.test.ts`, `vm.prop.test.ts`, and `together.test.ts` cover the implemented language, stack laws, timing, errors, board effects, multiple spirits, and deferred hot swapping. No automated differential suite currently compares the ghost implementation with ESP32forth on hardware.
