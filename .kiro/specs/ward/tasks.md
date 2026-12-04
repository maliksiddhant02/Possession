# Ward tasks

- [x] Implement and report all seven ordered Ward checks.
- [x] Reject unsafe control bytes, multiline strings, and chip lines over 200 UTF-8 bytes.
- [x] Reject compile errors and provide board-specific missing-part guidance.
- [x] Verify direct static pin capabilities and reject directly computed runtime pins.
- [x] Derive or enforce pin-capability manifests and guard rehearsal accesses.
- [x] Infer concrete stack effects across branches and loops and compare declarations.
- [x] Require every path around loops and through directly haunted words to rest.
- [x] Run a bounded deterministic ghost rehearsal and retain evidence.
- [x] Property-test direct manifest soundness and generated built-in behavior acceptance.
- [ ] Reject or soundly resolve board operations hidden behind `execute`, deferred dispatch, or other indirect calls.
- [ ] Decide whether unknown stack effects may pass when `requireEffects` is enabled, then test that policy.
- [ ] Add focused tests for explicit manifest denial, incapable fixed pins, configured budget exhaustion, missing required effects, and first-failure ordering.
- [ ] Update architecture documentation that still describes six checks or absolute dynamic-pin soundness.
