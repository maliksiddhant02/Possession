// Shared chrome: top bar, board selector, output log, sparkline.

import { useEffect, useRef, type ReactNode } from "react";
import { BOARD_ORDER, BOARDS, type BoardId } from "@possession/core";
import styles from "./Chrome.module.css";

export function Logo({ href = "#/" }: { href?: string }) {
  return (
    <a href={href} className={styles.logo} aria-label="Possession home">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden>
        <rect width="24" height="24" rx="6" fill="#101418" />
        <circle cx="12" cy="11" r="4" fill="#116dff" />
        <path d="M7 19c1.5-2 3-3 5-3s3.5 1 5 3" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      </svg>
      Possession
    </a>
  );
}

export interface AppLink {
  href: string;
  label: string;
  active?: boolean;
}

export function TopBar({ apps, left, right }: { apps?: AppLink[]; left?: ReactNode; right?: ReactNode }) {
  return (
    <header className={styles.topbar}>
      <Logo />
      {apps && (
        <nav className={styles.apps} aria-label="Apps">
          {apps.map((a) => (
            <a key={a.label} href={a.href} className={a.active ? styles.appOn : styles.app} aria-current={a.active ? "page" : undefined}>
              {a.label}
            </a>
          ))}
        </nav>
      )}
      {left}
      <div className={styles.right}>{right}</div>
    </header>
  );
}

export function BoardSelect({ value, onChange }: { value: BoardId; onChange: (id: BoardId) => void }) {
  return (
    <label className={styles.boardSelect}>
      <span className="visually-hidden">Board</span>
      <select className="select" value={value} onChange={(e) => onChange(e.target.value as BoardId)}>
        {BOARD_ORDER.map((id) => (
          <option key={id} value={id}>
            {BOARDS[id].name}
          </option>
        ))}
      </select>
    </label>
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
          {l.kind === "tx" ? "→ " : l.kind === "rx" ? "← " : ""}
          {l.text}
        </div>
      ))}
    </div>
  );
}

export function Sparkline({ series, height = 48, max, colors }: { series: number[][]; height?: number; max?: number[]; colors: string[] }) {
  const w = 260;
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className={styles.spark} style={{ height }} preserveAspectRatio="none" aria-hidden>
      {series.map((s, k) => {
        const m = max?.[k] ?? Math.max(1, ...s);
        const d = s.map((v, i) => `${i ? "L" : "M"}${((i / Math.max(1, s.length - 1)) * w).toFixed(1)},${(height - 3 - (v / m) * (height - 6)).toFixed(1)}`).join(" ");
        return <path key={k} d={d} fill="none" stroke={colors[k]} strokeWidth={2} vectorEffect="non-scaling-stroke" />;
      })}
    </svg>
  );
}
