// Shared chrome: top bar, board selector, output log, sparkline.

import { useEffect, useRef, type ReactNode } from "react";
import { BOARD_ORDER, BOARDS, type BoardId } from "@possession/core";
import styles from "./Chrome.module.css";

/** The planchette, point up, with its lens cut out. */
export function Mark({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden>
      <path
        fillRule="evenodd"
        fill="var(--ink)"
        d="M16 2.5c5.2 6.2 12.5 12.6 12.5 19.2A7.8 7.8 0 0 1 16 27.9a7.8 7.8 0 0 1-12.5-6.2C3.5 15.1 10.8 8.7 16 2.5Zm0 11a4.3 4.3 0 1 0 0 8.6 4.3 4.3 0 0 0 0-8.6Z"
      />
    </svg>
  );
}

export function Logo({ href = "#/" }: { href?: string }) {
  return (
    <a
      href={href}
      className={styles.logo}
      aria-label="Possession home"
      onClick={(e) => {
        // Already home: a same-page link does nothing, so scroll to the top instead.
        const u = new URL(href, location.href);
        if (u.origin + u.pathname === location.origin + location.pathname && (u.hash || "#/") === (location.hash || "#/")) {
          e.preventDefault();
          scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        }
      }}
    >
      <Mark size={28} />
      <span className={styles.word}>Possession</span>
    </a>
  );
}

export interface AppLink {
  href: string;
  label: string;
  /** What this app does, in a few words, shown under its name. */
  about?: string;
  active?: boolean;
}

/** `home` is where the wordmark goes: the landing page. Apps hosted apart from it pass its full URL. */
export function TopBar({ apps, left, right, home }: { apps?: AppLink[]; left?: ReactNode; right?: ReactNode; home?: string }) {
  return (
    <header className={styles.topbar}>
      <Logo href={home} />
      {apps && (
        <nav className={styles.apps} aria-label="Apps">
          {apps.map((a) => (
            <a key={a.label} href={a.href} className={a.active ? styles.appOn : styles.app} aria-current={a.active ? "page" : undefined} title={a.about}>
              <span>{a.label}</span>
            </a>
          ))}
        </nav>
      )}
      {left}
      {right && <div className={styles.right}>{right}</div>}
    </header>
  );
}

export function BoardSelect({ value, onChange }: { value: BoardId; onChange: (id: BoardId) => void }) {
  return (
    <label className={styles.boardSelect}>
      <span className="visually-hidden">Board</span>
      <select className="select" value={value} onChange={(e) => onChange(e.target.value as BoardId)}>
        {([["Runs on the real chip", true], ["3D board only", false]] as const).map(([label, real]) => (
          <optgroup key={label} label={label}>
            {BOARD_ORDER.filter((id) => (BOARDS[id].firmware.status === "possessable") === real).map((id) => (
              <option key={id} value={id}>
                {BOARDS[id].name}
              </option>
            ))}
          </optgroup>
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
  // Follow new lines only while you're at the bottom, so you can scroll up and read.
  const follow = useRef(true);
  useEffect(() => {
    const el = ref.current;
    if (el && follow.current) el.scrollTop = el.scrollHeight;
  }, [lines]);
  return (
    <div
      ref={ref}
      className={styles.console}
      role="log"
      aria-live="polite"
      onScroll={(e) => {
        const el = e.currentTarget;
        follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 8;
      }}
    >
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
