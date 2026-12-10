// App controller: render loop, scene switching, HUD, menu, keyboard.
(function (DV) {
  const U = DV.util, input = DV.input;
  const $ = (id) => document.getElementById(id);
  const SETTINGS_KEY = 'drumvis.settings.v1';

  // ---------- Settings ----------
  const settings = Object.assign(
    { scene: 0, autoCycle: 0, shuffle: false, hueShift: 0, quality: 1, sensitivity: 1, curve: 0.75, inputId: 'all', channel: -1, hudPinned: false, kitDial: 'step', audioSource: 'off', audioLabel: '', audioGain: 1.5 },
    (() => { try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch (e) { return {}; } })()
  );
  const save = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ } };
  const applyInputSettings = () => {
    input.sensitivity = settings.sensitivity; input.curve = settings.curve;
    input.selectedId = settings.inputId; input.channel = settings.channel;
  };
  applyInputSettings();

  // ---------- Canvas & shared state ----------
  const canvas = $('stage');
  const ctx = canvas.getContext('2d', { alpha: false });
  const snap = document.createElement('canvas');
  const sctx = snap.getContext('2d');

  const st = {
    W: 1, H: 1, S: 1, t: 0, dt: 0.016, energy: 0, hhOpen: 1, hueShift: settings.hueShift,
    pulse: { kick: 0, snare: 0, tom: 0, hat: 0, cymbal: 0, ride: 0, perc: 0 },
    padPulse: {},
    hue(padId) { return U.wrapHue(DV.PAD[padId].hue + this.hueShift); },
  };

  const SCENE_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', '[', ']', ';', "'", '\\'];
  const instances = new Array(DV.scenes.length).fill(null);
  let current = null, currentIdx = -1, trans = 0, sceneTime = 0, started = false;

  function resetCtx() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.max(1, Math.round(window.innerWidth * dpr * settings.quality));
    const H = Math.max(1, Math.round(window.innerHeight * dpr * settings.quality));
    if (W === st.W && H === st.H) return;
    canvas.width = snap.width = st.W = W;
    canvas.height = snap.height = st.H = H;
    st.S = Math.min(W, H) / 1000;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    instances.forEach((s) => s && s.resize(W, H, st));
  }

  function setScene(i, { quiet = false } = {}) {
    const n = DV.scenes.length;
    i = ((i % n) + n) % n;
    if (current) { sctx.globalCompositeOperation = 'copy'; sctx.drawImage(canvas, 0, 0); trans = 1; }
    if (!instances[i]) { instances[i] = DV.scenes[i].create(); }
    current = instances[i];
    current.resize(st.W, st.H, st);
    resetCtx();
    current.enter && current.enter(ctx, st);
    currentIdx = i; sceneTime = 0;
    settings.scene = i; save();
    if (!quiet) toast(DV.scenes[i].name, DV.scenes[i].desc);
    document.querySelectorAll('.scene-btn').forEach((b) => b.classList.toggle('active', +b.dataset.i === i));
    $('c-scene-name').textContent = `${i + 1}. ${DV.scenes[i].name}`;
  }

  function nextScene(dir = 1) {
    if (settings.shuffle && DV.scenes.length > 1) {
      let k; do { k = Math.floor(Math.random() * DV.scenes.length); } while (k === currentIdx);
      setScene(k);
    } else setScene(currentIdx + dir);
  }

  // ---------- Hits ----------
  const chips = {};
  input.onHit((ev) => {
    st.pulse[ev.group] = Math.max(st.pulse[ev.group] || 0, ev.vel);
    st.padPulse[ev.pad] = Math.max(st.padPulse[ev.pad] || 0, ev.vel);
    st.energy = Math.min(1.2, st.energy + ev.vel * 0.12);
    if (current && started && !coachOpen()) current.hit(ev, st);

    // Auto-cycle: once the time is up, switch on the next crash (or give up waiting after 50% more time)
    if (settings.autoCycle > 0 && ev.group === 'cymbal' && sceneTime >= settings.autoCycle) nextScene(1);

    const chip = chips[ev.pad];
    if (chip) {
      const c = U.hsl(st.hue(ev.pad), 100, 60);
      chip.animate(
        [{ background: c, color: '#000', opacity: 1, boxShadow: `0 0 14px ${c}` }, { opacity: 0.55 }],
        { duration: 350, easing: 'ease-out' }
      );
    }
  });
  input.onChoke((ev) => { if (current && current.choke) current.choke(ev, st); });
  input.onRaw((m) => {
    const txt = m.pad
      ? `note ${m.note} → ${DV.PAD[m.pad].name}${m.zone && m.zone !== 'head' ? ' (' + m.zone + ')' : ''} · vel ${m.rawVel}`
      : `note ${m.note} · vel ${m.rawVel} · not mapped`;
    $('last-hit').textContent = txt;
    if (m.learned) { renderMap(); $('map-msg').textContent = `Note ${m.note} → ${DV.PAD[m.pad].name}`; }
  });

  // ---------- TD-17 kit dial (Program Change) ----------
  let lastProgram = null;
  input.onProgram((prog) => {
    $('last-hit').textContent = `kit dial → program ${prog} (kit ${prog + 1})`;
    const prev = lastProgram;
    lastProgram = prog;
    if (!started || settings.kitDial === 'off') return;
    if (settings.kitDial === 'absolute') return setScene(prog % DV.scenes.length);
    let dir = 1;
    if (prev !== null) {
      let d = prog - prev;
      if (d === 0) return;
      if (Math.abs(d) > 20) d = -d; // wrapped around (e.g. kit 50 -> kit 1 is still "forward")
      dir = d > 0 ? 1 : -1;
    }
    setScene(currentIdx + dir);
  });

  // ---------- Main loop ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    st.t += dt; st.dt = dt; sceneTime += dt;
    DV.demo.update(dt);
    DV.audio.update(dt);
    audioMeters();
    st.hhOpen = input.hhOpen;
    for (const k in st.pulse) st.pulse[k] *= Math.exp(-dt * 6);
    for (const k in st.padPulse) st.padPulse[k] *= Math.exp(-dt * 6);
    st.energy *= Math.exp(-dt * 0.7);

    if (settings.autoCycle > 0 && sceneTime >= settings.autoCycle * 1.5) nextScene(1);

    if (current && !coachOpen()) {
      resetCtx();
      current.update(dt, st);
      resetCtx();
      current.draw(ctx, st);
      if (trans > 0) {
        resetCtx();
        ctx.globalAlpha = trans * trans;
        ctx.drawImage(snap, 0, 0);
        ctx.globalAlpha = 1;
        trans -= dt / 0.8;
      }
    }
    requestAnimationFrame(frame);
  }

  // ---------- HUD ----------
  let toastTimer = 0;
  function toast(title, desc) {
    $('toast-title').textContent = title; $('toast-desc').textContent = desc || '';
    $('toast').classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2600);
  }

  function buildChips() {
    const mon = $('pad-monitor');
    mon.innerHTML = '';
    for (const p of DV.PADS) {
      const el = document.createElement('button');
      el.className = 'chip'; el.textContent = p.name; el.title = `Trigger ${p.name}`;
      el.onclick = () => input.hit(p.id, 'head', 110, null, 'mouse');
      el.style.setProperty('--c', U.hsl(st.hue(p.id), 100, 65));
      mon.appendChild(el); chips[p.id] = el;
    }
  }

  function midiStatus(status, inputs) {
    const dot = document.querySelector('#midi-status .dot');
    const names = inputs.map((i) => i.name).join(', ');
    const td = inputs.find((i) => /td-?17/i.test(i.name || ''));
    let text, cls, box;
    switch (status) {
      case 'unsupported':
        text = 'MIDI: not supported in this browser'; cls = 'err';
        box = '⚠️ This browser has no Web MIDI. Use <b>Chrome</b> or <b>Edge</b>. You can still try the demo groove (press D).';
        break;
      case 'denied':
        text = 'MIDI: permission denied'; cls = 'err';
        box = '⚠️ MIDI access was blocked. Allow MIDI for this page in the browser’s site settings, then reload.';
        break;
      case 'error':
        text = 'MIDI: unavailable'; cls = 'err';
        box = '⚠️ The MIDI system couldn’t start (' + String(input.error || '').replace(/</g, '&lt;') +
          '). Reconnect the kit or restart the app. On Windows, close other programs that might be using the TD-17 (DAWs, Roland apps).';
        break;
      case 'none':
        text = 'MIDI: no devices'; cls = 'warn';
        box = '🔌 No MIDI devices found. Connect your TD-17 by USB (or via a MIDI interface) — it will appear automatically.';
        break;
      case 'connected':
        text = 'MIDI: ' + names; cls = 'ok';
        box = td ? `✅ <b>${td.name}</b> connected. Play something!` : `✅ Connected: <b>${names}</b>`;
        break;
      default:
        text = 'MIDI: starting…'; cls = ''; box = 'Looking for MIDI devices…';
    }
    $('midi-text').textContent = text;
    dot.className = 'dot ' + cls;
    $('start-midi').innerHTML = box;

    // Input picker
    const sel = $('set-input');
    sel.innerHTML = '<option value="all">All inputs</option>' +
      inputs.map((i) => `<option value="${i.id}">${(i.name || 'Unknown').replace(/</g, '&lt;')}</option>`).join('');
    sel.value = inputs.some((i) => i.id === settings.inputId) ? settings.inputId : 'all';
  }

  // ---------- Music input ----------
  const IS_APP = /Electron/i.test(navigator.userAgent);
  async function refreshAudioDevices() {
    const sel = $('set-audio');
    const devs = DV.audio.devices ? await DV.audio.devices() : [];
    sel.innerHTML = '<option value="off">Nothing (off)</option><option value="system">This PC’s sound (music you’re playing)</option>' +
      devs.filter((d) => d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications')
        .map((d, i) => `<option value="device:${d.deviceId}">${(d.label || 'Audio input ' + (i + 1)).replace(/</g, '&lt;')}</option>`).join('');
    const want = settings.audioSource;
    if ([...sel.options].some((o) => o.value === want)) sel.value = want;
    else if (want.startsWith('device:')) { sel.insertAdjacentHTML('beforeend', '<option value="' + want.replace(/"/g, '') + '">Saved audio input</option>'); sel.value = want; }
    else sel.value = 'off';
  }
  function startAudio() {
    const src = settings.audioSource || 'off';
    if (src.startsWith('device:')) DV.audio.start('device', src.slice(7), settings.audioLabel);
    else DV.audio.start(src === 'system' ? 'system' : 'off');
  }
  function audioStatus(status, error) {
    const msg = $('audio-msg'), ind = $('audio-status');
    ind.classList.toggle('hidden', status === 'off');
    ind.classList.toggle('err', status === 'error');
    const sys = DV.audio.source === 'system';
    if (status === 'starting') msg.textContent = sys && !IS_APP ? 'Pick “Entire screen” and tick “Share system audio”, then Share.' : 'Starting…';
    else if (status === 'on') {
      msg.textContent = sys ? '✅ Listening to this PC’s sound. Play some music — the Area 51 UFO reacts to it.'
        : '✅ Listening to this input' + (DV.audio.note ? ' (' + DV.audio.note + ')' : '') + '.';
      if (!sys) {
        if (DV.audio.deviceId && 'device:' + DV.audio.deviceId !== settings.audioSource) { settings.audioSource = 'device:' + DV.audio.deviceId; save(); }
        refreshAudioDevices(); // device names become visible once permission is granted
      }
      toast('Music input on', sys ? 'Listening to this PC’s sound' : 'Listening to the audio input');
    } else if (status === 'error') {
      msg.textContent = '⚠️ Couldn’t listen: ' + error + '.';
      toast('Music input failed', String(error));
    } else msg.textContent = 'The Area 51 UFO’s lights and tractor beam follow the music.';
    ind.title = status === 'error' ? 'Music input failed — click for settings' : 'Music input — click for settings';
  }
  function audioMeters() {
    if (DV.audio.status !== 'on') return;
    const w = Math.round(Math.min(1, DV.audio.level) * 100) + '%';
    $('audio-meter').style.width = w;
    $('audio-mini').style.width = w;
  }

  // ---------- Menu ----------
  function buildMenu() {
    const list = $('scene-list');
    list.innerHTML = '';
    DV.scenes.forEach((s, i) => {
      for (const [parent, close] of [[list, false], [$('picker-grid'), true]]) {
        const b = document.createElement('button');
        b.className = 'scene-btn'; b.dataset.i = i;
        b.innerHTML = `<span class="n">${SCENE_KEYS[i] || ''}</span>${s.name}<small>${s.desc}</small>`;
        b.onclick = () => { setScene(i); if (close) showPicker(false); };
        parent.appendChild(b);
      }
    });

    const bind = (id, key, parse, after) => {
      const el = $(id);
      const val = settings[key];
      if (el.type === 'checkbox') el.checked = !!val; else el.value = String(val);
      el.addEventListener(el.type === 'range' ? 'input' : 'change', () => {
        settings[key] = el.type === 'checkbox' ? el.checked : parse(el.value);
        save(); after && after();
      });
    };
    bind('set-shuffle', 'shuffle', Boolean);
    bind('set-hue', 'hueShift', Number, () => { st.hueShift = settings.hueShift; buildChips(); });
    bind('set-quality', 'quality', Number, resize);
    bind('set-sens', 'sensitivity', Number, applyInputSettings);
    bind('set-curve', 'curve', Number, applyInputSettings);
    bind('set-input', 'inputId', String, applyInputSettings);

    const ch = $('set-channel');
    for (let c = 0; c < 16; c++) ch.insertAdjacentHTML('beforeend', `<option value="${c}">Channel ${c + 1}${c === 9 ? ' (TD-17 default)' : ''}</option>`);
    bind('set-channel', 'channel', Number, applyInputSettings);
    bind('set-dial', 'kitDial', String);
    bind('set-again', 'audioGain', Number, () => (DV.audio.gain = settings.audioGain));
    DV.audio.gain = settings.audioGain;
    $('set-audio').addEventListener('change', (e) => {
      const sel = e.target;
      settings.audioSource = sel.value; settings.audioLabel = sel.value.startsWith('device:') ? sel.options[sel.selectedIndex].textContent : '';
      save(); startAudio();
    });
    $('audio-status').onclick = () => showMenu(true);
    DV.audio.onStatus(audioStatus);
    refreshAudioDevices();
    if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener('devicechange', refreshAudioDevices);
    bind('set-auto', 'autoCycle', Number, syncControls);

    $('btn-demo').onclick = toggleDemo;
    $('btn-close').onclick = () => showMenu(false);
    $('menu').addEventListener('mousedown', (e) => { if (e.target.id === 'menu') showMenu(false); });
    $('btn-map-reset').onclick = () => { input.resetMap(); renderMap(); $('map-msg').textContent = 'Restored TD-17 defaults.'; };
    renderMap();
  }

  function renderMap() {
    const tbl = $('map-table');
    tbl.innerHTML = '';
    for (const p of DV.PADS) {
      const notes = input.notesFor(p.id);
      const row = document.createElement('div');
      row.className = 'map-row';
      row.innerHTML = `<span class="sw" style="background:${U.hsl(st.hue(p.id), 100, 60)}"></span>
        <span>${p.name}</span>
        <span class="notes" title="${notes.map((n) => n + ' ' + input.noteMap[n].zone).join(', ')}">${notes.join(', ') || '—'}</span>`;
      const learn = document.createElement('button');
      learn.textContent = input.learnPad === p.id ? 'Hit pad…' : 'Learn';
      if (input.learnPad === p.id) learn.classList.add('learning');
      learn.onclick = () => {
        input.learnPad = input.learnPad === p.id ? null : p.id;
        $('map-msg').textContent = input.learnPad ? `Strike the pad you want for ${p.name}…` : '';
        renderMap();
      };
      const clear = document.createElement('button');
      clear.textContent = 'Clear'; clear.title = 'Remove all notes from this pad';
      clear.onclick = () => { input.clearPad(p.id); renderMap(); };
      row.append(learn, clear);
      tbl.appendChild(row);
    }
  }

  function showMenu(on) {
    if (on) showPicker(false);
    $('menu').classList.toggle('hidden', !on);
    if (!on && input.learnPad) { input.learnPad = null; renderMap(); }
    if (on) wake();
  }
  const menuOpen = () => !$('menu').classList.contains('hidden');

  const pickerOpen = () => !$('scene-picker').classList.contains('hidden');
  function showPicker(on) { $('scene-picker').classList.toggle('hidden', !on); if (on) wake(); }

  function toggleDemo() {
    const on = DV.demo.toggle();
    toast(on ? 'Demo groove on' : 'Demo groove off', on ? 'Press D or the Demo button to stop' : '');
    syncControls();
  }
  function toggleBlackout() { $('blackout').classList.toggle('on'); syncControls(); }
  function shiftColour() {
    settings.hueShift = (settings.hueShift + 45) % 360; st.hueShift = settings.hueShift; save();
    $('set-hue').value = settings.hueShift; buildChips(); renderMap();
    toast('Colour shift', `+${settings.hueShift}°`);
  }
  function cycleAuto() {
    const opts = [0, 20, 45, 90];
    settings.autoCycle = opts[(opts.indexOf(settings.autoCycle) + 1) % opts.length] || 0;
    save(); $('set-auto').value = String(settings.autoCycle);
    toast('Auto-cycle', settings.autoCycle ? `~${settings.autoCycle}s, switches on a crash` : 'Off');
    syncControls();
  }
  function togglePin() {
    settings.hudPinned = !settings.hudPinned; save();
    document.body.classList.toggle('hud-pinned', settings.hudPinned);
    syncControls();
  }
  function syncControls() {
    $('btn-demo').textContent = 'Demo groove: ' + (DV.demo.on ? 'on' : 'off');
    $('btn-demo').classList.toggle('on', DV.demo.on);
    $('c-demo').classList.toggle('on', DV.demo.on);
    $('c-black').classList.toggle('on', $('blackout').classList.contains('on'));
    $('c-pin').classList.toggle('on', !!settings.hudPinned);
    $('c-auto').textContent = 'Auto: ' + (settings.autoCycle ? `~${settings.autoCycle}s` : 'off');
    $('c-auto').classList.toggle('on', settings.autoCycle > 0);
    $('c-fs').classList.toggle('on', !!document.fullscreenElement);
  }

  function bindControls() {
    $('c-prev').onclick = () => setScene(currentIdx - 1);
    $('c-next').onclick = () => setScene(currentIdx + 1);
    $('c-scene').onclick = () => showPicker(!pickerOpen());
    $('c-auto').onclick = cycleAuto;
    $('c-color').onclick = shiftColour;
    $('c-demo').onclick = toggleDemo;
    $('c-black').onclick = toggleBlackout;
    $('c-pin').onclick = togglePin;
    $('c-fs').onclick = fullscreen;
    $('c-menu').onclick = () => showMenu(!menuOpen());
    $('c-coach').onclick = openCoach;
    document.addEventListener('fullscreenchange', syncControls);
    // Buttons shouldn't keep keyboard focus (Space would "click" them instead of playing the kick)
    document.querySelectorAll('#hud button').forEach((b) => b.addEventListener('mouseup', () => b.blur()));

    // Mouse on the visuals: scroll = change scene, double-click = fullscreen, right-click = settings
    let wheelAcc = 0, wheelAt = 0;
    canvas.addEventListener('wheel', (e) => {
      if (!started) return;
      e.preventDefault();
      const now = performance.now();
      if (now - wheelAt > 600) wheelAcc = 0;
      wheelAcc += e.deltaY || e.deltaX;
      if (Math.abs(wheelAcc) >= 50 && now - wheelAt > 350) {
        setScene(currentIdx + (wheelAcc > 0 ? 1 : -1));
        wheelAcc = 0; wheelAt = now;
      }
    }, { passive: false });
    canvas.addEventListener('dblclick', () => { if (started) fullscreen(); });
    canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); if (started) showMenu(true); });
    canvas.addEventListener('mousedown', () => { if (pickerOpen()) showPicker(false); });
  }

  // ---------- Keyboard ----------
  const KEY_PADS = {
    ' ': ['kick', 'head'], s: ['snare', 'head'], x: ['snare', 'xstick'], z: ['snare', 'rim'],
    q: ['hihat', 'closed'], w: ['hihat', 'open'], p: ['hhpedal', 'pedal'],
    e: ['tom1', 'head'], r: ['tom2', 'head'], t: ['tom3', 'head'],
    y: ['crash1', 'bow'], u: ['crash2', 'edge'], i: ['ride', 'bow'], o: ['ride', 'bell'], l: ['aux', 'head'],
  };

  function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {});
  }

  window.addEventListener('keydown', (e) => {
    if (coachOpen()) return; // the coach has its own keys
    if (!started) {
      if (e.key === 'Enter') start(false);
      else if (e.key.toLowerCase() === 'k' && !e.ctrlKey && !e.metaKey && !e.altKey) openCoach();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (e.target && e.target.tagName) || '';
    if (menuOpen() && (tag === 'SELECT' || tag === 'INPUT')) { if (e.key === 'Escape') showMenu(false); return; }
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;

    if (KEY_PADS[k]) {
      e.preventDefault();
      if (!e.repeat) { const [pad, zone] = KEY_PADS[k]; input.hit(pad, zone, U.randInt(80, 127), null, 'key'); }
      return;
    }
    const si = SCENE_KEYS.indexOf(k);
    if (si >= 0) { if (si < DV.scenes.length) setScene(si); return; }
    switch (k) {
      case 'ArrowRight': setScene(currentIdx + 1); break;
      case 'ArrowLeft': setScene(currentIdx - 1); break;
      case 'f': fullscreen(); break;
      case 'm': showMenu(!menuOpen()); break;
      case 'Escape': if (pickerOpen()) showPicker(false); else showMenu(!menuOpen()); break;
      case 'h': togglePin(); break;
      case 'd': toggleDemo(); break;
      case 'b': toggleBlackout(); break;
      case 'c': shiftColour(); break;
      case 'a': cycleAuto(); break;
      case 'k': openCoach(); break;
    }
  });

  // ---------- Rudiment Coach (separate full-screen practice space) ----------
  const coachOpen = () => !!(DV.coach && DV.coach.isOpen && DV.coach.isOpen());
  let coachWin = null; // the coach popped out into its own window
  const coachWinOpen = () => !!(coachWin && !coachWin.closed);
  function openCoach() {
    if (!DV.coach || !DV.coach.open) return;
    if (coachWinOpen()) { coachWin.focus(); return; }
    showMenu(false); showPicker(false);
    DV.coach.open();
  }
  // "⧉ Pop out": move the coach into its own window (drag it to another monitor); the visuals carry on here.
  function popOutCoach() {
    if (coachWinOpen()) { coachWin.focus(); return; }
    const w = window.open('index.html?coach=window', 'drumvis-coach', 'popup,width=1400,height=900');
    if (!w) { toast('Pop-up blocked', 'Allow pop-ups for this page to open the coach in its own window'); return; }
    coachWin = w;
    if (coachOpen()) DV.coach.close();
    const poll = setInterval(() => { if (!coachWin || coachWin.closed) { coachWin = null; clearInterval(poll); } }, 1000);
  }
  if (DV.coach) {
    DV.coach.onClose = () => { last = performance.now(); if (started) wake(); };
    DV.coach.popOut = popOutCoach;
  }
  // "⤓ Dock" in the coach window: it closes and the coach opens here again.
  window.addEventListener('message', (e) => {
    if (!e.data || e.data.drumvis !== 'coach-dock' || (coachWin && e.source !== coachWin)) return;
    coachWin = null;
    openCoach();
  });

  // ---------- Idle cursor / HUD ----------
  let idleTimer = 0, overHud = false;
  function wake() {
    document.body.classList.remove('idle');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(function check() {
      if (menuOpen() || pickerOpen() || overHud) idleTimer = setTimeout(check, 1000);
      else document.body.classList.add('idle');
    }, 2500);
  }
  $('hud').addEventListener('mouseenter', () => (overHud = true));
  $('hud').addEventListener('mouseleave', () => (overHud = false));
  window.addEventListener('mousemove', wake);
  window.addEventListener('mousedown', wake);

  // ---------- Keep the screen awake while projecting ----------
  let wakeLock = null;
  async function keepAwake() {
    try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => (wakeLock = null)); } } catch (e) { /* ignore */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && started) keepAwake(); });

  // ---------- Start ----------
  function start(fs) {
    if (started) return;
    started = true;
    $('start').classList.add('hidden');
    if (fs) fullscreen();
    keepAwake();
    toast(DV.scenes[currentIdx].name, DV.scenes[currentIdx].desc);
    if (settings.audioSource && settings.audioSource !== 'off') startAudio(); // needs this click in the browser
    wake();
  }

  // The coach's own window (opened by "⧉ Pop out"): just the coach, no visuals.
  if (DV.coach && DV.coach.windowMode) {
    document.body.classList.add('coach-window');
    document.title = 'DrumVis – Rudiment Coach';
    input.init();
    let unloading = false;
    DV.coach.onClose = () => {
      if (unloading) return;
      try { if (window.opener && !window.opener.closed) window.opener.postMessage({ drumvis: 'coach-dock' }, '*'); } catch (e) { /* ignore */ }
      window.close();
    };
    window.addEventListener('pagehide', () => { unloading = true; DV.coach.close(); });
    DV.coach.open();
    DV.app = { settings, st, openCoach };
    return;
  }

  window.addEventListener('resize', resize);
  document.body.classList.toggle('hud-pinned', !!settings.hudPinned);
  resize();
  buildChips();
  buildMenu();
  bindControls();
  input.onStatus(midiStatus);
  input.init();
  setScene(Math.min(settings.scene | 0, DV.scenes.length - 1), { quiet: true });
  syncControls();
  $('btn-start-fs').onclick = () => start(true);
  $('btn-start').onclick = () => start(false);
  $('btn-coach').onclick = openCoach;
  requestAnimationFrame(frame);

  // Handy for debugging from the console
  DV.app = { setScene, settings, st, start, toggleDemo, openCoach };
})(window.DV);
