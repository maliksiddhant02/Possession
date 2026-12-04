# Studio and shared UI requirements

## Routing and landing

1. WHEN the hash path begins with `/studio`, THE SYSTEM SHALL render Studio with supported share, wish, and install parameters; otherwise it SHALL render the landing page.
2. WHEN the landing page is shown, THE SYSTEM SHALL present a semantic scroll story around a decorative ghost board and route entered wishes into Studio without running hardware code.
3. WHEN reduced motion is requested on the landing page, THE SYSTEM SHALL suppress typed reveals, scrolling interpolation, autoplay clips, and CSS reveal motion where implemented.

## Studio composition

4. WHEN a board is selected, THE SYSTEM SHALL expose only compatible parts and behaviors and mark Pico and Uno as ghost-only.
5. WHEN behaviors, custom Forth, and bench parts change, THE SYSTEM SHALL compose one spell, derive a manifest from parts on the bench, and run the Ward for that exact board.
6. WHEN the Ward accepts a spell, THE SYSTEM SHALL load it into a fresh guarded Ghost and animate the shared 3D bench; otherwise it SHALL keep physical upload blocked and show the refusal.
7. WHEN two behavior blocks require the same primary output, THE SYSTEM SHALL replace the conflicting behavior rather than run both on one owned part.
8. WHEN compatible behaviors are combined, THE SYSTEM SHALL run them concurrently.
9. WHEN a request is generated online, THE SYSTEM SHALL retain Ward attempt feedback and fall back to offline availability behavior when the service is unavailable.

## Hardware and persistence

10. WHEN upload is requested, THE SYSTEM SHALL use `Possession.cast` with the current exact Ward report and either a user-authorized serial link or demo chip.
11. WHEN a connected live spell changes, THE SYSTEM SHALL debounce updates, banish before blocked/stopped/removal transitions, and cast only accepted current source.
12. WHEN Keep on board is requested for a live board, THE SYSTEM SHALL persist only the current exact Ward-approved spell.
13. WHEN firmware setup is requested, THE SYSTEM SHALL detect the chip and choose the matching bundled firmware image.
14. WHEN a spell is shared, THE SYSTEM SHALL encode board, flattened spell, title, and optional pad calibration in the URL fragment with no account or backend.
15. WHEN a share opens, THE SYSTEM SHALL restore its valid board, spell, calibration, and inferred parts.

## Shared UI and accessibility

16. WHEN Studio is used with keyboard controls, THE SYSTEM SHALL provide native form controls, keyboard-operable simulated touch/button controls, keyboard-resizable splitters, and announced alerts/logs where implemented.
17. WHEN viewport width is 1100 pixels or less, THE SYSTEM SHALL switch Studio to its single-column responsive layout.
18. WHEN the Ward report is displayed, THE SYSTEM SHALL make every current check available; the shared Safety component currently omits the wire check.
19. WHEN users need speech input, THE SYSTEM SHALL expose a real speech-recognition control; this feature is not implemented.
20. WHEN the code editor has focus, THE SYSTEM SHALL permit accessible keyboard escape/navigation and expose diagnostics; current Tab handling and hidden diagnostics do not fully meet this requirement.

## Verification

21. WHEN critical Studio state, accessibility, serial ownership, sharing, or responsive behavior changes, THE SYSTEM SHALL have automated UI coverage; no Studio or shared-UI test suite currently exists.
