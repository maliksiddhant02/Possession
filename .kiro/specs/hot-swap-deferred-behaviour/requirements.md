# Requirements: hot-swap a deferred word in a running behaviour

## Purpose

Add regression coverage proving that a behaviour started with `haunt` resolves a deferred word on each invocation, so reassigning the deferred word changes later output without restarting the behaviour.

## Requirements

### 1. Start a behaviour through a deferred word

WHEN the regression test defines a `defer` word, assigns an initial definition with `is`, and starts a behaviour with `haunt` that calls the deferred word,
THEN THE SYSTEM SHALL produce output from the initial assigned definition.

### 2. Reassign while the behaviour remains running

WHEN the test assigns a different definition to the same deferred word with `is` after the haunted behaviour has started,
THEN THE SYSTEM SHALL produce output from the new definition on a subsequent invocation without another `haunt` command.

### 3. Prove the behaviour was not restarted

WHEN the output changes after reassignment,
THEN THE TEST SHALL show that `haunt` was issued exactly once and no banish/restart sequence occurred.

### 4. Preserve VM behavior

WHEN the new regression test and the full project suite run,
THEN THE SYSTEM SHALL preserve all existing virtual-machine behavior and passing tests.

### 5. Limit any production change

IF the regression test fails because the VM captures a stale deferred target,
THEN THE IMPLEMENTATION SHALL make the smallest necessary correction in `packages/core/src/forth/vm.ts`.

IF the current VM already satisfies the regression test,
THEN THE IMPLEMENTATION SHALL leave production VM code unchanged.

## Acceptance criteria

- The test is in `packages/core/test/vm.test.ts`.
- The Forth test program uses `defer`, two definitions, `is`, and one `haunt`.
- The first observation contains only the initial definition's output.
- After reassignment and further simulated time, new output contains the replacement definition's output.
- No second `haunt` is used.
- The focused VM test, full `npm test`, and `npm run typecheck` pass.
