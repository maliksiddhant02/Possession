// Shared chrome: top bar, board picker, console, marquee, sparkline, icons.

import { useEffect, useRef, type ReactNode } from "react";
import { BOARD_ORDER, BOARDS, type BoardId, type LinkEntry } from "@possession/core";
import styles from "./Chrome.module.css";

export function Wordmark({ sub }: { sub?: string }) {
  return (
    <a href="#/" className={styles.wordmark} aria-label="Possession, home">
      <svg viewBox="0 0 24 28" width="18" height="21" aria-hidden className={styles.glyph}>
        <path d="M12 1.5 C19 1.5 22.5 8 22 15 C21.5 22 17 26.5 12 26.5 C7 26.5 2.5 22 2 15 C1.5 8 5 1.5 12 1.5 Z" />
        <circle cx="12" cy="11" r="3.6" />
      </svg>
      <span>Possession</span>
      {sub && <span className={styles.sub}>{sub}</span>}
    </a>
  );
}

export function TopBar({ sub, links, right }: { sub?: string; links?: { href: string; label: string; active?: boolean }[]; right?: ReactNode }) {
  return (
    <header className={styles.topbar}>
      <Wordmark sub={sub} />
      {links && (
        <nav className={styles.nav} aria-label="Main">
          {links.map((l) => (
            <a key={l.href} href={l.href} className={l.active ? styles.navOn : undefined} aria-current={l.active ? "page" : undefined}>
              {l.label}
            </a>
          ))}
        </nav>
      )}
      <div className={styles.right}>{right}</div>
    </header>
  );
}

export function BoardPicker({ value, onChange }: { value: BoardId; onChange: (id: BoardId) => void }) {
  return (
    <div className={styles.boards} role="radiogroup" aria-label="Board">
      {BOARD_ORDER.map((id) => {
        const b = BOARDS[id];
        const on = id === value;
        return (
          <button key={id} type="button" role="radio" aria-checked={on} className={`${styles.board} ${on ? styles.boardOn : ""}`} onClick={() => onChange(id)} title={`${b.name}: ${b.firmware.status === "possessable" ? "rehearse and possess" : "ghost only for now"}`}>
            <span className={`${styles.dot} ${b.firmware.status === "possessable" ? styles.dotReal : ""}`} />
            {b.short}
          </button>
        );
      })}
    </div>
  );
}

export interface ConsoleLine {
  kind: "out" | "err" | "sys" | "tx" | "rx";
  text: string;
}

export function Console({ lines, empty = "Nothing yet." }: { lines: ConsoleLine[]; empty?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);
  return (
    <div ref={ref} className={styles.console} role="log" aria-live="polite">
      {lines.length === 0 && <div className={styles.empty}>{empty}</div>}
      {lines.map((l, i) => (
        <div key={i} className={`${styles.line} ${styles[l.kind]}`}>
          <span className={styles.prefix}>{l.kind === "tx" ? "→" : l.kind === "rx" ? "←" : l.kind === "err" ? "✕" : l.kind === "sys" ? "·" : " "}</span>
          <span>{l.text}</span>
        </div>
      ))}
    </div>
  );
}

export function linkToConsole(e: LinkEntry): ConsoleLine {
  return { kind: e.dir, text: e.text };
}

export function Marquee({ items }: { items: string[] }) {
  const row = items.join("  ✦  ") + "  ✦  ";
  return (
    <div className={styles.marquee} aria-hidden>
      <div className={styles.marqueeTrack}>
        <span>{row}</span>
        <span>{row}</span>
      </div>
    </div>
  );
}

export function Sparkline({ series, height = 44, max, colors }: { series: number[][]; height?: number; max?: number[]; colors: string[] }) {
  const w = 260;
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className={styles.spark} preserveAspectRatio="none" aria-hidden>
      {series.map((s, k) => {
        const m = max?.[k] ?? Math.max(1, ...s);
        const d = s.map((v, i) => `${i ? "L" : "M"}${((i / Math.max(1, s.length - 1)) * w).toFixed(1)},${(height - 3 - (v / m) * (height - 6)).toFixed(1)}`).join(" ");
        return <path key={k} d={d} fill="none" stroke={colors[k]} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />;
      })}
    </svg>
  );
}

export const Icon = {
  mic: (p: { on?: boolean }) => (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.7">
      <rect x="9" y="3" width="6" height="11" rx="3" fill={p.on ? "currentColor" : "none"} />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  ),
  plug: () => (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M9 2v5M15 2v5M6 7h12v4a6 6 0 0 1-12 0zM12 17v5" />
    </svg>
  ),
  share: () => (
    <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 3v12M7 8l5-5 5 5" />
    </svg>
  ),
  book: () => (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z" />
    </svg>
  ),
  sound: (p: { on?: boolean }) => (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M4 9v6h4l5 4V5L8 9z" />
      {p.on ? <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" /> : <path d="M17 9l5 6M22 9l-5 6" />}
    </svg>
  ),
};
