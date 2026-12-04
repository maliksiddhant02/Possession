# Possession MCP tasks

- [x] Implement a stdio MCP server and Node serial adapter.
- [x] Implement board selection, Ward checking, bounded ghost running, serial listing/opening, safe casting, reading, banishing, reset, and drain tools.
- [x] Route casts through a fresh Ward pass with required stack comments and exact-report `Possession.cast`.
- [x] Route read expressions through Ward and one-line wire safety.
- [x] Configure only board selection, listing, Ward, and Ghost tools for automatic approval.
- [x] Provide a manual real-board harness covering selected lower-level behavior.
- [ ] Add automated MCP registration, schema, state, error, and `NodeLink` tests.
- [x] Update `ward_check` output from six checks to the current seven.
- [ ] Prevent side-effecting expressions in `read` or rename/document the tool accurately.
- [ ] Accept explicit manifests where callers need permissions narrower than a spell's own requests.
- [ ] Validate the initial board environment value and reject ghost-only boards before hardware casts.
- [ ] Clear stale link/possession state after failed open and add a serial-close tool.
- [ ] Bind the prelude before reads that require prelude vocabulary.
