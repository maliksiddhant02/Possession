// A simulated chip for people without a board (judges, mostly). Upload sends it exactly the lines a
// real ESP32 gets, one at a time, and it answers the way the firmware does: "ok", and "possessed"
// once it has learned the prelude. It doesn't run them; the 3D board shows what they do.

import { PRELUDE_MARK, type LineSender, type LinkEntry } from "@possession/core";

export function demoChip(log: (e: LinkEntry) => void): LineSender {
  let knows = false;
  log({ dir: "sys", text: "Demo chip: simulated, no board connected. It gets the same lines a real board would.", t: Date.now() });
  return {
    async send(line) {
      log({ dir: "tx", text: line, t: Date.now() });
      // About as quick as a real S3 over USB, so the upload reads at the same pace.
      await new Promise((r) => setTimeout(r, 8 + Math.random() * 14));
      if (line.includes(`: ${PRELUDE_MARK}`)) knows = true;
      if (line === PRELUDE_MARK && !knows) {
        log({ dir: "rx", text: `${PRELUDE_MARK} ERROR: not found`, t: Date.now() });
        return { ok: false, out: `${PRELUDE_MARK} ERROR: not found`, error: "not found" };
      }
      const out = line === PRELUDE_MARK ? "possessed" : "";
      log({ dir: "rx", text: `${out} ok`.trim(), t: Date.now() });
      return { ok: true, out };
    },
  };
}
