'use strict';
/* BUMBUM Beat – Sound-Bibliothek: Kategorien und Klänge (eigene Samples aus samples/dark + Synth-Drums der BB-D Engine). */
(function () {
  const D = window.BBD;
  const SM = (file, o) => Object.assign({ engine: 'sample', decay: 1, sample: { name: file, url: 'samples/dark/' + file + '.wav', start: 0, end: 1, reverse: false, norm: true } }, o || {});
  const SY = (engine, o) => Object.assign(D.defaultTrack(engine), o || {});

  const B = window.BEAT = window.BEAT || {};
  B.CATS = [
    { id: 'kick', label: 'KICK' }, { id: 'rumble', label: 'RUMBLE' }, { id: 'bass', label: 'BASS' }, { id: 'clap', label: 'CLAP' },
    { id: 'snare', label: 'SNARE' }, { id: 'hat', label: 'HAT' }, { id: 'ohat', label: 'OPEN HAT' }, { id: 'perc', label: 'PERC' }, { id: 'fx', label: 'FX' },
  ];
  const S = (id, cat, name, kind, track) => ({ id, cat, name, kind, track });
  B.SOUNDS = [
    // KICK
    S('k-hard', 'kick', 'Hard Kick', 'Sample', SM('kick_hard', { level: 0.9 })),
    S('k-peak', 'kick', 'Peak Kick', 'Sample', SM('kick_peak')),
    S('k-rumble', 'kick', 'Rumble Kick', 'Sample', SM('kick_rumble')),
    S('k-deep', 'kick', 'Deep Kick', 'Sample', SM('kick_deep')),
    S('k-schranz', 'kick', 'Schranz Kick', 'Synth', SY('kick', { tune: -2, decay: 0.55, tone: 0.25, snap: 0.85, drive: 0.95, level: 0.8 })),
    S('k-909', 'kick', '909 Kick', 'Synth', SY('kick', { decay: 0.5, tone: 0.45, snap: 0.6, drive: 0.25 })),
    S('k-808', 'kick', '808 Kick', 'Synth', SY('kick', { tune: -3, decay: 0.75, tone: 0.7, snap: 0.3 })),
    // RUMBLE
    S('r-dist', 'rumble', 'Distorted Rumble', 'Sample', SM('rumble_dist', { level: 0.75 })),
    S('r-hard', 'rumble', 'Hard Rumble', 'Sample', SM('rumble_hard', { level: 0.72 })),
    S('r-soft', 'rumble', 'Soft Rumble', 'Sample', SM('rumble_soft', { level: 0.75 })),
    S('r-long', 'rumble', 'Long Rumble', 'Sample', SM('rumble_long', { level: 0.7 })),
    S('r-synth', 'rumble', 'Synth Rumble', 'Synth', SY('tom', { tune: -17, decay: 0.32, tone: 0.1, snap: 0, drive: 0.8, filter: -0.35, rev: 0.25, level: 0.75 })),
    // BASS
    S('b-sub', 'bass', 'Sub Bass', 'Sample', SM('bass_sub', { level: 0.75 })),
    S('b-reese', 'bass', 'Reese Bass', 'Sample', SM('bass_reese', { level: 0.72 })),
    S('b-acid', 'bass', 'Acid Bass', 'Sample', SM('bass_acid', { level: 0.6 })),
    S('b-dist', 'bass', 'Distorted Bass', 'Sample', SM('bass_dist', { level: 0.6 })),
    // CLAP
    S('c-room', 'clap', 'Room Clap', 'Sample', SM('clap_room', { level: 0.75 })),
    S('c-dark', 'clap', 'Dark Clap', 'Sample', SM('clap_dark', { level: 0.75, rev: 0.1 })),
    S('c-tight', 'clap', 'Tight Clap', 'Sample', SM('clap_tight', { level: 0.75 })),
    S('c-909', 'clap', '909 Clap', 'Synth', SY('clap', { tone: 0.5, decay: 0.45, rev: 0.15 })),
    S('c-ind', 'clap', 'Industrial Clap', 'Synth', SY('clap', { tone: 0.65, decay: 0.5, drive: 0.6, rev: 0.3 })),
    // SNARE
    S('s-tight', 'snare', 'Tight Snare', 'Sample', SM('snare_tight', { level: 0.65 })),
    S('s-rim', 'snare', 'Dark Rim', 'Sample', SM('rim_dark', { level: 0.6 })),
    S('s-909', 'snare', '909 Snare', 'Synth', SY('snare', { tone: 0.6, snap: 0.6, decay: 0.4 })),
    S('s-hard', 'snare', 'Hard Snare', 'Synth', SY('snare', { tone: 0.7, snap: 0.8, decay: 0.35, drive: 0.4 })),
    // HAT
    S('h-closed', 'hat', 'Closed Hat', 'Sample', SM('hat_closed', { level: 0.6, choke: 1 })),
    S('h-soft', 'hat', 'Soft Hat', 'Sample', SM('hat_soft', { level: 0.6, choke: 1 })),
    S('h-909', 'hat', '909 Hat', 'Synth', SY('hat', { decay: 0.3, tone: 0.55, choke: 1 })),
    S('h-tick', 'hat', 'Tick Hat', 'Synth', SY('hat', { decay: 0.12, tone: 0.8, choke: 1, level: 0.65 })),
    S('h-shaker', 'hat', 'Shaker', 'Sample', SM('shaker', { level: 0.55 })),
    // OPEN HAT
    S('o-open', 'ohat', 'Open Hat', 'Sample', SM('hat_open', { level: 0.6, choke: 1 })),
    S('o-long', 'ohat', 'Long Open Hat', 'Sample', SM('hat_open_long', { level: 0.58, choke: 1 })),
    S('o-909', 'ohat', '909 Open Hat', 'Synth', SY('openhat', { decay: 0.45, tone: 0.5, choke: 1 })),
    S('o-ride', 'ohat', 'Ride', 'Sample', SM('ride', { level: 0.45 })),
    // PERC
    S('p-metal', 'perc', 'Metal Hit', 'Sample', SM('perc_metal', { level: 0.5 })),
    S('p-wood', 'perc', 'Wood Block', 'Sample', SM('perc_wood', { level: 0.55 })),
    S('p-tom', 'perc', 'Dark Tom', 'Sample', SM('tom_dark', { level: 0.65 })),
    S('p-stab', 'perc', 'Dark Stab', 'Sample', SM('stab_dark', { level: 0.55 })),
    S('p-cow', 'perc', 'Cowbell', 'Synth', SY('cowbell', { decay: 0.3, level: 0.55 })),
    S('p-conga', 'perc', 'Conga', 'Synth', SY('conga', { decay: 0.4 })),
    S('p-clave', 'perc', 'Clave', 'Synth', SY('clave', { level: 0.6 })),
    S('p-zap', 'perc', 'Zap', 'Synth', SY('zap', { decay: 0.25, tone: 0.5, level: 0.6 })),
    // FX
    S('f-impact', 'fx', 'Impact', 'Sample', SM('fx_impact', { level: 0.6 })),
    S('f-crash', 'fx', 'Crash', 'Sample', SM('crash_noise', { level: 0.5 })),
    S('f-sweep', 'fx', 'Sweep (2 Takte)', 'Sample', SM('fx_sweep', { level: 0.55 })),
    S('f-noise', 'fx', 'Noise Burst', 'Synth', SY('noise', { decay: 0.3, tone: 0.7, level: 0.5 })),
  ];
  B.sound = (id) => B.SOUNDS.find((s) => s.id === id) || B.SOUNDS[0];

  /* Pattern-Vorlagen: Schritt für Schritt zum Techno-Groove (x = Schlag) */
  const ROWS = ['k-hard', 'r-dist', 'c-room', 'h-closed', 'o-open', 'p-metal'];
  const PR = (name, bpm, tip, pat, rows) => ({ name, bpm, tip, pat, rows: rows || ROWS });
  B.PRESETS = [
    PR('Schritt 1 · Kick', 152, 'Die Kick auf jede Zählzeit – das Fundament', ['x...x...x...x...']),
    PR('Schritt 2 · + Rumble', 152, 'Rumble zwischen die Kicks – der Groove fängt an zu rollen', ['x...x...x...x...', '..xx..xx..xx..xx']),
    PR('Schritt 3 · + Clap', 152, 'Clap auf 2 und 4 gibt dem Beat Halt', ['x...x...x...x...', '..xx..xx..xx..xx', '....x.......x...']),
    PR('Schritt 4 · + Hats', 152, 'Offene Hat auf die Offbeats, geschlossene als Antrieb', ['x...x...x...x...', '..xx..xx..xx..xx', '....x.......x...', 'x.x.x.x.x.x.x.x.', '..x...x...x...x.']),
    PR('Schritt 5 · Full Schranz', 154, 'Percussion dazu – volle Energie', ['x...x...x...x...', '..xx..xx..xx..xx', '....x.......x...', 'xxxxxxxxxxxxxxxx', '..x...x...x...x.', '.x..x..x..x..x.x']),
    PR('Peak Time 129', 129, 'Klassischer Peak-Time-Techno mit Rumble-Kick', ['x...x...x...x...', '..x...x...x...x.', '....x.......x...', 'xx.xxx.xxx.xxx.x', '..x...x...x...x.', '.......x......x.'], ['k-rumble', 'r-soft', 'c-room', 'h-closed', 'o-open', 'p-metal']),
    PR('Rolling Bass 132', 132, 'Bass auf die 16tel zwischen den Kicks', ['x...x...x...x...', '.xxx.xxx.xxx.xxx', '....x.......x...', '..x...x...x...x.', '', '...x.......x....'], ['k-peak', 'b-sub', 'c-tight', 'h-closed', 'o-open', 'p-wood']),
    PR('Hypnotic 128', 128, 'Wenig Elemente, viel Raum – hypnotisch', ['x...x...x...x...', '..x...x...x...x.', '', 'x.x.x.x.x.x.x.x.', '', '...x......x.....'], ['k-deep', 'r-long', 'c-dark', 'h-soft', 'o-open', 'p-stab']),
    PR('Hard Groove 140', 140, 'Tom- und Rim-Groove über der Kick', ['x...x...x...x...', '..x...x...x...x.', '....x.......x...', 'xxxxxxxxxxxxxxxx', '..x...x...x...x.', 'x..x..x...x..x..'], ['k-schranz', 'r-hard', 'c-tight', 'h-tick', 'o-909', 'p-tom']),
  ];
  B.DEFAULT_PRESET = 1;
})();
