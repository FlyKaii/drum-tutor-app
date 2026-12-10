// 15. Rock Fest '95: a 90s open-air rock festival at night, filmed on a camcorder. The camera flies
//   an endless loop over the crowds, through lighting-truss gates and over the stage roofs. A chrome
//   ring of VU meters around a pumping speaker cone floats in the middle and plays along.
//   The festival plays along too: every person in the crowd, every stage beam, PA speaker, pyro
//   jet, searchlight, string light and Ferris-wheel bulb listens to a random drum.
(function (DV) {
  const U = DV.util, F = DV.fly;

  // Gentle field with a bowl of hills around the edge.
  function ground(x, z) {
    const r = Math.hypot(x, z);
    return 0.8 * Math.sin(x * 0.013 + 1) * Math.cos(z * 0.011) + 0.5 * Math.sin((x + z) * 0.02) + 45 * F.smooth(560, 1000, r);
  }

  const STAGES = [
    { x: 0, z: -290, ry: 0, w: 92, d: 34, h: 32, depth: 230, crowd: 2600 },
    { x: 340, z: 120, ry: -Math.PI / 2, w: 64, d: 26, h: 26, depth: 140, crowd: 1100 },
    { x: -340, z: 160, ry: Math.PI / 2, w: 64, d: 26, h: 26, depth: 140, crowd: 1100 },
  ];
  const PATH = [
    [-120, 22, 90], [-20, 13, 50], [-10, 10, -70], [10, 15, -185], [30, 48, -270], [150, 42, -300], [265, 24, -170],
    [245, 12, 30], [205, 13, 185], [70, 26, 285], [-60, 20, 245], [-175, 12, 185], [-285, 22, 160], [-350, 44, 110],
    [-300, 32, -10], [-210, 26, 40],
  ];
  const FERRIS = { x: 160, z: 350, y: 38, r: 32 };

  // Which drums each kind of prop may listen to (picked at random per prop).
  const POOLS = {
    crowd: ['kick', 'kick', 'kick', 'snare', 'snare', 'tom1', 'tom2', 'tom3', 'crash1', 'crash2', 'ride'],
    lighter: ['hihat', 'hihat', 'ride', 'crash1', 'crash2', 'aux'],
    beam: ['snare', 'hihat', 'tom1', 'tom2', 'tom3', 'ride', 'aux', 'crash1', 'crash2', 'hhpedal'],
    cone: ['kick', 'kick', 'tom3', 'tom2', 'tom1', 'snare'],
    pyro: ['crash1', 'crash2', 'crash1', 'kick', 'tom3', 'tom2'],
    search: ['tom1', 'tom2', 'tom3', 'crash1', 'crash2', 'ride'],
    bulb: ['hihat', 'hhpedal', 'ride', 'aux', 'snare'],
    wheel: ['ride', 'hihat', 'aux', 'ride'],
  };
  const WORDS = ['ROCK ON!', 'LOUDER!', 'ENCORE!', 'YEAH!!', 'MOSH PIT!', 'TURN IT UP!', 'ALL RIGHT!', 'FEEDBACK!', 'NO SLEEP!', 'RADICAL!', 'HEADBANG!', 'WOOO!'];
  const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

  DV.registerScene({
    id: 'rockfest',
    name: 'Rock Fest ’95',
    desc: 'Fly over a 90s rock festival at night: the crowd, lights, pyro and fireworks all play along',
    create() {
      let W = 1, H = 1, RW = 2, RH = 2, failed = '', built = false;
      let T, R, scene, camera, curve, flight, wave, fx, env;
      let ring, tube, tubeMat, cone, dustCap, glowSpr, halos, vu, vuCol;
      const NB = 56, SEG = 8;
      let beamMat, sparks, fireworks, stageLights = [], ledMats = [], wheel, wheelSpeed = 0.12;
      const pyroSpots = []; // { p: Vector3, pad }
      const pops = F.Pops();
      let clock = 0, glitch = 0, lastCol = [1, 0.5, 0.2];
      let vhsLines = null, vignette = null, noiseCan = null;
      const date = (() => { const m = U.randInt(5, 8); return { m, d: U.randInt(1, 28), h: U.randInt(8, 11), mi: U.randInt(0, 59) }; })();

      // ------------------------------------------------------------- build
      function build() {
        built = true;
        if (!window.THREE) { failed = 'Three.js failed to load'; return; }
        T = window.THREE;
        R = F.renderer(T);
        if (!R) { failed = F.rendererError(); return; }
        scene = new T.Scene();
        scene.fog = new T.FogExp2(0x150c26, 0.0011);
        camera = new T.PerspectiveCamera(55, 16 / 9, 0.1, 4000);
        scene.add(camera);
        fx = F.PadFX(T);
        wave = F.Wave();
        curve = F.loop(T, PATH);
        flight = F.Flight(T, camera, curve, { loopSecs: 95, floor: (x, z) => ground(x, z) + 7, drop: 3, bankMax: 0.2, bankK: 1.6 });

        buildEnv();
        buildSky();
        buildGround();
        buildCity();
        beamMat = beamMaterial();
        const beams = [];
        const cones = [], cabinets = [], pyros = [], people = [], bulbs = [];
        STAGES.forEach((s, i) => buildStage(s, i, beams, cones, cabinets, pyros));
        buildDelayTowers(beams, cones, cabinets);
        buildGates(beams);
        buildSearchlights(beams);
        buildCrowd(people);
        buildTents(bulbs);
        buildFerris();
        buildTrees();
        makeBeams(beams);
        makeCones(cones);
        makeCabinets(cabinets);
        makePyro(pyros);
        makeBulbs(bulbs);
        sparks = F.Particles(T, 1400, { grow: 0.3 });
        fireworks = F.Particles(T, 2400, {});
        scene.add(sparks.points, fireworks.points);
        buildRing();

        scene.add(new T.HemisphereLight(0x6a5ab8, 0x2a1830, 1.0));
        const moon = new T.DirectionalLight(0x8fa0ff, 0.45);
        moon.position.set(-300, 400, 200);
        scene.add(moon);
        DV._rockU = (x) => { flight.u = x; }; // test hook: jump along the flight path
      }

      function buildEnv() {
        // What the chrome reflects: a dark arena with coloured light strips.
        const es = new T.Scene();
        es.add(new T.Mesh(new T.SphereGeometry(50, 32, 16), new T.MeshBasicMaterial({ color: 0x0a0814, side: T.BackSide })));
        const cols = [0xff3d6e, 0xffb13d, 0x3dc8ff, 0xffffff, 0xb04dff, 0xff6a1a];
        for (let i = 0; i < 10; i++) {
          const m = new T.Mesh(new T.PlaneGeometry(i % 3 ? 4 : 18, i % 3 ? 18 : 3), new T.MeshBasicMaterial({ color: cols[i % cols.length], side: T.DoubleSide }));
          const a = i * 0.63;
          m.position.set(Math.cos(a) * 40, (i % 4) * 8 - 6, Math.sin(a) * 40); m.lookAt(0, 0, 0); es.add(m);
        }
        const pm = new T.PMREMGenerator(R);
        env = pm.fromScene(es, 0.02).texture;
        pm.dispose();
      }

      function buildSky() {
        const sky = new T.Mesh(new T.SphereGeometry(3000, 32, 16), new T.ShaderMaterial({
          side: T.BackSide, depthWrite: false, fog: false,
          vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
          fragmentShader: `varying vec3 vD;
            void main(){ float h = vD.y;
              vec3 c = mix(vec3(0.17, 0.08, 0.26), vec3(0.02, 0.025, 0.07), smoothstep(0.0, 0.55, h));
              c += vec3(1.0, 0.42, 0.18) * 0.22 * exp(-max(h, 0.0) * 18.0);
              c = mix(c, vec3(0.05, 0.03, 0.07), smoothstep(0.0, -0.2, h));
              gl_FragColor = vec4(c, 1.0);
              #include <colorspace_fragment>
            }`,
        }));
        scene.add(sky);
        // stars
        const n = 1600, pos = new Float32Array(n * 3), ph = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          const a = Math.random() * U.TAU, y = U.rand(0.08, 1), r = Math.sqrt(1 - y * y);
          pos[i * 3] = Math.cos(a) * r * 2600; pos[i * 3 + 1] = y * 2600; pos[i * 3 + 2] = Math.sin(a) * r * 2600; ph[i] = Math.random() * 10;
        }
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aPh', new T.BufferAttribute(ph, 1));
        const stars = new T.Points(g, new T.ShaderMaterial({
          transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending, uniforms: fx.uniforms,
          vertexShader: `attribute float aPh; uniform float uT; varying float vA;
            void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vA = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uT * (0.5 + fract(aPh)) + aPh * 7.0), 3.0);
              gl_PointSize = 1.2 + fract(aPh * 3.7) * 1.6; gl_Position = projectionMatrix * mv; }`,
          fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA; gl_FragColor = vec4(vec3(0.85, 0.9, 1.0) * a, a); }',
        }));
        stars.frustumCulled = false;
        scene.add(stars);
        // moon
        const moonTex = F.canvasTex(T, 256, 256, (c, w) => {
          const g2 = c.createRadialGradient(128, 128, 0, 128, 128, 128);
          g2.addColorStop(0, 'rgba(255,250,230,1)'); g2.addColorStop(0.27, 'rgba(255,248,225,1)'); g2.addColorStop(0.3, 'rgba(255,240,210,0.35)'); g2.addColorStop(1, 'rgba(255,230,200,0)');
          c.fillStyle = g2; c.fillRect(0, 0, w, w);
          c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(180,170,160,0.35)';
          [[110, 112, 12], [146, 136, 9], [122, 150, 7], [140, 104, 6]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, U.TAU); c.fill(); });
        });
        const moon = new T.Sprite(new T.SpriteMaterial({ map: moonTex, fog: false, depthWrite: false, transparent: true }));
        moon.position.set(-900, 900, -1700); moon.scale.set(420, 420, 1);
        scene.add(moon);
      }

      function buildGround() {
        const N = 180, S = 2600;
        const geo = new T.PlaneGeometry(S, S, N, N);
        geo.rotateX(-Math.PI / 2);
        const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
        const grass = new T.Color(0x1d3016), mud = new T.Color(0x2e2419), hill = new T.Color(0x0f1a10), c = new T.Color();
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), z = pos.getZ(i);
          pos.setY(i, ground(x, z));
          let trample = 0;
          for (const s of STAGES) {
            const dx = x - s.x, dz = z - s.z, ca = Math.cos(s.ry), sa = Math.sin(s.ry);
            const lx = dx * ca - dz * sa, lz = dx * sa + dz * ca; // world → stage local
            if (lz > -10 && lz < s.depth + 20) trample = Math.max(trample, F.smooth(s.w / 2 + lz * 0.45 + 25, s.w / 2 + lz * 0.45, Math.abs(lx)) * F.smooth(s.depth + 20, s.depth - 30, lz));
          }
          const n = 0.5 + 0.5 * Math.sin(x * 0.09 + z * 0.07) * Math.cos(z * 0.05 - x * 0.03);
          c.copy(grass).multiplyScalar(0.8 + 0.4 * n).lerp(mud, trample * 0.85).lerp(hill, F.smooth(560, 900, Math.hypot(x, z)));
          col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
        }
        geo.setAttribute('color', new T.BufferAttribute(col, 3));
        geo.computeVertexNormals();
        scene.add(new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true })));
      }

      function buildCity() {
        const winTex = F.canvasTex(T, 64, 128, (g, w, h) => {
          g.fillStyle = '#05050a'; g.fillRect(0, 0, w, h);
          for (let y = 4; y < h - 4; y += 8) for (let x = 4; x < w - 4; x += 8) {
            if (Math.random() < 0.42) { g.fillStyle = U.pick(['#ffd27a', '#ffe9b0', '#9fd0ff', '#ffb35c']); g.globalAlpha = U.rand(0.5, 1); g.fillRect(x, y, 4, 5); }
          }
          g.globalAlpha = 1;
        });
        winTex.wrapS = winTex.wrapT = T.RepeatWrapping;
        const n = 240;
        const geo = new T.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
        const city = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ map: winTex, fog: false, color: 0xbbbbbb }), n);
        const m = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3(), e = new T.Euler();
        for (let i = 0; i < n; i++) {
          const a = (i / n) * U.TAU + U.rand(-0.01, 0.01), r = U.rand(1500, 1750);
          const hgt = U.rand(30, 160) * (Math.abs(Math.sin(a * 1.5)) * 0.8 + 0.4);
          e.set(0, -a, 0); q.setFromEuler(e);
          m.compose(p.set(Math.cos(a) * r, ground(Math.cos(a) * 900, Math.sin(a) * 900) - 4, Math.sin(a) * r), q, s.set(U.rand(25, 70), hgt, U.rand(25, 60)));
          city.setMatrixAt(i, m);
        }
        city.frustumCulled = false;
        scene.add(city);
      }

      // ------------------------------------------------------------ helpers
      const trussTex = () => {
        const t = F.canvasTex(T, 64, 64, (g, w, h) => {
          g.clearRect(0, 0, w, h);
          g.strokeStyle = '#ffffff'; g.lineCap = 'round';
          g.lineWidth = 7; g.strokeRect(3.5, 3.5, w - 7, h - 7);
          g.lineWidth = 4; g.beginPath(); g.moveTo(5, 5); g.lineTo(w - 5, h - 5); g.moveTo(w - 5, 5); g.lineTo(5, h - 5); g.stroke();
        });
        t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
        return t;
      };
      let _truss = null;
      function trussMat() {
        if (!_truss) _truss = new T.MeshStandardMaterial({ color: 0xb8bec8, metalness: 0.85, roughness: 0.35, alphaMap: trussTex(), alphaTest: 0.4, side: T.DoubleSide, envMap: env, envMapIntensity: 0.9 });
        return _truss;
      }
      // A truss box whose lattice cells stay square however long it is.
      function trussBox(w, h, d) {
        const g = new T.BoxGeometry(w, h, d);
        const uv = g.attributes.uv, cell = 2.2;
        const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
        for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
          const i = f * 4 + k;
          uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(dims[f][0] / cell)), uv.getY(i) * Math.max(1, Math.round(dims[f][1] / cell)));
        }
        return new T.Mesh(g, trussMat());
      }
      const M4 = (x, y, z, ry = 0, rx = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(1, 1, 1));
      const stageM = (s) => M4(s.x, 0, s.z, s.ry);

      // --------------------------------------------------------- light beams
      // One instanced mesh for every light beam in the world (stage pars, truss gates, searchlights).
      function beamMaterial() {
        return new T.ShaderMaterial({
          transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: fx.uniforms,
          vertexShader: F.GLSL_PAD + `
            attribute float aPad, aSeed, aSweep, aSpeed, aBase; attribute vec2 aDim;
            varying vec3 vCol, vN, vV; varying float vA, vU, vFog;
            mat3 rotX(float a){ float c = cos(a), s = sin(a); return mat3(1.0,0.0,0.0, 0.0,c,s, 0.0,-s,c); }
            mat3 rotZ(float a){ float c = cos(a), s = sin(a); return mat3(c,s,0.0, -s,c,0.0, 0.0,0.0,1.0); }
            void main(){
              float e = min(1.4, padE(aPad) + burstOn(aSeed) * 0.9);
              float t = uT * aSpeed + aSeed * 6.2831;
              mat3 Rm = rotZ(aSweep * sin(t) + e * 0.2 * sin(aSeed * 17.0)) * rotX(aSweep * 0.7 * sin(t * 0.73 + 1.3));
              vec3 p = Rm * (position * vec3(aDim.x, aDim.y, aDim.x));
              mat4 m = modelMatrix * instanceMatrix;
              vec4 wp = m * vec4(p, 1.0);
              vN = normalize(mat3(m) * (Rm * normal)); vV = normalize(cameraPosition - wp.xyz);
              vU = uv.y;
              vA = aBase + (1.0 - aBase) * smoothstep(0.0, 1.0, e);
              vCol = mix(vec3(1.0, 0.95, 0.85), padC(aPad), 0.75 * smoothstep(0.0, 0.5, e) + 0.25);
              vFog = exp(-length(cameraPosition - wp.xyz) * 0.0016);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }`,
          fragmentShader: `varying vec3 vCol, vN, vV; varying float vA, vU, vFog;
            void main(){
              float edge = pow(abs(dot(normalize(vN), normalize(vV))), 2.2);
              float a = vA * edge * pow(vU, 1.3) * vFog * 0.55;
              gl_FragColor = vec4(vCol, a);
            }`,
        });
      }
      // b: { m: Matrix4 (apex position, -y = beam direction), pad, len, rad, sweep, speed, base }
      function makeBeams(list) {
        const geo = new T.CylinderGeometry(0.02, 1, 1, 20, 1, true);
        geo.translate(0, -0.5, 0);
        const n = list.length, a = { aPad: new Float32Array(n), aSeed: new Float32Array(n), aSweep: new Float32Array(n), aSpeed: new Float32Array(n), aBase: new Float32Array(n), aDim: new Float32Array(n * 2) };
        list.forEach((b, i) => {
          a.aPad[i] = b.pad; a.aSeed[i] = Math.random() * 100; a.aSweep[i] = b.sweep; a.aSpeed[i] = b.speed; a.aBase[i] = b.base;
          a.aDim[i * 2] = b.rad; a.aDim[i * 2 + 1] = b.len;
        });
        F.instAttrs(T, geo, n, a);
        const mesh = new T.InstancedMesh(geo, beamMat, n);
        list.forEach((b, i) => mesh.setMatrixAt(i, b.m));
        mesh.frustumCulled = false; mesh.renderOrder = 5;
        scene.add(mesh);
        // little lamp glows at the source of each beam
        const pos = new Float32Array(n * 3), v = new T.Vector3();
        list.forEach((b, i) => { v.setFromMatrixPosition(b.m); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z; });
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(pos, 3));
        g.setAttribute('aPad', new T.BufferAttribute(a.aPad, 1)); g.setAttribute('aSeed', new T.BufferAttribute(a.aSeed, 1)); g.setAttribute('aBase', new T.BufferAttribute(a.aBase, 1));
        const lamps = new T.Points(g, lampMaterial(3.2));
        lamps.frustumCulled = false;
        scene.add(lamps);
      }
      // Glowing point lights (lamp heads, bulbs, lighters…) with the same per-pad behaviour.
      function lampMaterial(size, warm) {
        return new T.ShaderMaterial({
          transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: fx.uniforms,
          vertexShader: F.GLSL_PAD + `attribute float aPad, aSeed, aBase; varying vec3 vC; varying float vA;
            void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0);
              float e = min(1.4, padE(aPad) + burstOn(aSeed) * 0.9);
              vA = aBase + (1.0 - aBase) * e;
              vC = mix(${warm ? 'vec3(1.0, 0.78, 0.45)' : 'vec3(1.0, 0.95, 0.85)'}, padC(aPad), smoothstep(0.0, 0.6, e));
              gl_PointSize = ${size.toFixed(1)} * (0.6 + vA) * (300.0 / max(1.0, -mv.z)); gl_Position = projectionMatrix * mv; }`,
          fragmentShader: `varying vec3 vC; varying float vA;
            void main(){ float d = length(gl_PointCoord - 0.5); float a = (smoothstep(0.5, 0.0, d) * 0.5 + smoothstep(0.15, 0.0, d)) * vA;
              if (a < 0.01) discard; gl_FragColor = vec4(vC * a, a); }`,
        });
      }

      // --------------------------------------------------------------- stages
      function buildStage(s, si, beams, cones, cabinets, pyros) {
        const g = new T.Group();
        g.position.set(s.x, 0, s.z); g.rotation.y = s.ry;
        scene.add(g);
        const deck = new T.Mesh(new T.BoxGeometry(s.w, 4, s.d), new T.MeshLambertMaterial({ color: 0x1a181c }));
        deck.position.set(0, 2, -s.d / 2); g.add(deck);
        const skirt = new T.Mesh(new T.PlaneGeometry(s.w, 4), new T.MeshLambertMaterial({ color: 0x0b0a0d }));
        skirt.position.set(0, 2, 0.02); g.add(skirt);
        // truss roof
        const hw = s.w / 2 + 1.5;
        for (const x of [-hw, hw]) for (const z of [0, -s.d]) { const p = trussBox(2.2, s.h, 2.2); p.position.set(x, s.h / 2, z); g.add(p); }
        for (const z of [0, -s.d / 2, -s.d]) { const b = trussBox(s.w + 5.4, 2.2, 2.2); b.position.set(0, s.h, z); g.add(b); }
        for (const x of [-hw, 0, hw]) { const b = trussBox(2.2, 2.2, s.d); b.position.set(x, s.h, -s.d / 2); g.add(b); }
        const roof = new T.Mesh(new T.BoxGeometry(s.w + 6, 0.4, s.d + 4), new T.MeshLambertMaterial({ color: 0x0d0c10 }));
        roof.position.set(0, s.h + 1.8, -s.d / 2); g.add(roof);
        // LED wall
        const led = ledMaterial(si);
        const wall = new T.Mesh(new T.PlaneGeometry(s.w * 0.72, s.h * 0.55), led);
        wall.position.set(0, 4 + s.h * 0.32, -s.d + 1.5); g.add(wall);
        ledMats.push(led);
        // band silhouettes, lit from behind by the wall
        const bandTex = bandTexture();
        const band = new T.Mesh(new T.PlaneGeometry(s.w * 0.62, s.w * 0.62 * 0.28), new T.MeshBasicMaterial({ map: bandTex, transparent: true, alphaTest: 0.5, color: 0x000000 }));
        band.position.set(0, 4 + s.w * 0.62 * 0.14 - 0.4, -s.d * 0.45); band.userData.bob = true; g.add(band);
        stageLights.push({ band, base: band.position.y });
        // PA line arrays hanging from the roof
        const sm = stageM(s);
        for (const side of [-1, 1]) {
          for (let k = 0; k < 7; k++) {
            const y = s.h - 3 - k * 1.7, tilt = k * 0.05;
            cabinets.push({ m: sm.clone().multiply(M4(side * (s.w / 2 + 7), y, 0.5, 0, tilt)), sx: 5, sy: 1.5, sz: 3, front: 'array' });
          }
          // sub stacks on the ground
          for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) {
            const x = side * (s.w / 2 + 7 + j * 4.2), y = 1.6 + k * 3.2;
            cabinets.push({ m: sm.clone().multiply(M4(x, y, 3)), sx: 4, sy: 3.1, sz: 3, front: 'sub' });
            for (const cy of [-0.7, 0.7]) cones.push({ m: sm.clone().multiply(M4(x, y + cy * 0.95, 4.55)), pad: F.pickPad(POOLS.cone), size: 1.35 });
          }
        }
        // par cans along the front truss, beams pointing at the crowd
        const NP = Math.round(s.w / 6);
        for (let k = 0; k < NP; k++) {
          const x = -s.w / 2 + 3 + (k / (NP - 1)) * (s.w - 6);
          beams.push({ m: sm.clone().multiply(M4(x, s.h - 1.6, 0.6, U.rand(-0.3, 0.3), -U.rand(0.6, 1.1))), pad: F.pickPad(POOLS.beam), len: U.rand(70, 120), rad: U.rand(5, 9), sweep: U.rand(0.15, 0.45), speed: U.rand(0.3, 0.9), base: 0.12 });
        }
        // back truss: beams up into the sky
        for (let k = 0; k < 6; k++) {
          const x = -s.w / 2 + 6 + (k / 5) * (s.w - 12);
          beams.push({ m: sm.clone().multiply(M4(x, s.h + 1, -s.d, 0, Math.PI + U.rand(-0.35, 0.35), U.rand(-0.3, 0.3))), pad: F.pickPad(POOLS.beam), len: 260, rad: 7, sweep: 0.35, speed: U.rand(0.2, 0.6), base: 0.1 });
        }
        // pyro jets along the front of the deck
        const NPY = s.w > 80 ? 8 : 6;
        for (let k = 0; k < NPY; k++) {
          const x = -s.w / 2 + 4 + (k / (NPY - 1)) * (s.w - 8);
          const m = sm.clone().multiply(M4(x, 4, 1.2));
          const pad = F.pickPad(POOLS.pyro);
          pyros.push({ m, pad, h: s.w > 80 ? 16 : 12 });
          pyroSpots.push({ p: new T.Vector3().setFromMatrixPosition(m), pad, h: s.w > 80 ? 16 : 12 });
        }
        // a coloured light washing over the crowd
        const L = new T.PointLight(0xff5533, 2, 260, 0);
        const lp = new T.Vector3(0, s.h * 0.7, 26).applyMatrix4(sm);
        L.position.copy(lp); scene.add(L);
        stageLights[stageLights.length - 1].light = L;
      }

      function ledMaterial(si) {
        const logo = F.canvasTex(T, 512, 160, (g, w, h) => {
          g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
          g.font = 'italic 900 92px Impact, "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.lineWidth = 10; g.strokeStyle = '#ff2a6d'; g.strokeText(si === 0 ? 'ROCK FEST' : si === 1 ? 'STAGE TWO' : 'GARAGE TENT', w / 2, h * 0.42);
          g.fillStyle = '#ffe14d'; g.fillText(si === 0 ? 'ROCK FEST' : si === 1 ? 'STAGE TWO' : 'GARAGE TENT', w / 2, h * 0.42);
          g.font = 'bold 34px "Courier New", monospace'; g.fillStyle = '#3dfcff'; g.fillText('★ 1995 ★ LIVE ★', w / 2, h * 0.84);
        });
        return new T.ShaderMaterial({
          uniforms: Object.assign({ uLogo: { value: logo }, uSi: { value: si } }, fx.uniforms),
          vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
          fragmentShader: `uniform float uPE[${F.NPAD}]; uniform vec3 uPC[${F.NPAD}]; uniform float uT, uBurst, uKick, uSi; uniform sampler2D uLogo; varying vec2 vUv;
            float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            void main(){
              vec2 uv = vUv;
              vec3 bars = vec3(0.0); float tot = 0.0;
              for (int i = 0; i < ${F.NPAD}; i++) {
                float fi = float(i);
                float x0 = fi / ${F.NPAD}.0, x1 = (fi + 1.0) / ${F.NPAD}.0;
                float e = uPE[i];
                tot += e;
                float lev = clamp(e * 0.9 + 0.04 + 0.03 * sin(uT * 3.0 + fi * 2.0), 0.0, 1.0);
                if (uv.x > x0 + 0.008 && uv.x < x1 - 0.008 && uv.y < lev) bars += uPC[i] * (0.6 + 0.6 * uv.y);
              }
              float act = clamp(tot * 0.7, 0.0, 1.0);
              vec3 logo = texture2D(uLogo, vec2(uv.x, 0.15 + uv.y * 0.7)).rgb * (0.65 + 0.35 * sin(uT * 2.0 + uSi));
              vec3 c = mix(logo, bars + logo * 0.25, act);
              float n = h(floor(uv * vec2(180.0, 90.0)) + floor(uT * 24.0));
              c = mix(c, vec3(n), uBurst * 0.45);
              c *= 0.85 + 0.15 * sin(uv.y * 400.0 - uT * 20.0);
              vec2 cell = fract(uv * vec2(180.0, 90.0)) - 0.5;
              c *= smoothstep(0.5, 0.25, length(cell)) * 1.25 + 0.15;
              c *= 1.0 + uKick * 0.6;
              gl_FragColor = vec4(c, 1.0);
              #include <colorspace_fragment>
            }`,
        });
      }

      function bandTexture() {
        return F.canvasTex(T, 1024, 288, (g, w, h) => {
          g.fillStyle = '#fff';
          const person = (x, s, pose) => {
            g.save(); g.translate(x, h); g.scale(s, s);
            g.beginPath(); g.arc(0, -232, 17, 0, U.TAU); g.fill(); // head
            g.beginPath(); g.ellipse(-9, -248, 26, 10, -0.4, 0, U.TAU); g.fill(); // long 90s hair
            g.fillRect(-12, -250, 26, 58);
            g.beginPath(); g.moveTo(-26, -212); g.lineTo(26, -212); g.lineTo(20, -120); g.lineTo(-20, -120); g.fill(); // torso
            g.lineWidth = 15; g.lineCap = 'round'; g.strokeStyle = '#fff';
            g.beginPath(); g.moveTo(-12, -124); g.lineTo(-30, -60); g.lineTo(-34, 0); g.moveTo(12, -124); g.lineTo(32, -62); g.lineTo(40, 0); g.stroke(); // legs apart
            if (pose === 'guitar') {
              g.save(); g.translate(0, -150); g.rotate(-0.45);
              g.beginPath(); g.ellipse(-8, 0, 36, 26, 0, 0, U.TAU); g.fill(); g.fillRect(20, -6, 110, 10); g.fillRect(124, -12, 20, 22); g.restore();
              g.lineWidth = 11; g.beginPath(); g.moveTo(-22, -205); g.lineTo(-30, -160); g.lineTo(0, -150); g.moveTo(22, -205); g.lineTo(50, -175); g.lineTo(80, -190); g.stroke();
            } else {
              g.lineWidth = 11; g.beginPath(); g.moveTo(-22, -205); g.lineTo(-40, -240); g.lineTo(-30, -290); g.moveTo(22, -205); g.lineTo(18, -165); g.lineTo(-2, -226); g.stroke(); // fist up, mic
              g.fillRect(-10, -240, 22, 6); g.fillRect(-4, -240, 4, 240); // mic stand
            }
            g.restore();
          };
          person(w * 0.2, 0.95, 'guitar'); person(w * 0.5, 1, 'sing'); person(w * 0.8, 0.95, 'guitar');
          // drum riser + kit behind
          g.fillRect(w * 0.36, h - 70, w * 0.28, 70);
          g.beginPath(); g.arc(w * 0.44, h - 92, 34, 0, U.TAU); g.arc(w * 0.56, h - 96, 30, 0, U.TAU); g.fill();
          g.fillRect(w * 0.47, h - 160, 60, 70); g.beginPath(); g.arc(w * 0.5, h - 175, 15, 0, U.TAU); g.fill();
          g.fillRect(w * 0.38, h - 190, 70, 5); g.fillRect(w * 0.58, h - 200, 70, 5);
        });
      }

      function buildDelayTowers(beams, cones, cabinets) {
        for (const x of [-55, 55]) {
          const z = -140, gy = ground(x, z);
          const t = trussBox(3, 18, 3); t.position.set(x, gy + 9, z); scene.add(t);
          for (let k = 0; k < 2; k++) {
            const m = M4(x, gy + 19.6 + k * 3.2, z);
            cabinets.push({ m, sx: 4, sy: 3.1, sz: 3, front: 'sub' });
            for (const cy of [-0.7, 0.7]) cones.push({ m: M4(x, gy + 19.6 + k * 3.2 + cy * 0.95, z + 1.55), pad: F.pickPad(POOLS.cone), size: 1.35 });
          }
          for (let k = 0; k < 4; k++) beams.push({ m: M4(x, gy + 23.5, z, U.rand(-0.6, 0.6), Math.PI - U.rand(0.3, 0.9)), pad: F.pickPad(POOLS.beam), len: 90, rad: 6, sweep: 0.4, speed: U.rand(0.4, 1), base: 0.1 });
        }
      }

      // Truss gates spanning the flight path wherever it flies low: you fly right through the lights.
      function buildGates(beams) {
        const p = new T.Vector3(), tg = new T.Vector3();
        const placed = [];
        const N = 600;
        for (let i = 0; i < N; i++) {
          const u = i / N;
          curve.getPointAt(u, p);
          if (p.y - ground(p.x, p.z) > 19) continue;
          if (placed.some((q) => q.distanceTo(p) < 95)) continue;
          if (placed.length >= 9) break;
          placed.push(p.clone());
          curve.getTangentAt(u, tg);
          const yaw = Math.atan2(tg.x, tg.z);
          const gy = ground(p.x, p.z), top = p.y + 8, half = 17;
          const gate = new T.Group(); gate.position.set(p.x, 0, p.z); gate.rotation.y = yaw; scene.add(gate);
          for (const sx of [-half, half]) { const leg = trussBox(2.2, top - gy, 2.2); leg.position.set(sx, gy + (top - gy) / 2, 0); gate.add(leg); }
          const beam = trussBox(half * 2 + 2.2, 2.2, 2.2); beam.position.set(0, top, 0); gate.add(beam);
          const gm = M4(p.x, 0, p.z, yaw);
          for (let k = 0; k < 7; k++) {
            const x = -half + 3 + (k / 6) * (half * 2 - 6);
            beams.push({ m: gm.clone().multiply(M4(x, top - 1.5, 0, 0, U.rand(-0.5, 0.5), U.rand(-0.4, 0.4))), pad: F.pickPad(POOLS.beam), len: top - gy + 6, rad: 3.2, sweep: 0.3, speed: U.rand(0.5, 1.4), base: 0.08 });
          }
        }
      }

      function buildSearchlights(beams) {
        const spots = [[-480, -420], [480, -420], [520, 320], [-520, 330], [0, -540], [210, -480], [-210, -480], [0, 520], [380, 520], [-380, 520]];
        const baseGeo = new T.CylinderGeometry(2.2, 2.8, 3, 16);
        const baseMat = new T.MeshStandardMaterial({ color: 0x333338, metalness: 0.7, roughness: 0.4, envMap: env });
        for (const [x, z] of spots) {
          const gy = ground(x, z);
          const b = new T.Mesh(baseGeo, baseMat); b.position.set(x, gy + 1.5, z); scene.add(b);
          const lean = Math.atan2(-x, -z);
          beams.push({ m: M4(x, gy + 3, z, lean, Math.PI - 0.32), pad: F.pickPad(POOLS.search), len: 900, rad: 30, sweep: 0.42, speed: U.rand(0.15, 0.35), base: 0.4 });
        }
      }

      // --------------------------------------------------------------- crowd
      function personGeometry() {
        const parts = [], arm = [];
        const box = (w, h, d, x, y, z, a) => { const g = new T.BoxGeometry(w, h, d); g.translate(x, y, z); parts.push(g); arm.push(a); };
        box(0.44, 0.85, 0.26, 0, 0.425, 0, 0); // legs
        box(0.54, 0.66, 0.3, 0, 1.18, 0, 0); // torso
        const head = new T.IcosahedronGeometry(0.15, 1); head.translate(0, 1.68, 0); parts.push(head); arm.push(0);
        box(0.14, 0.62, 0.14, 0.34, 1.2, 0, 1); box(0.14, 0.62, 0.14, -0.34, 1.2, 0, -1);
        const geo = F.merge(T, parts);
        const a = new Float32Array(geo.attributes.position.count);
        let o = 0;
        parts.forEach((g, i) => { const c = (g.index ? g.index.count : g.attributes.position.count); a.fill(arm[i], o, o + c); o += c; });
        geo.setAttribute('aArm', new T.BufferAttribute(a, 1));
        return geo;
      }
      // Shared with the lighter flames so they jump with their owners.
      const CROWD_MOTION = `
        float crowdE = min(1.3, padE(aPad) + burstOn(aSeed) * 0.9);
        float crowdPh = uT * (2.0 + hash1(aSeed) * 1.5) + aSeed * 6.2831;
        float crowdUp = hash1(aSeed + 5.0);
        float crowdJump = 0.05 * sin(crowdPh) + 0.12 * uMusic * max(0.0, sin(crowdPh * 2.0)) + crowdE * (0.45 + 0.4 * hash1(aSeed + 3.0));
      `;
      function buildCrowd(people) {
        const geo = personGeometry();
        const rnd = Math.random;
        const total = STAGES.reduce((s, x) => s + x.crowd, 0);
        const aPad = new Float32Array(total), aSeed = new Float32Array(total);
        const mesh = new T.InstancedMesh(geo, new T.MeshLambertMaterial(), total);
        const shirts = [0x111111, 0x161616, 0x1c1c22, 0x8a1d1d, 0x2b3f6b, 0x5a5a5a, 0xd8d8d8, 0x3d5a2a, 0x6b4a2a, 0x7a1f4a];
        const m = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(), p = new T.Vector3(), c = new T.Color(), e = new T.Euler();
        const lighters = [];
        let i = 0;
        for (const s of STAGES) {
          const sm = stageM(s);
          let made = 0, guard = 0;
          while (made < s.crowd && guard++ < s.crowd * 20) {
            const lz = 7 + rnd() * s.depth, spread = s.w / 2 + lz * 0.42;
            if (rnd() > 1 - 0.65 * (lz / s.depth)) continue; // denser near the stage
            const lx = (rnd() * 2 - 1) * spread;
            p.set(lx, 0, lz).applyMatrix4(sm);
            const x = p.x, z = p.z;
            const yaw = s.ry + Math.atan2(-lx, -lz) + U.rand(-0.4, 0.4) + Math.PI;
            e.set(0, yaw, 0); q.setFromEuler(e);
            const hgt = U.rand(0.88, 1.12);
            m.compose(p.set(x, ground(x, z), z), q, sc.set(hgt, hgt, hgt));
            mesh.setMatrixAt(i, m);
            mesh.setColorAt(i, c.setHex(U.pick(shirts)).multiplyScalar(U.rand(0.7, 1.1)));
            aPad[i] = F.pickPad(POOLS.crowd);
            aSeed[i] = Math.random() * 1000;
            // ~14% hold a lighter up in their right hand (same formula as the shader's crowdUp)
            const up = fract(Math.sin(aSeed[i] + 5.0) * 43758.5453123);
            if (up > 0.86) {
              const hand = new T.Vector3(0.7, 2.12, 0).applyMatrix4(m);
              lighters.push({ x: hand.x, y: hand.y, z: hand.z, pad: F.pickPad(POOLS.lighter), seed: aSeed[i], ownerPad: aPad[i] });
            }
            i++; made++;
          }
        }
        mesh.count = i;
        F.instAttrs(T, geo, total, { aPad, aSeed });
        mesh.material = F.patch(new T.MeshLambertMaterial({ color: 0xffffff }), {
          key: 'rock-crowd', uniforms: fx.uniforms,
          vertexHead: 'attribute float aPad, aSeed, aArm; varying vec3 vGlowC; varying float vGlow;\n',
          vertex: CROWD_MOTION + `
            if (abs(aArm) > 0.5) {
              float ang = crowdUp > 0.86 ? (aArm > 0.0 ? 2.5 + 0.15 * sin(uT * 0.8 + aSeed) : 0.25) : crowdUp > 0.7 ? 2.6 + 0.25 * sin(crowdPh * 2.0) : 0.2 + 0.1 * sin(crowdPh);
              ang = mix(ang, 2.85 + 0.25 * sin(crowdPh * 3.0), min(1.0, crowdE * 1.4));
              vec2 piv = vec2(0.34 * aArm, 1.5);
              vec2 qv = transformed.xy - piv; float a = aArm * ang, ca = cos(a), sa = sin(a);
              transformed.xy = piv + vec2(qv.x * ca - qv.y * sa, qv.x * sa + qv.y * ca);
            }
            transformed.y += crowdJump;
            vGlow = crowdE; vGlowC = padC(aPad);`,
          fragHead: 'varying vec3 vGlowC; varying float vGlow;\n',
          emissive: 'totalEmissiveRadiance += vGlowC * vGlow * 0.35 + vec3(0.02, 0.015, 0.03);',
        });
        mesh.frustumCulled = false;
        scene.add(mesh);

        // lighter flames
        const n = lighters.length, pos = new Float32Array(n * 3), lp = new Float32Array(n), ls = new Float32Array(n), op = new Float32Array(n);
        lighters.forEach((l, k) => { pos[k * 3] = l.x; pos[k * 3 + 1] = l.y; pos[k * 3 + 2] = l.z; lp[k] = l.pad; ls[k] = l.seed; op[k] = l.ownerPad; });
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aPad', new T.BufferAttribute(op, 1));
        g.setAttribute('aSeed', new T.BufferAttribute(ls, 1)); g.setAttribute('aLit', new T.BufferAttribute(lp, 1));
        const pts = new T.Points(g, new T.ShaderMaterial({
          transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: fx.uniforms,
          vertexShader: F.GLSL_PAD + `attribute float aPad, aSeed, aLit; varying float vA; varying vec3 vC;
            void main(){ ${CROWD_MOTION}
              vec3 p = position; p.y += crowdJump;
              vec4 mv = modelViewMatrix * vec4(p, 1.0);
              float e = padE(aLit) + burstOn(aSeed + 9.0);
              float fl = 0.75 + 0.25 * sin(uT * 23.0 + aSeed * 3.0) * sin(uT * 17.0 + aSeed);
              vA = fl * (0.7 + 0.8 * e + 0.4 * uMusic);
              vC = mix(vec3(1.0, 0.72, 0.3), padC(aLit), 0.6 * smoothstep(0.0, 0.8, e));
              gl_PointSize = 0.55 * (1.0 + e) * (300.0 / max(1.0, -mv.z)); gl_Position = projectionMatrix * mv; }`,
          fragmentShader: `varying float vA; varying vec3 vC;
            void main(){ vec2 c = gl_PointCoord - 0.5; c.y *= 0.6; float d = length(c);
              float a = (smoothstep(0.5, 0.0, d) * 0.6 + smoothstep(0.12, 0.0, d)) * vA; if (a < 0.01) discard;
              gl_FragColor = vec4(vC * a, a); }`,
        }));
        pts.frustumCulled = false;
        scene.add(pts);
      }
      function fract(x) { return x - Math.floor(x); }

      // ---------------------------------------------------------- speakers
      function makeCabinets(list) {
        const grille = F.canvasTex(T, 128, 128, (g, w, h) => {
          g.fillStyle = '#121214'; g.fillRect(0, 0, w, h);
          g.fillStyle = '#1d1d21'; for (let y = 0; y < h; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < w; x += 4) g.fillRect(x, y, 2, 2);
          g.strokeStyle = '#2a2a30'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
        });
        const geo = new T.BoxGeometry(1, 1, 1);
        const mesh = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ map: grille, roughness: 0.8, metalness: 0.1, color: 0xcccccc }), list.length);
        const s = new T.Matrix4();
        list.forEach((c, i) => mesh.setMatrixAt(i, c.m.clone().multiply(s.makeScale(c.sx, c.sy, c.sz))));
        mesh.frustumCulled = false;
        scene.add(mesh);
      }
      function coneGeometry() {
        // speaker cone profile (radius, depth): dust cap, cone, surround, frame
        const pts = [];
        const add = (r, y) => pts.push(new T.Vector2(r, y));
        for (let k = 0; k <= 6; k++) { const a = (k / 6) * Math.PI / 2; add(Math.sin(a) * 0.17, 0.02 + Math.cos(a) * 0.06); }
        add(0.2, -0.03); add(0.33, -0.1); add(0.46, -0.06); add(0.5, -0.02);
        for (let k = 0; k <= 5; k++) { const a = (k / 5) * Math.PI; add(0.52 + 0.04 - Math.cos(a) * 0.04, 0.0 + Math.sin(a) * 0.035); }
        add(0.6, 0); add(0.62, 0.01);
        const g = new T.LatheGeometry(pts, 32);
        g.rotateX(Math.PI / 2); // lathe axis y → z (faces +z)
        return g;
      }
      function makeCones(list) {
        const geo = coneGeometry();
        const n = list.length, aPad = new Float32Array(n), aSeed = new Float32Array(n);
        const mesh = new T.InstancedMesh(geo, new T.MeshStandardMaterial(), n);
        const sc = new T.Matrix4();
        list.forEach((c, i) => { mesh.setMatrixAt(i, c.m.clone().multiply(sc.makeScale(c.size, c.size, c.size))); aPad[i] = c.pad; aSeed[i] = Math.random() * 100; });
        F.instAttrs(T, geo, n, { aPad, aSeed });
        mesh.material = F.patch(new T.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55, metalness: 0.3, envMap: env, side: T.DoubleSide }), {
          key: 'rock-cone', uniforms: fx.uniforms,
          vertexHead: 'attribute float aPad, aSeed; varying vec3 vGlowC; varying float vGlow;\n',
          vertex: `float e = min(1.3, padE(aPad) + burstOn(aSeed) * 0.8);
            float r = length(position.xy);
            transformed.z += e * 0.16 * (1.0 - smoothstep(0.1, 0.56, r)) * (0.8 + 0.2 * sin(uT * 60.0));
            vGlow = e * smoothstep(0.5, 0.62, r); vGlowC = padC(aPad);`,
          fragHead: 'varying vec3 vGlowC; varying float vGlow;\n',
          emissive: 'totalEmissiveRadiance += vGlowC * vGlow * 1.6;',
        });
        mesh.frustumCulled = false;
        scene.add(mesh);
      }

      // ---------------------------------------------------------------- pyro
      function makePyro(list) {
        // two crossed planes per jet; the flame grows with its drum
        const a = new T.PlaneGeometry(1, 1); a.translate(0, 0.5, 0);
        const b = a.clone(); b.rotateY(Math.PI / 2);
        const geo = F.merge(T, [a, b]);
        const n = list.length, aPad = new Float32Array(n), aSeed = new Float32Array(n), aH = new Float32Array(n);
        list.forEach((p, i) => { aPad[i] = p.pad; aSeed[i] = Math.random() * 100; aH[i] = p.h; });
        F.instAttrs(T, geo, n, { aPad, aSeed, aH });
        const mesh = new T.InstancedMesh(geo, new T.ShaderMaterial({
          transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: fx.uniforms,
          vertexShader: F.GLSL_PAD + `attribute float aPad, aSeed, aH; varying vec2 vUv; varying float vE, vS;
            void main(){ float e = min(1.3, padE(aPad) * 1.1 + burstOn(aSeed) * 1.2);
              vE = e; vS = aSeed; vUv = uv;
              vec3 p = position; p.y *= aH * smoothstep(0.05, 0.6, e) + 0.001; p.xz *= 2.0 + 2.5 * e;
              gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(p, 1.0); }`,
          fragmentShader: `uniform float uT; varying vec2 vUv; varying float vE, vS;
            float n2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
            float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
              return mix(mix(n2(i), n2(i + vec2(1.0, 0.0)), f.x), mix(n2(i + vec2(0.0, 1.0)), n2(i + vec2(1.0, 1.0)), f.x), f.y); }
            void main(){
              if (vE < 0.03) discard;
              vec2 uv = vUv; float x = abs(uv.x - 0.5) * 2.0;
              float turb = vn(vec2(uv.x * 4.0 + vS, uv.y * 3.0 - uT * 6.0)) * 0.6 + vn(vec2(uv.x * 9.0, uv.y * 7.0 - uT * 11.0)) * 0.4;
              float width = (1.0 - uv.y * 0.75) * (0.55 + 0.45 * turb);
              float f = smoothstep(width, width * 0.35, x) * smoothstep(1.0, 0.55 + 0.3 * turb, uv.y);
              vec3 c = mix(vec3(1.0, 0.25, 0.02), vec3(1.0, 0.85, 0.35), smoothstep(0.2, 0.9, f));
              c = mix(c, vec3(1.0), smoothstep(0.85, 1.0, f) * (1.0 - uv.y));
              float a = f * min(1.0, vE * 1.4);
              gl_FragColor = vec4(c * 1.4, a);
            }`,
        }), n);
        list.forEach((p, i) => mesh.setMatrixAt(i, p.m));
        mesh.frustumCulled = false; mesh.renderOrder = 6;
        scene.add(mesh);
      }

      // -------------------------------------------------------- tents & bulbs
      function buildTents(bulbs) {
        const spots = [[70, 90], [110, 130], [60, 170], [130, 200], [-80, -10], [-120, 30], [-60, 40], [180, -60], [-200, -80], [-30, 140]];
        const stripe = F.canvasTex(T, 128, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f2efe6' : U.pick(['#c4242c', '#2160b8', '#e0a017', '#2c8a3e']); g.fillRect((i * w) / 8, 0, w / 8 + 1, h); } });
        const roofGeo = new T.ConeGeometry(1, 1, 4, 1, true); roofGeo.rotateY(Math.PI / 4); roofGeo.translate(0, 0.5, 0);
        const wallGeo = new T.BoxGeometry(1, 1, 1); wallGeo.translate(0, 0.5, 0);
        const roofMat = new T.MeshLambertMaterial({ map: stripe, side: T.DoubleSide });
        const wallMat = new T.MeshLambertMaterial({ color: 0xd9d2c0, emissive: 0x3a2a10 });
        const tops = [];
        for (const [x, z] of spots) {
          const gy = ground(x, z), s = U.rand(5, 8), yaw = U.rand(0, U.TAU);
          const wall = new T.Mesh(wallGeo, wallMat); wall.position.set(x, gy, z); wall.scale.set(s * 1.4, 2.6, s * 1.4); wall.rotation.y = yaw; scene.add(wall);
          const roof = new T.Mesh(roofGeo, roofMat); roof.position.set(x, gy + 2.6, z); roof.scale.set(s, 3.2, s); roof.rotation.y = yaw; scene.add(roof);
          tops.push(new T.Vector3(x, gy + 5.6, z));
        }
        // strings of bulbs between neighbouring tents (sagging)
        for (let i = 0; i < tops.length; i++) {
          const a = tops[i];
          const near = tops.map((b, j) => ({ b, j, d: a.distanceTo(b) })).filter((o) => o.j > i && o.d < 90).sort((x, y) => x.d - y.d).slice(0, 2);
          for (const { b } of near) {
            const pad = F.pickPad(POOLS.bulb), n = Math.round(a.distanceTo(b) / 2.4);
            for (let k = 0; k <= n; k++) {
              const t = k / n;
              bulbs.push({ x: U.lerp(a.x, b.x, t), y: U.lerp(a.y, b.y, t) - Math.sin(t * Math.PI) * 2.2, z: U.lerp(a.z, b.z, t), pad, base: 0.45 });
            }
          }
        }
      }
      function makeBulbs(list) {
        const n = list.length, pos = new Float32Array(n * 3), aPad = new Float32Array(n), aSeed = new Float32Array(n), aBase = new Float32Array(n);
        list.forEach((b, i) => { pos[i * 3] = b.x; pos[i * 3 + 1] = b.y; pos[i * 3 + 2] = b.z; aPad[i] = b.pad; aSeed[i] = Math.random() * 100; aBase[i] = b.base; });
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aPad', new T.BufferAttribute(aPad, 1));
        g.setAttribute('aSeed', new T.BufferAttribute(aSeed, 1)); g.setAttribute('aBase', new T.BufferAttribute(aBase, 1));
        const pts = new T.Points(g, lampMaterial(0.9, true));
        pts.frustumCulled = false;
        scene.add(pts);
      }

      function buildFerris() {
        wheel = new T.Group();
        const base = new T.Group();
        base.position.set(FERRIS.x, ground(FERRIS.x, FERRIS.z), FERRIS.z);
        base.rotation.y = Math.atan2(110 - FERRIS.x, 250 - FERRIS.z);
        scene.add(base);
        const steel = new T.MeshStandardMaterial({ color: 0xd8dce4, metalness: 0.8, roughness: 0.35, envMap: env });
        for (const s of [-1, 1]) {
          const leg = new T.Mesh(new T.CylinderGeometry(0.6, 0.8, FERRIS.y * 1.15, 8), steel);
          leg.position.set(s * 14, FERRIS.y / 2, 0); leg.rotation.z = s * 0.38; base.add(leg);
        }
        wheel.position.set(0, FERRIS.y, 0);
        base.add(wheel);
        for (const z of [-2, 2]) { const rim = new T.Mesh(new T.TorusGeometry(FERRIS.r, 0.35, 8, 96), steel); rim.position.z = z; wheel.add(rim); }
        const spokes = 16;
        for (let i = 0; i < spokes; i++) {
          const sp = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, FERRIS.r * 2, 6), steel);
          sp.rotation.z = (i / spokes) * Math.PI; wheel.add(sp);
        }
        const cabGeo = new T.BoxGeometry(2.6, 2.6, 2.6);
        const cabMats = [0xd83a3a, 0x3a7ad8, 0xe8b93a, 0x3ab86a].map((c) => new T.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.15 }));
        wheel.userData.cabs = [];
        for (let i = 0; i < spokes; i++) {
          const a = (i / spokes) * U.TAU;
          const cab = new T.Mesh(cabGeo, cabMats[i % 4]); cab.position.set(Math.cos(a) * FERRIS.r, Math.sin(a) * FERRIS.r - 2, 0);
          wheel.add(cab); wheel.userData.cabs.push(cab);
        }
        // bulbs around the rim (they turn with the wheel)
        const n = 96, pos = new Float32Array(n * 3), aPad = new Float32Array(n), aSeed = new Float32Array(n), aBase = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * U.TAU, r = i % 2 ? FERRIS.r : FERRIS.r * 0.55;
          pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.sin(a) * r; pos[i * 3 + 2] = 2.4;
          aPad[i] = F.pickPad(POOLS.wheel); aSeed[i] = Math.random() * 100; aBase[i] = 0.5;
        }
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aPad', new T.BufferAttribute(aPad, 1));
        g.setAttribute('aSeed', new T.BufferAttribute(aSeed, 1)); g.setAttribute('aBase', new T.BufferAttribute(aBase, 1));
        const pts = new T.Points(g, lampMaterial(1.3, true));
        pts.frustumCulled = false;
        wheel.add(pts);
      }

      function buildTrees() {
        const n = 420;
        const geo = new T.ConeGeometry(1, 1, 7); geo.translate(0, 0.5, 0);
        const mesh = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ color: 0x0d1a12 }), n);
        const m = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3();
        for (let i = 0; i < n; i++) {
          const a = Math.random() * U.TAU, r = U.rand(520, 900), x = Math.cos(a) * r, z = Math.sin(a) * r;
          const h = U.rand(14, 30);
          m.compose(p.set(x, ground(x, z) - 1, z), q, s.set(h * 0.3, h, h * 0.3));
          mesh.setMatrixAt(i, m);
        }
        mesh.frustumCulled = false;
        scene.add(mesh);
      }

      // ---------------------------------------------------------------- ring
      function buildRing() {
        ring = new T.Group();
        ring.position.set(0, 0, -7);
        camera.add(ring);
        tubeMat = new T.MeshStandardMaterial({ color: 0xe8e8f0, metalness: 1, roughness: 0.16, envMap: env, envMapIntensity: 1.4, emissive: new T.Color(0xff3d6e), emissiveIntensity: 0.15 });
        tube = F.Tube(T, wave, tubeMat, 12, 0.07);
        ring.add(tube);
        // speaker cone in the middle
        const coneMat = new T.MeshStandardMaterial({ color: 0x34343e, roughness: 0.6, metalness: 0.35, envMap: env, envMapIntensity: 1.3, side: T.DoubleSide, emissive: new T.Color(0xff4477), emissiveIntensity: 0.1 });
        cone = new T.Mesh(coneGeometry(), coneMat);
        cone.scale.setScalar(1.35);
        ring.add(cone);
        dustCap = new T.Mesh(new T.SphereGeometry(0.24, 32, 16, 0, U.TAU, 0, Math.PI / 2), new T.MeshStandardMaterial({ color: 0x9a9aa8, roughness: 0.22, metalness: 0.9, envMap: env, envMapIntensity: 1.6 }));
        dustCap.rotation.x = Math.PI / 2; dustCap.scale.y = 0.55;
        ring.add(dustCap);
        const chromeRim = new T.Mesh(new T.TorusGeometry(0.86, 0.045, 10, 96), new T.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.1, envMap: env }));
        ring.add(chromeRim);
        glowSpr = new T.Sprite(new T.SpriteMaterial({ map: F.glowTexture(T), color: 0xff8a5c, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.3, fog: false }));
        glowSpr.scale.set(6.5, 6.5, 1); glowSpr.position.z = -0.8;
        ring.add(glowSpr);
        halos = F.Halos(T, ring, 0xffd6a8);
        // VU meter segments around the ring
        vuCol = new Float32Array(NB * SEG * 3);
        vu = new T.InstancedMesh(new T.BoxGeometry(0.075, 0.05, 0.05), new T.MeshBasicMaterial({ color: 0xffffff, fog: false }), NB * SEG);
        vu.instanceColor = new T.InstancedBufferAttribute(vuCol, 3);
        vu.frustumCulled = false;
        ring.add(vu);
      }

      const _v = {};
      function updateVU(t) {
        if (!_v.m) Object.assign(_v, { m: new T.Matrix4(), q: new T.Quaternion(), s: new T.Vector3(1, 1, 1), p: new T.Vector3(), e: new T.Euler(), c: [0, 0, 0] });
        const { m, q, s, p, e, c } = _v;
        const M = wave.M;
        for (let k = 0; k < NB; k++) {
          const i = Math.floor((k / NB) * M), th = (i / M) * U.TAU;
          const amp = Math.abs(wave.dr[i]) + 0.4 * Math.abs(wave.dz[i]);
          const lit = Math.min(SEG, Math.round(1 + amp * 16));
          e.set(0, 0, th - Math.PI / 2); q.setFromEuler(e);
          for (let j = 0; j < SEG; j++) {
            const r = F.RR + wave.dr[i] + 0.16 + j * 0.075;
            p.set(Math.cos(th) * r, Math.sin(th) * r, wave.dz[i]);
            s.setScalar(j < lit ? 1 : 0.7);
            m.compose(p, q, s); vu.setMatrixAt(k * SEG + j, m);
            const o = (k * SEG + j) * 3;
            if (j < lit) {
              if (j < 4) { c[0] = 0.25; c[1] = 1; c[2] = 0.3; } else if (j < 6) { c[0] = 1; c[1] = 0.85; c[2] = 0.15; } else { c[0] = 1; c[1] = 0.18; c[2] = 0.12; }
              if (j === lit - 1) wave.tint(th, c);
              vuCol[o] = c[0] * 1.2; vuCol[o + 1] = c[1] * 1.2; vuCol[o + 2] = c[2] * 1.2;
            } else { vuCol[o] = 0.06; vuCol[o + 1] = 0.06; vuCol[o + 2] = 0.07; }
          }
        }
        vu.instanceMatrix.needsUpdate = true; vu.instanceColor.needsUpdate = true;
      }

      // ------------------------------------------------------------ effects
      function fireworkBurst(v) {
        const dir = new T.Vector3(); camera.getWorldDirection(dir); dir.y = 0; dir.normalize();
        const side = new T.Vector3(-dir.z, 0, dir.x);
        const d = U.rand(170, 260), o = U.rand(-90, 90);
        const cx = camera.position.x + dir.x * d + side.x * o, cz = camera.position.z + dir.z * d + side.z * o;
        const cy = ground(cx, cz) + U.rand(70, 130);
        const pal = U.pick([[1, 0.3, 0.5], [0.4, 0.8, 1], [1, 0.85, 0.3], [0.6, 1, 0.4], [0.9, 0.5, 1]]);
        const n = Math.round(80 + 70 * v);
        for (let i = 0; i < n; i++) {
          const a = Math.random() * U.TAU, b = Math.acos(U.rand(-1, 1)), sp = U.rand(30, 46) * (0.7 + 0.5 * v);
          const w = Math.random() < 0.25;
          fireworks.spawn(cx, cy, cz, Math.sin(b) * Math.cos(a) * sp, Math.cos(b) * sp, Math.sin(b) * Math.sin(a) * sp, U.rand(1.4, 2.4), U.rand(2.2, 3.2),
            w ? 1 : pal[0], w ? 1 : pal[1], w ? 1 : pal[2], 9, 0.9);
        }
      }
      function pyroSparks(padI) {
        for (const s of pyroSpots) {
          if (s.pad !== padI || s.p.distanceTo(camera.position) > 320) continue;
          for (let k = 0; k < 18; k++) sparks.spawn(s.p.x, s.p.y + 1, s.p.z, U.rand(-6, 6), U.rand(14, 30), U.rand(-6, 6), U.rand(0.8, 1.6), U.rand(0.25, 0.45), 1, U.rand(0.55, 0.85), 0.25, 18, 0.4);
        }
      }

      // ---------------------------------------------------------- VHS overlay
      function buildOverlay() {
        vhsLines = document.createElement('canvas'); vhsLines.width = 4; vhsLines.height = 4;
        const g = vhsLines.getContext('2d'); g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, 0, 4, 2);
        vignette = document.createElement('canvas'); vignette.width = 256; vignette.height = 256;
        const v = vignette.getContext('2d'), gr = v.createRadialGradient(128, 128, 60, 128, 128, 182);
        gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.75)');
        v.fillStyle = gr; v.fillRect(0, 0, 256, 256);
        noiseCan = document.createElement('canvas'); noiseCan.width = 256; noiseCan.height = 64;
        const n = noiseCan.getContext('2d'), id = n.createImageData(256, 64);
        for (let i = 0; i < id.data.length; i += 4) { const c = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = c; id.data[i + 3] = 255; }
        n.putImageData(id, 0, 0);
      }
      function drawVHS(ctx, dt) {
        if (!vhsLines) buildOverlay();
        // tracking glitch: shear a few bands of the picture sideways
        if (glitch > 0.02) {
          const bands = 3 + Math.round(glitch * 4);
          for (let k = 0; k < bands; k++) {
            const y = Math.random() * H, h = H * U.rand(0.01, 0.06), dx = (Math.random() - 0.5) * W * 0.06 * glitch;
            ctx.drawImage(ctx.canvas, 0, y, W, h, dx, y, W, h);
          }
          ctx.globalAlpha = 0.18 * glitch; ctx.globalCompositeOperation = 'lighter';
          ctx.drawImage(noiseCan, 0, Math.random() * 40, 256, 24, 0, H * U.rand(0.1, 0.9), W, H * 0.05);
          ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        }
        ctx.drawImage(vignette, 0, 0, W, H);
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = ctx.createPattern(vhsLines, 'repeat');
        const lh = Math.max(1, Math.round(H / 540));
        ctx.save(); ctx.scale(lh, lh); ctx.fillRect(0, 0, W / lh, H / lh); ctx.restore();
        ctx.globalAlpha = 1;
        // camcorder text
        const fs = Math.round(H * 0.034), pad = H * 0.05;
        ctx.font = `bold ${fs}px "Courier New", Courier, monospace`;
        ctx.textBaseline = 'top';
        ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowOffsetX = fs * 0.08; ctx.shadowOffsetY = fs * 0.08; ctx.shadowBlur = 0;
        ctx.fillStyle = '#f4f4f4';
        ctx.textAlign = 'left';
        ctx.fillText('PLAY ▶', pad, pad);
        ctx.textAlign = 'right';
        const s = Math.floor(clock);
        ctx.fillText(`SP  ${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`, W - pad, pad);
        const mins = date.mi + Math.floor(clock / 60);
        const hh = date.h + Math.floor(mins / 60);
        ctx.textBaseline = 'bottom';
        ctx.fillText(`${hh}:${String(mins % 60).padStart(2, '0')} PM`, W - pad, H - pad - fs * 1.2);
        ctx.fillText(`${MONTHS[date.m - 1]}. ${date.d} 1995`, W - pad, H - pad);
        ctx.shadowColor = 'transparent'; ctx.shadowOffsetX = ctx.shadowOffsetY = 0;
      }

      // Ransom-note style word stickers: every letter cut from a different magazine.
      function makePop(word) {
        const fs = Math.max(26, Math.round(H * 0.08));
        const fonts = ['Impact', '"Arial Black"', 'Georgia', '"Courier New"', '"Times New Roman"', 'Verdana', '"Trebuchet MS"'];
        const styles = [['#f6f1e4', '#111'], ['#111', '#f6f1e4'], ['#d8261d', '#fff'], ['#ffe14d', '#111'], ['#f6f1e4', '#d8261d'], ['#2f62c9', '#fff']];
        const meas = document.createElement('canvas').getContext('2d');
        const glyphs = [...word].map((ch) => {
          const f = U.pick(fonts), st = U.pick(styles), size = fs * U.rand(0.8, 1.15), bold = Math.random() < 0.6 ? 'bold ' : '';
          meas.font = `${bold}${size}px ${f}`;
          return { ch, font: meas.font, st, size, w: ch === ' ' ? fs * 0.4 : meas.measureText(ch).width + size * 0.3, rot: U.rand(-0.16, 0.16), dy: U.rand(-0.1, 0.1) * fs };
        });
        const tw = glyphs.reduce((s, g) => s + g.w, 0);
        const c = document.createElement('canvas'); c.width = Math.ceil(tw + fs * 1.2); c.height = Math.ceil(fs * 2.2);
        const g = c.getContext('2d');
        let x = fs * 0.6;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        for (const gl of glyphs) {
          if (gl.ch !== ' ') {
            g.save(); g.translate(x + gl.w / 2, c.height / 2 + gl.dy); g.rotate(gl.rot);
            g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = fs * 0.12; g.shadowOffsetY = fs * 0.05;
            g.fillStyle = gl.st[0]; g.fillRect(-gl.w / 2, -gl.size * 0.62, gl.w, gl.size * 1.24);
            g.shadowColor = 'transparent';
            g.font = gl.font; g.fillStyle = gl.st[1]; g.fillText(gl.ch, 0, gl.size * 0.04);
            g.restore();
          }
          x += gl.w;
        }
        // tape strips
        g.fillStyle = 'rgba(240,230,190,0.75)';
        for (const [tx, ang] of [[fs * 0.5, -0.6], [c.width - fs * 0.5, 0.6]]) { g.save(); g.translate(tx, fs * 0.45); g.rotate(ang); g.fillRect(-fs * 0.45, -fs * 0.13, fs * 0.9, fs * 0.26); g.restore(); }
        return c;
      }

      // ------------------------------------------------------------ interface
      return {
        resize(w, h) {
          W = w; H = h;
          if (!built) build();
          if (failed) return;
          const k = Math.min(1, Math.sqrt((1920 * 1080) / (W * H)));
          RW = Math.max(2, Math.round(W * k)); RH = Math.max(2, Math.round(H * k));
          camera.aspect = W / H; camera.updateProjectionMatrix();
          ring.position.z = W / H < 1.4 ? -9 : -7;
          sparks.mat.uniforms.uPx.value = fireworks.mat.uniforms.uPx.value = RH / 720;
          pops.clear();
        },
        enter() {},
        hit(ev, st) {
          if (failed) return;
          const col = wave.hit(ev, st);
          fx.hit(ev);
          const v = ev.vel;
          lastCol = col;
          switch (ev.group) {
            case 'kick': halos.add(0.8 * v, col); break;
            case 'cymbal':
              halos.add(1, col);
              fireworkBurst(v); if (Math.random() < 0.6) fireworkBurst(v * 0.8);
              glitch = Math.min(1, glitch + 0.7);
              if (ev.pad !== 'ride' && pops.spawn(makePop(U.pick(WORDS)), clock, W, H)) glitch = 1;
              break;
            case 'tom': if (ev.pad === 'tom3') halos.add(0.5 * v, col); break;
          }
          pyroSparks(F.padIdx(ev.pad));
        },
        choke(ev) { if (ev && (ev.group === 'cymbal' || ev.group === 'ride')) wave.choke(); },
        update(dt, st) {
          if (failed) return;
          clock += dt;
          const t = clock;
          fx.update(dt, t, st, 4.5);
          glitch *= Math.exp(-dt * 5);
          flight.update(dt, st, wave.kick, W, H);
          wave.update(dt, t);
          tube.userData.update();
          updateVU(t);
          halos.update(dt);

          ring.rotation.set(0.28 * Math.sin(t * 0.37) + 0.15 * wave.chaos * Math.sin(t * 7), 0.36 * Math.sin(t * 0.29 + 1), 0);
          ring.scale.setScalar(1 + 0.08 * wave.kick);
          const f = wave.flash, hf = wave.hitFlash;
          tubeMat.emissive.setRGB(U.lerp(1, f[0], hf), U.lerp(0.24, f[1], hf), U.lerp(0.43, f[2], hf));
          tubeMat.emissiveIntensity = 0.12 + 0.6 * wave.kick + 0.3 * wave.chaos + 0.8 * hf;
          cone.position.z = 0.1 * wave.kick + 0.015 * Math.sin(t * 50) * wave.kick;
          dustCap.position.z = 0.03 + 0.15 * wave.kick;
          cone.material.emissive.setRGB(U.lerp(1, wave.orbCol[0], wave.orbFlash), U.lerp(0.27, wave.orbCol[1], wave.orbFlash), U.lerp(0.47, wave.orbCol[2], wave.orbFlash));
          cone.material.emissiveIntensity = 0.02 + 0.12 * wave.kick + 0.3 * wave.orbFlash;
          glowSpr.material.opacity = 0.2 + 0.5 * wave.kick + 0.25 * wave.chaos;
          glowSpr.material.color.setRGB(U.lerp(1, wave.orbCol[0], wave.orbFlash), U.lerp(0.55, wave.orbCol[1], wave.orbFlash), U.lerp(0.36, wave.orbCol[2], wave.orbFlash));

          // stage lights, band and LED walls
          const e = fx.e;
          let tot = 0; for (let i = 0; i < e.length; i++) tot += e[i];
          for (const sl of stageLights) {
            sl.band.position.y = sl.base + 0.35 * fx.uniforms.uKick.value;
            if (sl.light) { sl.light.color.setRGB(lastCol[0], lastCol[1], lastCol[2]); sl.light.intensity = 1.2 + Math.min(5, tot * 1.6); }
          }
          wheelSpeed += ((0.12 + 0.5 * st.energy + 0.8 * (e[F.padIdx('ride')] || 0)) - wheelSpeed) * (1 - Math.exp(-dt * 1.5));
          wheel.rotation.z += wheelSpeed * dt;
          for (const cab of wheel.userData.cabs) cab.rotation.z = -wheel.rotation.z;
          sparks.update(dt); fireworks.update(dt);
        },
        draw(ctx, st) {
          if (failed) { F.drawFail(ctx, W, H, 'Rock Fest ’95', failed); return; }
          const c = F.renderTo(R, scene, camera, RW, RH, T.NoToneMapping);
          ctx.globalCompositeOperation = 'source-over';
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(c, 0, 0, W, H);
          drawVHS(ctx, st.dt);
          pops.draw(ctx, st.dt, H);
        },
      };
    },
  });
})(window.DV);
