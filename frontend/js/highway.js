// Scrolling note highway (lanes, bar lines, sticking letters) + whole-song overview strip.
import { INSTS, LANES, upper } from './chart.js';

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

function setupCanvas(canvas) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { g, w, h };
}

export class Highway {
  constructor(canvas, { onSeek, onEdit }) {
    this.canvas = canvas;
    this.onSeek = onSeek;
    this.onEdit = onEdit;
    this.pps = 220;          // pixels per second at 1x
    this.playheadX = 0.2;
    this.showHands = true;
    this.mirror = false;
    this.editMode = false;
    this.hidden = new Set();
    this.judgements = [];    // MIDI feedback markers {t, i, kind}
    this.loop = null;
    this.chart = null;
    this.t = 0;

    let drag = null;
    canvas.addEventListener('pointerdown', e => {
      canvas.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY, t0: this.t, moved: false };
    });
    canvas.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 4) drag.moved = true;
      if (drag.moved) this.onSeek(drag.t0 - dx / this.pps, true);
    });
    canvas.addEventListener('pointerup', e => {
      if (drag && !drag.moved) this._click(e);
      drag = null;
    });
    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) this.setZoom(this.pps * (e.deltaY < 0 ? 1.1 : 0.9));
      else this.onSeek(this.t + (e.deltaX || e.deltaY) / this.pps, true);
    }, { passive: false });
  }

  setZoom(pps) { this.pps = Math.max(60, Math.min(900, pps)); }

  lanes() { return LANES.filter(l => !this.hidden.has(l)); }

  geom() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    const top = 26, left = 46;
    const lanes = this.lanes();
    const lh = (h - top - 6) / lanes.length;
    return { w, h, top, left, lanes, lh, px: left + (w - left) * this.playheadX };
  }

  xToTime(x) { const G = this.geom(); return this.t + (x - G.px) / this.pps; }

  _click(e) {
    const r = this.canvas.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    const G = this.geom();
    const t = this.xToTime(x);
    if (!this.editMode) {
      if (y < G.top) this.onSeek(this.chart ? this.chart.barAt(t).start : t, false);
      else this.onSeek(t, false);
      return;
    }
    const li = Math.floor((y - G.top) / G.lh);
    if (li < 0 || li >= G.lanes.length) return;
    this.onEdit({ t, inst: G.lanes[li], shift: e.shiftKey, alt: e.altKey });
  }

  draw(t, chart) {
    this.t = t; this.chart = chart;
    const { g } = setupCanvas(this.canvas);
    const G = this.geom();
    const { w, h, top, left, lanes, lh, px } = G;
    g.fillStyle = '#0b0d13'; g.fillRect(0, 0, w, h);
    if (!chart) return;
    const t0 = t - (px - left) / this.pps, t1 = t + (w - px) / this.pps;
    const X = tt => px + (tt - t) * this.pps;

    // loop region
    if (this.loop && this.loop.on) {
      g.fillStyle = 'rgba(76,141,255,0.10)';
      g.fillRect(X(this.loop.a), top, X(this.loop.b) - X(this.loop.a), h - top);
      g.fillStyle = '#4c8dff';
      g.fillRect(X(this.loop.a) - 1, top, 2, h - top); g.fillRect(X(this.loop.b) - 1, top, 2, h - top);
    }

    // sections ribbon
    for (const s of chart.sections) {
      if (s.end < t0 || s.start > t1) continue;
      const x0 = Math.max(left, X(s.start)), x1 = Math.min(w, X(s.end));
      g.fillStyle = s.color + '33'; g.fillRect(x0, 0, x1 - x0, top - 4);
      g.fillStyle = s.color; g.fillRect(x0, top - 6, x1 - x0, 2);
      g.font = '600 11px system-ui'; g.fillStyle = '#e8ecf5';
      g.fillText(s.name, Math.max(x0 + 6, left + 6), 13);
    }
    for (const f of chart.fills) {
      if (f.end < t0 || f.start > t1) continue;
      g.fillStyle = 'rgba(255,138,61,0.09)';
      g.fillRect(X(f.start), top, X(f.end) - X(f.start), h - top);
      g.font = '600 10px system-ui'; g.fillStyle = '#ff8a3d';
      g.fillText('FILL', X(f.start) + 4, top + 11);
    }

    // lanes
    lanes.forEach((ln, k) => {
      const y = top + k * lh + lh / 2;
      g.strokeStyle = INSTS[ln].color + '55'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(left, y); g.lineTo(w, y); g.stroke();
    });

    // beat & bar lines
    const beats = chart.beats;
    const subdiv = this.pps > 300 ? 4 : this.pps > 150 ? 2 : 1;
    for (let i = Math.max(0, upper(beats, t0) - 1); i < beats.length && beats[i] <= t1; i++) {
      const x = X(beats[i]);
      const isBar = chart.downbeats.length && Math.abs(chart.downbeats[upper(chart.downbeats, beats[i] + 0.01) - 1] - beats[i]) < 0.01;
      g.strokeStyle = isBar ? 'rgba(255,255,255,0.32)' : 'rgba(255,255,255,0.1)';
      g.lineWidth = isBar ? 1.5 : 1;
      g.beginPath(); g.moveTo(x, top); g.lineTo(x, h); g.stroke();
      if (i + 1 < beats.length && subdiv > 1) {
        const L = beats[i + 1] - beats[i];
        g.strokeStyle = 'rgba(255,255,255,0.04)';
        for (let s = 1; s < subdiv; s++) { const xs = X(beats[i] + L * s / subdiv); g.beginPath(); g.moveTo(xs, top); g.lineTo(xs, h); g.stroke(); }
      }
      if (isBar) {
        g.font = '700 11px system-ui'; g.fillStyle = 'rgba(255,255,255,0.75)';
        g.fillText(chart.barAt(beats[i] + 0.01).n, x + 4, top + 11 + (chart.fills.some(f => Math.abs(f.start - beats[i]) < 0.05) ? 12 : 0));
      }
    }

    // notes
    const notes = chart.notes;
    const r = Math.max(6, Math.min(15, lh * 0.36));
    const laneIdx = Object.fromEntries(lanes.map((l, k) => [l, k]));
    for (let i = Math.max(0, upper(notes, t0 - 0.2, 't')); i < notes.length && notes[i].t <= t1 + 0.2; i++) {
      const n = notes[i];
      if (!(n.i in laneIdx)) continue;
      const x = X(n.t), y = top + laneIdx[n.i] * lh + lh / 2;
      const inf = INSTS[n.i];
      const past = n.t < t - 0.02;
      const near = Math.abs(n.t - t) < 0.06;
      const ghost = (n.v ?? 0.8) < 0.35;
      const rr = r * (ghost ? 0.65 : 1) * (near ? 1.25 : 1);
      g.globalAlpha = past ? 0.35 : 1;
      if (near) { g.shadowColor = inf.color; g.shadowBlur = 18; }
      g.fillStyle = inf.color; g.strokeStyle = inf.color;
      if (n.i === 'kick') {
        roundRect(g, x - rr * 0.55, y - rr, rr * 1.1, rr * 2, rr * 0.5); g.fill();
      } else if (inf.cym) {
        g.lineWidth = 2.5;
        g.beginPath(); g.moveTo(x - rr * 0.8, y - rr * 0.8); g.lineTo(x + rr * 0.8, y + rr * 0.8);
        g.moveTo(x + rr * 0.8, y - rr * 0.8); g.lineTo(x - rr * 0.8, y + rr * 0.8); g.stroke();
        if (n.o) { g.lineWidth = 1.5; g.beginPath(); g.arc(x, y - rr * 1.25, rr * 0.3, 0, Math.PI * 2); g.stroke(); }
        if (n.i === 'crash') { g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.stroke(); }
      } else {
        g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
        if (ghost) { g.lineWidth = 1.5; g.strokeStyle = '#0b0d13'; g.stroke(); }
      }
      g.shadowBlur = 0;
      if (this.showHands && n.h && !ghost) {
        let hd = n.h;
        if (this.mirror) hd = { L: 'R', R: 'L', LF: 'RF', RF: 'LF' }[hd] || hd;
        g.font = `700 ${Math.round(rr * 0.85)}px system-ui`;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        if (inf.cym) { g.fillStyle = '#fff'; g.fillText(hd, x + rr * 1.35, y - rr * 0.55); }
        else if (n.i === 'kick') { g.fillStyle = '#0b0d13'; g.font = `800 ${Math.round(rr * 0.6)}px system-ui`; g.fillText(hd, x, y + 1); }
        else { g.fillStyle = '#0b0d13'; g.fillText(hd, x, y + 1); }
        g.textAlign = 'start'; g.textBaseline = 'alphabetic';
      }
      g.globalAlpha = 1;
    }

    // MIDI judgements
    const now = performance.now();
    this.judgements = this.judgements.filter(j => now - j.at < 4000);
    for (const j of this.judgements) {
      if (!(j.i in laneIdx)) continue;
      const x = X(j.t), y = top + laneIdx[j.i] * lh + lh / 2;
      g.strokeStyle = j.kind === 'perfect' ? '#3ddc84' : j.kind === 'good' ? '#f5c542' : '#ff4d5e';
      g.lineWidth = 2;
      g.beginPath(); g.arc(x, y, r * 1.35, 0, Math.PI * 2); g.stroke();
    }

    // lane labels
    g.fillStyle = '#0b0d13'; g.fillRect(0, top, left, h - top);
    lanes.forEach((ln, k) => {
      const y = top + k * lh + lh / 2;
      g.fillStyle = INSTS[ln].color; g.font = '700 10px system-ui';
      g.fillText(INSTS[ln].short, 8, y + 4);
    });

    // playhead
    g.strokeStyle = '#ffffff'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(px, top - 4); g.lineTo(px, h); g.stroke();
    if (this.editMode) {
      g.fillStyle = '#ff8a3d'; g.font = '700 11px system-ui';
      g.fillText('EDIT MODE — click to add/remove · shift-click flips hand · alt-click toggles open/ghost', left + 8, h - 8);
    }
  }
}

export class Overview {
  constructor(canvas, { onSeek, onLoop, onSection }) {
    this.canvas = canvas;
    this.onSeek = onSeek; this.onLoop = onLoop; this.onSection = onSection;
    this.chart = null; this.density = null;
    let drag = null;
    const T = e => {
      const r = canvas.getBoundingClientRect();
      return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (this.chart ? this.chart.duration : 0);
    };
    canvas.addEventListener('pointerdown', e => {
      if (!this.chart) return;
      canvas.setPointerCapture(e.pointerId);
      drag = { t0: T(e), moved: false, x: e.clientX, y: e.clientY - canvas.getBoundingClientRect().top };
    });
    canvas.addEventListener('pointermove', e => {
      if (!drag) return;
      if (Math.abs(e.clientX - drag.x) > 5) drag.moved = true;
      if (drag.moved) this.onLoop(drag.t0, T(e), false);
    });
    canvas.addEventListener('pointerup', e => {
      if (!drag) return;
      if (drag.moved) this.onLoop(drag.t0, T(e), true);
      else if (drag.y < 16) { const s = this.chart.sectionAt(T(e)); if (s) this.onSection(s); }
      else this.onSeek(T(e));
      drag = null;
    });
  }

  setChart(chart) {
    this.chart = chart;
    const N = 400;
    const d = new Float32Array(N);
    for (const n of chart.notes) d[Math.min(N - 1, Math.floor(n.t / chart.duration * N))] += n.v ?? 0.8;
    const mx = Math.max(1, ...d);
    this.density = d.map(x => x / mx);
  }

  draw(t, loop) {
    const { g, w, h } = setupCanvas(this.canvas);
    g.fillStyle = '#0e1118'; g.fillRect(0, 0, w, h);
    const c = this.chart;
    if (!c) return;
    const X = tt => tt / c.duration * w;
    for (const s of c.sections) {
      g.fillStyle = s.color + '40'; g.fillRect(X(s.start), 0, X(s.end) - X(s.start) - 1, h);
      g.fillStyle = s.color; g.fillRect(X(s.start), 0, X(s.end) - X(s.start) - 1, 3);
      g.font = '600 10px system-ui'; g.fillStyle = '#dfe5f2';
      const label = s.name;
      if (X(s.end) - X(s.start) > g.measureText(label).width + 8) g.fillText(label, X(s.start) + 4, 14);
    }
    if (this.density) {
      const N = this.density.length;
      g.fillStyle = 'rgba(255,255,255,0.35)';
      for (let i = 0; i < N; i++) {
        const v = this.density[i];
        if (!v) continue;
        const bh = v * (h - 20);
        g.fillRect(i / N * w, h - bh, Math.max(1, w / N - 0.5), bh);
      }
    }
    for (const f of c.fills) { g.fillStyle = '#ff8a3d'; g.fillRect(X(f.start), h - 4, Math.max(2, X(f.end) - X(f.start)), 4); }
    if (loop && loop.on) {
      g.fillStyle = 'rgba(76,141,255,0.25)'; g.fillRect(X(loop.a), 0, X(loop.b) - X(loop.a), h);
      g.strokeStyle = '#4c8dff'; g.lineWidth = 2; g.strokeRect(X(loop.a), 1, X(loop.b) - X(loop.a), h - 2);
    }
    g.fillStyle = '#fff'; g.fillRect(X(t) - 1, 0, 2, h);
  }
}
