# Possession MCP design

## Components

- `packages/mcp/src/server.ts` registers ten tools and owns process-global selected-board, link, and possession state.
- `packages/mcp/src/node-link.ts` adapts `serialport` to the core `LineSender` contract and shared ESP32forth reply parser.
- `packages/core` supplies boards, Ward, Ghost, and `Possession`.
- `.kiro/settings/mcp.json` configures the local server and its limited auto-approved tools.

## Tool surface

The implemented tools are `board_select`, `ward_check`, `ghost_run`, `serial_list`, `serial_open`, `cast`, `read`, `banish`, `board_reset`, and `serial_drain`.

`ward_check` and `ghost_run` are simulation-only. `ghost_run` deliberately runs a raw Ghost and is not itself a Ward pass. Hardware tools require a `NodeLink`; `cast` creates a fresh Ward report with stack comments required before calling `Possession.cast`.

## Serial adapter

`NodeLink` lists and opens ports, queues commands, uses the shared reply parser, retains drainable serial text, and can reset or interrupt boot. One MCP process owns one active link. Opening a new path closes the old link first.

## Safety model

There is no arbitrary raw-send MCP tool. Caller-supplied spells reach hardware only through `cast`; read expressions pass a Ward check and one-line wire validation. Fixed banish/reset operations are trusted control paths. The selected board is asserted by the operator and is not identified from the physical device.

Kiro settings auto-approve board selection, listing, Ward, and Ghost tools. Real-board operations require approval. Restricted custom agents should use an allow-list containing only file reads plus `ward_check` and `ghost_run`, with explicit denials for every other possession MCP tool.

## Known state risks

A failed `serial_open` after closing the previous link can leave stale objects. Initial `POSSESSION_BOARD` is asserted rather than validated. Ghost-only boards are selectable but cannot bind a real prelude. `read` does not bind before using prelude-defined words and can execute safe side effects despite its name. There is no explicit close tool.

## Verification

Core Ward and transport layers are tested, and `scripts/hw-test.ts` is a manual hardware harness. No automated test starts the MCP server, inspects tool schemas, or exercises `NodeLink` state transitions.
