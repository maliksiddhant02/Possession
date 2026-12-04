// One sound: a few quiet blips when you upload.

import { useState } from "react";
import { I } from "@possession/ui";

const KEY = "possession.sound";
const muted = () => localStorage.getItem(KEY) === "off";

/** Upload: three soft, short notes, nothing to distract from the work. */
export function laugh() {
  if (muted()) return;
  const ctx = new AudioContext();
  [0, 0.09, 0.18].forEach((at, i) => {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = [880, 1175, 1568][i];
    const t0 = ctx.currentTime + at;
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(0.04, t0 + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.25);
    osc.connect(env).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 0.3);
  });
  setTimeout(() => void ctx.close(), 800);
}

export function SoundButton() {
  const [off, setOff] = useState(muted);
  const label = off ? "Turn sound on" : "Turn sound off";
  return (
    <button
      type="button"
      className="btn btn--icon"
      title={label}
      aria-label={label}
      onClick={() => {
        localStorage.setItem(KEY, off ? "on" : "off");
        setOff(!off);
      }}
    >
      {off ? <I.musicOff size={18} /> : <I.music size={18} />}
    </button>
  );
}
