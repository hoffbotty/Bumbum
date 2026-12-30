'use strict';
/* BUMBUM Beat – Klangkern: gemeinsamer AudioContext, Sample-Cache, Stimmen, Clip-Player
   (mehrere Beats gleichzeitig wie auf einem Launchpad), Aufnahme und WAV-Export. */
(function () {
  const D = window.BBD, B = window.BEAT;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const A = B.audio = { ctx: null, ready: false, bpm: 124 };

  /* ---------- Start (im Klick aufrufen, wegen iPhone) ---------- */
  A.unlock = function () {
    if (!A.ctx) A.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* */ }
    try { A.ctx.resume(); } catch (e) { /* */ }
    try { const b = A.ctx.createBuffer(1, 1, 22050), s = A.ctx.createBufferSource(); s.buffer = b; s.connect(A.ctx.destination); s.start(0); } catch (e) { /* */ }
    try { // Ton trotz Stummschalter am iPhone
      if (!A.silentEl) { const el = A.silentEl = document.createElement('audio'); el.src = D.silentWav(); el.loop = true; el.setAttribute('playsinline', ''); el.volume = 0.01; document.body.appendChild(el); }
      const pr = A.silentEl.play(); if (pr && pr.catch) pr.catch(() => {});
    } catch (e) { /* */ }
    if (!A.ready) { A.G = graph(A.ctx); A.ready = true; }
    return A.ctx;
  };
  A.now = () => (A.ctx ? A.ctx.currentTime : 0);

  /* Mischpult-Kette: Bus → Kompressor → Limiter → Ausgang, Hall als Send */
  function graph(ctx, offline) {
    const g = () => ctx.createGain();
    const G = { ctx, offline: !!offline, res: D.makeResources(ctx), bus: g(), revIn: g() };
    const rev = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 2.2), b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / len, 3); }
    rev.buffer = b; const revOut = g(); revOut.gain.value = 0.6; G.revIn.connect(rev); rev.connect(revOut); revOut.connect(G.bus);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.006; comp.release.value = 0.15; comp.knee.value = 6;
    const master = g(); master.gain.value = 0.8;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -3; lim.ratio.value = 20; lim.knee.value = 0; lim.attack.value = 0.001; lim.release.value = 0.1;
    G.bus.connect(comp); comp.connect(master); master.connect(lim);
    G.out = lim;
    if (!offline) {
      G.analyser = ctx.createAnalyser(); G.analyser.fftSize = 1024; lim.connect(G.analyser); G.analyser.connect(ctx.destination);
    }
    return G;
  }

  /* ---------- Samples ---------- */
  const BUF = {}, READY = {};
  A.load = function (url) {
    if (!url) return Promise.resolve(null);
    if (!BUF[url]) {
      const dec = (ab) => new Promise((res, rej) => { const c = A.ctx || new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 44100); const p = c.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
      BUF[url] = fetch(url).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).then(dec)
        .then((b) => { READY[url] = b; return b; })
        .catch((e) => { delete BUF[url]; console.warn('Sample fehlt', url, e); return null; });
    }
    return BUF[url];
  };
  const urlOf = (id) => { if (!id) return null; const t = B.sound(id).track; return t.engine === 'sample' ? t.sample.url : null; };
  A.loadSound = (id) => A.load(urlOf(id));
  A.loadBeat = (beat) => Promise.all(beat.rows.filter((r) => !r.syn).map((r) => A.loadSound(r.snd)));
  A.isLoaded = (id) => { const u = urlOf(id); return !u || !!READY[u]; };

  /* ---------- Eine Stimme ---------- */
  const curves = {};
  const driveCurve = (d) => {
    const k = Math.round(d * 20); if (curves[k]) return curves[k];
    const n = 1024, c = new Float32Array(n), a = 1 + d * 30;
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(a * x) / Math.tanh(a); }
    return (curves[k] = c);
  };
  function trackFor(row, gain) {
    const s = B.sound(row.snd), T = Object.assign({}, s.track);
    T.tune = (T.tune || 0) + (row.tune || 0);
    T.level = T.level * (row.vol == null ? 1 : row.vol / 0.8) * (gain == null ? 1 : gain);
    return T;
  }
  A.trackFor = trackFor;
  // Spielt eine Spur zur Zeit t. dest = Clip-Bus; choke = Choke-Gruppen des Clips
  A.hit = function (G, dest, T, t, vel, choke) {
    const ctx = G.ctx;
    const sb = T.engine === 'sample' ? READY[T.sample.url] : null;
    if (T.engine === 'sample' && !sb) return null;
    const lvl = ctx.createGain(); lvl.gain.value = T.level * T.level * 1.2;
    let head = lvl;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) { pan.pan.value = T.pan || 0; lvl.connect(pan); pan.connect(dest); } else lvl.connect(dest);
    if (T.drive > 0.01 && T.engine !== 'kick') { const ws = ctx.createWaveShaper(); ws.curve = driveCurve(T.drive); ws.connect(head); head = ws; }
    if (Math.abs(T.filter || 0) > 0.02) {
      const f = ctx.createBiquadFilter(); f.Q.value = 1.2;
      if (T.filter < 0) { f.type = 'lowpass'; f.frequency.value = 20000 * Math.pow(0.004, -T.filter); } else { f.type = 'highpass'; f.frequency.value = 20 * Math.pow(300, T.filter); }
      f.connect(head); head = f;
    }
    let rs = null;
    if (T.rev > 0.01) { rs = ctx.createGain(); rs.gain.value = T.rev; lvl.connect(rs); rs.connect(G.revIn); }
    if (choke && T.choke) {
      const prev = choke[T.choke];
      if (prev && prev.gate && prev.end > t) { try { prev.gate.gain.setTargetAtTime(0, t, 0.006); } catch (e) { /* */ } }
    }
    const v = D.voice(ctx, head, T, t, vel, G.res, sb);
    if (choke && T.choke) choke[T.choke] = v;
    if (ctx === A.ctx) { // Knoten nach dem Ausklingen lösen
      const ms = Math.max(0, (v.end - ctx.currentTime) * 1000 + 600);
      setTimeout(() => { try { lvl.disconnect(); if (pan) pan.disconnect(); if (rs) rs.disconnect(); } catch (e) { /* */ } }, ms);
    }
    return v;
  };
  A.preview = function (row, notes, len) {
    A.unlock();
    if (row.syn) { B.synth.preview(A, row, notes, len); return Promise.resolve(); }
    return A.loadSound(row.snd).then(() => A.hit(A.G, A.G.bus, trackFor(row), A.now() + 0.02, 0.95, null));
  };

  /* ---------- Clip-Player ----------
     Ein globaler 16tel-Takt; jeder Clip (Beat) läuft darauf mit eigener Geschwindigkeit.
     clip = { id, beat, speed, repeats (0 = endlos), vol, startG, stopG, pos, loopsDone, onEnd, live } */
  const P = A.player = { clips: new Map(), g: 0, next: 0, running: false, timer: 0, lastG: 0 };
  const stepDur = () => 60 / A.bpm / 4;
  A.setBpm = (b) => { A.bpm = clamp(Math.round(b), 60, 200); };
  A.listeners = new Set();
  const emit = (ev, data) => A.listeners.forEach((f) => { try { f(ev, data); } catch (e) { console.error(e); } });

  function ensureRunning() {
    if (P.running) return;
    P.running = true; P.g = 0; P.next = A.now() + 0.06;
    clearInterval(P.timer); P.timer = setInterval(tick, 25);
  }
  // nächster Start-Schritt nach Quantisierung: 'bar' | 'beat' | 'off'
  A.quantG = function (q) {
    if (!P.running) return 0;
    const g = P.g, m = q === 'bar' ? 16 : q === 'beat' ? 4 : 1;
    return Math.ceil(g / m) * m;
  };
  A.launch = function (id, beat, opt) {
    A.unlock();
    const o = Object.assign({ speed: 1, repeats: 0, vol: 0.9, q: 'bar', live: false }, opt || {});
    const was = P.running;
    ensureRunning();
    const startG = o.startG != null && was ? o.startG : was ? A.quantG(o.q) : 0;
    const old = P.clips.get(id);
    const bus = A.ctx.createGain(); bus.gain.value = o.vol; bus.connect(A.G.bus);
    const clip = { id, beat, speed: o.speed, repeats: o.repeats, startG, stopG: Infinity, pos: 0, loopsDone: 0, onEnd: o.onEnd, live: o.live, bus, choke: {}, queue: [], group: o.group };
    if (old) { old.stopG = Math.min(old.stopG, startG); old.replacedBy = clip; P.clips.set(id + '#old' + Math.random(), old); }
    // gleiche Gruppe (Launchpad-Spalte): vorherigen Clip zum Startpunkt beenden
    if (o.group != null) P.clips.forEach((c) => { if (c !== clip && c.group === o.group && c.stopG === Infinity) { c.stopG = startG; c.cancelled = true; } });
    P.clips.set(id, clip);
    A.loadBeat(beat);
    emit('change');
    return clip;
  };
  A.stopClip = function (id, q) {
    const c = P.clips.get(id); if (!c) return;
    c.cancelled = true;
    c.stopG = q === 'now' || !P.running ? P.g : Math.max(c.startG, A.quantG(q || 'bar'));
    emit('change');
  };
  A.stopGroup = function (group, q) { P.clips.forEach((c, id) => { if (c.group === group) A.stopClip(id, q); }); };
  A.stopAll = function () {
    P.clips.forEach((c) => { try { c.bus.gain.setTargetAtTime(0, A.now(), 0.02); } catch (e) { /* */ } B.synth.release(c, A.now()); });
    P.clips.clear(); P.running = false; clearInterval(P.timer); emit('change');
  };
  A.clip = (id) => P.clips.get(id);
  A.clipState = function (id) { // 'playing' | 'queued' | 'stopping' | null
    const c = P.clips.get(id); if (!c) return null;
    if (c.startG > P.lastG) return 'queued';
    if (c.stopG !== Infinity) return 'stopping';
    return 'playing';
  };

  // Schritte eines Clips im Fenster [t, t+dur) einplanen
  function runClip(c, t, dur, G, dest) {
    const b = c.beat, len = b.len || 16, s = c.speed;
    const sw = clamp(b.swing || 0, 0, 0.5);
    const from = Math.ceil(c.pos - 1e-9), to = c.pos + s;
    for (let k = from; k < to - 1e-9; k++) {
      const step = ((k % len) + len) % len;
      if (step === 0 && k > 0) {
        c.loopsDone++;
        if (c.repeats && c.loopsDone >= c.repeats) { c.ended = true; return; }
      }
      let tt = t + (k - c.pos) / s * dur;
      if (step % 2 === 1) tt += sw * dur / s;
      b.rows.forEach((r, ri) => {
        if (r.mute || !r.steps[step] || (b.solo != null && b.solo !== ri)) return;
        if (r.syn) { try { B.synth.play(c, G, dest || c.bus, r, step, tt, dur / s, 15 / dur * s); } catch (e) { console.warn('Synth', e); } return; }
        A.hit(G, dest || c.bus, trackFor(r), tt, step % 4 === 0 ? 1 : 0.88, c.choke);
      });
      if (c.queue) { c.queue.push({ t: tt, step, loop: c.loopsDone }); if (c.queue.length > 64) c.queue.shift(); }
    }
    c.pos += s;
  }
  function tick() {
    const ahead = A.now() + 0.12;
    while (P.next < ahead) {
      const dur = stepDur(), t = P.next;
      P.clips.forEach((c, id) => {
        if (P.g < c.startG) return;
        if (P.g >= c.stopG || c.ended) { finish(id, c, t); return; }
        runClip(c, t, dur, A.G);
        if (c.ended) finish(id, c, t + dur);
      });
      P.lastG = P.g; P.g++; P.next += dur;
    }
    if (!P.clips.size) { P.running = false; clearInterval(P.timer); }
  }
  function finish(id, c, t) {
    P.clips.delete(id);
    B.synth.release(c, t);
    if (c.onEnd && !c.replacedBy && !c.cancelled) c.onEnd(c, P.g); // Folge-Aktion taktgenau
    const delay = Math.max(0, (t - A.now()) * 1000);
    setTimeout(() => emit('change'), delay);
  }

  /* ---------- Aufnahme (alles, was rauskommt) ---------- */
  A.rec = { on: false, chunks: [], len: 0 };
  A.startRec = function () {
    A.unlock();
    const ctx = A.ctx, sp = ctx.createScriptProcessor(4096, 2, 2), R = A.rec;
    R.chunks = []; R.len = 0; R.on = true; R.sr = ctx.sampleRate; R.t0 = Date.now();
    sp.onaudioprocess = (e) => {
      if (!R.on) return;
      const l = new Float32Array(e.inputBuffer.getChannelData(0)), r = new Float32Array(e.inputBuffer.getChannelData(e.inputBuffer.numberOfChannels > 1 ? 1 : 0));
      R.chunks.push([l, r]); R.len += l.length;
      const o0 = e.outputBuffer.getChannelData(0); o0.fill(0); if (e.outputBuffer.numberOfChannels > 1) e.outputBuffer.getChannelData(1).fill(0);
    };
    const mute = ctx.createGain(); mute.gain.value = 0;
    A.G.out.connect(sp); sp.connect(mute); mute.connect(ctx.destination);
    R.node = sp; R.mute = mute;
  };
  A.stopRec = function () {
    const R = A.rec; if (!R.on) return null;
    R.on = false;
    try { A.G.out.disconnect(R.node); R.node.disconnect(); R.mute.disconnect(); } catch (e) { /* */ }
    // Stille am Anfang abschneiden
    const L = new Float32Array(R.len), Rr = new Float32Array(R.len); let o = 0;
    R.chunks.forEach(([l, r]) => { L.set(l, o); Rr.set(r, o); o += l.length; });
    let s = 0; while (s < L.length && Math.abs(L[s]) < 1e-4 && Math.abs(Rr[s]) < 1e-4) s++;
    return { sr: R.sr, ch: [L.subarray(s), Rr.subarray(s)] };
  };

  /* ---------- Offline rendern (Beat → WAV) ---------- */
  A.render = async function (beat, repeats, bpm) {
    await A.loadBeat(beat);
    const sr = 44100, dur = 60 / (bpm || A.bpm) / 4, total = beat.len * repeats * dur + 2.5;
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const oc = new OC(2, Math.ceil(total * sr), sr), G = graph(oc, true);
    const c = { beat, speed: 1, repeats, pos: 0, loopsDone: 0, choke: {}, queue: null };
    let t = 0.02;
    const sched = (until) => { while (!c.ended && c.loopsDone < repeats && t < until) { runClip(c, t, dur, G, G.bus); t += dur; } };
    G.out.connect(oc.destination);
    // stückweise einplanen (wie live), damit Synth-Stimmen sauber ablösen
    if (oc.suspend && B.synth && beat.rows.some((r) => r.syn)) {
      const CH = 0.5; sched(CH + 0.25);
      for (let x = CH; x < total - 0.1; x += CH) { const until = x + CH + 0.25; oc.suspend(x).then(() => { sched(until); oc.resume(); }); }
    } else sched(Infinity);
    const buf = await oc.startRendering();
    B.synth.release(c);
    return { sr, ch: [buf.getChannelData(0), buf.getChannelData(1)] };
  };

  /* WAV (16 Bit, Stereo) */
  A.wav = function (au) {
    const n = au.ch[0].length, nc = au.ch.length, bytes = 44 + n * nc * 2, v = new DataView(new ArrayBuffer(bytes));
    const ws = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    ws(0, 'RIFF'); v.setUint32(4, bytes - 8, true); ws(8, 'WAVE'); ws(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nc, true);
    v.setUint32(24, au.sr, true); v.setUint32(28, au.sr * nc * 2, true); v.setUint16(32, nc * 2, true); v.setUint16(34, 16, true); ws(36, 'data'); v.setUint32(40, n * nc * 2, true);
    let o = 44;
    for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) { const s = clamp(au.ch[c][i], -1, 1); v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2; }
    return new Blob([v.buffer], { type: 'audio/wav' });
  };
})();
