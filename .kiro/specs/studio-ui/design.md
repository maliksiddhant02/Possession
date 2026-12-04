# Studio and shared UI design

## Application split

`apps/seance-studio/src/App.tsx` selects Landing or Studio from the hash. Landing is a product narrative with a fixed decorative ESP32-S3 ghost. Studio is the interactive builder and hardware surface.

`Studio.tsx` is the orchestration component. It owns board, behaviors, custom source, parts, selection, generated drafts, Ward report, Ghost runner, serial/demo connection, live synchronization, setup dialogs, logs, guide, and notices. `blocks.ts` defines the behavior/part catalog and ownership rules.

`packages/ui` supplies the Bench, imperative runner/source bridge, code and safety panels, splitters, guide, toolbar, navigation, console, styles, fonts, and development conjure middleware.

## Program data flow

```text
request / behavior blocks / shared source / editor
  -> composeSpells
  -> part capabilities on bench become manifest
  -> ward(exact spell, selected board, manifest)
  -> accepted: fresh GhostRunner and eligible upload
  -> rejected: idle Ghost and refusal UI
```

The Bench owns visual part coordinates; Studio owns which parts exist and the selected part. The runner advances through `requestAnimationFrame` and exposes snapshots to React at a lower rate.

## Hardware flow

Upload creates a `Possession` over either `SerialLink` or `DemoChip`. The lower layer rechecks report success, exact text, and board. A live session debounces source changes and banishes before unsafe transitions. Setup uses esptool to identify ESP32 versus ESP32-S3 firmware. Keep-on-board uses the transport's temporary-file transaction.

The logical board selector can currently diverge from an already connected physical session, and failed live updates can still be recorded as sent. Those are unresolved ownership/state issues.

## Sharing and local state

Board choice, splitter widths, and guide completion use local storage. Share data lives entirely in the hash and restores a flattened spell rather than its original block structure. Behavior blocks, moved coordinates, added parts, logs, and hardware sessions are not persisted.

## Accessibility and responsive design

Most controls use native HTML. Simulated inputs and splitters have explicit keyboard handling. Alerts, toasts, and output use live semantics. The landing canvas is decorative and hidden from accessibility APIs.

Gaps remain in canvas-only part manipulation, code-editor Tab trapping, tab-panel semantics, modal focus management, disabled-item explanations, complete Ward-check display, video captions, and non-CSS 3D motion. Studio changes to one column below 1100px; shared chrome and controls have narrower breakpoints.

## Verification

Current confidence comes from core VM, Ward, generator, transport, sharing, and demo-chip tests. There are no React, browser, accessibility, layout, WebGL, audio, flashing, or real-serial automated tests for Studio or `packages/ui`.
