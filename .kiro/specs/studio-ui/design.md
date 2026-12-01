# Design: studio-ui

> Generated in Kiro by the team on 2026-12-04 from the code. Describes what is built.

## Where it lives

| Piece | File |
|---|---|
| Routes (`#/` landing, `#/studio`) | `apps/seance-studio/src/App.tsx`, `links.ts` |
| Landing scroll story, clips | `apps/seance-studio/src/Landing.tsx`, `scroll.ts`, `public/clips` |
| Studio | `apps/seance-studio/src/Studio.tsx`, `blocks.ts` |
| Board setup and Keep on board | `apps/seance-studio/src/SetupBoard.tsx`, `flasher.ts` |
| 3D bench, parts, materials | `packages/ui/src/bench/` (`Bench.tsx`, `models/`, `layout.ts`) |
| Code window, Ward panel, guide, chip chooser, top bar | `packages/ui/src/components/` |
| Shared look | `packages/ui/src/styles/` (`tokens.css`, `ui.css`, `base.css`) |

## Key decisions

- **One shared UI package.** Studio and Summon import `@possession/ui` and never re-implement the bench or the Ward panel. `TopBar` is shared across pages.
- **The stage says what to do.** The cursor becomes a hand over the 3D board, and the stage text names the next step.
- **Hash routes.** The static deploy needs no server rewrites.
- **Visual system** lives in `DESIGN.md` and `PRODUCT.md`, not in this spec.

## Open items

- Voice input (Web Speech) and the saved Grimoire library are not built. See requirements 7 and 8.
