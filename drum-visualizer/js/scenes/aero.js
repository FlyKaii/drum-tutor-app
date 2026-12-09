// 13. Aero Dream: a glossy early-2000s "Frutiger Aero" world (rolling green hills, shiny water,
//   soap bubbles, puffy clouds and glowing light ribbons) that the camera flies through on an
//   endless loop. A glass ring waveform floats in the centre of the screen and plays along with
//   the kit. Crashes throw chunky glossy 2000s stickers ("WICKED!") on screen.
(function (DV) {
  const U = DV.util;
  const smooth = (a, b, x) => { const t = U.clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const wrapA = (a) => { a = (a + Math.PI) % U.TAU; if (a < 0) a += U.TAU; return a - Math.PI; };

  // Rolling hills; water sits at y = 0, so negative heights are lakes.
  function height(x, z) {
    let n = 0.5 * Math.sin(x * 0.012 + 1.3) * Math.cos(z * 0.01 - 0.7)
      + 0.3 * Math.sin(x * 0.027 - z * 0.021 + 2.0)
      + 0.2 * Math.cos(x * 0.05 + z * 0.043)
      + 0.08 * Math.sin(x * 0.11 - z * 0.09 + 0.5);
    const h = 26 * n + 5;
    return h > 0 ? h : h * 0.6;
  }

  // Where on the ring (radians, 0 = right, counter-clockwise) each pad's waves start.
  const PAD_ANGLE = {
    kick: -Math.PI / 2, snare: Math.PI * 0.85, tom1: Math.PI * 0.62, tom2: Math.PI * 0.38, tom3: Math.PI * 0.15,
    hihat: Math.PI * 1.1, hhpedal: -Math.PI * 0.7, crash1: Math.PI * 0.75, crash2: Math.PI * 0.25,
    ride: -Math.PI * 0.12, aux: -Math.PI * 0.3,
  };
  const WORDS = ['WICKED!', 'MEGA!', 'FRESH!', 'SICK!', 'WOOHOO!', 'TOTALLY!', 'EPIC!', 'YEAH!', 'SWEET!', 'AWESOME!', 'BOOM!'];

  function canvasTex(T, w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    return t;
  }

  const SKY_GLSL = `
    uniform vec3 uZen, uHor, uSunCol; uniform vec3 uSun;
    vec3 skyCol(vec3 d) {
      float h = d.y;
      vec3 c = mix(uHor, uZen, pow(smoothstep(-0.02, 0.75, h), 0.8));
      c = mix(c, uHor * 0.92, smoothstep(0.0, -0.25, h));
      float s = max(dot(d, uSun), 0.0);
      c += uSunCol * (pow(s, 6.0) * 0.22 + pow(s, 64.0) * 0.6);
      c += vec3(1.0) * smoothstep(0.9993, 0.9997, s) * 6.0;
      return c;
    }`;

  DV.registerScene({
    id: 'aero',
    name: 'Aero Dream',
    desc: 'Fly through a glossy 2000s bubble world while a glass ring waveform plays along',
    create() {
      let W = 1, H = 1, failed = '', built = false;
      let T, renderer, scene, camera, curve, sunDir, skyUniforms;
      let ring, tube, tubePos, tubeNrm, bars, orb, glowSpr, halos = [];
      let bubbles, bubbleFade, bubbleData = [], sparkles, sparkMat, ribbons = [], waterMat, clouds = [];
      let tubeMat, barMat, orbMat;
      const M = 240, K = 14, NB = 96;
      const dr = new Float32Array(M), dz = new Float32Array(M), barCol = new Float32Array(NB * 3);
      const packets = [], pops = [];
      let u = 0, speed = 1, bank = 0, kick = 0, chaos = 0, shimmer = 0, ribbonBoost = 0, flare = 0, orbFlash = 0, twist = 0;
      let lastPop = -10, clock = 0, rippleIdx = 0;
      const prevCam = { x: 0, y: 0, z: 0 }, camVel = { x: 0, y: 0, z: 0 };
      const orbColor = { r: 0.5, g: 0.9, b: 1 }, flashCol = { r: 0, g: 0.58, b: 1 };
      let hitFlash = 0;

      // ------------------------------------------------------------- build
      function build() {
        built = true;
        if (!window.THREE) { failed = 'Three.js failed to load'; return; }
        T = window.THREE;
        try {
          renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        } catch (e) { failed = 'WebGL is not available on this computer'; return; }
        renderer.setPixelRatio(1);
        renderer.outputColorSpace = T.SRGBColorSpace;
        renderer.toneMapping = T.NoToneMapping; // keep the colours candy-bright

        scene = new T.Scene();
        scene.fog = new T.FogExp2(0xa9dcff, 0.0024);
        camera = new T.PerspectiveCamera(55, 16 / 9, 0.1, 3000);
        scene.add(camera);
        sunDir = new T.Vector3(0.55, 0.32, -0.77).normalize();
        skyUniforms = {
          uZen: { value: new T.Color(0x0f5fd8) }, uHor: { value: new T.Color(0xa9dcff) },
          uSunCol: { value: new T.Color(0xfff2c8) }, uSun: { value: sunDir },
        };

        buildSky();
        buildEnvMap();
        buildLand();
        buildWater();
        buildPath();
        buildTrees();
        buildBubbles();
        buildSparkles();
        buildRibbons();
        buildRing();
        DV._aeroU = (x) => { u = x; }; // test hooks: jump along the flight path, hold a colour flash
        DV._aeroFlash = (r, g, b) => { hitFlash = 1e3; flashCol.r = r; flashCol.g = g; flashCol.b = b; };

        scene.add(new T.HemisphereLight(0xbfe6ff, 0x3f8f2a, 0.8));
        const sun = new T.DirectionalLight(0xfff4dc, 2.0);
        sun.position.copy(sunDir).multiplyScalar(100);
        scene.add(sun);
      }

      function skyMaterial() {
        return new T.ShaderMaterial({
          side: T.BackSide, depthWrite: false, fog: false, uniforms: skyUniforms,
          vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
          fragmentShader: SKY_GLSL + `varying vec3 vD;
            void main(){ gl_FragColor = vec4(skyCol(normalize(vD)), 1.0);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }`,
        });
      }

      function cloudTexture(seed) {
        return canvasTex(T, 256, 128, (g, w, h) => {
          let r = seed;
          const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
          for (let i = 0; i < 34; i++) {
            const x = w * (0.18 + 0.64 * rnd()), y = h * (0.42 + 0.3 * rnd() - 0.25 * Math.sin(Math.PI * (x / w)));
            const rad = h * (0.12 + 0.2 * rnd()) * (0.6 + 0.8 * Math.sin(Math.PI * (x / w)));
            const gr = g.createRadialGradient(x, y, 0, x, y, rad);
            gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, U.TAU); g.fill();
          }
          g.globalCompositeOperation = 'source-atop';
          const sh = g.createLinearGradient(0, h * 0.3, 0, h);
          sh.addColorStop(0, 'rgba(160,200,235,0)'); sh.addColorStop(1, 'rgba(140,180,225,0.55)');
          g.fillStyle = sh; g.fillRect(0, 0, w, h);
        });
      }

      function buildSky() {
        scene.add(new T.Mesh(new T.SphereGeometry(2000, 48, 24), skyMaterial()));
        const tex = [cloudTexture(11), cloudTexture(2024), cloudTexture(777)];
        for (let i = 0; i < 46; i++) {
          const m = new T.SpriteMaterial({ map: tex[i % 3], transparent: true, depthWrite: false, fog: false, opacity: U.rand(0.75, 1) });
          const s = new T.Sprite(m);
          const a = Math.random() * U.TAU, r = U.rand(250, 1100), y = U.rand(70, 220) * (r / 700 + 0.3);
          s.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
          const sc = U.rand(90, 220) * (0.6 + r / 1100);
          s.scale.set(sc * 2, sc, 1);
          s.userData.drift = U.rand(1, 4);
          scene.add(s); clouds.push(s);
        }
      }

      function buildEnvMap() {
        // Reflections for every glossy thing: the same sky, a bright sun, a few clouds and green ground.
        const es = new T.Scene();
        es.add(new T.Mesh(new T.SphereGeometry(50, 48, 24), skyMaterial()));
        const ground = new T.Mesh(new T.CircleGeometry(48, 32), new T.MeshBasicMaterial({ color: 0x5fbf3a }));
        ground.rotation.x = -Math.PI / 2; ground.position.y = -3; es.add(ground);
        const sunDisc = new T.Mesh(new T.CircleGeometry(2.5, 24), new T.MeshBasicMaterial({ color: 0xffffff }));
        sunDisc.position.copy(sunDir).multiplyScalar(45); sunDisc.lookAt(0, 0, 0); es.add(sunDisc);
        for (let i = 0; i < 6; i++) {
          const c = new T.Mesh(new T.PlaneGeometry(14, 5), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, side: T.DoubleSide }));
          const a = i * 1.1; c.position.set(Math.cos(a) * 40, 14 + (i % 3) * 5, Math.sin(a) * 40); c.lookAt(0, 0, 0); es.add(c);
        }
        const pm = new T.PMREMGenerator(renderer);
        scene.environment = pm.fromScene(es, 0.01).texture;
        pm.dispose();
      }

      function buildLand() {
        const N = 220, S = 1800;
        const geo = new T.PlaneGeometry(S, S, N, N);
        geo.rotateX(-Math.PI / 2);
        const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
        const lime = new T.Color(0x7fdc12), deep = new T.Color(0x0f7a2c), sand = new T.Color(0xf5e08a), sea = new T.Color(0x2fb6c9), c = new T.Color();
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), z = pos.getZ(i), h = height(x, z);
          pos.setY(i, h);
          const n = 0.5 + 0.5 * Math.sin(x * 0.21 + z * 0.17) * Math.cos(z * 0.13 - x * 0.07);
          c.copy(deep).lerp(lime, U.clamp(smooth(0, 26, h) * 0.85 + n * 0.25));
          c.lerp(sand, smooth(1.3, 0.4, h));
          c.lerp(sea, smooth(0, -3, h));
          col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
        }
        geo.setAttribute('color', new T.BufferAttribute(col, 3));
        geo.computeVertexNormals();
        // soft grass speckle, multiplied over the vertex colours
        const grass = canvasTex(T, 256, 256, (g, w, h) => {
          g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
          for (let i = 0; i < 2600; i++) {
            const v = Math.random();
            g.fillStyle = v < 0.5 ? `rgba(40,110,20,${U.rand(0.05, 0.16)})` : `rgba(255,255,200,${U.rand(0.05, 0.14)})`;
            g.fillRect(Math.random() * w, Math.random() * h, U.rand(1, 3), U.rand(2, 6));
          }
        });
        grass.wrapS = grass.wrapT = T.RepeatWrapping; grass.repeat.set(160, 160); grass.anisotropy = 8;
        const land = new T.Mesh(geo, new T.MeshStandardMaterial({ map: grass, vertexColors: true, roughness: 0.85, metalness: 0, envMapIntensity: 0.3 }));
        scene.add(land);
      }

      function buildWater() {
        const ripples = []; for (let i = 0; i < 6; i++) ripples.push(new T.Vector4(0, 0, -100, 0));
        waterMat = new T.ShaderMaterial({
          uniforms: Object.assign({
            uT: { value: 0 }, uRip: { value: ripples },
            uFog: { value: new T.Color(0xa9dcff) }, uFogD: { value: 0.0024 },
            uDeep: { value: new T.Color(0x0b8fd0) }, uShallow: { value: new T.Color(0x2fe6d6) },
          }, skyUniforms),
          vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
          fragmentShader: SKY_GLSL + `
            uniform float uT, uFogD; uniform vec4 uRip[6]; uniform vec3 uFog, uDeep, uShallow;
            varying vec3 vW;
            void main(){
              vec2 p = vW.xz; float t = uT;
              vec2 g = vec2(0.0);
              g += 0.05 * vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 0.35 + t * 1.3);
              g += 0.04 * vec2(-0.5, 0.86) * cos(dot(p, vec2(-0.5, 0.86)) * 0.52 + t * 1.7);
              g += 0.025 * vec2(0.95, -0.3) * cos(dot(p, vec2(0.95, -0.3)) * 1.1 + t * 2.3);
              g += 0.015 * vec2(-0.2, -0.98) * cos(dot(p, vec2(-0.2, -0.98)) * 2.3 + t * 3.1);
              for (int i = 0; i < 6; i++) {
                vec4 r = uRip[i]; float age = t - r.z;
                if (age < 0.0 || age > 6.0) continue;
                vec2 d = p - r.xy; float dist = length(d) + 0.001;
                float front = dist - age * 14.0;
                float env = exp(-front * front / 60.0) * exp(-age * 0.7) * r.w;
                g += (d / dist) * cos(front * 0.9) * env * 0.5;
              }
              vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
              vec3 V = normalize(cameraPosition - vW);
              float fr = 0.03 + 0.97 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
              vec3 R = reflect(-V, n); R.y = abs(R.y);
              vec3 base = mix(uShallow, uDeep, smoothstep(0.0, 0.6, 1.0 - V.y));
              vec3 c = mix(base, skyCol(R), fr);
              float s = max(dot(R, uSun), 0.0);
              c += vec3(1.0, 0.97, 0.88) * (pow(s, 300.0) * 4.0 + pow(s, 40.0) * 0.25);
              float dist = length(cameraPosition - vW);
              float f = 1.0 - exp(-pow(uFogD * dist, 2.0));
              c = mix(c, uFog, f);
              gl_FragColor = vec4(c, 1.0);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }`,
        });
        const water = new T.Mesh(new T.PlaneGeometry(5000, 5000, 1, 1), waterMat);
        water.rotation.x = -Math.PI / 2;
        scene.add(water);
      }

      function buildPath() {
        const pts = [];
        const NP = 18;
        for (let i = 0; i < NP; i++) {
          const s = (i / NP) * U.TAU;
          const x = 300 * Math.cos(s) + 70 * Math.cos(3 * s + 0.5), z = 230 * Math.sin(s) + 60 * Math.sin(2 * s);
          let top = 0;
          for (let a = 0; a < 8; a++) for (const rr of [0, 15, 30]) top = Math.max(top, height(x + Math.cos(a) * rr, z + Math.sin(a) * rr));
          const y = Math.max(top + 13, 14) + 7 * Math.sin(3 * s + 1);
          pts.push(new T.Vector3(x, y, z));
        }
        curve = new T.CatmullRomCurve3(pts, true, 'centripetal');
      }

      function buildTrees() {
        const spots = [];
        let tries = 0;
        while (spots.length < 260 && tries++ < 6000) {
          const x = U.rand(-800, 800), z = U.rand(-800, 800), h = height(x, z);
          if (h > 2.5 && h < 30) spots.push([x, h, z]);
        }
        const trunkG = new T.CylinderGeometry(0.35, 0.55, 1, 8); trunkG.translate(0, 0.5, 0);
        const trunks = new T.InstancedMesh(trunkG, new T.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.7 }), spots.length);
        const canopy = new T.InstancedMesh(new T.SphereGeometry(1, 16, 12), new T.MeshPhysicalMaterial({
          color: 0xffffff, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.9,
        }), spots.length * 3);
        const m = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3(), c = new T.Color();
        let ci = 0;
        spots.forEach(([x, h, z], i) => {
          const th = U.rand(3, 6);
          m.compose(p.set(x, h - 0.3, z), q.identity(), s.set(1, th, 1)); trunks.setMatrixAt(i, m);
          const n = U.randInt(1, 3), r0 = U.rand(2.4, 4.2);
          for (let k = 0; k < n; k++) {
            const r = r0 * (k ? 0.7 : 1);
            m.compose(p.set(x + (k ? U.rand(-1.6, 1.6) : 0), h + th + r * 0.6 + (k ? U.rand(0, 1.8) : 0), z + (k ? U.rand(-1.6, 1.6) : 0)), q.identity(), s.set(r, r * 0.9, r));
            canopy.setMatrixAt(ci, m);
            canopy.setColorAt(ci, c.setHSL(U.rand(0.24, 0.33), 0.85, U.rand(0.38, 0.5)));
            ci++;
          }
        });
        canopy.count = ci;
        scene.add(trunks, canopy);
      }

      function bubbleMaterial() {
        return new T.ShaderMaterial({
          transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uSun: { value: sunDir } },
          vertexShader: `attribute float aFade; varying vec3 vN, vV, vNV; varying float vF;
            void main(){
              mat4 m = modelMatrix * instanceMatrix; vec4 wp = m * vec4(position, 1.0);
              vN = normalize(mat3(m) * normal); vV = normalize(cameraPosition - wp.xyz); vNV = normalize(mat3(viewMatrix) * vN);
              vF = aFade; gl_Position = projectionMatrix * viewMatrix * wp;
            }`,
          fragmentShader: `uniform float uT; uniform vec3 uSun; varying vec3 vN, vV, vNV; varying float vF;
            void main(){
              vec3 N = normalize(vN), V = normalize(vV);
              float c = clamp(dot(N, V), 0.0, 1.0), fr = pow(1.0 - c, 2.2);
              vec3 irid = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + fr * 1.6 + uT * 0.04));
              vec3 R = reflect(-V, N);
              float spec = pow(max(dot(R, uSun), 0.0), 80.0) * 1.5;
              float hl = smoothstep(0.86, 0.93, dot(normalize(vNV), normalize(vec3(-0.45, 0.55, 0.7))));
              float hl2 = smoothstep(0.95, 0.99, dot(normalize(vNV), normalize(vec3(0.5, -0.5, 0.7)))) * 0.5;
              vec3 col = mix(vec3(0.35, 0.75, 1.0), irid, 0.6) * (0.6 + fr) + vec3(1.0) * (spec + hl + hl2);
              float a = clamp(fr * 0.9 + 0.05 + hl * 0.85 + hl2 + spec, 0.0, 1.0) * vF;
              gl_FragColor = vec4(col, a);
            }`,
        });
      }

      function buildBubbles() {
        const NBUB = 170, NBURST = 140;
        const geo = new T.SphereGeometry(1, 36, 22);
        bubbleFade = new T.InstancedBufferAttribute(new Float32Array(NBUB + NBURST), 1);
        geo.setAttribute('aFade', bubbleFade);
        bubbles = new T.InstancedMesh(geo, bubbleMaterial(), NBUB + NBURST);
        bubbles.frustumCulled = false;
        bubbles.renderOrder = 2;
        const p = new T.Vector3(), side = new T.Vector3(), tan = new T.Vector3();
        for (let i = 0; i < NBUB; i++) {
          const s = Math.random();
          curve.getPointAt(s, p); curve.getTangentAt(s, tan);
          side.set(-tan.z, 0, tan.x).normalize();
          const off = U.rand(-45, 45) * (Math.random() < 0.3 ? 0.25 : 1);
          bubbleData.push({
            x: p.x + side.x * off, y: Math.max(p.y + U.rand(-14, 16), height(p.x + side.x * off, p.z + side.z * off) + 4), z: p.z + side.z * off,
            r: U.rand(0.8, 4.5) * (Math.random() < 0.1 ? 2 : 1), ph: Math.random() * U.TAU, vx: 0, vy: 0, vz: 0, life: -1, burst: false, fade: 1,
          });
        }
        for (let i = 0; i < NBURST; i++) bubbleData.push({ x: 0, y: -999, z: 0, r: 0, ph: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, burst: true, fade: 0 });
        scene.add(bubbles);
      }

      function buildSparkles() {
        const n = 1100, pos = new Float32Array(n * 3), ph = new Float32Array(n);
        const p = new T.Vector3();
        for (let i = 0; i < n; i++) {
          curve.getPointAt(Math.random(), p);
          pos[i * 3] = p.x + U.rand(-60, 60); pos[i * 3 + 1] = p.y + U.rand(-15, 30); pos[i * 3 + 2] = p.z + U.rand(-60, 60);
          ph[i] = Math.random() * 6;
        }
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(pos, 3));
        g.setAttribute('aPhase', new T.BufferAttribute(ph, 1));
        sparkMat = new T.ShaderMaterial({
          transparent: true, depthWrite: false, blending: T.AdditiveBlending,
          uniforms: { uT: { value: 0 }, uTw: { value: 0 }, uPx: { value: 1 } },
          vertexShader: `attribute float aPhase; uniform float uT, uTw, uPx; varying float vA;
            void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0);
              float tw = 0.5 + 0.5 * sin(uT * (1.5 + aPhase) + aPhase * 10.0);
              tw = pow(tw, 3.0);
              vA = (0.15 + 0.85 * tw) * (0.35 + uTw);
              gl_PointSize = uPx * (0.6 + 1.6 * tw + uTw) * (40.0 / max(1.0, -mv.z));
              gl_Position = projectionMatrix * mv; }`,
          fragmentShader: `varying float vA;
            void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c);
              float core = pow(max(0.0, 1.0 - d * 2.0), 3.0);
              float cr = max(0.0, 1.0 - abs(c.x) * 14.0) * max(0.0, 1.0 - abs(c.y) * 2.0) + max(0.0, 1.0 - abs(c.y) * 14.0) * max(0.0, 1.0 - abs(c.x) * 2.0);
              float a = (core + cr * 0.7) * vA;
              gl_FragColor = vec4(vec3(0.9, 0.98, 1.0) * a, a); }`,
        });
        sparkles = new T.Points(g, sparkMat);
        sparkles.frustumCulled = false;
        scene.add(sparkles);
      }

      function buildRibbons() {
        const defs = [
          { R: 360, Y: 70, a0: 0.2, span: 2.6, w: 22, c1: 0x9dffb0, c2: 0xffffff, ph: 0 },
          { R: 300, Y: 95, a0: 2.4, span: 2.2, w: 16, c1: 0x7fe8ff, c2: 0xffffff, ph: 1 },
          { R: 420, Y: 60, a0: 4.2, span: 2.4, w: 26, c1: 0xc6ff7a, c2: 0x9ff3ff, ph: 2 },
          { R: 250, Y: 120, a0: 5.4, span: 1.8, w: 12, c1: 0xffffff, c2: 0x7fe8ff, ph: 3 },
          { R: 380, Y: 50, a0: 3.2, span: 1.6, w: 18, c1: 0x7fffd4, c2: 0xffffff, ph: 4 },
        ];
        for (const d of defs) {
          const N = 160, pos = [], uv = [], idx = [];
          const P = (i) => {
            const a = d.a0 + (i / N) * d.span;
            const r = d.R + 40 * Math.sin(i * 0.05 + d.ph);
            return new T.Vector3(Math.cos(a) * r, d.Y + 22 * Math.sin(a * 2.3 + d.ph), Math.sin(a) * r);
          };
          for (let i = 0; i <= N; i++) {
            const p = P(i), tn = P(Math.min(N, i + 1)).sub(P(Math.max(0, i - 1))).normalize();
            const side = new T.Vector3().crossVectors(tn, new T.Vector3(0, 1, 0)).normalize();
            const tw = Math.sin(i * 0.04 + d.ph) * 1.1;
            side.applyAxisAngle(tn, tw).multiplyScalar(d.w / 2);
            pos.push(p.x - side.x, p.y - side.y, p.z - side.z, p.x + side.x, p.y + side.y, p.z + side.z);
            uv.push(i / N, 0, i / N, 1);
            if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
          }
          const g = new T.BufferGeometry();
          g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
          g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
          g.setIndex(idx);
          const mat = new T.ShaderMaterial({
            transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false,
            uniforms: { uT: { value: 0 }, uI: { value: 0.5 }, uC1: { value: new T.Color(d.c1) }, uC2: { value: new T.Color(d.c2) }, uPh: { value: d.ph } },
            vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
            fragmentShader: `uniform float uT, uI, uPh; uniform vec3 uC1, uC2; varying vec2 vUv;
              void main(){
                float edge = pow(sin(vUv.y * 3.14159), 2.0);
                float core = pow(sin(vUv.y * 3.14159), 24.0);
                float ends = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
                float flow = 0.55 + 0.45 * sin(vUv.x * 38.0 - uT * 2.2 + uPh);
                float a = (edge * (0.2 + 0.35 * flow) + core * 0.9) * ends * uI;
                vec3 c = mix(uC1, uC2, core);
                gl_FragColor = vec4(c * a, a);
              }`,
          });
          const mesh = new T.Mesh(g, mat);
          mesh.frustumCulled = false;
          scene.add(mesh); ribbons.push(mat);
        }
      }

      function glowTexture() {
        return canvasTex(T, 128, 128, (g) => {
          const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
          gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.5)');
          gr.addColorStop(0.6, 'rgba(255,255,255,0.1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
        });
      }

      function buildRing() {
        ring = new T.Group();
        ring.position.set(0, 0, -7);
        camera.add(ring);

        // Glass tube along the waveform (vertices rewritten every frame)
        tubePos = new Float32Array(M * K * 3); tubeNrm = new Float32Array(M * K * 3);
        const idx = [];
        for (let i = 0; i < M; i++) for (let j = 0; j < K; j++) {
          const a = i * K + j, b = ((i + 1) % M) * K + j, c = ((i + 1) % M) * K + (j + 1) % K, d = i * K + (j + 1) % K;
          idx.push(a, b, d, b, c, d);
        }
        const tg = new T.BufferGeometry();
        tg.setAttribute('position', new T.BufferAttribute(tubePos, 3));
        tg.setAttribute('normal', new T.BufferAttribute(tubeNrm, 3));
        tg.setIndex(idx);
        tubeMat = new T.MeshPhysicalMaterial({
          color: 0x22c8ff, roughness: 0.05, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.02,
          iridescence: 0.5, iridescenceIOR: 1.4, envMapIntensity: 1.0, transparent: true, opacity: 0.95,
          emissive: new T.Color(0x0094ff), emissiveIntensity: 0.25,
        });
        tube = new T.Mesh(tg, tubeMat);
        tube.frustumCulled = false;
        ring.add(tube);

        // Spectrum bars radiating outwards
        const bg = new T.CapsuleGeometry(0.045, 1, 4, 10); bg.translate(0, 0.5 + 0.045, 0);
        barMat = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.5, emissive: new T.Color(0xffffff), emissiveIntensity: 0.0 });
        bars = new T.InstancedMesh(bg, barMat, NB);
        bars.instanceColor = new T.InstancedBufferAttribute(barCol, 3);
        bars.frustumCulled = false;
        ring.add(bars);

        // Glossy orb in the middle
        orbMat = new T.MeshPhysicalMaterial({
          color: 0x7fe3ff, roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0.0, iridescence: 1, iridescenceIOR: 1.3,
          envMapIntensity: 2.2, transparent: true, opacity: 0.6, emissive: new T.Color(0x1aa0ff), emissiveIntensity: 0.2,
        });
        orb = new T.Mesh(new T.SphereGeometry(0.42, 48, 32), orbMat);
        ring.add(orb);

        const gt = glowTexture();
        glowSpr = new T.Sprite(new T.SpriteMaterial({ map: gt, color: 0x9ff3ff, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.35, fog: false }));
        glowSpr.scale.set(6.5, 6.5, 1); glowSpr.position.z = -0.6;
        ring.add(glowSpr);

        for (let i = 0; i < 6; i++) {
          const h = new T.Mesh(new T.TorusGeometry(1, 0.012, 6, 160), new T.MeshBasicMaterial({ color: 0xcff8ff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
          h.visible = false; h.userData.age = 9; ring.add(h); halos.push(h);
        }
      }

      // ----------------------------------------------------------- waveform
      const RR = 1.55;
      function computeWave(t, st) {
        const audioOn = DV.audio && DV.audio.status === 'on';
        const ab = audioOn ? DV.audio.bass : 0, am = audioOn ? DV.audio.mid : 0;
        for (let i = 0; i < M; i++) {
          const th = (i / M) * U.TAU;
          let r = 0.035 * Math.sin(5 * th + t * 1.2) + 0.022 * Math.sin(9 * th - t * 2.1);
          let z = 0.07 * Math.sin(2 * th + t * 0.7) + 0.03 * Math.sin(3 * th - t * 0.9);
          r += kick * (0.22 + 0.08 * Math.cos(3 * th + t * 2)) + ab * 0.12 * (1 + 0.5 * Math.sin(4 * th + t * 3));
          r += am * 0.05 * Math.sin(12 * th - t * 5);
          if (chaos > 0.01) {
            r += chaos * (0.16 * Math.sin(7 * th + t * 9) + 0.1 * Math.sin(13 * th - t * 13) + 0.07 * Math.sin(21 * th + t * 17));
            z += chaos * 0.25 * Math.sin(4 * th - t * 6);
          }
          if (twist > 0.01) z += twist * 0.4 * Math.sin(th + t * 4);
          dr[i] = r; dz[i] = z;
        }
        for (let k = packets.length - 1; k >= 0; k--) {
          const p = packets[k];
          p.age += st.dt;
          const env = Math.exp(-p.age * p.decay);
          if (env < 0.01) { packets.splice(k, 1); continue; }
          for (const dir of p.dirs) {
            const c = p.th0 + dir * p.speed * p.age;
            for (let i = 0; i < M; i++) {
              const d = wrapA((i / M) * U.TAU - c);
              const g = Math.exp(-(d * d) / (p.width * p.width));
              if (g < 0.003) continue;
              const v = p.amp * env * g * Math.cos(p.k * d - p.w * p.age);
              dr[i] += v * (1 - p.zMix); dz[i] += v * p.zMix * 1.6;
            }
          }
        }
        // shimmer: fine ripple from the hi-hats
        if (shimmer > 0.01) for (let i = 0; i < M; i++) dr[i] += shimmer * (0.07 * Math.sin(40 * (i / M) * U.TAU + t * 30) + 0.05 * Math.sin(67 * (i / M) * U.TAU - t * 41));
      }

      const _n1 = [0, 0, 0], _b = [0, 0, 0];
      function updateTube() {
        const tr = 0.075 + 0.05 * kick;
        const cx = new Float32Array(M), cy = new Float32Array(M), cz = new Float32Array(M);
        for (let i = 0; i < M; i++) {
          const th = (i / M) * U.TAU, r = RR + dr[i];
          cx[i] = Math.cos(th) * r; cy[i] = Math.sin(th) * r; cz[i] = dz[i];
        }
        for (let i = 0; i < M; i++) {
          const a = (i + M - 1) % M, b = (i + 1) % M;
          let tx = cx[b] - cx[a], ty = cy[b] - cy[a], tz = cz[b] - cz[a];
          const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
          // n1 = tangent × z-axis (points outward), b = n1 × tangent
          let nx = ty, ny = -tx, nz = 0; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
          _n1[0] = nx; _n1[1] = ny; _n1[2] = nz;
          _b[0] = ny * tz - nz * ty; _b[1] = nz * tx - nx * tz; _b[2] = nx * ty - ny * tx;
          const rad = tr * (1 + 1.2 * Math.min(1, Math.abs(dr[i])));
          for (let j = 0; j < K; j++) {
            const ph = (j / K) * U.TAU, c = Math.cos(ph), s = Math.sin(ph);
            const ox = c * _n1[0] + s * _b[0], oy = c * _n1[1] + s * _b[1], oz = c * _n1[2] + s * _b[2];
            const o = (i * K + j) * 3;
            tubePos[o] = cx[i] + ox * rad; tubePos[o + 1] = cy[i] + oy * rad; tubePos[o + 2] = cz[i] + oz * rad;
            tubeNrm[o] = ox; tubeNrm[o + 1] = oy; tubeNrm[o + 2] = oz;
          }
        }
        tube.geometry.attributes.position.needsUpdate = true;
        tube.geometry.attributes.normal.needsUpdate = true;
      }

      const _m = {};
      function updateBars(t, st) {
        if (!_m.v) _m.v = { m: new T.Matrix4(), q: new T.Quaternion(), s: new T.Vector3(), p: new T.Vector3(), e: new T.Euler() };
        const { m, q, s, p, e } = _m.v;
        for (let k = 0; k < NB; k++) {
          const i = Math.floor((k / NB) * M), th = (i / M) * U.TAU;
          const amp = Math.abs(dr[i]) + 0.4 * Math.abs(dz[i]);
          const len = 0.12 + amp * 2.4;
          const r = RR + dr[i] + 0.16;
          p.set(Math.cos(th) * r, Math.sin(th) * r, dz[i]);
          e.set(0, 0, th - Math.PI / 2); q.setFromEuler(e);
          s.set(1 + amp * 1.5, len, 1 + amp * 1.5);
          m.compose(p, q, s); bars.setMatrixAt(k, m);
          // colour: aqua → green → blue around the ring, flashing towards white and the pad colour on hits
          const hue = 170 + 45 * Math.sin(th + t * 0.25) + st.hueShift * 0.25;
          const rgb = U.hslToRgb(hue, 1, U.clamp(0.42 + amp * 0.45, 0, 0.85));
          let cr = rgb[0] / 255, cg = rgb[1] / 255, cb = rgb[2] / 255;
          for (const pk of packets) {
            const d = Math.abs(wrapA(th - pk.th0));
            const w = Math.exp(-pk.age * pk.decay * 0.8) * Math.exp(-(d * d) / 0.5) * 0.8;
            cr += (pk.col[0] - cr) * Math.min(1, w); cg += (pk.col[1] - cg) * Math.min(1, w); cb += (pk.col[2] - cb) * Math.min(1, w);
          }
          barCol[k * 3] = cr; barCol[k * 3 + 1] = cg; barCol[k * 3 + 2] = cb;
        }
        bars.instanceMatrix.needsUpdate = true;
        bars.instanceColor.needsUpdate = true;
      }

      // -------------------------------------------------------------- bubbles
      function spawnBurst(n, th0, spread, vel, st) {
        const local = new T.Vector3(), world = new T.Vector3(), dir = new T.Vector3(), base = new T.Vector3();
        ring.getWorldPosition(base);
        for (let k = 0; k < n; k++) {
          const b = bubbleData.find((x) => x.burst && x.life <= 0);
          if (!b) return;
          const th = th0 + U.rand(-spread, spread);
          local.set(Math.cos(th) * (RR + 0.2), Math.sin(th) * (RR + 0.2), 0);
          world.copy(local); ring.localToWorld(world);
          dir.copy(world).sub(base).normalize();
          const sp = U.rand(2, 5) * (0.6 + vel);
          b.x = world.x; b.y = world.y; b.z = world.z;
          b.vx = dir.x * sp + camVel.x * 0.75; b.vy = dir.y * sp + 0.8 + camVel.y * 0.75; b.vz = dir.z * sp + camVel.z * 0.75;
          b.r = U.rand(0.06, 0.2) * (0.7 + vel); b.max = U.rand(1.6, 3); b.life = b.max; b.ph = Math.random() * U.TAU;
        }
      }

      const _bm = {};
      function updateBubbles(dt, t) {
        if (!_bm.m) { _bm.m = new T.Matrix4(); _bm.q = new T.Quaternion(); _bm.s = new T.Vector3(); _bm.p = new T.Vector3(); }
        const { m, q, s, p } = _bm;
        bubbleData.forEach((b, i) => {
          let sc = b.r, fade = 1;
          if (b.burst) {
            if (b.life <= 0) { sc = 0; fade = 0; }
            else {
              b.life -= dt;
              const drag = Math.exp(-dt * 0.9);
              b.vx *= drag; b.vy = b.vy * drag + dt * 0.6; b.vz *= drag;
              b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
              const age = b.max - b.life;
              const pop = smooth(0.18, 0, b.life); // swells and vanishes at the end
              sc = b.r * smooth(0, 0.15, age) * (1 + 0.6 * pop) * (1 + 0.05 * Math.sin(t * 9 + b.ph));
              fade = 1 - pop;
            }
          } else {
            p.set(b.x + Math.sin(t * 0.3 + b.ph) * 1.5, b.y + Math.sin(t * 0.5 + b.ph * 2) * 1.2, b.z + Math.cos(t * 0.27 + b.ph) * 1.5);
            sc = b.r * (1 + 0.04 * Math.sin(t * 2 + b.ph) + 0.08 * kick);
          }
          if (b.burst) p.set(b.x, b.y, b.z);
          s.setScalar(Math.max(0.0001, sc));
          m.compose(p, q, s); bubbles.setMatrixAt(i, m);
          bubbleFade.array[i] = fade;
        });
        bubbles.instanceMatrix.needsUpdate = true;
        bubbleFade.needsUpdate = true;
        bubbles.material.uniforms.uT.value = t;
      }

      // --------------------------------------------------------------- camera
      const _c = {};
      function updateCamera(dt, st) {
        if (!_c.p) { _c.p = new T.Vector3(); _c.a = new T.Vector3(); _c.t0 = new T.Vector3(); _c.t1 = new T.Vector3(); }
        const loopSecs = 80;
        speed += ((1 + 0.5 * st.energy + 0.6 * kick) - speed) * (1 - Math.exp(-dt * 2));
        u = (u + (dt / loopSecs) * speed) % 1;
        curve.getPointAt(u, _c.p);
        curve.getPointAt((u + 0.012) % 1, _c.a);
        const ground = height(_c.p.x, _c.p.z);
        _c.p.y = Math.max(_c.p.y, ground + 7);
        _c.a.y -= 3.5;
        camera.position.copy(_c.p);
        camera.lookAt(_c.a);
        // bank into the turns
        curve.getTangentAt(u, _c.t0); curve.getTangentAt((u + 0.02) % 1, _c.t1);
        const turn = Math.atan2(_c.t0.x * _c.t1.z - _c.t0.z * _c.t1.x, _c.t0.x * _c.t1.x + _c.t0.z * _c.t1.z);
        bank += (U.clamp(turn * 2.2, -0.35, 0.35) - bank) * (1 - Math.exp(-dt * 1.5));
        camera.rotateZ(bank);
        const base = W / H < 1.4 ? 68 : 55;
        camera.fov = base + 7 * kick;
        camera.updateProjectionMatrix();
        if (dt > 0) {
          camVel.x = (camera.position.x - prevCam.x) / dt; camVel.y = (camera.position.y - prevCam.y) / dt; camVel.z = (camera.position.z - prevCam.z) / dt;
        }
        prevCam.x = camera.position.x; prevCam.y = camera.position.y; prevCam.z = camera.position.z;
      }

      function addRipple(strength) {
        const dir = new T.Vector3(); camera.getWorldDirection(dir);
        const x = camera.position.x + dir.x * 60, z = camera.position.z + dir.z * 60;
        const r = waterMat.uniforms.uRip.value[rippleIdx++ % 6];
        r.set(x, z, clock, strength);
      }

      function addHalo(strength) {
        const h = halos.find((x) => x.userData.age > 1.2) || halos[0];
        h.userData.age = 0; h.userData.str = strength; h.visible = true;
      }

      // -------------------------------------------------------- 2000s sticker pops
      function makePop(word) {
        const fs = Math.max(24, Math.round(H * 0.085));
        const font = `italic 900 ${fs}px "Arial Rounded MT Bold", "Arial Black", "Trebuchet MS", Verdana, sans-serif`;
        const mc = document.createElement('canvas').getContext('2d'); mc.font = font;
        const tw = mc.measureText(word).width;
        const rx = tw * 0.62 + fs * 0.45, ry = fs * 1.15;
        const c = document.createElement('canvas'); c.width = Math.ceil(rx * 2 + 24); c.height = Math.ceil(ry * 2 + 24);
        const g = c.getContext('2d'), cx = c.width / 2, cy = c.height / 2;
        // starburst
        g.beginPath();
        const spikes = 18;
        for (let i = 0; i < spikes * 2; i++) {
          const a = (i / (spikes * 2)) * U.TAU, k = i % 2 ? 0.8 : 1;
          g.lineTo(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k);
        }
        g.closePath();
        const bg = g.createRadialGradient(cx, cy, 0, cx, cy, rx);
        const hot = Math.random() < 0.5;
        bg.addColorStop(0, hot ? '#fff9a8' : '#f4fff0'); bg.addColorStop(0.55, hot ? '#c8ff3c' : '#7ff0ff'); bg.addColorStop(1, hot ? '#21c95a' : '#1d8fff');
        g.fillStyle = bg; g.fill();
        g.lineJoin = 'round'; g.lineWidth = Math.max(3, fs * 0.08); g.strokeStyle = '#ffffff'; g.stroke();
        // chunky glossy lettering
        g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.shadowColor = 'rgba(0,40,120,0.55)'; g.shadowBlur = fs * 0.18; g.shadowOffsetY = fs * 0.06;
        g.lineWidth = fs * 0.3; g.strokeStyle = '#0a3a8c'; g.strokeText(word, cx, cy);
        g.shadowColor = 'transparent';
        g.lineWidth = fs * 0.14; g.strokeStyle = '#ffffff'; g.strokeText(word, cx, cy);
        const tg = g.createLinearGradient(0, cy - fs * 0.55, 0, cy + fs * 0.55);
        tg.addColorStop(0, '#ffffff'); tg.addColorStop(0.42, '#9ff3ff'); tg.addColorStop(0.52, '#18a2ff'); tg.addColorStop(0.85, '#0a5fd8'); tg.addColorStop(1, '#4fe0ff');
        g.fillStyle = tg; g.fillText(word, cx, cy);
        // glossy shine across the top half
        g.globalCompositeOperation = 'source-atop';
        const sh = g.createLinearGradient(0, cy - ry, 0, cy);
        sh.addColorStop(0, 'rgba(255,255,255,0.55)'); sh.addColorStop(1, 'rgba(255,255,255,0.05)');
        g.fillStyle = sh; g.beginPath(); g.ellipse(cx, cy - ry * 0.35, rx * 0.95, ry * 0.6, 0, 0, U.TAU); g.fill();
        g.globalCompositeOperation = 'source-over';
        return c;
      }

      function spawnPop() {
        if (clock - lastPop < 1.1) return;
        lastPop = clock;
        const left = pops.length ? !pops[pops.length - 1].left : Math.random() < 0.5;
        pops.push({
          c: makePop(U.pick(WORDS)), left, age: 0, life: 1.6,
          x: W * (left ? U.rand(0.13, 0.27) : U.rand(0.73, 0.87)), y: H * U.rand(0.22, 0.42), rot: U.rand(-0.18, 0.18),
        });
        if (pops.length > 2) pops.shift();
      }

      function drawPops(ctx, dt) {
        for (let i = pops.length - 1; i >= 0; i--) {
          const p = pops[i];
          p.age += dt;
          if (p.age > p.life) { pops.splice(i, 1); continue; }
          const a = p.age;
          const back = 1.70158, x = Math.min(1, a / 0.28) - 1;
          const sc = 1 + (back + 1) * x * x * x + back * x * x; // ease-out-back
          const alpha = smooth(p.life, p.life - 0.35, a);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(p.x, p.y - a * H * 0.02);
          ctx.rotate(p.rot + 0.06 * Math.sin(a * 14) * Math.exp(-a * 3));
          ctx.scale(sc, sc);
          ctx.drawImage(p.c, -p.c.width / 2, -p.c.height / 2);
          ctx.restore();
        }
      }

      const _f = {};
      function drawFlare(ctx) {
        if (!_f.v) _f.v = new T.Vector3();
        const v = _f.v.copy(sunDir).multiplyScalar(1500).add(camera.position).project(camera);
        if (v.z > 1 || Math.abs(v.x) > 1.4 || Math.abs(v.y) > 1.4) return;
        const sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H;
        // the hills can hide the sun
        const dir = _f.d || (_f.d = new T.Vector3());
        let hidden = false;
        for (let d = 20; d < 700; d += 35) {
          dir.copy(sunDir).multiplyScalar(d).add(camera.position);
          if (dir.y < height(dir.x, dir.z) + 2) { hidden = true; break; }
        }
        if (hidden) return;
        const edge = U.clamp(1.4 - Math.max(Math.abs(v.x), Math.abs(v.y))) ;
        const I = U.clamp((0.35 + flare * 0.9) * edge, 0, 1.2);
        const m = Math.min(W, H);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, m * 0.35);
        glow.addColorStop(0, `rgba(255,250,225,${0.55 * I})`); glow.addColorStop(0.3, `rgba(255,240,200,${0.18 * I})`); glow.addColorStop(1, 'rgba(255,240,200,0)');
        ctx.fillStyle = glow; ctx.fillRect(sx - m * 0.35, sy - m * 0.35, m * 0.7, m * 0.7);
        const cx = W / 2, cy = H / 2;
        const ghosts = [[0.35, 0.03, '120,255,200'], [0.62, 0.06, '120,200,255'], [0.9, 0.025, '255,255,255'], [1.25, 0.09, '160,255,140'], [1.6, 0.05, '120,220,255'], [1.9, 0.14, '200,160,255']];
        for (const [t, r, col] of ghosts) {
          const gx = sx + (cx - sx) * t, gy = sy + (cy - sy) * t, rr = m * r;
          const gg = ctx.createRadialGradient(gx, gy, rr * 0.2, gx, gy, rr);
          gg.addColorStop(0, `rgba(${col},${0.05 * I})`); gg.addColorStop(0.8, `rgba(${col},${0.14 * I})`); gg.addColorStop(1, `rgba(${col},0)`);
          ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(gx, gy, rr, 0, U.TAU); ctx.fill();
        }
        // a streak through the sun
        ctx.translate(sx, sy);
        const st = ctx.createLinearGradient(-m * 0.6, 0, m * 0.6, 0);
        st.addColorStop(0, 'rgba(200,240,255,0)'); st.addColorStop(0.5, `rgba(220,248,255,${0.35 * I})`); st.addColorStop(1, 'rgba(200,240,255,0)');
        ctx.fillStyle = st; ctx.fillRect(-m * 0.6, -m * 0.004, m * 1.2, m * 0.008);
        ctx.restore();
      }

      // ------------------------------------------------------------ interface
      return {
        resize(w, h) {
          W = w; H = h;
          if (!built) build();
          if (failed) return;
          const k = Math.min(1, Math.sqrt((1920 * 1080) / (W * H)));
          renderer.setSize(Math.max(2, Math.round(W * k)), Math.max(2, Math.round(H * k)), false);
          camera.aspect = W / H;
          camera.updateProjectionMatrix();
          ring.position.z = W / H < 1.4 ? -9 : -7;
          sparkMat.uniforms.uPx.value = Math.max(0.6, (H * k) / 720);
          pops.length = 0;
        },
        enter() {},
        hit(ev, st) {
          if (failed) return;
          const v = ev.vel, th0 = PAD_ANGLE[ev.pad] != null ? PAD_ANGLE[ev.pad] : 0;
          const rgb = U.hslToRgb(st.hue(ev.pad), 1, 0.62);
          const col = [rgb[0] / 255, rgb[1] / 255, rgb[2] / 255];
          const fl = ev.group === 'hat' ? 0.35 * v : 0.5 + 0.5 * v;
          if (fl >= hitFlash * 0.7) { hitFlash = Math.max(hitFlash, fl); flashCol.r = col[0]; flashCol.g = col[1]; flashCol.b = col[2]; }
          const P = (o) => { packets.push(Object.assign({ th0, amp: 0.3 * v, age: 0, decay: 2.2, speed: 2.5, width: 0.5, k: 6, w: 10, zMix: 0.3, dirs: [-1, 1], col }, o)); if (packets.length > 26) packets.shift(); };
          switch (ev.group) {
            case 'kick':
              kick = Math.min(1.3, kick + 0.55 + 0.5 * v);
              orbFlash = Math.max(orbFlash, 0.6 + 0.4 * v);
              flare = Math.max(flare, 0.4 * v);
              addHalo(v); addRipple(0.5 + v);
              Object.assign(orbColor, { r: col[0], g: col[1], b: col[2] });
              break;
            case 'snare':
              if (ev.zone === 'xstick') P({ amp: 0.18 * v, width: 0.18, k: 14, speed: 4, decay: 4 });
              else {
                P({ amp: 0.65 * v, width: 0.4, k: 9, speed: 3.6, decay: 2.4, zMix: 0.45 });
                spawnBurst(Math.round(8 + 10 * v), th0, 0.6, v, st);
              }
              break;
            case 'tom':
              P({ amp: 0.6 * v, width: 0.8, k: 4, speed: 1.8, decay: 1.6, zMix: 0.55 });
              spawnBurst(Math.round(10 + 14 * v), th0, 0.35, v, st);
              break;
            case 'hat':
              shimmer = Math.min(1.2, shimmer + (ev.zone && ev.zone.indexOf('open') === 0 ? 0.9 : 0.45) * v);
              if (ev.pad === 'hhpedal') P({ amp: 0.12 * v, width: 0.3, k: 8, speed: 0, decay: 5, dirs: [0] });
              break;
            case 'cymbal':
              chaos = Math.min(1.4, chaos + 0.7 + 0.5 * v);
              ribbonBoost = 1; flare = Math.max(flare, 0.9 * v + 0.2);
              P({ amp: 0.5 * v, width: 1.2, k: 3, speed: 2.2, decay: 1.4, zMix: 0.6 });
              spawnBurst(Math.round(20 + 20 * v), th0, Math.PI, v, st);
              addHalo(1); addRipple(1.4);
              if (ev.pad !== 'ride') spawnPop();
              break;
            case 'ride':
              if (ev.zone === 'bell') { orbFlash = 1; Object.assign(orbColor, { r: col[0], g: col[1], b: col[2] }); shimmer = Math.min(1.2, shimmer + 0.5); }
              P({ amp: 0.2 * v, width: 0.25, k: 12, speed: 5, decay: 2.5, zMix: 0.2, dirs: [1] });
              break;
            default:
              twist = Math.min(1.2, twist + 0.8 * v);
              P({ amp: 0.35 * v, width: 2, k: 2, speed: 6, decay: 2, zMix: 1, dirs: [1] });
          }
        },
        choke(ev) { if (ev && (ev.group === 'cymbal' || ev.group === 'ride')) { chaos *= 0.2; ribbonBoost *= 0.3; } },
        update(dt, st) {
          if (failed) return;
          clock += dt;
          const t = clock;
          kick *= Math.exp(-dt * 5); chaos *= Math.exp(-dt * 1.6); shimmer *= Math.exp(-dt * 4); twist *= Math.exp(-dt * 2);
          ribbonBoost *= Math.exp(-dt * 0.9); hitFlash *= Math.exp(-dt * 2.5); flare *= Math.exp(-dt * 2.2); orbFlash *= Math.exp(-dt * 3);

          updateCamera(dt, st);
          computeWave(t, st);
          updateTube();
          updateBars(t, st);

          // ring sways in 3D so the depth of the waveform shows
          ring.rotation.set(0.32 * Math.sin(t * 0.37) + 0.15 * chaos * Math.sin(t * 7), 0.4 * Math.sin(t * 0.29 + 1), t * 0.12);
          const rs = 1 + 0.1 * kick;
          ring.scale.setScalar(rs);
          tubeMat.emissive.setRGB(U.lerp(0, flashCol.r, hitFlash), U.lerp(0.58, flashCol.g, hitFlash), U.lerp(1, flashCol.b, hitFlash));
          tubeMat.emissiveIntensity = 0.25 + 0.8 * kick + 0.4 * chaos + 0.9 * hitFlash;
          orbMat.emissive.setRGB(orbColor.r, orbColor.g, orbColor.b);
          orbMat.emissiveIntensity = 0.15 + 1.6 * orbFlash;
          orb.scale.setScalar(1 + 0.25 * kick + 0.15 * orbFlash);
          glowSpr.material.opacity = 0.25 + 0.5 * kick + 0.3 * chaos;
          glowSpr.material.color.setRGB(0.6 + 0.4 * orbColor.r * orbFlash, 0.95, 1);
          for (const h of halos) {
            const a = (h.userData.age += dt);
            if (a > 1.2) { h.visible = false; continue; }
            h.scale.setScalar(RR * (1 + a * 1.8));
            h.material.opacity = (1 - a / 1.2) * 0.7 * (h.userData.str || 1);
          }

          updateBubbles(dt, t);
          sparkMat.uniforms.uT.value = t;
          sparkMat.uniforms.uTw.value = shimmer * 1.2 + chaos * 0.6;
          for (const r of ribbons) { r.uniforms.uT.value = t; r.uniforms.uI.value = 0.55 + 1.2 * ribbonBoost + 0.15 * kick; }
          waterMat.uniforms.uT.value = t;
          for (const c of clouds) c.position.x += c.userData.drift * dt;
        },
        draw(ctx, st) {
          if (failed) {
            ctx.fillStyle = '#0b2a4a'; ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = '#cfefff'; ctx.font = `${Math.round(H / 30)}px system-ui, sans-serif`; ctx.textAlign = 'center';
            ctx.fillText('Aero Dream needs 3D graphics: ' + failed, W / 2, H / 2);
            return;
          }
          renderer.render(scene, camera);
          ctx.globalCompositeOperation = 'source-over';
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(renderer.domElement, 0, 0, W, H);
          drawFlare(ctx);
          drawPops(ctx, st.dt);
        },
      };
    },
  });
})(window.DV);
