# Tech

- npm workspaces (Node 24), TypeScript 6 (strict, `.ts` import extensions so Node can run sources directly), Vite 8 + React 19 for the apps.
- `packages/core` has **zero runtime dependencies**: the Forth VM, the Ward, the transport and the goal checks.
- Tests: Vitest plus **fast-check** for property-based tests. Name property tests `*.prop.test.ts`.
- MCP server: `@modelcontextprotocol/sdk` + `serialport` (Node) in `packages/mcp`.
- AI provider: Amazon Bedrock is preferred, with the Anthropic API as the fallback, called only from `api/conjure.ts`. Keys never go to the browser.
- Hardware: ESP32 DevKit running ESP32forth at 115200 baud, over WebSerial (desktop Chrome/Edge only). The onboard LED is GPIO2 and the touch pad is GPIO4 (T0). Confirm the board model before relying on touch, because the ESP32-C3 has none.
- Deploy: Vercel, one project per app, plus the serverless function. No accounts, no database.
- Prefer the standard library and the browser's own APIs over new dependencies.
