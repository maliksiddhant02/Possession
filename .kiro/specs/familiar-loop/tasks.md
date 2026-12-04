# Familiar closed-loop tasks

- [x] Implement the deterministic goal-check DSL, descriptions, and evaluation rules.
- [x] Propose board-aware checks for supported offline intents.
- [x] Implement the four-attempt generate, Ward, measure, evaluate, and revise loop.
- [x] Implement ghost sampling, touch calibration, timing revision, and no-signal diagnosis.
- [x] Implement chip/demo measurement with cues, cancellation, and consecutive-read failure handling.
- [x] Build the Familiar UI for goal/check entry, device choice, live readings, attempts, stop, success, Keep on board, and Studio handoff.
- [x] Test check forms, ghost success, demo-chip behavior, calibration retries, missing touch, and several generated behaviors.
- [ ] Block malformed check lines before any cast or measurement.
- [ ] Make `chipCanTest` verify that the spell can affect the signals named by the check.
- [ ] Decide and document consistent measurement duration semantics across pad, button, and watch paths.
- [ ] Preserve full attempt traces and sparklines in the completed timeline if that presentation remains required.
- [ ] Test the online revision adapter and decide whether to send a bounded full trace rather than selected summaries.
- [ ] Add React/browser tests for start, stop, connection failure, attempts, success, persistence, and sharing.
- [ ] Require stack-effect declarations for online Familiar drafts if they are part of the safety contract.
