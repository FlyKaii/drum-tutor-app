// 1. Neon Rings — the kit laid out in light; each pad blooms where it lives.
(function (DV) {
  const U = DV.util, TAU = U.TAU;
  const SIZE = { kick: 150, snare: 90, tom1: 75, tom2: 75, tom3: 95, hihat: 85, hhpedal: 45, crash1: 115, crash2: 115, ride: 125, aux: 55 };

  DV.registerScene({
    id: 'rings',
    name: 'Neon Rings',
    desc: 'Your kit drawn in light — every pad blooms where it lives',
    create() {
      let W = 1, H = 1, S = 1;
      let rings = [], parts = [], glow = {}, kickFlash = 0, kickHue = 0;

      return {
        resize(w, h) { W = w; H = h; S = Math.min(w, h) / 1000; },
        enter() { rings = []; parts = []; glow = {}; kickFlash = 0; },

        hit(ev, st) {
          const p = DV.PAD[ev.pad];
          const x = p.x * W, y = p.y * H, v = ev.vel, hue = st.hue(ev.pad), r0 = SIZE[ev.pad] * S, g = ev.group;
          glow[ev.pad] = Math.max(glow[ev.pad] || 0, v);

          if (g === 'kick') {
            kickFlash = Math.max(kickFlash, v); kickHue = hue;
            rings.push({ x, y, r: r0, vr: 1500 * S * (0.4 + v), life: 1, decay: 1.3, hue, w: 18 * S * (0.3 + v) });
            rings.push({ x, y, r: r0 * 0.6, vr: 900 * S * (0.4 + v), life: 1, decay: 1.4, hue: hue + 30, w: 8 * S * (0.3 + v) });
          } else if (g === 'cymbal' || g === 'ride') {
            const n = ev.zone === 'edge' ? 5 : ev.zone === 'bell' ? 2 : 3;
            for (let i = 0; i < n; i++)
              rings.push({ x, y, r: r0 * (0.8 + i * 0.12), vr: (450 + i * 170) * S * (0.5 + v), life: 1, decay: 0.55 + i * 0.12, hue: hue + i * 14, w: (3 + i) * S * (0.5 + v), wobble: 6 + i * 2 });
            if (ev.zone === 'bell') rings.push({ x, y, r: r0 * 0.3, vr: 250 * S, life: 1, decay: 1.8, hue, w: 12 * S, white: true });
          } else if (g === 'hat') {
            const open = ev.zone && ev.zone.indexOf('open') === 0;
            rings.push({ x, y, r: r0, vr: (open ? 600 : 350) * S * (0.4 + v), life: 1, decay: open ? 1.0 : 2.4, hue, w: 4 * S * (0.4 + v), wobble: open ? 14 : 0 });
          } else {
            const sides = ev.zone === 'rim' ? 6 : ev.zone === 'xstick' ? 3 : 0;
            rings.push({ x, y, r: r0, vr: 750 * S * (0.4 + v), life: 1, decay: 1.5, hue, w: 11 * S * (0.3 + v), sides, rot: U.rand(TAU) });
          }

          const n = Math.round((8 + 40 * v) * (g === 'kick' ? 1.6 : g === 'hat' ? 0.4 : 1));
          for (let i = 0; i < n; i++) {
            const a = Math.random() * TAU, sp = U.rand(150, 750) * S * (0.3 + v);
            parts.push({
              x: x + Math.cos(a) * r0, y: y + Math.sin(a) * r0,
              vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
              life: 1, decay: U.rand(0.7, 1.7), hue: hue + U.rand(-18, 18), size: U.rand(1.5, 4.5) * S,
            });
          }
          if (parts.length > 3000) parts.splice(0, parts.length - 3000);
          if (rings.length > 160) rings.splice(0, rings.length - 160);
        },

        choke(ev) { // grabbing a cymbal kills its rings fast
          for (const r of rings) r.decay *= 4;
        },

        update(dt) {
          for (const r of rings) { r.r += r.vr * dt; r.vr *= Math.exp(-dt * 1.4); r.life -= r.decay * dt; }
          rings = rings.filter((r) => r.life > 0);
          const f = Math.exp(-dt * 2.5);
          for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= f; p.vy *= f; p.life -= p.decay * dt; }
          parts = parts.filter((p) => p.life > 0);
          for (const k in glow) glow[k] *= Math.exp(-dt * 5);
          kickFlash *= Math.exp(-dt * 6);
        },

        draw(ctx, st) {
          U.fade(ctx, W, H, '5,3,14', 0.22, st.dt);
          ctx.globalCompositeOperation = 'lighter';

          if (kickFlash > 0.01) {
            const g = ctx.createRadialGradient(W / 2, H * 0.75, 0, W / 2, H * 0.75, Math.max(W, H) * 0.8);
            g.addColorStop(0, U.hsl(kickHue, 100, 50, 0.16 * kickFlash));
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
          }

          // Resting pad outlines (breathe gently with overall energy)
          for (const p of DV.PADS) {
            const x = p.x * W, y = p.y * H, gl = glow[p.id] || 0, hue = st.hue(p.id);
            const r = SIZE[p.id] * S * (1 + gl * 0.1 + Math.sin(st.t * 1.5 + x) * 0.01);
            ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
            ctx.lineWidth = (2 + gl * 7) * S;
            ctx.strokeStyle = U.hsl(hue, 100, 60, 0.16 + 0.1 * st.energy + gl * 0.8);
            ctx.stroke();
            if (gl > 0.02) { ctx.fillStyle = U.hsl(hue, 100, 55, gl * 0.35); ctx.fill(); }
          }

          for (const r of rings) {
            const a = Math.max(0, r.life);
            ctx.strokeStyle = U.hsl(r.hue, 100, r.white ? 90 : 60, a);
            ctx.lineWidth = r.w * a + S;
            ctx.beginPath();
            if (r.sides) U.polygon(ctx, r.x, r.y, r.r, r.sides, r.rot);
            else if (r.wobble) {
              for (let i = 0; i <= 64; i++) {
                const th = (i / 64) * TAU;
                const rr = r.r * (1 + 0.035 * Math.sin(th * r.wobble + st.t * 9));
                const px = r.x + Math.cos(th) * rr, py = r.y + Math.sin(th) * rr;
                i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
              }
            } else ctx.arc(r.x, r.y, r.r, 0, TAU);
            ctx.stroke();
          }

          for (const p of parts) {
            ctx.fillStyle = U.hsl(p.hue, 100, 65, p.life);
            const s = p.size * (0.4 + p.life);
            ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
          }
        },
      };
    },
  });
})(window.DV);
