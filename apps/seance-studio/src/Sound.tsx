// One sound: a few quiet blips when you upload.

/** Upload: three soft, short notes, nothing to distract from the work. */
export function laugh() {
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
