// The floating toolbar under the 3D view: camera buttons, and press-and-hold buttons that act on
// the simulated parts (hand over the pad, the push button).

import type { ReactNode } from "react";
import type { BenchApi } from "../bench/Bench.tsx";
import { I } from "./Icons.tsx";
import styles from "./Toolbar.module.css";

export function Toolbar({ api, children }: { api?: BenchApi | null; children?: ReactNode }) {
  return (
    <div className={styles.bar} role="toolbar" aria-label="View">
      <ToolButton label="Reset view" onClick={() => api?.reset()} icon={<I.reset size={18} />} iconOnly />
      <ToolButton label="Top view" onClick={() => api?.top()} icon={<I.top size={18} />} iconOnly />
      <ToolButton label="Zoom in" onClick={() => api?.zoom(0.75)} icon={<I.plus size={18} />} iconOnly />
      <ToolButton label="Zoom out" onClick={() => api?.zoom(1.33)} icon={<I.minus size={18} />} iconOnly />
      {children && <span className={styles.sep} />}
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
