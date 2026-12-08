// 3. Equalizer — a mirrored LED spectrum; every drum owns a frequency band.
(function (DV) {
  const U = DV.util;
  const NB = 28; // bars per half
  const SEGS = 30;
  // [band centre 0=middle .. 1=outer edge, width]
  const BAND = {
    kick: [0.03, 0.08], tom3: [0.17, 0.05], tom2: [0.25, 0.05], tom1: [0.33, 0.05],
    snare: [0.45, 0.065], aux: [0.54, 0.04], ride: [0.63, 0.06], hhpedal: [0.71, 0.04],
    hihat: [0.79, 0.05], crash2: [0.88, 0.06], crash1: [0.96, 0.06],
  };

  DV.registerScene({
    id: 'equalizer',
    name: 'Equalizer',
    desc: 'A mirrored LED spectrum — kick in the middle, cymbals on the edges',
    create() {
      let W = 1, H = 1, S = 1;
      const h = new Float32Array(NB), peak = new Float32Array(NB), peakV = new Float32Array(NB), hold = new Float32Array(NB);
      const hue = new Float32Array(NB);
      let floor = 0, floorHue = 330, inited = false;

      return {
        resize(w, hh) { W = w; H = hh; S = Math.min(w, hh) / 1000; },
        enter(ctx, st) {
          if (!inited) { for (let i = 0; i < NB; i++) hue[i] = U.lerpHue(330, 270, i / NB); inited = true; }
        },

        hit(ev, st) {
          const b = BAND[ev.pad]; if (!b) return;
          const v = ev.vel, hh = st.hue(ev.pad);
          const sg = b[1] * (ev.zone === 'edge' || ev.zone === 'open' ? 1.5 : 1);
          for (let i = 0; i < NB; i++) {
            const f = i / (NB - 1);
            const g = Math.exp(-((f - b[0]) ** 2) / (2 * sg * sg));
            if (g < 0.02) continue;
            h[i] = Math.max(h[i], U.clamp(g * v * U.rand(0.85, 1.05)));
            hue[i] = U.lerpHue(hue[i], hh, Math.min(1, g * 1.4));
          }
          if (ev.group === 'kick') {
            for (let i = 0; i < NB; i++) h[i] = Math.min(1, h[i] + 0.1 * v);
            floor = Math.max(floor, v); floorHue = hh;
          }
        },

        update(dt, st) {
          for (let i = 0; i < NB; i++) {
            const idle = 0.02 + st.energy * 0.05 * (0.5 + 0.5 * Math.sin(st.t * 4 + i * 0.7));
            h[i] = Math.max(idle, h[i] * Math.exp(-dt * 2.6) - dt * 0.04);
            if (h[i] >= peak[i]) { peak[i] = h[i]; peakV[i] = 0; hold[i] = 0.35; }
            else if ((hold[i] -= dt) < 0) { peakV[i] += dt * 1.8; peak[i] = Math.max(h[i], peak[i] - peakV[i] * dt); }
          }
          floor *= Math.exp(-dt * 5);
        },

        draw(ctx, st) {
          const bump = st.pulse.kick * 10 * S;
          const y0 = H * 0.64 + bump, maxH = H * 0.56;
          const bg = ctx.createLinearGradient(0, 0, 0, H);
          bg.addColorStop(0, '#04020c'); bg.addColorStop(0.64, '#0d0620'); bg.addColorStop(1, '#020106');
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

          ctx.globalCompositeOperation = 'lighter';
          if (floor > 0.01) {
            const g = ctx.createRadialGradient(W / 2, y0, 0, W / 2, y0, W * 0.6);
            g.addColorStop(0, U.hsl(floorHue, 100, 55, 0.45 * floor));
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
          }

          const total = W * 0.9, bw = total / (NB * 2), gap = Math.max(2, bw * 0.18), segH = maxH / SEGS;
          for (let side = -1; side <= 1; side += 2) {
            for (let i = 0; i < NB; i++) {
              const x = side < 0 ? W / 2 - (i + 1) * bw : W / 2 + i * bw;
              const n = Math.round(h[i] * SEGS);
              const hh = hue[i];
              const grad = ctx.createLinearGradient(0, y0, 0, y0 - maxH);
              grad.addColorStop(0, U.hsl(hh, 100, 45));
              grad.addColorStop(0.7, U.hsl(hh + 25, 100, 60));
              grad.addColorStop(1, U.hsl(hh + 50, 100, 80));
              // soft glow column
              ctx.globalAlpha = 0.12 * h[i];
              ctx.fillStyle = U.hsl(hh, 100, 55);
              ctx.fillRect(x - bw * 0.3, y0 - n * segH, bw * 1.6, n * segH);
              // LED segments
              ctx.globalAlpha = 1; ctx.fillStyle = grad;
              for (let j = 0; j < n; j++) ctx.fillRect(x + gap / 2, y0 - (j + 1) * segH + 1.5, bw - gap, segH - 3);
              // reflection
              ctx.globalAlpha = 0.16;
              for (let j = 0; j < n; j++) {
                const yy = y0 + j * segH + 3;
                if (yy > H) break;
                ctx.fillRect(x + gap / 2, yy, bw - gap, segH - 3);
              }
              // peak cap
              ctx.globalAlpha = 0.9;
              ctx.fillStyle = U.hsl(hh + 40, 100, 85);
              ctx.fillRect(x + gap / 2, y0 - peak[i] * maxH - segH * 0.6, bw - gap, Math.max(2, segH * 0.3));
            }
          }
          ctx.globalAlpha = 1;
          // horizon line
          ctx.fillStyle = U.hsl(floorHue, 100, 70, 0.25 + floor * 0.6);
          ctx.fillRect(W * 0.05, y0, W * 0.9, Math.max(1, 2 * S));
        },
      };
    },
  });
})(window.DV);
