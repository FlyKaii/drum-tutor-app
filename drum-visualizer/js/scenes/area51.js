// 12. Area 51 — a 3D grey alien by a desert highway at night.
//   Every drum makes him pull a different funny face.
//   The UFO's LEDs and tractor beam follow the music playing on the PC (Settings → Audio input).
(function (DV) {
  const U = DV.util;
  const smooth = (a, b, x) => { const t = U.clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const gauss = (x) => Math.exp(-x * x);

  // ---------------------------------------------------------------- expressions
  const MORPHS = ['jawOpen', 'smile', 'frown', 'wide', 'pucker', 'puffL', 'puffR', 'browUp', 'browDown', 'smirkL', 'smirkR'];
  const EXPR = {
    shock:      { w: { jawOpen: 0.95, browUp: 1, eyeWide: 1, pucker: 0.3, jolt: 1, squash: 0.5 }, hold: 0.3, rel: 0.45 },
    raspberry:  { w: { jawOpen: 0.35, tongue: 1, lidL: 0.6, lidR: 0.6, puffL: 0.35, puffR: 0.35, shake: 1 }, hold: 0.45, rel: 0.4 },
    wink:       { w: { lidR: 1, smirkL: 1, tilt: 0.7, browDown: 0.25 }, hold: 0.45, rel: 0.35 },
    meh:        { w: { lidL: 0.6, lidR: 0.6, frown: 0.9, browDown: 0.5 }, hold: 0.4, rel: 0.4 },
    blowfish:   { w: { puffL: 1, puffR: 1, pucker: 0.6, eyeWide: 0.7, browUp: 0.6 }, hold: 0.4, rel: 0.35 },
    kissy:      { w: { pucker: 1, lidL: 0.65, lidR: 0.65, browUp: 0.6, tilt: -0.6 }, hold: 0.45, rel: 0.4 },
    grin:       { w: { smile: 1, wide: 0.8, squint: 1, lidL: 0.35, lidR: 0.35, browUp: 0.35 }, hold: 0.4, rel: 0.4 },
    browBounce: { w: { browUp: 0.75 }, hold: 0.05, rel: 0.2 },
    blink:      { w: { lidL: 1, lidR: 1 }, hold: 0.05, rel: 0.12 },
    nod:        { w: { nod: 1 }, hold: 0.04, rel: 0.25 },
    scream:     { w: { jawOpen: 1, pucker: 0.5, browUp: 1, eyeWide: 1, squash: 1, shake: 1.2 }, hold: 0.55, rel: 0.5 },
    skeptical:  { w: { smirkL: 0.7, lidL: 0.5, browDown: 0.35, tilt: 0.5 }, hold: 0.3, rel: 0.35 },
    glow:       { w: { glow: 1, eyeWide: 0.5, browUp: 0.4 }, hold: 0.25, rel: 0.6 },
    derp:       { w: { smirkR: 0.9, lidL: 0.7, tongue: 0.5, jawOpen: 0.14, tilt: -0.8 }, hold: 0.45, rel: 0.4 },
  };
  function exprFor(ev) {
    switch (ev.pad) {
      case 'kick': return 'shock';
      case 'snare': return ev.zone === 'rim' ? 'wink' : ev.zone === 'xstick' ? 'meh' : 'raspberry';
      case 'tom1': return 'blowfish';
      case 'tom2': return 'kissy';
      case 'tom3': return 'grin';
      case 'hihat': return ev.zone && ev.zone.indexOf('open') === 0 ? 'blink' : 'browBounce';
      case 'hhpedal': return 'nod';
      case 'crash1': case 'crash2': return 'scream';
      case 'ride': return ev.zone === 'bell' ? 'glow' : 'skeptical';
      default: return 'derp';
    }
  }

  // ------------------------------------------------------------- canvas textures
  function noiseCanvas(size, scales, seedAlpha = 1) {
    // Fractal noise: random tiles upscaled with smoothing and layered.
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d');
    g.fillStyle = '#808080'; g.fillRect(0, 0, size, size);
    for (const [cells, alpha] of scales) {
      const t = document.createElement('canvas'); t.width = t.height = cells;
      const tg = t.getContext('2d'), id = tg.createImageData(cells, cells);
      for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
      tg.putImageData(id, 0, 0);
      g.globalAlpha = alpha * seedAlpha; g.imageSmoothingEnabled = true;
      // draw 3x3 so the tile wraps seamlessly
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) g.drawImage(t, dx * size, dy * size, size, size);
    }
    g.globalAlpha = 1;
    return c;
  }

  function skinNormalMap(T) {
    const N = 1024;
    const c = noiseCanvas(N, [[8, 0.5], [32, 0.35], [128, 0.25], [512, 0.18]]);
    const g = c.getContext('2d');
    // wrinkles and creases
    g.lineCap = 'round';
    for (let i = 0; i < 900; i++) {
      const x = Math.random() * N, y = Math.random() * N, len = U.rand(10, 70), a = U.rand(-0.5, 0.5) + (Math.random() < 0.7 ? 0 : Math.PI / 2);
      g.strokeStyle = `rgba(${Math.random() < 0.5 ? '40,40,40' : '200,200,200'},${U.rand(0.05, 0.2)})`;
      g.lineWidth = U.rand(0.8, 2.5);
      g.beginPath(); g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + U.rand(-8, 8), y + Math.sin(a) * len * 0.5 + U.rand(-8, 8), x + Math.cos(a) * len, y + Math.sin(a) * len);
      g.stroke();
    }
    // pores
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(30,30,30,${U.rand(0.08, 0.25)})`;
      g.beginPath(); g.arc(Math.random() * N, Math.random() * N, U.rand(0.5, 1.6), 0, U.TAU); g.fill();
    }
    const src = g.getImageData(0, 0, N, N).data;
    const h = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) h[i] = src[i * 4] / 255;
    const out = g.createImageData(N, N), d = out.data, k = 2.2;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const l = h[y * N + ((x + N - 1) % N)], r = h[y * N + ((x + 1) % N)];
      const u = h[((y + N - 1) % N) * N + x], dn = h[((y + 1) % N) * N + x];
      let nx = (l - r) * k, ny = (dn - u) * k, nz = 1;
      const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
      const i = (y * N + x) * 4;
      d[i] = (nx * 0.5 + 0.5) * 255; d[i + 1] = (ny * 0.5 + 0.5) * 255; d[i + 2] = (nz * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
    g.putImageData(out, 0, 0);
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }

  function canvasTex(T, w, h, draw, srgb = true) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  function glowSprite(T) {
    return canvasTex(T, 128, 128, (g) => {
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,0.6)');
      gr.addColorStop(0.5, 'rgba(255,255,255,0.15)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    });
  }

  // ------------------------------------------------------------------ the alien
  // Head is sculpted from a dense sphere. (sx, sy, sz) is the unit-sphere point,
  // the face is the +z side, and features are placed in (sx, sy) "face" coordinates.
  const EYE = { cx: 0.36, cy: -0.02, a: 0.285, b: 0.15, slant: 0.4 };
  const MOUTH = { v: -0.6, w: 0.12 };
  function eyeCoords(sx, sy, s) {
    const du = sx - s * EYE.cx, dv = sy - EYE.cy, ang = s * EYE.slant;
    const a = du * Math.cos(ang) + dv * Math.sin(ang), b = -du * Math.sin(ang) + dv * Math.cos(ang);
    return { a, b, e: (a / EYE.a) ** 2 + (b / EYE.b) ** 2 };
  }
  function mouthDv(sx, sy) { return sy - MOUTH.v - 0.05 * (sx / MOUTH.w) ** 2; } // corners turn down slightly

  function sculpt(sx, sy, sz) {
    const t = smooth(0.2, -1.0, sy);
    let x = sx, y = sy, z = sz;
    x *= 1 - 0.52 * Math.pow(t, 1.35);
    z *= 1 - 0.3 * Math.pow(t, 1.3);
    if (sy < 0.2) y = sy * (1 + 0.2 * t);
    if (sz < 0) z *= 1 + 0.14 * (-sz) * smooth(-0.4, 0.5, sy); // bulge at the back of the skull
    x *= (1 + 0.07 * smooth(0, 0.8, sy)) * 0.84;
    z *= 0.94;
    if (sz > 0.0) {
      const front = smooth(0.0, 0.4, sz);
      let dn = 0;
      for (const s of [-1, 1]) {
        const { a, b, e } = eyeCoords(sx, sy, s);
        if (e < 1.7) dn -= 0.1 * Math.pow(1 - e / 1.7, 1.5);            // socket
        if (b > 0) dn += 0.028 * gauss((e - 2.0) / 0.8);                  // brow ridge
        dn += 0.03 * gauss((a - 0.04 * s) / 0.16) * gauss((b + 0.21) / 0.07); // cheekbone
        dn -= 0.012 * gauss((e - 1.25) / 0.25);                            // crease around the eye
      }
      dn += 0.012 * gauss(sx / 0.06) * smooth(-0.14, -0.22, sy) * smooth(-0.42, -0.34, sy); // small nose bump
      for (const s of [-1, 1]) dn -= 0.025 * gauss(Math.hypot(sx - s * 0.035, sy + 0.385) / 0.016); // nostrils
      const mdv = mouthDv(sx, sy), inMouth = smooth(MOUTH.w + 0.02, MOUTH.w - 0.02, Math.abs(sx));
      dn += 0.014 * gauss(sx / 0.16) * gauss(mdv / 0.06);                 // lips
      dn -= 0.022 * gauss(mdv / 0.014) * inMouth;                         // mouth seam
      dn += 0.022 * gauss(sx / 0.1) * gauss((sy + 0.86) / 0.07);           // chin
      const r = Math.hypot(x, y, z);
      x += (x / r) * dn * front; y += (y / r) * dn * front; z += (z / r) * dn * front;
    }
    return [x, y, z];
  }

  // Displacement for each morph target (in head space).
  function morphDelta(name, sx, sy, sz, px, py, pz) {
    if (sz < 0.05) return null;
    const front = smooth(0.05, 0.35, sz);
    const mdv = mouthDv(sx, sy), ax = Math.abs(sx), sgn = sx < 0 ? -1 : 1;
    const mouthMask = gauss(sx / 0.2) * gauss(mdv / 0.08);
    const corner = gauss((ax - MOUTH.w) / 0.05) * gauss(mdv / 0.05);
    const r = Math.hypot(px, py, pz), nx = px / r, ny = py / r, nz = pz / r;
    let dx = 0, dy = 0, dz = 0, dn = 0;
    switch (name) {
      case 'jawOpen': {
        // The whole jaw drops; inside the mouth the lips part sharply, outside it the cheeks stretch
        // smoothly, so there is no tear at the corners.
        const jdv = sy - MOUTH.v - 0.02 * (sx / 0.2) ** 2;           // flatter lip line than the seam
        const lat = Math.sqrt(Math.max(0, 1 - (ax / 0.24) ** 2));   // rounded "O" opening
        const D = 0.14 * smooth(0.75, 0.3, ax);
        const band = 0.04;
        const lips = smooth(band, -band, jdv), cheek = smooth(0.12, -0.3, jdv);
        dy -= D * U.lerp(cheek, lips, lat);
        dy += 0.025 * lat * gauss((jdv - band) / 0.06);              // upper lip lifts a touch
        dz -= 0.1 * lat * gauss(jdv / band);                         // lip edges roll inward
        dz -= 0.03 * smooth(0, -0.3, jdv) * smooth(0.75, 0.3, ax);    // jaw swings back a bit
        dx -= sx * 0.18 * mouthMask;
        break;
      }
      case 'smile': dy += 0.055 * corner; dx += sgn * 0.03 * corner; dn += 0.03 * gauss((ax - 0.25) / 0.12) * gauss((sy + 0.47) / 0.1); break;
      case 'frown': dy -= 0.05 * corner; dz += 0.02 * gauss(sx / 0.12) * gauss((sy + 0.75) / 0.08); break;
      case 'wide': dx += sx * 0.5 * mouthMask; break;
      case 'pucker': dx -= sx * 0.55 * mouthMask; dy -= mdv * 0.4 * mouthMask; dz += 0.08 * mouthMask; break;
      case 'puffL': case 'puffR': {
        const s = name === 'puffL' ? -1 : 1;
        dn += 0.13 * gauss(Math.hypot(sx - s * 0.3, sy + 0.48) / 0.17);
        break;
      }
      case 'browUp': case 'browDown': {
        let m = 0;
        for (const s of [-1, 1]) { const { b, e } = eyeCoords(sx, sy, s); if (b > -0.02) m = Math.max(m, gauss((e - 2.1) / 1.0)); }
        m *= smooth(0.75, 0.2, sy);
        if (name === 'browUp') dy += 0.05 * m;
        else { const inner = gauss(sx / 0.25); dy -= 0.04 * m * (0.4 + inner); dz += 0.025 * m * inner; }
        break;
      }
      case 'smirkL': case 'smirkR': {
        const s = name === 'smirkL' ? -1 : 1;
        if (sgn === s) { dy += 0.06 * corner; dx += s * 0.025 * corner; dn += 0.025 * gauss((ax - 0.25) / 0.12) * gauss((sy + 0.47) / 0.1); }
        break;
      }
    }
    dx += nx * dn; dy += ny * dn; dz += nz * dn;
    return [dx * front, dy * front, dz * front];
  }

  function headColor(sx, sy, sz, noise) {
    let k = 0.94 + 0.12 * noise;
    let r = 1, g = 1, b = 1;
    if (sz > 0) {
      for (const s of [-1, 1]) { const { e } = eyeCoords(sx, sy, s); k *= 1 - 0.28 * gauss((e - 1.3) / 0.5); }
      const mdv = mouthDv(sx, sy), inMouth = smooth(MOUTH.w + 0.01, MOUTH.w - 0.02, Math.abs(sx));
      const seam = gauss(mdv / 0.016) * inMouth;
      k *= 1 - 0.8 * seam; r += 0.25 * seam; // dark, slightly red inner mouth
      for (const s of [-1, 1]) k *= 1 - 0.5 * gauss(Math.hypot(sx - s * 0.035, sy + 0.385) / 0.02);
      k *= 1 - 0.12 * gauss(sx / 0.3) * gauss((sy + 0.6) / 0.15); // a little shading around the mouth
    }
    return [k * r, k * g, k * b];
  }

  // -------------------------------------------------------------------- scene
  DV.registerScene({
    id: 'area51',
    name: 'Area 51',
    desc: 'A grey alien pulls a funny face for every drum — and the UFO reacts to your music',
    create() {
      let W = 1, H = 1, RW = 1, RH = 1, failed = '', built = false;
      let T, renderer, scene, camera, clock = 0;
      let headPivot, headGroup, headMesh, eyes = [], tongue, mouthHole, torso, alien;
      let lampLight, lampBulb, lampCone, moths, mothData = [];
      let ufo, ufoLEDs, ledGlow, beam, beamMat, beamLight, groundGlow, dust, beaconMat;
      let rimLight, skinMat, eyeMat;
      const active = [];
      let blinkIn = 2, flicker = 0, flickerT = 0, beamLen = 0.3, ledFlash = 0;
      const ch = {};
      let grain = null;

      // ---------------------------------------------------------------- build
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
        scene.fog = new T.FogExp2(0x0b0e18, 0.016);
        camera = new T.PerspectiveCamera(30, 16 / 9, 0.05, 600);
        camera.position.set(0, 1.5, 2.6);
        camera.lookAt(-0.6, 2.25, -8);

        buildEnvironment();
        buildUFO();
        buildAlien();
        buildEnvMap();
        // Test hook: freeze an expression and frame the face (used by automated screenshots).
        DV._area51 = {
          EXPR, pose(name) { active.length = 0; blinkIn = 1e9; if (name) active.push({ name, t: 0.1, amt: 1, frozen: true }); },
          closeUp(on) {
            if (on) { camera.position.set(0.42, 1.6, 2.05); camera.lookAt(0.45, 1.55, 0.8); }
            else { camera.position.set(0, 1.5, 2.6); camera.lookAt(-0.6, 2.25, -8); }
          },
        };
      }

      function buildEnvMap() {
        // A tiny scene of glowing panels, used only for reflections in the eyes and metal.
        const es = new T.Scene();
        es.add(new T.Mesh(new T.SphereGeometry(50, 32, 16), new T.MeshBasicMaterial({ color: 0x06080f, side: T.BackSide })));
        const panel = (color, x, y, z, sx, sy) => {
          const m = new T.Mesh(new T.PlaneGeometry(sx, sy), new T.MeshBasicMaterial({ color, side: T.DoubleSide }));
          m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m);
        };
        panel(0xffa040, -14, 10, -10, 4, 2);     // sodium lamp
        panel(0x60ffd0, -10, 16, -20, 10, 1.2);   // UFO glow
        panel(0xff40c0, -4, 18, -20, 6, 0.8);
        panel(0x1a2840, 0, 30, 0, 60, 60);        // night sky
        panel(0x8090b0, 20, 8, 15, 6, 6);         // moon-ish fill
        const pm = new T.PMREMGenerator(renderer);
        scene.environment = pm.fromScene(es, 0.02).texture;
        pm.dispose();
      }

      function buildEnvironment() {
        // Sky dome
        const sky = new T.Mesh(
          new T.SphereGeometry(400, 32, 16),
          new T.ShaderMaterial({
            side: T.BackSide, depthWrite: false, fog: false,
            vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
            fragmentShader: `varying vec3 vP;
              void main(){
                float h = clamp(vP.y, -0.1, 1.0);
                vec3 zen = vec3(0.006,0.01,0.03), hor = vec3(0.05,0.055,0.08), pol = vec3(0.22,0.11,0.05);
                vec3 c = mix(hor, zen, smoothstep(0.0, 0.45, h));
                c += pol * exp(-max(h,0.0)*14.0) * 0.6;
                gl_FragColor = vec4(c, 1.0);
              }`,
          })
        );
        scene.add(sky);
        // Stars
        const sp = [];
        for (let i = 0; i < 1800; i++) {
          const th = Math.random() * U.TAU, y = U.rand(0.08, 1);
          const r = Math.sqrt(1 - y * y);
          sp.push(Math.cos(th) * r * 380, y * 380, Math.sin(th) * r * 380);
        }
        const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
        scene.add(new T.Points(sg, new T.PointsMaterial({ color: 0xc8d4ff, size: 1.3, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 })));

        // Ground
        const dirt = noiseCanvas(512, [[16, 0.5], [64, 0.4], [256, 0.3]]);
        const dctx = dirt.getContext('2d');
        dctx.globalCompositeOperation = 'multiply'; dctx.fillStyle = '#8a7660'; dctx.fillRect(0, 0, 512, 512);
        const dirtTex = new T.CanvasTexture(dirt); dirtTex.colorSpace = T.SRGBColorSpace;
        dirtTex.wrapS = dirtTex.wrapT = T.RepeatWrapping; dirtTex.repeat.set(90, 90);
        const ground = new T.Mesh(new T.PlaneGeometry(800, 800), new T.MeshStandardMaterial({ map: dirtTex, roughness: 1, color: 0x9a8a78 }));
        ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
        scene.add(ground);

        // Highway
        const road = canvasTex(T, 256, 1024, (g, w, h) => {
          const n = noiseCanvas(256, [[32, 0.5], [128, 0.4]]);
          g.drawImage(n, 0, 0, w, h);
          g.globalCompositeOperation = 'multiply'; g.fillStyle = '#2a2a2c'; g.fillRect(0, 0, w, h);
          g.globalCompositeOperation = 'source-over';
          g.fillStyle = 'rgba(230,230,220,0.75)'; g.fillRect(10, 0, 6, h); g.fillRect(w - 16, 0, 6, h);
          g.fillStyle = 'rgba(230,180,40,0.85)';
          for (let y = 0; y < h; y += 128) { g.fillRect(w / 2 - 9, y, 6, 70); g.fillRect(w / 2 + 3, y, 6, 70); }
        });
        road.wrapT = T.RepeatWrapping; road.repeat.set(1, 40);
        const roadMesh = new T.Mesh(new T.PlaneGeometry(9, 600), new T.MeshStandardMaterial({ map: road, roughness: 0.82, metalness: 0 }));
        roadMesh.rotation.x = -Math.PI / 2; roadMesh.rotation.z = Math.PI / 2 - 0.22;
        roadMesh.position.set(0, 0.02, -19);
        roadMesh.receiveShadow = true;
        scene.add(roadMesh);

        // Street lamp (dingy sodium light)
        const metal = new T.MeshStandardMaterial({ color: 0x2c2e33, roughness: 0.6, metalness: 0.7 });
        const lamp = new T.Group(); lamp.position.set(3.4, 0, -15); lamp.rotation.y = Math.PI; scene.add(lamp); // arm reaches left over the road
        const pole = new T.Mesh(new T.CylinderGeometry(0.07, 0.11, 5.6, 12), metal); pole.position.y = 2.8; pole.castShadow = true; lamp.add(pole);
        const arm = new T.Mesh(new T.CylinderGeometry(0.04, 0.05, 2.0, 8), metal); arm.rotation.z = Math.PI / 2; arm.position.set(0.95, 5.5, 0); lamp.add(arm);
        const head = new T.Mesh(new T.BoxGeometry(0.75, 0.16, 0.34), metal); head.position.set(1.9, 5.45, 0); lamp.add(head);
        lampBulb = new T.Mesh(new T.PlaneGeometry(0.6, 0.24), new T.MeshBasicMaterial({ color: 0xffb060, toneMapped: false }));
        lampBulb.rotation.x = Math.PI / 2; lampBulb.position.set(1.9, 5.36, 0); lamp.add(lampBulb);
        lampLight = new T.SpotLight(0xff9a3c, 600, 40, 0.85, 0.6, 2);
        lampLight.position.set(1.9, 5.3, 0); lampLight.castShadow = true;
        lampLight.shadow.mapSize.set(1024, 1024); lampLight.shadow.bias = -0.0005;
        lamp.add(lampLight);
        lampLight.target.position.set(2.4, 0, 1.0); lamp.add(lampLight.target);
        // fake volumetric cone
        lampCone = new T.Mesh(
          new T.ConeGeometry(2.6, 5.2, 40, 1, true),
          new T.ShaderMaterial({
            transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
            uniforms: { uI: { value: 1 } },
            vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = uv.y; vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
            fragmentShader: 'uniform float uI; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float edge = pow(abs(dot(vN, vV)), 1.6); float a = pow(vY, 1.8) * edge * 0.11 * uI; gl_FragColor = vec4(vec3(1.0,0.6,0.25)*a, a); }',
          })
        );
        lampCone.position.set(1.95, 2.75, 0.1);
        lamp.add(lampCone);
        // moths
        const mg = new T.BufferGeometry(); const mp = new Float32Array(30 * 3);
        mg.setAttribute('position', new T.BufferAttribute(mp, 3));
        for (let i = 0; i < 30; i++) mothData.push({ r: U.rand(0.2, 0.9), a: U.rand(U.TAU), s: U.rand(2, 6) * U.sign(), y: U.rand(-0.6, 0.3), p: U.rand(10) });
        moths = new T.Points(mg, new T.PointsMaterial({ color: 0xffd9a0, size: 0.035, transparent: true, opacity: 0.8 }));
        moths.position.set(3.4 - 1.9, 5.1, -15);
        scene.add(moths);

        // Perimeter fence with warning sign
        const link = canvasTex(T, 128, 128, (g) => {
          g.clearRect(0, 0, 128, 128); g.strokeStyle = 'rgba(200,205,210,1)'; g.lineWidth = 3.5;
          g.beginPath(); g.moveTo(0, 0); g.lineTo(128, 128); g.moveTo(128, 0); g.lineTo(0, 128); g.stroke();
        });
        link.wrapS = link.wrapT = T.RepeatWrapping; link.repeat.set(260, 9);
        const fenceMat = new T.MeshStandardMaterial({ map: link, alphaTest: 0.4, transparent: false, side: T.DoubleSide, metalness: 0.3, roughness: 0.6, color: 0x7d848c });
        const fence = new T.Mesh(new T.PlaneGeometry(80, 2.6), fenceMat);
        fence.position.set(0, 1.3, -9.5); fence.castShadow = true; fence.receiveShadow = true; scene.add(fence);
        for (let x = -40; x <= 40; x += 3.2) {
          const p = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 3.0, 8), metal); p.position.set(x, 1.5, -9.5); scene.add(p);
        }
        const wire = new T.LineBasicMaterial({ color: 0x55585e });
        for (let i = 0; i < 3; i++) {
          const g = new T.BufferGeometry().setFromPoints([new T.Vector3(-40, 2.75 + i * 0.13, -9.5 - i * 0.1), new T.Vector3(40, 2.75 + i * 0.13, -9.5 - i * 0.1)]);
          scene.add(new T.Line(g, wire));
        }
        const sign = canvasTex(T, 512, 340, (g, w, h) => {
          g.fillStyle = '#e9e4d6'; g.fillRect(0, 0, w, h);
          g.fillStyle = '#b3241d'; g.fillRect(0, 0, w, 92);
          g.fillStyle = '#fff'; g.font = '900 64px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('WARNING', w / 2, 70);
          g.fillStyle = '#1b1b1b'; g.font = '800 46px Arial, sans-serif'; g.fillText('RESTRICTED AREA', w / 2, 158);
          g.font = '900 66px Arial, sans-serif'; g.fillText('AREA 51', w / 2, 236);
          g.font = '600 26px Arial, sans-serif'; g.fillText('NO TRESPASSING BEYOND THIS POINT', w / 2, 296);
          // grime
          for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(80,60,40,${U.rand(0.02, 0.12)})`; g.fillRect(Math.random() * w, Math.random() * h, U.rand(2, 18), U.rand(2, 10)); }
        });
        const signMesh = new T.Mesh(new T.PlaneGeometry(1.35, 0.9), new T.MeshStandardMaterial({ map: sign, roughness: 0.7, metalness: 0.1 }));
        signMesh.position.set(-2.6, 1.55, -9.44); scene.add(signMesh);

        // Hangars, tower and distant base lights
        const hangarMat = new T.MeshStandardMaterial({ color: 0x3a3e46, roughness: 0.55, metalness: 0.6 });
        for (const [x, z, s] of [[-26, -60, 1.3], [-8, -72, 1], [14, -66, 1.2], [36, -80, 0.9]]) {
          const g = new T.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
          const body = new T.Mesh(new T.BoxGeometry(14, 5, 10), hangarMat); body.position.y = 2.5; g.add(body);
          const roof = new T.Mesh(new T.CylinderGeometry(5, 5, 14, 24, 1, false, 0, Math.PI), hangarMat);
          roof.rotation.z = Math.PI / 2; roof.rotation.y = Math.PI / 2; roof.position.y = 5; g.add(roof);
          for (let k = -2; k <= 2; k++) {
            const win = new T.Mesh(new T.PlaneGeometry(0.9, 0.5), new T.MeshBasicMaterial({ color: 0xc89a5a, fog: true }));
            win.position.set(k * 2.4, 3.4, 5.01); g.add(win);
          }
          const door = new T.Mesh(new T.PlaneGeometry(6, 3.6), new T.MeshStandardMaterial({ color: 0x24272d, roughness: 0.7, metalness: 0.4 }));
          door.position.set(0, 1.8, 5.02); g.add(door);
        }
        const tower = new T.Mesh(new T.CylinderGeometry(0.15, 0.4, 26, 6), metal); tower.position.set(24, 13, -58); scene.add(tower);
        beaconMat = new T.MeshBasicMaterial({ color: 0xff2020, toneMapped: false });
        const beacon = new T.Mesh(new T.SphereGeometry(0.4, 12, 8), beaconMat); beacon.position.set(24, 26.2, -58); scene.add(beacon);

        // Mountains
        const mpts = [];
        for (let i = 0; i <= 120; i++) {
          const x = -400 + i * (800 / 120);
          const h = 18 + 14 * Math.sin(i * 0.23) + 9 * Math.sin(i * 0.71 + 1) + U.rand(0, 5);
          mpts.push(x, h, x, -2);
        }
        const mgeo = new T.BufferGeometry(), mv = [], idx = [];
        for (let i = 0; i <= 120; i++) mv.push(mpts[i * 4], mpts[i * 4 + 1], 0, mpts[i * 4 + 2], mpts[i * 4 + 3], 0);
        for (let i = 0; i < 120; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
        mgeo.setAttribute('position', new T.Float32BufferAttribute(mv, 3)); mgeo.setIndex(idx);
        const mtn = new T.Mesh(mgeo, new T.MeshBasicMaterial({ color: 0x0d0f17, side: T.DoubleSide }));
        mtn.position.z = -190; scene.add(mtn);

        // Lighting: dim moonlight, sky fill, and a cool rim light that follows the UFO's colour
        scene.add(new T.HemisphereLight(0x33405e, 0x1a140e, 0.35));
        const moon = new T.DirectionalLight(0x8aa0d0, 0.5); moon.position.set(10, 20, 8); scene.add(moon);
        rimLight = new T.SpotLight(0x60ffd0, 60, 30, 0.5, 0.8, 2);
        rimLight.position.set(-3, 6, -4); scene.add(rimLight);
        // warm key light on the alien, as if from the street lamp
        const key = new T.SpotLight(0xffd6b0, 30, 20, 0.5, 0.7, 2);
        key.position.set(-3.5, 4.5, 1.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004;
        key.target.position.set(0.5, 1.9, 0); scene.add(key); scene.add(key.target);
        lampLight.userData.key = key;
        const fill = new T.SpotLight(0xa8c4ff, 14, 15, 0.6, 0.9, 2);
        fill.position.set(2.5, 2.4, 3.2); fill.target.position.set(0.45, 1.5, 0.8); scene.add(fill); scene.add(fill.target);
      }

      function buildUFO() {
        ufo = new T.Group();
        ufo.position.set(-9, 8.4, -30);
        scene.add(ufo);
        const prof = [[0, 1.7], [0.5, 1.66], [0.95, 1.45], [1.25, 1.12], [1.45, 0.98], [1.7, 0.92], [2.7, 0.66], [3.8, 0.34], [4.6, 0.1], [4.85, 0.02],
          [4.88, -0.04], [4.7, -0.13], [3.7, -0.36], [2.4, -0.56], [1.55, -0.68], [1.35, -0.9], [0.8, -1.0], [0, -1.02]].map(([r, y]) => new T.Vector2(r, y));
        const panels = canvasTex(T, 1024, 256, (g, w, h) => {
          const n = noiseCanvas(256, [[16, 0.4], [64, 0.35], [256, 0.25]]);
          g.drawImage(n, 0, 0, w, h);
          g.globalCompositeOperation = 'multiply'; g.fillStyle = '#9aa3ad'; g.fillRect(0, 0, w, h);
          g.globalCompositeOperation = 'source-over';
          g.strokeStyle = 'rgba(20,22,26,0.7)'; g.lineWidth = 2;
          for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo((i / 16) * w, 0); g.lineTo((i / 16) * w, h); g.stroke(); }
          for (const y of [0.18, 0.34, 0.47, 0.62, 0.8]) { g.beginPath(); g.moveTo(0, y * h); g.lineTo(w, y * h); g.stroke(); }
          for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(40,35,30,${U.rand(0.03, 0.15)})`; g.fillRect(Math.random() * w, Math.random() * h, U.rand(3, 30), U.rand(1, 6)); }
        });
        const hull = new T.Mesh(new T.LatheGeometry(prof, 128), new T.MeshStandardMaterial({ map: panels, metalness: 0.92, roughness: 0.32, envMapIntensity: 1.4 }));
        hull.castShadow = true;
        ufo.add(hull);
        const band = new T.Mesh(new T.TorusGeometry(4.86, 0.05, 8, 128), new T.MeshStandardMaterial({ color: 0x1b1d22, metalness: 0.8, roughness: 0.4 }));
        band.rotation.x = Math.PI / 2; band.position.y = -0.01; ufo.add(band);
        // LED ring
        const N = 40;
        ufoLEDs = new T.InstancedMesh(new T.SphereGeometry(0.1, 10, 8), new T.MeshBasicMaterial({ toneMapped: false }), N);
        const m = new T.Matrix4(), gp = new Float32Array(N * 3);
        for (let i = 0; i < N; i++) {
          const a = (i / N) * U.TAU;
          m.makeTranslation(Math.cos(a) * 4.9, -0.02, Math.sin(a) * 4.9); ufoLEDs.setMatrixAt(i, m);
          ufoLEDs.setColorAt(i, new T.Color(1, 1, 1));
          gp[i * 3] = Math.cos(a) * 4.95; gp[i * 3 + 1] = -0.02; gp[i * 3 + 2] = Math.sin(a) * 4.95;
        }
        ufo.add(ufoLEDs);
        const gg = new T.BufferGeometry();
        gg.setAttribute('position', new T.BufferAttribute(gp, 3));
        gg.setAttribute('color', new T.BufferAttribute(new Float32Array(N * 3), 3));
        ledGlow = new T.Points(gg, new T.PointsMaterial({ size: 1.6, map: glowSprite(T), vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
        ufo.add(ledGlow);
        // Glowing hub underneath
        const hub = new T.Mesh(new T.CircleGeometry(0.75, 32), new T.MeshBasicMaterial({ color: 0xbfffee, toneMapped: false }));
        hub.rotation.x = Math.PI / 2; hub.position.y = -1.03; ufo.add(hub);
        ufo.userData.hub = hub;
        // Tractor beam
        beamMat = new T.ShaderMaterial({
          transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false,
          uniforms: { uColor: { value: new T.Color(0x7fffe0) }, uI: { value: 1 }, uT: { value: 0 } },
          vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
          fragmentShader: `uniform vec3 uColor; uniform float uI; uniform float uT; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
            void main(){
              float edge = 1.0 - abs(dot(vN, vV));
              float body = 0.35 + 0.65 * pow(edge, 2.0);
              float rings = 0.75 + 0.25 * sin(vUv.y * 60.0 + uT * 8.0);
              float fade = smoothstep(0.0, 0.25, vUv.y) * (0.5 + 0.5 * vUv.y);
              float a = body * rings * fade * uI * 0.55;
              gl_FragColor = vec4(uColor * a, a);
            }`,
        });
        beam = new T.Mesh(new T.CylinderGeometry(1.0, 3.2, 1, 48, 1, true), beamMat);
        ufo.add(beam);
        beamLight = new T.PointLight(0x7fffe0, 0, 30, 2);
        beamLight.position.set(0, -2, 0); ufo.add(beamLight);
        groundGlow = new T.Mesh(new T.CircleGeometry(4, 48), new T.MeshBasicMaterial({ map: glowSprite(T), transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: 0x7fffe0 }));
        groundGlow.rotation.x = -Math.PI / 2; groundGlow.position.set(ufo.position.x, 0.05, ufo.position.z);
        scene.add(groundGlow);
        // dust rising in the beam
        const dg = new T.BufferGeometry(); const dp = new Float32Array(160 * 3);
        for (let i = 0; i < 160; i++) { dp[i * 3] = U.rand(-2, 2); dp[i * 3 + 1] = Math.random(); dp[i * 3 + 2] = U.rand(-2, 2); }
        dg.setAttribute('position', new T.BufferAttribute(dp, 3));
        dust = new T.Points(dg, new T.PointsMaterial({ size: 0.12, color: 0xbfffee, transparent: true, opacity: 0.6, depthWrite: false, blending: T.AdditiveBlending }));
        dust.position.set(ufo.position.x, 0, ufo.position.z);
        scene.add(dust);
      }

      function buildAlien() {
        const nmap = skinNormalMap(T);
        skinMat = new T.MeshPhysicalMaterial({
          color: 0x9ca891, roughness: 0.52, metalness: 0, vertexColors: true,
          normalMap: nmap, normalScale: new T.Vector2(0.55, 0.55),
          sheen: 0.6, sheenRoughness: 0.5, sheenColor: new T.Color(0x93a080),
          clearcoat: 0.12, clearcoatRoughness: 0.6,
        });
        const bodyMat = skinMat.clone(); bodyMat.vertexColors = false; bodyMat.normalMap = nmap.clone(); bodyMat.normalMap.repeat.set(3, 3);
        eyeMat = new T.MeshPhysicalMaterial({ color: 0x030304, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.2, emissive: new T.Color(0x000000) });

        alien = new T.Group();
        alien.position.set(0.45, 1.55, 0.8);
        alien.rotation.y = -0.14;
        alien.scale.setScalar(0.2);
        scene.add(alien);

        // --- head with morph targets ---
        const geo = new T.SphereGeometry(1, 300, 220);
        const pos = geo.attributes.position, n = pos.count;
        const S3 = new Float32Array(n * 3), base = new Float32Array(n * 3), col = new Float32Array(n * 3);
        const noise = noiseCanvas(256, [[8, 0.6], [32, 0.4]]).getContext('2d').getImageData(0, 0, 256, 256).data;
        const uvA = geo.attributes.uv;
        for (let i = 0; i < n; i++) {
          const sx = pos.getX(i), sy = pos.getY(i), sz = pos.getZ(i);
          S3[i * 3] = sx; S3[i * 3 + 1] = sy; S3[i * 3 + 2] = sz;
          const p = sculpt(sx, sy, sz);
          base[i * 3] = p[0]; base[i * 3 + 1] = p[1]; base[i * 3 + 2] = p[2];
          const nu = Math.floor(uvA.getX(i) * 255), nv = Math.floor(uvA.getY(i) * 255);
          const c = headColor(sx, sy, sz, (noise[(nv * 256 + nu) * 4] / 255 - 0.5) * 2);
          col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
        }
        geo.setAttribute('position', new T.BufferAttribute(base, 3));
        geo.setAttribute('color', new T.BufferAttribute(col, 3));
        geo.computeVertexNormals();
        const tmp = new T.BufferGeometry(); tmp.setIndex(geo.index);
        geo.morphAttributes.position = []; geo.morphAttributes.normal = []; geo.morphAttributes.color = [];
        for (const name of MORPHS) {
          // Morph colours are absolute like the positions: copy the base colour, and for jawOpen
          // paint the stretched band dark red so the opening reads as a mouth, not stretched skin.
          const mc = new Float32Array(col);
          if (name === 'jawOpen') {
            for (let i = 0; i < n; i++) {
              const sx = S3[i * 3], sy = S3[i * 3 + 1], sz = S3[i * 3 + 2];
              if (sz < 0.1) continue;
              const m = smooth(0.046, 0.036, Math.abs(sy - MOUTH.v - 0.02 * (sx / 0.2) ** 2)) * smooth(0.24, 0.16, Math.abs(sx));
              mc[i * 3] = U.lerp(mc[i * 3], 0.16, m); mc[i * 3 + 1] = U.lerp(mc[i * 3 + 1], 0.025, m); mc[i * 3 + 2] = U.lerp(mc[i * 3 + 2], 0.03, m);
            }
          }
          geo.morphAttributes.color.push(new T.BufferAttribute(mc, 3));
          const mp = new Float32Array(base);
          for (let i = 0; i < n; i++) {
            const d = morphDelta(name, S3[i * 3], S3[i * 3 + 1], S3[i * 3 + 2], base[i * 3], base[i * 3 + 1], base[i * 3 + 2]);
            if (d) { mp[i * 3] += d[0]; mp[i * 3 + 1] += d[1]; mp[i * 3 + 2] += d[2]; }
          }
          tmp.setAttribute('position', new T.BufferAttribute(mp, 3));
          tmp.computeVertexNormals();
          geo.morphAttributes.position.push(new T.BufferAttribute(mp, 3));
          geo.morphAttributes.normal.push(tmp.attributes.normal.clone());
        }
        tmp.dispose();
        nmap.repeat.set(3, 2);
        headMesh = new T.Mesh(geo, skinMat);
        headMesh.castShadow = true; headMesh.receiveShadow = true;
        headMesh.morphTargetInfluences = new Array(MORPHS.length).fill(0);

        headPivot = new T.Group(); headPivot.position.set(0, -0.55, -0.32); alien.add(headPivot);
        headGroup = new T.Group(); headGroup.position.set(0, 0.55, 0.32); headPivot.add(headGroup);
        headGroup.add(headMesh);

        // --- eyes with lids ---
        for (const s of [-1, 1]) {
          const sx = s * EYE.cx, sy = EYE.cy, sz = Math.sqrt(1 - sx * sx - sy * sy);
          const p = sculpt(sx, sy, sz);
          const out = new T.Vector3(p[0], p[1], p[2]).normalize();
          const g = new T.Group();
          g.position.set(p[0], p[1], p[2]).addScaledVector(out, -0.05);
          g.lookAt(g.position.clone().add(new T.Vector3(out.x * 0.55, out.y * 0.3, 1).normalize()));
          g.rotateZ(-s * EYE.slant * 0.95);
          const inner = new T.Group(); inner.scale.set(0.255, 0.14, 0.12); g.add(inner);
          const ball = new T.Mesh(new T.SphereGeometry(1, 48, 32), eyeMat); inner.add(ball);
          const upper = new T.Mesh(new T.SphereGeometry(1.06, 48, 24, 0, U.TAU, 0, Math.PI / 2), skinMat.clone());
          upper.material.vertexColors = false; upper.material.color = new T.Color(0x8d8f7a);
          const lower = new T.Mesh(new T.SphereGeometry(1.05, 48, 24, 0, U.TAU, Math.PI / 2, Math.PI / 2), upper.material);
          inner.add(upper, lower);
          upper.castShadow = lower.castShadow = true;
          headGroup.add(g);
          eyes.push({ s, g, inner, upper, lower });
        }

        // --- tongue ---
        const mt = sculpt(0, MOUTH.v, Math.sqrt(1 - MOUTH.v * MOUTH.v));
        tongue = new T.Mesh(new T.CapsuleGeometry(0.06, 0.16, 8, 20), new T.MeshPhysicalMaterial({ color: 0xa8505e, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3, sheen: 0.5, sheenColor: new T.Color(0xff9aa8) }));
        tongue.scale.set(1.25, 1, 0.55);
        tongue.userData.base = new T.Vector3(mt[0], mt[1], mt[2]);
        tongue.visible = false;
        headGroup.add(tongue);
        // The dark inside of the mouth: an ellipsoid that the opening face reveals.
        mouthHole = new T.Mesh(new T.SphereGeometry(1, 40, 24), new T.MeshStandardMaterial({ color: 0x140405, roughness: 0.95 }));
        mouthHole.userData.base = tongue.userData.base;
        mouthHole.rotation.x = -0.45;
        mouthHole.visible = false;
        headGroup.add(mouthHole);

        // --- neck, shoulders and chest ---
        const neckG = new T.CylinderGeometry(0.24, 0.32, 2.3, 48, 24, true);
        const np = neckG.attributes.position;
        for (let i = 0; i < np.count; i++) {
          const x = np.getX(i), y = np.getY(i), z = np.getZ(i), a = Math.atan2(x, z);
          const tendon = 0.045 * (gauss((a - 0.55) / 0.22) + gauss((a + 0.55) / 0.22)) * smooth(1.1, -0.8, y);
          const throat = 0.03 * gauss(a / 0.3) * gauss((y - 0.2) / 0.3);
          const k = 1 + tendon / 0.28 + throat / 0.28;
          np.setXYZ(i, x * k, y, z * k);
        }
        neckG.computeVertexNormals();
        const neck = new T.Mesh(neckG, bodyMat); neck.position.set(0, -1.75, -0.3); neck.scale.y = 0.8; neck.castShadow = true;
        alien.add(neck);

        const torsoG = new T.SphereGeometry(1, 96, 64);
        const tp = torsoG.attributes.position;
        for (let i = 0; i < tp.count; i++) {
          let x = tp.getX(i), y = tp.getY(i), z = tp.getZ(i);
          const sh = smooth(0.0, 0.9, y);
          let X = x * 1.5 * (1 - 0.35 * sh * gauss(x / 0.5)), Y = y * 1.15, Z = z * 0.62;
          Y -= 0.32 * sh * Math.abs(x) * Math.abs(x);                           // sloping shoulders
          Z += 0.06 * gauss((y - 0.55) / 0.12) * smooth(0.15, 0.6, Math.abs(x)) * (z > 0 ? 1 : 0); // collarbones
          if (z > 0 && y < 0.35) {
            const ribs = 0.018 * Math.sin((y + 1) * 26) * smooth(0.35, -0.2, y) * smooth(0.1, 0.5, Math.abs(x));
            const sternum = -0.03 * gauss(x / 0.08) * smooth(0.5, -0.4, y);
            Z += (ribs + sternum) * z;
          }
          tp.setXYZ(i, X, Y, Z);
        }
        torsoG.computeVertexNormals();
        torso = new T.Mesh(torsoG, bodyMat); torso.position.set(0, -3.3, -0.32); torso.castShadow = true; torso.receiveShadow = true;
        alien.add(torso);
        for (const s of [-1, 1]) {
          const arm = new T.Mesh(new T.CapsuleGeometry(0.3, 2.6, 8, 24), bodyMat);
          arm.position.set(s * 1.45, -4.15, -0.32); arm.rotation.z = s * 0.2; arm.castShadow = true;
          alien.add(arm);
        }
      }

      // -------------------------------------------------------------- update
      function exprWeights(dt) {
        for (const k in ch) ch[k] = 0;
        for (let i = active.length - 1; i >= 0; i--) {
          const a = active[i];
          if (!a.frozen) a.t += dt;
          const d = EXPR[a.name], atk = 0.07;
          let env;
          if (a.t < atk) env = 1 - (1 - a.t / atk) ** 2;
          else if (a.t < atk + d.hold) env = 1;
          else env = 0.5 + 0.5 * Math.cos(Math.min(1, (a.t - atk - d.hold) / d.rel) * Math.PI);
          if (a.t > atk + d.hold + d.rel) { active.splice(i, 1); continue; }
          for (const k in d.w) ch[k] = Math.min(1.2, (ch[k] || 0) + d.w[k] * env * a.amt);
        }
      }

      function apply(dt, st) {
        const g = (k) => ch[k] || 0;
        // idle blink
        blinkIn -= dt;
        if (blinkIn <= 0) { active.push({ name: 'blink', t: 0, amt: 1 }); blinkIn = U.rand(2.5, 6); }
        MORPHS.forEach((m, i) => (headMesh.morphTargetInfluences[i] = Math.min(1.1, g(m))));
        const t = clock;
        // head motion
        const shake = g('shake');
        headPivot.rotation.set(
          Math.sin(t * 0.23) * 0.03 + 0.14 * g('nod') - 0.12 * g('jolt'),
          Math.sin(t * 0.3) * 0.07 + Math.sin(t * 38) * 0.07 * shake,
          Math.sin(t * 0.19) * 0.02 + 0.14 * g('tilt') + Math.sin(t * 31) * 0.03 * shake
        );
        const sq = g('squash');
        headGroup.scale.set(1 - 0.06 * sq, 1 + 0.13 * sq, 1 - 0.04 * sq);
        headGroup.position.z = 0.32 - 0.18 * g('jolt');
        // eyes
        for (const e of eyes) {
          const lid = U.clamp(e.s < 0 ? g('lidL') : g('lidR'));
          const wide = g('eyeWide');
          e.inner.scale.set(0.255 * (1 + 0.12 * wide), 0.14 * (1 + 0.3 * wide), 0.12);
          e.upper.rotation.x = U.lerp(-0.62 - 0.35 * wide, 1.0, lid);
          e.lower.rotation.x = U.lerp(0.62 + 0.2 * wide, 0.25, Math.max(g('squint') * 0.8, lid * 0.4));
        }
        const glow = g('glow');
        eyeMat.emissive.copy(ufoColor).multiplyScalar(glow * 0.8);
        // mouth interior
        const jaw = g('jawOpen');
        mouthHole.visible = jaw > 0.04;
        if (mouthHole.visible) {
          const b = mouthHole.userData.base, pk = g('pucker');
          mouthHole.position.set(b.x, b.y - 0.06 * jaw, b.z - 0.035);
          mouthHole.scale.set(0.11 * (1 + 0.5 * g('wide') - 0.45 * pk), 0.02 + 0.075 * jaw, 0.055);
        }
        // tongue
        const to = g('tongue');
        tongue.visible = to > 0.02;
        if (tongue.visible) {
          const b = tongue.userData.base;
          tongue.position.set(b.x, b.y - 0.04 - 0.07 * g('jawOpen') - 0.05 * to, b.z - 0.12 + 0.2 * to);
          tongue.rotation.set(Math.PI / 2 - 0.25 + 0.1 * Math.sin(t * 20) * to, 0, Math.sin(t * 14) * 0.15 * to);
          tongue.scale.set(1.25, 0.5 + 0.5 * to, 0.55);
        }
        // breathing
        const br = Math.sin(t * 1.4);
        torso.scale.set(1 + 0.012 * br, 1 + 0.008 * br, 1 + 0.02 * br);
      }

      const ufoColor = { r: 0.5, g: 1, b: 0.9, copy() {} };
      let ufoCol = null;

      function updateUFO(dt, st) {
        const a = DV.audio, live = a.status === 'on';
        const t = clock;
        ufo.position.y = 8.4 + Math.sin(t * 0.7) * 0.35;
        ufo.rotation.y += dt * (0.25 + (live ? a.mid : 0) * 1.2);
        ufo.rotation.z = Math.sin(t * 0.5) * 0.05 - 0.1;
        ufo.rotation.x = Math.cos(t * 0.43) * 0.04 + 0.12;
        ledFlash = Math.max(ledFlash * Math.exp(-dt * 5), live ? a.beat : 0);
        const bright = live ? 0.35 + 0.65 * Math.min(1, a.level * 1.3) : 0.65 + 0.2 * Math.sin(t * 2);
        const speed = live ? 0.4 + a.mid * 2.5 : 0.5;
        const N = ufoLEDs.count, c = new T.Color(), gc = ledGlow.geometry.attributes.color;
        let ar = 0, ag = 0, ab = 0;
        for (let i = 0; i < N; i++) {
          const hue = (st.hueShift + t * 60 * speed + (i / N) * 360 * 2) % 360;
          const chase = 0.55 + 0.45 * Math.sin(i * 0.9 - t * 9 * speed);
          c.setHSL(hue / 360, 1, 0.5);
          const k = bright * chase + ledFlash * 0.8;
          c.r = c.r * k + ledFlash * 0.6; c.g = c.g * k + ledFlash * 0.6; c.b = c.b * k + ledFlash * 0.6;
          ufoLEDs.setColorAt(i, c);
          gc.setXYZ(i, c.r * 0.7, c.g * 0.7, c.b * 0.7);
          ar += c.r; ag += c.g; ab += c.b;
        }
        ufoLEDs.instanceColor.needsUpdate = true; gc.needsUpdate = true;
        const avg = new T.Color(ar / N, ag / N, ab / N);
        const mx = Math.max(avg.r, avg.g, avg.b, 0.001); avg.multiplyScalar(1 / mx);
        ufoCol = avg;
        // Tractor beam: length follows the music (bass + level). Gentle idle when no audio.
        const target = live ? U.clamp(a.bass * 0.85 + a.level * 0.45 + a.beat * 0.2) : 0.35 + 0.15 * Math.sin(t * 0.8);
        beamLen += (target - beamLen) * (1 - Math.exp(-dt * (target > beamLen ? 14 : 4)));
        const maxL = ufo.position.y - 1.0;
        const L = Math.max(0.05, beamLen * maxL);
        beam.scale.set(0.35 + 0.65 * Math.min(1, beamLen * 1.4), L, 0.35 + 0.65 * Math.min(1, beamLen * 1.4));
        beam.position.y = -1.0 - L / 2;
        beamMat.uniforms.uT.value = t;
        beamMat.uniforms.uI.value = 0.35 + 0.9 * beamLen;
        beamMat.uniforms.uColor.value.copy(avg).lerp(new T.Color(0.6, 1, 0.95), 0.4);
        beamLight.color.copy(avg); beamLight.intensity = 60 + 400 * beamLen;
        ufo.userData.hub.material.color.copy(avg).lerp(new T.Color(1, 1, 1), 0.5);
        const touch = smooth(0.75, 1.0, beamLen);
        groundGlow.material.opacity = touch * 0.9; groundGlow.material.color.copy(avg);
        groundGlow.position.set(ufo.position.x, 0.05, ufo.position.z);
        dust.material.opacity = 0.7 * beamLen;
        dust.position.set(ufo.position.x, 0, ufo.position.z);
        const dp = dust.geometry.attributes.position;
        const groundY = ufo.position.y - 1 - L;
        for (let i = 0; i < dp.count; i++) {
          let y = dp.getY(i) + dt * (0.08 + beamLen * 0.25);
          if (y > 1) y = 0;
          dp.setY(i, groundY + y * L);
        }
        dp.needsUpdate = true;
        rimLight.color.copy(avg); rimLight.intensity = 25 + 70 * (live ? a.level : 0.4);
      }

      function updateLamp(dt) {
        flickerT -= dt;
        if (flickerT <= 0) { flickerT = U.rand(1.5, 7); flicker = Math.max(flicker, U.rand(0.25, 0.6)); }
        flicker *= Math.exp(-dt * 3);
        const f = flicker > 0.02 && Math.random() < flicker ? U.rand(0.05, 0.5) : 1;
        lampLight.intensity = 600 * f;
        lampLight.userData.key.intensity = 34 * (0.6 + 0.4 * f);
        lampBulb.material.color.setRGB(1 * f, 0.69 * f, 0.38 * f);
        lampCone.material.uniforms.uI.value = f;
        const mp = moths.geometry.attributes.position;
        for (let i = 0; i < mothData.length; i++) {
          const m = mothData[i]; m.a += dt * m.s; m.p += dt;
          mp.setXYZ(i, Math.cos(m.a) * m.r + Math.sin(m.p * 7) * 0.05, m.y + Math.sin(m.p * 3) * 0.15, Math.sin(m.a) * m.r);
        }
        mp.needsUpdate = true;
        beaconMat.color.setRGB(Math.sin(clock * 2.5) > 0.6 ? 1 : 0.08, 0.02, 0.02);
      }

      function drawGrain(ctx) {
        if (!grain) {
          const c = document.createElement('canvas'); c.width = c.height = 256;
          const g = c.getContext('2d'), id = g.createImageData(256, 256);
          for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
          g.putImageData(id, 0, 0);
          grain = ctx.createPattern(c, 'repeat');
        }
        ctx.save();
        ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.07;
        ctx.translate(Math.random() * 256, Math.random() * 256);
        ctx.fillStyle = grain; ctx.fillRect(-256, -256, W + 512, H + 512);
        ctx.restore();
        const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.6);
        v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.65)');
        ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
      }

      return {
        resize(w, h) {
          W = w; H = h;
          if (!built) build();
          if (failed) return;
          // Render internally at up to ~1080p, then scale to the screen
          const k = Math.min(1, Math.sqrt((1920 * 1080) / (W * H)));
          RW = Math.max(2, Math.round(W * k)); RH = Math.max(2, Math.round(H * k));
          renderer.setSize(RW, RH, false);
          camera.aspect = W / H;
          // keep the alien framed on narrow screens
          camera.fov = W / H < 1.4 ? 38 : 30;
          camera.updateProjectionMatrix();
        },
        enter() {},
        hit(ev) {
          if (failed) return;
          const name = exprFor(ev);
          if (name !== 'blink' && name !== 'browBounce' && name !== 'nod') for (const a of active) a.amt *= 0.35;
          const same = active.find((a) => a.name === name);
          const amt = 0.55 + 0.45 * ev.vel;
          if (same) { same.t = Math.min(same.t, 0.03); same.amt = Math.max(same.amt, amt); }
          else active.push({ name, t: 0, amt });
          if (ev.group === 'cymbal') flicker = Math.max(flicker, 0.9);
          if (active.length > 6) active.shift();
        },
        choke() { for (const a of active) a.t = Math.max(a.t, 0.07 + EXPR[a.name].hold); },
        update(dt, st) {
          if (failed) return;
          clock += dt;
          exprWeights(dt);
          updateUFO(dt, st);
          if (ufoCol) { ufoColor.r = ufoCol.r; ufoColor.g = ufoCol.g; ufoColor.b = ufoCol.b; }
          apply(dt, st);
          updateLamp(dt);
        },
        draw(ctx, st) {
          if (failed) {
            ctx.fillStyle = '#05060a'; ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = '#ccc'; ctx.font = `${Math.round(H / 30)}px system-ui, sans-serif`; ctx.textAlign = 'center';
            ctx.fillText('Area 51 needs 3D graphics: ' + failed, W / 2, H / 2);
            return;
          }
          renderer.render(scene, camera);
          ctx.globalCompositeOperation = 'source-over';
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(renderer.domElement, 0, 0, W, H);
          drawGrain(ctx);
        },
      };
    },
  });
})(window.DV);
