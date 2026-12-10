// 7. Tunnel — fly through rings of light; hits light up rings that rush past you.
(function (DV) {
  const U = DV.util, TAU = U.TAU;
  const FAR = 9, GAP = 0.3;
  const SIDES = [6, 4, 3, 5, 8, 40];
  const TOM_Z = { tom1: 4.5, tom2: 3.4, tom3: 2.4 };

  DV.registerScene({
    id: 'tunnel',
    name: 'Tunnel',
    desc: 'Fly through rings of light · crashes reshape the tunnel',
    create() {
      let W = 1, H = 1, S = 1, M = 1;
      let rings = [], dust = [], speed = 1, boost = 0, twist = 0.25, twistV = 0, sideIdx = 0, flash = 0, flashHue = 0;

      const ringAt = (z) => {
        let best = null, bd = 1e9;
        for (const r of rings) { const d = Math.abs(r.z - z); if (d < bd) { bd = d; best = r; } }
        return best;
      };
      const light = (r, hue, b) => { if (r) { r.hue = hue; r.b = Math.max(r.b, b); } };

      return {
        resize(w, h) {
          W = w; H = h; S = Math.min(w, h) / 1000; M = Math.min(w, h);
          if (!rings.length) for (let z = 0.25; z < FAR; z += GAP) rings.push({ z, hue: 0, b: 0, sides: SIDES[0] });
        },
        enter() { dust = []; },

        hit(ev, st) {
          const v = ev.vel, hue = st.hue(ev.pad);
          switch (ev.group) {
            case 'kick': boost += v * 3; light(ringAt(1.3), hue, v); flash = Math.max(flash, v * 0.35); flashHue = hue; break;
            case 'snare':
              light(ringAt(2.6), hue, v); twistV += U.sign() * v * (ev.zone === 'rim' ? 1.2 : 0.6); break;
            case 'tom': light(ringAt(TOM_Z[ev.pad] || 3), hue, v); light(ringAt((TOM_Z[ev.pad] || 3) + GAP), hue, v * 0.6); break;
            case 'cymbal':
              sideIdx = (sideIdx + 1) % SIDES.length;
              for (const r of rings) light(r, hue + r.z * 12, v * (0.85 - r.z / FAR * 0.5));
              flash = Math.max(flash, v * 0.25); flashHue = hue;
              break;
            case 'ride':
              rings.forEach((r, i) => { if (i % 3 === 0) light(r, hue, v * (ev.zone === 'bell' ? 0.9 : 0.4)); });
              break;
            default: // hats & aux: dust streaks flying past
              for (let i = 0; i < 6 + 14 * v; i++) dust.push({ a: U.rand(TAU), z: U.rand(2, FAR), hue, life: 1 });
          }
        },

        update(dt, st) {
          boost *= Math.exp(-dt * 2);
          speed = 1.1 + st.energy * 2.2 + boost;
          twist += twistV * dt; twistV *= Math.exp(-dt * 1.5);
          flash *= Math.exp(-dt * 6);
          for (const r of rings) { r.z -= speed * dt; r.b *= Math.exp(-dt * 0.9); }
          while (rings.length && rings[0].z < 0.12) {
            rings.shift();
            const last = rings[rings.length - 1];
            rings.push({ z: last.z + GAP, hue: 0, b: 0, sides: SIDES[sideIdx] });
          }
          for (const d of dust) { d.z -= speed * 2 * dt; d.life -= dt * 0.8; }
          dust = dust.filter((d) => d.z > 0.15 && d.life > 0);
          if (dust.length > 400) dust.splice(0, dust.length - 400);
        },

        draw(ctx, st) {
          U.fade(ctx, W, H, '0,0,3', 0.38, st.dt);
          ctx.globalCompositeOperation = 'lighter';
          const t = st.t, base = st.hueShift + t * 12;
          const center = (z) => {
            const k = Math.min(1, z / 4);
            return [
              W / 2 + (Math.sin(t * 0.45 + z * 0.28) - Math.sin(t * 0.45)) * W * 0.12 * k,
              H / 2 + (Math.cos(t * 0.37 + z * 0.22) - Math.cos(t * 0.37)) * H * 0.12 * k,
            ];
          };
          ctx.lineJoin = 'round';
          for (let i = rings.length - 1; i >= 0; i--) {
            const r = rings[i];
            const [x, y] = center(r.z);
            const rad = (M * 0.5) / r.z, fog = Math.pow(U.clamp(1 - r.z / FAR), 1.3);
            const rot = t * 0.15 + r.z * twist;
            const lit = r.b > 0.02;
            const hue = lit ? r.hue : base + r.z * 18;
            ctx.beginPath();
            if (r.sides >= 24) ctx.arc(x, y, rad, 0, TAU); else U.polygon(ctx, x, y, rad, r.sides, rot);
            if (lit) {
              ctx.strokeStyle = U.hsl(hue, 100, 55, fog * r.b * 0.35);
              ctx.lineWidth = (30 * r.b * S) / r.z + S;
              ctx.stroke();
            }
            ctx.strokeStyle = U.hsl(hue, lit ? 100 : 70, lit ? 55 + 30 * r.b : 40, fog * (0.35 + r.b));
            ctx.lineWidth = Math.max(1, ((3 + 9 * r.b) * S) / r.z);
            ctx.stroke();
          }
          ctx.lineCap = 'round';
          for (const d of dust) {
            const [x, y] = center(d.z);
            const r1 = (M * 0.45) / d.z, r2 = (M * 0.45) / (d.z + 0.5);
            ctx.strokeStyle = U.hsl(d.hue, 100, 75, d.life);
            ctx.lineWidth = Math.max(1, (4 * S) / d.z);
            ctx.beginPath();
            ctx.moveTo(x + Math.cos(d.a) * r2, y + Math.sin(d.a) * r2);
            ctx.lineTo(x + Math.cos(d.a) * r1, y + Math.sin(d.a) * r1);
            ctx.stroke();
          }
          if (flash > 0.01) {
            ctx.fillStyle = U.hsl(flashHue, 100, 60, flash * 0.5);
            ctx.fillRect(0, 0, W, H);
          }
        },
      };
    },
  });
})(window.DV);
