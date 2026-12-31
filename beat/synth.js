'use strict';
/* BUMBUM Beat – Synth-Spuren: BB-1-Synth als Spur im Sequencer.
   Spur:  { syn: { p: Instrument, cut, rev, dly, view }, vol, tune, mute, steps: [null | { n: [Noten], g: Länge in Steps, v, s: Slide }] }
   Jede Spur bekommt pro Clip eine eigene BB-1-Engine (eigene Effekte), die nach dem Clip wieder abgebaut wird. */
(function () {
  const B = window.BEAT, S = window.BBS, PH = S.Phrases;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const SY = B.synth = {};
  const NN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'H'];
  SY.NN = NN;
  SY.noteName = (n) => NN[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);
  SY.isBlack = (n) => [1, 3, 6, 8, 10].includes(((n % 12) + 12) % 12);

  /* ---------- Instrumente ---------- */
  SY.PRESETS = S.PRESETS;
  SY.CATS = [
    { id: 'Bass', label: 'BASS', short: 'SYN BASS' }, { id: 'Lead', label: 'LEAD', short: 'LEAD' }, { id: 'Keys', label: 'KEYS', short: 'KEYS' },
    { id: 'Pad', label: 'PADS', short: 'PAD' }, { id: 'Pluck', label: 'PLUCK', short: 'PLUCK' }, { id: 'Brass', label: 'STABS', short: 'STAB' },
    { id: 'Sequenz', label: 'SEQUENZ', short: 'SEQ' }, { id: 'Dark Techno', label: 'DARK', short: 'DARK' }, { id: 'FX', label: 'FX', short: 'SYN FX' },
  ];
  SY.preset = (name) => S.PRESETS.find((p) => p.name === name) || S.PRESETS[0];
  SY.catOf = (name) => SY.preset(name).cat;
  SY.label = (row) => { const c = SY.CATS.find((x) => x.id === SY.catOf(row.syn.p)); return c ? c.short : 'SYNTH'; };
  const sig = (row, bpm) => [row.syn.p, row.syn.cut, row.syn.rev, row.syn.dly, bpm, JSON.stringify(row.syn.mod || {})].join('|');
  SY.patchFor = function (row) {
    const p = S.mergePatch(JSON.parse(JSON.stringify(SY.preset(row.syn.p)))), o = row.syn;
    p.flt.cut = clamp(p.flt.cut + (o.cut || 0), 0.02, 1);
    if (o.rev != null) { p.fx.reverb.on = o.rev > 0.01; p.fx.reverb.mix = o.rev; }
    if (o.dly != null) { p.fx.delay.on = o.dly > 0.01; p.fx.delay.mix = o.dly; }
    // eigene Änderungen (Kurven & Effekte) über das Preset legen
    const deep = (dst, src) => { Object.keys(src || {}).forEach((k) => { if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k])) { dst[k] = dst[k] || {}; deep(dst[k], src[k]); } else dst[k] = src[k]; }); };
    deep(p, o.mod);
    return p;
  };
  SY.getPath = (o, path) => path.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
  SY.setPath = (o, path, v) => { const ks = path.split('.'); let a = o; ks.slice(0, -1).forEach((k) => { a = a[k] = a[k] || {}; }); a[ks[ks.length - 1]] = v; };

  /* ---------- Tonart & Akkord-Vorschläge ---------- */
  const SCALE = { minor: [0, 2, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11] };
  const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7, 12], mb9: [0, 3, 7, 13], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11] };
  SY.scalePcs = (row) => { const pr = S.Phrases.PROGS[row.syn.prog || 0], k = ((row.syn.root % 12) + 12) % 12; return new Set(SCALE[pr.mode === 'major' ? 'major' : 'minor'].map((i) => (k + i) % 12)); };
  // Akkorde der gewählten Folge in der Tonart des Ausgangstons
  SY.progChords = function (row) {
    const pr = S.Phrases.PROGS[row.syn.prog || 0], k = ((row.syn.root % 12) + 12) % 12;
    return pr.ch.map(([iv, q]) => {
      const r = (k + iv) % 12, ivs = QUAL[q] || QUAL[''];
      const name = NN[r] + (q === 'm' ? 'm' : q === '' ? '' : q);
      return { name, pcs: new Set(ivs.map((x) => (r + x) % 12)), rootPc: r, ivs };
    });
  };
  SY.chordForBar = (row, bar) => { const cs = SY.progChords(row); return cs[bar % cs.length]; };
  // Akkord nah am Ausgangston setzen
  SY.voiceChord = function (row, ch) {
    let n0 = row.syn.root + ((ch.rootPc - row.syn.root % 12 + 24) % 12);
    if (n0 > row.syn.root + 5) n0 -= 12;
    return ch.ivs.filter((x) => x < 12).map((x) => n0 + x);
  };
  // passendes Grund-Register je Instrument (Klavierrolle / erste Note)
  SY.homeNote = (name) => ({ Bass: 33, 'Dark Techno': 45, Pad: 57, Keys: 57, Brass: 57, Pluck: 69, Lead: 69, Sequenz: 57, FX: 57 }[SY.catOf(name)] || 57);

  SY.newRow = function (len, name) {
    const p = name || 'Fat Moog Bass';
    return { syn: { p, cut: 0, rev: null, dly: null, root: SY.homeNote(p), prog: 0, mod: {}, last: [SY.homeNote(p)] }, vol: 0.8, tune: 0, mute: false, steps: Array(len).fill(null) };
  };
  SY.fixRow = function (r, len) {
    const src = Array.isArray(r.steps) ? r.steps : [], L = Math.max(1, src.length);
    const fx = (s) => (s && Array.isArray(s.n) && s.n.length ? { n: s.n.map((x) => clamp(x | 0, 12, 108)).slice(0, 8), g: clamp(+s.g || 1, 0.1, 64), v: clamp(s.v == null ? 0.85 : +s.v, 0.1, 1), s: !!s.s } : null);
    const syn = Object.assign({ p: 'Fat Moog Bass', cut: 0, rev: null, dly: null }, r.syn);
    if (!S.PRESETS.some((p) => p.name === syn.p)) syn.p = 'Fat Moog Bass';
    syn.root = clamp((syn.root != null ? syn.root : syn.view != null ? syn.view + 5 : SY.homeNote(syn.p)) | 0, 24, 96); delete syn.view;
    syn.prog = clamp(syn.prog | 0, 0, S.Phrases.PROGS.length - 1);
    syn.mod = syn.mod && typeof syn.mod === 'object' ? syn.mod : {};
    syn.last = Array.isArray(syn.last) && syn.last.length ? syn.last : [syn.root];
    return { syn, vol: r.vol == null ? 0.8 : r.vol, tune: r.tune || 0, mute: !!r.mute,
      steps: Array.from({ length: len }, (_, k) => (src.length ? fx(src[k % L]) : null)) };
  };
  SY.cloneStep = (s) => (s ? { n: s.n.slice(), g: s.g, v: s.v, s: s.s } : null);

  // Akkordname für die Anzeige (Am, F, C …) – sonst Grundton
  SY.stepLabel = function (s) {
    if (!s) return '';
    if (s.n.length < 2) return NN[((s.n[0] % 12) + 12) % 12];
    const pcs = new Set(s.n.map((x) => ((x % 12) + 12) % 12));
    for (const n of s.n.slice().sort((a, b) => a - b)) {
      const r = ((n % 12) + 12) % 12;
      if (pcs.has((r + 7) % 12)) { if (pcs.has((r + 3) % 12)) return NN[r] + 'm'; if (pcs.has((r + 4) % 12)) return NN[r]; }
    }
    return NN[((Math.min(...s.n) % 12) + 12) % 12] + '+';
  };

  /* ---------- Muster-Generator (aus der BB-1-Phrasen-Bibliothek) ---------- */
  SY.PHRASE_CATS = PH.CATS.map((c) => ({ id: c.id, label: { bass: 'BASSLINES', arp: 'ARPS', hook: 'HOOKS', chord: 'AKKORDE', pad: 'PADS' }[c.id] || c.label.toUpperCase(), items: c.items, sound: c.sound }));
  SY.PROGS = PH.PROGS;
  SY.KEYS = NN;
  SY.generate = function (catId, itemIdx, progIdx, keyRoot, len, oct) {
    const bars = Math.max(1, Math.round(len / 16));
    const out = PH.generate(catId, itemIdx, progIdx, keyRoot, bars, oct || 0);
    const st = PH.applyTies(out.steps);
    const steps = Array.from({ length: len }, (_, i) => {
      const s = st[i]; if (!s || !s.on) return null;
      return { n: s.chord && s.chord.length > 1 ? s.chord.slice() : [s.note], g: Math.round(clamp(s.gate, 0.1, 64) * 100) / 100, v: s.acc ? 1 : s.vel, s: !!s.slide };
    });
    const cat = PH.CATS.find((c) => c.id === catId), it = cat.items[itemIdx];
    return { steps, sound: it.sound || cat.sound };
  };

  /* ---------- Klang ---------- */
  const K = 1.25; // Pegel-Angleich Synth ↔ Samples
  function engineFor(c, G, row, dest, bpm) {
    if (!c.engines) c.engines = new Map();
    let e = c.engines.get(row);
    if (!e || e.G !== G) {
      const out = G.ctx.createGain(); out.connect(dest);
      // Engines von Spuren, die es im Beat nicht mehr gibt (anderer Beat geladen), abbauen
      if (c.beat) c.engines.forEach((x, r) => { if (!c.beat.rows.includes(r)) { c.engines.delete(r); retire(x, G.ctx.currentTime); } });
      const eng = new S.Engine({ ctx: G.ctx, dest: out, offline: !!G.offline });
      eng.bpm = bpm; eng.patch = SY.patchFor(row); eng.init();
      e = { G, eng, out, sig: sig(row, bpm) };
      c.engines.set(row, e);
    } else if (e.sig !== sig(row, bpm)) { e.eng.bpm = bpm; e.eng.apply(SY.patchFor(row)); e.sig = sig(row, bpm); }
    const v = (row.vol == null ? 0.8 : row.vol) / 0.8;
    e.out.gain.value = v * v * K;
    return e.eng;
  }
  // Einen Step einer Synth-Spur einplanen. dur = Länge eines 16tels (schon durch Clip-Tempo geteilt)
  SY.play = function (c, G, dest, row, step, t, dur, bpm) {
    const s = row.steps[step]; if (!s) return;
    const E = engineFor(c, G, row, dest, bpm), len = row.steps.length;
    const prev = row.steps[(step - 1 + len) % len], nx = row.steps[(step + 1) % len];
    const slide = !!(s.s && nx);
    const d = slide ? dur * Math.max(1.05, s.g) : dur * s.g * (s.g >= 1 ? 0.96 : 1);
    const tr = row.tune || 0, vel = s.v == null ? 0.85 : s.v;
    if (s.n.length > 1) s.n.forEach((n) => E.noteOn(n + tr, vel, t, d));
    else E.noteOn(s.n[0] + tr, vel, t, d, { slide: !!(prev && prev.s) });
  };
  SY.ensure = (c, G, row, dest, bpm) => engineFor(c, G, row, dest, bpm);
  // Engines eines Clips nach dem Ausklingen abbauen
  SY.release = function (c, at) {
    if (!c.engines) return;
    const list = Array.from(c.engines.values()); c.engines.clear();
    list.forEach((e) => retire(e, at));
  };
  function retire(e, at) {
    const now = e.G.ctx.currentTime, wait = Math.max(0, (at || now) - now) + 4;
    try { e.out.gain.setTargetAtTime(0, Math.max(now, (at || now) + 3), 0.3); } catch (err) { /* */ }
    setTimeout(() => { e.eng.dispose(); try { e.out.disconnect(); } catch (err) { /* */ } }, wait * 1000);
  }
  // Vorhören (eigener kleiner Clip, Engine bleibt pro Spur kurz bestehen)
  const PV = { engines: new Map() };
  let pvT = 0;
  SY.preview = function (A, row, notes, len) {
    A.unlock();
    const G = A.G, ns = notes || row.syn.last || [SY.homeNote(row.syn.p)];
    const E = engineFor(PV, G, row, G.bus, A.bpm), t = A.now() + 0.03, d = len || 0.35;
    ns.forEach((n) => E.noteOn(n + (row.tune || 0), 0.9, t, d));
    clearTimeout(pvT); pvT = setTimeout(() => SY.release(PV), 6000);
  };

  /* ---------- Fertige Synth-Beats ---------- */
  const keyA = 9;
  const synRow = (catId, item, prog, len, name, o) => {
    const g = SY.generate(catId, item, prog, keyA, len, (o && o.oct) || 0);
    const r = SY.newRow(len, name || g.sound);
    r.steps = g.steps; r.syn.prog = prog;
    const ns = []; g.steps.forEach((x) => { if (x) ns.push(...x.n); });
    if (ns.length) { const lo = Math.min(...ns), hi = Math.max(...ns), mid = Math.round((lo + hi) / 2); r.syn.root = mid - ((mid - 9 + 120) % 12); if (r.syn.root < lo - 2) r.syn.root += 12; } Object.assign(r.syn, (o && o.syn) || {}); if (o && o.vol != null) r.vol = o.vol;
    return r;
  };
  const idx = (catId, name) => PH.CATS.find((c) => c.id === catId).items.findIndex((x) => x.name === name);
  const prog = (name) => PH.PROGS.findIndex((p) => p.name === name);
  function withSynth(beatName, base, rows, extra) {
    const b = JSON.parse(JSON.stringify(base));
    b.name = beatName; b.len = 64;
    // Sample-Bass und -Akkorde weichen den Synths
    const drop = new Set((extra && extra.drop) || ['bass', 'stab']);
    b.rows = b.rows.filter((r) => !drop.has(B.sound(r.snd).cat));
    b.rows = b.rows.map((r) => Object.assign(r, { steps: Array.from({ length: 64 }, (_, k) => r.steps[k % r.steps.length]) }));
    b.rows = b.rows.concat(rows.map((f) => f()));
    if (extra) { delete extra.drop; Object.assign(b, extra); }
    return b;
  }
  const pre = (group, name) => (B.PRESETS.find((p) => p.group === group && p.beat.name === name) || B.PRESETS.find((p) => p.group === group) || B.PRESETS[1]).beat;
  const add = (beat) => B.PRESETS.push({ group: 'MIT SYNTHS', beat });
  try {
    add(withSynth('Deep House Chords', pre('HOUSE', 'Deep House 120'), [
      () => synRow('bass', idx('bass', 'Deep House Walk'), prog('i7 – iv7'), 64, 'Fat Moog Bass', { vol: 0.75, syn: { cut: -0.08 } }),
      () => synRow('chord', idx('chord', 'Offbeat-Stabs'), prog('i7 – iv7'), 64, 'Dub Chord', { vol: 0.62 }),
    ], { tip: 'Deep House mit Moog-Bass und Dub-Akkorden – tippe auf eine SYNTH-Spur für Klang, Muster und Noten' }));
    add(withSynth('Piano House Synth', pre('HOUSE', 'Piano House 126'), [
      () => synRow('bass', idx('bass', 'Offbeat House'), prog('vi – IV – I – V'), 64, 'Pluck Bass', { vol: 0.7 }),
      () => synRow('chord', idx('chord', 'House-Piano'), prog('vi – IV – I – V'), 64, 'House Piano', { vol: 0.6 }),
    ], { tip: 'Klassische House-Piano-Akkorde über Offbeat-Bass' }));
    add(withSynth('Tech House Bounce', pre('TECH HOUSE', 'Tech House 126'), [
      () => synRow('bass', idx('bass', 'Bounce'), prog('i – VII'), 64, 'Rolling Tech', { vol: 0.75 }),
      () => synRow('hook', idx('hook', 'Vocal-Chop Rhythm'), prog('i – VII'), 64, 'Pluck', { vol: 0.5, syn: { dly: 0.25 } }),
    ], { tip: 'Hüpfender Tech-House-Bass und ein Pluck-Riff mit Echo' }));
    add(withSynth('Melodic Techno', pre('TECHNO', 'Hypnotic 128'), [
      () => synRow('bass', idx('bass', 'Rolling Techno'), prog('i – VII – VI – VII'), 64, 'Rolling Tech', { vol: 0.7 }),
      () => synRow('arp', idx('arp', 'Broken Chord 8tel'), prog('i – VII – VI – VII'), 64, 'Trance Pluck Lead', { vol: 0.5, syn: { dly: 0.3, rev: 0.3 } }),
      () => synRow('pad', 0, prog('i – VII – VI – VII'), 64, 'Warm Pad', { vol: 0.45 }),
    ], { tip: 'Melodic Techno: rollender Bass, Arp mit Echo und ein Pad – Akkordfolge über 4 Takte' }));
    add(withSynth('Acid Techno', pre('TECHNO', 'Peak Techno 132'), [
      () => synRow('bass', idx('bass', 'Acid 303'), prog('i (statisch)'), 64, 'Acid Line', { vol: 0.62 }),
    ], { tip: 'Peak-Techno mit 303-Acid-Linie – dreh in der Spur am FILTER' }));
    add(withSynth('Dark Peak Synth', pre('TECHNO', 'Rumble Techno 129'), [
      () => synRow('hook', idx('hook', 'Peak Repeat'), prog('i – bVII – bII – i'), 64, 'Peak Time Lead', { vol: 0.5 }),
      () => synRow('chord', idx('chord', 'Dark Stabs'), prog('i – bVII – bII – i'), 64, 'Dissonant Stab', { vol: 0.5 }),
    ], { tip: 'Dunkler Peak-Time-Techno mit Lead und dissonanten Stabs' }));
    add(withSynth('Electro Synth Funk', pre('ELECTRO', 'Electro Funk 128'), [
      () => synRow('bass', idx('bass', 'Electro Funk'), prog('i – iv – VII – III'), 64, 'Pulse Funk', { vol: 0.72 }),
      () => synRow('hook', idx('hook', 'Techno Riff'), prog('i – iv – VII – III'), 64, 'Square Lead', { vol: 0.42, syn: { dly: 0.22 } }),
    ], { tip: 'Electro mit Funk-Bass und Square-Lead' }));
    add(withSynth('Rolling Synth Groove', pre('ROLLING TECH HOUSE', 'Rolling Groove 126'), [
      () => synRow('bass', idx('bass', 'Rolling Techno'), prog('i – VII'), 64, 'Rolling Tech', { vol: 0.72 }),
      () => synRow('hook', idx('hook', 'Vocal-Chop Rhythm'), prog('i – VII'), 64, 'Pluck', { vol: 0.42, syn: { dly: 0.25 } }),
    ], { tip: 'Rolling Tech House mit Synth-Bass zum Umbauen – tippe auf die Bass-Spur und verschieb die Noten' }));
  } catch (e) { console.warn('Synth-Presets', e); }
})();
