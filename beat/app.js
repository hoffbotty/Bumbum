'use strict';
/* BUMBUM Beat – Step-Sequencer (16 Steps, 4/4) mit Wisch-Tempo und Sound-Bibliothek je Spur. */
(function () {
  const D = window.BBD, B = window.BEAT;
  const $ = (q, r) => (r || document).querySelector(q);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const NSTEP = 16, KEY = 'bbbeat-v1';
  const E = new D.Engine();

  /* ---------- Zustand ---------- */
  const fromPreset = (p) => ({
    bpm: p.bpm, title: p.name, tip: p.tip,
    rows: p.rows.map((id, i) => ({ snd: id, vol: 0.8, mute: false, steps: Array.from({ length: NSTEP }, (_, k) => (p.pat[i] || '')[k] === 'x') })),
  });
  let ST = fromPreset(B.PRESETS[B.DEFAULT_PRESET]);
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (d && Array.isArray(d.rows) && d.rows.length) ST = Object.assign(ST, d);
  } catch (e) { /* */ }
  let saveT = 0;
  const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) { /* */ } }, 250); };

  /* ---------- Samples (vorab laden, einmal dekodieren) ---------- */
  const BUF = {};
  const decoder = (() => { try { const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext; return new OC(1, 1, 44100); } catch (e) { return null; } })();
  function loadBuf(url) {
    if (!BUF[url]) {
      BUF[url] = fetch(url).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
        .then((a) => new Promise((res, rej) => { const ctx = decoder || E.ctx; const p = ctx.decodeAudioData(a, res, rej); if (p && p.then) p.then(res, rej); }))
        .catch((e) => { delete BUF[url]; console.warn('Sample', url, e); return null; });
    }
    return BUF[url];
  }
  const urlOf = (s) => s.track.engine === 'sample' && s.track.sample.url;
  // zuerst die Sounds der Spuren, dann den Rest der Bibliothek im Hintergrund
  ST.rows.forEach((r) => { const u = urlOf(B.sound(r.snd)); if (u) loadBuf(u); });
  setTimeout(() => B.SOUNDS.forEach((s) => { const u = urlOf(s); if (u) loadBuf(u); }), 800);

  /* ---------- Kit aus den Spuren bauen ---------- */
  function buildKit() {
    const tracks = D.TRACKS.map((_, i) => {
      const r = ST.rows[i]; if (!r) return D.defaultTrack('kick');
      const s = B.sound(r.snd), t = JSON.parse(JSON.stringify(s.track));
      t.level = (t.level == null ? 0.8 : t.level) * (r.vol / 0.8);
      return t;
    });
    return D.mergeKit({ tracks, comp: 0.5, revSize: 0.5, master: 0.85 });
  }
  async function applyKit() {
    if (!E.ready) return;
    E.apply(buildKit());
    await Promise.all(ST.rows.map(async (r, i) => {
      const u = urlOf(B.sound(r.snd)); if (!u) return;
      const b = await loadBuf(u);
      if (b && ST.rows[i] === r && urlOf(B.sound(r.snd)) === u) E.setRaw(i, b);
    }));
  }
  function ensureAudio() {
    E.unlock();
    if (!E.ready) { E.init(); E.setBpm(ST.bpm); applyKit(); }
  }

  /* ---------- Sequencer-Takt ---------- */
  const SQ = { playing: false, step: 0, next: 0, timer: 0, queue: [], ph: -1 };
  const stepDur = () => 60 / ST.bpm / 4;
  function tick() {
    const ahead = E.now() + 0.12;
    while (SQ.next < ahead) {
      const s = SQ.step % NSTEP;
      ST.rows.forEach((r, i) => { if (r.steps[s] && !r.mute) E.trigger(i, SQ.next, s % 4 === 0 ? 1 : 0.9); });
      SQ.queue.push({ t: SQ.next, s });
      SQ.next += stepDur(); // Tempo wirkt sofort beim nächsten Step
      SQ.step++;
    }
  }
  async function play() {
    ensureAudio();
    await applyKit();
    SQ.playing = true; SQ.step = 0; SQ.next = E.now() + 0.06; SQ.queue = [];
    clearInterval(SQ.timer); SQ.timer = setInterval(tick, 25); tick();
    $('#playBtn').classList.add('on');
  }
  function stop() {
    SQ.playing = false; clearInterval(SQ.timer); SQ.queue = []; SQ.ph = -1;
    $('#playBtn').classList.remove('on'); paintPh();
  }
  function frame() {
    if (SQ.playing) {
      let cur = null; while (SQ.queue.length && SQ.queue[0].t <= E.now()) cur = SQ.queue.shift();
      if (cur && cur.s !== SQ.ph) { SQ.ph = cur.s; paintPh(); }
    }
    requestAnimationFrame(frame);
  }

  /* ---------- Oberfläche ---------- */
  const seq = $('#seq');
  function cellsEl(rowIdx) {
    const wrap = document.createElement('div'); wrap.className = 'cells';
    for (let g = 0; g < 4; g++) {
      const grp = document.createElement('div'); grp.className = 'grp';
      for (let k = 0; k < 4; k++) {
        const s = g * 4 + k, c = document.createElement('div'); c.className = 'c'; c.dataset.s = s;
        if (rowIdx == null) { if (s % 4 === 0) c.textContent = s + 1; }
        else { c.dataset.r = rowIdx; if (ST.rows[rowIdx].steps[s]) c.classList.add('on'); }
        grp.appendChild(c);
      }
      wrap.appendChild(grp);
    }
    return wrap;
  }
  function render() {
    seq.innerHTML = '';
    const head = document.createElement('div'); head.className = 'row head';
    const sp = document.createElement('span'); sp.className = 'lab'; head.append(sp, cellsEl(null)); seq.appendChild(head);
    ST.rows.forEach((r, i) => {
      const row = document.createElement('div'); row.className = 'row' + (r.mute ? ' muted' : ''); row.dataset.r = i;
      const lab = document.createElement('button'); lab.className = 'lab' + (r.steps.some(Boolean) ? ' on' : '') + (r.mute ? ' muted' : '');
      const cat = B.CATS.find((c) => c.id === B.sound(r.snd).cat);
      lab.textContent = cat ? cat.label : 'SPUR'; lab.title = B.sound(r.snd).name + ' – tippen für Sound-Auswahl';
      lab.addEventListener('click', () => openSheet(i));
      row.append(lab, cellsEl(i)); seq.appendChild(row);
    });
    $('#title').textContent = ST.title || 'MEIN BEAT';
    $('#tip').textContent = ST.tip || '';
    $('#bpmNum').textContent = Math.round(ST.bpm);
    $('#bpm').setAttribute('aria-valuenow', Math.round(ST.bpm));
    paintPh();
  }
  function paintPh() {
    seq.querySelectorAll('.c.ph').forEach((c) => c.classList.remove('ph'));
    if (SQ.ph >= 0) seq.querySelectorAll(`.c[data-s="${SQ.ph}"]`).forEach((c) => c.classList.add('ph'));
  }
  function markEdited() { if (ST.title && !/\*$/.test(ST.title)) { /* Vorlage bleibt als Titel stehen */ } save(); }

  /* Schritte setzen: tippen oder über eine Reihe ziehen */
  let paint = null;
  seq.addEventListener('pointerdown', (e) => {
    const c = e.target.closest('.c[data-r]'); if (!c) return;
    ensureAudio();
    e.preventDefault(); seq.setPointerCapture(e.pointerId);
    const r = +c.dataset.r, s = +c.dataset.s, v = !ST.rows[r].steps[s];
    paint = { r, v }; setStep(r, s, v, c);
    if (v && !SQ.playing) E.trigger(r, E.now() + 0.01, 0.9);
  });
  seq.addEventListener('pointermove', (e) => {
    if (!paint) return;
    const el = document.elementFromPoint(e.clientX, e.clientY), c = el && el.closest && el.closest('.c[data-r]');
    if (c && +c.dataset.r === paint.r) setStep(paint.r, +c.dataset.s, paint.v, c);
  });
  const endPaint = () => { if (paint) { paint = null; render(); markEdited(); } };
  seq.addEventListener('pointerup', endPaint); seq.addEventListener('pointercancel', endPaint);
  function setStep(r, s, v, c) { if (ST.rows[r].steps[s] === v) return; ST.rows[r].steps[s] = v; c.classList.toggle('on', v); }

  /* Tempo: über die Zahl nach oben wischen = schneller, nach unten = langsamer */
  const bpmEl = $('#bpm');
  function setBpm(v) {
    ST.bpm = clamp(Math.round(v), 60, 200);
    $('#bpmNum').textContent = ST.bpm; bpmEl.setAttribute('aria-valuenow', ST.bpm);
    if (E.ready) E.setBpm(ST.bpm);
    save();
  }
  let drag = null;
  bpmEl.addEventListener('pointerdown', (e) => { e.preventDefault(); bpmEl.setPointerCapture(e.pointerId); drag = { y: e.clientY, v: ST.bpm }; bpmEl.classList.add('drag'); });
  bpmEl.addEventListener('pointermove', (e) => { if (!drag) return; setBpm(drag.v + (drag.y - e.clientY) / 5); });
  const endDrag = () => { if (drag) { drag = null; bpmEl.classList.remove('drag'); } };
  bpmEl.addEventListener('pointerup', endDrag); bpmEl.addEventListener('pointercancel', endDrag);
  bpmEl.addEventListener('wheel', (e) => { e.preventDefault(); setBpm(ST.bpm + (e.deltaY < 0 ? 1 : -1)); }, { passive: false });
  bpmEl.addEventListener('keydown', (e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { setBpm(ST.bpm + 1); e.preventDefault(); } if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { setBpm(ST.bpm - 1); e.preventDefault(); } });

  /* ---------- Sound-Auswahl (Overlay) ---------- */
  let edit = -1, catSel = null;
  function openSheet(i) {
    ensureAudio();
    edit = i; catSel = B.sound(ST.rows[i].snd).cat;
    $('#sheet').hidden = false; renderSheet();
  }
  function renderSheet() {
    const r = ST.rows[edit], cur = B.sound(r.snd);
    $('#sheetKick').textContent = `SPUR ${edit + 1} · JETZT: ${cur.name.toUpperCase()}`;
    $('#sheetTitle').textContent = 'WAS WILLST DU HÖREN?';
    const cats = $('#cats'); cats.innerHTML = '';
    B.CATS.forEach((c) => {
      const b = document.createElement('button'); b.textContent = c.label; b.className = c.id === catSel ? 'on' : '';
      b.addEventListener('click', () => { catSel = c.id; renderSheet(); }); cats.appendChild(b);
    });
    const list = $('#list'); list.innerHTML = '';
    B.SOUNDS.filter((s) => s.cat === catSel).forEach((s) => {
      const b = document.createElement('button'); b.className = 'snd' + (s.id === r.snd ? ' on' : '');
      const l = document.createElement('span'); l.textContent = s.name;
      const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = s.id === r.snd ? 'aktiv auf dieser Spur' : 'tippen = übernehmen & anhören'; l.appendChild(sub);
      const k = document.createElement('small'); k.textContent = s.kind.toUpperCase();
      b.append(l, k);
      b.addEventListener('click', () => pick(s));
      list.appendChild(b);
    });
    $('#vol').value = r.vol;
    $('#muteBtn').classList.toggle('on', r.mute); $('#muteBtn').textContent = r.mute ? 'STUMM ✓' : 'STUMM';
  }
  async function pick(s) {
    const r = ST.rows[edit];
    r.snd = s.id; save(); render(); renderSheet();
    await applyKit(); // wird beim laufenden Beat ab dem nächsten Schlag gespielt
    if (!SQ.playing) E.trigger(edit, E.now() + 0.02, 0.95);
  }
  $('#vol').addEventListener('input', (e) => { ST.rows[edit].vol = +e.target.value; if (E.ready) E.apply(buildKit()); save(); });
  $('#vol').addEventListener('change', () => { if (!SQ.playing) E.trigger(edit, E.now() + 0.02, 0.95); });
  $('#muteBtn').addEventListener('click', () => { const r = ST.rows[edit]; r.mute = !r.mute; save(); render(); renderSheet(); });
  $('#sheetDone').addEventListener('click', () => { $('#sheet').hidden = true; });
  $('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') $('#sheet').hidden = true; });

  /* ---------- Vorlagen ---------- */
  function openPresets() {
    const list = $('#presetList'); list.innerHTML = '';
    B.PRESETS.forEach((p) => {
      const b = document.createElement('button'); b.className = 'snd' + (p.name === ST.title ? ' on' : '');
      const l = document.createElement('span'); l.textContent = p.name;
      const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = p.tip; l.appendChild(sub);
      const k = document.createElement('small'); k.textContent = p.bpm + ' BPM';
      b.append(l, k);
      b.addEventListener('click', () => {
        const keep = ST.bpm, playing = SQ.playing;
        ST = fromPreset(p); if (playing) ST.bpm = p.bpm || keep;
        ST.rows.forEach((r) => { const u = urlOf(B.sound(r.snd)); if (u) loadBuf(u); });
        if (E.ready) { E.setBpm(ST.bpm); applyKit(); }
        save(); render(); $('#presetSheet').hidden = true;
      });
      list.appendChild(b);
    });
    $('#presetSheet').hidden = false;
  }
  $('#presetBtn').addEventListener('click', openPresets);
  $('#presetSheet').addEventListener('click', (e) => { if (e.target.id === 'presetSheet' || e.target.closest('[data-close]')) $('#presetSheet').hidden = true; });

  $('#playBtn').addEventListener('click', () => (SQ.playing ? stop() : play()));
  $('#clearBtn').addEventListener('click', () => { ST.rows.forEach((r) => r.steps.fill(false)); ST.title = 'MEIN BEAT'; ST.tip = 'Tippe in die Felder, um Schläge zu setzen'; save(); render(); });
  document.addEventListener('keydown', (e) => { if (e.code === 'Space' && !e.target.closest('input')) { e.preventDefault(); SQ.playing ? stop() : play(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && E.ctx && E.ctx.state !== 'running') { try { E.ctx.resume(); } catch (e) { /* */ } } });

  render(); requestAnimationFrame(frame);
  window.BEATAPP = { E, get ST() { return ST; }, SQ, play, stop, setBpm, pick: (i, id) => { edit = i; return pick(B.sound(id)); }, BUF };
})();
