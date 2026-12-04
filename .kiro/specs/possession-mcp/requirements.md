# Possession MCP requirements

## Server and state

1. WHEN the MCP package starts, THE SYSTEM SHALL expose its tools over stdio and retain one selected board plus optional serial link and `Possession` session.
2. WHEN `board_select` receives a known board ID, THE SYSTEM SHALL update the logical board and rebuild `Possession` around any current link.
3. WHEN no port is open and a hardware tool requires one, THE SYSTEM SHALL return a clear error instead of attempting hardware access.

## Simulation and analysis tools

4. WHEN `ward_check` receives a spell, THE SYSTEM SHALL run the current Ward for the selected board and return the verdict, checks, requests, words, rehearsal, and reasons.
5. WHEN `ghost_run` receives a spell and duration, THE SYSTEM SHALL run only the ghost board for the bounded duration and report output, events, and errors without touching hardware.

## Hardware tools

6. WHEN `serial_list` is called, THE SYSTEM SHALL list serial paths and available USB metadata.
7. WHEN `serial_open` is called, THE SYSTEM SHALL close the prior link, open the requested Node serial port, hold control signals low, and create a new `Possession` session.
8. WHEN `cast` is called, THE SYSTEM SHALL require stack comments, run the Ward, refuse failures, and send only through `Possession.cast`.
9. WHEN `read` is called, THE SYSTEM SHALL Ward-check the expression for the selected board and send it through the one-line `Possession.read` path.
10. WHEN `banish` is called, THE SYSTEM SHALL send only the fixed background-stop operation.
11. WHEN `board_reset` is called, THE SYSTEM SHALL pulse reset, recreate `Possession`, and return bounded drained output.
12. WHEN `serial_drain` is called, THE SYSTEM SHALL return and clear bounded accumulated serial text.

## Safety and permissions

13. WHEN Kiro auto-approval is configured, THE SYSTEM SHALL auto-approve only simulation/list/selection tools and require user approval for opening, casting, reading, resetting, draining, or banishing.
14. WHEN an agent only needs static and ghost analysis, ITS configuration SHALL expose `ward_check` and `ghost_run` but no real-board tools.
15. WHEN tool documentation reports the Ward check count, THE SYSTEM SHALL report the current seven checks; the current `ward_check` text still says six.
16. WHEN `read` is used, THE SYSTEM SHALL prevent side-effecting expressions if it is described as read-only; semantic read-only enforcement is not implemented.

## Verification

17. WHEN MCP tool schemas or Node serial state change, THE SYSTEM SHALL have automated server/NodeLink tests; no MCP-specific automated tests currently exist.
