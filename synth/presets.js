'use strict';
/* BB-1 Synth – eingebaute Instrumente */
(function () {
  const S = window.BBS;
  const o = (wave, x) => Object.assign({ on: true, wave, oct: 0, semi: 0, fine: 0, level: 0.7, pw: 0.5, uni: 1, det: 0.2, pan: 0 }, x || {});
  const off = { on: false };
  const env = (a, d, s, r, curve) => ({ a, d, s, r, curve: curve == null ? 0.5 : curve });
  const fx = (x) => x || {};
  const P = (name, cat, x) => Object.assign({ name, cat }, x);
  // Sequenz-Kurzschrift: Noten relativ zu C3 (48) – null = Pause; '~' = Slide auf nächsten Step
  const seq = (notes, opts) => ({
    len: notes.length, rate: (opts && opts.rate) || 16, steps: notes.map((n) => (n == null ? { on: false, note: 48, vel: 0.8, gate: 0.5, slide: false, acc: false }
      : { on: true, note: 48 + (typeof n === 'number' ? n : n.n), vel: (n.v || 0.85), gate: (n.g || 0.5), slide: !!n.s, acc: !!n.a })),
  });

  S.PRESETS = [
    /* ---------------- BASS ---------------- */
    P('Fat Moog Bass', 'Bass', { osc: [o('saw'), o('saw', { oct: -1, fine: 5, level: 0.6 }), off], sub: { level: 0.4, wave: 'square', oct: -1 },
      flt: { type: 'lowpass', slope: 24, cut: 0.32, res: 0.35, env: 0.45, key: 0.3, drive: 0.2 }, env: { amp: env(0.01, 0.4, 0.8, 0.15, 0.6), flt: env(0.01, 0.35, 0.2, 0.2, 0.7) }, voice: { mode: 'mono', glide: 0.1 } }),
    P('Acid Line', 'Bass', { osc: [o('saw', { level: 0.9 }), off, off], flt: { type: 'lowpass', slope: 12, cut: 0.22, res: 0.82, env: 0.65, key: 0.2, drive: 0.35 },
      env: { amp: env(0, 0.45, 0.6, 0.08, 0.5), flt: env(0, 0.28, 0, 0.1, 0.7) }, voice: { mode: 'legato', glide: 0.25, vel: 0.7 }, fx: fx({ delay: { on: true, div: 3, fb: 0.3, mix: 0.18 } }),
      seq: seq([0, 12, null, 0, 3, { n: 0, s: true }, 15, 0, null, 12, 0, 7, { n: 10, a: true }, 0, 12, null]) }),
    P('Reese', 'Bass', { osc: [o('saw', { uni: 3, det: 0.35 }), o('saw', { fine: 16, uni: 3, det: 0.35 }), off], sub: { level: 0.5, wave: 'sine', oct: -1 },
      flt: { type: 'lowpass', slope: 24, cut: 0.3, res: 0.2, env: 0.1, key: 0.2 }, env: { amp: env(0.03, 0.6, 0.9, 0.3) }, lfo: [{ wave: 'tri', rate: 0.2, depth: 0.25, dest: 'cutoff' }], voice: { mode: 'mono', glide: 0.05 } }),
    P('808 Sub', 'Bass', { osc: [o('sine', { level: 0.95 }), o('tri', { oct: 1, level: 0.12 }), off], flt: { type: 'lowpass', slope: 12, cut: 0.6, res: 0, env: 0 },
      env: { amp: env(0, 0.8, 0.35, 0.4, 0.7), mod: { a: 0, d: 0.12, s: 0, r: 0.1, curve: 0.8, dest: 'pitch', amt: 0.35 } }, voice: { mode: 'mono', glide: 0.2 }, fx: fx({ drive: { on: true, amt: 0.25, tone: 0.6 } }) }),
    P('Rolling Tech', 'Bass', { osc: [o('saw'), o('square', { fine: 9, level: 0.5 }), off], sub: { level: 0.45 }, flt: { type: 'lowpass', slope: 24, cut: 0.3, res: 0.5, env: 0.55, drive: 0.3 },
      env: { amp: env(0, 0.3, 0.2, 0.08, 0.6), flt: env(0, 0.25, 0.05, 0.1, 0.7) }, voice: { mode: 'mono', glide: 0 } }),
    P('Wobble', 'Bass', { osc: [o('saw'), o('square', { oct: -1, level: 0.6 }), off], sub: { level: 0.5 }, flt: { type: 'lowpass', slope: 24, cut: 0.22, res: 0.55, env: 0, drive: 0.4 },
      env: { amp: env(0.01, 0.5, 1, 0.15) }, lfo: [{ wave: 'sine', rate: 0.45, sync: true, depth: 0.75, dest: 'cutoff' }], voice: { mode: 'mono', glide: 0.08 } }),
    P('FM Growl', 'Bass', { osc: [o('sine', { level: 0.9 }), o('sine', { oct: 1, semi: 7, level: 0.0 }), off], fm: 0.55, sub: { level: 0.4 },
      flt: { type: 'lowpass', slope: 12, cut: 0.5, res: 0.3, env: 0.3, drive: 0.4 }, env: { amp: env(0, 0.4, 0.7, 0.12), mod: { a: 0, d: 0.35, s: 0.2, r: 0.2, curve: 0.6, dest: 'fm', amt: 0.6 } }, voice: { mode: 'mono' } }),
    P('Pluck Bass', 'Bass', { gain: 1.8, osc: [o('tri'), o('saw', { level: 0.35 }), off], sub: { level: 0.3 }, flt: { type: 'lowpass', slope: 12, cut: 0.2, res: 0.3, env: 0.7 },
      env: { amp: env(0, 0.32, 0, 0.1, 0.7), flt: env(0, 0.22, 0, 0.1, 0.8) }, voice: { mode: 'mono' } }),
    P('Pulse Funk', 'Bass', { gain: 1.6, osc: [o('pulse', { pw: 0.25 }), off, off], sub: { level: 0.35 }, flt: { type: 'lowpass', slope: 12, cut: 0.3, res: 0.45, env: 0.55 },
      env: { amp: env(0, 0.4, 0.5, 0.08), flt: env(0, 0.25, 0.1, 0.1) }, lfo: [{ wave: 'tri', rate: 0.35, depth: 0.3, dest: 'pw' }], voice: { mode: 'mono' } }),

    /* ---------------- LEAD ---------------- */
    P('Supersaw Lead', 'Lead', { gain: 1.3, osc: [o('saw', { uni: 7, det: 0.45 }), o('saw', { oct: 1, uni: 3, det: 0.3, level: 0.35 }), off], flt: { type: 'lowpass', slope: 12, cut: 0.62, res: 0.15, env: 0.2 },
      env: { amp: env(0.01, 0.5, 0.85, 0.35) }, voice: { mode: 'poly', voices: 6 }, fx: fx({ delay: { on: true, div: 2, fb: 0.35, mix: 0.25 }, reverb: { on: true, size: 0.55, mix: 0.25 } }) }),
    P('Hoover Lead', 'Lead', { osc: [o('pulse', { pw: 0.3, uni: 5, det: 0.6 }), o('saw', { oct: -1, uni: 3, det: 0.4, level: 0.6 }), off], flt: { type: 'lowpass', slope: 12, cut: 0.55, res: 0.2, env: 0.2 },
      env: { amp: env(0.02, 0.6, 0.85, 0.3), mod: { a: 0.01, d: 0.3, s: 0, r: 0.1, curve: 0.6, dest: 'pitch', amt: -0.25 } }, lfo: [{ wave: 'sine', rate: 0.35, depth: 0.15, dest: 'pitch' }], voice: { mode: 'legato', glide: 0.35 }, fx: fx({ chorus: { on: true }, reverb: { on: true, mix: 0.2 } }) }),
    P('Square Lead', 'Lead', { gain: 1.6, osc: [o('square'), o('square', { fine: 10, level: 0.5 }), off], flt: { type: 'lowpass', slope: 12, cut: 0.6, res: 0.2, env: 0.2 },
      env: { amp: env(0.01, 0.4, 0.8, 0.2) }, lfo: [{ wave: 'sine', rate: 0.5, depth: 0.12, dest: 'pitch' }], voice: { mode: 'mono', glide: 0.15 }, fx: fx({ delay: { on: true, div: 2, fb: 0.4, mix: 0.25 } }) }),
    P('Sync-ish Scream', 'Lead', { gain: 0.4, master: 0.55, osc: [o('saw'), o('saw', { oct: 1, semi: 7, level: 0.5 }), off], fm: 0.25, flt: { type: 'bandpass', slope: 12, cut: 0.6, res: 0.6, env: 0.4, drive: 0.5 },
      env: { amp: env(0, 0.4, 0.8, 0.2), flt: env(0, 0.4, 0.3, 0.2), mod: { a: 0, d: 0.5, s: 0.1, r: 0.2, dest: 'fm', amt: 0.5 } }, voice: { mode: 'legato', glide: 0.1 }, fx: fx({ drive: { on: true, amt: 0.4 } }) }),
    P('Sine Whistle', 'Lead', { osc: [o('sine', { oct: 1 }), off, off], flt: { type: 'lowpass', slope: 12, cut: 0.9, res: 0, env: 0 },
      env: { amp: env(0.05, 0.5, 0.9, 0.4) }, lfo: [{ wave: 'sine', rate: 0.5, depth: 0.1, dest: 'pitch' }], voice: { mode: 'legato', glide: 0.3 }, fx: fx({ reverb: { on: true, size: 0.6, mix: 0.35 }, delay: { on: true, div: 4, fb: 0.4, mix: 0.25 } }) }),
    P('Chip Lead', 'Lead', { gain: 2, osc: [o('pulse', { pw: 0.125 }), off, off], flt: { type: 'lowpass', slope: 12, cut: 1, res: 0, env: 0 },
      env: { amp: env(0, 0.3, 0.7, 0.05, 0) }, lfo: [{ wave: 'square', rate: 0.6, sync: true, depth: 0.2, dest: 'pw' }], voice: { mode: 'mono' } }),
    P('Trance Pluck Lead', 'Lead', { osc: [o('saw', { uni: 5, det: 0.4 }), o('saw', { oct: 1, level: 0.3 }), off], flt: { type: 'lowpass', slope: 24, cut: 0.35, res: 0.25, env: 0.6 },
      env: { amp: env(0, 0.45, 0.2, 0.3), flt: env(0, 0.3, 0.1, 0.3) }, fx: fx({ delay: { on: true, div: 3, fb: 0.45, mix: 0.3 }, reverb: { on: true, mix: 0.3 } }) }),

    /* ---------------- PAD ---------------- */
    P('Warm Pad', 'Pad', { gain: 1.8, osc: [o('saw', { uni: 3, det: 0.3 }), o('tri', { oct: 1, level: 0.4 }), off], flt: { type: 'lowpass', slope: 24, cut: 0.4, res: 0.1, env: 0.15 },
      env: { amp: env(0.6, 0.8, 0.9, 0.7, 0.4), flt: env(0.7, 0.8, 0.5, 0.7) }, fx: fx({ chorus: { on: true, mix: 0.5 }, reverb: { on: true, size: 0.7, mix: 0.4 } }) }),
    P('Dark Drone', 'Pad', { gain: 1.6, osc: [o('saw', { oct: -1, uni: 3, det: 0.3 }), o('saw', { fine: -14, level: 0.6 }), off], noise: 0.08, flt: { type: 'lowpass', slope: 24, cut: 0.34, res: 0.45, env: 0.1 },
      env: { amp: env(0.5, 1, 1, 0.8) }, lfo: [{ wave: 'tri', rate: 0.1, depth: 0.35, dest: 'cutoff' }], fx: fx({ reverb: { on: true, size: 0.9, mix: 0.45 } }) }),
    P('Glass Pad', 'Pad', { gain: 2, osc: [o('tri', { oct: 1 }), o('sine', { oct: 2, level: 0.25 }), off], fm: 0.12, flt: { type: 'lowpass', slope: 12, cut: 0.7, res: 0.1, env: 0 },
      env: { amp: env(0.5, 0.9, 0.8, 0.8) }, fx: fx({ chorus: { on: true }, reverb: { on: true, size: 0.8, mix: 0.5 } }) }),
    P('Sweep Pad', 'Pad', { gain: 1.6, osc: [o('saw', { uni: 5, det: 0.35 }), off, off], flt: { type: 'lowpass', slope: 24, cut: 0.42, res: 0.5, env: 0 },
      env: { amp: env(0.4, 1, 0.9, 0.8) }, lfo: [{ wave: 'sine', rate: 0.15, sync: false, depth: 0.6, dest: 'cutoff' }], fx: fx({ phaser: { on: true, mix: 0.4 }, reverb: { on: true, mix: 0.4 } }) }),
    P('Choir Air', 'Pad', { gain: 2.2, osc: [o('pulse', { pw: 0.4, uni: 3, det: 0.25 }), o('tri', { oct: 1, level: 0.3 }), off], noise: 0.05, flt: { type: 'lowpass', slope: 12, cut: 0.55, res: 0.2, env: 0 },
      env: { amp: env(0.45, 0.9, 0.85, 0.8) }, lfo: [{ wave: 'sine', rate: 0.3, depth: 0.15, dest: 'pw' }], fx: fx({ chorus: { on: true, mix: 0.5 }, reverb: { on: true, size: 0.85, mix: 0.5 } }) }),
    P('Strings Ensemble', 'Pad', { gain: 1.6, osc: [o('saw', { uni: 5, det: 0.3 }), o('saw', { oct: 1, uni: 3, det: 0.25, level: 0.4 }), off], flt: { type: 'lowpass', slope: 12, cut: 0.5, res: 0.05, env: 0.1 },
      env: { amp: env(0.35, 0.8, 0.85, 0.6) }, lfo: [{ wave: 'sine', rate: 0.5, depth: 0.08, dest: 'pitch' }], fx: fx({ chorus: { on: true, mix: 0.5 }, reverb: { on: true, size: 0.7, mix: 0.35 } }) }),

    /* ---------------- KEYS / ORGAN ---------------- */
    P('House Piano', 'Keys', { gain: 2.6, osc: [o('tri'), o('saw', { oct: 1, level: 0.25 }), o('sine', { oct: 2, level: 0.15 })], flt: { type: 'lowpass', slope: 12, cut: 0.4, res: 0.1, env: 0.55, vel: 0.5 },
      env: { amp: env(0, 0.7, 0, 0.35, 0.7), flt: env(0, 0.4, 0.1, 0.3) }, voice: { vel: 0.8 }, fx: fx({ reverb: { on: true, mix: 0.2 } }) }),
    P('E-Piano', 'Keys', { gain: 3, osc: [o('sine'), o('sine', { oct: 2, semi: 0, level: 0 }), off], fm: 0.3, flt: { type: 'lowpass', slope: 12, cut: 0.75, res: 0, env: 0 },
      env: { amp: env(0, 0.75, 0.15, 0.4, 0.7), mod: { a: 0, d: 0.3, s: 0, r: 0.2, curve: 0.7, dest: 'fm', amt: 0.45 } }, lfo: [{ wave: 'sine', rate: 0.4, depth: 0.25, dest: 'amp' }], voice: { vel: 0.8 }, fx: fx({ chorus: { on: true, mix: 0.35 } }) }),
    P('Organ', 'Keys', { gain: 0.45, master: 0.65, osc: [o('sine'), o('sine', { oct: 1, level: 0.6 }), o('sine', { oct: 2, semi: 7, level: 0.35 })], sub: { level: 0.4, wave: 'sine', oct: -1 }, flt: { type: 'lowpass', slope: 12, cut: 0.8, res: 0, env: 0 },
      env: { amp: env(0.005, 0.2, 1, 0.08, 0) }, lfo: [{ wave: 'sine', rate: 0.6, depth: 0.2, dest: 'amp' }], fx: fx({ chorus: { on: true, rate: 0.7, mix: 0.5 }, drive: { on: true, amt: 0.15 } }) }),
    P('House Organ', 'Keys', { gain: 1.6, osc: [o('square', { level: 0.55 }), o('sine', { oct: 1, level: 0.5 }), off], sub: { level: 0.3 }, flt: { type: 'lowpass', slope: 12, cut: 0.6, res: 0.1, env: 0.1 },
      env: { amp: env(0.01, 0.5, 0.8, 0.12) }, fx: fx({ reverb: { on: true, mix: 0.15 } }) }),
    P('Clav Funk', 'Keys', { gain: 2, osc: [o('pulse', { pw: 0.2 }), off, off], flt: { type: 'highpass', slope: 12, cut: 0.35, res: 0.3, env: 0.3 },
      env: { amp: env(0, 0.3, 0.1, 0.1, 0.7), flt: env(0, 0.2, 0, 0.1) }, voice: { vel: 0.8 }, fx: fx({ phaser: { on: true, mix: 0.35 } }) }),

    /* ---------------- PLUCK / MALLET ---------------- */
    P('Pluck', 'Pluck', { gain: 1.4, osc: [o('saw'), o('pulse', { pw: 0.3, fine: 7, level: 0.6 }), off], flt: { type: 'lowpass', slope: 12, cut: 0.3, res: 0.3, env: 0.7 },
      env: { amp: env(0, 0.35, 0, 0.25, 0.7), flt: env(0, 0.22, 0, 0.2, 0.8) }, fx: fx({ delay: { on: true, div: 3, fb: 0.35, mix: 0.22 }, reverb: { on: true, mix: 0.2 } }) }),
    P('Kalimba', 'Pluck', { gain: 2.6, osc: [o('sine'), o('sine', { oct: 2, semi: 4, level: 0 }), off], fm: 0.4, flt: { type: 'lowpass', slope: 12, cut: 0.8, res: 0, env: 0 },
      env: { amp: env(0, 0.45, 0, 0.3, 0.8), mod: { a: 0, d: 0.12, s: 0, r: 0.1, curve: 0.8, dest: 'fm', amt: 0.5 } }, fx: fx({ reverb: { on: true, mix: 0.3 } }) }),
    P('Marimba', 'Pluck', { gain: 2.6, osc: [o('sine'), o('tri', { oct: 2, level: 0.2 }), off], flt: { type: 'lowpass', slope: 12, cut: 0.7, res: 0, env: 0.2 },
      env: { amp: env(0, 0.4, 0, 0.2, 0.8), flt: env(0, 0.1, 0, 0.1) }, fx: fx({ reverb: { on: true, mix: 0.2 } }) }),
    P('Bell', 'Pluck', { gain: 2.6, osc: [o('sine'), o('sine', { oct: 1, semi: 9, level: 0 }), o('sine', { oct: 2, level: 0.15 })], fm: 0.5, flt: { type: 'lowpass', slope: 12, cut: 0.9, res: 0, env: 0 },
      env: { amp: env(0, 0.9, 0, 0.8, 0.8), mod: { a: 0, d: 0.6, s: 0, r: 0.4, curve: 0.7, dest: 'fm', amt: 0.4 } }, fx: fx({ reverb: { on: true, size: 0.7, mix: 0.4 } }) }),
    P('Harp-ish', 'Pluck', { gain: 2.6, osc: [o('tri'), o('saw', { oct: 1, level: 0.2 }), off], flt: { type: 'lowpass', slope: 12, cut: 0.35, res: 0.1, env: 0.5 },
      env: { amp: env(0, 0.6, 0, 0.5, 0.75), flt: env(0, 0.3, 0, 0.3) }, fx: fx({ reverb: { on: true, size: 0.7, mix: 0.4 } }) }),

    /* ---------------- BRASS ---------------- */
    P('Synth Brass', 'Brass', { gain: 1.4, osc: [o('saw', { uni: 3, det: 0.2 }), o('saw', { fine: -8, level: 0.6 }), off], flt: { type: 'lowpass', slope: 24, cut: 0.3, res: 0.15, env: 0.55 },
      env: { amp: env(0.05, 0.5, 0.8, 0.25), flt: env(0.12, 0.45, 0.4, 0.3, 0.4) }, fx: fx({ reverb: { on: true, mix: 0.2 } }) }),
    P('Brass Stab', 'Brass', { osc: [o('saw', { uni: 5, det: 0.3 }), o('square', { level: 0.4 }), off], flt: { type: 'lowpass', slope: 24, cut: 0.35, res: 0.2, env: 0.55 },
      env: { amp: env(0, 0.3, 0.3, 0.2), flt: env(0, 0.25, 0.1, 0.2) }, fx: fx({ reverb: { on: true, mix: 0.25 } }) }),
    P('Rave Stab', 'Brass', { gain: 0.45, master: 0.6, osc: [o('saw', { uni: 7, det: 0.5 }), o('square', { oct: 1, level: 0.3 }), off], flt: { type: 'lowpass', slope: 12, cut: 0.5, res: 0.3, env: 0.4 },
      env: { amp: env(0, 0.35, 0.15, 0.3), flt: env(0, 0.25, 0.05, 0.2) }, fx: fx({ drive: { on: true, amt: 0.3 }, reverb: { on: true, mix: 0.25 } }) }),
    P('Dub Chord', 'Brass', { osc: [o('saw'), o('saw', { fine: 8, level: 0.7 }), off], flt: { type: 'lowpass', slope: 24, cut: 0.3, res: 0.45, env: 0.5 },
      env: { amp: env(0, 0.4, 0.2, 0.3), flt: env(0, 0.3, 0.05, 0.2) }, fx: fx({ delay: { on: true, div: 3, fb: 0.55, mix: 0.4 }, reverb: { on: true, mix: 0.3 } }) }),

    /* ---------------- DARK TECHNO (passend zu den BB-D Dark-Kits, Grundton A) ---------------- */
    P('Rumble Sub', 'Dark Techno', { gain: 1.3, osc: [o('sine', { level: 0.95 }), o('tri', { oct: 1, level: 0.18 }), off], flt: { type: 'lowpass', slope: 24, cut: 0.35, res: 0.1, env: 0.15, key: 0.2 },
      env: { amp: env(0.002, 0.22, 0.0, 0.06, 0.7), flt: env(0, 0.12, 0, 0.05) }, voice: { mode: 'mono', glide: 0 }, fx: fx({ drive: { on: true, amt: 0.35, tone: 0.4 } }),
      seq: seq([null, null, -15, null, null, null, -15, null, null, null, -15, null, null, null, -15, null]) }),
    P('Dark Roller', 'Dark Techno', { gain: 1.2, osc: [o('saw', { level: 0.8 }), o('square', { oct: -1, fine: 6, level: 0.45 }), off], sub: { level: 0.35, wave: 'sine', oct: -1 },
      flt: { type: 'lowpass', slope: 24, cut: 0.2, res: 0.5, env: 0.42, key: 0.25, drive: 0.35 }, env: { amp: env(0, 0.17, 0.0, 0.05, 0.65), flt: env(0, 0.11, 0, 0.06, 0.75) },
      lfo: [{ wave: 'tri', rate: 0.07, depth: 0.25, dest: 'cutoff' }], voice: { mode: 'mono', glide: 0 }, fx: fx({ drive: { on: true, amt: 0.3, tone: 0.5 } }),
      seq: seq([null, -3, -3, -2, null, -3, -3, -4, null, -3, -3, -2, null, -3, { n: 9, a: true }, -3]) }),
    P('Peak Time Lead', 'Dark Techno', { gain: 0.7, osc: [o('saw', { uni: 5, det: 0.32 }), o('square', { oct: -1, level: 0.35 }), off], flt: { type: 'lowpass', slope: 24, cut: 0.42, res: 0.35, env: 0.3, drive: 0.25 },
      env: { amp: env(0.004, 0.3, 0.55, 0.18), flt: env(0, 0.22, 0.2, 0.2) }, voice: { mode: 'legato', glide: 0.04 },
      fx: fx({ drive: { on: true, amt: 0.25, tone: 0.6 }, delay: { on: true, div: 3, fb: 0.38, mix: 0.24, ping: true }, reverb: { on: true, size: 0.7, mix: 0.25 } }),
      seq: seq([10, null, 10, null, 10, null, 10, null, 7, null, 3, null, 1, null, null, null]) }),
    P('Dissonant Stab', 'Dark Techno', { gain: 2.4, master: 0.8, osc: [o('saw', { uni: 3, det: 0.28 }), o('square', { semi: 1, level: 0.22 }), off], flt: { type: 'lowpass', slope: 24, cut: 0.36, res: 0.4, env: 0.48 },
      env: { amp: env(0, 0.24, 0.0, 0.25, 0.6), flt: env(0, 0.14, 0, 0.12, 0.8) }, voice: { mode: 'poly', voices: 8 },
      fx: fx({ delay: { on: true, div: 3, fb: 0.5, mix: 0.32 }, reverb: { on: true, size: 0.8, mix: 0.35 } }),
      seq: seq([null, null, null, 9, null, null, null, null, null, null, 9, null, null, null, null, null]) }),
    P('Hypnotic Drone', 'Dark Techno', { gain: 3.6, osc: [o('saw', { oct: -1, uni: 3, det: 0.22 }), o('saw', { semi: 7, fine: -9, level: 0.45 }), off], noise: 0.06,
      flt: { type: 'lowpass', slope: 24, cut: 0.26, res: 0.55, env: 0.05 }, env: { amp: env(0.6, 1, 1, 1.5) },
      lfo: [{ wave: 'sine', rate: 0.25, sync: true, depth: 0.4, dest: 'cutoff' }, { wave: 'tri', rate: 0.08, depth: 0.1, dest: 'pitch' }],
      voice: { mode: 'mono', glide: 0.3 }, fx: fx({ phaser: { on: true, rate: 0.08, depth: 0.6, fb: 0.5, mix: 0.4 }, reverb: { on: true, size: 0.9, mix: 0.4 } }) }),
    P('Dark Acid', 'Dark Techno', { gain: 0.8, osc: [o('saw', { level: 0.9 }), off, off], flt: { type: 'lowpass', slope: 24, cut: 0.16, res: 0.8, env: 0.6, key: 0.2, drive: 0.5 },
      env: { amp: env(0, 0.3, 0.5, 0.06, 0.5), flt: env(0, 0.2, 0, 0.08, 0.75) }, voice: { mode: 'legato', glide: 0.2, vel: 0.7 },
      fx: fx({ drive: { on: true, amt: 0.45, tone: 0.5 }, delay: { on: true, div: 3, fb: 0.35, mix: 0.2 } }),
      seq: seq([-3, null, -3, 9, { n: -2, s: true }, -3, null, -3, 9, null, { n: -3, a: true }, -2, null, -3, { n: 10, s: true }, 9]) }),
    P('Warehouse Pad', 'Dark Techno', { gain: 2.8, osc: [o('saw', { uni: 5, det: 0.35 }), o('pulse', { pw: 0.3, oct: -1, level: 0.35 }), off], noise: 0.04,
      flt: { type: 'lowpass', slope: 24, cut: 0.3, res: 0.3, env: 0.12 }, env: { amp: env(0.8, 1, 0.85, 1.2), flt: env(1, 1.2, 0.4, 1) },
      lfo: [{ wave: 'tri', rate: 0.06, depth: 0.25, dest: 'cutoff' }], voice: { mode: 'poly', voices: 6 }, fx: fx({ chorus: { on: true, mix: 0.4 }, reverb: { on: true, size: 0.95, mix: 0.5 } }) }),
    P('Metal Sequence', 'Dark Techno', { gain: 4.2, osc: [o('sine'), o('sine', { oct: 1, semi: 6, level: 0 }), off], fm: 0.5, flt: { type: 'lowpass', slope: 12, cut: 0.55, res: 0.25, env: 0.2 },
      env: { amp: env(0, 0.16, 0, 0.1, 0.8), mod: { a: 0, d: 0.1, s: 0, r: 0.1, curve: 0.7, dest: 'fm', amt: 0.55 } }, voice: { mode: 'poly', voices: 4 },
      fx: fx({ delay: { on: true, div: 3, fb: 0.45, mix: 0.3 }, reverb: { on: true, size: 0.7, mix: 0.3 } }),
      seq: seq([9, null, null, 21, null, null, 10, null, 9, null, null, 21, null, 22, null, null]) }),

    /* ---------------- SEQUENZEN / ARP ---------------- */
    P('Berlin Sequence', 'Sequenz', { gain: 1.4, osc: [o('saw'), o('square', { oct: -1, level: 0.4 }), off], flt: { type: 'lowpass', slope: 24, cut: 0.28, res: 0.45, env: 0.5 },
      env: { amp: env(0, 0.3, 0.2, 0.15), flt: env(0, 0.2, 0.05, 0.1) }, lfo: [{ wave: 'tri', rate: 0.12, depth: 0.35, dest: 'cutoff' }], fx: fx({ delay: { on: true, div: 3, fb: 0.4, mix: 0.25 } }),
      seq: seq([0, 12, 7, 12, 3, 12, 7, 12, 0, 12, 7, 12, 5, 12, 7, 12]) }),
    P('Techno Stab Loop', 'Sequenz', { osc: [o('saw', { uni: 3, det: 0.3 }), o('square', { level: 0.4 }), off], flt: { type: 'lowpass', slope: 24, cut: 0.32, res: 0.4, env: 0.5 },
      env: { amp: env(0, 0.25, 0.1, 0.2), flt: env(0, 0.2, 0.05, 0.2) }, fx: fx({ delay: { on: true, div: 2, fb: 0.5, mix: 0.35 }, reverb: { on: true, mix: 0.25 } }),
      seq: seq([null, null, 12, null, null, 12, null, null, null, null, 12, null, 15, null, 12, null]) }),
    P('Arp Bells', 'Sequenz', { gain: 2.8, osc: [o('sine'), o('sine', { oct: 1, semi: 7, level: 0 }), off], fm: 0.35, flt: { type: 'lowpass', slope: 12, cut: 0.8, res: 0, env: 0 },
      env: { amp: env(0, 0.4, 0, 0.3, 0.8), mod: { a: 0, d: 0.2, s: 0, r: 0.1, dest: 'fm', amt: 0.4 } }, fx: fx({ delay: { on: true, div: 2, fb: 0.45, mix: 0.3 }, reverb: { on: true, mix: 0.35 } }),
      arp: { on: true, mode: 'updown', oct: 2, rate: 16, gate: 0.5 } }),
    P('Minimal Blip', 'Sequenz', { gain: 2.6, osc: [o('sine', { oct: 1 }), off, off], flt: { type: 'lowpass', slope: 12, cut: 0.9, res: 0, env: 0 },
      env: { amp: env(0, 0.12, 0, 0.08, 0.8), mod: { a: 0, d: 0.05, s: 0, r: 0.05, dest: 'pitch', amt: 0.3 } }, fx: fx({ delay: { on: true, div: 1, fb: 0.5, mix: 0.35 }, reverb: { on: true, mix: 0.3 } }),
      seq: seq([12, null, null, 19, null, null, 12, null, null, null, 24, null, 19, null, null, null]) }),

    /* ---------------- FX ---------------- */
    P('Laser Zap', 'FX', { gain: 2, osc: [o('saw'), off, off], flt: { type: 'lowpass', slope: 12, cut: 0.7, res: 0.4, env: 0 },
      env: { amp: env(0, 0.3, 0, 0.1, 0.8), mod: { a: 0, d: 0.3, s: 0, r: 0.1, curve: 0.9, dest: 'pitch', amt: 1 } }, fx: fx({ delay: { on: true, div: 2, fb: 0.4, mix: 0.3 } }) }),
    P('Riser Noise', 'FX', { gain: 2, osc: [o('noise', { level: 0.8 }), o('saw', { level: 0.2 }), off], flt: { type: 'bandpass', slope: 12, cut: 0.2, res: 0.5, env: 0.8 },
      env: { amp: env(0.7, 1, 1, 0.5, 0.2), flt: env(0.8, 1, 1, 0.5, 0.2) }, fx: fx({ reverb: { on: true, size: 0.8, mix: 0.4 } }) }),
    P('Sci-Fi S&H', 'FX', { gain: 0.6, osc: [o('square'), o('saw', { oct: 1, level: 0.4 }), off], flt: { type: 'lowpass', slope: 24, cut: 0.4, res: 0.7, env: 0 },
      env: { amp: env(0.01, 0.5, 1, 0.4) }, lfo: [{ wave: 'sh', rate: 0.55, sync: true, depth: 0.7, dest: 'cutoff' }, { wave: 'sh', rate: 0.55, sync: true, depth: 0.3, dest: 'pitch' }], fx: fx({ delay: { on: true, div: 3, fb: 0.5, mix: 0.3 } }) }),
    P('Wind', 'FX', { gain: 2.6, osc: [o('noise'), off, off], flt: { type: 'bandpass', slope: 12, cut: 0.45, res: 0.7, env: 0 },
      env: { amp: env(0.6, 1, 1, 0.9) }, lfo: [{ wave: 'sine', rate: 0.1, depth: 0.6, dest: 'cutoff' }, { wave: 'tri', rate: 0.08, depth: 0.5, dest: 'pan' }], fx: fx({ reverb: { on: true, size: 0.9, mix: 0.5 } }) }),
  ];
  S.CATEGORIES = ['Dark Techno', 'Bass', 'Lead', 'Pad', 'Keys', 'Pluck', 'Brass', 'Sequenz', 'FX'];
})();
