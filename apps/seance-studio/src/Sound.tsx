// Two short sounds: a few bars of haunted waltz when the site first opens, and a witch's laugh when
// you upload. Both are played from notes by the browser, so there is no file to download or license.

import { useState } from "react";
import { I } from "@possession/ui";

const KEY = "possession.sound";
const muted = () => localStorage.getItem(KEY) === "off";

const ctx = new AudioContext();
let out: GainNode | undefined;

/** A big empty room: two seconds of fading noise. */
const room = ctx.createBuffer(2, 2 * ctx.sampleRate, ctx.sampleRate);
for (let c = 0; c < 2; c++) {
  const d = room.getChannelData(c);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
}

function hush() {
  out?.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
}

/** Cut off whatever is playing, and give the next sound a fresh way out. */
function stage() {
  hush();
  out = ctx.createGain();
  const echo = ctx.createConvolver();
  const wet = ctx.createGain();
  echo.buffer = room;
  wet.gain.value = 0.5;
  out.connect(ctx.destination);
  out.connect(echo).connect(wet).connect(ctx.destination);
  return out;
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

const BAR = 1.5; // seconds
/** One bar each: the chord (MIDI notes, bass first) and six half-beats of music box (0 rests). */
const WALTZ: [chord: number[], box: number[]][] = [
  [[50, 57, 62, 65], [74, 0, 77, 0, 81, 0]],
  [[43, 58, 62, 67], [82, 0, 79, 0, 78, 79]],
  [[45, 57, 61, 67], [81, 0, 76, 0, 73, 0]],
  [[38, 57, 62, 65], [74, 0, 0, 0, 0, 0]],
];

function intro() {
  const to = stage();
  const note = (type: OscillatorType, freq: number, at: number, len: number, peak: number, attack = 0.005) => {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(peak, at + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, at + len);
    osc.connect(env).connect(to);
    osc.start(at);
    osc.stop(at + len);
  };
  WALTZ.forEach(([[bass, ...chord], box], bar) => {
    const at = ctx.currentTime + 0.1 + bar * BAR;
    note("triangle", hz(bass), at, 1.4, 0.16);
    for (const n of chord) {
      note("triangle", hz(n), at, BAR + 0.5, 0.03, 0.4);
      if (bar < WALTZ.length - 1) for (const beat of [1, 2]) note("triangle", hz(n), at + (beat * BAR) / 3, 0.3, 0.035);
    }
    box.forEach((n, i) => {
      if (!n) return;
      note("sine", hz(n), at + (i * BAR) / 6, 1.6, 0.12);
      note("sine", hz(n) * 4, at + (i * BAR) / 6, 0.3, 0.025);
    });
  });
}

/** "Eeeh-heh-heh-heh": a buzzing voice, shaped by three mouth resonances, falling as it runs out of breath. */
export function laugh() {
  if (muted()) return;
  const to = stage();
  const voice = ctx.createOscillator();
  const breath = ctx.createGain();
  voice.type = "sawtooth";
  breath.gain.value = 0;
  voice.connect(breath);
  for (const [freq, level] of [[700, 1], [1900, 0.8], [3000, 0.5]]) {
    const mouth = ctx.createBiquadFilter();
    const g = ctx.createGain();
    mouth.type = "bandpass";
    mouth.frequency.value = freq;
    mouth.Q.value = 6;
    g.gain.value = level;
    breath.connect(mouth).connect(g).connect(to);
  }
  let at = ctx.currentTime + 0.02;
  voice.start(at);
  for (let i = 0; i < 9; i++) {
    const len = i ? 0.13 : 0.38;
    const top = 660 - i * 32;
    voice.frequency.setValueAtTime(i ? top : 380, at);
    voice.frequency.exponentialRampToValueAtTime(i ? top * 0.75 : 700, at + len);
    breath.gain.setValueAtTime(0.0001, at);
    breath.gain.exponentialRampToValueAtTime(0.9 - i * 0.07, at + 0.02);
    breath.gain.exponentialRampToValueAtTime(0.0001, at + len);
    at += len + 0.025;
  }
  voice.stop(at);
}

// Once per visit. Browsers keep sound off until you click something; until then the clock is stopped
// and the intro waits at its first note.
if (!muted() && !sessionStorage.getItem(KEY)) intro();
const played = () => ctx.state === "running" && sessionStorage.setItem(KEY, "played");
ctx.addEventListener("statechange", played);
window.addEventListener("click", (e) => {
  if (!(e.target instanceof HTMLVideoElement)) void ctx.resume();
});
// Never talk over a film. Media events don't bubble, so catch them on the way down.
document.addEventListener("play", (e) => !(e.target as HTMLMediaElement).muted && hush(), true);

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
        if (off) intro();
        else hush();
      }}
    >
      {off ? <I.musicOff size={18} /> : <I.music size={18} />}
    </button>
  );
}
