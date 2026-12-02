# Structure

```
.kiro/                    steering, specs, hooks, agents, settings (always committed)
packages/core/            THE TEMPLATE: forth/ (VM) · boards/ (+prelude) · ghost/ · ward/ · spirits/ · familiar/ · transport/
packages/ui/              shared look + 3D bench (react-three-fiber), code window, Ward panel, Ouija rail, ghost runner
packages/mcp/             possession-mcp (stdio): every chip-bound tool goes through the Ward
apps/seance-studio/       App 1: landing (#/) + Studio (#/studio); api/conjure.ts (Vercel function)
apps/familiar/            App 2: goal → checks → closed loop; api/conjure.ts
scripts/                  check-claims.ts (README numbers vs code), shot.ts (screenshots)
docs/                     hardware.md, architecture.md, plan.md (the live plan)
```

- Apps import from `@possession/core` and `@possession/ui` only. They never re-implement the VM or the Ward.
- Core has zero runtime dependencies, and imports use explicit `.ts` extensions, so Node runs the sources directly.
- Property tests are `packages/core/test/*.prop.test.ts`.
- The live plan is `docs/plan.md`. Idea-stage docs were deleted once the idea was locked; they're in git history (`git show a88402e:<path>`).
