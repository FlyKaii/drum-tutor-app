// Shared building blocks for the fly-through worlds (Rock Fest '95, Pixel Quest, Hellscape).
// They follow Aero Dream's rules: the camera flies an endless loop through a 3D world, a ring
// waveform floats in the middle of the screen and every drum sends its own wave around it.
// On top of that, the scenery itself plays along: every reactive prop is given a random drum,
// and the props light up / jump / fire whenever that drum is hit. Crashes also set off a random
// handful of props at once, so something different happens every time you fly past.
(function (DV) {
  const U = DV.util;
  const F = (DV.fly = {});

  F.smooth = (a, b, x) => { const t = U.clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  F.wrapA = (a) => { a = (a + Math.PI) % U.TAU; if (a < 0) a += U.TAU; return a - Math.PI; };
  F.rng = (seed) => { let s = seed % 2147483647 || 1; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; };

  // Where on the ring (radians, 0 = right, counter-clockwise) each pad's waves start.
  F.PAD_ANGLE = {
    kick: -Math.PI / 2, snare: Math.PI * 0.85, tom1: Math.PI * 0.62, tom2: Math.PI * 0.38, tom3: Math.PI * 0.15,
    hihat: Math.PI * 1.1, hhpedal: -Math.PI * 0.7, crash1: Math.PI * 0.75, crash2: Math.PI * 0.25,
    ride: -Math.PI * 0.12, aux: -Math.PI * 0.3,
  };
  F.PAD_IDS = DV.PADS.map((p) => p.id);
  F.NPAD = F.PAD_IDS.length;
  F.padIdx = (id) => F.PAD_IDS.indexOf(id);
  // Pick a random pad index from a list of pad ids (props choose which drum they listen to).
  F.pickPad = (ids, rnd = Math.random) => F.padIdx(ids[Math.floor(rnd() * ids.length)]);

  // ------------------------------------------------------------ renderer
  // One WebGL renderer for all the fly-through scenes (only one is ever on screen).
  let shared = null, sharedErr = '';
  F.renderer = function (T) {
    if (shared || sharedErr) return shared;
    try {
      shared = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      shared.setPixelRatio(1);
      shared.outputColorSpace = T.SRGBColorSpace;
    } catch (e) { sharedErr = 'WebGL is not available on this computer'; }
    return shared;
  };
  F.rendererError = () => sharedErr;
  F.renderTo = function (r, scene, camera, w, h, toneMapping) {
    const c = r.domElement;
    if (c.width !== w || c.height !== h) r.setSize(w, h, false);
    r.toneMapping = toneMapping;
    r.render(scene, camera);
    return c;
  };
  F.drawFail = function (ctx, W, H, name, msg, bg, fg) {
    ctx.fillStyle = bg || '#120a1a'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = fg || '#ffd9c0'; ctx.font = `${Math.round(H / 30)}px system-ui, sans-serif`; ctx.textAlign = 'center';
    ctx.fillText(name + ' needs 3D graphics: ' + (msg || 'not available'), W / 2, H / 2);
  };

  F.canvasTex = function (T, w, h, draw, pixel) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    if (pixel) { t.magFilter = T.NearestFilter; t.minFilter = T.NearestMipmapLinearFilter; }
    return t;
  };
  // A colour for custom shaders that write display (sRGB) values directly.
  F.rawColor = (T, hex) => new T.Color().setRGB(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
  F.glowTexture = function (T) {
    return F.canvasTex(T, 128, 128, (g) => {
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.5)');
      gr.addColorStop(0.6, 'rgba(255,255,255,0.1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    });
  };

  // --------------------------------------------------------- pad energies
  // Every reactive prop shader reads these: uPE[i] = how hard pad i was just hit (decays),
  // uPC[i] = that pad's colour. uBurst / uSeed pick a random subset of props on crashes.
  F.GLSL_PAD = `
    uniform float uPE[${F.NPAD}]; uniform vec3 uPC[${F.NPAD}]; uniform float uPT[${F.NPAD}], uPV[${F.NPAD}];
    uniform float uT, uBurst, uSeed, uKick, uMusic, uBT;
    float padE(float i) { return uPE[int(i + 0.5)]; }
    vec3 padC(float i) { return uPC[int(i + 0.5)]; }
    float padT(float i) { return uPT[int(i + 0.5)]; } // seconds since that pad was hit
    float padV(float i) { return uPV[int(i + 0.5)]; } // how hard it was hit
    float hash1(float n) { return fract(sin(n) * 43758.5453123); }
    float burstSel(float seed) { return step(hash1(seed * 12.9898 + uSeed), 0.3); }
    float burstOn(float seed) { return burstSel(seed) * uBurst; }
    // seconds since this prop was last triggered (its own drum, or a crash that picked it)
    float hitT(float pad, float seed) { return min(padT(pad), burstSel(seed) > 0.5 ? uBT : 99.0); }
  `;
  F.PadFX = function (T) {
    const e = new Float32Array(F.NPAD), since = new Float32Array(F.NPAD).fill(99), vel = new Float32Array(F.NPAD);
    const cols = F.PAD_IDS.map(() => new T.Color(1, 1, 1));
    const uniforms = {
      uPE: { value: e }, uPC: { value: cols }, uT: { value: 0 }, uBurst: { value: 0 }, uSeed: { value: 0 },
      uKick: { value: 0 }, uMusic: { value: 0 }, uPT: { value: since }, uPV: { value: vel }, uBT: { value: 99 },
    };
    let hue = null;
    const fx = {
      uniforms, e, cols, since,
      // React harder for louder hits; cymbal crashes also trigger a random 30% of all props.
      hit(ev) {
        const i = F.padIdx(ev.pad);
        if (i < 0) return;
        e[i] = Math.min(1.6, Math.max(e[i] * 0.6, 0) + 0.35 + 0.9 * ev.vel);
        since[i] = 0; vel[i] = ev.vel;
        if (ev.group === 'cymbal') { uniforms.uBT.value = 0; uniforms.uBurst.value = Math.max(uniforms.uBurst.value, 0.6 + 0.6 * ev.vel); uniforms.uSeed.value = Math.random() * 1000; }
        if (ev.group === 'kick') uniforms.uKick.value = Math.min(1.3, uniforms.uKick.value + 0.5 + 0.5 * ev.vel);
      },
      update(dt, t, st, rate) {
        const k = Math.exp(-dt * (rate || 5));
        for (let i = 0; i < e.length; i++) { e[i] *= k; since[i] = Math.min(99, since[i] + dt); }
        uniforms.uBT.value = Math.min(99, uniforms.uBT.value + dt);
        uniforms.uBurst.value *= Math.exp(-dt * 2.2);
        uniforms.uKick.value *= Math.exp(-dt * 5);
        uniforms.uT.value = t;
        const audioOn = DV.audio && DV.audio.status === 'on';
        uniforms.uMusic.value += ((audioOn ? Math.min(1, DV.audio.level * 1.2) : 0) - uniforms.uMusic.value) * (1 - Math.exp(-dt * 8));
        if (hue !== st.hueShift) {
          hue = st.hueShift;
          F.PAD_IDS.forEach((id, i) => { const c = U.hslToRgb(st.hue(id), 1, 0.6); cols[i].setRGB(c[0] / 255, c[1] / 255, c[2] / 255, T.SRGBColorSpace); });
        }
      },
    };
    return fx;
  };

  // Inject per-instance animation into a built-in material (keeps three.js lighting and fog).
  // o.vertex runs after <begin_vertex> and may change `transformed` (local space) and set varyings;
  // o.emissive runs after <emissivemap_fragment> and may add to totalEmissiveRadiance.
  F.patch = function (mat, o) {
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, o.uniforms || {});
      sh.vertexShader = F.GLSL_PAD + (o.vertexHead || '') + '\n' +
        sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.vertex || ''));
      sh.fragmentShader = 'uniform float uT;\n' + (o.fragHead || '') + '\n' +
        sh.fragmentShader
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (o.emissive || ''))
          .replace('#include <color_fragment>', '#include <color_fragment>\n' + (o.color || ''));
    };
    mat.customProgramCacheKey = () => o.key;
    return mat;
  };
  // Add per-instance attributes to a geometry: attrs = { aPad: Float32Array, ... } (item size from length / count).
  F.instAttrs = function (T, geo, count, attrs) {
    for (const k in attrs) {
      const a = attrs[k], size = a.length / count;
      geo.setAttribute(k, new T.InstancedBufferAttribute(a, size));
    }
    return geo;
  };
  // Merge several geometries into one (non-indexed), keeping position / normal / uv.
  F.merge = function (T, geos) {
    const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
    const n = parts.reduce((s, g) => s + g.attributes.position.count, 0);
    const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    let o = 0;
    for (const g of parts) {
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, o * 3);
      if (g.attributes.normal) nrm.set(g.attributes.normal.array, o * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
      o += c;
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.BufferAttribute(nrm, 3));
    out.setAttribute('uv', new T.BufferAttribute(uv, 2));
    return out;
  };

  // Models made of coloured parts: part() colours a geometry (vertex colours) and tags it with
  // aMask (the bit that glows / gets tinted) and aMask2 (the bit that moves); mergeParts() joins them.
  F.part = function (T, g, hex, mask = 0, mask2 = 0) {
    g = g.index ? g.toNonIndexed() : g;
    const n = g.attributes.position.count, cc = new T.Color(hex);
    const c = new Float32Array(n * 3), m = new Float32Array(n).fill(mask), m2 = new Float32Array(n).fill(mask2);
    for (let i = 0; i < n; i++) { c[i * 3] = cc.r; c[i * 3 + 1] = cc.g; c[i * 3 + 2] = cc.b; }
    g.setAttribute('color', new T.BufferAttribute(c, 3));
    g.setAttribute('aMask', new T.BufferAttribute(m, 1));
    g.setAttribute('aMask2', new T.BufferAttribute(m2, 1));
    return g;
  };
  F.mergeParts = function (T, parts) {
    const out = new T.BufferGeometry();
    for (const nm of ['position', 'normal', 'uv', 'color', 'aMask', 'aMask2']) {
      const size = parts[0].attributes[nm].itemSize;
      const arr = new Float32Array(parts.reduce((s, g) => s + g.attributes[nm].array.length, 0));
      let o = 0;
      for (const g of parts) { arr.set(g.attributes[nm].array, o); o += g.attributes[nm].array.length; }
      out.setAttribute(nm, new T.BufferAttribute(arr, size));
    }
    return out;
  };
  // Value noise for building terrain on the CPU (0..1).
  F.hash2 = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  F.vnoise = (x, z) => {
    const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = F.hash2(i, j), b = F.hash2(i + 1, j), c = F.hash2(i, j + 1), d = F.hash2(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  // GLSL value noise (vn) and fbm, for shaders that need it.
  F.GLSL_NOISE = `
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
    float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
  `;
  // Pad uniforms for the fragment side of a patched material (F.patch already declares uT there).
  F.GLSL_PAD_FRAG = `uniform float uPE[${F.NPAD}]; uniform vec3 uPC[${F.NPAD}]; uniform float uKick, uBurst, uSeed;
    float burstAt(float seed){ return step(fract(sin(seed * 12.9898 + uSeed) * 43758.5453), 0.3) * uBurst; }
  `;

  // ------------------------------------------------------------- waveform
  // The ring's shape: radial (dr) and depth (dz) offsets at M points, driven by "packets" that each
  // drum sends around the ring from its own angle, plus kick / cymbal / hi-hat energy and music input.
  F.RR = 1.55;
  F.Wave = function () {
    const M = 240;
    const w = {
      M, dr: new Float32Array(M), dz: new Float32Array(M), packets: [],
      kick: 0, chaos: 0, shimmer: 0, twist: 0, hitFlash: 0, flash: [0.5, 0.8, 1], orbFlash: 0, orbCol: [1, 1, 1], lastTh: 0,
    };
    w.hit = function (ev, st) {
      const v = ev.vel, th0 = F.PAD_ANGLE[ev.pad] != null ? F.PAD_ANGLE[ev.pad] : 0;
      const rgb = U.hslToRgb(st.hue(ev.pad), 1, 0.62);
      const col = [rgb[0] / 255, rgb[1] / 255, rgb[2] / 255];
      w.lastTh = th0;
      const fl = ev.group === 'hat' ? 0.35 * v : 0.5 + 0.5 * v;
      if (fl >= w.hitFlash * 0.7) { w.hitFlash = Math.max(w.hitFlash, fl); w.flash = col; }
      const P = (o) => { w.packets.push(Object.assign({ th0, amp: 0.3 * v, age: 0, decay: 2.2, speed: 2.5, width: 0.5, k: 6, w: 10, zMix: 0.3, dirs: [-1, 1], col }, o)); if (w.packets.length > 26) w.packets.shift(); };
      switch (ev.group) {
        case 'kick':
          w.kick = Math.min(1.3, w.kick + 0.55 + 0.5 * v);
          w.orbFlash = Math.max(w.orbFlash, 0.6 + 0.4 * v); w.orbCol = col;
          break;
        case 'snare':
          if (ev.zone === 'xstick') P({ amp: 0.18 * v, width: 0.18, k: 14, speed: 4, decay: 4 });
          else P({ amp: 0.65 * v, width: 0.4, k: 9, speed: 3.6, decay: 2.4, zMix: 0.45 });
          break;
        case 'tom': P({ amp: 0.6 * v, width: 0.8, k: 4, speed: 1.8, decay: 1.6, zMix: 0.55 }); break;
        case 'hat':
          w.shimmer = Math.min(1.2, w.shimmer + (ev.zone && ev.zone.indexOf('open') === 0 ? 0.9 : 0.45) * v);
          if (ev.pad === 'hhpedal') P({ amp: 0.12 * v, width: 0.3, k: 8, speed: 0, decay: 5, dirs: [0] });
          break;
        case 'cymbal':
          w.chaos = Math.min(1.4, w.chaos + 0.7 + 0.5 * v);
          P({ amp: 0.5 * v, width: 1.2, k: 3, speed: 2.2, decay: 1.4, zMix: 0.6 });
          break;
        case 'ride':
          if (ev.zone === 'bell') { w.orbFlash = 1; w.orbCol = col; w.shimmer = Math.min(1.2, w.shimmer + 0.5); }
          P({ amp: 0.2 * v, width: 0.25, k: 12, speed: 5, decay: 2.5, zMix: 0.2, dirs: [1] });
          break;
        default:
          w.twist = Math.min(1.2, w.twist + 0.8 * v);
          P({ amp: 0.35 * v, width: 2, k: 2, speed: 6, decay: 2, zMix: 1, dirs: [1] });
      }
      return col;
    };
    w.choke = function () { w.chaos *= 0.2; };
    w.update = function (dt, t) {
      w.kick *= Math.exp(-dt * 5); w.chaos *= Math.exp(-dt * 1.6); w.shimmer *= Math.exp(-dt * 4); w.twist *= Math.exp(-dt * 2);
      w.hitFlash *= Math.exp(-dt * 2.5); w.orbFlash *= Math.exp(-dt * 3);
      const { dr, dz } = w;
      const audioOn = DV.audio && DV.audio.status === 'on';
      const ab = audioOn ? DV.audio.bass : 0, am = audioOn ? DV.audio.mid : 0;
      for (let i = 0; i < M; i++) {
        const th = (i / M) * U.TAU;
        let r = 0.035 * Math.sin(5 * th + t * 1.2) + 0.022 * Math.sin(9 * th - t * 2.1);
        let z = 0.07 * Math.sin(2 * th + t * 0.7) + 0.03 * Math.sin(3 * th - t * 0.9);
        r += w.kick * (0.22 + 0.08 * Math.cos(3 * th + t * 2)) + ab * 0.12 * (1 + 0.5 * Math.sin(4 * th + t * 3));
        r += am * 0.05 * Math.sin(12 * th - t * 5);
        if (w.chaos > 0.01) {
          r += w.chaos * (0.16 * Math.sin(7 * th + t * 9) + 0.1 * Math.sin(13 * th - t * 13) + 0.07 * Math.sin(21 * th + t * 17));
          z += w.chaos * 0.25 * Math.sin(4 * th - t * 6);
        }
        if (w.twist > 0.01) z += w.twist * 0.4 * Math.sin(th + t * 4);
        dr[i] = r; dz[i] = z;
      }
      for (let k = w.packets.length - 1; k >= 0; k--) {
        const p = w.packets[k];
        p.age += dt;
        const env = Math.exp(-p.age * p.decay);
        if (env < 0.01) { w.packets.splice(k, 1); continue; }
        for (const dir of p.dirs) {
          const c = p.th0 + dir * p.speed * p.age;
          for (let i = 0; i < M; i++) {
            const d = F.wrapA((i / M) * U.TAU - c);
            const g = Math.exp(-(d * d) / (p.width * p.width));
            if (g < 0.003) continue;
            const v = p.amp * env * g * Math.cos(p.k * d - p.w * p.age);
            dr[i] += v * (1 - p.zMix); dz[i] += v * p.zMix * 1.6;
          }
        }
      }
      if (w.shimmer > 0.01) for (let i = 0; i < M; i++) dr[i] += w.shimmer * (0.07 * Math.sin(40 * (i / M) * U.TAU + t * 30) + 0.05 * Math.sin(67 * (i / M) * U.TAU - t * 41));
    };
    // Blend the colours of recent hits into a base colour at angle th (in place).
    w.tint = function (th, c) {
      for (const pk of w.packets) {
        const d = Math.abs(F.wrapA(th - pk.th0));
        const k = Math.min(1, Math.exp(-pk.age * pk.decay * 0.8) * Math.exp(-(d * d) / 0.5) * 0.8);
        c[0] += (pk.col[0] - c[0]) * k; c[1] += (pk.col[1] - c[1]) * k; c[2] += (pk.col[2] - c[2]) * k;
      }
      return c;
    };
    // Point i of the ring (local ring space)
    w.point = (i, out, extra = 0) => { const th = (i / M) * U.TAU, r = F.RR + w.dr[i] + extra; out[0] = Math.cos(th) * r; out[1] = Math.sin(th) * r; out[2] = w.dz[i]; return out; };
    return w;
  };

  // A tube that follows the waveform. Also writes aAmp (how far each point is displaced) for shaders.
  F.Tube = function (T, wave, mat, K = 14, thick = 0.075) {
    const M = wave.M;
    const pos = new Float32Array(M * K * 3), nrm = new Float32Array(M * K * 3), amp = new Float32Array(M * K), uv = new Float32Array(M * K * 2);
    const idx = [];
    for (let i = 0; i < M; i++) for (let j = 0; j < K; j++) {
      const a = i * K + j, b = ((i + 1) % M) * K + j, c = ((i + 1) % M) * K + (j + 1) % K, d = i * K + (j + 1) % K;
      idx.push(a, b, d, b, c, d);
      uv[a * 2] = i / M; uv[a * 2 + 1] = j / K;
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.BufferAttribute(nrm, 3));
    g.setAttribute('aAmp', new T.BufferAttribute(amp, 1));
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    g.setIndex(idx);
    const mesh = new T.Mesh(g, mat);
    mesh.frustumCulled = false;
    const cx = new Float32Array(M), cy = new Float32Array(M), cz = new Float32Array(M);
    mesh.userData.update = function () {
      const { dr, dz } = wave;
      const tr = thick * (1 + 0.65 * wave.kick);
      for (let i = 0; i < M; i++) {
        const th = (i / M) * U.TAU, r = F.RR + dr[i];
        cx[i] = Math.cos(th) * r; cy[i] = Math.sin(th) * r; cz[i] = dz[i];
      }
      for (let i = 0; i < M; i++) {
        const a = (i + M - 1) % M, b = (i + 1) % M;
        let tx = cx[b] - cx[a], ty = cy[b] - cy[a], tz = cz[b] - cz[a];
        const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
        let nx = ty, ny = -tx; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
        const bx = ny * tz, by = -nx * tz, bz = nx * ty - ny * tx; // binormal = outward normal × tangent
        const am = Math.min(1, Math.abs(dr[i]) + 0.5 * Math.abs(dz[i]));
        const rad = tr * (1 + 1.2 * am);
        for (let j = 0; j < K; j++) {
          const ph = (j / K) * U.TAU, c = Math.cos(ph), s = Math.sin(ph);
          const ox = c * nx + s * bx, oy = c * ny + s * by, oz = s * bz;
          const o = (i * K + j) * 3;
          pos[o] = cx[i] + ox * rad; pos[o + 1] = cy[i] + oy * rad; pos[o + 2] = cz[i] + oz * rad;
          nrm[o] = ox; nrm[o + 1] = oy; nrm[o + 2] = oz;
          amp[i * K + j] = am;
        }
      }
      g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; g.attributes.aAmp.needsUpdate = true;
    };
    return mesh;
  };

  // Expanding rings that shoot out of the waveform on kicks and crashes.
  F.Halos = function (T, parent, color, n = 6, thick = 0.012) {
    const list = [];
    for (let i = 0; i < n; i++) {
      const h = new T.Mesh(new T.TorusGeometry(1, thick, 6, 160), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
      h.visible = false; h.userData.age = 9; parent.add(h); list.push(h);
    }
    return {
      list,
      add(str, col) {
        const h = list.find((x) => x.userData.age > 1.2) || list[0];
        h.userData.age = 0; h.userData.str = str; h.visible = true;
        if (col) h.material.color.setRGB(col[0], col[1], col[2]); else h.material.color.set(color);
      },
      update(dt) {
        for (const h of list) {
          const a = (h.userData.age += dt);
          if (a > 1.2) { h.visible = false; continue; }
          h.scale.setScalar(F.RR * (1 + a * 1.8));
          h.material.opacity = (1 - a / 1.2) * 0.7 * (h.userData.str || 1);
        }
      },
    };
  };

  // -------------------------------------------------------------- flight
  // Flies the camera round a closed curve, faster when you play harder, banking into turns.
  F.Flight = function (T, camera, curve, o) {
    const f = { u: o.u0 || 0, speed: 1, bank: 0, vel: new T.Vector3(), shake: 0 };
    const p = new T.Vector3(), a = new T.Vector3(), t0 = new T.Vector3(), t1 = new T.Vector3(), prev = new T.Vector3();
    let first = true;
    f.update = function (dt, st, kick, W, H) {
      f.speed += ((1 + 0.5 * st.energy + 0.6 * kick) - f.speed) * (1 - Math.exp(-dt * 2));
      f.u = (f.u + (dt / o.loopSecs) * f.speed) % 1;
      curve.getPointAt(f.u, p);
      curve.getPointAt((f.u + (o.ahead || 0.012)) % 1, a);
      if (o.floor) p.y = Math.max(p.y, o.floor(p.x, p.z));
      a.y -= o.drop != null ? o.drop : 3.5;
      camera.position.copy(p);
      camera.lookAt(a);
      curve.getTangentAt(f.u, t0); curve.getTangentAt((f.u + 0.02) % 1, t1);
      const turn = Math.atan2(t0.x * t1.z - t0.z * t1.x, t0.x * t1.x + t0.z * t1.z);
      const bm = o.bankMax || 0.35;
      f.bank += (U.clamp(turn * (o.bankK || 2.2), -bm, bm) - f.bank) * (1 - Math.exp(-dt * 1.5));
      camera.rotateZ(f.bank);
      if (f.shake > 0.001) {
        camera.rotateX((Math.random() - 0.5) * 0.02 * f.shake);
        camera.rotateY((Math.random() - 0.5) * 0.02 * f.shake);
        f.shake *= Math.exp(-dt * 9);
      }
      const base = W / H < 1.4 ? (o.fovTall || 68) : (o.fov || 55);
      camera.fov = base + 7 * kick;
      camera.updateProjectionMatrix();
      if (!first && dt > 0) f.vel.copy(camera.position).sub(prev).multiplyScalar(1 / dt);
      prev.copy(camera.position); first = false;
    };
    return f;
  };
  // Build a closed, smooth flight path from [x, y, z] points.
  F.loop = (T, pts) => new T.CatmullRomCurve3(pts.map((q) => new T.Vector3(q[0], q[1], q[2])), true, 'centripetal');

  // --------------------------------------------------------- 2D pops
  // Big words that spring onto the screen on crashes (each scene draws its own style).
  F.Pops = function () {
    const list = []; let last = -10;
    return {
      list,
      spawn(c, clock, W, H, opt = {}) {
        if (clock - last < (opt.gap || 1.1)) return false;
        last = clock;
        const left = list.length ? !list[list.length - 1].left : Math.random() < 0.5;
        list.push({ c, left, age: 0, life: opt.life || 1.6, x: W * (left ? U.rand(0.13, 0.27) : U.rand(0.73, 0.87)), y: H * U.rand(0.2, 0.4), rot: U.rand(-0.18, 0.18), pixel: !!opt.pixel });
        if (list.length > 2) list.shift();
        return true;
      },
      draw(ctx, dt, H) {
        for (let i = list.length - 1; i >= 0; i--) {
          const p = list[i];
          p.age += dt;
          if (p.age > p.life) { list.splice(i, 1); continue; }
          const a = p.age, back = 1.70158, x = Math.min(1, a / 0.28) - 1;
          let sc = 1 + (back + 1) * x * x * x + back * x * x;
          if (p.pixel) sc = Math.max(0.05, Math.round(sc * 8) / 8);
          ctx.save();
          ctx.globalAlpha = F.smooth(p.life, p.life - 0.35, a);
          ctx.imageSmoothingEnabled = !p.pixel;
          ctx.translate(p.x, p.y - a * H * 0.02);
          if (!p.pixel) ctx.rotate(p.rot + 0.06 * Math.sin(a * 14) * Math.exp(-a * 3));
          ctx.scale(sc, sc);
          ctx.drawImage(p.c, -p.c.width / 2, -p.c.height / 2);
          ctx.restore();
        }
      },
      clear() { list.length = 0; },
    };
  };

  // ------------------------------------------------------------ particles
  // Simple CPU particles drawn as GPU points (sparks, embers, coins, confetti…).
  F.Particles = function (T, n, o = {}) {
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 4), size = new Float32Array(n);
    const P = [];
    for (let i = 0; i < n; i++) { P.push({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, s: 1, r: 1, g: 1, b: 1, grav: 0, drag: 0 }); pos[i * 3 + 1] = -1e5; }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('aCol', new T.BufferAttribute(col, 4));
    g.setAttribute('aSize', new T.BufferAttribute(size, 1));
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: o.normal ? T.NormalBlending : T.AdditiveBlending,
      uniforms: { uPx: { value: 1 } },
      vertexShader: `attribute vec4 aCol; attribute float aSize; uniform float uPx; varying vec4 vC;
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vC = aCol;
          gl_PointSize = aSize * uPx * (300.0 / max(0.5, -mv.z)); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec4 vC;
        void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c);
          ${o.square ? 'float a = vC.a;' : 'float a = smoothstep(0.5, 0.0, d); a = (a * a * 0.7 + smoothstep(0.18, 0.0, d)) * vC.a;'}
          if (a < 0.01) discard;
          gl_FragColor = ${o.normal ? 'vec4(vC.rgb, a)' : 'vec4(vC.rgb * a, a)'}; }`,
    });
    const pts = new T.Points(g, mat);
    pts.frustumCulled = false;
    let cursor = 0;
    return {
      points: pts, mat,
      spawn(x, y, z, vx, vy, vz, life, s, r, gg, b, grav = 0, drag = 0.5) {
        const i = cursor; cursor = (cursor + 1) % n;
        const p = P[i];
        p.life = p.max = life; p.vx = vx; p.vy = vy; p.vz = vz; p.s = s; p.r = r; p.g = gg; p.b = b; p.grav = grav; p.drag = drag;
        pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      },
      update(dt) {
        for (let i = 0; i < n; i++) {
          const p = P[i];
          if (p.life <= 0) { if (size[i] !== 0) { size[i] = 0; col[i * 4 + 3] = 0; } continue; }
          p.life -= dt;
          const dr = Math.exp(-dt * p.drag);
          p.vx *= dr; p.vy = p.vy * dr - p.grav * dt; p.vz *= dr;
          pos[i * 3] += p.vx * dt; pos[i * 3 + 1] += p.vy * dt; pos[i * 3 + 2] += p.vz * dt;
          const k = p.life / p.max;
          size[i] = p.s * (o.grow ? 1 + (1 - k) * o.grow : 1);
          col[i * 4] = p.r; col[i * 4 + 1] = p.g; col[i * 4 + 2] = p.b; col[i * 4 + 3] = Math.min(1, k * 2.5) * (o.fadeIn ? Math.min(1, (1 - k) * 8) : 1);
        }
        g.attributes.position.needsUpdate = true; g.attributes.aCol.needsUpdate = true; g.attributes.aSize.needsUpdate = true;
      },
    };
  };
})(window.DV);
