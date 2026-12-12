'use strict';
/* BUMBUM – Module & Link: Spuren an externe Module (z. B. BB-1 Synth) schicken */
(function (BB) {
  const $ = BB.$, $$ = BB.$$;
  const M = BB.Modules = { frames: [], active: null };
  const L = M.link = window.BBLink.create({ name: 'BUMBUM', kind: 'host', info: { app: 'groovebox' } });
  const uid = () => Math.random().toString(36).slice(2, 9);
  const ctxEpoch = (t) => window.BBLink.ctxToEpoch(BB.Audio.ctx, t);

  /* Noten einer Spur an einen Link-Kanal senden */
  M.note = function (part, ch, t, midi, vel, dur) {
    const id = dur == null ? uid() : null;
    L.note(ch, midi, vel, dur, ctxEpoch(t), id);
    return { release(tr) { if (id) L.noteOff(ch, midi, ctxEpoch(tr || BB.Audio.now()), id); } };
  };

  /* Takt an alle Module */
  BB.on('transport', () => {
    if (!BB.Audio.ready) return;
    if (BB.Seq.playing) L.clock('start', BB.project.bpm, ctxEpoch(BB.Seq.startAt || BB.Audio.now()));
    else L.clock('stop', BB.project.bpm);
  });
  BB.on('bpm', () => L.clock('bpm', BB.project.bpm));
  L.on('peers', () => { renderPeers(); renderStatus(); });

  /* ---------- eingebettete Module (Rack) ---------- */
  const store = () => { try { return JSON.parse(localStorage.getItem('bb-modules') || '[]'); } catch (e) { return []; } };
  const persist = () => { try { localStorage.setItem('bb-modules', JSON.stringify(M.frames.map((f) => ({ type: f.type, ch: f.ch })))); } catch (e) { /* */ } };

  function addFrame(type, ch, show) {
    const box = $('#mdFrames');
    const f = document.createElement('iframe');
    f.className = 'md-frame'; f.allow = 'autoplay; midi'; f.title = 'BB-1 Synth Kanal ' + ch;
    f.src = `synth.html?embed=1&ch=${ch}`;
    box.appendChild(f);
    const rec = { type, ch, el: f, id: uid() };
    f.addEventListener('load', () => L.attach(f.contentWindow));
    M.frames.push(rec);
    if (show) M.active = rec.id;
    persist(); renderRack();
    return rec;
  }
  function removeFrame(id) {
    const i = M.frames.findIndex((f) => f.id === id); if (i < 0) return;
    const r = M.frames[i];
    L.detach(r.el.contentWindow); r.el.remove(); M.frames.splice(i, 1);
    // Spuren auf diesem Kanal wieder intern spielen, wenn kein anderes Modul ihn nutzt
    if (!M.frames.some((f) => f.ch === r.ch)) BB.project.parts.forEach((p) => { if (p.out === r.ch) p.out = 0; });
    if (M.active === id) M.active = M.frames.length ? M.frames[0].id : null;
    persist(); BB.save(); renderRack(); renderRouting();
  }
  function freeChannel() { for (let c = 1; c <= 8; c++) if (!M.frames.some((f) => f.ch === c)) return c; return 1; }

  function renderRack() {
    const tabs = $('#mdTabs'); tabs.innerHTML = '';
    M.frames.forEach((f) => {
      const b = document.createElement('button'); b.className = 'chip' + (f.id === M.active ? ' on' : '');
      b.style.setProperty('--c', 'var(--acc)');
      b.textContent = `BB-1 · K${f.ch}`;
      b.addEventListener('click', () => { M.active = f.id; renderRack(); });
      const x = document.createElement('span'); x.className = 'md-x'; x.textContent = ' ✕';
      x.addEventListener('click', (e) => { e.stopPropagation(); if (confirm(`Modul BB-1 auf Kanal ${f.ch} entfernen?`)) removeFrame(f.id); });
      b.appendChild(x); tabs.appendChild(b);
    });
    M.frames.forEach((f) => { f.el.hidden = f.id !== M.active; });
    $('#mdEmpty').hidden = M.frames.length > 0;
    renderStatus();
  }
  function renderStatus() {
    const n = L.peerList().filter((p) => p.kind !== 'host').length;
    const s = $('#mdStatus'); if (s) s.textContent = n ? `${n} Modul${n > 1 ? 'e' : ''} verbunden` : 'Kein Modul verbunden';
    const t = $('#openModules'); if (t) t.textContent = n ? `🔌 Module (${n})` : '🔌 Module';
  }
  function renderPeers() {
    const box = $('#mdPeers'); if (!box) return;
    box.innerHTML = '';
    L.peerList().filter((p) => p.kind !== 'host').forEach((p) => {
      const e = document.createElement('span'); e.className = 'md-peer mono';
      e.textContent = `${p.name} · K${p.info && p.info.ch ? p.info.ch : '?'}${p.info && p.info.preset ? ' · ' + p.info.preset : ''}`;
      box.appendChild(e);
    });
    renderRouting();
  }
  function channelsAvailable() {
    const set = new Set(M.frames.map((f) => f.ch));
    L.peerList().forEach((p) => { if (p.info && p.info.ch) set.add(+p.info.ch); });
    return set;
  }
  function renderRouting() {
    const box = $('#mdRouting'); if (!box) return;
    box.innerHTML = '';
    const avail = channelsAvailable();
    BB.project.parts.forEach((p, i) => {
      const r = document.createElement('div'); r.className = 'md-route';
      const n = document.createElement('span'); n.className = 'md-rn'; n.style.setProperty('--c', BB.PART_COLORS[i]);
      n.textContent = `${String(i + 1).padStart(2, '0')} ${p.soundName || p.engine}`;
      const sel = document.createElement('select');
      const o0 = document.createElement('option'); o0.value = 0; o0.textContent = 'Intern'; sel.appendChild(o0);
      for (let c = 1; c <= 8; c++) { const o = document.createElement('option'); o.value = c; o.textContent = `→ Link K${c}${avail.has(c) ? ' ●' : ''}`; sel.appendChild(o); }
      sel.value = p.out || 0;
      sel.addEventListener('change', () => { p.out = +sel.value; BB.save(); BB.emit('routing'); });
      r.append(n, sel); box.appendChild(r);
    });
  }

  M.init = function () {
    BB.on('open:moduleOverlay', () => {
      if (!M._restored) { M._restored = true; store().forEach((m) => addFrame(m.type, m.ch, false)); if (M.frames.length && !M.active) M.active = M.frames[0].id; }
      renderRack(); renderPeers(); renderRouting();
    });
    $('#openModules').addEventListener('click', () => BB.UI.open('moduleOverlay'));
    $('#mdAdd').addEventListener('click', () => {
      const ch = freeChannel();
      addFrame('bb1', ch, true);
      // Komfort: gewählte Spur gleich auf das neue Modul legen, wenn sie ein Synth ist
      const p = BB.UI.curPart();
      if (!p.out && BB.isSynth(p.engine)) { p.out = ch; BB.save(); }
      renderRouting();
      BB.UI.toast(`BB-1 auf Kanal ${ch} – im Modul einmal „Synth aktivieren“ tippen`, 3500);
    });
    $('#mdWindow').addEventListener('click', () => { window.open('synth.html', '_blank'); });
    BB.on('notes', () => {}); // Platzhalter für spätere Pattern-Übergabe
    renderStatus();
  };
})(window.BB);
