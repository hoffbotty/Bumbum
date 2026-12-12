'use strict';
/* BB-D Drums – Oberfläche, Pattern-Sequencer, Pads, Sample-Editor, Kits & Rhythmen */
(function () {
  const D = window.BBD, clamp = D.clamp;
  const $ = (q, r) => (r || document).querySelector(q);
  const $$ = (q, r) => Array.from((r || document).querySelectorAll(q));
  const RACK = window.BBRack || { hosted: false };
  const SKEY = RACK.hosted ? 'bbd-state-ch' + RACK.ch : 'bbd-state';
  const E = new D.Engine();
  const NT = D.TRACKS.length;
  const emptySteps = () => Array.from({ length: NT }, () => Array.from({ length: 64 }, () => null));
  const ST = {
    kit: D.mergeKit(D.KITS[0]), kitIdx: 0, libIdx: 0, bpm: 132, sel: 0, mode: 'grid', page: 0, rec: false, withKit: true,
    patterns: Array.from({ length: 8 }, () => ({ name: 'Leer', genre: '', len: 16, swing: 0, steps: emptySteps() })), pat: 0,
  };
  const pat = () => ST.patterns[ST.pat];

  /* ---------- Speicher ---------- */
  function save() {
    clearTimeout(save.t);
    save.t = setTimeout(() => { try { localStorage.setItem(SKEY, JSON.stringify({ kit: ST.kit, kitIdx: ST.kitIdx, libIdx: ST.libIdx, bpm: ST.bpm, patterns: ST.patterns, pat: ST.pat })); } catch (e) { /* */ } }, 300);
  }
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(SKEY) || 'null'); if (!d) return false;
      ST.kit = D.mergeKit(d.kit); ST.kitIdx = d.kitIdx || 0; ST.libIdx = d.libIdx || 0; ST.bpm = d.bpm || 132; ST.pat = d.pat || 0;
      if (Array.isArray(d.patterns)) ST.patterns = d.patterns.map((p) => Object.assign({ name: 'Pattern', genre: '', len: 16, swing: 0 }, p, { steps: (p.steps || emptySteps()).map((r) => (r || []).concat(Array(64).fill(null)).slice(0, 64)) }));
      return true;
    } catch (e) { return false; }
  }
  const userList = () => { try { return JSON.parse(localStorage.getItem('bbd-user') || '[]'); } catch (e) { return []; } };
  const IDB = {
    db: null,
    open() { if (this.db) return Promise.resolve(this.db); return new Promise((res, rej) => { try { const r = indexedDB.open('bbd', 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => { this.db = r.result; res(this.db); }; r.onerror = () => rej(r.error); } catch (e) { rej(e); } }); },
    async put(k, v) { try { const db = await this.open(); db.transaction('s', 'readwrite').objectStore('s').put(v, k); } catch (e) { /* */ } },
    async get(k) { try { const db = await this.open(); return await new Promise((res) => { const q = db.transaction('s', 'readonly').objectStore('s').get(k); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); } catch (e) { return null; } },
    async del(k) { try { const db = await this.open(); db.transaction('s', 'readwrite').objectStore('s').delete(k); } catch (e) { /* */ } },
  };
  const ser = (b) => ({ sr: b.sampleRate, ch: Array.from({ length: b.numberOfChannels }, (_, c) => new Float32Array(b.getChannelData(c))) });
  const deser = (o) => { if (!o || !o.ch) return null; const b = E.ctx.createBuffer(o.ch.length, o.ch[0].length, o.sr); o.ch.forEach((d, c) => b.getChannelData(c).set(d)); return b; };

  function toast(msg, ms) { let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); } t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, ms || 1800); }

  /* ---------- Bedienelemente ---------- */
  function knob(parent, o) {
    const w = document.createElement('div'); w.className = 'kw';
    w.innerHTML = '<div class="k"><div class="kc"></div></div><span class="kl"></span><span class="kv mono"></span>';
    w.querySelector('.kl').textContent = o.label; parent.appendChild(w);
    const kEl = w.querySelector('.k'), cap = w.querySelector('.kc'), val = w.querySelector('.kv');
    const min = o.min == null ? 0 : o.min, max = o.max == null ? 1 : o.max;
    let v = o.get();
    const fmt = o.fmt || ((x) => Math.round(((x - min) / (max - min)) * 100));
    const render = () => { cap.style.transform = `rotate(${-135 + (270 * (v - min)) / (max - min || 1)}deg)`; val.textContent = fmt(v); };
    const set = (nv) => { nv = clamp(nv, min, max); if (o.step) nv = Math.round(nv / o.step) * o.step; if (nv !== v) { v = nv; render(); o.set(v); kitChanged(); } };
    let sy = 0, sv = 0;
    kEl.addEventListener('pointerdown', (e) => { e.preventDefault(); kEl.setPointerCapture(e.pointerId); sy = e.clientY; sv = v; w.classList.add('act'); });
    kEl.addEventListener('pointermove', (e) => { if (!kEl.hasPointerCapture(e.pointerId)) return; const range = max - min, sens = o.step >= 1 && range <= 24 ? 110 : 170; set(sv + ((sy - e.clientY) / sens) * range); });
    const up = (e) => { if (kEl.hasPointerCapture(e.pointerId)) kEl.releasePointerCapture(e.pointerId); w.classList.remove('act'); if (o.after) o.after(); };
    kEl.addEventListener('pointerup', up); kEl.addEventListener('pointercancel', up);
    kEl.addEventListener('wheel', (e) => { e.preventDefault(); set(v + (e.deltaY < 0 ? 1 : -1) * (o.step || (max - min) / 100)); }, { passive: false });
    kEl.addEventListener('dblclick', () => { if (o.def != null) set(o.def); });
    render(); return { refresh() { v = o.get(); render(); } };
  }
  function seg(parent, opts, get, setv, cls) {
    parent.innerHTML = ''; parent.className = 'seg ' + (cls || '');
    opts.forEach(([val, label]) => { const x = document.createElement('button'); x.textContent = label; x.className = String(get()) === String(val) ? 'on' : ''; x.addEventListener('click', () => { setv(val); $$('button', parent).forEach((y) => y.classList.toggle('on', y === x)); }); parent.appendChild(x); });
  }
  function card(parent, title, cls) { const c = document.createElement('div'); c.className = 'card ' + (cls || ''); const h = document.createElement('div'); h.className = 'card-h mono'; h.textContent = title; c.appendChild(h); parent.appendChild(c); return c; }
  function row(parent, cls) { const r = document.createElement('div'); r.className = 'krow ' + (cls || ''); parent.appendChild(r); return r; }
  function btn(parent, label, fn, cls) { const b = document.createElement('button'); b.className = 'tgl ' + (cls || ''); b.textContent = label; b.addEventListener('click', fn); parent.appendChild(b); return b; }
  function kitChanged() { E.apply(ST.kit); save(); }

  /* ---------- Kopf ---------- */
  function renderHead() {
    const p = pat();
    $('#pName').textContent = (p.name || 'PATTERN').toUpperCase();
    $('#pCat').textContent = `${(p.genre || 'EIGENES').toUpperCase()} · ${p.len} STEPS · SWING ${Math.round(p.swing * 100)}% · PATTERN ${'ABCDEFGH'[ST.pat]}`;
    $('#kitName').textContent = 'KIT: ' + (ST.kit.name || 'EIGENES').toUpperCase();
    $('#bpmVal').textContent = Math.round(ST.bpm);
    $('#recBtn').classList.toggle('on', ST.rec);
  }

  /* ---------- Sequencer-Raster ---------- */
  const MODES = [['grid', 'STEPS'], ['vel', 'VEL'], ['prob', 'CHANCE'], ['rat', 'RATCHET']];
  function renderTop() {
    seg($('#modeTabs'), MODES, () => ST.mode, (v) => { ST.mode = v; renderGrid(); });
    seg($('#patSlots'), [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [k, 'ABCDEFGH'[k]]), () => ST.pat, (v) => { ST.pat = v; ST.page = 0; save(); renderAll(); }, 'pats');
    seg($('#lenSeg'), [[16, '16'], [32, '32'], [64, '64']], () => pat().len, (v) => { pat().len = v; ST.page = Math.min(ST.page, v / 16 - 1); save(); renderAll(); });
    const pages = pat().len / 16;
    seg($('#pageSeg'), Array.from({ length: pages }, (_, k) => [k, 'T' + (k + 1)]), () => ST.page, (v) => { ST.page = v; ST.follow = false; renderGrid(); });
    $('#pageSeg').hidden = pages <= 1;
  }
  function cellLabel(c) {
    if (!c) return '';
    if (ST.mode === 'prob') return c.p < 1 ? Math.round(c.p * 100) + '' : '';
    if (ST.mode === 'rat') return c.r > 1 ? c.r + '×' : '';
    return '';
  }
  function renderGrid() {
    const box = $('#dgrid'); box.innerHTML = '';
    const P = pat(), off = ST.page * 16, anySolo = ST.kit.tracks.some((t) => t.solo);
    D.TRACKS.forEach((tr, i) => {
      const T = ST.kit.tracks[i];
      const r = document.createElement('div'); r.className = 'drow' + (i === ST.sel ? ' sel' : '') + (T.mute || (anySolo && !T.solo) ? ' muted' : '');
      r.style.setProperty('--c', tr.col);
      const lab = document.createElement('button'); lab.className = 'dlab'; lab.textContent = T.engine === 'sample' && T.sample.name ? T.sample.name : tr.name;
      lab.addEventListener('click', () => { ST.sel = i; E.trigger(i, E.now() + 0.005, 0.9); renderGrid(); renderTrack(); });
      const m = document.createElement('button'); m.className = 'dms m' + (T.mute ? ' on' : ''); m.textContent = 'M';
      m.addEventListener('click', () => { T.mute = !T.mute; save(); renderGrid(); });
      const s = document.createElement('button'); s.className = 'dms s' + (T.solo ? ' on' : ''); s.textContent = 'S';
      s.addEventListener('click', () => { T.solo = !T.solo; save(); renderGrid(); });
      const cells = document.createElement('div'); cells.className = 'dcells';
      for (let k = 0; k < 16; k++) {
        const st = off + k, c = P.steps[i][st];
        const el = document.createElement('div'); el.className = 'dcell' + (k % 4 === 0 ? ' beat' : '') + (c ? ' on' : '') + (c && c.p < 1 ? ' prob' : '');
        el.dataset.t = i; el.dataset.s = st;
        if (c) {
          el.style.setProperty('--a', String(c.v));
          if (ST.mode === 'vel') { const b = document.createElement('i'); b.className = 'bar'; b.style.height = c.v * 100 + '%'; el.appendChild(b); el.classList.remove('on'); }
          const l = document.createElement('span'); l.className = 'lab'; l.textContent = cellLabel(c); el.appendChild(l);
        }
        cells.appendChild(el);
      }
      r.append(lab, m, s, cells); box.appendChild(r);
    });
    playhead();
  }
  function editCell(i, s, paintOn) {
    const P = pat(), c = P.steps[i][s];
    if (ST.mode === 'grid') {
      if (paintOn === undefined) paintOn = !c;
      if (paintOn && !c) { P.steps[i][s] = { v: 0.85, p: 1, r: 1 }; if (!SQ.playing) E.trigger(i, E.now() + 0.005, 0.85); }
      else if (!paintOn && c) P.steps[i][s] = null;
      return paintOn;
    }
    if (!c) { P.steps[i][s] = { v: 0.85, p: 1, r: 1 }; return true; }
    if (ST.mode === 'vel') c.v = c.v > 0.9 ? 0.72 : c.v > 0.6 ? 0.42 : 1;
    else if (ST.mode === 'prob') c.p = c.p >= 1 ? 0.75 : c.p > 0.6 ? 0.5 : c.p > 0.4 ? 0.25 : 1;
    else if (ST.mode === 'rat') c.r = c.r >= 4 ? 1 : c.r + 1;
    if (!SQ.playing) E.trigger(i, E.now() + 0.005, c.v);
    return true;
  }
  function bindGrid() {
    const g = $('#dgrid'); let paint = null;
    g.addEventListener('pointerdown', (e) => {
      const el = e.target.closest('.dcell'); if (!el) return;
      e.preventDefault(); g.setPointerCapture(e.pointerId);
      const i = +el.dataset.t, s = +el.dataset.s;
      const on = editCell(i, s);
      paint = ST.mode === 'grid' ? { i, on } : null;
      if (ST.sel !== i) { ST.sel = i; renderTrack(); }
      renderGrid(); save();
    });
    g.addEventListener('pointermove', (e) => {
      if (!paint) return;
      const el = document.elementFromPoint(e.clientX, e.clientY); const c = el && el.closest && el.closest('.dcell');
      if (!c || +c.dataset.t !== paint.i) return;
      const s = +c.dataset.s, has = !!pat().steps[paint.i][s];
      if (has !== paint.on) { editCell(paint.i, s, paint.on); renderGrid(); }
    });
    const up = () => { if (paint) { paint = null; save(); } };
    g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
  }

  /* ---------- Spur-Seite (Klang & Sample) ---------- */
  let waveC = null;
  function renderTrack() {
    const box = $('#trackPage'); box.innerHTML = '';
    const i = ST.sel, T = ST.kit.tracks[i], tr = D.TRACKS[i];
    const c = card(box, `SPUR ${String(i + 1).padStart(2, '0')} · ${tr.name} · KLANG`, 'env');
    const engs = document.createElement('div'); engs.className = 'engs';
    D.ENGINES.forEach(([id, label]) => { const b = document.createElement('button'); b.textContent = label; b.className = T.engine === id ? 'on' : ''; b.addEventListener('click', () => { T.engine = id; kitChanged(); renderTrack(); renderGrid(); E.trigger(i, E.now() + 0.01, 0.9); }); engs.appendChild(b); });
    c.appendChild(engs);
    const r = row(c);
    const audition = () => E.trigger(i, E.now() + 0.01, 0.9);
    const st = (x) => (x > 0 ? '+' : '') + x;
    knob(r, { label: 'TUNE', min: -24, max: 24, step: 1, def: 0, get: () => T.tune, set: (v) => { T.tune = v; }, fmt: st, after: audition });
    knob(r, { label: 'DECAY', def: 0.45, get: () => T.decay, set: (v) => { T.decay = v; }, after: audition, fmt: (v) => (T.engine === 'sample' && v >= 0.98 ? 'FULL' : Math.round(v * 100)) });
    knob(r, { label: 'TONE', def: 0.5, get: () => T.tone, set: (v) => { T.tone = v; }, after: audition });
    knob(r, { label: 'SNAP', def: 0.5, get: () => T.snap, set: (v) => { T.snap = v; }, after: audition });
    knob(r, { label: 'DRIVE', def: 0, get: () => T.drive, set: (v) => { T.drive = v; }, after: audition });
    knob(r, { label: 'FILTER', min: -1, max: 1, def: 0, get: () => T.filter, set: (v) => { T.filter = v; }, fmt: (v) => (Math.abs(v) < 0.02 ? 'AUS' : (v < 0 ? 'LP ' : 'HP ') + Math.round(Math.abs(v) * 100)), after: audition });
    knob(r, { label: 'LEVEL', def: 0.8, get: () => T.level, set: (v) => { T.level = v; } });
    knob(r, { label: 'PAN', min: -1, max: 1, def: 0, get: () => T.pan, set: (v) => { T.pan = v; }, fmt: (v) => (Math.abs(v) < 0.02 ? 'C' : (v < 0 ? 'L' : 'R') + Math.round(Math.abs(v) * 100)) });
    knob(r, { label: 'HALL', def: 0, get: () => T.rev, set: (v) => { T.rev = v; }, after: audition });
    knob(r, { label: 'DELAY', def: 0, get: () => T.dly, set: (v) => { T.dly = v; }, after: audition });
    const r2 = row(c, 'top'); const lb = document.createElement('span'); lb.className = 'lbl mono'; lb.textContent = 'CHOKE'; r2.appendChild(lb);
    const chk = document.createElement('div'); r2.appendChild(chk);
    seg(chk, [[0, 'AUS'], [1, 'GRUPPE 1'], [2, 'GRUPPE 2']], () => T.choke, (v) => { T.choke = v; kitChanged(); });

    // Sample-Editor
    const sc = card(box, 'SAMPLE · LADEN & BEARBEITEN', 'env');
    const sr = row(sc, 'top');
    const lab = document.createElement('label'); lab.className = 'tgl file'; lab.textContent = '📂 SAMPLE LADEN';
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'audio/*,.wav,.mp3,.m4a,.aif,.aiff,.flac,.ogg,.caf'; inp.hidden = true; lab.appendChild(inp); sr.appendChild(lab);
    inp.addEventListener('change', async () => {
      const f = inp.files[0]; if (!f) return;
      try {
        const buf = await E.ctx.decodeAudioData(await f.arrayBuffer());
        setSample(i, buf, f.name.replace(/\.[^.]+$/, '').slice(0, 24));
      } catch (er) { toast('Datei konnte nicht gelesen werden (gesperrt oder Format)'); }
      inp.value = '';
    });
    btn(sr, 'SOUND → SAMPLE', async () => { if (T.engine === 'sample') { toast('Spur ist schon ein Sample'); return; } const b = await E.renderToSample(i); if (b) setSample(i, b, tr.name + ' (Sound)'); });
    const rv = btn(sr, 'REVERSE', () => { T.sample.reverse = !T.sample.reverse; rv.classList.toggle('on', T.sample.reverse); E.process(i); drawWave(); kitChanged(); audition(); }, T.sample.reverse ? 'on' : '');
    const nm = btn(sr, 'NORMALIZE', () => { T.sample.norm = !T.sample.norm; nm.classList.toggle('on', T.sample.norm); E.process(i); drawWave(); kitChanged(); audition(); }, T.sample.norm ? 'on' : '');
    btn(sr, 'LÖSCHEN', () => { E.raw[i] = null; E.sbuf[i] = null; T.sample = { name: '', start: 0, end: 1, reverse: false, norm: true }; if (T.engine === 'sample') T.engine = D.TRACKS[i].engine; IDB.del(SKEY + '-' + i); kitChanged(); renderTrack(); renderGrid(); });
    waveC = document.createElement('canvas'); waveC.className = 'wave'; sc.appendChild(waveC);
    const hint = document.createElement('p'); hint.className = 'hint';
    hint.textContent = E.raw[i] ? `„${T.sample.name}“ · Ränder ziehen = Start/Ende trimmen · Tippen = abspielen. TUNE und DECAY wirken auch auf das Sample.` : 'Noch kein Sample auf dieser Spur. Lade eine Datei oder mache mit „SOUND → SAMPLE“ aus dem Synth-Sound ein bearbeitbares Sample.';
    sc.appendChild(hint);
    bindWave(i);
    requestAnimationFrame(drawWave);

    // Kit-Master
    const mc = card(box, 'KIT-MASTER');
    const mr = row(mc);
    knob(mr, { label: 'HALL GRÖSSE', def: 0.4, get: () => ST.kit.revSize, set: (v) => { ST.kit.revSize = v; } });
    knob(mr, { label: 'DELAY ZEIT', min: 0, max: 4, step: 1, def: 2, get: () => ST.kit.dlyDiv, set: (v) => { ST.kit.dlyDiv = v; }, fmt: (v) => ['1/16', '1/8', '1/8.', '1/4', '1/4.'][v] });
    knob(mr, { label: 'DELAY FB', max: 0.85, def: 0.35, get: () => ST.kit.dlyFb, set: (v) => { ST.kit.dlyFb = v; } });
    knob(mr, { label: 'KOMPRESSOR', def: 0.4, get: () => ST.kit.comp, set: (v) => { ST.kit.comp = v; } });
    knob(mr, { label: 'VOLUME', def: 0.85, get: () => ST.kit.master, set: (v) => { ST.kit.master = v; } });
  }
  function setSample(i, buf, name) {
    const T = ST.kit.tracks[i];
    T.sample = Object.assign({ start: 0, end: 1, reverse: false, norm: true }, T.sample || {}, { name, start: 0, end: 1, url: '' });
    T.engine = 'sample'; T.decay = 1;
    E.setRaw(i, buf); IDB.put(SKEY + '-' + i, ser(buf));
    kitChanged(); renderTrack(); renderGrid();
    E.trigger(i, E.now() + 0.02, 0.9);
    toast('Sample geladen: ' + name);
  }
  function drawWave() {
    const c = waveC; if (!c || !c.isConnected) return;
    const r = c.getBoundingClientRect(), d = window.devicePixelRatio || 1; c.width = Math.round(r.width * d); c.height = Math.round(r.height * d);
    const g = c.getContext('2d'), w = c.width, h = c.height; g.clearRect(0, 0, w, h);
    const b = E.sbuf[ST.sel], S = ST.kit.tracks[ST.sel].sample;
    if (!b) { g.fillStyle = '#5a5850'; g.font = `${12 * d}px IBM Plex Mono, monospace`; g.textAlign = 'center'; g.fillText('KEIN SAMPLE', w / 2, h / 2); return; }
    const dat = b.getChannelData(0), n = w;
    g.fillStyle = D.TRACKS[ST.sel].col;
    for (let x = 0; x < n; x++) { const a = Math.floor((x / n) * dat.length), z = Math.floor(((x + 1) / n) * dat.length); let m = 0; for (let k = a; k < z; k += 8) m = Math.max(m, Math.abs(dat[k])); const hh = m * (h / 2 - 4 * d); g.fillRect(x, h / 2 - hh, 1, hh * 2 || 1); }
    g.fillStyle = 'rgba(14,14,13,0.72)'; g.fillRect(0, 0, S.start * w, h); g.fillRect(S.end * w, 0, w - S.end * w, h);
    g.fillStyle = '#d6a85a'; [S.start, S.end].forEach((v) => { g.fillRect(v * w - d, 0, 2 * d, h); g.fillRect(v * w - 5 * d, h - 12 * d, 10 * d, 12 * d); });
  }
  function bindWave(i) {
    const c = waveC; let drag = null;
    c.addEventListener('pointerdown', (e) => {
      if (!E.sbuf[i]) return; e.preventDefault(); c.setPointerCapture(e.pointerId);
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, S = ST.kit.tracks[i].sample, tol = 18 / r.width;
      if (Math.abs(x - S.start) < tol) drag = 'start'; else if (Math.abs(x - S.end) < tol) drag = 'end'; else { drag = null; E.trigger(i, E.now() + 0.005, 0.9); }
    });
    c.addEventListener('pointermove', (e) => {
      if (!drag) return; const r = c.getBoundingClientRect(), x = clamp((e.clientX - r.left) / r.width, 0, 1), S = ST.kit.tracks[i].sample;
      if (drag === 'start') S.start = Math.min(x, S.end - 0.01); else S.end = Math.max(x, S.start + 0.01); drawWave();
    });
    const up = () => { if (drag) { drag = null; kitChanged(); E.trigger(i, E.now() + 0.005, 0.9); } };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  }

  /* ---------- Sequencer ---------- */
  const SQ = { playing: false, step: 0, next: 0, t0: 0, timer: null, queue: [], recent: [], ph: -1 };
  const stepDur = () => 60 / ST.bpm / 4;
  function seqStart(at) {
    if (!E.ready) return;
    SQ.playing = true; SQ.step = 0; SQ.t0 = at && at > E.now() ? at : E.now() + 0.08; SQ.next = SQ.t0; SQ.queue = []; SQ.recent = [];
    clearInterval(SQ.timer); SQ.timer = setInterval(tick, 20); tick();
    $('#playBtn').classList.add('on');
  }
  /* Vom Mischpult: genau einen Takt eines Patterns ab Zeit t spielen (Takt-Raster des Pults) */
  SQ.live = [];
  function scheduleBar(t, barInPat, patIdx) {
    if (!E.ready) return;
    const P = ST.patterns[patIdx] || pat(), d = 240 / ST.bpm / 16;
    const bars = Math.max(1, Math.ceil(P.len / 16)), b = barInPat % bars;
    const anySolo = ST.kit.tracks.some((x) => x.solo);
    for (let k = 0; k < 16; k++) {
      const s = (b * 16 + k) % P.len, tt = t + k * d + (k % 2 === 1 ? P.swing * d * 0.5 : 0);
      for (let i = 0; i < NT; i++) {
        const T = ST.kit.tracks[i], c = P.steps[i][s];
        if (!c || T.mute || (anySolo && !T.solo)) continue;
        if (c.p < 1 && Math.random() > c.p) continue;
        const n = c.r || 1;
        for (let r = 0; r < n; r++) { const v = E.trigger(i, tt + (r * d) / n, c.v * (r ? 0.75 : 1)); if (v) SQ.live.push(v); }
      }
      if (patIdx === ST.pat) SQ.queue.push({ t: tt, s });
      SQ.recent.push({ t: tt, s }); if (SQ.recent.length > 32) SQ.recent.shift();
    }
    const now = E.now(); SQ.live = SQ.live.filter((v) => v.end > now - 0.2);
    if (!SQ.playing) { SQ.playing = true; $('#playBtn').classList.add('on'); }
    SQ.hostPat = patIdx;
  }
  function hostStop() {
    const now = E.now();
    SQ.live.forEach((v) => { if (v.gate && v.end > now) { try { v.gate.gain.cancelScheduledValues(0); v.gate.gain.setValueAtTime(0, now); } catch (e) { /* */ } } });
    SQ.live = []; seqStop();
  }
  function seqStop() { SQ.playing = false; clearInterval(SQ.timer); SQ.queue = []; SQ.ph = -1; $('#playBtn').classList.remove('on'); playhead(); $('#posVal').textContent = '1.1'; }
  function tick() {
    const ahead = E.now() + 0.12, P = pat(), d = stepDur();
    const anySolo = ST.kit.tracks.some((t) => t.solo);
    while (SQ.next < ahead) {
      const s = SQ.step % P.len, t = SQ.next + (s % 2 === 1 ? P.swing * d * 0.5 : 0);
      for (let i = 0; i < NT; i++) {
        const T = ST.kit.tracks[i], c = P.steps[i][s];
        if (!c || T.mute || (anySolo && !T.solo)) continue;
        if (c.p < 1 && Math.random() > c.p) continue;
        const n = c.r || 1;
        for (let k = 0; k < n; k++) E.trigger(i, t + (k * d) / n, c.v * (k ? 0.75 : 1));
      }
      SQ.queue.push({ t, s }); SQ.recent.push({ t, s }); if (SQ.recent.length > 6) SQ.recent.shift();
      SQ.step++; SQ.next = SQ.t0 + SQ.step * d;
    }
  }
  function playhead() {
    $$('#dgrid .dcell.ph').forEach((x) => x.classList.remove('ph'));
    if (!SQ.playing || SQ.ph < 0) return;
    if (ST.follow !== false && pat().len > 16) { const pg = Math.floor(SQ.ph / 16); if (pg !== ST.page) { ST.page = pg; renderTop(); renderGrid(); return; } }
    $$(`#dgrid .dcell[data-s="${SQ.ph}"]`).forEach((x) => x.classList.add('ph'));
  }
  function nearestStep(time) {
    let best = null, bd = 1e9; SQ.recent.forEach((e) => { const dd = Math.abs(e.t - time); if (dd < bd) { bd = dd; best = e; } });
    if (!best) return 0; if (time - best.t > stepDur() / 2) return (best.s + 1) % pat().len; return best.s;
  }

  /* ---------- Pads ---------- */
  function buildPads() {
    const box = $('#dpads'); box.innerHTML = '';
    D.TRACKS.forEach((tr, i) => {
      const b = document.createElement('button'); b.className = 'dpad' + (i === ST.sel ? ' sel' : ''); b.style.setProperty('--c', tr.col); b.textContent = tr.name;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault(); if (!E.ready) return;
        const t = E.now(); E.trigger(i, t + 0.003, 0.95);
        b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 90);
        if (ST.rec && SQ.playing) { const s = nearestStep(t); pat().steps[i][s] = { v: 0.95, p: 1, r: 1 }; save(); renderGrid(); }
      });
      box.appendChild(b);
    });
  }

  /* ---------- Bibliothek (Rhythmen / Kits) ---------- */
  function loadRhythm(idx) {
    const p = D.PATTERNS[idx]; ST.libIdx = idx;
    const P = pat(); P.name = p.name; P.genre = p.genre; P.len = p.len; P.swing = p.swing || 0; P.steps = D.parsePattern(p);
    if (ST.withKit) { const k = D.KITS.findIndex((x) => x.name === p.kit); if (k >= 0) loadKit(k, true); }
    if (!RACK.hosted) setBpm(p.bpm); else toast(`${p.name} · Original-Tempo ${p.bpm} BPM (Tempo kommt vom Mischpult)`, 2600);
    ST.page = 0; save(); renderAll();
  }
  function loadKit(idx, quiet) {
    // eigene Samples bleiben erhalten – außer das neue Kit bringt auf dieser Spur selbst ein Sample mit
    const keepSamples = ST.kit.tracks.map((t) => (t.engine === 'sample' && !(t.sample && t.sample.url) ? t : null));
    ST.kit = D.mergeKit(JSON.parse(JSON.stringify(D.KITS[idx]))); ST.kitIdx = idx;
    ST.kit.tracks.forEach((t, i) => {
      if (t.engine === 'sample' && t.sample.url) { if (keepSamples[i]) IDB.del(SKEY + '-' + i); E.raw[i] = null; E.sbuf[i] = null; }
      else if (keepSamples[i]) ST.kit.tracks[i] = keepSamples[i];
    });
    E.apply(ST.kit); save(); if (!quiet) renderAll();
    loadUrlSamples();
  }
  /* Eingebaute Samples (samples/…) laden – einmal pro Datei dekodieren */
  const URLBUF = {};
  function fetchSample(url) {
    if (!URLBUF[url]) URLBUF[url] = fetch(url).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).then((a) => E.ctx.decodeAudioData(a)).catch((e) => { delete URLBUF[url]; throw e; });
    return URLBUF[url];
  }
  async function loadUrlSamples() {
    if (!E.ready) return;
    await Promise.all(ST.kit.tracks.map(async (T, i) => {
      const u = T.engine === 'sample' && T.sample && T.sample.url; if (!u) return;
      try { const b = await fetchSample(u); if (ST.kit.tracks[i] === T) E.setRaw(i, b); } catch (e) { console.warn('Sample nicht geladen', u, e); }
    }));
    renderGrid(); drawWave();
  }
  function openSheet(kind) {
    const sh = $('#sheet'); sh.hidden = false; sh.dataset.kind = kind;
    $('#sheetTitle').textContent = kind === 'r' ? 'RHYTHMEN' : 'KITS';
    const src = kind === 'r' ? D.PATTERNS : D.KITS;
    const cats = ['Alle'].concat(Array.from(new Set(src.map((x) => x.genre))), ['Meine']);
    const render = (cat) => {
      const cb = $('#sheetCats'); cb.innerHTML = '';
      cats.forEach((c) => { const b = document.createElement('button'); b.textContent = c; b.className = c === cat ? 'on' : ''; b.addEventListener('click', () => render(c)); cb.appendChild(b); });
      const list = $('#sheetList'); list.innerHTML = '';
      if (cat === 'Meine') {
        const ul = userList();
        if (!ul.length) { const e = document.createElement('div'); e.className = 'peer none'; e.textContent = 'Noch nichts gespeichert. Tippe oben auf SPEICHERN.'; list.appendChild(e); }
        ul.forEach((u, k) => {
          const b = document.createElement('button'); b.className = 'pitem'; b.innerHTML = '<b></b><span class="mono"></span>';
          b.firstChild.textContent = u.name; b.lastChild.textContent = 'EIGENES · ' + (u.pattern.genre || '') + ' · ' + u.bpm + ' BPM';
          b.addEventListener('click', () => { ST.kit = D.mergeKit(u.kit); Object.assign(pat(), JSON.parse(JSON.stringify(u.pattern))); if (!RACK.hosted) setBpm(u.bpm); E.apply(ST.kit); save(); renderAll(); toast('Geladen: ' + u.name); });
          list.appendChild(b);
        });
        return;
      }
      src.forEach((x, k) => {
        if (cat !== 'Alle' && x.genre !== cat) return;
        const b = document.createElement('button'); b.className = 'pitem' + ((kind === 'r' ? ST.libIdx : ST.kitIdx) === k ? ' on' : ''); b.innerHTML = '<b></b><span class="mono"></span>';
        b.firstChild.textContent = x.name; b.lastChild.textContent = kind === 'r' ? `${x.genre} · ${x.bpm} BPM · ${x.len / 16}T · ${x.kit}` : x.genre;
        b.addEventListener('click', () => {
          if (kind === 'r') { loadRhythm(k); if (!SQ.playing) { if (RACK.hosted) RACK.host.play(); else seqStart(); } }
          else { loadKit(k); [0, 1, 2, 4].forEach((ti, n) => E.trigger(ti, E.now() + 0.05 + n * 0.18, 0.9)); }
          $$('.pitem', list).forEach((y) => y.classList.toggle('on', y === b));
        });
        list.appendChild(b);
      });
    };
    render('Alle');
    const foot = $('#sheetFoot'); foot.innerHTML = '';
    if (kind === 'r') { const t = document.createElement('button'); t.className = 'hb sm2' + (ST.withKit ? ' on' : ''); t.textContent = 'MIT PASSENDEM KIT'; t.addEventListener('click', () => { ST.withKit = !ST.withKit; t.classList.toggle('on', ST.withKit); }); foot.appendChild(t); }
  }

  /* ---------- Tempo & Anzeige ---------- */
  function setBpm(b) { ST.bpm = clamp(Math.round(b), 40, 300); E.setBpm(ST.bpm); if (SQ.playing) SQ.t0 = SQ.next - SQ.step * stepDur(); renderHead(); save(); }
  function renderAll() { renderHead(); renderTop(); renderGrid(); renderTrack(); buildPads(); }
  function frame() {
    if (E.ready && SQ.playing) {
      let cur = null; while (SQ.queue.length && SQ.queue[0].t <= E.now()) cur = SQ.queue.shift();
      if (cur) { SQ.ph = cur.s; playhead(); $('#posVal').textContent = `${Math.floor(cur.s / 16) + 1}.${Math.floor((cur.s % 16) / 4) + 1}`; }
    }
    requestAnimationFrame(frame);
  }
  async function restoreSamples() {
    for (let i = 0; i < NT; i++) { const T = ST.kit.tracks[i]; if (T.sample && T.sample.url) continue; const o = await IDB.get(SKEY + '-' + i); const b = deser(o); if (b) E.setRaw(i, b); }
    await loadUrlSamples();
  }

  /* ---------- Start ---------- */
  function start() {
    E.unlock(); E.init(); E.setBpm(ST.bpm); E.apply(ST.kit);
    let mr = null; try { mr = localStorage.getItem('bbd-mediaroute'); } catch (e) { /* */ }
    $('#start').hidden = true;
    restoreSamples();
    E.trigger(0, E.now() + 0.03, 0.9);
    setTimeout(() => { if (E.ctx.state !== 'running') toast('Ton blockiert – tippe einmal irgendwo hin', 4000); }, 700);
  }
  function init() {
    if (!load()) loadRhythm(0);
    renderAll(); bindGrid();
    knob($('#masterKnob'), { label: 'VOL', def: 0.85, get: () => ST.kit.master, set: (v) => { ST.kit.master = v; } });
    knob($('#swingKnob'), { label: 'SWING', max: 0.6, def: 0, get: () => pat().swing, set: (v) => { pat().swing = v; renderHead(); }, fmt: (v) => Math.round(v * 100) + '%' });
    $('#pPrev').addEventListener('click', () => loadRhythm((ST.libIdx - 1 + D.PATTERNS.length) % D.PATTERNS.length));
    $('#pNext').addEventListener('click', () => loadRhythm((ST.libIdx + 1) % D.PATTERNS.length));
    $('#rhythmBtn').addEventListener('click', () => openSheet('r'));
    $('#kitBtn').addEventListener('click', () => openSheet('k'));
    $$('[data-close]').forEach((b) => b.addEventListener('click', () => { $('#sheet').hidden = true; }));
    $('#sheet').addEventListener('pointerdown', (e) => { if (e.target.id === 'sheet') e.target.hidden = true; });
    $('#saveBtn').addEventListener('click', () => {
      const name = prompt('Name für Kit + Pattern:', (pat().name || 'Mein Beat') + ' (mein)'); if (!name) return;
      const l = userList(); l.unshift({ name: name.slice(0, 40), kit: JSON.parse(JSON.stringify(ST.kit)), pattern: JSON.parse(JSON.stringify(pat())), bpm: ST.bpm });
      try { localStorage.setItem('bbd-user', JSON.stringify(l.slice(0, 100))); toast('Gespeichert unter „Meine“ (eigene Samples bleiben auf dem Gerät)'); } catch (e) { toast('Speicher voll'); }
    });
    $('#randBtn').addEventListener('click', () => {
      const P = pat(), i = ST.sel, r = Math.random;
      for (let s = 0; s < P.len; s++) {
        const c = P.steps[i][s];
        if (c && r() < 0.18 && !(i === 0 && s % 4 === 0)) P.steps[i][s] = null;
        else if (!c && r() < 0.12) P.steps[i][s] = { v: 0.42 + r() * 0.3, p: r() < 0.3 ? 0.5 : 1, r: r() < 0.1 ? 2 : 1 };
      }
      save(); renderGrid(); toast('Variation für ' + D.TRACKS[i].name);
    });
    $('#clearBtn').addEventListener('click', () => { if (!confirm('Pattern ' + 'ABCDEFGH'[ST.pat] + ' leeren?')) return; pat().steps = emptySteps(); pat().name = 'Leer'; save(); renderAll(); });
    $('#playBtn').addEventListener('click', () => { if (RACK.hosted) RACK.host.toggle(); else (SQ.playing ? seqStop() : seqStart()); });
    $('#bpmDown').addEventListener('click', () => (RACK.hosted ? RACK.host.setBpm(ST.bpm - 1) : setBpm(ST.bpm - 1)));
    $('#bpmUp').addEventListener('click', () => (RACK.hosted ? RACK.host.setBpm(ST.bpm + 1) : setBpm(ST.bpm + 1)));
    $('#recBtn').addEventListener('click', () => { ST.rec = !ST.rec; renderHead(); if (ST.rec && !SQ.playing) toast('REC aktiv – Start drücken und auf den Pads spielen'); });
    $('#muteFix').addEventListener('click', () => toast('Stummschalter am iPhone ausschalten – dann klingt es auch hier.', 3000));
    $('#startBtn').addEventListener('click', start);
    document.addEventListener('pointerdown', () => { if (E.ctx && E.ctx.state !== 'running') E.unlock(); }, true);
    window.addEventListener('resize', drawWave);
    window.addEventListener('keydown', (e) => {
      if (e.target.closest && e.target.closest('input,select,textarea')) return;
      if (e.key === ' ') { e.preventDefault(); if (RACK.hosted) RACK.host.toggle(); else (SQ.playing ? seqStop() : seqStart()); }
      const k = '1234567890-='.indexOf(e.key); if (k >= 0 && E.ready && !e.repeat) { E.trigger(k, E.now() + 0.003, 0.95); }
    });
    if (RACK.hosted) {
      document.body.classList.add('hosted');
      ST.bpm = RACK.host.bpm || ST.bpm;
      start(); $('#muteFix').hidden = true;
      RACK.host.register(RACK.ch, {
        name: 'BB-D Drums', kind: 'drums', win: window, title: () => pat().name,
        start: (t) => seqStart(t), stop: () => hostStop(), setBpm: (b) => setBpm(b), panic: () => hostStop(),
        scheduleBar: (t, b, p) => scheduleBar(t, b, p),
        patterns: () => ST.patterns.map((P, k) => ({ k, name: 'ABCDEFGH'[k], bars: Math.max(1, Math.ceil(P.len / 16)), used: P.steps.some((r) => r.slice(0, P.len).some(Boolean)), title: P.name })),
        setup: (o) => { const k = D.PATTERNS.findIndex((p) => p.name === o.rhythm); if (k >= 0) loadRhythm(k); },
      });
    }
    requestAnimationFrame(frame);
  }
  window.BBD1 = { E, ST, seqStart, seqStop, loadRhythm, loadKit, SQ };
  document.addEventListener('DOMContentLoaded', init);
})();
