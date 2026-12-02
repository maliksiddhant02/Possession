// One clear answer, "Safe to run" or "Blocked", with the reason. The six checks are there for
// anyone who opens the details.

import type { WardReport } from "@possession/core";
import { I } from "./Icons.tsx";
import styles from "./Safety.module.css";

const PLAIN: Record<string, string> = {
  words: "Only uses commands it knows",
  caps: "Each pin can do what's asked",
  pins: "Only touches parts on your board",
  stack: "The code adds up",
  loops: "Never freezes the board",
  rehearsal: "Ran fine on the practice board",
};

export function Safety({ report, compact, reason }: { report?: WardReport; compact?: boolean; reason?: string }) {
  if (!report) return null;
  const fail = report.firstFailure;
  return (
    <div className={`${styles.card} ${report.ok ? styles.ok : styles.bad}`}>
      <div className={styles.head}>
        <span className={styles.icon}>{report.ok ? <I.check size={18} /> : <I.cross size={18} />}</span>
        <div>
          <div className={styles.title}>{report.ok ? "Safe to run" : "Blocked"}</div>
          <div className={styles.reason}>{report.ok ? "Checked before it reaches your board." : (reason ?? fail?.detail)}</div>
        </div>
      </div>
      {!compact && (
        <details className={styles.details}>
          <summary>What was checked</summary>
          <ul>
            {(["words", "caps", "pins", "stack", "loops", "rehearsal"] as const).map((id) => {
              const c = report.checks.find((x) => x.id === id);
              return (
                <li key={id} className={!c ? styles.skip : c.ok ? styles.pass : styles.no}>
                  <span>{!c ? <I.minus size={14} /> : c.ok ? <I.check size={14} /> : <I.cross size={14} />}</span>
                  {PLAIN[id]}
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </div>
  );
}
