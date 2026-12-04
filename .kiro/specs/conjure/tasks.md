# Conjure tasks

- [x] Implement deterministic offline intent detection and all seventeen behavior templates.
- [x] Apply board capability substitutions, modifiers, touch calibration, and explanatory notes.
- [x] Compose compatible builder behaviors and preserve existing custom code.
- [x] Derive the online vocabulary and board context from current implementation data.
- [x] Ward-check online drafts, feed back rejection reasons, and cap retries at two after the first attempt.
- [x] Implement the browser HTTP remote, shared Anthropic handler, Vite adapter, Vercel adapter, and bundle generation.
- [x] Keep provider credentials on the server and apply basic request length, board, hourly, and daily-count limits.
- [x] Property-test and exhaustively test offline generation across requests, modifiers, blocks, and boards.
- [ ] Add direct tests for online retries, HTTP availability/errors, server request validation, rate limits, provider JSON parsing, adapters, and generated artifacts.
- [ ] Validate the complete optional request body and provider response shape at runtime with bounded field sizes.
- [ ] Decide whether the HTTP endpoint should return Ward evidence or continue requiring consumer-side validation, and document that boundary publicly.
- [ ] Replace the process-local daily request count with the claimed spending/token cap if that claim remains.
- [ ] Add generated-bundle freshness verification.
