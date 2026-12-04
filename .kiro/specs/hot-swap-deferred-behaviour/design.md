# Design: hot-swap a deferred word in a running behaviour

## Test location and style

Add one Vitest case to the existing `describe("vm", ...)` block in `packages/core/test/vm.test.ts`. Use a `VM` directly, capture its `out` callback in a string, load Forth with `vm.run`, and advance simulated time with `vm.advance`. This follows the neighboring clock and haunted-behaviour tests while allowing exact output assertions.

## Test sequence

1. Define a deferred word and two concrete output words.
2. Assign the first concrete word to the deferred word with `' ... is ...`.
3. Define a behaviour that calls the deferred word and waits briefly with `ms`, so it can run repeatedly without triggering busy-loop protection.
4. Start that behaviour with exactly one `' ... haunt` command.
5. Advance simulated time and assert that the initial output is produced.
6. Record the current output boundary.
7. Submit a separate `' ... is ...` command assigning the second concrete word while the spirit task remains active.
8. Advance simulated time again and assert that output after the boundary comes from the second definition.
9. Do not issue `haunt` a second time. Also require no VM errors from setup, reassignment, or advancement.

The separate reassignment command models a live edit rather than compiling the reassignment before the behaviour starts.

## Why this tests dynamic lookup

A colon definition stores a call to the `defer` word. Each call should resolve that word's current `target`. If the VM instead embeds the original target in the running spirit, output after reassignment will remain unchanged and the test will fail.

## Expected implementation impact

The current `VM.callWord` implementation appears to read `w.target` whenever a defer word executes, so production code may already pass. The task must confirm this by running the test. Change `packages/core/src/forth/vm.ts` only if the test demonstrates a defect, and then keep the fix at the deferred dispatch point.

## Validation

- Run the focused VM test first to determine whether production code needs a fix.
- Run `npm test` for regression coverage.
- Run `npm run typecheck` for static validation.
- Rely on the core file-save hook as an additional full-suite run when the test file is saved.
