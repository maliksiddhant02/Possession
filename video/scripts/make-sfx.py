"""Builds the film's designed sound effects into public/sfx/fx/ (numpy only, nothing downloaded, so nothing to credit).

  python scripts/make-sfx.py

Long ones are baked to the beat of the shot they belong to (122 BPM), so their times go with that shot in src/Film.tsx.
"""
import os, wave
import numpy as np

SR, B = 44100, 60 / 122
HERE = os.path.dirname(os.path.abspath(__file__))
SFX = os.path.join(HERE, '..', 'public', 'sfx')
OUT = os.path.join(SFX, 'fx')
rng = np.random.default_rng(13)


def T(s): return np.arange(int(s * SR)) / SR
def noise(s): return rng.standard_normal(int(s * SR))
def tone(f): return np.sin(2 * np.pi * np.cumsum(f) / SR)          # f: Hz per sample
def decay(t, d): return np.exp(-t / d)
def glide(t, a, b, d): return b + (a - b) * np.exp(-t / d)


def band(x, lo, hi):
    """Band-pass with soft edges."""
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-9
    return np.fft.irfft(X / (1 + (lo / f) ** 4) / (1 + (f / hi) ** 4), len(x))


def sweep(x, centre, width=1.0, block=1024):
    """Noise whose pitch moves: centre is Hz per sample. Overlapping windows, each filtered on its own."""
    y = np.zeros(len(x) + block); w = np.hanning(block)
    for i in range(0, len(x) - block, block // 4):
        c = centre[i]
        y[i:i + block] += band(x[i:i + block] * w, c / 2 ** width, c * 2 ** width) / 1.5
    return y[:len(x)]


def room(x, d=0.5, wet=0.25, tail=0.9):
    """A dark room."""
    t = T(tail); ir = band(noise(tail), 120, 4200) * decay(t, d / 3); ir /= np.sqrt((ir ** 2).sum())
    n = len(x) + len(ir); y = np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(ir, n), n)
    out = y * wet; out[:len(x)] += x
    return out


def put(dst, x, at, g=1.0):
    i = int(at * SR); n = min(len(x), len(dst) - i)
    if n > 0: dst[i:i + n] += x[:n] * g


def rec(name):
    w = wave.open(os.path.join(SFX, name + '.wav'))
    return (np.frombuffer(w.readframes(w.getnframes()), np.int16) / 32768).reshape(-1, w.getnchannels()).mean(1)


def save(name, x, drive=1.5, peak=0.92, fade=0.02):
    """Normalise, then push into a soft clip: that's what makes it carry over the music."""
    x = np.tanh(x / (np.abs(x).max() + 1e-9) * drive) / np.tanh(drive) * peak
    end = x[-int(.04 * SR):]
    if fade < .1 and np.sqrt((end ** 2).mean()) > .03:  # still loud: ring out over the cut instead of stopping on it
        n = int(min(.6, len(x) / SR * .4) * SR); x = np.concatenate([x, x[::-1][:n] * np.linspace(1, 0, n) ** 2])
    else:
        n = min(len(x), int(fade * SR)); x[-n:] *= np.linspace(1, 0, n)
    write(name, x)


def write(name, x):
    w = wave.open(os.path.join(OUT, name + '.wav'), 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((x * 32767).astype(np.int16).tobytes()); w.close()


# ---- pieces
def boom(d=1.5, f0=150, f1=38):
    t = T(d); return tone(glide(t, f0, f1, 0.05)) * decay(t, d / 3.6) + 0.5 * band(noise(d), 60, 900) * decay(t, 0.06) + 0.5 * band(noise(d), 1500, 7000) * decay(t, 0.012)
def thud(f=70, d=0.45):
    t = T(d); return tone(glide(t, f * 3, f, 0.018)) * decay(t, 0.1) + 0.35 * band(noise(d), 300, 3500) * decay(t, 0.018)
def lub():
    x = np.zeros(int(0.48 * SR)); put(x, thud(52, 0.25), 0); put(x, thud(62, 0.22), 0.32 * B, 0.7); return x
def blip(f, d=0.16, h=0.3):
    t = T(d); return (np.sin(2 * np.pi * f * t) + h * np.sin(4 * np.pi * f * t)) * decay(t, d / 3.5) * np.minimum(1, t / 0.002)
def whoosh(d, a, b, shape=2.0):
    t = T(d); u = t / d; return sweep(noise(d), a * (b / a) ** u, 0.8) * np.sin(np.pi * u ** shape) ** 2
def ignite(f):
    x = np.zeros(int(0.5 * SR)); t = T(0.5)
    put(x, band(noise(0.5), 900, 7000) * decay(t, 0.05), 0, 0.8); put(x, blip(f, 0.45, 0.5), 0); put(x, thud(80, 0.3), 0, 0.5); return x
def buzzer_wave(f): return np.sign(tone(f)) * 0.6 + tone(f * 2) * 0.4


def main():
    os.makedirs(OUT, exist_ok=True)

    # the big ones
    save('boom', room(boom(), 0.8, 0.3), 2.2)
    save('slam', room(thud(58, 0.5) + 0.6 * np.pad(rec('hit'), (0, int(.5 * SR)))[:int(.5 * SR)], 0.4, 0.2), 2.4)
    save('thump', thud(74, 0.3), 1.8)
    save('lub', lub(), 2.2)
    save('whoosh', whoosh(0.5, 400, 3200), 1.6)
    save('whip', whoosh(0.24, 900, 6000, 1.6), 1.6)
    save('suck', whoosh(2 * B, 200, 5200, 5), 1.5)                      # sucks the air out, ends on the next hit
    save('type1', rec('key1'), 4); save('type2', rec('key2'), 4); save('type3', rec('key3'), 4)
    save('clack', room(rec('seat3') + 0.8 * np.pad(thud(95, .3), (0, SR))[:len(rec('seat3'))], 0.3, 0.15), 2.6)
    save('pop', blip(420, .12) + np.pad(blip(760, .1), (int(.02 * SR), 0))[:int(.12 * SR)], 1.6)
    save('switch', rec('snap'), 2.6)

    # the chip falls onto the set (lands at beat 0.9), then the lights fail
    d = 0.9 * B; t = T(d); save('fall', tone(1500 * (0.25 ** (t / d))) * (t / d) ** 0.5 * 0.5 + whoosh(d, 2500, 500) * 0.6, 1.2, 0.5)
    t = T(0.9); save('powerdown', room(buzzer_wave(glide(t, 130, 22, 0.35)) * decay(t, 0.4) * 0.6 + tone(glide(t, 900, 60, 0.15)) * decay(t, 0.25), 0.6, 0.3), 1.8)
    t = T(0.18); save('flicker', band(buzzer_wave(np.full(len(t), 100.)) + noise(.18), 100, 5000) * (np.sin(t * 190) > -0.2) * decay(t, 0.1), 2)

    # wood over wood, one letter of the spirit board
    d = 0.2; t = T(d); save('slide', sweep(noise(d), np.full(len(t), 700.), 0.9) * np.sin(np.pi * t / d) + 1.4 * np.pad(thud(120, .12), (int(.08 * SR), 0))[:len(t)], 1.8)

    # scan, x-ray, cable
    d = 2 * B; t = T(d); save('scan', tone(500 + 900 * np.abs(np.sin(np.pi * t / d * 2))) * 0.4 * (0.6 + 0.4 * np.sign(np.sin(t * 150))) + 0.3 * whoosh(d, 1500, 5000), 1.3, 0.7)
    t = T(1.0); save('xray', room(tone(220 + 60 * np.sin(t * 34)) * decay(t, .35) + tone(331 + 70 * np.sin(t * 34)) * decay(t, .3) * .7, 0.9, 0.5), 1.4, 0.75)
    d = 2.6 * B; t = T(d); u = t / d
    crack = noise(d) * (rng.random(len(t)) < 0.0035 + 0.006 * u); crack = np.convolve(crack, np.exp(-np.arange(500) / 60), 'same')
    save('zap', (buzzer_wave(90 + 420 * u ** 3) * 0.35 * (0.5 + 0.5 * np.sin(t * 260)) + band(crack, 800, 9000) * 1.5) * (0.35 + 0.65 * u), 1.8, 0.85)

    # the ring: 12 lights, half a beat apart, each a step higher, over a riser into the drop
    d = 8 * B; t = T(d); u = t / d; x = np.zeros(len(t))
    for i in range(12): put(x, ignite(196 * 2 ** ([0, 1, 3, 5, 6, 8, 10, 12, 13, 15, 17, 18][i] / 12)), i * 0.5 * B, 0.75 + i * 0.03)
    x += 0.9 * u ** 3 * sweep(noise(d), 250 * 28 ** u, 0.7) + 0.5 * u ** 4 * (tone(90 * 6 ** u) + tone(91.5 * 6 ** u)) * (0.6 + 0.4 * np.sin(2 * np.pi * np.cumsum(3 + 22 * u ** 2) / SR))
    save('ring', x, 2, 0.95, 0.008)

    # parts doing what you asked: flame, servo, piezo (4 beats each, in time with the picture)
    d = 4 * B; t = T(d); b = t / B
    pops = np.convolve(noise(d) * (rng.random(len(t)) < 0.0007), np.exp(-np.arange(900) / 130), 'same')
    x = band(noise(d), 80, 700) * 0.5 * (0.7 + 0.3 * np.sin(b * 9.1)) + band(pops, 400, 8000) * 2.2; x /= np.abs(x).max(); put(x, whoosh(0.5, 300, 1800, 0.8), 0, 1.2); save('flame', x, 7, 0.75)
    v = np.abs(np.cos(np.pi * b)); x = (buzzer_wave(150 + 210 * v) * 0.4 + band(noise(d), 1500, 5000) * 0.35) * np.clip(v * 1.6, 0, 1)
    for i in range(5): put(x, thud(150, .1), max(0, i - 0.5) * B, 0.8)
    save('servo', x, 1.6, 0.75)
    f = np.where((b * 2).astype(int) % 2 == 0, 1480., 1050.) + 130 * np.sin(b * 60); save('siren', room(band(buzzer_wave(f[:int(3.9 * B * SR)]), 500, 6500), 0.2, 0.1, 0.3), 1.5, 0.62)

    # nothing happens: crickets
    x = np.zeros(int(1.0 * SR))
    for c in (0, .42):
        for i in range(4): t = T(.035); put(x, np.sin(2 * np.pi * 4300 * t) * np.sin(np.pi * t / .035), c + i * .052)
    save('crickets', room(x, .4, .2), 1.6, 0.6)

    # a low presence, 4 beats
    d = 4 * B; t = T(d); e = np.minimum(1, t / .05) * np.minimum(1, (d - t) / .6)
    save('drone', (buzzer_wave(55 + .6 * np.sin(t * 5)) * .25 + tone(np.full(len(t), 110.)) + tone(np.full(len(t), 116.5)) * .8 + sweep(noise(d), 700 + 350 * np.sin(t * 3.1), .5) * .7) * e, 1.8, 0.7)

    # the hand is played on a theremin: closer is higher (inOut in kit.tsx is roughly this smoothstep)
    def theremin(total, a, z, lo, hi, vib):
        t = T(total * B); u = np.clip((t / B - a) / (z - a), 0, 1); h = u ** 3 * (u * (6 * u - 15) + 10)
        f = lo * (hi / lo) ** h * (1 + vib * np.sin(2 * np.pi * 6.2 * t) * (.3 + h))
        return (tone(f) + .35 * tone(2 * f) + .12 * tone(3 * f)) * np.minimum(1, t / .08) * np.minimum(1, (t[-1] - t) / .12) * (.45 + .55 * h)
    save('theremin1', room(theremin(3.0, .2, 2.6, 190, 520, .018), .6, .25), 1.5, 0.75)
    save('theremin2', room(theremin(6.8, .2, 5, 165, 659, .014), .8, .3), 1.5, 0.75)

    # verdicts
    t = T(0.8); save('no', room(buzzer_wave(np.where(t < .3, 98., 73.)) * np.where((t > .22) & (t < .3), 0, 1) * decay(t, .5) + 1.6 * np.pad(boom(.8), (0, 0)), .4, .2), 2)
    x = np.zeros(int(1.3 * SR))
    for i, f in enumerate([659, 880, 1319]): put(x, blip(f, 0.9, 0.25), i * 0.075, 1)
    save('yes', room(x, .7, .3), 1.4, 0.8)
    x = np.zeros(int(1.0 * SR))
    for i, f in enumerate([311, 294, 233]): t = T(0.5 if i == 2 else .2); put(x, band(buzzer_wave(f * (1 - 0.06 * (t / t[-1]) ** 2 * (i == 2)) + 5 * np.sin(t * 38)), 150, 2200) * np.minimum(1, t / .01) * decay(t, .3), i * .2)
    save('fail', x, 1.5, 0.75)
    save('touch', room(blip(880, .25, .5) + thud(90, .25), .3, .2), 1.8, 0.85); save('untouch', blip(440, .18, .5), 1.4, 0.6)
    d = 1.4 * B; x = np.zeros(int((d + .2) * SR))
    for i in range(18): put(x, blip(400 * 2 ** (i / 9), .07, .4), d * (i / 18), .8)
    save('count', x, 1.5, 0.7)


    # the chatbot's to-do list, landing on the chip, heavier every time. Times: DROPS in Film.tsx
    x = np.zeros(int(9 * B * SR))
    for i, at in enumerate([0, 1, 2, 3, 4, 5, 5.5, 6, 6.5, 7]): put(x, thud(112 - i * 6, .5) + 0.5 * np.pad(rec('seat1'), (0, SR))[:int(.5 * SR)], (at + .35) * B, .6 + i * .05)
    save('pile', room(x, .35, .15), 2.2)

    # the last hit: a boom that opens up instead of just stopping
    d = 3.2; t = T(d); x = boom(d, 190, 36) * 1.5 + sum(np.sin(2 * np.pi * f * t) * decay(t, 1.1) for f in (110, 164.8, 220, 329.6)) * .16 + band(noise(d), 2500, 9000) * decay(t, .5) * .12
    save('finale', room(x, 1.4, .35, 1.6)[:int(6 * B * SR)], 2.2, fade=0.7)  # gone by the last frame
    x = np.zeros(int(.7 * SR))
    for i in range(10): put(x, blip(330 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][i] / 12), .16, .3), i * .045)
    save('letters', x, 1.3, 0.6)

    # the chatbot's wall of code scrolling past
    d = 4 * B; x = np.zeros(int(d * SR))
    for i in range(46): put(x, blip(900 + 500 * rng.random(), .03, .6), i * d / 46, .6)
    save('spew', x + .25 * band(noise(d), 1500, 6000), 1.4, 0.6)

    # the music winding down like a tape when the light does nothing (track beat 4, at the track's own level)
    d = 1.5 * B; t = T(d); m = rec('music')[int(4 * B * SR):]
    write('tapestop', np.interp(np.cumsum((1 - t / d) ** 1.3), np.arange(len(m)), m) * np.minimum(1, (d - t) / .25))

    # the track with 16 beats of its bridge repeated twice. The bridge repeats every 16 beats (within 6 samples), so the join is the same music
    w = wave.open(os.path.join(SFX, 'music.wav')); p = w.getparams(); m = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, 2).astype(float)
    i = int(129.75 * B * SR); j = i - int(round(16 * B * SR)) + 6; n = int(.07 * SR); u = np.linspace(0, 1, n)[:, None]
    for _ in range(2): m = np.concatenate([m[:i], m[i:i + n] * (1 - u) + m[j:j + n] * u, m[j + n:]])
    w = wave.open(os.path.join(SFX, 'loop.wav'), 'wb'); w.setparams(p); w.writeframes(m.astype(np.int16).tobytes()); w.close()
    for f in sorted(os.listdir(OUT)): print(f, end=' ')


main()
