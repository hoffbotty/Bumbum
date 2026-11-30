'use strict';
/* BUMBUM – Studio-Oberfläche: Titel, Step-Editor (GRID/VEL/PITCH/CHANCE), Tonal Balance, Groove-Browser, Undo */
(function (BB) {
  const $ = BB.$, $$ = BB.$$;
  const ED = BB.Editor = { tab: 'grid', page: 0, set: 1, paint: null };

  /* ---------- Rückgängig ---------- */
  const H = BB.History = { stack: [] };
  H.push = function (label) {
    H.stack.push({ label, data: JSON.stringify(BB.project) });
    if (H.stack.length > 40) H.stack.shift();
    renderUndo();
  };
  H.undo = function () {
    const s = H.stack.pop(); if (!s) return;
    BB.loadProject(JSON.parse(s.data));
    BB.UI.toast('Rückgängig: ' + s.label);
    renderUndo(); ED.refresh();
  };
  function renderUndo() { const b = $('#heroUndo'); if (b) b.disabled = !H.stack.length; }

  const P = () => BB.project;
  const part = () => BB.project.parts[BB.UI.part];
  const col = (i) => BB.PART_COLORS[i];
  const steps = () => Math.min(16, P().length);
  const offset = () => ED.page * 16;
  const trackName = (i) => {
    const p = P().parts[i];
    return p.soundName || (p.engine === 'SYNTH' && p.synName) || (p.engine === 'SAMPLE' && p.sample.name) || p.engine;
  };

  /* ---------- Titel / Kopf ---------- */
  function renderHero() {
    const pr = P();
    const name = (pr.name && pr.name !== 'DEMO' && pr.name !== 'NEU') ? pr.name : 'BUMBUM';
    const words = String(name).toUpperCase().split(' ');
    const half = Math.ceil(words.length / 2);
    $('#heroTitle').innerHTML = '';
    const l1 = document.createElement('span'); l1.textContent = words.slice(0, half).join(' ');
    const l2 = document.createElement('span'); l2.textContent = (words.slice(half).join(' ') || '') + (words.length > 1 ? '' : '') ;
    $('#heroTitle').append(l1, document.createElement('br'), l2.textContent ? l2 : document.createTextNode('GROOVE'));
    const g = BB.Grooves.GENRES[pr.genre];
    $('#heroSub').textContent = `${g ? g.label.toUpperCase() : 'GROOVEBOX'} / ${(pr.sub || 'EIGENES PATTERN').toUpperCase()}`;
    $('#heroBpm').textContent = Math.round(pr.bpm);
    $('#heroMeta').textContent = `${pr.key || '–'} · ${pr.length} STEPS · SWING ${Math.round(pr.swing * 100)}%`;
    $('#heroPlay').classList.toggle('on', BB.Seq.playing);
    $('#heroRec').classList.toggle('on', BB.Seq.recording);
  }

  /* ---------- Spur-Leiste ---------- */
  function renderTracks() {
    const box = $('#edTracks'); box.innerHTML = '';
    P().parts.forEach((p, i) => {
      const b = document.createElement('button');
      b.className = 'ed-trk' + (i === BB.UI.part ? ' on' : '') + (p.mute ? ' muted' : '');
      b.style.setProperty('--c', col(i));
      const n = document.createElement('b'); n.textContent = String(i + 1).padStart(2, '0');
      const t = document.createElement('span'); t.textContent = BB.Grooves.ROLES[i] && !p.soundName ? trackName(i) : trackName(i);
      b.append(n, t);
      b.addEventListener('click', () => { BB.UI.selectPart(i); });
      box.appendChild(b);
    });
  }

  function renderHead() {
    const p = part(), i = BB.UI.part;
    $('#edTrack').textContent = `${String(i + 1).padStart(2, '0')} ${trackName(i).toUpperCase()}`;
    $('#edInfo').textContent = `${P().length} STEPS · 1/16 · SWING ${Math.round(P().swing * 100)}%`;
    $$('#edTabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === ED.tab));
    $('#edSet').textContent = 'SET ' + String(ED.set).padStart(2, '0');
    const labels = { grid: 'STEPS · ALLE SPUREN', vel: 'VELOCITY PER STEP', pitch: BB.isSynth(p.engine) || p.engine === 'SAMPLE' ? 'NOTE PER STEP' : 'PITCH PER STEP', chance: 'CHANCE PER STEP' };
    $('#edLabel').textContent = labels[ED.tab];
    const pg = $('#edPages'), np = Math.ceil(P().length / 16);
    pg.hidden = np <= 1;
    if (pg.children.length !== np) {
      pg.innerHTML = '';
      for (let k = 0; k < np; k++) {
        const b = document.createElement('button'); b.textContent = 'T' + (k + 1);
        b.addEventListener('click', () => { ED.page = k; ED.follow = false; ED.refresh(); });
        pg.appendChild(b);
      }
    }
    $$('#edPages button').forEach((b, k) => b.classList.toggle('on', k === ED.page));
    $('#edMute').classList.toggle('on', !!p.mute);
    $('#edSolo').classList.toggle('on', !!p.solo);
  }

  /* ---------- GRID (alle Spuren) ---------- */
  function renderGrid() {
    const box = $('#edView'); box.innerHTML = ''; box.className = 'ed-view grid';
    const n = steps(), off = offset();
    P().parts.forEach((p, i) => {
      const row = document.createElement('div'); row.className = 'g-row' + (i === BB.UI.part ? ' sel' : '') + (p.mute ? ' muted' : '');
      row.style.setProperty('--c', col(i));
      const lab = document.createElement('button'); lab.className = 'g-lab';
      lab.textContent = trackName(i);
      lab.addEventListener('click', () => BB.UI.selectPart(i));
      row.appendChild(lab);
      const cells = document.createElement('div'); cells.className = 'g-cells';
      for (let k = 0; k < n; k++) {
        const s = off + k;
        const c = document.createElement('span'); c.className = 'g-cell' + (k % 4 === 0 ? ' beat' : '');
        c.dataset.s = s; c.dataset.i = i;
        const note = p.notes.find((x) => x.s === s);
        if (note) { c.classList.add('on'); c.style.setProperty('--a', String(0.35 + note.v * 0.65)); }
        else if (p.notes.some((x) => x.s < s && x.s + x.l > s)) c.classList.add('tie');
        cells.appendChild(c);
      }
      row.appendChild(cells);
      box.appendChild(row);
    });
  }
  function gridCell(i, s, on) {
    const p = P().parts[i];
    const has = p.notes.findIndex((x) => x.s === s);
    if (on && has < 0) {
      const pitch = BB.isDrum(p.engine) ? 60 : (p.engine === 'SAMPLE' && p.sample.slices.length ? 60 + (s % p.sample.slices.length) : BB.UI.defaultPitch(i));
      p.notes.push({ s, p: pitch, v: 1, l: 1 });
      if (!BB.Seq.playing) BB.Audio.playNote(i, BB.Audio.now() + 0.005, pitch, 0.9, 0.2);
    } else if (!on && has >= 0) p.notes.splice(has, 1);
  }

  /* ---------- Balken (VEL / PITCH / CHANCE) ---------- */
  function range() {
    const p = part();
    if (ED.tab === 'vel') return { min: 0, max: 127, get: (n) => Math.round(n.v * 127), set: (n, v) => { n.v = BB.clamp(v, 1, 127) / 127; }, fmt: (v) => v };
    if (ED.tab === 'chance') return { min: 0, max: 100, get: (n) => Math.round((n.c == null ? 1 : n.c) * 100), set: (n, v) => { const c = BB.clamp(v, 5, 100) / 100; if (c >= 1) delete n.c; else n.c = c; }, fmt: (v) => v + '%' };
    const melodic = BB.isSynth(p.engine) || (p.engine === 'SAMPLE' && !p.sample.slices.length);
    if (p.engine === 'SAMPLE' && p.sample.slices.length) {
      const nS = p.sample.slices.length;
      return { min: 0, max: nS - 1, get: (n) => (((n.p - 60) % nS) + nS) % nS, set: (n, v) => { n.p = 60 + BB.clamp(Math.round(v), 0, nS - 1); }, fmt: (v) => 'S' + (v + 1) };
    }
    if (melodic) {
      const ns = p.notes.map((n) => n.p);
      const base = ns.length ? Math.round(ns.reduce((a, b) => a + b, 0) / ns.length) - 12 : p.keyBase;
      return { min: base, max: base + 24, get: (n) => n.p, set: (n, v) => { n.p = Math.round(v); }, fmt: (v) => BB.noteName(v) };
    }
    return { min: 48, max: 72, get: (n) => n.p, set: (n, v) => { n.p = Math.round(v); }, fmt: (v) => (v - 60 > 0 ? '+' : '') + (v - 60) };
  }
  function renderBars() {
    const box = $('#edView'); box.innerHTML = ''; box.className = 'ed-view bars';
    const p = part(), n = steps(), off = offset(), rg = range();
    box.style.setProperty('--c', col(BB.UI.part));
    for (let k = 0; k < n; k++) {
      const s = off + k;
      const note = p.notes.find((x) => x.s === s);
      const c = document.createElement('div'); c.className = 'b-col' + (note ? '' : ' empty') + (k % 4 === 0 ? ' beat' : '');
      c.dataset.s = s;
      const area = document.createElement('div'); area.className = 'b-area';
      const fill = document.createElement('div'); fill.className = 'b-fill';
      const dot = document.createElement('i'); dot.className = 'b-dot';
      let val = '';
      if (note) {
        const v = rg.get(note);
        fill.style.height = Math.max(3, ((v - rg.min) / (rg.max - rg.min || 1)) * 100) + '%';
        val = rg.fmt(v);
      }
      area.append(fill, dot);
      const num = document.createElement('div'); num.className = 'b-val'; num.textContent = note ? val : '·';
      const st = document.createElement('div'); st.className = 'b-step'; st.textContent = String(s + 1).padStart(2, '0');
      c.append(area, num, st);
      box.appendChild(c);
    }
  }
  function barSet(e) {
    const box = $('#edView');
    const cols = $$('.b-col', box);
    const x = e.clientX;
    const c = cols.find((el) => { const r = el.getBoundingClientRect(); return x >= r.left && x <= r.right; });
    if (!c) return;
    const area = c.querySelector('.b-area').getBoundingClientRect();
    const frac = BB.clamp(1 - (e.clientY - area.top) / area.height, 0, 1);
    const s = +c.dataset.s, p = part(), rg = range();
    let note = p.notes.find((x2) => x2.s === s);
    if (!note) {
      if (ED.tab !== 'vel' || frac < 0.05) return;
      note = { s, p: BB.isDrum(p.engine) ? 60 : BB.UI.defaultPitch(BB.UI.part), v: 1, l: 1 };
      p.notes.push(note);
    }
    if (ED.tab === 'vel' && frac < 0.03) { p.notes.splice(p.notes.indexOf(note), 1); }
    else rg.set(note, rg.min + frac * (rg.max - rg.min));
    if (ED.tab === 'pitch' && ED._lastAud !== note.p && !BB.Seq.playing) { ED._lastAud = note.p; BB.Audio.playNote(BB.UI.part, BB.Audio.now() + 0.005, note.p, note.v, 0.15); }
    renderBars();
  }

  /* ---------- RANDOM ---------- */
  const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];
  function randomize() {
    H.push('Random ' + ED.tab.toUpperCase());
    const p = part(), i = BB.UI.part;
    const r = Math.random;
    if (ED.tab === 'grid') {
      p.notes = BB.Grooves.randomTrack(i, P().genre, P().length, P().key ? undefined : undefined);
      if (BB.isSynth(p.engine) && p.notes.length) {
        const root = P().grooveId ? (BB.Grooves.all().find((g) => g.id === P().grooveId) || {}).root : null;
        if (root == null) { const base = BB.UI.defaultPitch(i); p.notes.forEach((n) => { n.p = n.p - 45 + base; }); }
        else p.notes.forEach((n) => { n.p = n.p - 33 + root; });
      }
    } else if (ED.tab === 'vel') {
      p.notes.forEach((n) => { n.v = Math.round((0.12 + r() * 0.88) * 127) / 127; if (n.s % 4 === 0 && r() < 0.5) n.v = Math.max(n.v, 0.85); });
    } else if (ED.tab === 'pitch') {
      if (BB.isSynth(p.engine)) {
        const base = Math.min(...p.notes.map((n) => n.p).concat([BB.UI.defaultPitch(i)]));
        p.notes.forEach((n) => { n.p = base + SCALE[Math.floor(r() * (r() < 0.7 ? 5 : SCALE.length))]; });
      } else if (p.engine === 'SAMPLE' && p.sample.slices.length) {
        p.notes.forEach((n) => { n.p = 60 + Math.floor(r() * p.sample.slices.length); });
      } else p.notes.forEach((n) => { n.p = 60 + Math.round((r() - 0.5) * 8); });
    } else {
      p.notes.forEach((n) => { if (r() < 0.4) n.c = Math.round((0.35 + r() * 0.6) * 100) / 100; else delete n.c; });
    }
    ED.set++;
    BB.save(); BB.emit('notes', i); ED.refresh();
  }

  /* ---------- Refresh ---------- */
  ED.refresh = function () {
    if (!$('#edView')) return;
    ED.page = Math.min(ED.page, Math.max(0, P().length / 16 - 1));
    renderHero(); renderTracks(); renderHead();
    if (ED.tab === 'grid') renderGrid(); else renderBars();
    playhead(BB.UI.playhead);
  };
  function playhead(s) {
    $$('#edView .ph').forEach((el) => el.classList.remove('ph'));
    if (s < 0 || !BB.Seq.playing) { updateFooter(-1); return; }
    if (ED.follow !== false && P().length > 16) { const pg = Math.floor(s / 16); if (pg !== ED.page) { ED.page = pg; ED.refresh(); return; } }
    if (ED.tab === 'grid') $$(`#edView .g-cell[data-s="${s}"]`).forEach((el) => el.classList.add('ph'));
    else { const c = $(`#edView .b-col[data-s="${s}"]`); if (c) c.classList.add('ph'); }
    updateFooter(s);
  }
  let playStart = 0;
  function updateFooter(s) {
    const L = P().length;
    $('#tbStep').textContent = s < 0 ? '00 / STOP' : `${String(Math.floor(s / 4) + 1).padStart(2, '0')} / BEAT ${(s % 4) + 1}`;
    const t = BB.Seq.playing ? Math.max(0, (performance.now() - playStart) / 1000) : 0;
    const mm = (x) => `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(Math.floor(x % 60)).padStart(2, '0')}`;
    $('#tbTime').textContent = `${mm(t)} / LOOP ${L / 16}T`;
    $('#tbProg').style.width = s < 0 ? '0%' : `${((s + 1) / L) * 100}%`;
  }

  /* ---------- Tonal Balance ---------- */
  let fbuf = null;
  const bandsSm = [0, 0, 0, 0];
  function drawBalance() {
    const A = BB.Audio; if (!A.ready) return;
    const an = A.analyser;
    if (!fbuf) fbuf = new Float32Array(an.frequencyBinCount);
    an.getFloatFrequencyData(fbuf);
    const sr = A.ctx.sampleRate, hz = (sr / 2) / fbuf.length;
    const bands = [[25, 150], [150, 800], [800, 4000], [4000, 16000]];
    bands.forEach(([a, b], k) => {
      let sum = 0, n = 0;
      for (let i = Math.floor(a / hz); i < Math.min(fbuf.length, Math.ceil(b / hz)); i++) { sum += Math.pow(10, fbuf[i] / 20); n++; }
      const db = 20 * Math.log10((sum / Math.max(1, n)) + 1e-9);
      const v = BB.clamp((db + 80) / 62, 0, 1);
      bandsSm[k] = v > bandsSm[k] ? v : bandsSm[k] * 0.9 + v * 0.1;
    });
    $$('#tbBands .tb-fill').forEach((el, k) => { el.style.width = (bandsSm[k] * 100).toFixed(1) + '%'; });
  }

  /* ---------- Groove-Browser ---------- */
  const GB = { genre: 'ALL', sub: null, q: '', sort: 'genre', withSounds: true };
  function grooveList() {
    let list = GB.genre === 'MINE' ? BB.Grooves.mine() : BB.Grooves.all().slice();
    if (GB.genre !== 'ALL' && GB.genre !== 'MINE') list = list.filter((g) => g.genre === GB.genre);
    if (GB.sub) list = list.filter((g) => g.sub === GB.sub);
    if (GB.q) { const q = GB.q.toLowerCase(); list = list.filter((g) => (g.name + ' ' + g.sub + ' ' + g.genreLabel + ' ' + g.key + ' ' + (g.tags || []).join(' ')).toLowerCase().includes(q)); }
    if (GB.sort === 'bpm') list.sort((a, b) => a.bpm - b.bpm);
    if (GB.sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }
  function renderBrowser() {
    const tabs = $('#gbGenres'); tabs.innerHTML = '';
    [['ALL', 'Alle'], ['HOUSE', 'House'], ['TECHHOUSE', 'Tech House'], ['TECHNO', 'Techno'], ['ELECTRO', 'Electro'], ['MINE', 'Meine']].forEach(([k, l]) => {
      const b = document.createElement('button'); b.textContent = l; b.className = GB.genre === k ? 'on' : '';
      b.addEventListener('click', () => { GB.genre = k; GB.sub = null; renderBrowser(); });
      tabs.appendChild(b);
    });
    const subs = $('#gbSubs'); subs.innerHTML = '';
    const g = BB.Grooves.GENRES[GB.genre];
    if (g) {
      Object.keys(g.subs).forEach((sn) => {
        const b = document.createElement('button'); b.className = 'chip' + (GB.sub === sn ? ' on' : ''); b.textContent = sn;
        b.style.setProperty('--c', 'var(--acc)');
        b.addEventListener('click', () => { GB.sub = GB.sub === sn ? null : sn; renderBrowser(); });
        subs.appendChild(b);
      });
    }
    const list = grooveList();
    $('#gbCount').textContent = `${list.length} GROOVES`;
    const box = $('#gbList'); box.innerHTML = '';
    if (!list.length) { const e = document.createElement('div'); e.className = 'gb-empty'; e.textContent = GB.genre === 'MINE' ? 'Noch keine eigenen Grooves. Speichere dein aktuelles Pattern mit „＋ Aktuelles speichern“.' : 'Nichts gefunden.'; box.appendChild(e); return; }
    list.forEach((gr) => {
      const row = document.createElement('div'); row.className = 'gb-row' + (P().grooveId === gr.id ? ' cur' : '');
      const info = document.createElement('div'); info.className = 'gb-info';
      const nm = document.createElement('b'); nm.textContent = gr.name;
      const meta = document.createElement('span'); meta.className = 'mono';
      meta.textContent = `${(gr.genreLabel || '').toUpperCase()} · ${gr.sub} · ${gr.bpm} BPM · ${gr.key} · ${gr.length / 16}T`;
      info.append(nm, meta);
      const mini = document.createElement('canvas'); mini.className = 'gb-mini'; mini.width = 160; mini.height = 40;
      drawMini(mini, gr);
      const play = document.createElement('button'); play.className = 'gb-btn'; play.textContent = '▶';
      play.title = 'Laden & abspielen';
      play.addEventListener('click', (e) => { e.stopPropagation(); loadGroove(gr, true); });
      row.append(mini, info, play);
      if (gr.mine) {
        const del = document.createElement('button'); del.className = 'gb-btn del'; del.textContent = '✕';
        del.addEventListener('click', (e) => { e.stopPropagation(); if (confirm(`„${gr.name}“ löschen?`)) { BB.Grooves.deleteMine(gr.id); renderBrowser(); } });
        row.appendChild(del);
      }
      row.addEventListener('click', () => loadGroove(gr, true));
      box.appendChild(row);
    });
  }
  function drawMini(c, gr) {
    const g = c.getContext('2d'), w = c.width, h = c.height, L = gr.length;
    g.fillStyle = '#121211'; g.fillRect(0, 0, w, h);
    const rows = [0, 1, 2, 4];
    rows.forEach((ti, r) => {
      const notes = gr.tracks[ti] || [];
      g.fillStyle = BB.PART_COLORS[ti];
      notes.forEach((n) => { const x = (n.s / L) * w, y = 3 + r * 9; g.globalAlpha = 0.4 + (n.v || 1) * 0.6; g.fillRect(x + 0.5, y, Math.max(2, (w / L) * Math.min(n.l || 1, 2) - 1.5), 6); });
    });
    g.globalAlpha = 1;
  }
  function loadGroove(gr, play) {
    H.push('Groove „' + gr.name + '“');
    const wasPlaying = BB.Seq.playing;
    BB.Grooves.load(gr, GB.withSounds);
    ED.page = 0; BB.UI.page = 0;
    BB.UI.refreshAll(); BB.save();
    P().parts.forEach((_, i) => BB.emit('notes', i));
    renderBrowser(); ED.refresh();
    BB.UI.flash(gr.genreLabel ? gr.genreLabel.toUpperCase() : 'GROOVE', gr.name.toUpperCase().slice(0, 16));
    if (play && !wasPlaying) BB.Seq.start();
  }

  /* ---------- Theme ---------- */
  const STUDIO_COLORS = ['#c9a25a', '#b97a58', '#7fa3bf', '#6f8fb3', '#9a84c4', '#5fa486', '#c48a6a', '#a6a69a'];
  const PINK_COLORS = BB.PART_COLORS.slice();
  ED.setTheme = function (studio) {
    document.body.classList.toggle('studio', studio);
    BB.PART_COLORS.splice(0, 8, ...(studio ? STUDIO_COLORS : PINK_COLORS));
    try { localStorage.setItem('bb-theme', studio ? 'studio' : 'pink'); } catch (e) { /* */ }
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = studio ? '#151514' : '#120a0f';
    if (BB.UI.refreshAll) { BB.UI.refreshAll(); ED.refresh(); }
  };

  /* ---------- Init ---------- */
  ED.init = function () {
    let theme = 'studio'; try { theme = localStorage.getItem('bb-theme') || 'studio'; } catch (e) { /* */ }
    ED.setTheme(theme === 'studio');
    $('#themeBtn').addEventListener('click', () => ED.setTheme(!document.body.classList.contains('studio')));

    $$('#edTabs button').forEach((b) => b.addEventListener('click', () => { ED.tab = b.dataset.tab; ED.refresh(); }));
    $('#edRandom').addEventListener('click', randomize);
    $('#edSet').addEventListener('click', () => H.undo());
    $('#edMute').addEventListener('click', () => { const p = part(); p.mute = !p.mute; BB.save(); BB.UI.renderParts(); ED.refresh(); });
    $('#edSolo').addEventListener('click', () => { const p = part(); const on = !p.solo; P().parts.forEach((x) => { x.solo = false; }); p.solo = on; BB.save(); ED.refresh(); });
    $('#edClear').addEventListener('click', () => { H.push('Spur leeren'); part().notes = []; BB.save(); BB.emit('notes', BB.UI.part); ED.refresh(); });

    // Grid & Balken bedienen (Ziehen zum Malen)
    const view = $('#edView');
    view.addEventListener('pointerdown', (e) => {
      if (ED.tab === 'grid') {
        const c = e.target.closest('.g-cell'); if (!c) return;
        e.preventDefault(); view.setPointerCapture(e.pointerId);
        const i = +c.dataset.i, s = +c.dataset.s;
        const on = !c.classList.contains('on');
        ED.paint = { i, on };
        gridCell(i, s, on);
        if (BB.UI.part !== i) BB.UI.part = i;
        renderGrid(); renderTracks(); renderHead();
      } else {
        e.preventDefault(); view.setPointerCapture(e.pointerId); ED.paint = { bars: true }; barSet(e);
      }
    });
    view.addEventListener('pointermove', (e) => {
      if (!ED.paint) return;
      if (ED.paint.bars) { barSet(e); return; }
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const c = el && el.closest && el.closest('.g-cell');
      if (!c || +c.dataset.i !== ED.paint.i) return;
      if (c.classList.contains('on') === ED.paint.on) return;
      gridCell(ED.paint.i, +c.dataset.s, ED.paint.on);
      renderGrid();
    });
    const up = () => { if (!ED.paint) return; ED.paint = null; BB.save(); BB.emit('notes', BB.UI.part); BB.UI.renderPads(); };
    view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);

    // Kopf-Transport
    $('#heroPlay').addEventListener('click', () => { BB.Seq.toggle(); });
    $('#heroRec').addEventListener('click', () => BB.UI.toggleRec());
    $('#heroMinus').addEventListener('click', () => BB.UI.setBpm(P().bpm - 1));
    $('#heroPlus').addEventListener('click', () => BB.UI.setBpm(P().bpm + 1));
    $('#heroUndo').addEventListener('click', () => H.undo());
    $('#heroGrooves').addEventListener('click', () => BB.UI.open('grooveOverlay'));
    $('#heroSong').addEventListener('click', () => BB.UI.open('songOverlay'));
    $('#tbMode').addEventListener('click', () => { const p = part(); const on = !p.solo; P().parts.forEach((x) => { x.solo = false; }); p.solo = on; BB.save(); ED.refresh(); });

    // Browser
    BB.on('open:grooveOverlay', renderBrowser);
    $('#gbSearch').addEventListener('input', (e) => { GB.q = e.target.value.trim(); renderBrowser(); });
    $('#gbSort').addEventListener('change', (e) => { GB.sort = e.target.value; renderBrowser(); });
    $('#gbSounds').addEventListener('change', (e) => { GB.withSounds = e.target.checked; });
    $('#gbSave').addEventListener('click', () => {
      const name = prompt('Name für deinen Groove:', P().name && P().name !== 'DEMO' ? P().name + ' (Edit)' : 'Mein Groove');
      if (!name) return;
      BB.Grooves.saveMine(name.slice(0, 40));
      GB.genre = 'MINE'; renderBrowser(); BB.UI.toast('Groove gespeichert');
    });
    $('#gbRandom').addEventListener('click', () => { const l = grooveList(); if (l.length) loadGroove(l[Math.floor(Math.random() * l.length)], true); });

    BB.on('playhead', playhead);
    BB.on('transport', () => { if (BB.Seq.playing) playStart = performance.now(); renderHero(); if (!BB.Seq.playing) playhead(-1); });
    BB.on('notes', () => { if (!ED.paint) ED.refresh(); });
    BB.on('part', () => ED.refresh());
    BB.on('bpm', renderHero);
    BB.on('param', () => { renderTracks(); renderHead(); });
    BB.on('mute', () => ED.refresh());
    BB.on('frame', () => { drawBalance(); if (BB.Seq.playing) updateFooter(BB.UI.playhead); const p = part(); $('#tbMode').textContent = p.solo ? 'SOLO ' + (BB.UI.part + 1) : 'IN THE MIX'; });
    ED.refresh();
  };
})(window.BB);
