// The safety check's answer, "Safe to run" or "Blocked", and what that means. The seven checks are
// there for anyone who wants to see them.

import type { WardReport } from "@possession/core";
import styles from "./Safety.module.css";

const PLAIN: Record<string, string> = {
  words: "Only uses commands the chip knows",
  caps: "Only asks pins to do what they can",
  pins: "Only uses parts you've added",
  stack: "No missing or leftover numbers",
  loops: "Won't get stuck and freeze the chip",
  rehearsal: "Ran on the practice board with no errors",
};

export function Safety({ report, compact, reason }: { report?: WardReport; compact?: boolean; reason?: string }) {
  if (!report) return null;
  const verdict = <span className={styles.title}>{report.ok ? "Safe to run" : "Blocked"}</span>;
  const about = <span className={styles.about}>{report.ok ? "Your code passed the safety check, so it can go to a chip." : "Your code didn't pass the safety check, so it won't be sent to a chip."}</span>;
  return (
    <div className={`${styles.safety} ${report.ok ? styles.ok : styles.blocked}`}>
      {compact ? (
        <>
          {verdict}
          {about}
        </>
      ) : (
        <details>
          <summary>
            {verdict}
            <span className={styles.why}>See checks</span>
            {about}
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
