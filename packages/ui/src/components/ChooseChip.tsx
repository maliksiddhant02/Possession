// "My board" or "Demo chip": asked before anything is sent to a chip, in Studio and in Summon.

import { useEffect, useRef } from "react";
import { SerialLink, type BoardSpec } from "@possession/core";
import styles from "./ChooseChip.module.css";

interface Props {
  open: boolean;
  onClose: () => void;
  onChoose: (which: "real" | "demo") => void;
  title: string;
  board: BoardSpec;
  /** What each choice does here, in a sentence. */
  real: string;
  demo: string;
}

export function ChooseChip({ open, onClose, onChoose, title, board, real, demo }: Props) {
  const dlg = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dlg.current;
    if (open && !d?.open) d?.showModal();
    if (!open && d?.open) d.close();
  }, [open]);
  const why = board.firmware.status !== "possessable" ? `You've picked the ${board.name} in the menu at the top. Only ESP32 boards can run your code for real.` : !SerialLink.supported() ? "Needs Chrome or Edge on a computer." : undefined;
  const pick = (which: "real" | "demo") => {
    onClose();
    onChoose(which);
  };
  return (
    <dialog ref={dlg} className={styles.dialog} onClose={onClose} aria-labelledby="choose-chip">
      <h2 id="choose-chip">{title}</h2>
      <button type="button" disabled={!!why} onClick={() => pick("real")}>
        <strong>My board</strong>
        {why ?? real}
      </button>
      <button type="button" onClick={() => pick("demo")}>
        <strong>Demo chip</strong>
        {demo}
      </button>
      <button type="button" className="btn" onClick={onClose}>
        Cancel
      </button>
    </dialog>
  );
}
