'use strict';
/* BUMBUM Beat – Oberfläche: Sequencer (16/32/64 Steps, Spuren hinzufügen), Sound-Bibliothek,
   gespeicherte Beats, Launchpad (Pads live starten, Tempo/Länge pro Pad, MIDI) und Export. */
(function () {
  const B = window.BEAT, A = B.audio, SY = B.synth;
  const $ = (q, r) => (r || document).querySelector(q);
  const $$ = (q, r) => Array.from((r || document).querySelectorAll(q));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const MAX_ROWS = 16;
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* voll oder gesperrt */ } },
  };
  let toastT = 0;
  function toast(msg, ms) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, ms || 1800); }

  /* ---------- Zustand ---------- */
  const fixBeat = (b) => {
    b.len = [16, 32, 64].includes(b.len) ? b.len : 16; b.swing = b.swing || 0; b.name = b.name || 'MEIN BEAT';
    b.rows = (b.rows || []).slice(0, MAX_ROWS).map((r) => (r.syn ? SY.fixRow(r, b.len) : { snd: r.snd, vol: r.vol == null ? 0.8 : r.vol, tune: r.tune || 0, mute: !!r.mute,
      steps: Array.from({ length: b.len }, (_, k) => !!(r.steps || [])[k % Math.max(1, (r.steps || []).length)] && (r.steps || []).length > 0) }));
    if (!b.rows.length) b.rows.push(newRow('k-house', b.len));
    b.solo = null;
    return b;
  };
  function newRow(snd, len) { return { snd, vol: 0.8, tune: 0, mute: false, steps: Array(len).fill(false) }; }

  let ST = store.get('bbbeat-cur', null);
  if (!ST) { // Version 1 übernehmen
    const v1 = store.get('bbbeat-v1', null);
    ST = v1 && v1.rows ? { name: v1.title, bpm: v1.bpm, tip: v1.tip, len: 16, rows: v1.rows } : B.preset(B.DEFAULT_PRESET);
  }
  ST = fixBeat(ST);
  A.setBpm(ST.bpm || 124);
  let LIB = store.get('bbbeat-lib', []).map(fixBeat);
  let PAD = store.get('bbbeat-pad2', null) || defaultPads();
  let saveT = 0;
  const saveCur = () => { clearTimeout(saveT); saveT = setTimeout(() => store.set('bbbeat-cur', ST), 250); };
  const saveLib = () => store.set('bbbeat-lib', LIB);
  const savePad = () => store.set('bbbeat-pad2', PAD);

  const UI = { view: 'vSeq', page: 0, follow: true, ph: -1, style: 'all', cat: 'kick', edit: -1, editPad: false };
  A.loadBeat(ST);

  /* ---------- Tempo (wischen) ---------- */
  function setBpm(v) {
    A.setBpm(v); ST.bpm = A.bpm;
    $$('[data-bpm]').forEach((b) => { $('.bpm-num', b).textContent = A.bpm; b.setAttribute('aria-valuenow', A.bpm); });
    saveCur();
  }
  $$('[data-bpm]').forEach((bpmEl) => {
    let drag = null;
    bpmEl.addEventListener('pointerdown', (e) => { e.preventDefault(); bpmEl.setPointerCapture(e.pointerId); drag = { y: e.clientY, v: A.bpm }; bpmEl.classList.add('drag'); });
    bpmEl.addEventListener('pointermove', (e) => { if (drag) setBpm(drag.v + (drag.y - e.clientY) / 5); });
    const end = () => { drag = null; bpmEl.classList.remove('drag'); };
    bpmEl.addEventListener('pointerup', end); bpmEl.addEventListener('pointercancel', end);
    bpmEl.addEventListener('wheel', (e) => { e.preventDefault(); setBpm(A.bpm + (e.deltaY < 0 ? 1 : -1)); }, { passive: false });
    bpmEl.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { setBpm(A.bpm + 1); e.preventDefault(); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { setBpm(A.bpm - 1); e.preventDefault(); }
    });
  });

  /* ---------- Sequencer ---------- */
  const seq = $('#seq');
  const pages = () => ST.len / 16;
  function render() {
    UI.page = clamp(UI.page, 0, pages() - 1);
    const off = UI.page * 16;
    seq.style.minHeight = seq.offsetHeight + 'px'; // kein Springen beim Neuaufbau
    seq.innerHTML = '';
    const head = el('div', 'row head'); head.append(el('span', 'lab'), cells(null, off)); seq.appendChild(head);
    ST.rows.forEach((r, i) => {
      const row = el('div', 'row' + (r.syn ? ' syn' : '') + (r.mute ? ' muted' : '') + (ST.solo != null && ST.solo !== i ? ' dim' : ''));
      const lab = el('button', 'lab' + (r.steps.some(Boolean) ? ' on' : '') + (r.mute ? ' muted' : ''));
      lab.textContent = r.syn ? SY.label(r) : B.catLabel(r.snd);
      lab.appendChild(el('small', null, r.syn ? r.syn.p : B.sound(r.snd).name));
      lab.addEventListener('click', () => openSheet(i));
      row.append(lab, cells(i, off)); seq.appendChild(row);
    });
    seq.style.minHeight = '';
    $('#title').textContent = ST.name || 'MEIN BEAT';
    $('#tip').textContent = ST.tip || '';
    $$('[data-bpm]').forEach((b) => { $('.bpm-num', b).textContent = A.bpm; b.setAttribute('aria-valuenow', A.bpm); });
    $$('#lenSeg button').forEach((b) => b.classList.toggle('on', +b.dataset.len === ST.len));
    $('#swingBtn').textContent = 'SWING ' + Math.round(ST.swing * 100) + '%';
    $('#swingBtn').classList.toggle('on', ST.swing > 0);
    $('#addRow').hidden = ST.rows.length >= MAX_ROWS;
    $('#stepsInfo').textContent = ST.len + ' STEPS · ' + (ST.len / 16) + (ST.len > 16 ? ' TAKTE' : ' TAKT') + ' · 4/4';
    const pg = $('#pages'); pg.hidden = ST.len <= 16; $('#followBtn').hidden = ST.len <= 16;
    $('#followBtn').classList.toggle('on', UI.follow);
    pg.innerHTML = '';
    for (let p = 0; p < pages(); p++) {
      const b = el('button', p === UI.page ? 'on' : '', `${p * 16 + 1}–${p * 16 + 16}`);
      b.addEventListener('click', () => { UI.page = p; UI.follow = false; render(); });
      pg.appendChild(b);
    }
    paintPh();
  }
  function cells(rowIdx, off) {
    const wrap = el('div', 'cells');
    for (let g = 0; g < 4; g++) {
      const grp = el('div', 'grp');
      for (let k = 0; k < 4; k++) {
        const s = off + g * 4 + k, c = el(rowIdx == null ? 'div' : 'button', 'c'); c.dataset.s = s;
        if (rowIdx == null) { if (k === 0) c.textContent = s + 1; } else {
          c.dataset.r = rowIdx; c.tabIndex = -1; c.setAttribute('aria-label', `Spur ${rowIdx + 1}, Schritt ${s + 1}`);
          paintCell(c, ST.rows[rowIdx], s);
        }
        grp.appendChild(c);
      }
      wrap.appendChild(grp);
    }
    return wrap;
  }
  // Zelle einer Spur zeichnen (Synth: Notenname, gehaltene Noten als Balken)
  function tieAt(r, s) {
    for (let k = 1; k <= 64 && s - k >= 0; k++) { const p = r.steps[s - k]; if (p) return p.g > k + 0.05 && p.g >= 1.5; }
    return false;
  }
  function paintCell(c, r, s) {
    if (!r.syn) { c.classList.toggle('on', !!r.steps[s]); return; }
    const st = r.steps[s];
    c.classList.toggle('on', !!st); c.classList.toggle('sn', !!st);
    c.classList.toggle('tie', !st && tieAt(r, s));
    c.textContent = st ? SY.stepLabel(st) : '';
  }
  function repaintRow(ri) { $$(`.c[data-r="${ri}"]`, seq).forEach((c) => paintCell(c, ST.rows[ri], +c.dataset.s)); }
  function paintPh() {
    $$('.c.ph', seq).forEach((c) => c.classList.remove('ph'));
    if (UI.ph >= 0) $$(`.c[data-s="${UI.ph}"]`, seq).forEach((c) => c.classList.add('ph'));
    $$('#pages button').forEach((b, p) => b.classList.toggle('ph', UI.ph >= 0 && Math.floor(UI.ph / 16) === p));
    const roll = $('#roll');
    if (roll && !$('#synSheet').hidden) { $$('.n.ph', roll).forEach((c) => c.classList.remove('ph')); if (UI.ph >= 0) $$(`.n[data-s="${UI.ph}"]`, roll).forEach((c) => c.classList.add('ph')); }
  }

  let paint = null;
  seq.addEventListener('pointerdown', (e) => {
    const c = e.target.closest('.c[data-r]'); if (!c) return;
    A.unlock();
    e.preventDefault(); seq.setPointerCapture(e.pointerId);
    const r = +c.dataset.r, s = +c.dataset.s, v = !ST.rows[r].steps[s];
    paint = { r, v, s0: s, syn: !!ST.rows[r].syn }; setStep(r, s, v, c);
    if (v && !A.clip('seq')) A.preview(ST.rows[r]);
    if (ST.rows[r].syn) repaintRow(r);
  });
  seq.addEventListener('pointermove', (e) => {
    if (!paint) return;
    const t = document.elementFromPoint(e.clientX, e.clientY), c = t && t.closest && t.closest('.c[data-r]');
    if (!c || +c.dataset.r !== paint.r) return;
    const s = +c.dataset.s;
    if (paint.syn && paint.v) { // Synth: Wischen verbindet zu einem langen Ton
      const row = ST.rows[paint.r], st = row.steps[paint.s0]; if (!st || s < paint.s0) return;
      const g = s - paint.s0 + 1; if (g === st.g) return;
      st.g = g; for (let k = paint.s0 + 1; k < paint.s0 + g; k++) row.steps[k] = null;
      repaintRow(paint.r); return;
    }
    setStep(paint.r, s, paint.v, c); if (paint.syn) repaintRow(paint.r);
  });
  const endPaint = () => {
    if (!paint) return;
    const lab = $$('.row:not(.head) .lab', seq)[paint.r]; if (lab) lab.classList.toggle('on', ST.rows[paint.r].steps.some(Boolean));
    paint = null; saveCur();
  };
  seq.addEventListener('pointerup', endPaint); seq.addEventListener('pointercancel', endPaint);
  function setStep(r, s, v, c) {
    const row = ST.rows[r];
    if (row.syn) {
      if (!!row.steps[s] === v) return;
      if (v) row.syn.last.forEach((n) => cutAt(row, s, n));
      row.steps[s] = v ? { n: row.syn.last.slice(), g: 1, v: 0.85, s: false } : null;
    } else { if (row.steps[s] === v) return; row.steps[s] = v; }
    paintCell(c, row, s);
  }

  function setLen(n) {
    const old = ST.len; if (n === old) return;
    ST.rows.forEach((r) => { r.steps = Array.from({ length: n }, (_, k) => (k < old ? r.steps[k] : r.syn ? SY.cloneStep(r.steps[k % old]) : r.steps[k % old])); });
    ST.len = n; if (n > old) toast(`Auf ${n} Schritte verlängert – Muster wurde kopiert`);
    render(); saveCur();
  }
  $$('#lenSeg button').forEach((b) => b.addEventListener('click', () => setLen(+b.dataset.len)));
  const SWINGS = [0, 0.1, 0.2, 0.3, 0.4, 0.5];
  $('#swingBtn').addEventListener('click', () => { const i = SWINGS.findIndex((s) => Math.abs(s - ST.swing) < 0.04); ST.swing = SWINGS[(i + 1) % SWINGS.length]; render(); saveCur(); });
  $('#followBtn').addEventListener('click', () => { UI.follow = !UI.follow; render(); });

  async function playSeq() {
    if (A.clip('seq')) { A.stopClip('seq', 'now'); UI.ph = -1; paintPh(); updPlay(); return; }
    A.unlock();
    await A.loadBeat(ST);
    A.launch('seq', ST, { q: 'bar', live: true });
    updPlay();
  }
  const updPlay = () => { const on = !!A.clip('seq') && A.clip('seq').stopG === Infinity; $('#playBtn').classList.toggle('on', on); $('#fabPlay').classList.toggle('on', on); };
  $('#playBtn').addEventListener('click', playSeq);
  $('#fabPlay').addEventListener('click', playSeq);
  // schwebender Play-Knopf, sobald der große oben aus dem Bild gescrollt ist
  UI.playSeen = true;
  const updFab = () => { $('#fabPlay').hidden = UI.playSeen || UI.view !== 'vSeq'; };
  if (window.IntersectionObserver) new IntersectionObserver((es) => { UI.playSeen = es[0].isIntersecting; updFab(); }).observe($('#playBtn'));

  /* ---------- Farben (Themes) ---------- */
  const THEMES = [
    { id: 'lime', name: 'NACHT · LIME', bg: '#0b0b0b', acc: '#e9f03a', syn: '#9d7bff' },
    { id: 'neon', name: 'NACHT · NEON', bg: '#08090a', acc: '#39ff14', syn: '#b06bff' },
    { id: 'lila', name: 'NACHT · LILA', bg: '#0c0a12', acc: '#b47bff', syn: '#4fe3ff' },
    { id: 'grau-neon', name: 'HELLGRAU · NEON', bg: '#d7d7d3', acc: '#19d400', syn: '#7c3aed' },
    { id: 'grau-lila', name: 'HELLGRAU · LILA', bg: '#d9d8de', acc: '#7c3aed', syn: '#0aa5c9' },
    { id: 'weiss', name: 'WEISS · SCHWARZ', bg: '#f3f3f1', acc: '#111111', syn: '#ff4fa3' },
  ];
  const hex = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((x) => x + x).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
  const toHex = (a) => '#' + a.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
  const lum = (h) => { const [r, g, b] = hex(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  let THEME = store.get('bbbeat-theme', { id: 'lime' });
  function themeColors(t) { if (t.id === 'custom') return t; return Object.assign({}, THEMES.find((x) => x.id === t.id) || THEMES[0]); }
  function applyTheme(t) {
    const c = themeColors(t), light = lum(c.bg) > 0.35, W = '#ffffff', K = '#000000', st = document.documentElement.style;
    const v = light ? {
      '--cell': mix(c.bg, K, 0.1), '--cell-ph': mix(c.bg, K, 0.2), '--line': mix(c.bg, K, 0.17), '--el': mix(c.bg, K, 0.07), '--el2': mix(c.bg, K, 0.04), '--el3': mix(c.bg, K, 0.13),
      '--sheet': mix(c.bg, W, 0.45), '--card': mix(c.bg, W, 0.3), '--txt': '#121212', '--mut': '#5c5c58', '--syn-t': mix(c.syn, K, 0.25),
    } : {
      '--cell': mix(c.bg, W, 0.14), '--cell-ph': mix(c.bg, W, 0.23), '--line': mix(c.bg, W, 0.16), '--el': mix(c.bg, W, 0.1), '--el2': mix(c.bg, W, 0.05), '--el3': mix(c.bg, W, 0.15),
      '--sheet': mix(c.bg, W, 0.06), '--card': mix(c.bg, W, 0.05), '--txt': '#f4f4f2', '--mut': '#7d7d7a', '--syn-t': mix(c.syn, W, 0.35),
    };
    Object.assign(v, { '--bg': c.bg, '--acc': c.acc, '--syn': c.syn, '--on-acc': lum(c.acc) > 0.4 ? '#0b0b0b' : '#ffffff',
      '--acc-d': mix(c.acc, c.bg, 0.6), '--acc-l': mix(c.acc, W, 0.4), '--syn-d': mix(c.syn, c.bg, 0.62), '--syn-d2': mix(c.syn, c.bg, 0.3) });
    Object.entries(v).forEach(([k, x]) => st.setProperty(k, x));
    st.colorScheme = light ? 'light' : 'dark';
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = c.bg;
    UI.theme = c;
  }
  applyTheme(THEME);
  function renderThemes() {
    const box = $('#swatches'); box.innerHTML = '';
    THEMES.forEach((t) => {
      const b = el('button', 'sw' + (THEME.id === t.id ? ' on' : ''));
      b.style.background = t.bg; b.style.color = t.acc; b.style.borderColor = mix(t.bg, lum(t.bg) > 0.35 ? '#000000' : '#ffffff', 0.18);
      b.appendChild(el('span', null, t.name));
      const d = el('span', 'dots'); [t.acc, t.syn].forEach((x) => { const i = el('i'); i.style.background = x; d.appendChild(i); }); b.appendChild(d);
      b.addEventListener('click', () => { THEME = { id: t.id }; store.set('bbbeat-theme', THEME); applyTheme(THEME); renderThemes(); });
      box.appendChild(b);
    });
    const c = UI.theme; $('#cBg').value = c.bg; $('#cAcc').value = c.acc; $('#cSyn').value = c.syn;
  }
  ['#cBg', '#cAcc', '#cSyn'].forEach((q) => $(q).addEventListener('input', () => {
    THEME = { id: 'custom', bg: $('#cBg').value, acc: $('#cAcc').value, syn: $('#cSyn').value };
    store.set('bbbeat-theme', THEME); applyTheme(THEME); $$('#swatches .sw').forEach((b) => b.classList.remove('on'));
  }));
  $('#themeBtn').addEventListener('click', () => { renderThemes(); $('#themeSheet').hidden = false; });
  $('#clearBtn').addEventListener('click', () => { ST.rows.forEach((r) => r.steps.fill(r.syn ? null : false)); ST.tip = 'Tippe in die Felder, um Schläge zu setzen'; render(); saveCur(); });

  const SUGGEST = ['kick', 'clap', 'hat', 'ohat', 'bass', 'perc', 'stab', 'vox', 'snare', 'cym', 'fx', 'rumble'];
  $('#addSyn').addEventListener('click', () => {
    if (ST.rows.length >= MAX_ROWS) return;
    A.unlock();
    const hasBass = ST.rows.some((r) => r.syn && SY.catOf(r.syn.p) === 'Bass');
    ST.rows.push(SY.newRow(ST.len, hasBass ? 'Dub Chord' : 'Fat Moog Bass')); render(); saveCur();
    openSyn(ST.rows.length - 1, 'muster');
  });
  $('#addDrum').addEventListener('click', () => {
    if (ST.rows.length >= MAX_ROWS) return;
    const used = new Set(ST.rows.filter((r) => !r.syn).map((r) => B.sound(r.snd).cat));
    const cat = SUGGEST.find((c) => !used.has(c)) || 'perc';
    const snd = B.SOUNDS.find((s) => s.cat === cat && (UI.style === 'all' || s.styles.includes(UI.style))) || B.SOUNDS.find((s) => s.cat === cat);
    ST.rows.push(newRow(snd.id, ST.len)); render(); saveCur();
    openSheet(ST.rows.length - 1);
  });

  /* ---------- Sound-Auswahl ---------- */
  function openSheet(i) {
    A.unlock();
    if (ST.rows[i].syn) { openSyn(i); return; }
    UI.edit = i; UI.cat = B.sound(ST.rows[i].snd).cat;
    $('#sheet').hidden = false; renderSheet();
  }
  function renderSheet() {
    const r = ST.rows[UI.edit]; if (!r || r.syn) { $('#sheet').hidden = true; return; }
    const cur = B.sound(r.snd);
    $('#sheetKick').textContent = `SPUR ${UI.edit + 1} · JETZT: ${cur.name.toUpperCase()}`;
    const sty = $('#styles'); sty.innerHTML = '';
    B.STYLES.forEach((s) => { const b = el('button', s.id === UI.style ? 'on' : '', s.label); b.addEventListener('click', () => { UI.style = s.id; renderSheet(); }); sty.appendChild(b); });
    const cats = $('#cats'); cats.innerHTML = '';
    B.CATS.forEach((c) => {
      const n = B.SOUNDS.filter((s) => s.cat === c.id && (UI.style === 'all' || s.styles.includes(UI.style))).length;
      if (!n) return;
      const b = el('button', c.id === UI.cat ? 'on' : '', c.label); b.addEventListener('click', () => { UI.cat = c.id; renderSheet(); }); cats.appendChild(b);
    });
    let items = B.SOUNDS.filter((s) => s.cat === UI.cat && (UI.style === 'all' || s.styles.includes(UI.style)));
    if (!items.length) { UI.cat = (B.CATS.find((c) => B.SOUNDS.some((s) => s.cat === c.id && (UI.style === 'all' || s.styles.includes(UI.style)))) || B.CATS[0]).id; return renderSheet(); }
    const list = $('#list'); list.innerHTML = '';
    items.forEach((s) => {
      A.loadSound(s.id);
      const b = el('button', 'snd' + (s.id === r.snd ? ' on' : ''));
      const l = el('span', null, s.name);
      l.appendChild(el('span', 'sub', s.id === r.snd ? 'aktiv auf dieser Spur' : s.styles.map((x) => (B.STYLES.find((y) => y.id === x) || { label: x }).label).join(' · ')));
      b.append(l, el('small', null, s.kind.toUpperCase()));
      b.addEventListener('click', () => pick(s));
      list.appendChild(b);
    });
    $('#vol').value = r.vol; $('#tune').value = r.tune; $('#tuneVal').textContent = (r.tune > 0 ? '+' : '') + r.tune;
    $('#muteBtn').classList.toggle('on', r.mute); $('#muteBtn').textContent = r.mute ? 'STUMM ✓' : 'STUMM';
    $('#soloBtn').classList.toggle('on', ST.solo === UI.edit); $('#soloBtn').textContent = ST.solo === UI.edit ? 'SOLO ✓' : 'SOLO';
    $('#delRow').textContent = 'SPUR LÖSCHEN'; $('#delRow').dataset.sure = '';
    $('#delRow').disabled = ST.rows.length <= 1;
  }
  async function pick(s) {
    const r = ST.rows[UI.edit];
    r.snd = s.id; saveCur(); render(); renderSheet();
    await A.loadSound(s.id); // läuft der Beat, klingt er ab dem nächsten Schlag mit dem neuen Sound
    if (!A.clip('seq')) A.preview(r);
  }
  $('#vol').addEventListener('input', (e) => { ST.rows[UI.edit].vol = +e.target.value; saveCur(); });
  $('#vol').addEventListener('change', () => { if (!A.clip('seq')) A.preview(ST.rows[UI.edit]); });
  $('#tune').addEventListener('input', (e) => { const r = ST.rows[UI.edit]; r.tune = +e.target.value; $('#tuneVal').textContent = (r.tune > 0 ? '+' : '') + r.tune; saveCur(); });
  $('#tune').addEventListener('change', () => { if (!A.clip('seq')) A.preview(ST.rows[UI.edit]); });
  $('#muteBtn').addEventListener('click', () => { const r = ST.rows[UI.edit]; r.mute = !r.mute; saveCur(); render(); renderSheet(); });
  $('#soloBtn').addEventListener('click', () => { ST.solo = ST.solo === UI.edit ? null : UI.edit; render(); renderSheet(); });
  $('#delRow').addEventListener('click', (e) => {
    const b = e.currentTarget;
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'WIRKLICH LÖSCHEN?'; return; }
    ST.rows.splice(UI.edit, 1); ST.solo = null; saveCur(); render();
    $('#sheet').hidden = true; toast('Spur gelöscht');
  });

  $$('.sheet').forEach((sh) => sh.addEventListener('click', (e) => { if (e.target === sh || e.target.closest('[data-close]')) sh.hidden = true; }));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $$('.sheet').forEach((s) => { s.hidden = true; }); });

  /* ---------- Synth-Spur: Library · Muster · Noten (Klavierrolle) · Sound (Kurven & Effekte) ---------- */
  const SU = { tab: 'muster', cat: 'Bass', ph: 'bass', item: -1, oct: 0, page: 0, env: 'amp' };
  const PH_FOR = { Bass: 'bass', 'Dark Techno': 'bass', Pad: 'pad', Keys: 'chord', Brass: 'chord', Pluck: 'arp', Sequenz: 'arp', Lead: 'hook', FX: 'hook' };
  const synRow = () => ST.rows[UI.edit];
  function openSyn(i, tab) {
    A.unlock();
    UI.edit = i; const r = ST.rows[i];
    SU.cat = SY.catOf(r.syn.p); SU.page = UI.page; SU.item = -1;
    if (tab) SU.tab = tab;
    SU.ph = PH_FOR[SU.cat] || 'bass';
    $('#synSheet').hidden = false; renderSyn();
  }
  function renderSyn() {
    const r = synRow(); if (!r || !r.syn) { $('#synSheet').hidden = true; return; }
    $('#synKick').textContent = `SPUR ${UI.edit + 1} · ${r.syn.p.toUpperCase()} · TON ${SY.noteName(r.syn.root)}`;
    $('#synTitle').textContent = SY.label(r);
    $$('#synTabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === SU.tab));
    ['klang', 'muster', 'noten', 'sound'].forEach((t) => { $('#syn' + t[0].toUpperCase() + t.slice(1)).hidden = SU.tab !== t; });
    if (SU.tab === 'klang') renderSynKlang(r); else if (SU.tab === 'muster') renderSynMuster(r); else if (SU.tab === 'noten') renderRoll(r); else renderSound(r);
    $('#synVol').value = r.vol;
    $('#synMute').classList.toggle('on', r.mute); $('#synMute').textContent = r.mute ? 'STUMM ✓' : 'STUMM';
    $('#synSolo').classList.toggle('on', ST.solo === UI.edit); $('#synSolo').textContent = ST.solo === UI.edit ? 'SOLO ✓' : 'SOLO';
    $('#synDel').textContent = 'SPUR LÖSCHEN'; $('#synDel').dataset.sure = ''; $('#synDel').disabled = ST.rows.length <= 1;
  }
  $$('#synTabs button').forEach((b) => b.addEventListener('click', () => { SU.tab = b.dataset.tab; renderSyn(); }));
  const firstNotes = (r) => { const st = r.steps.find(Boolean); return st ? st.n : r.syn.last; };
  const synPreview = (r, notes, len) => { if (!A.clip('seq')) A.preview(r, notes || firstNotes(r), len); };
  const touchSeq = (r) => { saveCur(); repaintRow(UI.edit); const lab = $$('.row:not(.head) .lab', seq)[UI.edit]; if (lab) lab.classList.toggle('on', r.steps.some(Boolean)); };

  /* Library + Ausgangston */
  const WHITE = [0, 2, 4, 5, 7, 9, 11], BLACK = [[1, 0], [3, 1], [6, 3], [8, 4], [10, 5]];
  function setRoot(r, n) {
    n = clamp(n, 24, 96); const d = n - r.syn.root; if (!d) return;
    r.steps.forEach((st) => { if (st) st.n = st.n.map((x) => clamp(x + d, 12, 108)); }); // Melodie wandert mit
    r.syn.last = r.syn.last.map((x) => x + d); r.syn.root = n;
    touchSeq(r); renderSyn(); synPreview(r, [n], 0.4);
  }
  function renderSynKlang(r) {
    $('#rootName').textContent = SY.noteName(r.syn.root);
    const keys = $('#rootKeys'); keys.innerHTML = '';
    const base = r.syn.root - (((r.syn.root % 12) + 12) % 12), pc = ((r.syn.root % 12) + 12) % 12;
    WHITE.forEach((w) => { const b = el('button', 'w' + (w === pc ? ' on' : ''), SY.NN[w]); b.addEventListener('click', () => setRoot(r, base + w)); keys.appendChild(b); });
    BLACK.forEach(([k, after]) => { const b = el('button', 'b' + (k === pc ? ' on' : ''), SY.NN[k]); b.style.left = `calc(${(after + 1) * (100 / 7)}% - 5%)`; b.addEventListener('click', () => setRoot(r, base + k)); keys.appendChild(b); });
    const cats = $('#synCats'); cats.innerHTML = '';
    SY.CATS.forEach((c) => { const b = el('button', c.id === SU.cat ? 'on' : '', c.label); b.addEventListener('click', () => { SU.cat = c.id; renderSyn(); }); cats.appendChild(b); });
    const list = $('#synList'); list.innerHTML = '';
    SY.PRESETS.filter((p) => p.cat === SU.cat).forEach((p) => {
      const b = el('button', 'snd' + (p.name === r.syn.p ? ' on' : ''));
      const l = el('span', null, p.name); l.appendChild(el('span', 'sub', p.name === r.syn.p ? 'aktiv auf dieser Spur' : 'BB-1 Synth · ' + p.cat));
      b.append(l, el('small', null, 'SYNTH'));
      b.addEventListener('click', () => {
        const empty = !r.steps.some(Boolean);
        r.syn.p = p.name; r.syn.rev = null; r.syn.dly = null; r.syn.cut = 0; r.syn.mod = {};
        if (empty) { r.syn.root = SY.homeNote(p.name); r.syn.last = [r.syn.root]; }
        saveCur(); render(); renderSyn(); synPreview(r);
      });
      list.appendChild(b);
    });
  }
  $('#rootUp').addEventListener('click', () => { const r = synRow(); setRoot(r, r.syn.root + 12); });
  $('#rootDown').addEventListener('click', () => { const r = synRow(); setRoot(r, r.syn.root - 12); });

  /* Muster */
  function fillProgs(sel) { if (!sel.options.length) SY.PROGS.forEach((p, i) => sel.appendChild(new Option(p.tag + ' · ' + p.name, i))); }
  function renderSynMuster(r) {
    const cats = $('#phCats'); cats.innerHTML = '';
    SY.PHRASE_CATS.forEach((c) => { const b = el('button', c.id === SU.ph ? 'on' : '', c.label); b.addEventListener('click', () => { SU.ph = c.id; SU.item = -1; renderSyn(); }); cats.appendChild(b); });
    fillProgs($('#phProg')); $('#phProg').value = r.syn.prog; $('#phOct').value = SU.oct;
    const cat = SY.PHRASE_CATS.find((c) => c.id === SU.ph), list = $('#phList'); list.innerHTML = '';
    cat.items.forEach((it, i) => {
      const b = el('button', 'snd' + (i === SU.item ? ' on' : ''));
      const l = el('span', null, it.name); l.appendChild(el('span', 'sub', it.tag + (it.sound ? ' · Klang: ' + it.sound : '')));
      b.append(l, el('small', null, i === SU.item ? 'AKTIV' : 'SETZEN'));
      b.addEventListener('click', () => applyPhrase(i));
      list.appendChild(b);
    });
    const chords = SY.PROGS[r.syn.prog].ch.length, mode = SY.PROGS[r.syn.prog].mode === 'major' ? 'Dur' : 'Moll';
    $('#phHint').textContent = `Tonart: ${SY.NN[((r.syn.root % 12) + 12) % 12]}-${mode} (vom Ausgangston). ` + (chords > 1 && ST.len < chords * 16
      ? `Die Folge hat ${chords} Akkorde (je 1 Takt) – mit ${chords * 16 > 32 ? 64 : 32} Steps läuft sie ganz durch.`
      : 'Ein Muster ersetzt die Noten dieser Spur – danach unter NOTEN frei ändern.');
  }
  function applyPhrase(i) {
    const r = synRow(), oldRoot = r.syn.root;
    const g = SY.generate(SU.ph, i, r.syn.prog, ((r.syn.root % 12) + 12) % 12, ST.len, SU.oct);
    r.steps = g.steps; SU.item = i;
    if ($('#phSound').checked && g.sound && SY.PRESETS.some((p) => p.name === g.sound)) { r.syn.p = g.sound; r.syn.rev = null; r.syn.dly = null; r.syn.cut = 0; r.syn.mod = {}; }
    // Ausgangston in die Mitte des Musters legen (gleiche Tonart)
    const ns = []; r.steps.forEach((st) => { if (st) ns.push(...st.n); });
    if (ns.length) { const mid = Math.round((Math.min(...ns) + Math.max(...ns)) / 2), pc = ((oldRoot % 12) + 12) % 12; let rt = mid - ((mid - pc + 120) % 12); if (mid - rt > 6) rt += 12; r.syn.root = rt; }
    const st = r.steps.find(Boolean); if (st) r.syn.last = st.n.slice();
    saveCur(); render(); renderSyn();
    if (!A.clip('seq')) A.preview(r, firstNotes(r), 0.5);
  }
  $('#phProg').addEventListener('change', (e) => { synRow().syn.prog = +e.target.value; saveCur(); if (SU.item >= 0) applyPhrase(SU.item); else renderSyn(); });
  $('#phOct').addEventListener('change', (e) => { SU.oct = +e.target.value; if (SU.item >= 0) applyPhrase(SU.item); });

  /* Noten: Klavierrolle, Ausgangston ± 1 Oktave, Wischen = langer Ton, Akkord-Highlights */
  // Note n, die Schritt s klingen lässt: { s: Start, st } (Start selbst oder gehalten)
  function ownerOf(r, s, n) {
    for (let j = 0; j <= 64 && s - j >= 0; j++) { const p = r.steps[s - j]; if (p && p.n.includes(n)) return j === 0 || p.g > j + 0.05 ? { s: s - j, st: p } : null; }
    return null;
  }
  // vorherige gleiche Note, die in Schritt s hineinklingt, dort enden lassen
  function cutAt(r, s, n) { const o = ownerOf(r, s, n); if (o && o.s < s) o.st.g = s - o.s; }
  function renderRoll(r) {
    SU.page = clamp(SU.page, 0, pages() - 1);
    const pg = $('#rollPages'); pg.innerHTML = ''; pg.hidden = ST.len <= 16;
    for (let p = 0; p < pages(); p++) { const b = el('button', p === SU.page ? 'on' : '', `${p * 16 + 1}–${p * 16 + 16}`); b.addEventListener('click', () => { SU.page = p; renderRoll(r); }); pg.appendChild(b); }
    fillProgs($('#rollProg')); $('#rollProg').value = r.syn.prog;
    const ch = SY.chordForBar(r, SU.page), all = SY.progChords(r), scale = SY.scalePcs(r);
    const chips = $('#chordChips'); chips.innerHTML = ''; chips.appendChild(el('span', 'mini', `VORSCHLAG TAKT ${SU.page + 1}:`));
    const seen = new Set();
    all.forEach((c) => {
      if (seen.has(c.name)) return; seen.add(c.name);
      const b = el('button', c.name === ch.name ? 'sug' : '', c.name);
      b.title = 'Akkord auf Schritt ' + (SU.page * 16 + 1) + ' setzen';
      b.addEventListener('click', () => { // Akkord auf den ersten Schritt dieses Takts, 4 Schritte lang
        const s = SU.page * 16, notes = SY.voiceChord(r, c);
        notes.forEach((n) => cutAt(r, s, n));
        r.steps[s] = { n: notes, g: 4, v: 0.85, s: false }; r.syn.last = notes.slice();
        synPreview(r, notes, 0.6); renderRoll(r); touchSeq(r);
      });
      chips.appendChild(b);
    });
    const roll = $('#roll'); roll.innerHTML = '';
    const off = SU.page * 16, lo = r.syn.root - 12, hi = r.syn.root + 12;
    for (let n = hi; n >= lo; n--) {
      const pc = ((n % 12) + 12) % 12, bl = SY.isBlack(n), inCh = ch.pcs.has(pc);
      roll.appendChild(el('div', 'k' + (bl ? ' bl' : '') + (n === r.syn.root ? ' root' : inCh ? ' ch' : ''), SY.noteName(n)));
      for (let k = 0; k < 16; k++) {
        const s = off + k, c = el('button', 'n' + (inCh ? ' ch' : scale.has(pc) ? ' sc' : '') + (k % 4 === 0 ? ' beat' : ''));
        c.dataset.s = s; c.dataset.n = n; c.tabIndex = -1; c.setAttribute('aria-label', `${SY.noteName(n)}, Schritt ${s + 1}`);
        const o = ownerOf(r, s, n);
        if (o) c.classList.add(o.s === s ? 'on' : 'tie');
        roll.appendChild(c);
      }
    }
    paintPh();
  }
  $('#rollProg').addEventListener('change', (e) => { const r = synRow(); r.syn.prog = +e.target.value; saveCur(); renderRoll(r); });
  let rd = null; // laufende Geste in der Klavierrolle
  const rollCell = (e) => { const t = document.elementFromPoint(e.clientX, e.clientY); return t && t.closest ? t.closest('#roll .n') : null; };
  $('#roll').addEventListener('pointerdown', (e) => {
    const c = e.target.closest('.n'); if (!c) return;
    e.preventDefault(); A.unlock();
    const r = synRow(), s = +c.dataset.s, n = +c.dataset.n, o = ownerOf(r, s, n);
    $('#roll').setPointerCapture(e.pointerId);
    if (o) rd = { r, n, s0: o.s, st: o.st, existed: true, moved: false };
    else {
      cutAt(r, s, n);
      let st = r.steps[s];
      if (st) { st.n.push(n); st.n.sort((a, b) => a - b); } else st = r.steps[s] = { n: [n], g: 1, v: 0.85, s: false };
      r.syn.last = st.n.slice();
      rd = { r, n, s0: s, st, existed: false, moved: false };
      synPreview(r, [n], 0.25);
      renderRoll(r);
    }
  });
  $('#roll').addEventListener('pointermove', (e) => {
    if (!rd) return;
    const c = rollCell(e); if (!c) return;
    const s = +c.dataset.s; if (s <= rd.s0 && !rd.moved) return;
    const g = Math.max(1, s - rd.s0 + 1);
    if (g !== rd.st.g || !rd.moved) {
      rd.moved = true; rd.st.g = g;
      // Noten gleicher Höhe, die überdeckt werden, entfernen
      for (let k = rd.s0 + 1; k < rd.s0 + g && k < rd.r.steps.length; k++) { const q = rd.r.steps[k]; if (q && q.n.includes(rd.n)) { q.n = q.n.filter((x) => x !== rd.n); if (!q.n.length) rd.r.steps[k] = null; } }
      renderRoll(rd.r);
    }
  });
  const rollEnd = () => {
    if (!rd) return;
    const { r, n, s0, st, existed, moved } = rd; rd = null;
    if (existed && !moved) { st.n = st.n.filter((x) => x !== n); if (!st.n.length) r.steps[s0] = null; renderRoll(r); }
    else if (moved) synPreview(r, [n], Math.min(2, st.g * 15 / A.bpm));
    touchSeq(r);
  };
  $('#roll').addEventListener('pointerup', rollEnd); $('#roll').addEventListener('pointercancel', rollEnd);

  /* Sound: Hüllkurven zum Ziehen, Filter, Effekte */
  const effP = (r) => SY.patchFor(r);
  function setMod(r, path, v) { SY.setPath(r.syn.mod, path, v); saveCur(); }
  function knob(box, r, label, path, min, max, step, fmt, after) {
    const l = el('label'), cap = el('span'), inp = el('input');
    inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step; inp.value = SY.getPath(effP(r), path);
    const show = () => { cap.textContent = label + ' ' + (fmt ? fmt(+inp.value) : Math.round(+inp.value * 100)); };
    show();
    inp.addEventListener('input', () => { setMod(r, path, +inp.value); show(); if (after) after(+inp.value); });
    inp.addEventListener('change', () => synPreview(r, null, 0.6));
    l.append(cap, inp); box.appendChild(l); return inp;
  }
  const ms = (v) => { const t = v < 1 ? Math.round(v * 1000) + ' ms' : v.toFixed(1) + ' s'; return t; };
  function renderSound(r) {
    $$('#envSel button').forEach((b) => b.classList.toggle('on', b.dataset.env === SU.env));
    const ek = $('#envKnobs'); ek.innerHTML = '';
    const base = 'env.' + SU.env + '.', redraw = () => drawEnv(r);
    knob(ek, r, 'ATTACK', base + 'a', 0, 1, 0.01, (v) => ms(window.BBS.tA(v)), redraw);
    knob(ek, r, 'DECAY', base + 'd', 0, 1, 0.01, (v) => ms(window.BBS.tD(v)), redraw);
    knob(ek, r, 'SUSTAIN', base + 's', 0, 1, 0.01, (v) => Math.round(v * 100) + '%', redraw);
    knob(ek, r, 'RELEASE', base + 'r', 0, 1, 0.01, (v) => ms(window.BBS.tD(v)), redraw);
    knob(ek, r, 'KURVENFORM', base + 'curve', 0, 1, 0.01, (v) => (v < 0.33 ? 'weich' : v < 0.66 ? 'mittel' : 'knackig'), redraw);
    const fk = $('#fltKnobs'); fk.innerHTML = '';
    knob(fk, r, 'CUTOFF', 'flt.cut', 0.02, 1, 0.01, (v) => Math.round(window.BBS.fCut(v)) + ' Hz');
    knob(fk, r, 'RESONANZ', 'flt.res', 0, 0.95, 0.01);
    knob(fk, r, 'KURVE → FILTER', 'flt.env', 0, 1, 0.01);
    knob(fk, r, 'DRIVE IM FILTER', 'flt.drive', 0, 1, 0.01);
    const fx = $('#fxList'); fx.innerHTML = '';
    const p = effP(r);
    [['drive', 'DRIVE', [['amt', 'STÄRKE'], ['tone', 'TON']]], ['chorus', 'CHORUS', [['mix', 'MIX'], ['depth', 'TIEFE']]], ['phaser', 'PHASER', [['mix', 'MIX'], ['rate', 'TEMPO']]],
      ['delay', 'ECHO', [['mix', 'MIX'], ['fb', 'WIEDERH.']]], ['reverb', 'HALL', [['mix', 'MIX'], ['size', 'GRÖSSE']]]].forEach(([id, name, ks]) => {
      const row = el('div', 'fx'), on = !!p.fx[id].on, t = el('button', on ? 'on' : '', name + (on ? ' AN' : ''));
      t.addEventListener('click', () => { setMod(r, 'fx.' + id + '.on', !effP(r).fx[id].on); renderSound(r); synPreview(r, null, 0.6); });
      row.appendChild(t);
      ks.forEach(([k, lab]) => knob(row, r, lab, 'fx.' + id + '.' + k, 0, k === 'fb' ? 0.9 : 1, 0.01, null, () => { if (!effP(r).fx[id].on) { setMod(r, 'fx.' + id + '.on', true); t.classList.add('on'); t.textContent = name + ' AN'; } }));
      fx.appendChild(row);
    });
    requestAnimationFrame(() => drawEnv(r));
  }
  $$('#envSel button').forEach((b) => b.addEventListener('click', () => { SU.env = b.dataset.env; renderSound(synRow()); }));
  $('#soundReset').addEventListener('click', () => { const r = synRow(); r.syn.mod = {}; r.syn.cut = 0; r.syn.rev = null; r.syn.dly = null; saveCur(); renderSound(r); synPreview(r, null, 0.6); });
  // Hüllkurve: drei Punkte (Attack-Spitze, Decay/Sustain, Release-Ende)
  const cv = $('#envCv');
  function envGeom(r) {
    const W = cv.clientWidth, H = cv.clientHeight, e = effP(r).env[SU.env], pad = 12, seg = (W - pad * 2) / 4;
    const top = pad, bot = H - pad, ys = bot - (bot - top) * e.s;
    const xA = pad + e.a * seg, xD = xA + e.d * seg, xS = xD + seg * 0.7, xR = xS + e.r * seg;
    return { W, H, e, pad, seg, top, bot, ys, xA, xD, xS, xR };
  }
  function drawEnv(r) {
    if (!cv.clientWidth) return;
    const dpr = window.devicePixelRatio || 1, g = envGeom(r), x = cv.getContext('2d');
    cv.width = g.W * dpr; cv.height = g.H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.clearRect(0, 0, g.W, g.H);
    x.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--line'); x.lineWidth = 1;
    for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(g.pad + g.seg * i, g.top); x.lineTo(g.pad + g.seg * i, g.bot); x.stroke(); }
    const c = g.e.curve || 0.5, bend = (x0, y0, x1, y1, up) => { const k = 0.15 + c * 0.7; x.quadraticCurveTo(up ? x0 + (x1 - x0) * (1 - k) : x0 + (x1 - x0) * k * 0.3, up ? y1 : y1, x1, y1); };
    x.beginPath(); x.moveTo(g.pad, g.bot);
    bend(g.pad, g.bot, g.xA, g.top, true); bend(g.xA, g.top, g.xD, g.ys, false);
    x.lineTo(g.xS, g.ys); bend(g.xS, g.ys, g.xR, g.bot, false);
    const col = SU.env === 'amp' ? UI.theme.acc : UI.theme.syn;
    x.strokeStyle = col; x.lineWidth = 3; x.stroke();
    x.lineTo(g.pad, g.bot); x.globalAlpha = 0.15; x.fillStyle = col; x.fill(); x.globalAlpha = 1;
    [[g.xA, g.top], [g.xD, g.ys], [g.xR, g.bot]].forEach(([px, py]) => { x.beginPath(); x.arc(px, py, 9, 0, 7); x.fillStyle = col; x.fill(); x.lineWidth = 2; x.strokeStyle = UI.theme.bg; x.stroke(); });
    x.fillStyle = '#777'; x.font = '700 10px system-ui'; ['A', 'D', 'S', 'R'].forEach((t, i) => x.fillText(t, g.pad + g.seg * i + 4, g.H - 2));
    const B2 = window.BBS;
    $('#envInfo').textContent = `${SU.env === 'amp' ? 'LAUTSTÄRKE' : 'FILTER'} · Attack ${ms(B2.tA(g.e.a))} · Decay ${ms(B2.tD(g.e.d))} · Sustain ${Math.round(g.e.s * 100)}% · Release ${ms(B2.tD(g.e.r))} – Punkte ziehen`;
  }
  let ed = null;
  cv.addEventListener('pointerdown', (e) => {
    const r = synRow(), g = envGeom(r), rc = cv.getBoundingClientRect(), px = e.clientX - rc.left, py = e.clientY - rc.top;
    const hs = [['a', g.xA, g.top], ['ds', g.xD, g.ys], ['r', g.xR, g.bot]].map(([k, hx, hy]) => [k, Math.hypot(px - hx, py - hy)]).sort((a, b) => a[1] - b[1]);
    if (hs[0][1] > 44) return;
    e.preventDefault(); cv.setPointerCapture(e.pointerId); ed = { k: hs[0][0], r };
  });
  cv.addEventListener('pointermove', (e) => {
    if (!ed) return;
    const r = ed.r, g = envGeom(r), rc = cv.getBoundingClientRect(), px = e.clientX - rc.left, py = e.clientY - rc.top, b = 'env.' + SU.env + '.';
    const v01 = (v) => clamp(Math.round(v * 100) / 100, 0, 1);
    if (ed.k === 'a') setMod(r, b + 'a', v01((px - g.pad) / g.seg));
    else if (ed.k === 'ds') { setMod(r, b + 'd', v01((px - g.xA) / g.seg)); setMod(r, b + 's', v01((g.bot - py) / (g.bot - g.top))); }
    else setMod(r, b + 'r', v01((px - g.xS) / g.seg));
    drawEnv(r);
  });
  const edEnd = () => { if (!ed) return; const r = ed.r; ed = null; renderSound(r); synPreview(r, null, 0.6); };
  cv.addEventListener('pointerup', edEnd); cv.addEventListener('pointercancel', edEnd);

  $('#synVol').addEventListener('input', (e) => { synRow().vol = +e.target.value; saveCur(); });
  $('#synVol').addEventListener('change', () => synPreview(synRow()));
  $('#synMute').addEventListener('click', () => { const r = synRow(); r.mute = !r.mute; saveCur(); render(); renderSyn(); });
  $('#synSolo').addEventListener('click', () => { ST.solo = ST.solo === UI.edit ? null : UI.edit; render(); renderSyn(); });
  $('#synClear').addEventListener('click', () => { const r = synRow(); r.steps.fill(null); SU.item = -1; saveCur(); render(); renderSyn(); });
  $('#synDel').addEventListener('click', (e) => {
    const b = e.currentTarget;
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'WIRKLICH LÖSCHEN?'; return; }
    ST.rows.splice(UI.edit, 1); ST.solo = null; saveCur(); render();
    $('#synSheet').hidden = true; toast('Spur gelöscht');
  });

  /* ---------- Presets ---------- */
  function loadBeat(b, keepId) {
    const wasPlaying = !!A.clip('seq');
    ST = fixBeat(JSON.parse(JSON.stringify(b)));
    if (!keepId) delete ST.id;
    setBpm(ST.bpm || A.bpm); UI.page = 0;
    A.loadBeat(ST);
    if (wasPlaying) { const c = A.clip('seq'); if (c) c.beat = ST; }
    render(); saveCur();
  }
  $('#presetBtn').addEventListener('click', () => {
    const list = $('#presetList'); list.innerHTML = ''; let grp = '';
    B.PRESETS.forEach((p) => {
      if (p.group !== grp) { grp = p.group; list.appendChild(el('div', 'grp-h', grp)); }
      const b = el('button', 'snd' + (p.beat.name === ST.name ? ' on' : ''));
      const l = el('span', null, p.beat.name); l.appendChild(el('span', 'sub', p.beat.tip));
      b.append(l, el('small', null, p.beat.len + ' · ' + p.beat.bpm + ' BPM'));
      b.addEventListener('click', () => { loadBeat(p.beat); $('#presetSheet').hidden = true; toast(p.beat.name + ' geladen'); });
      list.appendChild(b);
    });
    $('#presetSheet').hidden = false;
  });

  /* ---------- Meine Beats (speichern / laden) ---------- */
  function openBeats(focus) {
    $('#beatName').value = ST.name || '';
    renderBeats(); $('#beatSheet').hidden = false;
    if (focus) setTimeout(() => $('#beatName').focus(), 60);
  }
  function renderBeats() {
    const list = $('#beatList'); list.innerHTML = '';
    if (!LIB.length) list.appendChild(el('p', 'muted', 'Noch keine Beats gespeichert. Gib oben einen Namen ein und tippe SPEICHERN.'));
    LIB.forEach((b) => {
      const it = el('div', 'snd' + (b.id === ST.id ? ' on' : ''));
      const l = el('span', null, b.name); l.appendChild(el('span', 'sub', `${b.len} Steps · ${b.bpm} BPM · ${b.rows.length} Spuren`));
      const acts = el('span', 'acts');
      const load = el('button', null, 'LADEN'); load.addEventListener('click', () => { loadBeat(b, true); $('#beatSheet').hidden = true; toast(b.name + ' geladen'); });
      const pad = el('button', null, '→ PAD'); pad.addEventListener('click', () => assignToFreePad(b));
      const del = el('button', null, '✕'); del.setAttribute('aria-label', 'Löschen');
      del.addEventListener('click', () => {
        if (!del.dataset.sure) { del.dataset.sure = '1'; del.textContent = 'SICHER?'; return; }
        LIB = LIB.filter((x) => x.id !== b.id); saveLib(); if (ST.id === b.id) delete ST.id; renderBeats();
      });
      acts.append(load, pad, del); it.append(l, acts); list.appendChild(it);
    });
  }
  function saveBeat(asNew) {
    const name = ($('#beatName').value || ST.name || 'Mein Beat').trim().slice(0, 40);
    ST.name = name;
    if (asNew || !ST.id || !LIB.some((b) => b.id === ST.id)) ST.id = uid();
    const copy = JSON.parse(JSON.stringify(ST)); copy.solo = null; copy.saved = Date.now();
    const i = LIB.findIndex((b) => b.id === ST.id);
    if (i >= 0) LIB[i] = copy; else LIB.unshift(copy);
    saveLib(); saveCur(); render(); renderBeats(); toast('„' + name + '“ gespeichert');
  }
  $('#saveForm').addEventListener('submit', (e) => { e.preventDefault(); saveBeat(false); });
  $('#saveNew').addEventListener('click', () => saveBeat(true));
  $('#saveBtn').addEventListener('click', () => openBeats(true));
  $('#beatsBtn').addEventListener('click', () => openBeats(false));
  $('#title').addEventListener('click', () => openBeats(true));

  /* ---------- Launchpad ---------- */
  const ROWS = 8, COLS = 8;
  function defaultPads() {
    const pads = {}, colCol = [0, 1, 2, 3, 4, 5, 6];
    B.GENRES.forEach((g, r) => {
      g.parts.forEach((_, p) => { pads[r + '-' + p] = { src: { t: 'part', g: r, p }, mode: 'loop', rep: 0, speed: 1, follow: 'stop', color: colCol[p], vol: 0.9 }; });
      // komplette Tracks: Spalte 7, Reihen 5–8 (nur einer gleichzeitig)
      const pi = B.PRESETS.findIndex((x) => x.beat.name.startsWith(g.name === 'Electro' ? 'Electro Funk' : g.name === 'Techno' ? 'Peak Techno' : g.name === 'Tech House' ? 'Tech House' : 'Classic House'));
      if (pi >= 0) pads[(r + 4) + '-6'] = { src: { t: 'preset', i: pi }, mode: 'loop', rep: 0, speed: 1, follow: 'stop', color: 6, vol: 0.9 };
    });
    return { pads, quant: 'bar' };
  }
  const partCache = {};
  function padBeat(cfg) {
    if (!cfg || !cfg.src) return null;
    const s = cfg.src;
    if (s.t === 'beat') return LIB.find((b) => b.id === s.id) || null;
    if (s.t === 'preset') return (B.PRESETS[s.i] || {}).beat || null;
    if (s.t === 'part') { const k = s.g + ':' + s.p; const g = B.GENRES[s.g]; return g ? (partCache[k] = partCache[k] || B.partBeat(g, s.p)) : null; }
    return null;
  }
  const GSHORT = { house: 'HOUS', tech: 'TECH', techno: 'TCNO', electro: 'ELEC' }, PSHORT = ['DRUM', 'BASS', 'PERC', 'CHRD', 'VOX', 'FX'];
  const padName = (cfg) => { const b = padBeat(cfg); if (!b) return ''; return cfg.src.t === 'part' ? PSHORT[cfg.src.p] + '\n' + GSHORT[B.GENRES[cfg.src.g].id] : b.name; };
  const lp = $('#lp');
  function renderPads() {
    lp.innerHTML = '';
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const k = r + '-' + c, cfg = PAD.pads[k], b = el('button', 'pad' + (cfg && padBeat(cfg) ? ' has' : '') + (UI.editPad ? ' edit' : ''));
        b.dataset.k = k;
        if (cfg) b.style.setProperty('--pc', B.PAD_COLORS[cfg.color || 0]);
        const nm = cfg ? padName(cfg) : '';
        b.setAttribute('aria-label', nm || 'Leeres Pad');
        if (nm) b.appendChild(el('span', null, nm + (cfg.speed !== 1 ? ' ' + spLabel(cfg.speed) : '')));
        b.appendChild(el('i'));
        lp.appendChild(b);
      }
      const side = el('button', 'side', '▶'); side.dataset.scene = r; side.setAttribute('aria-label', 'Reihe ' + (r + 1) + ' starten'); lp.appendChild(side);
    }
    for (let c = 0; c < COLS; c++) { const s = el('button', 'stop', '■'); s.dataset.stop = c; s.setAttribute('aria-label', 'Spalte ' + (c + 1) + ' stoppen'); lp.appendChild(s); }
    const all = el('button', 'stop corner', 'ALLE'); all.dataset.stopall = '1'; lp.appendChild(all);
    $('#quantBtn').textContent = 'START: ' + ({ bar: 'TAKT', beat: 'SCHLAG', off: 'SOFORT' })[PAD.quant];
    $('#editBtn').classList.toggle('on', UI.editPad);
    $('#lpTip').textContent = UI.editPad ? 'Tippe ein Pad, um ihm einen Beat zuzuweisen – Länge, Tempo und Modus einstellen' : 'Tippe ein Pad zum Starten · ▶ rechts startet die ganze Reihe · ■ unten stoppt die Spalte';
    padCache = {}; midiCache = {};
  }
  const spLabel = (s) => ({ 0.5: '½×', 0.75: '¾×', 1: '1×', 1.5: '1½×', 2: '2×' })[s] || s + '×';
  async function launchPad(k, opt) {
    const cfg = PAD.pads[k], beat = padBeat(cfg); if (!beat) return;
    A.unlock();
    const [r, c] = k.split('-').map(Number);
    const go = () => A.launch('pad-' + k, beat, Object.assign({
      group: c, speed: cfg.speed || 1, repeats: cfg.mode === 'once' ? 1 : (cfg.rep || 0), vol: cfg.vol == null ? 0.9 : cfg.vol,
      q: cfg.mode === 'hold' ? 'off' : PAD.quant,
      onEnd: (clip, g) => { if (cfg.follow === 'next') { const nk = (r + 1) + '-' + c; if (PAD.pads[nk] && padBeat(PAD.pads[nk])) launchPad(nk, { startG: g }); } },
    }, opt || {}));
    if (beat.rows.every((x) => A.isLoaded(x.snd))) go(); else { await A.loadBeat(beat); go(); }
  }
  lp.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    A.unlock();
    if (b.dataset.k) {
      const k = b.dataset.k, cfg = PAD.pads[k];
      if (UI.editPad || !cfg || !padBeat(cfg)) { if (UI.editPad || !cfg) openPad(k); return; }
      if (cfg.mode === 'hold') { launchPad(k); b.setPointerCapture(e.pointerId); b.dataset.held = '1'; return; }
      const st = A.clipState('pad-' + k);
      if (st === 'playing' || st === 'queued') A.stopClip('pad-' + k, st === 'queued' ? 'now' : PAD.quant); else launchPad(k);
    } else if (b.dataset.scene != null) {
      const r = +b.dataset.scene;
      for (let c = 0; c < COLS; c++) if (PAD.pads[r + '-' + c] && padBeat(PAD.pads[r + '-' + c])) launchPad(r + '-' + c);
    } else if (b.dataset.stop != null) A.stopGroup(+b.dataset.stop, PAD.quant);
    else if (b.dataset.stopall) A.stopAll();
  });
  const release = (e) => { const b = e.target.closest && e.target.closest('.pad'); if (b && b.dataset.held) { delete b.dataset.held; A.stopClip('pad-' + b.dataset.k, 'now'); } };
  lp.addEventListener('pointerup', release); lp.addEventListener('pointercancel', release);
  $('#quantBtn').addEventListener('click', () => { const o = ['bar', 'beat', 'off']; PAD.quant = o[(o.indexOf(PAD.quant) + 1) % 3]; savePad(); renderPads(); });
  $('#editBtn').addEventListener('click', () => { UI.editPad = !UI.editPad; renderPads(); });
  $('#stopAllBtn').addEventListener('click', () => A.stopAll());

  let padCache = {};
  function paintPads() {
    const beatOn = A.player.running && (A.player.lastG % 4) < 1;
    $$('.pad', lp).forEach((b) => {
      const k = b.dataset.k, id = 'pad-' + k, st = A.clipState(id), c = A.clip(id);
      let prog = 0;
      if (c && c.queue && c.queue.length) { const now = A.now(); let last = null; for (const q of c.queue) { if (q.t <= now) last = q; else break; } if (last) prog = (last.step + 1) / (c.beat.len || 16); }
      const key = (st || '') + '|' + Math.round(prog * 32) + '|' + (st === 'playing' && beatOn);
      if (padCache[k] === key) return; padCache[k] = key;
      b.classList.toggle('live', st === 'playing' || st === 'stopping');
      b.classList.toggle('queued', st === 'queued'); b.classList.toggle('stopping', st === 'stopping');
      b.classList.toggle('beat', st === 'playing' && beatOn);
      $('i', b).style.width = st ? (prog * 100) + '%' : '0';
    });
    const n = $$('.pad.live', lp).length;
    $('#lpInfo').textContent = n ? n + (n === 1 ? ' Pad spielt' : ' Pads spielen') : '';
  }

  /* Pad belegen */
  let padKey = null;
  const segSet = (id, v) => $$('#' + id + ' button').forEach((b) => b.classList.toggle('on', b.dataset.v === String(v)));
  function openPad(k) {
    padKey = k;
    const [r, c] = k.split('-').map(Number);
    const cfg = PAD.pads[k] || { src: null, mode: 'loop', rep: 0, speed: 1, follow: 'stop', color: c % 8, vol: 0.9 };
    PAD.pads[k] = cfg;
    $('#padKick').textContent = `REIHE ${r + 1} · SPALTE ${c + 1}`;
    const sel = $('#padSrc'); sel.innerHTML = '';
    sel.appendChild(new Option('— leer —', ''));
    const og = (label) => { const g = document.createElement('optgroup'); g.label = label; sel.appendChild(g); return g; };
    if (LIB.length) { const g = og('MEINE BEATS'); LIB.forEach((b) => g.appendChild(new Option(b.name + ' (' + b.len + ')', 'beat:' + b.id))); }
    B.GENRES.forEach((gn, gi) => { const g = og('PARTS · ' + gn.name.toUpperCase()); B.PART_NAMES.forEach((p, pi) => g.appendChild(new Option(p + ' – ' + gn.name, 'part:' + gi + ':' + pi))); });
    { const g = og('PRESETS'); B.PRESETS.forEach((p, i) => g.appendChild(new Option(p.beat.name, 'preset:' + i))); }
    const s = cfg.src; sel.value = !s ? '' : s.t === 'beat' ? 'beat:' + s.id : s.t === 'part' ? 'part:' + s.g + ':' + s.p : 'preset:' + s.i;
    segSet('padMode', cfg.mode); segSet('padRep', cfg.rep); segSet('padSpeed', cfg.speed); segSet('padFollow', cfg.follow);
    const sw = $('#padColor'); sw.innerHTML = '';
    B.PAD_COLORS.forEach((col, i) => { const b = el('button', i === cfg.color ? 'on' : ''); b.style.background = col; b.setAttribute('aria-label', 'Farbe ' + (i + 1)); b.addEventListener('click', () => { cfg.color = i; savePad(); openPad(k); renderPads(); }); sw.appendChild(b); });
    $('#padVol').value = cfg.vol == null ? 0.9 : cfg.vol;
    $('#padRep').closest('.row-opts').hidden = cfg.mode !== 'loop';
    $('#padSheet').hidden = false;
  }
  $('#padSrc').addEventListener('change', (e) => {
    const cfg = PAD.pads[padKey], v = e.target.value;
    if (!v) cfg.src = null;
    else { const [t, a, b] = v.split(':'); cfg.src = t === 'beat' ? { t, id: a } : t === 'part' ? { t, g: +a, p: +b } : { t, i: +a }; A.loadBeat(padBeat(cfg)); }
    savePad(); renderPads();
  });
  const segBind = (id, key, num) => $$('#' + id + ' button').forEach((b) => b.addEventListener('click', () => {
    const cfg = PAD.pads[padKey]; cfg[key] = num ? +b.dataset.v : b.dataset.v; savePad(); segSet(id, cfg[key]); renderPads();
    $('#padRep').closest('.row-opts').hidden = cfg.mode !== 'loop';
    const c = A.clip('pad-' + padKey); if (c && key === 'speed') c.speed = cfg.speed; // Tempo wirkt sofort
  }));
  segBind('padMode', 'mode'); segBind('padRep', 'rep', true); segBind('padSpeed', 'speed', true); segBind('padFollow', 'follow');
  $('#padVol').addEventListener('input', (e) => { const cfg = PAD.pads[padKey]; cfg.vol = +e.target.value; savePad(); const c = A.clip('pad-' + padKey); if (c) c.bus.gain.setTargetAtTime(cfg.vol, A.now(), 0.02); });
  $('#padTry').addEventListener('click', () => { const st = A.clipState('pad-' + padKey); if (st) A.stopClip('pad-' + padKey, 'now'); else launchPad(padKey); });
  $('#padOpen').addEventListener('click', () => {
    const cfg = PAD.pads[padKey], b = padBeat(cfg); if (!b) return;
    loadBeat(b, cfg.src.t === 'beat'); $('#padSheet').hidden = true; showView('vSeq');
  });
  $('#padClear').addEventListener('click', () => { A.stopClip('pad-' + padKey, 'now'); delete PAD.pads[padKey]; savePad(); renderPads(); $('#padSheet').hidden = true; });
  function assignToFreePad(b) {
    for (const r of [4, 5, 6, 7, 0, 1, 2, 3]) for (let c = 0; c < COLS; c++) {
      const k = r + '-' + c;
      if (!PAD.pads[k] || !padBeat(PAD.pads[k])) {
        PAD.pads[k] = { src: { t: 'beat', id: b.id }, mode: 'loop', rep: 0, speed: 1, follow: 'stop', color: (r + c) % 8, vol: 0.9 };
        savePad(); renderPads(); toast(`„${b.name}“ liegt auf Pad Reihe ${r + 1}, Spalte ${c + 1}`, 2600); return;
      }
    }
    toast('Alle Pads sind belegt');
  }

  /* ---------- Echtes Launchpad (Web MIDI, Programmer-Modus) ---------- */
  const MIDI = { access: null, outs: [] };
  const LED = [[53, 55], [37, 39], [9, 11], [21, 23], [13, 15], [3, 1], [49, 51], [5, 7]];
  let midiCache = {};
  $('#midiBtn').addEventListener('click', async () => {
    if (!navigator.requestMIDIAccess) { toast('MIDI geht in Chrome oder Edge am Computer – nicht im iPhone-Browser', 3200); return; }
    try {
      try { MIDI.access = await navigator.requestMIDIAccess({ sysex: true }); } catch (e) { MIDI.access = await navigator.requestMIDIAccess(); }
    } catch (e) { toast('MIDI wurde nicht erlaubt', 2400); return; }
    const bind = () => {
      MIDI.outs = [];
      MIDI.access.inputs.forEach((i) => { i.onmidimessage = onMidi; });
      MIDI.access.outputs.forEach((o) => {
        if (!/launch|lpmini|lpx|lppro/i.test(o.name || '')) return;
        MIDI.outs.push(o);
        [[0x0d], [0x0c], [0x0e]].forEach(([id]) => { try { o.send([0xf0, 0x00, 0x20, 0x29, 0x02, id, 0x0e, 0x01, 0xf7]); } catch (e) { /* ohne SysEx */ } });
      });
      midiCache = {};
      const n = MIDI.access.inputs.size;
      toast(n ? `MIDI verbunden (${MIDI.outs.length ? 'Launchpad erkannt' : n + ' Gerät(e)'})` : 'Kein MIDI-Gerät gefunden – Launchpad per USB anschließen', 2600);
      $('#midiBtn').classList.toggle('on', n > 0);
    };
    MIDI.access.onstatechange = bind; bind();
  });
  function onMidi(e) {
    const [st, d1, d2] = e.data, type = st & 0xf0;
    const down = (type === 0x90 || type === 0xb0) && d2 > 0, up = type === 0x80 || ((type === 0x90 || type === 0xb0) && d2 === 0);
    const R = Math.floor(d1 / 10), C = d1 % 10;
    if (type === 0xb0 && d1 >= 91 && d1 <= 98) { if (down) A.stopGroup(d1 - 91, PAD.quant); return; }
    if (R < 1 || R > 8 || C < 1 || C > 9) return;
    const r = 8 - R, c = C - 1;
    if (c === 8) { if (down) $(`[data-scene="${r}"]`, lp).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return; }
    const pad = $(`.pad[data-k="${r}-${c}"]`, lp); if (!pad) return;
    if (down) pad.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    if (up && pad.dataset.held) pad.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
  }
  function paintMidi() {
    if (!MIDI.outs.length) return;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const k = r + '-' + c, cfg = PAD.pads[k], st = A.clipState('pad-' + k), note = (8 - r) * 10 + c + 1;
      const col = cfg && padBeat(cfg) ? LED[cfg.color || 0] : null;
      const msg = !col ? [0x90, note, 0] : st === 'queued' ? [0x91, note, col[0]] : st === 'stopping' ? [0x92, note, col[0]] : st === 'playing' ? [0x90, note, col[0]] : [0x90, note, col[1]];
      const key = msg.join(',');
      if (midiCache[k] === key) continue; midiCache[k] = key;
      MIDI.outs.forEach((o) => { try { if (msg[0] !== 0x90) o.send([0x90, note, col ? col[1] : 0]); o.send(msg); } catch (e) { /* */ } });
    }
  }

  /* ---------- Aufnahme & Export ---------- */
  const TAKES = [];
  $('#recBtn').addEventListener('click', () => {
    if (!A.rec.on) { A.startRec(); $('#recBtn').classList.add('on'); $('#recBtn').textContent = '● STOP'; toast('Aufnahme läuft'); return; }
    const au = A.stopRec(); $('#recBtn').classList.remove('on'); $('#recBtn').textContent = '● REC';
    if (!au || au.ch[0].length < au.sr * 0.3) { toast('Aufnahme war leer'); return; }
    TAKES.unshift({ name: 'Launchpad Session ' + new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }), au });
    renderTakes(); toast('Aufnahme fertig – unter EXPORT', 2400);
  });
  function renderTakes() {
    const box = $('#takes'); box.innerHTML = '';
    if (!TAKES.length) { box.appendChild(el('p', 'muted', 'Noch keine Aufnahme.')); return; }
    TAKES.forEach((t, i) => {
      const d = el('div', 'take');
      d.appendChild(el('strong', null, `${t.name} · ${(t.au.ch[0].length / t.au.sr).toFixed(1)} s`));
      const au = el('audio'); au.controls = true; au.src = t.url || (t.url = URL.createObjectURL(A.wav(t.au))); d.appendChild(au);
      const btns = el('div', 'btns');
      const mp3 = el('button', 'ghost', 'MP3 SPEICHERN'); mp3.addEventListener('click', () => exportAudio(t.au, t.name, 'mp3', mp3));
      const wav = el('button', 'ghost', 'WAV'); wav.addEventListener('click', () => exportAudio(t.au, t.name, 'wav', wav));
      const del = el('button', 'ghost danger', '✕'); del.addEventListener('click', () => { URL.revokeObjectURL(t.url); TAKES.splice(i, 1); renderTakes(); });
      btns.append(mp3, wav, del); d.appendChild(btns); box.appendChild(d);
    });
  }
  const EXP = { rep: 4, fmt: 'mp3' };
  const segPick = (id, key) => $$('#' + id + ' button').forEach((b) => b.addEventListener('click', () => { EXP[key] = key === 'rep' ? +b.dataset.v : b.dataset.v; segSet(id, EXP[key]); }));
  segPick('expRep', 'rep'); segPick('expFmt', 'fmt'); segSet('expRep', EXP.rep); segSet('expFmt', EXP.fmt);
  $('#renderBtn').addEventListener('click', async () => {
    const btn = $('#renderBtn'), out = $('#renderOut'); btn.disabled = true; btn.textContent = 'RECHNE …';
    try {
      A.unlock();
      const au = await A.render(ST, EXP.rep, A.bpm);
      out.innerHTML = '';
      const d = el('div', 'take'); d.appendChild(el('strong', null, `${ST.name} · ${A.bpm} BPM · ${(au.ch[0].length / au.sr).toFixed(1)} s`));
      const player = el('audio'); player.controls = true; player.src = URL.createObjectURL(A.wav(au)); d.appendChild(player);
      const sv = el('button', 'big', EXP.fmt.toUpperCase() + ' SPEICHERN'); sv.addEventListener('click', () => exportAudio(au, ST.name + ' ' + A.bpm + 'bpm', EXP.fmt, sv));
      d.appendChild(sv); out.appendChild(d);
    } catch (e) { console.error(e); toast('Export fehlgeschlagen: ' + e.message, 3000); }
    btn.disabled = false; btn.textContent = 'AUDIO ERSTELLEN';
  });

  const dlP = window.claude && typeof window.claude.use === 'function' ? Promise.resolve(window.claude.use('downloads')).catch(() => null) : Promise.resolve(null);
  async function saveFile(blob, filename) {
    let dl = null;
    try { dl = await Promise.race([dlP, new Promise((r) => setTimeout(() => r(null), 1500))]); } catch (e) { dl = null; }
    if (dl) {
      try { await dl.save({ filename, data: blob }); toast('Gespeichert: ' + filename, 2400); return; } catch (e) {
        const code = e && e.code;
        if (code === 'declined') return;
        if (code === 'rejected_extension' || code === 'extension_not_enabled') { toast('Dieses Format geht hier nicht – bitte MP3 wählen', 3000); return; }
        if (code === 'rate_limited') { toast('Kurz warten und nochmal tippen', 2400); return; }
        if (code === 'host_unavailable') { toast('Diese App kann keine Dateien speichern – im Browser öffnen', 3200); return; }
        if (code === 'too_large') { toast('Datei zu groß – weniger Wiederholungen wählen', 3000); return; }
      }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
  }
  const fileName = (n, ext) => (n || 'beat').replace(/[^\w\- äöüÄÖÜß]+/g, '').trim().replace(/\s+/g, '_').slice(0, 60) + '.' + ext;
  let lameP = null;
  const loadLame = () => lameP || (lameP = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/lamejs/1.2.1/lame.min.js';
    s.onload = () => (window.lamejs ? res(window.lamejs) : rej(new Error('MP3-Encoder fehlt'))); s.onerror = () => { lameP = null; rej(new Error('MP3-Encoder konnte nicht laden (Internet?)')); };
    document.head.appendChild(s);
  }));
  async function toMp3(au, onProg) {
    const lame = await loadLame();
    const enc = new lame.Mp3Encoder(2, au.sr, 192), n = au.ch[0].length, block = 1152, parts = [];
    const L = new Int16Array(block), R = new Int16Array(block);
    for (let i = 0; i < n; i += block) {
      const m = Math.min(block, n - i);
      for (let j = 0; j < m; j++) { const a = clamp(au.ch[0][i + j], -1, 1), b = clamp(au.ch[1][i + j], -1, 1); L[j] = a * 32767; R[j] = b * 32767; }
      const buf = enc.encodeBuffer(m === block ? L : L.subarray(0, m), m === block ? R : R.subarray(0, m)); if (buf.length) parts.push(new Uint8Array(buf));
      if ((i / block) % 400 === 0) { onProg && onProg(i / n); await new Promise((r) => setTimeout(r, 0)); }
    }
    const end = enc.flush(); if (end.length) parts.push(new Uint8Array(end));
    return new Blob(parts, { type: 'audio/mpeg' });
  }
  async function exportAudio(au, name, fmt, btn) {
    const label = btn.textContent; btn.disabled = true;
    try {
      let blob;
      if (fmt === 'mp3') blob = await toMp3(au, (p) => { btn.textContent = 'MP3 … ' + Math.round(p * 100) + '%'; });
      else blob = A.wav(au);
      btn.textContent = label; await saveFile(blob, fileName(name, fmt));
    } catch (e) { console.error(e); toast(e.message || 'Export fehlgeschlagen', 3000); }
    btn.disabled = false; btn.textContent = label;
  }

  /* Beats als Datei */
  const bundle = () => JSON.stringify({ app: 'bumbum-beat', v: 2, beats: LIB, pads: PAD, current: ST }, null, 1);
  $('#exportJson').addEventListener('click', () => saveFile(new Blob([bundle()], { type: 'application/json' }), 'bumbum-beats.json'));
  $('#copyJson').addEventListener('click', async () => { try { await navigator.clipboard.writeText(bundle()); toast('In die Zwischenablage kopiert'); } catch (e) { toast('Kopieren ging nicht'); } });
  $('#importJson').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (d.app !== 'bumbum-beat' || !Array.isArray(d.beats)) throw new Error('keine BUMBUM-Beat-Datei');
      let n = 0;
      d.beats.forEach((b) => { if (!b || !Array.isArray(b.rows)) return; const x = fixBeat(b); x.id = x.id || uid(); const i = LIB.findIndex((y) => y.id === x.id); if (i >= 0) LIB[i] = x; else LIB.push(x); n++; });
      if (d.pads && d.pads.pads) PAD = { pads: d.pads.pads, quant: d.pads.quant || 'bar' };
      saveLib(); savePad(); renderPads();
      $('#jsonMsg').textContent = n + ' Beats geladen.';
    } catch (err) { $('#jsonMsg').textContent = 'Datei konnte nicht gelesen werden: ' + err.message; }
    e.target.value = '';
  });

  /* ---------- Ansichten ---------- */
  function showView(v) {
    UI.view = v;
    $$('.view').forEach((s) => { s.hidden = s.id !== v; });
    $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.view === v));
    if (v === 'vPad') { renderPads(); Object.values(PAD.pads).forEach((cfg) => { const b = padBeat(cfg); if (b) A.loadBeat(b); }); }
    if (v === 'vExp') { $('#expBeatName').textContent = `Aktueller Beat: „${ST.name}“ · ${ST.len} Steps · ${A.bpm} BPM`; renderTakes(); }
    if (v === 'vSeq') render();
    window.scrollTo(0, 0);
    updFab();
  }
  $$('#tabs button').forEach((b) => b.addEventListener('click', () => showView(b.dataset.view)));
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !e.target.closest('input,select,textarea') && UI.view === 'vSeq') { e.preventDefault(); playSeq(); }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && A.ctx && A.ctx.state !== 'running') { try { A.ctx.resume(); } catch (e) { /* */ } } });
  A.listeners.add(() => { updPlay(); if (!A.clip('seq')) { UI.ph = -1; paintPh(); } });

  /* ---------- Bild-Schleife: Lauflicht & Pads ---------- */
  function frame() {
    const c = A.clip('seq');
    if (c && c.queue) {
      const now = A.now(); let cur = null;
      while (c.queue.length && c.queue[0].t <= now) cur = c.queue.shift();
      if (cur && cur.step !== UI.ph) {
        UI.ph = cur.step;
        if (UI.follow && ST.len > 16 && UI.view === 'vSeq') { const p = Math.floor(UI.ph / 16); if (p !== UI.page) { UI.page = p; render(); } }
        paintPh();
      }
    }
    if (UI.view === 'vPad') paintPads();
    paintMidi();
    requestAnimationFrame(frame);
  }

  render(); requestAnimationFrame(frame);
  window.BEATAPP = { A, SY, openSyn, get ST() { return ST; }, get LIB() { return LIB; }, get PAD() { return PAD; }, setBpm, playSeq, showView, launchPad, saveBeat, setLen, loadBeat,
    pick: (i, id) => { UI.edit = i; return pick(B.sound(id)); }, toMp3 };
})();
