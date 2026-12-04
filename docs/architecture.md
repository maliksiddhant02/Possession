# Architecture

```
                    ┌─────────────────── @possession/core (the template, zero deps) ───────────────────┐
 "make it breathe"  │                                                                                   │
 ───────────────►   │  spirits/ ──► spell ──► ward/ ──────────────► ghost/ ─────────────► transport/    │
  (text or voice)   │  offline  (Forth)       words · caps · pins    VM + board model      wire · serial │
                    │  online*                stack · loops ·        (touch physics,       · Possession  │
                    │                         rehearsal              scripted hand)        .cast(report) │
                    │                                                                                   │
                    │  familiar/: goal ─► spell ─► ward ─► ghost trace ─► goal check ─► revise (≤4)     │
                    └───────────────────────────────────────────────────────────────────────────────────┘
                         ▲                     ▲                                       │
       apps/seance-studio (App 1)    apps/familiar (App 2)                packages/mcp (possession-mcp)
       @possession/ui: 3D bench, code window, Ward panel, Ouija rail       for Kiro and other agents
```

\* The online spirit calls the Anthropic API through a server function (`api/conjure.ts`). The key never reaches the browser.

## The pieces

| Path | What it is |
|---|---|
| `packages/core/src/forth/` | Tokenizer and a resumable Forth VM. It compiles to op arrays and runs cooperative tasks on a simulated clock, so `ms` never blocks. `haunt`/`banish` manage the background habit. |
| `packages/core/src/boards/` | Four boards, with real header orders and per-pin capabilities, plus the ESP32forth prelude that teaches a chip the same vocabulary. |
| `packages/core/src/ghost/` | The ghost board: implements board I/O, logs every pin change, and models touch like the silicon (S3 readings rise, classic ESP32 readings fall). |
| `packages/core/src/ward/` | The seven checks. Stack effects are inferred by abstract interpretation over the compiled ops. |
| `packages/core/src/spirits/` | The offline spirit (17 habits, part substitution) and the online spirit (prompt built from the live dictionary, server handler, retry with the Ward's reasons). |
| `packages/core/src/familiar/` | The goal-check language, ghost sampling, and the closed loop with honest revision (calibration and timing). |
| `packages/core/src/transport/` | Wire format, WebSerial link, and `Possession`, which only casts with the Ward's report for that exact text and board. |
| `packages/ui/` | The illustrated 3D bench (three.js / react-three-fiber), code window, Ward panel, Ouija rail, ghost runner. |
| `packages/mcp/` | `possession-mcp`: ten tools, every chip-bound path through the Ward. |

## Rules the code enforces

1. **Ghost first.** `Possession.cast(spell, report)` throws unless `report.ok`, `report.spell === spell` and `report.board === board.id`.
2. **Permissions.** A spell's manifest is the set of pins and capabilities it names. The Ward refuses pins computed at run time, and the rehearsal traps any other access.
3. **No busy loops.** Every `begin` loop and every haunted word must reach `ms` or `pause`.
4. **No model grades its own homework.** Summon goals are judged by deterministic checks over a trace.
