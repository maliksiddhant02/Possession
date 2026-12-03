// The floating toolbar under the 3D view: camera buttons, and press-and-hold buttons that act on
// the simulated parts (hand over the pad, the push button).

import { Children, useState, type ReactNode } from "react";
import type { BenchApi } from "../bench/Bench.tsx";
import type { GhostRunner } from "../hooks/runner.ts";
import { I } from "./Icons.tsx";
import styles from "./Toolbar.module.css";

export function Toolbar({ api, children }: { api?: BenchApi | null; children?: ReactNode }) {
  return (
    <div className={styles.bar} role="toolbar" aria-label="View">
      <ToolButton label="Reset view" onClick={() => api?.reset()} icon={<I.reset size={18} />} iconOnly />
      <ToolButton label="Top view" onClick={() => api?.top()} icon={<I.top size={18} />} iconOnly />
      <ToolButton label="Zoom in" onClick={() => api?.zoom(0.75)} icon={<I.plus size={18} />} iconOnly />
      <ToolButton label="Zoom out" onClick={() => api?.zoom(1.33)} icon={<I.minus size={18} />} iconOnly />
      {Children.toArray(children).length > 0 && <span className={styles.sep} />}
      {children}
    </div>
  );
}

export function ToolButton({ label, icon, onClick, iconOnly }: { label: string; icon: ReactNode; onClick: () => void; iconOnly?: boolean }) {
  return (
    <button type="button" className={styles.btn} onClick={onClick} title={label} aria-label={label}>
      {icon}
      {!iconOnly && <span>{label}</span>}
    </button>
  );
}

/** What to do to set off a program that waits for you, or undefined if it doesn't wait. */
export const tryHint = (pad: boolean, button: boolean) => (pad ? "Move your cursor to the touch pad" : button ? "Hold “Press button” below" : undefined);

/** Your hand on the 3D board, for the inputs the program reads. Pass the button's pin. */
export function TryButtons({ runner, pad, button }: { runner: GhostRunner; pad: boolean; button?: number }) {
  const [down, setDown] = useState<"pad" | "button" | null>(null);
  return (
    <>
      {pad && (
        <HoldButton
          label="Hold hand over pad"
          icon={<I.hand size={18} />}
          active={down === "pad"}
          onHold={(d) => {
            runner.setHand(d ? 1 : 0);
            setDown(d ? "pad" : null);
          }}
        />
      )}
      {button !== undefined && (
        <HoldButton
          label="Press button"
          icon={<I.press size={18} />}
          active={down === "button"}
          onHold={(d) => {
            runner.source.setHeld(button, d);
            setDown(d ? "button" : null);
          }}
        />
      )}
    </>
  );
}

/** A button that acts while held: pointer or keyboard (Space/Enter). */
export function HoldButton({ label, icon, onHold, active }: { label: string; icon: ReactNode; onHold: (down: boolean) => void; active?: boolean }) {
  return (
    <button
      type="button"
      className={`${styles.btn} ${styles.hold} ${active ? styles.on : ""}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        onHold(true);
      }}
      onPointerUp={() => onHold(false)}
      onPointerCancel={() => onHold(false)}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) onHold(true);
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") onHold(false);
      }}
      title={`${label} (hold)`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
