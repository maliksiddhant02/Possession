// Two sounds: a recorded witch's laugh when the site first opens, and a few quiet blips when you upload.

import { useState } from "react";
import { I } from "@possession/ui";

const KEY = "possession.sound";
const muted = () => localStorage.getItem(KEY) === "off";

const clip = new Audio("/intro.webm");
clip.volume = 0.7;

function hush() {
  clip.pause();
}

let heard = false;

function intro() {
  if (heard) return;
  heard = true;
  clip.currentTime = 0;
  // Browsers keep sound off until you click something, so retry on the first click.
  clip.play().then(() => sessionStorage.setItem(KEY, "played"), () => (heard = false));
}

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

// Once per visit.
if (!muted() && !sessionStorage.getItem(KEY)) {
  intro();
  // Any real gesture counts, not just a click; scrolling and hovering never do.
  const start = (e: Event) => {
    if (e.target instanceof HTMLVideoElement || sessionStorage.getItem(KEY) || !clip.paused) return;
    intro();
  };
  for (const type of ["pointerdown", "keydown", "touchend"]) window.addEventListener(type, start, { passive: true });
}
// Never talk over a film. Media events don't bubble, so catch them on the way down.
document.addEventListener("play", (e) => e.target !== clip && !(e.target as HTMLMediaElement).muted && hush(), true);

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
        if (!off) hush();
      }}
    >
      {off ? <I.musicOff size={18} /> : <I.music size={18} />}
    </button>
  );
}
