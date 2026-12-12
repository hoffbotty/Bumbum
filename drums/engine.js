'use strict';
/* BB-D Drums – Klangerzeugung: 12 Spuren, synthetische Drums oder eigene Samples,
   pro Spur Filter, Drive, Pan, Hall-/Delay-Send, Choke-Gruppen; Master mit Kompressor */
(function () {
  const D = window.BBD = window.BBD || {};
  const clamp = D.clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  D.TRACKS = [
    { id: 'kick', name: 'KICK', engine: 'kick', col: '#d6a85a' },
    { id: 'snare', name: 'SNARE', engine: 'snare', col: '#c48a6a' },
    { id: 'clap', name: 'CLAP', engine: 'clap', col: '#b97a58' },
    { id: 'rim', name: 'RIM', engine: 'rim', col: '#a6a69a' },
    { id: 'ch', name: 'HAT', engine: 'hat', col: '#7fa3bf' },
    { id: 'oh', name: 'OPEN', engine: 'openhat', col: '#6f8fb3' },
    { id: 'ltom', name: 'LO TOM', engine: 'tom', col: '#9a84c4' },
    { id: 'htom', name: 'HI TOM', engine: 'tom', col: '#a894d0' },
    { id: 'ride', name: 'RIDE', engine: 'ride', col: '#5fa486' },
    { id: 'crash', name: 'CRASH', engine: 'crash', col: '#4f9a7c' },
    { id: 'perc', name: 'PERC', engine: 'cowbell', col: '#c9a25a' },
    { id: 'shaker', name: 'SHAKER', engine: 'shaker', col: '#8fb0a0' },
  ];
  D.ENGINES = [
    ['kick', 'KICK'], ['snare', 'SNARE'], ['clap', 'CLAP'], ['rim', 'RIM'], ['hat', 'HAT'], ['openhat', 'OPEN HAT'], ['tom', 'TOM'],
    ['ride', 'RIDE'], ['crash', 'CRASH'], ['cowbell', 'COWBELL'], ['conga', 'CONGA'], ['clave', 'CLAVE'], ['shaker', 'SHAKER'],
    ['zap', 'ZAP'], ['noise', 'NOISE'], ['sample', 'SAMPLE'],
  ];
  D.defaultTrack = (engine) => ({
    engine, tune: 0, decay: 0.45, tone: 0.5, snap: 0.5, level: 0.8, pan: 0, filter: 0, drive: 0, rev: 0, dly: 0, choke: 0,
    sample: { name: '', start: 0, end: 1, reverse: false, norm: true },
  });
  D.defaultKit = () => ({
    name: 'Init', genre: '', tracks: D.TRACKS.map((t) => {
      const x = D.defaultTrack(t.engine);
      if (t.id === 'ch' || t.id === 'oh') x.choke = 1;
      if (t.id === 'ltom') x.tune = -5; if (t.id === 'htom') x.tune = 4;
      return x;
    }), master: 0.85, revSize: 0.4, dlyDiv: 2, dlyFb: 0.35, comp: 0.4,
  });
  D.mergeKit = (k) => {
    const d = D.defaultKit(); k = k || {};
    Object.keys(d).forEach((key) => { if (key !== 'tracks' && k[key] != null) d[key] = k[key]; });
    if (Array.isArray(k.tracks)) d.tracks = d.tracks.map((t, i) => Object.assign(t, k.tracks[i] || {}, { sample: Object.assign({}, t.sample, (k.tracks[i] || {}).sample || {}) }));
    return d;
  };

  /* ---------- Hilfen ---------- */
  function env(ctx, t, peak, len, atk) {
    const g = ctx.createGain(); atk = atk || 0.0006;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + atk + len);
    return g;
  }
  function osc(ctx, type, f, t) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); return o; }
  function noise(ctx, res) { const s = ctx.createBufferSource(); s.buffer = res.noise; s.loop = true; s.loopStart = Math.random() * 1.5; return s; }
  function filt(ctx, type, f, q) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; return b; }
  const curves = {};
  function driveCurve(a) { const k = Math.round(a * 20); if (curves[k]) return curves[k]; const n = 1024, c = new Float32Array(n), g = 1 + (k / 20) * 30, nm = Math.tanh(g); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(x * g) / nm; } return (curves[k] = c); }
  D.makeResources = function (ctx) {
    const sr = ctx.sampleRate;
    const nb = ctx.createBuffer(1, sr * 2, sr), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const mlen = Math.round(sr * 0.5), mb = ctx.createBuffer(1, mlen, sr), md = mb.getChannelData(0);
    const fs = [2, 3, 4.16, 5.43, 6.79, 8.21].map((m) => 40 * m);
    for (let i = 0; i < mlen; i++) { let v = 0; const t = i / sr; for (const f of fs) v += ((t * f) % 1) < 0.5 ? 1 : -1; md[i] = v / 6; }
    return { noise: nb, metal: mb };
  };

  /* Eine Drum-Stimme spielen. Gibt die Endzeit zurück. T = Spur-Parameter, sb = Sample-Buffer */
  D.voice = function (ctx, dest, T, t, vel, res, sb) {
    const r = Math.pow(2, T.tune / 12), dec = T.decay, tone = T.tone, snap = T.snap;
    const srcs = [];
    const go = (n) => { srcs.push(n); n.start(t); return n; };
    const out = ctx.createGain(); out.gain.value = vel; out.connect(dest);
    let end = t + 0.3;
    switch (T.engine) {
      case 'kick': {
        const o = go(osc(ctx, 'sine', 50 * r * (5 + snap * 5), t));
        o.frequency.exponentialRampToValueAtTime(50 * r * 1.6, t + 0.012 + tone * 0.02);
        o.frequency.exponentialRampToValueAtTime(48 * r, t + 0.05 + tone * 0.12);
        const len = 0.1 + dec * dec * 1.6; const g = env(ctx, t, 1, len); o.connect(g);
        if (T.drive > 0.01) { const w = ctx.createWaveShaper(); w.curve = driveCurve(T.drive); g.connect(w); w.connect(out); } else g.connect(out);
        if (snap > 0.05) { const n = go(noise(ctx, res)), hp = filt(ctx, 'highpass', 2500 + tone * 3000), gn = env(ctx, t, snap * 0.5, 0.008); n.connect(hp); hp.connect(gn); gn.connect(out); }
        end = t + len; break;
      }
      case 'snare': {
        const o = go(osc(ctx, 'triangle', 190 * r, t)); o.frequency.exponentialRampToValueAtTime(160 * r, t + 0.05);
        const g = env(ctx, t, 0.9 * (1 - snap * 0.5), 0.06 + dec * 0.15); o.connect(g); g.connect(out);
        const n = go(noise(ctx, res)), hp = filt(ctx, 'highpass', 900 + tone * 3500), lp = filt(ctx, 'lowpass', 6000 + tone * 8000);
        const len = 0.07 + dec * dec * 0.6; const gn = env(ctx, t, 0.5 + snap * 0.5, len); n.connect(hp); hp.connect(lp); lp.connect(gn); gn.connect(out);
        end = t + len; break;
      }
      case 'clap': {
        const n = go(noise(ctx, res)), bp = filt(ctx, 'bandpass', (800 + tone * 1600) * r, 1.2), g = ctx.createGain();
        const sp = 0.006 + snap * 0.01; g.gain.setValueAtTime(0, t);
        for (let k = 0; k < 3; k++) { g.gain.setValueAtTime(1, t + k * sp); g.gain.exponentialRampToValueAtTime(0.08, t + k * sp + sp * 0.85); }
        const tail = 0.06 + dec * dec * 0.8; g.gain.setValueAtTime(0.9, t + 3 * sp); g.gain.exponentialRampToValueAtTime(0.0001, t + 3 * sp + tail);
        n.connect(bp); bp.connect(g); g.connect(out); end = t + 3 * sp + tail; break;
      }
      case 'rim': {
        const o = go(osc(ctx, 'triangle', 1700 * r, t)), o2 = go(osc(ctx, 'square', 480 * r, t)), bp = filt(ctx, 'bandpass', (1500 + tone * 1500) * r, 2);
        const len = 0.02 + dec * 0.08; const g = env(ctx, t, 0.9, len); o.connect(bp); o2.connect(bp); bp.connect(g); g.connect(out); end = t + len; break;
      }
      case 'hat': case 'openhat': case 'ride': case 'crash': {
        const open = T.engine !== 'hat';
        const m = ctx.createBufferSource(); m.buffer = res.metal; m.loop = true; m.playbackRate.value = r * (T.engine === 'ride' ? 1.35 : 1); go(m);
        const n = go(noise(ctx, res)), mix = ctx.createGain(), ng = ctx.createGain();
        ng.gain.value = T.engine === 'crash' ? 0.9 : 0.35 + snap * 0.4; n.connect(ng); ng.connect(mix); m.connect(mix);
        const hp = filt(ctx, 'highpass', (T.engine === 'ride' ? 4000 : 5500) + tone * 4500), bp = filt(ctx, 'bandpass', T.engine === 'ride' ? 7000 + tone * 3000 : 10000, 0.6);
        const len = T.engine === 'hat' ? 0.015 + dec * dec * 0.25 : T.engine === 'openhat' ? 0.1 + dec * dec * 1.2 : T.engine === 'ride' ? 0.5 + dec * dec * 2.5 : 0.8 + dec * dec * 3;
        const g = env(ctx, t, 0.8, len); mix.connect(hp); hp.connect(bp); bp.connect(g); g.connect(out);
        if (T.engine === 'ride') { const b = go(osc(ctx, 'square', 1300 * r, t)), bg = env(ctx, t, 0.12, 0.25 + dec * 0.4), bf = filt(ctx, 'bandpass', 3500, 3); b.connect(bf); bf.connect(bg); bg.connect(out); }
        end = t + len; if (open) end += 0.02; break;
      }
      case 'tom': {
        const o = go(osc(ctx, 'sine', 160 * r, t)); o.frequency.exponentialRampToValueAtTime(95 * r, t + 0.08 + tone * 0.25);
        const len = 0.15 + dec * dec * 1.2; const g = env(ctx, t, 1, len); o.connect(g); g.connect(out);
        if (snap > 0.05) { const n = go(noise(ctx, res)), lp = filt(ctx, 'lowpass', 3000), gn = env(ctx, t, snap * 0.25, 0.03); n.connect(lp); lp.connect(gn); gn.connect(out); }
        end = t + len; break;
      }
      case 'cowbell': {
        const a = go(osc(ctx, 'square', 540 * r, t)), b = go(osc(ctx, 'square', 800 * r, t)), bp = filt(ctx, 'bandpass', (2000 + tone * 1500) * r, 1.5);
        const len = 0.05 + dec * dec * 0.6; const g = env(ctx, t, 0.6, len); a.connect(bp); b.connect(bp); bp.connect(g); g.connect(out); end = t + len; break;
      }
      case 'conga': {
        const o = go(osc(ctx, 'sine', 330 * r, t)); o.frequency.exponentialRampToValueAtTime(260 * r, t + 0.05 + tone * 0.1);
        const len = 0.08 + dec * dec * 0.5; const g = env(ctx, t, 1, len); o.connect(g); g.connect(out); end = t + len; break;
      }
      case 'clave': {
        const o = go(osc(ctx, 'sine', 2500 * r, t)); const len = 0.02 + dec * 0.08; const g = env(ctx, t, 0.9, len); o.connect(g); g.connect(out); end = t + len; break;
      }
      case 'shaker': {
        const n = go(noise(ctx, res)), bp = filt(ctx, 'bandpass', (5000 + tone * 5000) * r, 1.2);
        const len = 0.03 + dec * dec * 0.3; const g = env(ctx, t, 0.8, len, 0.004 + snap * 0.03); n.connect(bp); bp.connect(g); g.connect(out); end = t + len + 0.03; break;
      }
      case 'zap': {
        const o = go(osc(ctx, 'sawtooth', 3000 * r, t)); o.frequency.exponentialRampToValueAtTime(60 * r, t + 0.05 + dec * 0.4);
        const lp = filt(ctx, 'lowpass', 2000 + tone * 8000, 3); const len = 0.06 + dec * 0.4; const g = env(ctx, t, 0.5, len); o.connect(lp); lp.connect(g); g.connect(out); end = t + len; break;
      }
      case 'noise': {
        const n = go(noise(ctx, res)), lp = filt(ctx, 'lowpass', 500 + tone * 12000, 1 + snap * 8); const len = 0.05 + dec * dec * 2; const g = env(ctx, t, 0.6, len); n.connect(lp); lp.connect(g); g.connect(out); end = t + len; break;
      }
      case 'sample': {
        if (!sb) { out.disconnect(); return { end: t, gate: null }; }
        const s = T.sample, src = ctx.createBufferSource(); src.buffer = sb; src.playbackRate.value = r;
        const D2 = sb.duration, off = clamp(s.start, 0, 1) * D2, len = Math.max(0.005, (clamp(s.end, 0, 1) - clamp(s.start, 0, 1)) * D2);
        const real = len / r, hold = dec >= 0.98 ? real : Math.min(real, 0.02 + dec * dec * 3);
        const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.002);
        g.gain.setValueAtTime(1, t + Math.max(0.003, hold - 0.01)); g.gain.linearRampToValueAtTime(0, t + hold);
        src.connect(g); g.connect(out); src.start(t, off, len + 0.01); srcs.push(src); end = t + hold; break;
      }
      default: break;
    }
    srcs.forEach((s) => { try { s.stop(end + 0.05); } catch (e) { /* */ } });
    // aufräumen, wenn fertig (sonst wächst die Last)
    let left = srcs.length;
    srcs.forEach((s) => { s.onended = () => { if (--left <= 0) { try { out.disconnect(); } catch (e) { /* */ } } }; });
    return { end, gate: out };
  };

  /* ---------- Engine ---------- */
  class Engine {
    constructor() { this.kit = D.defaultKit(); this.ready = false; this.bpm = 120; this.sbuf = []; this.raw = []; this.choke = {}; }
    unlock() {
      const R = window.BBRack;
      if (R && R.hosted) { if (!this.ctx) this.ctx = R.host.ctx; try { this.ctx.resume(); } catch (e) { /* */ } return this.ctx; }
      if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* */ }
      try { this.ctx.resume(); } catch (e) { /* */ }
      try { const b = this.ctx.createBuffer(1, 1, 22050), s = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.ctx.destination); s.start(0); } catch (e) { /* */ }
      try {
        if (!this.silentEl) { const el = this.silentEl = document.createElement('audio'); el.src = D.silentWav(); el.loop = true; el.setAttribute('playsinline', ''); el.volume = 0.01; document.body.appendChild(el); }
        const pr = this.silentEl.play(); if (pr && pr.catch) pr.catch(() => {});
      } catch (e) { /* */ }
      return this.ctx;
    }
    init() {
      const ctx = this.unlock(); if (this.ready) return;
      this.res = D.makeResources(ctx);
      const g = () => ctx.createGain();
      this.bus = g();
      this.revIn = g(); this.rev = ctx.createConvolver(); this.revOut = g(); this.revIn.connect(this.rev); this.rev.connect(this.revOut); this.revOut.connect(this.bus);
      this.dlyIn = g(); this.dl = ctx.createDelay(3); this.dfb = g(); this.dlp = filt(ctx, 'lowpass', 4500); this.dlyOut = g();
      this.dlyIn.connect(this.dl); this.dl.connect(this.dlp); this.dlp.connect(this.dfb); this.dfb.connect(this.dl); this.dlp.connect(this.dlyOut); this.dlyOut.connect(this.bus);
      this.comp = ctx.createDynamicsCompressor(); this.comp.attack.value = 0.005; this.comp.release.value = 0.12; this.comp.knee.value = 6;
      this.master = g(); this.limiter = ctx.createDynamicsCompressor(); this.limiter.threshold.value = -2; this.limiter.ratio.value = 14; this.limiter.attack.value = 0.002;
      this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 1024;
      this.bus.connect(this.comp); this.comp.connect(this.master); this.master.connect(this.limiter); this.limiter.connect(this.analyser);
      const R = window.BBRack;
      this.analyser.connect(R && R.hosted ? R.host.input(R.ch) : ctx.destination);
      this.tr = D.TRACKS.map(() => {
        const n = { in: g(), f: filt(ctx, 'lowpass', 20000), ws: ctx.createWaveShaper(), pan: ctx.createStereoPanner(), lvl: g(), rs: g(), ds: g() };
        n.in.connect(n.f); n.f.connect(n.ws); n.ws.connect(n.pan); n.pan.connect(n.lvl); n.lvl.connect(this.bus);
        n.lvl.connect(n.rs); n.rs.connect(this.revIn); n.lvl.connect(n.ds); n.ds.connect(this.dlyIn);
        return n;
      });
      this.ready = true; this.apply(this.kit);
    }
    apply(kit) {
      this.kit = kit; if (!this.ready) return;
      const t = this.ctx.currentTime, set = (p, v) => p.setTargetAtTime(v, t, 0.015);
      kit.tracks.forEach((T, i) => {
        const n = this.tr[i];
        if (T.filter < -0.02) { n.f.type = 'lowpass'; set(n.f.frequency, 20000 * Math.pow(0.004, -T.filter)); n.f.Q.value = 1.2; }
        else if (T.filter > 0.02) { n.f.type = 'highpass'; set(n.f.frequency, 20 * Math.pow(300, T.filter)); n.f.Q.value = 1.2; }
        else { n.f.type = 'lowpass'; set(n.f.frequency, 20000); n.f.Q.value = 0.7; }
        n.ws.curve = T.engine === 'kick' || T.drive < 0.01 ? null : driveCurve(T.drive);
        set(n.pan.pan, T.pan); set(n.lvl.gain, T.level * T.level * 1.2); set(n.rs.gain, T.rev); set(n.ds.gain, T.dly);
      });
      if (this._rs !== kit.revSize) { this._rs = kit.revSize; const len = Math.floor(this.ctx.sampleRate * (0.6 + kit.revSize * 3.5)), b = this.ctx.createBuffer(2, len, this.ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / len, 2.6); } this.rev.buffer = b; }
      const divs = [0.25, 0.5, 0.75, 1, 1.5];
      set(this.dl.delayTime, Math.min(2.9, (60 / this.bpm) * divs[clamp(kit.dlyDiv | 0, 0, 4)])); set(this.dfb.gain, kit.dlyFb);
      this.comp.threshold.value = -6 - kit.comp * 24; this.comp.ratio.value = 1 + kit.comp * 7;
      set(this.master.gain, kit.master * kit.master);
    }
    now() { return this.ctx ? this.ctx.currentTime : 0; }
    setBpm(b) { this.bpm = clamp(b, 30, 300); if (this.ready) this.apply(this.kit); }
    trigger(i, t, vel) {
      if (!this.ready) return;
      const T = this.kit.tracks[i]; t = Math.max(t || 0, this.ctx.currentTime);
      if (T.choke) {
        const prev = this.choke[T.choke];
        if (prev && prev.gate && prev.end > t) { try { prev.gate.gain.setTargetAtTime(0, t, 0.006); } catch (e) { /* */ } }
      }
      const v = D.voice(this.ctx, this.tr[i].in, T, t, vel, this.res, this.sbuf[i]);
      if (T.choke) this.choke[T.choke] = v;
      return v;
    }
    /* Sample bearbeiten: Rohsample → Arbeitspuffer (Reverse/Normalize) */
    setRaw(i, buf) { this.raw[i] = buf; this.process(i); }
    process(i) {
      const raw = this.raw[i], S = this.kit.tracks[i].sample; if (!raw) { this.sbuf[i] = null; return; }
      const ch = []; let peak = 0;
      for (let c = 0; c < raw.numberOfChannels; c++) { const d = new Float32Array(raw.getChannelData(c)); if (S.reverse) d.reverse(); for (let k = 0; k < d.length; k++) peak = Math.max(peak, Math.abs(d[k])); ch.push(d); }
      if (S.norm && peak > 1e-4) { const gg = 0.95 / peak; ch.forEach((d) => { for (let k = 0; k < d.length; k++) d[k] *= gg; }); }
      const b = this.ctx.createBuffer(ch.length, ch[0].length, raw.sampleRate); ch.forEach((d, c) => b.getChannelData(c).set(d));
      this.sbuf[i] = b;
    }
    /* Synth-Sound einer Spur als Sample rendern (zum Weiterbearbeiten) */
    async renderToSample(i) {
      const T = Object.assign({}, this.kit.tracks[i]);
      if (T.engine === 'sample') return null;
      const sr = 44100, len = 3, oc = new OfflineAudioContext(2, sr * len, sr), res = D.makeResources(oc);
      const v = D.voice(oc, oc.destination, T, 0.005, 1, res, null);
      const buf = await oc.startRendering();
      const endS = Math.min(buf.length, Math.ceil((v.end + 0.06) * sr));
      const out = this.ctx.createBuffer(2, endS, sr);
      for (let c = 0; c < 2; c++) out.getChannelData(c).set(buf.getChannelData(c).subarray(0, endS));
      return out;
    }
  }
  D.Engine = Engine;
  D.silentWav = function () {
    const sr = 8000, n = 2000, bytes = new Uint8Array(44 + n * 2), v = new DataView(bytes.buffer);
    const ws = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    ws(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); ws(8, 'WAVE'); ws(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); ws(36, 'data'); v.setUint32(40, n * 2, true);
    let bin = ''; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return 'data:audio/wav;base64,' + btoa(bin);
  };
})();
