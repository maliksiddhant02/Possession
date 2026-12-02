// A drag handle on a side panel's inner edge. It sits in the grid (which must be position: relative)
// rather than in the panel, so it never scrolls away. It sets `--{name}` on the grid, which the
// grid's column reads as `var(--{name}, {initial}px)`. Width is remembered; double-click resets it.

import { useEffect, useRef } from "react";
import styles from "./Splitter.module.css";

export function Splitter({ name, side, initial, min = 220, max = 560, label }: { name: string; side: "left" | "right"; initial: number; min?: number; max?: number; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const key = `possession.panel.${name}`;
  const grid = () => ref.current?.parentElement ?? null;
  const width = () => {
    const g = grid();
    const v = g && parseFloat(getComputedStyle(g).getPropertyValue(`--${name}`));
    return v || initial;
  };
  const clamp = (w: number) => Math.round(Math.min(max, Math.max(min, w)));

  const set = (w: number | null) => {
    const g = grid();
    if (!g) return;
    if (w === null) {
      g.style.removeProperty(`--${name}`);
      localStorage.removeItem(key);
    } else {
      g.style.setProperty(`--${name}`, `${clamp(w)}px`);
      localStorage.setItem(key, String(clamp(w)));
    }
    ref.current?.setAttribute("aria-valuenow", String(w === null ? initial : clamp(w)));
  };

  useEffect(() => {
    const saved = Number(localStorage.getItem(key));
    if (saved) set(saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = grid();
    if (!g) return;
    e.preventDefault();
    const r = g.getBoundingClientRect();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    document.body.classList.add(styles.dragging);
    const move = (ev: PointerEvent) => set(side === "left" ? ev.clientX - r.left : r.right - ev.clientX);
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      document.body.classList.remove(styles.dragging);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const w = width();
    const step = e.shiftKey ? 48 : 16;
    const grow = side === "left" ? "ArrowRight" : "ArrowLeft";
    const shrink = side === "left" ? "ArrowLeft" : "ArrowRight";
    if (e.key === grow) set(w + step);
    else if (e.key === shrink) set(w - step);
    else return;
    e.preventDefault();
  };

  return (
    <div
      ref={ref}
      className={styles.splitter}
      style={side === "left" ? { left: `calc(var(--${name}, ${initial}px) - 6px)` } : { right: `calc(var(--${name}, ${initial}px) - 6px)` }}
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={initial}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onDoubleClick={() => set(null)}
      title="Drag to resize. Double-click to reset."
    />
  );
}
