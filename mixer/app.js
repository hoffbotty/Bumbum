'use strict';
/* BB-M Mischpult – 8 Kanäle mit eingesteckten Instrumenten (BB-D Drums, BB-1 Synth),
   EQ, Pan, Hall/Delay-Sends, Mute/Solo, Master, gemeinsamer Transport, Aufnahme (Master + Stems) */
(function () {
  const $ = (q, r) => (r || document).querySelector(q);
  const $$ = (q, r) => Array.from((r || document).querySelectorAll(q));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const NCH = 8;
  const INSTR = {
    drums: { name: 'BB-D Drums', url: 'drums.html', col: '#d6a85a', desc: 'Drum-Synth · 12 Spuren · Kits & Rhythmen · Samples' },
    synth: { name: 'BB-1 Synth', url: 'synth.html', col: '#7fa3bf', desc: 'Synthesizer · 44 Instrumente · Melodien & Akkorde · Sequencer' },
  };
  const DEF_CH = () => ({ type: null, fader: 0.8, pan: 0, lo: 0, mid: 0, hi: 0, a: 0, b: 0, mute: false, solo: false, arm: false });
  const S = { name: 'SESSION', bpm: 126, master: 0.85, revSize: 0.5, dlyDiv: 2, ch: Array.from({ length: NCH }, DEF_CH), active: null };
  let ctx = null, playing = false, recording = false;
  const CH = []; // Laufzeit: Audioknoten, Frame, API je Kanal

  /* ---------- Speicher ---------- */
  function save() { clearTimeout(save.t); save.t = setTimeout(() => { try { localStorage.setItem('bbm-session', JSON.stringify(S)); } catch (e) { /* */ } }, 300); }
  function load() { try { const d = JSON.parse(localStorage.getItem('bbm-session') || 'null'); if (d) { Object.assign(S, d); S.ch = (d.ch || []).concat(Array.from({ length: NCH }, DEF_CH)).slice(0, NCH).map((c) => Object.assign(DEF_CH(), c)); } } catch (e) { /* */ } }
  function toast(msg, ms) { let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); } t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, ms || 2000); }

  /* ---------- Audio-Graph ---------- */
  function makeIR(sec) { const len = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, len, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5); } return b; }
  const M = {};
  function buildAudio() {
    const g = () => ctx.createGain();
    M.bus = g(); M.revIn = g(); M.rev = ctx.createConvolver(); M.revRet = g(); M.dlyIn = g(); M.dl = ctx.createDelay(3); M.dfb = g(); M.dlp = ctx.createBiquadFilter(); M.dlyRet = g();
    M.revIn.connect(M.rev); M.rev.connect(M.revRet); M.revRet.connect(M.bus);
    M.dlp.type = 'lowpass'; M.dlp.frequency.value = 5000; M.dlyIn.connect(M.dl); M.dl.connect(M.dlp); M.dlp.connect(M.dfb); M.dfb.connect(M.dl); M.dlp.connect(M.dlyRet); M.dlyRet.connect(M.bus);
    M.fader = g(); M.limiter = ctx.createDynamicsCompressor(); M.limiter.threshold.value = -1.5; M.limiter.ratio.value = 20; M.limiter.attack.value = 0.002; M.limiter.release.value = 0.1;
    M.an = ctx.createAnalyser(); M.an.fftSize = 1024;
    M.bus.connect(M.fader); M.fader.connect(M.limiter); M.limiter.connect(M.an); M.an.connect(ctx.destination);
    M.rec = ctx.createMediaStreamDestination(); M.limiter.connect(M.rec);
    for (let i = 0; i < NCH; i++) {
      const n = { in: g(), lo: ctx.createBiquadFilter(), mid: ctx.createBiquadFilter(), hi: ctx.createBiquadFilter(), pan: ctx.createStereoPanner(), fader: g(), mute: g(), an: ctx.createAnalyser(), sa: g(), sb: g() };
      n.lo.type = 'lowshelf'; n.lo.frequency.value = 120; n.mid.type = 'peaking'; n.mid.frequency.value = 1000; n.mid.Q.value = 0.8; n.hi.type = 'highshelf'; n.hi.frequency.value = 7000;
      n.an.fftSize = 512;
      n.in.connect(n.lo); n.lo.connect(n.mid); n.mid.connect(n.hi); n.hi.connect(n.pan); n.pan.connect(n.fader); n.fader.connect(n.mute);
      n.mute.connect(n.an); n.mute.connect(M.bus); n.mute.connect(n.sa); n.sa.connect(M.revIn); n.mute.connect(n.sb); n.sb.connect(M.dlyIn);
      CH[i] = { n, frame: null, api: null };
    }
    applyAll();
  }
  function applyCh(i) {
    if (!ctx) return;
    const c = S.ch[i], n = CH[i].n, t = ctx.currentTime, set = (p, v) => p.setTargetAtTime(v, t, 0.015);
    const anySolo = S.ch.some((x) => x.solo && x.type);
    set(n.lo.gain, c.lo * 12); set(n.mid.gain, c.mid * 12); set(n.hi.gain, c.hi * 12); set(n.pan.pan, c.pan);
    set(n.fader.gain, c.fader * c.fader * 1.4);
    set(n.mute.gain, c.mute || (anySolo && !c.solo) ? 0 : 1);
    set(n.sa.gain, c.a); set(n.sb.gain, c.b);
  }
  function applyMaster() {
    if (!ctx) return;
    const t = ctx.currentTime;
    M.fader.gain.setTargetAtTime(S.master * S.master * 1.2, t, 0.015);
    if (M._rs !== S.revSize) { M._rs = S.revSize; M.rev.buffer = makeIR(0.8 + S.revSize * 4.5); }
    const divs = [0.25, 0.5, 0.75, 1, 1.5];
    M.dl.delayTime.setTargetAtTime(Math.min(2.9, (60 / S.bpm) * divs[S.dlyDiv]), t, 0.03); M.dfb.gain.setTargetAtTime(0.4, t, 0.03);
  }
  function applyAll() { for (let i = 0; i < NCH; i++) applyCh(i); applyMaster(); }

  /* ---------- Host-Schnittstelle für eingesteckte Instrumente ---------- */
  window.BBRACK_HOST = {
    get ctx() { return ctx; },
    get bpm() { return S.bpm; },
    get playing() { return playing; },
    input(ch) { return CH[ch - 1].n.in; },
    register(ch, api) { CH[ch - 1].api = api; renderStrips(); renderTabs(); },
    toggle() { playing ? stop() : play(); },
    play() { if (!playing) play(); },
    setBpm(b) { setBpm(b); },
  };

  /* ---------- Transport ---------- */
  function play() {
    if (!ctx) return;
    if (ctx.state !== 'running') ctx.resume();
    const t0 = ctx.currentTime + 0.15;
    CH.forEach((c) => { if (c.api) { try { c.api.start(t0); } catch (e) { console.error(e); } } });
    playing = true; renderHead();
  }
  function stop() {
    CH.forEach((c) => { if (c.api) { try { c.api.stop(); } catch (e) { console.error(e); } } });
    playing = false; renderHead();
    if (recording) stopRec();
  }
  function setBpm(b) {
    S.bpm = clamp(Math.round(b), 40, 300);
    CH.forEach((c) => { if (c.api) { try { c.api.setBpm(S.bpm); } catch (e) { /* */ } } });
    applyMaster(); renderHead(); save();
  }

  /* ---------- Aufnahme ---------- */
  const takes = [];
  let recs = [], recStart = 0;
  function encodeWAV(buf) {
    const nc = buf.numberOfChannels, n = buf.length, sr = buf.sampleRate, ab = new ArrayBuffer(44 + n * nc * 2), v = new DataView(ab);
    const ws = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    ws(0, 'RIFF'); v.setUint32(4, 36 + n * nc * 2, true); ws(8, 'WAVE'); ws(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nc, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * nc * 2, true); v.setUint16(32, nc * 2, true); v.setUint16(34, 16, true); ws(36, 'data'); v.setUint32(40, n * nc * 2, true);
    const chs = Array.from({ length: nc }, (_, c) => buf.getChannelData(c)); let o = 44;
    for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) { const s = clamp(chs[c][i], -1, 1); v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2; }
    return new Blob([ab], { type: 'audio/wav' });
  }
  function startRec() {
    if (!window.MediaRecorder) { toast('Aufnahme wird von diesem Browser nicht unterstützt'); return; }
    recs = [];
    const mk = (stream, label) => { const r = new MediaRecorder(stream); const chunks = []; r.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); }; r.start(); recs.push({ r, chunks, label }); };
    mk(M.rec.stream, 'Master');
    S.ch.forEach((c, i) => {
      if (!c.arm || !c.type) return;
      if (!CH[i].stem) { CH[i].stem = ctx.createMediaStreamDestination(); CH[i].n.mute.connect(CH[i].stem); }
      mk(CH[i].stem.stream, `K${i + 1} ${INSTR[c.type].name}`);
    });
    recording = true; recStart = performance.now();
    if (!playing) play();
    renderHead();
  }
  async function stopRec() {
    recording = false; renderHead();
    const list = recs; recs = [];
    const dur = (performance.now() - recStart) / 1000;
    const files = await Promise.all(list.map((x) => new Promise((res) => {
      x.r.onstop = async () => {
        const blob = new Blob(x.chunks, { type: x.r.mimeType || 'audio/webm' });
        try { const buf = await ctx.decodeAudioData(await blob.arrayBuffer()); res({ label: x.label, blob: encodeWAV(buf), ext: 'wav' }); }
        catch (e) { res({ label: x.label, blob, ext: (blob.type.split('/')[1] || 'webm').split(';')[0] }); }
      };
      try { x.r.stop(); } catch (e) { res(null); }
    })));
    const take = { n: takes.length + 1, name: `${S.name} – Take ${takes.length + 1}`, dur, files: files.filter(Boolean).map((f) => Object.assign(f, { url: URL.createObjectURL(f.blob) })) };
    takes.unshift(take); renderHead(); renderTakes();
    toast(`Take ${take.n} gespeichert (${dur.toFixed(1)} s) – unter TAKES herunterladen`, 3500);
  }
  function renderTakes() {
    const box = $('#takeList'); box.innerHTML = '';
    if (!takes.length) { const e = document.createElement('div'); e.className = 'peer none'; e.textContent = 'Noch keine Aufnahme. Drücke ● REC – der Transport startet automatisch.'; box.appendChild(e); return; }
    takes.forEach((tk) => {
      const d = document.createElement('div'); d.className = 'take';
      const b = document.createElement('b'); b.textContent = `${tk.name} · ${tk.dur.toFixed(1)} s`; d.appendChild(b);
      const au = document.createElement('audio'); au.controls = true; au.src = tk.files[0].url; d.appendChild(au);
      const dl = document.createElement('div'); dl.className = 'dl';
      tk.files.forEach((f) => { const a = document.createElement('a'); a.href = f.url; a.download = `${tk.name} – ${f.label}.${f.ext}`.replace(/[\\/:*?"<>|]/g, '-'); a.textContent = `⬇ ${f.label} (${f.ext.toUpperCase()})`; dl.appendChild(a); });
      d.appendChild(dl); box.appendChild(d);
    });
  }

  /* ---------- Instrumente ---------- */
  function plug(i, type, show) {
    unplug(i, true);
    S.ch[i].type = type; save();
    const f = document.createElement('iframe');
    f.src = `${INSTR[type].url}?ch=${i + 1}`; f.allow = 'autoplay; midi'; f.title = `${INSTR[type].name} – Kanal ${i + 1}`;
    $('#instFrames').appendChild(f);
    CH[i].frame = f; CH[i].api = null;
    if (show || S.active == null) S.active = i;
    renderStrips(); renderTabs(); renderHead();
  }
  function unplug(i, quiet) {
    const c = CH[i]; if (!c) return;
    if (c.api) { try { c.api.stop(); c.api.panic(); } catch (e) { /* */ } }
    if (c.frame) c.frame.remove();
    c.frame = null; c.api = null;
    if (!quiet) { S.ch[i].type = null; if (S.active === i) S.active = S.ch.findIndex((x) => x.type); if (S.active < 0) S.active = null; save(); renderStrips(); renderTabs(); renderHead(); }
  }
  function openPicker(i) {
    const sh = $('#pickSheet'); sh.hidden = false; $('#pickTitle').textContent = `KANAL ${i + 1} · INSTRUMENT`;
    const list = $('#pickList'); list.innerHTML = '';
    Object.entries(INSTR).forEach(([k, v]) => {
      const b = document.createElement('button'); b.className = 'pitem'; b.innerHTML = '<b></b><span class="mono"></span>';
      b.firstChild.textContent = v.name; b.lastChild.textContent = v.desc;
      b.addEventListener('click', () => { sh.hidden = true; plug(i, k, true); toast(`${v.name} in Kanal ${i + 1} eingesteckt`); });
      list.appendChild(b);
    });
    if (S.ch[i].type) {
      const b = document.createElement('button'); b.className = 'pitem'; b.innerHTML = '<b>Kanal leeren</b><span class="mono">Instrument entfernen</span>';
      b.addEventListener('click', () => { sh.hidden = true; unplug(i); });
      list.appendChild(b);
    }
  }

  /* ---------- Oberfläche ---------- */
  function knob(parent, o) {
    const w = document.createElement('div'); w.className = 'kw';
    w.innerHTML = '<div class="k"><div class="kc"></div></div><span class="kl"></span><span class="kv mono"></span>';
    w.querySelector('.kl').textContent = o.label; parent.appendChild(w);
    const kEl = w.querySelector('.k'), cap = w.querySelector('.kc'), val = w.querySelector('.kv');
    const min = o.min == null ? 0 : o.min, max = o.max == null ? 1 : o.max; let v = o.get();
    const render = () => { cap.style.transform = `rotate(${-135 + (270 * (v - min)) / (max - min)}deg)`; val.textContent = o.fmt ? o.fmt(v) : Math.round(v * 100); };
    const set = (nv) => { nv = clamp(nv, min, max); if (o.step) nv = Math.round(nv / o.step) * o.step; if (nv !== v) { v = nv; render(); o.set(v); save(); } };
    let sy = 0, sv = 0;
    kEl.addEventListener('pointerdown', (e) => { e.preventDefault(); kEl.setPointerCapture(e.pointerId); sy = e.clientY; sv = v; });
    kEl.addEventListener('pointermove', (e) => { if (kEl.hasPointerCapture(e.pointerId)) set(sv + ((sy - e.clientY) / 160) * (max - min)); });
    kEl.addEventListener('dblclick', () => set(o.def == null ? 0 : o.def));
    kEl.addEventListener('wheel', (e) => { e.preventDefault(); set(v + (e.deltaY < 0 ? 1 : -1) * (o.step || (max - min) / 50)); }, { passive: false });
    render();
  }
  function fader(parent, get, set) {
    const f = document.createElement('div'); f.className = 'fader';
    const z = document.createElement('i'); z.className = 'zero'; const th = document.createElement('div'); th.className = 'thumb';
    f.append(z, th); parent.appendChild(f);
    const MAX = 1.2; // ~ +6 dB
    const pos = () => { const h = f.clientHeight - 16; th.style.top = (8 + (1 - get() / MAX) * h) + 'px'; z.style.top = (8 + (1 - 1 / MAX) * h) + 'px'; };
    let sy = 0, sv = 0;
    f.addEventListener('pointerdown', (e) => { e.preventDefault(); f.setPointerCapture(e.pointerId); sy = e.clientY; sv = get(); });
    f.addEventListener('pointermove', (e) => { if (!f.hasPointerCapture(e.pointerId)) return; set(clamp(sv + ((sy - e.clientY) / (f.clientHeight - 16)) * MAX, 0, MAX)); pos(); });
    f.addEventListener('dblclick', () => { set(0.8); pos(); });
    requestAnimationFrame(pos);
    return pos;
  }
  const dB = (g) => (g <= 0.0001 ? '−∞' : (20 * Math.log10(g * g * 1.4)).toFixed(1));
  function renderStrips() {
    const box = $('#strips'); box.innerHTML = '';
    S.ch.forEach((c, i) => {
      const st = document.createElement('div'); st.className = 'strip' + (S.active === i && c.type ? ' sel' : '');
      const head = document.createElement('div'); head.className = 'st-head';
      const num = document.createElement('span'); num.className = 'st-num'; num.textContent = 'KANAL ' + (i + 1);
      const ib = document.createElement('button'); ib.className = 'st-inst' + (c.type ? ' has' : '');
      if (c.type) {
        ib.style.setProperty('--c', INSTR[c.type].col);
        ib.textContent = INSTR[c.type].name;
        const sm = document.createElement('small'); const api = CH[i].api; sm.textContent = api && api.title ? String(api.title()).slice(0, 14) : 'lädt …'; ib.appendChild(sm);
        ib.addEventListener('click', () => { S.active = i; renderTabs(); renderStrips(); $('.inst').scrollIntoView({ behavior: 'smooth' }); });
      } else { ib.textContent = '＋ INSTRUMENT'; ib.addEventListener('click', () => openPicker(i)); }
      head.append(num, ib);
      const kn = document.createElement('div'); kn.className = 'st-knobs';
      const eq = (v) => (v > 0 ? '+' : '') + Math.round(v * 12);
      knob(kn, { label: 'HI', min: -1, max: 1, def: 0, get: () => c.hi, set: (v) => { c.hi = v; applyCh(i); }, fmt: eq });
      knob(kn, { label: 'MID', min: -1, max: 1, def: 0, get: () => c.mid, set: (v) => { c.mid = v; applyCh(i); }, fmt: eq });
      knob(kn, { label: 'LO', min: -1, max: 1, def: 0, get: () => c.lo, set: (v) => { c.lo = v; applyCh(i); }, fmt: eq });
      knob(kn, { label: 'PAN', min: -1, max: 1, def: 0, get: () => c.pan, set: (v) => { c.pan = v; applyCh(i); }, fmt: (v) => (Math.abs(v) < 0.02 ? 'C' : (v < 0 ? 'L' : 'R') + Math.round(Math.abs(v) * 100)) });
      knob(kn, { label: 'HALL', def: 0, get: () => c.a, set: (v) => { c.a = v; applyCh(i); } });
      knob(kn, { label: 'DELAY', def: 0, get: () => c.b, set: (v) => { c.b = v; applyCh(i); } });
      const fd = document.createElement('div'); fd.className = 'st-fader';
      const meter = document.createElement('div'); meter.className = 'meter'; meter.innerHTML = '<i></i>'; meter.dataset.ch = i;
      const dbl = document.createElement('div'); dbl.className = 'st-db';
      const upd = () => { dbl.textContent = dB(c.fader) + ' dB'; };
      fader(fd, () => c.fader, (v) => { c.fader = v; applyCh(i); upd(); save(); }); fd.appendChild(meter); upd();
      const bt = document.createElement('div'); bt.className = 'st-btns';
      const mb = (cls, label, key, fn) => { const b = document.createElement('button'); b.className = cls + (c[key] ? ' on' : ''); b.textContent = label; b.disabled = !c.type; b.addEventListener('click', () => { c[key] = !c[key]; b.classList.toggle('on', c[key]); fn(); save(); }); bt.appendChild(b); };
      mb('m', 'M', 'mute', () => applyCh(i));
      mb('s', 'S', 'solo', () => applyAll());
      mb('a', '●', 'arm', () => {});
      st.append(head, kn, fd, dbl, bt);
      box.appendChild(st);
    });
    // Master
    const ms = document.createElement('div'); ms.className = 'strip master';
    const h = document.createElement('div'); h.className = 'st-head'; h.innerHTML = '<span class="st-num">MASTER</span>';
    const kn = document.createElement('div'); kn.className = 'st-knobs';
    knob(kn, { label: 'HALL', def: 0.5, get: () => S.revSize, set: (v) => { S.revSize = v; applyMaster(); }, fmt: (v) => (0.8 + v * 4.5).toFixed(1) + 's' });
    knob(kn, { label: 'DELAY', min: 0, max: 4, step: 1, def: 2, get: () => S.dlyDiv, set: (v) => { S.dlyDiv = v; applyMaster(); }, fmt: (v) => ['1/16', '1/8', '1/8.', '1/4', '1/4.'][v] });
    const fd = document.createElement('div'); fd.className = 'st-fader';
    const meter = document.createElement('div'); meter.className = 'meter'; meter.innerHTML = '<i></i>'; meter.dataset.ch = 'm';
    const dbl = document.createElement('div'); dbl.className = 'st-db';
    const upd = () => { dbl.textContent = dB(S.master * 0.93) + ' dB'; };
    fader(fd, () => S.master, (v) => { S.master = v; applyMaster(); upd(); save(); }); fd.appendChild(meter); upd();
    ms.append(h, kn, fd, dbl); box.appendChild(ms);
  }
  function renderTabs() {
    const tabs = $('#instTabs'); tabs.innerHTML = '';
    S.ch.forEach((c, i) => {
      if (!c.type) return;
      const b = document.createElement('button'); b.className = S.active === i ? 'on' : ''; b.style.setProperty('--c', INSTR[c.type].col);
      b.textContent = `K${i + 1} · ${INSTR[c.type].name}`;
      b.addEventListener('click', () => { S.active = i; renderTabs(); renderStrips(); });
      tabs.appendChild(b);
    });
    CH.forEach((c, i) => { if (c.frame) c.frame.classList.toggle('off', S.active !== i); });
    $('#instEmpty').hidden = S.ch.some((c) => c.type);
    save();
  }
  function renderHead() {
    const n = S.ch.filter((c) => c.type).length;
    $('#sessName').textContent = S.name.toUpperCase();
    $('#sessInfo').textContent = `${n} INSTRUMENT${n === 1 ? '' : 'E'} · ${S.bpm} BPM${recording ? ' · AUFNAHME' : ''}`;
    $('#bpmVal').textContent = S.bpm;
    $('#playBtn').classList.toggle('on', playing);
    $('#recBtn').classList.toggle('on', recording);
    $('#takeCount').textContent = takes.length;
  }
  const mbuf = new Float32Array(512), mbuf2 = new Float32Array(1024);
  function frame() {
    if (ctx) {
      $$('.meter').forEach((m) => {
        const an = m.dataset.ch === 'm' ? M.an : CH[+m.dataset.ch].n.an, buf = m.dataset.ch === 'm' ? mbuf2 : mbuf;
        an.getFloatTimeDomainData(buf); let pk = 0; for (let k = 0; k < buf.length; k++) pk = Math.max(pk, Math.abs(buf[k]));
        const db = 20 * Math.log10(pk + 1e-6), h = clamp((db + 48) / 48, 0, 1);
        const bar = m.firstChild; const prev = +bar.dataset.v || 0; const nv = Math.max(h, prev - 0.025); bar.dataset.v = nv; bar.style.height = (nv * 100) + '%';
      });
      if (recording) { const s = (performance.now() - recStart) / 1000; $('#recTime').textContent = `● ${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; } else $('#recTime').textContent = '';
    }
    requestAnimationFrame(frame);
  }

  /* ---------- Start ---------- */
  function silentWav() {
    const sr = 8000, n = 2000, bytes = new Uint8Array(44 + n * 2), v = new DataView(bytes.buffer);
    const ws = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    ws(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); ws(8, 'WAVE'); ws(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); ws(36, 'data'); v.setUint32(40, n * 2, true);
    let bin = ''; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return 'data:audio/wav;base64,' + btoa(bin);
  }
  function unlock() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* */ }
    try { ctx.resume(); } catch (e) { /* */ }
    try { const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0); } catch (e) { /* */ }
    try { if (!unlock.el) { const el = unlock.el = document.createElement('audio'); el.src = silentWav(); el.loop = true; el.setAttribute('playsinline', ''); el.volume = 0.01; document.body.appendChild(el); } const p = unlock.el.play(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* */ }
  }
  function start() {
    unlock(); if (!M.bus) buildAudio();
    $('#start').hidden = true;
    S.ch.forEach((c, i) => { if (c.type) plug(i, c.type, false); });
    renderStrips(); renderTabs(); renderHead();
  }
  function demo() {
    for (let i = 0; i < NCH; i++) unplug(i);
    S.ch = Array.from({ length: NCH }, DEF_CH);
    S.name = 'Demo Session'; S.bpm = 126;
    // K1 Drums · K2 Bass · K3 Arp · K4 Pad – passend eingerichtet, sobald die Instrumente bereit sind
    const prog = 'i – VI – III – VII';
    const plan = [
      ['drums', { rhythm: 'Tech House Groove' }, { fader: 0.85 }],
      ['synth', { preset: 'Rolling Tech', phrase: { cat: 'bass', item: 'Tech House Groove', prog, key: 9, bars: 4 } }, { fader: 0.75 }],
      ['synth', { preset: 'Pluck', phrase: { cat: 'arp', item: 'Pluck Syncope', prog, key: 9, bars: 4 } }, { fader: 0.6, a: 0.25, b: 0.25, pan: -0.2 }],
      ['synth', { preset: 'Warm Pad', phrase: { cat: 'pad', item: 'Pad (Akkord pro Takt)', prog, key: 9, bars: 4 } }, { fader: 0.5, a: 0.35, pan: 0.2 }],
    ];
    plan.forEach(([type, , mix], i) => { plug(i, type, i === 0); Object.assign(S.ch[i], mix); });
    applyAll(); renderStrips(); save();
    let tries = 0;
    const wait = setInterval(() => {
      tries++;
      const ready = plan.every((_, i) => CH[i].api);
      if (ready || tries > 60) {
        clearInterval(wait);
        plan.forEach(([, setup], i) => { if (CH[i].api && CH[i].api.setup) { try { CH[i].api.setup(setup); } catch (e) { console.error(e); } } });
        setBpm(126); renderStrips();
        toast('Demo bereit: Drums · Bass · Arp · Pad in A-Moll – drück ▶', 4000);
      }
    }, 150);
  }
  function init() {
    load();
    renderStrips(); renderTabs(); renderHead();
    $('#startBtn').addEventListener('click', start);
    $('#playBtn').addEventListener('click', () => (playing ? stop() : play()));
    $('#recBtn').addEventListener('click', () => { if (!ctx) return; recording ? stopRec() : startRec(); });
    $('#bpmDown').addEventListener('click', () => setBpm(S.bpm - 1));
    $('#bpmUp').addEventListener('click', () => setBpm(S.bpm + 1));
    $('#takesBtn').addEventListener('click', () => { renderTakes(); $('#takesSheet').hidden = false; });
    $('#menuBtn').addEventListener('click', () => { $('#menuSheet').hidden = false; });
    $('#renameBtn').addEventListener('click', () => { const n = prompt('Name der Session:', S.name); if (n) { S.name = n.slice(0, 40); save(); renderHead(); } });
    $('#newSessBtn').addEventListener('click', () => { if (!confirm('Alle Kanäle leeren und neue Session starten?')) return; for (let i = 0; i < NCH; i++) unplug(i); S.ch = Array.from({ length: NCH }, DEF_CH); S.name = 'Session'; applyAll(); save(); renderStrips(); renderTabs(); renderHead(); $('#menuSheet').hidden = true; });
    $('#demoSessBtn').addEventListener('click', () => { $('#menuSheet').hidden = true; demo(); });
    $$('[data-close]').forEach((b) => b.addEventListener('click', () => { b.closest('.sheet').hidden = true; }));
    $$('.sheet').forEach((s) => s.addEventListener('pointerdown', (e) => { if (e.target === s) s.hidden = true; }));
    document.addEventListener('pointerdown', () => { if (ctx && ctx.state !== 'running') unlock(); }, true);
    window.addEventListener('keydown', (e) => { if (e.key === ' ' && !(e.target.closest && e.target.closest('input,textarea'))) { e.preventDefault(); playing ? stop() : play(); } });
    window.addEventListener('resize', renderStrips);
    requestAnimationFrame(frame);
  }
  window.BBM = { S, CH, play, stop, startRec, stopRec, plug, takes };
  document.addEventListener('DOMContentLoaded', init);
})();
