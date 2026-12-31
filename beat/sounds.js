'use strict';
/* BUMBUM Beat – Sound-Bibliothek, Genre-Vorlagen und Launchpad-Parts.
   Samples: samples/dark (Dark-Techno-Pack) + samples/lib (House, Tech House, Electro, Techno, Vocals, FX).
   Alle tonalen Sounds stehen in A-Moll. */
(function () {
  const D = window.BBD;
  const B = window.BEAT = window.BEAT || {};

  B.STYLES = [
    { id: 'all', label: 'ALLE' }, { id: 'house', label: 'HOUSE' }, { id: 'tech', label: 'TECH HOUSE' },
    { id: 'techno', label: 'TECHNO' }, { id: 'electro', label: 'ELECTRO' },
  ];
  B.CATS = [
    { id: 'kick', label: 'KICK' }, { id: 'rumble', label: 'RUMBLE' }, { id: 'bass', label: 'BASS' }, { id: 'clap', label: 'CLAP' },
    { id: 'snare', label: 'SNARE' }, { id: 'hat', label: 'HAT' }, { id: 'ohat', label: 'OPEN HAT' }, { id: 'cym', label: 'RIDE/CRASH' },
    { id: 'perc', label: 'PERC' }, { id: 'stab', label: 'CHORDS' }, { id: 'vox', label: 'VOCALS' }, { id: 'fx', label: 'FX' },
    { id: 'mine', label: 'MEINE' },
  ];
  const LVL = { kick: 0.86, rumble: 0.72, bass: 0.7, clap: 0.72, snare: 0.66, hat: 0.56, ohat: 0.56, cym: 0.48, perc: 0.56, stab: 0.52, vox: 0.62, fx: 0.52, mine: 0.8 };
  const CHOKE = { hat: 1, ohat: 1 };

  /* [id, Kategorie, Name, Datei ('d/..' = Dark-Pack, sonst lib), Stile, Extras] */
  const T = [
    // KICK
    ['k-house', 'kick', 'House Kick 909', 'kick_house_909', 'house tech'],
    ['k-deephouse', 'kick', 'Deep House Kick', 'kick_house_deep', 'house'],
    ['k-techhouse', 'kick', 'Tech House Kick', 'kick_techhouse', 'tech house'],
    ['k-808', 'kick', 'Electro 808 Boom', 'kick_electro_808', 'electro', { level: 0.8 }],
    ['k-punch', 'kick', 'Electro Punch', 'kick_electro_punch', 'electro tech'],
    ['k-detroit', 'kick', 'Detroit Kick', 'kick_detroit', 'techno'],
    ['k-bigroom', 'kick', 'Big Room Kick', 'kick_bigroom', 'electro house'],
    ['k-lofi', 'kick', 'Lo-Fi Kick', 'kick_lofi', 'house'],
    ['k-hard', 'kick', 'Hard Techno Kick', 'd/kick_hard', 'techno', { level: 0.9 }],
    ['k-peak', 'kick', 'Peak Time Kick', 'd/kick_peak', 'techno'],
    ['k-rumble', 'kick', 'Rumble Kick', 'd/kick_rumble', 'techno'],
    ['k-deep', 'kick', 'Hypnotic Kick', 'd/kick_deep', 'techno'],
    // RUMBLE
    ['r-dist', 'rumble', 'Distorted Rumble', 'd/rumble_dist', 'techno'],
    ['r-hard', 'rumble', 'Hard Rumble', 'd/rumble_hard', 'techno'],
    ['r-soft', 'rumble', 'Soft Rumble', 'd/rumble_soft', 'techno tech'],
    ['r-long', 'rumble', 'Long Rumble', 'd/rumble_long', 'techno'],
    // BASS
    ['b-organ', 'bass', 'Organ Bass', 'bass_organ', 'house'],
    ['b-deephouse', 'bass', 'Deep House Bass', 'bass_deephouse', 'house'],
    ['b-techhouse', 'bass', 'Rolling Tech Bass', 'bass_techhouse', 'tech'],
    ['b-square', 'bass', 'Electro Square', 'bass_electro_square', 'electro'],
    ['b-wobble', 'bass', 'Wobble Bass', 'bass_wobble', 'electro'],
    ['b-808', 'bass', '808 Long', 'bass_808_long', 'electro'],
    ['b-fm', 'bass', 'FM Bass', 'bass_fm', 'electro tech'],
    ['b-pluck', 'bass', 'Pluck Bass', 'bass_pluck', 'house tech'],
    ['b-sub', 'bass', 'Sub Bass', 'd/bass_sub', 'techno house'],
    ['b-reese', 'bass', 'Reese Bass', 'd/bass_reese', 'techno electro'],
    ['b-acid', 'bass', 'Acid Bass', 'd/bass_acid', 'techno'],
    ['b-dist', 'bass', 'Distorted Bass', 'd/bass_dist', 'techno'],
    // CLAP
    ['c-house', 'clap', 'House Clap 909', 'clap_house_909', 'house tech'],
    ['c-big', 'clap', 'Big Reverb Clap', 'clap_big_reverb', 'house electro'],
    ['c-snap', 'clap', 'Finger Snap', 'clap_snap', 'tech house'],
    ['c-electro', 'clap', 'Gated Clap', 'clap_electro', 'electro'],
    ['c-layer', 'clap', 'Layered Clap', 'clap_layered', 'tech house'],
    ['c-room', 'clap', 'Room Clap', 'd/clap_room', 'techno'],
    ['c-dark', 'clap', 'Dark Clap', 'd/clap_dark', 'techno'],
    ['c-tight', 'clap', 'Tight Clap', 'd/clap_tight', 'techno tech'],
    // SNARE
    ['s-house', 'snare', 'House Snare', 'snare_house', 'house'],
    ['s-808', 'snare', '808 Snare', 'snare_808', 'electro'],
    ['s-rimshot', 'snare', 'Rimshot', 'snare_rimshot', 'tech electro'],
    ['s-gated', 'snare', 'Gated 80s Snare', 'snare_gated', 'electro'],
    ['s-lofi', 'snare', 'Lo-Fi Snare', 'snare_lofi', 'house'],
    ['s-tight', 'snare', 'Tight Snare', 'd/snare_tight', 'techno'],
    ['s-rim', 'snare', 'Dark Rim', 'd/rim_dark', 'techno'],
    // HAT
    ['h-909', 'hat', '909 Closed Hat', 'hat_909_closed', 'house tech techno'],
    ['h-808', 'hat', '808 Closed Hat', 'hat_808_closed', 'electro'],
    ['h-tick', 'hat', 'Tick Hat', 'hat_tick', 'techno tech'],
    ['h-shuffle', 'hat', 'Shuffle Hat', 'hat_shuffle', 'house tech'],
    ['h-pedal', 'hat', 'Pedal Hat', 'hat_pedal', 'house'],
    ['h-crispy', 'hat', 'Crispy Hat', 'hat_crispy', 'electro techno'],
    ['h-closed', 'hat', 'Dark Closed Hat', 'd/hat_closed', 'techno'],
    ['h-soft', 'hat', 'Soft Hat', 'd/hat_soft', 'techno'],
    // OPEN HAT
    ['o-909', 'ohat', '909 Open Hat', 'ohat_909', 'house tech techno'],
    ['o-808', 'ohat', '808 Open Hat', 'ohat_808', 'electro'],
    ['o-house', 'ohat', 'Sizzle Open Hat', 'ohat_house', 'house tech'],
    ['o-open', 'ohat', 'Dark Open Hat', 'd/hat_open', 'techno'],
    ['o-long', 'ohat', 'Long Open Hat', 'd/hat_open_long', 'techno'],
    // RIDE / CRASH
    ['y-bell', 'cym', 'Ride Bell', 'ride_bell', 'house tech'],
    ['y-ride', 'cym', 'Dark Ride', 'd/ride', 'techno'],
    ['y-crash', 'cym', 'Crash', 'crash_short', 'house electro tech'],
    ['y-china', 'cym', 'Trash China', 'crash_china', 'electro techno'],
    ['y-noise', 'cym', 'Noise Crash', 'd/crash_noise', 'techno'],
    // PERC
    ['p-congahi', 'perc', 'Conga High', 'perc_conga_hi', 'house tech'],
    ['p-congalo', 'perc', 'Conga Low', 'perc_conga_lo', 'house tech'],
    ['p-bongo', 'perc', 'Bongo', 'perc_bongo', 'house tech'],
    ['p-cowbell', 'perc', '808 Cowbell', 'perc_cowbell', 'electro'],
    ['p-clave', 'perc', 'Clave', 'perc_clave', 'electro house'],
    ['p-tamb', 'perc', 'Tambourine', 'perc_tamb', 'house'],
    ['p-shaker', 'perc', 'House Shaker', 'perc_shaker', 'house tech'],
    ['p-rim808', 'perc', '808 Rim', 'perc_rim_808', 'tech electro'],
    ['p-tomlo', 'perc', '808 Tom Low', 'perc_tom_808_lo', 'electro'],
    ['p-tomhi', 'perc', '808 Tom High', 'perc_tom_808_hi', 'electro'],
    ['p-wood', 'perc', 'Woodblock', 'perc_woodblock', 'tech techno'],
    ['p-agogo', 'perc', 'Agogo', 'perc_agogo', 'house'],
    ['p-triangle', 'perc', 'Triangle', 'perc_triangle', 'house'],
    ['p-metal', 'perc', 'Metal Hit', 'd/perc_metal', 'techno'],
    ['p-wooddark', 'perc', 'Dark Wood', 'd/perc_wood', 'techno'],
    ['p-tomdark', 'perc', 'Dark Tom', 'd/tom_dark', 'techno'],
    ['p-dshaker', 'perc', 'Dark Shaker', 'd/shaker', 'techno'],
    // CHORDS / STABS
    ['a-housem7', 'stab', 'House Stab Am7', 'stab_house_m7', 'house'],
    ['a-piano', 'stab', 'Piano Am9', 'stab_piano_am9', 'house'],
    ['a-organ', 'stab', 'Organ Am7', 'stab_organ_m7', 'house tech'],
    ['a-rave', 'stab', 'Rave Stab', 'stab_rave', 'techno electro'],
    ['a-strings', 'stab', 'Detroit Strings', 'stab_strings', 'techno house'],
    ['a-zap', 'stab', 'Zap Stab', 'stab_zap', 'electro'],
    ['a-pluck', 'stab', 'Pluck Am9', 'stab_pluck_am9', 'house tech'],
    ['a-deep', 'stab', 'Deep Chord Am9', 'stab_deep_m9', 'house tech techno'],
    ['a-dark', 'stab', 'Dark Stab', 'd/stab_dark', 'techno'],
    // VOCALS
    ['v-hey', 'vox', '„Hey!“', 'vox_hey', 'house electro tech'],
    ['v-yeah', 'vox', '„Yeah“', 'vox_yeah', 'house tech'],
    ['v-oh', 'vox', '„Oh“ Hall', 'vox_oh', 'house'],
    ['v-comeon', 'vox', '„Come on“', 'vox_come_on', 'house tech'],
    ['v-letsgo', 'vox', '„Let’s go!“', 'vox_lets_go', 'electro tech'],
    ['v-jump', 'vox', '„Jump!“', 'vox_jump', 'electro'],
    ['v-getdown', 'vox', '„Get down“ dark', 'vox_get_down', 'tech techno'],
    ['v-house', 'vox', '„House“', 'vox_house', 'house'],
    ['v-techno', 'vox', '„Techno“ Robot', 'vox_techno', 'techno'],
    ['v-electro', 'vox', '„Electro“ Robot', 'vox_electro', 'electro'],
    ['v-bass', 'vox', '„Bass“ dark', 'vox_bass', 'techno tech'],
    ['v-dropit', 'vox', '„Drop it“ Robot', 'vox_drop_it', 'electro'],
    ['v-everybody', 'vox', '„Everybody“', 'vox_everybody', 'house'],
    ['v-feelit', 'vox', '„Feel it“', 'vox_feel_it', 'house'],
    ['v-move', 'vox', '„Move“ dark', 'vox_move', 'techno tech'],
    ['v-uh', 'vox', '„Uh!“', 'vox_uh', 'tech house'],
    ['v-dance', 'vox', '„Dance“ Robot', 'vox_dance', 'electro'],
    ['v-check', 'vox', '„Ch-ch-check“', 'vox_check', 'tech electro'],
    ['v-ah', 'vox', 'Vocal Chop „Ah“', 'vox_chop_ah', 'house'],
    ['v-ohchop', 'vox', 'Vocal Chop „Oh“', 'vox_chop_oh', 'house'],
    ['v-ooh', 'vox', 'Vocal Chop „Ooh“', 'vox_chop_ooh', 'house tech'],
    ['v-ee', 'vox', 'Vocal Chop „Ee“', 'vox_chop_ee', 'house'],
    ['v-choir', 'vox', 'Choir Am', 'vox_choir_am', 'house techno'],
    // FX
    ['f-riser', 'fx', 'Riser', 'fx_riser', 'house electro tech'],
    ['f-down', 'fx', 'Downlifter', 'fx_downlifter', 'house electro tech'],
    ['f-boom', 'fx', 'Impact Boom', 'fx_impact_boom', 'electro techno'],
    ['f-revcrash', 'fx', 'Reverse Crash', 'fx_reverse_crash', 'house tech'],
    ['f-laser', 'fx', 'Laser', 'fx_laser', 'electro'],
    ['f-tapestop', 'fx', 'Tape Stop', 'fx_tape_stop', 'electro house'],
    ['f-vinyl', 'fx', 'Vinyl Crackle', 'fx_vinyl', 'house'],
    ['f-impact', 'fx', 'Dark Impact', 'd/fx_impact', 'techno'],
    ['f-sweep', 'fx', 'Dark Sweep', 'd/fx_sweep', 'techno'],
    // ROLLING TECH HOUSE (Pack 2)
    ['k-roller', 'kick', 'Roller Kick', 'kick_roller', 'tech house'],
    ['k-rollsub', 'kick', 'Roller Kick Sub', 'kick_roller_sub', 'tech house'],
    ['b-roller', 'bass', 'Rolling Bass', 'bass_roller', 'tech house'],
    ['b-rubber', 'bass', 'Rubber Bass', 'bass_roller_rubber', 'tech house'],
    ['b-rollhi', 'bass', 'Rolling Bass Hoch', 'bass_roller_hi', 'tech house'],
    ['p-congaslap', 'perc', 'Conga Slap', 'perc_conga_slap', 'tech house'],
    ['p-congamute', 'perc', 'Conga Mute', 'perc_conga_mute', 'tech house'],
    ['p-tumba', 'perc', 'Tumba (tiefe Conga)', 'perc_conga_tumba', 'tech house'],
    ['p-bongohi', 'perc', 'Bongo Hoch', 'perc_bongo_hi', 'tech house'],
    ['p-timbhi', 'perc', 'Timbale Hoch', 'perc_timbale_hi', 'tech house'],
    ['p-timblo', 'perc', 'Timbale Tief', 'perc_timbale_lo', 'tech house'],
    ['p-tribal', 'perc', 'Tribal Tom', 'perc_tom_tribal', 'tech techno'],
    ['p-shtight', 'perc', 'Shaker Tight', 'perc_shaker_tight', 'tech house'],
    ['p-rimtight', 'perc', 'Rim Tight', 'perc_rim_tight', 'tech techno'],
    ['a-tech', 'stab', 'Tech Stab m7', 'stab_tech_m7', 'tech house'],
    ['v-rapyo', 'vox', 'Rap „Yo!“', 'vox_rap_yo', 'tech house'],
    ['v-rapwhat', 'vox', 'Rap „What!“', 'vox_rap_what', 'tech house'],
    ['v-rapuh', 'vox', 'Rap „Uh huh“', 'vox_rap_uhhuh', 'tech house'],
    ['v-rapgo', 'vox', 'Rap „Go go go“', 'vox_rap_go', 'tech house electro'],
    ['v-raproll', 'vox', 'Rap „Roll it“', 'vox_rap_roll', 'tech house'],
    ['v-raploose', 'vox', 'Rap „Get loose“', 'vox_rap_loose', 'tech house'],
    ['v-rapshake', 'vox', 'Rap „Shake it“ (Telefon)', 'vox_rap_shake', 'tech house'],
    ['v-rapparty', 'vox', 'Rap „Party people“', 'vox_rap_party', 'tech house'],
    ['v-rapplay', 'vox', 'Rap „P-p-play“', 'vox_rap_play', 'tech house'],
    ['v-rapha', 'vox', 'Rap „Ha!“', 'vox_rap_ha', 'tech house'],
    ['v-rapdont', 'vox', 'Rap „D-d-don’t stop“', 'vox_rap_cantstop', 'tech house'],
    ['v-rapgroove', 'vox', 'Rap „Feel the groove“', 'vox_rap_groove', 'tech house'],
  ];
  const sampleTrack = (cat, file, x) => Object.assign({
    engine: 'sample', tune: 0, decay: 1, tone: 0.5, snap: 0.5, level: LVL[cat], pan: 0, filter: 0, drive: 0, rev: 0, dly: 0, choke: CHOKE[cat] || 0,
    sample: { name: file, url: (file.startsWith('d/') ? 'samples/dark/' + file.slice(2) : 'samples/lib/' + file) + '.wav', start: 0, end: 1, reverse: false, norm: true },
  }, x || {});
  B.SOUNDS = T.map(([id, cat, name, file, st, x]) => ({ id, cat, name, kind: 'Sample', styles: st.split(' '), track: sampleTrack(cat, file, x) }));

  /* Synth-Drums aus der BB-D Engine (klingen sofort, brauchen keine Datei) */
  const SY = (id, cat, name, engine, st, o) => B.SOUNDS.push({ id, cat, name, kind: 'Synth', styles: st.split(' '), track: Object.assign(D.defaultTrack(engine), { level: LVL[cat], choke: CHOKE[cat] || 0 }, o || {}) });
  SY('k-synth909', 'kick', 'Synth Kick 909', 'kick', 'house techno', { decay: 0.5, tone: 0.45, snap: 0.6, drive: 0.25 });
  SY('k-schranz', 'kick', 'Schranz Kick', 'kick', 'techno', { tune: -2, decay: 0.55, tone: 0.25, snap: 0.85, drive: 0.95, level: 0.8 });
  SY('k-synth808', 'kick', 'Synth 808 Kick', 'kick', 'electro', { tune: -3, decay: 0.75, tone: 0.7, snap: 0.3 });
  SY('r-synth', 'rumble', 'Synth Rumble', 'tom', 'techno', { tune: -17, decay: 0.32, tone: 0.1, snap: 0, drive: 0.8, filter: -0.35, rev: 0.25 });
  SY('c-synth', 'clap', 'Synth Clap', 'clap', 'house techno', { tone: 0.5, decay: 0.45, rev: 0.15 });
  SY('s-synth', 'snare', 'Synth Snare', 'snare', 'electro techno', { tone: 0.6, snap: 0.6, decay: 0.4 });
  SY('h-synth', 'hat', 'Synth Hat', 'hat', 'techno electro', { decay: 0.3, tone: 0.55, level: 0.85 });
  SY('o-synth', 'ohat', 'Synth Open Hat', 'openhat', 'techno electro', { decay: 0.45, tone: 0.5, level: 0.78 });
  SY('p-conga', 'perc', 'Synth Conga', 'conga', 'house', { decay: 0.4 });
  SY('p-zap', 'perc', 'Synth Zap', 'zap', 'electro', { decay: 0.25, tone: 0.5, level: 0.85 });
  SY('f-noise', 'fx', 'Noise Burst', 'noise', 'techno electro', { decay: 0.3, tone: 0.7 });

  const IDX = {}; B.SOUNDS.forEach((s) => { IDX[s.id] = s; });
  // IDs aus der ersten Version weiter verstehen (gespeicherte Beats)
  const OLD = { 'k-909': 'k-synth909', 'c-909': 'c-synth', 'c-ind': 'c-synth', 's-909': 's-synth', 's-hard': 's-synth', 'h-shaker': 'p-dshaker',
    'o-ride': 'y-ride', 'p-stab': 'a-dark', 'p-tom': 'p-tomdark', 'p-cow': 'p-cowbell', 'f-crash': 'y-noise' };
  Object.keys(OLD).forEach((k) => { if (!IDX[k]) IDX[k] = IDX[OLD[k]]; });
  B.sound = (id) => IDX[id] || B.SOUNDS[0];
  // eigene Aufnahmen (Aufnahmestudio) als Sound anmelden
  B.addSound = function (id, name, url) {
    const snd = { id, cat: 'mine', name, kind: 'Aufnahme', styles: ['house', 'tech', 'techno', 'electro'],
      track: Object.assign(sampleTrack('mine', 'mine', {}), { sample: { name, url, start: 0, end: 1, reverse: false, norm: true } }) };
    const i = B.SOUNDS.findIndex((x) => x.id === id); if (i >= 0) B.SOUNDS[i] = snd; else B.SOUNDS.push(snd);
    IDX[id] = snd; return snd;
  };
  B.catLabel = (id) => (B.CATS.find((c) => c.id === B.sound(id).cat) || { label: 'SPUR' }).label;

  /* ---------- Beats ---------- */
  const steps = (p, len) => Array.from({ length: len }, (_, k) => !!p && p[k % p.length] === 'x');
  // rows: [[soundId, pattern, vol?], ...]; ein kürzeres Pattern wird wiederholt
  B.mkBeat = (name, bpm, rows, o) => {
    const len = (o && o.len) || 16;
    return Object.assign({ name, bpm, swing: 0, tip: '' }, o || {}, {
      len, rows: rows.map(([snd, pat, vol]) => ({ snd, vol: vol == null ? 0.8 : vol, tune: 0, mute: false, steps: steps(pat, len) })),
    });
  };

  /* Launchpad-Parts: jede Reihe ein Genre, jede Spalte ein Part */
  B.PART_NAMES = ['DRUMS', 'BASS', 'PERC', 'CHORDS', 'VOCALS', 'FX'];
  B.GENRES = [
    { id: 'house', name: 'House', bpm: 124, swing: 0.1, color: 4, parts: [
      [['k-house', 'x...x...x...x...'], ['c-house', '....x.......x...'], ['o-909', '..x...x...x...x.'], ['p-shaker', 'x.xxx.xxx.xxx.xx', 0.6]],
      [['b-organ', '..x..x.x..x..xx.']],
      [['p-congahi', '...x..x....x.x..'], ['p-congalo', 'x.....x...x.....'], ['p-tamb', '....x.......x...', 0.6]],
      [['a-piano', '..x..x....x..x..', 0.7]],
      [['v-hey', '................................x.......................x.......'], ['v-ah', '..........x.....................................x...............', 0.6]],
      [['y-crash', 'x...............................................................'], ['f-riser', '................................x...............................']],
    ] },
    { id: 'tech', name: 'Tech House', bpm: 126, swing: 0.06, color: 2, parts: [
      [['k-techhouse', 'x...x...x...x...'], ['c-snap', '....x.......x...'], ['h-shuffle', 'xxxxxxxxxxxxxxxx', 0.55], ['o-house', '..x...x...x...x.', 0.65]],
      [['b-techhouse', '..x...xx..x..x.x']],
      [['p-rim808', '..x..x...x..x...', 0.6], ['p-bongo', '.......x.....x..'], ['p-shaker', 'x.x.x.x.x.x.x.x.', 0.5]],
      [['a-organ', 'x.........x.....x.......x...x...', 0.6]],
      [['v-check', 'x...............................'], ['v-uh', '..........................x.....']],
      [['f-revcrash', '................x...............'], ['y-bell', '..x...x...x...x.', 0.45]],
    ] },
    { id: 'techno', name: 'Techno', bpm: 132, swing: 0, color: 6, parts: [
      [['k-hard', 'x...x...x...x...'], ['c-room', '....x.......x...'], ['h-closed', 'x.x.x.x.x.x.x.x.'], ['o-open', '..x...x...x...x.']],
      [['r-dist', '..xx..xx..xx..xx']],
      [['p-metal', '.......x......x.'], ['p-wood', '...x......x.....'], ['h-tick', 'xxxxxxxxxxxxxxxx', 0.45]],
      [['a-dark', 'x.....x.....x...........x.......', 0.65], ['a-strings', 'x...............................', 0.45]],
      [['v-techno', 'x...............................'], ['v-bass', '................x...............']],
      [['f-impact', 'x...............................................................'], ['f-sweep', '................................x...............................']],
    ] },
    { id: 'electro', name: 'Electro', bpm: 128, swing: 0, color: 0, parts: [
      [['k-808', 'x......x..x.....'], ['s-gated', '....x.......x...'], ['h-808', 'x.x.x.x.x.x.x.xx'], ['c-electro', '....x.......x..x', 0.55]],
      [['b-square', 'x..x..x...x.x..x']],
      [['p-cowbell', '...x......x....x', 0.5], ['p-tomlo', '..............x.'], ['p-tomhi', '.............x..']],
      [['a-zap', '..x.....x.x.....', 0.55], ['a-rave', 'x...............................', 0.5]],
      [['v-electro', 'x...............................'], ['v-dropit', '................x...............']],
      [['f-laser', '......x.......x.......x.....x.x.'], ['f-boom', 'x...............................................................']],
    ] },
  ];
  const partLen = (rows) => Math.max(16, ...rows.map((r) => r[1].length));
  B.partBeat = (g, p) => B.mkBeat(g.name + ' · ' + B.PART_NAMES[p], g.bpm, g.parts[p], { len: partLen(g.parts[p]), swing: g.swing, tip: B.PART_NAMES[p] + ' für ' + g.name });
  B.fullBeat = (g, name) => {
    const rows = []; g.parts.forEach((p) => rows.push(...p));
    return B.mkBeat(name || g.name + ' ' + g.bpm, g.bpm, rows, { len: partLen(rows), swing: g.swing, tip: 'Kompletter ' + g.name + '-Track – alle Parts zusammen' });
  };

  const TROWS = ['k-hard', 'r-dist', 'c-room', 'h-closed', 'o-open', 'p-metal'];
  const L = (name, bpm, tip, pats) => B.mkBeat(name, bpm, TROWS.map((s, i) => [s, pats[i] || '']), { tip });
  const G = (id) => B.GENRES.find((g) => g.id === id);
  B.PRESETS = [
    { group: 'TECHNO LERNEN', beat: L('Schritt 1 · Kick', 152, 'Die Kick auf jede Zählzeit – das Fundament', ['x...x...x...x...']) },
    { group: 'TECHNO LERNEN', beat: L('Schritt 2 · + Rumble', 152, 'Rumble zwischen die Kicks – der Groove fängt an zu rollen', ['x...x...x...x...', '..xx..xx..xx..xx']) },
    { group: 'TECHNO LERNEN', beat: L('Schritt 3 · + Clap', 152, 'Clap auf 2 und 4 gibt dem Beat Halt', ['x...x...x...x...', '..xx..xx..xx..xx', '....x.......x...']) },
    { group: 'TECHNO LERNEN', beat: L('Schritt 4 · + Hats', 152, 'Offene Hat auf die Offbeats, geschlossene als Antrieb', ['x...x...x...x...', '..xx..xx..xx..xx', '....x.......x...', 'x.x.x.x.x.x.x.x.', '..x...x...x...x.']) },
    { group: 'TECHNO LERNEN', beat: L('Schritt 5 · Full Schranz', 154, 'Percussion dazu – volle Energie', ['x...x...x...x...', '..xx..xx..xx..xx', '....x.......x...', 'xxxxxxxxxxxxxxxx', '..x...x...x...x.', '.x..x..x..x..x.x']) },
    { group: 'HOUSE', beat: B.fullBeat(G('house'), 'Classic House 124') },
    { group: 'HOUSE', beat: B.mkBeat('Deep House 120', 120, [['k-deephouse', 'x...x...x...x...'], ['c-snap', '....x.......x...'], ['h-pedal', '..x...x...x...x.'], ['p-shaker', 'xxxxxxxxxxxxxxxx', 0.45], ['b-deephouse', 'x..x...x..x...x.'], ['a-deep', '...x.....x......', 0.6], ['v-ooh', 'x...............................', 0.5]], { len: 32, swing: 0.14, tip: 'Tiefe Akkorde, geswingte Hats, warmer Bass' }) },
    { group: 'HOUSE', beat: B.mkBeat('Piano House 126', 126, [['k-house', 'x...x...x...x...'], ['c-big', '....x.......x...'], ['o-909', '..x...x...x...x.'], ['a-piano', 'x..x..x...x..x..', 0.7], ['b-pluck', 'x..x..x...x..x..'], ['v-everybody', 'x...............................']], { len: 32, swing: 0.08, tip: 'Klavier-Akkorde im Rhythmus des Basses – Hände hoch' }) },
    { group: 'TECH HOUSE', beat: B.fullBeat(G('tech'), 'Tech House 126') },
    { group: 'TECH HOUSE', beat: B.mkBeat('Groovy Tech 125', 125, [['k-techhouse', 'x...x...x...x...'], ['c-layer', '....x.......x...'], ['h-909', 'x.xx.xx.x.xx.xx.', 0.5], ['o-house', '..x...x...x...x.', 0.6], ['b-fm', '...x..x..x....x.'], ['p-congahi', '.x....x...x..x..'], ['v-getdown', 'x...............................']], { len: 32, swing: 0.1, tip: 'Funky Bass-Linie und geswingte Percussion' }) },
    { group: 'ROLLING TECH HOUSE', beat: B.mkBeat('Rolling Groove 126', 126, [['k-roller', 'x...x...x...x...'], ['c-house', '....x.......x...', 0.7], ['o-house', '..x...x...x...x.', 0.5], ['p-shtight', 'xxxxxxxxxxxxxxxx', 0.35], ['b-roller', '..xx.xx...xx.x.x', 0.85], ['p-rimtight', '.......x..x....x', 0.45], ['v-rapyo', 'x...............................', 0.7], ['v-rapuh', '..........................x.....', 0.6]], { len: 32, swing: 0.1, tip: 'Rollender Bass zwischen den Kicks, knackige Drums, Rap-Chops' }) },
    { group: 'ROLLING TECH HOUSE', beat: B.mkBeat('Conga Party 127', 127, [['k-roller', 'x...x...x...x...'], ['c-layer', '....x.......x...', 0.65], ['h-909', '..x...x...x...x.', 0.45], ['p-shtight', 'x.xxx.xxx.xxx.xx', 0.35], ['b-rubber', '...x..x....x..x.', 0.8], ['p-congaslap', '.x....x..x...x..', 0.6], ['p-congamute', '...x.x.....x.x..', 0.45], ['p-tumba', 'x.......x.x.....', 0.55], ['p-timbhi', '................................................x.x.xxx.x.xxxxxx', 0.5], ['v-rapparty', 'x...............................................................', 0.65], ['v-rapha', '................................x...............................', 0.6]], { len: 64, swing: 0.12, tip: 'Latin-Percussion wie auf einer Party in Ibiza – Timbale-Wirbel in Takt 4' }) },
    { group: 'ROLLING TECH HOUSE', beat: B.mkBeat('Chop Roller 128', 128, [['k-rollsub', 'x...x...x...x...'], ['c-snap', '....x.......x...', 0.6], ['o-909', '..x...x...x...x.', 0.45], ['h-shuffle', 'x.xx.xx.x.xx.x.x', 0.35], ['b-roller', '.xx..xx..xx..x.x', 0.8], ['p-tribal', 'x.....x...x.....', 0.5], ['a-tech', '...x......x.....', 0.45], ['v-rapdont', 'x...............................', 0.65], ['v-rapplay', '................x...............', 0.6], ['v-rapwhat', '..............................x.', 0.55]], { len: 32, swing: 0.06, tip: 'Gestotterte Rap-Chops über Tribal-Toms und Tech-Stabs' }) },
    { group: 'ROLLING TECH HOUSE', beat: B.mkBeat('Groove Machine 125', 125, [['k-roller', 'x...x...x...x...'], ['c-house', '....x.......x...', 0.65], ['o-house', '..x...x...x...x.', 0.5], ['p-shtight', 'xxxxxxxxxxxxxxxx', 0.3], ['b-rubber', 'x..x..x...x..x..', 0.7], ['b-rollhi', '..............x.', 0.6], ['p-bongohi', '.x..x.x..x..x...', 0.45], ['p-cowbell', '..x.......x.x...', 0.35], ['p-timblo', '...............x', 0.45], ['v-raproll', 'x...............................', 0.65], ['v-rapgroove', '................x...............', 0.55], ['v-raploose', '..............................x.', 0.5]], { len: 32, swing: 0.1, tip: 'Gummi-Bass, Bongos und Cowbell – zum Tanzen in der Küche' }) },
    { group: 'TECHNO', beat: B.fullBeat(G('techno'), 'Peak Techno 132') },
    { group: 'TECHNO', beat: B.mkBeat('Rumble Techno 129', 129, [['k-rumble', 'x...x...x...x...'], ['r-soft', '..x...x...x...x.'], ['c-room', '....x.......x...'], ['h-closed', 'xx.xxx.xxx.xxx.x'], ['o-open', '..x...x...x...x.'], ['p-metal', '.......x......x.']], { tip: 'Klassischer Peak-Time-Techno mit Rumble-Kick' }) },
    { group: 'TECHNO', beat: B.mkBeat('Hypnotic 128', 128, [['k-deep', 'x...x...x...x...'], ['r-long', '..x...x...x...x.'], ['h-soft', 'x.x.x.x.x.x.x.x.'], ['a-dark', '...x......x.....'], ['b-acid', '.x.x..x..x.x..x.', 0.6], ['v-choir', 'x...............................................................', 0.45]], { len: 32, tip: 'Wenig Elemente, viel Raum – hypnotisch' }) },
    { group: 'TECHNO', beat: B.mkBeat('Hard Groove 140', 140, [['k-schranz', 'x...x...x...x...'], ['r-hard', '..x...x...x...x.'], ['c-tight', '....x.......x...'], ['h-tick', 'xxxxxxxxxxxxxxxx'], ['o-synth', '..x...x...x...x.'], ['p-tomdark', 'x..x..x...x..x..']], { tip: 'Tom- und Rim-Groove über der Kick' }) },
    { group: 'ELECTRO', beat: B.fullBeat(G('electro'), 'Electro Funk 128') },
    { group: 'ELECTRO', beat: B.mkBeat('Electro House 128', 128, [['k-bigroom', 'x...x...x...x...'], ['c-big', '....x.......x...'], ['o-808', '..x...x...x...x.'], ['b-wobble', 'x.......x.......'], ['a-rave', '..x.......x..x..', 0.5], ['v-letsgo', 'x...............................'], ['f-riser', '................................x...............................']], { len: 64, tip: 'Big Room: Wobble-Bass und Rave-Stabs – Riser in Takt 3' }) },
    { group: 'ELECTRO', beat: B.mkBeat('Robot Breaks 118', 118, [['k-808', 'x.....x...x.....'], ['s-808', '....x.......x...'], ['h-crispy', 'x.xxx.x.x.xxx.x.', 0.5], ['b-808', 'x.....x...x.....'], ['p-cowbell', '..x.......x.x...', 0.45], ['v-dance', 'x...............................'], ['v-jump', '................x...............']], { len: 32, tip: 'Breakbeat mit 808 und Roboter-Vocals' }) },
  ];
  B.DEFAULT_PRESET = 1;
  B.preset = (i) => JSON.parse(JSON.stringify(B.PRESETS[i].beat));

  /* Launchpad-Farben (leuchtende Pads) */
  B.PAD_COLORS = ['#ff5ad1', '#4fe3ff', '#ffb36b', '#56f2a8', '#e9f03a', '#f2f2ee', '#9d7bff', '#ff4b4b'];
})();
