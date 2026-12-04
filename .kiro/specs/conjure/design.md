# Conjure design

## Components

- `offline.ts` detects intents and emits deterministic, board-aware Forth templates.
- `prompt.ts` builds the online system and retry prompts from the current VM vocabulary and board profile.
- `conjure.ts` defines remote/offline orchestration, Ward retries, attempt history, and the browser HTTP client.
- `server.ts` validates basic requests, applies in-memory limits, calls Anthropic, and extracts a draft.
- `vercel.ts` and `packages/ui/vite-conjure.ts` adapt the shared handler to production and development.
- `scripts/bundle-api.ts` generates each app's serverless artifact.

## Offline model

Seventeen intent IDs are matched in priority order. Templates use the portable Possession vocabulary, required parts from board profiles, and optional calibration. Capability-aware substitutions keep generated spells valid across supported ghost boards. Builder composition tracks one primary part per behavior and removes optional extras that conflict.

The final fallback is blink. `understood` lets UI callers distinguish a recognized blink request from an unknown request that merely reached that fallback.

## Online retry loop

`conjure` chooses offline generation unless online mode and a remote implementation are both present. Online drafts are trimmed, Ward-checked with `requireEffects`, and returned immediately when accepted. Rejections become structured `previous` context for up to two retries. `ConjureOutcome` retains the final draft, report, and all attempts.

The browser remote uses `/api/conjure`. Status errors degrade to offline availability; ask errors are surfaced to callers.

## Server boundary

The shared handler checks method/status requests, a 500-character request limit, board membership, hourly per-IP count, and daily process count. It calls Anthropic using a server-only key and extracts a JSON object from response text. Limits are in-memory and reset or diverge across serverless instances.

Provider drafts leave the endpoint before Ward validation. The safety boundary is completed only when the browser or another consumer invokes `conjure`/Ward and later passes the exact report into `Possession`.

## Verification

Property and exhaustive tests cover offline intents, board substitutions, modifiers, builder combinations, suggestions, and concurrent behaviors. Current tests do not call the online retry loop, HTTP client, server validation, provider parser, middleware, or generated endpoints.
