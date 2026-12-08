// 5. Kaleidoscope — every hit drops a shape into an 8-fold mirror.
(function (DV) {
  const U = DV.util, TAU = U.TAU;
  const N = 8, WEDGE = Math.PI / N;
  const TOM_A = { tom1: 0.2, tom2: 0.5, tom3: 0.8 };

  function drawShape(ctx, s) {
    const r = s.size;
    ctx.beginPath();
    switch (s.type) {
      case 'ring': ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); break;
      case 'dot': ctx.arc(0, 0, r, 0, TAU); ctx.fill(); break;
      case 'tri': U.polygon(ctx, 0, 0, r, 3); ctx.stroke(); break;
      case 'square': U.polygon(ctx, 0, 0, r, 4, Math.PI / 4); ctx.stroke(); break;
      case 'diamond': ctx.moveTo(0, -r * 1.4); ctx.lineTo(r * 0.6, 0); ctx.lineTo(0, r * 1.4); ctx.lineTo(-r * 0.6, 0); ctx.closePath(); ctx.fill(); break;
      case 'star':
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * TAU, rr = i % 2 ? r * 0.35 : r;
          i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(rr, 0);
        }
        ctx.closePath(); ctx.stroke(); break;
      case 'spikes':
        for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        ctx.stroke(); break;
    }
  }

  DV.registerScene({
    id: 'kaleidoscope',
    name: 'Kaleidoscope',
    desc: 'Every hit drops a shape into an eight-fold mirror',
    create() {
      let W = 1, H = 1, S = 1, R = 1;
      let shapes = [], rot = 0, rotV = 0, coreHue = 300, core = 0;

      const add = (o) => {
        shapes.push(Object.assign({ r: 0, a: U.rand(0.05, 0.95) * WEDGE, vr: 0, va: 0, rot: U.rand(TAU), vrot: U.rand(-2, 2), life: 1, decay: 0.6, grow: 0 }, o));
        if (shapes.length > 140) shapes.shift();
      };

      return {
        resize(w, h) { W = w; H = h; S = Math.min(w, h) / 1000; R = Math.hypot(W, H) / 2; },
        enter() { shapes = []; },

        hit(ev, st) {
          const v = ev.vel, hue = st.hue(ev.pad);
          core = Math.max(core, v * (ev.group === 'kick' ? 1 : 0.4)); coreHue = U.lerpHue(coreHue, hue, 0.5);
          switch (ev.group) {
            case 'kick':
              add({ type: 'ring', r: 40 * S, a: WEDGE * 0.5, vr: 700 * S * (0.5 + v), size: 30 * S * (0.5 + v), grow: 160 * S, hue, lw: 6 * S * (0.4 + v), decay: 0.7 });
              break;
            case 'snare':
              for (let i = 0; i < (ev.zone === 'xstick' ? 1 : 3); i++)
                add({ type: 'tri', r: U.rand(0.1, 0.45) * R, vr: 220 * S, va: U.rand(-0.3, 0.3), size: U.rand(20, 45) * S * (0.5 + v), hue: hue + i * 15, lw: 3 * S, vrot: U.rand(-4, 4), decay: 0.9 });
              rotV += U.sign() * v * 0.6;
              break;
            case 'tom':
              add({ type: 'square', r: U.rand(0.12, 0.3) * R, a: (TOM_A[ev.pad] || 0.5) * WEDGE, vr: 320 * S, size: 34 * S * (0.5 + v), grow: 40 * S, hue, lw: 4 * S, decay: 0.8 });
              break;
            case 'hat':
              for (let i = 0; i < 4; i++)
                add({ type: 'dot', r: U.rand(0.25, 0.8) * R, vr: U.rand(-60, 60) * S, size: U.rand(3, 7) * S * (0.6 + v), hue: hue + U.rand(-20, 20), decay: 1.8 });
              break;
            case 'cymbal':
              add({ type: ev.zone === 'edge' ? 'spikes' : 'star', r: U.rand(0.35, 0.6) * R, vr: 120 * S, size: 70 * S * (0.5 + v), grow: 120 * S, hue, lw: 3 * S, vrot: U.rand(-1, 1), decay: 0.45 });
              add({ type: 'ring', r: 0, a: WEDGE * 0.5, vr: 900 * S, size: 10 * S, grow: 30 * S, hue: hue + 40, lw: 2 * S, decay: 0.6 });
              break;
            case 'ride':
              add({ type: 'diamond', r: U.rand(0.2, 0.7) * R, vr: 90 * S, size: (ev.zone === 'bell' ? 22 : 12) * S * (0.5 + v), hue, decay: 1.0, vrot: 1.5 });
              break;
            default:
              add({ type: 'dot', r: U.rand(0.1, 0.6) * R, vr: 150 * S, size: 12 * S * (0.5 + v), hue, decay: 1 });
          }
        },

        update(dt, st) {
          rot += (0.06 + st.energy * 0.35 + rotV) * dt;
          rotV *= Math.exp(-dt * 1.8);
          core *= Math.exp(-dt * 4);
          for (const s of shapes) {
            s.r += s.vr * dt; s.a += s.va * dt; s.rot += s.vrot * dt; s.size += s.grow * dt; s.life -= s.decay * dt;
            if (s.a < 0 || s.a > WEDGE) { s.va = -s.va; s.a = U.clamp(s.a, 0, WEDGE); }
          }
          shapes = shapes.filter((s) => s.life > 0 && s.r < R * 1.2);
        },

        draw(ctx, st) {
          U.fade(ctx, W, H, '4,0,12', 0.14, st.dt);
          ctx.globalCompositeOperation = 'lighter';
          const cx = W / 2, cy = H / 2, z = 1 + st.pulse.kick * 0.08;

          // glowing core
          const cr = (60 + 160 * core) * S;
          const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cr * 2.5);
          g.addColorStop(0, U.hsl(coreHue, 100, 70, 0.25 + core * 0.6));
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g; ctx.fillRect(cx - cr * 2.5, cy - cr * 2.5, cr * 5, cr * 5);

          ctx.lineJoin = 'round';
          for (const s of shapes) {
            const a = Math.min(1, s.life * 1.5);
            ctx.strokeStyle = U.hsl(s.hue, 100, 62, a);
            ctx.fillStyle = U.hsl(s.hue, 100, 62, a);
            ctx.lineWidth = s.lw || 2 * S;
            const px = Math.cos(s.a) * s.r, py = Math.sin(s.a) * s.r;
            const crt = Math.cos(s.rot), srt = Math.sin(s.rot);
            for (let k = 0; k < N; k++) {
              const th = rot + (k / N) * TAU, c = Math.cos(th), sn = Math.sin(th);
              for (let f = 1; f >= -1; f -= 2) {
                // M = T(c) * R(th) * Z * Flip(f) * T(p) * R(shape.rot)
                const a11 = z * c, a12 = -z * sn * f, a21 = z * sn, a22 = z * c * f;
                ctx.setTransform(
                  a11 * crt + a12 * srt, a21 * crt + a22 * srt,
                  -a11 * srt + a12 * crt, -a21 * srt + a22 * crt,
                  cx + a11 * px + a12 * py, cy + a21 * px + a22 * py
                );
                drawShape(ctx, s);
              }
            }
          }
          ctx.setTransform(1, 0, 0, 1, 0, 0);
        },
      };
    },
  });
})(window.DV);
