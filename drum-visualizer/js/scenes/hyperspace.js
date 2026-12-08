// 2. Hyperspace — a starfield; the kick punches you into warp.
(function (DV) {
  const U = DV.util, TAU = U.TAU;
  const N = 1100;
  const TOM_DIR = { tom1: -2.4, tom2: -0.75, tom3: 1.3 };

  DV.registerScene({
    id: 'hyperspace',
    name: 'Hyperspace',
    desc: 'Kick = warp drive · snare = colour shift · cymbals = nebulae',
    create() {
      let W = 1, H = 1, S = 1, cx = 0, cy = 0, aspect = 1.7;
      let stars = [], nebulae = [];
      let speed = 0.2, boost = 0, roll = 0, rollV = 0, tint = 0, tintHue = 0, flash = 0, flashHue = 0;

      const spawn = (s, far) => {
        s.x = U.rand(-1, 1) * aspect; s.y = U.rand(-1, 1);
        s.z = far ? U.rand(0.75, 1) : U.rand(0.03, 1);
        s.hue = -1; s.life = 0; s.tw = 0;
      };

      return {
        resize(w, h) {
          W = w; H = h; S = Math.min(w, h) / 1000; cx = W / 2; cy = H / 2; aspect = W / H;
          if (!stars.length) for (let i = 0; i < N; i++) { const s = {}; spawn(s, false); stars.push(s); }
        },
        enter() { nebulae = []; boost = 0; },

        hit(ev, st) {
          const v = ev.vel, hue = st.hue(ev.pad);
          switch (ev.group) {
            case 'kick':
              boost += v * 2.4; flash = Math.max(flash, v * 0.45); flashHue = hue;
              break;
            case 'snare':
              tint = Math.max(tint, v); tintHue = hue;
              flash = Math.max(flash, v * (ev.zone === 'xstick' ? 0.1 : 0.3)); flashHue = hue;
              rollV += U.sign() * v * (ev.zone === 'rim' ? 1.4 : 0.7);
              break;
            case 'tom': {
              const dir = TOM_DIR[ev.pad] || 0, n = Math.round(30 + 50 * v);
              for (let i = 0; i < n; i++) {
                const s = stars[(Math.random() * N) | 0];
                const a = dir + U.rand(-0.5, 0.5), d = U.rand(0.05, 0.9);
                s.x = Math.cos(a) * d; s.y = Math.sin(a) * d; s.z = U.rand(0.5, 1);
                s.hue = hue + U.rand(-15, 15); s.life = 1;
              }
              boost += v * 0.4;
              break;
            }
            case 'hat': {
              const n = Math.round(20 + 60 * v);
              for (let i = 0; i < n; i++) stars[(Math.random() * N) | 0].tw = v;
              break;
            }
            case 'cymbal':
              nebulae.push({
                x: U.rand(0.15, 0.85) * W, y: U.rand(0.15, 0.85) * H, hue, life: 1, a: v,
                r: U.rand(0.35, 0.6) * Math.max(W, H) * (ev.zone === 'edge' ? 1.35 : 1),
              });
              if (nebulae.length > 8) nebulae.shift();
              boost += v * 0.6;
              break;
            case 'ride':
              rollV += (ev.zone === 'bell' ? 0.6 : 0.2) * v;
              if (ev.zone === 'bell') { flash = Math.max(flash, v * 0.25); flashHue = hue; }
              for (let i = 0; i < 20; i++) stars[(Math.random() * N) | 0].tw = v * 0.7;
              break;
            default:
              tint = Math.max(tint, v * 0.6); tintHue = hue;
          }
        },

        update(dt, st) {
          boost *= Math.exp(-dt * 2.2);
          speed = 0.16 + st.energy * 0.4 + boost;
          roll += (rollV + 0.04) * dt; rollV *= Math.exp(-dt * 1.6);
          tint *= Math.exp(-dt * 2.5); flash *= Math.exp(-dt * 7);
          const dz = speed * dt, twd = Math.exp(-dt * 4);
          for (const s of stars) {
            s.z -= dz;
            if (s.z < 0.02) spawn(s, true);
            s.tw *= twd; if (s.life > 0) s.life -= dt * 0.5;
          }
          for (const n of nebulae) n.life -= dt * 0.45;
          nebulae = nebulae.filter((n) => n.life > 0);
        },

        draw(ctx, st) {
          U.fade(ctx, W, H, '0,0,4', 0.5, st.dt);
          ctx.globalCompositeOperation = 'lighter';

          for (const n of nebulae) {
            const a = n.a * Math.sin(Math.PI * Math.min(1, n.life * 1.2)) * 0.4;
            const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
            g.addColorStop(0, U.hsl(n.hue, 100, 55, a));
            g.addColorStop(0.5, U.hsl(n.hue + 40, 100, 40, a * 0.4));
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
          }

          const f = Math.min(W, H) * 0.55, cr = Math.cos(roll), sr = Math.sin(roll);
          const tail = Math.min(0.6, speed * 0.09 + 0.004);
          ctx.lineCap = 'round';
          for (const s of stars) {
            const x = s.x * cr - s.y * sr, y = s.x * sr + s.y * cr;
            const z2 = s.z + tail;
            const sx = cx + (x / s.z) * f, sy = cy + (y / s.z) * f;
            if (sx < -50 || sx > W + 50 || sy < -50 || sy > H + 50) continue;
            const tx = cx + (x / z2) * f, ty = cy + (y / z2) * f;
            const near = 1 - s.z;
            const a = Math.min(1, near * 1.3 + s.tw);
            if (s.life > 0) ctx.strokeStyle = U.hsl(s.hue, 100, 60, a);
            else if (tint > 0.05) ctx.strokeStyle = U.hsl(tintHue, 100, 100 - 45 * tint, a);
            else ctx.strokeStyle = `rgba(220,230,255,${a})`;
            ctx.lineWidth = (0.6 + 3 * near * near + s.tw * 2) * S * 1.4;
            ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(sx, sy); ctx.stroke();
          }

          if (flash > 0.01) {
            const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.7);
            g.addColorStop(0, U.hsl(flashHue, 100, 85, flash));
            g.addColorStop(0.4, U.hsl(flashHue, 100, 50, flash * 0.3));
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
          }
        },
      };
    },
  });
})(window.DV);
