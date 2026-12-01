// The Ouija rail. Words of the current spell sit on an arc; the planchette glides to each word as
// it's conjured, settles on YES or NO when the Ward rules, and then follows the word the chip is
// running. Its position is the information, not decoration.

import { useMemo } from "react";
import styles from "./Ouija.module.css";

export type OuijaTarget = { kind: "word"; index: number } | { kind: "yes" } | { kind: "no" } | { kind: "rest" };

export interface OuijaProps {
  words: string[];
  target: OuijaTarget;
  caption?: string;
  tone?: "ghost" | "ember" | "idle";
}

const W = 1000;
const H = 210;

export function Ouija({ words, target, caption, tone = "idle" }: OuijaProps) {
  const shown = words.slice(0, 11);
  const pts = useMemo(() => {
    const n = Math.max(shown.length, 1);
    return shown.map((_, i) => {
      const t = n === 1 ? 0.5 : i / (n - 1);
      const a = Math.PI * (0.8 - t * 0.6);
      return { x: W / 2 + Math.cos(a) * 430, y: 200 - Math.sin(a) * 140 };
    });
  }, [shown]);

  let px = W / 2;
  let py = 150;
  if (target.kind === "word" && pts[target.index % Math.max(pts.length, 1)]) {
    const p = pts[target.index % pts.length];
    px = p.x;
    py = p.y + 34;
  } else if (target.kind === "yes") {
    px = 62;
    py = 62;
  } else if (target.kind === "no") {
    px = W - 62;
    py = 62;
  }

  return (
    <div className={`${styles.ouija} ${styles[tone]}`} aria-label={caption ?? "Ouija rail"}>
      <svg viewBox={`0 0 ${W} ${H}`} className={styles.svg} role="img" aria-hidden>
        <path d={`M 90 ${H - 4} A 410 160 0 0 1 ${W - 90} ${H - 4}`} className={styles.arc} />
        <text x={62} y={40} className={`${styles.corner} ${target.kind === "yes" ? styles.cornerOn : ""}`} textAnchor="middle">
          YES
        </text>
        <text x={W - 62} y={40} className={`${styles.corner} ${styles.no} ${target.kind === "no" ? styles.cornerOn : ""}`} textAnchor="middle">
          NO
        </text>
        {shown.map((w, i) => (
          <text
            key={`${w}-${i}`}
            x={pts[i].x}
            y={pts[i].y}
            className={`${styles.word} ${target.kind === "word" && target.index % pts.length === i ? styles.wordOn : ""}`}
            textAnchor="middle"
          >
            {w}
          </text>
        ))}
      </svg>
      <div className={styles.planchette} style={{ left: `${(px / W) * 100}%`, top: `${(py / H) * 100}%` }}>
        <svg viewBox="0 0 60 70" width="46" height="54" aria-hidden>
          <path d="M30 3 C47 3 57 22 55 40 C53 56 42 67 30 67 C18 67 7 56 5 40 C3 22 13 3 30 3 Z" className={styles.heart} />
          <circle cx="30" cy="27" r="9.5" className={styles.lens} />
          <circle cx="30" cy="27" r="9.5" className={styles.lensRim} />
        </svg>
      </div>
      {caption && <div className={styles.caption}>{caption}</div>}
    </div>
  );
}
