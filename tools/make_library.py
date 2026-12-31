#!/usr/bin/env python3
"""BUMBUM Beat – große Sample-Bibliothek (House, Tech House, Electro, Techno) selbst erzeugt.

Alles wird hier synthetisch erzeugt: Drums, Bässe, Akkord-Stabs, FX und Vocals.
Vocals: Wörter aus der Sprachsynthese espeak-ng (falls installiert) plus Bearbeitung
(Vocoder, Pitch, Hall, Doppelung) und gesungene Vokal-Chops per Formant-Synthese.
Tonale Sounds stehen in A-Moll, damit alles zusammenpasst.

Aufruf:  python3 tools/make_library.py [prefix ...]   → samples/lib/*.wav
"""
import os
import subprocess
import sys
import tempfile
import wave

import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
import make_samples as ms  # noqa: E402
from make_samples import (SR, t_axis, noise, fft_filter, peak_filter, convolve, room, sat,  # noqa: E402
                          sweep_sine, amp_env, click, metal, hat, clap, place)

ms.OUT = os.path.join(os.path.dirname(__file__), '..', 'samples', 'lib')
write = ms.write
rng = np.random.default_rng(2024)


def n2f(n):
    return 440.0 * 2 ** ((n - 69) / 12)


A1, A2, A3, A4 = 33, 45, 57, 69


def phase(f, n):
    f = np.broadcast_to(np.asarray(f, dtype=float), (n,))
    return np.cumsum(f) / SR


def saw(f, n, ph0=0.0):
    p = phase(f, n) + ph0
    return 2 * (p % 1) - 1


def sq(f, n, pw=0.5):
    p = phase(f, n) % 1
    return np.where(p < pw, 1.0, -1.0)


def sine(f, n, ph0=0.0):
    return np.sin(2 * np.pi * (phase(f, n) + ph0))


def verb(x, dur=1.2, damp=6000, mix=0.3, pre=0.01):
    w = convolve(x, room(dur, damp, pre))
    y = np.concatenate([x, np.zeros(len(w) - len(x))])
    return y * (1 - mix * 0.5) + w * mix


def trim(x, db=-60):
    a = np.abs(x)
    th = np.max(a) * 10 ** (db / 20)
    idx = np.where(a > th)[0]
    return x[: (idx[-1] + 1) if len(idx) else len(x)]


def env_exp(t, dec, atk=0.002):
    return np.clip(t / atk, 0, 1) * np.exp(-t / dec)


def chord_saws(notes, dur, detune=0.006, voices=3):
    n = int(dur * SR)
    x = np.zeros(n)
    for nt in notes:
        f = n2f(nt)
        for v in range(voices):
            d = (v - (voices - 1) / 2) * detune
            x += saw(f * (1 + d), n, rng.uniform(0, 1))
    return x / (len(notes) * voices)


# ---------------------------------------------------------------- KICKS
def kick(f0=55, f_start=320, k1=0.018, dec=0.35, hold=0.04, clk=0.4, drive=1.4, dur=0.7, sub_tail=0.0, curve=1.0):
    b, t = sweep_sine(dur, f_start, f0, k1)
    x = b * amp_env(t, hold, dec, curve)
    if sub_tail:
        x += sub_tail * np.sin(2 * np.pi * f0 * t) * np.exp(-t / (dec * 2.2)) * np.clip(t / 0.03, 0, 1)
    x = place(x, click(0.006, 2000, 9000, clk))
    return sat(x, drive)


SAMPLES = {}


def S(name):
    def deco(fn):
        SAMPLES[name] = fn
        return fn
    return deco


SAMPLES.update({
    'kick_house_909': lambda: kick(55, 300, 0.016, 0.28, 0.03, 0.55, 1.8, 0.6),
    'kick_house_deep': lambda: kick(52, 220, 0.022, 0.42, 0.05, 0.25, 1.2, 0.8),
    'kick_techhouse': lambda: kick(55, 260, 0.014, 0.18, 0.04, 0.35, 2.2, 0.45, curve=1.6),
    'kick_electro_808': lambda: kick(55, 180, 0.03, 0.9, 0.02, 0.2, 1.3, 1.6, sub_tail=0.4),
    'kick_electro_punch': lambda: kick(58, 420, 0.012, 0.16, 0.025, 0.7, 4.0, 0.4, curve=1.4),
    'kick_detroit': lambda: kick(50, 280, 0.02, 0.3, 0.03, 0.45, 2.6, 0.6),
    'kick_bigroom': lambda: verb(kick(55, 380, 0.015, 0.5, 0.04, 0.9, 3.0, 0.9, sub_tail=0.3), 1.0, 3000, 0.15),
    'kick_lofi': lambda: np.round(kick(53, 260, 0.02, 0.3, 0.03, 0.4, 2.0, 0.6) * 12) / 12,
})


# ---------------------------------------------------------------- CLAPS / SNARES
def snare(tone_f=185, tone_dec=0.06, n_dec=0.16, lo=1200, hi=9000, mix=0.6, dur=0.5, drive=1.6, rev=0.0):
    t = t_axis(dur)
    body = (np.sin(2 * np.pi * tone_f * t) + 0.5 * np.sin(2 * np.pi * tone_f * 1.6 * t)) * np.exp(-t / tone_dec)
    nz = fft_filter(noise(dur), lo=lo, hi=hi, slope=2) * np.exp(-t / n_dec)
    nz /= np.max(np.abs(nz)) or 1
    x = sat(body * (1 - mix) + nz * mix * 1.3, drive)
    x = place(x, click(0.004, 3000, 10000, 0.3))
    return verb(x, 1.1, 7000, rev) if rev else x


def gated(x, dur=0.32):
    w = convolve(x, room(1.6, 8000, 0.003))[: int(dur * SR)]
    t = t_axis(len(w) / SR)
    g = np.where(t < dur * 0.85, 1.0, np.clip((dur - t) / (dur * 0.15), 0, 1))
    return place(w * g * 0.8, x[: len(w)])


def snap():
    t = t_axis(0.3)
    x = fft_filter(noise(0.3), lo=1800, hi=7000, slope=3) * np.exp(-t / 0.012)
    x = peak_filter(x, 2800, 3, 10)
    return verb(x, 0.6, 8000, 0.25)


SAMPLES.update({
    'clap_house_909': lambda: clap(0.5, (1000, 3000), 4, 0.010, 0.13, 0.2, 0.5, 9000),
    'clap_big_reverb': lambda: clap(1.4, (900, 2800), 4, 0.011, 0.2, 0.7, 1.6, 6000),
    'clap_snap': snap,
    'clap_electro': lambda: gated(clap(0.3, (1100, 3500), 3, 0.009, 0.06, 0.0, 0.3, 9000), 0.22),
    'clap_layered': lambda: place(clap(0.6, (800, 3200), 5, 0.012, 0.15, 0.3, 0.7, 7500), 0.4 * snap()[: int(0.6 * SR)]),
    'snare_house': lambda: snare(190, 0.05, 0.14, 1500, 10000, 0.65, 0.45, 1.8, 0.12),
    'snare_808': lambda: snare(240, 0.08, 0.11, 2500, 12000, 0.55, 0.4, 1.3),
    'snare_rimshot': lambda: snare(420, 0.025, 0.05, 2500, 9000, 0.4, 0.25, 2.5),
    'snare_gated': lambda: gated(snare(180, 0.06, 0.12, 1200, 9000, 0.6, 0.3, 2.0), 0.36),
    'snare_lofi': lambda: np.round(fft_filter(snare(200, 0.05, 0.16, 900, 6000, 0.7, 0.45, 2.4), hi=5000) * 10) / 10,
})


# ---------------------------------------------------------------- HATS / CYMBALS
SAMPLES.update({
    'hat_909_closed': lambda: hat(0.12, 0.028, 330, 7500, 16000, 0.5, 1.2),
    'hat_808_closed': lambda: hat(0.1, 0.02, 290, 6000, 13000, 0.2, 1.0),
    'hat_tick': lambda: hat(0.05, 0.008, 400, 9000, 18000, 0.6, 1.0),
    'hat_shuffle': lambda: hat(0.2, 0.05, 340, 7000, 15000, 0.55, 1.1, 0.15),
    'hat_pedal': lambda: hat(0.14, 0.035, 300, 5500, 12000, 0.35, 1.5),
    'hat_crispy': lambda: sat(hat(0.12, 0.03, 380, 8000, 18000, 0.7, 1.0) * 3, 2.5),
    'ohat_909': lambda: hat(0.7, 0.22, 330, 7000, 16000, 0.5, 1.0),
    'ohat_808': lambda: hat(0.6, 0.18, 290, 6000, 13000, 0.25, 1.3),
    'ohat_house': lambda: hat(0.9, 0.3, 350, 6500, 17000, 0.6, 0.9, 0.2),
})


def ride_bell():
    t = t_axis(1.6)
    x = sum(np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, d in ((740, 0.6), (1110, 0.5), (1650, 0.35), (2570, 0.25), (3950, 0.2)))
    x = x / 5 + 0.3 * hat(1.6, 0.5, 450, 5000, 14000, 0.5, 1.0)
    return x


def crash(dur=1.8, dec=0.6, lo=3500, trashy=False):
    t = t_axis(dur)
    m = metal(dur, 410 if trashy else 520, jitter=0.02) * 0.5 + noise(dur) * 0.6
    m = fft_filter(m, lo=lo, hi=15000, slope=2)
    if trashy:
        m = sat(m * 4, 3)
    return m * np.exp(-t / dec) * np.clip(t / 0.003, 0, 1)


SAMPLES.update({'ride_bell': ride_bell, 'crash_short': lambda: crash(1.4, 0.4), 'crash_china': lambda: crash(1.6, 0.5, 2500, True)})


# ---------------------------------------------------------------- PERCUSSION
def drum_tone(f, dec, bend=1.5, bend_t=0.01, noise_amt=0.1, dur=0.5, harm=0.0):
    t = t_axis(dur)
    fr = f * (1 + (bend - 1) * np.exp(-t / bend_t))
    x = sine(fr, len(t)) + harm * sine(fr * 1.5, len(t))
    x = x * np.exp(-t / dec) + noise_amt * fft_filter(noise(dur), lo=1000, hi=6000) * np.exp(-t / 0.01)
    return x


def cowbell():
    t = t_axis(0.5)
    x = (sq(560, len(t)) + sq(845, len(t))) * 0.5
    x = fft_filter(x, lo=500, hi=4000, slope=3)
    return x * (0.7 * np.exp(-t / 0.03) + 0.3 * np.exp(-t / 0.2))


def tamb():
    t = t_axis(0.35)
    jingle = sum(np.sin(2 * np.pi * f * t) for f in (5200, 6900, 8300, 9700)) * 0.25
    x = (fft_filter(noise(0.35), lo=6000, hi=16000) + 0.4 * jingle) * np.exp(-t / 0.06)
    return place(x, x * 0.6, int(0.012 * SR))


def shaker_house():
    t = t_axis(0.16)
    e = np.clip(t / 0.03, 0, 1) * np.exp(-np.maximum(t - 0.03, 0) / 0.03)
    return fft_filter(noise(0.16), lo=5000, hi=14000, slope=3) * e


def agogo():
    return drum_tone(880, 0.12, 1.0, 0.01, 0.0, 0.4, 0.6) * 0.7 + drum_tone(1320, 0.1, 1.0, 0.01, 0.0, 0.4) * 0.3


def triangle():
    t = t_axis(1.2)
    return sum(np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, d in ((2900, 0.5), (5100, 0.35), (7300, 0.25))) / 3


SAMPLES.update({
    'perc_conga_hi': lambda: drum_tone(330, 0.12, 1.3, 0.008, 0.15),
    'perc_conga_lo': lambda: drum_tone(220, 0.16, 1.3, 0.008, 0.12),
    'perc_bongo': lambda: drum_tone(480, 0.07, 1.4, 0.005, 0.2, 0.3),
    'perc_cowbell': cowbell,
    'perc_clave': lambda: drum_tone(2400, 0.025, 1.0, 0.01, 0.0, 0.2),
    'perc_tamb': tamb,
    'perc_shaker': shaker_house,
    'perc_rim_808': lambda: sat(drum_tone(1650, 0.012, 1.0, 0.01, 0.4, 0.15) + drum_tone(480, 0.01, 1.0, 0.01, 0, 0.15), 2),
    'perc_tom_808_lo': lambda: drum_tone(98, 0.35, 1.25, 0.03, 0.05, 1.0),
    'perc_tom_808_hi': lambda: drum_tone(165, 0.28, 1.25, 0.03, 0.05, 0.9),
    'perc_woodblock': lambda: fft_filter(drum_tone(1100, 0.03, 1.05, 0.004, 0.1, 0.2), lo=500),
    'perc_agogo': agogo,
    'perc_triangle': triangle,
})


# ---------------------------------------------------------------- BASS (A)
def filt_env_saw(f, dur, cut0, cut1, dec, q_db=8, pw=None, amp_dec=0.3, segs=48, sub=0.0):
    n = int(dur * SR)
    t = t_axis(dur)
    x = sq(f, n, pw) if pw else saw(f, n)
    cut = cut1 + (cut0 - cut1) * np.exp(-t / dec)
    y = np.zeros(n)
    L = n // segs
    for k in range(segs):
        a, b = k * L, ((k + 1) * L if k < segs - 1 else n)
        c = cut[a]
        seg = fft_filter(x[max(0, a - 512): b], hi=c, slope=3)
        seg = peak_filter(seg, c, 2.5, q_db)
        y[a:b] = seg[a - max(0, a - 512):]
    y += sub * sine(f / (2 if f > 80 else 1), n)
    return y * env_exp(t, amp_dec, 0.002)


def organ(notes, dur=0.6, perc=True, dec=0.5):
    n = int(dur * SR)
    t = t_axis(dur)
    x = np.zeros(n)
    for nt in notes:
        f = n2f(nt)
        for h, a in ((0.5, 0.5), (1, 1.0), (2, 0.6), (3, 0.35), (4, 0.3), (6, 0.2), (8, 0.15)):
            x += a * sine(f * h, n, rng.uniform(0, 1))
        if perc:
            x += 0.8 * sine(f * 3, n) * np.exp(-t / 0.08)
    x = sat(x / (len(notes) * 2.5), 1.6)
    x = place(x, click(0.003, 2000, 8000, 0.2))
    return x * np.clip(t / 0.003, 0, 1) * np.exp(-t / dec)


def wobble():
    dur = 0.9
    n = int(dur * SR)
    t = t_axis(dur)
    x = saw(n2f(A1), n) * 0.6 + saw(n2f(A1) * 1.007, n) * 0.6 + sine(n2f(A1), n)
    lfo = 0.5 - 0.5 * np.cos(2 * np.pi * 4 * t)
    y = np.zeros(n)
    segs, L = 72, n // 72
    for k in range(segs):
        a, b = k * L, ((k + 1) * L if k < segs - 1 else n)
        c = 120 + 1600 * lfo[a]
        y[a:b] = peak_filter(fft_filter(x[a:b], hi=c, slope=4), c, 2, 10)
    return sat(y * 1.4, 1.8) * np.clip(t / 0.004, 0, 1) * np.clip((dur - t) / 0.05, 0, 1)


def bass_808_long():
    dur = 1.4
    t = t_axis(dur)
    f = n2f(A1) * (1 + 0.6 * np.exp(-t / 0.03))
    x = sine(f, len(t)) + 0.08 * sine(f * 2, len(t))
    return sat(x * 1.5, 1.6) * np.clip(t / 0.003, 0, 1) * np.exp(-t / 0.7)


def fm_bass():
    dur = 0.5
    n = int(dur * SR)
    t = t_axis(dur)
    f = n2f(A2)
    idx = 4 * np.exp(-t / 0.08) + 0.5
    x = np.sin(2 * np.pi * phase(f, n) + idx * np.sin(2 * np.pi * phase(f * 2, n)))
    return x * env_exp(t, 0.22)


SAMPLES.update({
    'bass_organ': lambda: organ([A2], 0.5, True, 0.25),
    'bass_deephouse': lambda: filt_env_saw(n2f(A1), 0.5, 900, 180, 0.06, 6, None, 0.25, sub=0.7),
    'bass_techhouse': lambda: sat(filt_env_saw(n2f(A1), 0.3, 1400, 200, 0.03, 9, None, 0.11, sub=0.8), 1.8),
    'bass_electro_square': lambda: sat(filt_env_saw(n2f(A1), 0.45, 2500, 300, 0.05, 10, 0.3, 0.2, sub=0.5), 2.2),
    'bass_wobble': wobble,
    'bass_808_long': bass_808_long,
    'bass_fm': fm_bass,
    'bass_pluck': lambda: filt_env_saw(n2f(A2), 0.4, 3500, 250, 0.025, 7, None, 0.12),
})


# ---------------------------------------------------------------- STABS / CHORDS (A-Moll)
AM7 = [A3, A3 + 3, A3 + 7, A3 + 10]           # A C E G
AM9 = [A3 - 12, A3 + 3, A3 + 7, A3 + 10, A3 + 14]
AM = [A3, A3 + 3, A3 + 7]


def stab_saw(notes, dur=0.6, cut=3000, dec=0.18, rev=0.25):
    x = chord_saws(notes, dur, 0.007, 3)
    t = t_axis(dur)
    x = fft_filter(x, hi=cut, slope=2) * env_exp(t, dec)
    return verb(x, 1.4, 5000, rev)


def piano(notes, dur=2.0):
    n = int(dur * SR)
    t = t_axis(dur)
    x = np.zeros(n)
    for nt in notes:
        f0 = n2f(nt)
        for h in range(1, 12):
            fh = f0 * h * np.sqrt(1 + 0.0004 * h * h)
            if fh > 12000:
                break
            x += (1 / h ** 1.1) * np.sin(2 * np.pi * fh * t + rng.uniform(0, 6)) * np.exp(-t / (1.4 / h ** 0.6))
    x += 0.15 * fft_filter(noise(dur), lo=400, hi=3000) * np.exp(-t / 0.01)
    return x * np.clip(t / 0.002, 0, 1)


def rave_stab():
    dur = 0.8
    n = int(dur * SR)
    t = t_axis(dur)
    bend = 2 ** ((-3 * np.exp(-t / 0.05)) / 12)
    x = np.zeros(n)
    for nt in (A2, A3, A3 + 3, A3 + 7):
        for d in (-0.012, -0.004, 0.004, 0.012):
            x += sq(n2f(nt) * bend * (1 + d), n, 0.25 + 0.15 * rng.uniform())
    x = fft_filter(x / 16, hi=4500, slope=2)
    return verb(sat(x * 2, 1.5) * env_exp(t, 0.3), 1.0, 5000, 0.2)


def strings_chord():
    dur = 1.6
    t = t_axis(dur)
    x = chord_saws([A3, A3 + 3, A3 + 7, A4], dur, 0.01, 5)
    x = fft_filter(x, hi=2200, slope=2)
    e = np.clip(t / 0.15, 0, 1) * np.clip((dur - t) / 0.5, 0, 1)
    return verb(x * e, 2.0, 4000, 0.35)


def zap_stab():
    dur = 0.35
    t = t_axis(dur)
    f = 2400 * np.exp(-t / 0.03) + n2f(A3)
    return sat(sq(f, len(t)) * env_exp(t, 0.09), 1.5)


def pluck_chord():
    x = np.zeros(int(0.9 * SR))
    for nt in AM9:
        x += filt_env_saw(n2f(nt + 12), 0.9, 5000, 400, 0.04, 4, None, 0.3)
    return verb(x / 5, 1.2, 6000, 0.3)


SAMPLES.update({
    'stab_house_m7': lambda: stab_saw(AM7, 0.6, 2800, 0.16, 0.25),
    'stab_piano_am9': lambda: piano(AM9, 2.2),
    'stab_organ_m7': lambda: organ(AM7, 0.7, True, 0.4),
    'stab_rave': rave_stab,
    'stab_strings': strings_chord,
    'stab_zap': zap_stab,
    'stab_pluck_am9': pluck_chord,
    'stab_deep_m9': lambda: stab_saw(AM9, 0.9, 1100, 0.3, 0.4),
})


# ---------------------------------------------------------------- FX
def riser(dur=3.5):
    t = t_axis(dur)
    nz = noise(dur)
    y = np.zeros_like(nz)
    segs, L = 70, len(nz) // 70
    for k in range(segs):
        a, b = k * L, ((k + 1) * L if k < segs - 1 else len(nz))
        c = 300 * (40 ** (a / len(nz)))
        y[a:b] = fft_filter(nz[a:b], lo=c * 0.5, hi=c * 1.5, slope=2)
    tone = sine(n2f(A3) * 2 ** (24 * t / dur / 12), len(t)) * 0.15
    return (y + tone) * (t / dur) ** 2


def downlifter(dur=2.0):
    return riser(dur)[::-1] * 1.0


def impact():
    t = t_axis(2.5)
    b, _ = sweep_sine(2.5, 200, 35, 0.06)
    x = b * np.exp(-t / 0.7) + 0.4 * fft_filter(noise(2.5), hi=2000) * np.exp(-t / 0.3)
    return verb(sat(x, 2), 2.5, 2500, 0.3)


def reverse_crash():
    return verb(crash(1.8, 0.6), 1.5, 9000, 0.3)[::-1]


def laser():
    t = t_axis(0.4)
    f = 3000 * np.exp(-t / 0.08) + 150
    return sq(f, len(t), 0.3) * np.exp(-t / 0.15)


def tape_stop():
    dur = 1.2
    t = t_axis(dur)
    rate = np.clip(1 - t / dur, 0, 1) ** 1.5
    pos = np.cumsum(rate) / SR
    src = chord_saws([A2, A3, A3 + 7], 1.0, 0.004, 2)
    src = fft_filter(src, hi=3000)
    return np.interp(pos * SR, np.arange(len(src)), src) * np.clip((dur - t) / 0.05, 0, 1)


SAMPLES.update({
    'fx_riser': riser, 'fx_downlifter': downlifter, 'fx_impact_boom': impact,
    'fx_reverse_crash': reverse_crash, 'fx_laser': laser, 'fx_tape_stop': tape_stop,
    'fx_vinyl': lambda: fft_filter(noise(2.0) * (rng.random(int(2.0 * SR)) > 0.9993) * 6 + noise(2.0) * 0.03, lo=800, hi=9000),
})


# ---------------------------------------------------------------- VOCALS
def tts(text, voice='en-us+m3', speed=150, pitch=50, amp=180):
    """Sprachsynthese über espeak-ng (nur zur Erzeugung, nicht im Browser)."""
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, 'v.wav')
        subprocess.run(['espeak-ng', '-v', voice, '-s', str(speed), '-p', str(pitch), '-a', str(amp), '-w', p, text], check=True,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        with wave.open(p) as w:
            sr = w.getframerate()
            x = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(float) / 32768
    x = np.interp(np.arange(int(len(x) * SR / sr)) * sr / SR, np.arange(len(x)), x)
    x = trim(x[np.argmax(np.abs(x) > 0.01):], -50)
    return x / (np.max(np.abs(x)) or 1)


def resample(x, ratio):
    """ratio > 1 = höher/schneller, < 1 = tiefer/langsamer (Formanten wandern mit)."""
    n = int(len(x) / ratio)
    return np.interp(np.arange(n) * ratio, np.arange(len(x)), x)


def double(x):
    a, b = resample(x, 1.008), resample(x, 0.992)
    n = max(len(x), len(a), len(b))
    pad = lambda y: np.pad(y, (0, n - len(y)))  # noqa: E731
    return pad(x) + 0.55 * pad(a) + 0.55 * np.roll(pad(b), int(0.012 * SR))


def vocoder(x, notes=(A2, A3, A3 + 7), bands=18):
    n = len(x)
    car = np.resize(chord_saws(notes, n / SR + 0.01, 0.004, 2), n) + 0.05 * np.resize(noise(n / SR + 0.01), n)
    edges = np.geomspace(120, 7500, bands + 1)
    y = np.zeros(n)
    for lo, hi in zip(edges[:-1], edges[1:]):
        m = fft_filter(x, lo=lo, hi=hi, slope=4)
        e = fft_filter(np.abs(m), hi=45, slope=2)
        c = fft_filter(car, lo=lo, hi=hi, slope=4)
        y += c * np.maximum(e, 0)
    return y


def formant_vowel(vowel, note, dur=0.9, vib=0.0):
    F = {'a': (800, 1150, 2900), 'o': (450, 800, 2830), 'u': (325, 700, 2530), 'e': (400, 1700, 2600), 'i': (270, 2300, 3000)}[vowel]
    t = t_axis(dur)
    f0 = n2f(note) * (1 + vib * np.sin(2 * np.pi * 5.5 * t) * np.clip(t / 0.3, 0, 1))
    src = saw(f0, len(t)) + 0.03 * noise(dur)
    x = sum(peak_filter(fft_filter(src, lo=fc * 0.6, hi=fc * 1.6, slope=2), fc, 5, 12) * g for fc, g in zip(F, (1.0, 0.6, 0.25)))
    e = np.clip(t / 0.04, 0, 1) * np.clip((dur - t) / 0.15, 0, 1)
    return verb(x * e, 1.6, 6000, 0.3)


VOX = [
    # name, text, voice, speed, pitch, processing
    ('vox_hey', 'hey!', 'en-us+m3', 150, 60, 'shout'),
    ('vox_yeah', 'yeah', 'en-us+m7', 130, 45, 'double'),
    ('vox_oh', 'oh', 'en-us+f3', 120, 70, 'verb'),
    ('vox_come_on', 'come on', 'en-us+m3', 150, 50, 'double'),
    ('vox_lets_go', "let's go!", 'en-us+m1', 170, 55, 'shout'),
    ('vox_jump', 'jump!', 'en-us+m3', 150, 55, 'shout'),
    ('vox_get_down', 'get down', 'en-us+m2', 140, 35, 'dark'),
    ('vox_house', 'house', 'en-us+f2', 120, 60, 'verb'),
    ('vox_techno', 'techno', 'en-us+m3', 130, 30, 'robot'),
    ('vox_electro', 'electro', 'en-us+m3', 140, 40, 'robot'),
    ('vox_bass', 'bass', 'en-us+m1', 110, 20, 'dark'),
    ('vox_drop_it', 'drop it', 'en-us+m3', 150, 40, 'robot'),
    ('vox_everybody', 'everybody', 'en-us+f3', 150, 65, 'double'),
    ('vox_feel_it', 'feel it', 'en-us+f2', 130, 55, 'verb'),
    ('vox_move', 'move', 'en-us+m3', 130, 35, 'dark'),
    ('vox_uh', 'uh!', 'en-us+m3', 160, 40, 'shout'),
    ('vox_dance', 'dance', 'en-us+f3', 140, 60, 'robot'),
    ('vox_check', 'check', 'en-us+m1', 160, 50, 'stutter'),
]


def vox(text, voice, speed, pitch, proc):
    x = tts(text, voice, speed, pitch)
    if proc == 'shout':
        x = sat(fft_filter(x, lo=250, hi=7000) * 2, 1.8)
        return verb(double(x), 1.0, 7000, 0.25)
    if proc == 'double':
        return verb(double(fft_filter(x, lo=150)), 1.2, 7000, 0.2)
    if proc == 'verb':
        return verb(fft_filter(x, lo=200), 2.2, 5000, 0.45)
    if proc == 'dark':
        x = resample(x, 0.78)
        return verb(sat(fft_filter(x, lo=80, hi=5000) * 1.5, 1.3), 1.8, 3500, 0.35)
    if proc == 'robot':
        return verb(vocoder(x), 1.0, 6000, 0.2)
    if proc == 'stutter':
        x = fft_filter(x, lo=200)
        c = x[: int(0.07 * SR)] * np.clip((0.07 - t_axis(0.07)) / 0.01, 0, 1)[: int(0.07 * SR)]
        gap = np.zeros(int(0.045 * SR))
        return verb(np.concatenate([c, gap, c, gap, x]), 1.0, 7000, 0.2)
    return x


for _name, _txt, _v, _s, _p, _proc in VOX:
    SAMPLES[_name] = (lambda a=(_txt, _v, _s, _p, _proc): vox(*a))

SAMPLES.update({
    'vox_chop_ah': lambda: formant_vowel('a', A4, 0.8, 0.012),
    'vox_chop_oh': lambda: formant_vowel('o', A4 + 3, 0.8, 0.012),
    'vox_chop_ooh': lambda: formant_vowel('u', A4 + 7, 1.0, 0.015),
    'vox_chop_ee': lambda: formant_vowel('i', A4 + 12, 0.5, 0.0),
    'vox_choir_am': lambda: sum(np.pad(v, (0, 200000 - len(v)))[:int(1.8 * SR)] for v in
                                (formant_vowel('a', A3, 1.6, 0.01), formant_vowel('a', A3 + 3, 1.6, 0.012), formant_vowel('a', A3 + 7, 1.6, 0.009))),
})


# ---------------------------------------------------------------- ROLLING TECH HOUSE (Pack 2)
# Treibende, perkussive Tech-House-Sounds: knackige Kick, rollende Bässe, Latin-Percussion, Rap-Chops.
def rap(text, voice, speed, pitch, kind='dry'):
    x = tts(text, voice, speed, pitch)
    x = sat(fft_filter(x, lo=220, hi=6500) * 2.2, 1.6)          # trocken, nach vorne, leicht zerrig
    if kind == 'low':
        x = sat(fft_filter(resample(x, 0.84), lo=120, hi=5000) * 1.6, 1.4)
    if kind == 'tele':
        x = sat(fft_filter(x, lo=600, hi=3200, slope=3) * 3, 2.2)
    if kind == 'stut':
        c = x[: int(0.085 * SR)] * np.clip((0.085 - t_axis(0.085)) / 0.012, 0, 1)
        gap = np.zeros(int(0.03 * SR))
        x = np.concatenate([c, gap, c, gap, c, gap, x])
    return verb(double(x) * 0.7, 0.5, 7000, 0.1)


def tech_stab():
    t = t_axis(0.35)
    x = chord_saws((A3, A3 + 3, A3 + 7, A3 + 10), 0.35, 0.008, 3)
    x = fft_filter(x, hi=2600, slope=3) * np.exp(-t / 0.07)
    return verb(x, 0.9, 5000, 0.25)


def timbale(f):
    x = drum_tone(f, 0.11, 1.08, 0.004, 0.25, 0.5, 0.7)
    ring = metal(0.5) if callable(metal) else 0
    t = t_axis(0.5)
    try:
        x = x + 0.12 * fft_filter(np.resize(ring, len(t)), lo=3000) * np.exp(-t / 0.05)
    except Exception:
        pass
    return x


def roll_bass(note, dur, cut0, dec, amp_dec, sub):
    return sat(filt_env_saw(n2f(note), dur, cut0, 110, dec, 7, None, amp_dec, 48, sub) * 1.3, 1.5)


SAMPLES.update({
    'kick_roller': lambda: kick(52, 260, 0.011, 0.2, 0.03, 0.7, 1.9, 0.42),
    'kick_roller_sub': lambda: kick(47, 240, 0.014, 0.3, 0.05, 0.45, 1.6, 0.6, 0.35),
    'bass_roller': lambda: roll_bass(A1, 0.24, 1500, 0.04, 0.1, 0.7),
    'bass_roller_rubber': lambda: roll_bass(A1, 0.42, 900, 0.09, 0.2, 0.9),
    'bass_roller_hi': lambda: roll_bass(A2, 0.18, 2600, 0.03, 0.07, 0.4),
    'perc_conga_slap': lambda: drum_tone(390, 0.045, 1.5, 0.004, 0.55, 0.3) * 0.9,
    'perc_conga_mute': lambda: drum_tone(300, 0.028, 1.3, 0.004, 0.3, 0.2),
    'perc_conga_tumba': lambda: drum_tone(175, 0.2, 1.25, 0.008, 0.1, 0.6),
    'perc_bongo_hi': lambda: drum_tone(620, 0.05, 1.35, 0.004, 0.25, 0.25),
    'perc_timbale_hi': lambda: timbale(760),
    'perc_timbale_lo': lambda: timbale(520),
    'perc_tom_tribal': lambda: sat(drum_tone(130, 0.24, 1.45, 0.02, 0.1, 0.8) * 1.4, 1.3),
    'perc_shaker_tight': lambda: fft_filter(noise(0.07), lo=6500, hi=15000, slope=3) * np.exp(-t_axis(0.07) / 0.018),
    'perc_rim_tight': lambda: sat(drum_tone(1900, 0.008, 1.0, 0.01, 0.5, 0.1) + 0.6 * drum_tone(520, 0.008, 1.0, 0.01, 0, 0.1), 2.4),
    'stab_tech_m7': tech_stab,
    'vox_rap_yo': lambda: rap('yo!', 'en-us+m3', 150, 35),
    'vox_rap_what': lambda: rap('what!', 'en-us+m1', 160, 40),
    'vox_rap_uhhuh': lambda: rap('uh huh', 'en-us+m3', 150, 30, 'low'),
    'vox_rap_go': lambda: rap('go go go', 'en-us+m7', 190, 45),
    'vox_rap_roll': lambda: rap('roll it', 'en-us+m3', 150, 30, 'low'),
    'vox_rap_loose': lambda: rap('get loose', 'en-us+m2', 150, 35),
    'vox_rap_shake': lambda: rap('shake it', 'en-us+m3', 160, 45, 'tele'),
    'vox_rap_party': lambda: rap('party people', 'en-us+m1', 170, 40, 'tele'),
    'vox_rap_play': lambda: rap('play', 'en-us+m3', 150, 30, 'stut'),
    'vox_rap_ha': lambda: rap('ha!', 'en-us+m3', 160, 50),
    'vox_rap_cantstop': lambda: rap('dont stop', 'en-us+m2', 160, 35, 'stut'),
    'vox_rap_groove': lambda: rap('feel the groove', 'en-us+m3', 150, 30, 'low'),
})


if __name__ == '__main__':
    only = sys.argv[1:]
    for name, fn in SAMPLES.items():
        if only and not any(name.startswith(o) for o in only):
            continue
        x = trim(np.asarray(fn(), dtype=float), -62)
        write(name, x, -1.0)
