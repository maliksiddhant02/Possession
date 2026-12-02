// A short first-run guide: the page dims, the part being explained gets a ring, and a printed note
// beside it says what it's for. Steps point at elements by a `data-guide` name. Shown once per app
// (remembered in localStorage); the app's "Guide" button replays it.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import styles from "./Guide.module.css";

export type GuideStep = { target: string; title: string; body: string };

const seenKey = (id: string) => `possession.guide.${id}`;
export const guideSeen = (id: string) => !!localStorage.getItem(seenKey(id));

export function Guide({ id, steps, open, onClose }: { id: string; steps: GuideStep[]; open: boolean; onClose: () => void }) {
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const next = useRef<HTMLButtonElement>(null);
  const step = steps[i];

  useEffect(() => {
    if (open) setI(0);
  }, [open]);

  // Find the step's target, bring it on screen, and follow it if the window changes.
  useLayoutEffect(() => {
    if (!open) return;
    const el = document.querySelector<HTMLElement>(`[data-guide="${step.target}"]`);
    if (!el) return setRect(null);
    el.scrollIntoView({ block: "nearest" });
    const measure = () => setRect(el.getBoundingClientRect());
    measure();
    addEventListener("resize", measure);
    addEventListener("scroll", measure, true);
    return () => {
      removeEventListener("resize", measure);
      removeEventListener("scroll", measure, true);
    };
  }, [open, step]);

  useEffect(() => {
    if (!open) return;
    next.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && finish();
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, i]);

  if (!open) return null;

  function finish() {
    localStorage.setItem(seenKey(id), "1");
    onClose();
  }

  // The note goes beside the target where there's room, else below it, else centred.
  const narrow = innerWidth < 700;
  const W = narrow ? innerWidth - 24 : 320;
  const pad = 14;
  let pos: React.CSSProperties = { left: "50%", top: "50%", transform: "translate(-50%, -50%)" };
  // Phones: no room beside anything, so the note runs along the edge away from the target.
  if (rect && narrow) pos = rect.top + rect.height / 2 < innerHeight / 2 ? { left: 12, bottom: 12 } : { left: 12, top: 12 };
  else if (rect) {
    const x = (v: number) => Math.min(Math.max(12, v), innerWidth - W - 12);
    const top = Math.min(Math.max(12, rect.top), innerHeight - 260);
    // Something in the top bar: hang the note below it, lined up with its right edge.
    if (rect.top < 80 && rect.height < 80) pos = { left: x(rect.right - W), top: rect.bottom + pad };
    else if (rect.right + pad + W < innerWidth - 12) pos = { left: rect.right + pad, top };
    else if (rect.left - pad - W > 12) pos = { left: rect.left - pad - W, top };
    // A big area with no room beside it: sit inside its bottom-left corner.
    else pos = { left: x(rect.left + 24), bottom: Math.max(12, innerHeight - rect.bottom + 80) };
  }

  return (
    <div className={styles.layer}>
      <div
        className={styles.ring}
        style={rect ? { left: rect.left - 6, top: rect.top - 6, width: rect.width + 12, height: rect.height + 12 } : { left: "50%", top: "50%", width: 0, height: 0 }}
        aria-hidden
      />
      <div className={styles.note} style={{ ...pos, width: W }} role="dialog" aria-labelledby="guide-title" aria-describedby="guide-body" key={i}>
        <h2 id="guide-title" className={styles.title}>
          {step.title}
        </h2>
        <p id="guide-body" className={styles.body}>
          {step.body}
        </p>
        <div className={styles.actions}>
          {/* Where you are: one lens per step, the current one with the crimson eye. */}
          <span className={styles.lenses} aria-label={`Step ${i + 1} of ${steps.length}`} role="img">
            {steps.map((_, k) => (
              <span key={k} className={k === i ? styles.lensOn : k < i ? styles.lensDone : styles.lens} />
            ))}
          </span>
          {i < steps.length - 1 && (
            <button type="button" className="btn btn--ghost" onClick={finish}>
              Skip
            </button>
          )}
          {i > 0 && (
            <button type="button" className="btn" onClick={() => setI(i - 1)}>
              Back
            </button>
          )}
          <button ref={next} type="button" className="btn btn--primary" onClick={() => (i === steps.length - 1 ? finish() : setI(i + 1))}>
            {i === steps.length - 1 ? "Start" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
