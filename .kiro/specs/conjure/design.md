# Design: conjure

> Generated in Kiro by the team on 2026-12-04 from the code. Describes what is built.

## Where it lives

| Piece | File |
|---|---|
| Conjure loop (offline once, online up to three tries) | `packages/core/src/spirits/conjure.ts` |
| Offline spirit and its intents (habits) | `packages/core/src/spirits/offline.ts` |
| Prompt built from the VM | `packages/core/src/spirits/prompt.ts` |
| Server handler, rate limit and daily cap | `packages/core/src/spirits/server.ts` |
| Vercel entry (source, bundled to `api/conjure.js`) | `packages/core/src/spirits/vercel.ts`, `scripts/bundle-api.ts` |
| Vite dev plugin | `packages/ui/vite-conjure.ts` |

## Flow

```
request → offline spirit → Ward → app
        └ online spirit → Ward → (refused? send reasons back, up to 3 tries) → app
```

## Key decisions

- **Deterministic first.** The offline spirit is the fallback for every failure, so the demo never depends on the AI.
- **The Ward is the only judge of a spell.** The AI call never checks its own work.
- **Limits are best-effort.** The rate limit and daily cap live in memory on the function, which is enough for a demo.

## Open items

- The limits reset when a serverless instance restarts. Fine for the demo, not for production.
