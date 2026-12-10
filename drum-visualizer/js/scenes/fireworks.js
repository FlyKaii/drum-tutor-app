// 4. Fireworks — crashes launch shells, snare crackles, kick fires the fountain.
(function (DV) {
  const U = DV.util, TAU = U.TAU;
  const MAX = 3500;

  DV.registerScene({
    id: 'fireworks',
    name: 'Fireworks',
    desc: 'Crashes launch shells · toms burst in rings · kick lights the fountain',
    create() {
      let W = 1, H = 1, S = 1;
      let parts = [], flashes = [], trails = [], ground = 0, groundHue = 330;

      function burst(x, y, n, hue, speed, o = {}) {
        for (let i = 0; i < n; i++) {
          const a = o.ring ? (i / n) * TAU + (o.rot || 0) : Math.random() * TAU;
          const sp = o.ring ? speed * U.rand(0.95, 1.05) : speed * Math.sqrt(Math.random());
          const spread = o.cone ? o.dir + U.rand(-o.cone, o.cone) : a;
          parts.push({
            x, y, vx: Math.cos(spread) * sp, vy: Math.sin(spread) * sp,
            life: 1, decay: (o.decay || 0.7) * U.rand(0.75, 1.25), hue: hue + U.rand(-12, 12),
            g: o.g === undefined ? 260 * S : o.g, drag: o.drag || 1.1, size: (o.size || 2.4) * S, sparkle: !!o.sparkle,
          });
        }
        if (parts.length > MAX) parts.splice(0, parts.length - MAX);
      }
      const flash = (x, y, r, hue, a) => flashes.push({ x, y, r, hue, a, life: 1 });
      const trail = (x, y, hue) => trails.push({ x0: x + U.rand(-30, 30) * S, y0: H, x1: x, y1: y, hue, life: 1 });

      return {
        resize(w, h) { W = w; H = h; S = Math.min(w, h) / 1000; },
        enter() { parts = []; flashes = []; trails = []; },

        hit(ev, st) {
          const v = ev.vel, hue = st.hue(ev.pad);
          switch (ev.group) {
            case 'cymbal': {
              const left = ev.pad === 'crash1';
              const x = (left ? U.rand(0.12, 0.45) : U.rand(0.55, 0.88)) * W, y = U.rand(0.14, 0.38) * H;
              trail(x, y, hue);
              if (ev.zone === 'edge') { // willow: long hanging gold-tinted streamers
                burst(x, y, Math.round(140 + 140 * v), hue, 650 * S * (0.4 + v), { decay: 0.32, drag: 2.2, g: 110 * S, size: 2.2 });
                burst(x, y, 50, 45, 400 * S * (0.4 + v), { decay: 0.4, drag: 2.5, g: 90 * S, sparkle: true, size: 1.6 });
              } else {
                burst(x, y, Math.round(110 + 120 * v), hue, 720 * S * (0.4 + v), { decay: 0.55 });
                burst(x, y, 40, hue + 60, 360 * S * (0.4 + v), { decay: 0.8, sparkle: true, size: 1.6 });
              }
              flash(x, y, 260 * S * (0.5 + v), hue, v);
              break;
            }
            case 'tom': {
              const cx = { tom1: 0.38, tom2: 0.5, tom3: 0.62 }[ev.pad] || 0.5;
              const x = (cx + U.rand(-0.06, 0.06)) * W, y = U.rand(0.42, 0.6) * H;
              trail(x, y, hue);
              burst(x, y, 40, hue, 420 * S * (0.4 + v), { ring: true, rot: U.rand(TAU), decay: 0.9, size: 3 });
              burst(x, y, 16, hue + 30, 200 * S * (0.4 + v), { ring: true, decay: 1.1, size: 2 });
              flash(x, y, 150 * S * (0.5 + v), hue, v * 0.8);
              break;
            }
            case 'snare': {
              const x = U.rand(0.25, 0.75) * W, y = U.rand(0.3, 0.55) * H;
              const n = ev.zone === 'xstick' ? 18 : Math.round(40 + 50 * v);
              burst(x, y, n, hue, 650 * S * (0.4 + v), { decay: 1.7, sparkle: true, size: 2, g: 150 * S });
              flash(x, y, 120 * S * (0.5 + v), ev.zone === 'rim' ? hue + 180 : hue, v);
              break;
            }
            case 'kick': {
              ground = Math.max(ground, v); groundHue = hue;
              burst(W / 2, H, Math.round(30 + 60 * v), hue, 1300 * S * (0.45 + v * 0.6), { cone: 0.32, dir: -Math.PI / 2, g: 900 * S, decay: 0.75, drag: 0.6, size: 3 });
              for (const p of parts) p.vy -= 140 * S * v;
              break;
            }
            case 'ride': {
              const x = U.rand(0.6, 0.92) * W, y = U.rand(0.1, 0.3) * H;
              if (ev.zone === 'bell') {
                burst(x, y, 28, 48, 300 * S * (0.4 + v), { ring: true, decay: 1.1, size: 2.5 });
                flash(x, y, 120 * S, 50, v);
              } else burst(x, y, Math.round(10 + 20 * v), hue, 260 * S * (0.4 + v), { decay: 1.3, sparkle: true, size: 1.8, g: 80 * S });
              break;
            }
            case 'hat': {
              if (ev.pad === 'hhpedal') {
                burst(W * 0.15, H, 18, hue, 700 * S * (0.4 + v), { cone: 0.25, dir: -Math.PI / 2 + 0.2, g: 900 * S, decay: 1.1, size: 2 });
                break;
              }
              const n = Math.round(4 + 12 * v);
              for (let i = 0; i < n; i++)
                burst(U.rand(0.05, 0.95) * W, U.rand(0.02, 0.3) * H, 1, hue, 40 * S, { decay: 0.9, sparkle: true, size: 2, g: 60 * S });
              break;
            }
            default: {
              const x = U.rand(0.2, 0.8) * W, y = U.rand(0.2, 0.5) * H;
              burst(x, y, 50, hue, 450 * S * (0.4 + v), { decay: 0.9 });
              flash(x, y, 120 * S, hue, v * 0.7);
            }
          }
        },

        choke() { for (const p of parts) p.decay *= 3; },

        update(dt) {
          for (const p of parts) {
            const f = Math.exp(-dt * p.drag);
            p.vx *= f; p.vy = p.vy * f + p.g * dt;
            p.x += p.vx * dt; p.y += p.vy * dt;
            p.life -= p.decay * dt;
          }
          parts = parts.filter((p) => p.life > 0 && p.y < H + 20);
          for (const f of flashes) f.life -= dt * 4;
          flashes = flashes.filter((f) => f.life > 0);
          for (const t of trails) t.life -= dt * 3;
          trails = trails.filter((t) => t.life > 0);
          ground *= Math.exp(-dt * 5);
        },

        draw(ctx, st) {
          U.fade(ctx, W, H, '2,2,9', 0.2, st.dt);
          ctx.globalCompositeOperation = 'lighter';

          if (ground > 0.01) {
            const gr = Math.min(W * 0.5, H * 0.6);
            const g = ctx.createRadialGradient(W / 2, H, 0, W / 2, H, gr);
            g.addColorStop(0, U.hsl(groundHue, 100, 60, 0.6 * ground));
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g; ctx.fillRect(W / 2 - gr, H - gr, gr * 2, gr);
          }

          ctx.lineCap = 'round';
          for (const t of trails) {
            const g = ctx.createLinearGradient(t.x0, t.y0, t.x1, t.y1);
            g.addColorStop(0, 'rgba(0,0,0,0)');
            g.addColorStop(1, U.hsl(t.hue, 100, 80, t.life));
            ctx.strokeStyle = g; ctx.lineWidth = 3 * S;
            ctx.beginPath(); ctx.moveTo(t.x0, t.y0); ctx.lineTo(t.x1, t.y1); ctx.stroke();
          }

          for (const f of flashes) {
            const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
            g.addColorStop(0, U.hsl(f.hue, 100, 92, f.a * f.life));
            g.addColorStop(0.3, U.hsl(f.hue, 100, 60, f.a * f.life * 0.4));
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g; ctx.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
          }

          for (const p of parts) {
            let a = p.life;
            if (p.sparkle) a *= Math.random() < 0.5 ? 1 : 0.15;
            ctx.strokeStyle = U.hsl(p.hue, 100, 50 + 35 * p.life, a);
            ctx.lineWidth = p.size * (0.5 + p.life * 0.5);
            ctx.beginPath(); ctx.moveTo(p.x - p.vx * 0.025, p.y - p.vy * 0.025); ctx.lineTo(p.x, p.y); ctx.stroke();
          }
        },
      };
    },
  });
})(window.DV);
