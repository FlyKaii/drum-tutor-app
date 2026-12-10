// 9. Orbit Scope — a circular oscilloscope inside a zooming video-feedback loop.
(function (DV) {
  const U = DV.util, TAU = U.TAU;
  const PTS = 360;

  DV.registerScene({
    id: 'orbit',
    name: 'Orbit Scope',
    desc: 'A circular oscilloscope in a feedback loop — each drum has its own waveform',
    create() {
      let W = 1, H = 1, S = 1, R = 1;
      const fb = document.createElement('canvas');
      const fctx = fb.getContext('2d');
      let waves = [], hue = 190, hue2 = 300, rot = 0, zoomKick = 0, spin = 0;

      const wave = (k, amp, decay, speed) => {
        waves.push({ k, amp, decay, life: 1, phase: U.rand(TAU), w: speed * U.sign() });
        if (waves.length > 40) waves.shift();
      };

      return {
        resize(w, h) { W = w; H = h; S = Math.min(w, h) / 1000; R = Math.min(w, h) * 0.28; fb.width = w; fb.height = h; },
        enter() { waves = []; },

        hit(ev, st) {
          const v = ev.vel, hh = st.hue(ev.pad);
          hue = U.lerpHue(hue, hh, 0.7);
          switch (ev.group) {
            case 'kick': wave(U.randInt(2, 3), 0.28 * v, 2.4, 0.5); zoomKick = Math.max(zoomKick, v); break;
            case 'snare': wave(ev.zone === 'xstick' ? 24 : U.randInt(9, 13), 0.13 * v, 3.2, 3); spin += U.sign() * v * 0.04; break;
            case 'tom': wave({ tom1: 6, tom2: 5, tom3: 4 }[ev.pad] || 5, 0.17 * v, 2.2, 1.5); break;
            case 'hat': wave(U.randInt(30, 40), 0.045 * v, 6, 6); break;
            case 'cymbal': wave(U.randInt(16, 22), 0.1 * v, 0.8, 2); hue2 = U.lerpHue(hue2, hh, 0.8); spin += U.sign() * v * 0.03; break;
            case 'ride': wave(ev.zone === 'bell' ? 26 : 14, 0.06 * v, 2, 4); hue2 = U.lerpHue(hue2, hh, 0.4); break;
            default: wave(8, 0.08 * v, 3, 2);
          }
        },
        choke() { for (const w of waves) w.decay *= 3; },

        update(dt, st) {
          for (const w of waves) { w.life *= Math.exp(-w.decay * dt); w.phase += w.w * dt; }
          waves = waves.filter((w) => w.life > 0.01);
          rot += dt * (0.15 + st.energy * 0.3);
          zoomKick *= Math.exp(-dt * 5);
          spin *= Math.exp(-dt * 1.2);
        },

        draw(ctx, st) {
          // Feedback: previous frame, slightly zoomed and rotated, faded
          fctx.globalCompositeOperation = 'copy';
          fctx.drawImage(ctx.canvas, 0, 0);
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
          const z = 1.012 + zoomKick * 0.05 + st.energy * 0.01;
          ctx.save();
          ctx.translate(W / 2, H / 2); ctx.rotate(0.003 + spin); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2);
          ctx.globalAlpha = 0.9;
          ctx.drawImage(fb, 0, 0);
          ctx.restore();
          ctx.globalAlpha = 1;

          ctx.globalCompositeOperation = 'lighter';
          const cx = W / 2, cy = H / 2;
          const disp = (th) => { let s = 0; for (const w of waves) s += w.amp * w.life * Math.sin(w.k * th + w.phase); return s; };

          const ring = (rad, scale, dir, h, lw) => {
            ctx.beginPath();
            for (let i = 0; i <= PTS; i++) {
              const th = (i / PTS) * TAU;
              const r = rad * (1 + disp(th) * scale);
              const a = th + rot * dir;
              const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
              i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
            }
            ctx.strokeStyle = U.hsl(h, 100, 55, 0.25); ctx.lineWidth = lw * 4; ctx.stroke();
            ctx.strokeStyle = U.hsl(h, 100, 75, 0.95); ctx.lineWidth = lw; ctx.stroke();
          };
          const pulse = 1 + st.pulse.kick * 0.12;
          ring(R * pulse, 1, 1, hue, 2.5 * S);
          ring(R * 0.55 * pulse, 1.4, -1.3, hue2, 2 * S);
          ring(R * 1.5 * pulse, 0.5, 0.6, (hue + hue2) / 2 + 30, 1.5 * S);

          const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.5);
          g.addColorStop(0, U.hsl(hue, 100, 70, 0.2 + st.pulse.kick * 0.5));
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
        },
      };
    },
  });
})(window.DV);
