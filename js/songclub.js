'use strict';
/* BUMBUM – Song → Club: Akkorde (und Melodie) eingeben, Club-Beat erzeugen */
(function (BB) {
  const $ = BB.$, $$ = BB.$$;
  const SC = BB.SongClub = {};

  /* ---------- Akkord-Parser ---------- */
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11, H: 11 };
  const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const QUAL = {
    '': [0, 4, 7], maj: [0, 4, 7], M: [0, 4, 7], dur: [0, 4, 7],
    m: [0, 3, 7], min: [0, 3, 7], '-': [0, 3, 7], moll: [0, 3, 7],
    7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], M7: [0, 4, 7, 11], j7: [0, 4, 7, 11],
    m7: [0, 3, 7, 10], '-7': [0, 3, 7, 10], min7: [0, 3, 7, 10], mmaj7: [0, 3, 7, 11],
    dim: [0, 3, 6], '°': [0, 3, 6], dim7: [0, 3, 6, 9], m7b5: [0, 3, 6, 10], aug: [0, 4, 8], '+': [0, 4, 8],
    sus2: [0, 2, 7], sus4: [0, 5, 7], sus: [0, 5, 7], 5: [0, 7],
    add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9],
    9: [0, 4, 7, 10, 14], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14],
  };
  SC.parseChord = function (tok) {
    const m = String(tok).trim().match(/^([A-Ha-h])([#b]?)([^/]*)(?:\/([A-Ha-h])([#b]?))?$/);
    if (!m) return null;
    const letter = m[1];
    let root = NOTE[letter.toUpperCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    root = (root + 12) % 12;
    let q = m[3];
    // deutsche Schreibweise: kleiner Buchstabe = Moll ("a" = A-Moll)
    if (letter === letter.toLowerCase() && q === '') q = 'm';
    let iv = QUAL[q];
    if (!iv) iv = /^m(?!aj)/.test(q) ? QUAL.m : QUAL[''];
    const bass = m[4] ? (NOTE[m[4].toUpperCase()] + (m[5] === '#' ? 1 : m[5] === 'b' ? -1 : 0) + 12) % 12 : root;
    return { name: tok, root, iv, bass, minor: iv[1] === 3 };
  };

  /* Text → Zeitleiste [{chord, s, l}] in 16tel-Steps */
  SC.parse = function (text, perChordBars) {
    const src = String(text || '').trim();
    const out = [], errors = [];
    let s = 0;
    const push = (tok, len) => {
      let ch;
      if (tok === '-' || tok === '%') ch = out.length ? out[out.length - 1].chord : null;
      else ch = SC.parseChord(tok);
      if (!ch) { errors.push(tok); return; }
      out.push({ chord: ch, s, l: len }); s += len;
    };
    if (src.includes('|')) {
      src.split('|').map((b) => b.trim()).filter(Boolean).forEach((bar) => {
        const toks = bar.split(/\s+/).filter(Boolean);
        const n = toks.length, base = Math.floor(16 / n);
        toks.forEach((t, k) => push(t, k === n - 1 ? 16 - base * (n - 1) : base));
      });
    } else {
      src.split(/[\s,]+/).filter(Boolean).forEach((t) => {
        const mm = t.match(/^(.+?):(\d+(?:[.,]\d+)?)$/);
        const bars = mm ? parseFloat(mm[2].replace(',', '.')) : perChordBars;
        push(mm ? mm[1] : t, Math.max(4, Math.round(bars * 16)));
      });
    }
    // auf 8 Takte begrenzen, auf ganze Takte auffüllen
    let total = s, cut = false;
    if (total > 128) {
      cut = true;
      while (out.length && out[out.length - 1].s >= 128) out.pop();
      if (out.length) { const last = out[out.length - 1]; last.l = Math.min(last.l, 128 - last.s); }
      total = 128;
    }
    const full = Math.max(16, Math.ceil(total / 16) * 16);
    if (out.length && full > total) out[out.length - 1].l += full - total;
    return { items: out, total: out.length ? full : 0, errors, cut };
  };

  /* ---------- Tonarten & Akkord-Helfer ---------- */
  const SCALES = {
    major: { iv: [0, 2, 4, 5, 7, 9, 11], q: ['', 'm', 'm', '', '', 'm', 'dim'], roman: ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'] },
    minor: { iv: [0, 2, 3, 5, 7, 8, 10], q: ['m', 'dim', '', 'm', 'm', '', ''], roman: ['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII'] },
  };
  const chordName = (root, q) => NAMES[(root + 120) % 12] + q;
  SC.diatonic = function (keyRoot, mode) {
    const S = SCALES[mode];
    return S.iv.map((iv, k) => ({ roman: S.roman[k], name: chordName(keyRoot + iv, S.q[k]) }));
  };
  /* Bekannte Akkordfolgen (frei verwendbar) – Stufen 0-basiert */
  SC.PROGRESSIONS = {
    major: [
      ['Pop I–V–vi–IV', [0, 4, 5, 3]], ['Ballade vi–IV–I–V', [5, 3, 0, 4]], ['Dance I–vi–IV–V', [0, 5, 3, 4]],
      ['Hymne IV–V–vi–I', [3, 4, 5, 0]], ['Feel-Good I–IV–vi–V', [0, 3, 5, 4]], ['Jazzy ii–V–I–vi', [1, 4, 0, 5]],
    ],
    minor: [
      ['Dance i–VI–III–VII', [0, 5, 2, 6]], ['Epic i–VI–VII–i', [0, 5, 6, 0]], ['Trance i–VII–VI–VII', [0, 6, 5, 6]],
      ['Dark i–iv–VII–III', [0, 3, 6, 2]], ['Klassik i–iv–v–i', [0, 3, 4, 0]], ['Deep i–VI–iv–v', [0, 5, 3, 4]],
    ],
  };

  /* ---------- Stil-Bausteine ---------- */
  // Bass: R Grundton, O Oktave, F Quinte, T Terz; Großbuchstabe = Akzent
  const BASS = {
    offbeat: { label: 'Offbeat', p: '..R...R...R...R.', len: 2 },
    rolling: { label: 'Rolling', p: '.RRR.RRR.RRR.RRR', len: 1 },
    pump: { label: '8tel', p: 'R.R.R.R.R.R.R.R.', len: 1 },
    groove: { label: 'Groove', p: '.R.RO.R..R.TR.F.', len: 1 },
    octave: { label: 'Oktaven', p: 'R.O.R.O.R.O.R.O.', len: 1 },
    acid: { label: 'Acid', p: 'RO.RT.RF.RO.F.RO', len: 1 },
    long: { label: 'Lang', p: 'R...............', len: 0 },
  };
  const CHORDS = {
    stab: { label: 'Offbeat-Stabs', r: [[2, 1], [6, 1], [10, 1], [14, 1]], snd: 'House Stab' },
    piano: { label: 'House-Piano', r: [[0, 2], [3, 1], [6, 2], [10, 1], [12, 2]], snd: 'Piano Pluck' },
    dub: { label: 'Dub-Stabs', r: [[3, 1], [7, 1], [11, 1], [15, 1]], snd: 'Dub Stab', fx: ['DELAY', 0.5] },
    organ: { label: 'Orgel', r: [[0, 3], [4, 3], [8, 3], [12, 3]], snd: 'Organ Chord' },
    pad: { label: 'Pad', r: 'hold', snd: 'Soft Pad', fx: ['REVERB', 0.45] },
    none: { label: 'Aus', r: [] },
  };
  const LEADS = { none: 'Aus', arp: 'Arpeggio', hook: 'Hook', mine: 'Meine Melodie (Spur 8)' };
  const STYLE = {
    HOUSE: { bass: 'offbeat', chords: 'piano', lead: 'hook', bassSnd: 'Funky Pulse', leadSnd: 'Pluck Lead' },
    TECHHOUSE: { bass: 'groove', chords: 'dub', lead: 'hook', bassSnd: 'Tekk Rolling', leadSnd: 'Pluck Lead' },
    TECHNO: { bass: 'rolling', chords: 'dub', lead: 'arp', bassSnd: 'Reese Wide', leadSnd: 'Pluck Lead' },
    ELECTRO: { bass: 'octave', chords: 'stab', lead: 'arp', bassSnd: 'Square Sub', leadSnd: 'Square Lead' },
  };

  /* ---------- Erzeugen ---------- */
  const at = (items, s) => { for (const it of items) if (s >= it.s && s < it.s + it.l) return it; return items[items.length - 1]; };
  const bassNote = (pc) => { let b = 36 + pc; if (pc >= 7) b -= 12; return b; };

  function voicing(chord, prev) {
    // enge Lage um die Mitte des vorherigen Akkords (sanfte Stimmführung)
    const center = prev ? prev.reduce((a, b) => a + b, 0) / prev.length : 62;
    const pcs = chord.iv.slice(0, 4).map((iv) => (chord.root + iv) % 12);
    const notes = pcs.map((pc) => {
      let n = 48 + pc;
      while (n < center - 6) n += 12;
      while (n > center + 6) n -= 12;
      return n;
    });
    return notes.sort((a, b) => a - b);
  }

  SC.generate = function (o) {
    const tl = SC.parse(o.chords, o.perBar);
    if (!tl.items.length) return { error: 'Keine gültigen Akkorde gefunden.' };
    const T = tl.total, items = tl.items;
    const tr = o.transpose || 0;
    const P = BB.project;
    const genre = o.genre, st = STYLE[genre] || STYLE.HOUSE;
    // Drum-Groove aus der Datenbank
    let g = BB.Grooves.all().find((x) => x.id === o.grooveId);
    if (!g) { const pool = BB.Grooves.all().filter((x) => x.genre === genre && (!o.sub || x.sub === o.sub)); g = pool[Math.floor(Math.random() * pool.length)]; }
    const melody = (o.lead === 'mine') ? P.parts[7].notes.map((n) => Object.assign({}, n)) : null;
    const melodyLen = melody && melody.length ? Math.max(16, Math.ceil(Math.max(...melody.map((n) => n.s + n.l)) / 16) * 16) : 0;

    BB.History.push('Song → Club');
    P.bpm = o.bpm || g.bpm; P.swing = g.swing; P.length = T;
    P.genre = genre; P.sub = g.sub; P.name = o.title || 'Club Version';
    const k0 = items[0].chord;
    P.key = NAMES[(k0.root + tr + 120) % 12] + (k0.minor ? 'm' : '');
    P.grooveId = null;

    // Drums (Spuren 1,2,3,4,6) über die ganze Länge wiederholen
    const loop = (notes, glen) => {
      const out = [];
      for (let off = 0; off < T; off += glen) notes.forEach((n) => { if (n.s + off < T) out.push(Object.assign({}, n, { s: n.s + off })); });
      return out;
    };
    [0, 1, 2, 3, 5].forEach((i) => {
      P.parts[i].notes = loop(g.tracks[i] || [], g.length);
      if (o.withSounds !== false && g.sounds[i]) BB.Grooves.applySound(i, g.sounds[i]);
    });
    // Crash/Fill-Gefühl: Open Hat am Ende des letzten Takts verstärken
    // Bass (Spur 5)
    const B = BASS[o.bass] || BASS[st.bass];
    const bassNotes = [];
    if (B.len === 0) {
      items.forEach((it) => bassNotes.push({ s: it.s, p: bassNote(it.chord.bass) + tr, v: 1, l: it.l }));
    } else {
      for (let s = 0; s < T; s++) {
        const ch = B.p[s % 16];
        if (ch === '.') continue;
        const it = at(items, s), c = it.chord;
        const base = bassNote(c.bass) + tr;
        const p = ch === 'O' ? base + 12 : ch === 'F' ? base + 7 : ch === 'T' ? base + c.iv[1] : base;
        const l = Math.max(1, Math.min(B.len, it.s + it.l - s));
        bassNotes.push({ s, p, v: s % 4 === 2 ? 1 : 0.82, l });
      }
    }
    P.parts[4].notes = bassNotes;
    if (o.withSounds !== false) BB.Grooves.applySound(4, o.bassSnd || st.bassSnd);

    // Akkorde (Spur 7) – mehrstimmig
    const C = CHORDS[o.chordStyle] || CHORDS[st.chords];
    const chordNotes = [];
    let prev = null;
    if (C.r === 'hold') {
      items.forEach((it) => { const v = voicing(it.chord, prev); prev = v; v.forEach((p) => chordNotes.push({ s: it.s, p: p + tr, v: 0.75, l: it.l })); });
    } else if (C.r.length) {
      for (let bar = 0; bar < T; bar += 16) {
        C.r.forEach(([rs, rl]) => {
          const s = bar + rs; if (s >= T) return;
          const it = at(items, s);
          const v = voicing(it.chord, prev); prev = v;
          const l = Math.max(1, Math.min(rl, it.s + it.l - s));
          v.forEach((p) => chordNotes.push({ s, p: p + tr, v: 0.8, l }));
        });
      }
    }
    P.parts[6].notes = chordNotes;
    if (o.withSounds !== false && C.snd) {
      BB.Grooves.applySound(6, C.snd);
      const pt = P.parts[6];
      if (C.fx) { pt.ifxType = C.fx[0]; pt.ifx = C.fx[1]; } else { pt.ifxType = 'OFF'; pt.ifx = 0; }
      pt.level = 0.55;
    }

    // Lead (Spur 8)
    const leadNotes = [];
    if (o.lead === 'arp') {
      const sixteen = genre === 'TECHNO' || genre === 'ELECTRO';
      const stepW = sixteen ? 1 : 2;
      let k = 0;
      for (let s = 0; s < T; s += stepW) {
        const c = at(items, s).chord;
        const tones = c.iv.slice(0, 3).map((iv) => 72 + ((c.root + iv) % 12)).sort((a, b) => a - b);
        const seq = tones.concat([tones[0] + 12, tones[1] + 12, tones[0] + 12]);
        leadNotes.push({ s, p: seq[k % seq.length] + tr, v: k % 4 === 0 ? 1 : 0.7, l: stepW });
        k++;
      }
    } else if (o.lead === 'hook') {
      // Motiv pro Takt, Töne aus dem jeweiligen Akkord, sanfte Melodieführung
      const rhythms = [[[0, 2], [3, 1], [6, 2], [10, 1], [12, 3]], [[0, 1], [2, 1], [4, 2], [7, 1], [10, 2], [14, 2]], [[2, 2], [6, 2], [9, 1], [11, 1], [12, 4]]];
      const rh = rhythms[(o.chords.length + T) % rhythms.length];
      let last = 76;
      for (let bar = 0; bar < T; bar += 16) {
        rh.forEach(([rs, rl], idx) => {
          const s = bar + rs; if (s >= T) return;
          const c = at(items, s).chord;
          const cands = [];
          c.iv.slice(0, 4).forEach((iv) => { for (let o2 = 60; o2 <= 88; o2 += 12) cands.push(o2 + ((c.root + iv) % 12)); });
          const dir = ((bar / 16) % 2 === 0) === (idx % 2 === 0) ? 1 : -1;
          const goal = BB.clamp(last + dir * 3, 70, 84);
          cands.sort((a, b) => Math.abs(a - goal) - Math.abs(b - goal));
          last = cands[0];
          leadNotes.push({ s, p: last + tr, v: idx === 0 ? 1 : 0.8, l: rl });
        });
      }
    } else if (o.lead === 'mine' && melody && melody.length) {
      for (let off = 0; off < T; off += melodyLen) melody.forEach((n) => { if (n.s + off < T) leadNotes.push(Object.assign({}, n, { s: n.s + off })); });
    }
    P.parts[7].notes = leadNotes;
    if (o.withSounds !== false && (o.lead === 'arp' || o.lead === 'hook')) { BB.Grooves.applySound(7, o.leadSnd || st.leadSnd); P.parts[7].level = 0.5; P.parts[7].ifxType = 'DELAY'; P.parts[7].ifx = 0.25; }
    if (o.lead === 'mine' && P.parts[7].engine === 'SAMPLE') BB.Grooves.applySound(7, 'Pluck Lead');

    P.parts.forEach((p) => { p.mute = false; p.solo = false; });
    BB.Audio.applyAll(); BB.Audio.syncTempo();
    BB.emit('bpm');
    return { ok: true, groove: g, total: T, cut: tl.cut, errors: tl.errors };
  };

  /* ---------- Oberfläche ---------- */
  const DEF = { title: '', chords: 'Am F C G', perBar: 1, keyRoot: 9, mode: 'minor', genre: 'TECHHOUSE', sub: '', grooveId: '', bpm: 0, bass: '', chordStyle: '', lead: '', transpose: 0, withSounds: true };
  let S = load();
  function load() { try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem('bb-songclub') || '{}')); } catch (e) { return Object.assign({}, DEF); } }
  function save() { try { localStorage.setItem('bb-songclub', JSON.stringify(S)); } catch (e) { /* */ } }

  function seg(box, opts, cur, onPick) {
    box.innerHTML = '';
    opts.forEach(([v, l]) => {
      const b = document.createElement('button'); b.textContent = l; b.className = String(v) === String(cur) ? 'on' : '';
      b.addEventListener('click', () => { onPick(v); });
      box.appendChild(b);
    });
  }

  function insertChord(name) {
    const f = $('#scChords');
    const v = f.value.trim();
    f.value = (v ? v + ' ' : '') + name;
    S.chords = f.value; save(); renderTimeline();
  }

  function renderTimeline() {
    const tl = SC.parse(S.chords, S.perBar);
    const box = $('#scTimeline'); box.innerHTML = '';
    const T = tl.total || 16;
    for (let b = 0; b < T / 16; b++) { const m = document.createElement('span'); m.className = 'sc-bar'; m.style.left = (b * 16 / T * 100) + '%'; m.textContent = b + 1; box.appendChild(m); }
    tl.items.forEach((it, k) => {
      const d = document.createElement('div'); d.className = 'sc-chord' + (it.chord.minor ? ' min' : '');
      d.style.left = (it.s / T * 100) + '%'; d.style.width = (it.l / T * 100) + '%';
      d.style.setProperty('--c', BB.PART_COLORS[(it.chord.root) % 8]);
      d.textContent = it.chord.name;
      box.appendChild(d);
    });
    const info = $('#scInfo');
    const bars = tl.total / 16;
    let txt = tl.items.length ? `${tl.items.length} Akkorde · ${bars} Takt${bars === 1 ? '' : 'e'}` : 'Akkorde eingeben, z. B. Am F C G';
    if (tl.items.length) { const c = tl.items[0].chord; txt += ` · Tonart vermutlich ${NAMES[c.root]}${c.minor ? '-Moll' : '-Dur'}`; }
    if (tl.errors.length) txt += ` · ⚠ nicht erkannt: ${tl.errors.join(', ')}`;
    if (tl.cut) txt += ' · auf 8 Takte gekürzt';
    info.textContent = txt;
    info.classList.toggle('warn', tl.errors.length > 0);
  }

  function renderKeyTools() {
    const keySel = $('#scKey');
    if (!keySel.options.length) NAMES.forEach((n, i) => { const o = document.createElement('option'); o.value = i; o.textContent = n; keySel.appendChild(o); });
    keySel.value = S.keyRoot;
    seg($('#scMode'), [['minor', 'Moll'], ['major', 'Dur']], S.mode, (v) => { S.mode = v; save(); renderKeyTools(); });
    const dia = $('#scDia'); dia.innerHTML = '';
    SC.diatonic(+S.keyRoot, S.mode).forEach((c) => {
      const b = document.createElement('button'); b.className = 'sc-dia';
      const r = document.createElement('small'); r.textContent = c.roman;
      const n = document.createElement('b'); n.textContent = c.name;
      b.append(n, r);
      b.addEventListener('click', () => { insertChord(c.name); BB.Audio.ready && previewChord(c.name); });
      dia.appendChild(b);
    });
    const pr = $('#scProg'); pr.innerHTML = '';
    SC.PROGRESSIONS[S.mode].forEach(([label, degs]) => {
      const b = document.createElement('button'); b.className = 'chip'; b.textContent = label;
      b.style.setProperty('--c', 'var(--acc)');
      b.addEventListener('click', () => {
        const d = SC.diatonic(+S.keyRoot, S.mode);
        $('#scChords').value = degs.map((k) => d[k].name).join(' ');
        S.chords = $('#scChords').value; save(); renderTimeline();
      });
      pr.appendChild(b);
    });
  }

  function previewChord(name) {
    const c = SC.parseChord(name); if (!c) return;
    const P2 = Object.assign(BB.defaultPart('SYNTH'), { syn: BB.mergeSyn(BB.Synth.presetByName['House Stab']), level: 0.7 });
    voicing(c, null).forEach((p) => BB.Voices.trigger(BB.Audio.ctx, BB.Audio.bus, P2, BB.Audio.now() + 0.02, p, 0.7, 0.5, { noise: BB.Audio.noise }));
  }

  function renderStyle() {
    seg($('#scGenre'), [['HOUSE', 'House'], ['TECHHOUSE', 'Tech House'], ['TECHNO', 'Techno'], ['ELECTRO', 'Electro']], S.genre, (v) => { S.genre = v; S.sub = ''; S.grooveId = ''; S.bass = ''; S.chordStyle = ''; S.lead = ''; S.bpm = 0; save(); renderStyle(); });
    const subs = $('#scSubs'); subs.innerHTML = '';
    Object.keys(BB.Grooves.GENRES[S.genre].subs).forEach((sn) => {
      const b = document.createElement('button'); b.className = 'chip' + (S.sub === sn ? ' on' : ''); b.textContent = sn;
      b.style.setProperty('--c', 'var(--acc)');
      b.addEventListener('click', () => { S.sub = S.sub === sn ? '' : sn; S.grooveId = ''; save(); renderStyle(); });
      subs.appendChild(b);
    });
    const gs = $('#scGroove'); gs.innerHTML = '';
    const o0 = document.createElement('option'); o0.value = ''; o0.textContent = '🎲 Zufälliger passender Groove'; gs.appendChild(o0);
    BB.Grooves.all().filter((g) => g.genre === S.genre && (!S.sub || g.sub === S.sub)).forEach((g) => {
      const o = document.createElement('option'); o.value = g.id; o.textContent = `${g.name} · ${g.sub} · ${g.bpm}`; gs.appendChild(o);
    });
    gs.value = S.grooveId || '';
    const st = STYLE[S.genre];
    const sub = S.sub && BB.Grooves.GENRES[S.genre].subs[S.sub];
    const defBpm = sub ? Math.round((sub.bpm[0] + sub.bpm[1]) / 2) : ({ HOUSE: 124, TECHHOUSE: 126, TECHNO: 132, ELECTRO: 126 })[S.genre];
    $('#scBpm').value = S.bpm || defBpm;
    seg($('#scBass'), Object.entries(BASS).map(([k, v]) => [k, v.label]), S.bass || st.bass, (v) => { S.bass = v; save(); renderStyle(); });
    seg($('#scChordStyle'), Object.entries(CHORDS).map(([k, v]) => [k, v.label]), S.chordStyle || st.chords, (v) => { S.chordStyle = v; save(); renderStyle(); });
    seg($('#scLead'), Object.entries(LEADS), S.lead || st.lead, (v) => { S.lead = v; save(); renderStyle(); });
    $('#scTrans').textContent = (S.transpose > 0 ? '+' : '') + S.transpose;
    const mel = BB.project.parts[7].notes.length;
    $('#scMelInfo').textContent = mel ? `Spur 8 hat ${mel} Noten – wähle „Meine Melodie“, um sie zu übernehmen.` : 'Tipp: Spiele die Hook auf Spur 8 ein („Melodie einspielen“) und wähle dann „Meine Melodie“.';
  }

  function render() {
    $('#scTitle').value = S.title;
    $('#scChords').value = S.chords;
    seg($('#scPer'), [[0.5, '½ Takt'], [1, '1 Takt'], [2, '2 Takte']], S.perBar, (v) => { S.perBar = v; save(); render(); });
    $('#scSounds').checked = S.withSounds;
    renderKeyTools(); renderTimeline(); renderStyle();
  }

  function run(play) {
    S.bpm = +$('#scBpm').value || 0;
    const st = STYLE[S.genre];
    const res = SC.generate({
      title: S.title.trim() || 'Club Version', chords: S.chords, perBar: S.perBar, genre: S.genre, sub: S.sub, grooveId: S.grooveId,
      bpm: S.bpm, bass: S.bass || st.bass, chordStyle: S.chordStyle || st.chords, lead: S.lead || st.lead, transpose: S.transpose, withSounds: S.withSounds,
    });
    if (res.error) { BB.UI.toast(res.error, 3000); return; }
    save();
    BB.UI.page = 0; BB.Editor.page = 0;
    BB.UI.refreshAll(); BB.save();
    BB.project.parts.forEach((_, i) => BB.emit('notes', i));
    BB.Editor.refresh();
    BB.UI.flash('SONG → CLUB', `${res.total / 16} TAKTE ${BB.project.bpm} BPM`);
    BB.UI.toast(`Club-Version erzeugt · Drums: ${res.groove.name}`, 2600);
    if (play && !BB.Seq.playing) BB.Seq.start();
  }

  SC.init = function () {
    BB.on('open:songOverlay', render);
    $('#scTitle').addEventListener('input', (e) => { S.title = e.target.value; save(); });
    $('#scChords').addEventListener('input', (e) => { S.chords = e.target.value; save(); renderTimeline(); });
    $('#scKey').addEventListener('change', (e) => { S.keyRoot = +e.target.value; save(); renderKeyTools(); });
    $('#scClear').addEventListener('click', () => { $('#scChords').value = ''; S.chords = ''; save(); renderTimeline(); });
    $('#scBack').addEventListener('click', () => { const v = $('#scChords').value.trim().split(/\s+/); v.pop(); $('#scChords').value = v.join(' '); S.chords = $('#scChords').value; save(); renderTimeline(); });
    $('#scGroove').addEventListener('change', (e) => { S.grooveId = e.target.value; save(); });
    $('#scBpm').addEventListener('change', (e) => { S.bpm = +e.target.value || 0; save(); });
    $('#scTDown').addEventListener('click', () => { S.transpose = Math.max(-12, S.transpose - 1); save(); renderStyle(); });
    $('#scTUp').addEventListener('click', () => { S.transpose = Math.min(12, S.transpose + 1); save(); renderStyle(); });
    $('#scSounds').addEventListener('change', (e) => { S.withSounds = e.target.checked; save(); });
    $('#scPreview').addEventListener('click', () => run(true));
    $('#scApply').addEventListener('click', () => { run(true); BB.UI.close($('#songOverlay')); });
    $('#scRecMel').addEventListener('click', () => {
      // Club-Beat erzeugen (falls noch keiner), dann Spur 8 zum Einspielen vorbereiten
      if (BB.project.genre !== S.genre || !BB.project.parts[4].notes.length) run(false);
      const p = BB.project.parts[7];
      if (!BB.isSynth(p.engine)) BB.Grooves.applySound(7, 'Pluck Lead');
      p.notes = []; p.keyBase = 60;
      BB.UI.selectPart(7); BB.UI.mode = 'keys';
      BB.$$('#modes [data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === 'keys'));
      BB.UI.renderPads();
      if (!BB.Seq.recording) BB.UI.toggleRec();
      if (!BB.Seq.playing) BB.Seq.start();
      BB.UI.close($('#songOverlay'));
      document.getElementById('device').scrollIntoView({ behavior: 'smooth', block: 'end' });
      BB.UI.toast('Aufnahme läuft: Hook auf den Pads (KEYS) oder der Tastatur einspielen. Danach wieder „Song → Club“ → „Meine Melodie“.', 6000);
    });
  };
})(window.BB);
