'use strict';
/* BUMBUM – Drumpad-Übungsmodus: 2 große Pads (iPhone quer), Metronom, Timing-Anzeige */
(function (BB) {
  const $ = BB.$, $$ = BB.$$;
  const PR = BB.Practice = {
    playing: false, n: 0, t0: 0, next: 0, timer: null, queue: [], grid: [], hits: [],
    chains: [null, null], bufs: [null, null], calib: null, beat: -1, wake: null,
  };

  const DEF = {
    bpm: 90, sig: 4, sub: 1, sound: 'click', vol: 0.8, gap: 0, tol: 30, offset: 0, countIn: true, follow: false,
    pads: [
      { type: 'preset', ref: '909 Punch', name: '909 Punch', vol: 1 },
      { type: 'preset', ref: 'Tight Snare', name: 'Tight Snare', vol: 1 },
    ],
  };
  let S = load();
  function load() {
    try {
      const o = JSON.parse(localStorage.getItem('bb-practice') || '{}');
      const r = Object.assign({}, DEF, o);
      r.pads = [0, 1].map((k) => Object.assign({}, DEF.pads[k], (o.pads || [])[k] || {}));
      return r;
    } catch (e) { return JSON.parse(JSON.stringify(DEF)); }
  }
  function save() { try { localStorage.setItem('bb-practice', JSON.stringify(S)); } catch (e) { /* */ } }

  const SUBS = [[1, '4tel'], [2, '8tel'], [3, 'Triolen'], [4, '16tel']];
  const SOUNDS = [['click', 'Klick'], ['beep', 'Beep'], ['wood', 'Holz'], ['cowbell', 'Cowbell'], ['hat', 'Hi-Hat']];
  const subDur = () => 60 / S.bpm / S.sub;
  const A = () => BB.Audio;

  /* ---------- Metronom-Klang ---------- */
  function out() {
    const a = A();
    if (!PR.out) { PR.out = a.ctx.createGain(); PR.out.connect(a.masterGain); }
    PR.out.gain.value = S.vol;
    return PR.out;
  }
  function click(t, kind) {
    const a = A(), ctx = a.ctx, dest = out();
    const lvl = kind === 'accent' ? 1 : kind === 'beat' ? 0.75 : 0.4;
    if (S.sound === 'click' || S.sound === 'beep') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = S.sound === 'beep' ? 'square' : 'sine';
      o.frequency.value = kind === 'accent' ? 1760 : kind === 'beat' ? 1320 : 990;
      const len = S.sound === 'beep' ? 0.06 : 0.035;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl * (S.sound === 'beep' ? 0.3 : 0.6), t + 0.001);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g); g.connect(dest); o.start(t); o.stop(t + len + 0.01);
      BB.Voices.autoCleanup([o], g);
      return;
    }
    const map = {
      wood: { engine: 'RIM', pitch: -7, decay: 0.2 },
      cowbell: { engine: 'SQUARE', cutoff: 0.7, reso: 0.3, decay: 0.15 },
      hat: { engine: 'HH CL', decay: 0.2 },
    };
    const P = Object.assign(BB.defaultPart(map[S.sound].engine), map[S.sound]);
    const midi = S.sound === 'cowbell' ? (kind === 'accent' ? 79 : 72) : (kind === 'accent' ? 65 : 60);
    BB.Voices.trigger(ctx, dest, P, t, midi, lvl, 0.08, { noise: a.noise, hat: a.hat });
  }

  /* ---------- Scheduler ---------- */
  PR.start = function () {
    const a = A(); if (!a.ready) return;
    if (a.ctx.state !== 'running') a.ctx.resume();
    PR.playing = true; PR.n = 0; PR.queue = []; PR.grid = []; PR.beat = -1;
    PR.t0 = a.now() + 0.12; PR.next = PR.t0;
    clearInterval(PR.timer); PR.timer = setInterval(tick, 20); tick();
    if (S.follow) {
      BB.UI.setBpm(S.bpm);
      const barDur = (60 / S.bpm) * S.sig;
      BB.Seq.stop(); BB.Seq.start(PR.t0 + (S.countIn ? barDur : 0));
    }
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then((w) => { PR.wake = w; }).catch(() => {}); } catch (e) { /* */ }
    render();
  };
  PR.stop = function () {
    PR.playing = false; clearInterval(PR.timer); PR.timer = null; PR.queue = []; PR.beat = -1;
    if (S.follow && BB.Seq.playing) BB.Seq.stop();
    try { if (PR.wake) PR.wake.release(); } catch (e) { /* */ }
    PR.wake = null;
    render(); lcd();
  };
  function tick() {
    const ahead = A().now() + 0.12;
    while (PR.next < ahead) {
      schedule(PR.n, PR.next);
      PR.n++;
      PR.next = PR.t0 + PR.n * subDur();
    }
  }
  function schedule(n, t) {
    const perBar = S.sig * S.sub, idx = n % perBar, bar = Math.floor(n / perBar);
    const isBeat = idx % S.sub === 0, beat = Math.floor(idx / S.sub);
    const countIn = S.countIn && bar === 0;
    const pBar = bar - (S.countIn ? 1 : 0);
    const silent = !countIn && S.gap > 0 && pBar >= 0 && Math.floor(pBar / S.gap) % 2 === 1;
    if (!silent) click(t, idx === 0 ? 'accent' : isBeat ? 'beat' : 'sub');
    PR.queue.push({ t, beat, isBeat, bar: pBar, countIn, silent });
    if (!countIn) { PR.grid.push(t); if (PR.grid.length > 64) PR.grid.shift(); }
  }
  function setBpm(v) {
    const old = subDur();
    S.bpm = Math.round(BB.clamp(v, 30, 260));
    if (PR.playing) PR.t0 = PR.next - PR.n * subDur();
    if (S.follow) BB.UI.setBpm(S.bpm);
    save(); lcd();
    return old;
  }

  /* ---------- Pads ---------- */
  function presetParams(name) { return BB.Library.presetByName[name]; }
  async function preparePad(k) {
    const p = S.pads[k], a = A();
    if (!a.ready) return;
    PR.bufs[k] = null;
    if (p.type === 'preset') {
      const P = presetParams(p.ref);
      if (!P) return;
      if (!PR.chains[k]) PR.chains[k] = a.createChain();
      PR.chains[k].apply(Object.assign(BB.defaultPart(P.engine), P, { level: 0.9 }));
    } else if (p.type === 'sample') {
      const rc = BB.Library.SAMPLES.find((x) => x.n === p.ref);
      if (rc) PR.bufs[k] = await BB.Library.render(rc);
    } else if (p.type === 'file') {
      const st = await BB.IDB.get('pad' + k);
      PR.bufs[k] = st ? BB.DSP.deserializeBuffer(a.ctx, st) : null;
    }
  }
  function playPad(k, t) {
    const p = S.pads[k], a = A();
    const vel = BB.clamp(p.vol, 0, 1.5);
    if (p.type === 'part') {
      const i = +p.ref;
      a.playNote(i, t, BB.UI.defaultPitch(i), Math.min(1, vel), 0.3);
    } else if (p.type === 'preset') {
      const P0 = presetParams(p.ref); if (!P0 || !PR.chains[k]) return;
      const P = Object.assign(BB.defaultPart(P0.engine), P0);
      const syn = BB.isSynth(P.engine);
      BB.Voices.trigger(a.ctx, PR.chains[k].input, P, t, syn ? (P.keyBase || 48) + 12 : 60, Math.min(1, vel), 0.3, { noise: a.noise, hat: a.hat });
    } else if (PR.bufs[k]) {
      const s = a.ctx.createBufferSource(), g = a.ctx.createGain();
      s.buffer = PR.bufs[k]; g.gain.value = vel * 0.9;
      s.connect(g); g.connect(a.bus); s.start(t);
      BB.Voices.autoCleanup([s], g);
    }
  }
  /* Audio-Zeit → Zeitpunkt, an dem es aus dem Lautsprecher kommt (performance.now-Basis) */
  PR.ctxToPerf = function (g) {
    const ctx = A().ctx;
    try {
      const ts = ctx.getOutputTimestamp && ctx.getOutputTimestamp();
      if (ts && ts.performanceTime > 0) return ts.performanceTime + (g - ts.contextTime) * 1000;
    } catch (e) { /* */ }
    return performance.now() + (g - ctx.currentTime + (ctx.outputLatency || 0) + (ctx.baseLatency || 0)) * 1000;
  };
  function hitPad(k, stamp) {
    const a = A(); if (!a.ready) return;
    playPad(k, a.now() + 0.002);
    score(stamp && stamp > 0 ? stamp : performance.now());
    const el = $$('#ppWrap .pp-pad')[k];
    el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
  }

  /* ---------- Timing-Bewertung ---------- */
  function score(touchMs) {
    if (!PR.playing || !PR.grid.length) return;
    let best = null, bd = Infinity;
    PR.grid.forEach((g) => { const d = Math.abs(touchMs - PR.ctxToPerf(g)); if (d < bd) { bd = d; best = g; } });
    if (best == null || bd > subDur() * 500 + 20) return;
    const rawErr = touchMs - PR.ctxToPerf(best);
    if (PR.calib) {
      PR.calib.push(rawErr);
      if (PR.calib.length >= 8) {
        const srt = PR.calib.slice().sort((x, y) => x - y);
        S.offset = Math.round((srt[3] + srt[4]) / 2);
        PR.calib = null; save(); renderSettings();
        BB.UI.toast(`Kalibriert: Latenz ${S.offset > 0 ? '+' : ''}${S.offset} ms`, 3000);
      } else lcd(`KALIBRIEREN ${PR.calib.length}/8`);
      return;
    }
    const err = rawErr - S.offset;
    const ok = Math.abs(err) <= S.tol;
    PR.hits.push({ err, ok });
    if (PR.hits.length > 32) PR.hits.shift();
    PR.streak = ok ? (PR.streak || 0) + 1 : 0;
    const e = Math.round(err);
    const fb = $('#ppFeedback');
    fb.textContent = Math.abs(err) <= S.tol / 2 ? `PERFEKT ${e > 0 ? '+' : ''}${e} ms` : (err < 0 ? `ZU FRÜH ${e} ms` : `ZU SPÄT +${e} ms`);
    fb.className = 'pp-feedback ' + (Math.abs(err) <= S.tol / 2 ? 'good' : ok ? 'ok' : 'bad');
    const acc = Math.round((PR.hits.filter((h) => h.ok).length / PR.hits.length) * 100);
    $('#ppStats').textContent = `Treffer ${acc}% · Serie ${PR.streak} · Ø ${Math.round(PR.hits.reduce((s2, h) => s2 + h.err, 0) / PR.hits.length)} ms`;
    drawStrip();
  }
  function drawStrip() {
    const c = $('#ppStrip'); if (!c) return;
    const [w0, h0, d] = BB.UI.sizeCanvas(c), g = c.getContext('2d');
    const w = w0 / d, h = h0 / d;
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
    const range = Math.max(80, S.tol * 2.5), x = (ms) => w / 2 + (BB.clamp(ms, -range, range) / range) * (w / 2 - 8);
    g.fillStyle = 'rgba(107,255,184,0.12)'; g.fillRect(x(-S.tol), 0, x(S.tol) - x(-S.tol), h);
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(w / 2 - 0.5, 0, 1, h);
    g.fillStyle = '#7a5566'; g.font = '9px Inter, sans-serif'; g.textAlign = 'left'; g.fillText('FRÜH', 4, 10); g.textAlign = 'right'; g.fillText('SPÄT', w - 4, 10);
    const hs = PR.hits.slice(-16);
    hs.forEach((hh, i) => {
      const a = (i + 1) / hs.length;
      g.globalAlpha = 0.25 + a * 0.75;
      g.fillStyle = Math.abs(hh.err) <= S.tol / 2 ? '#6bffb8' : hh.ok ? '#ffe066' : '#ff5a6e';
      g.beginPath(); g.arc(x(hh.err), h / 2 + (i % 2 ? 5 : -5), i === hs.length - 1 ? 6 : 4, 0, Math.PI * 2); g.fill();
    });
    g.globalAlpha = 1;
  }

  /* ---------- Anzeige ---------- */
  function lcd(msg) {
    const sub = SUBS.find((x) => x[0] === S.sub)[1];
    $('#ppL1').textContent = `${S.bpm} BPM  ${S.sig}/4 ${sub}`;
    if (msg) { $('#ppL2').textContent = msg; return; }
    if (!PR.playing) $('#ppL2').textContent = S.follow ? 'BEREIT · MIT PATTERN' : 'BEREIT · ▶ DRÜCKEN';
  }
  function renderDots() {
    const box = $('#ppDots'); box.innerHTML = '';
    for (let i = 0; i < S.sig; i++) { const d = document.createElement('span'); d.className = 'pp-dot' + (i === 0 ? ' one' : ''); box.appendChild(d); }
  }
  function render() {
    $('#ppPlay').classList.toggle('on', PR.playing);
    $('#ppPlay').innerHTML = PR.playing ? '■' : '▶';
    $$('#ppWrap .pp-pad').forEach((el, k) => {
      el.querySelector('.pp-name').textContent = S.pads[k].name || '—';
      el.style.setProperty('--c', k ? '#6fd8ff' : '#ff4f9a');
    });
    renderDots(); lcd();
  }
  function frame() {
    if ($('#practiceOverlay').hidden) return;
    const now = A().now();
    let cur = null;
    while (PR.queue.length && PR.queue[0].t <= now) cur = PR.queue.shift();
    if (cur && cur.isBeat) {
      $$('#ppDots .pp-dot').forEach((d, i) => d.classList.toggle('lit', i === cur.beat));
      if (cur.countIn) lcd(`EINZÄHLEN ${cur.beat + 1}`);
      else if (!PR.calib) lcd(cur.silent ? `STILLE · TAKT ${cur.bar + 1}` : `TAKT ${cur.bar + 1} · ${cur.beat + 1}`);
      const c = $('#ppCenter'); c.classList.toggle('flash-one', cur.beat === 0 && !cur.silent);
      c.classList.remove('flash'); void c.offsetWidth; if (!cur.silent) c.classList.add('flash');
    }
    requestAnimationFrame(frame);
  }

  /* ---------- Einstellungen ---------- */
  function seg(box, opts, cur, onPick) {
    box.innerHTML = '';
    opts.forEach(([v, l]) => {
      const b = document.createElement('button'); b.textContent = l; b.className = String(v) === String(cur) ? 'on' : '';
      b.addEventListener('click', () => { onPick(v); $$('button', box).forEach((x) => x.classList.toggle('on', x === b)); });
      box.appendChild(b);
    });
  }
  function renderSettings() {
    seg($('#ppSig'), [[2, '2/4'], [3, '3/4'], [4, '4/4'], [5, '5/4'], [6, '6/4'], [7, '7/4']], S.sig, (v) => { S.sig = v; save(); render(); });
    seg($('#ppSub'), SUBS, S.sub, (v) => { if (PR.playing) PR.stop(); S.sub = v; save(); lcd(); });
    seg($('#ppSound'), SOUNDS, S.sound, (v) => { S.sound = v; save(); if (!PR.playing) click(A().now() + 0.02, 'accent'); });
    seg($('#ppGap'), [[0, 'Aus'], [1, '1 an/1 aus'], [2, '2/2'], [4, '4/4']], S.gap, (v) => { S.gap = v; save(); });
    seg($('#ppTol'), [[50, 'Leicht ±50'], [30, 'Mittel ±30'], [15, 'Profi ±15']], S.tol, (v) => { S.tol = v; save(); drawStrip(); });
    seg($('#ppCount'), [[true, 'Einzählen an'], [false, 'aus']], S.countIn, (v) => { S.countIn = v; save(); });
    seg($('#ppFollow'), [[false, 'Nur Metronom'], [true, 'Pattern mitlaufen']], S.follow, (v) => { if (PR.playing) PR.stop(); S.follow = v; if (v) BB.UI.setBpm(S.bpm); save(); lcd(); });
    $('#ppVol').value = Math.round(S.vol * 100);
    $('#ppOffset').value = S.offset; $('#ppOffsetV').textContent = (S.offset > 0 ? '+' : '') + S.offset + ' ms';
  }

  /* ---------- Sound-Auswahl für ein Pad ---------- */
  let pickFor = 0;
  function openPicker(k) {
    pickFor = k;
    const box = $('#ppPickList'); box.innerHTML = '';
    $('#ppPickTitle').textContent = `Sound für Pad ${k ? 'RECHTS' : 'LINKS'}`;
    const group = (title, items) => {
      const h = document.createElement('div'); h.className = 'pp-group'; h.textContent = title; box.appendChild(h);
      const g = document.createElement('div'); g.className = 'pp-items'; box.appendChild(g);
      items.forEach(([label, pad]) => {
        const b = document.createElement('button'); b.className = 'chip' + (S.pads[k].type === pad.type && String(S.pads[k].ref) === String(pad.ref) ? ' on' : '');
        b.style.setProperty('--c', k ? '#6fd8ff' : '#ff4f9a');
        b.textContent = label;
        b.addEventListener('click', async () => {
          S.pads[k] = Object.assign({ vol: S.pads[k].vol || 1 }, pad, { name: pad.name || label });
          save(); await preparePad(k); render(); playPad(k, A().now() + 0.01);
          $$('.chip', box).forEach((x) => x.classList.toggle('on', x === b));
        });
        g.appendChild(b);
      });
    };
    group('Meine Spuren', BB.project.parts.map((p, i) => [`${i + 1} ${p.engine === 'SAMPLE' && p.sample.name ? p.sample.name : p.engine}`, { type: 'part', ref: i, name: `Spur ${i + 1} · ${p.engine}` }]));
    const L = BB.Library.PRESETS;
    [['KICKS', 'Kicks'], ['SNARES', 'Snares'], ['CLAPS', 'Claps'], ['HATS', 'Hi-Hats & Becken'], ['PERC', 'Percussion']].forEach(([cat, t]) => {
      group(t, L[cat].map(([n]) => [n, { type: 'preset', ref: n }]));
    });
    group('Samples', BB.Library.SAMPLES.filter((x) => !x.bars).map((x) => [x.n, { type: 'sample', ref: x.n }]));
    $('#ppPadVol').value = Math.round((S.pads[k].vol || 1) * 100);
    $('#ppPick').hidden = false;
  }

  /* ---------- Init ---------- */
  function open() {
    $('#practiceOverlay').hidden = false;
    document.body.classList.add('pp-open');
    renderSettings(); render();
    preparePad(0); preparePad(1);
    PR.hits = []; PR.streak = 0;
    $('#ppFeedback').textContent = 'Tippe die Pads im Takt'; $('#ppFeedback').className = 'pp-feedback';
    $('#ppStats').textContent = '';
    requestAnimationFrame(() => { drawStrip(); frame(); });
  }
  function close() {
    PR.stop();
    $('#practiceOverlay').hidden = true;
    document.body.classList.remove('pp-open');
  }

  PR.init = function () {
    BB.on('open:practiceOverlay', open);
    $('#ppClose').addEventListener('click', close);
    $$('#ppWrap .pp-pad').forEach((el, k) => {
      el.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.pp-gear')) return;
        e.preventDefault(); hitPad(k, e.timeStamp);
      });
      el.addEventListener('contextmenu', (e) => e.preventDefault());
      el.querySelector('.pp-gear').addEventListener('click', (e) => { e.stopPropagation(); openPicker(k); });
    });
    $('#ppPlay').addEventListener('click', () => (PR.playing ? PR.stop() : PR.start()));
    $('#ppMinus').addEventListener('click', () => setBpm(S.bpm - 1));
    $('#ppPlus').addEventListener('click', () => setBpm(S.bpm + 1));
    let taps = [];
    $('#ppTap').addEventListener('click', () => {
      const now = performance.now(); taps = taps.filter((t) => now - t < 2500); taps.push(now);
      if (taps.length >= 3) { const iv = []; for (let i = 1; i < taps.length; i++) iv.push(taps[i] - taps[i - 1]); setBpm(60000 / (iv.reduce((a, b) => a + b, 0) / iv.length)); }
    });
    // BPM durch Wischen über das Display
    let sy = null, sb = 0;
    const lcdEl = $('#ppLcd');
    lcdEl.addEventListener('pointerdown', (e) => { sy = e.clientY; sb = S.bpm; lcdEl.setPointerCapture(e.pointerId); });
    lcdEl.addEventListener('pointermove', (e) => { if (sy != null) setBpm(sb + Math.round((sy - e.clientY) / 6)); });
    lcdEl.addEventListener('pointerup', () => { sy = null; });
    $('#ppSetBtn').addEventListener('click', () => { $('#ppSettings').hidden = !$('#ppSettings').hidden; });
    $('#ppVol').addEventListener('input', (e) => { S.vol = e.target.value / 100; if (PR.out) PR.out.gain.value = S.vol; save(); });
    $('#ppOffset').addEventListener('input', (e) => { S.offset = +e.target.value; $('#ppOffsetV').textContent = (S.offset > 0 ? '+' : '') + S.offset + ' ms'; save(); });
    $('#ppCalib').addEventListener('click', () => {
      PR.calib = []; if (!PR.playing) PR.start();
      $('#ppSettings').hidden = true;
      BB.UI.toast('Tippe 8× genau auf den Klick', 3000); lcd('KALIBRIEREN 0/8');
    });
    $('#ppReset').addEventListener('click', () => { PR.hits = []; PR.streak = 0; $('#ppStats').textContent = ''; drawStrip(); });
    $('#ppPickClose').addEventListener('click', () => { $('#ppPick').hidden = true; });
    $('#ppPadVol').addEventListener('input', (e) => { S.pads[pickFor].vol = e.target.value / 100; save(); });
    $('#ppFile').addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f || !A().ready) return;
      try {
        const buf = await A().ctx.decodeAudioData(await f.arrayBuffer());
        S.pads[pickFor] = { type: 'file', ref: f.name, name: f.name.replace(/\.[^.]+$/, ''), vol: S.pads[pickFor].vol || 1 };
        await BB.IDB.put('pad' + pickFor, BB.DSP.serializeBuffer(buf));
        PR.bufs[pickFor] = buf; save(); render(); playPad(pickFor, A().now() + 0.01);
      } catch (er) { if (BB.inFrame) BB.UI.blocked('Datei-Auswahl'); else BB.UI.toast('Format nicht lesbar'); }
      e.target.value = '';
    });
    // Tastatur: F / J (oder ← →) = Pads, Leertaste = Metronom
    window.addEventListener('keydown', (e) => {
      if ($('#practiceOverlay').hidden || e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === 'f' || k === 'arrowleft' || k === 'd') { e.preventDefault(); hitPad(0, e.timeStamp); }
      else if (k === 'j' || k === 'arrowright' || k === 'k') { e.preventDefault(); hitPad(1, e.timeStamp); }
      else if (k === ' ') { e.preventDefault(); PR.playing ? PR.stop() : PR.start(); }
      else if (k === 'escape') close();
    });
    window.addEventListener('resize', () => { if (!$('#practiceOverlay').hidden) drawStrip(); });
  };
})(window.BB);
