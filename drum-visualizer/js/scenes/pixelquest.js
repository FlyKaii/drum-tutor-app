// 16. Pixel Quest: a 16-bit video-game world. The camera flies an endless loop over floating voxel
//   islands above a sea of clouds, through checkpoint hoops and along trails of coins it collects.
//   A rainbow ring of blocks with a spinning gem in the middle plays along like Aero Dream's ring.
//   The world plays along too: every island, tree, jelly critter, chest, floating block, coin,
//   cloud and hoop listens to a random drum (islands ripple, critters hop, blocks bump out coins,
//   chests burst open on crashes). Rendered at a low resolution and scaled up for chunky pixels.
(function (DV) {
  const U = DV.util, F = DV.fly;

  // 5x7 pixel font (each row is a 5-bit number in base 32). 'h' = heart, '$' = coin.
  const FONT_RAW = { '0': 'ehjlphe', '1': '4c4444e', '2': 'eh1248v', '3': 'v2421he', '4': '26aiv22', '5': 'vgu11he', '6': '68guhhe', '7': 'v124888', '8': 'ehhehhe', '9': 'ehhf12c', 'A': 'ehhvhhh', 'B': 'uhhuhhu', 'C': 'ehggghe', 'D': 'sihhhis', 'E': 'vgguggv', 'F': 'vgguggg', 'G': 'ehgnhhf', 'H': 'hhhvhhh', 'I': 'e44444e', 'J': '72222ic', 'K': 'hikokih', 'L': 'ggggggv', 'M': 'hrllhhh', 'N': 'hhpljhh', 'O': 'ehhhhhe', 'P': 'uhhuggg', 'Q': 'ehhhlid', 'R': 'uhhukih', 'S': 'fgge11u', 'T': 'v444444', 'U': 'hhhhhhe', 'V': 'hhhhha4', 'W': 'hhhllla', 'X': 'hha4ahh', 'Y': 'hha4444', 'Z': 'v1248gv', '!': '4444404', '+': '044v440', 'x': '00ha4ah', ':': '0cc0cc0', '-': '000v000', '.': '00000cc', ' ': '0000000', 'h': '0avve40', '$': 'errrrre' };
  const FONT = {};
  for (const k in FONT_RAW) FONT[k] = [...FONT_RAW[k]].map((c) => parseInt(c, 32));
  function pxText(ctx, str, x, y, p, color) {
    ctx.fillStyle = color;
    for (let k = 0; k < str.length; k++) {
      const g = FONT[str[k]] || FONT[' '];
      for (let r = 0; r < 7; r++) {
        const row = g[r];
        if (!row) continue;
        for (let c = 0; c < 5; c++) if (row & (16 >> c)) ctx.fillRect(x + (k * 6 + c) * p, y + r * p, p, p);
      }
    }
  }
  const textW = (str, p) => (str.length * 6 - 1) * p;
  function pxShadow(ctx, str, x, y, p, color, shadow = '#1b1035') { pxText(ctx, str, x + p, y + p, p, shadow); pxText(ctx, str, x, y, p, color); }

  // Flight loop: a wavy flower shape round the middle of the world.
  const PATH = [];
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * U.TAU, r = 235 + 65 * Math.sin(3 * a + 0.4);
    PATH.push([Math.cos(a) * r, 40 + 15 * Math.sin(2 * a + 1) + 6 * Math.sin(5 * a), Math.sin(a) * r]);
  }
  const SUN = [-0.42, 0.33, -0.85];
  const POOLS = {
    isle: ['kick', 'kick', 'snare', 'tom1', 'tom2', 'tom3', 'crash1', 'crash2'],
    tree: ['hihat', 'hihat', 'ride', 'hhpedal', 'aux', 'snare'],
    critter: ['kick', 'kick', 'kick', 'snare', 'tom1', 'tom2', 'tom3'],
    chest: ['crash1', 'crash2', 'crash1', 'crash2', 'ride'],
    block: ['snare', 'snare', 'tom1', 'tom2', 'tom3', 'hihat'],
    coin: ['hihat', 'ride', 'snare', 'kick', 'aux', 'hhpedal'],
    hoop: ['crash1', 'crash2', 'ride', 'tom1', 'tom3'],
    cloud: ['hihat', 'ride', 'aux', 'hhpedal', 'crash1', 'crash2'],
  };
  const WORDS = ['PERFECT!', 'GREAT!', 'AWESOME!', 'BONUS!', 'SUPER!', 'POWER UP!', 'LEVEL UP!', 'NICE!', 'EXCELLENT!', 'MAX POWER!', 'FEVER!', 'RAMPAGE!'];
  const RAINBOW = [[1, 0.3, 0.35], [1, 0.55, 0.2], [1, 0.85, 0.2], [0.45, 0.95, 0.3], [0.25, 0.9, 0.85], [0.3, 0.55, 1], [0.65, 0.4, 1], [1, 0.4, 0.85]];
  const EQ = [[0.3, 1, 0.35], [0.55, 1, 0.3], [0.85, 1, 0.25], [1, 0.85, 0.2], [1, 0.55, 0.2], [1, 0.28, 0.25]];
  const FIRE = [[1, 0.35, 0.35], [1, 0.85, 0.25], [0.35, 1, 0.5], [0.35, 0.75, 1], [0.85, 0.45, 1], [1, 1, 1]];
  const HI_KEY = 'drumvis.pixelquest.hi';

  DV.registerScene({
    id: 'pixelquest',
    name: 'Pixel Quest',
    desc: 'Fly a 16-bit game world of floating islands: coins, blocks, critters and chests all play along',
    create() {
      let W = 1, H = 1, RW = 2, RH = 2, failed = '', built = false;
      let T, R, scene, camera, curve, flight, wave, fx, env, gradMap, blockTex, rnd;
      let ringBlocks, eqCubes, gem, gemCore, glowSpr, halos, ringGroup;
      const NBLK = 96, NB = 40, SEG = 6;
      let sparkles, fireworks, coinMesh, coinHide;
      const isles = [], coins = [], blocks = [], chests = [], hoops = [];
      const pops = F.Pops(), floaters = [];
      let clock = 0, flash = 0, score = 0, coinCount = 0, combo = 0, lastHit = -9, stage = 1, hi = 0, hiSaved = 0, heartBeat = 0;
      try { hi = +localStorage.getItem(HI_KEY) || 0; hiSaved = hi; } catch (e) { /* private mode */ }

      // ------------------------------------------------------------- build
      function build() {
        built = true;
        if (!window.THREE) { failed = 'Three.js failed to load'; return; }
        T = window.THREE;
        R = F.renderer(T);
        if (!R) { failed = F.rendererError(); return; }
        rnd = F.rng(9127);
        P = new T.Vector3(); TG = new T.Vector3();
        scene = new T.Scene();
        scene.fog = new T.Fog(0xbfe9ff, 260, 1500);
        camera = new T.PerspectiveCamera(55, 16 / 9, 0.1, 6000);
        scene.add(camera);
        fx = F.PadFX(T);
        wave = F.Wave();
        curve = F.loop(T, PATH);
        flight = F.Flight(T, camera, curve, { loopSecs: 100, drop: 2.6, bankMax: 0.24, bankK: 1.8 });

        gradMap = new T.DataTexture(new Uint8Array([110, 190, 255]), 3, 1, T.RedFormat);
        gradMap.minFilter = gradMap.magFilter = T.NearestFilter; gradMap.needsUpdate = true;
        blockTex = F.canvasTex(T, 16, 16, (g) => {
          g.fillStyle = '#ffffff'; g.fillRect(0, 0, 16, 16);
          const r2 = F.rng(77);
          for (let i = 0; i < 40; i++) { g.fillStyle = r2() < 0.5 ? '#ececec' : '#dcdcdc'; g.fillRect(Math.floor(r2() * 14) + 1, Math.floor(r2() * 14) + 1, 1, 1); }
          g.fillStyle = '#c4c4c4'; g.fillRect(0, 15, 16, 1); g.fillRect(15, 0, 1, 16);
          g.fillStyle = '#ffffff'; g.fillRect(0, 0, 16, 1); g.fillRect(0, 0, 1, 16);
        }, true);

        buildEnv();
        buildSky();
        buildMountains();
        buildCloudSea();
        placeIsles();
        buildIsles();
        buildProps();
        buildClouds();
        buildHoops();
        buildBlocks();
        buildCoins();
        sparkles = F.Particles(T, 900, { square: true, normal: true });
        fireworks = F.Particles(T, 2200, { square: true, normal: true });
        scene.add(sparkles.points, fireworks.points);
        buildRing();

        scene.add(new T.HemisphereLight(0xcfeaff, 0x6a8a5a, 1.25));
        const sun = new T.DirectionalLight(0xfff1d0, 1.5);
        sun.position.set(SUN[0] * 500, SUN[1] * 500, SUN[2] * 500);
        scene.add(sun);
        DV._pqU = (x) => { flight.u = x; }; // test hook: jump along the flight path
      }

      const toon = (o) => new T.MeshToonMaterial(Object.assign({ gradientMap: gradMap }, o));

      function buildEnv() {
        const es = new T.Scene();
        es.add(new T.Mesh(new T.SphereGeometry(50, 32, 16), new T.MeshBasicMaterial({ color: 0x5aa8ff, side: T.BackSide })));
        const cols = [0xffffff, 0xffe27a, 0x8cf0ff, 0xff8ad0, 0xffffff, 0x9cff8a];
        for (let i = 0; i < 9; i++) {
          const m = new T.Mesh(new T.BoxGeometry(10, 10, 10), new T.MeshBasicMaterial({ color: cols[i % cols.length] }));
          const a = i * 0.7;
          m.position.set(Math.cos(a) * 38, (i % 3) * 14 - 10, Math.sin(a) * 38); es.add(m);
        }
        const pm = new T.PMREMGenerator(R);
        env = pm.fromScene(es, 0.03).texture;
        pm.dispose();
      }

      function buildSky() {
        // banded, dithered 16-bit sky with a pixel sun that pulses on the kick
        const sky = new T.Mesh(new T.SphereGeometry(5000, 32, 16), new T.ShaderMaterial({
          side: T.BackSide, depthWrite: false, fog: false, uniforms: Object.assign({ uSun: { value: new T.Vector3(...SUN).normalize() } }, fx.uniforms),
          vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
          fragmentShader: `uniform float uT, uKick; uniform vec3 uSun; varying vec3 vD;
            float bayer2(vec2 a){ a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
            float bayer4(vec2 a){ return bayer2(0.5 * a) * 0.25 + bayer2(a); }
            void main(){
              vec3 d = normalize(vD); float h = d.y;
              float b = bayer4(gl_FragCoord.xy);
              float g = clamp(h / 0.62, 0.0, 1.0);
              float q = floor(g * 8.0 + b) / 8.0;
              vec3 hor = vec3(0.76, 0.93, 1.0), mid = vec3(0.42, 0.72, 1.0), top = vec3(0.17, 0.38, 0.93);
              vec3 c = q < 0.35 ? mix(hor, mid, q / 0.35) : mix(mid, top, (q - 0.35) / 0.65);
              float sd = acos(clamp(dot(d, uSun), -1.0, 1.0));
              float rad = 0.075 * (1.0 + 0.18 * uKick);
              if (sd < rad) c = sd < rad * 0.72 ? vec3(1.0, 0.99, 0.86) : vec3(1.0, 0.86, 0.38);
              else {
                float glow = exp(-(sd - rad) * 9.0) * (0.75 + 0.5 * uKick);
                c = mix(c, vec3(1.0, 0.96, 0.75), floor(glow * 4.0 + b) / 4.0 * 0.55);
              }
              gl_FragColor = vec4(c, 1.0);
            }`,
        }));
        scene.add(sky);
      }

      function buildMountains() {
        // distant pixel-art mountains and puffy clouds painted round the horizon
        const tex = F.canvasTex(T, 512, 128, (g, w, h) => {
          const r2 = F.rng(5150);
          const ridge = (base, amp, f1, f2, ph) => (x) => base - amp * (0.55 * Math.abs(Math.sin(x * f1 + ph)) + 0.45 * Math.abs(Math.sin(x * f2 + ph * 2.1)));
          // back clouds
          g.fillStyle = 'rgba(255,255,255,0.85)';
          for (let i = 0; i < 26; i++) {
            const cx = r2() * w, cy = 30 + r2() * 30, rr = 5 + r2() * 9;
            for (let y = -rr; y <= rr; y += 2) for (let x = -rr * 1.8; x <= rr * 1.8; x += 2) if ((x * x) / 3.2 + y * y < rr * rr && y < rr * 0.4) g.fillRect(Math.floor((cx + x) % w), Math.floor(cy + y), 2, 2);
          }
          const layers = [
            { f: ridge(88, 46, 0.031, 0.077, 1.3), c: '#9cc0f2', snow: '#f2f7ff', s: 58 },
            { f: ridge(104, 34, 0.045, 0.11, 4.1), c: '#6f98da', snow: '#e4eeff', s: 82 },
            { f: ridge(118, 18, 0.07, 0.16, 2.2), c: '#4f7fc4', snow: null, s: 0 },
          ];
          for (const L of layers) {
            for (let x = 0; x < w; x += 2) {
              // make it tile: blend the ends together
              const t = x / w, y0 = L.f(x) * (1 - t) + L.f(x - w) * t;
              const y = Math.floor(y0 / 2) * 2;
              g.fillStyle = L.c; g.fillRect(x, y, 2, h - y);
              if (L.snow && y < L.s) { g.fillStyle = L.snow; g.fillRect(x, y, 2, Math.min(6, L.s - y)); }
            }
          }
          g.fillStyle = '#c8ecff'; g.fillRect(0, h - 8, w, 8);
        }, true);
        tex.wrapS = T.RepeatWrapping; tex.repeat.set(4, 1); tex.minFilter = T.NearestFilter;
        const m = new T.Mesh(new T.CylinderGeometry(3200, 3200, 900, 64, 1, true), new T.MeshBasicMaterial({ map: tex, transparent: true, side: T.BackSide, fog: false, depthWrite: false }));
        m.position.y = 230;
        m.renderOrder = -1;
        scene.add(m);
      }

      function buildCloudSea() {
        // the floor of the world: pixel clouds that light up in patches with the drums
        const mat = new T.ShaderMaterial({
          uniforms: Object.assign({ uFogC: { value: F.rawColor(T, 0xbfe9ff) } }, fx.uniforms),
          vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
          fragmentShader: F.GLSL_PAD + `uniform vec3 uFogC; varying vec3 vW;
            float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
              return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
            float bayer2(vec2 a){ a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
            void main(){
              vec2 cell = floor(vW.xz / 7.0) * 7.0;
              vec2 p = cell * 0.012 + vec2(uT * 0.03, uT * 0.012);
              float n = vn(p) * 0.6 + vn(p * 2.3 + 7.0) * 0.3 + vn(p * 5.1 - 3.0) * 0.1;
              n += uKick * 0.08;
              float b = bayer2(gl_FragCoord.xy) * 0.18;
              float lv = floor((n + b) * 4.0) / 4.0;
              vec3 c = mix(vec3(0.62, 0.7, 0.95), vec3(1.0), smoothstep(0.2, 0.8, lv));
              // patches of cloud light up in the colour of their drum
              vec2 id = floor(vW.xz / 70.0);
              float pick = floor(h2(id) * ${F.NPAD}.0), e = 0.0; vec3 pc = vec3(1.0);
              for (int i = 0; i < ${F.NPAD}; i++) if (float(i) == pick) { e = uPE[i]; pc = uPC[i]; }
              e = min(1.0, e + burstOn(h2(id + 3.1) * 100.0) * 0.7);
              c += pc * e * smoothstep(0.45, 0.8, n) * 0.55;
              float fd = length(vW - cameraPosition);
              c = mix(c, uFogC, smoothstep(250.0, 1500.0, fd));
              gl_FragColor = vec4(c, 1.0);
            }`,
        });
        const m = new T.Mesh(new T.PlaneGeometry(9000, 9000), mat);
        m.rotation.x = -Math.PI / 2; m.position.y = -34;
        scene.add(m);
      }

      // ------------------------------------------------------------ islands
      let P, TG;
      const pathPts = [];
      function sidev(t) { const l = Math.hypot(t.x, t.z) || 1; return { x: -t.z / l, z: t.x / l }; }
      function placeIsles() {
        for (let i = 0; i < 360; i++) pathPts.push(curve.getPointAt(i / 360).clone());
        const add = (x, z, y, r, vox) => isles.push({ x, z, y, r, vox, pad: F.pickPad(POOLS.isle, rnd), ph: rnd() * U.TAU, seed: rnd() * 100, biome: rnd() });
        for (let k = 0; k < 14; k++) { // islands we fly over
          const u = (k + rnd() * 0.5) / 14;
          curve.getPointAt(u, P); curve.getTangentAt(u, TG); const s = sidev(TG), lat = (rnd() - 0.5) * 26;
          add(P.x + s.x * lat, P.z + s.z * lat, P.y - 18 - rnd() * 12, 13 + rnd() * 12, 3);
        }
        for (let k = 0; k < 18; k++) { // islands beside the path, some above it
          const u = (k + rnd()) / 18;
          curve.getPointAt(u, P); curve.getTangentAt(u, TG); const s = sidev(TG), r = 16 + rnd() * 22;
          const lat = (rnd() < 0.5 ? -1 : 1) * (r + 26 + rnd() * 55);
          add(P.x + s.x * lat, P.z + s.z * lat, P.y - 32 + rnd() * 48, r, rnd() < 0.5 ? 3 : 4);
        }
        for (let k = 0; k < 6; k++) { const a = rnd() * U.TAU, d = rnd() * 110; add(Math.cos(a) * d, Math.sin(a) * d, 5 + rnd() * 40, 18 + rnd() * 18, 4); }
        for (let k = 0; k < 12; k++) { const a = (k / 12) * U.TAU + rnd() * 0.3, d = 520 + rnd() * 380; add(Math.cos(a) * d, Math.sin(a) * d, rnd() * 120, 40 + rnd() * 45, 8); }
        // keep every island (and the trees on it) clear of the flight path
        for (const I of isles) for (const q of pathPts) {
          const d = Math.hypot(q.x - I.x, q.z - I.z);
          if (d < I.r + 18) I.y = Math.min(I.y, q.y - 26);
        }
      }
      function buildIsles() {
        const vox = [];
        const pal = {
          grass: ['#4fd640', '#43c437', '#62e350'], sand: ['#f4dc84', '#ecd070'], snow: ['#f6faff', '#e8f0ff'],
          dirt: ['#a8622c', '#96552a'], sandDirt: ['#dab45c', '#c99f4a'], snowDirt: ['#9aa8c4', '#8896b4'],
          stone: ['#8c7a6b', '#7c6c60'], deep: ['#5c4b42', '#53443c'],
        };
        for (const I of isles) {
          const v = I.vox, Rv = Math.max(2, Math.round(I.r / v));
          const biome = I.biome < 0.72 ? 'grass' : I.biome < 0.88 ? 'sand' : 'snow';
          const topC = pal[biome], subC = biome === 'grass' ? pal.dirt : biome === 'sand' ? pal.sandDirt : pal.snowDirt;
          const cols = new Map();
          for (let i = -Rv; i <= Rv; i++) for (let j = -Rv; j <= Rv; j++) {
            const d = Math.hypot(i, j) / Rv;
            const edge = 0.13 * Math.sin(i * 1.7 + j * 0.9 + I.ph * 3) + 0.08 * Math.sin(j * 2.3 - i * 1.1 + I.ph);
            if (d > 1 + edge) continue;
            const hill = Math.max(0, Math.round((1 - d) * 2.4 + 0.9 * Math.sin(i * 0.8 + I.ph) * Math.cos(j * 0.7) - 0.7));
            const depth = Math.max(1, Math.round(Math.pow(Math.max(0, 1 - d), 0.7) * Rv * 1.25 + rnd() * 1.5));
            cols.set(i + ',' + j, { i, j, top: hill, bot: -depth, d });
          }
          I.cols = [...cols.values()];
          for (const c of I.cols) {
            const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => cols.get(c.i + a + ',' + (c.j + b)));
            for (let y = c.bot; y <= c.top; y++) {
              let show = y === c.top || y === c.bot;
              if (!show) for (const n of nb) if (!n || y > n.top || y < n.bot) { show = true; break; }
              if (!show) continue;
              const fromTop = c.top - y;
              const set = fromTop === 0 ? topC : fromTop === 1 ? subC : y < c.bot + 2 ? pal.deep : pal.stone;
              vox.push({ x: I.x + c.i * v, y: I.y + (y + 0.5) * v, z: I.z + c.j * v, s: v, col: set[Math.floor(rnd() * set.length)], I, top: fromTop === 0 ? 1 : 0, ring: c.d });
            }
          }
        }
        const n = vox.length;
        const geo = new T.BoxGeometry(1, 1, 1);
        const a = { aPad: new Float32Array(n), aSeed: new Float32Array(n), aPh: new Float32Array(n), aTop: new Float32Array(n), aRing: new Float32Array(n) };
        const mat = F.patch(toon({ map: blockTex }), {
          key: 'pq-isle', uniforms: fx.uniforms,
          vertexHead: 'attribute float aPad, aSeed, aPh, aTop, aRing; varying vec3 vGlowC; varying float vGlow;\n',
          vertex: `float e = min(1.2, padE(aPad) + burstOn(aSeed) * 0.9);
            float front = 1.25 * (1.0 - e / 1.2);
            float bump = aTop * exp(-pow((aRing - front) * 4.0, 2.0)) * min(1.0, e * 1.4);
            float sy = length(instanceMatrix[1].xyz);
            transformed.y += bump * 0.55 + sin(uT * 0.55 + aPh) * 1.1 / sy;
            vGlow = bump; vGlowC = padC(aPad);`,
          fragHead: 'varying vec3 vGlowC; varying float vGlow;\n',
          emissive: 'totalEmissiveRadiance += vGlowC * vGlow * 0.9;',
        });
        const mesh = new T.InstancedMesh(geo, mat, n);
        const m = new T.Matrix4(), c = new T.Color();
        vox.forEach((o, i) => {
          m.makeScale(o.s, o.s, o.s); m.setPosition(o.x, o.y, o.z);
          mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.set(o.col));
          a.aPad[i] = o.I.pad; a.aSeed[i] = o.I.seed; a.aPh[i] = o.I.ph; a.aTop[i] = o.top; a.aRing[i] = o.ring;
        });
        F.instAttrs(T, geo, n, a);
        mesh.frustumCulled = false;
        scene.add(mesh);
      }

      // ------------------------------------------------------------ props
      // Build a model from coloured parts. mask = the part that gets tinted / glows; mask2 = the part that moves.
      const part = (g, hex, mask, mask2) => F.part(T, g, hex, mask, mask2);
      const mergeParts = (parts) => F.mergeParts(T, parts);
      const box = (w, h, d, x = 0, y = 0, z = 0) => new T.BoxGeometry(w, h, d).translate(x, y, z);

      // place props on an island's top surface: { x, y, z, I }
      function spots(I, n, used) {
        const out = [];
        const cand = I.cols.filter((c) => c.d < 0.72 && !used.has(c));
        for (let k = 0; k < n && cand.length; k++) {
          const c = cand.splice(Math.floor(rnd() * cand.length), 1)[0];
          used.add(c);
          out.push({ x: I.x + c.i * I.vox, y: I.y + (c.top + 1) * I.vox - 0.05, z: I.z + c.j * I.vox, I });
        }
        return out;
      }
      function instanced(geo, mat, list, extra) {
        const n = list.length;
        const n1 = Math.max(1, n);
        const a = Object.assign({ aPad: new Float32Array(n1), aSeed: new Float32Array(n1), aPh: new Float32Array(n1) }, extra ? extra.attrs : {});
        const mesh = new T.InstancedMesh(geo, mat, Math.max(1, n));
        const m = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), up = new T.Vector3(0, 1, 0);
        list.forEach((o, i) => {
          q.setFromAxisAngle(up, o.ry || 0); s.setScalar(o.s || 1);
          m.compose(P.set(o.x, o.y, o.z), q, s); mesh.setMatrixAt(i, m);
          a.aPad[i] = o.pad; a.aSeed[i] = o.seed; a.aPh[i] = o.I ? o.I.ph : -99;
          if (extra) extra.fill(a, o, i);
        });
        mesh.count = n;
        F.instAttrs(T, geo, n1, a);
        mesh.frustumCulled = false;
        scene.add(mesh);
        return mesh;
      }
      // islands bob up and down; things standing on them follow (aPh < -50 means "not on an island")
      const BOB = 'float sy = length(instanceMatrix[1].xyz); float bob = aPh < -50.0 ? 0.0 : sin(uT * 0.55 + aPh) * 1.1 / sy;\n';

      function buildProps() {
        const trees = [[], []], critters = [];
        for (const I of isles) {
          if (I.vox > 4) {
            const used = new Set();
            for (const p of spots(I, 3 + Math.floor(rnd() * 4), used)) trees[rnd() < 0.5 ? 0 : 1].push(Object.assign(p, { s: 2.2 + rnd() * 1.2, ry: rnd() * U.TAU, pad: F.pickPad(POOLS.tree, rnd), seed: rnd() * 100 }));
            continue;
          }
          const used = new Set(), nc = I.cols.length;
          const nt = Math.min(7, 1 + Math.floor(nc / 30 + rnd() * 2));
          for (const p of spots(I, nt, used)) trees[I.biome > 0.88 || rnd() < 0.4 ? 1 : 0].push(Object.assign(p, { s: 0.9 + rnd() * 0.6, ry: Math.floor(rnd() * 4) * Math.PI / 2, pad: F.pickPad(POOLS.tree, rnd), seed: rnd() * 100 }));
          for (const p of spots(I, 1 + Math.floor(rnd() * 3), used)) critters.push(Object.assign(p, { s: 1 + rnd() * 0.4, ry: rnd() * U.TAU, pad: F.pickPad(POOLS.critter, rnd), seed: rnd() * 100, tint: U.pick(['#ff7ab8', '#7ae8ff', '#a6ff6a', '#c58cff', '#ffb84d', '#ff6b6b']) }));
          if (rnd() < 0.45) for (const p of spots(I, 1, used)) chests.push(Object.assign(p, { s: 1.1, ry: rnd() * U.TAU, pad: F.pickPad(POOLS.chest, rnd), seed: rnd() * 100 }));
        }
        // trees: round leafy and stacked pine
        const treeMat = F.patch(toon({ vertexColors: true, map: blockTex }), {
          key: 'pq-tree', uniforms: fx.uniforms,
          vertexHead: 'attribute float aPad, aSeed, aPh, aMask, aMask2; varying vec3 vGlowC; varying float vGlow;\n',
          vertex: BOB + `float e = min(1.3, padE(aPad) + burstOn(aSeed) * 0.8);
            float tt = hitT(aPad, aSeed), jig = tt < 0.6 ? sin(tt * 30.0) * exp(-tt * 6.0) : 0.0;
            float k = aMask * position.y * 0.12;
            transformed.x += k * (sin(uT * 1.7 + aSeed) * 0.25 + jig * 1.6);
            transformed.z += k * jig * 0.8;
            transformed.xz *= 1.0 + aMask * e * 0.16;
            transformed.y += aMask * e * 0.25 + bob;
            vGlow = aMask * e; vGlowC = padC(aPad);`,
          fragHead: 'varying vec3 vGlowC; varying float vGlow;\n',
          emissive: 'totalEmissiveRadiance += vGlowC * vGlow * 0.45;',
        });
        const round = mergeParts([part(box(0.8, 3, 0.8, 0, 1.5, 0), '#8a5a2b'), part(box(3.2, 2.2, 3.2, 0, 4, 0), '#36b54a', 1), part(box(2.1, 1.3, 2.1, 0, 5.6, 0), '#45c457', 1), part(box(3.6, 1, 2.2, 0, 3.5, 0), '#2fa044', 1)]);
        const pine = mergeParts([part(box(0.7, 2, 0.7, 0, 1, 0), '#7a4a22'), part(box(3.4, 1.2, 3.4, 0, 2.6, 0), '#1f8a5a', 1), part(box(2.5, 1.2, 2.5, 0, 3.8, 0), '#24a066', 1), part(box(1.5, 1.2, 1.5, 0, 5, 0), '#2bb574', 1), part(box(0.6, 0.8, 0.6, 0, 6, 0), '#38c785', 1)]);
        instanced(round, treeMat, trees[0]);
        instanced(pine, treeMat, trees[1]);

        // jelly critters: hop when their drum hits (original design: a jelly cube with a sprout)
        const critter = mergeParts([
          part(box(2, 1.6, 2, 0, 0.8, 0), '#ffffff', 1),
          part(box(0.5, 0.6, 0.12, -0.45, 1.0, 1.0), '#ffffff'), part(box(0.5, 0.6, 0.12, 0.45, 1.0, 1.0), '#ffffff'),
          part(box(0.24, 0.34, 0.1, -0.4, 0.95, 1.07), '#141020'), part(box(0.24, 0.34, 0.1, 0.5, 0.95, 1.07), '#141020'),
          part(box(0.5, 0.12, 0.1, 0.05, 0.5, 1.02), '#5a1b2c'),
          part(box(0.4, 0.14, 0.08, -0.85, 0.62, 1.02), '#ff9fb0'), part(box(0.4, 0.14, 0.08, 0.85, 0.62, 1.02), '#ff9fb0'),
          part(box(0.14, 0.5, 0.14, 0, 1.85, 0), '#3a9a3a'), part(box(0.6, 0.12, 0.3, 0.28, 2.1, 0), '#56c94a'), part(box(0.5, 0.12, 0.28, -0.24, 2.0, 0), '#56c94a'),
        ]);
        const critterMat = F.patch(toon({ vertexColors: true }), {
          key: 'pq-critter', uniforms: fx.uniforms,
          vertexHead: 'attribute float aPad, aSeed, aPh, aMask, aMask2; attribute vec3 aTint; varying vec3 vTint, vGlowC; varying float vMask, vGlow;\n',
          vertex: BOB + `float tt = hitT(aPad, aSeed), v = max(0.5, padV(aPad));
            float x = tt / 0.5;
            float air = x < 1.0 ? 4.0 * x * (1.0 - x) : 0.0;
            float sq = (exp(-pow((x - 1.05) * 7.0, 2.0)) + exp(-pow(x * 9.0, 2.0))) * (0.6 + 0.4 * v);
            float idle = sin(uT * 4.0 + aSeed * 6.0) * 0.04;
            transformed.y *= 1.0 - 0.32 * sq + 0.14 * air + idle;
            transformed.xz *= 1.0 + 0.25 * sq - 0.06 * air - idle * 0.5;
            transformed.y += air * (1.4 + 1.6 * v) + bob;
            vTint = aTint; vMask = aMask; vGlow = air * 0.5; vGlowC = padC(aPad);`,
          fragHead: 'varying vec3 vTint, vGlowC; varying float vMask, vGlow;\n',
          color: 'diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vTint, vMask);',
          emissive: 'totalEmissiveRadiance += vGlowC * vGlow * vMask * 0.5 + vTint * vMask * 0.08;',
        });
        const tc = new T.Color();
        instanced(critter, critterMat, critters, { attrs: { aTint: new Float32Array(Math.max(1, critters.length) * 3) }, fill: (a, o, i) => { tc.set(o.tint); a.aTint[i * 3] = tc.r; a.aTint[i * 3 + 1] = tc.g; a.aTint[i * 3 + 2] = tc.b; } });

        // treasure chests: the lid flies open on crashes and gems burst out
        const chest = mergeParts([
          part(box(2.4, 1.4, 1.6, 0, 0.7, 0), '#9a5a22'), part(box(2.5, 0.25, 1.7, 0, 0.3, 0), '#ffcc3a'), part(box(2.5, 0.25, 1.7, 0, 1.25, 0), '#ffcc3a'),
          part(box(2.1, 0.3, 1.3, 0, 1.3, 0), '#ffe066', 1),
          part(box(2.4, 0.7, 1.6, 0, 1.75, 0), '#b06a2a', 0, 1), part(box(2.5, 0.2, 1.7, 0, 2.05, 0), '#ffcc3a', 0, 1),
          part(box(0.45, 0.55, 0.16, 0, 1.4, 0.85), '#ffe066', 0, 1),
        ]);
        const chestMat = F.patch(toon({ vertexColors: true, map: blockTex }), {
          key: 'pq-chest', uniforms: fx.uniforms,
          vertexHead: 'attribute float aPad, aSeed, aPh, aMask, aMask2; varying vec3 vGlowC; varying float vGlow;\n',
          vertex: BOB + `float e = min(1.0, padE(aPad) * 1.3 + burstOn(aSeed));
            float open = 1.9 * smoothstep(0.0, 0.7, e);
            if (aMask2 > 0.5) {
              vec3 q = transformed - vec3(0.0, 1.4, -0.8); float c = cos(-open), s = sin(-open);
              transformed = vec3(q.x, q.y * c - q.z * s, q.y * s + q.z * c) + vec3(0.0, 1.4, -0.8);
            }
            transformed.y += bob;
            vGlow = aMask * (0.3 + e * 1.4); vGlowC = mix(vec3(1.0, 0.85, 0.3), padC(aPad), 0.4);`,
          fragHead: 'varying vec3 vGlowC; varying float vGlow;\n',
          emissive: 'totalEmissiveRadiance += vGlowC * vGlow;',
        });
        instanced(chest, chestMat, chests);
      }

      function buildClouds() {
        const list = [];
        for (let k = 0, tries = 0; k < 46 && tries < 600; tries++) {
          const a = rnd() * U.TAU, d = 60 + rnd() * 640, x = Math.cos(a) * d, z = Math.sin(a) * d, y = 10 + rnd() * 110;
          let near = false;
          for (const q of pathPts) if (Math.hypot(q.x - x, q.y - y, q.z - z) < 34) { near = true; break; }
          if (near) continue;
          k++;
          const pad = F.pickPad(POOLS.cloud, rnd), seed = rnd() * 100, n = 5 + Math.floor(rnd() * 6), s = 4 + rnd() * 3;
          for (let i = 0; i < n; i++) {
            const t = i / (n - 1) - 0.5;
            list.push({ x: x + t * n * s * 0.75 + (rnd() - 0.5) * s, y: y + (1 - Math.abs(t) * 2) * s * 0.7 * rnd(), z: z + (rnd() - 0.5) * s * 1.4, s: s * (0.8 + 0.6 * (1 - Math.abs(t) * 1.5)), pad, seed });
          }
        }
        const mat = F.patch(toon({ color: 0xffffff, map: blockTex }), {
          key: 'pq-cloud', uniforms: fx.uniforms,
          vertexHead: 'attribute float aPad, aSeed, aPh; varying vec3 vGlowC; varying float vGlow;\n',
          vertex: `float e = min(1.2, padE(aPad) + burstOn(aSeed) * 0.8);
            transformed *= 1.0 + 0.22 * e;
            vGlow = e; vGlowC = padC(aPad);`,
          fragHead: 'varying vec3 vGlowC; varying float vGlow;\n',
          emissive: 'totalEmissiveRadiance += vGlowC * vGlow * 0.4 + vec3(0.12, 0.13, 0.16);',
        });
        instanced(new T.BoxGeometry(1, 1, 1), mat, list);
      }

      function buildHoops() {
        const list = [];
        for (let k = 0; k < 10; k++) {
          const u = (k + 0.5) / 10;
          curve.getPointAt(u, P); curve.getTangentAt(u, TG);
          hoops.push({ u });
          list.push({ p: P.clone(), t: TG.clone(), pad: F.pickPad(POOLS.hoop, rnd), seed: rnd() * 100 });
        }
        const geo = new T.TorusGeometry(8.5, 0.9, 6, 28);
        const mat = F.patch(toon({ color: 0xffffff }), {
          key: 'pq-hoop', uniforms: fx.uniforms,
          vertexHead: 'attribute float aPad, aSeed; varying vec3 vGlowC; varying float vE, vA;\n',
          vertex: `float e = min(1.3, padE(aPad) + burstOn(aSeed));
            transformed *= 1.0 + 0.08 * e;
            vA = atan(position.y, position.x); vE = e; vGlowC = padC(aPad);`,
          fragHead: 'varying vec3 vGlowC; varying float vE, vA;\n',
          color: 'float seg = floor(vA * 2.546 + 16.0); diffuseColor.rgb = mod(seg, 2.0) < 0.5 ? vec3(1.0, 0.22, 0.3) : vec3(1.0, 0.95, 0.9);',
          emissive: 'float chase = step(0.7, fract(vA * 0.6366 - uT * 2.0)); totalEmissiveRadiance += vGlowC * (0.35 * chase + vE * 1.3) + diffuseColor.rgb * 0.12;',
        });
        const n = list.length, a = { aPad: new Float32Array(n), aSeed: new Float32Array(n) };
        const mesh = new T.InstancedMesh(geo, mat, n), m = new T.Matrix4(), tgt = new T.Vector3(), up = new T.Vector3(0, 1, 0);
        list.forEach((h, i) => { m.lookAt(h.p, tgt.copy(h.p).add(h.t), up); m.setPosition(h.p); mesh.setMatrixAt(i, m); a.aPad[i] = h.pad; a.aSeed[i] = h.seed; });
        F.instAttrs(T, geo, n, a);
        mesh.frustumCulled = false;
        scene.add(mesh);
      }

      function buildBlocks() {
        // rows of floating brick blocks and gem blocks beside the path: they bump (and pop out coins) on their drum
        const list = [];
        for (let k = 0; k < 32; k++) {
          const u = (k + 0.3 + rnd() * 0.4) / 32;
          curve.getPointAt(u, P); curve.getTangentAt(u, TG);
          const s = sidev(TG), side = rnd() < 0.5 ? -1 : 1, lat = side * (9 + rnd() * 5), up = 5 + rnd() * 5, n = 3 + Math.floor(rnd() * 3);
          const tl = Math.hypot(TG.x, TG.z), tx = TG.x / tl, tz = TG.z / tl, ry = Math.atan2(tx, tz);
          const pad = F.pickPad(POOLS.block, rnd), gemAt = Math.floor(rnd() * n);
          for (let i = 0; i < n; i++) {
            const o = (i - (n - 1) / 2) * 3;
            const b = { x: P.x + s.x * lat + tx * o, y: P.y + up, z: P.z + s.z * lat + tz * o, s: 3, ry, pad: i === gemAt ? F.pickPad(POOLS.block, rnd) : pad, seed: rnd() * 100, kind: i === gemAt ? 1 : 0 };
            list.push(b); blocks.push(b);
          }
        }
        const atlas = F.canvasTex(T, 32, 16, (g) => {
          // left: stone bricks
          g.fillStyle = '#7a6ad8'; g.fillRect(0, 0, 16, 16);
          g.fillStyle = '#a99cf2'; for (let y = 0; y < 16; y += 4) g.fillRect(0, y, 16, 1);
          g.fillStyle = '#2e2468';
          for (let y = 0; y < 16; y += 4) { g.fillRect(0, y + 3, 16, 1); const off = (y / 4) % 2 ? 4 : 0; for (let x = off; x < 16; x += 8) g.fillRect(x, y, 1, 3); }
          // right: gem block
          g.fillStyle = '#ffb52e'; g.fillRect(16, 0, 16, 16);
          g.fillStyle = '#ffe07a'; g.fillRect(16, 0, 16, 2); g.fillRect(16, 0, 2, 16);
          g.fillStyle = '#b8701a'; g.fillRect(16, 14, 16, 2); g.fillRect(30, 0, 2, 16);
          const gem = ['...##...', '..####..', '.##..##.', '##....##', '.##..##.', '..####..', '...##...'];
          gem.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') { g.fillStyle = '#ffffff'; g.fillRect(20 + x, 4 + y, 1, 1); } }));
          g.fillStyle = '#7ad8ff'; g.fillRect(23, 6, 2, 3);
        }, true);
        atlas.minFilter = T.NearestFilter;
        const mat = F.patch(toon({ map: atlas }), {
          key: 'pq-block', uniforms: fx.uniforms,
          vertexHead: 'attribute float aPad, aSeed, aPh, aKind; varying vec3 vGlowC; varying float vGlow;\n',
          vertex: `float tt = hitT(aPad, aSeed);
            float x = tt / 0.28, b = x < 1.0 ? sin(x * 3.14159) : 0.0;
            transformed.y += b * 0.5 + sin(uT * 1.3 + aSeed) * 0.06;
            vMapUv.x = vMapUv.x * 0.5 + aKind * 0.5;
            vGlow = (x < 2.5 ? 1.0 - x / 2.5 : 0.0) * (0.4 + aKind); vGlowC = padC(aPad);`,
          fragHead: 'varying vec3 vGlowC; varying float vGlow;\n',
          emissive: 'totalEmissiveRadiance += vGlowC * vGlow * 0.7 + diffuseColor.rgb * 0.1;',
        });
        instanced(new T.BoxGeometry(1, 1, 1), mat, list, { attrs: { aKind: new Float32Array(Math.max(1, list.length)) }, fill: (a, o, i) => { a.aKind[i] = o.kind; } });
      }

      function buildCoins() {
        // trails of spinning coins along the path: fly through them to collect them
        for (let k = 0; k < 26; k++) {
          const u0 = (k + 0.15 + rnd() * 0.5) / 26, pad = F.pickPad(POOLS.coin, rnd), wig = rnd() < 0.5 ? 0 : (rnd() - 0.5) * 7;
          for (let i = 0; i < 6; i++) {
            const u = (u0 + i * 0.0028) % 1;
            curve.getPointAt(u, P); curve.getTangentAt(u, TG);
            const s = sidev(TG), lat = wig * Math.sin(i * 0.9);
            coins.push({ x: P.x + s.x * lat, y: P.y - 3.2, z: P.z + s.z * lat, pad, seed: rnd() * 100, s: 0.95, hidden: 0, back: 0 });
          }
        }
        const face = F.canvasTex(T, 16, 16, (g) => {
          g.fillStyle = '#ffd23a'; g.fillRect(0, 0, 16, 16);
          g.fillStyle = '#c88a10'; g.beginPath(); g.arc(8, 8, 6, 0, U.TAU); g.fill();
          g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(8, 8, 5, 0, U.TAU); g.fill();
          g.fillStyle = '#fff3a0'; g.fillRect(7, 4, 2, 8);
          g.fillStyle = '#c88a10'; g.fillRect(9, 4, 1, 8);
        }, true);
        const geo = new T.CylinderGeometry(1, 1, 0.24, 14).rotateX(Math.PI / 2);
        const mat = F.patch(toon({ color: 0xffd84a, map: face, emissive: new T.Color(0x6a4a00) }), {
          key: 'pq-coin', uniforms: fx.uniforms,
          vertexHead: 'attribute float aPad, aSeed, aPh, aHide; varying vec3 vGlowC; varying float vGlow;\n',
          vertex: `float tt = hitT(aPad, aSeed), x = tt / 0.45;
            float air = x < 1.0 ? 4.0 * x * (1.0 - x) : 0.0;
            float ang = uT * 2.4 + aSeed * 6.2831 + 6.2831 * smoothstep(0.0, 0.45, tt);
            float c = cos(ang), s = sin(ang);
            transformed = vec3(c * transformed.x + s * transformed.z, transformed.y, -s * transformed.x + c * transformed.z);
            vec3 rn = vec3(c * objectNormal.x + s * objectNormal.z, objectNormal.y, -s * objectNormal.x + c * objectNormal.z);
            vNormal = normalize(normalMatrix * (mat3(instanceMatrix) * rn));
            vec3 cw = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            transformed *= (1.0 - aHide) * smoothstep(5.0, 10.0, length(cw - cameraPosition)); // shrink away as you collect it
            transformed.y += air * 1.3 + sin(uT * 3.0 + aSeed * 9.0) * 0.15;
            vGlow = x < 1.0 ? 1.0 - x : 0.0; vGlowC = padC(aPad);`,
          fragHead: 'varying vec3 vGlowC; varying float vGlow;\n',
          emissive: 'totalEmissiveRadiance += vGlowC * vGlow * 0.8;',
        });
        coinHide = new Float32Array(coins.length);
        coinMesh = instanced(geo, mat, coins, { attrs: { aHide: coinHide }, fill: () => {} });
      }

      // ---------------------------------------------------------------- ring
      function buildRing() {
        const ring = new T.Group();
        ring.position.set(0, 0, -7);
        camera.add(ring);
        ringGroup = ring;
        const blockMat = F.patch(new T.MeshLambertMaterial({ color: 0xffffff, fog: false }), {
          key: 'pq-ringblock', emissive: 'totalEmissiveRadiance += diffuseColor.rgb * 0.62;',
        });
        ringBlocks = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), blockMat, NBLK);
        ringBlocks.instanceColor = new T.InstancedBufferAttribute(new Float32Array(NBLK * 3).fill(1), 3);
        ringBlocks.frustumCulled = false;
        ring.add(ringBlocks);
        eqCubes = new T.InstancedMesh(new T.BoxGeometry(0.085, 0.085, 0.085), new T.MeshBasicMaterial({ color: 0xffffff, fog: false }), NB * SEG);
        eqCubes.instanceColor = new T.InstancedBufferAttribute(new Float32Array(NB * SEG * 3).fill(1), 3);
        eqCubes.frustumCulled = false;
        ring.add(eqCubes);
        gem = new T.Mesh(new T.OctahedronGeometry(0.62, 0), new T.MeshStandardMaterial({ color: 0x6ee8ff, metalness: 0.25, roughness: 0.12, flatShading: true, envMap: env, envMapIntensity: 1.6, emissive: new T.Color(0x2a8cff), emissiveIntensity: 0.25, fog: false }));
        gem.scale.y = 1.35;
        ring.add(gem);
        gemCore = new T.Mesh(new T.OctahedronGeometry(0.3, 0), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, fog: false }));
        ring.add(gemCore);
        // little pixel stars orbiting the gem
        ring.userData.orbit = [];
        for (let i = 0; i < 6; i++) {
          const s = new T.Mesh(new T.BoxGeometry(0.09, 0.09, 0.09), new T.MeshBasicMaterial({ color: i % 2 ? 0xfff27a : 0xffffff, fog: false }));
          ring.add(s); ring.userData.orbit.push(s);
        }
        glowSpr = new T.Sprite(new T.SpriteMaterial({ map: F.glowTexture(T), color: 0xfff3b0, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.3, fog: false }));
        glowSpr.scale.set(5.5, 5.5, 1); glowSpr.position.z = -0.8;
        ring.add(glowSpr);
        halos = F.Halos(T, ring, 0xfff6a0, 6, 0.02);
      }

      const _r = {};
      function updateRing(t, dt, st) {
        if (!_r.m) Object.assign(_r, { m: new T.Matrix4(), q: new T.Quaternion(), s: new T.Vector3(1, 1, 1), p: new T.Vector3(), e: new T.Euler(), c: new T.Color(), pt: [0, 0, 0], k: [0, 0, 0] });
        const { m, q, s, p, e, c, pt, k: cc } = _r;
        const M = wave.M, f = wave.flash, hf = Math.min(1, wave.hitFlash);
        for (let k = 0; k < NBLK; k++) {
          const i = Math.floor((k / NBLK) * M), th = (i / M) * U.TAU;
          const amp = Math.min(1, Math.abs(wave.dr[i]) + 0.5 * Math.abs(wave.dz[i]));
          wave.point(i, pt);
          e.set(0, 0, th); q.setFromEuler(e);
          s.setScalar(0.13 + 0.24 * amp + 0.05 * wave.kick);
          m.compose(p.set(pt[0], pt[1], pt[2]), q, s); ringBlocks.setMatrixAt(k, m);
          const pal = RAINBOW[Math.floor(((k / NBLK + t * 0.05) % 1) * RAINBOW.length)];
          cc[0] = pal[0]; cc[1] = pal[1]; cc[2] = pal[2];
          wave.tint(th, cc);
          const w = Math.min(1, amp * 0.8) * 0.5 + hf * 0.25;
          ringBlocks.setColorAt(k, c.setRGB(U.lerp(cc[0], f[0] * 0.5 + 0.5, w), U.lerp(cc[1], f[1] * 0.5 + 0.5, w), U.lerp(cc[2], f[2] * 0.5 + 0.5, w), T.SRGBColorSpace));
        }
        ringBlocks.instanceMatrix.needsUpdate = true; ringBlocks.instanceColor.needsUpdate = true;
        // equaliser columns round the outside
        for (let k = 0; k < NB; k++) {
          const i = Math.floor((k / NB) * M), th = (i / M) * U.TAU;
          const amp = Math.abs(wave.dr[i]) + 0.4 * Math.abs(wave.dz[i]);
          const lit = Math.min(SEG, Math.round(amp * 14));
          e.set(0, 0, th); q.setFromEuler(e);
          for (let j = 0; j < SEG; j++) {
            const r = F.RR + wave.dr[i] + 0.3 + j * 0.105;
            p.set(Math.cos(th) * r, Math.sin(th) * r, wave.dz[i]);
            s.setScalar(j < lit ? 1 : 0.45);
            m.compose(p, q, s); eqCubes.setMatrixAt(k * SEG + j, m);
            const col = j < lit ? EQ[j] : [0.92, 0.96, 1];
            eqCubes.setColorAt(k * SEG + j, c.setRGB(col[0], col[1], col[2], T.SRGBColorSpace));
          }
        }
        eqCubes.instanceMatrix.needsUpdate = true; eqCubes.instanceColor.needsUpdate = true;
        // gem
        const ring = ringGroup;
        ring.rotation.set(0.25 * Math.sin(t * 0.37) + 0.12 * wave.chaos * Math.sin(t * 7), 0.32 * Math.sin(t * 0.29 + 1), 0);
        ring.scale.setScalar(1 + 0.07 * wave.kick);
        gem.rotation.y += dt * (1.2 + 5 * wave.kick + 3 * wave.chaos + 2 * st.energy);
        gem.rotation.z = 0.15 * Math.sin(t * 0.8);
        gem.scale.setScalar(1 + 0.25 * wave.kick); gem.scale.y *= 1.35;
        const of = wave.orbFlash, oc = wave.orbCol;
        gem.material.emissive.setRGB(U.lerp(0.16, oc[0], of), U.lerp(0.55, oc[1], of), U.lerp(1, oc[2], of));
        gem.material.emissiveIntensity = 0.25 + 0.9 * of + 0.5 * wave.kick;
        gemCore.rotation.y = -gem.rotation.y * 1.5; gemCore.material.opacity = 0.35 + 0.6 * Math.min(1, of + wave.kick);
        ring.userData.orbit.forEach((o, i) => {
          const a = t * (1.6 + st.energy * 2) + (i / 6) * U.TAU, rr = 0.95 + 0.12 * Math.sin(t * 3 + i);
          o.position.set(Math.cos(a) * rr, Math.sin(a) * rr * 0.9, 0.2 * Math.sin(a * 2));
          o.rotation.z = a;
        });
        glowSpr.material.opacity = 0.1 + 0.28 * wave.kick + 0.15 * wave.chaos + 0.2 * of;
        halos.update(dt);
      }

      // ------------------------------------------------------------- events
      function camFwd(out) { return out.set(0, 0, -1).applyQuaternion(camera.quaternion); }
      const tmpV = { a: null, b: null };
      function ahead(x, y, z, min, max) {
        if (!tmpV.a) { tmpV.a = new T.Vector3(); tmpV.b = new T.Vector3(); }
        const d = tmpV.a.set(x - camera.position.x, y - camera.position.y, z - camera.position.z), len = d.length();
        if (len < min || len > max) return false;
        return d.dot(camFwd(tmpV.b)) / len > 0.35;
      }
      const bobY = (o) => (o.I ? Math.sin(clock * 0.55 + o.I.ph) * 1.1 : 0);
      function blockCoins(padI, v) {
        let n = 0;
        for (const b of blocks) {
          if (b.pad !== padI || !ahead(b.x, b.y, b.z, 12, 170)) continue;
          for (let k = 0; k < 2; k++) sparkles.spawn(b.x + U.rand(-0.6, 0.6), b.y + 2, b.z + U.rand(-0.6, 0.6), U.rand(-2, 2), 16 + 8 * v, U.rand(-2, 2), 0.75, 3.2, 1, 0.82, 0.2, 40, 0.3);
          sparkles.spawn(b.x, b.y + 2.4, b.z, 0, 6, 0, 0.35, 5, 1, 1, 0.8, 0, 2);
          if (++n >= 3) break;
        }
      }
      function chestGems(padI, v) {
        for (const ch of chests) {
          if (ch.pad !== padI && Math.random() > 0.3) continue;
          const y = ch.y + bobY(ch) + 1.6 * ch.s;
          if (!ahead(ch.x, y, ch.z, 10, 240)) continue;
          for (let k = 0; k < 14; k++) {
            const c = U.pick(FIRE);
            sparkles.spawn(ch.x, y, ch.z, U.rand(-5, 5), U.rand(12, 22) * (0.6 + v * 0.5), U.rand(-5, 5), U.rand(0.8, 1.3), U.rand(2.4, 3.6), c[0], c[1], c[2], 26, 0.4);
          }
        }
      }
      function fireworkBurst(v) {
        const f = camFwd(new T.Vector3()), r = new T.Vector3().crossVectors(f, camera.up).normalize();
        const c = camera.position.clone().addScaledVector(f, U.rand(90, 150)).addScaledVector(r, U.rand(-70, 70));
        c.y += U.rand(20, 55);
        const col = U.pick(FIRE), col2 = U.pick(FIRE), n = 60 + Math.round(40 * v);
        for (let i = 0; i < n; i++) {
          const a = Math.random() * U.TAU, b = Math.acos(U.rand(-1, 1)), sp = U.rand(16, 26) * (0.7 + 0.5 * v);
          const cc = i % 3 ? col : col2;
          fireworks.spawn(c.x, c.y, c.z, Math.sin(b) * Math.cos(a) * sp, Math.cos(b) * sp, Math.sin(b) * Math.sin(a) * sp, U.rand(1.1, 1.8), U.rand(3, 4.5), cc[0], cc[1], cc[2], 9, 1.3);
        }
      }
      function addScore(n) { score += Math.round(n); if (score > hi) hi = score; }
      function floatText(str, x, y) { floaters.push({ str, x, y, age: 0 }); if (floaters.length > 14) floaters.shift(); }
      const PV = { v: null };
      function screenOf(x, y, z) {
        if (!PV.v) PV.v = new T.Vector3();
        const v = PV.v.set(x, y, z).project(camera);
        if (v.z > 1 || Math.abs(v.x) > 1.2 || Math.abs(v.y) > 1.2) return [W / 2, H * 0.78];
        return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H];
      }
      function updateCoins() {
        let dirty = false;
        const cp = camera.position;
        coins.forEach((c, i) => {
          if (c.hidden) {
            if (clock > c.back) { c.hidden = 0; coinHide[i] = 0; dirty = true; }
            return;
          }
          const dx = c.x - cp.x, dy = c.y - cp.y, dz = c.z - cp.z;
          if (dx * dx + dy * dy + dz * dz < 42) {
            c.hidden = 1; c.back = clock + 30; coinHide[i] = 1; dirty = true;
            coinCount++; addScore(100);
            const [sx, sy] = screenOf(c.x, c.y, c.z);
            floatText('+100', sx, sy);
            for (let k = 0; k < 8; k++) sparkles.spawn(c.x, c.y, c.z, U.rand(-6, 6), U.rand(-2, 8), U.rand(-6, 6), 0.45, 1.8, 1, U.rand(0.8, 1), 0.4, 0, 3);
          }
        });
        if (dirty) coinMesh.geometry.attributes.aHide.needsUpdate = true;
      }

      // --------------------------------------------------------------- 2D
      const popCache = {};
      function makePop(word) {
        if (popCache[word + H]) return popCache[word + H];
        const p = Math.max(4, Math.round(H / 95));
        const w = textW(word, p) + p * 6, h = 7 * p + p * 6;
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d');
        const x0 = p * 2, y0 = p * 2;
        // outline + drop shadow, then banded gold letters
        for (let dy = -1; dy <= 2; dy++) for (let dx = -1; dx <= 2; dx++) pxText(g, word, x0 + dx * p, y0 + dy * p, p, dx === 2 || dy === 2 ? '#2a1450' : '#1b1035');
        const bands = ['#fffbd0', '#fff07a', '#ffd23a', '#ffd23a', '#ffa82a', '#ff7a1a', '#ff5a1a'];
        for (let r = 0; r < 7; r++) {
          g.save(); g.beginPath(); g.rect(0, y0 + r * p, w, p); g.clip();
          pxText(g, word, x0, y0, p, bands[r]);
          g.restore();
        }
        popCache[word + H] = c;
        return c;
      }
      function drawHUD(ctx, dt) {
        const p = Math.max(2, Math.round(H / 210)), m = p * 5;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        pxShadow(ctx, 'SCORE', m, m, p, '#ffffff');
        pxShadow(ctx, String(score).padStart(7, '0'), m + textW('SCORE ', p), m, p, '#fff07a');
        pxShadow(ctx, '$', m, m + 10 * p, p, '#ffd23a');
        pxShadow(ctx, 'x' + String(coinCount).padStart(3, '0'), m + 7 * p, m + 10 * p, p, '#ffffff');
        if (combo >= 4) {
          const cc = RAINBOW[Math.floor(clock * 10) % RAINBOW.length];
          pxShadow(ctx, 'COMBO x' + combo, m, m + 20 * p, p, `rgb(${cc[0] * 255 | 0},${cc[1] * 255 | 0},${cc[2] * 255 | 0})`);
        }
        const stg = 'STAGE ' + String(stage).padStart(2, '0');
        pxShadow(ctx, stg, Math.round(W / 2 - textW(stg, p) / 2), m, p, '#ffffff');
        // hearts beat with the kick
        const hp = p + Math.round(heartBeat * p * 0.8);
        for (let i = 0; i < 3; i++) {
          const x = W - m - (3 - i) * 7 * p - (hp - p) * 3, y = m - (hp - p) * 3;
          pxShadow(ctx, 'h', x, y, hp, '#ff3b5c');
        }
        const hs = 'HI ' + String(hi).padStart(7, '0');
        pxShadow(ctx, hs, W - m - textW(hs, p), m + 10 * p, p, '#bfe9ff');
        // "+100" floaters
        const sp = Math.max(2, Math.round(H / 280));
        for (let i = floaters.length - 1; i >= 0; i--) {
          const f = floaters[i];
          f.age += dt;
          if (f.age > 0.9) { floaters.splice(i, 1); continue; }
          if (f.age > 0.6 && Math.floor(f.age * 20) % 2) continue;
          pxShadow(ctx, f.str, Math.round(f.x - textW(f.str, sp) / 2), Math.round(f.y - f.age * H * 0.08), sp, '#ffffff');
        }
        ctx.restore();
      }

      // ------------------------------------------------------------ interface
      return {
        resize(w, h) {
          W = w; H = h;
          if (!built) build();
          if (failed) return;
          RH = Math.round(U.clamp(H / 2.5, 180, 432)); RW = Math.max(2, Math.round(RH * W / H));
          camera.aspect = W / H; camera.updateProjectionMatrix();
          ringGroup.position.z = W / H < 1.4 ? -9 : -7;
          sparkles.mat.uniforms.uPx.value = fireworks.mat.uniforms.uPx.value = RH / 720;
          pops.clear();
          for (const k in popCache) delete popCache[k];
        },
        enter() {},
        hit(ev, st) {
          if (failed) return;
          const col = wave.hit(ev, st);
          fx.hit(ev);
          const v = ev.vel, pi = F.padIdx(ev.pad);
          combo = clock - lastHit < 1.2 ? combo + 1 : 1; lastHit = clock;
          addScore(10 * v * (1 + Math.min(combo, 100) / 10));
          if (combo === 25 || combo === 50 || (combo >= 100 && combo % 100 === 0)) pops.spawn(makePop('COMBO x' + combo + '!'), clock, W, H, { pixel: true });
          switch (ev.group) {
            case 'kick': halos.add(0.7 * v, col); flight.shake = Math.max(flight.shake, 0.6 + 0.8 * v); heartBeat = 1; break;
            case 'snare': case 'tom': blockCoins(pi, v); break;
            case 'cymbal':
              halos.add(1, col);
              fireworkBurst(v); if (Math.random() < 0.5) fireworkBurst(v * 0.8);
              chestGems(pi, v);
              flash = Math.max(flash, 0.12 + 0.18 * v);
              pops.spawn(makePop(U.pick(WORDS)), clock, W, H, { pixel: true });
              break;
          }
        },
        choke(ev) { if (ev && (ev.group === 'cymbal' || ev.group === 'ride')) wave.choke(); },
        update(dt, st) {
          if (failed) return;
          clock += dt;
          const t = clock;
          fx.update(dt, t, st, 4.5);
          flash *= Math.exp(-dt * 10); heartBeat *= Math.exp(-dt * 8);
          const u0 = flight.u;
          flight.update(dt, st, wave.kick, W, H);
          const u1 = flight.u;
          if (u1 < u0 - 0.5) { stage++; pops.spawn(makePop('STAGE ' + String(stage).padStart(2, '0')), clock, W, H, { pixel: true, life: 2 }); }
          const du = (u1 - u0 + 1) % 1;
          if (du < 0.05) for (const h of hoops) {
            const d = (h.u - u0 + 1) % 1;
            if (d > 0 && d <= du) {
              addScore(1000); halos.add(1);
              pops.spawn(makePop('CHECKPOINT!'), clock, W, H, { pixel: true });
              floatText('+1000', W / 2, H * 0.3);
            }
          }
          if (combo && t - lastHit > 1.8) combo = 0;
          wave.update(dt, t);
          updateRing(t, dt, st);
          updateCoins();
          sparkles.update(dt); fireworks.update(dt);
          if (hi > hiSaved && Math.floor(t) % 5 === 0) { hiSaved = hi; try { localStorage.setItem(HI_KEY, String(hi)); } catch (e) { /* ignore */ } }
        },
        draw(ctx, st) {
          if (failed) { F.drawFail(ctx, W, H, 'Pixel Quest', failed, '#2a5ad0', '#ffffff'); return; }
          const c = F.renderTo(R, scene, camera, RW, RH, T.NoToneMapping);
          ctx.globalCompositeOperation = 'source-over';
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(c, 0, 0, W, H);
          ctx.imageSmoothingEnabled = true;
          if (flash > 0.01) { ctx.fillStyle = `rgba(255,255,255,${flash})`; ctx.fillRect(0, 0, W, H); }
          drawHUD(ctx, st.dt);
          pops.draw(ctx, st.dt, H);
        },
      };
    },
  });
})(window.DV);
