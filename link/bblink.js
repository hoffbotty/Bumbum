'use strict';
/* BUMBUM Link – gemeinsames Protokoll, mit dem BUMBUM-Apps sich verbinden.
   Transporte: BroadcastChannel (mehrere Fenster/Tabs derselben Seite) und
   postMessage (eingebettete Module im iframe ↔ Host).
   Nachrichten: hello · bye · note · clock · param · preset · volume
   Zeitangaben "at" sind absolute Zeit in ms (performance.timeOrigin-Basis), damit
   Sender und Empfänger trotz eigener AudioContexts im gleichen Moment klingen. */
(function (root) {
  const VERSION = 1;
  const uid = () => Math.random().toString(36).slice(2, 9);
  const epochNow = () => performance.timeOrigin + performance.now();

  function ctxToEpoch(ctx, t) {
    try {
      const ts = ctx.getOutputTimestamp && ctx.getOutputTimestamp();
      if (ts && ts.performanceTime > 0) return performance.timeOrigin + ts.performanceTime + (t - ts.contextTime) * 1000;
    } catch (e) { /* */ }
    return epochNow() + (t - ctx.currentTime) * 1000;
  }
  function epochToCtx(ctx, at) {
    try {
      const ts = ctx.getOutputTimestamp && ctx.getOutputTimestamp();
      if (ts && ts.performanceTime > 0) return ts.contextTime + (at - performance.timeOrigin - ts.performanceTime) / 1000;
    } catch (e) { /* */ }
    return ctx.currentTime + (at - epochNow()) / 1000;
  }

  class Link {
    constructor(o) {
      this.id = uid();
      this.name = o.name || 'Modul';
      this.kind = o.kind || 'module';
      this.info = o.info || {};
      this.handlers = {};
      this.peers = new Map();
      this.frames = new Set();
      this.seen = [];
      this.parentWin = window.parent && window.parent !== window ? window.parent : (window.opener || null);
      try { this.bc = new BroadcastChannel('bumbum-link-v1'); this.bc.onmessage = (e) => this._recv(e.data); } catch (e) { this.bc = null; }
      window.addEventListener('message', (e) => { const d = e.data; if (d && d.__bblink === VERSION) this._recv(d, e.source); });
      window.addEventListener('pagehide', () => this.send('bye', {}));
      this._hb = setInterval(() => { this.hello(false); this._prune(); }, 3000);
      setTimeout(() => this.hello(true), 50);
    }
    setInfo(info) { Object.assign(this.info, info); this.hello(false); }
    attach(win) { if (win) { this.frames.add(win); this.hello(true); } }
    detach(win) { this.frames.delete(win); }
    send(type, data, to) {
      const m = { __bblink: VERSION, mid: uid(), from: this.id, name: this.name, kind: this.kind, to: to || '*', type, data: data || {}, ts: epochNow() };
      if (this.bc) { try { this.bc.postMessage(m); } catch (e) { /* */ } }
      if (this.parentWin) { try { this.parentWin.postMessage(m, '*'); } catch (e) { /* */ } }
      this.frames.forEach((f) => { try { f.postMessage(m, '*'); } catch (e) { this.frames.delete(f); } });
      return m;
    }
    on(type, fn) { (this.handlers[type] = this.handlers[type] || []).push(fn); return this; }
    _emit(type, a, b) { (this.handlers[type] || []).forEach((f) => { try { f(a, b); } catch (e) { console.error(e); } }); }
    _recv(m, src) {
      if (!m || m.from === this.id) return;
      if (m.to !== '*' && m.to !== this.id) return;
      if (this.seen.includes(m.mid)) return; // gleiche Nachricht über zwei Wege
      this.seen.push(m.mid); if (this.seen.length > 300) this.seen.shift();
      if (m.type === 'hello') {
        const isNew = !this.peers.has(m.from);
        this.peers.set(m.from, { id: m.from, name: m.name, kind: m.kind, info: m.data.info || {}, last: Date.now(), src });
        if (m.data.ask) this.hello(false);
        if (isNew) this._emit('peers', this.peerList());
        else this._emit('peerinfo', this.peers.get(m.from));
      } else if (m.type === 'bye') {
        if (this.peers.delete(m.from)) this._emit('peers', this.peerList());
      } else if (this.peers.has(m.from)) this.peers.get(m.from).last = Date.now();
      this._emit(m.type, m.data, m);
      this._emit('*', m.data, m);
    }
    _prune() {
      const now = Date.now(); let ch = false;
      this.peers.forEach((p, k) => { if (now - p.last > 9000) { this.peers.delete(k); ch = true; } });
      if (ch) this._emit('peers', this.peerList());
    }
    peerList() { return Array.from(this.peers.values()); }
    hello(ask) { this.send('hello', { info: this.info, ask: !!ask }); }

    /* Komfort */
    note(ch, note, vel, dur, at, id) { return this.send('note', { ch, note, vel, dur: dur == null ? null : dur, at: at || epochNow(), id: id || null, on: true }); }
    noteOff(ch, note, at, id) { return this.send('note', { ch, note, at: at || epochNow(), id: id || null, on: false }); }
    clock(cmd, bpm, at, extra) { return this.send('clock', Object.assign({ cmd, bpm, at: at || epochNow() }, extra || {})); }
  }

  root.BBLink = { create: (o) => new Link(o), epochNow, ctxToEpoch, epochToCtx, VERSION };
})(window);
