// Rudiment Coach drawing: proportional drum notation, the scrolling follow-along lanes and the
// stick-height animation. All functions draw in CSS pixels (the caller sets the DPR transform).
(function (DV) {
  const C = DV.coach;
  const D = (C.draw = {});
  const COL = (D.COL = { R: '#3fe0ff', L: '#ff5fb4', K: '#ffd24d', text: '#ece8ff', muted: '#8f88ad', faint: 'rgba(255,255,255,0.1)', staff: 'rgba(236,232,255,0.5)' });
  const RES = (D.RES = { perfect: '#3dff8a', good: '#b8ff4d', early: '#4db8ff', late: '#ffb13d', miss: '#ff4d5e', wrong: '#d66bff' });
  const STK = (D.STROKE_COL = { F: '#3dff8a', D: '#ffb13d', T: '#a59fc4', U: '#3fe0ff' });
  const isHand = (n) => n.hand === 'R' || n.hand === 'L';
  const handCol = (h) => COL[h] || COL.K;

  D.resColor = (it) => {
    if (!it || !it.res) return null;
    if (it.res === 'grace') return RES.good;
    if (it.res === 'gmiss') return 'rgba(255,77,94,0.55)';
    if (it.handOk === false || it.voiceOk === false) return RES.wrong;
    return RES[it.res] || null;
  };

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  D.rr = rr;

  // =============================================================== Notation
  const SP = 8; // staff space (px)
  const COUNTS = { 1: ['#'], 2: ['#', '&'], 3: ['#', 'trip', 'let'], 4: ['#', 'e', '&', 'a'], 6: ['#', 'la', 'li', '&', 'la', 'li'], 8: ['#', '', 'e', '', '&', '', 'a', ''], 12: ['#', '', 'la', '', 'li', '', '&', '', 'la', '', 'li', ''] };

  D.layoutNotation = function (ex, W, o) {
    const per = new Map();
    for (const n of ex.notes) {
      if (n.kind !== 'main') continue;
      const b = Math.floor(n.t + 1e-6);
      if (!per.has(b)) per.set(b, new Set());
      per.get(b).add(Math.round(n.t * 48));
    }
    let dens = 1;
    for (const s of per.values()) dens = Math.max(dens, s.size);
    const orn = ex.hasFlams || ex.hasDrags ? 1.35 : 1;
    const minPB = Math.max(58, dens * 24 * orn + 10);
    const left = 44, right = 20;
    const usable = Math.max(120, W - left - right);
    let bpr = Math.max(1, Math.min(ex.beats, Math.floor(usable / minPB)));
    const rows = Math.ceil(ex.beats / bpr);
    bpr = Math.ceil(ex.beats / rows);
    const kit = !!ex.kit;
    const top = 62; // staff (top line) y inside a row
    const base = kit ? top + 4 * SP + 48 : top + 26; // sticking baseline
    const rowH = base + 6 + (o.strokes ? 15 : 0) + (o.counts ? 15 : 0) + 8;
    return { rows, bpr, pxB: usable / bpr, rowH, H: rows * rowH, left, right, kit, top, base, W, beats: ex.beats };
  };
  D.posOf = (Lay, t) => {
    const row = Math.max(0, Math.min(Lay.rows - 1, Math.floor((t + 1e-6) / Lay.bpr)));
    return { row, x: Lay.left + 12 + (t - row * Lay.bpr) * Lay.pxB, y0: row * Lay.rowH };
  };
  const yOf = (Lay, n, y0) => {
    if (!Lay.kit) return y0 + Lay.top;
    const v = C.VOICES[n.voice] || C.VOICES.snare;
    return y0 + Lay.top + v.pos * (SP / 2);
  };

  function head(ctx, x, y, col, small, xhead) {
    const s = small ? 0.6 : 1;
    if (xhead) {
      ctx.strokeStyle = col; ctx.lineWidth = 1.8 * s;
      ctx.beginPath(); ctx.moveTo(x - 4.5 * s, y - 4 * s); ctx.lineTo(x + 4.5 * s, y + 4 * s); ctx.moveTo(x - 4.5 * s, y + 4 * s); ctx.lineTo(x + 4.5 * s, y - 4 * s); ctx.stroke();
      return;
    }
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(x, y, 5.4 * s, 3.9 * s, -0.38, 0, Math.PI * 2); ctx.fill();
  }

  function beamDepth(g) {
    if (g <= 0.126) return 3;
    if (g <= 0.26) return 2;
    if (g <= 0.51) return 1;
    return 0;
  }

  // o: { strokes, counts, colors: Map(note → css colour), cur: beat position or null, target: note, flash }
  D.drawNotation = function (ctx, Lay, ex, o) {
    const W = Lay.W;
    ctx.clearRect(0, 0, W, Lay.H + 4);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const colors = o.colors || new Map();
    const endT = ex.beats;

    for (let r = 0; r < Lay.rows; r++) {
      const y0 = r * Lay.rowH, t0 = r * Lay.bpr, t1 = Math.min(endT, t0 + Lay.bpr);
      const xA = Lay.left - 4;
      const xEnd = Lay.left + 12 + (t1 - t0) * Lay.pxB - 2;
      // Staff
      ctx.strokeStyle = COL.staff; ctx.lineWidth = 1;
      const lines = Lay.kit ? 5 : 1;
      for (let k = 0; k < lines; k++) { const y = y0 + Lay.top + k * SP + 0.5; ctx.beginPath(); ctx.moveTo(xA - 14, y); ctx.lineTo(xEnd, y); ctx.stroke(); }
      // Percussion clef
      ctx.fillStyle = COL.staff;
      const cy = y0 + Lay.top + (Lay.kit ? 2 * SP : 0);
      ctx.fillRect(xA - 10, cy - 9, 3, 18); ctx.fillRect(xA - 4, cy - 9, 3, 18);
      // Bar lines every 4 beats inside the row, and a repeat sign at the end of the loop
      const sy0 = y0 + Lay.top - (Lay.kit ? 0 : 10), sy1 = y0 + Lay.top + (Lay.kit ? 4 * SP : 10);
      for (let b = Math.ceil(t0 + 1e-6); b < t1 - 1e-6; b++) {
        if (b % 4) continue;
        const x = Lay.left + 12 + (b - t0) * Lay.pxB - 9;
        ctx.fillStyle = COL.staff; ctx.fillRect(x, sy0, 1.2, sy1 - sy0);
      }
      if (t1 >= endT - 1e-6) {
        ctx.fillStyle = COL.staff;
        ctx.fillRect(xEnd - 1, sy0, 3.5, sy1 - sy0); ctx.fillRect(xEnd - 6, sy0, 1.2, sy1 - sy0);
        const my = (sy0 + sy1) / 2;
        ctx.beginPath(); ctx.arc(xEnd - 11, my - 4, 1.7, 0, 7); ctx.arc(xEnd - 11, my + 4, 1.7, 0, 7); ctx.fill();
      }

      // Counts row
      const yStick = y0 + Lay.base, yStroke = yStick + 15, yCount = yStick + (o.strokes ? 30 : 15);
      if (o.counts) {
        ctx.font = '600 10px system-ui, sans-serif';
        for (let b = Math.floor(t0); b < t1 - 1e-6; b++) {
          const inBeat = ex.notes.filter((n) => n.kind === 'main' && Math.floor(n.t + 1e-6) === b);
          const sub = Math.max(1, ...inBeat.map((n) => n.sub || ex.sub || 4));
          const labels = COUNTS[sub] || COUNTS[4];
          labels.forEach((lab, s) => {
            if (!lab) return;
            const t = b + s / sub;
            const has = inBeat.some((n) => Math.abs(n.t - t) < 1e-6);
            ctx.fillStyle = has ? 'rgba(236,232,255,0.8)' : 'rgba(236,232,255,0.28)';
            ctx.fillText(lab === '#' ? String((b % 4) + 1) : lab, D.posOf(Lay, t).x, yCount);
          });
        }
      }
    }

    // Group notes by (row, beat, stem direction)
    const groups = new Map();
    for (const n of ex.notes) {
      if (n.kind !== 'main') continue;
      const b = Math.floor(n.t + 1e-6);
      const key = b + (isHand(n) ? 'u' : 'd');
      if (!groups.has(key)) groups.set(key, { b, up: isHand(n), notes: [] });
      groups.get(key).notes.push(n);
    }

    // Graces first (behind), then each group
    for (const n of ex.notes) {
      if (n.kind !== 'grace') continue;
      const p = D.posOf(Lay, n.parent.t);
      const sib = ex.notes.filter((g) => g.parent === n.parent).length;
      const x = p.x - 7 - n.gi * 8, y = yOf(Lay, n.parent, p.y0) - 2;
      const col = colors.get(n) || 'rgba(236,232,255,0.78)';
      const xh = Lay.kit && C.VOICES[n.parent.voice] && C.VOICES[n.parent.voice].x;
      head(ctx, x, y, col, true, xh);
      ctx.strokeStyle = col; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x + 3, y); ctx.lineTo(x + 3, y - 17); ctx.stroke();
      if (sib === 1) { ctx.beginPath(); ctx.moveTo(x - 1, y - 6); ctx.lineTo(x + 8, y - 14); ctx.stroke(); }
      else if (n.gi === sib) { ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 3, y - 16); ctx.lineTo(x + 11, y - 16); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x + 3, y - 13); ctx.lineTo(x + 11, y - 13); ctx.stroke(); }
      ctx.fillStyle = handCol(n.hand); ctx.font = 'italic 700 11px Georgia, "Times New Roman", serif';
      ctx.fillText(n.hand.toLowerCase(), x, p.y0 + Lay.base);
    }

    for (const g of groups.values()) {
      const p0 = D.posOf(Lay, g.b + 0.0001);
      const y0 = p0.y0;
      // Distinct time positions in the group
      const pos = [...new Set(g.notes.map((n) => Math.round(n.t * 960)))].sort((a, b) => a - b).map((k) => k / 960);
      const depth = pos.map((t, i) => beamDepth((i + 1 < pos.length ? pos[i + 1] : g.b + 1) - t));
      const xs = pos.map((t) => D.posOf(Lay, t).x);
      const ys = g.notes.map((n) => yOf(Lay, n, y0));
      const up = g.up;
      const stemX = (x) => (up ? x + 4.6 : x - 4.6);
      let beamY;
      if (up) beamY = Lay.kit ? Math.min(...ys) - 28 : y0 + Lay.top - 30;
      else beamY = Math.max(...ys) + 26;
      const dir = up ? 1 : -1; // beams stack downwards for stems up

      // Heads & stems
      for (const n of g.notes) {
        const x = D.posOf(Lay, n.t).x, y = yOf(Lay, n, y0);
        const col = colors.get(n) || COL.text;
        if (o.target === n) {
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
          ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); ctx.fill();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
        }
        if (Lay.kit && C.VOICES[n.voice] && (C.VOICES[n.voice].pos <= -2 || C.VOICES[n.voice].pos >= 9)) {
          ctx.strokeStyle = COL.staff; ctx.lineWidth = 1;
          const ly = y0 + Lay.top + (C.VOICES[n.voice].pos <= -2 ? -SP : 5 * SP) + 0.5;
          ctx.beginPath(); ctx.moveTo(x - 9, ly); ctx.lineTo(x + 9, ly); ctx.stroke();
        }
        head(ctx, x, y, col, false, Lay.kit && C.VOICES[n.voice] && C.VOICES[n.voice].x);
        ctx.strokeStyle = colors.get(n) || COL.text; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(stemX(x), y + (up ? -1 : 1)); ctx.lineTo(stemX(x), beamY); ctx.stroke();
        if (n.buzz) {
          const my = (y + beamY) / 2;
          ctx.lineWidth = 1.6; ctx.beginPath();
          ctx.moveTo(stemX(x) - 4, my - 3); ctx.lineTo(stemX(x) + 4, my - 3); ctx.lineTo(stemX(x) - 4, my + 3); ctx.lineTo(stemX(x) + 4, my + 3); ctx.stroke();
        }
        // Sticking (both hands on the same beat, e.g. hi-hat + snare: L on the left, R on the right)
        const twin = isHand(n) && ex.notes.some((m) => m !== n && m.kind === 'main' && isHand(m) && m.hand !== n.hand && Math.abs(m.t - n.t) < 1e-6);
        const sx = x + (twin ? (n.hand === 'L' ? -6 : 6) : 0);
        ctx.font = '700 ' + (twin ? 12 : 13) + 'px system-ui, sans-serif';
        ctx.fillStyle = handCol(n.hand);
        const lab = n.hand === 'K' ? (n.voice === 'hhpedal' ? 'H' : 'K') : n.hand;
        if (isHand(n) || !g.notes.some((m) => m !== n && isHand(m) && Math.abs(m.t - n.t) < 1e-6)) {
          // Stack a foot letter under a simultaneous hand letter
          const clash = !isHand(n) && ex.notes.some((m) => m.kind === 'main' && isHand(m) && Math.abs(m.t - n.t) < 1e-6);
          ctx.fillText(lab, isHand(n) ? sx : x, y0 + Lay.base + (clash ? (o.strokes ? 30 : 15) + (o.counts ? 15 : 0) - 1 : 0));
        }
        if (o.strokes && isHand(n) && n.stroke) {
          ctx.font = '700 10px system-ui, sans-serif';
          ctx.fillStyle = STK[n.stroke];
          ctx.fillText(n.stroke, sx, y0 + Lay.base + 15);
        }
      }
      // Beams / flags
      ctx.fillStyle = COL.text;
      const BT = 3.6, BS = 5.6;
      if (pos.length >= 2 && Math.max(...depth) >= 1) {
        const by = (lvl) => beamY + dir * (lvl - 1) * BS - (up ? 0 : BT);
        ctx.fillRect(stemX(xs[0]), by(1), stemX(xs[xs.length - 1]) - stemX(xs[0]) + 1, BT);
        for (let lvl = 2; lvl <= 3; lvl++) {
          for (let i = 0; i < pos.length; i++) {
            if (depth[i] < lvl) continue;
            const nxt = i + 1 < pos.length && depth[i + 1] >= lvl;
            const prv = i > 0 && depth[i - 1] >= lvl;
            if (nxt) ctx.fillRect(stemX(xs[i]), by(lvl), stemX(xs[i + 1]) - stemX(xs[i]) + 1, BT);
            else if (!prv) {
              const L = 8;
              if (i === pos.length - 1) ctx.fillRect(stemX(xs[i]) - L, by(lvl), L + 1, BT);
              else ctx.fillRect(stemX(xs[i]), by(lvl), L, BT);
            }
          }
        }
      } else if (pos.length === 1 && depth[0] >= 1) {
        ctx.strokeStyle = COL.text; ctx.lineWidth = 2;
        for (let k = 0; k < depth[0]; k++) {
          const sx = stemX(xs[0]), sy = beamY + dir * k * 6;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + 7, sy + dir * 6, sx + 6, sy + dir * 13); ctx.stroke();
        }
      }
      // Tuplet number and accents (stems-up side)
      if (up) {
        const sub = Math.max(...g.notes.map((n) => n.sub || ex.sub || 4));
        const tupl = (sub === 3 || sub === 6 || sub === 12) && pos.length >= 2;
        ctx.font = '700 15px system-ui, sans-serif';
        for (const n of g.notes) {
          if (!n.accent) continue;
          const x = stemX(D.posOf(Lay, n.t).x);
          ctx.fillStyle = colors.get(n) || COL.text;
          ctx.fillText('>', x, beamY - 9);
        }
        if (tupl) {
          ctx.font = 'italic 700 11px system-ui, sans-serif';
          ctx.fillStyle = COL.muted;
          const anyAcc = g.notes.some((n) => n.accent);
          ctx.fillText(String(sub === 12 ? 6 : sub), (stemX(xs[0]) + stemX(xs[xs.length - 1])) / 2, beamY - (anyAcc ? 21 : 10));
        }
      }
    }

    // Playhead
    if (o.cur != null && o.cur >= 0) {
      const p = D.posOf(Lay, Math.min(o.cur, endT - 1e-6));
      const x = Lay.left + 12 + (o.cur - p.row * Lay.bpr) * Lay.pxB - 6;
      const g = ctx.createLinearGradient(x - 6, 0, x + 6, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 6, p.y0 + 10, 12, Lay.base - 16);
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(x - 0.75, p.y0 + 10, 1.5, Lay.base - 16);
    }
  };

  // =============================================================== Lanes
  // v: { lanes: [{key,label,color}], laneOf(note) → index, now, pxPerSec, phx,
  //      items: [{note, t, bd, it}], beats: [{t, label, bar, loop, muted}], hits: [{t, lane, color, text}],
  //      count: number|null, msg: string|null, target: item|null, mode }
  D.drawLanes = function (ctx, W, H, v) {
    ctx.clearRect(0, 0, W, H);
    const top = 22, n = Math.max(1, v.lanes.length);
    const lh = Math.min(n > 2 ? 72 : 150, (H - top - 6) / n);
    const lanesH = lh * n, y0 = top + Math.max(0, (H - top - 6 - lanesH) / 2);
    const X = (t) => v.phx + (t - v.now) * v.pxPerSec;

    // Lanes
    v.lanes.forEach((ln, i) => {
      const y = y0 + i * lh;
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.025)' : 'rgba(255,255,255,0.045)';
      ctx.fillRect(0, y, W, lh - 1);
      ctx.fillStyle = ln.color; ctx.globalAlpha = 0.55;
      ctx.fillRect(0, y, 3, lh - 1);
      ctx.globalAlpha = 1;
    });
    ctx.textBaseline = 'middle';

    // Beat grid
    ctx.textAlign = 'center';
    for (const b of v.beats) {
      const x = X(b.t);
      if (x < -20 || x > W + 20) continue;
      if (b.muted) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x, y0, b.len * v.pxPerSec, lanesH); }
      ctx.fillStyle = b.loop ? 'rgba(255,63,164,0.55)' : b.bar ? 'rgba(255,255,255,0.32)' : 'rgba(255,255,255,0.12)';
      ctx.fillRect(Math.round(x), y0 - 2, b.loop || b.bar ? 2 : 1, lanesH + 4);
      ctx.font = (b.bar ? '800 ' : '600 ') + '11px system-ui, sans-serif';
      ctx.fillStyle = b.muted ? 'rgba(255,255,255,0.25)' : b.bar ? '#fff' : COL.muted;
      ctx.fillText(b.muted ? '·' : b.label, x, top - 10);
    }

    // Notes
    for (const d of v.items) {
      const x = X(d.t);
      if (x < -40 || x > W + 40) continue;
      const li = v.laneOf(d.note);
      if (li < 0) continue;
      const yc = y0 + li * lh + lh / 2;
      const past = d.t < v.now - 0.02;
      const rc = D.resColor(d.it);
      const base = handCol(d.note.hand);
      const isTarget = v.target && v.target === d;
      if (d.note.kind === 'grace') {
        const r = Math.max(3, Math.min(5.5, lh * 0.11));
        ctx.globalAlpha = past && !rc ? 0.35 : 1;
        ctx.fillStyle = rc || base;
        ctx.beginPath(); ctx.arc(x, yc + lh * 0.14, r, 0, 7); ctx.fill();
        ctx.globalAlpha = 1;
        continue;
      }
      const slot = (d.bd || 0.5) / (d.note.sub || 4);
      const w = Math.max(12, Math.min(34, slot * v.pxPerSec * 0.62));
      const h = Math.min(lh * (d.note.accent ? 0.66 : 0.42), d.note.accent ? 58 : 38);
      ctx.globalAlpha = past && !rc ? 0.32 : 1;
      if (isTarget) {
        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        rr(ctx, x - w / 2 - 6, yc - h / 2 - 6, w + 12, h + 12, (h + 12) / 2); ctx.fill();
      }
      ctx.fillStyle = rc || base;
      if (!rc && !past) { ctx.shadowColor = base; ctx.shadowBlur = Math.max(0, 14 - Math.abs(x - v.phx) / 12); }
      rr(ctx, x - w / 2, yc - h / 2, w, h, h / 2); ctx.fill();
      ctx.shadowBlur = 0;
      if (d.it && d.it.res === 'miss') { ctx.strokeStyle = RES.miss; ctx.lineWidth = 2; ctx.stroke(); }
      else if (d.note.accent) { ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.5; ctx.stroke(); }
      if (w >= 14) {
        ctx.fillStyle = 'rgba(8,6,18,0.85)';
        ctx.font = '800 ' + Math.round(Math.min(13, h * 0.62)) + 'px system-ui, sans-serif';
        ctx.fillText(d.note.buzz ? 'z' : d.note.hand === 'K' ? 'K' : d.note.hand, x, yc + 0.5);
      }
      if (d.note.accent) {
        ctx.fillStyle = rc || '#fff'; ctx.font = '800 13px system-ui, sans-serif';
        ctx.fillText('>', x, yc - h / 2 - 7);
      }
      ctx.globalAlpha = 1;
    }

    // Your hits
    for (const h of v.hits) {
      const x = X(h.t);
      if (x < -10 || x > W + 10) continue;
      const age = v.now - h.t;
      const a = Math.max(0, Math.min(1, 1 - age / 3));
      if (a <= 0) continue;
      const li = Math.max(0, Math.min(n - 1, h.lane));
      const y = y0 + li * lh;
      ctx.globalAlpha = a;
      ctx.fillStyle = h.color;
      ctx.fillRect(x - 1.5, y + 4, 3, lh - 9);
      if (h.extra) {
        ctx.strokeStyle = h.color; ctx.lineWidth = 2;
        const yc = y + lh / 2;
        ctx.beginPath(); ctx.moveTo(x - 5, yc - 5); ctx.lineTo(x + 5, yc + 5); ctx.moveTo(x - 5, yc + 5); ctx.lineTo(x + 5, yc - 5); ctx.stroke();
      }
      if (h.text && lh >= 44) { ctx.font = '700 10px ui-monospace, monospace'; ctx.fillText(h.text, x, y + 9); }
      ctx.globalAlpha = 1;
    }

    // Lane labels sit on top of the notes and hits
    ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'left';
    v.lanes.forEach((ln, i) => {
      const lab = ln.label.toUpperCase(), y = y0 + i * lh + lh / 2;
      const tw = ctx.measureText(lab).width;
      ctx.fillStyle = 'rgba(12,9,26,0.94)';
      rr(ctx, 4, y - 9, tw + 12, 18, 6); ctx.fill();
      ctx.fillStyle = ln.color; ctx.globalAlpha = 0.9;
      ctx.fillText(lab, 10, y + 0.5);
      ctx.globalAlpha = 1;
    });
    ctx.textAlign = 'center';

    // Playhead
    const g = ctx.createLinearGradient(v.phx - 26, 0, v.phx + 4, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.10)');
    ctx.fillStyle = g; ctx.fillRect(v.phx - 26, y0, 30, lanesH);
    ctx.fillStyle = '#fff'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 10;
    ctx.fillRect(v.phx - 1, y0 - 4, 2, lanesH + 8);
    ctx.shadowBlur = 0;

    // Count-in
    if (v.count) {
      ctx.font = '900 ' + Math.round(Math.min(110, H * 0.5)) + 'px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,' + (0.35 + 0.55 * v.count.a) + ')';
      ctx.fillText(String(v.count.n), v.phx + (W - v.phx) * 0.45, y0 + lanesH / 2);
    }
    if (v.msg) {
      ctx.font = '600 15px system-ui, sans-serif';
      const tw = Math.min(W - 40, ctx.measureText(v.msg).width + 36);
      ctx.fillStyle = 'rgba(10,8,22,0.82)';
      rr(ctx, W / 2 - tw / 2, y0 + lanesH / 2 - 20, tw, 40, 12); ctx.fill();
      ctx.fillStyle = COL.text; ctx.fillText(v.msg, W / 2, y0 + lanesH / 2 + 1, W - 60);
    }
    return { y0, lh };
  };

  // =============================================================== Stick heights
  const HGT = [0.13, 0.3, 1];
  function handEvents(ex, h) {
    return ex.notes.filter((n) => n.hand === h).map((n) => ({ tau: n.t - (n.kind === 'grace' ? n.gi * 0.06 : 0), n })).sort((a, b) => a.tau - b.tau);
  }
  function heightAt(evs, tau, beats) {
    if (!evs.length) return { h: HGT[1], ev: null, since: 9 };
    let k = -1;
    for (let i = 0; i < evs.length; i++) if (evs[i].tau <= tau + 1e-9) k = i;
    const prev = k < 0 ? evs[evs.length - 1] : evs[k];
    const prevTau = k < 0 ? prev.tau - beats : prev.tau;
    const ni = k + 1, nxt = evs[ni % evs.length], nxtTau = nxt.tau + (ni >= evs.length ? beats : 0);
    const gap = Math.max(1e-3, nxtTau - prevTau);
    const u = (tau - prevTau) / gap;
    const target = HGT[nxt.n.kind === 'grace' ? 0 : nxt.n.accent ? 2 : 1];
    const rise = Math.min(0.45, 0.22 / gap + 0.1), fall = Math.min(0.4, 0.18 / gap + 0.08);
    let h;
    if (u < rise) h = target * (1 - Math.pow(1 - u / rise, 2));
    else if (u > 1 - fall) { const f = (u - (1 - fall)) / fall; h = target * (1 - f * f); }
    else h = target;
    return { h: Math.max(0, h), ev: prev, since: tau - prevTau };
  }

  // tau = position inside the loop, in beats.
  D.drawSticks = function (ctx, W, H, ex, tau) {
    ctx.clearRect(0, 0, W, H);
    const padY = H - 34, len = Math.min(W * 0.37, H * 0.78), rot = 0.85;
    const reach = Math.sqrt(Math.max(1, len * len - 256)); // horizontal reach of a stick resting on the pad (pivot 16 px above it)
    // Pad
    const grd = ctx.createLinearGradient(0, padY, 0, padY + 12);
    grd.addColorStop(0, '#4a4170'); grd.addColorStop(1, '#1c1730');
    ctx.fillStyle = grd; rr(ctx, W * 0.3, padY, W * 0.4, 11, 5); ctx.fill();

    const sticks = [
      { h: 'L', px: W * 0.47 - reach, tx: W * 0.47 },
      { h: 'R', px: W * 0.53 + reach, tx: W * 0.53 },
    ];
    const pivotY = padY - 16;
    // Height guides
    const tipY = (h) => {
      const s = sticks[0];
      const a0 = Math.atan2(padY - pivotY, Math.abs(s.tx - s.px));
      return pivotY + Math.sin(a0 - h * rot) * len;
    };
    ctx.setLineDash([3, 4]); ctx.lineWidth = 1; ctx.font = '600 10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    [[2, '12″ accent'], [1, '3″ tap'], [0, '1″ grace']].forEach(([k, lab]) => {
      const y = tipY(HGT[k]);
      ctx.strokeStyle = 'rgba(255,255,255,0.13)';
      ctx.beginPath(); ctx.moveTo(W * 0.34, y); ctx.lineTo(W * 0.66, y); ctx.stroke();
      ctx.fillStyle = 'rgba(236,232,255,0.4)'; ctx.fillText(lab, W / 2, y - 7);
    });
    ctx.setLineDash([]);

    const names = { F: 'Full', D: 'Down', T: 'Tap', U: 'Up' };
    for (const s of sticks) {
      const evs = handEvents(ex, s.h);
      const st = heightAt(evs, ((tau % ex.beats) + ex.beats) % ex.beats, ex.beats);
      const a0 = Math.atan2(padY - pivotY, Math.abs(s.tx - s.px));
      const sign = s.h === 'L' ? 1 : -1;
      const dx = Math.cos(a0 - st.h * rot) * len, dy = Math.sin(a0 - st.h * rot) * len;
      const tx = s.px + sign * dx, ty = pivotY + dy;
      // Stick (tapered)
      const nx = -(ty - pivotY) / len, ny = (tx - s.px) / len;
      ctx.fillStyle = '#e9c68f';
      ctx.beginPath();
      ctx.moveTo(s.px + nx * 3.4, pivotY + ny * 3.4); ctx.lineTo(tx + nx * 1.6, ty + ny * 1.6);
      ctx.lineTo(tx - nx * 1.6, ty - ny * 1.6); ctx.lineTo(s.px - nx * 3.4, pivotY - ny * 3.4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(tx, ty, 3.2, 0, 7); ctx.fill();
      // Impact flash
      if (st.since < 0.09 && st.ev) {
        const a = 1 - st.since / 0.09;
        ctx.strokeStyle = 'rgba(255,255,255,' + a + ')'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(tx, padY, 6 + (1 - a) * 12, 0, 7); ctx.stroke();
      }
      // Hand
      ctx.fillStyle = handCol(s.h);
      ctx.beginPath(); ctx.arc(s.px, pivotY, 10, 0, 7); ctx.fill();
      ctx.fillStyle = '#0b0818'; ctx.font = '800 11px system-ui, sans-serif';
      ctx.fillText(s.h, s.px, pivotY + 0.5);
      // Stroke label
      const n = st.ev && st.ev.n;
      const lab = !n ? '' : n.kind === 'grace' ? 'Grace' : names[n.stroke] || '';
      ctx.font = '800 12px system-ui, sans-serif';
      ctx.fillStyle = n && n.kind !== 'grace' ? STK[n.stroke] : COL.muted;
      ctx.fillText(lab, s.px + (s.h === 'L' ? 1 : -1) * Math.min(40, reach * 0.3), H - 12);
    }
  };
})(window.DV);
