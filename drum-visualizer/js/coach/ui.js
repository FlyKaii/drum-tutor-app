// Rudiment Coach UI: a full-screen practice space, separate from the visualizer.
(function (DV) {
  const C = DV.coach, E = C.engine, Dr = C.draw, U = DV.util;
  const KEY = 'drumvis.coach.v1';
  // The coach can run in its own window ("⧉ Pop out"), e.g. on a second monitor next to the visuals.
  C.windowMode = /[?&]coach=window\b/.test(location.search);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // ---------------------------------------------------------------- Storage
  const store = (() => {
    let s = {};
    try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { s = {}; }
    return Object.assign({ set: {}, best: {}, log: {}, rs: {}, fav: [], last: null, welcomed: false, calibrated: false }, s);
  })();
  const set = Object.assign({
    bpm: {}, click: 'q', gap: 'off', guide: false, countIn: 1, tempoMode: 'fixed', ladderStep: 4, ladderPass: 90,
    difficulty: 'normal', lat: 0, clickVol: 0.8, guideVol: 0.6, handMode: 'any', padR: 'tom3', padL: 'snare',
    freePad: 'crash2', strokes: true, counts: true, flip: false,
  }, store.set);
  store.set = set;
  let saveT = 0;
  function save(now) {
    clearTimeout(saveT);
    const w = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* ignore */ } };
    if (now) w(); else saveT = setTimeout(w, 400);
  }
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const dayKey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  // Another window may have practised since we loaded: pick up its progress and settings.
  function reload() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; }
    if (!s || typeof s !== 'object') return;
    Object.assign(set, s.set || {});
    Object.assign(store, s);
    store.set = set;
    pushOpts();
  }
  function pushOpts() {
    for (const k of ['click', 'gap', 'guide', 'countIn', 'tempoMode', 'ladderStep', 'ladderPass', 'difficulty', 'lat', 'clickVol', 'guideVol', 'handMode', 'padR', 'padL', 'freePad']) E.opts[k] = set[k];
  }
  pushOpts();

  C.rotd = function () {
    const d = new Date();
    const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
    return C.RUDIMENTS[(day * 7 + 3) % C.RUDIMENTS.length];
  };
  const famOf = (id) => C.FAMILIES.find((f) => f.id === id);
  const bestOf = (rid) => store.best[rid] && store.best[rid].bpm || 0;
  const statOf = (rid) => store.rs[rid] || { secs: 0, passes: 0, last: null };

  // ---------------------------------------------------------------- State
  let root = null, open = false, tab = 'practice';
  let rud = null, exs = [], ex = null;
  let colors = new Map();
  let tips = [], hist = [], marks = [], idleHits = [];
  let lastRes = null, routine = null, demo = null, toastT = 0, lastFrame = 0, logAcc = 0, freeAt = 0;
  let stepNow = 0, previewT0 = performance.now(), sessionBest = null;
  const cv = {};

  // ---------------------------------------------------------------- DOM
  const padOpts = (sel) => DV.PADS.filter((p) => p.id !== 'kick' && p.id !== 'hhpedal')
    .map((p) => `<option value="${p.id}"${p.id === sel ? ' selected' : ''}>${esc(p.name)}</option>`).join('');

  function build() {
    root = document.getElementById('coach');
    root.innerHTML = `
<div class="co-top">
  <div class="co-brand">Rudiment<span>Coach</span></div>
  <nav class="co-tabs">
    <button data-tab="practice">Practice</button>
    <button data-tab="learn">Technique</button>
    <button data-tab="routine">Routines</button>
    <button data-tab="progress">Progress</button>
    <button data-tab="setup">Setup</button>
  </nav>
  <div class="co-midi" id="co-midi" title="MIDI status"><span class="dot"></span><span class="txt">MIDI</span><span class="co-hitdot" id="co-hitdot"></span></div>
  ${C.windowMode ? '' : '<button class="co-pop" id="co-pop" title="Open the coach in its own window, e.g. on another monitor">⧉ <span>Pop out</span></button>'}
  ${C.windowMode
    ? (window.opener ? '<button class="co-close" id="co-close" title="Put the coach back in the main window">⤓ <span>Dock</span></button>' : '<button class="co-close" id="co-close" title="Close this window">✕ <span>Close</span></button>')
    : '<button class="co-close" id="co-close" title="Back to the visuals (Esc)">✕ <span>Visuals</span></button>'}
</div>
<div class="co-toast" id="co-toast"></div>
<div class="co-body">
  <section class="co-view co-practice" data-view="practice">
    <aside class="co-lib">
      <input id="co-search" type="search" placeholder="Search the 40 rudiments…" autocomplete="off">
      <div id="co-list" class="co-list"></div>
    </aside>
    <div class="co-main">
      <div class="co-routine hidden" id="co-routine"></div>
      <div class="co-head">
        <div class="co-title"><span class="co-num" id="co-num"></span><h2 id="co-name"></h2><span class="co-fam" id="co-fam"></span><span class="co-rotd hidden" id="co-rotd">★ Rudiment of the day</span></div>
        <div class="co-meta">
          <span title="Fastest tempo with a 90%+ pass">Best clean <b id="co-best">—</b></span>
          <span title="A solid intermediate target">Goal <b id="co-goal"></b></span>
          <span id="co-nps" class="co-small"></span>
          <button id="co-fav" class="co-icon" title="Favourite">☆</button>
        </div>
      </div>
      <div class="co-exs" id="co-exs"></div>
      <p class="co-exdesc" id="co-exdesc"></p>
      <div class="co-sheet"><canvas id="co-notation"></canvas></div>
      <div class="co-lanes"><canvas id="co-lanes"></canvas></div>
      <div class="co-transport">
        <div class="co-row">
          <button id="co-play" class="primary" title="Play along with the click (Space)">▶ Play along</button>
          <button id="co-listen" title="Hear the pattern first (L)">🔊 Listen</button>
          <button id="co-step" title="No click: the coach waits for each right note (W)">👣 Step mode</button>
          <span class="co-sep"></span>
          <div class="co-tempo">
            <button id="co-tm" class="co-icon" title="Slower (↓)">−</button>
            <input type="range" id="co-bpm" min="30" max="240" step="1" aria-label="Tempo">
            <button id="co-tp" class="co-icon" title="Faster (↑)">+</button>
            <b id="co-bpmv">80</b><span class="co-unit">BPM</span>
            <button id="co-tap" title="Tap tempo (T)">Tap</button>
          </div>
          <span class="co-sep"></span>
          <div class="co-seg" id="co-lead" title="Which hand leads"><button data-v="R">Lead R</button><button data-v="L">Lead L</button></div>
        </div>
        <div class="co-row co-opts">
          <label>Tempo <select id="co-tmode"><option value="fixed">Fixed</option><option value="ladder">Speed ladder</option><option value="ramp">Ramp: slow–fast–slow</option></select></label>
          <label>Click <select id="co-click"><option value="q">Quarter notes</option><option value="8">8th notes</option><option value="t">Triplets</option><option value="16">16th notes</option><option value="24">2 &amp; 4 only</option><option value="off">Off</option></select></label>
          <label>Gap click <select id="co-gap"><option value="off">Off</option><option value="3-1">3 bars on · 1 off</option><option value="2-2">2 on · 2 off</option><option value="1-1">1 on · 1 off</option><option value="4-4">4 on · 4 off</option><option value="2-4">2 on · 4 off</option></select></label>
          <label>Count-in <select id="co-count"><option value="0">None</option><option value="1">1 bar</option><option value="2">2 bars</option></select></label>
          <label>Hands <select id="co-hands"><option value="any">Any pad</option><option value="two">Two pads: check R/L</option></select></label>
          <label class="check"><input type="checkbox" id="co-guide"> Guide sound</label>
        </div>
      </div>
    </div>
    <aside class="co-side">
      <div class="co-card co-live">
        <div class="co-ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" class="bg"/><circle cx="50" cy="50" r="42" class="fg" id="co-ringfg"/></svg>
          <div class="co-ringtxt"><b id="co-acc">—</b><span>accuracy</span></div></div>
        <div class="co-livestats">
          <div class="co-kv"><span>Last hit</span><b id="co-off">—</b></div>
          <div class="co-meter" title="Where your last hit landed"><div class="mid"></div><div class="zone"></div><div class="needle" id="co-needle"></div><span class="l">early</span><span class="r">late</span></div>
          <div class="co-kv"><span>Streak</span><b id="co-streak">0</b></div>
          <div class="co-kv"><span>Pass</span><b id="co-pass">—</b></div>
        </div>
      </div>
      <div class="co-card"><h4>Coach</h4><ul class="co-tips" id="co-tips"></ul></div>
      <div class="co-card co-stickcard"><h4>Stick heights <span class="co-small">Full · Down · Tap · Up</span></h4><canvas id="co-sticks"></canvas></div>
      <div class="co-card co-info">
        <p id="co-about"></p>
        <details open><summary>How to play it</summary><ul id="co-how"></ul></details>
        <details><summary>Common mistakes</summary><ul id="co-mist"></ul></details>
        <details><summary>Where you’ll use it</summary><p id="co-use"></p><p class="co-small" id="co-famblurb"></p></details>
        <details id="co-histbox"><summary>This session’s passes</summary><div id="co-hist" class="co-hist"></div></details>
      </div>
    </aside>
  </section>

  <section class="co-view hidden" data-view="learn">
    <div class="co-learn"><nav id="co-lessons" class="co-lessons"></nav><article id="co-lesson" class="co-lesson"></article></div>
  </section>

  <section class="co-view hidden" data-view="routine">
    <div class="co-page">
      <h2>Practice routines</h2>
      <p class="co-lead">A routine strings several rudiments together with a timer. Each one starts automatically and switches lead hand halfway through. Just keep playing.</p>
      <div class="co-row">
        <label>Plan <select id="rt-plan"></select></label>
        <label>Length <select id="rt-len"><option value="10">10 minutes</option><option value="15" selected>15 minutes</option><option value="20">20 minutes</option><option value="30">30 minutes</option></select></label>
        <button id="rt-gen">🎲 Shuffle</button>
      </div>
      <p class="co-small" id="rt-desc"></p>
      <ol id="rt-items" class="co-rtlist"></ol>
      <button id="rt-start" class="primary">▶ Start routine</button>
    </div>
  </section>

  <section class="co-view hidden" data-view="progress">
    <div class="co-page">
      <h2>Your progress</h2>
      <div class="co-cards" id="pg-cards"></div>
      <h3>Last 14 days</h3>
      <div class="co-days" id="pg-days"></div>
      <h3>Best clean tempo per rudiment <span class="co-small">(a pass with 90%+ accuracy)</span></h3>
      <div id="pg-table"></div>
      <div class="co-row"><button id="pg-reset">Reset all progress</button></div>
    </div>
  </section>

  <section class="co-view hidden" data-view="setup">
    <div class="co-page">
      <h2>Setup</h2>
      <div class="co-grid">
        <div class="co-card">
          <h4>Hands</h4>
          <label>Hand check <select id="su-hands"><option value="any">Any pad (no hand check)</option><option value="two">Two pads: one per hand</option></select></label>
          <div class="co-row"><label>Right hand pad <select id="su-padR">${padOpts(set.padR)}</select></label><label>Left hand pad <select id="su-padL">${padOpts(set.padL)}</select></label></div>
          <div class="co-row"><button id="su-swap">⇄ Swap hands</button><button id="su-learnR">Learn R pad</button><button id="su-learnL">Learn L pad</button></div>
          <p class="co-small">MIDI can’t see which stick hit the pad. Give each hand its own pad (e.g. right on the floor tom, left on the snare) and the coach checks your sticking and measures flams precisely.
          Kit exercises (grooves, fills…) always grade by drum. Bass drum and hi-hat pedal are ignored on plain rudiments, so keep time with your feet.</p>
        </div>
        <div class="co-card">
          <h4>Hands-free start / stop</h4>
          <label>Hit this pad to start or stop <select id="su-free"><option value="off">Off</option><option value="crash2">Crash 2</option><option value="aux">Aux pad</option><option value="ridebell">Ride bell</option></select></label>
          <p class="co-small">Keep the sticks in your hands: hit this pad to start or stop playing. Kit exercises never use it.</p>
          <h4>Timing</h4>
          <label>Grading <select id="su-diff"><option value="relaxed">Relaxed (beginner)</option><option value="normal">Normal</option><option value="strict">Strict (pro)</option></select></label>
          <label>Latency offset <span class="co-small" id="su-latv"></span><input type="range" id="su-lat" min="-60" max="200" step="1"></label>
          <div class="co-row"><button id="su-cal" class="primary">🎯 Calibrate</button><span class="co-calbeat" id="su-calbeat"></span></div>
          <p class="co-small" id="su-calmsg">Calibrate once: hit any pad exactly with the clicks. The coach measures the delay between what you hear and when your hits arrive, and corrects the grading for it.</p>
        </div>
        <div class="co-card">
          <h4>Sound</h4>
          <label>Click volume <input type="range" id="su-cvol" min="0" max="1" step="0.05"></label>
          <label>Guide sound volume <input type="range" id="su-gvol" min="0" max="1" step="0.05"></label>
          <h4>Speed ladder</h4>
          <div class="co-row">
            <label>Step <select id="su-lstep"><option value="2">+2 BPM</option><option value="3">+3 BPM</option><option value="4">+4 BPM</option><option value="5">+5 BPM</option><option value="8">+8 BPM</option></select></label>
            <label>Speed up at <select id="su-lpass"><option value="85">85%</option><option value="90">90%</option><option value="95">95%</option></select></label>
          </div>
          <p class="co-small">Each pass lasts about two bars. A pass at or above the target speeds up by one step; a pass under 70% slows down by one step.</p>
          <h4>Display</h4>
          <label class="check"><input type="checkbox" id="su-strokes"> Show stroke types (F D T U)</label>
          <label class="check"><input type="checkbox" id="su-counts"> Show counting (1 e &amp; a…)</label>
        </div>
        <div class="co-card">
          <h4>Keyboard</h4>
          <div class="co-keys">
            <div><kbd>Space</kbd> play along / stop</div><div><kbd>L</kbd> listen</div><div><kbd>W</kbd> step mode</div>
            <div><kbd>↑</kbd> <kbd>↓</kbd> tempo ±5 (<kbd>Shift</kbd> ±1)</div><div><kbd>T</kbd> tap tempo</div>
            <div><kbd>←</kbd> <kbd>→</kbd> previous / next rudiment</div><div><kbd>[</kbd> <kbd>]</kbd> previous / next exercise</div>
            <div><kbd>H</kbd> switch lead hand</div><div><kbd>G</kbd> guide sound</div>
            <div><kbd>F</kbd> / <kbd>J</kbd> left / right stroke, <kbd>Shift</kbd> = accent (test without a kit)</div><div><kbd>N</kbd> bass drum</div>
            <div><kbd>Esc</kbd> stop, then back to the visuals</div>
          </div>
        </div>
      </div>
    </div>
  </section>
</div>`;
    root.querySelectorAll('canvas').forEach((c) => (cv[c.id] = c));
    bind();
  }
  const $ = (id) => root.querySelector('#' + id);

  // ---------------------------------------------------------------- Rendering helpers
  function toast(msg, ms) {
    const t = $('co-toast');
    t.innerHTML = msg; t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('show'), ms || 2600);
  }

  function renderList() {
    const q = ($('co-search').value || '').trim().toLowerCase();
    const rd = C.rotd();
    let html = '';
    const favs = C.RUDIMENTS.filter((r) => store.fav.includes(r.id));
    const groups = [];
    if (favs.length && !q) groups.push({ name: '★ Favourites', list: favs, blurb: '' });
    for (const f of C.FAMILIES) groups.push({ name: f.name, list: C.RUDIMENTS.filter((r) => r.fam === f.id), blurb: f.blurb, color: f.color });
    for (const g of groups) {
      const list = g.list.filter((r) => !q || r.name.toLowerCase().includes(q) || String(r.n) === q);
      if (!list.length) continue;
      html += `<h5 title="${esc(g.blurb)}"${g.color ? ` style="--fc:${g.color}"` : ''}>${esc(g.name)}</h5>`;
      for (const r of list) {
        const b = bestOf(r.id), pct = Math.min(1, b / r.bpm[1]);
        html += `<button class="co-item${rud && r.id === rud.id ? ' on' : ''}" data-rid="${r.id}">
          <span class="n">${r.n}</span><span class="nm">${esc(r.name)}${r.id === rd.id ? ' <i title="Rudiment of the day">★</i>' : ''}</span>
          <span class="bb" title="${b ? 'Best clean ' + b + ' BPM' : 'Not practised yet'}"><span style="width:${Math.round(pct * 100)}%;background:${pct >= 1 ? '#3dff8a' : famOf(r.fam).color}"></span></span></button>`;
      }
    }
    $('co-list').innerHTML = html || '<p class="co-small">No rudiment matches.</p>';
  }

  function renderHead() {
    const f = famOf(rud.fam);
    $('co-num').textContent = '#' + rud.n;
    $('co-name').textContent = rud.name;
    $('co-fam').textContent = f.short;
    $('co-fam').style.setProperty('--fc', f.color);
    $('co-rotd').classList.toggle('hidden', C.rotd().id !== rud.id);
    const key = rud.id + (ex.id === 'base' ? '' : ':' + ex.id);
    const b = store.best[key] && store.best[key].bpm;
    $('co-best').textContent = b ? b + ' BPM' : '—';
    $('co-goal').textContent = rud.bpm[1] + ' BPM';
    $('co-fav').textContent = store.fav.includes(rud.id) ? '★' : '☆';
    $('co-fav').classList.toggle('on', store.fav.includes(rud.id));
    root.querySelectorAll('#co-lead button').forEach((b2) => b2.classList.toggle('on', (set.flip ? 'L' : 'R') === b2.dataset.v));
    updateNps();
  }
  function updateNps() {
    const nps = C.notesPerSec(ex, E.bpm);
    $('co-nps').textContent = nps.toFixed(1) + ' notes/sec';
  }

  function renderExChips() {
    $('co-exs').innerHTML = exs.map((e, i) =>
      `<button class="co-chip${e === ex ? ' on' : ''}" data-i="${i}" title="${esc(e.desc)}">${i === 0 ? '🥁 ' : (e.icon || '') + ' '}${esc(i === 0 ? 'The rudiment' : e.name)}</button>`).join('') +
      '<span class="co-small co-apphint">← ways to apply it on the kit</span>';
    $('co-exdesc').innerHTML = ex.id === 'base'
      ? esc(rud.about) + ` <span class="co-small co-sticking">Sticking: ${stickingHtml(ex)}</span>`
      : `<b>${esc(ex.name)}:</b> ${esc(ex.desc)}`;
  }

  // "lR L R rL" style sticking (small italic letters = grace notes, > = accent), as HTML
  function stickingHtml(e) {
    const parts = [];
    let len = 0;
    for (const n of e.notes) {
      if (n.kind !== 'main') continue;
      const g = e.notes.filter((x) => x.parent === n).map((x) => x.hand.toLowerCase()).join('');
      const main = n.hand + (n.buzz ? 'z' : '') + (n.accent ? '>' : '');
      len += g.length + main.length + 1;
      if (len > 70) { parts.push('…'); break; }
      parts.push((g ? `<i class="co-grace">${g}</i>` : '') + esc(main));
    }
    return parts.join(' ');
  }
  function renderInfo() {
    $('co-about').textContent = rud.about;
    $('co-how').innerHTML = rud.tips.map((t) => `<li>${esc(t)}</li>`).join('');
    $('co-mist').innerHTML = rud.mistakes.map((t) => `<li>${esc(t)}</li>`).join('');
    $('co-use').textContent = rud.use || '';
    $('co-famblurb').textContent = famOf(rud.fam).blurb;
  }

  function defaultTips() {
    const out = [];
    out.push({ kind: 'info', text: 'Press ▶ Play along (or Space). After the count-in, play with the click. Every note is graded as you go.' });
    if (!store.calibrated) out.push({ kind: 'info', text: 'First time? Run Setup → Calibrate so the timing grades match what you hear.' });
    if (set.handMode !== 'two' && !ex.kit) out.push({ kind: 'info', text: 'Want sticking checks? Put each hand on its own pad: Setup → Hands.' });
    out.push({ kind: 'good', text: rud.tips[0] });
    return out.slice(0, 3);
  }
  function renderTips() {
    $('co-tips').innerHTML = tips.map((t) => `<li class="${t.kind}">${esc(t.text)}</li>`).join('');
  }
  function renderHist() {
    $('co-hist').innerHTML = hist.length ? hist.slice(-12).reverse().map((p) =>
      `<div><b style="color:${p.acc >= 90 ? '#3dff8a' : p.acc >= 75 ? '#ffb13d' : '#ff4d5e'}">${Math.round(p.acc)}%</b> pass ${p.pass} · ${p.bpm} BPM · ±${Math.round(p.sd)} ms` +
      (Math.abs(p.mean) > 6 ? (p.mean < 0 ? ' · rushing ' : ' · dragging ') + Math.round(Math.abs(p.mean)) + ' ms' : '') +
      (p.ladder ? ` · <span class="${p.ladder > 0 ? 'up' : 'down'}">${p.ladder > 0 ? '▲' : '▼'} ${Math.abs(p.ladder)}</span>` : '') + (p.gap ? ' · gap' : '') + '</div>').join('')
      : '<p class="co-small">Play along to see each pass here.</p>';
  }

  function syncTransport() {
    $('co-bpm').value = E.bpm; $('co-bpmv').textContent = E.curBpm();
    $('co-tmode').value = set.tempoMode; $('co-click').value = set.click; $('co-gap').value = set.gap;
    $('co-count').value = String(set.countIn); $('co-guide').checked = !!set.guide; $('co-hands').value = set.handMode;
    const st = E.state, m = E.mode;
    const playing = st === 'play' || st === 'count';
    $('co-play').textContent = playing && m === 'practice' ? '■ Stop' : '▶ Play along';
    $('co-play').classList.toggle('on', playing && m === 'practice');
    $('co-listen').textContent = playing && m === 'listen' ? '■ Stop' : '🔊 Listen';
    $('co-listen').classList.toggle('on', playing && m === 'listen');
    $('co-step').textContent = st === 'step' ? '■ Stop' : '👣 Step mode';
    $('co-step').classList.toggle('on', st === 'step');
  }

  // ---------------------------------------------------------------- Selection
  function getBpm(r) { return set.bpm[r.id] || r.bpm[0]; }
  function selectRud(id, exId, keep) {
    if (E.state !== 'idle' && E.mode !== 'calib') E.stop();
    rud = C.RUD[id] || C.RUDIMENTS[0];
    exs = C.exercisesFor(rud, set.flip);
    const i = exs.findIndex((e) => e.id === exId);
    ex = exs[Math.max(0, i)];
    store.last = { rid: rud.id, ex: ex.id }; save();
    E.setBpm(getBpm(rud));
    E.ex = ex;
    if (!keep) { colors = new Map(); hist = []; marks = []; tips = defaultTips(); lastRes = null; sessionBest = null; }
    renderHead(); renderExChips(); renderInfo(); renderTips(); renderHist(); renderList(); syncTransport();
    layout();
    const it = $('co-list').querySelector('.co-item.on');
    if (it && it.scrollIntoView) it.scrollIntoView({ block: 'nearest' });
  }
  function setEx(i) {
    if (!exs[i]) return;
    if (E.state !== 'idle') E.stop();
    ex = exs[i]; E.ex = ex;
    store.last = { rid: rud.id, ex: ex.id }; save();
    colors = new Map(); marks = [];
    renderHead(); renderExChips(); syncTransport(); layout();
  }
  function setFlip(f) {
    set.flip = f; save();
    const id = ex ? ex.id : 'base';
    const wasPlaying = E.state !== 'idle' ? E.mode : null;
    selectRud(rud.id, id, true);
    if (wasPlaying === 'practice') play();
  }
  function setTempo(b) {
    b = Math.round(U.clamp(b, 30, 240));
    set.bpm[rud.id] = b; save();
    E.setBpm(b);
    syncTransport(); updateNps();
  }

  // ---------------------------------------------------------------- Transport
  function play() {
    if (E.state !== 'idle' && E.mode === 'practice') { E.stop(); return; }
    pushOpts();
    colors = new Map(); marks = []; lastRes = null;
    E.start('practice', ex);
  }
  function listen() {
    if (E.state !== 'idle' && E.mode === 'listen') { E.stop(); return; }
    pushOpts(); colors = new Map(); marks = [];
    E.start('listen', ex);
  }
  function step() {
    if (E.state === 'step') { E.stop(); return; }
    pushOpts(); colors = new Map(); marks = [];
    E.startStep(ex); stepNow = 0;
  }
  function stopAll() { if (E.state !== 'idle') E.stop(); }
  let taps = [];
  function tapTempo() {
    const now = performance.now();
    if (taps.length && now - taps[taps.length - 1] > 2000) taps = [];
    taps.push(now);
    if (taps.length >= 3) {
      const iv = []; for (let i = Math.max(1, taps.length - 5); i < taps.length; i++) iv.push(taps[i] - taps[i - 1]);
      setTempo(60000 / C.stat.avg(iv));
      toast('Tap tempo: ' + E.bpm + ' BPM', 1200);
    }
  }

  // ---------------------------------------------------------------- Input
  function freePadHit(ev) {
    const f = set.freePad;
    if (f === 'off') return false;
    if (f === 'ridebell' ? !(ev.pad === 'ride' && ev.zone === 'bell') : ev.pad !== f) return false;
    if (ex && ex.kit && ex.voices.includes(ev.pad) && f !== 'ridebell') return false;
    if (f === set.padR || f === set.padL) return false;
    const now = performance.now();
    if (now - freeAt < 700) return true;
    freeAt = now;
    if (tab !== 'practice') return true;
    if (E.state === 'idle') play(); else E.stop();
    return true;
  }
  let learnHand = null;
  function onHit(ev) {
    if (!open || ev.source === 'demo') return;
    const dot = $('co-hitdot');
    if (dot) { dot.classList.remove('flash'); void dot.offsetWidth; dot.classList.add('flash'); }
    if (learnHand) {
      if (ev.pad === 'kick' || ev.pad === 'hhpedal') return;
      set[learnHand === 'R' ? 'padR' : 'padL'] = ev.pad; set.handMode = 'two'; save(); pushOpts(); syncSetup();
      toast((learnHand === 'R' ? 'Right' : 'Left') + ' hand → ' + DV.PAD[ev.pad].name, 1600);
      learnHand = null; return;
    }
    if (E.mode !== 'calib' && freePadHit(ev)) return;
    if (E.state === 'idle') {
      if (tab === 'practice') idleHits.push({ perf: performance.now(), pad: ev.pad, hand: E.opts.handMode === 'two' ? (ev.pad === set.padR ? 'R' : ev.pad === set.padL ? 'L' : null) : null });
      return;
    }
    E.hit(ev);
  }
  // Keyboard strokes (test without a kit): pick the pad the current exercise expects.
  function keyHit(hand, accent) {
    let pad = 'snare';
    if (hand === 'K') pad = 'kick';
    else if (ex.kit) {
      let best = null, bd = Infinity;
      const S = E.S;
      if (E.state === 'step') { const w = S.step.seq[S.step.i]; if (w && w.hand === hand) best = { note: w }; }
      else if (S && S.active) {
        for (const it of S.active) {
          if (it.hit || it.note.hand !== hand || it.note.kind !== 'main') continue;
          const d = Math.abs(it.t * 1000 + E.perfOff - performance.now());
          if (d < bd) { bd = d; best = it; }
        }
      }
      if (best && best.note.voice) pad = best.note.voice;
    } else if (set.handMode === 'two') pad = hand === 'R' ? set.padR : set.padL;
    DV.input.hit(pad, 'head', accent ? U.randInt(112, 127) : U.randInt(62, 76), null, 'key');
  }

  function onKey(e) {
    if (!open) return;
    const t = e.target, tag = (t && t.tagName) || '';
    if (tag === 'SELECT' || tag === 'TEXTAREA' || (tag === 'INPUT' && !['range', 'checkbox'].includes(t.type))) { if (e.key === 'Escape') t.blur(); return; }
    if (tag === 'INPUT' && t.type === 'range' && e.key.startsWith('Arrow')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const prac = tab === 'practice';
    switch (k) {
      case ' ': e.preventDefault(); if (e.repeat) break; if (E.state !== 'idle' && E.mode !== 'practice') E.stop(); else if (prac) play(); break;
      case 'Escape': if (E.state !== 'idle') E.stop(); else if (!C.windowMode) C.close(); break;
      case 'ArrowUp': e.preventDefault(); if (prac) setTempo(E.bpm + (e.shiftKey ? 1 : 5)); break;
      case 'ArrowDown': e.preventDefault(); if (prac) setTempo(E.bpm - (e.shiftKey ? 1 : 5)); break;
      case 'ArrowRight': if (prac) nextRud(1); break;
      case 'ArrowLeft': if (prac) nextRud(-1); break;
      case ']': if (prac) setEx((exs.indexOf(ex) + 1) % exs.length); break;
      case '[': if (prac) setEx((exs.indexOf(ex) - 1 + exs.length) % exs.length); break;
      case 'f': if (!e.repeat) keyHit('L', e.shiftKey); break;
      case 'j': if (!e.repeat) keyHit('R', e.shiftKey); break;
      case 'n': if (!e.repeat) keyHit('K'); break;
      case 'l': if (prac) listen(); break;
      case 'w': if (prac) step(); break;
      case 't': if (prac) tapTempo(); break;
      case 'h': if (prac) setFlip(!set.flip); break;
      case 'g': set.guide = !set.guide; save(); pushOpts(); E.refresh(); syncTransport(); toast('Guide sound ' + (set.guide ? 'on' : 'off'), 1000); break;
      default: return;
    }
  }
  function nextRud(d) {
    const i = C.RUDIMENTS.indexOf(rud);
    selectRud(C.RUDIMENTS[(i + d + C.RUDIMENTS.length) % C.RUDIMENTS.length].id);
  }

  // ---------------------------------------------------------------- Engine events
  E.on('result', (it) => {
    if (!open) return;
    colors.set(it.note, Dr.resColor(it));
    if (it.hit && it.note.kind === 'main') {
      lastRes = it;
      const d = Math.round(it.hit.d);
      marks.push({ t: (it.hit.tp - E.perfOff) / 1000, it, text: (d > 0 ? '+' : '') + d });
    } else if (it.hit) marks.push({ t: (it.hit.tp - E.perfOff) / 1000, it });
    if (marks.length > 80) marks.splice(0, marks.length - 60);
  });
  E.on('extra', (x) => {
    if (!open) return;
    marks.push({ t: (x.tp - E.perfOff) / 1000, extra: x });
  });
  E.on('pass', (st) => {
    if (!open || !ex) return;
    hist.push(st);
    tips = C.tips(st, ex, set);
    renderTips(); renderHist();
    // Progress
    const day = today();
    const rs = (store.rs[rud.id] = store.rs[rud.id] || { secs: 0, passes: 0, last: null });
    rs.passes++; rs.last = day;
    const clean = st.n >= 4 && st.acc >= 90 && st.counts.miss / st.n <= 0.05 && E.opts.tempoMode !== 'ramp';
    if (clean) {
      const key = rud.id + (ex.id === 'base' ? '' : ':' + ex.id);
      const rec = store.best[key] || { bpm: 0 };
      if (st.bpmLo > rec.bpm) {
        store.best[key] = { bpm: st.bpmLo, acc: Math.round(st.acc), date: day };
        sessionBest = st.bpmLo;
        toast(`🏆 New best clean tempo: <b>${st.bpmLo} BPM</b>`, 3000);
        renderHead(); renderList();
      }
    }
    if (st.ladder) toast(st.ladder > 0 ? `Speed ladder ▲ ${E.bpm} BPM` : `Speed ladder ▼ ${E.bpm} BPM: slow down and nail it`, 1800);
    save();
  });
  E.on('bpm', () => { if (open && rud) { set.bpm[rud.id] = E.bpm; save(); syncTransport(); updateNps(); } });
  E.on('state', () => { if (open) syncTransport(); });
  E.on('stop', (s) => {
    if (!open || s.mode !== 'practice' || !s.passes.length) return;
    const best = Math.max(...s.passes.map((p) => p.acc));
    const m = Math.floor(s.secs / 60), sec = Math.round(s.secs % 60);
    toast(`Session: ${m}:${String(sec).padStart(2, '0')} · ${s.passes.length} pass${s.passes.length > 1 ? 'es' : ''} · best ${Math.round(best)}%` + (sessionBest ? ` · new best ${sessionBest} BPM!` : ''), 4200);
  });
  E.on('step', (f) => {
    if (!open) return;
    if (!f.ok) { marks.push({ stepWrong: true, at: performance.now(), why: f.why, note: f.note }); toast(f.why || 'Not that one: check the highlighted note', 900); }
  });
  E.on('error', (m) => toast('⚠️ ' + esc(m), 4000));
  E.on('calib', (r) => {
    const msg = $('su-calmsg');
    if (r.ok) {
      set.lat = U.clamp(r.lat, -60, 200); store.calibrated = true; save(true); pushOpts(); syncSetup();
      msg.innerHTML = `✅ Calibrated from ${r.n} hits: offset <b>${r.lat} ms</b> (your hits varied by about ±${r.spread} ms). Saved.`;
      toast('Calibrated: ' + r.lat + ' ms', 2000);
    } else msg.innerHTML = '⚠️ Not enough hits came in (' + r.n + '). Hit any pad exactly with the click, then try again.';
  });

  // ---------------------------------------------------------------- Layout & drawing
  function innerW(el) {
    const cs = getComputedStyle(el);
    return Math.floor(el.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0));
  }
  function sizeCanvas(c, w, h) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    c.style.width = w + 'px'; c.style.height = h + 'px';
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }
  let Lay = null;
  function layout() {
    if (!open || !ex) return;
    const sheet = cv['co-notation'].parentElement;
    const w = Math.max(200, sheet.clientWidth);
    Lay = Dr.layoutNotation(ex, w, { strokes: set.strokes, counts: set.counts });
    sizeCanvas(cv['co-notation'], w, Lay.H);
  }

  function lanesFor(e) {
    if (!e.kit) {
      const l = [{ key: 'L', label: 'Left', color: Dr.COL.L }, { key: 'R', label: 'Right', color: Dr.COL.R }];
      return { lanes: l, laneOf: (n) => (n.hand === 'L' ? 0 : n.hand === 'R' ? 1 : -1) };
    }
    const vs = e.voices.slice().sort((a, b) => C.VOICES[a].pos - C.VOICES[b].pos);
    const lanes = vs.map((v) => ({ key: v, label: C.VOICES[v].name, color: v === 'kick' ? Dr.COL.K : U.hsl(DV.PAD[v].hue, 100, 66) }));
    return { lanes, laneOf: (n) => vs.indexOf(n.voice) };
  }

  function nearestLane(t, laneOf) {
    const S = E.S;
    let best = 1, bd = Infinity;
    if (!S) return best;
    for (const L of S.loops) for (const it of L.items) { const d = Math.abs(it.t - t); if (d < bd) { bd = d; best = laneOf(it.note); } }
    return best;
  }

  function drawPractice() {
    const lc = cv['co-lanes'];
    const box = lc.parentElement;
    const W = Math.max(200, box.clientWidth), H = Math.max(140, box.clientHeight);
    const ctx = sizeCanvas(lc, W, H);
    const { lanes, laneOf } = lanesFor(ex);
    const S = E.S;
    const st = E.state;
    const phx = Math.round(Math.min(220, W * 0.22));
    const dens = Math.max(...ex.notes.filter((n) => n.kind === 'main').map((n) => n.sub || 4));
    const visBeats = dens >= 8 ? 3 : dens >= 6 ? 3.5 : dens <= 2 ? 6 : 4;
    const pxPerBeat = (W - phx - 24) / visBeats;
    let v, cur = null, tau;
    const liveMode = (st === 'play' || st === 'count') && S && E.ex === ex;

    if (liveMode) {
      const now = E.nowCtx();
      const bd = 60 / E.curBpm();
      const items = [], beats = [];
      for (const L of S.loops) {
        for (const it of L.items) items.push({ note: it.note, t: it.t, bd: L.bd, it });
        for (let b = 0; b < L.beats; b++) beats.push({ t: L.start + b * L.bd, label: String(((L.g0 + b) % 4) + 1), bar: (L.g0 + b) % 4 === 0, loop: b === 0, muted: L.muted[b], len: L.bd });
        if (now >= L.start && now < L.end) cur = (now - L.start) / L.bd;
      }
      let count = null;
      if (S.count && S.count.beats && now < S.t0) {
        for (let i = 0; i < S.count.beats; i++) beats.push({ t: S.count.start + i * S.count.bd, label: String((i % 4) + 1), bar: i % 4 === 0, len: S.count.bd });
        const k = Math.floor((now - S.count.start) / S.count.bd);
        if (k >= 0) count = { n: (k % 4) + 1, a: 1 - ((now - S.count.start) / S.count.bd - k) };
      }
      const hits = marks.map((m) => {
        if (m.extra) {
          const li = m.extra.hand ? laneOf({ hand: m.extra.hand, voice: m.extra.pad }) : ex.kit && laneOf({ voice: m.extra.pad }) >= 0 ? laneOf({ voice: m.extra.pad }) : nearestLane(m.t, laneOf);
          return { t: m.t, lane: li < 0 ? 0 : li, color: Dr.RES.miss, extra: true };
        }
        if (!m.it) return null;
        return { t: m.t, lane: laneOf(m.it.note), color: Dr.resColor(m.it) || '#fff', text: m.text };
      }).filter(Boolean);
      v = { lanes, laneOf, now, pxPerSec: pxPerBeat / bd, phx, items, beats, hits, count, msg: null };
      tau = cur != null ? cur : ((performance.now() - previewT0) / 1000) / bd;
      if (E.mode === 'listen' && cur == null && now < S.t0) v.msg = null;
    } else if (st === 'step' && S && S.step) {
      const sp = S.step, SB = 0.55;
      const seqT = (k) => { const lap = Math.floor(k / sp.seq.length), j = ((k % sp.seq.length) + sp.seq.length) % sp.seq.length; return (lap * ex.beats + sp.seq[j].t) * SB; };
      const absI = sp.laps * sp.seq.length + sp.i;
      const target = seqT(absI);
      stepNow += (target - stepNow) * 0.18;
      const items = [], beats = [];
      let targetItem = null;
      for (let lap = Math.max(0, sp.laps - 1); lap <= sp.laps + 2; lap++) {
        for (const n of ex.notes) {
          const t = (lap * ex.beats + n.t) * SB;
          const done = lap < sp.laps || (lap === sp.laps && n.kind === 'main' && sp.seq.indexOf(n) < sp.i) || (lap === sp.laps && n.kind === 'grace' && sp.seq.indexOf(n.parent) < sp.i);
          const d = { note: n, t, bd: SB, it: done ? { res: n.kind === 'grace' ? 'grace' : 'perfect' } : null };
          if (lap === sp.laps && n === sp.seq[sp.i]) targetItem = d;
          items.push(d);
        }
        for (let b = 0; b < ex.beats; b++) beats.push({ t: (lap * ex.beats + b) * SB, label: String((b % 4) + 1), bar: b % 4 === 0, loop: b === 0, len: SB });
      }
      const hits = [];
      const fl = sp.flash;
      if (fl && !fl.ok && performance.now() - fl.at < 900) hits.push({ t: stepNow - (performance.now() - fl.at) / 3000, lane: Math.max(0, laneOf(fl.note)), color: Dr.RES.miss, extra: true });
      v = { lanes, laneOf, now: stepNow, pxPerSec: pxPerBeat / SB, phx, items, beats, hits, count: null, target: targetItem,
        msg: sp.ok === 0 ? 'Step mode: play the highlighted note. No click; take your time.' : null };
      const w = sp.seq[sp.i];
      cur = null;
      tau = ((performance.now() - previewT0) / 1000) / (60 / Math.min(E.bpm, 70));
      root._stepTarget = w;
    } else {
      // Idle preview: the pattern waits at the playhead.
      const bd = 60 / E.bpm, loopDur = ex.beats * bd;
      const now = -0.35 * bd;
      const items = [], beats = [];
      const span = (W / pxPerBeat) * bd + loopDur;
      for (let k = 0; k * loopDur < span; k++) {
        for (const n of ex.notes) items.push({ note: n, t: k * loopDur + n.t * bd - (n.kind === 'grace' ? n.gi * 0.03 : 0), bd, it: null });
        for (let b = 0; b < ex.beats; b++) beats.push({ t: k * loopDur + b * bd, label: String((b % 4) + 1), bar: b % 4 === 0, loop: b === 0, len: bd });
      }
      const pn = performance.now();
      idleHits = idleHits.filter((h) => pn - h.perf < 3000);
      const hits = idleHits.map((h) => ({ t: now - (pn - h.perf) / 1000, lane: h.hand ? laneOf({ hand: h.hand }) : ex.kit ? Math.max(0, laneOf({ voice: h.pad })) : 0, color: '#fff' }));
      if (!ex.kit && idleHits.length) idleHits.forEach((h, i) => { if (!h.hand) hits[i].lane = i % 2; });
      v = { lanes, laneOf, now, pxPerSec: pxPerBeat / bd, phx, items, beats, hits, count: null,
        msg: E.state === 'idle' ? (set.freePad !== 'off' ? `Press ▶ Play along (Space), or hit ${set.freePad === 'ridebell' ? 'the ride bell' : DV.PAD[set.freePad].name} to start` : 'Press ▶ Play along (Space) to start') : null };
      tau = ((pn - previewT0) / 1000) / bd;
    }
    Dr.drawLanes(ctx, W, H, v);

    // Notation
    if (!Lay) layout();
    const nctx = cv['co-notation'].getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    nctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    let ncol = colors;
    if (st === 'step' && S && S.step) {
      ncol = new Map();
      S.step.seq.forEach((n, i) => { if (i < S.step.i) { ncol.set(n, Dr.RES.perfect); ex.notes.forEach((g) => { if (g.parent === n) ncol.set(g, Dr.RES.perfect); }); } });
    }
    Dr.drawNotation(nctx, Lay, ex, { strokes: set.strokes, counts: set.counts, colors: ncol, cur, target: st === 'step' && S && S.step ? S.step.seq[S.step.i] : null });

    // Sticks
    const sc = cv['co-sticks'];
    const sw = Math.max(160, innerW(sc.parentElement));
    Dr.drawSticks(sizeCanvas(sc, sw, 150), sw, 150, ex, tau || 0);
  }

  let liveAt = 0;
  function liveDom() {
    const now = performance.now();
    if (now - liveAt < 90) return;
    liveAt = now;
    const L = E.live();
    const acc = E.state !== 'idle' && L && L.acc != null ? L.acc : hist.length ? hist[hist.length - 1].acc : null;
    $('co-acc').textContent = acc == null ? '—' : Math.round(acc) + '%';
    const fg = $('co-ringfg'), len = 2 * Math.PI * 42;
    fg.style.strokeDasharray = len.toFixed(1);
    fg.style.strokeDashoffset = (len * (1 - (acc || 0) / 100)).toFixed(1);
    fg.style.stroke = acc == null ? '#555' : acc >= 90 ? '#3dff8a' : acc >= 75 ? '#ffb13d' : '#ff4d5e';
    $('co-streak').textContent = L ? L.streak + (L.best > L.streak ? ' (best ' + L.best + ')' : '') : '0';
    $('co-pass').textContent = E.state !== 'idle' && L ? String(L.pass) : hist.length ? String(hist.length) : '—';
    if (lastRes && lastRes.hit) {
      const d = lastRes.hit.d;
      $('co-off').textContent = (Math.abs(d) < 1 ? '0' : (d > 0 ? '+' : '−') + Math.round(Math.abs(d))) + ' ms ' + (lastRes.res === 'perfect' ? '✓' : lastRes.res);
      $('co-off').style.color = Dr.resColor(lastRes);
      const n = $('co-needle');
      n.style.left = (50 + U.clamp(d / 80, -1, 1) * 46) + '%';
      n.style.background = Dr.resColor(lastRes);
    } else if (E.state === 'step' && E.S && E.S.step) {
      const sp = E.S.step;
      $('co-off').textContent = sp.ok + ' right · ' + sp.wrong + ' wrong';
      $('co-off').style.color = '';
    }
    $('co-bpmv').textContent = E.curBpm();
  }

  function frame(ts) {
    if (!open) return;
    requestAnimationFrame(frame);
    const dt = lastFrame ? Math.min(0.1, (ts - lastFrame) / 1000) : 0;
    lastFrame = ts;
    E.update();
    if (E.state !== 'idle') { logAcc += dt; if (logAcc > 5) flushLog(); }
    routineTick(dt);
    if (tab === 'practice' && ex) { drawPractice(); liveDom(); }
    else if (tab === 'learn') drawDemo();
    else if (tab === 'setup') calibDom();
  }
  function flushLog() {
    if (logAcc <= 0) return;
    const d = today();
    store.log[d] = (store.log[d] || 0) + logAcc;
    if (rud && E.mode !== 'calib') { const rs = (store.rs[rud.id] = store.rs[rud.id] || { secs: 0, passes: 0, last: null }); rs.secs += logAcc; rs.last = d; }
    logAcc = 0; save();
  }
  E.on('state', (s) => { if (s === 'idle') flushLog(); });

  // ---------------------------------------------------------------- Technique tab
  function renderLessons(id) {
    const ls = C.LESSONS;
    const cur = ls.find((l) => l.id === id) || ls[0];
    $('co-lessons').innerHTML = ls.map((l) => `<button class="co-lessonbtn${l === cur ? ' on' : ''}" data-lesson="${l.id}"><span class="ic">${l.icon}</span><span><b>${esc(l.title)}</b><small>${esc(l.summary)}</small></span></button>`).join('');
    const PRACT = { grip: 'single-stroke-roll', strokes: 'single-paradiddle', rebound: 'single-stroke-roll', heights: 'single-paradiddle', doubles: 'double-stroke-roll', buzz: 'multiple-bounce-roll', flams: 'flam', drags: 'drag' };
    let html = `<h2>${cur.icon} ${esc(cur.title)}</h2>` + cur.html;
    if (cur.demo) {
      html += `<div class="co-demo"><canvas id="co-democv"></canvas><div class="co-row" id="co-demobtns">` +
        C.STROKE_DEMOS.map((d, i) => `<button data-demo="${i}" class="${i === 1 ? 'on' : ''}">${esc(d.label)}</button>`).join('') + `</div></div>`;
    }
    if (PRACT[cur.id]) html += `<p><button class="primary" data-practise="${PRACT[cur.id]}">Practise: ${esc(C.RUD[PRACT[cur.id]].name)} →</button></p>`;
    $('co-lesson').innerHTML = html;
    demo = cur.demo ? { ex: C.patternExercise(C.STROKE_DEMOS[1].seq, C.STROKE_DEMOS[1].sub), t0: performance.now() } : null;
    $('co-lesson').scrollTop = 0;
  }
  function drawDemo() {
    if (!demo) return;
    const c = root.querySelector('#co-democv');
    if (!c) return;
    const w = Math.max(200, Math.min(520, innerW(c.parentElement)));
    const ctx = sizeCanvas(c, w, 170);
    const tau = ((performance.now() - demo.t0) / 1000) / (60 / 60);
    Dr.drawSticks(ctx, w, 170, demo.ex, tau);
  }

  // ---------------------------------------------------------------- Routines
  const PLANS = [
    { id: 'daily', name: 'Daily mix', desc: 'The rudiment of the day plus one from each family, favouring the ones you’ve practised least. Ends with a groove and a fill.' },
    { id: 'basics', name: 'Foundations', desc: 'The essential rudiments every drummer should own, in a sensible order.', ids: ['single-stroke-roll', 'double-stroke-roll', 'single-paradiddle', 'flam', 'flam-tap', 'five-stroke-roll', 'drag', 'flam-accent'] },
    { id: 'speed', name: 'Speed builder', desc: 'The rudiments you’ve practised that are furthest from their goal tempo, all on the speed ladder.' },
    { id: 'roll', name: 'Roll workout', desc: 'Singles, doubles, buzz and measured rolls.' },
    { id: 'flam', name: 'Flam workout', desc: 'Flam rudiments: stick heights, height swaps and tight grace notes.' },
    { id: 'drag', name: 'Drag workout', desc: 'Drags, drag taps and ratamacues.' },
    { id: 'apply', name: 'Make it music', desc: 'Rudiments as grooves, fills, tom melodies and hand–foot patterns around the kit.' },
  ];
  let rtItems = [];
  function genRoutine() {
    const plan = $('rt-plan').value, mins = +$('rt-len').value;
    const n = { 10: 4, 15: 5, 20: 6, 30: 8 }[mins] || 5;
    const secs = Math.round((mins * 60) / n);
    const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
    const least = (arr) => shuffle(arr).sort((a, b) => statOf(a.id).secs - statOf(b.id).secs);
    let picks = [];
    const P = PLANS.find((p) => p.id === plan);
    if (plan === 'daily') {
      picks.push({ rid: C.rotd().id, ex: 'base' });
      for (const f of C.FAMILIES) { const r = least(C.RUDIMENTS.filter((x) => x.fam === f.id && !picks.some((p) => p.rid === x.id)))[0]; if (r) picks.push({ rid: r.id, ex: 'base' }); }
      while (picks.length < n - 2) { const r = least(C.RUDIMENTS.filter((x) => !picks.some((p) => p.rid === x.id)))[0]; picks.push({ rid: r.id, ex: 'base' }); }
      picks = picks.slice(0, n - 2);
      const g = shuffle(C.RUDIMENTS.filter((r) => C.exercisesFor(r, false).some((e) => e.id === 'groove')))[0];
      const f = shuffle(C.RUDIMENTS.filter((r) => r.id !== g.id && C.exercisesFor(r, false).some((e) => e.id === 'fill')))[0];
      picks.push({ rid: g.id, ex: 'groove' }, { rid: f.id, ex: 'fill' });
    } else if (plan === 'basics') {
      picks = P.ids.slice(0, n).map((id) => ({ rid: id, ex: 'base' }));
    } else if (plan === 'speed') {
      const tried = C.RUDIMENTS.filter((r) => bestOf(r.id) > 0);
      const pool = (tried.length >= n ? tried : C.RUDIMENTS).slice().sort((a, b) => bestOf(a.id) / a.bpm[1] - bestOf(b.id) / b.bpm[1] + (Math.random() - 0.5) * 0.05);
      picks = pool.slice(0, n).map((r) => ({ rid: r.id, ex: 'base', mode: 'ladder' }));
    } else if (plan === 'apply') {
      const pool = shuffle(C.RUDIMENTS.filter((r) => ['single-paradiddle', 'six-stroke-roll', 'flam-accent', 'double-paradiddle', 'paradiddle-diddle', 'five-stroke-roll', 'single-stroke-four', 'flam-tap', 'single-ratamacue', 'double-stroke-roll'].includes(r.id) || store.fav.includes(r.id)));
      const kinds = ['groove', 'fill', 'toms', 'linear', 'split', 'crash'];
      let k = 0;
      for (const r of pool) {
        if (picks.length >= n) break;
        const have = C.exercisesFor(r, false).map((e) => e.id);
        for (let j = 0; j < kinds.length; j++) { const kind = kinds[(k + j) % kinds.length]; if (have.includes(kind)) { picks.push({ rid: r.id, ex: kind }); k++; break; } }
      }
    } else {
      picks = least(C.RUDIMENTS.filter((r) => r.fam === plan)).slice(0, n).map((r) => ({ rid: r.id, ex: 'base' }));
    }
    rtItems = picks.map((p) => Object.assign({ secs, mode: p.mode || 'fixed' }, p));
    $('rt-desc').textContent = P.desc;
    renderRoutine();
  }
  function renderRoutine() {
    $('rt-items').innerHTML = rtItems.map((it) => {
      const r = C.RUD[it.rid];
      const e = C.exercisesFor(r, false).find((x) => x.id === it.ex) || {};
      const b = bestOf(r.id);
      return `<li><b>${esc(r.name)}</b>${it.ex !== 'base' ? ' · ' + esc(e.name || it.ex) : ''}<span class="co-small"> · ${Math.round(it.secs / 60 * 10) / 10} min · start ${startTempo(r)} BPM${it.mode === 'ladder' ? ' · speed ladder' : ''}${b ? ' · best ' + b : ''}</span></li>`;
    }).join('');
  }
  // Warm up a little under your best clean tempo (or at the rudiment's starting tempo).
  const startTempo = (r) => { const b = bestOf(r.id); return b ? Math.max(r.bpm[0], Math.round(b * 0.85)) : getBpm(r); };

  function startRoutine() {
    if (!rtItems.length) genRoutine();
    routine = { items: rtItems.map((x) => Object.assign({}, x)), i: -1, saved: { tempoMode: set.tempoMode, flip: set.flip }, wait: 0 };
    nextRoutineItem();
  }
  function nextRoutineItem() {
    if (!routine) return;
    E.stop(true);
    routine.i++;
    if (routine.i >= routine.items.length) { endRoutine(true); return; }
    const it = routine.items[routine.i];
    it.left = it.secs; it.flipped = false;
    set.flip = false; set.tempoMode = it.mode; pushOpts();
    showTab('practice');
    selectRud(it.rid, it.ex);
    setTempo(startTempo(C.RUD[it.rid]));
    routine.wait = 2.5;
    renderRoutineBar();
  }
  function endRoutine(done) {
    if (!routine) return;
    set.tempoMode = routine.saved.tempoMode; set.flip = routine.saved.flip; pushOpts(); save();
    routine = null;
    E.stop();
    $('co-routine').classList.add('hidden');
    if (done) toast('🎉 Routine complete! Great work.', 4000);
    syncTransport();
  }
  function routineTick(dt) {
    if (!routine) return;
    const it = routine.items[routine.i];
    if (!it) return;
    if (routine.wait > 0) {
      routine.wait -= dt;
      if (routine.wait <= 0) { if (it.flipped) setFlip(true); play(); }
      renderRoutineBar();
      return;
    }
    if (E.state === 'play' || E.state === 'count' || E.state === 'step') it.left -= dt;
    if (!it.flipped && it.ex !== 'fill' && it.left <= it.secs / 2) {
      it.flipped = true; E.stop(true); routine.wait = 2;
      toast('Switch hands: now lead with your left', 2000);
    } else if (it.left <= 0) {
      const nx = routine.items[routine.i + 1];
      toast(nx ? 'Next: ' + esc(C.RUD[nx.rid].name) : 'Last one done!', 2000);
      nextRoutineItem();
      return;
    }
    renderRoutineBar();
  }
  let rbAt = 0;
  function renderRoutineBar() {
    const now = performance.now();
    if (now - rbAt < 250) return;
    rbAt = now;
    const it = routine && routine.items[routine.i];
    const bar = $('co-routine');
    if (!it) { bar.classList.add('hidden'); return; }
    bar.classList.remove('hidden');
    const left = Math.max(0, it.left), m = Math.floor(left / 60), s = Math.floor(left % 60);
    bar.innerHTML = `<b>Routine ${routine.i + 1}/${routine.items.length}</b> · ${esc(C.RUD[it.rid].name)}${routine.wait > 0 ? ' · starting…' : ''}
      <span class="co-rtime">${m}:${String(s).padStart(2, '0')}</span>
      <div class="co-rprog"><span style="width:${(100 * (1 - left / it.secs)).toFixed(1)}%"></span></div>
      <button data-rt="skip">Skip ›</button><button data-rt="end">End</button>`;
  }

  // ---------------------------------------------------------------- Progress
  function renderProgress() {
    const days = []; const d = new Date();
    for (let i = 13; i >= 0; i--) { const x = new Date(d); x.setDate(d.getDate() - i); days.push(dayKey(x)); }
    let streak = 0;
    for (let i = 0; i < 3650; i++) {
      const x = new Date(d); x.setDate(d.getDate() - i);
      if ((store.log[dayKey(x)] || 0) >= 60) streak++;
      else if (i === 0) continue; // today isn't over yet
      else break;
    }
    const mins = (k) => Math.round((store.log[k] || 0) / 60);
    const week = days.slice(-7).reduce((s, k) => s + (store.log[k] || 0), 0) / 60;
    const total = Object.values(store.log).reduce((s, x) => s + x, 0) / 60;
    const mastered = C.RUDIMENTS.filter((r) => bestOf(r.id) >= r.bpm[1]).length;
    const practised = C.RUDIMENTS.filter((r) => statOf(r.id).passes > 0).length;
    $('pg-cards').innerHTML = [
      ['🔥', streak + ' day' + (streak === 1 ? '' : 's'), 'practice streak (1+ min a day)'],
      ['⏱️', mins(today()) + ' min', 'today'],
      ['📅', Math.round(week) + ' min', 'last 7 days'],
      ['🥁', practised + ' / 40', 'rudiments practised'],
      ['🏆', mastered + ' / 40', 'at goal tempo'],
      ['∑', Math.round(total) + ' min', 'total'],
    ].map((c) => `<div class="co-stat"><span>${c[0]}</span><b>${c[1]}</b><small>${c[2]}</small></div>`).join('');
    const mx = Math.max(10, ...days.map(mins));
    $('pg-days').innerHTML = days.map((k) => `<div title="${k}: ${mins(k)} min"><span style="height:${(100 * mins(k)) / mx}%"></span><small>${k.slice(8)}</small></div>`).join('');
    let html = '<table class="co-table co-ptable"><tr><th>#</th><th>Rudiment</th><th>Best clean</th><th></th><th>Goal</th><th>Practised</th><th>Last</th></tr>';
    for (const r of C.RUDIMENTS) {
      const b = bestOf(r.id), s = statOf(r.id), pct = Math.min(1, b / r.bpm[1]);
      html += `<tr data-rid="${r.id}"><td>${r.n}</td><td>${esc(r.name)}</td><td>${b ? b + ' BPM' : '—'}</td>
        <td><div class="co-pbar"><span style="width:${(pct * 100).toFixed(0)}%;background:${pct >= 1 ? '#3dff8a' : famOf(r.fam).color}"></span></div></td>
        <td>${r.bpm[1]}</td><td>${s.secs ? (s.secs < 60 ? '<1 min' : Math.round(s.secs / 60) + ' min') : '—'}</td><td>${s.last || '—'}</td></tr>`;
    }
    $('pg-table').innerHTML = html + '</table>';
  }

  // ---------------------------------------------------------------- Setup
  function syncSetup() {
    if (!root) return;
    $('su-hands').value = set.handMode; $('su-padR').value = set.padR; $('su-padL').value = set.padL;
    $('su-free').value = set.freePad; $('su-diff').value = set.difficulty;
    $('su-lat').value = set.lat; $('su-latv').textContent = set.lat + ' ms';
    $('su-cvol').value = set.clickVol; $('su-gvol').value = set.guideVol;
    $('su-lstep').value = String(set.ladderStep); $('su-lpass').value = String(set.ladderPass);
    $('su-strokes').checked = set.strokes; $('su-counts').checked = set.counts;
    $('su-cal').textContent = E.mode === 'calib' && E.state !== 'idle' ? '■ Stop' : '🎯 Calibrate';
    $('co-hands').value = set.handMode;
    $('su-learnR').classList.toggle('learning', learnHand === 'R');
    $('su-learnL').classList.toggle('learning', learnHand === 'L');
  }
  let calibEx = null;
  function calibrate() {
    if (E.mode === 'calib' && E.state !== 'idle') { E.stop(); syncSetup(); return; }
    calibEx = calibEx || C.patternExercise('R R R R', 1, 'calib', 'Calibration');
    pushOpts();
    E.start('calib', calibEx);
    $('su-calmsg').textContent = 'Listen… after 4 count-in clicks, hit any pad exactly with each click (24 clicks).';
    syncSetup();
  }
  function calibDom() {
    const el = $('su-calbeat');
    if (E.mode !== 'calib' || E.state === 'idle' || !E.S) { el.style.opacity = 0; if ($('su-cal').textContent.startsWith('■')) syncSetup(); return; }
    const S = E.S, now = E.nowCtx(), bd = 60 / 90;
    const ph = ((now - S.count.start) / bd) % 1;
    el.style.opacity = (1 - ph) * 0.9 + 0.1;
    const got = [].concat(...S.loops.map((L) => L.items)).filter((it) => it.hit).length;
    el.textContent = now < S.t0 ? String(Math.floor((now - S.count.start) / bd) + 1) : got + ' hits';
  }

  // ---------------------------------------------------------------- Tabs
  function showTab(t) {
    if (t !== tab && E.state !== 'idle' && !(t === 'practice' && E.mode !== 'calib')) {
      if (!(routine && t === 'practice')) E.stop();
    }
    tab = t;
    root.querySelectorAll('.co-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
    root.querySelectorAll('.co-view').forEach((v) => v.classList.toggle('hidden', v.dataset.view !== t));
    if (t === 'practice') { requestAnimationFrame(() => layout()); }
    if (t === 'learn') renderLessons(root._lesson);
    if (t === 'routine') { if (!rtItems.length) genRoutine(); else renderRoutine(); }
    if (t === 'progress') renderProgress();
    if (t === 'setup') syncSetup();
  }

  // ---------------------------------------------------------------- Bindings
  function bind() {
    root.addEventListener('mouseup', (e) => { const b = e.target.closest('button'); if (b) b.blur(); });
    root.querySelectorAll('.co-tabs button').forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));
    $('co-close').onclick = () => C.close();
    if ($('co-pop')) $('co-pop').onclick = () => C.popOut && C.popOut();
    $('co-search').addEventListener('input', renderList);
    $('co-list').addEventListener('click', (e) => { const b = e.target.closest('[data-rid]'); if (b) selectRud(b.dataset.rid); });
    $('co-exs').addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) setEx(+b.dataset.i); });
    $('co-fav').onclick = () => {
      const i = store.fav.indexOf(rud.id);
      if (i >= 0) store.fav.splice(i, 1); else store.fav.push(rud.id);
      save(); renderHead(); renderList();
    };
    $('co-play').onclick = play;
    $('co-listen').onclick = listen;
    $('co-step').onclick = step;
    $('co-tm').onclick = () => setTempo(E.bpm - 1);
    $('co-tp').onclick = () => setTempo(E.bpm + 1);
    $('co-bpm').addEventListener('input', (e) => setTempo(+e.target.value));
    $('co-tap').onclick = tapTempo;
    root.querySelectorAll('#co-lead button').forEach((b) => (b.onclick = () => setFlip(b.dataset.v === 'L')));
    const opt = (id, key, parse, after) => $(id).addEventListener('change', (e) => {
      set[key] = e.target.type === 'checkbox' ? e.target.checked : parse(e.target.value);
      save(); pushOpts(); E.refresh(); after && after(); syncTransport();
    });
    opt('co-tmode', 'tempoMode', String);
    opt('co-click', 'click', String);
    opt('co-gap', 'gap', String);
    opt('co-count', 'countIn', Number);
    opt('co-guide', 'guide', Boolean);
    opt('co-hands', 'handMode', String, () => { syncSetup(); if (E.state !== 'idle') { E.stop(); } tips = defaultTips(); renderTips(); });
    $('co-routine').addEventListener('click', (e) => {
      const b = e.target.closest('[data-rt]');
      if (!b) return;
      if (b.dataset.rt === 'skip') nextRoutineItem(); else endRoutine(false);
    });

    // Technique
    $('co-lessons').addEventListener('click', (e) => { const b = e.target.closest('[data-lesson]'); if (b) { root._lesson = b.dataset.lesson; renderLessons(b.dataset.lesson); } });
    $('co-lesson').addEventListener('click', (e) => {
      const d = e.target.closest('[data-demo]');
      if (d) {
        const s = C.STROKE_DEMOS[+d.dataset.demo];
        demo = { ex: C.patternExercise(s.seq, s.sub), t0: performance.now() };
        root.querySelectorAll('#co-demobtns button').forEach((b) => b.classList.toggle('on', b === d));
      }
      const p = e.target.closest('[data-practise]');
      if (p) { showTab('practice'); selectRud(p.dataset.practise); }
    });

    // Routines
    $('rt-plan').innerHTML = PLANS.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
    $('rt-plan').onchange = genRoutine; $('rt-len').onchange = genRoutine; $('rt-gen').onclick = genRoutine;
    $('rt-start').onclick = startRoutine;

    // Progress
    $('pg-table').addEventListener('click', (e) => { const r = e.target.closest('[data-rid]'); if (r) { showTab('practice'); selectRud(r.dataset.rid); } });
    $('pg-reset').onclick = () => {
      if (!window.confirm('Reset all Rudiment Coach progress (best tempos and practice log)?')) return;
      store.best = {}; store.log = {}; store.rs = {}; save(true); renderProgress(); renderList(); renderHead();
    };

    // Setup
    const su = (id, key, parse, ev) => $(id).addEventListener(ev || 'change', (e) => {
      set[key] = e.target.type === 'checkbox' ? e.target.checked : parse(e.target.value);
      save(); pushOpts(); syncSetup();
      if (key === 'strokes' || key === 'counts') layout();
    });
    su('su-hands', 'handMode', String);
    su('su-padR', 'padR', String);
    su('su-padL', 'padL', String);
    su('su-free', 'freePad', String);
    su('su-diff', 'difficulty', String);
    su('su-lat', 'lat', Number, 'input');
    su('su-cvol', 'clickVol', Number, 'input');
    su('su-gvol', 'guideVol', Number, 'input');
    su('su-lstep', 'ladderStep', Number);
    su('su-lpass', 'ladderPass', Number);
    su('su-strokes', 'strokes', Boolean);
    su('su-counts', 'counts', Boolean);
    $('su-swap').onclick = () => { const r = set.padR; set.padR = set.padL; set.padL = r; save(); pushOpts(); syncSetup(); };
    $('su-learnR').onclick = () => { learnHand = learnHand === 'R' ? null : 'R'; syncSetup(); if (learnHand) toast('Hit the pad for your RIGHT hand…', 2000); };
    $('su-learnL').onclick = () => { learnHand = learnHand === 'L' ? null : 'L'; syncSetup(); if (learnHand) toast('Hit the pad for your LEFT hand…', 2000); };
    $('su-cal').onclick = calibrate;

    if (window.ResizeObserver) new ResizeObserver(() => layout()).observe(cv['co-notation'].parentElement);
    window.addEventListener('resize', layout);
    window.addEventListener('keydown', onKey);
    DV.input.onHit(onHit);
    DV.input.onStatus(midiStatus);
  }

  function midiStatus() {
    if (!root) return;
    const el = $('co-midi'), s = DV.input.status, ins = DV.input.inputs || [];
    el.querySelector('.dot').className = 'dot ' + (s === 'connected' ? 'ok' : s === 'none' || s === 'starting' ? 'warn' : 'err');
    el.querySelector('.txt').textContent = s === 'connected' ? ins.map((i) => i.name).join(', ') : s === 'none' ? 'No MIDI device' : s === 'starting' ? 'MIDI…' : 'MIDI unavailable';
  }

  // ---------------------------------------------------------------- Public
  C.open = function (t) {
    if (!root) build();
    if (!open) {
      reload();
      if (rud) selectRud(rud.id, ex && ex.id);
    }
    open = true;
    root.classList.remove('hidden');
    document.body.classList.add('coach-open');
    C.sound.ensure();
    midiStatus();
    if (!rud) {
      const last = store.last && C.RUD[store.last.rid];
      selectRud(last ? last.id : C.rotd().id, last ? store.last.ex : 'base');
    }
    if (!store.welcomed) { store.welcomed = true; save(); toast('👋 Welcome to the Rudiment Coach! Pick a rudiment, press ▶ Play along and play with the click.', 5000); }
    showTab(t || tab);
    lastFrame = 0;
    requestAnimationFrame(frame);
  };
  C.close = function () {
    if (!open) return;
    endRoutine(false);
    E.stop(true);
    flushLog();
    learnHand = null;
    open = false;
    root.classList.add('hidden');
    document.body.classList.remove('coach-open');
    save(true);
    if (C.onClose) C.onClose();
  };
  C.isOpen = () => open;
  // Handy for tests / the console
  C.ui = { selectRud, setEx, play, listen, step, stopAll, setTempo, setFlip, showTab, keyHit, get ex() { return ex; }, get rud() { return rud; }, get hist() { return hist; }, get tips() { return tips; }, store, set, startRoutine, genRoutine };
})(window.DV);
