# Tasks: hot-swap a deferred word in a running behaviour

- [x] 1. Add a deferred-word hot-swap regression test to `packages/core/test/vm.test.ts`.
  - Start one haunted behaviour that calls a deferred word and waits between invocations.
  - Confirm output from its initial assignment.
  - Reassign the deferred word with `is` while the behaviour remains active.
  - Confirm later output changes without another `haunt`.
  - Assert that setup, advancement, and reassignment produce no VM errors.

- [x] 2. Run the focused VM test and determine whether the current implementation passes.

- [x] 3. If and only if the test exposes a defect, make the smallest fix in `packages/core/src/forth/vm.ts`.
  - No fix was needed because the current VM passed the regression test.

- [x] 4. Validate section 3.2.
  - Run the focused VM test.
  - Run `npm test`.
  - Run `npm run typecheck`.
