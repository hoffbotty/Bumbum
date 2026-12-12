'use strict';
/* BB-1 Synth – Oberfläche, Sequencer, Arpeggiator, Keyboard, MIDI */
(function () {
  const S = window.BBS;
  const $ = (q, r) => (r || document).querySelector(q);
  const $$ = (q, r) => Array.from((r || document).querySelectorAll(q));
  const clamp = S.clamp;
  const NN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const nName = (m) => NN[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
  const isBlack = (m) => [1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12);
  const params = new URLSearchParams(location.search);
  const EMBED = params.has('embed');

  const E = new S.Engine();
  const RACK = window.BBRack || { hosted: false };
  const SKEY = RACK.hosted ? 'bb1-state-ch' + RACK.ch : 'bb1-state';
  const newSteps = () => Array.from({ length: 128 }, (_, i) => ({ on: i % 4 === 0, note: 48, vel: 0.85, gate: 0.5, slide: false, acc: false }));
  const ST = {
    patch: S.mergePatch(S.PRESETS[0]), presetIdx: 0, bpm: 120, oct: 48, page: 'osc', hold: false,
    patterns: Array.from({ length: 8 }, () => ({ len: 16, rate: 16, swing: 0, steps: newSteps() })), pat: 0,
    sel: 0, stepRec: false, keyTrans: true, transpose: 0,
    arp: { on: false, mode: 'up', oct: 1, rate: 16, gate: 0.5 },
  };

  /* ---------- Speichern ---------- */
  function save() {
    clearTimeout(save.t);
    save.t = setTimeout(() => {
      try { localStorage.setItem(SKEY, JSON.stringify({ patch: ST.patch, presetIdx: ST.presetIdx, bpm: ST.bpm, patterns: ST.patterns, pat: ST.pat, arp: ST.arp, oct: ST.oct })); } catch (e) { /* */ }
    }, 300);
  }
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(SKEY) || 'null');
      if (!d) return;
      ST.patch = S.mergePatch(d.patch); ST.presetIdx = d.presetIdx || 0; ST.bpm = d.bpm || 120; ST.oct = d.oct || 48;
      if (Array.isArray(d.patterns)) ST.patterns = d.patterns.map((p) => Object.assign({ len: 16, rate: 16, swing: 0 }, p, { steps: (p.steps || newSteps()).concat(newSteps()).slice(0, 128) }));
      ST.pat = d.pat || 0; Object.assign(ST.arp, d.arp || {});
    } catch (e) { /* */ }
  }
  const userPresets = () => { try { return JSON.parse(localStorage.getItem('bb1-user') || '[]'); } catch (e) { return []; } };
  const setUserPresets = (l) => { try { localStorage.setItem('bb1-user', JSON.stringify(l)); } catch (e) { toast('Speicher voll'); } };

  function toast(msg, ms) {
    let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, ms || 1800);
  }

  /* ---------- Knopf ---------- */
  function knob(parent, o) {
    const w = document.createElement('div'); w.className = 'kw';
    w.innerHTML = '<div class="k"><div class="kc"></div></div><span class="kl"></span><span class="kv mono"></span>';
    w.querySelector('.kl').textContent = o.label;
    parent.appendChild(w);
    const kEl = w.querySelector('.k'), cap = w.querySelector('.kc'), val = w.querySelector('.kv');
    const min = o.min == null ? 0 : o.min, max = o.max == null ? 1 : o.max;
    let v = o.get();
    const fmt = o.fmt || ((x) => Math.round(((x - min) / (max - min)) * 100));
    const render = () => { cap.style.transform = `rotate(${-135 + (270 * (v - min)) / (max - min || 1)}deg)`; val.textContent = fmt(v); };
    const set = (nv) => {
      nv = clamp(nv, min, max); if (o.step) nv = Math.round(nv / o.step) * o.step;
      if (nv !== v) { v = nv; render(); o.set(v); changed(); }
    };
    let sy = 0, sv = 0;
    kEl.addEventListener('pointerdown', (e) => { e.preventDefault(); kEl.setPointerCapture(e.pointerId); sy = e.clientY; sv = v; w.classList.add('act'); });
    kEl.addEventListener('pointermove', (e) => {
      if (!kEl.hasPointerCapture(e.pointerId)) return;
      const range = max - min, sens = o.step >= 1 && range <= 24 ? 110 : (e.shiftKey ? 700 : 170);
      set(sv + ((sy - e.clientY) / sens) * range);
    });
    const up = (e) => { if (kEl.hasPointerCapture(e.pointerId)) kEl.releasePointerCapture(e.pointerId); w.classList.remove('act'); };
    kEl.addEventListener('pointerup', up); kEl.addEventListener('pointercancel', up);
    kEl.addEventListener('wheel', (e) => { e.preventDefault(); set(v + (e.deltaY < 0 ? 1 : -1) * (o.step || (max - min) / 100)); }, { passive: false });
    kEl.addEventListener('dblclick', () => { if (o.def != null) set(o.def); });
    render();
    return { el: w, refresh() { v = o.get(); render(); } };
  }
  function seg(parent, opts, get, setv, cls) {
    const b = document.createElement('div'); b.className = 'seg ' + (cls || '');
    opts.forEach(([val, label]) => {
      const x = document.createElement('button'); x.textContent = label;
      x.className = String(get()) === String(val) ? 'on' : '';
      x.addEventListener('click', () => { setv(val); $$('button', b).forEach((y) => y.classList.toggle('on', y === x)); changed(); });
      b.appendChild(x);
    });
    parent.appendChild(b); return b;
  }
  function toggle(parent, label, get, setv) {
    const x = document.createElement('button'); x.className = 'tgl' + (get() ? ' on' : ''); x.textContent = label;
    x.addEventListener('click', () => { setv(!get()); x.classList.toggle('on', get()); changed(); });
    parent.appendChild(x); return x;
  }
  function card(title, cls) {
    const c = document.createElement('div'); c.className = 'card ' + (cls || '');
    const h = document.createElement('div'); h.className = 'card-h mono'; h.textContent = title;
    c.appendChild(h); $('#page').appendChild(c); return c;
  }
  function row(parent, cls) { const r = document.createElement('div'); r.className = 'krow ' + (cls || ''); parent.appendChild(r); return r; }

  function changed() { E.apply(ST.patch); save(); renderHead(); drawEnvs(); }

  /* ---------- Kopf ---------- */
  function renderHead() {
    const p = ST.patch;
    $('#pName').textContent = (p.name || 'INIT').toUpperCase();
    $('#pCat').textContent = `${(p.cat || '').toUpperCase()} · ${p.voice.mode.toUpperCase()}`;
    $('#bpmVal').textContent = Math.round(ST.bpm); $('#dispBpm').textContent = `${Math.round(ST.bpm)} BPM`;
    $('#octVal').textContent = nName(ST.oct);
    $('#holdBtn').classList.toggle('on', ST.hold);
  }

  /* ---------- Seiten ---------- */
  const WAVES = [['sine', 'SIN'], ['tri', 'TRI'], ['saw', 'SAW'], ['square', 'SQR'], ['pulse', 'PLS'], ['noise', 'NOISE']];
  const pct = (x) => Math.round(x * 100);
  const sec = (t) => (t < 1 ? Math.round(t * 1000) + 'ms' : t.toFixed(2) + 's');
  const pages = {
    osc() {
      const p = ST.patch;
      p.osc.forEach((O, i) => {
        const c = card(`OSC ${i + 1}`);
        const top = row(c, 'top');
        toggle(top, O.on ? 'AN' : 'AN', () => O.on, (v) => { O.on = v; });
        seg(top, WAVES, () => O.wave, (v) => { O.wave = v; });
        const r = row(c);
        knob(r, { label: 'OCT', min: -3, max: 3, step: 1, def: 0, get: () => O.oct, set: (v) => { O.oct = v; }, fmt: (v) => (v > 0 ? '+' : '') + v });
        knob(r, { label: 'SEMI', min: -12, max: 12, step: 1, def: 0, get: () => O.semi, set: (v) => { O.semi = v; }, fmt: (v) => (v > 0 ? '+' : '') + v });
        knob(r, { label: 'FINE', min: -50, max: 50, step: 1, def: 0, get: () => O.fine, set: (v) => { O.fine = v; }, fmt: (v) => v + 'ct' });
        knob(r, { label: 'LEVEL', def: 0.7, get: () => O.level, set: (v) => { O.level = v; } });
        knob(r, { label: 'PW', min: 0.05, max: 0.95, def: 0.5, get: () => O.pw, set: (v) => { O.pw = v; }, fmt: (v) => pct(v) + '%' });
        knob(r, { label: 'UNISON', min: 1, max: 7, step: 1, def: 1, get: () => O.uni, set: (v) => { O.uni = v; }, fmt: (v) => v + 'x' });
        knob(r, { label: 'DETUNE', def: 0.2, get: () => O.det, set: (v) => { O.det = v; } });
        knob(r, { label: 'PAN', min: -1, max: 1, def: 0, get: () => O.pan, set: (v) => { O.pan = v; }, fmt: (v) => (Math.abs(v) < 0.02 ? 'C' : (v < 0 ? 'L' : 'R') + pct(Math.abs(v))) });
      });
      const m = card('MIX · FM · SUB · NOISE');
      const r = row(m);
      knob(r, { label: 'FM 2→1', def: 0, get: () => ST.patch.fm, set: (v) => { ST.patch.fm = v; } });
      knob(r, { label: 'SUB', def: 0, get: () => ST.patch.sub.level, set: (v) => { ST.patch.sub.level = v; } });
      knob(r, { label: 'NOISE', def: 0, get: () => ST.patch.noise, set: (v) => { ST.patch.noise = v; } });
      const r2 = row(m, 'top');
      seg(r2, [['sine', 'SUB SIN'], ['square', 'SUB SQR']], () => ST.patch.sub.wave, (v) => { ST.patch.sub.wave = v; });
      seg(r2, [[-1, '−1 OKT'], [-2, '−2 OKT']], () => ST.patch.sub.oct, (v) => { ST.patch.sub.oct = v; });
      const vc = card('STIMMEN');
      const r3 = row(vc, 'top');
      seg(r3, [['poly', 'POLY'], ['mono', 'MONO'], ['legato', 'LEGATO']], () => ST.patch.voice.mode, (v) => { ST.patch.voice.mode = v; });
      const r4 = row(vc);
      knob(r4, { label: 'GLIDE', def: 0, get: () => ST.patch.voice.glide, set: (v) => { ST.patch.voice.glide = v; }, fmt: (v) => (v < 0.01 ? 'AUS' : sec(0.003 + v * v * 0.8)) });
      knob(r4, { label: 'VELOCITY', def: 0.5, get: () => ST.patch.voice.vel, set: (v) => { ST.patch.voice.vel = v; } });
      knob(r4, { label: 'STIMMEN', min: 1, max: 16, step: 1, def: 8, get: () => ST.patch.voice.voices, set: (v) => { ST.patch.voice.voices = v; } });
      knob(r4, { label: 'VOLUME', def: 0.8, get: () => ST.patch.master, set: (v) => { ST.patch.master = v; } });
    },
    filter() {
      const F = ST.patch.flt;
      const c = card('FILTER');
      const top = row(c, 'top');
      seg(top, [['lowpass', 'LP'], ['highpass', 'HP'], ['bandpass', 'BP'], ['notch', 'NOTCH']], () => F.type, (v) => { F.type = v; });
      seg(top, [[12, '12 dB'], [24, '24 dB']], () => F.slope, (v) => { F.slope = v; });
      const r = row(c);
      knob(r, { label: 'CUTOFF', def: 0.55, get: () => F.cut, set: (v) => { F.cut = v; }, fmt: (v) => { const f = S.fCut(v); return f < 1000 ? Math.round(f) + 'Hz' : (f / 1000).toFixed(1) + 'k'; } });
      knob(r, { label: 'RESO', def: 0.2, get: () => F.res, set: (v) => { F.res = v; } });
      knob(r, { label: 'DRIVE', def: 0, get: () => F.drive, set: (v) => { F.drive = v; } });
      knob(r, { label: 'ENV AMT', min: -1, max: 1, def: 0.35, get: () => F.env, set: (v) => { F.env = v; }, fmt: (v) => (v > 0 ? '+' : '') + pct(v) });
      knob(r, { label: 'KEYTRACK', def: 0.4, get: () => F.key, set: (v) => { F.key = v; } });
      knob(r, { label: 'VEL→CUT', def: 0.2, get: () => F.vel, set: (v) => { F.vel = v; } });
      envCard('FILTER-HÜLLKURVE', 'flt');
    },
    env() {
      envCard('AMP-HÜLLKURVE', 'amp');
      envCard('FILTER-HÜLLKURVE', 'flt');
      envCard('MOD-HÜLLKURVE', 'mod');
    },
    lfo() {
      ST.patch.lfo.forEach((L, i) => {
        const c = card(`LFO ${i + 1}`);
        const top = row(c, 'top');
        seg(top, [['sine', 'SIN'], ['tri', 'TRI'], ['saw', 'SAW'], ['square', 'SQR'], ['sh', 'S&H']], () => L.wave, (v) => { L.wave = v; });
        const top2 = row(c, 'top');
        seg(top2, [['pitch', 'PITCH'], ['cutoff', 'CUTOFF'], ['amp', 'AMP'], ['pan', 'PAN'], ['pw', 'PW'], ['fm', 'FM']], () => L.dest, (v) => { L.dest = v; });
        const r = row(c);
        let rk;
        rk = knob(r, { label: 'RATE', def: 0.45, get: () => L.rate, set: (v) => { L.rate = v; }, fmt: () => S.lfoLabel(L, ST.bpm) });
        knob(r, { label: 'DEPTH', def: 0, get: () => L.depth, set: (v) => { L.depth = v; } });
        toggle(r, 'SYNC', () => L.sync, (v) => { L.sync = v; setTimeout(() => rk.refresh(), 0); });
      });
      const n = document.createElement('p'); n.className = 'hint'; n.textContent = 'Neue Einstellungen gelten ab dem nächsten Ton. Ziel PW wirkt auf Pulse-Wellen, FM auf den FM-Regler (OSC).';
      $('#page').appendChild(n);
    },
    fx() {
      const F = ST.patch.fx;
      const fxCard = (title, key, knobs, extra) => {
        const c = card(title);
        const top = row(c, 'top');
        if (key) toggle(top, 'AN', () => F[key].on, (v) => { F[key].on = v; });
        if (extra) extra(top);
        const r = row(c);
        knobs.forEach((k) => knob(r, k));
      };
      fxCard('DRIVE', 'drive', [{ label: 'AMOUNT', get: () => F.drive.amt, set: (v) => { F.drive.amt = v; } }, { label: 'TONE', get: () => F.drive.tone, set: (v) => { F.drive.tone = v; } }]);
      fxCard('CHORUS', 'chorus', [{ label: 'RATE', get: () => F.chorus.rate, set: (v) => { F.chorus.rate = v; } }, { label: 'DEPTH', get: () => F.chorus.depth, set: (v) => { F.chorus.depth = v; } }, { label: 'MIX', get: () => F.chorus.mix, set: (v) => { F.chorus.mix = v; } }]);
      fxCard('PHASER', 'phaser', [{ label: 'RATE', get: () => F.phaser.rate, set: (v) => { F.phaser.rate = v; } }, { label: 'DEPTH', get: () => F.phaser.depth, set: (v) => { F.phaser.depth = v; } }, { label: 'FEEDBACK', get: () => F.phaser.fb, set: (v) => { F.phaser.fb = v; } }, { label: 'MIX', get: () => F.phaser.mix, set: (v) => { F.phaser.mix = v; } }]);
      fxCard('DELAY', 'delay', [
        { label: 'TIME', min: 0, max: S.DELAY_DIVS.length - 1, step: 1, get: () => F.delay.div, set: (v) => { F.delay.div = v; }, fmt: (v) => S.DELAY_DIVS[v][1] },
        { label: 'FEEDBACK', max: 0.9, get: () => F.delay.fb, set: (v) => { F.delay.fb = v; } }, { label: 'MIX', get: () => F.delay.mix, set: (v) => { F.delay.mix = v; } }],
      (top) => toggle(top, 'PING-PONG', () => F.delay.ping, (v) => { F.delay.ping = v; }));
      fxCard('REVERB', 'reverb', [{ label: 'SIZE', get: () => F.reverb.size, set: (v) => { F.reverb.size = v; } }, { label: 'MIX', get: () => F.reverb.mix, set: (v) => { F.reverb.mix = v; } }]);
      const db = (v) => (v > 0 ? '+' : '') + Math.round(v * 12) + 'dB';
      fxCard('EQ', null, [{ label: 'LOW', min: -1, max: 1, def: 0, get: () => F.eq.low, set: (v) => { F.eq.low = v; }, fmt: db }, { label: 'MID', min: -1, max: 1, def: 0, get: () => F.eq.mid, set: (v) => { F.eq.mid = v; }, fmt: db }, { label: 'HIGH', min: -1, max: 1, def: 0, get: () => F.eq.high, set: (v) => { F.eq.high = v; }, fmt: db }]);
    },
    seq() { renderSeq(); },
    phrase() {
      const PH = S.Phrases;
      const Y = ST.ph = Object.assign({ cat: 'bass', item: 0, prog: 0, key: 9, bars: 4, oct: 0, sound: true }, ST.ph || {});
      const cat = PH.CATS.find((x) => x.id === Y.cat);
      const c = card('MELODIEN & AKKORDE', 'seqc');
      const t0 = row(c, 'top');
      seg(t0, PH.CATS.map((x) => [x.id, x.label.toUpperCase()]), () => Y.cat, (v) => { Y.cat = v; Y.item = 0; renderPage(); });
      const h1 = document.createElement('div'); h1.className = 'lbl mono'; h1.textContent = 'MUSTER'; c.appendChild(h1);
      const list = document.createElement('div'); list.className = 'chipsw';
      cat.items.forEach((it, k) => { const b = document.createElement('button'); b.className = 'chip2' + (k === Y.item ? ' on' : ''); b.innerHTML = '<b></b><span class="mono"></span>'; b.firstChild.textContent = it.name; b.lastChild.textContent = it.tag; b.addEventListener('click', () => { Y.item = k; $$('.chip2', list).forEach((x) => x.classList.toggle('on', x === b)); }); list.appendChild(b); });
      c.appendChild(list);
      const h2 = document.createElement('div'); h2.className = 'lbl mono'; h2.textContent = 'AKKORDFOLGE'; c.appendChild(h2);
      const pl = document.createElement('div'); pl.className = 'chipsw';
      PH.PROGS.forEach((p, k) => { const b = document.createElement('button'); b.className = 'chip2' + (k === Y.prog ? ' on' : ''); b.innerHTML = '<b></b><span class="mono"></span>'; b.firstChild.textContent = p.name; b.lastChild.textContent = p.tag + ' · ' + (p.mode === 'minor' ? 'Moll' : 'Dur'); b.addEventListener('click', () => { Y.prog = k; $$('.chip2', pl).forEach((x) => x.classList.toggle('on', x === b)); }); pl.appendChild(b); });
      c.appendChild(pl);
      const t1 = row(c, 'top'); const l1 = document.createElement('span'); l1.className = 'lbl mono'; l1.textContent = 'TONART'; t1.appendChild(l1);
      seg(t1, PH.KEYS.map((n, k) => [k, n]), () => Y.key, (v) => { Y.key = v; });
      const t2 = row(c, 'top'); const l2 = document.createElement('span'); l2.className = 'lbl mono'; l2.textContent = 'LÄNGE'; t2.appendChild(l2);
      seg(t2, [[1, '1 TAKT'], [2, '2 TAKTE'], [4, '4 TAKTE'], [8, '8 TAKTE']], () => Y.bars, (v) => { Y.bars = v; });
      const t3 = row(c, 'top'); const l3 = document.createElement('span'); l3.className = 'lbl mono'; l3.textContent = 'OKTAVE'; t3.appendChild(l3);
      seg(t3, [[-1, '−1'], [0, '0'], [1, '+1']], () => Y.oct, (v) => { Y.oct = v; });
      toggle(t3, 'PASSENDEN SOUND LADEN', () => Y.sound, (v) => { Y.sound = v; });
      const t4 = row(c, 'top');
      const go = (play) => {
        const res = PH.generate(Y.cat, Y.item, Y.prog, Y.key, Y.bars, Y.oct);
        if (Y.sound) { const snd = cat.items[Y.item].sound || cat.sound, i = S.PRESETS.findIndex((p) => p.name === snd); if (i >= 0) { ST.patch = S.mergePatch(JSON.parse(JSON.stringify(S.PRESETS[i]))); ST.presetIdx = i; E.allOff(); E.apply(ST.patch); } }
        const P = pat(); P.len = res.len; P.rate = 16; P.steps = PH.applyTies(res.steps); SQ.page = 0;
        renderHead(); save();
        if (play) { if (SQ.playing) seqStop(); if (RACK.hosted) RACK.host.play(); else seqStart(); }
        toast(`${cat.items[Y.item].name} · ${PH.PROGS[Y.prog].name} · ${PH.KEYS[Y.key]} · ${Y.bars} Takt${Y.bars > 1 ? 'e' : ''} → Pattern ${'ABCDEFGH'[ST.pat]}`, 3000);
      };
      const bp = document.createElement('button'); bp.className = 'tgl on'; bp.textContent = '▶ ERZEUGEN & HÖREN'; bp.addEventListener('click', () => go(true)); t4.appendChild(bp);
      const bl = document.createElement('button'); bl.className = 'tgl'; bl.textContent = 'IN SEQUENCER ÖFFNEN'; bl.addEventListener('click', () => { go(false); ST.page = 'seq'; renderPage(); }); t4.appendChild(bl);
      const n = document.createElement('p'); n.className = 'hint'; n.textContent = 'Erzeugt das Muster in der gewählten Tonart, Akkordfolge und Länge direkt ins aktuelle Sequencer-Pattern. Danach im SEQ-Tab jeden Step bearbeiten.';
      c.appendChild(n);
    },
    arp() {
      const A = ST.arp;
      const c = card('ARPEGGIATOR');
      const top = row(c, 'top');
      toggle(top, 'ARP AN', () => A.on, (v) => { A.on = v; if (!v) arpStop(); });
      seg(top, [['up', 'UP'], ['down', 'DOWN'], ['updown', 'UP/DOWN'], ['random', 'RANDOM'], ['order', 'GESPIELT']], () => A.mode, (v) => { A.mode = v; });
      const t2 = row(c, 'top');
      seg(t2, [[1, '1 OKT'], [2, '2 OKT'], [3, '3 OKT'], [4, '4 OKT']], () => A.oct, (v) => { A.oct = v; });
      seg(t2, [[8, '1/8'], [16, '1/16'], [24, '1/16T'], [32, '1/32']], () => A.rate, (v) => { A.rate = v; });
      const r = row(c);
      knob(r, { label: 'GATE', min: 0.05, max: 1, def: 0.5, get: () => A.gate, set: (v) => { A.gate = v; } });
      const n = document.createElement('p'); n.className = 'hint'; n.textContent = 'Akkord auf dem Keyboard halten → wird arpeggiert. HOLD (unten) hält die Töne fest.';
      c.appendChild(n);
    },
  };
  function renderPage() {
    $('#page').innerHTML = '';
    $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.p === ST.page));
    pages[ST.page]();
    drawEnvs();
  }

  /* ---------- Hüllkurven-Editor ---------- */
  function envCard(title, key) {
    const E2 = ST.patch.env[key];
    const c = card(title, 'env');
    const cv = document.createElement('canvas'); cv.className = 'envc'; cv.dataset.env = key; c.appendChild(cv);
    const r = row(c);
    const ks = [];
    ks.push(knob(r, { label: 'ATTACK', get: () => E2.a, set: (v) => { E2.a = v; }, fmt: (v) => sec(S.tA(v)) }));
    ks.push(knob(r, { label: 'DECAY', get: () => E2.d, set: (v) => { E2.d = v; }, fmt: (v) => sec(S.tD(v)) }));
    ks.push(knob(r, { label: 'SUSTAIN', get: () => E2.s, set: (v) => { E2.s = v; }, fmt: (v) => pct(v) + '%' }));
    ks.push(knob(r, { label: 'RELEASE', get: () => E2.r, set: (v) => { E2.r = v; }, fmt: (v) => sec(S.tD(v)) }));
    ks.push(knob(r, { label: 'KURVE', get: () => E2.curve, set: (v) => { E2.curve = v; }, fmt: (v) => (v < 0.05 ? 'LINEAR' : pct(v) + '%') }));
    if (key === 'mod') {
      const t = row(c, 'top');
      seg(t, [['pitch', 'PITCH'], ['cut2', 'CUTOFF'], ['pw', 'PW'], ['fm', 'FM']], () => E2.dest, (v) => { E2.dest = v; });
      knob(r, { label: 'MENGE', min: -1, max: 1, def: 0, get: () => E2.amt, set: (v) => { E2.amt = v; }, fmt: (v) => (v > 0 ? '+' : '') + pct(v) });
    }
    bindEnv(cv, key, ks);
  }
  function envGeom(E2, w, h) {
    const pad = 12, total = 4.2, sc = (w - pad * 2) / total;
    const a = Math.min(1.2, S.tA(E2.a)), d = Math.min(1.6, S.tD(E2.d)), r = Math.min(1.2, S.tD(E2.r));
    const x0 = pad, x1 = x0 + a * sc, x2 = x1 + d * sc, x4 = w - pad, x3 = Math.max(x2 + 24, x4 - r * sc);
    return { x0, x1, x2, x3, x4: x3 + r * sc, yT: pad, yB: h - pad, yS: h - pad - (h - pad * 2) * E2.s, sc };
  }
  function drawEnvs() {
    $$('canvas.envc').forEach((c) => {
      const E2 = ST.patch.env[c.dataset.env];
      const r = c.getBoundingClientRect(), d = window.devicePixelRatio || 1;
      if (!r.width) return;
      c.width = Math.round(r.width * d); c.height = Math.round(r.height * d);
      const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
      const w = r.width, h = r.height, G = envGeom(E2, w, h);
      g.clearRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.05)';
      for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo((i * w) / 8, 0); g.lineTo((i * w) / 8, h); g.stroke(); }
      const sh = S.envShape, c0 = E2.curve || 0;
      const ca = sh.curveA(0, 1, c0), cd = sh.curveD(1, E2.s, c0), cr = sh.curveD(E2.s, 0, c0);
      const Y = (v) => G.yB - (G.yB - G.yT) * v;
      g.beginPath(); g.moveTo(G.x0, G.yB);
      ca.forEach((v, i) => g.lineTo(G.x0 + ((G.x1 - G.x0) * i) / (ca.length - 1), Y(v)));
      cd.forEach((v, i) => g.lineTo(G.x1 + ((G.x2 - G.x1) * i) / (cd.length - 1), Y(v)));
      g.lineTo(G.x3, Y(E2.s));
      cr.forEach((v, i) => g.lineTo(G.x3 + ((G.x4 - G.x3) * i) / (cr.length - 1), Y(v)));
      const col = c.dataset.env === 'amp' ? '#d6a85a' : c.dataset.env === 'flt' ? '#7fa3bf' : '#9a84c4';
      const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, col + '66'); grd.addColorStop(1, col + '00');
      g.lineTo(G.x4, G.yB); g.closePath(); g.fillStyle = grd; g.fill();
      g.strokeStyle = col; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke();
      [[G.x1, G.yT, 'A'], [G.x2, G.yS, 'D/S'], [G.x4, G.yB, 'R']].forEach(([x, y, l]) => {
        g.fillStyle = '#ece8df'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill();
        g.fillStyle = '#8f8c85'; g.font = '10px IBM Plex Mono, monospace'; g.fillText(l, Math.min(w - 28, x + 8), Math.max(12, y - 6));
      });
    });
  }
  function bindEnv(c, key, ks) {
    let grab = null;
    const invA = (t) => Math.sqrt(clamp((t - 0.001) / 6, 0, 1)), invD = (t) => Math.sqrt(clamp((t - 0.004) / 8, 0, 1));
    c.addEventListener('pointerdown', (e) => {
      e.preventDefault(); c.setPointerCapture(e.pointerId);
      const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, G = envGeom(ST.patch.env[key], r.width, r.height);
      const pts = [['a', G.x1, G.yT], ['ds', G.x2, G.yS], ['r', G.x4, G.yB]];
      let bd = 1e9; pts.forEach(([k, px, py]) => { const d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; grab = k; } });
    });
    c.addEventListener('pointermove', (e) => {
      if (!grab) return;
      const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, E2 = ST.patch.env[key], G = envGeom(E2, r.width, r.height);
      if (grab === 'a') E2.a = invA(Math.max(0, (x - G.x0) / G.sc));
      if (grab === 'ds') { E2.d = invD(Math.max(0.004, (x - G.x1) / G.sc)); E2.s = clamp((G.yB - y) / (G.yB - G.yT), 0, 1); }
      if (grab === 'r') E2.r = invD(Math.max(0.004, (x - G.x3) / G.sc));
      ks.forEach((k) => k.refresh()); changed();
    });
    const up = () => { grab = null; };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  }

  /* ---------- Sequencer (bis 8 Takte, Akkord-Steps) ---------- */
  const SQ = { playing: false, step: 0, next: 0, t0: 0, timer: null, queue: [], ph: -1, page: 0 };
  const pat = () => ST.patterns[ST.pat];
  const stepDur = () => 60 / ST.bpm / (pat().rate / 4);
  const chordName = (notes) => {
    const ns = notes.slice().sort((a, b) => a - b), r = ns[0];
    const pcs = ns.map((n) => ((n - r) % 12 + 12) % 12);
    return NN[((r % 12) + 12) % 12] + (pcs.includes(3) ? 'm' : '') + (pcs.includes(10) ? '7' : pcs.includes(11) ? 'maj7' : '');
  };
  const stepLabel = (s) => (!s.on ? '·' : s.chord && s.chord.length > 1 ? (s.label || chordName(s.chord)) : nName(s.note));
  function seqStart(at) {
    if (!E.ready) return;
    arpStop();
    SQ.playing = true; SQ.step = 0;
    SQ.t0 = at && at > E.now() ? at : E.now() + 0.08; SQ.next = SQ.t0; SQ.queue = [];
    clearInterval(SQ.timer); SQ.timer = setInterval(seqTick, 20); seqTick();
    $('#playBtn').classList.add('on');
  }
  function seqStop() {
    SQ.playing = false; clearInterval(SQ.timer); SQ.queue = []; SQ.ph = -1;
    $('#playBtn').classList.remove('on'); renderPlayhead();
    E.allOff();
  }
  function seqTick() {
    const ahead = E.now() + 0.12, P = pat();
    while (SQ.next < ahead) {
      const i = SQ.step % P.len, st = P.steps[i], d = stepDur();
      const t = SQ.next + (i % 2 === 1 ? P.swing * d * 0.5 : 0);
      if (st.on) {
        const nx = P.steps[(i + 1) % P.len];
        const slide = st.slide && nx.on;
        const dur = slide ? d * 1.05 : d * st.gate;
        const prev = P.steps[(i - 1 + P.len) % P.len];
        const vel = st.acc ? 1 : st.vel;
        if (st.chord && st.chord.length > 1) st.chord.forEach((n) => E.noteOn(n + ST.transpose, vel, t, dur));
        else E.noteOn(st.note + ST.transpose, vel, t, dur, { slide: prev.on && prev.slide });
      }
      SQ.queue.push({ t, i });
      SQ.step++;
      SQ.next = SQ.t0 + SQ.step * d;
    }
  }
  /* Vom Mischpult: genau einen Takt eines Patterns ab Zeit t spielen */
  const stepsPerBar = (rate) => ({ 8: 8, 16: 16, 24: 24, 32: 32 }[rate] || 16);
  function scheduleBar(t, barInPat, patIdx) {
    if (!E.ready) return;
    const P = ST.patterns[patIdx] || pat(), spb = stepsPerBar(P.rate), d = 240 / ST.bpm / spb;
    const bars = Math.max(1, Math.ceil(P.len / spb)), b = barInPat % bars;
    for (let k = 0; k < spb; k++) {
      const i = (b * spb + k) % P.len, st = P.steps[i], tt = t + k * d + (k % 2 === 1 ? P.swing * d * 0.5 : 0);
      if (st.on) {
        const nx = P.steps[(i + 1) % P.len], prev = P.steps[(i - 1 + P.len) % P.len];
        const dur = st.slide && nx.on ? d * 1.05 : d * st.gate, vel = st.acc ? 1 : st.vel;
        if (st.chord && st.chord.length > 1) st.chord.forEach((n) => E.noteOn(n + ST.transpose, vel, tt, dur));
        else E.noteOn(st.note + ST.transpose, vel, tt, dur, { slide: prev.on && prev.slide });
      }
      if (patIdx === ST.pat) SQ.queue.push({ t: tt, i });
    }
    if (!SQ.playing) { SQ.playing = true; $('#playBtn').classList.add('on'); }
  }
  const cellOf = (lane, i) => $(`#sgrid [data-lane=${lane}] .scell[data-i="${i}"]`);
  function renderSeq() {
    const P = pat();
    const pages = Math.ceil(P.len / 16);
    SQ.page = Math.min(SQ.page, pages - 1);
    const c = card('STEP-SEQUENCER', 'seqc');
    const top = row(c, 'top');
    seg(top, [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [k, 'ABCDEFGH'[k]]), () => ST.pat, (v) => { ST.pat = v; SQ.page = 0; save(); renderPage(); }, 'pats');
    const t2 = row(c, 'top');
    seg(t2, [[8, '½ T'], [16, '1 T'], [32, '2 T'], [64, '4 T'], [128, '8 T']], () => P.len, (v) => { P.len = v; save(); renderPage(); });
    seg(t2, [[8, '1/8'], [16, '1/16'], [24, '1/16T'], [32, '1/32']], () => P.rate, (v) => { P.rate = v; });
    const t3 = row(c, 'top');
    toggle(t3, 'STEP-REC', () => ST.stepRec, (v) => { ST.stepRec = v; });
    toggle(t3, 'KEY-TRANSPOSE', () => ST.keyTrans, (v) => { ST.keyTrans = v; });
    const mk = (label, fn) => { const b = document.createElement('button'); b.className = 'tgl'; b.textContent = label; b.addEventListener('click', () => { fn(); save(); renderPage(); }); t3.appendChild(b); };
    mk('🎲 RANDOM', () => {
      const scale = [0, 3, 5, 7, 10, 12, 15];
      for (let i = 0; i < P.len; i++) { const s = P.steps[i]; delete s.chord; delete s.label; s.on = Math.random() < 0.65; s.note = 36 + scale[Math.floor(Math.random() * scale.length)] + (Math.random() < 0.2 ? 12 : 0); s.vel = 0.6 + Math.random() * 0.4; s.gate = [0.25, 0.5, 0.5, 0.8][Math.floor(Math.random() * 4)]; s.slide = Math.random() < 0.15; s.acc = Math.random() < 0.2; }
    });
    mk('LEEREN', () => { P.steps.forEach((s) => { s.on = false; s.slide = false; s.acc = false; delete s.chord; delete s.label; }); });
    mk('◀', () => { const a = P.steps.slice(0, P.len); a.push(a.shift()); P.steps.splice(0, P.len, ...a); });
    mk('▶', () => { const a = P.steps.slice(0, P.len); a.unshift(a.pop()); P.steps.splice(0, P.len, ...a); });
    mk('🎼 MELODIEN', () => { ST.page = 'phrase'; });
    const r = row(c);
    knob(r, { label: 'SWING', max: 0.75, def: 0, get: () => P.swing, set: (v) => { P.swing = v; }, fmt: (v) => pct(v) + '%' });
    knob(r, { label: 'TRANSPOSE', min: -24, max: 24, step: 1, def: 0, get: () => ST.transpose, set: (v) => { ST.transpose = v; }, fmt: (v) => (v > 0 ? '+' : '') + v });
    if (pages > 1) {
      const pr = row(c, 'top');
      const lb = document.createElement('span'); lb.className = 'lbl mono'; lb.textContent = 'TAKT'; pr.appendChild(lb);
      seg(pr, Array.from({ length: pages }, (_, k) => [k, String(k + 1)]), () => SQ.page, (v) => { SQ.page = v; SQ.follow = false; renderPage(); });
      toggle(pr, 'FOLGEN', () => SQ.follow !== false, (v) => { SQ.follow = v; });
    }

    const grid = document.createElement('div'); grid.className = 'sgrid'; grid.id = 'sgrid';
    const from = SQ.page * 16, to = Math.min(P.len, from + 16);
    grid.style.setProperty('--n', to - from);
    const lane = (name, cls, build) => {
      const l = document.createElement('div'); l.className = 'slane ' + cls; l.dataset.lane = name;
      for (let i = from; i < to; i++) { const cell = document.createElement('div'); cell.className = 'scell'; cell.dataset.i = i; build(cell, P.steps[i], i); l.appendChild(cell); }
      grid.appendChild(l);
    };
    lane('on', 'on', (cell, s, i) => { cell.classList.toggle('act', s.on); cell.classList.toggle('beat', i % 4 === 0); cell.textContent = String(i + 1).padStart(2, '0'); });
    lane('note', 'note', (cell, s, i) => { cell.textContent = stepLabel(s); cell.classList.toggle('sel', i === ST.sel); cell.classList.toggle('chord', !!(s.chord && s.chord.length > 1)); });
    lane('vel', 'bar', (cell, s) => { const b = document.createElement('i'); b.style.height = (s.on ? s.vel * 100 : 0) + '%'; cell.appendChild(b); });
    lane('gate', 'bar gate', (cell, s) => { const b = document.createElement('i'); b.style.height = (s.on ? Math.min(1, s.gate) * 100 : 0) + '%'; cell.appendChild(b); });
    lane('acc', 'flag', (cell, s) => { cell.classList.toggle('act', s.acc); cell.textContent = 'ACC'; });
    lane('slide', 'flag', (cell, s) => { cell.classList.toggle('act', s.slide); cell.textContent = 'SLD'; });
    const labels = document.createElement('div'); labels.className = 'slabels mono'; labels.innerHTML = '<span>STEP</span><span>NOTE</span><span>VEL</span><span>GATE</span><span>ACCENT</span><span>SLIDE</span>';
    const wrap = document.createElement('div'); wrap.className = 'swrap'; wrap.append(labels, grid); c.appendChild(wrap);
    const hint = document.createElement('p'); hint.className = 'hint';
    hint.textContent = 'STEP an/aus tippen · NOTE antippen und Taste spielen (mit STEP-REC springt es weiter) · VEL/GATE ziehen · bei laufendem Sequencer transponiert das Keyboard (KEY-TRANSPOSE). Fertige Melodien & Akkorde: 🎼 MELODIEN.';
    c.appendChild(hint);
    bindSeqGrid(grid);
    renderPlayhead();
  }
  function bindSeqGrid(grid) {
    let drag = null;
    const cellAt = (x, y) => { const el = document.elementFromPoint(x, y); return el && el.closest ? el.closest('.scell') : null; };
    const barSet = (cell, laneName, e) => {
      const r = cell.getBoundingClientRect(), v = clamp(1 - (e.clientY - r.top) / r.height, 0.05, 1);
      const s = pat().steps[+cell.dataset.i]; if (!s.on) return;
      if (laneName === 'vel') s.vel = v; else s.gate = v;
      cell.firstChild.style.height = v * 100 + '%';
    };
    grid.addEventListener('pointerdown', (e) => {
      const cell = e.target.closest('.scell'); if (!cell) return;
      e.preventDefault(); grid.setPointerCapture(e.pointerId);
      const laneName = cell.parentElement.dataset.lane, i = +cell.dataset.i, s = pat().steps[i];
      if (laneName === 'on') { s.on = !s.on; drag = { lane: 'on', val: s.on }; cell.classList.toggle('act', s.on); refreshNoteCell(i); if (s.on && !SQ.playing) auditionStep(s); }
      else if (laneName === 'note') { ST.sel = i; $$('[data-lane=note] .scell', grid).forEach((x) => x.classList.toggle('sel', +x.dataset.i === i)); if (s.on && !SQ.playing) auditionStep(s); }
      else if (laneName === 'vel' || laneName === 'gate') { drag = { lane: laneName }; barSet(cell, laneName, e); }
      else if (laneName === 'acc') { s.acc = !s.acc; cell.classList.toggle('act', s.acc); }
      else if (laneName === 'slide') { s.slide = !s.slide; cell.classList.toggle('act', s.slide); }
      save();
    });
    grid.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const cell = cellAt(e.clientX, e.clientY); if (!cell || cell.parentElement.dataset.lane !== drag.lane) return;
      if (drag.lane === 'on') { const s = pat().steps[+cell.dataset.i]; if (s.on !== drag.val) { s.on = drag.val; cell.classList.toggle('act', s.on); refreshNoteCell(+cell.dataset.i); } }
      else barSet(cell, drag.lane, e);
    });
    const up = () => { if (drag) { drag = null; save(); renderBars(); } };
    grid.addEventListener('pointerup', up); grid.addEventListener('pointercancel', up);
  }
  function auditionStep(s) { if (s.chord && s.chord.length > 1) s.chord.forEach((n) => E.noteOn(n, s.vel, E.now(), 0.3)); else E.noteOn(s.note, s.vel, E.now(), 0.18); }
  function refreshNoteCell(i) { const c = cellOf('note', i); const s = pat().steps[i]; if (c) c.textContent = stepLabel(s); renderBars(); }
  function renderBars() {
    ['vel', 'gate'].forEach((ln) => $$(`#sgrid [data-lane=${ln}] .scell`).forEach((c) => { const s = pat().steps[+c.dataset.i]; if (c.firstChild) c.firstChild.style.height = (s.on ? Math.min(1, ln === 'vel' ? s.vel : s.gate) * 100 : 0) + '%'; }));
  }
  function renderPlayhead() {
    if (SQ.playing && ST.page === 'seq' && SQ.follow !== false && SQ.ph >= 0) {
      const pg = Math.floor(SQ.ph / 16);
      if (pg !== SQ.page && pg < Math.ceil(pat().len / 16)) { SQ.page = pg; renderPage(); return; }
    }
    $$('#sgrid [data-lane=on] .scell').forEach((c) => c.classList.toggle('ph', SQ.playing && +c.dataset.i === SQ.ph));
  }

  /* ---------- Arpeggiator ---------- */
  const AR = { held: [], order: [], timer: null, next: 0, idx: 0, dir: 1 };
  function arpSeq() {
    const A = ST.arp, base = A.mode === 'order' ? AR.order.slice() : AR.held.slice().sort((a, b) => a - b);
    let seqn = [];
    for (let o = 0; o < A.oct; o++) base.forEach((n) => seqn.push(n + o * 12));
    if (A.mode === 'down') seqn.reverse();
    if (A.mode === 'updown' && seqn.length > 2) seqn = seqn.concat(seqn.slice(1, -1).reverse());
    return seqn;
  }
  function arpTick() {
    const ahead = E.now() + 0.1, d = 60 / ST.bpm / (ST.arp.rate / 4);
    while (AR.next < ahead) {
      const sq = arpSeq();
      if (!sq.length) { arpStop(); return; }
      const n = ST.arp.mode === 'random' ? sq[Math.floor(Math.random() * sq.length)] : sq[AR.idx % sq.length];
      E.noteOn(n, 0.85, AR.next, d * ST.arp.gate);
      AR.idx++; AR.next += d;
    }
  }
  function arpStart() { if (AR.timer || SQ.playing) return; AR.idx = 0; AR.next = E.now() + 0.02; AR.timer = setInterval(arpTick, 20); arpTick(); }
  function arpStop() { clearInterval(AR.timer); AR.timer = null; }

  /* ---------- Spielen (Keyboard, Tastatur, MIDI, Link) ---------- */
  const live = new Map();
  function press(note, vel, src) {
    if (!E.ready) return;
    if (SQ.playing && ST.keyTrans && ST.page !== 'seq') { ST.transpose = note - 48; toast('Transpose ' + (ST.transpose > 0 ? '+' : '') + ST.transpose); return; }
    if (ST.page === 'seq') {
      const s = pat().steps[ST.sel]; s.note = note; s.on = true; delete s.chord; delete s.label;
      refreshNoteCell(ST.sel); const oc = cellOf('on', ST.sel); if (oc) oc.classList.add('act');
      if (ST.stepRec) {
        ST.sel = (ST.sel + 1) % pat().len;
        if (Math.floor(ST.sel / 16) !== SQ.page) { SQ.page = Math.floor(ST.sel / 16); renderPage(); }
        else $$('#sgrid [data-lane=note] .scell').forEach((x) => x.classList.toggle('sel', +x.dataset.i === ST.sel));
      }
      save();
    }
    if (ST.arp.on) {
      if (ST.hold && AR.held.length && !live.size) { AR.held = []; AR.order = []; }
      if (!AR.held.includes(note)) { AR.held.push(note); AR.order.push(note); }
      live.set(src, { arp: note }); arpStart(); return;
    }
    const v = E.noteOn(note, vel, E.now() + 0.003, null);
    live.set(src, { v, note });
  }
  function releaseKey(src) {
    const o = live.get(src); if (!o) return; live.delete(src);
    if (o.arp != null) {
      if (!ST.hold) { AR.held = AR.held.filter((n) => n !== o.arp); AR.order = AR.order.filter((n) => n !== o.arp); }
      return;
    }
    if (ST.hold) { holdVoices.push(o.v); return; }
    E.noteOff(o.v, E.now());
  }
  const holdVoices = [];

  function buildKbd() {
    const k = $('#kbd'); k.innerHTML = '';
    const w = k.getBoundingClientRect().width || window.innerWidth;
    const whites = w < 420 ? 10 : w < 800 ? 15 : 22;
    let m = ST.oct, cnt = 0;
    const keys = [];
    while (cnt < whites) { keys.push(m); if (!isBlack(m)) cnt++; m++; }
    if (isBlack(m)) keys.push(m);
    const wk = keys.filter((x) => !isBlack(x)).length;
    let wi = 0;
    keys.forEach((n) => {
      const b = document.createElement('button');
      const black = isBlack(n);
      b.className = 'key' + (black ? ' blk' : '');
      if (!black) { b.style.left = (wi / wk) * 100 + '%'; b.style.width = (1 / wk) * 100 + '%'; wi++; } else { b.style.left = ((wi - 0.32) / wk) * 100 + '%'; b.style.width = (0.64 / wk) * 100 + '%'; }
      if (n % 12 === 0) b.textContent = nName(n);
      b.dataset.n = n;
      k.appendChild(b);
    });
    const ids = new Map();
    k.onpointerdown = (e) => {
      const b = e.target.closest('.key'); if (!b) return;
      e.preventDefault(); k.setPointerCapture(e.pointerId);
      const n = +b.dataset.n; ids.set(e.pointerId, n); b.classList.add('dn');
      press(n, 0.85, 'p' + e.pointerId);
    };
    k.onpointermove = (e) => {
      if (!ids.has(e.pointerId)) return;
      const el = document.elementFromPoint(e.clientX, e.clientY); const b = el && el.closest && el.closest('.key');
      if (!b || +b.dataset.n === ids.get(e.pointerId)) return;
      $$(`.key[data-n="${ids.get(e.pointerId)}"]`, k).forEach((x) => x.classList.remove('dn'));
      releaseKey('p' + e.pointerId);
      const n = +b.dataset.n; ids.set(e.pointerId, n); b.classList.add('dn'); press(n, 0.85, 'p' + e.pointerId);
    };
    const up = (e) => { if (!ids.has(e.pointerId)) return; $$(`.key[data-n="${ids.get(e.pointerId)}"]`, k).forEach((x) => x.classList.remove('dn')); ids.delete(e.pointerId); releaseKey('p' + e.pointerId); };
    k.onpointerup = up; k.onpointercancel = up;
  }
  const KEYMAP = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, z: 8, y: 8, h: 9, u: 10, j: 11, k: 12, o: 13, l: 14, p: 15, 'ö': 16 };
  function bindKeys() {
    window.addEventListener('keydown', (e) => {
      if (e.target.closest && e.target.closest('input,select,textarea')) return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === ' ') { e.preventDefault(); SQ.playing ? seqStop() : seqStart(); return; }
      if (k === 'x') { setOct(-12); return; } if (k === 'c') { setOct(12); return; }
      if (k in KEYMAP) { e.preventDefault(); press(ST.oct + KEYMAP[k], 0.85, 'k' + k); }
    });
    window.addEventListener('keyup', (e) => { releaseKey('k' + e.key.toLowerCase()); });
  }
  function bindMidi() {
    if (!navigator.requestMIDIAccess) return;
    navigator.requestMIDIAccess().then((acc) => {
      const hook = (inp) => { inp.onmidimessage = (ev) => {
        const [st, n, v] = ev.data, cmd = st & 0xf0;
        if (cmd === 0x90 && v > 0) press(n, v / 127, 'm' + n);
        else if (cmd === 0x80 || (cmd === 0x90 && v === 0)) releaseKey('m' + n);
      }; };
      acc.inputs.forEach(hook); acc.onstatechange = () => acc.inputs.forEach(hook);
    }).catch(() => {});
  }
  function setOct(d) { ST.oct = clamp(ST.oct + d, 12, 96); buildKbd(); renderHead(); save(); }
  function setBpm(b) { ST.bpm = clamp(Math.round(b), 30, 300); E.setBpm(ST.bpm); if (SQ.playing) SQ.t0 = SQ.next - SQ.step * stepDur(); renderHead(); save(); }

  /* ---------- Presets ---------- */
  function loadPreset(i, userP) {
    const src = userP || S.PRESETS[i];
    ST.patch = S.mergePatch(JSON.parse(JSON.stringify(src)));
    if (!userP) ST.presetIdx = i;
    if (src.seq) {
      const P = pat(); P.len = src.seq.len; P.rate = src.seq.rate || 16;
      src.seq.steps.forEach((s, k) => { P.steps[k] = Object.assign({}, s); });
    }
    if (src.arp) Object.assign(ST.arp, src.arp);
    E.allOff(); E.apply(ST.patch);
    renderHead(); renderPage(); save();
    if (E.ready && !SQ.playing) E.noteOn(ST.oct + 12, 0.85, E.now() + 0.02, 0.35);
  }
  function renderPresets(cat) {
    const cats = $('#presetCats'); cats.innerHTML = '';
    const all = ['Alle'].concat(S.CATEGORIES, ['Meine']);
    all.forEach((c) => { const b = document.createElement('button'); b.textContent = c; b.className = c === cat ? 'on' : ''; b.addEventListener('click', () => renderPresets(c)); cats.appendChild(b); });
    const list = $('#presetList'); list.innerHTML = '';
    const items = cat === 'Meine' ? userPresets().map((p, k) => ({ p, user: k })) : S.PRESETS.map((p, k) => ({ p, idx: k })).filter((x) => cat === 'Alle' || x.p.cat === cat);
    if (!items.length) { const e = document.createElement('div'); e.className = 'peer none'; e.textContent = 'Noch keine eigenen Sounds. Tippe oben auf SPEICHERN.'; list.appendChild(e); }
    items.forEach((it) => {
      const b = document.createElement('button'); b.className = 'pitem' + (it.idx === ST.presetIdx && ST.patch.name === it.p.name ? ' on' : '');
      const n = document.createElement('b'); n.textContent = it.p.name;
      const s = document.createElement('span'); s.className = 'mono'; s.textContent = (it.p.cat || 'Eigener') + (it.p.seq ? ' · SEQ' : '') + (it.p.arp ? ' · ARP' : '');
      b.append(n, s);
      b.addEventListener('click', () => { if (it.user != null) loadPreset(null, it.p); else loadPreset(it.idx); $$('.pitem', list).forEach((x) => x.classList.toggle('on', x === b)); });
      list.appendChild(b);
    });
    $('#presetSheet').dataset.cat = cat;
  }

  /* ---------- Display ---------- */
  let buf = null;
  function frame() {
    const c = $('#scope'), r = c.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    if (c.width !== Math.round(r.width * d)) { c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); }
    const g = c.getContext('2d'), w = c.width, h = c.height;
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    if (E.ready) {
      if (!buf) buf = new Float32Array(E.analyser.fftSize);
      E.analyser.getFloatTimeDomainData(buf);
      let s0 = 0; for (let i = 1; i < buf.length / 2; i++) if (buf[i - 1] < 0 && buf[i] >= 0) { s0 = i; break; }
      g.strokeStyle = '#d6a85a'; g.lineWidth = 2 * d; g.beginPath();
      const n = Math.min(buf.length - s0, 900);
      for (let i = 0; i < n; i++) { const x = (i / n) * w, y = h / 2 - buf[s0 + i] * h * 0.42; i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
      $('#dispInfo').textContent = `${E.voices.filter((v) => !v.dead).length} STIMMEN${SQ.playing ? ' · SEQ ' + 'ABCDEFGH'[ST.pat] : ''}${AR.timer ? ' · ARP' : ''}`;
      // Playhead
      let cur = null; while (SQ.queue.length && SQ.queue[0].t <= E.now()) cur = SQ.queue.shift();
      if (cur) { SQ.ph = cur.i; renderPlayhead(); }
    }
    requestAnimationFrame(frame);
  }

  function renderMuteFix() { const b = $('#muteFix'); b.textContent = E.mediaRoute ? '🔊' : '🔕'; b.classList.toggle('on', !!E.mediaRoute); }

  /* ---------- Start ---------- */
  function init() {
    load();
    if (EMBED) document.body.classList.add('embed');
    renderHead(); renderPage(); buildKbd(); bindKeys(); bindMidi();
    knob($('#masterKnob'), { label: 'VOL', def: 0.8, get: () => ST.patch.master, set: (v) => { ST.patch.master = v; } });
    $$('#tabs button').forEach((b) => b.addEventListener('click', () => { ST.page = b.dataset.p; renderPage(); }));
    $('#pPrev').addEventListener('click', () => loadPreset((ST.presetIdx - 1 + S.PRESETS.length) % S.PRESETS.length));
    $('#pNext').addEventListener('click', () => loadPreset((ST.presetIdx + 1) % S.PRESETS.length));
    $('#presetsBtn').addEventListener('click', () => { $('#presetSheet').hidden = false; renderPresets($('#presetSheet').dataset.cat || 'Alle'); });
    $$('[data-close]').forEach((b) => b.addEventListener('click', () => { b.closest('.sheet').hidden = true; }));
    $('#presetSheet').addEventListener('pointerdown', (e) => { if (e.target.id === 'presetSheet') e.target.hidden = true; });
    $('#saveBtn').addEventListener('click', () => {
      const name = prompt('Name für deinen Sound:', ST.patch.name + ' (mein)'); if (!name) return;
      const p = JSON.parse(JSON.stringify(ST.patch)); p.name = name.slice(0, 40); p.cat = 'Eigener';
      p.seq = { len: pat().len, rate: pat().rate, steps: pat().steps.slice(0, pat().len) };
      const l = userPresets(); l.unshift(p); setUserPresets(l.slice(0, 200)); ST.patch.name = p.name; renderHead(); save(); toast('Gespeichert unter „Meine“');
    });
    $('#randBtn').addEventListener('click', () => {
      const r = Math.random, pick = (a) => a[Math.floor(r() * a.length)];
      const base = S.PRESETS[Math.floor(r() * S.PRESETS.length)];
      const p = S.mergePatch(JSON.parse(JSON.stringify(base)));
      p.osc.forEach((O) => { if (r() < 0.5) O.wave = pick(['saw', 'square', 'pulse', 'tri', 'sine']); O.fine = Math.round((r() - 0.5) * 20); });
      p.flt.cut = 0.2 + r() * 0.6; p.flt.res = r() * 0.7; p.flt.env = r() * 0.8;
      p.env.amp.curve = r(); p.env.flt.curve = r(); p.lfo[0].depth = r() < 0.4 ? r() * 0.5 : 0;
      p.name = 'Zufall ' + Math.floor(r() * 900 + 100); delete p.seq;
      ST.patch = p; E.allOff(); changed(); renderPage();
      if (E.ready) E.noteOn(ST.oct + 12, 0.85, E.now() + 0.02, 0.4);
    });
    $('#exportBtn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify({ patch: ST.patch, pattern: pat() }, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'bb1-' + (ST.patch.name || 'sound').replace(/\W+/g, '-') + '.json'; a.click();
    });
    $('#importFile').addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { const d = JSON.parse(await f.text()); loadPreset(null, Object.assign(d.patch || d, d.pattern ? { seq: d.pattern } : {})); toast('Importiert'); } catch (er) { toast('Datei ungültig'); }
      e.target.value = '';
    });
    $('#playBtn').addEventListener('click', () => { if (RACK.hosted) RACK.host.toggle(); else (SQ.playing ? seqStop() : seqStart()); });
    $('#bpmDown').addEventListener('click', () => (RACK.hosted ? RACK.host.setBpm(ST.bpm - 1) : setBpm(ST.bpm - 1)));
    $('#bpmUp').addEventListener('click', () => (RACK.hosted ? RACK.host.setBpm(ST.bpm + 1) : setBpm(ST.bpm + 1)));
    $('#octDown').addEventListener('click', () => setOct(-12));
    $('#octUp').addEventListener('click', () => setOct(12));
    $('#holdBtn').addEventListener('click', () => {
      ST.hold = !ST.hold; renderHead();
      if (!ST.hold) { holdVoices.splice(0).forEach((v) => E.noteOff(v, E.now())); if (!live.size) { AR.held = []; AR.order = []; } }
    });
    window.addEventListener('resize', () => { buildKbd(); drawEnvs(); });
    $('#startBtn').addEventListener('click', () => {
      E.unlock(); E.init(); E.setBpm(ST.bpm); E.apply(ST.patch);
      let mr = null; try { mr = localStorage.getItem('bb1-mediaroute'); } catch (e) { /* */ }
      if (mr === '1') E.setMediaRoute(true);
      renderMuteFix();
      $('#start').hidden = true;
      E.noteOn(ST.oct + 12, 0.8, E.now() + 0.03, 0.25);
      setTimeout(() => { if (E.ctx.state !== 'running') toast('Ton blockiert – tippe einmal irgendwo hin', 4000); }, 700);
    });
    $('#muteFix').addEventListener('click', () => {
      if (!E.ready) return;
      E.setMediaRoute(!E.mediaRoute);
      try { localStorage.setItem('bb1-mediaroute', E.mediaRoute ? '1' : '0'); } catch (e) { /* */ }
      renderMuteFix();
      toast(E.mediaRoute ? 'Stumm-Umgehung AN – Ton läuft trotz Stummschalter' : 'Normale Audio-Ausgabe', 3000);
      E.noteOn(ST.oct + 12, 0.8, E.now() + 0.05, 0.3);
    });
    document.addEventListener('pointerdown', () => { if (E.ctx && E.ctx.state !== 'running') E.unlock(); }, true);
    if (RACK.hosted) {
      // Im Mischpult: Audio vom Pult, Start/Stop/Tempo vom Pult
      document.body.classList.add('hosted');
      E.unlock(); E.init(); E.setBpm(RACK.host.bpm || ST.bpm); ST.bpm = RACK.host.bpm || ST.bpm; E.apply(ST.patch);
      $('#start').hidden = true; $('#muteFix').hidden = true;
      RACK.host.register(RACK.ch, {
        name: 'BB-1 Synth', kind: 'synth', win: window,
        title: () => ST.patch.name,
        start: (t) => { if (pat().steps.slice(0, pat().len).some((x) => x.on)) seqStart(t); },
        scheduleBar: (t, b, p) => scheduleBar(t, b, p),
        patterns: () => ST.patterns.map((P, k) => ({ k, name: 'ABCDEFGH'[k], bars: Math.max(1, Math.ceil(P.len / stepsPerBar(P.rate))), used: P.steps.slice(0, P.len).some((x) => x.on), title: ST.patch.name })),
        stop: () => seqStop(),
        setBpm: (b) => setBpm(b),
        panic: () => E.allOff(),
        // vom Mischpult: Sound + Phrase einrichten
        setup: (o) => {
          const i = S.PRESETS.findIndex((p) => p.name === o.preset); if (i >= 0) loadPreset(i);
          if (o.phrase) {
            const PH = S.Phrases, c = PH.CATS.find((x) => x.id === o.phrase.cat);
            const item = Math.max(0, c.items.findIndex((x) => x.name === o.phrase.item));
            const prog = Math.max(0, PH.PROGS.findIndex((x) => x.name === o.phrase.prog));
            const res = PH.generate(o.phrase.cat, item, prog, o.phrase.key || 9, o.phrase.bars || 4, o.phrase.oct || 0);
            const P = pat(); P.len = res.len; P.rate = 16; P.steps = PH.applyTies(res.steps);
          }
          renderHead(); renderPage(); save();
        },
      });
      renderHead();
    }
    requestAnimationFrame(frame);
  }
  window.BB1 = { E, ST, loadPreset, seqStart, seqStop, press, releaseKey, SQ };
  document.addEventListener('DOMContentLoaded', init);
})();
