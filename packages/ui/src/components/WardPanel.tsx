import { capVerb, type Cap, type Manifest, type WardCheck, type WardReport } from "@possession/core";
import styles from "./WardPanel.module.css";

export interface WardPanelProps {
  report?: WardReport;
  /** How many checks to reveal (they tick in one by one after a conjuring). */
  revealed?: number;
  granted?: Manifest;
  onToggle?: (pin: number, cap: Cap, on: boolean) => void;
  partName?: (pin: number) => string | undefined;
}

const ORDER = ["words", "caps", "pins", "stack", "loops", "rehearsal"] as const;

function Mark({ c, pending }: { c?: WardCheck; pending: boolean }) {
  if (pending || !c) return <span className={`${styles.mark} ${styles.pending}`} aria-label="pending" />;
  if (!c.ok) return <span className={`${styles.mark} ${styles.fail}`} aria-label="refused">✕</span>;
  return <span className={`${styles.mark} ${c.warn ? styles.warn : styles.pass}`} aria-label={c.warn ? "passed with a note" : "passed"}>{c.warn ? "!" : "✓"}</span>;
}

export function WardPanel({ report, revealed = 6, granted, onToggle, partName }: WardPanelProps) {
  const byId = new Map(report?.checks.map((c) => [c.id, c]));
  const verdict = !report ? "waiting" : report.ok ? "pass" : "fail";
  return (
    <section className={styles.ward} aria-label="The Ward">
      <header className={styles.head}>
        <div>
          <div className="label">02 · The Ward</div>
          <div className={styles.title}>Nothing touches silicon until it passes</div>
        </div>
        <div className={`${styles.verdict} ${styles[verdict]}`}>{verdict === "waiting" ? "—" : verdict === "pass" ? "YES" : "NO"}</div>
      </header>
      <ol className={styles.list}>
        {ORDER.map((id, i) => {
          const c = byId.get(id);
          const pending = i >= revealed || !c;
          const skipped = !c && !!report;
          return (
            <li key={id} className={`${styles.row} ${skipped ? styles.skipped : ""}`}>
              <Mark c={c} pending={pending && !skipped} />
              <div className={styles.body}>
                <div className={styles.label}>{c?.label ?? LABELS[id]}</div>
                {!pending && c && <div className={`${styles.detail} ${c.ok ? "" : styles.detailFail}`}>{c.detail}</div>}
                {!pending && c && !c.ok && c.items && c.items.length > 1 && (
                  <ul className={styles.items}>
                    {c.items.slice(1, 4).map((it, k) => (
                      <li key={k}>{it}</li>
                    ))}
                  </ul>
                )}
                {skipped && <div className={styles.detail}>skipped: an earlier check refused it</div>}
              </div>
            </li>
          );
        })}
      </ol>
      {report && report.requested.length > 0 && (
        <div className={styles.perms}>
          <div className="label">Permissions this spell asks for</div>
          <div className={styles.chips}>
            {report.requested.flatMap((r) =>
              r.caps.map((cap) => {
                const on = (granted?.[r.pin] ?? report.manifest[r.pin] ?? []).includes(cap);
                return (
                  <button
                    key={`${r.pin}-${cap}`}
                    type="button"
                    className={`${styles.chip} ${on ? styles.chipOn : styles.chipOff}`}
                    aria-pressed={on}
                    onClick={() => onToggle?.(r.pin, cap, !on)}
                    title={on ? "Granted. Click to revoke and watch the Ward refuse." : "Not granted. Click to grant."}
                  >
                    <span className={styles.chipDot} />
                    <span className={styles.chipPart}>{partName?.(r.pin) ?? r.part ?? r.name}</span>
                    <span className={styles.chipPin}>{r.name}</span>
                    <span className={styles.chipCap}>{capVerb(cap).replace(/ (on|from)$/, "")}</span>
                  </button>
                );
              }),
            )}
          </div>
        </div>
      )}
    </section>
  );
}

const LABELS: Record<(typeof ORDER)[number], string> = {
  words: "Every word is known",
  caps: "Pins can do what's asked",
  pins: "Only granted pins",
  stack: "Stack effects add up",
  loops: "Every loop rests",
  rehearsal: "Ghost rehearsal",
};
