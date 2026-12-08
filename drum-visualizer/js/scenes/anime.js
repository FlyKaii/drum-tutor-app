// 11. Anime Impact — dusk city, sakura, manga speed lines and sound effects.
//   kick    = focus lines + ドン!      snare = speed lines + バン!
//   toms    = impact stars + ドドド     crash = impact frame + ズガーン!! + petal gust
//   hats    = city windows flicker     ride  = sparkles (bell = キン!)
(function (DV) {
  const U = DV.util, TAU = U.TAU;
  const FONT = '"Yu Gothic UI","Yu Gothic","Meiryo","Hiragino Sans","Noto Sans CJK JP","Noto Sans JP","MS Gothic",sans-serif';
  const WORDS = {
    kick: ['ドン!', 'ドォン!', 'ズン!'],
    snare: ['バン!', 'バシッ!', 'パァン!'], rim: ['カッ!'], xstick: ['コッ'],
    tom: ['ドッ!', 'ドドド', 'ダン!'],
    cymbal: ['ズガーン!!', 'ジャーン!!', 'ドカーン!!'],
    bell: ['キン!'], open: ['シャッ'], pedal: ['チャッ'], perc: ['ポン!'],
  };

  DV.registerScene({
    id: 'anime',
    name: 'Anime Impact',
    desc: 'Dusk city and sakura — manga speed lines, impact frames and a sound effect for every hit',
    create() {
      let W = 1, H = 1, S = 1, hz = 1;
      let petals = [], sfx = [], speed = [], sparkles = [], buildings = [];
      let focus = 0, focusLines = [], impact = 0, impactT = 9, shake = 0, gust = 0, sunPulse = 0, flash = 0;
      let tone = null;

      function makePetal(anywhere) {
        return {
          x: anywhere ? U.rand(0, W) : U.rand(-0.2, 0) * W, y: anywhere ? U.rand(-0.1, 1) * H : U.rand(-0.1, 0.9) * H,
          z: U.rand(0.4, 1.3), rot: U.rand(TAU), spin: U.rand(-2, 2), flip: U.rand(TAU), flipV: U.rand(1.5, 4), ph: U.rand(TAU),
          l: U.rand(80, 92),
        };
      }
      function newFocusLines() {
        focusLines = [];
        const n = 90 + Math.random() * 40;
        for (let i = 0; i < n; i++) focusLines.push({ a: U.rand(TAU), w: U.rand(0.004, 0.02), r: U.rand(0.42, 0.7) });
      }
      const lastPop = {};
      function pop(word, x, y, size, hue, o = {}) {
        const key = o.key || word, now = performance.now();
        if (now - (lastPop[key] || 0) < (o.cooldown || 350)) return;
        lastPop[key] = now;
        sfx.push({ word, x, y, size, hue, age: 0, life: o.life || 0.9, rot: U.rand(-0.25, 0.25), star: !!o.star, starN: U.randInt(10, 16) });
        if (sfx.length > 6) sfx.shift();
      }

      function drawPetal(ctx, p) {
        const s = 9 * S * p.z, c = Math.cos(p.rot), sn = Math.sin(p.rot), f = Math.cos(p.flip);
        ctx.setTransform(c, sn, -sn * f, c * f, p.x, p.y);
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.bezierCurveTo(s * 0.9, -s * 0.7, s * 0.7, s * 0.7, 0, s);
        ctx.bezierCurveTo(-s * 0.7, s * 0.7, -s * 0.9, -s * 0.7, 0, -s);
        ctx.fill();
      }

      function starburst(ctx, x, y, r, n, rot) {
        ctx.beginPath();
        for (let i = 0; i <= n * 2; i++) {
          const a = rot + (i / (n * 2)) * TAU, rr = i % 2 ? r * 0.55 : r * U.rand(0.9, 1.15);
          i ? ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        }
        ctx.closePath();
      }

      function drawFocus(ctx, amt, color) {
        const cx = W / 2, cy = H / 2, R = Math.hypot(W, H);
        ctx.fillStyle = color;
        ctx.beginPath();
        for (const l of focusLines) {
          const ri = l.r * Math.min(W, H) * (1.15 - 0.35 * amt);
          ctx.moveTo(cx + Math.cos(l.a) * ri, cy + Math.sin(l.a) * ri);
          ctx.lineTo(cx + Math.cos(l.a - l.w) * R, cy + Math.sin(l.a - l.w) * R);
          ctx.lineTo(cx + Math.cos(l.a + l.w) * R, cy + Math.sin(l.a + l.w) * R);
          ctx.closePath();
        }
        ctx.fill();
      }

      return {
        resize(w, h) {
          W = w; H = h; S = Math.min(w, h) / 1000; hz = H * 0.74; tone = null;
          petals = Array.from({ length: 150 }, () => makePetal(true));
          buildings = [];
          for (let x = -10; x < W + 10;) {
            const bw = U.rand(0.03, 0.08) * W, bh = U.rand(0.05, 0.2) * H * (Math.random() < 0.12 ? 1.6 : 1);
            const cols = Math.max(2, Math.round(bw / (14 * S))), rows = Math.max(2, Math.round(bh / (18 * S)));
            const win = [];
            for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) win.push({ r, c, on: Math.random() < 0.3, f: 0 });
            buildings.push({ x, w: bw, h: bh, cols, rows, win, ant: bh > 0.22 * H });
            x += bw + U.rand(0, 8) * S;
          }
          newFocusLines();
        },
        enter() { sfx = []; speed = []; focus = 0; impact = 0; impactT = 9; },

        hit(ev, st) {
          const v = ev.vel, hue = st.hue(ev.pad), p = DV.PAD[ev.pad];
          const big = 85 * S * (0.6 + v);
          switch (ev.group) {
            case 'kick':
              newFocusLines(); focus = Math.max(focus, v); sunPulse = Math.max(sunPulse, v); shake = Math.max(shake, v * 14 * S);
              if (v > 0.55) pop(U.pick(WORDS.kick), W * U.rand(0.4, 0.6), H * U.rand(0.66, 0.78), big * 1.2, hue, { star: true, key: 'kick', cooldown: 900 });
              break;
            case 'snare': {
              const n = Math.round(10 + 20 * v);
              for (let i = 0; i < n; i++) speed.push({ y: U.rand(0, H), x: U.rand(0, W), len: U.rand(0.2, 0.6) * W, w: U.rand(1, 5) * S, v: U.rand(2500, 5000) * S, life: 1 });
              shake = Math.max(shake, v * 8 * S); flash = Math.max(flash, v * 0.25);
              const words = ev.zone === 'rim' ? WORDS.rim : ev.zone === 'xstick' ? WORDS.xstick : WORDS.snare;
              if (v > 0.5) pop(U.pick(words), W * U.rand(0.15, 0.32), H * U.rand(0.35, 0.55), big * (ev.zone === 'xstick' ? 0.6 : 1), hue, { key: 'snare', cooldown: 900 });
              break;
            }
            case 'tom':
              pop(U.pick(WORDS.tom), p.x * W + U.rand(-40, 40) * S, p.y * H * 0.9, big * 0.9, hue, { star: true, life: 0.6, key: ev.pad, cooldown: 500 });
              shake = Math.max(shake, v * 6 * S);
              break;
            case 'cymbal':
              impact = 1; impactT = 0; newFocusLines(); focus = 1;
              gust = Math.max(gust, 1.5 + 2.5 * v); shake = Math.max(shake, 18 * S * v);
              pop(U.pick(WORDS.cymbal), W * (ev.pad === 'crash1' ? 0.3 : 0.7), H * 0.26, big * 1.35, hue, { star: true, life: 1.1, key: 'crash', cooldown: 200 });
              for (let i = 0; i < 40 && petals.length < 300; i++) petals.push(makePetal(false));
              break;
            case 'ride': {
              const bell = ev.zone === 'bell';
              for (let i = 0; i < (bell ? 4 : 1); i++)
                sparkles.push({ x: U.rand(0.55, 0.95) * W, y: U.rand(0.08, 0.45) * H, r: U.rand(10, 26) * S * (bell ? 1.6 : 1), life: 1, hue: bell ? 50 : hue });
              if (bell && v > 0.4) pop(WORDS.bell[0], W * U.rand(0.65, 0.85), H * U.rand(0.15, 0.3), big * 0.6, 50, { life: 0.6, key: 'bell', cooldown: 700 });
              break;
            }
            case 'hat': {
              const n = Math.round(4 + 14 * v);
              for (let i = 0; i < n; i++) {
                const b = U.pick(buildings), w = b && U.pick(b.win);
                if (w) { w.on = !w.on || Math.random() < 0.5; w.f = 1; }
              }
              if (ev.zone && ev.zone.indexOf('open') === 0 && v > 0.5) pop(WORDS.open[0], W * U.rand(0.12, 0.25), H * U.rand(0.35, 0.5), big * 0.5, hue, { life: 0.5, key: 'hat', cooldown: 700 });
              if (ev.pad === 'hhpedal' && v > 0.5) pop(WORDS.pedal[0], W * 0.18, H * 0.7, big * 0.4, hue, { life: 0.45, key: 'pedal', cooldown: 900 });
              break;
            }
            default:
              pop(U.pick(WORDS.perc), p.x * W, p.y * H, big * 0.7, hue, { key: 'perc', cooldown: 500 });
          }
        },

        choke() { gust *= 0.3; for (const s of sfx) s.life = Math.min(s.life, s.age + 0.15); },

        update(dt, st) {
          focus *= Math.exp(-dt * 5); sunPulse *= Math.exp(-dt * 4); shake *= Math.exp(-dt * 10);
          gust *= Math.exp(-dt * 1.2); flash *= Math.exp(-dt * 8);
          impactT += dt; impact *= Math.exp(-dt * 4);
          const wind = 60 + 50 * st.energy + gust * 420;
          for (const p of petals) {
            p.ph += dt;
            p.x += (wind + Math.sin(p.ph * 1.3) * 40) * S * p.z * dt * 1.6;
            p.y += (45 + Math.cos(p.ph * 0.9) * 25 - gust * 30) * S * p.z * dt * 1.6;
            p.rot += p.spin * dt * (1 + gust); p.flip += p.flipV * dt * (1 + gust * 0.5);
            if (p.x > W + 30 || p.y > H + 30 || p.y < -60) {
              if (petals.length > 150 && Math.random() < 0.5) { p.dead = true; continue; }
              p.x = U.rand(-0.1, 0) * W; p.y = U.rand(-0.1, 0.8) * H;
            }
          }
          petals = petals.filter((p) => !p.dead);
          for (const s of speed) { s.x -= s.v * dt; s.life -= dt * 3.5; }
          speed = speed.filter((s) => s.life > 0);
          for (const s of sfx) s.age += dt;
          sfx = sfx.filter((s) => s.age < s.life);
          for (const s of sparkles) s.life -= dt * 1.6;
          sparkles = sparkles.filter((s) => s.life > 0);
          for (const b of buildings) for (const w of b.win) if (w.f > 0) w.f -= dt * 3;
        },

        draw(ctx, st) {
          const hs = st.hueShift;
          ctx.globalCompositeOperation = 'source-over';
          ctx.setTransform(1, 0, 0, 1, U.rand(-1, 1) * shake, U.rand(-1, 1) * shake);

          // Sky
          const sky = ctx.createLinearGradient(0, 0, 0, hz);
          sky.addColorStop(0, U.hsl(245 + hs, 55, 14));
          sky.addColorStop(0.45, U.hsl(285 + hs, 45, 30));
          sky.addColorStop(0.75, U.hsl(340 + hs, 75, 62));
          sky.addColorStop(1, U.hsl(25 + hs, 100, 72));
          ctx.fillStyle = sky; ctx.fillRect(-40, -40, W + 80, hz + 40);

          // Screen-tone halftone in the upper sky
          if (!tone) {
            const c = document.createElement('canvas'), n = Math.max(6, Math.round(10 * S));
            c.width = c.height = n;
            const cc = c.getContext('2d'); cc.fillStyle = '#fff';
            cc.beginPath(); cc.arc(n / 2, n / 2, n * 0.18, 0, TAU); cc.fill();
            tone = ctx.createPattern(c, 'repeat');
          }
          ctx.globalAlpha = 0.07; ctx.fillStyle = tone; ctx.fillRect(-40, -40, W + 80, hz * 0.55);
          ctx.globalAlpha = 1;

          // Sun + glow
          const sr = Math.min(W, H) * 0.2 * (1 + 0.06 * sunPulse), sx = W * 0.68, sy = hz - sr * 0.35;
          const glow = ctx.createRadialGradient(sx, sy, sr * 0.5, sx, sy, sr * 3);
          glow.addColorStop(0, U.hsl(30 + hs, 100, 75, 0.55 + 0.3 * sunPulse)); glow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = glow; ctx.fillRect(-40, -40, W + 80, hz + 40);
          const sun = ctx.createLinearGradient(0, sy - sr, 0, sy + sr);
          sun.addColorStop(0, U.hsl(50 + hs, 100, 92)); sun.addColorStop(1, U.hsl(15 + hs, 100, 70));
          ctx.fillStyle = sun; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill();

          // Long anime clouds
          ctx.fillStyle = U.hsl(330 + hs, 90, 85, 0.35);
          for (let i = 0; i < 5; i++) {
            const y = hz * (0.25 + i * 0.12), len = W * (0.25 + 0.1 * ((i * 37) % 5)), x = ((st.t * (8 + i * 4) * S + i * W * 0.37) % (W + len)) - len;
            const hgt = (6 + i * 3) * S;
            ctx.beginPath(); ctx.ellipse(x + len / 2, y, len / 2, hgt, 0, 0, TAU); ctx.fill();
          }

          // Sparkles (4-point stars)
          for (const s of sparkles) {
            const r = s.r * (0.4 + Math.sin(s.life * Math.PI));
            ctx.fillStyle = U.hsl(s.hue, 100, 90, Math.min(1, s.life * 2));
            ctx.beginPath();
            ctx.moveTo(s.x, s.y - r); ctx.quadraticCurveTo(s.x, s.y, s.x + r * 0.35, s.y);
            ctx.quadraticCurveTo(s.x, s.y, s.x, s.y + r); ctx.quadraticCurveTo(s.x, s.y, s.x - r * 0.35, s.y);
            ctx.quadraticCurveTo(s.x, s.y, s.x, s.y - r); ctx.fill();
            ctx.beginPath(); ctx.moveTo(s.x - r * 0.6, s.y); ctx.quadraticCurveTo(s.x, s.y, s.x, s.y - r * 0.2);
            ctx.quadraticCurveTo(s.x, s.y, s.x + r * 0.6, s.y); ctx.quadraticCurveTo(s.x, s.y, s.x, s.y + r * 0.2);
            ctx.quadraticCurveTo(s.x, s.y, s.x - r * 0.6, s.y); ctx.fill();
          }

          // City skyline
          ctx.fillStyle = U.hsl(265 + hs, 45, 9);
          ctx.fillRect(-40, hz, W + 80, H - hz + 40);
          for (const b of buildings) {
            const top = hz + (H - hz) * 0.25 - b.h;
            ctx.fillStyle = U.hsl(265 + hs, 40, 11);
            ctx.fillRect(b.x, top, b.w, H - top + 40);
            if (b.ant) {
              ctx.fillRect(b.x + b.w / 2 - S, top - 40 * S, 2 * S, 40 * S);
              ctx.fillStyle = `rgba(255,60,80,${0.4 + 0.6 * (Math.sin(st.t * 3) > 0)})`;
              ctx.fillRect(b.x + b.w / 2 - 3 * S, top - 44 * S, 6 * S, 6 * S);
            }
            const cw = b.w / b.cols, chh = b.h / b.rows;
            for (const w of b.win) {
              if (!w.on && w.f <= 0) continue;
              ctx.fillStyle = w.f > 0 ? U.hsl(50 + hs, 100, 75 + 20 * w.f, 0.95) : U.hsl(45 + hs, 90, 65, 0.75);
              ctx.fillRect(b.x + cw * (w.c + 0.6), top + chh * (w.r + 0.6), cw * 0.45, chh * 0.4);
            }
          }

          // Speed lines (snare)
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          for (const s of speed) { ctx.globalAlpha = s.life; ctx.fillRect(s.x, s.y, s.len, s.w); }
          ctx.globalAlpha = 1;

          // Sakura
          for (const p of petals) {
            ctx.fillStyle = U.hsl(340 + hs, 85, p.l, 0.9);
            drawPetal(ctx, p);
          }
          ctx.setTransform(1, 0, 0, 1, U.rand(-1, 1) * shake, U.rand(-1, 1) * shake);

          // Focus lines (kick / crash)
          if (focus > 0.03) { ctx.globalAlpha = Math.min(1, focus * 1.2); drawFocus(ctx, focus, '#fff'); ctx.globalAlpha = 1; }

          // Impact frame: a split second of inverted colours with heavy black lines
          if (impactT < 0.13) {
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalCompositeOperation = 'difference';
            ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
            ctx.globalCompositeOperation = 'source-over';
            drawFocus(ctx, 1, '#000');
          } else if (impact > 0.02) {
            ctx.fillStyle = `rgba(255,255,255,${impact * 0.35})`; ctx.fillRect(-40, -40, W + 80, H + 80);
          }
          if (flash > 0.01) { ctx.fillStyle = `rgba(255,255,255,${flash})`; ctx.fillRect(-40, -40, W + 80, H + 80); }

          // Sound effects
          ctx.lineJoin = 'round';
          for (const s of sfx) {
            const t = s.age / s.life;
            const sc = 1 + 0.7 * Math.exp(-s.age * 14);
            const a = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
            ctx.setTransform(sc * Math.cos(s.rot), sc * Math.sin(s.rot), -sc * Math.sin(s.rot) + sc * 0.18, sc * Math.cos(s.rot), s.x, s.y - s.age * 30 * S);
            ctx.globalAlpha = a;
            if (s.star) {
              starburst(ctx, 0, 0, s.size * 1.25, s.starN, s.age);
              ctx.fillStyle = U.hsl(s.hue, 100, 60); ctx.fill();
              ctx.lineWidth = s.size * 0.06; ctx.strokeStyle = '#000'; ctx.stroke();
            }
            ctx.font = `900 ${s.size}px ${FONT}`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.lineWidth = s.size * 0.2; ctx.strokeStyle = '#000'; ctx.strokeText(s.word, 0, 0);
            ctx.lineWidth = s.size * 0.08; ctx.strokeStyle = U.hsl(s.hue, 100, 55); ctx.strokeText(s.word, 0, 0);
            ctx.fillStyle = '#fff'; ctx.fillText(s.word, 0, 0);
          }
          ctx.globalAlpha = 1;
          ctx.setTransform(1, 0, 0, 1, 0, 0);
        },
      };
    },
  });
})(window.DV);
