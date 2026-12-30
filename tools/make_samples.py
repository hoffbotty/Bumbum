#!/usr/bin/env python3
"""BB-D Sample-Paket „Dark Techno“ – alle Klänge werden hier synthetisch erzeugt
(keine fremden Aufnahmen), 44,1 kHz / 16 Bit / mono, auf -1 dBFS normalisiert.

    python3 tools/make_samples.py      # schreibt samples/dark/*.wav
"""
import os
import wave
import numpy as np

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), '..', 'samples', 'dark')
rng = np.random.default_rng(129)
A1 = 55.0  # Grundton der Kicks: A


def t_axis(dur):
    return np.arange(int(dur * SR)) / SR


def noise(dur):
    return rng.uniform(-1, 1, int(dur * SR))


def fft_filter(x, lo=None, hi=None, slope=4):
    """Weicher Band-/Hoch-/Tiefpass im Frequenzbereich (Butterworth-artige Kurven)."""
    n = len(x)
    N = 1 << int(np.ceil(np.log2(n * 2)))
    X = np.fft.rfft(x, N)
    f = np.fft.rfftfreq(N, 1 / SR)
    H = np.ones_like(f)
    if hi:
        H *= 1 / np.sqrt(1 + (f / hi) ** (2 * slope))
    if lo:
        with np.errstate(divide='ignore'):
            H *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** (2 * slope))
    return np.fft.irfft(X * H, N)[:n]


def peak_filter(x, fc, q, gain_db):
    n = len(x)
    N = 1 << int(np.ceil(np.log2(n * 2)))
    X = np.fft.rfft(x, N)
    f = np.fft.rfftfreq(N, 1 / SR)
    bw = fc / q
    H = 1 + (10 ** (gain_db / 20) - 1) * np.exp(-0.5 * ((f - fc) / (bw / 2)) ** 2)
    return np.fft.irfft(X * H, N)[:n]


def convolve(x, ir):
    n = len(x) + len(ir) - 1
    N = 1 << int(np.ceil(np.log2(n)))
    return np.fft.irfft(np.fft.rfft(x, N) * np.fft.rfft(ir, N), N)[:n]


def room(dur, damp_hz=6000, pre=0.008):
    """Impulsantwort: dichte, exponentiell abklingende Diffusion, höhen-gedämpft."""
    t = t_axis(dur)
    ir = noise(dur) * np.exp(-6.9 * t / dur)
    ir = fft_filter(ir, lo=180, hi=damp_hz, slope=2)
    ir = np.concatenate([np.zeros(int(pre * SR)), ir])
    ir[0] = 0
    return ir / np.sqrt(np.sum(ir ** 2))


def sat(x, drive):
    return np.tanh(x * drive) / np.tanh(drive)


def fade(x, fin=0.0005, fout=0.004):
    a, b = int(fin * SR), int(fout * SR)
    x = x.copy()
    if a:
        x[:a] *= np.linspace(0, 1, a)
    if b:
        x[-b:] *= np.linspace(1, 0, b)
    return x


def write(name, x, db=-1.0):
    x = fade(np.asarray(x, dtype=np.float64))
    x -= np.mean(x[: min(len(x), 64)]) * 0  # kein DC-Sprung am Anfang
    pk = np.max(np.abs(x)) or 1
    x = x / pk * 10 ** (db / 20)
    os.makedirs(OUT, exist_ok=True)
    with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
    print(f'{name:18s} {len(x) / SR:5.2f} s')


def sweep_sine(dur, f_start, f_end, k1, k2=None, f_mid=None):
    """Sinus mit doppelt-exponentiellem Pitch-Abfall (Kick-Körper)."""
    t = t_axis(dur)
    if f_mid is None:
        f = f_end + (f_start - f_end) * np.exp(-t / k1)
    else:
        f = f_end + (f_mid - f_end) * np.exp(-t / k2) + (f_start - f_mid) * np.exp(-t / k1)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph), t


def amp_env(t, hold, dec, curve=1.0):
    e = np.where(t < hold, 1.0, np.exp(-(np.maximum(t - hold, 0) / dec) ** curve))
    return e


def click(dur=0.006, lo=2500, hi=9000, level=0.5):
    c = fft_filter(noise(dur), lo=lo, hi=hi, slope=2) * np.exp(-t_axis(dur) / (dur / 4))
    return c * level / (np.max(np.abs(c)) or 1)


def place(base, x, at=0):
    i = int(at * SR)
    end = min(len(base), i + len(x))
    base[i:end] += x[: end - i]
    return base


# ---------------------------------------------------------------- KICKS
def kick_peak():
    body, t = sweep_sine(0.52, 900, A1, 0.004, 0.035, f_mid=160)
    k = body * amp_env(t, 0.05, 0.19, 1.6)
    k = sat(k * 1.6, 2.2)
    k = place(k, click(0.005, 3000, 12000, 0.35))
    k = peak_filter(k, 110, 1.2, 3)
    return k


def kick_rumble():
    """Kick + 'Rumble': verhallter, tiefpassgefilterter und gesättigter Kick-Ausklang,
    gegen die nächste Viertel (129 BPM) ausgeblendet – typisch für Peak-Time-Techno."""
    body, t = sweep_sine(0.46, 700, A1, 0.004, 0.03, f_mid=150)
    k = body * amp_env(t, 0.03, 0.12, 1.5)
    k = sat(k * 1.4, 2.0)
    k = place(k, click(0.004, 3500, 12000, 0.3))
    wet = convolve(k, room(1.6, 2200, 0.0))[: len(k)]
    wet = fft_filter(wet, lo=35, hi=130, slope=4)
    wet = sat(wet / (np.max(np.abs(wet)) or 1) * 2.5, 1.8)
    duck = np.clip((t - 0.06) / 0.08, 0, 1) ** 1.5 * np.clip((0.45 - t) / 0.12, 0, 1)  # Sidechain-Form
    return k + wet * duck * 0.75


def kick_hard():
    body, t = sweep_sine(0.55, 1400, A1 * 0.944, 0.003, 0.03, f_mid=200)
    k = body * amp_env(t, 0.08, 0.2, 1.8)
    k = sat(k * 4.5, 3.5)
    k = fft_filter(k, hi=7000, slope=2)
    k = place(k, click(0.004, 2000, 9000, 0.5))
    return k


def kick_deep():
    body, t = sweep_sine(0.75, 400, A1, 0.006, 0.05, f_mid=110)
    k = body * amp_env(t, 0.06, 0.32, 1.4)
    k = sat(k * 1.2, 1.5)
    k = place(k, click(0.004, 2000, 6000, 0.18))
    return k


# ---------------------------------------------------------------- SNARE / CLAP / RIM
def clap(dur=0.55, bp=(900, 2600), bursts=4, spacing=0.0105, tail=0.16, rev=0.35, revlen=0.7, damp=7000):
    t = t_axis(dur)
    n = fft_filter(noise(dur), lo=bp[0], hi=bp[1], slope=3)
    e = np.zeros_like(t)
    for k in range(bursts):
        t0 = k * spacing * (1 + 0.15 * rng.uniform(-1, 1))
        e += (t >= t0) * np.exp(-np.maximum(t - t0, 0) / 0.0035) * (0.85 if k < bursts - 1 else 1)
    t_last = (bursts - 1) * spacing
    e += (t >= t_last) * np.exp(-np.maximum(t - t_last, 0) / tail) * 0.55
    x = n * e
    w = convolve(x, room(revlen, damp, 0.012))[: len(x)]
    return sat(x + w * rev, 1.3)


def snare_tight():
    dur = 0.32
    t = t_axis(dur)
    body = np.sin(2 * np.pi * np.cumsum(205 + 60 * np.exp(-t / 0.012)) / SR) * np.exp(-t / 0.05)
    body += 0.4 * np.sin(2 * np.pi * 340 * t) * np.exp(-t / 0.03)
    n = fft_filter(noise(dur), lo=1800, hi=11000, slope=2) * np.exp(-t / 0.075)
    x = body * 0.8 + n * 0.9
    w = convolve(x, room(0.4, 6500, 0.006))[: len(x)]
    return sat(x + 0.25 * w, 1.6)


def rim_dark():
    dur = 0.12
    t = t_axis(dur)
    x = np.sin(2 * np.pi * 1650 * t) * np.exp(-t / 0.011) + 0.6 * np.sin(2 * np.pi * 520 * t) * np.exp(-t / 0.02)
    x += fft_filter(noise(dur), lo=2500, hi=8000) * np.exp(-t / 0.004) * 0.5
    x = fft_filter(x, lo=300, hi=6000, slope=2)
    w = convolve(x, room(0.6, 4000, 0.01))[: len(x) + int(0.25 * SR)]
    out = np.zeros(len(w)); out[: len(x)] += x
    return out + w * 0.35


# ---------------------------------------------------------------- METALL: HATS / RIDE
def metal(dur, base=330, ratios=(1, 1.4471, 1.6170, 1.9265, 2.5028, 2.6637), jitter=0.0):
    """Sechs Rechteck-Oszillatoren mit unharmonischen Verhältnissen (klassisches Hat-Prinzip)."""
    t = t_axis(dur)
    x = np.zeros_like(t)
    for r in ratios:
        f = base * r * (1 + jitter * rng.uniform(-1, 1))
        ph = rng.uniform(0, 1)
        x += np.sign(np.sin(2 * np.pi * (f * t + ph)))
    return x / len(ratios)


def hat(dur, decay, base=330, lo=7000, hi=16000, noise_amt=0.45, curve=1.0, rev=0.0):
    t = t_axis(dur)
    m = metal(dur, base) * (1 - noise_amt) + noise(dur) * noise_amt
    m = fft_filter(m, lo=lo, hi=hi, slope=3)
    m = peak_filter(m, 9500, 2, 4)
    e = np.exp(-((t / decay) ** curve))
    atk = np.clip(t / 0.0008, 0, 1)
    x = m * e * atk
    if rev:
        w = convolve(x, room(0.5, 12000, 0.004))[: len(x)]
        x = x + rev * w
    return x


def ride():
    dur = 1.6
    t = t_axis(dur)
    m = metal(dur, 520, (1, 1.37, 1.83, 2.21, 2.79, 3.41)) * 0.6 + noise(dur) * 0.4
    m = fft_filter(m, lo=3800, hi=15000, slope=2)
    bell = sum(np.sin(2 * np.pi * f * t) * a for f, a in ((2960, 0.5), (4410, 0.3), (5870, 0.2)))
    x = m * np.exp(-t / 0.55) * 0.8 + bell * np.exp(-t / 0.35) * 0.25
    return x * np.clip(t / 0.001, 0, 1)


def crash_noise():
    dur = 2.4
    t = t_axis(dur)
    m = metal(dur, 410, (1, 1.21, 1.58, 1.93, 2.37, 2.83)) * 0.4 + noise(dur) * 0.6
    m = fft_filter(m, lo=2500, hi=14000, slope=2)
    x = m * np.exp(-t / 0.75) * np.clip(t / 0.002, 0, 1)
    return x + convolve(x, room(1.6, 9000, 0.02))[: len(x)] * 0.3


def shaker():
    dur = 0.16
    t = t_axis(dur)
    e = np.clip(t / 0.02, 0, 1) ** 1.5 * np.exp(-np.maximum(t - 0.02, 0) / 0.035)
    return fft_filter(noise(dur), lo=5500, hi=14000, slope=3) * e


# ---------------------------------------------------------------- PERCUSSION / FX
def tom_dark():
    dur = 0.9
    t = t_axis(dur)
    f = A1 * 2 + (A1 * 2) * 0.8 * np.exp(-t / 0.05)  # A2 mit Pitch-Abfall
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.22)
    x += fft_filter(noise(dur), lo=600, hi=4000) * np.exp(-t / 0.012) * 0.25
    x = sat(x * 1.5, 1.6)
    w = convolve(x, room(1.2, 3500, 0.015))[: len(x)]
    return x + w * 0.45


def perc_metal():
    """FM-Metallschlag: Träger A4 · Modulator 1.414 (Tritonus-artige Reibung)."""
    dur = 0.7
    t = t_axis(dur)
    fc = 440
    I = 4.5 * np.exp(-t / 0.05)
    x = np.sin(2 * np.pi * fc * t + I * np.sin(2 * np.pi * fc * 1.414 * t)) * np.exp(-t / 0.09)
    x = fft_filter(x, lo=250, hi=9000, slope=2)
    d = int(0.349 * SR)  # punktierte Achtel bei 129 BPM
    out = np.zeros(len(x) + 2 * d)
    out[: len(x)] += x
    out[d: d + len(x)] += fft_filter(x, hi=3000) * 0.35
    out[2 * d: 2 * d + len(x)] += fft_filter(x, hi=2000) * 0.15
    return out


def perc_wood():
    dur = 0.18
    t = t_axis(dur)
    x = np.sin(2 * np.pi * 880 * t) * np.exp(-t / 0.018) + 0.5 * np.sin(2 * np.pi * 1870 * t) * np.exp(-t / 0.01)
    x += fft_filter(noise(dur), lo=1500, hi=6000) * np.exp(-t / 0.003) * 0.3
    return x


def fx_impact():
    dur = 2.6
    t = t_axis(dur)
    sub = np.sin(2 * np.pi * np.cumsum(38 + 90 * np.exp(-t / 0.08)) / SR) * np.exp(-t / 0.6)
    n = fft_filter(noise(dur), lo=80, hi=5000, slope=2) * np.exp(-t / 0.25)
    x = sat(sub * 1.4 + n * 0.5, 1.8)
    return x + convolve(x, room(2.2, 3000, 0.03))[: len(x)] * 0.5


def fx_sweep():
    """2 Takte Rausch-Anstieg (129 BPM ≈ 3,72 s) mit wanderndem Bandpass."""
    dur = 3.72
    t = t_axis(dur)
    n = noise(dur)
    segs = 48
    out = np.zeros_like(n)
    L = len(n) // segs
    for k in range(segs):
        c = 300 * (40 ** (k / segs))
        a, b = k * L, (k + 1) * L if k < segs - 1 else len(n)
        out[a:b] = fft_filter(n[a:b], lo=c * 0.6, hi=c * 1.8, slope=2)
    return out * (t / dur) ** 2


def stab_dark():
    """Gestimmter Akkord-Stab (A-Moll mit kleiner Sekunde: A · C · E · Bb) – dunkle Reibung."""
    dur = 1.2
    t = t_axis(dur)
    notes = [220.0, 261.63, 329.63, 233.08 * 2]
    x = np.zeros_like(t)
    for f in notes:
        for det in (-0.006, 0, 0.007):
            ph = rng.uniform(0, 1)
            x += 2 * (((f * (1 + det)) * t + ph) % 1) - 1
    x /= len(notes) * 3
    cut = 400 + 3800 * np.exp(-t / 0.06)
    segs = 60
    L = len(x) // segs
    y = np.zeros_like(x)
    for k in range(segs):
        a, b = k * L, (k + 1) * L if k < segs - 1 else len(x)
        y[a:b] = fft_filter(x[a:b], hi=cut[a], slope=2)
    y *= np.exp(-t / 0.16)
    w = convolve(y, room(1.0, 5000, 0.02))[: len(y)]
    return sat(y + 0.45 * w, 1.4)


# ---------------------------------------------------------------- RUMBLE / BASS (One-Shots auf A)
def rumble(dur=0.2, tone=A1, drive=3.0, rev=1.4, hi=160, noise_amt=0.25, atk=0.006):
    """Rumble-Schlag: tiefer, verhallter und verzerrter Kick-Ausklang als eigener Hit (für die Offbeat-16tel)."""
    src_dur = 0.25
    t0 = t_axis(src_dur)
    k = np.sin(2 * np.pi * np.cumsum(tone + tone * 1.5 * np.exp(-t0 / 0.02)) / SR) * np.exp(-t0 / 0.08)
    wet = convolve(k, room(rev, 1500, 0.0))
    wet = wet[int(0.02 * SR): int(0.02 * SR) + int(dur * SR)]
    t = t_axis(len(wet) / SR)
    body = np.sin(2 * np.pi * tone * t + 0.3 * np.sin(2 * np.pi * tone * 2 * t))
    x = wet / (np.max(np.abs(wet)) or 1) + 0.6 * body + noise_amt * fft_filter(noise(len(t) / SR), hi=hi * 2)
    x = fft_filter(x, lo=30, hi=hi, slope=4)
    x = sat(x / (np.max(np.abs(x)) or 1) * drive, drive * 0.8)
    env = np.clip(t / atk, 0, 1) * np.clip((t[-1] - t) / 0.03, 0, 1) * np.exp(-t / (dur * 0.9))
    return fft_filter(x * env, hi=hi * 2.2, slope=2)


def saw(f, t, ph=0.0):
    return 2 * ((f * t + ph) % 1) - 1


def bass_hit(kind):
    dur = 0.35
    t = t_axis(dur)
    f = A1
    if kind == 'sub':
        x = np.sin(2 * np.pi * f * t) + 0.15 * np.sin(2 * np.pi * 2 * f * t)
        x = sat(x * 1.3, 1.4) * np.exp(-t / 0.25)
    elif kind == 'reese':
        x = sum(saw(f * (1 + d), t, rng.uniform(0, 1)) for d in (-0.012, -0.004, 0.005, 0.013)) / 4
        x = fft_filter(x, hi=420, slope=4) + 0.6 * np.sin(2 * np.pi * f * t)
        x = sat(x * 1.6, 1.6) * np.exp(-t / 0.22)
    elif kind == 'acid':
        x = saw(f * 2, t)
        cut = 250 + 2600 * np.exp(-t / 0.05)
        segs, L = 40, len(x) // 40
        y = np.zeros_like(x)
        for k in range(segs):
            a, b = k * L, (k + 1) * L if k < segs - 1 else len(x)
            y[a:b] = peak_filter(fft_filter(x[a:b], hi=cut[a], slope=3), cut[a], 3, 9)
        x = sat(y * 2.2, 2.0) * np.exp(-t / 0.14)
    else:  # dist
        x = saw(f, t) * 0.6 + np.sign(np.sin(2 * np.pi * f * 2 * t)) * 0.3 + np.sin(2 * np.pi * f * t)
        x = fft_filter(sat(x * 4, 3.5), hi=1800, slope=3) * np.exp(-t / 0.16)
    return x * np.clip(t / 0.002, 0, 1)


SAMPLES = {
    'kick_peak': kick_peak, 'kick_rumble': kick_rumble, 'kick_hard': kick_hard, 'kick_deep': kick_deep,
    'snare_tight': snare_tight,
    'clap_room': lambda: clap(),
    'clap_dark': lambda: clap(0.8, (700, 1900), 4, 0.012, 0.2, 0.6, 1.1, 4500),
    'clap_tight': lambda: clap(0.35, (1100, 3500), 3, 0.009, 0.08, 0.2, 0.4, 9000),
    'rim_dark': rim_dark,
    'hat_closed': lambda: hat(0.11, 0.032, 330, 7500, 16000, 0.4, 1.3),
    'hat_soft': lambda: hat(0.09, 0.022, 300, 6500, 13000, 0.6, 1.0),
    'hat_open': lambda: hat(0.55, 0.16, 330, 6500, 16000, 0.45, 1.2, 0.15),
    'hat_open_long': lambda: hat(0.9, 0.3, 360, 6000, 15000, 0.5, 1.0, 0.2),
    'ride': ride, 'crash_noise': crash_noise, 'shaker': shaker,
    'tom_dark': tom_dark, 'perc_metal': perc_metal, 'perc_wood': perc_wood,
    'fx_impact': fx_impact, 'fx_sweep': fx_sweep, 'stab_dark': stab_dark,
    'rumble_dist': lambda: rumble(0.2, A1, 3.2, 1.4, 170), 'rumble_soft': lambda: rumble(0.22, A1, 1.4, 1.8, 120, 0.1, 0.012),
    'rumble_long': lambda: rumble(0.42, A1, 2.4, 2.2, 140), 'rumble_hard': lambda: rumble(0.16, A1 * 0.944, 5.0, 1.0, 230, 0.4, 0.003),
    'bass_sub': lambda: bass_hit('sub'), 'bass_reese': lambda: bass_hit('reese'), 'bass_acid': lambda: bass_hit('acid'), 'bass_dist': lambda: bass_hit('dist'),
}

if __name__ == '__main__':
    import sys
    only = sys.argv[1:]
    for name, fn in SAMPLES.items():
        if only and not any(name.startswith(o) for o in only):
            continue
        write(name, fn(), -0.8 if name.startswith('kick') else -1.0)
