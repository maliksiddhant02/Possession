// One clear answer, "Safe to run" or "Blocked", with the reason. The six checks are there for
// anyone who asks why.

import type { WardReport } from "@possession/core";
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
  const verdict = <span className={styles.title}>{report.ok ? "Safe to run" : "Blocked"}</span>;
  return (
    <div className={`${styles.safety} ${report.ok ? styles.ok : styles.blocked}`}>
      {compact ? (
        verdict
      ) : (
        <details>
          <summary>
            {verdict}
            <span className={styles.why}>Why?</span>
          </summary>
          <ul>
            {(["words", "caps", "pins", "stack", "loops", "rehearsal"] as const).map((id) => {
              const c = report.checks.find((x) => x.id === id);
              return (
                <li key={id} className={!c ? styles.skip : c.ok ? undefined : styles.no}>
                  {PLAIN[id]}
                  {!c ? " (not checked)" : c.ok ? "" : " (failed)"}
                </li>
              );
            })}
          </ul>
        </details>
      )}
      {!report.ok && <p className={styles.reason}>{reason ?? report.firstFailure?.detail}</p>}
    </div>
  );
}
