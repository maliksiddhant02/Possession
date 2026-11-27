# Ghost-first safety rules (do not break these)

1. Nothing may send a spell to real hardware unless it has passed `ward()` **and** a ghost-board rehearsal. This applies to the UI, the Familiar loop and `possession-mcp`'s `serial_send`.
2. Every spell carries a manifest listing its pins and their modes. Pins outside the manifest are rejected statically (by reading the code) and trapped dynamically (while it runs on the ghost board).
3. Every loop must contain `ms` or `pause`. A busy loop freezes the chip.
4. The AI never decides whether a Familiar goal was met. A deterministic goal check does.
5. Every rejection gives one sentence a human can read.
