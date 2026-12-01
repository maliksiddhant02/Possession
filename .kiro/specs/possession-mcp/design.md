# Design: possession-mcp

> Generated in Kiro by the team on 2026-12-04 from the code. Describes what is built.

## Where it lives

- `packages/mcp/src/server.ts`: the tool definitions. The header comment lists them.
- `packages/mcp/src/node-link.ts`: the Node serial link (`serialport`).
- `packages/core/src/transport/possess.ts`: the same `cast` path the apps use.
- `.kiro/settings/mcp.json`: the server entry, with `POSSESSION_BOARD=esp32-s3` and the auto-approve list.

## Key decisions

- **One path to the chip.** The MCP server calls the same `Possession` class as the browser. An agent gets no extra power.
- **The board is selected once.** `board_select` sets which spec the Ward checks against. `cast` and `read` use it.
- **Reads are checked too.** `read` appends ` .` to the expression and Ward-checks it, so it's a spell, not a free-form command.

## Running it

```
node packages/mcp/src/server.ts   (stdio)
```

Kiro starts it from `.kiro/settings/mcp.json`.
