// 3D drum kit + animated drummer. Coordinates in meters, drummer faces -Z, +X is drummer's right.
import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { INSTS, upper } from './chart.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = u => u * u * (3 - 2 * u);
const UP = V(0, 1, 0);

// kit layout
const KIT = {
  kick:  { kind: 'kick', pos: V(0, 0.3, -0.5), r: 0.29, d: 0.42 },
  snare: { kind: 'drum', pos: V(-0.26, 0.6, -0.1), r: 0.18, d: 0.14, tilt: 0.12 },
  tom1:  { kind: 'drum', pos: V(-0.17, 0.86, -0.44), r: 0.14, d: 0.2, tilt: 0.38 },
  tom2:  { kind: 'drum', pos: V(0.17, 0.86, -0.44), r: 0.15, d: 0.22, tilt: 0.38 },
  floor: { kind: 'drum', pos: V(0.5, 0.41, -0.05), r: 0.22, d: 0.42, tilt: 0.02, legs: true },
  hihat: { kind: 'hihat', pos: V(-0.6, 0.92, -0.1), r: 0.18 },
  crash: { kind: 'cym', pos: V(-0.55, 1.34, -0.6), r: 0.26, tilt: 0.3 },
  ride:  { kind: 'cym', pos: V(0.74, 1.12, -0.36), r: 0.3, tilt: 0.22 },
};
const THRONE = V(0, 0.5, 0.42);
const SHOULDER = { L: V(-0.19, 1.13, 0.36), R: V(0.19, 1.13, 0.36) };
const HIP = { L: V(-0.11, 0.56, 0.42), R: V(0.11, 0.56, 0.42) };
const ARM = { upper: 0.29, fore: 0.29 };
const LEG = { thigh: 0.42, shin: 0.43 };
const STICK = 0.41;
const PEDAL = {
  RF: { heel: V(0.11, 0.06, 0.02), toe: V(0.11, 0.06, -0.2) },
  LF: { heel: V(-0.42, 0.06, 0.06), toe: V(-0.46, 0.06, -0.15) },
};

function labelSprite(text, bg = '#ffffff', fg = '#111111') {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.beginPath(); g.arc(64, 64, 56, 0, Math.PI * 2); g.fill();
  g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,0.35)'; g.stroke();
  g.fillStyle = fg; g.font = `bold ${text.length > 1 ? 50 : 64}px system-ui, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
  const s = new THREE.Sprite(m);
  s.scale.set(0.075, 0.075, 1);
  s.renderOrder = 10;
  return s;
}

export class DrumScene {
  constructor(container) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x07080c);
    this.scene.fog = new THREE.Fog(0x07080c, 4, 9);
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.05, 50);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.minDistance = 0.8; this.controls.maxDistance = 6;
    this.controls.maxPolarAngle = Math.PI * 0.55;

    this.scene.add(new THREE.HemisphereLight(0xc8d4ff, 0x10121a, 1.4));
    const dl = new THREE.DirectionalLight(0xffffff, 1.6);
    dl.position.set(1.5, 3, 2); this.scene.add(dl);

    this.root = new THREE.Group();   // mirrored for left-handed view
    this.scene.add(this.root);
    const grid = new THREE.GridHelper(4, 16, 0x2a3142, 0x171b26);
    grid.position.z = -0.2;
    this.root.add(grid);

    this.pieces = {};
    this.midiFlash = {};
    for (const [k, def] of Object.entries(KIT)) this._buildPiece(k, def);
    this._buildThrone();
    this._buildPedals();
    this._buildDrummer();
    this._buildApproach();

    this.labels = { L: labelSprite('L'), R: labelSprite('R'), LF: labelSprite('LF'), RF: labelSprite('RF') };
    for (const s of Object.values(this.labels)) this.scene.add(s);

    this.mirror = false;
    this.opts = { showDrummer: true, drummerOpacity: 0.55, showLabels: true, showApproach: true };
    this.setView('drummer', true);

    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
  }

  // ------------------------------------------------------------------ build
  _mat(color, opacity = 0.55) {
    return new THREE.MeshStandardMaterial({
      color, transparent: true, opacity, roughness: 0.55, metalness: 0.1,
      emissive: new THREE.Color(color), emissiveIntensity: 0.12, depthWrite: opacity > 0.7,
    });
  }

  _edges(geo, color, opacity = 1) {
    return new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
  }

  _stand(group, from, color, tripod = true) {
    const m = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.55 });
    const pts = [from, V(from.x, 0.32, from.z)];
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    group.add(new THREE.Line(g, m));
    if (tripod) {
      for (let k = 0; k < 3; k++) {
        const a = k / 3 * Math.PI * 2 + 0.5;
        const leg = new THREE.BufferGeometry().setFromPoints([V(from.x, 0.32, from.z), V(from.x + Math.cos(a) * 0.2, 0, from.z + Math.sin(a) * 0.2)]);
        group.add(new THREE.Line(leg, m));
      }
    }
  }

  _buildPiece(key, def) {
    const color = new THREE.Color(INSTS[key].color);
    const holder = new THREE.Group();   // tilt / position
    const body = new THREE.Group();     // animated (bounce / wobble)
    holder.add(body);
    holder.position.copy(def.pos);
    const mats = [];
    let strikeLocal, headY = 0;
    if (def.kind === 'drum' || def.kind === 'kick') {
      const geo = new THREE.CylinderGeometry(def.r, def.r, def.d, 40, 1, false);
      const shell = new THREE.Mesh(geo, this._mat(color, 0.42));
      body.add(shell);
      body.add(this._edges(geo, color));
      const head = new THREE.Mesh(new THREE.CircleGeometry(def.r * 0.97, 40), this._mat(color.clone().lerp(new THREE.Color('#fff'), 0.2), 0.35));
      head.rotation.x = -Math.PI / 2; head.position.y = def.d / 2 + 0.001;
      body.add(head);
      mats.push(shell.material, head.material);
      headY = def.d / 2;
      if (def.kind === 'kick') {
        holder.rotation.x = Math.PI / 2;   // lying on its side, batter head toward drummer
        const legs = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.5 });
        for (const sx of [-1, 1]) {
          const g = new THREE.BufferGeometry().setFromPoints([V(sx * def.r * 0.8, 0.12, def.pos.z - 0.2), V(sx * def.r * 1.25, 0, def.pos.z - 0.25)]);
          this.root.add(new THREE.Line(g, legs));
        }
        strikeLocal = V(0, def.d / 2, 0);
      } else {
        holder.rotation.x = def.tilt || 0;
        strikeLocal = V(def.r * 0.05, def.d / 2 + 0.005, def.r * 0.3);
        if (def.legs) {
          const legs = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.55 });
          for (let k = 0; k < 3; k++) {
            const a = k / 3 * Math.PI * 2 + 0.3;
            const x = Math.cos(a) * def.r * 1.05, z = Math.sin(a) * def.r * 1.05;
            const g = new THREE.BufferGeometry().setFromPoints([V(def.pos.x + x, def.pos.y, def.pos.z + z), V(def.pos.x + x * 1.2, 0, def.pos.z + z * 1.2)]);
            this.root.add(new THREE.Line(g, legs));
          }
        } else if (key === 'snare') {
          this._stand(this.root, V(def.pos.x, def.pos.y - def.d / 2, def.pos.z), color);
        } else {
          // rack toms on a post from the kick
          const g = new THREE.BufferGeometry().setFromPoints([V(def.pos.x, def.pos.y - 0.1, def.pos.z + 0.02), V(def.pos.x * 0.3, KIT.kick.pos.y + KIT.kick.r, KIT.kick.pos.z)]);
          this.root.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.5 })));
        }
      }
    } else {
      // cymbals: shallow cone + bell
      const mk = (y, flip) => {
        const geo = new THREE.CylinderGeometry(def.r * 0.12, def.r, 0.025, 48, 1, true);
        const m = new THREE.Mesh(geo, this._mat(color, 0.5));
        m.material.side = THREE.DoubleSide;
        m.position.y = y; if (flip) m.rotation.x = Math.PI;
        const ed = this._edges(geo, color);
        ed.position.copy(m.position); ed.rotation.copy(m.rotation);
        body.add(m); body.add(ed);
        const bell = new THREE.Mesh(new THREE.SphereGeometry(def.r * 0.16, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), this._mat(color, 0.7));
        bell.position.y = y + (flip ? -0.012 : 0.012); if (flip) bell.rotation.x = Math.PI;
        body.add(bell);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(def.r * 0.4, 0.004, 6, 40), new THREE.MeshBasicMaterial({ color }));
        ring.rotation.x = Math.PI / 2; ring.position.y = y + 0.013 * (flip ? -1 : 1);
        body.add(ring);
        mats.push(m.material, bell.material);
      };
      if (def.kind === 'hihat') {
        mk(0.02, false); mk(-0.02, true);
        strikeLocal = V(def.r * 0.45, 0.03, def.r * 0.55);
        this._stand(this.root, V(def.pos.x, def.pos.y - 0.04, def.pos.z), color);
      } else {
        mk(0, false);
        holder.rotation.x = def.tilt;
        if (key === 'ride') holder.rotation.z = -0.15;
        strikeLocal = key === 'ride' ? V(-def.r * 0.35, 0.02, def.r * 0.4) : V(def.r * 0.2, 0.02, def.r * 0.8);
        this._stand(this.root, V(def.pos.x, def.pos.y - 0.02, def.pos.z), color);
      }
    }
    this.root.add(holder);
    holder.updateMatrixWorld(true);
    // strike point in root-local coordinates
    const strike = strikeLocal.clone().applyMatrix4(holder.matrix);
    this.pieces[key] = { key, def, holder, body, mats, strike, color, headY };
  }

  _buildThrone() {
    const m = this._mat(new THREE.Color('#5b6274'), 0.5);
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 28), m);
    seat.position.copy(THRONE).add(V(0, -0.04, 0.02));
    this.root.add(seat);
    this._stand(this.root, V(THRONE.x, THRONE.y - 0.08, THRONE.z + 0.02), new THREE.Color('#5b6274'));
  }

  _buildPedals() {
    this.pedals = {};
    for (const side of ['RF', 'LF']) {
      const p = PEDAL[side];
      const len = p.heel.distanceTo(p.toe);
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.012, len), this._mat(new THREE.Color(side === 'RF' ? INSTS.kick.color : INSTS.hihat.color), 0.6));
      const pivot = new THREE.Group();
      pivot.position.copy(p.heel);
      pivot.quaternion.setFromUnitVectors(V(0, 0, 1), p.toe.clone().sub(p.heel).normalize());
      board.position.z = len / 2;
      pivot.add(board);
      this.root.add(pivot);
      this.pedals[side] = { pivot };
    }
    // kick beater
    const kickHeadZ = KIT.kick.pos.z + KIT.kick.d / 2;
    const bp = new THREE.Group();
    bp.position.set(PEDAL.RF.toe.x, 0.08, kickHeadZ + 0.03);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.2, 6), new THREE.MeshStandardMaterial({ color: 0xbbbbbb }));
    rod.position.y = 0.1;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), this._mat(new THREE.Color(INSTS.kick.color), 0.9));
    ball.position.y = 0.2;
    bp.add(rod, ball);
    this.root.add(bp);
    this.beater = bp;
  }

  _limb(r, mat) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.85, 1, 10), mat);
    this.drummer.add(m);
    return m;
  }
  _joint(r, mat) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat);
    this.drummer.add(m);
    return m;
  }
  _place(mesh, a, b) {
    const d = b.clone().sub(a);
    mesh.position.copy(a).addScaledVector(d, 0.5);
    mesh.scale.set(1, d.length(), 1);
    mesh.quaternion.setFromUnitVectors(UP, d.normalize());
  }

  _buildDrummer() {
    this.drummer = new THREE.Group();
    this.root.add(this.drummer);
    const skin = new THREE.MeshStandardMaterial({ color: 0xdfe4ee, roughness: 0.6, transparent: true, opacity: 0.55 });
    const shirt = new THREE.MeshStandardMaterial({ color: 0x3a4256, roughness: 0.7, transparent: true, opacity: 0.55 });
    const pants = new THREE.MeshStandardMaterial({ color: 0x23293a, roughness: 0.8, transparent: true, opacity: 0.55 });
    this.bodyMats = [skin, shirt, pants];

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.36, 6, 14), shirt);
    torso.scale.set(1, 1, 0.7);
    this._place(torso, V(0, 0.62, 0.43), V(0, 1.1, 0.38));
    torso.scale.y = 1;
    this.drummer.add(torso);
    const neck = this._limb(0.04, skin);
    this._place(neck, V(0, 1.17, 0.38), V(0, 1.27, 0.37));
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 16), skin);
    head.position.set(0, 1.34, 0.37);
    head.scale.set(0.92, 1.08, 1);
    this.drummer.add(head);
    this.head = head;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.103, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), pants);
    hair.position.copy(head.position).add(V(0, 0.012, 0.01));
    hair.scale.copy(head.scale);
    this.drummer.add(hair);
    const sh = this._limb(0.05, shirt);
    this._place(sh, SHOULDER.L, SHOULDER.R);

    this.arms = {};
    for (const s of ['L', 'R']) {
      this.arms[s] = {
        upper: this._limb(0.042, shirt), fore: this._limb(0.034, skin),
        sj: this._joint(0.05, shirt), ej: this._joint(0.037, skin), hand: this._joint(0.038, skin),
        stick: (() => {
          const st = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.009, 1, 8),
            new THREE.MeshStandardMaterial({ color: 0xf3ead8, emissive: 0x332a1a, roughness: 0.4 }));
          this.root.add(st);
          return st;
        })(),
        tipPos: V(0, 0, 0),
      };
      this.arms[s].sj.position.copy(SHOULDER[s]);
    }
    this.legs = {};
    for (const s of ['L', 'R']) {
      this.legs[s] = { thigh: this._limb(0.065, pants), shin: this._limb(0.05, pants), knee: this._joint(0.055, pants), foot: (() => {
        const f = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.06, 0.24), pants);
        this.drummer.add(f); return f;
      })() };
    }
  }

  _buildApproach() {
    this.approach = {};
    for (const s of ['L', 'R']) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.072, 40),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthTest: false }));
      ring.renderOrder = 5;
      this.root.add(ring);
      this.approach[s] = ring;
    }
  }

  // ------------------------------------------------------------------ public
  setOptions(o) {
    Object.assign(this.opts, o);
    this.drummer.visible = this.opts.showDrummer;
    for (const m of this.bodyMats) { m.opacity = this.opts.drummerOpacity; m.depthWrite = this.opts.drummerOpacity > 0.95; }
    for (const s of Object.values(this.labels)) s.visible = this.opts.showLabels;
  }

  setMirror(on) {
    this.mirror = on;
    this.root.scale.x = on ? -1 : 1;
  }

  setView(name, instant = false) {
    const views = {
      drummer: [V(0.0, 2.55, 1.45), V(0, 0.62, -0.32)],
      over: [V(0.25, 1.6, 0.75), V(-0.05, 0.75, -0.3)],
      front: [V(0, 1.55, -2.3), V(0, 0.75, -0.1)],
      top: [V(0, 3.0, -0.05), V(0, 0.6, -0.15)],
      side: [V(2.1, 1.3, 0.1), V(0, 0.7, -0.15)],
      feet: [V(0.6, 0.55, 0.95), V(-0.05, 0.1, -0.1)],
    };
    const v = views[name] || views.drummer;
    this._camTarget = { pos: v[0].clone(), look: v[1].clone(), t: instant ? 1 : 0 };
    if (instant) { this.camera.position.copy(v[0]); this.controls.target.copy(v[1]); }
  }

  flash(inst) { this.midiFlash[inst] = performance.now(); }

  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.8 ? 58 : 42;
    this.camera.updateProjectionMatrix();
  }

  // ------------------------------------------------------------------ animation
  _handTip(side, chart, t) {
    const ev = chart.hands[side];
    const rest = (side === 'R' ? this.pieces.hihat.strike.clone().add(V(0.12, 0.2, 0.05)) : this.pieces.snare.strike.clone().add(V(0.02, 0.17, 0.04)));
    const pt = n => this.pieces[n.i]?.strike || rest;
    const i = upper(ev, t, 't');
    const prev = ev[i - 1], next = ev[i];
    const arc = (a, b, u, h) => {
      const p = a.clone().lerp(b, smooth(clamp(u * 1.15 - 0.05, 0, 1)));
      const lift = h * Math.pow(Math.sin(Math.PI * clamp(u, 0, 1)), 0.75);
      p.y += lift;
      return { p, lift };
    };
    const ATT = 0.32;
    if (!prev && !next) return { p: rest, lift: 0.15 };
    if (!prev || (next && next.t - prev.t > 1.2 && t - prev.t > ATT)) {
      if (!next || next.t - t > ATT) {
        if (prev && t - prev.t < ATT) return arc(pt(prev), rest, (t - prev.t) / ATT, 0.05);
        return { p: rest, lift: 0.15 };
      }
      const u = 1 - (next.t - t) / ATT;
      const r = arc(rest, pt(next), u, 0.06 * (0.6 + next.v));
      return r;
    }
    if (!next) {
      const dt = t - prev.t;
      if (dt > ATT) return { p: rest, lift: 0.15 };
      return arc(pt(prev), rest, dt / ATT, 0.05);
    }
    const gap = next.t - prev.t;
    if (gap > 1.2) return arc(pt(prev), rest, (t - prev.t) / ATT, 0.05);
    const u = (t - prev.t) / gap;
    const h = Math.min(0.2, 0.025 + gap * 0.32) * (0.45 + 0.55 * (next.v ?? 0.8));
    return arc(pt(prev), pt(next), u, h);
  }

  _ik(S, T, a, b, pole) {
    const d = T.clone().sub(S);
    let len = d.length();
    len = clamp(len, Math.abs(a - b) + 1e-3, a + b - 1e-3);
    const dir = d.normalize();
    const cosA = (a * a + len * len - b * b) / (2 * a * len);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    let pd = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir)));
    if (pd.lengthSq() < 1e-6) pd = V(0, -1, 0);
    pd.normalize();
    const E = S.clone().addScaledVector(dir, a * cosA).addScaledVector(pd, a * sinA);
    const Tc = S.clone().addScaledVector(dir, len);
    return { E, T: Tc };
  }

  _pulse(times, t) {
    // pedal press: snaps down into the hit, decays back
    const i = upper(times, t, 't');
    const prev = times[i - 1], next = times[i];
    let p = 0;
    if (prev) p = Math.exp(-(t - prev.t) * 14);
    if (next) {
      const pre = Math.min(0.09, (next.t - (prev ? prev.t : -9)) * 0.45);
      if (next.t - t < pre) p = Math.max(p, 1 - (next.t - t) / pre * 0.9);
    }
    return { p, prev, next };
  }

  update(t, chart) {
    if (this._camTarget && this._camTarget.t < 1) {
      this._camTarget.t = Math.min(1, this._camTarget.t + 0.06);
      const k = smooth(this._camTarget.t);
      this.camera.position.lerp(this._camTarget.pos, k);
      this.controls.target.lerp(this._camTarget.look, k);
    }
    this.controls.update();
    const nowMs = performance.now();

    // piece flashes
    for (const [k, pc] of Object.entries(this.pieces)) {
      let dt = chart ? t - chart.lastHit(k, t) : 9;
      const md = this.midiFlash[k] ? (nowMs - this.midiFlash[k]) / 1000 : 9;
      dt = Math.min(dt, md);
      const f = dt >= 0 && dt < 0.8 ? Math.exp(-dt * 7) : 0;
      for (const m of pc.mats) m.emissiveIntensity = 0.12 + f * 1.4;
      if (pc.def.kind === 'cym' || pc.def.kind === 'hihat') {
        pc.body.rotation.x = f * 0.12 * Math.sin(dt * 30);
      } else {
        const s = 1 + f * 0.04;
        pc.body.scale.set(s, 1, s);
      }
    }
    if (!chart) { this.renderer.render(this.scene, this.camera); return; }

    // hands + sticks
    for (const side of ['L', 'R']) {
      const arm = this.arms[side];
      const { p: tip, lift } = this._handTip(side, chart, t);
      const S = SHOULDER[side];
      const back = V(S.x - tip.x, 0, S.z - tip.z);
      back.normalize();
      const base = tip.clone(); base.y -= lift;
      const grip = base.clone().addScaledVector(back, STICK * 0.82).add(V(0, 0.1 + lift * 0.55, 0));
      const pole = V(side === 'L' ? -0.6 : 0.6, -0.8, 0.25);
      const { E, T: G } = this._ik(S, grip, ARM.upper, ARM.fore, pole);
      this._place(arm.upper, S, E);
      this._place(arm.fore, E, G);
      arm.ej.position.copy(E);
      arm.hand.position.copy(G);
      const sdir = tip.clone().sub(G).normalize();
      const butt = G.clone().addScaledVector(sdir, -0.06);
      const end = G.clone().addScaledVector(sdir, STICK - 0.06);
      this._place(arm.stick, butt, end);
      arm.tipPos.copy(end);
      this._setLabel(side, G.clone().add(V(0, 0.07, 0)));

      // approach ring on the next target
      const ring = this.approach[side];
      const ev = chart.hands[side];
      const n = ev[upper(ev, t, 't')];
      if (this.opts.showApproach && n && n.t - t < 0.7 && this.pieces[n.i]) {
        const u = (n.t - t) / 0.7;
        const pc = this.pieces[n.i];
        ring.position.copy(pc.strike).add(V(0, 0.006, 0));
        ring.quaternion.copy(pc.holder.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2));
        if (n.i === 'kick') ring.visible = false;
        const sc = 0.6 + u * 2.2;
        ring.scale.set(sc, sc, sc);
        ring.material.opacity = (1 - u) * 0.9;
        ring.material.color.set(INSTS[n.i].color);
        ring.visible = true;
      } else ring.visible = false;
    }

    // feet
    const rf = this._pulse(chart.feet.RF, t);
    const lfOpen = (() => {
      const ev = chart.feet.LF; const i = upper(ev, t, 't'); const prev = ev[i - 1];
      return prev && t - prev.t < 0.25 ? 1 - (t - prev.t) / 0.25 : 0;
    })();
    const press = { R: rf.p, L: 1 - lfOpen };
    for (const s of ['L', 'R']) {
      const side = s + 'F';
      const pd = PEDAL[side];
      const p = press[s];
      const toeY = pd.toe.y + 0.05 * (1 - p) + 0.02;
      const toe = V(pd.toe.x, toeY, pd.toe.z);
      const heel = V(pd.heel.x, pd.heel.y + 0.035 + (s === 'R' ? 0.05 * (1 - p) + 0.03 : 0.01), pd.heel.z);
      const ankle = heel.clone().add(V(0, 0.05, -0.02));
      const leg = this.legs[s];
      const { E: K, T: A } = this._ik(HIP[s], ankle, LEG.thigh, LEG.shin, V(s === 'L' ? -0.15 : 0.15, 0.5, -1));
      this._place(leg.thigh, HIP[s], K);
      this._place(leg.shin, K, A);
      leg.knee.position.copy(K);
      leg.foot.position.copy(heel).lerp(toe, 0.5).add(V(0, 0.02, 0));
      leg.foot.quaternion.setFromUnitVectors(V(0, 0, 1), toe.clone().sub(heel).normalize().negate());
      const pv = this.pedals[side].pivot;
      pv.quaternion.setFromUnitVectors(V(0, 0, 1), V(pd.toe.x, pd.toe.y + 0.05 * (1 - p), pd.toe.z).sub(pd.heel).normalize());
      this._setLabel(side, toe.clone().add(V(0, 0.1, 0.05)));
    }
    this.beater.rotation.x = -0.75 * (1 - rf.p);

    this.renderer.render(this.scene, this.camera);
  }

  _setLabel(key, localPos) {
    const s = this.labels[key];
    s.position.copy(this.root.localToWorld(localPos));
    const shown = this.mirror ? ({ L: 'R', R: 'L', LF: 'RF', RF: 'LF' })[key] : key;
    if (s.userData.text !== shown) {
      const fresh = labelSprite(shown);
      s.material.map.dispose();
      s.material.map = fresh.material.map;
      s.material.needsUpdate = true;
      s.userData.text = shown;
    }
  }
}
