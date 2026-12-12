'use strict';
/* BB-1 Synth – Phrasen-Bibliothek: Basslines, Arps, Hooks, Akkorde, Pads für moderne Dance-Music.
   Alles wird aus Bausteinen in der gewählten Tonart, Akkordfolge und Länge (1–8 Takte) erzeugt. */
(function () {
  const S = window.BBS;
  const PH = S.Phrases = {};

  /* Akkordfolgen (frei verwendbare Standardfolgen): [Halbton zum Grundton, Qualität] */
  PH.PROGS = [
    { name: 'i – VI – III – VII', mode: 'minor', tag: 'Epic Dance', ch: [[0, 'm'], [8, ''], [3, ''], [10, '']] },
    { name: 'i – VII – VI – VII', mode: 'minor', tag: 'Melodic Techno', ch: [[0, 'm'], [10, ''], [8, ''], [10, '']] },
    { name: 'i – iv – VII – III', mode: 'minor', tag: 'Deep', ch: [[0, 'm'], [5, 'm'], [10, ''], [3, '']] },
    { name: 'i – VI – iv – V', mode: 'minor', tag: 'Dark Drama', ch: [[0, 'm'], [8, ''], [5, 'm'], [7, '']] },
    { name: 'i – i – VI – VII', mode: 'minor', tag: 'Rave Tension', ch: [[0, 'm'], [0, 'm'], [8, ''], [10, '']] },
    { name: 'i – VII', mode: 'minor', tag: 'Two-Chord Techno', ch: [[0, 'm'], [10, '']] },
    { name: 'i (statisch)', mode: 'minor', tag: 'Minimal / Hypnotic', ch: [[0, 'm']] },
    { name: 'i7 – iv7', mode: 'minor', tag: 'Deep House', ch: [[0, 'm7'], [5, 'm7']] },
    { name: 'I – V – vi – IV', mode: 'major', tag: 'Pop Dance', ch: [[0, ''], [7, ''], [9, 'm'], [5, '']] },
    { name: 'vi – IV – I – V', mode: 'major', tag: 'Uplifting', ch: [[9, 'm'], [5, ''], [0, ''], [7, '']] },
    { name: 'ii7 – V7 – Imaj7 – vi7', mode: 'major', tag: 'Classic House', ch: [[2, 'm7'], [7, '7'], [0, 'maj7'], [9, 'm7']] },
    { name: 'IV – V – vi – vi', mode: 'major', tag: 'Progressive', ch: [[5, ''], [7, ''], [9, 'm'], [9, 'm']] },
    { name: 'i – bII', mode: 'minor', tag: 'Dark Techno (phrygisch)', ch: [[0, 'm'], [1, '']] },
    { name: 'i – bVII – bII – i', mode: 'minor', tag: 'Dark Peak Time', ch: [[0, 'm'], [10, ''], [1, ''], [0, 'm']] },
    { name: 'i5 (Drone)', mode: 'minor', tag: 'Hypnotic Drone', ch: [[0, '5']] },
    { name: 'i(add b9)', mode: 'minor', tag: 'Dissonant Stab', ch: [[0, 'mb9']] },
  ];
  const Q = { '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7, 12], mb9: [0, 3, 7, 13], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11] };
  const NN = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  PH.KEYS = NN;

  /* Bausteine pro Takt (16 Steps)
     Bass-Tokens: R Grundton · O Oktave · 5 Quinte · 3 Terz · 7 Septime · ^ Halbton drüber · < Halbton drunter · - Haltebogen · . Pause · Großbuchstaben-Varianten r/o mit Slide */
  const BASS = [
    { name: 'Offbeat House', tag: 'House', p: '..R-..R-..R-..R-' },
    { name: 'Rolling Techno', tag: 'Techno', p: '.RRR.RRR.RRR.RRR' },
    { name: 'Tech House Groove', tag: 'Tech House', p: '.R.RO.R..R.3R.5.' },
    { name: 'Acid 303', tag: 'Acid', p: 'RO.r3.R5.RO.5.rO', acid: true },
    { name: 'Pumping 8tel', tag: 'Melodic Techno', p: 'R.R.R.R.R.R.R.R.' },
    { name: 'Deep House Walk', tag: 'Deep House', p: 'R--R--5-R--3.5..' },
    { name: 'Trance Offbeat', tag: 'Trance', p: '..RR..RR..RR..RR' },
    { name: 'Electro Funk', tag: 'Electro', p: 'R..R..O.R..3..5.' },
    { name: 'UK Garage', tag: 'Garage', p: 'R---5-R..R..3...' },
    { name: 'Sub (lang)', tag: 'Alle', p: 'R---------------' },
    { name: 'Bounce', tag: 'Tech House', p: 'R.ORR.O.R.OR.RO.' },
    { name: 'Hypnotic 16tel', tag: 'Hypnotic', p: 'RRORRROR5RORR3RO' },
    { name: 'Dark Roller', tag: 'Dark Techno', p: '.RR^.RR<.RR^.RO<', sound: 'Dark Roller' },
    { name: 'Rumble Offbeat', tag: 'Dark Techno', p: '..R...R...R...R.', sound: 'Rumble Sub' },
    { name: 'Phrygian Gallop', tag: 'Dark Techno', p: '.R^R.R^R.R^R.<R.', sound: 'Dark Roller' },
    { name: 'Dark Acid Crawl', tag: 'Dark Techno', p: 'R.r^.R<.Ro.^R.r<', acid: true, sound: 'Dark Acid' },
  ];
  // Arps: Index in Akkordtöne (0,1,2,3 = Terz…, 4 = Oktave), '.' Pause
  const ARPS = [
    { name: 'Up 16tel', tag: 'Trance', p: [0, 1, 2, 4, 0, 1, 2, 4, 0, 1, 2, 4, 0, 1, 2, 4] },
    { name: 'Up/Down', tag: 'Melodic', p: [0, 1, 2, 4, 6, 4, 2, 1, 0, 1, 2, 4, 6, 4, 2, 1] },
    { name: 'Trance Gate', tag: 'Trance', p: [4, null, 4, 2, null, 4, null, 2, 4, null, 4, 2, null, 4, 6, 2] },
    { name: 'Broken Chord 8tel', tag: 'Melodic Techno', p: [0, null, 2, null, 4, null, 2, null, 1, null, 2, null, 4, null, 6, null] },
    { name: 'Pluck Syncope', tag: 'Progressive', p: [0, null, null, 2, null, null, 4, null, null, 2, null, null, 6, null, 4, null] },
    { name: 'Minimal Blip', tag: 'Minimal', p: [4, null, null, null, null, null, 6, null, null, null, 4, null, null, 2, null, null] },
  ];
  // Hooks: [Step, Länge, Stimme]  Stimme: 0 tief · 1 mitte · 2 hoch · 3 Spitze
  const HOOKS = [
    { name: 'Rave Stab Hook', tag: 'Rave', p: [[0, 2, 2], [3, 1, 1], [6, 2, 2], [10, 1, 0], [12, 3, 2]] },
    { name: 'Call & Response', tag: 'House', p: [[0, 1, 1], [2, 1, 2], [4, 2, 3], [8, 1, 1], [10, 1, 0], [12, 2, 1]] },
    { name: 'Trance Lead', tag: 'Trance', p: [[0, 4, 2], [4, 2, 3], [6, 2, 2], [8, 6, 1], [14, 2, 2]] },
    { name: 'Deep Pluck Hook', tag: 'Deep House', p: [[2, 2, 1], [6, 1, 2], [9, 1, 1], [11, 1, 2], [12, 4, 3]] },
    { name: 'Techno Riff', tag: 'Techno', p: [[0, 1, 2], [3, 1, 2], [6, 1, 3], [8, 1, 2], [11, 1, 1], [14, 1, 2]] },
    { name: 'Vocal-Chop Rhythm', tag: 'Tech House', p: [[1, 1, 2], [3, 1, 2], [6, 2, 3], [10, 1, 1], [11, 1, 2], [14, 2, 2]] },
    { name: 'Peak Repeat', tag: 'Dark Techno', p: [[0, 1, 3], [2, 1, 3], [4, 1, 3], [6, 1, 3], [8, 1, 2], [10, 1, 1], [12, 2, 0]], sound: 'Peak Time Lead', shift: -12 },
    { name: 'Dark Call', tag: 'Dark Techno', p: [[0, 2, 2], [3, 1, 3], [6, 2, 2], [9, 1, 1], [12, 3, 0]], sound: 'Peak Time Lead', shift: -12 },
    { name: 'Metal Tick', tag: 'Dark Techno', p: [[0, 1, 3], [3, 1, 2], [6, 1, 3], [11, 1, 2], [13, 1, 3]], sound: 'Metal Sequence' },
  ];
  // Akkord-Rhythmen: [Step, Länge]
  const CHORDS = [
    { name: 'Offbeat-Stabs', tag: 'House', r: [[2, 1], [6, 1], [10, 1], [14, 1]] },
    { name: 'House-Piano', tag: 'Classic House', r: [[0, 2], [3, 1], [6, 2], [10, 1], [12, 2]] },
    { name: 'Dub-Stabs', tag: 'Dub Techno', r: [[3, 1], [7, 1], [11, 1], [15, 1]] },
    { name: 'Gehalten (1 Takt)', tag: 'Alle', r: [[0, 16]] },
    { name: 'Synth-Pump 8tel', tag: 'Progressive', r: [[0, 1], [2, 1], [4, 1], [6, 1], [8, 1], [10, 1], [12, 1], [14, 1]] },
    { name: 'Trance-Gate 16tel', tag: 'Trance', r: Array.from({ length: 16 }, (_, i) => [i, 1]).filter((x, i) => i % 4 !== 3) },
    { name: 'Garage Swing', tag: 'Garage', r: [[0, 2], [3, 1], [7, 2], [10, 1], [14, 1]] },
    { name: 'Dark Stabs', tag: 'Dark Techno', r: [[3, 1], [10, 1]], sound: 'Dissonant Stab' },
    { name: 'Peak Stab Run', tag: 'Dark Techno', r: [[0, 1], [3, 1], [6, 1], [10, 1], [13, 1]], sound: 'Dissonant Stab' },
  ];
  PH.CATS = [
    { id: 'bass', label: 'Basslines', items: BASS, oct: 36, sound: 'Fat Moog Bass' },
    { id: 'arp', label: 'Arps', items: ARPS, oct: 60, sound: 'Pluck' },
    { id: 'hook', label: 'Hooks / Leads', items: HOOKS, oct: 60, sound: 'Supersaw Lead' },
    { id: 'chord', label: 'Akkorde', items: CHORDS, oct: 60, sound: 'Dub Chord' },
    { id: 'pad', label: 'Pads', items: [{ name: 'Pad (Akkord pro Takt)', tag: 'Alle', r: [[0, 16]] }, { name: 'Pad (2 Takte)', tag: 'Alle', r: [[0, 16]], slow: true }, { name: 'Warehouse Drone', tag: 'Dark Techno', r: [[0, 16]], slow: true, sound: 'Warehouse Pad' }], oct: 60, sound: 'Warm Pad' },
  ];

  const chordAt = (prog, bar, root, slow) => {
    const c = prog.ch[Math.floor(slow ? bar / 2 : bar) % prog.ch.length];
    return { root: root + c[0], iv: Q[c[1]] || Q[''], q: c[1] };
  };
  function voicing(c, base, prev) {
    const center = prev ? prev.reduce((a, b) => a + b, 0) / prev.length : base + 4;
    return c.iv.map((iv) => { let n = base + ((c.root + iv) % 12); while (n < center - 6) n += 12; while (n > center + 6) n -= 12; return n; }).sort((a, b) => a - b);
  }
  const step = (o) => Object.assign({ on: false, note: 48, vel: 0.85, gate: 0.5, slide: false, acc: false }, o);

  /* Erzeugt Steps (16tel-Raster) */
  PH.generate = function (catId, itemIdx, progIdx, keyRoot, bars, octShift) {
    const cat = PH.CATS.find((c) => c.id === catId), it = cat.items[itemIdx], prog = PH.PROGS[progIdx];
    const len = bars * 16, base = cat.oct + (octShift || 0) * 12 + (it.shift || 0), root = keyRoot;
    const steps = Array.from({ length: 128 }, () => step({}));
    let prev = null;
    for (let bar = 0; bar < bars; bar++) {
      const c = chordAt(prog, bar, root, it.slow);
      const o = bar * 16;
      if (catId === 'bass') {
        const bRoot = base + (c.root % 12) - (c.root % 12 > 7 ? 12 : 0);
        for (let i = 0; i < 16; i++) {
          const ch = it.p[i]; if (ch === '.' || ch === '-') continue;
          let len16 = 1; while (i + len16 < 16 && it.p[i + len16] === '-') len16++;
          const up = ch.toUpperCase();
          const n = ch === '^' ? bRoot + 1 : ch === '<' ? bRoot - 1 : up === 'O' ? bRoot + 12 : up === '5' ? bRoot + 7 : up === '3' ? bRoot + c.iv[1] : up === '7' ? bRoot + (c.iv[3] || 10) : bRoot;
          steps[o + i] = step({ on: true, note: n, vel: i % 4 === 2 ? 1 : 0.82, gate: len16 > 1 ? Math.min(1, len16 * 0.95) : 0.55, slide: ch !== up && it.acid, acc: it.acid && i % 3 === 0 });
          if (len16 > 1) steps[o + i].gate = 1; // Haltebogen: volle Länge, Rest per Tie (nächste Steps leer)
          if (len16 > 1) steps[o + i].tie = len16;
        }
      } else if (catId === 'arp') {
        const tones = c.iv.slice(0, 3).map((iv) => base + ((c.root + iv) % 12)).sort((a, b) => a - b);
        const ext = tones.concat(tones.map((n) => n + 12), tones.map((n) => n + 24));
        it.p.forEach((k, i) => { if (k == null) return; steps[o + i] = step({ on: true, note: ext[Math.min(ext.length - 1, k)], vel: i % 4 === 0 ? 0.95 : 0.72, gate: 0.45 }); });
      } else if (catId === 'hook') {
        const tones = c.iv.slice(0, 4).map((iv) => base + 12 + ((c.root + iv) % 12)).sort((a, b) => a - b);
        const v4 = [tones[0], tones[1], tones[2], tones[0] + 12];
        it.p.forEach(([s, l, vce], k) => { steps[o + s] = step({ on: true, note: v4[vce], vel: k === 0 ? 1 : 0.82, gate: Math.min(1, l * 0.9), tie: l > 1 ? l : 0 }); });
      } else {
        // Akkorde / Pads – mehrstimmig
        if (it.slow && bar % 2 === 1) continue;
        it.r.forEach(([s, l]) => {
          const v = voicing(c, base, prev); prev = v;
          const L = it.slow ? 32 : l;
          steps[o + s] = step({ on: true, note: v[0], chord: v, label: NN[c.root % 12] + c.q, vel: 0.8, gate: 1, tie: L });
        });
      }
    }
    return { len, steps };
  };

  /* Gate über mehrere Steps: tie → Gate-Faktor relativ zur Step-Länge */
  PH.applyTies = function (steps) {
    steps.forEach((s) => { if (s.tie && s.tie > 1) { s.gate = Math.min(s.tie * 0.96, 32); } delete s.tie; });
    return steps;
  };
})();
