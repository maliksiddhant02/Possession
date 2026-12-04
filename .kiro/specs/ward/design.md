# Ward design

## Pipeline

`ward(spell, board, options)` creates one VM for compilation and runs seven ordered checks:

1. Wire fidelity through `wireSafetyReasons`.
2. Compilation and known words.
3. Static pin capability analysis.
4. Manifest permission analysis.
5. Abstract stack-effect interpretation.
6. Control-flow proof that loops and haunted paths rest.
7. Guarded ghost rehearsal.

Wire and compile failures return early. Other static failures are accumulated before rehearsal; any static failure prevents code from running even on the ghost.

## Pin and manifest analysis

Compiled code from the top level and every colon definition is scanned for board primitives. A pin is static only when the immediately preceding operation is a literal or named-part constant. Static uses become `PinUse` records and aggregate into `PinRequest`s. Runtime-computed direct pins are marked dynamic and rejected.

If a caller supplies a manifest, every use must be present with its capability. Otherwise the Ward derives a manifest from the static requests. Rehearsal installs a second guard that checks pin existence, capability, and manifest membership at every BoardIO call.

Board words reached through `execute` or bound to a deferred word are rejected, and so is a deferred word set from a value worked out at runtime. The `ward-redteam` agent found these gaps, and `ward.prop.test.ts` keeps each one as a regression test.

## Stack interpretation

The abstract interpreter explores operation indexes with an abstract depth. Branches must reconverge at one depth, loops must not drift, and all exits must agree. Primitive arity and recursively inferred colon-word effects are composed. Dynamic primitives, recursion, and deferred words can produce an unknown result. Known declarations are compared with inferred input/output counts.

## Rest proof

The rest proof explores the no-rest control-flow graph. Reaching a loop back edge, a haunted-word exit, or a no-rest cycle is unsafe. Calls to `ms`, `pause`, or a colon word proved to rest on every path stop that unsafe search. Counted and indefinite loops are both checked.

## Rehearsal

A fresh `Ghost` receives standard scripted input and the effective manifest guard. The Ward advances it for the configured horizon and records simulated milliseconds, operations, board events, output, errors, and touched pins. The rehearsal catches concrete runtime faults but is not treated as proof for behavior beyond its finite horizon.

## Verification

`ward.prop.test.ts` checks manifest soundness for generated direct calls, non-resting habits, runtime-computed direct pins, path-sensitive rests, stack effects, and part constants. `spirit.prop.test.ts` and `together.test.ts` prove generated built-in behaviors remain accepted. `transport.test.ts` covers wire-check refusals.
