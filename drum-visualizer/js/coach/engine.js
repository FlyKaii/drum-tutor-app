// Rudiment Coach engine: Web Audio click + guide drums, the practice timeline (count-in, loops,
// tempo ladder / ramp, gap click), MIDI follow-along grading and the per-pass coaching analysis.
(function (DV) {
  const C = DV.coach;

  // ===================================================================== Sound
  const snd = (C.sound = {
    ac: null, out: null, noise: null,
    ensure() {
      if (!this.ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        const ac = (this.ac = new AC({ latencyHint: 'interactive' }));
        const comp = ac.createDynamicsCompressor();
        comp.threshold.value = -10; comp.ratio.value = 4; comp.attack.value = 0.002; comp.release.value = 0.1;
        comp.connect(ac.destination);
        this.out = comp;
        const len = ac.sampleRate * 2;
        const buf = ac.createBuffer(1, len, ac.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.noise = buf;
      }
      if (this.ac.state !== 'running') this.ac.resume().catch(() => {});
      return this.ac;
    },
    _env(g, t, peak, decay) {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    },
    _chain(src, t, dur, peak, decay, filter, pan, srcs) {
      const ac = this.ac;
      let node = src;
      if (filter) { const f = ac.createBiquadFilter(); f.type = filter[0]; f.frequency.value = filter[1]; f.Q.value = filter[2] || 0.7; node.connect(f); node = f; }
      const g = ac.createGain();
      this._env(g, t, peak, decay);
      node.connect(g); node = g;
      if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; node.connect(p); node = p; }
      node.connect(this.out);
      src.start(t, src instanceof AudioBufferSourceNode ? Math.random() * 1.5 : undefined);
      src.stop(t + dur + 0.05);
      srcs.push(src);
    },
    _noise(t, dur, peak, decay, filter, pan, srcs) {
      const s = this.ac.createBufferSource(); s.buffer = this.noise;
      this._chain(s, t, dur, peak, decay, filter, pan, srcs);
    },
    _osc(type, f0, f1, sweep, t, peak, decay, pan, srcs) {
      const o = this.ac.createOscillator(); o.type = type;
      o.frequency.setValueAtTime(f0, t);
      if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + sweep);
      this._chain(o, t, decay, peak, decay, null, pan, srcs);
    },
    // Metronome click. lvl 2 = bar downbeat, 1 = beat, 0 = subdivision.
    click(t, lvl, vol, srcs) {
      if (!this.ac || vol <= 0) return;
      const f = [880, 1320, 1760][lvl], pk = [0.28, 0.55, 0.85][lvl] * vol;
      this._osc('sine', f, f * 0.97, 0.03, t, pk, 0.05, 0, srcs);
      this._osc('triangle', f * 2, null, 0, t, pk * 0.25, 0.02, 0, srcs);
    },
    // Guide drum sounds, synthesised (no samples needed).
    drum(voice, t, vel, pan, vol, srcs) {
      if (!this.ac || vol <= 0) return;
      const v = Math.pow(Math.max(0.05, vel), 1.3) * vol;
      switch (voice) {
        case 'kick':
          this._osc('sine', 150, 46, 0.09, t, 1.0 * v, 0.38, 0, srcs);
          this._noise(t, 0.02, 0.25 * v, 0.015, ['highpass', 2500], 0, srcs);
          break;
        case 'tom1': case 'tom2': case 'tom3': {
          const f = { tom1: 210, tom2: 160, tom3: 108 }[voice];
          this._osc('sine', f * 1.5, f, 0.07, t, 0.8 * v, 0.34, pan * 0.6, srcs);
          this._noise(t, 0.05, 0.18 * v, 0.04, ['bandpass', f * 6, 0.8], pan * 0.6, srcs);
          break;
        }
        case 'hihat':
          this._noise(t, 0.06, 0.32 * v, 0.05, ['highpass', 7500], -0.3, srcs);
          break;
        case 'hhpedal':
          this._noise(t, 0.04, 0.22 * v, 0.03, ['highpass', 6000], -0.3, srcs);
          break;
        case 'ride':
          this._noise(t, 0.7, 0.16 * v, 0.6, ['bandpass', 6200, 1.6], 0.35, srcs);
          this._osc('triangle', 690, null, 0, t, 0.05 * v, 0.4, 0.35, srcs);
          break;
        case 'crash1':
          this._noise(t, 1.3, 0.34 * v, 1.2, ['highpass', 3200], -0.4, srcs);
          break;
        default: // snare
          this._noise(t, 0.18, 0.6 * v, 0.16, ['bandpass', 1900, 0.75], pan, srcs);
          this._osc('triangle', 210, 170, 0.05, t, 0.45 * v, 0.09, pan, srcs);
      }
    },
    stopAll(srcs) {
      if (!srcs) return;
      for (const s of srcs) { try { s.stop(0); } catch (e) { /* already stopped */ } }
      srcs.length = 0;
    },
  });

  // ===================================================================== Engine
  const DIFF = {
    relaxed: { p: 25, g: 50, ok: 120 },
    normal: { p: 18, g: 38, ok: 90 },
    strict: { p: 12, g: 26, ok: 65 },
  };
  const GAPS = { off: null, '1-1': [1, 1], '2-2': [2, 2], '4-4': [4, 4], '2-4': [2, 4], '3-1': [3, 1] };
  const SCORE = { perfect: 1, good: 0.85, early: 0.55, late: 0.55 };
  const isHand = (n) => n.hand === 'R' || n.hand === 'L';
  const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
  const std = (a) => { if (a.length < 2) return 0; const m = avg(a); return Math.sqrt(avg(a.map((x) => (x - m) * (x - m)))); };
  const median = (a) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); const k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
  C.stat = { avg, std, median };

  const E = (C.engine = {
    state: 'idle', // idle | count | play | step
    mode: null, // practice | listen | calib
    ex: null, bpm: 80, perfOff: 0,
    opts: {
      click: 'q', gap: 'off', guide: false, countIn: 1, tempoMode: 'fixed', ladderStep: 4, ladderPass: 90,
      difficulty: 'normal', lat: 0, clickVol: 0.8, guideVol: 0.6, handMode: 'any', padR: 'tom3', padL: 'snare', freePad: 'crash2',
    },
    S: null,
    _ev: {},
    on(k, fn) { (this._ev[k] = this._ev[k] || []).push(fn); },
    emit(k, d) { (this._ev[k] || []).forEach((fn) => { try { fn(d); } catch (e) { console.error(e); } }); },
  });

  let timer = 0;

  // perf(ms) = ctxTime(s) * 1000 + perfOff, where ctxTime is the moment the audio is actually heard.
  function measureOff() {
    const ac = snd.ac;
    if (!ac) return null;
    if (ac.getOutputTimestamp) {
      const ts = ac.getOutputTimestamp();
      if (ts && ts.contextTime > 0 && ts.performanceTime > 0) return ts.performanceTime - ts.contextTime * 1000;
    }
    return performance.now() - (ac.currentTime - (ac.outputLatency || ac.baseLatency || 0)) * 1000;
  }
  E.syncClock = function (force) {
    const m = measureOff();
    if (m == null || !isFinite(m)) return;
    if (force || Math.abs(m - E.perfOff) > 40) E.perfOff = m;
    else E.perfOff += (m - E.perfOff) * 0.03;
  };
  // The audio-clock time that you are hearing right now (drives the visuals).
  E.nowCtx = () => (performance.now() - E.perfOff) / 1000;

  E.handOf = function (pad) {
    if (E.opts.handMode !== 'two' || !E.ex || E.ex.kit || E.mode === 'calib') return null;
    if (pad === E.opts.padR) return 'R';
    if (pad === E.opts.padL) return 'L';
    return null;
  };
  // 1 = right drum, 0.6 = same family (e.g. another tom), 0 = wrong.
  E.voiceScore = function (voice, pad) {
    if (!voice || voice === pad) return 1;
    const g = (p) => (DV.PAD[p] ? DV.PAD[p].group : p);
    if (voice === 'crash1' && pad === 'crash2' && E.opts.freePad !== 'crash2') return 1;
    if (g(voice) === g(pad)) return 0.6;
    return 0;
  };

  function gapMuted(g) {
    const gp = GAPS[E.opts.gap];
    if (!gp || E.mode !== 'practice') return false;
    const bar = Math.floor(g / 4);
    return bar % (gp[0] + gp[1]) >= gp[0];
  }

  function loopBpm(n) {
    if (E.mode === 'calib') return 90;
    if (E.mode === 'practice' && E.opts.tempoMode === 'ramp') {
      const hi = E.bpm, lo = Math.max(30, Math.round(hi * 0.6));
      const R = Math.max(4, E.S.passLoops * 2), ph = n % (2 * R);
      const f = ph <= R ? ph / R : (2 * R - ph) / R;
      return Math.round(lo + (hi - lo) * f);
    }
    return E.bpm;
  }

  function graceSec(note, bd) {
    const slot = bd / (note.sub || 4);
    return note.orn === 'flam' ? Math.min(0.03, Math.max(0.015, slot * 0.3)) : Math.min(0.045, Math.max(0.02, slot * 0.22));
  }

  function setWindows(it, bd) {
    const D = E.mode === 'calib' ? { p: 20, g: 45, ok: 260 } : DIFF[E.opts.difficulty] || DIFF.normal;
    const n = it.note.kind === 'grace' ? it.note.parent : it.note;
    const gapMs = (n.gapB || 1) * bd * 1000;
    it.ok = Math.min(D.ok, 0.5 * gapMs);
    it.good = Math.min(D.g, 0.7 * it.ok);
    it.perfect = Math.min(D.p, 0.45 * it.ok);
  }

  function makeLoop() {
    const S = E.S, ex = E.ex;
    const n = S.nextN++, start = S.nextStart, g0 = S.globalBeat;
    const bpm = loopBpm(n), bd = 60 / bpm;
    const L = { n, start, bpm, bd, g0, beats: ex.beats, end: start + ex.beats * bd, srcs: [], items: [], extras: [], muted: [] };
    const o = E.opts;
    // Click
    for (let b = 0; b < ex.beats; b++) {
      const g = g0 + b, tb = start + b * bd;
      const mute = gapMuted(g);
      L.muted.push(mute);
      const cm = E.mode === 'calib' ? 'q' : o.click;
      const vol = E.mode === 'calib' ? Math.max(0.6, o.clickVol) : o.clickVol;
      if (mute || cm === 'off') continue;
      const bb = g % 4;
      if (cm === '24') { if (bb === 1 || bb === 3) snd.click(tb, 1, vol, L.srcs); continue; }
      snd.click(tb, bb === 0 ? 2 : 1, vol, L.srcs);
      const subs = { q: 1, 8: 2, t: 3, 16: 4 }[cm] || 1;
      for (let s = 1; s < subs; s++) snd.click(tb + (s * bd) / subs, 0, vol, L.srcs);
    }
    // Notes
    const mainT = new Map();
    for (const note of ex.notes) if (note.kind === 'main') mainT.set(note, start + note.t * bd);
    const guide = E.mode === 'listen' || (E.mode === 'practice' && o.guide);
    for (const note of ex.notes) {
      let t = start + note.t * bd;
      if (note.kind === 'grace') t -= note.gi * graceSec(note, bd);
      const mute = L.muted[Math.min(L.muted.length - 1, Math.floor(note.t + 1e-6))];
      if (guide && !mute) {
        const vel = note.kind === 'grace' ? 0.22 : note.accent ? 1 : 0.45;
        const voice = note.voice || (note.hand === 'K' ? 'kick' : 'snare');
        const pan = ex.kit ? 0 : note.hand === 'R' ? 0.35 : note.hand === 'L' ? -0.35 : 0;
        const vol = o.guideVol * (E.mode === 'practice' ? 0.7 : 1);
        if (note.buzz) for (let k = 0; k < 3; k++) snd.drum(voice, t + k * Math.min(0.03, bd / (note.sub || 4) / 3), vel * (1 - k * 0.25), pan, vol, L.srcs);
        else snd.drum(voice, t, vel, pan, vol, L.srcs);
      }
      const it = { note, t, loop: n, L, hit: null, res: null, closed: false };
      if (note.kind === 'grace') it.mainT = mainT.get(note.parent);
      setWindows(it, bd);
      L.items.push(it);
      if (E.mode !== 'listen') S.active.push(it);
    }
    // Link each double's second note, and each grace to its primary, within this loop.
    const byNote = new Map(L.items.map((it) => [it.note, it]));
    for (const it of L.items) {
      if (it.note.dblPrev) it.prevIt = byNote.get(it.note.dblPrev);
      if (it.note.parent) { it.mainIt = byNote.get(it.note.parent); (it.mainIt.graces = it.mainIt.graces || []).push(it); }
    }
    S.globalBeat += ex.beats;
    S.nextStart = L.end;
    S.loops.push(L);
    return L;
  }

  function fill() {
    const S = E.S, ac = snd.ac;
    if (!S || !ac || E.state === 'idle' || E.state === 'step') return;
    const ahead = ac.currentTime + 2.0;
    let guard = 0;
    while (S.nextStart < ahead && guard++ < 64) {
      if (E.mode === 'calib' && S.nextN >= S.calibLoops) break;
      makeLoop();
    }
  }

  // Drop loops that haven't started yet so new settings (tempo, click, gap...) apply straight away.
  function cutFuture() {
    const S = E.S, ac = snd.ac;
    if (!S || !ac || (E.state !== 'play' && E.state !== 'count')) return;
    const lim = ac.currentTime + 0.08;
    const cut = S.loops.filter((L) => L.start > lim).sort((a, b) => a.n - b.n);
    if (!cut.length) return;
    for (const L of cut) {
      snd.stopAll(L.srcs);
      for (const it of L.items) { const k = S.active.indexOf(it); if (k >= 0) S.active.splice(k, 1); }
    }
    S.loops = S.loops.filter((L) => !cut.includes(L));
    S.nextN = cut[0].n; S.nextStart = cut[0].start; S.globalBeat = cut[0].g0;
    fill();
  }
  E.refresh = cutFuture;

  E.setBpm = function (b, why) {
    b = Math.round(Math.max(30, Math.min(300, b)));
    if (b === E.bpm) return;
    E.bpm = b;
    cutFuture();
    E.emit('bpm', { bpm: b, why });
  };
  E.curBpm = function () {
    const S = E.S;
    if (!S || E.state === 'idle' || E.state === 'step') return E.bpm;
    const now = E.nowCtx();
    let L = null;
    for (const l of S.loops) if (l.start <= now + 1e-3) L = l;
    return L ? L.bpm : S.loops.length ? S.loops[0].bpm : E.bpm;
  };

  // mode: 'practice' | 'listen' | 'calib'
  E.start = function (mode, ex) {
    const ac = snd.ensure();
    if (!ac) { E.emit('error', 'Web Audio isn’t available in this browser.'); return false; }
    E.stop(true);
    E.mode = mode; E.ex = ex;
    const S = (E.S = {
      loops: [], active: [], hits: [], nextN: 0, nextStart: 0, globalBeat: 0, passIdx: 0,
      passLoops: Math.max(1, Math.round(8 / ex.beats)), passes: [], live: {}, streak: 0, best: 0,
      calibLoops: mode === 'calib' ? Math.ceil(24 / ex.beats) : 0, started: performance.now(), dbl: 0,
    });
    E.syncClock(true);
    const bd = 60 / loopBpm(0);
    const cb = mode === 'calib' ? 4 : Math.max(0, E.opts.countIn | 0) * 4;
    const t0 = ac.currentTime + 0.15 + cb * bd;
    S.count = { start: t0 - cb * bd, beats: cb, bd, srcs: [] };
    for (let i = 0; i < cb; i++) snd.click(t0 - (cb - i) * bd, i % 4 === 0 ? 2 : 1, Math.max(0.5, E.opts.clickVol), S.count.srcs);
    S.t0 = t0; S.nextStart = t0;
    E.state = cb ? 'count' : 'play';
    fill();
    clearInterval(timer);
    timer = setInterval(fill, 40);
    E.emit('state', E.state);
    return true;
  };

  E.stop = function (quiet) {
    clearInterval(timer);
    const S = E.S;
    const was = E.state;
    if (S) {
      for (const L of S.loops) snd.stopAll(L.srcs);
      if (S.count) snd.stopAll(S.count.srcs);
    }
    E.state = 'idle';
    if (was !== 'idle') {
      const secs = S ? (performance.now() - S.started) / 1000 : 0;
      if (!quiet) E.emit('stop', { mode: E.mode, secs, passes: S ? S.passes : [], step: S && S.step });
      E.emit('state', 'idle');
    }
  };

  // ---------- Step mode: the coach waits for each correct note ----------
  E.startStep = function (ex) {
    snd.ensure();
    E.stop(true);
    E.mode = 'step'; E.ex = ex;
    const seq = ex.notes.filter((n) => n.kind === 'main').sort((a, b) => a.t - b.t || (isHand(a) ? 1 : -1));
    E.S = { loops: [], active: [], hits: [], passes: [], started: performance.now(), step: { seq, i: 0, laps: 0, ok: 0, wrong: 0, lastOk: 0, lastNote: null, flash: null } };
    E.state = 'step';
    E.emit('state', 'step');
  };
  function stepHit(ev) {
    const st = E.S.step, ex = E.ex;
    const foot = ev.pad === 'kick' || ev.pad === 'hhpedal';
    if (!ex.kit && foot) return null;
    const now = ev.time;
    // The second note of a flam/drag on one pad shouldn't count as the next note.
    if (st.lastNote && st.lastNote.orn && now - st.lastOk < 80) return null;
    const want = st.seq[st.i];
    let ok = true, why = '';
    if (ex.kit) {
      if ((want.hand === 'K') !== foot || E.voiceScore(want.voice, ev.pad) < 1) { ok = false; why = 'Play the ' + (C.VOICES[want.voice] ? C.VOICES[want.voice].name : want.voice); }
    } else {
      const h = E.handOf(ev.pad);
      if (E.opts.handMode === 'two' && h !== want.hand) { ok = false; why = 'Use your ' + (want.hand === 'R' ? 'RIGHT' : 'LEFT') + ' hand'; }
    }
    if (ok) {
      st.ok++; st.lastOk = now; st.lastNote = want;
      st.i++;
      if (st.i >= st.seq.length) { st.i = 0; st.laps++; }
    } else st.wrong++;
    st.flash = { ok, why, at: performance.now(), note: want };
    E.emit('step', st.flash);
    return { ok };
  }

  // ---------- Grading ----------
  function grade(it) {
    const n = it.note, h = it.hit;
    if (n.kind === 'grace') { it.res = 'grace'; it.score = 0; return; }
    const a = Math.abs(h.d);
    it.res = a <= it.perfect ? 'perfect' : a <= it.good ? 'good' : h.d < 0 ? 'early' : 'late';
    it.handOk = h.hand && isHand(n) ? h.hand === n.hand : null;
    it.voiceOk = E.ex.kit ? E.voiceScore(n.voice, h.pad) >= 1 : null;
    const vs = E.ex.kit ? E.voiceScore(n.voice, h.pad) : 1;
    it.score = (SCORE[it.res] || 0) * (it.handOk === false ? 0.5 : 1) * (vs >= 1 ? 1 : vs > 0 ? 0.6 : 0.3);
  }

  function liveAdd(it) {
    const S = E.S;
    const p = Math.floor(it.loop / S.passLoops);
    const r = (S.live[p] = S.live[p] || { sum: 0, n: 0, ex: 0 });
    r.sum += it.score || 0; r.n++;
    const good = (it.res === 'perfect' || it.res === 'good') && it.handOk !== false && it.voiceOk !== false;
    S.streak = good ? S.streak + 1 : 0;
    S.best = Math.max(S.best, S.streak);
  }

  E.hit = function (ev) {
    if (E.state === 'idle') return null;
    if (E.state === 'step') return stepHit(ev);
    if (E.mode === 'listen') return null;
    const S = E.S, ex = E.ex;
    const foot = ev.pad === 'kick' || ev.pad === 'hhpedal';
    if (!ex.kit && foot) return null; // feet are free to keep time on rudiments
    const hand = E.handOf(ev.pad);
    const tp = ev.time - (E.mode === 'calib' ? 0 : E.opts.lat);
    let best = null, bc = Infinity;
    for (const it of S.active) {
      if (it.hit) continue;
      const n = it.note;
      if (ex.kit && (n.hand === 'K') !== foot) continue;
      const et = it.t * 1000 + E.perfOff;
      const d = tp - et;
      let cost;
      if (n.kind === 'grace') {
        const mt = it.mainT * 1000 + E.perfOff;
        if (tp < mt - 110 || tp > mt + 20) continue;
        cost = Math.abs(d) + 8;
      } else {
        if (Math.abs(d) > it.ok) continue;
        cost = Math.abs(d);
      }
      if (hand && isHand(n) && n.hand !== hand) cost += 70;
      if (ex.kit && !foot) cost += (1 - E.voiceScore(n.voice, ev.pad)) * 90;
      if (cost < bc) { bc = cost; best = it; }
    }
    if (best) {
      best.hit = { tp, d: tp - (best.t * 1000 + E.perfOff), raw: ev.raw, pad: ev.pad, hand };
      grade(best);
      S.hits.push({ tp, it: best, pad: ev.pad });
      if (best.note.kind === 'main') liveAdd(best);
      E.emit('result', best);
      return best;
    }
    // A buzz stroke bounces several times; and a pad can double-trigger. Neither is a wrong note.
    for (let i = S.hits.length - 1; i >= 0 && i >= S.hits.length - 6; i--) {
      const h = S.hits[i];
      if (!h.it) continue;
      if (h.it.note.buzz && tp - h.tp < Math.min(160, (h.it.L.bd * 1000) / (h.it.note.sub || 4))) return null;
      if (h.pad === ev.pad && tp - h.tp < 22 && !(h.it.note.orn || h.it.note.dbl)) { S.dbl++; return null; }
    }
    const L = S.loops.find((l) => tp >= l.start * 1000 + E.perfOff - 120 && tp < l.end * 1000 + E.perfOff);
    const x = { tp, pad: ev.pad, extra: true, hand };
    if (L) { L.extras.push(x); const p = Math.floor(L.n / S.passLoops); (S.live[p] = S.live[p] || { sum: 0, n: 0, ex: 0 }).ex++; }
    S.hits.push(x);
    S.streak = 0;
    E.emit('extra', x);
    return null;
  };

  // Call every frame: closes timing windows (misses), completes passes, finishes calibration.
  E.update = function () {
    if (E.state === 'idle' || E.state === 'step') return;
    const S = E.S, ac = snd.ac;
    E.syncClock();
    if (E.state === 'count' && E.nowCtx() >= S.t0 - 0.03) { E.state = 'play'; E.emit('state', 'play'); }
    const now = performance.now() - (E.mode === 'calib' ? 0 : E.opts.lat);
    for (let i = 0; i < S.active.length; i++) {
      const it = S.active[i];
      const closeAt = (it.note.kind === 'grace' ? it.mainT * 1000 + 25 : it.t * 1000 + it.ok + 5) + E.perfOff;
      if (now > closeAt) {
        it.closed = true;
        if (!it.hit) {
          it.res = it.note.kind === 'grace' ? 'gmiss' : 'miss'; it.score = 0;
          if (it.note.kind === 'main') liveAdd(it);
          E.emit('result', it);
        }
        S.active.splice(i--, 1);
      }
    }
    if (E.mode === 'practice') checkPasses();
    if (E.mode === 'calib' && S.nextN >= S.calibLoops && !S.active.length && ac.currentTime > S.nextStart + 0.3) finishCalib();
    // Forget loops that are long gone.
    const old = E.nowCtx() - 12;
    while (S.loops.length > 4 && S.loops[0].end < old && S.loops[0].n < S.passIdx * S.passLoops) S.loops.shift();
    if (S.hits.length > 400) S.hits.splice(0, S.hits.length - 300);
  };

  function checkPasses() {
    const S = E.S, PL = S.passLoops;
    for (let guard = 0; guard < 4; guard++) {
      const p = S.passIdx, lastN = (p + 1) * PL - 1;
      const loops = S.loops.filter((L) => L.n >= p * PL && L.n <= lastN);
      if (!loops.some((L) => L.n === lastN)) return;
      const items = [].concat(...loops.map((L) => L.items));
      if (items.some((it) => !it.closed)) return;
      const extras = [].concat(...loops.map((L) => L.extras));
      const st = C.analyse(items, extras, E.ex);
      st.pass = p + 1;
      st.bpm = loops[loops.length - 1].bpm;
      st.bpmLo = Math.min(...loops.map((L) => L.bpm));
      st.gap = loops.some((L) => L.muted.some(Boolean));
      st.dblTrig = S.dbl; S.dbl = 0;
      S.passIdx++;
      S.passes.push(st);
      // Speed ladder
      if (E.opts.tempoMode === 'ladder' && st.n) {
        const missRate = st.counts.miss / st.n;
        if (st.acc >= E.opts.ladderPass && missRate <= 0.08) { st.ladder = +E.opts.ladderStep; E.setBpm(E.bpm + E.opts.ladderStep, 'ladder-up'); }
        else if (st.acc < 70) { st.ladder = -E.opts.ladderStep; E.setBpm(E.bpm - E.opts.ladderStep, 'ladder-down'); }
      }
      E.emit('pass', st);
    }
  }

  function finishCalib() {
    const S = E.S;
    const items = [].concat(...S.loops.map((L) => L.items)).filter((it) => it.loop * E.ex.beats >= 4 && it.hit);
    const offs = items.map((it) => it.hit.d);
    const m = median(offs);
    const spread = median(offs.map((x) => Math.abs(x - m)));
    E.stop(true);
    E.emit('calib', { ok: offs.length >= 8, lat: Math.round(m), spread: Math.round(spread), n: offs.length });
  }

  // Live numbers for the HUD.
  E.live = function () {
    const S = E.S;
    if (!S || !S.live) return null;
    const keys = Object.keys(S.live).map(Number).sort((a, b) => b - a);
    const k = keys.find((p) => S.live[p].n > 0);
    const r = k != null ? S.live[k] : null;
    return { acc: r && r.n ? (100 * r.sum) / (r.n + 0.5 * r.ex) : null, n: r ? r.n : 0, streak: S.streak, best: S.best, pass: (k != null ? k : 0) + 1 };
  };

  // ===================================================================== Analysis
  C.analyse = function (items, extras, ex) {
    const mains = items.filter((it) => it.note.kind === 'main');
    const graces = items.filter((it) => it.note.kind === 'grace');
    const hit = mains.filter((it) => it.hit);
    const counts = { perfect: 0, good: 0, early: 0, late: 0, miss: 0 };
    let sum = 0;
    for (const it of mains) { counts[it.res] = (counts[it.res] || 0) + 1; sum += it.score || 0; }
    const st = { n: mains.length, hits: hit.length, counts, extras: extras.length };
    st.acc = mains.length ? Math.min(100, (100 * sum) / (mains.length + 0.5 * extras.length)) : 0;
    const timed = hit.filter((it) => !it.note.buzz);
    const offs = timed.map((it) => it.hit.d);
    st.mean = avg(offs); st.sd = std(offs); st.timed = timed.length;
    st.wrongHand = hit.filter((it) => it.handOk === false).length;
    st.wrongVoice = hit.filter((it) => it.voiceOk === false).length;
    st.handChecked = hit.some((it) => it.handOk !== null);

    // Per hand (by the sticking's hand)
    st.byHand = {};
    for (const h of ['R', 'L']) {
      const a = timed.filter((it) => it.note.hand === h && (it.handOk !== false));
      st.byHand[h] = { n: a.length, off: avg(a.map((x) => x.hit.d)), vel: avg(a.filter((x) => !x.note.accent).map((x) => x.hit.raw)), nv: a.filter((x) => !x.note.accent).length };
    }

    // Dynamics
    const hh = hit.filter((it) => isHand(it.note));
    const accV = hh.filter((it) => it.note.accent).map((it) => it.hit.raw);
    const tapIt = hh.filter((it) => !it.note.accent && !it.note.buzz);
    const tapV = tapIt.map((it) => it.hit.raw);
    if (tapV.length >= 3) {
      st.dyn = { tap: avg(tapV), tapSd: std(tapV) };
      if (ex.hasAccents && accV.length >= 2) { st.dyn.acc = avg(accV); st.dyn.sep = st.dyn.acc - st.dyn.tap; }
      // Taps right after an accent on the same hand (should be Down strokes) and taps before an accent (Up strokes).
      const after = tapIt.filter((it) => it.note.afterAccent).map((it) => it.hit.raw);
      const up = tapIt.filter((it) => it.note.stroke === 'U').map((it) => it.hit.raw);
      const plain = tapIt.filter((it) => !it.note.afterAccent && it.note.stroke !== 'U').map((it) => it.hit.raw);
      if (after.length >= 2 && plain.length >= 2) st.dyn.downLeak = avg(after) - avg(plain);
      if (up.length >= 2 && plain.length >= 2) st.dyn.upLoud = avg(up) - avg(plain);
    }

    // Flams: spacing between grace and primary
    const fl = mains.filter((it) => it.note.orn === 'flam' && it.hit);
    if (fl.length) {
      const sp = [], loud = [];
      let missingG = 0;
      for (const it of fl) {
        const g = (it.graces || [])[0];
        if (!g || !g.hit) { missingG++; continue; }
        sp.push(it.hit.tp - g.hit.tp);
        loud.push(g.hit.raw >= it.hit.raw - 4);
      }
      st.flam = { n: fl.length, measured: sp.length, missing: missingG, mean: avg(sp), flat: sp.filter((x) => x < 10).length, open: sp.filter((x) => x > 60).length, loud: loud.filter(Boolean).length };
    }
    // Drags
    const dr = graces.filter((it) => it.note.orn === 'drag');
    if (dr.length) {
      const got = dr.filter((it) => it.hit);
      const loud = got.filter((it) => it.mainIt && it.mainIt.hit && it.hit.raw >= it.mainIt.hit.raw - 4).length;
      st.drag = { n: dr.length, caught: got.length, loud };
    }
    // Doubles: second stroke strength and spacing
    const ds = hit.filter((it) => it.note.dbl >= 2 && it.prevIt && it.prevIt.hit);
    if (ds.length >= 2) {
      const ratio = ds.map((it) => it.hit.raw / Math.max(1, it.prevIt.hit.raw));
      const crushed = ds.filter((it) => {
        const want = (it.t - it.prevIt.t) * 1000;
        return it.hit.tp - it.prevIt.hit.tp < want * 0.6;
      }).length;
      st.dbl = { n: ds.length, ratio: avg(ratio), weak: ratio.filter((r) => r < 0.8).length, crushed };
    }
    st.graceCaught = graces.length ? graces.filter((g) => g.hit).length / graces.length : null;
    return st;
  };

  // Turn a pass's numbers into coaching. Returns [{ kind: 'fix' | 'good' | 'info', text }].
  C.tips = function (st, ex, o) {
    const out = [];
    const fix = (text, w) => out.push({ kind: 'fix', text, w });
    const ms = (x) => Math.round(Math.abs(x)) + ' ms';
    if (!st.hits) return [{ kind: 'fix', text: 'No hits came in. Check that the MIDI dot (top right) is green, then play along with the click.' }];
    const missRate = st.counts.miss / Math.max(1, st.n);
    if (missRate > 0.3) fix(`You missed ${Math.round(missRate * 100)}% of the notes. Drop the tempo by 10–15 BPM, or learn the sticking in Step mode first.`, 10);
    if (st.wrongHand >= 2) fix(`${st.wrongHand} notes were played with the wrong hand. Follow the R / L letters: the coloured lanes show which hand plays next.`, 9);
    if (st.wrongVoice >= 2) fix(`${st.wrongVoice} notes landed on the wrong drum. Watch which lane each note is in, or slow down until the moves are automatic.`, 9);
    if (st.timed >= 6 && st.mean < -9) fix(`You’re rushing: on average ${ms(st.mean)} ahead of the click. Relax, breathe, and let the click come to you. Feel the space between the notes.`, 8);
    if (st.timed >= 6 && st.mean > 9) fix(`You’re dragging: on average ${ms(st.mean)} behind the click. Lift the sticks a little earlier and stay on top of the beat.`, 8);
    if (st.timed >= 6 && st.sd > 20) fix(`Your timing is uneven (±${ms(st.sd)}). Count the subdivisions out loud, or switch the click to 16ths or triplets to hear the grid.`, 7);
    const R = st.byHand.R, L = st.byHand.L;
    if (R.n >= 3 && L.n >= 3 && Math.abs(R.off - L.off) > 12) {
      const late = R.off > L.off ? 'right' : 'left', other = late === 'right' ? 'left' : 'right';
      fix(`Your ${late} hand is about ${ms(R.off - L.off)} later than your ${other}. Practise the ${late} hand alone to the click, then put the hands back together.`, 6);
    }
    if (R.nv >= 3 && L.nv >= 3 && Math.abs(R.vel - L.vel) > 12) {
      const weak = R.vel < L.vel ? 'right' : 'left';
      fix(`Your ${weak}-hand taps are quieter (${Math.round(Math.min(R.vel, L.vel))} vs ${Math.round(Math.max(R.vel, L.vel))}). Match the stick heights: watch both sticks in a mirror.`, 5);
    }
    const d = st.dyn;
    if (d && d.sep != null && d.sep < 18) fix(`Accents don’t stand out enough (only +${Math.round(Math.max(0, d.sep))} velocity over the taps). Lift accents to about 12″ and keep taps at 2–3″.`, 6);
    if (d && d.downLeak > 12) fix('The notes after your accents are too loud. Use a Down stroke: hit the accent, then stop the stick low, close to the pad.', 5);
    if (d && d.upLoud > 12) fix('The taps before your accents are too loud. That’s the Up stroke: play the tap softly, then lift the stick after the hit.', 5);
    if (d && d.tapSd > 14) fix(`Your taps vary in volume (±${Math.round(d.tapSd)}). Keep every unaccented note at the same low height.`, 4);
    if (st.flam) {
      const f = st.flam;
      if (f.measured >= 2 && f.flat / f.measured > 0.3) fix('Flat flams: both sticks are landing together. Start the grace stick lower (1–2″) and the primary high, and drop both at once.', 6);
      if (f.measured >= 2 && f.open / f.measured > 0.3) fix(`Open flams (about ${ms(f.mean)} apart). Bring the grace note closer: both hands move together, just from different heights.`, 6);
      if (f.measured >= 2 && f.loud / f.measured > 0.3) fix('Grace notes are as loud as the primaries. Keep the grace stick very low so it’s just a whisper.', 5);
      if (f.missing / f.n > 0.6 && (!o || o.handMode !== 'two')) out.push({ kind: 'info', text: 'Few grace notes registered. On one pad the module may merge a tight flam. Try two pads (Setup → Hands) to measure flams properly.', w: 2 });
    }
    if (st.dbl) {
      if (st.dbl.weak / st.dbl.n > 0.3) fix(`The second note of your doubles is weaker (${Math.round(st.dbl.ratio * 100)}% of the first). Let the fingers pull the second stroke, and try accenting it as a drill (RR> LL>).`, 6);
      if (st.dbl.crushed / st.dbl.n > 0.3) fix('Your doubles are crushed together. Space them evenly on the grid: two clear notes, not a flam.', 5);
    }
    if (st.drag && st.drag.caught >= 2 && st.drag.loud / st.drag.caught > 0.4) fix('Drag grace notes are too loud. They’re one soft, low bounce right before the main note.', 4);
    if (st.dblTrig >= 3) out.push({ kind: 'info', text: 'Some hits double-triggered on the pad (two notes from one stroke). If this keeps happening, raise the pad’s retrigger cancel or mask time on the TD-17.', w: 1 });
    out.sort((a, b) => b.w - a.w);
    const res = out.slice(0, 3);
    if (!res.some((t) => t.kind === 'fix')) {
      if (st.acc >= 95) res.unshift({ kind: 'good', text: 'Clean pass! Try +4 BPM, lead with the other hand, or turn on the gap click to test your inner clock.' });
      else if (st.acc >= 85) res.unshift({ kind: 'good', text: 'Solid. Keep playing until three passes in a row are 90%+, then speed up.' });
      else res.unshift({ kind: 'good', text: 'Keep going: stay relaxed and focus on even spacing.' });
    }
    if (st.timed >= 6 && st.sd < 12 && Math.abs(st.mean) < 6 && res.length < 4) res.push({ kind: 'good', text: `Tight timing: ±${Math.round(st.sd)} ms.` });
    return res;
  };
})(window.DV);
