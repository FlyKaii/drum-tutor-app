// Audio engine: song stems (pitch-preserving speed), synthesized chart drums, metronome,
// count-in, A-B looping. Chart time = media time - sync offset.
import { LANES, upper } from './chart.js';

const LOOKAHEAD = 0.18;  // s of audio scheduled ahead
const TICK_MS = 15;

export class Engine extends EventTarget {
  constructor() {
    super();
    this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    this.master = this.ctx.createGain();
    this.master.connect(this.ctx.destination);
    this.synthBus = this.ctx.createGain(); this.synthBus.connect(this.master);
    this.clickBus = this.ctx.createGain(); this.clickBus.connect(this.master);
    this.synthBus.gain.value = 0.8;
    this.clickBus.gain.value = 0.7;
    this.noise = this._makeNoise();

    this.media = {};           // kind -> HTMLAudioElement
    this.source = 'none';      // 'mix' | 'drums' | 'backing' | 'none'
    this.musicVolume = 1;
    this.rate = 1;
    this.playing = false;
    this.counting = false;
    this.offset = 0;           // s, positive = visuals later than audio
    this.vPos = 0; this.vStart = 0;  // virtual clock (no media)
    this._lastMt = -1; this._lastPerf = 0;

    this.chart = null;
    this.synthOn = false;
    this.synthMuted = new Set();
    this.metronome = false;
    this.metroSubdiv = 1;
    this.countInBars = 0;       // 0 = off
    this.countInEveryLoop = false;
    this.loop = { on: false, a: 0, b: 0 };
    this._sched = [];           // scheduled nodes
    this._schedUntil = 0;       // chart time scheduled up to

    setInterval(() => this._tick(), TICK_MS);
  }

  // ------------------------------------------------------------------ loading
  load(chart, audio = {}) {
    this.pause();
    for (const el of Object.values(this.media)) { el.pause(); el.removeAttribute('src'); el.load(); }
    this.media = {};
    this.chart = chart;
    for (const [k, url] of Object.entries(audio)) {
      if (!url) continue;
      const el = new Audio();
      el.preload = 'auto';
      el.src = url;
      el.preservesPitch = true; el.mozPreservesPitch = true; el.webkitPreservesPitch = true;
      el.volume = this.musicVolume;
      el.addEventListener('ended', () => { if (this.media[this.source] === el) this.pause(); });
      this.media[k] = el;
    }
    this.source = this.media.mix ? 'mix' : 'none';
    this.synthOn = this.source === 'none';
    this.vPos = 0;
    this.seek(0);
  }

  get el() { return this.source !== 'none' ? this.media[this.source] : null; }
  get duration() { return this.chart ? this.chart.duration : 0; }

  // ------------------------------------------------------------------ clock
  get time() {
    if (this.counting) return this._countFrom;
    const el = this.el;
    if (!el) {
      return this.playing ? this.vPos + (this.ctx.currentTime - this.vStart) * this.rate : this.vPos;
    }
    const mt = el.currentTime;
    if (!this.playing) return mt - this.offset;
    // smooth coarse currentTime updates by extrapolating between them
    const now = performance.now();
    if (mt !== this._lastMt) { this._lastMt = mt; this._lastPerf = now; }
    const ext = (now - this._lastPerf) / 1000 * this.rate;
    return mt + Math.min(ext, 0.25) - this.offset;
  }

  _setClock(t) {
    t = Math.max(0, Math.min(t, this.duration));
    this.vPos = t; this.vStart = this.ctx.currentTime;
    const el = this.el;
    if (el) { el.currentTime = Math.max(0, t + this.offset); this._lastMt = -1; }
  }

  // ------------------------------------------------------------------ transport
  async play({ countIn = true } = {}) {
    if (this.playing || this.counting) return;
    if (this.ctx.state !== 'running') await this.ctx.resume();
    const t0 = this.time >= this.duration - 0.05 ? 0 : this.time;
    if (countIn && this.countInBars > 0 && this.chart) {
      this._startCountIn(t0);
      return;
    }
    this._startNow(t0);
  }

  _startNow(t) {
    this._setClock(t);
    this.playing = true;
    this.vStart = this.ctx.currentTime;
    const el = this.el;
    if (el) { el.playbackRate = this.rate; el.play().catch(e => console.warn(e)); }
    this._resetSchedule();
    this._emit('state');
  }

  _startCountIn(t) {
    this.counting = true;
    this._countFrom = t;
    const bd = this.chart.beatDurAt(t) / this.rate;
    const n = this.countInBars * this.chart.bpb;
    const start = this.ctx.currentTime + 0.06;
    for (let k = 0; k < n; k++) this._click(start + k * bd, k % this.chart.bpb === 0 ? 2 : 1);
    this._countTimers = [];
    for (let k = 0; k < n; k++) {
      this._countTimers.push(setTimeout(() => this._emit('count', { beat: n - k }), (0.06 + k * bd) * 1000));
    }
    this._countTimers.push(setTimeout(() => {
      this.counting = false;
      this._startNow(t);
      this._emit('count', { beat: 0 });
    }, (0.06 + n * bd) * 1000 - 15));
    this._emit('state');
  }

  pause() {
    if (this.counting) {
      this._countTimers.forEach(clearTimeout);
      this.counting = false;
      this._cancelScheduled(true);
      this._emit('count', { beat: 0 });
    }
    if (!this.playing) { this._emit('state'); return; }
    const t = this.time;
    this.playing = false;
    const el = this.el;
    if (el) el.pause();
    this.vPos = t;
    this._cancelScheduled(true);
    this._emit('state');
  }

  toggle() { (this.playing || this.counting) ? this.pause() : this.play(); }

  seek(t, { keepPlaying = true } = {}) {
    if (this.counting) this.pause();
    t = Math.max(0, Math.min(t, this.duration));
    this._setClock(t);
    this._cancelScheduled(false);
    this._schedUntil = t;
    this._emit('seek', { t });
    if (!keepPlaying && this.playing) this.pause();
  }

  setRate(r) {
    const t = this.time;
    this.rate = Math.max(0.25, Math.min(2, r));
    for (const el of Object.values(this.media)) el.playbackRate = this.rate;
    this.vPos = t; this.vStart = this.ctx.currentTime;
    this._cancelScheduled(false);
    this._schedUntil = t;
    this._emit('rate', { rate: this.rate });
  }

  setSource(kind) {
    if (kind !== 'none' && !this.media[kind]) return;
    const t = this.time, wasPlaying = this.playing;
    const old = this.el;
    if (old) old.pause();
    this.source = kind;
    this._setClock(t);
    const el = this.el;
    if (el) { el.playbackRate = this.rate; el.volume = this.musicVolume; if (wasPlaying) el.play(); }
    this.vStart = this.ctx.currentTime;
    this._emit('source', { kind });
  }

  setMusicVolume(v) { this.musicVolume = v; for (const el of Object.values(this.media)) el.volume = v; }
  setSynthVolume(v) { this.synthBus.gain.value = v; }
  setClickVolume(v) { this.clickBus.gain.value = v; }
  setOffset(ms) { const t = this.time; this.offset = ms / 1000; if (!this.playing) this._setClock(t); }

  setLoop(a, b, on = true) {
    if (b < a) [a, b] = [b, a];
    this.loop = { on: on && b - a > 0.05, a, b };
    this._emit('loop-change', this.loop);
  }

  // ------------------------------------------------------------------ scheduler
  _resetSchedule() { this._cancelScheduled(false); this._schedUntil = this.time; }

  _cancelScheduled(all) {
    const now = this.ctx.currentTime;
    for (const n of this._sched) {
      if (all || n.when > now + 0.005) { try { n.node.stop(); } catch (_) { /* not started */ } }
    }
    this._sched = this._sched.filter(n => !all && n.when <= now + 0.005 && n.end > now);
  }

  _tick() {
    if (!this.chart) return;
    const now = this.ctx.currentTime;
    this._sched = this._sched.filter(n => n.end > now);
    if (!this.playing) return;
    let t = this.time;

    if (this.loop.on && t >= this.loop.b && t < this.loop.b + 0.5) {
      this._emit('looped');
      if (this.countInEveryLoop && this.countInBars > 0) {
        this.pause();
        this._setClock(this.loop.a);
        this.play();
        return;
      }
      this.seek(this.loop.a);
      t = this.loop.a;
    } else if (t >= this.duration) {
      this.pause();
      this._emit('ended');
      return;
    }

    let horizon = t + LOOKAHEAD * this.rate;
    if (this.loop.on) horizon = Math.min(horizon, this.loop.b - 1e-4);
    if (horizon <= this._schedUntil) return;
    const from = this._schedUntil;
    const toCtx = ct => now + (ct - t) / this.rate;

    if (this.synthOn) {
      const notes = this.chart.notes;
      for (let i = upper(notes, from, 't'); i < notes.length && notes[i].t <= horizon; i++) {
        const n = notes[i];
        if (this.synthMuted.has(n.i)) continue;
        const when = toCtx(n.t);
        if (when >= now - 0.01) this.hit(n.i, Math.max(now, when), n.v ?? 0.8, n.o);
      }
    }
    if (this.metronome) {
      const beats = this.chart.beats, sub = this.metroSubdiv;
      for (let i = Math.max(0, upper(beats, from) - 1); i < beats.length - 1 && beats[i] <= horizon; i++) {
        const L = beats[i + 1] - beats[i];
        for (let s = 0; s < sub; s++) {
          const bt = beats[i] + L * s / sub;
          if (bt <= from || bt > horizon) continue;
          const isDown = s === 0 && this.chart.downbeats.some(d => Math.abs(d - bt) < 0.01);
          const when = toCtx(bt);
          if (when >= now - 0.01) this._click(Math.max(now, when), s === 0 ? (isDown ? 2 : 1) : 0);
        }
      }
    }
    this._schedUntil = horizon;
  }

  _keep(node, when, dur) { this._sched.push({ node, when, end: when + dur }); }

  // ------------------------------------------------------------------ sounds
  _makeNoise() {
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  _click(when, level) {
    const c = this.ctx;
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.value = level === 2 ? 1760 : level === 1 ? 1175 : 880;
    const peak = level === 0 ? 0.25 : 0.6;
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(peak, when + 0.002);
    g.gain.exponentialRampToValueAtTime(0.001, when + 0.05);
    o.connect(g).connect(this.clickBus);
    o.start(when); o.stop(when + 0.06);
    this._keep(o, when, 0.06);
  }

  _noiseHit(when, { type = 'highpass', freq = 7000, q = 0.7, decay = 0.05, gain = 0.5, freq2 }) {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, when);
    g.gain.exponentialRampToValueAtTime(0.001, when + decay);
    let last = f;
    if (freq2) {
      const f2 = c.createBiquadFilter(); f2.type = 'peaking'; f2.frequency.value = freq2; f2.gain.value = 8; f.connect(f2); last = f2;
    }
    src.connect(f); last.connect(g).connect(this.synthBus);
    src.start(when, Math.random() * 1.5); src.stop(when + decay + 0.02);
    this._keep(src, when, decay);
  }

  _tone(when, f0, f1, decay, gain, type = 'sine', sweep = 0.05) {
    const c = this.ctx;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, when);
    o.frequency.exponentialRampToValueAtTime(f1, when + sweep);
    g.gain.setValueAtTime(gain, when);
    g.gain.exponentialRampToValueAtTime(0.001, when + decay);
    o.connect(g).connect(this.synthBus);
    o.start(when); o.stop(when + decay + 0.02);
    this._keep(o, when, decay);
  }

  // public so MIDI/keyboard can trigger sounds too
  hit(inst, when = this.ctx.currentTime, vel = 0.8, open = false) {
    const v = 0.25 + 0.75 * vel;
    switch (inst) {
      case 'kick': this._tone(when, 150, 45, 0.35, 1.0 * v, 'sine', 0.06); this._noiseHit(when, { type: 'lowpass', freq: 2500, decay: 0.012, gain: 0.25 * v }); break;
      case 'snare': this._tone(when, 240, 180, 0.12, 0.35 * v, 'triangle'); this._noiseHit(when, { type: 'bandpass', freq: 3500, q: 0.6, decay: 0.18, gain: 0.7 * v }); break;
      case 'hihat': this._noiseHit(when, { freq: 7500, decay: open ? 0.35 : 0.045, gain: 0.32 * v, freq2: 10000 }); break;
      case 'ride': this._noiseHit(when, { type: 'bandpass', freq: 5200, q: 1.2, decay: 0.6, gain: 0.25 * v }); this._tone(when, 3200, 3100, 0.5, 0.04 * v, 'square'); break;
      case 'crash': this._noiseHit(when, { freq: 4500, decay: 1.4, gain: 0.45 * v }); break;
      case 'tom1': this._tone(when, 260, 200, 0.35, 0.75 * v); break;
      case 'tom2': this._tone(when, 190, 145, 0.4, 0.8 * v); break;
      case 'floor': this._tone(when, 130, 95, 0.5, 0.9 * v); break;
    }
  }

  _emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
}

export { LANES };
