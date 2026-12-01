# Requirements: possession-mcp

> Generated in Kiro by the team on 2026-12-04 from the code, `.kiro/settings/mcp.json` and `docs/plan.md` §14 (R8, T9).  Where the code and the plan differ, this file describes the code and says so under *Differences from the plan*.

## Introduction

`possession-mcp` lets an AI agent, Kiro included, use the same chip as the apps, under the same rules. It is a stdio MCP server. Every path to the chip goes through the Ward. Code: `packages/mcp/src/server.ts`, `packages/mcp/src/node-link.ts`. Registered in `.kiro/settings/mcp.json`.

## Requirements

### Requirement 1: Tools

**User Story:** As Kiro, I want tools to find a board, check a spell, rehearse it and send it.

#### Acceptance Criteria

1. THE server SHALL expose these tools: `board_select`, `ward_check`, `ghost_run`, `serial_list`, `serial_open`, `cast`, `read`, `banish`, `board_reset`, `serial_drain`.
2. `ward_check` SHALL run the Ward's checks and return the verdict in plain text.
3. `ghost_run` SHALL run a spell on the ghost board for a set time (default 3 seconds, up to 60) and report output, pin activity and faults.

### Requirement 2: Nothing unchecked reaches the chip

**User Story:** As the person with the board on my desk, I want an agent unable to send an unchecked spell.

#### Acceptance Criteria

1. `cast` SHALL run the Ward with `requireEffects` and SHALL refuse any spell that fails, returning the verdict.
2. No tool SHALL write unchecked text to the serial port.
3. `read` SHALL Ward-check its expression before it is sent, so it can only evaluate what passes the Ward.

### Requirement 3: Approvals match risk

**User Story:** As the owner of the board, I want reads and checks to run freely and anything that changes the chip to ask me first.

#### Acceptance Criteria

1. `.kiro/settings/mcp.json` SHALL auto-approve only `ward_check`, `ghost_run`, `serial_list` and `board_select`.
2. `cast`, `serial_open`, `banish`, `board_reset` and `serial_drain` SHALL NOT be auto-approved.

### Requirement 4: Real-board evidence

**User Story:** As a judge, I want proof that Kiro used the hardware.

#### Acceptance Criteria

1. The project SHALL record Kiro calling `serial_open`, `cast`, `read` and `banish` on a real board, in `KIRO_JOURNEY.md`.
2. A screenshot of Kiro calling these tools SHALL be committed under `docs/`.

## Differences from the plan

- R8.1 in the plan names `serial_send` and `serial_read`. The built tools are `cast` (Ward, prelude, then send) and `read` (evaluate a read-only expression).
- The plan's `ward_check` ran as a hook. In the build it is a tool and the hooks call it.
