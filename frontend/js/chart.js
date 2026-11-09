// Chart model: notes, beat grid, bars, sections, per-hand event lists.

export const INSTS = {
  crash: { name: 'Crash', short: 'CR', color: '#ff8a3d', cym: true },
  hihat: { name: 'Hi-hat', short: 'HH', color: '#f5c542', cym: true },
  ride:  { name: 'Ride', short: 'RD', color: '#c69bff', cym: true },
  tom1:  { name: 'High tom', short: 'T1', color: '#3ddc84' },
  tom2:  { name: 'Mid tom', short: 'T2', color: '#22c3b5' },
  snare: { name: 'Snare', short: 'SN', color: '#4c8dff' },
  floor: { name: 'Floor tom', short: 'FT', color: '#9b5de5' },
  kick:  { name: 'Kick', short: 'BD', color: '#ff4d5e' },
};
export const LANES = ['crash', 'hihat', 'ride', 'tom1', 'tom2', 'snare', 'floor', 'kick'];
export const SECTION_COLORS = ['#ff8a3d', '#4c8dff', '#3ddc84', '#f5c542', '#c69bff', '#22c3b5', '#ff4d5e', '#e86fd8'];

// index of first element > t
export function upper(arr, t, key) {
  let lo = 0, hi = arr.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if ((key ? arr[m][key] : arr[m]) <= t) lo = m + 1; else hi = m;
  }
  return lo;
}

export class Chart {
  constructor(data) {
    this.data = data;
    this.rebuild();
  }

  rebuild() {
    const d = this.data;
    d.notes.sort((a, b) => a.t - b.t || LANES.indexOf(a.i) - LANES.indexOf(b.i));
    this.notes = d.notes;
    this.duration = d.duration;
    this.beats = d.beats;
    this.downbeats = d.downbeats;
    this.bpb = d.beats_per_bar || 4;

    this.byInst = {};
    for (const k of LANES) this.byInst[k] = [];
    this.hands = { L: [], R: [] };
    this.feet = { RF: [], LF: [] };
    for (const n of this.notes) {
      (this.byInst[n.i] ||= []).push(n.t);
      if (n.h === 'L' || n.h === 'R') this.hands[n.h].push(n);
      else if (n.i === 'kick') this.feet.RF.push(n);
      if (n.i === 'hihat' && n.o) this.feet.LF.push(n);
    }

    // bars
    const db = this.downbeats;
    this.bars = [];
    const barLen = db.length > 1 ? db[1] - db[0] : 2;
    if (db.length && db[0] > barLen * 0.5) this.bars.push({ n: 0, start: 0, end: db[0] });
    for (let i = 0; i < db.length; i++) {
      this.bars.push({ n: i + 1, start: db[i], end: i + 1 < db.length ? db[i + 1] : this.duration });
    }
    if (!this.bars.length) this.bars.push({ n: 1, start: 0, end: this.duration });
    this.barStarts = this.bars.map(b => b.start);

    this.sections = (d.sections || []).slice().sort((a, b) => a.start - b.start);
    const labelColor = {};
    let ci = 0;
    for (const s of this.sections) {
      const key = s.label || s.name;
      if (!(key in labelColor)) labelColor[key] = SECTION_COLORS[ci++ % SECTION_COLORS.length];
      s.color = labelColor[key];
      s.barFrom = this.barAt(s.start + 0.01).n;
      s.barTo = this.barAt(Math.max(s.start, s.end - 0.05)).n;
    }
    this.fills = (d.fills || []).slice().sort((a, b) => a.start - b.start);
  }

  barIndexAt(t) { return Math.max(0, upper(this.barStarts, t) - 1); }
  barAt(t) { return this.bars[this.barIndexAt(t)]; }

  beatIndexAt(t) { return Math.max(0, upper(this.beats, t) - 1); }
  beatDurAt(t) {
    const i = Math.min(this.beatIndexAt(t), this.beats.length - 2);
    return i >= 0 ? this.beats[i + 1] - this.beats[i] : 0.5;
  }
  bpmAt(t) { return 60 / this.beatDurAt(t); }

  position(t) {
    const bar = this.barAt(t);
    const bStart = upper(this.beats, bar.start - 0.02);
    const bi = this.beatIndexAt(t);
    let beat = bi - bStart + 1;
    if (beat < 1) beat = 1;
    return { bar: bar.n, beat };
  }

  sectionAt(t) {
    const i = upper(this.sections, t, 'start') - 1;
    return i >= 0 ? this.sections[i] : null;
  }
  sectionIndexAt(t) { return upper(this.sections, t, 'start') - 1; }

  // snap to subdivision of the beat grid (div=4 -> 16ths, 3 -> triplets)
  snap(t, div = 4) {
    const b = this.beats;
    if (b.length < 2) return t;
    let i = Math.min(Math.max(0, upper(b, t) - 1), b.length - 2);
    const L = b[i + 1] - b[i];
    return b[i] + Math.round((t - b[i]) / L * div) / div * L;
  }

  lastHit(inst, t) {
    const arr = this.byInst[inst];
    if (!arr || !arr.length) return -1e9;
    const i = upper(arr, t) - 1;
    return i >= 0 ? arr[i] : -1e9;
  }

  defaultHand(inst, t) {
    if (inst === 'kick') return 'RF';
    if (INSTS[inst].cym) return 'R';
    if (inst === 'snare') {
      const near = ['hihat', 'ride'].some(c => this.byInst[c].some(x => Math.abs(x - t) < 0.6));
      return near ? 'L' : 'R';
    }
    return 'R';
  }

  toJSON() {
    const sections = this.sections.map(({ name, label, start, end }) => ({ name, label, start, end }));
    return { ...this.data, sections, notes: this.notes.map(({ t, i, v, h, o, rt }) => ({ t, i, v, h, ...(o ? { o } : {}), ...(rt != null ? { rt } : {}) })) };
  }
}

// --------------------------------------------------------------------------- demo song
// A made-up rock tune so the app is usable without the backend.
export function makeDemo() {
  const bpm = 100, B = 60 / bpm, bpb = 4, lead = 0.6;
  const notes = [];
  const sections = [];
  let bar = 0;
  const at = (b, beat) => lead + (b * bpb + beat) * B;
  const add = (b, beat, i, h, v = 0.85, o) => notes.push({ t: +at(b, beat).toFixed(4), i, h, v, ...(o ? { o: 1 } : {}) });

  // clear hand notes from a beat position to the end of the bar (kick stays)
  const clearFrom = (b, beat) => {
    for (let i = notes.length - 1; i >= 0; i--) {
      if (notes[i].t >= at(b, beat) - 1e-6 && notes[i].t < at(b + 1, 0) - 1e-6 && notes[i].i !== 'kick') notes.splice(i, 1);
    }
  };
  const rock = (b, cym = 'hihat', ghosts = false, crash1 = false) => {
    for (let e = 0; e < 8; e++) {
      if (e === 0 && crash1) add(b, 0, 'crash', 'R', 1);
      else add(b, e / 2, cym, 'R', e % 2 ? 0.6 : 0.85, cym === 'hihat' && e === 7 && ghosts);
    }
    add(b, 0, 'kick', 'RF'); add(b, 2, 'kick', 'RF'); add(b, 2.5, 'kick', 'RF', 0.7);
    add(b, 1, 'snare', 'L', 1); add(b, 3, 'snare', 'L', 1);
    if (ghosts) { add(b, 1.75, 'snare', 'L', 0.25); add(b, 3.75, 'snare', 'L', 0.25); }
  };
  const chorus = (b, k) => {
    for (let e = 0; e < 8; e++) {
      if (e === 0 && k % 4 === 0) add(b, 0, 'crash', 'R', 1);
      else add(b, e / 2, 'ride', 'R', e % 2 ? 0.6 : 0.9);
    }
    add(b, 0, 'kick', 'RF'); add(b, 1.5, 'kick', 'RF', 0.7); add(b, 2, 'kick', 'RF');
    add(b, 1, 'snare', 'L', 1); add(b, 3, 'snare', 'L', 1);
  };
  const fills = [];
  const fill = (b, from, seq, div = 4) => {
    clearFrom(b, from);
    seq.forEach((inst, k) => add(b, from + k / div, inst, k % 2 ? 'L' : 'R', 0.8 + 0.2 * (k / seq.length)));
    fills.push({ start: +at(b, from).toFixed(3), end: +at(b + 1, 0).toFixed(3), bar: b + 1 });
  };
  const section = (name, label, bars, fn) => {
    sections.push({ name, label, start: bar === 0 ? 0 : at(bar, 0), end: at(bar + bars, 0) });
    for (let k = 0; k < bars; k++) fn(bar + k, k, bars);
    bar += bars;
  };

  section('Intro', 'A', 4, (b, k) => {
    for (let e = 0; e < 8; e++) add(b, e / 2, 'hihat', 'R', e % 2 ? 0.5 : 0.75);
    add(b, 0, 'kick', 'RF'); add(b, 2, 'kick', 'RF');
    if (k === 3) fill(b, 2, ['snare', 'snare', 'snare', 'snare', 'tom1', 'tom1', 'floor', 'floor']);
  });
  section('Verse 1', 'B', 8, (b, k) => {
    rock(b, 'hihat', false, k === 0);
    if (k === 7) fill(b, 2, ['snare', 'snare', 'tom1', 'tom1', 'tom2', 'tom2', 'floor', 'floor']);
  });
  section('Chorus 1', 'C', 8, (b, k) => {
    chorus(b, k);
    if (k === 7) fill(b, 2, ['snare', 'snare', 'snare', 'tom1', 'tom1', 'tom2', 'floor', 'floor']);
  });
  section('Verse 2', 'B', 8, (b, k) => rock(b, 'hihat', true, k === 0));
  section('Bridge', 'D', 4, (b, k) => {
    for (let e = 0; e < 8; e++) add(b, e / 2, 'floor', 'R', e % 2 ? 0.6 : 0.9);
    add(b, 1, 'snare', 'L', 1); add(b, 3, 'snare', 'L', 1);
    add(b, 0, 'kick', 'RF'); add(b, 0.5, 'kick', 'RF', 0.6); add(b, 2, 'kick', 'RF');
    if (k === 3) fill(b, 2, ['snare', 'snare', 'snare', 'snare', 'snare', 'snare'], 3); // triplets
  });
  section('Chorus 2', 'C', 8, (b, k) => chorus(b, k));
  section('Outro', 'E', 2, (b, k) => {
    if (k === 0) { add(b, 0, 'crash', 'R', 1); add(b, 0, 'kick', 'RF'); add(b, 0, 'floor', 'L', 1); }
  });

  const totalBeats = bar * bpb;
  const beats = [], downbeats = [];
  for (let k = 0; k <= totalBeats; k++) {
    beats.push(+(lead + k * B).toFixed(4));
    if (k % bpb === 0 && k < totalBeats) downbeats.push(+(lead + k * B).toFixed(4));
  }
  beats.unshift(+(lead - B).toFixed(4) > 0 ? +(lead - B).toFixed(4) : 0);
  return {
    id: 'demo', title: 'Demo Groove', artist: 'DrumTutor', bpm, beats_per_bar: bpb,
    duration: +(at(bar, 0) + 1.5).toFixed(3), beats, downbeats, sections, fills, notes,
    audio: {}, separation: 'none',
  };
}
