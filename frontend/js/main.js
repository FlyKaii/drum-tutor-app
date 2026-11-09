import { Chart, INSTS, LANES, makeDemo, upper } from './chart.js';
import { Engine } from './audio.js';
import { DrumScene } from './scene.js';
import { Highway, Overview } from './highway.js';
import { connectMidi } from './midi.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const fmt = s => { s = Math.max(0, s); return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; };
const store = {
  get(k, d) { try { const v = localStorage.getItem('dt.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('dt.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};
function toast(msg, ms = 1600) {
  const el = $('#toast'); el.textContent = msg; el.classList.remove('hidden');
  clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.add('hidden'), ms);
}

const engine = new Engine();
const scene3d = new DrumScene($('#view3d'));
let chart = null;
let songId = null;
let cuePoint = 0;
let loopCount = 0;
let dirty = false;
let lastSecIdx = -2;
const undoStack = [];

// ------------------------------------------------------------------ highway & overview
const highway = new Highway($('#highway'), {
  onSeek: (t, scrub) => { engine.seek(t); if (scrub && !engine.playing) cuePoint = engine.time; },
  onEdit: editAt,
});
const overview = new Overview($('#overview'), {
  onSeek: t => engine.seek(t),
  onLoop: (a, b, done) => {
    if ($('#snapLoop').checked && chart) { a = chart.barAt(Math.min(a, b)).start; const bb = chart.barAt(Math.max(a, b)); b = bb.end; }
    engine.setLoop(a, b, true);
    if (done) { engine.seek(Math.min(a, b)); toast('Loop set'); }
  },
  onSection: s => loopSection(s),
});

// ------------------------------------------------------------------ loading songs
const API = location.protocol.startsWith('http') ? '' : null;
let serverOk = false;

async function api(path, opts) {
  const r = await fetch(path, opts);
  if (!r.ok) {
    let msg = r.statusText;
    try { msg = (await r.json()).detail || msg; } catch { /* not json */ }
    throw new Error(msg);
  }
  return r.json();
}

function loadChart(data) {
  chart = new Chart(data);
  songId = data.id || null;
  engine.load(chart, data.audio || {});
  overview.setChart(chart);
  loopCount = 0; cuePoint = 0; dirty = false; undoStack.length = 0;
  engine.setLoop(0, 0, false);
  $('#songTitle').textContent = data.title || 'Untitled';
  const sep = { demucs: 'Demucs AI stems', mdx: 'MDX-Net AI stems', hpss: 'basic stems' }[data.separation] || 'synth audio';
  $('#songSub').textContent = [data.artist, `${Math.round(data.bpm)} BPM`, `${chart.notes.length} hits`, sep].filter(Boolean).join(' · ');
  for (const b of $$('#sourceSeg button')) b.disabled = b.dataset.src !== 'none' && !(data.audio || {})[b.dataset.src];
  renderParts();
  syncSourceUI();
  $('#synthOn').checked = engine.synthOn;
  $('#editInfo').textContent = data.edited ? 'Showing your edited version.' : '';
  document.title = `${data.title} · DrumTutor`;
  store.set('last', songId || 'demo');
  closeModal('#home');
  applySpeed(engine.rate * 100);
}

async function openSong(id) {
  if (id === 'demo') return loadChart(makeDemo());
  const data = await api(`/api/songs/${id}`);
  loadChart(data);
}

async function refreshLibrary() {
  const lib = $('#library');
  if (!serverOk) { lib.innerHTML = '<p class="muted small">Start the server to analyze and save songs.</p>'; return; }
  const songs = await api('/api/songs');
  if (!songs.length) { lib.innerHTML = '<p class="muted small">Nothing yet — paste a link above.</p>'; return; }
  lib.innerHTML = '';
  for (const s of songs) {
    const c = document.createElement('div');
    c.className = 'song-card';
    c.innerHTML = `${s.thumbnail ? `<img src="${s.thumbnail}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<div class="ph"></div>'}
      <div class="t"></div><div class="s">${Math.round(s.bpm)} BPM · ${fmt(s.duration)}${s.edited ? ' · edited' : ''}</div>
      <button class="del" title="Delete">✕</button>`;
    c.querySelector('.t').textContent = s.title;
    c.onclick = () => openSong(s.id).catch(e => toast(e.message, 3000));
    c.querySelector('.del').onclick = async ev => {
      ev.stopPropagation();
      if (!confirm(`Delete "${s.title}"?`)) return;
      await api(`/api/songs/${s.id}`, { method: 'DELETE' });
      refreshLibrary();
    };
    lib.appendChild(c);
  }
}

async function watchJob(res) {
  if (res.cached || !res.job) { await openSong(res.song); toast('Loaded from your library'); return; }
  $('#job').classList.remove('hidden');
  for (;;) {
    const j = await api(`/api/jobs/${res.job}`);
    $('#jobBar').style.width = `${Math.round(j.progress * 100)}%`;
    $('#jobMsg').textContent = `${j.message}…`;
    if (j.status === 'done') { $('#job').classList.add('hidden'); await openSong(res.song); refreshLibrary(); return; }
    if (j.status === 'error') { $('#jobMsg').textContent = '⚠ ' + j.message; return; }
    await new Promise(r => setTimeout(r, 1000));
  }
}

$('#urlForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!serverOk) { toast('The analysis server is not running', 3000); return; }
  try {
    $('#job').classList.remove('hidden'); $('#jobBar').style.width = '2%'; $('#jobMsg').textContent = 'Starting…';
    const res = await api('/api/jobs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: $('#url').value }) });
    await watchJob(res);
  } catch (err) { $('#jobMsg').textContent = '⚠ ' + err.message; }
});
$('#fileInput').addEventListener('change', async e => {
  const f = e.target.files[0];
  if (!f) return;
  if (!serverOk) { toast('The analysis server is not running', 3000); return; }
  const fd = new FormData(); fd.append('file', f);
  $('#job').classList.remove('hidden'); $('#jobMsg').textContent = 'Uploading…';
  try { await watchJob(await api('/api/upload', { method: 'POST', body: fd })); }
  catch (err) { $('#jobMsg').textContent = '⚠ ' + err.message; }
  e.target.value = '';
});
$('#demoBtn').onclick = () => loadChart(makeDemo());

// ------------------------------------------------------------------ modals
function openModal(id) { $(id).classList.remove('hidden'); }
function closeModal(id) { $(id).classList.add('hidden'); }
$$('[data-close]').forEach(b => b.onclick = () => b.closest('.modal').classList.add('hidden'));
$$('.modal').forEach(m => m.addEventListener('click', e => { if (e.target === m && chart) m.classList.add('hidden'); }));
$('#btnNew').onclick = () => { openModal('#home'); refreshLibrary().catch(() => {}); setTimeout(() => $('#url').focus(), 50); };
$('#btnHome').onclick = $('#btnNew').onclick;
$('#btnHelp').onclick = () => openModal('#help');

// ------------------------------------------------------------------ parts panel
function renderParts() {
  lastSecIdx = -2;
  const list = $('#sectionList'); list.innerHTML = '';
  for (const s of chart.sections) {
    const el = document.createElement('div');
    el.className = 'part';
    el.innerHTML = `<div class="sw" style="background:${s.color}"></div>
      <div><div class="name"></div><div class="meta">Bars ${s.barFrom}–${s.barTo} · ${fmt(s.start)}–${fmt(s.end)}</div><div class="prog"><div></div></div></div>
      <div class="acts"><button data-a="play" title="Play from here">▶</button><button data-a="loop" title="Loop this part">⟲</button></div>`;
    el.querySelector('.name').textContent = s.name;
    el.onclick = e => {
      const a = e.target.dataset.a;
      if (a === 'loop') loopSection(s);
      else { leaveLoopIfOutside(s.start); engine.seek(s.start); cuePoint = s.start; if (a === 'play') engine.play(); }
    };
    s._el = el;
    list.appendChild(el);
  }
  const fl = $('#fillList'); fl.innerHTML = '';
  $('#fillCount').textContent = chart.fills.length ? `${chart.fills.length} found` : 'none detected';
  chart.fills.forEach((f, k) => {
    const sec = chart.sectionAt(f.start);
    const bar = chart.barAt(f.start + 0.01);
    const el = document.createElement('div');
    el.className = 'part';
    el.innerHTML = `<div class="sw" style="background:#ff8a3d"></div>
      <div><div class="name">Fill ${k + 1}</div><div class="meta">Bar ${bar.n}${sec ? ' · end of ' + sec.name : ''}</div></div>
      <div class="acts"><button data-a="loop" title="Loop the fill bar with the bar before it">⟲</button></div>`;
    el.onclick = e => {
      const start = chart.bars[Math.max(0, chart.barIndexAt(f.start + 0.01) - 1)].start;
      if (e.target.dataset.a === 'loop') { engine.setLoop(start, f.end, true); engine.seek(start); toast('Looping the fill (with the bar before it)'); }
      else engine.seek(start);
    };
    fl.appendChild(el);
  });
}

function loopSection(s) {
  engine.setLoop(s.start, s.end, true);
  engine.seek(s.start);
  cuePoint = s.start;
  loopCount = 0;
  toast(`Looping ${s.name}`);
}

function loopBars(n) {
  if (!chart) return;
  const i = chart.barIndexAt(engine.time + 0.01);
  const a = chart.bars[i].start, b = chart.bars[Math.min(chart.bars.length - 1, i + n - 1)].end;
  engine.setLoop(a, b, true);
  engine.seek(a);
  loopCount = 0;
  toast(`Looping ${n} bar${n > 1 ? 's' : ''} from bar ${chart.bars[i].n}`);
}
$('#loopBar1').onclick = () => loopBars(1);
$('#loopBar2').onclick = () => loopBars(2);
$('#loopBar4').onclick = () => loopBars(4);

// ------------------------------------------------------------------ transport controls
function stepBar(dir, beats = false) {
  if (!chart) return;
  const t = engine.time;
  if (beats) {
    const i = chart.beatIndexAt(t + 0.02);
    const j = Math.max(0, Math.min(chart.beats.length - 1, i + dir));
    engine.seek(chart.beats[j]);
  } else {
    let i = chart.barIndexAt(t + 0.02);
    // going back while just past a bar start jumps to the previous bar
    if (dir < 0 && t - chart.bars[i].start > 0.25 && !engine.playing) i += 1;
    const j = Math.max(0, Math.min(chart.bars.length - 1, i + dir));
    leaveLoopIfOutside(chart.bars[j].start);
    engine.seek(chart.bars[j].start);
  }
  if (!engine.playing) cuePoint = engine.time;
}
function stepSection(dir) {
  if (!chart || !chart.sections.length) return;
  const t = engine.time;
  let i = chart.sectionIndexAt(t + 0.02);
  if (dir < 0 && i >= 0 && t - chart.sections[i].start > 1.0) i += 1;
  const j = Math.max(0, Math.min(chart.sections.length - 1, i + dir));
  leaveLoopIfOutside(chart.sections[j].start);
  engine.seek(chart.sections[j].start);
  if (!engine.playing) cuePoint = engine.time;
}
function leaveLoopIfOutside(t) {
  const L = engine.loop;
  if (L.on && (t < L.a - 0.01 || t >= L.b - 0.01)) { engine.setLoop(L.a, L.b, false); toast('Left the loop — loop off (L to turn back on)'); }
}
function stepNote(dir) {
  if (!chart) return;
  engine.pause();
  const t = engine.time;
  const ts = chart.notes.map(n => n.t);
  let k = dir > 0 ? upper(ts, t + 0.005) : upper(ts, t - 0.005) - 1;
  k = Math.max(0, Math.min(ts.length - 1, k));
  // land on the group of simultaneous notes
  engine.seek(ts[k]);
  const group = chart.notes.filter(n => Math.abs(n.t - ts[k]) < 0.01);
  for (const n of group) engine.hit(n.i, undefined, n.v, n.o);
  toast(group.map(n => `${INSTS[n.i].name}${n.h ? ' (' + n.h + ')' : ''}`).join(' + '), 1200);
}

function play() {
  if (!chart) return;
  if (!engine.playing && !engine.counting) {
    cuePoint = engine.time;
    if (engine.loop.on && (cuePoint < engine.loop.a || cuePoint >= engine.loop.b)) { engine.seek(engine.loop.a); cuePoint = engine.loop.a; }
    if ($('#trainerOn').checked && engine.loop.on && loopCount === 0) applySpeed(+$('#trStart').value);
  }
  engine.toggle();
}
engine.addEventListener('state', () => {
  $('#play').textContent = engine.playing || engine.counting ? '❚❚' : '▶';
  if (!engine.playing && !engine.counting && $('#rewindOnStop').checked && engine.time > cuePoint + 0.1) engine.seek(cuePoint);
});
engine.addEventListener('count', e => {
  const b = e.detail.beat;
  $('#countIn').classList.toggle('hidden', !b);
  $('#countIn').textContent = b ? (b > chart.bpb ? b - chart.bpb : b) : '';
});
engine.addEventListener('looped', () => {
  loopCount++;
  if ($('#trainerOn').checked) {
    const every = +$('#trEvery').value, step = +$('#trStep').value, target = +$('#trTarget').value;
    if (loopCount % every === 0 && engine.rate * 100 < target - 0.5) {
      applySpeed(Math.min(target, Math.round(engine.rate * 100) + step));
      toast(`Speed up → ${Math.round(engine.rate * 100)}%`);
    }
  }
  updateTrainerInfo();
});
engine.addEventListener('loop-change', () => { loopCount = 0; updateLoopUI(); });

$('#play').onclick = play;
$('#prevBar').onclick = () => stepBar(-1);
$('#nextBar').onclick = () => stepBar(1);
$('#prevSection').onclick = () => stepSection(-1);
$('#nextSection').onclick = () => stepSection(1);

// speed
function applySpeed(pct) {
  pct = Math.max(25, Math.min(150, Math.round(pct)));
  engine.setRate(pct / 100);
  $('#speed').value = pct;
  $('#speedVal').textContent = $('#speedReadout').textContent = $('#hudSpeed').textContent = pct + '%';
  $('#hudSpeed').style.borderColor = pct === 100 ? '' : '#ff8a3d';
  $$('#speedPresets button').forEach(b => b.classList.toggle('on', +b.dataset.s === pct));
}
$('#speed').oninput = e => applySpeed(+e.target.value);
$$('#speedPresets button').forEach(b => b.onclick = () => applySpeed(+b.dataset.s));
$('#speedDown').onclick = () => applySpeed(engine.rate * 100 - 5);
$('#speedUp').onclick = () => applySpeed(engine.rate * 100 + 5);

// loop
function updateLoopUI() {
  const L = engine.loop;
  $('#loopToggle').textContent = L.on ? 'Loop on' : 'Loop off';
  $('#loopToggle').classList.toggle('on', L.on);
  $('#loopBtn').classList.toggle('on', L.on);
  $('#hudLoop').classList.toggle('hidden', !L.on);
  if (chart && L.b > L.a) {
    const a = chart.barAt(L.a + 0.01).n, b = chart.barAt(L.b - 0.05).n;
    $('#loopInfo').textContent = `Loop: bar ${a}${b !== a ? '–' + b : ''} (${fmt(L.a)}–${fmt(L.b)})`;
    $('#hudLoop').textContent = `⟲ bars ${a}${b !== a ? '–' + b : ''}${loopCount ? ' · ×' + loopCount : ''}`;
  }
  highway.loop = L;
  updateTrainerInfo();
}
function setA() {
  let t = engine.time; if ($('#snapLoop').checked) t = chart.barAt(t + 0.05).start;
  const b = engine.loop.b > t ? engine.loop.b : chart.barAt(t + 0.05).end;
  engine.setLoop(t, b, true); toast('Loop start set');
}
function setB() {
  let t = engine.time; if ($('#snapLoop').checked) t = chart.barAt(t - 0.05).end;
  const a = engine.loop.a < t && engine.loop.b > 0 ? engine.loop.a : chart.barAt(t - 0.05).start;
  engine.setLoop(a, t, true); toast('Loop end set');
}
function toggleLoop() {
  const L = engine.loop;
  if (L.b - L.a > 0.05) engine.setLoop(L.a, L.b, !L.on);
  else { const s = chart.sectionAt(engine.time); if (s) loopSection(s); }
}
$('#setA').onclick = setA; $('#setB').onclick = setB;
$('#loopToggle').onclick = toggleLoop; $('#loopBtn').onclick = toggleLoop;
$('#loopClear').onclick = () => engine.setLoop(0, 0, false);

function updateTrainerInfo() {
  $('#trainerInfo').textContent = $('#trainerOn').checked
    ? (engine.loop.on ? `Loop ${loopCount} done · now ${Math.round(engine.rate * 100)}% → target ${$('#trTarget').value}%` : 'Set a loop first (e.g. ⟲ on a part).')
    : '';
}
$('#trainerOn').onchange = () => { if ($('#trainerOn').checked) { loopCount = 0; applySpeed(+$('#trStart').value); } updateTrainerInfo(); };

// count-in & metronome
function setCountIn(n) {
  engine.countInBars = n;
  $$('#countInSeg button').forEach(b => b.classList.toggle('on', +b.dataset.c === n));
  store.set('countIn', n);
}
$$('#countInSeg button').forEach(b => b.onclick = () => setCountIn(+b.dataset.c));
$('#countEveryLoop').onchange = e => { engine.countInEveryLoop = e.target.checked; };
function setMetro(on) {
  engine.metronome = on; $('#metroOn').checked = on; $('#metroBtn').classList.toggle('on', on);
  engine.seek(engine.time); // reschedule
}
$('#metroOn').onchange = e => setMetro(e.target.checked);
$('#metroBtn').onclick = () => setMetro(!engine.metronome);
$$('#metroSub button').forEach(b => b.onclick = () => {
  engine.metroSubdiv = +b.dataset.m; $$('#metroSub button').forEach(x => x.classList.toggle('on', x === b));
});
$('#clickVol').oninput = e => engine.setClickVolume(+e.target.value);

// sound
function syncSourceUI() {
  $$('#sourceSeg button').forEach(b => b.classList.toggle('on', b.dataset.src === engine.source));
  $('#synthOn').checked = engine.synthOn;
}
function setSource(kind) {
  if (kind !== 'none' && !engine.media[kind]) { toast('Not available for this song'); return; }
  engine.setSource(kind);
  if (kind === 'none' && !engine.synthOn) { engine.synthOn = true; }
  syncSourceUI();
  toast({ mix: 'Full song', drums: 'Drums only', backing: 'Song without drums', none: 'Song audio off' }[kind]);
}
$$('#sourceSeg button').forEach(b => b.onclick = () => setSource(b.dataset.src));
$('#musicVol').oninput = e => engine.setMusicVolume(+e.target.value);
$('#synthOn').onchange = e => { engine.synthOn = e.target.checked; engine.seek(engine.time); };
$('#synthVol').oninput = e => engine.setSynthVolume(+e.target.value);
$('#offset').oninput = e => { engine.setOffset(+e.target.value); $('#offsetVal').textContent = e.target.value + ' ms'; store.set('offset', +e.target.value); };
for (const k of LANES) {
  const b = document.createElement('button');
  b.className = 'mute-btn'; b.textContent = INSTS[k].name; b.style.borderColor = INSTS[k].color;
  b.onclick = () => { engine.synthMuted.has(k) ? engine.synthMuted.delete(k) : engine.synthMuted.add(k); b.classList.toggle('off', engine.synthMuted.has(k)); };
  $('#muteInst').appendChild(b);
  const v = document.createElement('button');
  v.className = 'mute-btn'; v.textContent = INSTS[k].short; v.style.borderColor = INSTS[k].color; v.title = 'Show/hide ' + INSTS[k].name + ' lane';
  v.onclick = () => { highway.hidden.has(k) ? highway.hidden.delete(k) : highway.hidden.add(k); v.classList.toggle('off', highway.hidden.has(k)); };
  $('#laneToggles').appendChild(v);
}

// view
const sceneOpts = () => scene3d.setOptions({
  showDrummer: $('#showDrummer').checked, drummerOpacity: +$('#drummerOpacity').value,
  showLabels: $('#showLabels').checked, showApproach: $('#showApproach').checked,
});
['#showDrummer', '#drummerOpacity', '#showLabels', '#showApproach'].forEach(s => $(s).addEventListener('input', sceneOpts));
$('#lefty').onchange = e => { scene3d.setMirror(e.target.checked); highway.mirror = e.target.checked; store.set('lefty', e.target.checked); };
$('#showHands').onchange = e => { highway.showHands = e.target.checked; };
$('#zoom').oninput = e => highway.setZoom(+e.target.value);
$('#zoomIn').onclick = () => { highway.setZoom(highway.pps * 1.25); $('#zoom').value = highway.pps; };
$('#zoomOut').onclick = () => { highway.setZoom(highway.pps / 1.25); $('#zoom').value = highway.pps; };
$('#playheadPos').oninput = e => { highway.playheadX = +e.target.value; };
$('#split').oninput = e => { document.documentElement.style.setProperty('--split', e.target.value + '%'); store.set('split', +e.target.value); };
const VIEWS = ['drummer', 'over', 'front', 'top', 'side', 'feet'];
function setView(v) {
  scene3d.setView(v);
  $$('#camButtons button').forEach(b => b.classList.toggle('on', b.dataset.view === v));
  store.set('view', v);
}
$$('#camButtons button').forEach(b => b.onclick = () => setView(b.dataset.view));

// tabs
$$('#tabs button').forEach(b => b.onclick = () => {
  $$('#tabs button').forEach(x => x.classList.toggle('on', x === b));
  $$('.tab').forEach(t => t.classList.toggle('hidden', t.dataset.tab !== b.dataset.tab));
});

// ------------------------------------------------------------------ editing
function snapshot() { undoStack.push(JSON.stringify(chart.toJSON())); if (undoStack.length > 100) undoStack.shift(); }
function changed(msg) {
  chart.rebuild(); overview.setChart(chart); renderParts(); dirty = true;
  engine.seek(engine.time);
  $('#editInfo').textContent = 'Unsaved changes.' + (msg ? ' ' + msg : '');
}
function editAt({ t, inst, shift, alt }) {
  const near = chart.notes.filter(n => n.i === inst && Math.abs(n.t - t) < Math.max(0.04, 10 / highway.pps));
  near.sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t));
  const hit = near[0];
  snapshot();
  if (hit && shift) {
    hit.h = { L: 'R', R: 'L', RF: 'RF', LF: 'LF' }[hit.h] || 'R';
  } else if (hit && alt) {
    if (inst === 'hihat') hit.o = hit.o ? 0 : 1; else hit.v = (hit.v ?? 0.8) < 0.35 ? 0.85 : 0.25;
  } else if (hit) {
    chart.notes.splice(chart.notes.indexOf(hit), 1);
  } else {
    const div = +$('#editSnap').value;
    const tt = div ? chart.snap(t, div) : t;
    chart.notes.push({ t: +tt.toFixed(4), i: inst, v: 0.85, h: chart.defaultHand(inst, tt) });
    engine.hit(inst);
  }
  changed();
}
$('#editToggle').onclick = () => {
  highway.editMode = !highway.editMode;
  $('#editToggle').textContent = `✎ Edit mode: ${highway.editMode ? 'on' : 'off'}`;
  $('#editToggle').classList.toggle('on', highway.editMode);
  if (highway.editMode) { engine.pause(); toast('Click the highway to add or remove notes'); }
};
function undo() {
  const s = undoStack.pop();
  if (!s) { toast('Nothing to undo'); return; }
  chart.data = { ...chart.data, ...JSON.parse(s) };
  changed('Undone.');
}
$('#undo').onclick = undo;
for (const sel of ['#bulkFrom', '#bulkTo']) for (const k of LANES) $(sel).add(new Option(INSTS[k].name, k));
$('#bulkTo').value = 'ride';
function editRange() {
  if (engine.loop.on) return [engine.loop.a, engine.loop.b];
  const s = chart.sectionAt(engine.time);
  return s ? [s.start, s.end] : [0, chart.duration];
}
$('#bulkGo').onclick = () => {
  const [a, b] = editRange(), from = $('#bulkFrom').value, to = $('#bulkTo').value;
  snapshot();
  let n = 0;
  for (const x of chart.notes) if (x.i === from && x.t >= a - 0.01 && x.t < b - 0.01) { x.i = to; delete x.o; n++; }
  changed(`${n} notes changed.`); toast(`${n} ${INSTS[from].name} → ${INSTS[to].name}`);
};
$('#bulkSticking').onclick = () => {
  const [a, b] = editRange();
  snapshot();
  let last = null, lastT = -9;
  for (const n of chart.notes) {
    if (n.t < a - 0.01 || n.t >= b - 0.01 || n.i === 'kick') continue;
    const simul = chart.notes.filter(m => m !== n && m.i !== 'kick' && Math.abs(m.t - n.t) < 0.015);
    if (simul.length) n.h = INSTS[n.i].cym ? 'R' : 'L';
    else if (INSTS[n.i].cym) n.h = 'R';
    else if (n.t - lastT < 0.3 && last) n.h = last === 'R' ? 'L' : 'R';
    else n.h = chart.defaultHand(n.i, n.t);
    last = n.h; lastT = n.t;
  }
  changed('Sticking redone.');
};
const nudge = d => { snapshot(); for (const n of chart.notes) n.t = +(n.t + d).toFixed(4); changed(); toast(`Notes moved ${d > 0 ? '+' : ''}${d * 1000} ms`); };
$('#nudgeEarly').onclick = () => nudge(-0.01);
$('#nudgeLate').onclick = () => nudge(0.01);
$('#splitHere').onclick = () => {
  const t = chart.barAt(engine.time + 0.05).start;
  const i = chart.sectionIndexAt(t);
  if (i < 0) return;
  const s = chart.data.sections.find(x => x === chart.sections[i]) || chart.sections[i];
  if (t - s.start < 0.5) { toast('Already a part boundary'); return; }
  snapshot();
  const name = prompt('Name for the new part:', 'New part');
  if (name == null) { undoStack.pop(); return; }
  chart.data.sections = chart.sections.map(x => ({ ...x }));
  const cur = chart.data.sections[i];
  chart.data.sections.splice(i + 1, 0, { name, label: name, start: t, end: cur.end });
  cur.end = t;
  changed(); renderParts();
};
$('#renamePart').onclick = () => {
  const s = chart.sectionAt(engine.time);
  if (!s) return;
  const name = prompt('Rename part:', s.name);
  if (!name) return;
  snapshot(); s.name = name; chart.data.sections = chart.sections; changed(); renderParts();
};
$('#saveChart').onclick = async () => {
  const data = chart.toJSON();
  if (songId && songId !== 'demo' && serverOk) {
    try {
      await api(`/api/songs/${songId}/chart`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
        notes: data.notes, sections: data.sections.map(({ name, label, start, end }) => ({ name, label, start, end })), fills: data.fills,
      }) });
      dirty = false; $('#editInfo').textContent = 'Saved.'; toast('Saved');
    } catch (e) { toast('Save failed: ' + e.message, 3000); }
  } else {
    store.set('chart.' + (songId || 'demo'), data); dirty = false; $('#editInfo').textContent = 'Saved in this browser.'; toast('Saved');
  }
};
$('#revertChart').onclick = async () => {
  if (!confirm('Throw away your edits and go back to the automatic transcription?')) return;
  if (songId && songId !== 'demo' && serverOk) { await api(`/api/songs/${songId}/chart`, { method: 'DELETE' }); await openSong(songId); }
  else { store.set('chart.demo', null); loadChart(makeDemo()); }
  toast('Reverted');
};
$('#exportChart').onclick = () => {
  const blob = new Blob([JSON.stringify(chart.toJSON(), null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = (chart.data.title || 'chart').replace(/[^\w\- ]+/g, '') + '.drumchart.json'; a.click();
};
$('#importChart').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (!Array.isArray(d.notes) || !Array.isArray(d.beats)) throw new Error('not a DrumTutor chart');
    snapshot();
    chart.data = { ...chart.data, notes: d.notes, sections: d.sections || chart.data.sections, fills: d.fills || chart.data.fills, beats: d.beats, downbeats: d.downbeats || chart.data.downbeats };
    changed('Imported.'); renderParts();
  } catch (err) { toast('Import failed: ' + err.message, 3000); }
  e.target.value = '';
};
window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

// ------------------------------------------------------------------ MIDI kit
const midiStats = { hits: 0, good: 0, sumAbs: 0 };
$('#midiLat').oninput = e => { $('#midiLatVal').textContent = e.target.value + ' ms'; };
$('#midiConnect').onclick = async () => {
  try {
    const names = await connectMidi((inst, vel) => {
      scene3d.flash(inst);
      if (!chart || !engine.playing) return;
      const t = engine.time - (+$('#midiLat').value / 1000) * engine.rate;
      const arr = chart.byInst[inst] || [];
      const k = upper(arr, t);
      const cands = [arr[k - 1], arr[k]].filter(x => x != null);
      const nearest = cands.sort((a, b) => Math.abs(a - t) - Math.abs(b - t))[0];
      const err = nearest == null ? 9 : (t - nearest) / engine.rate;  // real-time seconds
      const ae = Math.abs(err);
      const kind = ae < 0.035 ? 'perfect' : ae < 0.08 ? 'good' : 'miss';
      midiStats.hits++; if (kind !== 'miss') { midiStats.good++; midiStats.sumAbs += ae; }
      highway.judgements.push({ t: kind === 'miss' ? t : nearest, i: inst, kind, at: performance.now() });
      const label = kind === 'miss' ? (ae < 0.2 ? (err < 0 ? 'Early' : 'Late') : 'Extra') : kind === 'perfect' ? 'Perfect' : (err < 0 ? 'Early' : 'Late');
      const hud = $('#hudMidi');
      hud.classList.remove('hidden');
      hud.textContent = `${label}${ae < 0.2 ? ' ' + Math.round(err * 1000) + 'ms' : ''} · ${Math.round(midiStats.good / midiStats.hits * 100)}% on time`;
      hud.style.borderColor = kind === 'perfect' ? '#3ddc84' : kind === 'good' ? '#f5c542' : '#ff4d5e';
    });
    $('#midiInfo').textContent = names.length ? `Connected: ${names.join(', ')}` : 'MIDI ready — no device found yet. Plug in your kit.';
    $('#midiConnect').textContent = 'MIDI connected';
  } catch (e) { $('#midiInfo').textContent = e.message; }
};
engine.addEventListener('looped', () => { if (midiStats.hits) toast(`Loop ${loopCount}: ${Math.round(midiStats.good / midiStats.hits * 100)}% on time`); Object.assign(midiStats, { hits: 0, good: 0, sumAbs: 0 }); });

// ------------------------------------------------------------------ keyboard
window.addEventListener('keydown', e => {
  if (e.target.matches('input[type=url], input[type=text], select, textarea')) return;
  if (!chart && e.key !== '?') return;
  const k = e.key;
  const handled = () => e.preventDefault();
  if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'z') { handled(); undo(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  switch (k) {
    case ' ': handled(); play(); break;
    case 'ArrowLeft': handled(); stepBar(-1, e.shiftKey); break;
    case 'ArrowRight': handled(); stepBar(1, e.shiftKey); break;
    case '[': case 'PageUp': handled(); stepSection(-1); break;
    case ']': case 'PageDown': handled(); stepSection(1); break;
    case 'Enter': handled(); engine.seek(engine.loop.on ? engine.loop.a : cuePoint); break;
    case 'Home': handled(); engine.seek(0); break;
    case 'l': case 'L': toggleLoop(); break;
    case 'a': case 'A': setA(); break;
    case 'b': case 'B': setB(); break;
    case 's': case 'S': { const s = chart.sectionAt(engine.time); if (s) loopSection(s); break; }
    case '1': loopBars(1); break;
    case '2': loopBars(2); break;
    case '3': loopBars(4); break;
    case '4': loopBars(8); break;
    case '-': case '_': applySpeed(engine.rate * 100 - 5); break;
    case '=': case '+': applySpeed(engine.rate * 100 + 5); break;
    case '0': applySpeed(100); break;
    case 'm': case 'M': setMetro(!engine.metronome); break;
    case 'c': case 'C': setCountIn((engine.countInBars + 1) % 3); toast(engine.countInBars ? `Count-in: ${engine.countInBars} bar${engine.countInBars > 1 ? 's' : ''}` : 'Count-in off'); break;
    case 'F1': case 'q': case 'Q': handled(); setSource('mix'); break;
    case 'F2': case 'w': case 'W': handled(); setSource('drums'); break;
    case 'F3': case 'e': case 'E': handled(); setSource('backing'); break;
    case 'F4': case 'r': case 'R': handled(); setSource('none'); break;
    case 'd': case 'D': engine.synthOn = !engine.synthOn; engine.seek(engine.time); syncSourceUI(); toast(`Synth drums ${engine.synthOn ? 'on' : 'off'}`); break;
    case 'v': case 'V': { const cur = store.get('view', 'drummer'); setView(VIEWS[(VIEWS.indexOf(cur) + 1) % VIEWS.length]); break; }
    case ',': stepNote(-1); break;
    case '.': stepNote(1); break;
    case '?': openModal('#help'); break;
    case 'Escape': $$('.modal').forEach(m => chart && m.classList.add('hidden')); break;
    default: return;
  }
});

// ------------------------------------------------------------------ render loop
function frame() {
  requestAnimationFrame(frame);
  const t = engine.time;
  scene3d.update(t, chart);
  highway.draw(t, chart);
  overview.draw(t, engine.loop);
  if (!chart) return;
  const pos = chart.position(t);
  $('#hudPos').textContent = `Bar ${pos.bar} · Beat ${pos.beat}`;
  $('#time').textContent = `${fmt(t)} / ${fmt(chart.duration)}`;
  const bpm = chart.bpmAt(t);
  $('#bpm').textContent = `${Math.round(bpm * engine.rate)} BPM`;
  $('#effBpm').textContent = `${Math.round(bpm * engine.rate)}`;
  const si = chart.sectionIndexAt(t);
  const sec = chart.sections[si];
  if (si !== lastSecIdx) {
    lastSecIdx = si;
    $('#hudSection').textContent = sec ? sec.name : '—';
    $('#hudSection').style.color = sec ? sec.color : '';
    chart.sections.forEach((s, k) => s._el && s._el.classList.toggle('current', k === si));
  }
  if (sec && sec._el) sec._el.querySelector('.prog div').style.width = `${Math.min(100, (t - sec.start) / (sec.end - sec.start) * 100)}%`;
  // heads-up for an upcoming fill
  const nf = chart.fills.find(f => f.start > t && f.start - t < chart.beatDurAt(t) * 4);
  const up = $('#hudUpcoming');
  if (nf) { up.classList.remove('hidden'); up.textContent = `Fill coming in ${Math.max(1, Math.ceil((nf.start - t) / chart.beatDurAt(t)))} beat${Math.ceil((nf.start - t) / chart.beatDurAt(t)) > 1 ? 's' : ''}`; }
  else up.classList.add('hidden');
  if (engine.loop.on) $('#hudLoop').textContent = $('#hudLoop').textContent.replace(/ · ×\d+$/, '') + (loopCount ? ` · ×${loopCount}` : '');
}
requestAnimationFrame(frame);

// keep the stage clear of the (fixed, on phones) transport bar
new ResizeObserver(([e]) => document.documentElement.style.setProperty('--tp-h', e.target.offsetHeight + 'px')).observe($('.transport'));

// ------------------------------------------------------------------ boot
(async function boot() {
  const off = store.get('offset', 0); $('#offset').value = off; engine.setOffset(off); $('#offsetVal').textContent = off + ' ms';
  setCountIn(store.get('countIn', 0));
  const split = store.get('split', 58); $('#split').value = split; document.documentElement.style.setProperty('--split', split + '%');
  if (store.get('lefty', false)) { $('#lefty').checked = true; scene3d.setMirror(true); highway.mirror = true; }
  setView(store.get('view', 'drummer'));
  let health = null;
  try { health = API !== null ? await api('/api/health') : null; serverOk = !!(health && health.ok); } catch { serverOk = false; }
  if (health && health.desktop) {
    const q = $('#btnQuit');
    q.classList.remove('hidden');
    q.onclick = async () => {
      if (dirty && !confirm('You have unsaved edits. Quit anyway?')) return;
      try { await fetch('/api/shutdown', { method: 'POST', headers: { 'X-DrumTutor': 'launcher' } }); } catch { /* already gone */ }
      dirty = false;
      document.body.innerHTML = '<div style="display:grid;place-items:center;height:100vh;font:600 18px system-ui;color:#8a93a8">DrumTutor has stopped. You can close this tab.</div>';
    };
  }
  if (!serverOk) {
    const n = $('#serverNote');
    n.classList.remove('hidden');
    n.textContent = 'The analysis server isn\'t reachable, so only the demo works right now. Start DrumTutor (Windows: Start menu → DrumTutor; Mac/Linux: ./run.sh).';
  }
  const last = store.get('last', null);
  const params = new URLSearchParams(location.search);
  try {
    if (params.get('song')) await openSong(params.get('song'));
    else if (params.has('demo')) loadChart(makeDemo());
    else if (last && (last === 'demo' || serverOk)) await openSong(last);
    else throw new Error('no song');
    if (songId === null || songId === 'demo') {
      const saved = store.get('chart.demo', null);
      if (saved && chart.data.id === 'demo') { chart.data = saved; chart.rebuild(); overview.setChart(chart); renderParts(); }
    }
  } catch {
    loadChart(makeDemo());
    openModal('#home');
  }
  refreshLibrary().catch(() => {});
})();
