// 6. Synthwave — retro sun, neon grid, mountains for each tom.
(function (DV) {
  const U = DV.util, TAU = U.TAU;
  const RANGES = [
    { pad: 'tom1', x0: -0.02, x1: 0.42, h: 0.17 },
    { pad: 'tom3', x0: 0.58, x1: 1.02, h: 0.19 },
    { pad: 'tom2', x0: 0.28, x1: 0.72, h: 0.08 },
  ];

  DV.registerScene({
    id: 'synthwave',
    name: 'Synthwave',
    desc: 'Kick drives the grid · toms raise the mountains · cymbals shoot stars',
    create() {
      let W = 1, H = 1, S = 1, hy = 1;
      let stars = [], shooting = [], ranges = [], scan = null;
      let gridOff = 0, boost = 0, sunPulse = 0, gridFlash = 0, gridHue = 190, shimmer = 0;
      const mPulse = { tom1: 0, tom2: 0, tom3: 0 };

      function buildScanlines(ctx) {
        const c = document.createElement('canvas'); c.width = 2; c.height = Math.max(3, Math.round(3 * S));
        const cc = c.getContext('2d'); cc.fillStyle = 'rgba(0,0,0,0.22)'; cc.fillRect(0, 0, 2, 1);
        scan = ctx.createPattern(c, 'repeat');
      }

      return {
        resize(w, h) {
          W = w; H = h; S = Math.min(w, h) / 1000; hy = H * 0.6; scan = null;
          stars = Array.from({ length: 220 }, () => ({ x: Math.random() * W, y: Math.random() * hy * 0.9, s: U.rand(0.5, 2) * S, tw: 0, b: U.rand(0.2, 0.7) }));
          ranges = RANGES.map((r) => {
            const pts = [], n = 16;
            for (let i = 0; i <= n; i++) {
              const t = i / n, env = Math.sin(t * Math.PI);
              pts.push({ x: U.lerp(r.x0, r.x1, t) * W, h: (i === 0 || i === n ? 0 : env * U.rand(0.35, 1)) * r.h * H });
            }
            return { pad: r.pad, pts };
          });
        },
        enter() { shooting = []; },

        hit(ev, st) {
          const v = ev.vel, hue = st.hue(ev.pad);
          switch (ev.group) {
            case 'kick': boost += v * 1.4; sunPulse = Math.max(sunPulse, v); break;
            case 'snare': gridFlash = Math.max(gridFlash, v); gridHue = hue; break;
            case 'tom': mPulse[ev.pad] = Math.max(mPulse[ev.pad], v); break;
            case 'cymbal': {
              const n = ev.zone === 'edge' ? 3 : 1;
              for (let i = 0; i < n; i++) {
                const dir = ev.pad === 'crash1' ? 1 : -1;
                shooting.push({ x: dir > 0 ? U.rand(-0.1, 0.4) * W : U.rand(0.6, 1.1) * W, y: U.rand(0.03, 0.3) * H, vx: dir * U.rand(900, 1500) * S, vy: U.rand(150, 350) * S, life: 1, hue });
              }
              break;
            }
            case 'ride': shimmer = Math.max(shimmer, v * (ev.zone === 'bell' ? 1 : 0.5)); break;
            default:
              for (let i = 0; i < 30 * v + 8; i++) stars[(Math.random() * stars.length) | 0].tw = v;
          }
        },

        update(dt, st) {
          boost *= Math.exp(-dt * 2.5);
          gridOff += dt * (0.5 + st.energy * 0.8 + boost * 2.5);
          sunPulse *= Math.exp(-dt * 5); gridFlash *= Math.exp(-dt * 4); shimmer *= Math.exp(-dt * 3);
          for (const k in mPulse) mPulse[k] *= Math.exp(-dt * 3.5);
          for (const s of stars) s.tw *= Math.exp(-dt * 4);
          for (const s of shooting) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt * 0.9; }
          shooting = shooting.filter((s) => s.life > 0);
        },

        draw(ctx, st) {
          if (!scan) buildScanlines(ctx);
          const hs = st.hueShift;
          ctx.globalCompositeOperation = 'source-over';
          // Sky
          const sky = ctx.createLinearGradient(0, 0, 0, hy);
          sky.addColorStop(0, U.hsl(260 + hs, 80, 4));
          sky.addColorStop(0.55, U.hsl(275 + hs, 75, 12));
          sky.addColorStop(0.85, U.hsl(300 + hs, 65, 24));
          sky.addColorStop(1, U.hsl(330 + hs, 85, 45));
          ctx.fillStyle = sky; ctx.fillRect(0, 0, W, hy);

          // Stars
          for (const s of stars) {
            ctx.fillStyle = `rgba(255,255,255,${Math.min(1, s.b * (0.6 + 0.4 * Math.sin(st.t * 2 + s.x)) + s.tw)})`;
            const z = s.s * (1 + s.tw * 2);
            ctx.fillRect(s.x - z / 2, s.y - z / 2, z, z);
          }

          // Sun
          const R = Math.min(W, H) * 0.25 * (1 + 0.07 * sunPulse), sx = W / 2, sy = hy - R * 0.32;
          ctx.globalCompositeOperation = 'lighter';
          const glow = ctx.createRadialGradient(sx, sy, R * 0.6, sx, sy, R * (2 + shimmer));
          glow.addColorStop(0, U.hsl(330 + hs, 100, 60, 0.35 + 0.35 * sunPulse + shimmer * 0.3));
          glow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = glow; ctx.fillRect(0, 0, W, hy);
          ctx.globalCompositeOperation = 'source-over';
          const sun = ctx.createLinearGradient(0, sy - R, 0, sy + R);
          sun.addColorStop(0, U.hsl(50 + hs, 100, 65 + 15 * shimmer));
          sun.addColorStop(0.5, U.hsl(20 + hs, 100, 60));
          sun.addColorStop(1, U.hsl(320 + hs, 100, 55));
          ctx.save();
          ctx.beginPath(); ctx.rect(0, 0, W, hy); ctx.clip();
          ctx.fillStyle = sun; ctx.beginPath(); ctx.arc(sx, sy, R, 0, TAU); ctx.fill();
          // Stripe cut-outs (painted with the same sky gradient), drifting down
          ctx.fillStyle = sky;
          const ph = (st.t * 0.25) % 1;
          for (let i = 0; i < 8; i++) {
            const t = (i + ph) / 8;
            const y = sy + R * (0.05 + t * 0.95);
            ctx.fillRect(sx - R - 2, y, R * 2 + 4, Math.max(1, R * 0.11 * t));
          }
          ctx.restore();

          // Shooting stars
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          for (const s of shooting) {
            const tx = s.x - s.vx * 0.18, ty = s.y - s.vy * 0.18;
            const g = ctx.createLinearGradient(tx, ty, s.x, s.y);
            g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, U.hsl(s.hue, 100, 85, s.life));
            ctx.strokeStyle = g; ctx.lineWidth = 3 * S;
            ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(s.x, s.y); ctx.stroke();
          }

          // Mountains (back to front: the middle range is lowest and sits in front of the sun)
          for (const r of ranges) {
            const p = mPulse[r.pad], hue = st.hue(r.pad);
            ctx.globalCompositeOperation = 'source-over';
            ctx.beginPath(); ctx.moveTo(r.pts[0].x, hy);
            for (const q of r.pts) ctx.lineTo(q.x, hy - q.h * (1 + 0.7 * p));
            ctx.lineTo(r.pts[r.pts.length - 1].x, hy); ctx.closePath();
            ctx.fillStyle = U.hsl(275 + hs, 70, 6 + 8 * p); ctx.fill();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = U.hsl(hue, 100, 55 + 25 * p, 0.35 + 0.65 * p);
            ctx.lineWidth = (1.5 + 4 * p) * S; ctx.stroke();
          }

          // Ground
          ctx.globalCompositeOperation = 'source-over';
          const gnd = ctx.createLinearGradient(0, hy, 0, H);
          gnd.addColorStop(0, U.hsl(285 + hs, 80, 10)); gnd.addColorStop(1, '#030008');
          ctx.fillStyle = gnd; ctx.fillRect(0, hy, W, H - hy);
          ctx.globalCompositeOperation = 'lighter';
          const fg = ctx.createRadialGradient(W / 2, hy, 0, W / 2, hy, W * 0.55);
          fg.addColorStop(0, U.hsl(320 + hs, 100, 55, 0.25 + 0.4 * st.pulse.kick));
          fg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = fg; ctx.fillRect(0, hy, W, H - hy);

          // Grid
          const gHue = U.lerpHue(310 + hs, gridHue, gridFlash);
          const gl = 55 + 25 * gridFlash, lw = (1.5 + 2.5 * st.pulse.kick + gridFlash) * S;
          const vg = ctx.createLinearGradient(0, hy, 0, H);
          vg.addColorStop(0, U.hsl(gHue, 100, gl, 0)); vg.addColorStop(0.25, U.hsl(gHue, 100, gl, 0.5)); vg.addColorStop(1, U.hsl(gHue, 100, gl, 1));
          ctx.strokeStyle = vg; ctx.lineWidth = lw;
          ctx.beginPath();
          for (let j = -24; j <= 24; j++) { ctx.moveTo(W / 2 + j * W * 0.004, hy); ctx.lineTo(W / 2 + j * W * 0.09, H); }
          const frac = gridOff % 1;
          for (let i = 0; i < 40; i++) {
            const zz = (i + 1 - frac) * 0.5;
            const y = hy + ((H - hy) * 0.35) / zz;
            if (y > H || y < hy + 1) continue;
            ctx.moveTo(0, y); ctx.lineTo(W, y);
          }
          ctx.stroke();

          // Horizon line
          ctx.fillStyle = U.hsl(gHue, 100, 75, 0.6 + 0.4 * gridFlash);
          ctx.fillRect(0, hy - S, W, (2 + 3 * gridFlash) * S);

          // CRT scanlines
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = scan; ctx.fillRect(0, 0, W, H);
        },
      };
    },
  });
})(window.DV);
