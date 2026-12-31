'use strict';
/* BUMBUM Beat – Aufnahmestudio: Beatboxen, Summen, Klopfen aufnehmen → Analyse (Schläge, Melodie, Tempo, Tonart)
   → Beat oder ganzer Song im gewählten Stil. Eigene Mundgeräusche werden als Sounds in den Beat übernommen. */
(function () {
  const B = window.BEAT, A = B.audio, SY = B.synth, PH = window.BBS.Phrases;
  const $ = (q, r) => (r || document).querySelector(q);
  const $$ = (q, r) => Array.from((r || document).querySelectorAll(q));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const APP = () => window.BEATAPP;
  const toast = (m, ms) => APP().toast(m, ms);
  const MAX_SEC = 12;
  const NN = SY.NN;

  /* ---------- eigene Sounds dauerhaft speichern (IndexedDB) ---------- */
  const idb = () => new Promise((res, rej) => { const r = indexedDB.open('bbbeat-studio', 1); r.onupgradeneeded = () => r.result.createObjectStore('snd'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  async function putSound(id, name, blob) { try { const db = await idb(); await new Promise((res, rej) => { const t = db.transaction('snd', 'readwrite'); t.objectStore('snd').put({ name, blob }, id); t.oncomplete = res; t.onerror = () => rej(t.error); }); } catch (e) { console.warn('Sound nicht gespeichert', e); } }
  async function loadSounds() {
    try {
      const db = await idb();
      const all = await new Promise((res, rej) => { const out = []; const t = db.transaction('snd'); const c = t.objectStore('snd').openCursor(); c.onsuccess = () => { const cur = c.result; if (cur) { out.push([cur.key, cur.value]); cur.continue(); } else res(out); }; c.onerror = () => rej(c.error); });
      all.forEach(([id, v]) => B.addSound(id, v.name, URL.createObjectURL(v.blob)));
      if (all.length && APP()) APP().refresh();
    } catch (e) { /* kein IndexedDB – eigene Sounds gelten nur bis zum Neuladen */ }
  }

  /* ---------- Analyse ---------- */
  function analyze(x, sr) {
    // Gleichanteil weg, normalisieren
    let mean = 0; for (let i = 0; i < x.length; i++) mean += x[i]; mean /= x.length || 1;
    let pk = 0; for (let i = 0; i < x.length; i++) { x[i] -= mean; pk = Math.max(pk, Math.abs(x[i])); }
    if (pk < 1e-3) return { empty: true };
    for (let i = 0; i < x.length; i++) x[i] *= 0.9 / pk;
    const hop = Math.round(sr * 0.01), nF = Math.floor(x.length / hop) - 2, rms = new Float32Array(Math.max(0, nF));
    for (let f = 0; f < nF; f++) { let s = 0; const o = f * hop; for (let i = 0; i < hop * 2; i++) { const v = x[o + i] || 0; s += v * v; } rms[f] = Math.sqrt(s / (hop * 2)); }
    let mx = 0; rms.forEach((v) => { mx = Math.max(mx, v); });
    // Einsätze: Sprung der Lautstärke (logarithmisch)
    const lg = Array.from(rms, (v) => Math.log(1e-4 + v));
    const onsets = []; let last = -1e9;
    for (let f = 3; f < nF - 1; f++) {
      const d = lg[f] - Math.min(lg[f - 2], lg[f - 3]);
      if (d > 0.9 && rms[f] > mx * 0.12 && f - last > 9) {
        let p = f; while (p + 1 < nF && rms[p + 1] > rms[p] && p - f < 4) p++;
        onsets.push(f * hop); last = f;
      }
    }
    // Klang jedes Einsatzes: tief (Kick) · rauschig (Hat) · dazwischen (Snare)
    const hits = onsets.map((o) => {
      const n = Math.min(Math.round(sr * 0.07), x.length - o); let zc = 0, e = 0, el = 0, lp = 0; const a = 1 - Math.exp(-2 * Math.PI * 160 / sr);
      for (let i = 1; i < n; i++) { const v = x[o + i]; if ((v >= 0) !== (x[o + i - 1] >= 0)) zc++; lp += a * (v - lp); e += v * v; el += lp * lp; }
      const zcr = zc / Math.max(1, n), low = el / Math.max(1e-9, e);
      const type = low > 0.35 && zcr < 0.06 ? 'k' : zcr > 0.4 ? 'h' : 's';
      let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(x[o + i]));
      return { t: o / sr, i: o, type, peak, zcr, low };
    });
    // nur eine Sorte heller Schläge, aber deutlich verschieden? → in Snare (dunkler) und Hi-Hat (heller) teilen
    const nk = hits.filter((h) => h.type !== 'k');
    if (nk.length >= 4 && (nk.every((h) => h.type === 'h') || nk.every((h) => h.type === 's'))) {
      const zs = nk.map((h) => h.zcr), lo = Math.min(...zs), hi = Math.max(...zs);
      if (hi > lo * 1.5) { const cut = Math.sqrt(lo * hi); nk.forEach((h) => { h.type = h.zcr > cut ? 'h' : 's'; }); }
    }
    // Melodie: Tonhöhe pro Fenster (YIN)
    const W = 2048, PH2 = 512, minLag = Math.floor(sr / 1000), maxLag = Math.min(W - 1, Math.floor(sr / 70));
    const frames = [];
    const dbuf = new Float32Array(maxLag + 1);
    for (let o = 0; o + W + maxLag < x.length; o += PH2) {
      let s = 0; for (let i = 0; i < W; i++) s += x[o + i] * x[o + i];
      const r = Math.sqrt(s / W);
      if (r < mx * 0.25) { frames.push(null); continue; }
      for (let tau = 1; tau <= maxLag; tau++) { let d = 0; for (let i = 0; i < W; i += 2) { const v = x[o + i] - x[o + i + tau]; d += v * v; } dbuf[tau] = d; }
      let run = 0, best = -1;
      for (let tau = 1; tau <= maxLag; tau++) { run += dbuf[tau]; const c = dbuf[tau] * tau / (run || 1); dbuf[tau - 1] = tau === 1 ? 1 : dbuf[tau - 1]; if (tau >= minLag && c < 0.15) { let t2 = tau; let cc = c; while (t2 + 1 <= maxLag) { run += dbuf[t2 + 1]; const c2 = dbuf[t2 + 1] * (t2 + 1) / run; if (c2 >= cc) break; cc = c2; t2++; } best = t2; break; } }
      if (best < 0) { frames.push(null); continue; }
      const f0 = sr / best, midi = 69 + 12 * Math.log2(f0 / 440);
      frames.push(midi > 30 && midi < 90 ? midi : null);
    }
    // zusammenhängende Töne
    const notes = []; let cur = null;
    frames.forEach((m, k) => {
      const t = (k * PH2 + W / 2) / sr;
      if (m != null && cur && Math.abs(m - cur.med) < 0.8) { cur.ms.push(m); cur.end = t; cur.med = cur.ms.slice().sort((a, b) => a - b)[cur.ms.length >> 1]; return; }
      if (cur && cur.ms.length >= 3) notes.push(cur);
      cur = m != null ? { start: t, end: t, ms: [m], med: m } : null;
    });
    if (cur && cur.ms.length >= 3) notes.push(cur);
    notes.forEach((n) => { n.midi = Math.round(n.med); n.dur = n.end - n.start + PH2 / sr; });
    // Töne, die eigentlich ein Kick sind (tief und kurz), raus
    for (let k = notes.length - 1; k >= 0; k--) { const n = notes[k]; if (n.midi < 43 || (n.dur < 0.16 && hits.some((h) => h.type === 'k' && Math.abs(h.t - n.start) < 0.06))) notes.splice(k, 1); }
    // Ton-Anfang auf den Einsatz davor ziehen (Tonhöhe wird erst etwas später erkannt)
    notes.forEach((n, j) => { const prevEnd = j ? notes[j - 1].end : -1; const h = hits.filter((q) => q.t <= n.start + 0.02 && q.t > Math.max(prevEnd, n.start - 0.3)).pop(); if (h) { n.dur += n.start - h.t; n.start = h.t; } });
    const dur = x.length / sr, voiced = notes.reduce((a, n) => a + n.dur, 0);
    const melodic = notes.length >= 2 && voiced > dur * 0.22;
    // Tonart aus der Melodie (Moll bevorzugt, sonst A-Moll wie die Samples)
    let key = 9, minor = true;
    if (melodic) {
      const h = new Array(12).fill(0), pc = (m) => ((m % 12) + 12) % 12; notes.forEach((n) => { h[pc(n.midi)] += n.dur; });
      const tonic = new Array(12).fill(0); tonic[pc(notes[0].midi)] += 0.6; tonic[pc(notes[notes.length - 1].midi)] += 0.4; tonic[pc(Math.min(...notes.map((n) => n.midi)))] += 0.3;
      const MI = [0, 2, 3, 5, 7, 8, 10], MA = [0, 2, 4, 5, 7, 9, 11]; let best = -1;
      for (let r = 0; r < 12; r++) [[MI, true, 1.02], [MA, false, 1]].forEach(([sc, mi, bonus]) => { const v = (sc.reduce((a, i) => a + h[(r + i) % 12], 0) + h[r] * 0.5 + tonic[r] * voiced * 0.25) * bonus; if (v > best) { best = v; key = r; minor = mi; } });
    }
    // beim Summen sind die meisten „Schläge“ nur Ton-Anfänge → nur echte Kicks behalten
    const hitsOut = melodic ? hits.filter((h) => h.type === 'k' || !notes.some((n) => Math.abs(n.start - h.t) < 0.07 || (h.t > n.start && h.t < n.start + n.dur))) : hits;
    return { dur, hits: hitsOut, notes, melodic, key, minor };
  }

  // Raster finden: Tempo (16tel-Länge) und Startpunkt, die am besten zu den Einsätzen passen.
  // Treffer werden gegen den Zufall gewertet, sonst gewinnt immer das feinste Raster.
  function findGrid(times, prefBpm, anchors) {
    if (times.length < 3) return { s16: 15 / prefBpm, phase: times.length ? times[0] : 0, bpm: prefBpm };
    const sig = 0.018, ph = (anchors && anchors.length ? anchors : times).slice(0, 6);
    let best = null;
    for (let bpm = 80; bpm <= 160; bpm += 0.5) {
      const s16 = 15 / bpm, chance = Math.min(1, sig * Math.sqrt(2 * Math.PI) / s16);
      ph.forEach((p0) => {
        let sc = 0; times.forEach((t) => { const q = (t - p0) / s16, e = (q - Math.round(q)) * s16; sc += Math.exp(-e * e / (2 * sig * sig)); });
        sc = (sc / times.length - chance) / (1 - chance) - 0.08 * Math.abs(Math.log2(bpm / prefBpm));
        if (!best || sc > best.sc) best = { sc, bpm, s16, phase: p0 };
      });
    }
    // Startpunkt auf den frühesten Einsatz im Raster legen
    const first = times[0], k = Math.floor((first - best.phase) / best.s16 + 0.5);
    return { s16: best.s16, phase: best.phase + k * best.s16, bpm: best.bpm };
  }

  /* ---------- Stile ---------- */
  const STY = {
    house: { name: 'House', bpm: 124, swing: 0.1, prog: 'i7 – iv7', drums: [['k-house', 'x...x...x...x...'], ['c-house', '....x.......x...'], ['o-909', '..x...x...x...x.'], ['p-shaker', 'x.xxx.xxx.xxx.xx', 0.5]],
      bass: ['Offbeat House', 'Fat Moog Bass'], chords: ['House-Piano', 'House Piano'], pad: 'Warm Pad', lead: 'Pluck', hook: 'Call & Response', vox: 'v-hey' },
    techno: { name: 'Techno', bpm: 130, swing: 0, prog: 'i – VII', drums: [['k-rumble', 'x...x...x...x...'], ['c-room', '....x.......x...'], ['h-closed', 'xx.xxx.xxx.xxx.x', 0.55], ['o-open', '..x...x...x...x.', 0.7]],
      bass: ['Rolling Techno', 'Rolling Tech'], chords: ['Dub-Stabs', 'Dub Chord'], pad: 'Dark Drone', lead: 'Peak Time Lead', hook: 'Techno Riff', vox: 'v-techno' },
    electro: { name: 'Electro', bpm: 128, swing: 0, prog: 'i – iv – VII – III', drums: [['k-808', 'x.....x...x.....'], ['s-808', '....x.......x...'], ['h-crispy', 'x.xxx.x.x.xxx.x.', 0.5], ['o-808', '..x...x...x...x.', 0.6]],
      bass: ['Electro Funk', 'Pulse Funk'], chords: ['Offbeat-Stabs', 'Rave Stab'], pad: 'Sweep Pad', lead: 'Square Lead', hook: 'Rave Stab Hook', vox: 'v-electro' },
    roll: { name: 'Rolling Tech House', bpm: 126, swing: 0.1, prog: 'i – VII', drums: [['k-roller', 'x...x...x...x...'], ['c-house', '....x.......x...'], ['o-house', '..x...x...x...x.', 0.5], ['p-shtight', 'xxxxxxxxxxxxxxxx', 0.32], ['p-congaslap', '.x....x..x...x..', 0.5], ['p-tumba', 'x.......x.x.....', 0.45]],
      bass: ['Rolling Techno', 'Rolling Tech'], chords: ['Offbeat-Stabs', 'Dub Chord'], pad: 'Warm Pad', lead: 'Pluck', hook: 'Vocal-Chop Rhythm', vox: 'v-rapyo' },
    pop: { name: 'Pop', bpm: 112, swing: 0, major: true, prog: 'vi – IV – I – V', drums: [['k-house', 'x.....x...x.....'], ['s-house', '....x.......x...'], ['h-909', 'x.x.x.x.x.x.x.x.', 0.5], ['c-big', '....x.......x...', 0.55]],
      bass: ['Pumping 8tel', 'Pluck Bass'], chords: ['House-Piano', 'House Piano'], pad: 'Strings Ensemble', lead: 'Supersaw Lead', hook: 'Trance Lead', vox: 'v-yeah' },
  };
  const LEN = 64; // 4 Takte pro Teil – die ganze Akkordfolge läuft durch
  const pat = (str) => Array.from({ length: LEN }, (_, k) => str[k % str.length] === 'x');
  const drumRow = (snd, str, vol) => ({ snd, vol: vol == null ? 0.8 : vol, tune: 0, mute: false, steps: pat(str) });
  const phIdx = (cat, name) => Math.max(0, PH.CATS.find((c) => c.id === cat).items.findIndex((x) => x.name === name));
  const progIdx = (name) => Math.max(0, PH.PROGS.findIndex((p) => p.name === name));

  function synthRow(cat, item, sty, preset, vol, keyRoot) {
    const pi = progIdx(sty.prog), g = SY.generate(cat, phIdx(cat, item), pi, keyRoot, LEN, 0);
    const r = SY.newRow(LEN, preset); r.steps = g.steps; r.syn.prog = pi; r.vol = vol;
    const ns = []; g.steps.forEach((x) => { if (x) ns.push(...x.n); });
    if (ns.length) { const mid = Math.round((Math.min(...ns) + Math.max(...ns)) / 2); r.syn.root = mid - ((mid - keyRoot + 120) % 12); }
    return r;
  }

  /* ---------- Aus der Analyse die Zutaten bauen ---------- */
  const ST2 = { rec: null, an: null, style: 'house', ing: null, song: null };
  function ingredients(style) {
    const an = ST2.an, sty = STY[style], rid = ST2.rec.id;
    const keyMinor = an.key; // Grundton (Moll)
    const keyRoot = sty.major ? (an.minor ? (keyMinor + 3) % 12 : keyMinor) : (an.minor ? keyMinor : (keyMinor + 9) % 12);
    // Raster: mit Klick = Tempo der App, sonst aus den Einsätzen
    const times = an.hits.map((h) => h.t).concat(an.melodic ? an.notes.map((n) => n.start) : []).sort((a, b) => a - b)
      .filter((t, i, a) => i === 0 || t - a[i - 1] > 0.05);
    const grid = ST2.rec.click ? { s16: ST2.rec.s16, phase: ST2.rec.phase } : findGrid(times, sty.bpm, an.hits.map((h) => h.t));
    const stepOf = (t) => Math.round((t - grid.phase) / grid.s16);
    const loop = 32; // dein Rhythmus wird auf 2 Takte gelegt und wiederholt
    // eigene Sounds: Pattern je Klangart
    const mine = {};
    an.hits.forEach((h) => { const s = stepOf(h.t); if (s < 0 || s >= loop * 2) return; (mine[h.type] = mine[h.type] || new Array(LEN).fill(false)); for (let k = s % loop; k < LEN; k += loop) mine[h.type][k] = true; });
    const mineRows = ['k', 's', 'h'].filter((t) => mine[t] && ST2.rec.snd[t]).map((t) => ({ snd: ST2.rec.snd[t], vol: t === 'h' ? 0.6 : 0.75, tune: 0, mute: false, steps: mine[t] }));
    // Melodie → Synth
    let lead = null;
    if (an.melodic) {
      const sc = new Set((sty.major ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10]).map((i) => (keyRoot + i) % 12));
      const snap = (m) => { for (let d = 0; d < 6; d++) { if (sc.has(((m + d) % 12 + 12) % 12)) return m + d; if (sc.has(((m - d) % 12 + 12) % 12)) return m - d; } return m; };
      const med = an.notes.map((n) => n.midi).sort((a, b) => a - b)[an.notes.length >> 1], oct = Math.round((66 - med) / 12) * 12;
      lead = SY.newRow(LEN, sty.lead); lead.vol = 0.62; lead.syn.prog = progIdx(sty.prog);
      an.notes.forEach((n, j) => {
        const s = stepOf(n.start); if (s < 0 || s >= loop * 2) return;
        const nx = an.notes[j + 1], nxs = nx ? stepOf(nx.start) : 1e9;
        let g = clamp(Math.round(n.dur / grid.s16), 1, 16); if (nxs - s > g && nxs - s <= g + 2) g = nxs - s;
        g = clamp(g, 1, 16); const m = clamp(snap(n.midi + oct), 36, 96);
        for (let k = s % loop; k < LEN; k += loop) lead.steps[k] = { n: [m], g, v: 0.85, s: false };
      });
      const ns = []; lead.steps.forEach((x) => { if (x) ns.push(x.n[0]); });
      if (ns.length) { const mid = Math.round((Math.min(...ns) + Math.max(...ns)) / 2); lead.syn.root = mid - ((mid - keyRoot + 120) % 12); lead.syn.last = [ns[0]]; }
    }
    return {
      sty, keyRoot, grid,
      kick: drumRow(sty.drums[0][0], sty.drums[0][1]),
      clap: drumRow(sty.drums[1][0], sty.drums[1][1], 0.75),
      hats: sty.drums.slice(2).map(([s, p, v]) => drumRow(s, p, v)),
      bass: () => synthRow('bass', sty.bass[0], sty, sty.bass[1], 0.72, keyRoot),
      chords: () => synthRow('chord', sty.chords[0], sty, sty.chords[1], 0.5, keyRoot),
      pad: () => synthRow('pad', 'Pad (Akkord pro Takt)', sty, sty.pad, 0.42, keyRoot),
      hook: () => synthRow('hook', sty.hook, sty, sty.lead, 0.48, keyRoot),
      lead, mineRows,
      vox: drumRow(sty.vox, '................................x...............................', 0.7),
      crash: drumRow('y-crash', 'x...............................................................', 0.55),
      riser: drumRow('f-riser', '................................................x...............', 0.6),
      found: { hits: an.hits.length, kinds: Object.keys(mine).length, notes: an.notes.length, bpm: grid.s16 ? Math.round(15 / grid.s16) : sty.bpm },
    };
  }
  const cp = (r) => JSON.parse(JSON.stringify(r));
  function beatOf(name, ing, parts, tip) {
    const rows = [];
    const add = (r, vol) => { if (!r) return; const x = cp(typeof r === 'function' ? r() : r); if (vol != null) x.vol = vol; rows.push(x); };
    parts.forEach((p) => {
      if (p === 'kick') add(ing.kick); else if (p === 'clap') add(ing.clap); else if (p === 'hats') ing.hats.forEach((h) => add(h));
      else if (p === 'hat1') add(ing.hats[0]); else if (p === 'mine') ing.mineRows.forEach((r) => add(r));
      else if (p === 'lead') add(ing.lead || ing.hook); else if (p === 'leadSoft') add(ing.lead || null, 0.45);
      else add(ing[p]);
    });
    return { name, bpm: ST2.rec.click ? A.bpm : ing.sty.bpm, len: LEN, swing: ing.sty.swing, tip, rows: rows.slice(0, 16) };
  }
  const recName = () => 'Studio ' + ST2.rec.label;

  /* ---------- Aufnahme ---------- */
  const R = { on: false, chunks: [], len: 0, stream: null, node: null, src: null, t0: 0, timer: 0, an: null };
  async function startRec() {
    A.unlock();
    const ctx = A.ctx, click = ST2.click;
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: click, noiseSuppression: false, autoGainControl: true } });
    } catch (e) {
      const nf = e && e.name === 'NotFoundError';
      // in der Claude-App ist das Mikrofon für Seiten gesperrt → ab jetzt nimmt der rote Knopf per Video (Kamera-App) auf
      ST2.noMic = true;
      $('#stuTime').textContent = nf ? 'KEIN MIKROFON – TIPP NOCHMAL: AUFNAHME PER VIDEO' : 'MIKROFON GESPERRT – TIPP NOCHMAL: AUFNAHME PER VIDEO';
      $('#stuMicHint').hidden = false; $('#stuCamLbl').classList.add('on');
      return;
    }
    R.stream = stream; R.chunks = []; R.len = 0; R.on = true; R.sr = ctx.sampleRate;
    R.src = ctx.createMediaStreamSource(stream);
    R.an = ctx.createAnalyser(); R.an.fftSize = 1024; R.src.connect(R.an);
    const sp = R.node = ctx.createScriptProcessor(4096, 1, 1), mute = ctx.createGain(); mute.gain.value = 0;
    R.first = null;
    sp.onaudioprocess = (ev) => {
      if (!R.on) return;
      if (R.first == null) R.first = ev.playbackTime != null ? ev.playbackTime : ctx.currentTime;
      R.chunks.push(new Float32Array(ev.inputBuffer.getChannelData(0))); R.len += 4096;
      ev.outputBuffer.getChannelData(0).fill(0);
      if (R.len / R.sr >= MAX_SEC + (click ? 60 / A.bpm * 4 : 0)) stopRec();
    };
    R.src.connect(sp); sp.connect(mute); mute.connect(ctx.destination); R.mute = mute;
    // Metronom: 4 Schläge vorzählen, dann weiter klicken
    R.click = null;
    if (click) {
      const b = 60 / A.bpm, t0 = ctx.currentTime + 0.15;
      R.click = { t0, start: t0 + 4 * b, oscs: [] };
      for (let k = 0; k < 4 + Math.ceil(MAX_SEC / b); k++) {
        const o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + k * b;
        o.frequency.value = k % 4 === 0 ? 1760 : 1320; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(k < 4 ? 0.35 : 0.18, t + 0.003); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
        o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.08); R.click.oscs.push(o);
      }
    }
    R.t0 = performance.now();
    $('#stuRec').classList.add('on'); $('#stuResult').hidden = true; $('#stuSongCard').hidden = true; $('#stuMicHint').hidden = true;
    clearInterval(R.timer); R.timer = setInterval(tickRec, 50);
  }
  function tickRec() {
    if (!R.on) return;
    const sec = (performance.now() - R.t0) / 1000;
    if (R.click) { const ctx = A.ctx, left = R.click.start - ctx.currentTime; $('#stuTime').textContent = left > 0 ? 'EINZÄHLEN … ' + Math.ceil(left / (60 / A.bpm)) : '● AUFNAHME ' + (ctx.currentTime - R.click.start).toFixed(1) + ' s'; }
    else $('#stuTime').textContent = '● AUFNAHME ' + sec.toFixed(1) + ' s · nochmal tippen = fertig';
    drawWave(true);
  }
  function stopRec() {
    if (!R.on) return;
    R.on = false; clearInterval(R.timer);
    try { R.src.disconnect(); R.node.disconnect(); R.mute.disconnect(); } catch (e) { /* */ }
    R.stream.getTracks().forEach((t) => t.stop());
    if (R.click) R.click.oscs.forEach((o) => { try { o.stop(); } catch (e) { /* */ } });
    $('#stuRec').classList.remove('on');
    const x = new Float32Array(R.len); let o = 0; R.chunks.forEach((c) => { x.set(c, o); o += c.length; });
    let rec = { x, sr: R.sr, click: false };
    if (R.click && R.first != null) {
      // Start = erster Schlag nach dem Einzählen (abzüglich Eingangs-Verzögerung)
      const lat = (A.ctx.baseLatency || 0.01) + 0.02, cut = Math.max(0, Math.round((R.click.start - R.first + lat) * R.sr));
      rec = { x: x.subarray(cut), sr: R.sr, click: true, s16: 15 / A.bpm, phase: 0 };
    }
    useRecording(rec);
  }

  /* ---------- Datei laden ---------- */
  async function loadFile(f) {
    A.unlock(); $('#stuTime').textContent = 'LADE AUFNAHME …';
    try {
      const ab = await f.arrayBuffer();
      const buf = await new Promise((res, rej) => { const p = A.ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
      const n = Math.min(buf.length, buf.sampleRate * MAX_SEC), x = new Float32Array(n);
      for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) x[i] += d[i] / buf.numberOfChannels; }
      useRecording({ x, sr: buf.sampleRate, click: false });
      if (buf.length > n) toast('Nur die ersten ' + MAX_SEC + ' Sekunden werden verwendet', 2600);
    } catch (e) { $('#stuTime').textContent = 'DATEI NICHT LESBAR'; toast('Diese Datei kann ich nicht lesen – probier eine Sprachmemo (.m4a)', 3200); }
  }

  /* ---------- Aufnahme auswerten ---------- */
  async function useRecording(rec) {
    // Stille am Anfang/Ende (ohne Klick-Raster) abschneiden
    let x = rec.x;
    if (!rec.click) { let pk = 0; for (let i = 0; i < x.length; i++) pk = Math.max(pk, Math.abs(x[i])); const th = pk * 0.06; let a = 0, b = x.length - 1; while (a < b && Math.abs(x[a]) < th) a++; while (b > a && Math.abs(x[b]) < th) b--; const pre = Math.round(rec.sr * 0.06), y = new Float32Array(pre + Math.min(x.length, b + Math.round(rec.sr * 0.2)) - a); y.set(x.subarray(a, Math.min(x.length, b + Math.round(rec.sr * 0.2))), pre); x = y; }
    else x = x.slice();
    if (x.length < rec.sr * 0.3) { $('#stuTime').textContent = 'ZU KURZ – NOCHMAL VERSUCHEN'; return; }
    $('#stuTime').textContent = 'ANALYSIERE …';
    await new Promise((r) => setTimeout(r, 30));
    const raw = x.slice(), an = analyze(x, rec.sr);
    if (an.empty) { $('#stuTime').textContent = 'NICHTS ZU HÖREN – NÄHER ANS MIKRO'; return; }
    const id = Date.now().toString(36);
    const label = new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    ST2.rec = Object.assign(rec, { id, label, raw, snd: {} });
    ST2.an = an;
    // eigene Sounds: je Klangart den kräftigsten Schlag herausschneiden
    const NAMES = { k: 'Dein Kick', s: 'Deine Snare', h: 'Deine Hi-Hat' };
    for (const type of ['k', 's', 'h']) {
      const hs = an.hits.filter((h) => h.type === type); if (!hs.length) continue;
      const h = hs.reduce((a, b) => (b.peak > a.peak ? b : a)), next = an.hits.find((q) => q.i > h.i);
      const a0 = Math.max(0, h.i - Math.round(rec.sr * 0.004)), a1 = Math.min(x.length, Math.min(next ? next.i : x.length, h.i + Math.round(rec.sr * (type === 'h' ? 0.18 : 0.45))));
      const sl = x.slice(a0, a1), fade = Math.min(sl.length, Math.round(rec.sr * 0.02));
      for (let i = 0; i < fade; i++) sl[sl.length - 1 - i] *= i / fade;
      const blob = A.wav({ sr: rec.sr, ch: [sl, sl] }), sid = 'u-' + id + '-' + type, name = NAMES[type] + ' ' + label;
      B.addSound(sid, name, URL.createObjectURL(blob)); putSound(sid, name, blob);
      ST2.rec.snd[type] = sid;
    }
    ST2.recUrl = URL.createObjectURL(A.wav({ sr: rec.sr, ch: [raw, raw] }));
    showResult();
  }
  function showResult() {
    const an = ST2.an, cnt = { k: 0, s: 0, h: 0 }; an.hits.forEach((h) => { cnt[h.type]++; });
    $('#stuTime').textContent = 'FERTIG – ' + an.dur.toFixed(1) + ' s AUFGENOMMEN';
    const f = $('#stuFound'); f.innerHTML = '';
    const line = (ico, t) => { const d = el('div', 'stu-line'); d.append(el('span', null, ico), el('span', null, t)); f.appendChild(d); };
    if (an.hits.length) line('🥁', `${an.hits.length} Schläge erkannt: ${cnt.k} tief (Kick), ${cnt.s} mittel (Snare), ${cnt.h} hell (Hi-Hat)`);
    else line('🥁', 'Keine klaren Schläge – ich nehme den Rhythmus aus dem Stil');
    if (an.melodic) line('🎵', `Melodie mit ${an.notes.length} Tönen · Tonart ${NN[an.key]}-${an.minor ? 'Moll' : 'Dur'}`);
    else line('🎵', 'Keine Melodie erkannt – ich ergänze eine passende');
    line('⏱', ST2.rec.click ? `Im Takt mit Klick bei ${A.bpm} BPM` : 'Tempo wird an den Stil angepasst');
    $('#stuResult').hidden = false; $('#stuSongCard').hidden = true;
    $$('#stuStyles button').forEach((b) => b.classList.toggle('on', b.dataset.s === ST2.style));
    drawWave(false);
    $('#stuResult').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------- Beat / Song ---------- */
  function makeBeat() {
    const ing = ingredients(ST2.style);
    const b = beatOf(recName() + ' · ' + ing.sty.name, ing, ['kick', 'clap', 'hats', 'mine', 'bass', 'chords', 'lead'], 'Aus deiner Aufnahme: deine Sounds in Violett-Spuren, dazu ' + ing.sty.name + '-Drums, Bass und Akkorde');
    const saved = APP().addBeats([b])[0];
    APP().loadBeat(saved, true);
    APP().showView('vSeq');
    setTimeout(() => { if (!A.clip('seq')) APP().playSeq(); }, 150);
    toast('Beat erstellt und gespeichert – läuft!', 2400);
  }
  const SONG = [['INTRO', 1], ['STROPHE', 2], ['REFRAIN', 2], ['BREAK', 1], ['REFRAIN', 2], ['OUTRO', 1]];
  function makeSong() {
    const ing = ingredients(ST2.style), base = recName() + ' · ' + ing.sty.name;
    const parts = {
      INTRO: beatOf(base + ' · Intro', ing, ['hat1', 'mine', 'pad', 'crash'], 'Intro: Pad und Hi-Hats'),
      STROPHE: beatOf(base + ' · Strophe', ing, ['kick', 'hats', 'mine', 'bass', 'leadSoft'], 'Strophe: Kick, Bass und deine Sounds'),
      REFRAIN: beatOf(base + ' · Refrain', ing, ['kick', 'clap', 'hats', 'mine', 'bass', 'chords', 'pad', 'lead', 'vox', 'crash'], 'Refrain: alles zusammen'),
      BREAK: beatOf(base + ' · Break', ing, ['pad', 'lead', 'riser'], 'Break: Luft holen – Riser zum Refrain'),
      OUTRO: beatOf(base + ' · Outro', ing, ['kick', 'pad', 'chords'], 'Outro: ausklingen'),
    };
    const saved = APP().addBeats(Object.values(parts)), byName = {}; saved.forEach((s) => { byName[s.name] = s; });
    const seq = SONG.map(([p, rep]) => ({ part: p, rep, beat: byName[parts[p].name] }));
    // aufs Launchpad: rechte Spalte, eins nach dem anderen (Folge-Aktion „nächstes“)
    const pads = {}; seq.forEach((s, i) => { pads[i + '-7'] = { src: { t: 'beat', id: s.beat.id }, mode: 'loop', rep: s.rep, speed: 1, follow: 'next', color: 4, vol: 0.9 }; });
    APP().setPads(pads);
    ST2.song = { name: base, seq };
    const box = $('#stuParts'); box.innerHTML = '';
    const bars = seq.reduce((a, s) => a + s.rep * 4, 0), secs = Math.round(bars * 4 * 60 / seq[0].beat.bpm);
    seq.forEach((s, i) => { const d = el('div', 'part'); d.dataset.i = i; d.append(el('b', null, s.part), el('span', null, s.rep * 4 + ' Takte')); box.appendChild(d); });
    $('#stuSongInfo').textContent = `${ing.sty.name} · ${seq[0].beat.bpm} BPM · ${bars} Takte · ca. ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')} min`;
    $('#stuSongCard').hidden = false;
    $('#stuSongCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
    toast('Song erstellt – 5 Teile gespeichert', 2400);
  }
  let songIdx = -1;
  function playSong() {
    if (!ST2.song) return;
    if (songIdx >= 0) { stopSong(); return; }
    A.unlock(); A.stopAll(); A.setBpm(ST2.song.seq[0].beat.bpm); APP().setBpm(A.bpm);
    const go = (i, startG) => {
      const s = ST2.song.seq[i]; if (!s) { stopSong(); return; }
      songIdx = i; paintSong();
      A.launch('song', s.beat, { repeats: s.rep, q: 'bar', startG, onEnd: (c, g) => { if (songIdx >= 0) go(i + 1, g); } });
    };
    go(0);
    $('#stuPlaySong').textContent = '■ SONG STOPPEN';
  }
  function stopSong() { songIdx = -1; A.stopClip('song', 'now'); paintSong(); $('#stuPlaySong').textContent = '▶ SONG ABSPIELEN'; }
  function paintSong() { $$('#stuParts .part').forEach((d) => d.classList.toggle('on', +d.dataset.i === songIdx)); }

  async function exportSong(btn) {
    if (!ST2.song) return;
    const label = btn.textContent; btn.disabled = true;
    try {
      const seq = ST2.song.seq, bpm = seq[0].beat.bpm, sr = 44100, stepDur = 60 / bpm / 4;
      const total = seq.reduce((a, s) => a + s.beat.len * s.rep * stepDur, 0), L = new Float32Array(Math.ceil((total + 2.5) * sr)), Rr = new Float32Array(L.length);
      let off = 0;
      for (let i = 0; i < seq.length; i++) {
        btn.textContent = 'RECHNE TEIL ' + (i + 1) + '/' + seq.length + ' …';
        const s = seq[i], au = await A.render(s.beat, s.rep, bpm), o = Math.round(off * sr);
        for (let k = 0; k < au.ch[0].length && o + k < L.length; k++) { L[o + k] += au.ch[0][k]; Rr[o + k] += au.ch[1][k]; }
        off += s.beat.len * s.rep * stepDur;
      }
      let pk = 0; for (let k = 0; k < L.length; k++) pk = Math.max(pk, Math.abs(L[k]), Math.abs(Rr[k]));
      if (pk > 0.98) { const g = 0.95 / pk; for (let k = 0; k < L.length; k++) { L[k] *= g; Rr[k] *= g; } }
      const blob = await APP().toMp3({ sr, ch: [L, Rr] }, (p) => { btn.textContent = 'MP3 … ' + Math.round(p * 100) + '%'; });
      btn.textContent = label;
      await APP().saveFile(blob, APP().fileName(ST2.song.name, 'mp3'));
    } catch (e) { console.error(e); toast('Export fehlgeschlagen: ' + (e.message || e), 3000); }
    btn.disabled = false; btn.textContent = label;
  }

  /* ---------- Wellenform ---------- */
  function drawWave(live) {
    const cv = $('#stuWave'); if (!cv.clientWidth) return;
    const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight, x = cv.getContext('2d');
    if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    const css = getComputedStyle(document.documentElement), acc = css.getPropertyValue('--acc').trim(), syn = css.getPropertyValue('--syn').trim();
    if (live && R.an) {
      const d = new Float32Array(R.an.fftSize); R.an.getFloatTimeDomainData(d);
      x.strokeStyle = '#ff4b4b'; x.lineWidth = 2; x.beginPath();
      for (let i = 0; i < d.length; i++) { const px = i / (d.length - 1) * W, py = H / 2 - d[i] * H * 0.9; if (i) x.lineTo(px, py); else x.moveTo(px, py); }
      x.stroke(); return;
    }
    if (!ST2.rec) return;
    const raw = ST2.rec.raw, n = raw.length, cols = Math.floor(W / 3);
    x.fillStyle = acc;
    for (let c = 0; c < cols; c++) { let m = 0; const a = Math.floor(c / cols * n), b = Math.floor((c + 1) / cols * n); for (let i = a; i < b; i += 8) m = Math.max(m, Math.abs(raw[i])); const h = Math.max(2, m * H * 0.9); x.fillRect(c * 3, (H - h) / 2, 2, h); }
    // erkannte Schläge markieren
    const len = n / ST2.rec.sr;
    ST2.an.hits.forEach((h) => { x.fillStyle = h.type === 'k' ? syn : h.type === 's' ? '#ff5ad1' : '#4fe3ff'; x.fillRect(h.t / len * W - 1, 0, 3, 8); });
  }

  /* ---------- Bedienung ---------- */
  function init() {
    if (!$('#stuRec')) return;
    $('#stuRec').addEventListener('click', () => { if (R.on) stopRec(); else if (ST2.noMic) $('#stuCam').click(); else startRec(); });
    $('#stuCam').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) loadFile(f); e.target.value = ''; });
    $('#stuClick').addEventListener('click', () => { ST2.click = !ST2.click; $('#stuClick').classList.toggle('on', ST2.click); $('#stuClick').textContent = ST2.click ? `🥁 KLICK AN · ${A.bpm} BPM` : '🥁 KLICK: AUS'; });
    $('#stuFile').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) loadFile(f); e.target.value = ''; });
    $('#stuListen').addEventListener('click', () => { if (!ST2.recUrl) return; const a = $('#stuAudio'); a.src = ST2.recUrl; a.play().catch(() => {}); });
    $$('#stuStyles button').forEach((b) => b.addEventListener('click', () => { ST2.style = b.dataset.s; $$('#stuStyles button').forEach((x) => x.classList.toggle('on', x === b)); }));
    $('#stuBeat').addEventListener('click', makeBeat);
    $('#stuSong').addEventListener('click', makeSong);
    $('#stuPlaySong').addEventListener('click', playSong);
    $('#stuSongMp3').addEventListener('click', (e) => exportSong(e.currentTarget));
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { $('#stuMicHint').hidden = false; }
    loadSounds();
  }
  ST2.click = false;
  init();
  // für Tests
  window.BEATSTUDIO = { analyze, useRecording, ingredients, makeBeat, makeSong, exportSong, ST: ST2, STY };
})();
