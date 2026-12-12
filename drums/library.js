'use strict';
/* BB-D Drums – Kits und Rhythmus-Presets für moderne elektronische Musik.
   Pattern-Schreibweise je Spur (16tel): x = Akzent · o = normal · g = leise (Ghost) · r = Ratchet 2× · t = Ratchet 3× · ? = 50 % Chance · . = Pause */
(function () {
  const D = window.BBD;
  const T = (engine, o) => Object.assign({ engine }, o || {});
  // Reihenfolge: kick snare clap rim ch oh ltom htom ride crash perc shaker
  // Sample-Spur aus dem eingebauten Paket: decay 1 = ganzes Sample
  const SM = (file, o) => Object.assign({ engine: 'sample', decay: 1, sample: { name: file.toUpperCase().replace(/_/g, ' '), url: 'samples/dark/' + file + '.wav', start: 0, end: 1, reverse: false, norm: true } }, o || {});
  const KIT = (name, genre, tr, extra) => Object.assign({ name, genre, tracks: tr }, extra || {});

  D.KITS = [
    KIT('909 Techno', 'Techno', [T('kick', { tune: 0, decay: 0.5, tone: 0.45, snap: 0.6, drive: 0.25 }), T('snare', { tone: 0.6, snap: 0.6, decay: 0.4 }), T('clap', { tone: 0.5, decay: 0.45, rev: 0.15 }), T('rim', { tone: 0.5 }),
      T('hat', { decay: 0.3, tone: 0.55, choke: 1 }), T('openhat', { decay: 0.45, tone: 0.5, choke: 1 }), T('tom', { tune: -5, decay: 0.5 }), T('tom', { tune: 3, decay: 0.45 }),
      T('ride', { decay: 0.55, tone: 0.5, level: 0.6 }), T('crash', { decay: 0.7, level: 0.6 }), T('rim', { tune: -7, tone: 0.3, rev: 0.2, dly: 0.25 }), T('shaker', { decay: 0.3 })], { comp: 0.45, revSize: 0.45 }),
    KIT('Hard Techno', 'Hard Techno', [T('kick', { tune: -2, decay: 0.62, tone: 0.3, snap: 0.75, drive: 0.75 }), T('snare', { tone: 0.7, snap: 0.8, decay: 0.35, drive: 0.4 }), T('clap', { tone: 0.55, decay: 0.4, drive: 0.3, rev: 0.2 }), T('rim', { tone: 0.7, drive: 0.4 }),
      T('hat', { decay: 0.22, tone: 0.7, choke: 1 }), T('openhat', { decay: 0.38, tone: 0.65, choke: 1 }), T('tom', { tune: -8, decay: 0.55, drive: 0.4 }), T('tom', { tune: 0, decay: 0.45 }),
      T('ride', { decay: 0.5, tone: 0.7, level: 0.55 }), T('crash', { decay: 0.6, level: 0.55 }), T('zap', { decay: 0.3, tone: 0.6, dly: 0.3 }), T('noise', { decay: 0.2, tone: 0.8, level: 0.5 })], { comp: 0.65, revSize: 0.6 }),
    KIT('House 909', 'House', [T('kick', { tune: 1, decay: 0.45, tone: 0.5, snap: 0.5 }), T('snare', { tone: 0.5, decay: 0.45 }), T('clap', { tone: 0.45, decay: 0.55, rev: 0.25 }), T('rim', { tone: 0.5 }),
      T('hat', { decay: 0.35, tone: 0.45, choke: 1 }), T('openhat', { decay: 0.5, tone: 0.45, choke: 1 }), T('tom', { tune: -4, decay: 0.5 }), T('tom', { tune: 4, decay: 0.45 }),
      T('ride', { decay: 0.6, level: 0.6 }), T('crash', { decay: 0.75, level: 0.6 }), T('cowbell', { decay: 0.3, level: 0.5 }), T('shaker', { decay: 0.35, level: 0.6 })], { comp: 0.35 }),
    KIT('Deep House 808', 'Deep House', [T('kick', { tune: -4, decay: 0.7, tone: 0.65, snap: 0.25 }), T('rim', { tune: -3, decay: 0.4, rev: 0.25 }), T('clap', { tone: 0.35, decay: 0.6, rev: 0.35 }), T('rim', { tone: 0.4 }),
      T('hat', { decay: 0.3, tone: 0.35, choke: 1, level: 0.65 }), T('openhat', { decay: 0.45, tone: 0.35, choke: 1, level: 0.6 }), T('conga', { tune: -5, decay: 0.45 }), T('conga', { tune: 2, decay: 0.4 }),
      T('ride', { decay: 0.6, tone: 0.3, level: 0.5 }), T('crash', { decay: 0.7, level: 0.5 }), T('clave', { level: 0.5, rev: 0.25 }), T('shaker', { decay: 0.4, level: 0.6 })], { comp: 0.3, revSize: 0.55 }),
    KIT('Tech House', 'Tech House', [T('kick', { tune: 0, decay: 0.48, tone: 0.5, snap: 0.55, drive: 0.15 }), T('snare', { tone: 0.55, decay: 0.3 }), T('clap', { tone: 0.6, decay: 0.4, rev: 0.15 }), T('rim', { tone: 0.6, dly: 0.2 }),
      T('hat', { decay: 0.25, tone: 0.6, choke: 1 }), T('openhat', { decay: 0.4, tone: 0.55, choke: 1 }), T('conga', { tune: -3, decay: 0.4 }), T('conga', { tune: 4, decay: 0.35 }),
      T('ride', { decay: 0.5, level: 0.5 }), T('crash', { decay: 0.7, level: 0.55 }), T('cowbell', { tune: -2, decay: 0.25, level: 0.45 }), T('shaker', { decay: 0.3, level: 0.65 })], { comp: 0.5 }),
    KIT('Minimal Click', 'Minimal', [T('kick', { tune: 2, decay: 0.35, tone: 0.3, snap: 0.7 }), T('rim', { tune: 2, decay: 0.3 }), T('clap', { tone: 0.7, decay: 0.3, rev: 0.2 }), T('clave', { level: 0.6 }),
      T('hat', { decay: 0.12, tone: 0.75, choke: 1, level: 0.6 }), T('openhat', { decay: 0.3, tone: 0.7, choke: 1, level: 0.55 }), T('tom', { tune: -2, decay: 0.3 }), T('tom', { tune: 7, decay: 0.25 }),
      T('ride', { decay: 0.4, tone: 0.7, level: 0.45 }), T('crash', { decay: 0.5, level: 0.45 }), T('zap', { decay: 0.15, tone: 0.4, dly: 0.35, level: 0.5 }), T('shaker', { decay: 0.2, tone: 0.7, level: 0.55 })], { comp: 0.35, dlyDiv: 2, dlyFb: 0.45 }),
    KIT('Trance', 'Trance', [T('kick', { tune: 1, decay: 0.55, tone: 0.45, snap: 0.6, drive: 0.3 }), T('snare', { tone: 0.65, snap: 0.7, decay: 0.45, rev: 0.25 }), T('clap', { tone: 0.55, decay: 0.55, rev: 0.35 }), T('rim', { tone: 0.6 }),
      T('hat', { decay: 0.25, tone: 0.6, choke: 1 }), T('openhat', { decay: 0.42, tone: 0.6, choke: 1 }), T('tom', { tune: -3, decay: 0.5 }), T('tom', { tune: 5, decay: 0.45 }),
      T('ride', { decay: 0.6, tone: 0.6, level: 0.55 }), T('crash', { decay: 0.85, level: 0.6, rev: 0.2 }), T('noise', { decay: 0.6, tone: 0.5, level: 0.45 }), T('shaker', { decay: 0.3 })], { comp: 0.5, revSize: 0.65 }),
    KIT('Electro 808', 'Electro', [T('kick', { tune: -3, decay: 0.75, tone: 0.7, snap: 0.3 }), T('snare', { tune: 2, tone: 0.45, snap: 0.55, decay: 0.35 }), T('clap', { tone: 0.45, decay: 0.45 }), T('rim', { tone: 0.5 }),
      T('hat', { decay: 0.2, tone: 0.5, choke: 1 }), T('openhat', { decay: 0.35, tone: 0.5, choke: 1 }), T('tom', { tune: -5, decay: 0.55 }), T('tom', { tune: 2, decay: 0.5 }),
      T('cowbell', { decay: 0.35, level: 0.55 }), T('crash', { decay: 0.6, level: 0.5 }), T('zap', { decay: 0.25, tone: 0.5 }), T('clave', { level: 0.5 })], { comp: 0.3 }),
    KIT('Breaks', 'Breakbeat', [T('kick', { tune: -1, decay: 0.45, tone: 0.55, snap: 0.5, drive: 0.35 }), T('snare', { tune: 1, tone: 0.55, snap: 0.75, decay: 0.45, drive: 0.25 }), T('clap', { tone: 0.5, decay: 0.4 }), T('rim', { tone: 0.5 }),
      T('hat', { decay: 0.3, tone: 0.45, choke: 1, drive: 0.2 }), T('openhat', { decay: 0.45, tone: 0.45, choke: 1 }), T('tom', { tune: -4, decay: 0.45 }), T('tom', { tune: 3, decay: 0.4 }),
      T('ride', { decay: 0.55, level: 0.55 }), T('crash', { decay: 0.7, level: 0.55 }), T('conga', { decay: 0.35, level: 0.5 }), T('shaker', { decay: 0.3 })], { comp: 0.55 }),
    KIT('Industrial', 'Industrial', [T('kick', { tune: -5, decay: 0.7, tone: 0.25, snap: 0.8, drive: 0.9 }), T('noise', { decay: 0.35, tone: 0.6, snap: 0.6, drive: 0.6 }), T('clap', { tone: 0.65, decay: 0.5, drive: 0.6, rev: 0.3 }), T('zap', { decay: 0.2, tone: 0.3 }),
      T('hat', { decay: 0.2, tone: 0.8, choke: 1, drive: 0.4 }), T('openhat', { decay: 0.35, tone: 0.8, choke: 1 }), T('tom', { tune: -10, decay: 0.6, drive: 0.6 }), T('tom', { tune: -3, decay: 0.5, drive: 0.5 }),
      T('ride', { decay: 0.45, tone: 0.8, level: 0.5 }), T('crash', { decay: 0.6, level: 0.5, drive: 0.3 }), T('noise', { decay: 0.15, tone: 0.9, level: 0.45, dly: 0.3 }), T('shaker', { decay: 0.2, tone: 0.8 })], { comp: 0.75, revSize: 0.75 }),
    /* ---- DARK TECHNO: hochwertiges Sample-Paket (samples/dark, im Projekt selbst erzeugt, Kicks auf A gestimmt) ---- */
    KIT('Dark Peak Time', 'Dark Techno', [SM('kick_peak'), SM('snare_tight', { level: 0.6 }), SM('clap_room', { level: 0.75, rev: 0.1 }), SM('rim_dark', { level: 0.55, dly: 0.25 }),
      SM('hat_closed', { level: 0.55, choke: 1 }), SM('hat_open', { level: 0.55, choke: 1 }), SM('tom_dark', { level: 0.7 }), SM('tom_dark', { tune: 5, level: 0.6 }),
      SM('ride', { level: 0.4 }), SM('crash_noise', { level: 0.45 }), SM('perc_metal', { level: 0.45, rev: 0.15 }), SM('shaker', { level: 0.45 })], { comp: 0.5, revSize: 0.55 }),
    KIT('Rumble Techno', 'Dark Techno', [SM('kick_rumble'), SM('snare_tight', { level: 0.55 }), SM('clap_dark', { level: 0.7, rev: 0.15 }), SM('rim_dark', { level: 0.5, dly: 0.3 }),
      SM('hat_closed', { level: 0.68, choke: 1 }), SM('hat_open_long', { level: 0.66, choke: 1 }), SM('tom_dark', { level: 0.65 }), SM('perc_wood', { level: 0.5, dly: 0.2 }),
      SM('ride', { level: 0.4 }), SM('fx_impact', { level: 0.6 }), SM('perc_metal', { tune: -2, level: 0.45 }), SM('shaker', { level: 0.45 })], { comp: 0.55, revSize: 0.6 }),
    KIT('Hard Groove Dark', 'Dark Techno', [SM('kick_hard', { level: 0.85 }), SM('snare_tight', { level: 0.6, drive: 0.25 }), SM('clap_tight', { level: 0.75 }), SM('rim_dark', { level: 0.55 }),
      SM('hat_closed', { level: 0.55, choke: 1 }), SM('hat_open', { level: 0.55, choke: 1 }), SM('tom_dark', { tune: -3, level: 0.65 }), SM('tom_dark', { tune: 3, level: 0.6 }),
      SM('ride', { level: 0.45 }), SM('crash_noise', { level: 0.45 }), SM('perc_wood', { level: 0.5 }), SM('shaker', { level: 0.5 })], { comp: 0.65, revSize: 0.5 }),
    KIT('Hypnotic Deep', 'Dark Techno', [SM('kick_deep'), SM('rim_dark', { level: 0.5, rev: 0.2 }), SM('clap_dark', { level: 0.65, rev: 0.3 }), SM('perc_wood', { level: 0.45, dly: 0.3 }),
      SM('hat_soft', { level: 0.5, choke: 1 }), SM('hat_open', { level: 0.45, choke: 1 }), SM('tom_dark', { level: 0.6 }), SM('perc_metal', { level: 0.4, rev: 0.25 }),
      SM('ride', { level: 0.35 }), SM('fx_sweep', { level: 0.5 }), SM('stab_dark', { level: 0.5, dly: 0.25 }), SM('shaker', { level: 0.4 })], { comp: 0.45, revSize: 0.75, dlyDiv: 3, dlyFb: 0.45 }),
  ];

  /* Rhythmen: s = Spuren (fehlende = leer); kit = passendes Kit */
  const P = (name, genre, bpm, kit, s, extra) => Object.assign({ name, genre, bpm, kit, s, swing: 0, len: 16 }, extra || {});
  D.PATTERNS = [
    // ---- DARK TECHNO (Sample-Kits) ----
    P('Dark Peak Time', 'Dark Techno', 129, 'Dark Peak Time', { kick: 'x...x...x...x...', clap: '....x.......x...', ch: 'gog.gog.gog.gogo', oh: '..x...x...x...x.', ride: '..g...g...g...g.', perc: '.......o......?.', shaker: 'g.g.g.g.g.g.g.g.' }),
    P('Rumble Roller', 'Dark Techno', 129, 'Rumble Techno', { kick: 'x...x...x...x...', clap: '............x...', ch: 'gogxgogxgogxgogx', oh: '..o...o...o...o.', rim: 'g..g..g..g..g.g.', htom: '...o.....o...o..', perc: '......g.......g.' }),
    P('Rumble Drop', 'Dark Techno', 129, 'Rumble Techno', { kick: 'x...x...x...x...x...x...x...x...', clap: '....x.......x.......x.......x...', ch: 'gogxgogxgogxgogxgogxgogxgogxgogx', oh: '..o...o...o...o...o...o...o...o.', crash: 'x...............................', perc: '......g.......g.......g.....g.g.' }, { len: 32 }),
    P('Hypnotic Stab', 'Dark Techno', 128, 'Hypnotic Deep', { kick: 'x...x...x...x...', snare: 'g.g..g.g..g..g.g', clap: '....o.......o...', ch: '..o...o...o...o.', oh: '......g.......g.', perc: '...x......o.....', shaker: 'gogogogogogogogo' }),
    P('Hypnotic Build', 'Dark Techno', 128, 'Hypnotic Deep', { kick: 'x...x...x...x...x...x...x.x.xxxx', clap: '....o.......o.......o.o.o.o.oooo', ch: '..o...o...o...o...o...o...o...o.', crash: 'x...............................', snare: 'g.g..g.g..g..g.gg.g..g.g..g..g.g' }, { len: 32 }),
    P('Hard Groove Dark', 'Dark Techno', 133, 'Hard Groove Dark', { kick: 'x...x...x...x...', clap: '....x.......x...', ch: 'xgxgxgxgxgxgxgxg', oh: '..x...x...x...x.', rim: 'o..o..o...o..o..', ltom: '......o.......o.', htom: '...........o....', perc: 'g.g...g.g.g...g.' }),
    P('Broken Peak', 'Dark Techno', 129, 'Dark Peak Time', { kick: 'x...x...x...x..g', snare: '.......g.g.....g', clap: '....x..g....x...', ch: 'xxgxxgxgxxgxxgxg', oh: '..o.......o.....', perc: 'o..o..o...o..o..' }),
    // ---- TECHNO ----
    P('Peak Time', 'Techno', 132, '909 Techno', { kick: 'x...x...x...x...', clap: '....x.......x...', ch: 'gog.gog.gog.gog.', oh: '..x...x...x...x.', ride: '..o...o...o...o.', perc: '...g..g....g..g.' }),
    P('Rolling Techno', 'Techno', 134, '909 Techno', { kick: 'x...x...x...x...', ch: 'oxoxoxoxoxoxoxox', oh: '..o...o...o...o.', rim: 'g..g..g..g..g.g.', perc: '.....o.......o..' }),
    P('Hypnotic', 'Techno', 130, '909 Techno', { kick: 'x...x...x...x...', ch: '..o...o...o...o.', rim: 'g.g..g.g..g..g.g', perc: '...o.......o....', shaker: 'gogogogogogogogo' }),
    P('Hard Groove', 'Techno', 138, 'Hard Techno', { kick: 'x...x...x...x...', clap: '....x.......x...', ch: 'xgxgxgxgxgxgxgxg', oh: '..x...x...x...x.', rim: 'o..o..o...o..o..', ltom: '......o.......o.', htom: '...........o....' }),
    P('Hard Techno 150', 'Hard Techno', 150, 'Hard Techno', { kick: 'x...x...x...x...', clap: '....x.......x...', ch: '..x...x...x...x.', oh: '..o...o...o...o.', perc: 'x.o.x.o.x.o.x.oo', shaker: 'gggggggggggggggg' }),
    P('Industrial Stomp', 'Industrial', 140, 'Industrial', { kick: 'x...x...x..xx...', snare: '....x.......x...', clap: '............x...', ch: 'oooooooooooooooo', ltom: '.......o......o.', perc: '..o...?...o...?.' }),
    P('Acid Techno', 'Techno', 136, '909 Techno', { kick: 'x...x...x...x...', clap: '....x.......x...', ch: 'xoxoxoxoxoxoxoxo', oh: '..x...x...x...x.', perc: '.o..o..o..o..o..' }),
    P('Melodic Techno', 'Melodic Techno', 124, 'Trance', { kick: 'x...x...x...x...', clap: '....o.......o...', ch: '..o...o...o...o.', shaker: 'gogogogogogogogo', ride: '..g...g...g...g.', perc: '.......g.......?' }),
    P('Detroit', 'Techno', 128, '909 Techno', { kick: 'x...x...x...x...', clap: '....x.......x...', ch: 'oooooooooooooooo', oh: '..x...x...x...x.', perc: 'x..x..x...x..x..' }),
    P('Techno Rumble Build', 'Techno', 132, '909 Techno', { kick: 'x...x...x...x...x...x...x...x...', clap: '....x.......x.......x...xoxoxxxx', ch: 'oxoxoxoxoxoxoxoxoxoxoxoxoxoxoxox', crash: 'x...............................' }, { len: 32 }),
    // ---- HOUSE ----
    P('Classic House', 'House', 124, 'House 909', { kick: 'x...x...x...x...', clap: '....x.......x...', ch: 'g.o.g.o.g.o.g.o.', oh: '..x...x...x...x.', shaker: 'gogogogogogogogo' }, { swing: 0.12 }),
    P('Deep House', 'Deep House', 120, 'Deep House 808', { kick: 'x...x...x...x...', snare: '....o.......o...', clap: '....g.......g..g', ch: '..o...o...o...o.', oh: '......o.......o.', perc: '...o..o....o....', shaker: 'gogogogogogogogo' }, { swing: 0.2 }),
    P('Garage House', 'House', 126, 'House 909', { kick: 'x...x...x...x...', clap: '....x.......x...', ch: 'o.ogo.ogo.ogo.og', oh: '..x...x...x...xo', ltom: '...........o....' }, { swing: 0.25 }),
    P('Jackin House', 'House', 126, 'House 909', { kick: 'x...x...x..ox...', clap: '....x.......x.x.', ch: 'x.ox.ox.x.ox.ox.', oh: '..x...x...x...x.', perc: '..o.....o.o.....' }, { swing: 0.22 }),
    P('Afro House', 'Afro House', 122, 'Deep House 808', { kick: 'x...x...x...x...', snare: '......o.......o.', ch: 'g.og..og.og..og.', ltom: 'o..o..o...o.....', htom: '..o..o...o..o.o.', perc: 'o..oo.o.o.o.oo..', shaker: 'gogogogogogogogo' }, { swing: 0.12 }),
    P('Disco House', 'House', 122, 'House 909', { kick: 'x...x...x...x...', clap: '....x.......x...', ch: 'oooooooooooooooo', oh: '..x...x...x...x.', perc: 'x.x.x.x.x.x.x.x.' }, { swing: 0.08 }),
    P('Progressive House', 'Progressive', 124, 'Trance', { kick: 'x...x...x...x...', clap: '....x.......x...', ch: '..o...o...o...o.', shaker: 'gogogogogogogogo', ride: 'o.o.o.o.o.o.o.o.' }),
    // ---- TECH HOUSE ----
    P('Tech House Groove', 'Tech House', 126, 'Tech House', { kick: 'x...x...x...x...', clap: '....x.......x...', ch: 'xgogxgogxgogxgog', oh: '..x...x...x...x.', rim: '...o..o....o..o.', shaker: 'gogogogogogogogo' }, { swing: 0.1 }),
    P('Tech House Shuffle', 'Tech House', 125, 'Tech House', { kick: 'x...x...x...x...', clap: '....x.......x...', ch: 'x.ogx.ogx.ogx.og', oh: '..o...o...o...o.', perc: '.o.....o.o......', shaker: 'gogogogogogogogo' }, { swing: 0.18 }),
    P('Latin Tech', 'Tech House', 126, 'Tech House', { kick: 'x...x...x...x...', clap: '....o.......o...', ch: 'g.o.g.o.g.o.g.o.', ltom: 'o..o..o...o.o...', htom: '.o.o..o..o.o..o.', perc: '..o.....o.o.....' }, { swing: 0.12 }),
    P('Bounce', 'Tech House', 127, 'Tech House', { kick: 'x...x...x...x..o', clap: '....x.......x...', ch: 'xxoxxxoxxxoxxxox', oh: '..x...x...x...x.', rim: 'o..o..o..o..o...' }),
    P('Minimal', 'Minimal', 124, 'Minimal Click', { kick: 'x...x...x...x...', rim: '...o.......o..o.', clap: '............o...', ch: 'g.g.g.ggg.g.g.gg', perc: '.......o.......?', shaker: '..g...g...g...g.' }, { swing: 0.1 }),
    // ---- TRANCE ----
    P('Uplifting Trance', 'Trance', 138, 'Trance', { kick: 'x...x...x...x...', clap: '....x.......x...', ch: 'oxoxoxoxoxoxoxox', oh: '..x...x...x...x.', ride: '..o...o...o...o.' }),
    P('Psy Trance', 'Psytrance', 142, 'Trance', { kick: 'x...x...x...x...', ch: '..x...x...x...x.', oh: '...o.......o....', perc: 'o.o.o.o.o.o.o.o.', shaker: 'gogogogogogogogo' }),
    P('Trance Build', 'Trance', 138, 'Trance', { kick: 'x...x...x...x...x...x...x...x...', snare: '....x.......x.......x.x.xxxxtttt', ch: 'oxoxoxoxoxoxoxoxoxoxoxoxoxoxoxox', crash: 'x...............................' }, { len: 32 }),
    // ---- ANDERE ----
    P('UK Garage 2-Step', 'UK Garage', 132, 'House 909', { kick: 'x.....o...x.....', snare: '....x.......x...', ch: 'o.o.o.oo.oo.o.o.', oh: '......o.......o.', rim: '..o.....o..o....' }, { swing: 0.3 }),
    P('Breakbeat', 'Breakbeat', 130, 'Breaks', { kick: 'x.........x.....', snare: '....x.......x...', ch: 'x.x.x.x.x.x.x.x.', oh: '......o.......o.', ltom: '...............g' }),
    P('Electro', 'Electro', 128, 'Electro 808', { kick: 'x..x..x...x.....', snare: '....x.......x...', ch: 'x.xxx.xxx.xxx.xx', perc: '..o.....o.o.....', clap: '............o...' }),
    P('Drum & Bass', 'Drum & Bass', 174, 'Breaks', { kick: 'x.........x.....', snare: '....x.......x...', ch: 'o.o.o.o.o.o.o.o.', ride: '..o...o...o...o.', shaker: 'gogogogogogogogo' }),
    P('Dubstep Halftime', 'Dubstep', 140, 'Hard Techno', { kick: 'x.........o.....', snare: '........x.......', ch: 'o.o.o.o.o.o.o.o.', oh: '......o.......o.' }),
    P('Hardstyle', 'Hardstyle', 150, 'Hard Techno', { kick: 'x...x...x...x...', clap: '....x.......x...', ch: '..x...x...x...x.', crash: 'x...............' }),
    P('Big Room', 'Big Room', 128, 'Trance', { kick: 'x...x...x...x...', snare: '....x.......x...', clap: '....x.......x...', oh: '..x...x...x...x.', crash: 'x...............' }),
    P('Lo-Fi Beat', 'Lo-Fi', 88, 'Breaks', { kick: 'x.....x...x.....', snare: '....x.......x...', ch: 'o.o.o.o.o.o.o.og', rim: '..........g.....' }, { swing: 0.3 }),
    P('Fill: Snare Roll', 'Fills', 128, '909 Techno', { kick: 'x...x...x...x...', snare: '....x...o.o.xoxx', crash: '' }),
    P('Fill: Tom Run', 'Fills', 128, '909 Techno', { kick: 'x...x...x...x...', ltom: '............o.oo', htom: '........o.o.....', clap: '....x...........' }),
  ];

  const TRACK_IDS = D.TRACKS.map((t) => t.id);
  /* Pattern-String → Step-Daten */
  D.parsePattern = function (p) {
    const len = p.len || 16;
    return TRACK_IDS.map((id) => {
      const str = p.s[id] || '';
      return Array.from({ length: 64 }, (_, i) => {
        if (i >= len) return null;
        const c = str[i % Math.max(1, str.length)];
        if (!str || c == null || c === '.') return null;
        const v = { x: 1, o: 0.72, g: 0.42, r: 0.8, t: 0.75, '?': 0.7 }[c];
        if (v == null) return null;
        return { v, p: c === '?' ? 0.5 : 1, r: c === 'r' ? 2 : c === 't' ? 3 : 1 };
      });
    });
  };
})();
