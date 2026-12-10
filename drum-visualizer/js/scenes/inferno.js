// 10. Inferno — a live flame simulation. Your playing is the fuel.
//   kick    = the whole fire roars up
//   snare   = fireballs that rise and burn out
//   toms    = flame jets from the floor
//   hats    = embers; cymbals = burst of sparks + magic-coloured fire
(function (DV) {
  const U = DV.util, TAU = U.TAU;
  const STEP = 1 / 120; // two simulation steps per frame: flames climb fast enough to feel instant
  const FIRE = [
    [0.0, 0, 0, 0], [0.16, 50, 3, 0], [0.32, 140, 18, 0], [0.48, 215, 55, 0],
    [0.62, 255, 120, 8], [0.76, 255, 190, 40], [0.9, 255, 238, 140], [1.0, 255, 255, 230],
  ];
  const TOM_X = { tom1: 0.32, tom2: 0.5, tom3: 0.7 };

  DV.registerScene({
    id: 'inferno',
    name: 'Inferno',
    desc: 'A living fire fed by your playing — kick roars, snare throws fireballs, toms shoot jets',
    create() {
      let W = 1, H = 1, S = 1, fw = 0, fh = 0, CH = 0;
      let heat, next, cool, img, coolOff = 0, acc = 0;
      const off = document.createElement('canvas');
      const octx = off.getContext('2d');
      const pal = new Uint8ClampedArray(256 * 3);
      const basePal = new Float32Array(256 * 3);
      let palTint = -1, palHue = -1, simT = 0;
      let surge = 0, tint = 0, tintHue = 210, flash = 0, flashHue = 30, wind = 0, windT = 0;
      let jets = [], embers = [], balls = [];

      // Fire palette (black → red → orange → yellow → white)
      for (let i = 0; i < 256; i++) {
        const t = i / 255;
        let k = 0; while (k < FIRE.length - 2 && FIRE[k + 1][0] < t) k++;
        const a = FIRE[k], b = FIRE[k + 1], f = U.clamp((t - a[0]) / (b[0] - a[0]));
        for (let c = 0; c < 3; c++) basePal[i * 3 + c] = a[c + 1] + (b[c + 1] - a[c + 1]) * f;
      }
      function buildPalette() {
        if (Math.abs(tint - palTint) < 0.004 && Math.abs(tintHue - palHue) < 1) return;
        palTint = tint; palHue = tintHue;
        for (let i = 0; i < 256; i++) {
          const t = i / 255;
          // "Magic" fire in the cymbal's colour, white-hot in the core
          const m = U.hslToRgb(tintHue + t * 25, 1, Math.min(0.95, t * 0.75));
          for (let c = 0; c < 3; c++) pal[i * 3 + c] = basePal[i * 3 + c] + (m[c] - basePal[i * 3 + c]) * tint;
        }
      }

      function makeCoolingMap() {
        // Smooth random blobs, normalised to an average of 1. Scrolling this
        // upward is what makes the flames break into tongues.
        cool = new Float32Array(fw * CH);
        for (let i = 0; i < cool.length; i++) cool[i] = Math.random();
        const tmp = new Float32Array(cool.length);
        for (let pass = 0; pass < 6; pass++) {
          for (let y = 0; y < CH; y++) {
            for (let x = 0; x < fw; x++) {
              const xl = (x + fw - 1) % fw, xr = (x + 1) % fw, yu = (y + CH - 1) % CH, yd = (y + 1) % CH;
              tmp[y * fw + x] = (cool[y * fw + x] * 2 + cool[y * fw + xl] + cool[y * fw + xr] + cool[yu * fw + x] + cool[yd * fw + x]) / 6;
            }
          }
          cool.set(tmp);
        }
        let mn = 1e9, mx = -1e9;
        for (const v of cool) { if (v < mn) mn = v; if (v > mx) mx = v; }
        for (let i = 0; i < cool.length; i++) cool[i] = 0.15 + 1.7 * Math.pow((cool[i] - mn) / (mx - mn), 1.6);
        let sum = 0; for (const v of cool) sum += v;
        const k = cool.length / sum;
        for (let i = 0; i < cool.length; i++) cool[i] *= k;
      }

      function stamp(cx, cy, r, val) {
        const x0 = Math.max(0, (cx - r) | 0), x1 = Math.min(fw - 1, Math.ceil(cx + r));
        const y0 = Math.max(0, (cy - r) | 0), y1 = Math.min(fh - 3, Math.ceil(cy + r));
        for (let y = y0; y <= y1; y++)
          for (let x = x0; x <= x1; x++) {
            const d = Math.hypot(x - cx, y - cy) / r;
            if (d < 1) { const i = y * fw + x, v = val * (1 - d * d); if (v > heat[i]) heat[i] = v; }
          }
      }

      function simStep(st) {
        // Pick the flame height we want (fraction of the screen), then derive the
        // cooling rate from it, so fuel and cooling never pile up into a solid wall.
        const e = Math.min(1, st.energy);
        const target = Math.min(0.95, 0.3 + 0.22 * e + 0.45 * surge);
        const base = 1.15;
        const c0 = (base * 1.15) / (target * fh * 2);
        simT += STEP;
        // Fuel along the floor, in slowly drifting tongues
        const r1 = (fh - 1) * fw, r2 = (fh - 2) * fw;
        for (let x = 0; x < fw; x++) {
          const edge = Math.min(1, Math.min(x, fw - 1 - x) / (fw * 0.06) + 0.3);
          const tongues = 0.55 + 0.25 * Math.sin(x * 0.19 + simT * 1.9) * Math.sin(x * 0.061 - simT * 0.7) + 0.2 * Math.sin(x * 0.43 - simT * 3.1);
          const v = base * edge * tongues * (0.75 + 0.25 * Math.random());
          heat[r1 + x] = v; heat[r2 + x] = v;
        }
        for (const j of jets) {
          const jx = j.x * fw, jw = j.w * fw;
          for (let x = Math.max(0, (jx - jw) | 0); x <= Math.min(fw - 1, jx + jw); x++) {
            const v = j.s * (1 - Math.abs(x - jx) / jw) * j.life;
            for (let y = fh - 4; y < fh; y++) heat[y * fw + x] = Math.max(heat[y * fw + x], v);
          }
        }
        for (const b of balls) stamp(b.x * fw, b.y * fh, b.r * fh, b.v);
        // Rise + spread + cool
        for (let y = 0; y < fh - 2; y++) {
          // Each row sways sideways a little: wavy, licking flames instead of straight columns
          const sway = U.clamp(wind + 0.55 * Math.sin(y * 0.16 + simT * 4.7) * Math.sin(y * 0.05 - simT * 1.3), -0.9, 0.9);
          const wl = 1 + sway, wr = 1 - sway;
          const r = (y + 1) * fw, r2b = (y + 2) * fw, cr = ((y + coolOff) % CH) * fw, o = y * fw;
          for (let x = 0; x < fw; x++) {
            const xl = x > 0 ? x - 1 : x, xr = x < fw - 1 ? x + 1 : x;
            const s = (heat[r + xl] * wl + heat[r + x] + heat[r + xr] * wr + heat[r2b + x]) * 0.25;
            const v = s - cool[cr + x] * c0;
            next[o + x] = v > 0 ? v : 0;
          }
        }
        next.set(heat.subarray((fh - 2) * fw), (fh - 2) * fw);
        const t = heat; heat = next; next = t;
        coolOff = (coolOff + 1) % CH; // cold pockets ride up with the flames and pinch them into tongues
      }

      function ember(x, y, sp, o = {}) {
        const a = o.a === undefined ? -Math.PI / 2 + U.rand(-0.6, 0.6) : o.a;
        embers.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, decay: U.rand(0.35, 0.8) * (o.fast ? 2 : 1),
          size: U.rand(1.5, 3.5) * S * (o.big ? 1.6 : 1), hue: o.hue, ph: Math.random() * TAU,
        });
        if (embers.length > 1500) embers.splice(0, embers.length - 1500);
      }

      return {
        resize(w, h) {
          W = w; H = h; S = Math.min(w, h) / 1000;
          const nfw = 170, nfh = Math.max(60, Math.round((nfw * h) / w));
          if (nfw !== fw || nfh !== fh) {
            fw = nfw; fh = nfh; CH = fh * 2;
            heat = new Float32Array(fw * fh); next = new Float32Array(fw * fh);
            off.width = fw; off.height = fh; img = octx.createImageData(fw, fh);
            makeCoolingMap();
          }
        },
        enter() { jets = []; balls = []; },

        hit(ev, st) {
          const v = ev.vel, hue = st.hue(ev.pad);
          switch (ev.group) {
            case 'kick':
              surge = Math.min(1.3, Math.max(surge, v) + 0.15 * v);
              flash = Math.max(flash, v * 0.5); flashHue = 25;
              for (let i = 0; i < 12 * v; i++) ember(U.rand(0.2, 0.8) * W, H, U.rand(300, 700) * S);
              break;
            case 'snare': {
              const n = ev.zone === 'xstick' ? 1 : 2;
              for (let i = 0; i < n; i++)
                balls.push({ x: U.rand(0.2, 0.8), y: U.rand(0.55, 0.85), vx: U.rand(-0.05, 0.05), r: (0.04 + 0.04 * v) * (ev.zone === 'rim' ? 1.3 : 1), v: 0.75 + 0.35 * v, life: 1 });
              break;
            }
            case 'tom':
              jets.push({ x: TOM_X[ev.pad] || 0.5, w: 0.035 + 0.025 * v, s: 0.9 + 0.5 * v, life: 1 });
              for (let i = 0; i < 10; i++) ember((TOM_X[ev.pad] || 0.5) * W + U.rand(-30, 30) * S, H, U.rand(400, 900) * S, { a: -Math.PI / 2 + U.rand(-0.2, 0.2) });
              break;
            case 'hat': {
              const n = ev.pad === 'hhpedal' ? 4 : Math.round(4 + 10 * v);
              for (let i = 0; i < n; i++) ember(U.rand(0.05, 0.95) * W, H * U.rand(0.75, 1), U.rand(80, 260) * S);
              break;
            }
            case 'cymbal':
              tint = Math.min(1, Math.max(tint, 0.55 + 0.45 * v)); tintHue = hue;
              flash = Math.max(flash, v * 0.7); flashHue = hue;
              surge = Math.max(surge, v * 0.8);
              wind = U.clamp(wind + U.sign() * 0.35 * v, -0.5, 0.5);
              for (let i = 0; i < 60 + 80 * v; i++) ember(U.rand(0, 1) * W, H * U.rand(0.5, 1), U.rand(150, 900) * S, { a: U.rand(TAU), hue, big: Math.random() < 0.3 });
              break;
            case 'ride': {
              const bell = ev.zone === 'bell';
              const x = U.rand(0.6, 0.9) * W, y = H * U.rand(0.25, 0.55);
              for (let i = 0; i < (bell ? 26 : 8); i++) ember(x, y, U.rand(60, bell ? 420 : 200) * S, { a: U.rand(TAU), hue: bell ? 48 : undefined, fast: true });
              break;
            }
            default:
              balls.push({ x: U.rand(0.15, 0.85), y: 0.8, vx: 0, r: 0.07, v: 1.2, life: 1, hue });
          }
          if (balls.length > 12) balls.splice(0, balls.length - 12);
        },

        choke() { tint *= 0.3; for (const e of embers) e.decay *= 3; },

        update(dt, st) {
          surge *= Math.exp(-dt * 1.7);
          tint *= Math.exp(-dt * 0.9);
          flash *= Math.exp(-dt * 6);
          windT += dt;
          wind = wind * Math.exp(-dt * 0.8) + Math.sin(windT * 0.4) * 0.05 * dt;
          for (const j of jets) j.life -= dt * 2.6;
          jets = jets.filter((j) => j.life > 0);
          for (const b of balls) { b.y -= dt * 0.45; b.x += b.vx * dt; b.life -= dt * 2.2; b.v *= Math.exp(-dt * 2.5); }
          balls = balls.filter((b) => b.life > 0);
          acc = Math.min(acc + dt, STEP * 8);
          while (acc >= STEP) { simStep(st); acc -= STEP; }
          for (const e of embers) {
            e.vx += (wind * 300 * S + Math.sin(e.ph + st.t * 3) * 60 * S) * dt;
            e.vy -= 120 * S * dt;
            const f = Math.exp(-dt * 0.9); e.vx *= f; e.vy *= f;
            e.x += e.vx * dt; e.y += e.vy * dt; e.life -= e.decay * dt;
          }
          embers = embers.filter((e) => e.life > 0 && e.y > -20);
          if (Math.random() < dt * (3 + 12 * st.energy)) ember(U.rand(0.1, 0.9) * W, H, U.rand(100, 300) * S);
        },

        draw(ctx, st) {
          buildPalette();
          const d = img.data, n = fw * fh;
          for (let i = 0, k = 0; i < n; i++, k += 4) {
            let v = heat[i] * 235; if (v > 255) v = 255;
            const p = (v | 0) * 3;
            d[k] = pal[p]; d[k + 1] = pal[p + 1]; d[k + 2] = pal[p + 2]; d[k + 3] = 255;
          }
          octx.putImageData(img, 0, 0);
          ctx.globalCompositeOperation = 'source-over';
          ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(off, 0, 0, fw, fh - 2, 0, 0, W, H + H / fh);

          ctx.globalCompositeOperation = 'lighter';
          const gHue = U.lerpHue(25, tintHue, tint);
          const g = ctx.createRadialGradient(W / 2, H * 1.1, 0, W / 2, H * 1.1, Math.max(W, H) * 0.55);
          g.addColorStop(0, U.hsl(gHue, 100, 50, 0.06 + 0.22 * surge));
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

          for (const e of embers) {
            const fl = 0.6 + 0.4 * Math.sin(e.ph + st.t * 18);
            const a = Math.min(1, e.life * 1.5) * fl;
            ctx.fillStyle = e.hue === undefined ? U.hsl(20 + 30 * e.life, 100, 50 + 30 * e.life, a) : U.hsl(e.hue, 100, 70, a);
            const s = e.size * (0.5 + e.life * 0.5);
            ctx.fillRect(e.x - s / 2, e.y - s / 2, s, s);
          }
          if (flash > 0.01) {
            ctx.fillStyle = U.hsl(flashHue, 100, 55, flash * 0.25);
            ctx.fillRect(0, 0, W, H);
          }
        },
      };
    },
  });
})(window.DV);
