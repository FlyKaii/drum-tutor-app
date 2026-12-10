// 14. Dance Floor: a goofy, lanky 3D dancer on a smoky stage with a glossy floor.
//   Every pad has its own dance move. The kick makes him jump; the busy pads (snare, hi-hat,
//   ride) get quick small moves (body roll, tiptoe, shoulder bounce); toms, crashes and aux
//   trigger the big set pieces (sprinkler, funky chicken, belly wiggle, spin, the splits, the floss).
(function (DV) {
  const U = DV.util;
  const smooth = (a, b, x) => { const t = U.clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const bump = (t, a, b) => (t > a && t < b ? Math.sin(Math.PI * (t - a) / (b - a)) : 0);
  const easeIO = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

  // ------------------------------------------------------------------ pose channels
  const HIP_H = 0.89, ANK_H = 0.075, L1 = 0.45, L2 = 0.45;
  const REST = {
    rootY: 0, rootYaw: 0, hipY: 0, hipX: 0, hipZ: 0, hipPitch: 0.04, hipYaw: 0, hipRoll: 0,
    spinePitch: -0.02, spineRoll: 0, spineYaw: 0, chestPitch: 0.06, chestRoll: 0, chestYaw: 0,
    neckPitch: 0.12, headPitch: -0.08, headYaw: 0, headRoll: 0,
    lAbd: 0.34, lFwd: 0.12, lTw: 0, lElb: 0.3, lWr: 0, lSpread: 0,
    rAbd: 0.34, rFwd: 0.12, rTw: 0, rElb: 0.3, rWr: 0, rSpread: 0,
    lFootX: 0.19, lFootZ: 0.04, lFootY: 0, lHeel: 0, lToe: 0.32,
    rFootX: 0.19, rFootZ: 0.04, rFootY: 0, rHeel: 0, rToe: 0.32,
    kneeOut: 0.3,
    mouth: 0, smile: 0, brow: 0, lidL: 0.38, lidR: 0.38, eyeX: 0, eyeY: 0,
  };
  const CH = Object.keys(REST);

  // ------------------------------------------------------------------ dance moves
  // Each move adds to the pose: P.ch += (target - rest) * w via `to`, or plain deltas via `add`.
  // t = seconds since the hit, A = 0.55..1 from velocity, s = ±1 (alternates for variety).
  const MOVES = {
    // KICK — a jump with arms flung up, squash on landing
    jump: { dur: 0.62, layer: true, f(t, A, s, P, k, m) {
      const air = t < 0.4 ? Math.sin(Math.PI * t / 0.4) : 0, land = bump(t, 0.36, 0.62);
      const h = m.hop;
      k.add('rootY', 0.24 * A * h * air);
      k.add('lFootY', 0.15 * h * air); k.add('rFootY', 0.12 * h * air);
      k.add('hipY', -0.13 * h * land);
      for (const sd of ['l', 'r']) { k.add(sd + 'Abd', 1.9 * h * air); k.add(sd + 'Elb', 0.5 * air); k.add(sd + 'Spread', air); k.add(sd + 'Fwd', 0.25 * land); }
      k.add('chestPitch', -0.18 * air + 0.22 * land); k.add('headPitch', -0.25 * air + 0.18 * land);
      k.add('kneeOut', 0.25 * air);
      k.add('mouth', 0.9 * air); k.add('brow', air); k.add('lidL', -0.38 * air); k.add('lidR', -0.38 * air);
    } },
    // SNARE — body roll (a wave from head to hips)
    bodyRoll: { dur: 0.5, layer: true, f(t, A, s, P, k) {
      const ph = U.TAU * t / 0.5, e = Math.sin(Math.PI * t / 0.5) * A;
      k.add('headPitch', 0.28 * Math.sin(ph) * e); k.add('chestPitch', 0.3 * Math.sin(ph - 0.9) * e);
      k.add('spinePitch', 0.22 * Math.sin(ph - 1.8) * e); k.add('hipPitch', -0.18 * Math.sin(ph - 2.7) * e);
      k.add('hipZ', 0.06 * Math.sin(ph - 2.7) * e); k.add('hipY', -0.04 * e); k.add('chestRoll', 0.08 * s * e);
      k.add('lElb', 0.5 * e); k.add('rElb', 0.5 * e); k.add('lFwd', 0.2 * e); k.add('rFwd', 0.2 * e);
      k.add('smile', 0.6 * e); k.add('lidL', 0.3 * e); k.add('lidR', 0.3 * e);
    } },
    // SNARE RIM — shoulder shimmy
    shimmy: { dur: 0.5, layer: true, f(t, A, s, P, k) {
      const e = Math.sin(Math.PI * t / 0.5) * A;
      k.add('chestYaw', 0.24 * Math.sin(U.TAU * 6 * t) * e); k.add('chestPitch', 0.12 * e);
      k.add('lAbd', 0.3 * e); k.add('rAbd', 0.3 * e); k.add('lElb', 0.9 * e); k.add('rElb', 0.9 * e);
      k.add('brow', 0.9 * e); k.add('smile', 0.8 * e);
    } },
    // CROSS-STICK — disco point to the sky
    discoPoint: { dur: 0.65, f(t, A, s, P, k) {
      const e = smooth(0, 0.09, t) * smooth(0.65, 0.48, t);
      const a = s > 0 ? 'l' : 'r', b = s > 0 ? 'r' : 'l';
      k.to(a + 'Abd', 2.35, e); k.to(a + 'Fwd', -0.15, e); k.to(a + 'Elb', 0.02, e); k.to(a + 'Spread', -0.3, e);
      k.to(b + 'Abd', 0.75, e); k.to(b + 'Elb', 2.0, e); k.to(b + 'Tw', -1.1, e); k.to(b + 'Fwd', -0.2, e);
      k.add('hipX', -s * 0.07 * e); k.add('hipRoll', s * 0.14 * e); k.add('spineRoll', -s * 0.12 * e);
      k.add('headYaw', s * 0.3 * e); k.add('headPitch', -0.25 * e); k.add('headRoll', s * 0.1 * e);
      k.add('smile', e); k.add('lidL', 0.25 * e); k.add('lidR', 0.25 * e);
    } },
    // HI-HAT CLOSED — Michael-style tiptoe
    tipToe: { dur: 0.34, layer: true, f(t, A, s, P, k) {
      const e = Math.sin(Math.PI * t / 0.34) * A;
      k.add('lHeel', e); k.add('rHeel', e); k.add('kneeOut', -0.35 * e); k.add('hipY', 0.03 * e);
      k.add('chestPitch', -0.1 * e); k.add('headPitch', -0.12 * e); k.add('hipYaw', s * 0.12 * e);
      k.add('lElb', 0.5 * e); k.add('rElb', 0.5 * e); k.add('lAbd', -0.1 * e); k.add('rAbd', -0.1 * e);
      k.add('lidL', 0.45 * e); k.add('lidR', 0.45 * e); k.add('smile', 0.4 * e);
    } },
    // HI-HAT OPEN — a longer, smug tiptoe hold with flicked wrists
    tipToeHold: { dur: 0.8, f(t, A, s, P, k) {
      const e = smooth(0, 0.08, t) * smooth(0.8, 0.6, t);
      k.add('lHeel', e); k.add('rHeel', e); k.add('kneeOut', -0.4 * e); k.add('hipY', 0.03 * e); k.add('hipYaw', s * 0.25 * e);
      k.to('lAbd', 0.95, e); k.to('rAbd', 0.95, e); k.to('lElb', 0.6, e); k.to('rElb', 0.6, e);
      k.add('lWr', 0.7 * e); k.add('rWr', 0.7 * e); k.add('lSpread', e); k.add('rSpread', e);
      k.add('headPitch', -0.3 * e); k.add('chestPitch', -0.12 * e);
      k.add('lidL', 0.55 * e); k.add('lidR', 0.55 * e); k.add('smile', 0.8 * e);
    } },
    // HI-HAT PEDAL — head nod
    nod: { dur: 0.28, layer: true, f(t, A, s, P, k) {
      const e = Math.sin(Math.PI * t / 0.28) * A;
      k.add('headPitch', 0.25 * e); k.add('neckPitch', 0.1 * e); k.add('chestPitch', 0.05 * e);
    } },
    // RIDE — shoulder bounce, alternating sides
    shoulderBounce: { dur: 0.34, layer: true, f(t, A, s, P, k) {
      const e = Math.sin(Math.PI * t / 0.34) * A, a = s > 0 ? 'l' : 'r';
      k.add('chestRoll', -s * 0.12 * e); k.add(a + 'Abd', 0.25 * e); k.add(a + 'Elb', 0.5 * e);
      k.add('headRoll', s * 0.12 * e); k.add('hipX', s * 0.03 * e); k.add('smile', 0.5 * e);
    } },
    // RIDE BELL — point at the audience and wink
    bellPoint: { dur: 0.7, f(t, A, s, P, k) {
      const e = smooth(0, 0.08, t) * smooth(0.7, 0.5, t);
      const a = s > 0 ? 'l' : 'r', b = s > 0 ? 'r' : 'l';
      k.to(a + 'Fwd', 1.15, e); k.to(a + 'Abd', 0.75, e); k.to(a + 'Elb', 0.05, e); k.to(a + 'Spread', -0.4, e); k.add('chestYaw', s * 0.25 * e);
      k.to(b + 'Abd', 0.75, e); k.to(b + 'Elb', 2.0, e); k.to(b + 'Tw', -1.1, e); k.to(b + 'Fwd', -0.2, e);
      k.add('chestPitch', 0.1 * e); k.add('headRoll', -s * 0.18 * e); k.add('hipRoll', -s * 0.06 * e);
      k.add(s > 0 ? 'lidR' : 'lidL', 0.7 * e); k.add('smile', e); k.add('brow', 0.5 * e);
    } },
    // TOM 1 — the sprinkler
    sprinkler: { dur: 1.1, f(t, A, s, P, k) {
      const e = smooth(0, 0.1, t) * smooth(1.1, 0.9, t);
      const a = s > 0 ? 'l' : 'r', b = s > 0 ? 'r' : 'l';
      k.to(b + 'Abd', 1.75, e); k.to(b + 'Fwd', -0.2, e); k.to(b + 'Elb', 2.5, e); k.to(b + 'Tw', 0.6, e);
      k.to(a + 'Abd', 1.35, e); k.to(a + 'Fwd', 0.7, e); k.to(a + 'Elb', 0.05, e); k.to(a + 'Spread', 0.6, e);
      const tick = Math.min(4, Math.floor(t / 0.2)), f = (t % 0.2) / 0.2;
      const yaw = -0.55 + 0.26 * (tick + smooth(0, 0.3, f));
      k.add('chestYaw', s * yaw * e); k.add('spineYaw', s * yaw * 0.4 * e); k.add('headYaw', s * yaw * 0.6 * e);
      k.add('hipY', -0.05 * e + 0.015 * Math.sin(U.TAU * t / 0.2) * e);
      k.add('lidL', 0.4 * e); k.add('lidR', 0.4 * e); k.add('smile', 0.8 * e);
    } },
    // TOM 2 — funky chicken
    chicken: { dur: 1.0, f(t, A, s, P, k) {
      const e = smooth(0, 0.08, t) * smooth(1.0, 0.85, t);
      const flap = Math.max(0, Math.sin(U.TAU * 5 * t));
      for (const sd of ['l', 'r']) { k.to(sd + 'Abd', 0.5 + 0.75 * flap, e); k.to(sd + 'Elb', 2.6, e); k.to(sd + 'Fwd', 0.25, e); k.to(sd + 'Tw', 0.5, e); }
      k.add('headPitch', 0.22 * Math.sin(U.TAU * 5 * t) * e); k.add('chestPitch', 0.2 * e);
      k.add('kneeOut', 0.5 * Math.sin(U.TAU * 2.5 * t) * e); k.add('hipY', -0.08 * e);
      k.add('mouth', 0.5 * flap * e); k.add('brow', 0.6 * e);
    } },
    // FLOOR TOM — belly wiggle with hands on the tummy
    belly: { dur: 1.2, f(t, A, s, P, k, m) {
      const e = smooth(0, 0.1, t) * smooth(1.2, 1.0, t), ph = U.TAU * 2 * t / 1.0;
      for (const sd of ['l', 'r']) { k.to(sd + 'Abd', 0.42, e); k.to(sd + 'Fwd', 0.6, e); k.to(sd + 'Elb', 1.55, e); k.to(sd + 'Tw', -0.7, e); }
      k.add('hipX', 0.07 * Math.sin(ph) * e); k.add('hipZ', 0.05 * Math.cos(ph) * e); k.add('hipRoll', 0.12 * Math.sin(ph) * e);
      k.add('chestRoll', -0.08 * Math.sin(ph) * e); k.add('headRoll', -0.08 * Math.sin(ph) * e); k.add('hipY', -0.04 * e);
      m.jiggle(0.6 * e * Math.abs(Math.cos(ph)));
      k.add('smile', e); k.add('lidL', 0.45 * e); k.add('lidR', 0.45 * e);
    } },
    // CRASH 1 — spin with jazz hands
    spin: { dur: 1.05, f(t, A, s, P, k) {
      const e = smooth(0, 0.08, t) * smooth(1.05, 0.9, t);
      k.add('rootYaw', s * U.TAU * easeIO(t / 0.9));
      for (const sd of ['l', 'r']) { k.to(sd + 'Abd', 1.45, e); k.to(sd + 'Elb', 0.15, e); k.to(sd + 'Spread', 1, e); k.add(sd + 'Wr', 0.35 * Math.sin(U.TAU * 12 * t) * e); }
      k.add(s > 0 ? 'rFootY' : 'lFootY', 0.14 * bump(t, 0.05, 0.9)); k.add('kneeOut', 0.2 * e);
      k.add('headRoll', 0.2 * e); k.add('headPitch', -0.15 * e); k.add('smile', e); k.add('mouth', 0.4 * e);
    } },
    // CRASH 2 — attempted splits
    splits: { dur: 1.4, f(t, A, s, P, k) {
      const e = smooth(0, 0.22, t) * smooth(1.4, 1.05, t);
      k.add('lFootX', 0.36 * e); k.add('rFootX', 0.36 * e); k.add('lToe', 0.35 * e); k.add('rToe', 0.35 * e);
      k.add('hipY', -0.3 * e + 0.015 * Math.sin(t * 32) * smooth(0.2, 0.4, t) * e); k.add('kneeOut', 0.45 * e);
      for (const sd of ['l', 'r']) { k.to(sd + 'Abd', 2.45, e); k.to(sd + 'Elb', 0.1, e); k.to(sd + 'Spread', 1, e); }
      k.add('chestPitch', 0.1 * e);
      k.add('brow', e); k.add('mouth', e); k.add('lidL', -0.38 * e); k.add('lidR', -0.38 * e);
    } },
    // AUX — the floss
    floss: { dur: 0.95, f(t, A, s, P, k) {
      const e = smooth(0, 0.08, t) * smooth(0.95, 0.8, t), c = Math.sin(U.TAU * 3 * t / 0.9), c2 = Math.sin(U.TAU * 6 * t / 0.9);
      k.add('hipX', -0.08 * c * e); k.add('hipRoll', -0.1 * c * e);
      k.to('lAbd', 0.25 + 0.55 * c, e); k.to('rAbd', 0.25 - 0.55 * c, e);
      k.to('lFwd', 0.45 * c2, e); k.to('rFwd', -0.45 * c2, e); k.to('lElb', 0.05, e); k.to('rElb', 0.05, e);
      k.add('chestPitch', 0.08 * e); k.add('mouth', 0.3 * e); k.add('brow', 0.5 * e);
    } },
  };

  function moveFor(ev) {
    switch (ev.pad) {
      case 'kick': return 'jump';
      case 'snare': return ev.zone === 'rim' ? 'shimmy' : ev.zone === 'xstick' ? 'discoPoint' : 'bodyRoll';
      case 'tom1': return 'sprinkler';
      case 'tom2': return 'chicken';
      case 'tom3': return 'belly';
      case 'hihat': return ev.zone && ev.zone.indexOf('open') === 0 ? 'tipToeHold' : 'tipToe';
      case 'hhpedal': return 'nod';
      case 'crash1': return 'spin';
      case 'crash2': return 'splits';
      case 'ride': return ev.zone === 'bell' ? 'bellPoint' : 'shoulderBounce';
      default: return 'floss';
    }
  }

  // ------------------------------------------------------------------ textures
  function canvasTex(T, w, h, draw, srgb = true) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  // Loud holiday shirt: hibiscus flowers and palm leaves on lemon yellow
  function shirtTexture(T) {
    const t = canvasTex(T, 512, 512, (g, w, h) => {
      g.fillStyle = '#ffcf2e'; g.fillRect(0, 0, w, h);
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const leaf = (x, y, r, a) => {
        g.save(); g.translate(x, y); g.rotate(a);
        g.fillStyle = '#12a37c';
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(r * 0.5, -r * 0.35, r, 0); g.quadraticCurveTo(r * 0.5, r * 0.35, 0, 0); g.fill();
        g.strokeStyle = '#0b6e54'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(r, 0); g.stroke();
        g.restore();
      };
      const flower = (x, y, r, col) => {
        g.save(); g.translate(x, y); g.rotate(rnd() * 6);
        for (let i = 0; i < 5; i++) {
          g.rotate(U.TAU / 5);
          g.fillStyle = col; g.beginPath(); g.ellipse(r * 0.55, 0, r * 0.55, r * 0.38, 0, 0, U.TAU); g.fill();
        }
        g.fillStyle = '#fff2a8'; g.beginPath(); g.arc(0, 0, r * 0.22, 0, U.TAU); g.fill();
        g.strokeStyle = '#7a1040'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(r * 0.45, -r * 0.3); g.stroke();
        g.restore();
      };
      for (let i = 0; i < 26; i++) {
        const x = rnd() * w, y = rnd() * h;
        for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) leaf(x + dx, y + dy, 50 + rnd() * 40, rnd() * 6);
      }
      for (let i = 0; i < 16; i++) {
        const x = rnd() * w, y = rnd() * h, r = 30 + rnd() * 22, col = rnd() < 0.6 ? '#ff3d8b' : '#2f7bff';
        for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) flower(x + dx, y + dy, r, col);
      }
    });
    t.wrapS = t.wrapT = T.RepeatWrapping;
    return t;
  }

  function noiseNormal(T, size, strength) {
    // small random bumps → a normal map (fabric weave / skin pores)
    return canvasTex(T, size, size, (g, w, h) => {
      const hgt = new Float32Array(w * h);
      for (let i = 0; i < hgt.length; i++) hgt[i] = Math.random();
      // two box blurs
      for (let p = 0; p < 2; p++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x;
        hgt[i] = (hgt[i] * 2 + hgt[y * w + ((x + 1) % w)] + hgt[((y + 1) % h) * w + x]) / 4;
      }
      const id = g.createImageData(w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const dx = (hgt[y * w + ((x + 1) % w)] - hgt[y * w + ((x - 1 + w) % w)]) * strength;
        const dy = (hgt[((y + 1) % h) * w + x] - hgt[((y - 1 + h) % h) * w + x]) * strength;
        const l = Math.hypot(dx, dy, 1);
        id.data[i * 4] = (-dx / l * 0.5 + 0.5) * 255; id.data[i * 4 + 1] = (-dy / l * 0.5 + 0.5) * 255; id.data[i * 4 + 2] = (1 / l * 0.5 + 0.5) * 255; id.data[i * 4 + 3] = 255;
      }
      g.putImageData(id, 0, 0);
    }, false);
  }

  function softTex(T, smoke) {
    return canvasTex(T, 128, 128, (g) => {
      if (!smoke) {
        const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
        return;
      }
      for (let i = 0; i < 40; i++) {
        const x = 64 + U.rand(-30, 30), y = 64 + U.rand(-20, 20), r = U.rand(14, 34);
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      }
    });
  }

  DV.registerScene({
    id: 'dancer',
    name: 'Dance Floor',
    desc: 'A goofy dancer with a move for every pad — he jumps on the kick',
    create() {
      let W = 1, H = 1, failed = '', built = false;
      let T, renderer, scene, camera, rigs = [], mats = {}, backdropMat, beams = [], floorGlow, keyLight, rimL, rimR;
      let puffs = [], wisps = [];
      const active = [];
      const P = Object.assign({}, REST), S = Object.assign({}, REST);
      let clock = 0, grooveT = 0, lastJump = -9, side = 1, blinkIn = 2, blink = 0, lookT = 0, lookX = 0, lookY = 0;
      let bellyX = 0, bellyV = 0, flash = 0, tint = [0.6, 0.2, 1], hitPulse = 0, camPunch = 0;

      // ------------------------------------------------------------------ build
      function build() {
        built = true;
        if (!window.THREE) { failed = 'Three.js failed to load'; return; }
        T = window.THREE;
        try {
          renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        } catch (e) { failed = 'WebGL is not available on this computer'; return; }
        renderer.setPixelRatio(1);
        renderer.outputColorSpace = T.SRGBColorSpace;
        renderer.toneMapping = T.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = T.PCFSoftShadowMap;

        scene = new T.Scene();
        scene.background = new T.Color(0x05030a);
        camera = new T.PerspectiveCamera(30, 16 / 9, 0.05, 100);
        camera.position.set(0, 1.0, 4.0);

        buildMaterials();
        buildStage();
        buildLights();
        buildEnvMap();
        rigs.push(buildRig(false), buildRig(true));
        DV._dancer = { // test hooks for screenshots
          play(name, t, side) { active.length = 0; active.push({ name, t: t || 0, A: 1, s: side || 1, w: 1, rel: -1, frozen: t != null, hop: 1 }); },
          clear() { active.length = 0; },
        };
      }

      function buildMaterials() {
        const skinN = noiseNormal(T, 256, 1.5); skinN.wrapS = skinN.wrapT = T.RepeatWrapping; skinN.repeat.set(4, 4);
        const clothN = noiseNormal(T, 256, 3); clothN.wrapS = clothN.wrapT = T.RepeatWrapping; clothN.repeat.set(10, 10);
        mats.skin = new T.MeshPhysicalMaterial({
          color: 0x8c5a3b, roughness: 0.5, sheen: 0.6, sheenRoughness: 0.45, sheenColor: new T.Color(0xff9e78),
          clearcoat: 0.12, clearcoatRoughness: 0.5, normalMap: skinN, normalScale: new T.Vector2(0.25, 0.25),
        });
        const shirtTex = shirtTexture(T); shirtTex.repeat.set(2.2, 1.4);
        mats.shirt = new T.MeshPhysicalMaterial({ map: shirtTex, roughness: 0.72, sheen: 1, sheenRoughness: 0.6, sheenColor: new T.Color(0xfff0c0), normalMap: clothN, normalScale: new T.Vector2(0.35, 0.35), side: T.DoubleSide });
        mats.sleeve = mats.shirt.clone(); mats.sleeve.map = shirtTex.clone(); mats.sleeve.map.needsUpdate = true; mats.sleeve.map.repeat.set(1.2, 0.5);
        mats.pants = new T.MeshPhysicalMaterial({ color: 0x4b5a22, roughness: 0.8, sheen: 0.8, sheenRoughness: 0.7, sheenColor: new T.Color(0x9aae60), normalMap: clothN, normalScale: new T.Vector2(0.4, 0.4) });
        mats.stache = new T.MeshPhysicalMaterial({ color: 0x2a1a10, roughness: 0.8, sheen: 0.8, sheenColor: new T.Color(0x8a6a50) });
        mats.hair = new T.MeshPhysicalMaterial({ color: 0x15100c, roughness: 0.75, sheen: 0.6, sheenColor: new T.Color(0x6a5040), normalMap: clothN, normalScale: new T.Vector2(0.8, 0.8) });
        mats.eyeWhite = new T.MeshPhysicalMaterial({ color: 0xf2ece2, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 });
        mats.iris = new T.MeshPhysicalMaterial({ color: 0x4a2a16, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02 });
        mats.pupil = new T.MeshPhysicalMaterial({ color: 0x050302, roughness: 0.1, clearcoat: 1 });
        mats.mouth = new T.MeshStandardMaterial({ color: 0x3a0c10, roughness: 0.6 });
        mats.teeth = new T.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.3 });
        mats.leather = new T.MeshPhysicalMaterial({ color: 0x6b4222, roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.4 });
        mats.sole = new T.MeshStandardMaterial({ color: 0x2b1a10, roughness: 0.7 });
        mats.button = new T.MeshPhysicalMaterial({ color: 0xfaf5e8, roughness: 0.2, clearcoat: 1 });
        mats.nail = new T.MeshPhysicalMaterial({ color: 0xd9a58a, roughness: 0.3, clearcoat: 0.6 });
      }

      function buildStage() {
        // Smoky backdrop (and its reflection below the floor)
        backdropMat = new T.ShaderMaterial({
          uniforms: { uT: { value: 0 }, uPulse: { value: 0 }, uTint: { value: new T.Color(0.6, 0.2, 1) } },
          vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
          fragmentShader: `uniform float uT, uPulse; uniform vec3 uTint; varying vec2 vUv;
            float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
              return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
            float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
            void main(){
              vec2 p = vUv * vec2(3.2, 2.0);
              float t = uT * 0.05;
              float q = fbm(p + vec2(t, -t * 0.6));
              float s = fbm(p * 1.4 + q * 1.6 + vec2(-t * 1.3, t * 0.4));
              vec3 mag = vec3(0.55, 0.08, 0.62), blu = vec3(0.1, 0.14, 0.8);
              vec3 col = mix(mag, blu, smoothstep(0.25, 0.8, vUv.x + (q - 0.5) * 0.4));
              float smoke = smoothstep(0.35, 0.95, s);
              float glow = exp(-pow((vUv.x - 0.5) * 2.2, 2.0)) * 0.25;
              float floorFade = 0.75 + 0.25 * smoothstep(1.0, 0.5, vUv.y);
              vec3 c = col * (smoke * 1.25 + 0.12) * floorFade + col * glow;
              c += uTint * uPulse * 0.35 * smoke;
              c *= 0.85 + 0.6 * uPulse;
              gl_FragColor = vec4(c, 1.0);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }`,
        });
        const back = new T.Mesh(new T.PlaneGeometry(18, 7), backdropMat);
        back.position.set(0, 3.5, -4.5); scene.add(back);
        const backR = back.clone(); backR.scale.y = -1; backR.position.y = -3.5; scene.add(backR);

        // Glossy floor: semi-transparent so the mirrored dancer and backdrop below read as reflections
        const floorN = noiseNormal(T, 256, 1.2); floorN.wrapS = floorN.wrapT = T.RepeatWrapping; floorN.repeat.set(12, 12);
        const floor = new T.Mesh(new T.PlaneGeometry(30, 30), new T.MeshPhysicalMaterial({
          color: 0x140c24, roughness: 0.2, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06,
          transparent: true, opacity: 0.58, normalMap: floorN, normalScale: new T.Vector2(0.15, 0.15), envMapIntensity: 0.6,
        }));
        floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.renderOrder = 1;
        scene.add(floor);

        // Stage haze along the line where the floor meets the backdrop
        const hazeTex = canvasTex(T, 4, 128, (g, w, h) => {
          const gr = g.createLinearGradient(0, 0, 0, h);
          gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = gr; g.fillRect(0, 0, w, h);
        });
        const haze = new T.Mesh(new T.PlaneGeometry(22, 2.2), new T.MeshBasicMaterial({ map: hazeTex, color: 0x8a4ad8, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false }));
        haze.position.set(0, 0.0, -4.2); haze.renderOrder = 3; scene.add(haze);

        // Light pool on the floor
        const glowTex = softTex(T, false);
        floorGlow = new T.Mesh(new T.PlaneGeometry(4.5, 2.4), new T.MeshBasicMaterial({ map: glowTex, color: 0xb050ff, transparent: true, opacity: 0.35, blending: T.AdditiveBlending, depthWrite: false }));
        floorGlow.rotation.x = -Math.PI / 2; floorGlow.position.y = 0.002; floorGlow.renderOrder = 2;
        scene.add(floorGlow);

        // Sweeping light beams
        for (const [x, col] of [[-3.2, 0xff4ad8], [3.2, 0x4a6cff]]) {
          const g = new T.ConeGeometry(0.9, 6, 32, 1, true); g.translate(0, -3, 0);
          const m = new T.ShaderMaterial({
            transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
            uniforms: { uC: { value: new T.Color(col) }, uI: { value: 0.3 } },
            vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }',
            fragmentShader: `uniform vec3 uC; uniform float uI; varying vec2 vUv; varying vec3 vN, vV;
              void main(){ float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.5);
                float a = edge * pow(vUv.y, 1.4) * uI;
                gl_FragColor = vec4(uC * a, a); }`,
          });
          const beam = new T.Mesh(g, m);
          beam.position.set(x, 5.2, -2.2);
          beam.userData.base = x;
          scene.add(beam); beams.push(beam);
        }

        // Low smoke drifting over the floor, plus a pool of puffs for landings
        const smokeTex = softTex(T, true);
        for (let i = 0; i < 9; i++) {
          const s = new T.Sprite(new T.SpriteMaterial({ map: smokeTex, color: i % 2 ? 0xc070ff : 0x7090ff, transparent: true, opacity: 0.22, depthWrite: false }));
          s.position.set(U.rand(-4, 4), U.rand(0.15, 0.45), U.rand(-3.8, -0.9));
          s.scale.set(U.rand(2.5, 4), U.rand(0.8, 1.3), 1);
          s.userData.v = U.rand(0.05, 0.15) * (Math.random() < 0.5 ? -1 : 1);
          scene.add(s); wisps.push(s);
        }
        for (let i = 0; i < 18; i++) {
          const s = new T.Sprite(new T.SpriteMaterial({ map: smokeTex, color: 0xe0c8ff, transparent: true, opacity: 0, depthWrite: false }));
          s.visible = false; s.userData.age = 9; scene.add(s); puffs.push(s);
        }
      }

      function buildLights() {
        scene.add(new T.HemisphereLight(0x3a2860, 0x08040e, 0.6));
        keyLight = new T.SpotLight(0xfff0e2, 40, 20, 0.42, 0.65, 1.6);
        keyLight.position.set(1.4, 4.6, 4.2); keyLight.target.position.set(0, 0.9, 0);
        keyLight.castShadow = true; keyLight.shadow.mapSize.set(2048, 2048); keyLight.shadow.bias = -0.0004; keyLight.shadow.radius = 4;
        keyLight.shadow.camera.near = 2; keyLight.shadow.camera.far = 12;
        scene.add(keyLight, keyLight.target);
        const fill = new T.DirectionalLight(0xb8c8ff, 0.8); fill.position.set(-3, 2, 4); scene.add(fill);
        rimL = new T.SpotLight(0xff3cc8, 70, 15, 0.6, 0.6, 1.5); rimL.position.set(-2.8, 3.2, -2.6); rimL.target.position.set(0, 1, 0);
        rimR = new T.SpotLight(0x3c64ff, 70, 15, 0.6, 0.6, 1.5); rimR.position.set(2.8, 3.2, -2.6); rimR.target.position.set(0, 1, 0);
        scene.add(rimL, rimL.target, rimR, rimR.target);
      }

      function buildEnvMap() {
        const es = new T.Scene();
        es.add(new T.Mesh(new T.SphereGeometry(30, 24, 12), new T.MeshBasicMaterial({ color: 0x0a0612, side: T.BackSide })));
        const panel = (c, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
        panel(0xffffff, 4, 12, 12, 10, 6); panel(0xff40d0, -14, 6, -8, 8, 10); panel(0x4060ff, 14, 6, -8, 8, 10); panel(0x301848, 0, -10, 0, 40, 40);
        const pm = new T.PMREMGenerator(renderer);
        scene.environment = pm.fromScene(es, 0.02).texture;
        pm.dispose();
      }

      // ---------------------------------------------------------------- character
      function limb(r1, r2, len, mat) { // tapered limb hanging along -Y from the origin, rounded ends
        const g = new T.CylinderGeometry(r1, r2, len, 20, 6, true); g.translate(0, -len / 2, 0);
        const grp = new T.Group();
        grp.add(new T.Mesh(g, mat));
        const top = new T.Mesh(new T.SphereGeometry(r1, 20, 12), mat); grp.add(top);
        const bot = new T.Mesh(new T.SphereGeometry(r2, 20, 12), mat); bot.position.y = -len; grp.add(bot);
        return grp;
      }
      function ell(mat, sx, sy, sz, x = 0, y = 0, z = 0, seg = 32) {
        const m = new T.Mesh(new T.SphereGeometry(1, seg, Math.round(seg * 0.7)), mat);
        m.scale.set(sx, sy, sz); m.position.set(x, y, z); return m;
      }

      function shirtGeometry() {
        const g = new T.CylinderGeometry(1, 1, 1, 56, 24, true);
        const p = g.attributes.position;
        const prof = [[0, 0.168, 0.2], [0.25, 0.158, 0.17], [0.55, 0.166, 0.128], [0.78, 0.176, 0.118], [0.88, 0.14, 0.1], [0.95, 0.085, 0.07], [1, 0.058, 0.055]];
        const at = (v, k) => {
          for (let i = 1; i < prof.length; i++) if (v <= prof[i][0]) {
            const a = prof[i - 1], b = prof[i], f = smooth(a[0], b[0], v);
            return U.lerp(a[k], b[k], f);
          }
          return prof[prof.length - 1][k];
        };
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), z = p.getZ(i), v = p.getY(i) + 0.5;
          const th = Math.atan2(x, z), fr = 0.5 + 0.5 * Math.cos(th);
          const rx = at(v, 1), rzF = at(v, 2), rzB = Math.min(rzF, 0.11 + 0.01 * v);
          const rz = U.lerp(rzB, rzF, smooth(0.2, 0.9, fr));
          p.setXYZ(i, Math.sin(th) * rx, -0.12 + v * 0.42, Math.cos(th) * rz);
        }
        g.computeVertexNormals();
        return g;
      }

      function headGeometry() {
        const g = new T.SphereGeometry(1, 64, 48);
        const p = g.attributes.position, col = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) {
          let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
          // short hair painted on, with a receding hairline and a slightly fuzzy edge
          const fuzz = 0.02 * Math.sin(x * 40) * Math.cos(z * 37) + 0.015 * Math.sin(y * 53 + x * 21);
          const hair = smooth(-0.03, 0.03, y - (0.08 + 0.5 * z + 0.18 * Math.max(0, z) * Math.abs(x) * 2) + fuzz);
          col[i * 3] = U.lerp(1, 0.05, hair); col[i * 3 + 1] = U.lerp(1, 0.08, hair); col[i * 3 + 2] = U.lerp(1, 0.14, hair);
          const low = smooth(0.1, -1, y);
          x *= 0.105 * (1 - 0.22 * low); z *= 0.118 * (1 - 0.1 * low) * (z > 0 ? 0.96 : 1.04); y *= 0.14;
          if (y < -0.09) z += 0.01 * smooth(-0.09, -0.14, y); // a bit of chin
          p.setXYZ(i, x, y, z);
        }
        g.setAttribute('color', new T.BufferAttribute(col, 3));
        g.computeVertexNormals();
        return g;
      }

      function buildHand(s, mat) {
        const hand = new T.Group();
        hand.add(ell(mat, 0.034, 0.045, 0.016, 0, -0.04, 0, 20));
        const fingers = [];
        for (let i = 0; i < 4; i++) {
          const f = new T.Group();
          f.position.set((i - 1.5) * 0.016, -0.075, 0);
          const seg = limb(0.0075, 0.0065, 0.05, mat); f.add(seg);
          hand.add(f); fingers.push(f);
        }
        const th = new T.Group(); th.position.set(s * 0.028, -0.035, 0.008); th.rotation.z = s * 0.7;
        th.add(limb(0.008, 0.007, 0.04, mat)); hand.add(th);
        hand.userData.fingers = fingers; hand.userData.thumb = th;
        return hand;
      }

      function buildFoot() {
        const foot = new T.Group();
        // sandal sole (rounded rectangle)
        const sh = new T.Shape(), w = 0.052, l0 = -0.075, l1 = 0.17, r = 0.045;
        sh.moveTo(-w + r * 0.5, l0); sh.lineTo(w - r * 0.5, l0); sh.quadraticCurveTo(w, l0, w, l0 + r * 0.5);
        sh.lineTo(w + 0.006, l1 - r); sh.quadraticCurveTo(w + 0.006, l1, 0, l1); sh.quadraticCurveTo(-w - 0.006, l1, -w - 0.006, l1 - r);
        sh.lineTo(-w, l0 + r * 0.5); sh.quadraticCurveTo(-w, l0, -w + r * 0.5, l0);
        const sg = new T.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 3, curveSegments: 10 });
        sg.rotateX(Math.PI / 2); sg.translate(0, -0.053, 0);
        const sole = new T.Mesh(sg, mats.sole); foot.add(sole);
        // foot
        foot.add(ell(mats.skin, 0.042, 0.03, 0.105, 0, -0.035, 0.05, 28));
        for (let i = 0; i < 5; i++) foot.add(ell(mats.skin, 0.011 - i * 0.001, 0.011, 0.014, -0.03 + i * 0.015, -0.042, 0.145 - Math.abs(i - 1) * 0.006, 12));
        // strap
        const strap = new T.Mesh(new T.TorusGeometry(0.046, 0.009, 8, 24, Math.PI), mats.leather);
        strap.position.set(0, -0.05, 0.07); strap.scale.set(1, 0.8, 1); foot.add(strap);
        foot.add(ell(mats.skin, 0.03, 0.03, 0.03, 0, 0, 0, 16)); // ankle
        foot.traverse((o) => { if (o.isMesh) o.castShadow = true; });
        return foot;
      }

      function buildRig(mirror) {
        const R = { root: new T.Group(), mirror, side: {} };
        if (mirror) R.root.scale.y = -1;
        scene.add(R.root);
        const add = (parent, obj) => { parent.add(obj); return obj; };
        const hips = add(R.root, new T.Group()); R.hips = hips;
        hips.rotation.order = 'YXZ';
        // pelvis, waistband
        hips.add(ell(mats.pants, 0.17, 0.12, 0.122, 0, -0.01, 0));
        const band = new T.Mesh(new T.TorusGeometry(0.15, 0.018, 10, 40), mats.pants); band.rotation.x = Math.PI / 2; band.position.y = 0.065; band.scale.set(1, 0.8, 1); hips.add(band);
        const spine = add(hips, new T.Group()); spine.position.y = 0.06; R.spine = spine;
        // belly (poking out under the shirt) + belly button
        const belly = new T.Group(); spine.add(belly); R.belly = belly;
        belly.add(ell(mats.skin, 0.148, 0.122, 0.148, 0, 0.055, 0.042, 40));
        belly.add(ell(mats.mouth, 0.008, 0.01, 0.006, 0, 0.03, 0.188, 10));
        const chest = add(spine, new T.Group()); chest.position.y = 0.2; R.chest = chest;
        const shirt = new T.Mesh(shirtGeometry(), mats.shirt); chest.add(shirt);
        for (let i = 0; i < 4; i++) chest.add(ell(mats.button, 0.008, 0.008, 0.004, 0.012, -0.08 + i * 0.075 + (i === 0 ? 0.01 : 0), i === 0 ? 0.175 : 0.122 - i * 0.012, 10));
        for (const s of [-1, 1]) { // collar flaps
          const c = new T.Mesh(new T.PlaneGeometry(0.06, 0.07), mats.shirt);
          c.position.set(s * 0.04, 0.27, 0.06); c.rotation.set(-0.5, s * 0.35, s * 0.55); chest.add(c);
        }
        const neck = add(chest, new T.Group()); neck.position.set(0, 0.29, 0.0); R.neck = neck;
        neck.add(limb(0.044, 0.046, 0.1, mats.skin)).rotation.x = Math.PI;
        const head = add(neck, new T.Group()); head.position.set(0, 0.095, 0.012); head.scale.setScalar(1.32); R.head = head;
        head.rotation.order = 'YXZ';
        buildFace(R, head);

        // arms
        for (const s of [1, -1]) {
          const A = {};
          const sh = add(chest, new T.Group()); sh.position.set(s * 0.165, 0.215, -0.005); sh.rotation.order = 'ZXY';
          sh.add(limb(0.034, 0.03, 0.29, mats.skin));
          const sleeve = new T.Mesh(new T.CylinderGeometry(0.058, 0.052, 0.15, 24, 1, true), mats.sleeve); sleeve.position.y = -0.06; sh.add(sleeve);
          sh.add(ell(mats.sleeve, 0.055, 0.026, 0.055, 0, -0.005, 0, 20));
          const el = add(sh, new T.Group()); el.position.y = -0.29;
          el.add(limb(0.029, 0.024, 0.27, mats.skin));
          const wr = add(el, new T.Group()); wr.position.y = -0.27;
          const hand = buildHand(s, mats.skin); wr.add(hand);
          Object.assign(A, { sh, el, wr, hand });
          R.side[s] = A;
        }
        // legs (placed by IK each frame, in root space)
        for (const s of [1, -1]) {
          const A = R.side[s];
          A.thigh = add(R.root, limb(0.074, 0.05, L1, mats.pants));
          A.shin = add(R.root, limb(0.05, 0.043, L2, mats.pants));
          const cuff = new T.Mesh(new T.TorusGeometry(0.046, 0.014, 8, 24), mats.pants); cuff.rotation.x = Math.PI / 2; cuff.position.y = -L2 + 0.035; A.shin.add(cuff);
          A.foot = add(R.root, buildFoot());
        }
        R.root.traverse((o) => { if (o.isMesh) { o.castShadow = !mirror; o.receiveShadow = !mirror; } });
        return R;
      }

      function buildFace(R, head) {
        const c = new T.Group(); c.position.y = 0.115; head.add(c);
        if (!mats.head) { mats.head = mats.skin.clone(); mats.head.vertexColors = true; }
        c.add(new T.Mesh(headGeometry(), mats.head));
        // ears
        for (const s of [-1, 1]) { const e = ell(mats.skin, 0.018, 0.034, 0.026, s * 0.102, 0.0, -0.01, 16); e.rotation.y = s * 0.3; c.add(e); }
        // nose: big and droopy
        const nb = ell(mats.skin, 0.022, 0.045, 0.026, 0, 0.0, 0.11, 20); nb.rotation.x = -0.35; c.add(nb);
        c.add(ell(mats.skin, 0.03, 0.026, 0.026, 0, -0.032, 0.132, 24));
        for (const s of [-1, 1]) c.add(ell(mats.skin, 0.014, 0.012, 0.014, s * 0.024, -0.04, 0.12, 12));
        // eyes with heavy lids
        R.eyes = [];
        for (const s of [-1, 1]) {
          const eg = new T.Group(); eg.position.set(s * 0.04, 0.028, 0.086); c.add(eg);
          eg.add(ell(mats.eyeWhite, 0.026, 0.026, 0.026, 0, 0, 0, 24));
          const look = new T.Group(); eg.add(look);
          look.add(ell(mats.iris, 0.0125, 0.0125, 0.006, 0, 0, 0.024, 16));
          look.add(ell(mats.pupil, 0.006, 0.006, 0.004, 0, 0, 0.028, 12));
          const lid = new T.Mesh(new T.SphereGeometry(0.0285, 24, 12, 0, U.TAU, 0, Math.PI / 2), mats.skin); eg.add(lid);
          const lower = new T.Mesh(new T.SphereGeometry(0.0275, 24, 12, 0, U.TAU, Math.PI * 0.62, Math.PI * 0.38), mats.skin); eg.add(lower);
          const brow = new T.Group(); brow.position.set(s * 0.0, 0.038, 0.016); eg.add(brow);
          const bm = new T.Mesh(new T.CapsuleGeometry(0.0075, 0.036, 4, 10), mats.hair); bm.rotation.z = Math.PI / 2; brow.add(bm);
          R.eyes.push({ s, eg, look, lid, brow });
        }
        // mouth + bushy mustache
        const mouth = new T.Group(); mouth.position.set(0, -0.083, 0.098); c.add(mouth); R.mouth = mouth;
        const mi = ell(mats.mouth, 0.03, 0.014, 0.012, 0, 0, 0, 20); mouth.add(mi);
        const teeth = ell(mats.teeth, 0.024, 0.006, 0.008, 0, 0.007, 0.004, 16); mouth.add(teeth);
        R.lowerLip = ell(mats.skin, 0.03, 0.009, 0.012, 0, -0.012, 0.004, 16); mouth.add(R.lowerLip);
        const stache = new T.Group(); stache.position.set(0, -0.058, 0.118); c.add(stache); R.stache = stache;
        // one smooth tapered tube, thick in the middle and curling down at the ends
        const curve = new T.CatmullRomCurve3([
          new T.Vector3(-0.062, -0.03, -0.022), new T.Vector3(-0.042, -0.006, -0.008), new T.Vector3(-0.018, 0.004, 0.0),
          new T.Vector3(0, 0.002, 0.002), new T.Vector3(0.018, 0.004, 0.0), new T.Vector3(0.042, -0.006, -0.008), new T.Vector3(0.062, -0.03, -0.022),
        ]);
        const NS = 48, NR = 14, sp = [], si = [], z = new T.Vector3(0, 0, 1), n1 = new T.Vector3(), n2 = new T.Vector3();
        for (let i = 0; i <= NS; i++) {
          const u = i / NS, c0 = curve.getPoint(u), tn = curve.getTangent(u);
          n1.crossVectors(tn, z).normalize(); n2.crossVectors(n1, tn).normalize();
          const r = 0.0025 + 0.0125 * Math.pow(Math.sin(Math.PI * u), 0.7) * (1 - 0.25 * Math.abs(Math.sin(Math.PI * 2 * u)));
          for (let j = 0; j < NR; j++) {
            const ph = (j / NR) * U.TAU;
            sp.push(c0.x + (Math.cos(ph) * n1.x * r + Math.sin(ph) * n2.x * r * 0.75), c0.y + (Math.cos(ph) * n1.y * r + Math.sin(ph) * n2.y * r * 0.75), c0.z + (Math.cos(ph) * n1.z * r + Math.sin(ph) * n2.z * r * 0.75));
            if (i < NS) { const a0 = i * NR + j, b0 = i * NR + (j + 1) % NR; si.push(a0, a0 + NR, b0, b0, a0 + NR, b0 + NR); }
          }
        }
        const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3)); sg.setIndex(si); sg.computeVertexNormals();
        stache.add(new T.Mesh(sg, mats.stache));
      }

      // ---------------------------------------------------------------- posing
      const _v = {};
      function applyPose(R, p) {
        if (!_v.a) { _v.a = new T.Vector3(); _v.b = new T.Vector3(); _v.k = new T.Vector3(); _v.d = new T.Vector3(); _v.pole = new T.Vector3(); _v.e = new T.Euler(0, 0, 0, 'YXZ'); _v.q = new T.Quaternion(); _v.down = new T.Vector3(0, -1, 0); }
        const { a, b, k, d, pole, e, q, down } = _v;
        R.root.position.y = R.mirror ? -p.rootY : p.rootY;
        R.root.rotation.y = p.rootYaw;
        R.hips.position.set(p.hipX, HIP_H + p.hipY, p.hipZ);
        R.hips.rotation.set(p.hipPitch, p.hipYaw, p.hipRoll);
        R.spine.rotation.set(p.spinePitch, p.spineYaw, p.spineRoll);
        R.chest.rotation.set(p.chestPitch, p.chestYaw, p.chestRoll);
        const br = Math.sin(clock * 1.6);
        R.chest.scale.set(1 + 0.012 * br, 1 + 0.006 * br, 1 + 0.018 * br);
        R.neck.rotation.x = p.neckPitch;
        R.head.rotation.set(p.headPitch, p.headYaw, p.headRoll);
        R.belly.scale.set(1 - 0.03 * bellyX, 1 + 0.06 * bellyX, 1 + 0.03 * bellyX);
        R.belly.position.y = -0.01 * bellyX;
        // face
        R.mouth.scale.set(0.8 + 0.35 * p.smile - 0.2 * p.mouth, 0.2 + 1.7 * p.mouth + 0.15 * p.smile, 1);
        R.lowerLip.position.y = -0.012 - 0.004 * p.mouth;
        R.stache.position.y = -0.058 + 0.004 * p.smile + 0.003 * Math.sin(clock * 3);
        R.stache.scale.x = 1 + 0.12 * p.smile;
        for (const E of R.eyes) {
          const lid = U.clamp((E.s < 0 ? p.lidR : p.lidL) + blink, -0.4, 1);
          E.lid.rotation.x = U.lerp(-0.75, 1.55, (lid + 0.4) / 1.4);
          E.look.rotation.set(-p.eyeY * 0.4, p.eyeX * 0.5, 0);
          E.brow.position.y = 0.038 + 0.012 * p.brow - 0.004 * (lid - 0.38);
          E.brow.rotation.z = E.s * (0.12 + 0.25 * p.brow);
        }
        // arms (FK)
        for (const s of [1, -1]) {
          const A = R.side[s], c = s > 0 ? 'l' : 'r';
          A.sh.rotation.set(-p[c + 'Fwd'], s * p[c + 'Tw'], s * p[c + 'Abd']);
          A.el.rotation.x = -p[c + 'Elb'];
          A.wr.rotation.set(-0.2, 0, s * p[c + 'Wr']);
          const sp = p[c + 'Spread'];
          A.hand.userData.fingers.forEach((f, i) => { f.rotation.z = (i - 1.5) * 0.22 * sp; f.rotation.x = -0.5 * (1 - U.clamp(sp, 0, 1)) + 0.4 * U.clamp(-sp, 0, 1) * (i ? 1 : -0.6); });
        }
        // legs (two-bone IK)
        e.set(p.hipPitch, p.hipYaw, p.hipRoll);
        for (const s of [1, -1]) {
          const A = R.side[s], c = s > 0 ? 'l' : 'r';
          a.set(s * 0.093, -0.045, 0).applyEuler(e).add(R.hips.position);          // hip joint
          const heel = U.clamp(p[c + 'Heel'], 0, 1.2);
          b.set(s * p[c + 'FootX'], ANK_H + p[c + 'FootY'] + 0.125 * heel, p[c + 'FootZ'] - 0.03 * heel); // ankle
          d.copy(b).sub(a);
          let dist = d.length();
          dist = Math.min(dist, (L1 + L2) * 0.999); d.normalize();
          const al = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, L1 * L1 - al * al));
          pole.set(s * p.kneeOut, 0, 1).applyAxisAngle(_v.down, -p.hipYaw * 0.7).normalize();
          pole.addScaledVector(d, -pole.dot(d)).normalize();
          k.copy(a).addScaledVector(d, al).addScaledVector(pole, h);
          const hipJ = a.clone(), ankle = a.clone().addScaledVector(d, dist);
          A.thigh.position.copy(hipJ); A.thigh.quaternion.setFromUnitVectors(down, k.clone().sub(hipJ).normalize());
          A.shin.position.copy(k); A.shin.quaternion.setFromUnitVectors(down, ankle.clone().sub(k).normalize());
          A.foot.position.copy(ankle);
          A.foot.rotation.set(0.85 * heel, s * p[c + 'Toe'] + p.hipYaw * 0.3, 0, 'YXZ');
        }
      }

      // --------------------------------------------------------------- animate
      function solve(dt, st) {
        for (const ch of CH) P[ch] = REST[ch];
        // groove: bobs along when you're playing, breathes and looks around when you're not
        const g = U.clamp(0.15 + st.energy * 1.4, 0, 1);
        grooveT += dt * (1.55 + 0.35 * U.clamp(st.energy, 0, 1));
        const ph = grooveT * U.TAU;
        P.hipY += -0.028 * g * (0.5 - 0.5 * Math.cos(ph));
        P.headPitch += 0.07 * g * Math.sin(ph - 0.7);
        P.chestRoll += 0.05 * g * Math.sin(ph / 2); P.hipX += 0.025 * g * Math.sin(ph / 2); P.headRoll -= 0.04 * g * Math.sin(ph / 2);
        P.lAbd += 0.06 * g * Math.sin(ph / 2); P.rAbd -= 0.06 * g * Math.sin(ph / 2);
        P.lElb += 0.15 * g * (0.5 + 0.5 * Math.sin(ph)); P.rElb += 0.15 * g * (0.5 + 0.5 * Math.sin(ph + 1));
        P.smile += 0.3 * g;
        lookT -= dt;
        if (lookT < 0) { lookT = U.rand(1, 3); lookX = U.rand(-0.6, 0.6); lookY = U.rand(-0.2, 0.3); }
        P.eyeX += lookX * (1 - g); P.eyeY += lookY * (1 - g); P.headYaw += 0.15 * lookX * (1 - g);

        const k = {
          add: (ch, v) => { P[ch] += v; },
          to: null,
        };
        for (let i = active.length - 1; i >= 0; i--) {
          const a = active[i], M = MOVES[a.name];
          if (!a.frozen) a.t += dt;
          if (a.t > M.dur) { active.splice(i, 1); continue; }
          let w = 1;
          if (a.rel >= 0) { a.rel += dt; w = Math.max(0, 1 - a.rel / 0.18); if (w <= 0) { active.splice(i, 1); continue; } }
          k.add = (ch, v) => { P[ch] += v * w; };
          k.to = (ch, v, e) => { P[ch] += (v - REST[ch]) * e * w; };
          const prevLand = a.t - dt < 0.38 && a.t >= 0.38;
          M.f(a.t, a.A, a.s, P, k, { hop: a.hop, jiggle: (x) => { bellyV += x * dt * 60; } });
          if (a.name === 'jump' && prevLand) { bellyV -= 3.2 * a.hop; puff(1.0 * a.hop); camPunch = Math.max(camPunch, 0.5 * a.hop); }
        }
        // smooth every channel a little so moves blend instead of snapping
        const f = 1 - Math.exp(-dt * 24);
        for (const ch of CH) S[ch] += (P[ch] - S[ch]) * f;
        S.rootYaw = P.rootYaw; // spins stay crisp
        // belly jiggle spring
        bellyV += (-bellyX * 260 - bellyV * 9) * dt; bellyX += bellyV * dt;
        bellyX = U.clamp(bellyX, -1.5, 1.5);
        // blink
        blinkIn -= dt;
        if (blinkIn < 0) { blink = 1; blinkIn = U.rand(2, 5); }
        blink = Math.max(0, blink - dt * 7);
      }

      function puff(str) {
        for (let i = 0; i < 6; i++) {
          const p = puffs.find((x) => x.userData.age > 1.4) || puffs[0];
          const a = (i / 6) * U.TAU + Math.random();
          p.userData = { age: 0, vx: Math.cos(a) * 1.3 * str, vz: Math.sin(a) * 0.6 * str, s0: U.rand(0.4, 0.7), str };
          p.position.set(Math.cos(a) * 0.2, 0.08, Math.sin(a) * 0.12);
          p.visible = true;
        }
      }

      return {
        resize(w, h) {
          W = w; H = h;
          if (!built) build();
          if (failed) return;
          const k = Math.min(1, Math.sqrt((1920 * 1080) / (W * H)));
          renderer.setSize(Math.max(2, Math.round(W * k)), Math.max(2, Math.round(H * k)), false);
          camera.aspect = W / H;
          camera.fov = W / H < 1 ? 46 : W / H < 1.4 ? 36 : 30;
          camera.updateProjectionMatrix();
        },
        enter() {},
        hit(ev, st) {
          if (failed) return;
          const name = moveFor(ev), M = MOVES[name];
          const A = 0.55 + 0.45 * ev.vel;
          side = -side;
          const rgb = U.hslToRgb(st.hue(ev.pad), 1, 0.6);
          tint = [rgb[0] / 255, rgb[1] / 255, rgb[2] / 255];
          hitPulse = Math.max(hitPulse, ev.group === 'cymbal' ? 1 : ev.group === 'kick' ? 0.6 : 0.25);
          if (name === 'jump') {
            const since = clock - lastJump; lastJump = clock;
            for (const a of active) if (a.name === 'jump' && a.rel < 0) a.rel = 0;
            active.push({ name, t: 0, A, s: side, rel: -1, hop: U.clamp(since / 0.4, 0.35, 1) });
            return;
          }
          if (M.layer) {
            const same = active.find((a) => a.name === name && a.rel < 0);
            if (same) { same.rel = 0; }
            active.push({ name, t: 0, A, s: side, rel: -1, hop: 1 });
          } else {
            for (const a of active) if (!MOVES[a.name].layer && a.rel < 0) a.rel = 0; // the new set piece takes over
            active.push({ name, t: 0, A, s: side, rel: -1, hop: 1 });
          }
          if (ev.group === 'cymbal') { flash = 1; puff(0.7); }
          if (active.length > 10) active.shift();
        },
        choke() { flash *= 0.3; },
        update(dt, st) {
          if (failed) return;
          clock += dt;
          solve(dt, st);
          for (const R of rigs) applyPose(R, S);
          flash *= Math.exp(-dt * 3); hitPulse *= Math.exp(-dt * 3.5); camPunch *= Math.exp(-dt * 5);
          backdropMat.uniforms.uT.value = clock;
          backdropMat.uniforms.uPulse.value = 0.2 + 0.5 * U.clamp(st.energy, 0, 1) * 0.6 + hitPulse * 0.6;
          backdropMat.uniforms.uTint.value.setRGB(tint[0], tint[1], tint[2]);
          beams.forEach((b, i) => {
            const sgn = i ? -1 : 1;
            b.rotation.z = sgn * (0.45 + 0.25 * Math.sin(clock * 0.6 + i * 2));
            b.rotation.x = 0.25 * Math.sin(clock * 0.4 + i);
            b.material.uniforms.uI.value = 0.22 + 0.6 * flash + 0.15 * hitPulse;
          });
          rimL.intensity = 70 * (1 + 0.8 * flash); rimR.intensity = 70 * (1 + 0.8 * flash);
          keyLight.intensity = 40 * (1 + 0.25 * hitPulse);
          floorGlow.material.color.setRGB(0.55 + 0.45 * tint[0] * hitPulse, 0.25 + 0.5 * tint[1] * hitPulse, 1);
          floorGlow.material.opacity = 0.3 + 0.35 * hitPulse;
          floorGlow.position.set(S.hipX, 0.002, 0);
          for (const s of wisps) { s.position.x += s.userData.v * dt; if (Math.abs(s.position.x) > 5) s.userData.v *= -1; }
          for (const p of puffs) {
            const u = p.userData; if (!p.visible) continue;
            u.age += dt;
            if (u.age > 1.4) { p.visible = false; continue; }
            p.position.x += u.vx * dt; p.position.z += u.vz * dt; p.position.y += 0.15 * dt;
            u.vx *= Math.exp(-dt * 2); u.vz *= Math.exp(-dt * 2);
            const sc = u.s0 + u.age * 0.9;
            p.scale.set(sc * 1.6, sc * 0.7, 1);
            p.material.opacity = 0.5 * u.str * (1 - u.age / 1.4);
          }
          // camera: gentle drift, a nudge on landings
          const ty = 1.0 + 0.4 * S.rootY;
          camera.position.set(0.12 * Math.sin(clock * 0.21), 1.0 + 0.03 * Math.sin(clock * 0.33) - 0.03 * camPunch, 4.0 - 0.15 * camPunch);
          camera.lookAt(0, U.lerp(0.95, ty, 0.5), 0);
        },
        draw(ctx, st) {
          if (failed) {
            ctx.fillStyle = '#0a0612'; ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = '#e0d0ff'; ctx.font = `${Math.round(H / 30)}px system-ui, sans-serif`; ctx.textAlign = 'center';
            ctx.fillText('Dance Floor needs 3D graphics: ' + failed, W / 2, H / 2);
            return;
          }
          renderer.render(scene, camera);
          ctx.globalCompositeOperation = 'source-over';
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(renderer.domElement, 0, 0, W, H);
          const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.hypot(W, H) * 0.62);
          v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)');
          ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
        },
      };
    },
  });
})(window.DV);
