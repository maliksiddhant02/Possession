# Structure

```
.kiro/                 steering, specs, hooks, agents, settings (always committed)
packages/core/         VM · Ward · transport · goal checks · board model (template)
packages/mcp/          possession-mcp
apps/seance-studio/    App 1
apps/familiar/         App 2
api/conjure.ts         AI call: rate limit, spending cap, Ward retries
grimoire/*.fs          saved and prepared spells
power/                 Possession Kiro Power
docs/                  forth-subset.md, kiro-sessions/
scripts/check-claims.ts
KIRO_JOURNEY.md        daily Kiro usage log (write in it every day)
```

The apps import from `packages/core` only. They never re-implement the VM or the Ward. The planning docs (`chosen-one.md`, `ideas.md`, `research/`) live at the root during the build. `research/` is removed before the repo goes public.
