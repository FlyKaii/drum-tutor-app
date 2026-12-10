// 17. Hellscape: fly an endless loop down a river of lava through a burning canyon, under the arches
//   of giant ribcages, past demon idols carved into the cliffs, and up over the smoking plateaus.
//   A molten ring with obsidian thorns floats in the middle with a demon's eye that dilates on
//   the kick and looks towards every drum you hit (it blinks when you close the hi-hat).
//   The underworld plays along: the lava, cracks in the rock, ribs, spires, braziers, geysers,
//   idols and lost souls each listen to a random drum; crashes bring lightning and fire breath.
(function (DV) {
  const U = DV.util, F = DV.fly;

  const PATH = [];
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * U.TAU, r = 300 + 55 * Math.sin(2 * a + 0.5) + 18 * Math.sin(5 * a);
    PATH.push([Math.cos(a) * r, 19 + 56 * Math.pow(Math.max(0, Math.sin(2 * a + 0.3)), 3), Math.sin(a) * r]);
  }
  const POOLS = {
    rib: ['kick', 'snare', 'tom1', 'tom2', 'tom3', 'crash1', 'crash2', 'ride'],
    spire: ['kick', 'snare', 'tom1', 'tom2', 'tom3', 'hihat', 'ride', 'aux'],
    idol: ['tom1', 'tom2', 'tom3', 'crash1', 'crash2', 'snare'],
    brazier: ['snare', 'hihat', 'hihat', 'ride', 'aux', 'hhpedal', 'tom1'],
    geyser: ['kick', 'kick', 'tom1', 'tom2', 'tom3', 'snare', 'crash1', 'crash2'],
    wisp: ['hihat', 'hihat', 'ride', 'aux', 'hhpedal', 'crash1'],
  };
  const WORDS = ['HELLFIRE!', 'BURN!', 'INFERNAL!', 'BRIMSTONE!', 'BLAZE!', 'INFERNO!', 'DAMNATION!', 'FURY!', 'MAYHEM!', 'SCORCHED!'];
  const FOG = 0x4a120a;

  DV.registerScene({
    id: 'hellscape',
    name: 'Hellscape',
    desc: 'Fly down a river of lava through the underworld: bones, idols, geysers and fire all play along',
    create() {
      let W = 1, H = 1, RW = 2, RH = 2, failed = '', built = false;
      let T, R, scene, camera, curve, flight, wave, fx, env, rnd, hemi;
      let ringGroup, tube, tubeMat, thorns, thornHeat, eye, eyeMat, glowSpr, halos;
      let embers, fire, drops, ash, skyMat, wispMat, volcGlows = [];
      const NTH = 64;
      const geysers = [], idols = [], bolts = [];
      const pops = F.Pops();
      let clock = 0, skyFlash = 0, vignette = null, emberAcc = 0;
      let look = { x: 0, y: 0, tx: 0, ty: 0, hold: 0 }, blink = { t: 9, next: 4 };
      let PD = null; const PDN = 161, PDR = 1300; // distance-to-path grid

      // ------------------------------------------------------------- world shape
      function pdist(x, z) {
        const f = (v) => U.clamp((v + PDR) / (2 * PDR) * (PDN - 1), 0, PDN - 1.001);
        const gx = f(x), gz = f(z), i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j;
        const a = PD[j * PDN + i], b = PD[j * PDN + i + 1], c = PD[(j + 1) * PDN + i], d = PD[(j + 1) * PDN + i + 1];
        return U.lerp(U.lerp(a, b, u), U.lerp(c, d, u), v);
      }
      function ridged(x, z) {
        let s = 0, a = 0.5, f = 1;
        for (let k = 0; k < 4; k++) { const n = 1 - Math.abs(F.vnoise(x * f, z * f) * 2 - 1); s += n * n * a; a *= 0.5; f *= 2.03; }
        return s / 0.9375;
      }
      // The canyon follows the flight path: lava (y < 0) along the path, cliffs rising either side.
      function hmap(x, z) {
        const d = pdist(x, z), wall = F.smooth(24, 92, d);
        let h = -7 + wall * (20 + 64 * ridged(x * 0.005 + 3.1, z * 0.005 - 1.7) + 8 * F.vnoise(x * 0.03, z * 0.03));
        h += (1 - wall) * F.smooth(13, 24, d) * Math.max(0, F.vnoise(x * 0.05 + 9, z * 0.05) - 0.62) * 45;
        return h;
      }

      // ------------------------------------------------------------- build
      function build() {
        built = true;
        if (!window.THREE) { failed = 'Three.js failed to load'; return; }
        T = window.THREE;
        R = F.renderer(T);
        if (!R) { failed = F.rendererError(); return; }
        rnd = F.rng(666);
        scene = new T.Scene();
        scene.fog = new T.FogExp2(FOG, 0.0011);
        camera = new T.PerspectiveCamera(55, 16 / 9, 0.1, 6000);
        scene.add(camera);
        fx = F.PadFX(T);
        wave = F.Wave();
        curve = F.loop(T, PATH);
        const pts = curve.getSpacedPoints(500);
        PD = new Float32Array(PDN * PDN);
        for (let j = 0; j < PDN; j++) for (let i = 0; i < PDN; i++) {
          const x = -PDR + (i / (PDN - 1)) * 2 * PDR, z = -PDR + (j / (PDN - 1)) * 2 * PDR;
          let m = 1e9;
          for (const p of pts) { const dx = p.x - x, dz = p.z - z, d = dx * dx + dz * dz; if (d < m) m = d; }
          PD[j * PDN + i] = Math.sqrt(m);
        }
        flight = F.Flight(T, camera, curve, { loopSecs: 105, floor: (x, z) => hmap(x, z) + 9, drop: 3, bankMax: 0.24, bankK: 1.8 });

        buildEnv();
        buildSky();
        buildVolcanoes();
        buildTerrain();
        buildLava();
        buildRibs();
        buildSpires();
        buildIdols();
        buildFlames();
        buildWisps();
        embers = F.Particles(T, 1400, {});
        fire = F.Particles(T, 1800, { grow: 1.8 });
        drops = F.Particles(T, 1200, {});
        ash = F.Particles(T, 500, { normal: true });
        scene.add(embers.points, fire.points, drops.points, ash.points);
        buildRing();

        hemi = new T.HemisphereLight(0x5a1810, 0xff6a20, 1.15);
        scene.add(hemi);
        const top = new T.DirectionalLight(0xff9a60, 0.55);
        top.position.set(200, 400, 100);
        scene.add(top);
        DV._hellU = (x) => { flight.u = x; }; // test hook: jump along the flight path
      }

      function buildEnv() {
        // what the obsidian reflects: a dark red cave lit by lava from below
        const es = new T.Scene();
        es.add(new T.Mesh(new T.SphereGeometry(50, 32, 16), new T.MeshBasicMaterial({ color: 0x1a0504, side: T.BackSide })));
        const lava = new T.Mesh(new T.CircleGeometry(48, 32), new T.MeshBasicMaterial({ color: 0xff5a10 }));
        lava.rotation.x = -Math.PI / 2; lava.position.y = -20; es.add(lava);
        for (let i = 0; i < 6; i++) {
          const m = new T.Mesh(new T.PlaneGeometry(4, 30), new T.MeshBasicMaterial({ color: i % 2 ? 0xffb040 : 0xff3010, side: T.DoubleSide }));
          const a = i * 1.05; m.position.set(Math.cos(a) * 40, 0, Math.sin(a) * 40); m.lookAt(0, 0, 0); es.add(m);
        }
        const pm = new T.PMREMGenerator(R);
        env = pm.fromScene(es, 0.03).texture;
        pm.dispose();
      }

      function buildSky() {
        skyMat = new T.ShaderMaterial({
          side: T.BackSide, depthWrite: false, fog: false,
          uniforms: { uT: fx.uniforms.uT, uKick: fx.uniforms.uKick, uFlash: { value: 0 } },
          vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
          fragmentShader: F.GLSL_NOISE + `uniform float uT, uKick, uFlash; varying vec3 vD;
            void main(){
              vec3 d = normalize(vD); float h = d.y;
              vec3 fogC = vec3(0.29, 0.07, 0.04);
              vec3 c = mix(fogC, vec3(0.62, 0.15, 0.04), smoothstep(-0.02, 0.06, h) * (1.0 - smoothstep(0.06, 0.3, h)));
              c = mix(c, vec3(0.06, 0.01, 0.015), smoothstep(0.12, 0.6, h));
              vec2 q = d.xz / (max(h, 0.0) + 0.22) * 1.3 + vec2(uT * 0.025, uT * 0.01);
              float cl = fbm(q) + 0.15 * fbm(q * 3.0 - uT * 0.05);
              float m = smoothstep(0.42, 0.8, cl) * smoothstep(-0.02, 0.12, h);
              vec3 smoke = vec3(0.1, 0.025, 0.02) + vec3(0.75, 0.2, 0.03) * pow(1.0 - clamp(h, 0.0, 1.0), 4.0) * (0.6 + 0.4 * cl) * (1.0 + uKick * 0.4);
              c = mix(c, smoke, m);
              c += vec3(0.75, 0.6, 1.0) * uFlash * (0.2 + 0.8 * m) * smoothstep(-0.05, 0.25, h);
              gl_FragColor = vec4(c, 1.0);
            }`,
        });
        scene.add(new T.Mesh(new T.SphereGeometry(5000, 32, 16), skyMat));
      }

      function buildVolcanoes() {
        const glowTex = F.glowTexture(T);
        for (let i = 0; i < 4; i++) {
          const a = i * 1.7 + 0.6, d = 1900 + i * 160, x = Math.cos(a) * d, z = Math.sin(a) * d;
          const h = 420 + i * 60, r = 380 + i * 40;
          const g = new T.CylinderGeometry(r * 0.12, r, h, 24, 1, true);
          const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0x1c0a08, fog: false }));
          m.position.set(x, h / 2 - 40, z);
          scene.add(m);
          const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xff6a20, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.7 }));
          s.position.set(x, h - 30, z); s.scale.set(r * 1.1, r * 0.9, 1);
          scene.add(s); volcGlows.push(s);
        }
      }

      function buildTerrain() {
        const N = 220, S = 2600;
        const g = new T.PlaneGeometry(S, S, N, N);
        g.rotateX(-Math.PI / 2);
        const pos = g.attributes.position, col = new Float32Array(pos.count * 3), c = new T.Color();
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), z = pos.getZ(i), y = hmap(x, z);
          pos.setY(i, y);
          const n = F.vnoise(x * 0.08, z * 0.08);
          if (y < 3) c.set(0x1a100e); else if (y < 30) c.set(0x33241f); else c.set(0x4a3a35);
          c.lerp(new T.Color(0x5a4038), n * 0.35);
          col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
        }
        g.setAttribute('color', new T.BufferAttribute(col, 3));
        g.computeVertexNormals();
        const mat = F.patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.05 }), {
          key: 'hell-ground', uniforms: fx.uniforms,
          vertexHead: 'varying vec3 vWP;\n',
          vertex: 'vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;',
          fragHead: F.GLSL_PAD_FRAG + F.GLSL_NOISE + 'varying vec3 vWP;\n',
          emissive: `{
            float low = smoothstep(6.0, -1.0, vWP.y);
            float cr = abs(vn(vWP.xz * 0.07) - 0.5) + abs(vn(vWP.xz * 0.21 + 4.0) - 0.5) * 0.4;
            float crack = smoothstep(0.045, 0.0, cr) * smoothstep(55.0, 2.0, vWP.y);
            vec2 id = floor(vWP.xz / 90.0); float pick = floor(h21(id) * ${F.NPAD}.0), e = 0.0; vec3 pc = vec3(1.0);
            for (int i = 0; i < ${F.NPAD}; i++) if (float(i) == pick) { e = uPE[i]; pc = uPC[i]; }
            e = min(1.3, e + burstAt(h21(id + 7.3) * 100.0) * 0.8);
            vec3 lavaC = vec3(1.0, 0.3, 0.04);
            totalEmissiveRadiance += lavaC * low * (0.55 + 0.45 * uKick);
            totalEmissiveRadiance += mix(lavaC, pc, 0.6 * min(1.0, e)) * crack * (0.5 + 0.5 * uKick + 2.2 * e);
          }`,
        });
        scene.add(new T.Mesh(g, mat));
      }

      function buildLava() {
        const mat = new T.ShaderMaterial({
          uniforms: Object.assign({ uFogC: { value: F.rawColor(T, FOG) } }, fx.uniforms),
          vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
          fragmentShader: F.GLSL_PAD + F.GLSL_NOISE + `uniform vec3 uFogC; varying vec3 vW;
            void main(){
              vec2 p = vW.xz * 0.025, fl = vec2(uT * 0.05, uT * 0.03);
              float n = fbm(p + fl + fbm(p * 0.7 - fl) * 0.8);
              float crust = smoothstep(0.47, 0.62, n);
              float heat = (1.0 - crust) * (0.75 + 0.3 * sin(uT * 2.0 + n * 9.0)) + uKick * 0.35;
              vec3 hot = mix(vec3(0.9, 0.16, 0.02), vec3(1.0, 0.7, 0.18), clamp(heat - 0.2, 0.0, 1.0));
              hot = mix(hot, vec3(1.0, 0.95, 0.7), clamp(heat - 1.0, 0.0, 1.0));
              vec3 c = mix(hot * (0.6 + 0.6 * heat), vec3(0.08, 0.025, 0.02) + vec3(0.3, 0.06, 0.0) * smoothstep(0.75, 0.5, n), crust);
              vec2 id = floor(vW.xz / 80.0); float pick = floor(h21(id) * ${F.NPAD}.0), e = 0.0; vec3 pc = vec3(1.0);
              for (int i = 0; i < ${F.NPAD}; i++) if (float(i) == pick) { e = uPE[i]; pc = uPC[i]; }
              e = min(1.2, e + burstOn(h21(id + 3.1) * 100.0) * 0.8);
              c += mix(vec3(1.0, 0.5, 0.1), pc, 0.55) * e * (1.0 - crust * 0.7) * 0.8;
              float fd = length(vW - cameraPosition);
              c = mix(c, uFogC, 1.0 - exp(-pow(fd * 0.0011, 2.0)));
              gl_FragColor = vec4(c, 1.0);
            }`,
        });
        const m = new T.Mesh(new T.PlaneGeometry(2600, 2600), mat);
        m.rotation.x = -Math.PI / 2;
        scene.add(m);
      }

      // instanced helper: list items carry m (Matrix4) or x,y,z (+ ry, s / sv)
      function instanced(geo, mat, list, extra) {
        const n = list.length, n1 = Math.max(1, n);
        const a = Object.assign({ aPad: new Float32Array(n1), aSeed: new Float32Array(n1) }, extra ? extra.attrs : {});
        const mesh = new T.InstancedMesh(geo, mat, n1);
        const m = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3(), e = new T.Euler();
        list.forEach((o, i) => {
          if (o.m) m.copy(o.m);
          else { e.set(o.rx || 0, o.ry || 0, o.rz || 0); q.setFromEuler(e); if (o.sv) s.copy(o.sv); else s.setScalar(o.s || 1); m.compose(p.set(o.x, o.y, o.z), q, s); }
          mesh.setMatrixAt(i, m);
          a.aPad[i] = o.pad; a.aSeed[i] = o.seed;
          if (extra && extra.fill) extra.fill(a, o, i);
        });
        mesh.count = n;
        F.instAttrs(T, geo, n1, a);
        mesh.frustumCulled = false;
        scene.add(mesh);
        return mesh;
      }
      const part = (g, hex, mask, mask2) => F.part(T, g, hex, mask, mask2);
      const frameAt = (u) => {
        const p = curve.getPointAt(u), t = curve.getTangentAt(u);
        const z = new T.Vector3(t.x, 0, t.z).normalize(), y = new T.Vector3(0, 1, 0), x = new T.Vector3().crossVectors(y, z);
        return { p, x, y, z };
      };

      function buildRibs() {
        // ribcages arching over the lava river (only where we fly low through the canyon)
        const L = curve.getLength(), du = 9 / L;
        const sites = [];
        for (let u = 0; u < 1 && sites.length < 6; u += 0.004) {
          let ok = true;
          for (let j = 0; j < 7; j++) if (curve.getPointAt((u + j * du) % 1).y > 24) { ok = false; break; }
          if (ok && sites.every((s) => Math.min(Math.abs(s - u), 1 - Math.abs(s - u)) > 0.11)) sites.push(u);
        }
        const Wd = 31, top = 24;
        const ribCurve = (sx) => new T.CatmullRomCurve3([
          new T.Vector3(sx * Wd, -55, -9), new T.Vector3(sx * (Wd + 4), -12, -6), new T.Vector3(sx * (Wd + 1), 8, -3),
          new T.Vector3(sx * Wd * 0.6, top - 2, -0.5), new T.Vector3(0, top, 0),
        ]);
        const bone = '#d8c9ad';
        const vert = F.mergeParts(T, [
          part(new T.CylinderGeometry(1.4, 1.4, 2.6, 10).rotateX(Math.PI / 2).translate(0, top + 0.6, 0), bone),
          part(new T.BoxGeometry(0.8, 3, 1).translate(0, top + 2.6, -0.4), bone, 1),
          part(new T.BoxGeometry(6, 0.7, 0.9).translate(0, top + 0.6, 0), bone),
        ]);
        const parts = [vert];
        for (const sx of [-1, 1]) parts.push(part(new T.TubeGeometry(ribCurve(sx), 40, 1.25, 8), bone, 0.6));
        const geo = F.mergeParts(T, parts);
        const list = [];
        for (const u0 of sites) for (let j = 0; j < 7; j++) {
          const f = frameAt((u0 + j * du) % 1);
          const m = new T.Matrix4().makeBasis(f.x, f.y, f.z).setPosition(f.p);
          list.push({ m, pad: F.pickPad(POOLS.rib, rnd), seed: rnd() * 100 });
        }
        const mat = F.patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05 }), {
          key: 'hell-rib', uniforms: fx.uniforms,
          vertexHead: 'attribute float aPad, aSeed, aMask; varying vec3 vPC, vLP; varying float vE, vMask;\n',
          vertex: `float e = min(1.3, padE(aPad) + burstOn(aSeed) * 0.9);
            transformed.x *= 1.0 + 0.05 * e;
            transformed.y += e * 0.9 * smoothstep(-20.0, 24.0, position.y);
            vE = e; vPC = padC(aPad); vLP = position + aSeed; vMask = aMask;`,
          fragHead: 'uniform float uKick; varying vec3 vPC, vLP; varying float vE, vMask;\n',
          emissive: `float vein = smoothstep(0.9, 1.0, sin(vLP.y * 0.9 + vLP.x * 0.35 + vLP.z * 2.0 - uT * 3.0));
            totalEmissiveRadiance += vPC * vE * (0.35 + vein * 1.6) * (0.4 + vMask) + vec3(1.0, 0.28, 0.04) * vein * 0.25 * (0.4 + uKick);`,
        });
        instanced(geo, mat, list);
      }

      function buildSpires() {
        const geo = new T.ConeGeometry(1, 1, 6, 6).translate(0, 0.5, 0);
        const list = [];
        for (let k = 0, tries = 0; k < 170 && tries < 3000; tries++) {
          const a = rnd() * U.TAU, d = 80 + rnd() * 1050, x = Math.cos(a) * d, z = Math.sin(a) * d;
          if (pdist(x, z) < 48) continue;
          k++;
          const h = 14 + rnd() * 40, r = 2 + rnd() * 4;
          list.push({ x, y: hmap(x, z) - 3, z, sv: new T.Vector3(r, h, r), rx: (rnd() - 0.5) * 0.25, rz: (rnd() - 0.5) * 0.25, ry: rnd() * 6, pad: F.pickPad(POOLS.spire, rnd), seed: rnd() * 100 });
        }
        const mat = F.patch(new T.MeshStandardMaterial({ color: 0x140d0d, roughness: 0.3, metalness: 0.4, envMap: env, envMapIntensity: 0.9, flatShading: true }), {
          key: 'hell-spire', uniforms: fx.uniforms,
          vertexHead: 'attribute float aPad, aSeed; varying vec3 vPC, vLP; varying float vE, vSd;\n',
          vertex: `float e = min(1.4, padE(aPad) + burstOn(aSeed) * 0.9);
            vE = e; vPC = padC(aPad); vLP = position; vSd = aSeed;`,
          fragHead: 'uniform float uKick; varying vec3 vPC, vLP; varying float vE, vSd;\n',
          emissive: `float a = atan(vLP.z, vLP.x);
            float vein = smoothstep(0.88, 1.0, sin(vLP.y * 14.0 + a * 3.0 + vSd * 10.0 + sin(a * 5.0 + vLP.y * 4.0)));
            float rise = smoothstep(1.0 - vE * 0.9, 1.0 - vE * 0.9 - 0.3, vLP.y);
            totalEmissiveRadiance += (vec3(1.0, 0.3, 0.05) * (0.25 + 0.5 * uKick) + vPC * vE * 2.2 * rise) * vein;`,
        });
        instanced(geo, mat, list);
      }

      function buildIdols() {
        // demon idols carved into the canyon walls (an original design: horned stone mask, glowing eyes, fire mouth)
        const stone = '#6b4d44', dark = '#140a08', horn = '#e0d0b0';
        const hornGeo = (sx) => {
          const gs = [];
          for (let k = 0; k < 4; k++) {
            const r0 = 0.32 - k * 0.075, len = 0.62;
            const g = new T.CylinderGeometry(Math.max(0.02, r0 - 0.075), r0, len, 7);
            const ang = 0.35 + k * 0.38;
            g.rotateZ(-sx * ang).translate(sx * (0.85 + k * 0.32 + k * k * 0.05), 1.95 + k * 0.42 - k * k * 0.06, -0.1 - k * 0.08);
            gs.push(part(g, horn));
          }
          return gs;
        };
        const geo = F.mergeParts(T, [
          part(new T.SphereGeometry(1, 14, 12).scale(1.05, 1.18, 0.95).translate(0, 1.25, 0), stone),
          part(new T.BoxGeometry(2.2, 0.36, 0.7).translate(0, 1.66, 0.72), '#4a3530'),
          part(new T.SphereGeometry(0.3, 10, 8).translate(-0.42, 1.36, 0.8), dark), part(new T.SphereGeometry(0.3, 10, 8).translate(0.42, 1.36, 0.8), dark),
          part(new T.SphereGeometry(0.15, 10, 8).scale(1.3, 0.7, 1).translate(-0.42, 1.36, 0.98), '#ffffff', 1), part(new T.SphereGeometry(0.15, 10, 8).scale(1.3, 0.7, 1).translate(0.42, 1.36, 0.98), '#ffffff', 1),
          part(new T.ConeGeometry(0.16, 0.42, 3).rotateX(Math.PI / 2).translate(0, 1.05, 1.05), '#2a1d1a'),
          part(new T.BoxGeometry(1.15, 0.36, 0.3).translate(0, 0.66, 0.78), '#ff6a10', 0.5),
          part(new T.BoxGeometry(1.45, 0.42, 0.95).translate(0, 0.32, 0.42), stone, 0, 1),
          ...[-0.42, -0.14, 0.14, 0.42].map((x) => part(new T.ConeGeometry(0.08, 0.22, 4).translate(x, 0.6, 0.86), horn, 0, 1)),
          ...hornGeo(-1), ...hornGeo(1),
        ]);
        const list = [];
        for (let k = 0; k < 11; k++) {
          const u = (k + 0.3 + rnd() * 0.4) / 11, f = frameAt(u), side = k % 2 ? 1 : -1;
          let lat = 56, x, z;
          for (; lat < 95; lat += 3) { x = f.p.x + f.x.x * side * lat; z = f.p.z + f.x.z * side * lat; if (hmap(x, z) > 6) break; }
          const s = 9 + rnd() * 4, y = hmap(x, z) - 0.25 * s;
          const ry = Math.atan2(f.p.x - x, f.p.z - z);
          const o = { x, y, z, ry, s, pad: F.pickPad(POOLS.idol, rnd), seed: rnd() * 100 };
          o.dir = new T.Vector3(Math.sin(ry), 0.05, Math.cos(ry));
          o.mouth = new T.Vector3(x, y + 0.66 * s, z).addScaledVector(o.dir, 1.0 * s);
          list.push(o); idols.push(o);
        }
        const mat = F.patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05 }), {
          key: 'hell-idol', uniforms: fx.uniforms,
          vertexHead: 'attribute float aPad, aSeed, aMask, aMask2; varying vec3 vPC; varying float vE, vMask, vY;\n',
          vertex: `vY = position.y; float tt = hitT(aPad, aSeed), x = tt / 0.6;
            float open = x < 1.0 ? sin(x * 3.14159) : 0.0;
            float e = min(1.3, padE(aPad) + burstOn(aSeed) * 0.9);
            if (aMask2 > 0.5) { transformed.y -= open * 0.38; transformed.z += open * 0.08; }
            vE = e; vPC = padC(aPad); vMask = aMask;`,
          fragHead: 'uniform float uKick; varying vec3 vPC; varying float vE, vMask, vY;\n',
          emissive: `float eyeM = step(0.75, vMask), mouthM = step(0.25, vMask) - eyeM;
            totalEmissiveRadiance += eyeM * (mix(vec3(1.0, 0.4, 0.05), vPC, 0.7) * (0.6 + 3.0 * vE));
            totalEmissiveRadiance += mouthM * (mix(vec3(1.0, 0.35, 0.03), vPC, 0.25) * (0.7 + 2.5 * vE) + vec3(0.6, 0.12, 0.0) * uKick);
            totalEmissiveRadiance += vec3(0.25, 0.05, 0.0) * smoothstep(0.9, 0.0, vY);`,
        });
        instanced(geo, mat, list);
      }

      function buildFlames() {
        // stone braziers along the banks + lava geysers in the river; both are flame columns in one shader
        const brz = [];
        for (let k = 0; k < 46; k++) {
          const u = (k + rnd() * 0.8) / 46, f = frameAt(u), side = rnd() < 0.5 ? -1 : 1;
          let lat = 28, x, z;
          for (; lat < 70; lat += 2) { x = f.p.x + f.x.x * side * lat; z = f.p.z + f.x.z * side * lat; if (hmap(x, z) > 1.5) break; }
          if (lat >= 70) continue;
          brz.push({ x, y: hmap(x, z) - 0.5, z, s: 1, pad: F.pickPad(POOLS.brazier, rnd), seed: rnd() * 100 });
        }
        for (let k = 0, tries = 0; k < 22 && tries < 400; tries++) {
          const u = rnd(), f = frameAt(u), lat = (rnd() < 0.5 ? -1 : 1) * (9 + rnd() * 14);
          const x = f.p.x + f.x.x * lat, z = f.p.z + f.x.z * lat;
          if (hmap(x, z) > -2) continue;
          k++;
          geysers.push({ x, y: 0, z, pad: F.pickPad(POOLS.geyser, rnd), seed: rnd() * 100 });
        }
        const pillar = F.mergeParts(T, [
          part(new T.CylinderGeometry(0.9, 1.25, 6, 8).translate(0, 3, 0), '#2e221f'),
          part(new T.CylinderGeometry(1.5, 1.5, 0.5, 8).translate(0, 0.25, 0), '#241a18'),
          part(new T.CylinderGeometry(2.0, 1.0, 1.3, 10, 1, true).translate(0, 6.6, 0), '#1a1414'),
          part(new T.CylinderGeometry(1.7, 1.7, 0.3, 10).translate(0, 7.0, 0), '#ff7a20', 1),
        ]);
        const pmat = F.patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.2, envMap: env, envMapIntensity: 0.5, side: T.DoubleSide }), {
          key: 'hell-brazier', uniforms: fx.uniforms,
          vertexHead: 'attribute float aPad, aSeed, aMask; varying float vE, vMask;\n',
          vertex: 'vE = min(1.4, padE(aPad) + burstOn(aSeed)); vMask = aMask;',
          fragHead: 'varying float vE, vMask;\n',
          emissive: 'totalEmissiveRadiance += vMask * vec3(1.0, 0.4, 0.08) * (1.0 + 2.0 * vE);',
        });
        instanced(pillar, pmat, brz);

        // flame columns: crossed planes, kind 0 = brazier fire, 1 = geyser eruption
        const pa = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0);
        const flameGeo = F.merge(T, [pa, pa.clone().rotateY(Math.PI / 2), pa.clone().rotateY(Math.PI / 4), pa.clone().rotateY(-Math.PI / 4)]);
        const list = brz.map((b) => ({ x: b.x, y: b.y + 6.9, z: b.z, sv: new T.Vector3(5, 9, 5), pad: b.pad, seed: b.seed, kind: 0 }))
          .concat(geysers.map((g) => ({ x: g.x, y: -0.5, z: g.z, sv: new T.Vector3(7, 46, 7), pad: g.pad, seed: g.seed, kind: 1 })));
        const mat = new T.ShaderMaterial({
          transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: fx.uniforms,
          vertexShader: F.GLSL_PAD + `attribute float aPad, aSeed, aKind;
            varying vec2 vUv; varying float vA, vE, vSd, vFog; varying vec3 vPC;
            void main(){
              float e = min(1.4, padE(aPad) + burstOn(aSeed) * 0.9), h;
              if (aKind < 0.5) { h = 0.65 + 0.85 * e + 0.08 * sin(uT * 13.0 + aSeed * 7.0); vA = 0.75 + 0.45 * e; }
              else {
                float t = hitT(aPad, aSeed), v = max(0.45, padV(aPad));
                float up = t < 0.12 ? t / 0.12 : exp(-(t - 0.12) * 2.3);
                h = 0.05 + up * (0.55 + 0.6 * v) + 0.025 * sin(uT * 5.0 + aSeed);
                vA = 0.55 + up * 0.8; e = max(e, up);
              }
              vec3 p = position; p.y *= h; p.xz *= 0.7 + 0.35 * min(h, 1.5);
              vUv = uv; vE = e; vSd = aSeed; vPC = padC(aPad);
              vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
              vFog = exp(-pow(length(cameraPosition - wp.xyz) * 0.0011, 2.0));
              gl_Position = projectionMatrix * viewMatrix * wp;
            }`,
          fragmentShader: F.GLSL_NOISE + `uniform float uT; varying vec2 vUv; varying float vA, vE, vSd, vFog; varying vec3 vPC;
            void main(){
              float t = uT * 2.6 + vSd;
              float n = fbm(vec2(vUv.x * 3.0 + vSd, vUv.y * 2.2 - t));
              float w = (1.0 - vUv.y) * 0.62 + 0.08;
              float shape = smoothstep(w, w - 0.3, abs(vUv.x - 0.5) * 2.0 * (0.7 + 0.6 * n));
              float a = shape * smoothstep(1.0, 0.55, vUv.y + n * 0.3) * smoothstep(0.0, 0.06, vUv.y);
              vec3 c = mix(vec3(1.0, 0.78, 0.3), vec3(1.0, 0.26, 0.02), clamp(vUv.y * 1.6 + 0.4 * n - 0.1, 0.0, 1.0));
              c = mix(c, vPC, 0.4 * min(1.0, vE));
              a *= vA * vFog * 0.8;
              if (a < 0.004) discard;
              gl_FragColor = vec4(c * a, a);
            }`,
        });
        instanced(flameGeo, mat, list, { attrs: { aKind: new Float32Array(Math.max(1, list.length)) }, fill: (a, o, i) => { a.aKind[i] = o.kind; } }).renderOrder = 4;
      }

      function buildWisps() {
        // lost souls drifting over the river; they flare with their drum
        const n = 80, pos = new Float32Array(n * 3), pad = new Float32Array(n), seed = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          const f = frameAt(rnd()), lat = (rnd() < 0.5 ? -1 : 1) * (7 + rnd() * 16);
          pos[i * 3] = f.p.x + f.x.x * lat; pos[i * 3 + 1] = Math.max(4, f.p.y + (rnd() - 0.4) * 16); pos[i * 3 + 2] = f.p.z + f.x.z * lat;
          pad[i] = F.pickPad(POOLS.wisp, rnd); seed[i] = rnd() * 100;
        }
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(pos, 3));
        g.setAttribute('aPad', new T.BufferAttribute(pad, 1));
        g.setAttribute('aSeed', new T.BufferAttribute(seed, 1));
        const mat = new T.ShaderMaterial({
          transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: Object.assign({ uPx: { value: 1 } }, fx.uniforms),
          vertexShader: F.GLSL_PAD + `attribute float aPad, aSeed; uniform float uPx; varying vec3 vC; varying float vA;
            void main(){
              float e = min(1.4, padE(aPad) + burstOn(aSeed) * 0.8);
              vec3 p = position + vec3(sin(uT * 0.4 + aSeed) * 5.0, sin(uT * 0.7 + aSeed * 2.0) * 2.5 + e * 1.5, cos(uT * 0.33 + aSeed) * 5.0);
              vec4 mv = modelViewMatrix * vec4(p, 1.0);
              gl_PointSize = min(46.0 * uPx, (7.0 + 16.0 * e) * uPx * (300.0 / max(1.0, -mv.z)));
              vC = mix(vec3(0.45, 1.0, 0.85), padC(aPad), 0.65 * min(1.0, e)); vA = 0.45 + 0.6 * e;
              gl_Position = projectionMatrix * mv;
            }`,
          fragmentShader: `varying vec3 vC; varying float vA;
            void main(){ vec2 c = gl_PointCoord - 0.5; c.y *= 0.8; float d = length(c);
              float a = (smoothstep(0.5, 0.0, d) * 0.5 + smoothstep(0.16, 0.0, d)) * vA;
              if (a < 0.01) discard; gl_FragColor = vec4(vC * a, a); }`,
        });
        const pts = new T.Points(g, mat);
        pts.frustumCulled = false;
        pts.userData.mat = mat;
        scene.add(pts);
        wispMat = mat;
      }

      // ---------------------------------------------------------------- ring
      function buildRing() {
        ringGroup = new T.Group();
        ringGroup.position.set(0, 0, -7);
        camera.add(ringGroup);
        tubeMat = new T.ShaderMaterial({
          fog: false,
          uniforms: { uT: fx.uniforms.uT, uKick: { value: 0 }, uChaos: { value: 0 }, uFlash: { value: 0 }, uFlashC: { value: new T.Color(1, 0.5, 0.1) } },
          vertexShader: `attribute float aAmp; varying float vAmp; varying vec2 vUv; varying vec3 vNv;
            void main(){ vAmp = aAmp; vUv = uv; vNv = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: F.GLSL_NOISE + `uniform float uT, uKick, uChaos, uFlash; uniform vec3 uFlashC; varying float vAmp; varying vec2 vUv; varying vec3 vNv;
            void main(){
              float n = vn(vec2(vUv.x * 90.0 - uT * 1.5, vUv.y * 4.0)) * 0.6 + vn(vec2(vUv.x * 230.0 + uT, vUv.y * 9.0)) * 0.4;
              float heat = 0.3 + vAmp * 1.5 + uKick * 0.45 + uChaos * 0.2;
              float crust = smoothstep(0.38, 0.58, n) * clamp(1.5 - heat, 0.0, 1.0);
              vec3 hot = mix(vec3(0.95, 0.2, 0.01), vec3(1.0, 0.62, 0.06), clamp(heat - 0.25, 0.0, 1.0));
              hot = mix(hot, vec3(1.0, 0.92, 0.55), clamp(heat - 1.4, 0.0, 1.0));
              hot = mix(hot, uFlashC * vec3(1.0, 0.8, 0.6), uFlash * 0.25);
              float glowLines = smoothstep(0.75, 1.0, n);
              vec3 c = mix(hot * (0.85 + 0.3 * glowLines), vec3(0.07, 0.02, 0.02) + hot * 0.12, crust);
              c += vec3(1.0, 0.45, 0.05) * pow(1.0 - abs(vNv.z), 2.0) * 0.35 * (1.0 - crust);
              gl_FragColor = vec4(c, 1.0);
            }`,
        });
        tube = F.Tube(T, wave, tubeMat, 14, 0.085);
        ringGroup.add(tube);
        // obsidian thorns
        const tg = new T.ConeGeometry(0.07, 1, 5).translate(0, 0.5, 0);
        thornHeat = new Float32Array(NTH);
        F.instAttrs(T, tg, NTH, { aHeat: thornHeat });
        const tmat = F.patch(new T.MeshStandardMaterial({ color: 0x0d0809, roughness: 0.22, metalness: 0.6, envMap: env, envMapIntensity: 1.3, fog: false }), {
          key: 'hell-thorn', vertexHead: 'attribute float aHeat; varying float vTip, vHeat;\n', vertex: 'vTip = position.y; vHeat = aHeat;',
          fragHead: 'varying float vTip, vHeat;\n', emissive: 'totalEmissiveRadiance += vec3(1.0, 0.33, 0.05) * smoothstep(0.45, 1.0, vTip) * (0.25 + vHeat * 2.2);',
        });
        thorns = new T.InstancedMesh(tg, tmat, NTH);
        thorns.frustumCulled = false;
        ringGroup.add(thorns);
        // the eye
        eyeMat = new T.ShaderMaterial({
          fog: false,
          uniforms: { uT: fx.uniforms.uT, uSlit: { value: 0.12 }, uOpen: { value: 0.78 }, uHit: { value: 0 }, uHitC: { value: new T.Color(1, 0.5, 0.1) }, uGlow: { value: 0 } },
          vertexShader: 'varying vec3 vP, vNv; void main(){ vP = position; vNv = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: `uniform float uT, uSlit, uOpen, uHit, uGlow; uniform vec3 uHitC; varying vec3 vP, vNv;
            void main(){
              vec3 d = normalize(vP);
              float ang = acos(clamp(d.z, -1.0, 1.0)), a = atan(d.y, d.x);
              float irisR = 0.68;
              vec3 col;
              if (ang < irisR) {
                float rr = ang / irisR;
                float streak = 0.5 + 0.5 * sin(a * 31.0 + rr * 5.0 + sin(a * 5.0 + uT) * 2.0);
                col = mix(vec3(1.0, 0.92, 0.35), vec3(0.95, 0.25, 0.02), smoothstep(0.1, 0.9, rr)) * (0.75 + 0.45 * streak);
                col = mix(col, uHitC * 1.2, 0.45 * uHit);
                col *= 1.0 - smoothstep(0.82, 1.0, rr) * 0.85;
                float pr = length(vec2(d.x / max(0.03, uSlit), d.y / 0.5));
                col += vec3(1.0, 0.35, 0.0) * smoothstep(1.35, 1.0, pr) * 0.5;
                col = mix(col, vec3(0.0), smoothstep(1.0, 0.86, pr));
                col *= 1.0 + uGlow * 0.8;
              } else {
                float veins = smoothstep(0.86, 1.0, sin(a * 9.0 + sin(ang * 14.0 + a * 3.0) * 1.5)) * smoothstep(1.6, irisR, ang);
                col = vec3(0.3, 0.035, 0.03) + vec3(0.9, 0.12, 0.04) * veins * 0.8 + vec3(0.6, 0.15, 0.0) * smoothstep(irisR + 0.4, irisR, ang) * 0.5;
              }
              float open = uOpen * (1.0 - d.x * d.x * 0.7);
              float lidM = smoothstep(open - 0.02, open + 0.02, abs(d.y));
              vec3 lidC = vec3(0.1, 0.03, 0.025) * (0.7 + 0.3 * step(0.5, fract(d.x * 9.0 + floor(d.y * 9.0) * 0.5)));
              lidC += vec3(0.9, 0.22, 0.02) * (1.0 - smoothstep(0.0, 0.07, abs(abs(d.y) - open))) * 0.8;
              col = mix(col, lidC, lidM);
              col += vec3(1.0, 0.3, 0.05) * pow(1.0 - max(0.0, vNv.z), 2.5) * 0.5;
              gl_FragColor = vec4(col, 1.0);
            }`,
        });
        eye = new T.Mesh(new T.SphereGeometry(0.6, 48, 32), eyeMat);
        ringGroup.add(eye);
        const socket = new T.Mesh(new T.TorusGeometry(0.66, 0.09, 10, 48), new T.MeshStandardMaterial({ color: 0x1a0a08, roughness: 0.35, metalness: 0.5, envMap: env, fog: false }));
        socket.position.z = 0.05;
        ringGroup.add(socket);
        glowSpr = new T.Sprite(new T.SpriteMaterial({ map: F.glowTexture(T), color: 0xff6a20, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.35, fog: false }));
        glowSpr.scale.set(6.5, 6.5, 1); glowSpr.position.z = -0.8;
        ringGroup.add(glowSpr);
        halos = F.Halos(T, ringGroup, 0xff7a30, 6, 0.016);
      }

      const _r = {};
      function updateRing(t, dt, st) {
        if (!_r.m) Object.assign(_r, { m: new T.Matrix4(), q: new T.Quaternion(), s: new T.Vector3(), p: new T.Vector3(), e: new T.Euler() });
        const { m, q, s, p, e } = _r, M = wave.M;
        for (let k = 0; k < NTH; k++) {
          const i = Math.floor((k / NTH) * M), th = (i / M) * U.TAU;
          const amp = Math.min(1, Math.abs(wave.dr[i]) + 0.5 * Math.abs(wave.dz[i]));
          const r = F.RR + wave.dr[i] + 0.06;
          e.set(0, 0, th - Math.PI / 2); q.setFromEuler(e);
          s.set(1 + amp * 0.8, 0.14 + amp * 1.25 + 0.12 * wave.chaos * (0.5 + 0.5 * Math.sin(k * 2.3 + t * 9)) + 0.05 * (k % 2), 1 + amp * 0.8);
          m.compose(p.set(Math.cos(th) * r, Math.sin(th) * r, wave.dz[i]), q, s);
          thorns.setMatrixAt(k, m);
          thornHeat[k] = amp + 0.3 * wave.kick;
        }
        thorns.instanceMatrix.needsUpdate = true;
        thorns.geometry.attributes.aHeat.needsUpdate = true;
        const u = tubeMat.uniforms;
        u.uKick.value = wave.kick; u.uChaos.value = wave.chaos; u.uFlash.value = Math.min(1, wave.hitFlash);
        u.uFlashC.value.setRGB(wave.flash[0], wave.flash[1], wave.flash[2]);
        ringGroup.rotation.set(0.25 * Math.sin(t * 0.37) + 0.14 * wave.chaos * Math.sin(t * 7), 0.32 * Math.sin(t * 0.29 + 1), 0);
        ringGroup.scale.setScalar(1 + 0.08 * wave.kick);
        // the eye looks towards the last drum hit, then drifts back to you
        look.hold -= dt;
        if (look.hold <= 0) { look.tx *= Math.exp(-dt * 1.5); look.ty *= Math.exp(-dt * 1.5); }
        look.x += (look.tx - look.x) * (1 - Math.exp(-dt * 12)); look.y += (look.ty - look.y) * (1 - Math.exp(-dt * 12));
        eye.rotation.set(look.x, look.y, 0);
        blink.t += dt; blink.next -= dt;
        if (blink.next <= 0) { blink.t = 0; blink.next = U.rand(3, 7); }
        const bl = blink.t < 0.2 ? Math.sin((blink.t / 0.2) * Math.PI) : 0;
        const eu = eyeMat.uniforms;
        eu.uOpen.value = (0.74 + 0.14 * wave.kick) * (1 - bl);
        eu.uSlit.value = 0.1 + 0.32 * Math.min(1, wave.kick) + 0.1 * wave.chaos;
        eu.uHit.value = wave.orbFlash; eu.uHitC.value.setRGB(wave.orbCol[0], wave.orbCol[1], wave.orbCol[2]);
        eu.uGlow.value = wave.kick + wave.orbFlash * 0.5;
        eye.scale.setScalar(1 + 0.12 * wave.kick);
        glowSpr.material.opacity = 0.25 + 0.4 * wave.kick + 0.25 * wave.chaos;
        halos.update(dt);
      }

      // ------------------------------------------------------------- events
      const tv = {};
      function ahead(p, min, max) {
        if (!tv.a) { tv.a = new T.Vector3(); tv.f = new T.Vector3(); }
        const d = tv.a.subVectors(p, camera.position), len = d.length();
        if (len < min || len > max) return false;
        return d.dot(tv.f.set(0, 0, -1).applyQuaternion(camera.quaternion)) / len > 0.3;
      }
      const gv = {};
      function erupt(pi, v) {
        if (!gv.p) gv.p = new T.Vector3();
        for (const g of geysers) {
          if (g.pad !== pi || !ahead(gv.p.set(g.x, 0, g.z), 8, 380)) continue;
          for (let k = 0; k < 30; k++) {
            const hot = Math.random();
            drops.spawn(g.x + U.rand(-1.5, 1.5), 0.5, g.z + U.rand(-1.5, 1.5), U.rand(-6, 6), U.rand(24, 46) * (0.6 + 0.5 * v), U.rand(-6, 6), U.rand(1.2, 2), U.rand(1.6, 3.2), 1, 0.35 + 0.5 * hot, 0.05 + 0.2 * hot, 32, 0.2);
          }
        }
      }
      function breathe(pi, v, crash) {
        for (const o of idols) {
          if (!(o.pad === pi || (crash && Math.random() < 0.35)) || !ahead(o.mouth, 15, 450)) continue;
          const sp = 30 + 20 * v;
          for (let k = 0; k < 42; k++) {
            const j = 0.22;
            fire.spawn(o.mouth.x, o.mouth.y, o.mouth.z, (o.dir.x + U.rand(-j, j)) * sp, (o.dir.y + U.rand(-j, j * 1.5)) * sp, (o.dir.z + U.rand(-j, j)) * sp, U.rand(0.7, 1.2), U.rand(3, 6), 1, U.rand(0.3, 0.7), 0.06, -8, 1.4);
          }
        }
      }
      function emberBurst(v) {
        if (!tv.b) tv.b = new T.Vector3();
        const f = tv.b.set(0, 0, -1).applyQuaternion(camera.quaternion);
        for (let k = 0; k < 30 * v; k++) {
          const d = U.rand(10, 60), x = camera.position.x + f.x * d + U.rand(-25, 25), z = camera.position.z + f.z * d + U.rand(-25, 25);
          embers.spawn(x, Math.max(0.5, hmap(x, z) + 0.5), z, U.rand(-2, 2), U.rand(8, 18), U.rand(-2, 2), U.rand(1.2, 2.2), U.rand(0.8, 1.6), 1, U.rand(0.45, 0.8), 0.1, -1, 0.6);
        }
      }
      function ambient(dt, st) {
        if (!tv.c) tv.c = new T.Vector3();
        const f = tv.c.set(0, 0, -1).applyQuaternion(camera.quaternion);
        emberAcc += dt * (40 + 60 * st.energy);
        while (emberAcc >= 1) {
          emberAcc -= 1;
          const d = U.rand(4, 90), x = camera.position.x + f.x * d + U.rand(-40, 40), z = camera.position.z + f.z * d + U.rand(-40, 40);
          const y = camera.position.y + U.rand(-25, 8);
          embers.spawn(x, y, z, U.rand(-1.5, 1.5), U.rand(2, 6), U.rand(-1.5, 1.5), U.rand(2.5, 4.5), U.rand(0.5, 1.2), 1, U.rand(0.35, 0.7), 0.08, -0.6, 0.3);
          if (Math.random() < 0.25) ash.spawn(x, camera.position.y + U.rand(0, 25), z, U.rand(-1, 1), U.rand(-2.5, -1), U.rand(-1, 1), 5, U.rand(0.5, 0.9), 0.3, 0.27, 0.26, 0, 0.1);
        }
      }
      function lightning(v) {
        const x0 = W * U.rand(0.08, 0.92), x1 = x0 + W * U.rand(-0.2, 0.2), y1 = H * U.rand(0.42, 0.72);
        const pts = [[x0, -10], [x1, y1]];
        const jag = (a, b, depth, out) => {
          if (depth === 0) { out.push(b); return; }
          const m = [(a[0] + b[0]) / 2 + U.rand(-1, 1) * Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.22, (a[1] + b[1]) / 2];
          jag(a, m, depth - 1, out); jag(m, b, depth - 1, out);
        };
        const main = [pts[0]]; jag(pts[0], pts[1], 6, main);
        const branches = [];
        for (let k = 0; k < 3; k++) {
          const s = main[Math.floor(U.rand(0.2, 0.7) * main.length)];
          const e = [s[0] + U.rand(-0.15, 0.15) * W, s[1] + U.rand(0.08, 0.2) * H], b = [s];
          jag(s, e, 4, b); branches.push(b);
        }
        bolts.push({ main, branches, age: 0, life: 0.38 + 0.1 * v });
        if (bolts.length > 4) bolts.shift();
        skyFlash = Math.min(1.2, skyFlash + 0.7 + 0.4 * v);
      }

      // --------------------------------------------------------------- 2D
      function makePop(word) {
        const fs = Math.round(H * 0.09);
        const font = `900 ${fs}px Georgia, "Times New Roman", serif`;
        const m = document.createElement('canvas').getContext('2d'); m.font = font;
        const tw = m.measureText(word).width;
        const c = document.createElement('canvas'); c.width = Math.ceil(tw + fs * 1.4); c.height = Math.ceil(fs * 2.1);
        const g = c.getContext('2d');
        const x0 = fs * 0.7, base = fs * 1.55;
        // flame tongues licking up from the letters
        for (let x = x0; x < x0 + tw; x += fs * 0.22) {
          const h = fs * U.rand(0.45, 0.95), w = fs * U.rand(0.16, 0.26), cx = x + U.rand(-4, 4), top = base - fs * 0.75 - h;
          const gr = g.createLinearGradient(0, top, 0, base - fs * 0.5);
          gr.addColorStop(0, 'rgba(255,90,10,0)'); gr.addColorStop(0.6, 'rgba(255,120,20,0.55)'); gr.addColorStop(1, 'rgba(255,200,60,0.8)');
          g.fillStyle = gr;
          g.beginPath(); g.moveTo(cx - w, base - fs * 0.5);
          g.quadraticCurveTo(cx - w * 0.9, top + h * 0.4, cx + U.rand(-w, w) * 0.5, top);
          g.quadraticCurveTo(cx + w * 0.9, top + h * 0.45, cx + w, base - fs * 0.5); g.fill();
        }
        g.font = font; g.textBaseline = 'alphabetic';
        g.lineJoin = 'round';
        g.shadowColor = 'rgba(255,70,0,0.95)'; g.shadowBlur = fs * 0.45;
        g.lineWidth = fs * 0.14; g.strokeStyle = '#3a0400'; g.strokeText(word, x0, base);
        g.shadowBlur = 0;
        const gr = g.createLinearGradient(0, base - fs * 0.75, 0, base);
        gr.addColorStop(0, '#fff7c8'); gr.addColorStop(0.35, '#ffd040'); gr.addColorStop(0.7, '#ff6a10'); gr.addColorStop(1, '#b81000');
        g.fillStyle = gr; g.fillText(word, x0, base);
        return c;
      }
      function drawBolts(ctx, dt) {
        const s = H / 1080;
        for (let i = bolts.length - 1; i >= 0; i--) {
          const b = bolts[i];
          b.age += dt;
          if (b.age > b.life) { bolts.splice(i, 1); continue; }
          const k = b.age / b.life, flick = b.age < 0.05 || (b.age > 0.1 && b.age < 0.15) ? 1 : 0.45 * (1 - k);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineJoin = 'round'; ctx.lineCap = 'round';
          const line = (pts, w, col) => { ctx.lineWidth = w; ctx.strokeStyle = col; ctx.beginPath(); pts.forEach((p, j) => (j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); };
          ctx.shadowColor = 'rgba(255,120,220,0.9)'; ctx.shadowBlur = 28 * s;
          line(b.main, 16 * s, `rgba(255,110,200,${0.4 * flick})`);
          for (const br of b.branches) line(br, 8 * s, `rgba(255,110,200,${0.25 * flick})`);
          ctx.shadowBlur = 0;
          line(b.main, 4.5 * s, `rgba(255,250,255,${flick})`);
          for (const br of b.branches) line(br, 2.4 * s, `rgba(255,240,255,${0.8 * flick})`);
          ctx.restore();
        }
      }
      function buildVignette() {
        vignette = document.createElement('canvas'); vignette.width = W; vignette.height = H;
        const g = vignette.getContext('2d');
        const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.56);
        gr.addColorStop(0, 'rgba(20,0,0,0)'); gr.addColorStop(1, 'rgba(25,0,0,0.75)');
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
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
          ringGroup.position.z = W / H < 1.4 ? -9 : -7;
          const px = RH / 720;
          embers.mat.uniforms.uPx.value = fire.mat.uniforms.uPx.value = drops.mat.uniforms.uPx.value = ash.mat.uniforms.uPx.value = px;
          wispMat.uniforms.uPx.value = px;
          buildVignette();
          pops.clear();
        },
        enter() {},
        hit(ev, st) {
          if (failed) return;
          const col = wave.hit(ev, st);
          fx.hit(ev);
          const v = ev.vel, pi = F.padIdx(ev.pad);
          // the eye glances towards where this drum's wave starts on the ring
          const th = F.PAD_ANGLE[ev.pad] != null ? F.PAD_ANGLE[ev.pad] : 0;
          if (ev.group !== 'hat' || ev.pad === 'hihat') { look.tx = -0.42 * Math.sin(th); look.ty = 0.5 * Math.cos(th); look.hold = 0.5; }
          switch (ev.group) {
            case 'kick': halos.add(0.8 * v, col); flight.shake = Math.max(flight.shake, 0.6 + 0.8 * v); emberBurst(v); erupt(pi, v); break;
            case 'snare': erupt(pi, v); breathe(pi, v, false); break;
            case 'tom': erupt(pi, v); breathe(pi, v, false); if (ev.pad === 'tom3') halos.add(0.5 * v, col); break;
            case 'hat': if (ev.pad === 'hhpedal') { blink.t = 0; blink.next = U.rand(3, 7); } break;
            case 'cymbal':
              halos.add(1, col);
              lightning(v); if (Math.random() < 0.4) lightning(v * 0.7);
              erupt(pi, v); breathe(pi, v, true);
              pops.spawn(makePop(U.pick(WORDS)), clock, W, H);
              break;
          }
        },
        choke(ev) { if (ev && (ev.group === 'cymbal' || ev.group === 'ride')) wave.choke(); },
        update(dt, st) {
          if (failed) return;
          clock += dt;
          const t = clock;
          fx.update(dt, t, st, 4.5);
          skyFlash *= Math.exp(-dt * 6);
          skyMat.uniforms.uFlash.value = skyFlash;
          hemi.intensity = 1.15 + 2.2 * skyFlash;
          hemi.color.setRGB(0.35 + 0.5 * skyFlash, 0.09 + 0.45 * skyFlash, 0.06 + 0.7 * skyFlash, T.SRGBColorSpace);
          for (const g of volcGlows) g.material.opacity = 0.55 + 0.3 * fx.uniforms.uKick.value + 0.4 * fx.uniforms.uBurst.value + 0.05 * Math.sin(t * 3 + g.id);
          flight.update(dt, st, wave.kick, W, H);
          wave.update(dt, t);
          tube.userData.update();
          updateRing(t, dt, st);
          ambient(dt, st);
          embers.update(dt); fire.update(dt); drops.update(dt); ash.update(dt);
        },
        draw(ctx, st) {
          if (failed) { F.drawFail(ctx, W, H, 'Hellscape', failed, '#1a0404', '#ffb080'); return; }
          const c = F.renderTo(R, scene, camera, RW, RH, T.NoToneMapping);
          ctx.globalCompositeOperation = 'source-over';
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(c, 0, 0, W, H);
          drawBolts(ctx, st.dt);
          if (vignette) ctx.drawImage(vignette, 0, 0, W, H);
          pops.draw(ctx, st.dt, H);
        },
      };
    },
  });
})(window.DV);
