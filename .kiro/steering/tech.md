# Tech

- npm workspaces (Node 24), TypeScript 6 (strict, `.ts` import extensions so Node can run sources directly), Vite 8 + React 19 for the apps.
- `packages/core` has **zero runtime dependencies**: the Forth VM, the Ward, the transport and the goal checks.
- Tests: Vitest plus **fast-check** for property-based tests. Name property tests `*.prop.test.ts`.
- MCP server: `@modelcontextprotocol/sdk` + `serialport` (Node) in `packages/mcp`.
- AI provider: the Anthropic API via `packages/core/src/spirits/server.ts`, called only from `apps/*/api/conjure.ts` or the Vite dev plugin. Keys never go to the browser. Without a key, the offline spirit answers.
- Hardware: **ESP32-S3-DevKitC-1 (primary)** and ESP32 DevKit V1, both running ESP32forth (built with Arduino-ESP32 core 2.0.x) at 115200 baud over WebSerial (desktop Chrome/Edge only). Pin maps live in `packages/core/src/boards/boards.ts` (S3: led=5, pad=4, buzzer=6, servo=7, RGB=48). S3 touch readings rise when touched; the classic ESP32's fall. `touch@` and `rgb!` need one-line ESP32forth bindings (see docs/hardware.md).
- Firmware: ESP32forth 7.0.7.21 with 7 extra C words in `firmware/ESP32forth/userwords.h`; the browser flasher uses esptool-js and the images in `apps/seance-studio/public/firmware/`. ESP32forth's ledc words take mHz, and it prints ` ok` after errors. On the S3's native USB, RTS is wired to reset.
- Deploy: Vercel, one project per app, plus the serverless function. No accounts, no database.
- Prefer the standard library and the browser's own APIs over new dependencies.
