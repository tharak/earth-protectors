// The Signals, the Pale and the lift, built from simple shapes and moved by a few sines.
import * as THREE from 'three';
import { SUITS } from './data.js';
import { TAU, clamp } from './util.js';
import { crust, merge, poleShape } from './stage.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, ...o });
const lamp = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });

/** The outline of each road sign, about 1 across. */
export function signShape(kind) {
  const s = new THREE.Shape(), poly = (n, turn, r = 0.5) => { for (let i = 0; i < n; i++) { const a = turn + i / n * TAU; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); };
  if (kind === 'caution') poly(3, Math.PI / 2, 0.62);
  if (kind === 'stop') poly(8, Math.PI / 8, 0.55);
  if (kind === 'go') { [[0, 0.68], [0.56, 0.06], [0.24, 0.06], [0.24, -0.46], [-0.24, -0.46], [-0.24, 0.06], [-0.56, 0.06]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); s.closePath(); }
  if (kind === 'detour') { s.absarc(0, 0, 0.56, 0, TAU); const h = new THREE.Path(); h.absarc(0, 0, 0.26, 0, TAU, true); s.holes.push(h); }
  return s;
}
const plate = (kind, depth, scale = 1) => new THREE.ExtrudeGeometry(signShape(kind), { depth, bevelEnabled: false, curveSegments: 20 }).scale(scale, scale, 1).translate(0, 0, -depth / 2);

const TOOL_LOOK = {
  rivet: [['#d9d4c8', 0.46, 0.15, 0.12, 0.2], ['#33343a', 0.14, 0.26, 0.12, 0.02, -0.16]],
  stapler: [['#e8632c', 0.62, 0.17, 0.14, 0.28], ['#33343a', 0.18, 0.34, 0.1, 0.16, -0.2]],
  salter: [['#f0efe9', 0.5, 0.3, 0.3, 0.12], ['#33343a', 0.4, 0.2, 0.34, 0.5]],
  driver: [['#f2b21b', 0.72, 0.32, 0.32, 0.34], ['#5a5d66', 0.4, 0.2, 0.2, 0.86]],
  welder: [['#2f7f8c', 0.42, 0.26, 0.24, 0.1], ['#8fe9ff', 0.4, 0.07, 0.07, 0.5]],
  mortar: [['#c23b2e', 0.8, 0.27, 0.27, 0.36], ['#33343a', 0.12, 0.34, 0.34, 0.76]],
  transit: [['#f0c419', 0.36, 0.3, 0.24, 0.12], ['#33343a', 0.8, 0.1, 0.1, 0.62]],
};

/** One suit. Faces +x. */
export class Hero {
  constructor(kind) {
    const S = SUITS[kind], main = std(S.color, { roughness: 0.32, metalness: 0.15 }), dark = std(S.dark, { roughness: 0.6 }), white = std('#f7f4ea', { roughness: 0.4 }), light = lamp('#fff3c4');
    this.kind = kind; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.main = main;
    const add = (geo, mat, to, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; to.add(m); return m; };
    const limb = (to, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); to.add(g); return g; };
    this.legs = [-1, 1].map((s) => { const g = limb(this.body, 0, 0.92, s * 0.17); add(new THREE.CapsuleGeometry(0.13, 0.36, 3, 8), dark, g, 0, -0.26, 0); const shin = limb(g, 0, -0.5, 0); add(new THREE.CapsuleGeometry(0.13, 0.22, 3, 8), main, shin, 0, -0.14, 0); add(new THREE.BoxGeometry(0.36, 0.15, 0.22), main, shin, 0.07, -0.34, 0); add(new THREE.BoxGeometry(0.06, 0.2, 0.18), white, shin, 0.13, -0.08, 0); return { g, shin }; });
    this.chest = limb(this.body, 0, 0.95, 0);
    add(new THREE.CylinderGeometry(0.33, 0.23, 0.62, 8), dark, this.chest, 0, 0.32, 0);
    add(new THREE.CylinderGeometry(0.36, 0.27, 0.34, 6, 1, false), main, this.chest, 0.03, 0.46, 0);
    add(new THREE.BoxGeometry(0.1, 0.09, 0.62), white, this.chest, 0.3, 0.42, 0); // the reflective band
    add(plate(kind, 0.06, 0.3), light, this.chest, 0.4, 0.5, 0, 0, Math.PI / 2, 0);
    add(new THREE.CylinderGeometry(0.27, 0.27, 0.1, 8), white, this.chest, 0, 0.03, 0); add(plate(kind, 0.08, 0.24), main, this.chest, 0.28, 0.03, 0, 0, Math.PI / 2, 0);
    this.arms = [-1, 1].map((s) => { const g = limb(this.chest, 0, 0.56, s * 0.42); add(new THREE.SphereGeometry(0.21, 10, 6, 0, TAU, 0, 1.7), main, g, 0, 0.02, s * 0.04); add(new THREE.CapsuleGeometry(0.1, 0.26, 3, 8), dark, g, 0, -0.2, 0); const fore = limb(g, 0, -0.38, 0); add(new THREE.CapsuleGeometry(0.115, 0.2, 3, 8), main, fore, 0, -0.12, 0); add(new THREE.SphereGeometry(0.11, 8, 6), white, fore, 0, -0.3, 0); return { g, fore }; });
    this.head = limb(this.chest, 0.02, 0.84, 0);
    add(new THREE.SphereGeometry(0.27, 16, 12), main, this.head, 0, 0.06, 0).scale.set(1, 1.08, 0.94);
    add(new THREE.BoxGeometry(0.2, 0.17, 0.42), std('#0d0e14', { roughness: 0.08, metalness: 0.7 }), this.head, 0.16, 0.08, 0); // the visor
    add(new THREE.BoxGeometry(0.04, 0.05, 0.38), lamp(kind === 'caution' ? '#ffffff' : '#ffe27a'), this.head, 0.265, 0.09, 0);
    add(new THREE.BoxGeometry(0.16, 0.12, 0.24), white, this.head, 0.17, -0.12, 0);
    const crest = this.crest = limb(this.head, -0.1, 0.34, 0); // leans back in play, so that it can be read from above
    add(plate(kind, 0.05, 1.1), white, crest, 0, 0.16, 0, 0, Math.PI / 2, 0); add(plate(kind, 0.08, 0.86), main, crest, 0, 0.16, 0, 0, Math.PI / 2, 0);
    this.hand = limb(this.chest, 0.42, 0.24, 0.26); this.tool = null;
    // the scarf
    this.N = 9; this.knots = Array.from({ length: this.N }, () => new THREE.Vector3()); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.N * 6), 3)); const ix = []; for (let i = 0; i < this.N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix);
    this.scarf = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: kind === 'stop' ? '#fff6e0' : kind === 'caution' ? '#d8322c' : '#fff0c9', side: THREE.DoubleSide, roughness: 0.8 })); this.scarf.frustumCulled = false; this.scarf.castShadow = true;
    this.t = Math.random() * 9; this.walk = 0; this.fresh = true;
  }
  hold(id) {
    if (this.tool === id) return; this.tool = id; this.hand.clear();
    for (const [color, l, h, w, x, y = 0] of TOOL_LOOK[id]) { const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, w), color === '#8fe9ff' ? lamp(color) : std(color)); m.position.set(x, y, 0); m.castShadow = true; this.hand.add(m); }
  }
  /** s: { x, z, yaw, vx, vz, tool, state, pose, dash, reload, posing } */
  update(dt, s) {
    this.t += dt; const v = Math.hypot(s.vx, s.vz), go = clamp(v / 6.5, 0, 1.2), dir = Math.atan2(s.vz, s.vx), rel = v > 0.5 ? Math.cos(dir - s.yaw) : 1; this.walk += dt * v * 1.55 * (rel < -0.2 ? -1 : 1);
    this.crest.rotation.z = 1.02 - 0.72 * (s.close || 0); this.root.scale.setScalar(1.28 - 0.28 * (s.close || 0)); this.root.position.set(s.x, 0, s.z); this.root.rotation.y = -s.yaw; this.hold(s.tool);
    const w = Math.sin(this.walk), down = s.state === 'down' || s.state === 'gone', B = this.body, C = this.chest;
    this.hand.visible = !s.posing && !down;
    B.rotation.set(0, 0, 0); B.position.set(0, 0, 0); C.rotation.set(0, 0, 0); this.head.rotation.set(0, 0, 0);
    const [L, R] = this.legs, [l, r] = this.arms;
    L.g.rotation.set(0, 0, w * 0.85 * go); R.g.rotation.set(0, 0, -w * 0.85 * go); L.shin.rotation.z = -Math.max(0, -Math.cos(this.walk)) * 1.1 * go; R.shin.rotation.z = -Math.max(0, Math.cos(this.walk)) * 1.1 * go;
    B.position.y = Math.abs(Math.cos(this.walk)) * 0.07 * go + Math.sin(this.t * 2.2) * 0.012; C.rotation.z = -0.13 * go * rel;
    r.g.rotation.set(0.1, 0, 1.0); r.fore.rotation.set(0, 0, 0.55); l.g.rotation.set(-0.5, 0, 1.1); l.fore.rotation.set(0.35, 0, 0.6);
    if (s.reload) { l.g.rotation.z = 0.7 + Math.sin(this.t * 14) * 0.3; C.rotation.x = 0.12; }
    if (s.dash) { B.rotation.z = -0.6; L.g.rotation.z = -0.9; R.g.rotation.z = 0.7; }
    if (s.posing) this.stance(s.posing, s.k ?? 1);
    if (down) { B.rotation.z = -1.35; B.position.y = 0.22; l.g.rotation.z = 2.4; r.g.rotation.z = 0.3; }
    this.root.updateMatrixWorld(true); this.cloth(dt, s, v);
  }
  /** The poses: arriving, finishing, saving a district. */
  stance(kind, k) {
    const e = k < 0 ? 0 : k > 1 ? 1 : 1 - (1 - k) ** 3, [L, R] = this.legs, [l, r] = this.arms, B = this.body, C = this.chest;
    if (kind === 'ready') { L.g.rotation.set(-0.22 * e, 0, 0.1); R.g.rotation.set(0.22 * e, 0, -0.05); C.rotation.y = 0.15 * e; l.g.rotation.set(-0.35, 0, 0.1); l.fore.rotation.z = 0.5; r.g.rotation.set(0.9 * e, 0, 0.5); r.fore.rotation.set(0.9 * e, 0, 1.4 * e); }
    if (kind === 'signal') { B.position.y = -0.2 * e; L.g.rotation.set(-0.6 * e, 0, 0.5 * e); L.shin.rotation.z = -0.5 * e; R.g.rotation.set(0.75 * e, 0, -0.2); C.rotation.set(0.12 * e, 0.35 * e, 0); r.g.rotation.set(1.9 * e, 0, 1.1 * e); r.fore.rotation.set(0, 0, 0.1); l.g.rotation.set(-0.3, 0, 1.55 * e); l.fore.rotation.set(0.9 * e, 0, 1.3 * e); }
    if (kind === 'turned') { B.position.y = -0.1 * e; L.g.rotation.set(-0.4 * e, 0, 0.35 * e); R.g.rotation.set(0.4 * e, 0, -0.35 * e); C.rotation.set(0, -0.3 * e, 0); l.g.rotation.set(-0.5, 0, 0.2); r.g.rotation.set(0.45, 0, 3 * e); r.fore.rotation.set(0, 0, 0); this.head.rotation.y = 0.5 * e; }
  }
  cloth(dt, s, v) {
    const K = this.knots, from = this.chest.localToWorld(new THREE.Vector3(-0.2, 0.66, 0.1)); const back = new THREE.Vector3(-Math.cos(s.yaw), 0, -Math.sin(s.yaw));
    if (this.fresh || K[0].distanceTo(from) > 6) { K.forEach((k, i) => k.copy(from).addScaledVector(back, i * 0.2)); this.fresh = false; }
    K[0].copy(from); const p = this.scarf.geometry.attributes.position, wind = s.posing ? 2.6 : 1;
    for (let i = 1; i < this.N; i++) {
      const k = K[i]; k.x += (back.x * 0.5 * wind + 0.7 * wind - s.vx * 0.05) * dt * 1.6; k.z += (back.z * 0.5 * wind + Math.sin(this.t * 7 - i) * 1.3 - s.vz * 0.05) * dt * 1.6; k.y += (-1.6 + Math.min(v, 9) * 0.17 + wind * 0.75 + Math.sin(this.t * 9 - i * 0.9) * 0.8) * dt;
      const d = k.clone().sub(K[i - 1]), l = d.length() || 1; k.copy(K[i - 1]).addScaledVector(d, 0.23 / l); k.y = Math.max(0.06, k.y);
    }
    for (let i = 0; i < this.N; i++) { const a = K[Math.max(0, i - 1)], b = K[Math.min(this.N - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, w = 0.09 + i * 0.013; p.setXYZ(i * 2, K[i].x - dz / l * w, K[i].y + 0.05, K[i].z + dx / l * w); p.setXYZ(i * 2 + 1, K[i].x + dz / l * w, K[i].y - 0.05, K[i].z - dx / l * w); }
    p.needsUpdate = true; this.scarf.geometry.computeVertexNormals();
  }
}

// ---- the Pale: every kind is a list of parts, each drawn for all of them at once

const china = () => new THREE.MeshStandardMaterial({ color: '#f6f1ea', roughness: 0.22, metalness: 0.02 });
const inner = () => new THREE.MeshBasicMaterial({ color: '#a06bff', toneMapped: false });
const shard = (r, h, n = 4) => new THREE.ConeGeometry(r, h, n);
const legPair = (count, reach, y, swing) => (e, t, i, o) => { const side = i % 2 ? 1 : -1, row = Math.floor(i / 2) / Math.max(1, count / 2 - 1) - 0.5, ph = e.step * 3.4 + (i % 2) * Math.PI + Math.floor(i / 2) * 1.7; o.position.set(row * reach * 1.2 + Math.sin(ph) * swing, y + Math.max(0, Math.cos(ph)) * 0.12, side * reach * 0.62); o.rotation.set(side * 0.75, 0, Math.sin(ph) * 0.4); };

const KINDS = {
  skitter: [
    { geo: () => new THREE.OctahedronGeometry(0.55, 0).scale(1.35, 0.55, 0.85), pose: (e, t, i, o) => { const c = e.state === 'crouch'; o.position.set(c ? -0.2 : 0, c ? 0.38 : 0.62 + Math.sin(e.step * 6) * 0.05, 0); o.rotation.z = e.state === 'lunge' ? 0.3 : c ? -0.25 : 0; } },
    { geo: () => shard(0.09, 0.95).rotateX(Math.PI), n: 6, pose: legPair(6, 0.62, 0.42, 0.16) },
    { geo: () => shard(0.13, 0.7).rotateZ(-Math.PI / 2), n: 2, pose: (e, t, i, o) => { o.position.set(0.75, 0.62, i ? 0.2 : -0.2); o.rotation.y = i ? -0.25 : 0.25; } },
    { geo: () => new THREE.SphereGeometry(0.13, 8, 6), glow: true, pose: (e, t, i, o) => { o.position.set(0.5, 0.78, 0); } },
  ],
  loiterer: [
    { geo: () => poleShape().scale(1.05, 0.98, 1.05), pose: (e, t, i, o) => { const a = !e.post, s = e.state === 'sweep'; o.position.y = a ? 0.35 : 0; o.rotation.set(a ? Math.sin(e.step * 2.6) * 0.08 : 0.02, s ? Math.sin(clamp(e.t / 0.62, 0, 1.6) * 3.4) * 2.6 : 0, a ? -0.12 - (s ? 0.35 : 0) : 0); } },
    { geo: () => shard(0.13, 1.5).rotateX(Math.PI), n: 4, pose: (e, t, i, o) => { if (e.post) { o.scale.setScalar(0.001); return; } const a = i * TAU / 4 + 0.78, ph = e.step * 2.4 + (i % 2) * Math.PI; o.position.set(Math.cos(a) * 0.5 + Math.sin(ph) * 0.2, 0.7, Math.sin(a) * 0.5); o.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55 + Math.sin(ph) * 0.25); } },
    { geo: () => new THREE.SphereGeometry(0.24, 8, 6), glow: true, pose: (e, t, i, o) => { const s = e.state === 'sweep' ? Math.sin(clamp(e.t / 0.62, 0, 1.6) * 3.4) * 2.6 : 0; o.position.set(Math.cos(s) * 1.3, e.post ? 4.05 : 4.2, -Math.sin(s) * 1.3); o.scale.setScalar(e.post ? 0.55 : 1.25); } },
  ],
  gargler: [
    { geo: () => new THREE.SphereGeometry(0.8, 14, 10).scale(1, 0.92, 1), pose: (e, t, i, o) => { const full = clamp(1 - e.cd / 1.2, 0, 1) * (e.awake ? 1 : 0); o.position.y = 1.1; o.scale.set(1 + full * 0.14, 1 + full * 0.2 + Math.sin(t * 3 + e.id) * 0.03, 1 + full * 0.14); } },
    { geo: () => new THREE.TorusGeometry(0.36, 0.13, 6, 12).rotateX(Math.PI / 2), pose: (e, t, i, o) => { o.position.set(0.3, 1.82, 0); o.rotation.z = -0.4; } },
    { geo: () => shard(0.2, 0.75, 5).rotateX(Math.PI), n: 3, pose: (e, t, i, o) => { const a = i * TAU / 3; o.position.set(Math.cos(a) * 0.5, 0.38 + Math.max(0, Math.sin(e.step * 4 + i * 2)) * 0.12, Math.sin(a) * 0.5); o.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); } },
    { geo: () => new THREE.SphereGeometry(0.3, 8, 6), glow: true, pose: (e, t, i, o) => { o.position.set(0.3, 1.78, 0); o.scale.setScalar(0.8 + clamp(1 - e.cd / 1.2, 0, 1) * 0.5); } },
  ],
  bulwark: [
    { geo: () => new THREE.CylinderGeometry(1.35, 1.2, 2.3, 9, 1, true, Math.PI / 2 - 1.15, 2.3).translate(-0.35, 0, 0), side: true, pose: (e, t, i, o) => { o.position.set(e.state === 'aim' ? -0.15 : 0.1, 1.25, 0); o.rotation.z = e.state === 'aim' ? 0.18 : e.state === 'charge' ? -0.25 : 0; } },
    { geo: () => new THREE.DodecahedronGeometry(0.85, 0).scale(1, 1.05, 1), pose: (e, t, i, o) => { o.position.set(-0.3, 1.15 + Math.abs(Math.sin(e.step * 2.4)) * 0.08, 0); } },
    { geo: () => shard(0.28, 0.9, 5).rotateX(Math.PI), n: 4, pose: legPair(4, 0.85, 0.42, 0.2) },
    { geo: () => shard(0.16, 0.9, 5), n: 3, pose: (e, t, i, o) => { o.position.set(-0.75, 1.75, (i - 1) * 0.42); o.rotation.z = 0.7; } },
    { geo: () => new THREE.SphereGeometry(0.42, 8, 6), glow: true, pose: (e, t, i, o) => { o.position.set(-1.05, 1.05, 0); } },
  ],
  choir: [
    { geo: () => new THREE.ConeGeometry(0.5, 1.5, 7).rotateX(Math.PI), pose: (e, t, i, o) => { o.position.y = 1.55 + Math.sin(t * 2 + e.id) * 0.15; } },
    { geo: () => new THREE.SphereGeometry(0.34, 10, 8).scale(0.85, 1.15, 0.8), n: 3, pose: (e, t, i, o) => { const a = (i - 1) * 0.85; o.position.set(Math.cos(a) * 0.35, 2.5 + Math.sin(t * 2 + e.id + i) * 0.12, Math.sin(a) * 0.55); o.rotation.y = -a; } },
    { geo: () => new THREE.TorusGeometry(1.05, 0.06, 5, 26).rotateX(Math.PI / 2), pose: (e, t, i, o) => { o.position.y = 2.2 + Math.sin(t * 2 + e.id) * 0.15; o.rotation.set(Math.sin(t) * 0.2, t, Math.cos(t * 1.3) * 0.2); } },
    { geo: () => new THREE.SphereGeometry(0.11, 6, 5), glow: true, n: 3, pose: (e, t, i, o) => { const a = (i - 1) * 0.85; o.position.set(Math.cos(a) * 0.35 + Math.cos(a) * 0.26, 2.42 + Math.sin(t * 2 + e.id + i) * 0.12, Math.sin(a) * 0.55 + Math.sin(a) * 0.26); o.scale.setScalar(e.cd < 0.4 ? 1.7 : 1); } },
  ],
  root: [
    { geo: () => shard(0.5, 3.6, 5).translate(0, 1.8, 0), n: 7, pose: (e, t, i, o) => { const a = i * 0.9 + e.id, big = i === 0; o.position.set(big ? 0 : Math.cos(a) * 0.9, 0, big ? 0 : Math.sin(a) * 0.9); o.rotation.set(big ? 0 : Math.sin(a) * 0.55, 0, big ? 0 : -Math.cos(a) * 0.55); const s = big ? 1.25 : 0.55 + (i * 37 % 10) / 22; o.scale.set(s, s * (1 + Math.sin(t * 1.4 + i) * 0.03), s); } },
    { geo: () => new THREE.CircleGeometry(7, 26).rotateX(-Math.PI / 2), crust: true, pose: (e, t, i, o) => { o.position.y = 0.07; } },
    { geo: () => new THREE.SphereGeometry(0.75, 10, 8), glow: true, pose: (e, t, i, o) => { o.position.y = 0.9; o.scale.setScalar(1 + Math.sin(t * 3) * 0.12); } },
  ],
  bellwether: [
    { geo: () => new THREE.DodecahedronGeometry(1.8, 0).scale(1.35, 0.95, 0.95), pose: (e, t, i, o) => { o.position.set(-0.3, 3.1 + Math.abs(Math.sin(e.step * 1.1)) * 0.2 - (e.state === 'aim' || e.state === 'slam' ? 0.45 : 0), 0); o.rotation.z = e.state === 'aim' ? -0.15 : 0; } },
    { geo: () => new THREE.CylinderGeometry(0.42, 0.62, 2.8, 6), n: 4, pose: (e, t, i, o) => { const s = i % 2 ? 1 : -1, f = i < 2 ? 1 : -1, ph = e.step * 1.1 + (i === 0 || i === 3 ? 0 : Math.PI); o.position.set(f * 1.35 - 0.3 + Math.sin(ph) * 0.45, 1.4 + Math.max(0, Math.cos(ph)) * 0.35, s * 1.05); o.rotation.z = Math.sin(ph) * 0.3; } },
    { geo: () => new THREE.DodecahedronGeometry(0.95, 0).scale(1.25, 1, 0.85), pose: (e, t, i, o) => { o.position.set(2.2, 3.5 - (e.state === 'aim' ? 0.9 : 0), 0); o.rotation.z = -0.25; } },
    { geo: () => new THREE.TorusGeometry(1.0, 0.24, 6, 14, 4.6), n: 2, pose: (e, t, i, o) => { o.position.set(1.9, 4.1 - (e.state === 'aim' ? 0.9 : 0), i ? 1.15 : -1.15); o.rotation.set(0, i ? -0.45 : 0.45, 0.9); } },
    { geo: () => new THREE.CylinderGeometry(0.28, 0.75, 1.0, 9), pose: (e, t, i, o) => { o.position.set(2.0, 2.1 - (e.state === 'aim' ? 0.6 : 0), 0); o.rotation.set(Math.sin(t * 5) * 0.3, 0, 0); } },
    { geo: () => new THREE.SphereGeometry(0.2, 8, 6), glow: true, n: 2, pose: (e, t, i, o) => { o.position.set(3.05, 3.6 - (e.state === 'aim' ? 0.9 : 0), i ? 0.42 : -0.42); o.scale.setScalar(1.5); } },
    { geo: () => new THREE.SphereGeometry(0.4, 8, 6), glow: true, pose: (e, t, i, o) => { o.position.set(2.0, 1.55 - (e.state === 'aim' ? 0.6 : 0), 0); } },
  ],
  chandelier: [
    ...[2.5, 1.75, 1.0].map((r, k) => ({ geo: () => new THREE.TorusGeometry(r, 0.17, 6, 30).rotateX(Math.PI / 2), pose: (e, t, i, o) => { o.position.y = 3.2 + k * 1.05 + Math.sin(t * 1.3 + k) * 0.12; o.rotation.set(Math.sin(t * 0.9 + k) * 0.08, 0, Math.cos(t * 0.8 + k) * 0.08); } })),
    { geo: () => shard(0.17, 1.3, 5).rotateX(Math.PI), n: 26, pose: (e, t, i, o) => { const k = i < 14 ? 0 : i < 22 ? 1 : 2, r = [2.5, 1.75, 1][k], n = [14, 8, 4][k], a = i / n * TAU + t * (k % 2 ? -0.5 : 0.5) * (e.state === 'volley' ? 4 : 1); o.position.set(Math.cos(a) * r, 2.5 + k * 1.05 + Math.sin(t * 2 + i) * 0.1, Math.sin(a) * r); } },
    { geo: () => new THREE.OctahedronGeometry(0.75, 0).scale(1, 1.8, 1), pose: (e, t, i, o) => { o.position.y = 5.9; o.rotation.y = t; } },
    { geo: () => new THREE.SphereGeometry(0.62, 10, 8), glow: true, pose: (e, t, i, o) => { o.position.y = 3.6; o.scale.setScalar(1.1 + Math.sin(t * 6) * (e.state === 'volley' ? 0.3 : 0.08)); } },
    { geo: () => new THREE.SphereGeometry(0.12, 6, 5), glow: true, n: 14, pose: (e, t, i, o) => { const a = i / 14 * TAU + t * 0.5 * (e.state === 'volley' ? 4 : 1); o.position.set(Math.cos(a) * 2.5, 3.45, Math.sin(a) * 2.5); } },
  ],
  stiltwalker: [
    { geo: () => new THREE.CylinderGeometry(0.13, 0.24, 6.4, 5).translate(0, -3.2, 0), n: 3, pose: (e, t, i, o) => { const a = i * TAU / 3 + 0.5, ph = e.step * 1.3 + i * TAU / 3; o.position.set(Math.cos(a) * 0.5, 6.2, Math.sin(a) * 0.5); o.rotation.set(-Math.sin(a) * 0.36, 0, Math.cos(a) * 0.36 + Math.sin(ph) * 0.2); } },
    { geo: () => new THREE.SphereGeometry(1.25, 9, 6).scale(1, 0.62, 1), pose: (e, t, i, o) => { o.position.y = 6.3 + Math.sin(t * 2) * 0.1; } },
    { geo: () => shard(0.36, 4.4, 5).rotateX(Math.PI).translate(0, -2.2, 0), pose: (e, t, i, o) => { const s = e.state === 'volley' ? Math.abs(Math.sin(t * 9)) : 0; o.position.set(0.5, 6 - s * 1.6, 0); o.rotation.z = 0.25; } },
    { geo: () => new THREE.ConeGeometry(1.7, 0.75, 8), pose: (e, t, i, o) => { o.position.y = 7.2 + Math.sin(t * 2) * 0.1; } },
    { geo: () => new THREE.SphereGeometry(0.24, 8, 6), glow: true, n: 5, pose: (e, t, i, o) => { const a = (i - 2) * 0.42; o.position.set(Math.cos(a) * 1.15, 6.4, Math.sin(a) * 1.15); } },
  ],
};
const MOST = { root: 6, bellwether: 1, chandelier: 1, stiltwalker: 1 };

export class Horde {
  constructor(scene) {
    this.scene = scene; this.kinds = {}; this.base = new THREE.Object3D(); this.o = new THREE.Object3D(); this.m = new THREE.Matrix4(); this.c = new THREE.Color();
    for (const [kind, parts] of Object.entries(KINDS)) this.kinds[kind] = parts.map((p) => {
      const n = (p.n || 1) * (MOST[kind] || 64), mat = p.crust ? new THREE.MeshStandardMaterial({ map: crust(), color: '#f3eef6', roughness: 0.35, transparent: true, alphaTest: 0.05, polygonOffset: true, polygonOffsetFactor: -2 }) : p.glow ? inner() : china(); if (p.side) mat.side = THREE.DoubleSide;
      const mesh = new THREE.InstancedMesh(p.geo(), mat, n); mesh.castShadow = !p.glow && !p.crust; mesh.receiveShadow = !p.glow; mesh.frustumCulled = false; mesh.count = 0; mesh.setColorAt(0, this.c.set('#fff')); scene.add(mesh); return { ...p, each: p.n || 1, mesh };
    });
  }
  update(list, t, ahead) {
    for (const [kind, parts] of Object.entries(this.kinds)) {
      const them = list.filter((e) => e.kind === kind).slice(0, MOST[kind] || 64);
      for (const p of parts) p.mesh.count = 0;
      them.forEach((e) => {
        const b = this.base; b.position.set(e.x + (e.stun > 0 ? 0 : e.vx * ahead), e.lift || 0, e.z + (e.stun > 0 ? 0 : e.vz * ahead)); b.rotation.set(0, -e.yaw, 0); const grow = e.born === undefined ? 1 : Math.min(1, (t - e.born) * 2.6); b.scale.setScalar(Math.max(0.01, grow)); b.updateMatrix();
        const frozen = e.stun > 0.15, tt = frozen ? (e.froze ??= t) : t; if (!frozen) e.froze = undefined;
        for (const p of parts) for (let i = 0; i < p.each; i++) {
          const o = this.o; o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); p.pose(e, tt, i, o); o.updateMatrix(); this.m.multiplyMatrices(b.matrix, o.matrix);
          const k = p.mesh.count++; p.mesh.setMatrixAt(k, this.m); p.mesh.setColorAt(k, frozen ? this.c.set(p.glow ? '#ffffff' : '#ff7a72') : e.hurt > 0 && !p.crust ? this.c.setRGB(3, 2.2, 2.2) : e.ward > 0 && e.kind !== 'choir' && !p.glow ? this.c.set('#c9a8ff') : this.c.set(p.glow && !e.awake && kind !== 'root' ? '#5a4a7a' : '#ffffff'));
        }
      });
      for (const p of parts) { p.mesh.instanceMatrix.needsUpdate = true; if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true; }
    }
  }
}

/** The lift: a goods cage on a cable that comes down out of nowhere. */
export class Lift {
  constructor(scene) {
    const g = this.root = new THREE.Group(), steel = std('#e8632c', { roughness: 0.5, metalness: 0.2 }), dark = std('#2f3138', { metalness: 0.4 }), add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    add(new THREE.CylinderGeometry(2.9, 3.05, 0.22, 8), dark, 0, 0.12, 0); for (let i = 0; i < 8; i++) { const a = (i + 0.5) * TAU / 8; if (i % 2) add(new THREE.BoxGeometry(0.16, 4.2, 0.16), steel, Math.cos(a) * 2.7, 2.2, Math.sin(a) * 2.7); }
    const top = add(new THREE.TorusGeometry(2.7, 0.14, 6, 8), steel, 0, 4.3, 0); top.rotation.x = Math.PI / 2; top.rotation.z = Math.PI / 8;
    for (let i = 0; i < 4; i++) { const b = add(new THREE.BoxGeometry(5.4, 0.12, 0.12), steel, 0, 4.4, 0); b.rotation.y = i * Math.PI / 4 + Math.PI / 8; }
    add(new THREE.CylinderGeometry(0.5, 0.5, 0.7, 10), dark, 0, 4.8, 0); add(new THREE.CylinderGeometry(0.05, 0.05, 90, 5), dark, 0, 50, 0); this.lamp = add(new THREE.CylinderGeometry(1.1, 1.1, 0.08, 12), lamp('#fff2cf'), 0, 4.25, 0);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 60, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })); this.beam.position.y = 30;
    this.pad = new THREE.Mesh(new THREE.RingGeometry(2.9, 3.3, 40).rotateX(-Math.PI / 2), lamp('#ffc21a')); this.pad.position.y = 0.09; this.fill = new THREE.Mesh(new THREE.CircleGeometry(2.8, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffc21a', transparent: true, opacity: 0.55, depthWrite: false })); this.fill.position.y = 0.26;
    this.spot = new THREE.Group(); this.spot.add(this.beam, this.pad, this.fill); scene.add(g, this.spot);
  }
  update(l, t, full) {
    const on = l.state !== 'gone'; this.spot.visible = on; this.root.visible = l.state === 'here' || (l.state === 'coming' && l.t < 2.2); if (!on) return;
    this.spot.position.set(l.x, 0, l.z); const drop = l.state === 'coming' ? (l.t / 2.2) ** 2 * 60 : l.up || 0; this.root.position.set(l.x, drop, l.z); this.root.rotation.y = 0.4; this.pad.scale.setScalar(l.state === 'coming' ? 1 + 0.12 * Math.sin(t * 6) : 1); this.fill.scale.setScalar(Math.max(0.001, l.state === 'here' ? l.on / full : 0)); this.beam.material.opacity = 0.1 + 0.04 * Math.sin(t * 3);
  }
}
