'use strict';
/* BB-1 Synth – Klangerzeugung
   3 Oszillatoren (Sine/Tri/Saw/Square/Pulse mit PWM/Noise, Unison), FM, Sub, Noise,
   Filter LP/HP/BP/Notch 12/24 dB, 3 Hüllkurven mit Kurvenform, 2 LFOs, Glide, Poly/Mono/Legato,
   Effekte: Drive · Chorus · Phaser · Delay · Reverb · EQ */
(function () {
  const S = window.BBS = window.BBS || {};
  const clamp = S.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mtof = S.mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const tA = S.tA = (v) => 0.001 + v * v * 6;
  const tD = S.tD = (v) => 0.004 + v * v * 8;
  const fCut = S.fCut = (v) => 20 * Math.pow(1000, v);
  S.lfoHz = (L, bpm) => {
    if (!L.sync) return 0.05 * Math.pow(400, L.rate);
    const divs = [4, 2, 1, 0.5, 1 / 3, 0.25, 1 / 6, 0.125, 0.0625];
    return bpm / 60 / divs[Math.min(divs.length - 1, Math.floor(L.rate * divs.length))];
  };
  S.lfoLabel = (L, bpm) => {
    if (!L.sync) return S.lfoHz(L, bpm).toFixed(2) + ' Hz';
    const n = ['1/1', '1/2', '1/4', '1/8', '1/8T', '1/16', '1/16T', '1/32', '1/64'];
    return n[Math.min(n.length - 1, Math.floor(L.rate * n.length))];
  };
  S.DELAY_DIVS = [[0.25, '1/16'], [1 / 3, '1/8T'], [0.5, '1/8'], [0.75, '1/8.'], [1, '1/4'], [1.5, '1/4.'], [2, '1/2']];

  /* ---------- Standard-Patch ---------- */
  S.defaultPatch = () => ({
    name: 'Init', cat: 'Init',
    osc: [
      { on: true, wave: 'saw', oct: 0, semi: 0, fine: 0, level: 0.8, pw: 0.5, uni: 1, det: 0.2, pan: 0 },
      { on: true, wave: 'square', oct: 0, semi: 0, fine: 7, level: 0.4, pw: 0.5, uni: 1, det: 0.2, pan: 0 },
      { on: false, wave: 'sine', oct: 1, semi: 0, fine: 0, level: 0.3, pw: 0.5, uni: 1, det: 0.2, pan: 0 },
    ],
    fm: 0, sub: { level: 0, wave: 'sine', oct: -1 }, noise: 0,
    flt: { type: 'lowpass', slope: 24, cut: 0.55, res: 0.2, drive: 0, key: 0.4, env: 0.35, vel: 0.2 },
    env: {
      amp: { a: 0.02, d: 0.35, s: 0.75, r: 0.25, curve: 0.5 },
      flt: { a: 0.02, d: 0.35, s: 0.3, r: 0.3, curve: 0.6 },
      mod: { a: 0, d: 0.3, s: 0, r: 0.2, curve: 0.5, dest: 'pitch', amt: 0 },
    },
    lfo: [
      { wave: 'sine', rate: 0.45, sync: false, depth: 0, dest: 'cutoff' },
      { wave: 'tri', rate: 0.3, sync: false, depth: 0, dest: 'pitch' },
    ],
    voice: { mode: 'poly', glide: 0, vel: 0.5, voices: 8 },
    fx: {
      drive: { on: false, amt: 0.3, tone: 0.7 },
      chorus: { on: false, rate: 0.3, depth: 0.5, mix: 0.4 },
      phaser: { on: false, rate: 0.25, depth: 0.6, fb: 0.4, mix: 0.5 },
      delay: { on: false, div: 3, fb: 0.35, mix: 0.25, ping: true },
      reverb: { on: false, size: 0.5, mix: 0.25 },
      eq: { low: 0, mid: 0, high: 0 },
    },
    master: 0.8, gain: 1,
  });
  S.mergePatch = function (p) {
    const d = S.defaultPatch();
    const deep = (a, b) => {
      if (Array.isArray(a)) return a.map((x, i) => (b && b[i] != null ? deep(x, b[i]) : x));
      if (a && typeof a === 'object') { const o = {}; Object.keys(a).forEach((k) => { o[k] = deep(a[k], b ? b[k] : undefined); }); if (b) Object.keys(b).forEach((k) => { if (!(k in o)) o[k] = b[k]; }); return o; }
      return b === undefined ? a : b;
    };
    return deep(d, p || {});
  };

  /* ---------- Hüllkurven mit Kurvenform ---------- */
  const N = 24;
  function curveA(from, to, c) { const a = new Float32Array(N); for (let i = 0; i < N; i++) { const x = i / (N - 1); a[i] = from + (to - from) * (1 - Math.pow(1 - x, 1 + 3 * c)); } return a; }
  function curveD(from, to, c) { const a = new Float32Array(N); for (let i = 0; i < N; i++) { const x = i / (N - 1); a[i] = to + (from - to) * Math.pow(1 - x, 1 + 4 * c); } return a; }
  /* A-D-S auf einen Parameter (0..scale), Release läuft separat über ein Gate */
  function schedADS(param, t, env, scale) {
    const A = tA(env.a), D = tD(env.d), sus = env.s * scale, c = env.curve || 0;
    param.cancelScheduledValues(t);
    param.setValueCurveAtTime(curveA(0, scale, c), t, A);
    param.setValueCurveAtTime(curveD(scale, sus, c), t + A + 0.0001, D);
  }
  function schedRelease(param, t, env) {
    const R = tD(env.r);
    param.setValueAtTime(1, t);
    param.setValueCurveAtTime(curveD(1, 0, env.curve || 0), t + 0.0001, R);
    return R;
  }
  S.envShape = { curveA, curveD };

  function silentWav() {
    const sr = 8000, n = 2000, bytes = new Uint8Array(44 + n * 2), v = new DataView(bytes.buffer);
    const ws = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    ws(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); ws(8, 'WAVE'); ws(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); ws(36, 'data'); v.setUint32(40, n * 2, true);
    let bin = ''; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return 'data:audio/wav;base64,' + btoa(bin);
  }
  function driveCurve(a) { const n = 2048, c = new Float32Array(n), k = 1 + a * 50, nm = Math.tanh(k); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(x * k) / nm; } return c; }
  function makeIR(ctx, sec) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * sec)), b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    return b;
  }

  /* ---------- Engine ---------- */
  class Engine {
    // opts (optional): { ctx, dest, offline } – Engine läuft in einem fremden AudioContext (z. B. BUMBUM Beat)
    constructor(opts) { this.opts = opts || {}; this.voices = []; this.bpm = 120; this.patch = S.defaultPatch(); this.ready = false; this.lastNote = null; }

    unlock() {
      if (this.opts.ctx) { this.ctx = this.opts.ctx; return this.ctx; }
      const R = window.BBRack;
      if (R && R.hosted) { if (!this.ctx) this.ctx = R.host.ctx; try { this.ctx.resume(); } catch (e) { /* */ } return this.ctx; }
      if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* */ }
      try { this.ctx.resume(); } catch (e) { /* */ }
      try { const b = this.ctx.createBuffer(1, 1, 22050), s = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.ctx.destination); s.start(0); } catch (e) { /* */ }
      // iOS: stilles <audio>-Element schaltet die Audio-Session auf Wiedergabe (Stummschalter)
      try {
        if (!this.silentEl) {
          const el = this.silentEl = document.createElement('audio');
          el.src = silentWav(); el.loop = true; el.setAttribute('playsinline', ''); el.volume = 0.01;
          document.body.appendChild(el);
        }
        const pr = this.silentEl.play(); if (pr && pr.catch) pr.catch(() => {});
      } catch (e) { /* */ }
      if (this.mediaRoute && this.routeEl && this.routeEl.paused) { const pr = this.routeEl.play(); if (pr && pr.catch) pr.catch(() => {}); }
      return this.ctx;
    }

    /* Stumm-Umgehung: Ausgabe über ein <audio>-Element (läuft wie ein Video, ignoriert den Stummschalter) */
    setMediaRoute(on) {
      if (!this.ready) return;
      if (!this.mediaDest) this.mediaDest = this.ctx.createMediaStreamDestination();
      if (!this.routeEl) { const el = this.routeEl = document.createElement('audio'); el.setAttribute('playsinline', ''); el.autoplay = true; document.body.appendChild(el); }
      try { this.analyser.disconnect(); } catch (e) { /* */ }
      if (on) {
        this.analyser.connect(this.mediaDest);
        this.routeEl.srcObject = this.mediaDest.stream;
        const pr = this.routeEl.play(); if (pr && pr.catch) pr.catch(() => {});
      } else { this.analyser.connect(this.ctx.destination); this.routeEl.pause(); }
      this.mediaRoute = on; this._drift = null;
      if (on && !this._driftT) {
        // Safari spielt Streams minimal zu langsam ab → bei Verzug neu synchronisieren
        this._driftT = setInterval(() => {
          if (!this.mediaRoute || this.routeEl.paused) { this._drift = null; return; }
          const now = { c: this.ctx.currentTime, e: this.routeEl.currentTime };
          if (!this._drift) { this._drift = now; return; }
          if (now.e === this._drift.e) return;
          if ((now.c - this._drift.c) - (now.e - this._drift.e) > 0.05) { this.routeEl.srcObject = null; this.routeEl.srcObject = this.mediaDest.stream; this.routeEl.play().catch(() => {}); this._drift = null; }
        }, 2000);
      }
    }

    init() {
      const ctx = this.unlock();
      if (this.ready) return;
      const sr = ctx.sampleRate;
      this.noise = ctx.createBuffer(1, sr * 2, sr);
      const nd = this.noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      const g = () => ctx.createGain();

      this.bus = g(); this.bus.gain.value = 0.6;
      // --- Effektkette ---
      const stage = (build) => {
        const st = { in: g(), out: g(), dry: g(), wet: g() };
        st.in.connect(st.dry); st.dry.connect(st.out);
        const w = build(st); st.in.connect(w.input); w.output.connect(st.wet); st.wet.connect(st.out);
        st.wet.gain.value = 0; Object.assign(st, w); return st;
      };
      this.fx = {};
      this.fx.drive = stage(() => { const ws = ctx.createWaveShaper(), lp = ctx.createBiquadFilter(), mk = g(); ws.oversample = '4x'; lp.type = 'lowpass'; ws.connect(lp); lp.connect(mk); mk.gain.value = 0.8; return { input: ws, output: mk, ws, lp }; });
      this.fx.chorus = stage(() => {
        const inp = g(), m = ctx.createChannelMerger(2), out = g();
        const mk = (rate, ch) => { const d = ctx.createDelay(0.1), l = ctx.createOscillator(), lg = g(); d.delayTime.value = 0.016; l.frequency.value = rate; lg.gain.value = 0.004; l.connect(lg); lg.connect(d.delayTime); l.start(); inp.connect(d); d.connect(m, 0, ch); return { l, lg }; };
        const a = mk(0.7, 0), b = mk(0.93, 1); m.connect(out);
        return { input: inp, output: out, mods: [a, b] };
      });
      this.fx.phaser = stage(() => {
        const inp = g(), out = g(), fb = g(), lfo = ctx.createOscillator(), lg = g();
        const aps = [0, 1, 2, 3].map(() => { const f = ctx.createBiquadFilter(); f.type = 'allpass'; f.frequency.value = 800; f.Q.value = 0.6; lfo.connect(lg); lg.connect(f.frequency); return f; });
        inp.connect(aps[0]); for (let i = 0; i < 3; i++) aps[i].connect(aps[i + 1]); aps[3].connect(out); aps[3].connect(fb); fb.connect(aps[0]);
        lg.gain.value = 600; lfo.frequency.value = 0.3; lfo.start();
        return { input: inp, output: out, fb, lfo, lg, aps };
      });
      this.fx.delay = stage(() => {
        const inp = g(), out = g(), dl = ctx.createDelay(4), dr = ctx.createDelay(4), fl = g(), fr = g(), lp = ctx.createBiquadFilter(), m = ctx.createChannelMerger(2), mono = g();
        lp.type = 'lowpass'; lp.frequency.value = 5000;
        inp.connect(lp); lp.connect(dl); dl.connect(fl); fl.connect(dr); dr.connect(fr); fr.connect(dl);
        dl.connect(m, 0, 0); dr.connect(m, 0, 1); m.connect(out);
        return { input: inp, output: out, dl, dr, fl, fr, mono };
      });
      this.fx.reverb = stage(() => { const cv = ctx.createConvolver(), out = g(); cv.buffer = makeIR(ctx, 2.5); cv.connect(out); out.gain.value = 1.3; return { input: cv, output: out, cv }; });
      this.eq = { low: ctx.createBiquadFilter(), mid: ctx.createBiquadFilter(), high: ctx.createBiquadFilter() };
      this.eq.low.type = 'lowshelf'; this.eq.low.frequency.value = 140;
      this.eq.mid.type = 'peaking'; this.eq.mid.frequency.value = 1000; this.eq.mid.Q.value = 0.8;
      this.eq.high.type = 'highshelf'; this.eq.high.frequency.value = 6000;
      this.master = g();
      this.limiter = ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -3; this.limiter.ratio.value = 12; this.limiter.attack.value = 0.002; this.limiter.release.value = 0.1;
      this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 2048;
      const f = this.fx;
      this.bus.connect(f.drive.in); f.drive.out.connect(f.chorus.in); f.chorus.out.connect(f.phaser.in);
      f.phaser.out.connect(f.delay.in); f.delay.out.connect(f.reverb.in); f.reverb.out.connect(this.eq.low);
      this.eq.low.connect(this.eq.mid); this.eq.mid.connect(this.eq.high); this.eq.high.connect(this.master);
      this.master.connect(this.limiter); this.limiter.connect(this.analyser);
      this.analyser.connect(this.opts.dest || (window.BBRack && window.BBRack.hosted ? window.BBRack.host.input(window.BBRack.ch) : ctx.destination));

      // --- globale LFOs ---
      this.lfo = [0, 1].map(() => { const out = g(); out.gain.value = 1; return { out, src: null, wave: null }; });
      this.ready = true;
      this.apply(this.patch);
    }

    _lfoSource(i) {
      const L = this.patch.lfo[i], lf = this.lfo[i], ctx = this.ctx;
      const hz = S.lfoHz(L, this.bpm);
      if (lf.wave !== L.wave) {
        if (lf.src) { try { lf.src.stop(); lf.src.disconnect(); } catch (e) { /* */ } }
        if (L.wave === 'sh') {
          const steps = 16, len = steps * 64, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
          for (let s = 0; s < steps; s++) { const v = Math.random() * 2 - 1; for (let k = 0; k < 64; k++) d[s * 64 + k] = v; }
          const src = ctx.createBufferSource(); src.buffer = b; src.loop = true; src.start(); lf.src = src;
        } else {
          const o = ctx.createOscillator(); o.type = { sine: 'sine', tri: 'triangle', saw: 'sawtooth', square: 'square' }[L.wave] || 'sine'; o.start(); lf.src = o;
        }
        lf.src.connect(lf.out); lf.wave = L.wave;
      }
      if (L.wave === 'sh') lf.src.playbackRate.setTargetAtTime(hz * 64 / ctx.sampleRate, ctx.currentTime, 0.02);
      else lf.src.frequency.setTargetAtTime(hz, ctx.currentTime, 0.02);
    }

    setBpm(b) { this.bpm = clamp(b, 30, 300); if (this.ready) this.apply(this.patch); }

    apply(p) {
      this.patch = p;
      if (!this.ready) return;
      const ctx = this.ctx, t = ctx.currentTime, F = p.fx, f = this.fx;
      const set = (param, v) => param.setTargetAtTime(v, t, 0.02);
      const onoff = (st, on, mix, replace) => { set(st.wet.gain, on ? mix : 0); set(st.dry.gain, on && replace ? 0 : 1); };
      f.drive.ws.curve = driveCurve(F.drive.amt); set(f.drive.lp.frequency, 1500 + F.drive.tone * 16000);
      onoff(f.drive, F.drive.on, 1, true);
      f.chorus.mods.forEach((m, k) => { set(m.l.frequency, (0.1 + F.chorus.rate * 3) * (k ? 1.31 : 1)); set(m.lg.gain, 0.0005 + F.chorus.depth * 0.007); });
      onoff(f.chorus, F.chorus.on, F.chorus.mix);
      set(f.phaser.lfo.frequency, 0.05 + F.phaser.rate * 4); set(f.phaser.lg.gain, 100 + F.phaser.depth * 1400); set(f.phaser.fb.gain, F.phaser.fb * 0.75);
      onoff(f.phaser, F.phaser.on, F.phaser.mix);
      const dt = Math.min(3.9, (60 / this.bpm) * S.DELAY_DIVS[clamp(F.delay.div | 0, 0, S.DELAY_DIVS.length - 1)][0]);
      set(f.delay.dl.delayTime, dt); set(f.delay.dr.delayTime, F.delay.ping ? dt : dt);
      set(f.delay.fl.gain, F.delay.ping ? Math.sqrt(F.delay.fb) : F.delay.fb); set(f.delay.fr.gain, F.delay.ping ? Math.sqrt(F.delay.fb) : 0);
      onoff(f.delay, F.delay.on, F.delay.mix);
      if (this._revSize !== F.reverb.size) {
        this._revSize = F.reverb.size; clearTimeout(this._revT);
        const ir = () => { f.reverb.cv.buffer = makeIR(ctx, 0.6 + F.reverb.size * 5.4); };
        if (!f.reverb.cv.buffer || this.opts.offline) ir(); else this._revT = setTimeout(ir, 120);
      }
      onoff(f.reverb, F.reverb.on, F.reverb.mix);
      set(this.eq.low.gain, F.eq.low * 12); set(this.eq.mid.gain, F.eq.mid * 12); set(this.eq.high.gain, F.eq.high * 12);
      set(this.master.gain, p.master * p.master);
      this._lfoSource(0); this._lfoSource(1);
      this.voices.forEach((v) => v.live(p));
    }

    /* ---------- Noten ---------- */
    noteOn(note, vel, time, dur, opts) {
      if (!this.ready) return null;
      const p = this.patch, t = Math.max(time || 0, this.ctx.currentTime);
      const slide = opts && opts.slide;
      if (p.voice.mode !== 'poly') {
        const cur = this.voices.find((v) => !v.dead && (v.held || (v.relAt != null && v.relAt > t)));
        if (cur && (p.voice.mode === 'legato' || slide)) { cur.glideTo(note, t, slide); if (dur != null) cur.release(t + dur); return cur; }
        this.voices.forEach((v) => { if (!v.dead) v.kill(t); });
      } else {
        const alive = this.voices.filter((v) => !v.dead);
        const max = clamp(p.voice.voices | 0, 1, 16);
        if (alive.length >= max) alive.slice(0, alive.length - max + 1).forEach((v) => v.kill(t));
      }
      const v = new Voice(this, note, vel, t);
      this.voices.push(v);
      this.lastNote = note;
      if (dur != null) v.release(t + Math.max(0.01, dur));
      return v;
    }
    noteOff(voice, time) { if (voice && !voice.dead) voice.release(Math.max(time || 0, this.ctx.currentTime)); }
    allOff() { // sofort stumm – auch Stimmen, deren Ende erst in der Zukunft geplant war
      if (!this.ready) return; const t = this.ctx.currentTime;
      this.voices.forEach((v) => { v.dead = false; v.kill(t); });
      this.voices = [];
    }
    now() { return this.ctx ? this.ctx.currentTime : 0; }
    // Engine abbauen (laufende LFO-Oszillatoren stoppen, Ausgang trennen)
    dispose() {
      if (!this.ready) return;
      this.allOff(); clearTimeout(this._revT);
      const stop = (n) => { try { n.stop(); } catch (e) { /* */ } };
      if (this.fx.chorus.mods) this.fx.chorus.mods.forEach((m) => stop(m.l));
      if (this.fx.phaser.lfo) stop(this.fx.phaser.lfo);
      this.lfo.forEach((l) => { if (l.src) stop(l.src); });
      try { this.analyser.disconnect(); } catch (e) { /* */ }
      this.ready = false;
    }
  }

  /* ---------- Stimme ---------- */
  class Voice {
    constructor(E, note, vel, t) {
      const ctx = E.ctx, p = E.patch;
      this.E = E; this.note = note; this.vel = vel; this.t = t; this.held = true; this.dead = false;
      this.srcs = []; this.taps = []; this.detunes = []; this.freqs = []; this.pwDelays = [];
      const g = () => ctx.createGain();
      const velAmt = 1 - p.voice.vel + p.voice.vel * vel;
      const glideT = p.voice.glide > 0.01 && E.lastNote != null ? 0.003 + p.voice.glide * p.voice.glide * 0.8 : 0;
      const from = glideT ? E.lastNote : note;
      this.glideT = glideT;

      this.pan = ctx.createStereoPanner(); this.pan.connect(E.bus);
      this.trem = g(); this.trem.connect(this.pan);
      this.gate = g(); this.gate.connect(this.trem);
      this.amp = g(); this.amp.gain.value = 0; this.amp.connect(this.gate);
      this.mix = g(); this.mix.gain.value = 0.45;

      // Filter
      const F = p.flt;
      this.filters = [];
      let node = this.mix;
      const stages = F.slope === 24 ? 2 : 1;
      for (let i = 0; i < stages; i++) { const f = ctx.createBiquadFilter(); node.connect(f); node = f; this.filters.push(f); }
      if (F.drive > 0.02) { const ws = ctx.createWaveShaper(); ws.curve = driveCurve(F.drive * 0.8); const cmp = g(); cmp.gain.value = 1 - F.drive * 0.4; node.connect(ws); ws.connect(cmp); node = cmp; }
      node.connect(this.amp);
      this.setFilter(p, true);
      this.filters.forEach((f) => { f.detune.value = vel * F.vel * 2400; });

      // Oszillatoren
      const f1 = mtof(note + p.osc[0].oct * 12 + p.osc[0].semi);
      p.osc.forEach((O, oi) => {
        if (!O.on || O.level < 0.01) return;
        const semis = O.oct * 12 + O.semi;
        const uni = clamp(O.uni | 0, 1, 7);
        const lvl = g(); lvl.gain.value = (O.level / Math.sqrt(uni)) * 0.9;
        const opan = ctx.createStereoPanner(); opan.pan.value = O.pan || 0;
        lvl.connect(opan); opan.connect(this.mix);
        for (let k = 0; k < uni; k++) {
          const cents = O.fine + (uni > 1 ? (k / (uni - 1) - 0.5) * 2 * O.det * 50 : 0);
          if (O.wave === 'noise') { const n = ctx.createBufferSource(); n.buffer = E.noise; n.loop = true; n.connect(lvl); this.srcs.push(n); continue; }
          const o = ctx.createOscillator();
          o.frequency.setValueAtTime(mtof(from + semis), t);
          if (glideT) o.frequency.exponentialRampToValueAtTime(mtof(note + semis), t + glideT);
          o.detune.value = cents;
          this.freqs.push({ o, semis }); this.detunes.push(o.detune); this.srcs.push(o);
          if (O.wave === 'pulse') {
            // Pulse = Saw − verzögerte Saw → Pulsbreite über Delay-Zeit modulierbar (PWM)
            o.type = 'sawtooth';
            const d = ctx.createDelay(0.1), inv = g(); inv.gain.value = -1;
            const fr = mtof(note + semis);
            d.delayTime.value = clamp(O.pw, 0.05, 0.95) / fr;
            o.connect(lvl); o.connect(d); d.connect(inv); inv.connect(lvl);
            this.pwDelays.push({ d, fr });
          } else {
            o.type = { sine: 'sine', tri: 'triangle', saw: 'sawtooth', square: 'square' }[O.wave] || 'sawtooth';
            o.connect(lvl);
          }
        }
      });
      // FM: Sinus im Verhältnis von Osc 2 moduliert Osc 1
      this.fmGain = null;
      if (p.fm > 0.005 || (p.env.mod.dest === 'fm' && Math.abs(p.env.mod.amt) > 0.01) || p.lfo.some((L) => L.dest === 'fm' && L.depth > 0.01)) {
        const O2 = p.osc[1];
        const m = ctx.createOscillator(); m.frequency.value = mtof(note + O2.oct * 12 + O2.semi);
        const fg = g(); fg.gain.value = p.fm * p.fm * f1 * 8;
        m.connect(fg);
        this.freqs.filter((x, i) => i < clamp(p.osc[0].uni | 0, 1, 7)).forEach((x) => fg.connect(x.o.frequency));
        this.srcs.push(m); this.fmGain = fg; this.f1 = f1;
      }
      // Sub & Noise
      if (p.sub.level > 0.01) {
        const s = ctx.createOscillator(); s.type = p.sub.wave === 'square' ? 'square' : 'sine';
        const semis = p.osc[0].oct * 12 + (p.sub.oct || -1) * 12;
        s.frequency.setValueAtTime(mtof(from + semis), t); if (glideT) s.frequency.exponentialRampToValueAtTime(mtof(note + semis), t + glideT);
        const sg = g(); sg.gain.value = p.sub.level * 0.8; s.connect(sg); sg.connect(this.mix);
        this.srcs.push(s); this.freqs.push({ o: s, semis }); this.detunes.push(s.detune);
      }
      if (p.noise > 0.01) { const n = ctx.createBufferSource(); n.buffer = E.noise; n.loop = true; const ng = g(); ng.gain.value = p.noise * 0.6; n.connect(ng); ng.connect(this.mix); this.srcs.push(n); }

      // Hüllkurven
      schedADS(this.amp.gain, t, p.env.amp, velAmt * 0.9 * (p.gain || 1));
      this.envSrcs = [];
      const envTo = (envDef, targets) => {
        if (!targets.length) return;
        const cs = ctx.createConstantSource(), ads = g(), rel = g();
        cs.connect(ads); ads.connect(rel);
        targets.forEach(([param, scale]) => { const sc = g(); sc.gain.value = scale; rel.connect(sc); sc.connect(param); });
        schedADS(ads.gain, t, envDef, 1);
        this.srcs.push(cs); this.envSrcs.push({ rel, def: envDef });
      };
      if (Math.abs(F.env) > 0.01) envTo(p.env.flt, this.filters.map((f) => [f.detune, F.env * 8400]));
      const M = p.env.mod;
      if (Math.abs(M.amt) > 0.01) envTo(M, this.destParams(M.dest, M.amt, true));
      // LFOs
      p.lfo.forEach((L, i) => {
        if (L.depth < 0.01) return;
        if (L.dest === 'amp') { this.trem.gain.value = 1 - L.depth * 0.5; }
        this.destParams(L.dest, L.depth, false).forEach(([param, scale]) => {
          const tap = g(); tap.gain.value = scale; E.lfo[i].out.connect(tap); tap.connect(param); this.taps.push({ i, tap });
        });
      });

      this.srcs.forEach((s) => s.start(t));
      if (!this.srcs.length) { this.cleanup(); return; }
      let left = this.srcs.length;
      const done = () => { if (--left <= 0) this.cleanup(); };
      this.srcs.forEach((s) => { s.onended = done; });
    }

    destParams(dest, amt, isEnv) {
      const fr = this.f1 || mtof(this.note);
      switch (dest) {
        case 'pitch': return this.detunes.map((d) => [d, amt * (isEnv ? 2400 : amt * 1200)]);
        case 'cutoff': case 'cut2': return this.filters.map((f) => [f.detune, amt * 4800]);
        case 'amp': return [[this.trem.gain, amt * 0.5]];
        case 'pan': return [[this.pan.pan, amt]];
        case 'pw': return this.pwDelays.map((x) => [x.d.delayTime, amt * 0.42 / x.fr]);
        case 'fm': return this.fmGain ? [[this.fmGain.gain, amt * fr * 6]] : [];
        default: return [];
      }
    }

    setFilter(p, init) {
      const F = p.flt, ctx = this.E.ctx;
      const base = clamp(fCut(F.cut) * Math.pow(2, ((this.note - 60) / 12) * F.key), 20, 20000);
      const stages = this.filters.length;
      this.filters.forEach((f) => {
        f.type = F.type;
        const q = F.type === 'lowpass' || F.type === 'highpass' ? 0.5 + F.res * F.res * (stages === 2 ? 13 : 22) : 0.6 + F.res * 12;
        if (init) { f.frequency.value = base; f.Q.value = q; } else { f.frequency.setTargetAtTime(base, ctx.currentTime, 0.015); f.Q.setTargetAtTime(q, ctx.currentTime, 0.015); }
      });
    }

    live(p) {
      if (this.dead) return;
      this.setFilter(p, false);
      // LFO-Tiefen nachziehen
      this.taps.forEach(({ i, tap }) => {
        const L = p.lfo[i];
        const pr = this.destParams(L.dest, L.depth, false)[0];
        if (pr) tap.gain.setTargetAtTime(pr[1], this.E.ctx.currentTime, 0.02);
      });
    }

    glideTo(note, t, slide) {
      const p = this.E.patch, gt = Math.max(slide ? 0.06 : 0, 0.003 + p.voice.glide * p.voice.glide * 0.8);
      if (this.relAt != null) {
        // laufendes Release aufheben (Slide/Legato)
        this.gate.gain.cancelScheduledValues(t); this.gate.gain.setValueAtTime(1, t);
        this.envSrcs.forEach(({ rel }) => { rel.gain.cancelScheduledValues(t); rel.gain.setValueAtTime(1, t); });
        this.relAt = null;
      }
      this.freqs.forEach(({ o, semis }) => { o.frequency.cancelScheduledValues(t); o.frequency.setValueAtTime(o.frequency.value, t); o.frequency.exponentialRampToValueAtTime(mtof(note + semis), t + gt); });
      this.note = note; this.held = true;
    }

    release(t) {
      if (this.dead || this.relAt != null) return;
      this.held = false; this.relAt = t;
      const p = this.E.patch;
      const R = schedRelease(this.gate.gain, t, p.env.amp);
      this.envSrcs.forEach(({ rel, def }) => schedRelease(rel.gain, t, def));
      const end = t + R + 0.05;
      this.srcs.forEach((s) => { try { s.stop(end); } catch (e) { /* */ } });
    }

    kill(t) {
      if (this.dead) return;
      this.held = false;
      try { this.gate.gain.cancelScheduledValues(t); this.gate.gain.setTargetAtTime(0, t, 0.006); }
      catch (e) { try { this.gate.gain.cancelAndHoldAtTime(t); this.gate.gain.setTargetAtTime(0, t, 0.006); } catch (e2) { /* Release läuft schon */ } }
      this.srcs.forEach((s) => { try { s.stop(t + 0.05); } catch (e) { /* */ } });
      this.dead = true;
    }

    cleanup() {
      this.dead = true;
      try { this.pan.disconnect(); } catch (e) { /* */ }
      this.taps.forEach(({ i, tap }) => { try { this.E.lfo[i].out.disconnect(tap); } catch (e) { /* */ } });
      this.taps = [];
      const vs = this.E.voices, k = vs.indexOf(this); if (k >= 0) vs.splice(k, 1);
    }
  }

  S.Engine = Engine;
})();
