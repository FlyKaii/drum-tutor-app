// 8. Lava Lamp — one glowing blob per drum; hits swell and shove them, and they melt together.
(function (DV) {
  const U = DV.util;

  DV.registerScene({
    id: 'lava',
    name: 'Lava Lamp',
    desc: 'One molten blob per drum — they swell, collide and merge as you play',
    create() {
      let W = 1, H = 1, fw = 200, fh = 112;
      const off = document.createElement('canvas');
      const octx = off.getContext('2d');
      let img = null, blobs = [];

      const makeBlobs = () => DV.PADS.map((p) => ({
        pad: p.id, hx: p.x, hy: p.y, x: p.x, y: p.y, vx: 0, vy: 0,
        r0: p.group === 'kick' ? 0.115 : p.id === 'hhpedal' ? 0.055 : 0.075,
        boost: 0, ph: Math.random() * 10, rgb: [0, 0, 0],
      }));

      return {
        resize(w, h) {
          W = w; H = h;
          fw = 240; fh = Math.max(60, Math.round((fw * h) / w));
          off.width = fw; off.height = fh;
          img = octx.createImageData(fw, fh);
          if (!blobs.length) blobs = makeBlobs();
        },
        enter() {},

        hit(ev) {
          const v = ev.vel;
          for (const b of blobs) {
            if (b.pad === ev.pad) {
              b.boost = Math.min(1.6, Math.max(b.boost, v) + v * 0.2);
              const a = Math.random() * U.TAU, f = 0.25 * v;
              b.vx += Math.cos(a) * f; b.vy += Math.sin(a) * f;
            } else if (ev.group === 'kick') b.boost = Math.min(1.6, b.boost + v * 0.18);
          }
        },

        update(dt, st) {
          for (const b of blobs) {
            b.ph += dt;
            // spring toward home (the pad's spot) + slow wander
            b.vx += ((b.hx - b.x) * 0.5 + Math.sin(b.ph * 0.7) * 0.03) * dt;
            b.vy += ((b.hy - b.y) * 0.5 + Math.cos(b.ph * 0.53) * 0.03 - b.boost * 0.05) * dt;
            const f = Math.exp(-dt * 0.9);
            b.vx *= f; b.vy *= f;
            b.x += b.vx * dt; b.y += b.vy * dt;
            if (b.x < 0.02 || b.x > 0.98) { b.vx *= -0.8; b.x = U.clamp(b.x, 0.02, 0.98); }
            if (b.y < 0.02 || b.y > 0.98) { b.vy *= -0.8; b.y = U.clamp(b.y, 0.02, 0.98); }
            b.boost *= Math.exp(-dt * 2.2);
            b.rgb = U.hslToRgb(st.hue(b.pad), 1, 0.5 + 0.12 * Math.min(1, b.boost));
          }
        },

        draw(ctx, st) {
          const d = img.data, nb = blobs.length;
          const bx = new Float32Array(nb), by = new Float32Array(nb), br = new Float32Array(nb);
          const kr = new Float32Array(nb), kg = new Float32Array(nb), kb = new Float32Array(nb);
          for (let i = 0; i < nb; i++) {
            const b = blobs[i];
            kr[i] = b.rgb[0]; kg[i] = b.rgb[1]; kb[i] = b.rgb[2];
            bx[i] = b.x * fw; by[i] = b.y * fh;
            const r = b.r0 * fh * (1 + 1.1 * b.boost + 0.04 * Math.sin(b.ph * 2));
            br[i] = r * r;
          }
          const bgR = 8, bgG = 3, bgB = 18;
          let k = 0;
          for (let y = 0; y < fh; y++) {
            for (let x = 0; x < fw; x++) {
              let sum = 0, cr = 0, cg = 0, cb = 0;
              for (let i = 0; i < nb; i++) {
                const dx = x - bx[i], dy = y - by[i];
                const w = br[i] / (dx * dx + dy * dy + 1);
                sum += w;
                cr += w * kr[i]; cg += w * kg[i]; cb += w * kb[i];
              }
              const inv = 1 / sum;
              cr *= inv; cg *= inv; cb *= inv;
              // Blend smoothly from outer halo to molten interior (avoids jaggy low-res edges)
              const t = sum <= 0.82 ? 0 : sum >= 1.06 ? 1 : ((sum - 0.82) / 0.24) ** 2 * (3 - 2 * ((sum - 0.82) / 0.24));
              const halo = Math.min(0.55, sum * sum * 0.5);
              let R = bgR + cr * halo, G = bgG + cg * halo, B = bgB + cb * halo;
              if (t > 0) {
                const rim = Math.exp(-Math.abs(sum - 1) * 4) * 0.5;
                const core = Math.min(1.25, 0.8 + Math.max(0, sum - 1) * 0.15);
                R += (cr * core + 255 * rim - R) * t;
                G += (cg * core + 255 * rim - G) * t;
                B += (cb * core + 255 * rim - B) * t;
              }
              d[k] = R > 255 ? 255 : R; d[k + 1] = G > 255 ? 255 : G; d[k + 2] = B > 255 ? 255 : B; d[k + 3] = 255;
              k += 4;
            }
          }
          octx.putImageData(img, 0, 0);
          ctx.globalCompositeOperation = 'source-over';
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(off, 0, 0, W, H);
          // soft vignette
          const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
          v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.6)');
          ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
        },
      };
    },
  });
})(window.DV);
