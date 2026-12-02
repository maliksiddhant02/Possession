// "Set up board": install Possession's firmware from the browser, once per board.

import { useEffect, useRef, useState } from "react";
import { BOARDS, Possession, SerialLink, type BoardId } from "@possession/core";
import { installFirmware, NeedsBootMode, type FlashProgress } from "./flasher.ts";
import styles from "./SetupBoard.module.css";

const STAGE: Record<FlashProgress["stage"], string> = {
  choose: "Pick your board in the box that opens…",
  connecting: "Connecting to the chip…",
  writing: "Installing",
  restarting: "Restarting the board…",
  done: "Done",
};

export function SetupBoard({ open, reason, board, onClose, onInstalled }: { open: boolean; reason?: string; board: BoardId; onClose: () => void; onInstalled: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [progress, setProgress] = useState<FlashProgress | null>(null);
  const [error, setError] = useState<string>();
  const [bootHelp, setBootHelp] = useState(false);
  const [chip, setChip] = useState<string>();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const [rescue, setRescue] = useState<"idle" | "working" | "ok" | "failed">("idle");
  const busy = (!!progress && progress.stage !== "done") || rescue === "working";

  // A board whose saved program keeps it from answering: reset it, skip the program, delete it.
  const doRescue = async () => {
    setRescue("working");
    setError(undefined);
    const link = new SerialLink();
    try {
      await link.connect({ handshake: false });
      setRescue((await new Possession(link, BOARDS[board]).rescue()) ? "ok" : "failed");
    } catch (e) {
      setRescue("failed");
      setError((e as Error).message || "No board picked.");
    } finally {
      await link.disconnect().catch(() => undefined);
    }
  };

  const install = async () => {
    setError(undefined);
    setChip(undefined);
    try {
      const c = await installFirmware(setProgress);
      setChip(c);
      setBootHelp(false);
      onInstalled();
    } catch (e) {
      setProgress(null);
      if (e instanceof NeedsBootMode) setBootHelp(true);
      else setError((e as Error).message || "No board picked.");
    }
  };

  return (
    <dialog ref={ref} className={styles.dialog} onClose={onClose} aria-labelledby="setup-title">
      <h2 id="setup-title">Set up your board</h2>
      {reason && <p className={styles.reason}>{reason}</p>}
      <p>Your board needs Possession's firmware once. It takes about half a minute and works with ESP32 and ESP32-S3 boards in Chrome or Edge.</p>
      <ol className={styles.steps}>
        <li>Plug the board in with a USB cable that carries data.</li>
        <li>Click Install and pick your board.</li>
        <li>When it says Done, close this and click Upload to board.</li>
      </ol>

      {bootHelp && (
        <div className={styles.help}>
          <strong>One-time step:</strong> hold the <b>BOOT</b> button, tap <b>RST</b> (or unplug and replug the cable while holding BOOT), let go, then click Install again.
        </div>
      )}
      {error && <div className={styles.error}>{error}</div>}

      {progress && (
        <div className={styles.progress} aria-live="polite">
          <div className={styles.bar}>
            <span style={{ width: `${progress.stage === "writing" ? (progress.percent ?? 0) : progress.stage === "done" || progress.stage === "restarting" ? 100 : 4}%` }} />
          </div>
          <span>
            {STAGE[progress.stage]}
            {progress.stage === "writing" ? ` ${progress.percent ?? 0}%` : ""}
            {progress.chip && progress.stage !== "done" ? ` · ${progress.chip}` : ""}
          </span>
        </div>
      )}
      {chip && progress?.stage === "done" && <p className={styles.done}>Installed on {chip}. Close this and click Upload to board.</p>}
      {rescue === "ok" && <p className={styles.done}>Rescued: the saved program was removed and the board answers again.</p>}
      {rescue === "failed" && !error && <div className={styles.error}>The board still didn't answer. Try installing the firmware again.</div>}

      <div className={styles.actions}>
        <button type="button" className="btn btn--ghost" onClick={() => void doRescue()} disabled={busy} title="For a board that has Possession's firmware but stopped answering">
          {rescue === "working" ? "Rescuing…" : "Rescue a stuck board"}
        </button>
        <span style={{ flex: 1 }} />
        <button type="button" className="btn" onClick={onClose} disabled={busy}>
          {progress?.stage === "done" ? "Close" : "Cancel"}
        </button>
        <button type="button" className="btn btn--primary" onClick={() => void install()} disabled={busy}>
          {busy ? "Installing…" : progress?.stage === "done" ? "Install again" : "Install firmware"}
        </button>
      </div>
    </dialog>
  );
}
