# Core VM requirements

## Scope

These requirements document the implemented Forth tokenizer, compiler, cooperative virtual machine, and ghost-board runtime in `packages/core/src/forth` and `packages/core/src/ghost`.

## Tokenization and compilation

1. WHEN source contains words, signed decimal numbers, `$` hexadecimal numbers, comments, line comments, stack comments, or `."` strings, THE SYSTEM SHALL tokenize them with source offsets and one-based line and column positions.
2. WHEN source uses LF, CR, or CRLF line endings, THE SYSTEM SHALL preserve correct token line boundaries.
3. WHEN source defines colon words, constants, variables, deferred words, recursion, conditionals, indefinite loops, counted loops, or execution tokens, THE SYSTEM SHALL compile those constructs into resumable operations.
4. WHEN source is malformed or names an unknown word, THE SYSTEM SHALL return compile errors with source spans instead of queuing the invalid main task.

## Execution

5. WHEN a caller runs valid source, THE SYSTEM SHALL queue it as a cooperative task and execute it only as simulated time advances.
6. WHEN a task executes `ms` or `pause`, THE SYSTEM SHALL sleep that task without blocking other tasks or JavaScript.
7. WHEN a behavior is installed with `haunt` or `haunt-too`, THE SYSTEM SHALL repeat it in a background spirit slot until it is banished or fails.
8. WHEN a running behavior calls a deferred word that is reassigned with `is`, THE SYSTEM SHALL use the new target without restarting the spirit task.
9. WHEN execution underflows or overflows a stack, divides by zero, uses an invalid address or token, calls an unset deferred word, exceeds its operation budget, or runs too long without yielding, THE SYSTEM SHALL stop that task with a specific `ForthError`.

## Vocabulary and board I/O

10. WHEN installed, THE SYSTEM SHALL provide the implemented stack, arithmetic, logic, memory, output, time, board, and spirit vocabularies declared in `vm.ts`.
11. WHEN a board profile supplies named parts, THE SYSTEM SHALL install those parts as constants mapped to that board's pins.
12. WHEN a board word runs, THE SYSTEM SHALL call the attached `BoardIO`, applying an optional guard before a pin capability is used.

## Ghost board

13. WHEN the VM drives the ghost board, THE SYSTEM SHALL model digital, PWM, tone, servo, RGB, touch, and button state and record timestamped output events.
14. WHEN a standard input script runs, THE SYSTEM SHALL change simulated hand and button input deterministically over simulated time.
15. WHEN the same seed and input script are used, THE SYSTEM SHALL produce deterministic random and touch behavior.
16. WHEN output or event history grows beyond its retention bound, THE SYSTEM SHALL discard older history rather than grow without limit.

## Compatibility evidence

17. WHEN the automated suite runs, THE SYSTEM SHALL verify tokenizer spans, VM laws, control flow, timing, background behavior, deferred reassignment, board output, and touch direction.
18. WHEN ghost/chip equivalence is claimed, THE SYSTEM SHALL be backed by a differential test against ESP32forth; this evidence does not yet exist.
