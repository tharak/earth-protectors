// The Signals, the Hermits and the lift, built from simple shapes. Every pose is a list of angles that the joints hurry towards.
import * as THREE from 'three';
import { HERMITS, SUITS } from './data.js';
import { TAU, clamp } from './util.js';
import { poleShape } from './stage.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, ...o });
const lamp = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), tube = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n), ball = (r, n = 14) => new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7)), pill = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10);
const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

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

/** What is held in the right hand, pointing along x. [geometry, colour, x, y, z, rx, ry, rz, glows] */
const HELD = {
  gloves: [],
  crowbar: [[tube(0.03, 0.03, 0.95, 8), '#2f7bd0', 0.38, 0, 0, 0, 0, Math.PI / 2], [box(0.2, 0.06, 0.07), '#2f7bd0', 0.86, 0.07, 0, 0, 0, 0.9]],
  shovel: [[tube(0.032, 0.032, 1.35, 8), '#b8834a', 0.5, 0, 0, 0, 0, Math.PI / 2], [box(0.42, 0.03, 0.34), '#c9ced4', 1.36, 0, 0], [box(0.05, 0.07, 0.28), '#e8632c', -0.18, 0, 0]],
  saw: [[box(0.5, 0.24, 0.2), '#e8632c', 0.28, 0, 0], [tube(0.32, 0.32, 0.03, 24), '#d5dade', 0.8, 0, 0, Math.PI / 2], [tube(0.1, 0.1, 0.06, 12), '#33343a', 0.8, 0, 0, Math.PI / 2], [box(0.1, 0.28, 0.05), '#33343a', 0.12, 0.2, 0]],
  maul: [[tube(0.035, 0.035, 1.2, 8), '#d9b06a', 0.45, 0, 0, 0, 0, Math.PI / 2], [box(0.24, 0.52, 0.24), '#5b6069', 1.06, 0, 0], [box(0.26, 0.08, 0.26), '#ffc21a', 1.06, 0.2, 0], [box(0.26, 0.08, 0.26), '#ffc21a', 1.06, -0.2, 0]],
  driver: [[tube(0.19, 0.19, 0.62, 12), '#f2b21b', 0.3, 0, 0, 0, 0, Math.PI / 2], [tube(0.1, 0.1, 0.4, 10), '#a9acb3', 0.76, 0, 0, 0, 0, Math.PI / 2], [tube(0.2, 0.16, 0.14, 12), '#33343a', 0.98, 0, 0, 0, 0, Math.PI / 2], [box(0.2, 0.3, 0.05), '#33343a', 0.12, 0.2, 0]],
};
const GUNS = {
  rivet: [[box(0.4, 0.13, 0.11), '#d9d4c8', 0.16, 0.06, 0], [box(0.12, 0.2, 0.1), '#33343a', 0.02, -0.06, 0]],
  stapler: [[box(0.55, 0.14, 0.12), '#e8632c', 0.22, 0.06, 0], [box(0.14, 0.24, 0.09), '#33343a', 0.06, -0.08, 0]],
  salter: [[box(0.4, 0.24, 0.24), '#f0efe9', 0.1, 0.08, 0], [new THREE.ConeGeometry(0.2, 0.3, 12), '#33343a', 0.42, 0.06, 0, 0, 0, Math.PI / 2]],
  transit: [[box(0.32, 0.24, 0.2), '#f0c419', 0.06, 0.08, 0], [box(0.6, 0.08, 0.08), '#33343a', 0.46, 0.08, 0], [ball(0.05, 8), '#ff5147', 0.78, 0.08, 0, 0, 0, 0, true]],
};
const assemble = (list, into) => { into.clear(); for (const [geo, color, x, y, z, rx = 0, ry = 0, rz = 0, glows] of list) { const m = new THREE.Mesh(geo, glows ? lamp(color) : std(color, { metalness: 0.2 })); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; into.add(m); } };
/** The signal weapons: each is its road sign, turned into something you can swing. */
function signalWeapon(kind, into, other) {
  into.clear(); other.clear(); const C = SUITS[kind].color, add = (to, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; to.add(m); return m; };
  const paint = std(C, { emissive: C, emissiveIntensity: 0.35, roughness: 0.3 }), white = std('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.35 }), steel = std('#c9ced4', { metalness: 0.5, roughness: 0.35 });
  if (kind === 'caution') { add(into, tube(0.035, 0.035, 2.3, 8), steel, 0.35, 0, 0, 0, 0, Math.PI / 2); add(into, plate(kind, 0.05, 0.95), white, 1.75, 0, 0, 0, 0, -Math.PI / 2); add(into, plate(kind, 0.08, 0.72), paint, 1.73, 0, 0, 0, 0, -Math.PI / 2); add(into, box(0.1, 0.12, 0.12), paint, 1.3, 0, 0); }
  if (kind === 'stop') { add(into, tube(0.045, 0.045, 1.5, 8), steel, 0.5, 0, 0, 0, 0, Math.PI / 2); add(into, plate(kind, 0.34, 0.92), white, 1.3, 0, 0); add(into, plate(kind, 0.4, 0.74), paint, 1.3, 0, 0); }
  if (kind === 'go') for (const to of [into, other]) { add(to, box(0.28, 0.06, 0.06), steel, 0.02, 0, 0); add(to, plate(kind, 0.03, 0.66).scale(0.62, 1.55, 1), white, 0.72, 0, 0, 0, 0, -Math.PI / 2); add(to, plate(kind, 0.05, 0.5).scale(0.62, 1.55, 1), paint, 0.72, 0, 0, 0, 0, -Math.PI / 2); }
  if (kind === 'detour') { add(into, new THREE.TorusGeometry(0.55, 0.09, 6, 36), white, 0.62, 0, 0); add(into, new THREE.TorusGeometry(0.55, 0.075, 6, 36), paint, 0.62, 0, 0).scale.set(1.08, 1.08, 1.9); add(into, box(0.3, 0.09, 0.09), steel, 0.02, 0, 0); }
  return into;
}

// ---- poses: C chest, B body, l and r arms [out, turn, raise, elbow], L and R legs [out, turn, raise, knee], y height
const STAND = { C: [0, -0.3, -0.06], B: [0, 0, 0], H: [0, 0.25, 0], r: [-0.3, 0, 0.75, 1.35], l: [0.25, 0, 1.05, 1.25], L: [0.12, 0, 0.4, -0.45], R: [-0.16, 0, -0.32, -0.4], y: -0.08 };
const ARMED = { ...STAND, r: [-0.35, 0, 0.85, 0.75], l: [0.25, 0, 0.9, 1.0] };
const P = (o, base = STAND) => ({ ...base, ...o });
/** [before it lands, after it lands] for each strike of the chain. */
const FISTS = [
  [P({ C: [0, -0.75, 0], r: [-0.2, 0, -0.35, 2.1] }), P({ C: [0, 0.75, -0.12], r: [0.1, 0, 1.6, 0] })],
  [P({ C: [0, 0.7, 0], l: [0.2, 0, -0.35, 2.1] }), P({ C: [0, -0.75, -0.12], l: [-0.1, 0, 1.6, 0] })],
  [P({ C: [0.1, -0.8, -0.3], r: [-0.2, 0, -0.2, 0.9], y: -0.24 }), P({ C: [0, 0.6, 0.18], r: [0, 0, 2.35, 0.5], y: 0.05 })],
  [P({ C: [0, -0.6, 0.1], R: [-0.4, 0, -0.5, -1.3] }), P({ C: [0, 0.2, 0.45], B: [0, 0, 0.12], R: [-0.2, 0, 1.75, 0], l: [0.9, 0, 0.6, 0.6], r: [-0.9, 0, 0.1, 0.5] })],
];
const BLADE = [
  [P({ C: [0, -0.95, 0.1], r: [-0.9, 0, 2.2, 0.7] }, ARMED), P({ C: [0, 0.75, -0.2], r: [0.35, 0, 1.0, 0.05] }, ARMED)],
  [P({ C: [0, 0.95, 0], r: [0.7, 0, 1.4, 1.1] }, ARMED), P({ C: [0, -0.8, -0.1], r: [-0.95, 0, 1.45, 0] }, ARMED)],
  [P({ C: [0, -0.3, 0.35], r: [-0.1, 0, 3.1, 0.6], l: [0.1, 0, 2.7, 0.8] }, ARMED), P({ C: [0, 0.15, -0.5], r: [0, 0, 0.95, 0], l: [0.1, 0, 0.8, 0.3], y: -0.2 }, ARMED)],
  [P({ C: [0, -1, 0], r: [-1.2, 0, 1.5, 0.3], y: -0.2 }, ARMED), P({ C: [0, 0.5, -0.1], r: [-1.1, 0, 1.55, 0], l: [1.1, 0, 0.8, 0.4], y: -0.12 }, ARMED)],
];
const BIG = { fists: [P({ C: [0, -1.1, 0.15], r: [-0.6, 0, -0.5, 1.7], y: -0.2 }), P({ C: [0, 0.95, -0.3], r: [0.1, 0, 1.6, 0.05], L: [0.1, 0, 0.8, -0.8], R: [-0.1, 0, -0.75, -0.1], y: -0.22 })], blade: [P({ C: [0, -0.6, 0.45], r: [-0.2, 0, 3.4, 0.7], l: [0.2, 0, 2.9, 1], y: 0.02 }, ARMED), P({ C: [0, 0.3, -0.7], r: [0, 0, 0.85, 0], l: [0.15, 0, 0.7, 0.4], L: [0.1, 0, 0.9, -0.95], R: [-0.1, 0, -0.8, -0.1], y: -0.3 }, ARMED)] };
const HERO = {
  guard: P({ C: [0, 0.05, -0.1], r: [0.4, 0, 1.3, 1.75], l: [-0.4, 0, 1.45, 1.6], y: -0.16 }), hurt: P({ C: [0.1, 0.3, 0.5], H: [0, 0, 0.4], r: [-0.8, 0, 0.3, 0.4], l: [0.8, 0, 0.3, 0.4] }), broken: P({ C: [0, 0.2, 0.35], H: [0, 0, -0.5], r: [-0.4, 0, 0.1, 0.2], l: [0.5, 0, 0.1, 0.2], y: -0.3, L: [0.2, 0, 0.6, -1], R: [-0.2, 0, 0.1, -1] }),
  shoot: P({ C: [0, 0.75, 0], l: [0, 0, 1.6, 0], H: [0, -0.6, 0] }), flyA: P({ B: [0, 0, 0.3], L: [0, 0, 1.2, -1.9], R: [-0.1, 0, 0.6, -1.5], y: 0.35 }), flyB: P({ B: [0, 0, 0.95], C: [0, 0, 0.2], H: [0, 0, -0.9], R: [0, 0, 0.75, 0], L: [0, 0, 1.4, -2.1], r: [-1, 0, 0.2, 0.6], l: [0.7, 0, 0.6, 1.3], y: 0.62 }),
  ready: { C: [0, 0.15, 0], B: [0, 0, 0], H: [0, 0, 0], L: [-0.22, 0, 0.1, 0], R: [0.22, 0, -0.05, 0], l: [-0.35, 0, 0.1, 0.5], r: [0.9, 0, 0.5, 1.4], y: 0 },
  signal: { C: [0.12, 0.35, 0], B: [0, 0, 0], H: [0, 0, 0], L: [-0.6, 0, 0.5, -0.5], R: [0.75, 0, -0.2, 0], r: [1.9, 0, 1.1, 0.1], l: [-0.3, 0, 1.55, 1.3], y: -0.2 },
  turned: { C: [0, -0.3, 0], B: [0, 0, 0], H: [0, 0.5, 0], L: [-0.4, 0, 0.35, 0], R: [0.4, 0, -0.35, 0], l: [-0.5, 0, 0.2, 0.2], r: [0.45, 0, 3, 0], y: -0.1 },
  call: { C: [0, 0, 0.2], B: [0, 0, 0], H: [0, 0, 0.4], L: [-0.35, 0, 0.25, 0], R: [0.35, 0, -0.25, 0], r: [-0.1, 0, 3.1, 0], l: [0.5, 0, 0.4, 1.9], y: -0.04 },
  show: { C: [0, -0.35, 0], B: [0, 0, 0], H: [0, 0.3, 0], L: [-0.55, 0, 0.6, -0.7], R: [0.6, 0, -0.45, 0], r: [-0.7, 0, 1.5, 0.2], l: [0.4, 0, 1.2, 1.7], y: -0.22 },
  title: { C: [0, -0.2, 0], B: [0, 0, 0], H: [0, 0.1, 0.05], L: [-0.4, 0, 0.3, -0.2], R: [0.4, 0, -0.3, 0], r: [1.15, 0, 0.35, 1.5], l: [-0.55, 0, -0.15, 1.7], y: -0.08 },
  fallen: { C: [0, 0, 0], B: [0, 0, -1.4], H: [0, 0, 0.3], L: [0, 0, 0.2, -0.5], R: [0, 0, -0.1, -0.2], r: [-0.4, 0, 0.3, 0.5], l: [0.3, 0, 2.4, 0.3], y: 0.22 },
};
/** Moves a set of joints towards a pose. */
function settle(now, joints, pose, k) {
  for (const key in joints) { const to = pose[key]; if (to === undefined) continue; const q = now[key] ||= Array.isArray(to) ? [...to] : to; if (Array.isArray(to)) { for (let i = 0; i < to.length; i++) q[i] += (to[i] - q[i]) * k; joints[key](q); } else { now[key] = q + (to - q) * k; joints[key](now[key]); } }
}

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
    this.arms = [-1, 1].map((s) => { const g = limb(this.chest, 0, 0.56, s * 0.42); add(new THREE.SphereGeometry(0.21, 10, 6, 0, TAU, 0, 1.7), main, g, 0, 0.02, s * 0.04); add(new THREE.CapsuleGeometry(0.1, 0.26, 3, 8), dark, g, 0, -0.2, 0); const fore = limb(g, 0, -0.38, 0); add(new THREE.CapsuleGeometry(0.115, 0.2, 3, 8), main, fore, 0, -0.12, 0); add(new THREE.SphereGeometry(0.11, 8, 6), white, fore, 0, -0.3, 0); const fist = limb(fore, 0, -0.3, 0); return { g, fore, fist }; });
    this.head = limb(this.chest, 0.02, 0.84, 0);
    add(new THREE.SphereGeometry(0.27, 16, 12), main, this.head, 0, 0.06, 0).scale.set(1, 1.08, 0.94);
    add(new THREE.BoxGeometry(0.2, 0.17, 0.42), std('#0d0e14', { roughness: 0.08, metalness: 0.7 }), this.head, 0.16, 0.08, 0); // the visor
    add(new THREE.BoxGeometry(0.04, 0.05, 0.38), lamp(kind === 'caution' ? '#ffffff' : '#ffe27a'), this.head, 0.265, 0.09, 0);
    add(new THREE.BoxGeometry(0.16, 0.12, 0.24), white, this.head, 0.17, -0.12, 0);
    const crest = this.crest = limb(this.head, -0.1, 0.34, 0);
    add(plate(kind, 0.05, 0.86), white, crest, 0, 0.1, 0, 0, Math.PI / 2, 0); add(plate(kind, 0.08, 0.66), main, crest, 0, 0.1, 0, 0, Math.PI / 2, 0);
    this.tool = null; this.held = new THREE.Group(); this.arms[1].fist.add(this.held); this.off = new THREE.Group(); this.arms[0].fist.add(this.off); this.pistol = new THREE.Group(); this.arms[0].fist.add(this.pistol); this.pistol.rotation.z = -Math.PI / 2; this.now = {};
    // the scarf
    this.N = 9; this.knots = Array.from({ length: this.N }, () => new THREE.Vector3()); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.N * 6), 3)); const ix = []; for (let i = 0; i < this.N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix);
    this.scarf = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: kind === 'stop' ? '#fff6e0' : kind === 'caution' ? '#d8322c' : '#fff0c9', side: THREE.DoubleSide, roughness: 0.8 })); this.scarf.frustumCulled = false; this.scarf.castShadow = true;
    this.t = Math.random() * 9; this.walk = 0; this.fresh = true;
  }
  /** tool: an id from TOOLS, or 'signal' for the weapon of this suit. */
  hold(tool, gun) {
    if (this.tool !== tool) { this.tool = tool; this.blade = tool !== 'gloves'; if (tool === 'signal') signalWeapon(this.kind, this.held, this.off); else { assemble(HELD[tool] || [], this.held); this.off.clear(); } this.held.rotation.z = -0.95; this.off.rotation.z = -0.95; }
    if (this.gun !== gun) { this.gun = gun; assemble(GUNS[gun] || [], this.pistol); }
  }
  /** s: { x, z, yaw, vx, vz, state, act, guard, fight, posing, k, close, tool, gun } */
  update(dt, s) {
    this.t += dt; const v = Math.hypot(s.vx, s.vz), go = clamp(v / 6, 0, 1.25), dir = Math.atan2(s.vz, s.vx) - s.yaw, ahead = v > 0.4 ? Math.cos(dir) : 1, aside = v > 0.4 ? Math.sin(dir) : 0; this.walk += dt * v * 1.5 * (ahead < -0.25 ? -1 : 1);
    this.crest.rotation.z = 0.24; this.root.position.set(s.x, 0, s.z); this.root.rotation.y = -s.yaw; this.hold(s.tool, s.gun); this.pistol.visible = s.act?.kind === 'shoot'; this.held.visible = !s.bare; this.off.visible = !s.bare;
    let pose = this.blade ? ARMED : STAND, rate = 13, spin = 0, step = true; const a = s.act;
    if (s.state === 'down' || s.state === 'gone') { pose = HERO.fallen; rate = 9; step = false; }
    else if (s.posing) { pose = HERO[s.posing]; rate = s.k > 0.98 ? 40 : 16; step = false; }
    else if (a) {
      step = false;
      if (a.move) { const set = a.kind === 'flying' ? [HERO.flyA, HERO.flyB] : a.kind === 'heavy' ? BIG[this.blade ? 'blade' : 'fists'] : (this.blade ? BLADE : FISTS)[a.n], late = a.t >= a.hit - 0.045; pose = set[late ? 1 : 0]; rate = late ? (a.t > a.hit + 0.16 ? 9 : 55) : 34; if (a.n === 3) spin = -TAU * smooth(a.t / (a.hit + 0.07)); }
      if (a.kind === 'shoot') { pose = HERO.shoot; rate = 40; } if (a.kind === 'hurt') { pose = HERO.hurt; rate = 34; } if (a.kind === 'broken') { pose = HERO.broken; rate = 16; }
      if (a.kind === 'dodge') { pose = P({ B: [clamp(-a.side, -1, 1) * -0.42, 0, 0], y: -0.32, L: [0.5, 0, 0.7, -1.2], R: [-0.6, 0, -0.4, -0.5], C: [0, 0, -0.35] }, this.blade ? ARMED : STAND); rate = 30; }
      if (a.kind === 'signal') { pose = a.t < 0.62 ? HERO.call : HERO.show; rate = a.t < 0.62 ? 16 : 30; } if (a.kind === 'finish') { pose = a.t < 0.7 ? HERO.show : a.t < a.hit ? (a.t < 0.86 ? BIG.blade[0] : BIG.blade[1]) : BIG.blade[1]; rate = 32; }
    } else if (s.guard) { pose = HERO.guard; rate = 45; }
    const w = Math.sin(this.walk), c = Math.cos(this.walk); let q = pose;
    if (step && go > 0.08) { // running, or stepping around an opponent
      const free = !s.fight && !s.guard, sw = 0.85 * go * Math.max(0.35, Math.abs(ahead)); q = { ...pose, L: [aside * w * 0.5 * go + 0.05, 0, w * sw, -Math.max(0, -c) * 1.25 * go - 0.12], R: [aside * -w * 0.5 * go - 0.05, 0, -w * sw, -Math.max(0, c) * 1.25 * go - 0.12], y: -0.05 + Math.abs(c) * 0.07 * go }; rate = 26;
      if (free) Object.assign(q, { C: [0, w * 0.22, -0.2 * go], H: [0, -w * 0.15, 0.1], r: [-0.12, 0, w * 0.95, 1.35], l: [0.12, 0, -w * 0.95, 1.35] });
    } else if (step) q = { ...pose, y: pose.y + Math.sin(this.t * 2.6) * 0.018 };
    const [L, R] = this.legs, [l, r] = this.arms, arm = (g) => (o) => { g.g.rotation.set(o[0], o[1], o[2]); g.fore.rotation.set(0, 0, o[3]); }, leg = (g) => (o) => { g.g.rotation.set(o[0], o[1], o[2]); g.shin.rotation.z = o[3]; };
    settle(this.now, { C: (o) => this.chest.rotation.set(o[0], o[1], o[2]), B: (o) => this.body.rotation.set(o[0], o[1] + spin, o[2]), H: (o) => this.head.rotation.set(o[0], o[1], o[2]), l: arm(l), r: arm(r), L: leg(L), R: leg(R), y: (o) => (this.body.position.y = o) }, q, dt ? 1 - Math.exp(-rate * dt) : s.k > 0.9 ? 1 : 0);
    this.root.updateMatrixWorld(true); this.cloth(dt, s, v);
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

// ---- the Hermits: something soft, wearing something from the street

const SKIN = '#51307f', SKIN2 = '#7a4bb8';
/** hip: how high the body hangs, legs, legR, legW: how many, how thick, how far apart; sh: the shoulders [x, y, z]; arm: length and thickness; tall: for bars and marks above the head. */
const BUILD = {
  cone: { hip: 0.62, legs: 2, legR: 0.12, legW: 0.2, sh: [0.05, 0.5, 0.46], arm: [0.38, 0.11], tall: 2, eyes: [[0.47, 0.58, 0.15], [0.47, 0.58, -0.15]], shell(a, M) { a(new THREE.ConeGeometry(0.62, 1.35, 24, 1, true), M('#ff5a12'), 0, 1.0, 0); a(tube(0.27, 0.36, 0.2, 24), M('#ffffff'), 0, 1.13, 0); a(tube(0.43, 0.52, 0.2, 24), M('#ffffff'), 0, 0.78, 0); a(ball(0.44), M(SKIN), 0, 0.32, 0, 0, 0, 0, [1, 1.05, 1]); a(tube(0.1, 0.13, 0.12, 12), M('#ff5a12'), 0, 1.68, 0); }, fist(a, M) { a(ball(0.17), M(SKIN2)); } },
  lamp: { hip: 0.95, legs: 2, legR: 0.1, legW: 0.2, sh: [0, 0.95, 0.36], arm: [0.55, 0.09], tall: 2.7, eyes: [[0.32, 1.3, 0.12], [0.32, 1.3, -0.12], [0.35, 1.47, 0]], shell(a, M) { a(pill(0.24, 0.7), M(SKIN), 0, 0.42, 0); a(box(0.46, 0.7, 0.58), M('#8b949c'), 0, 0.52, 0); a(box(0.02, 0.32, 0.3), M('#ffc21a'), 0.24, 0.56, 0); a(box(0.03, 0.2, 0.05), M('#16150f'), 0.25, 0.56, 0, 0.35); a(ball(0.3), M(SKIN), 0.05, 1.33, 0); a(new THREE.ConeGeometry(0.44, 0.3, 16), M('#3d4046'), 0, 1.66, 0); }, fist(a, M, side, e) { a(ball(0.13), M(SKIN2)); if (side > 0) { const g = new THREE.Group(); g.rotation.z = -1.15; g.position.x = 0; a.to.add(g); const m = a(poleShape().rotateZ(-Math.PI / 2).scale(0.74, 0.86, 0.86), M('#3d4046', { metalness: 0.4 }), 0, 0, 0); g.add(m); m.position.set(-0.7, 0, 0); const b = a(ball(0.2), lamp('#ffe2ae'), 0, 0, 0); g.add(b); b.position.set(2.4, -1.02, 0); } } },
  hydrant: { hip: 0.55, legs: 2, legR: 0.17, legW: 0.3, sh: [0, 0.78, 0.68], arm: [0.36, 0.15], tall: 2.2, eyes: [[0.52, 0.98, 0.17], [0.52, 0.98, -0.17]], shell(a, M) { const R = M('#dd2424', { roughness: 0.35 }); a(tube(0.56, 0.6, 1.0, 18), R, 0, 0.5, 0); a(tube(0.66, 0.66, 0.12, 18), R, 0, 0.98, 0); a(tube(0.68, 0.68, 0.12, 18), R, 0, 0.04, 0); a(ball(0.55), R, 0, 1.03, 0, 0, 0, 0, [1, 0.72, 1]); a(tube(0.12, 0.16, 0.2, 6), M('#ffc21a'), 0, 1.48, 0); a(tube(0.27, 0.27, 0.24, 14), M('#ffc21a'), 0.62, 0.5, 0, 0, 0, Math.PI / 2); a(tube(0.17, 0.17, 0.05, 14), M('#241536'), 0.75, 0.5, 0, 0, 0, Math.PI / 2); }, fist(a, M) { a(tube(0.25, 0.25, 0.3, 12), M('#ffc21a'), 0, -0.08, 0); a(tube(0.12, 0.12, 0.12, 5), M('#dd2424'), 0, -0.28, 0); } },
  shutter: { hip: 0.75, legs: 2, legR: 0.18, legW: 0.34, sh: [0, 1.0, 0.72], arm: [0.46, 0.15], tall: 2.6, eyes: [[0.5, 1.42, 0.2], [0.5, 1.42, -0.2]], shell(a, M) { a(ball(0.6), M(SKIN), 0, 0.6, 0, 0, 0, 0, [0.9, 1.15, 1.05]); a(ball(0.36), M(SKIN), 0.18, 1.38, 0); a(box(1.0, 0.5, 1.7), M('#e23b6d'), -0.05, 1.86, 0); a(box(0.04, 0.24, 1.3), M('#fff6da'), 0.47, 1.88, 0); a(box(0.7, 0.1, 1.7), M('#f7f0dc'), 0.42, 1.56, 0, 0, 0, -0.45); }, fist(a, M, side) { if (side < 0) { for (let i = 0; i < 9; i++) a(box(0.07 + (i % 2) * 0.05, 0.2, 1.5), M(i === 0 || i === 8 ? '#ffc21a' : '#a3adb7', { metalness: 0.45, roughness: 0.35 }), 0.16, 0.62 - i * 0.2, 0.42); } else { a(box(0.34, 0.36, 0.36), M('#e8b51e', { metalness: 0.4 }), 0, -0.14, 0); a(new THREE.TorusGeometry(0.13, 0.045, 6, 14, Math.PI), M('#8f979f'), 0, 0.06, 0); } } },
  tannoy: { hip: 0.85, legs: 3, legR: 0.09, legW: 0.3, sh: [0, 0.9, 0.42], arm: [0.52, 0.09], tall: 2.7, eyes: [[0.32, 1.03, 0.14], [0.32, 1.03, -0.14]], shell(a, M) { a(pill(0.3, 0.5), M(SKIN), 0, 0.55, 0); a(box(0.5, 0.5, 0.62), M('#4f7f74'), 0, 0.4, 0); for (const [y, z, r] of [[1.5, 0, 0.44], [1.34, 0.46, 0.3], [1.34, -0.46, 0.3]]) { a(new THREE.CylinderGeometry(r, 0.09, 0.55, 18, 1, true), M('#e9e6da', { side: THREE.DoubleSide }), 0.2, y, z, 0, 0, -Math.PI / 2); a(tube(0.1, 0.1, 0.2, 10), M('#33343a'), -0.1, y, z, 0, 0, Math.PI / 2); } }, fist(a, M) { a(new THREE.CylinderGeometry(0.24, 0.07, 0.42, 14, 1, true).rotateX(Math.PI), M('#e9e6da', { side: THREE.DoubleSide }), 0, -0.2, 0); a(ball(0.11), M(SKIN2)); } },
  skip: { hip: 0.8, legs: 4, legR: 0.18, legW: 0.6, sh: [0.35, 0.75, 0.95], arm: [0.58, 0.2], tall: 2.7, eyes: [[0.98, 1.02, 0.3], [0.98, 1.02, -0.3], [1.0, 1.18, 0]], shell(a, M) { const Y = M('#f0ac12', { roughness: 0.6 }), g = new THREE.CylinderGeometry(1.42, 1.02, 1.1, 4, 1).rotateY(Math.PI / 4); a(g, Y, 0, 0.62, 0, 0, 0, 0, [1, 1, 0.86]); a(box(2.1, 0.12, 1.84), M('#c98a0c'), 0, 1.18, 0); a(ball(0.55), M(SKIN), 0.62, 1.05, 0); for (const [x, z, r] of [[-0.5, 0.4, 0.42], [-0.5, -0.35, 0.5], [0, 0.1, 0.4], [-0.9, 0, 0.35]]) a(new THREE.DodecahedronGeometry(r, 0), M('#8f8b84', { flatShading: true }), x, 1.28, z); a(box(0.12, 0.9, 0.24), M('#c33a2a'), -0.3, 1.7, 0.5, 0.3, 0, 0.4); }, fist(a, M) { a(new THREE.DodecahedronGeometry(0.36, 0), M('#9b978f', { flatShading: true }), 0, -0.14, 0); } },
  tram: { hip: 1.0, legs: 4, legR: 0.24, legW: 0.75, sh: [0.35, 1.35, 1.25], arm: [0.85, 0.24], tall: 4.6, eyes: [[1.12, 1.95, 0.38], [1.12, 1.95, -0.38]], shell(a, M) { const G = M('#12806a', { roughness: 0.35 }), W = M('#f7f0dc'); a(box(2.1, 1.1, 2.0), G, 0, 0.75, 0); a(box(2.12, 0.18, 2.03), W, 0, 1.33, 0); a(box(2.04, 1.15, 1.94), G, 0, 1.95, 0); a(box(0.05, 0.9, 1.55), M('#131b28', { roughness: 0.1, metalness: 0.5 }), 1.03, 1.94, 0); for (const z of [1, -1]) a(box(1.5, 0.7, 0.04), M('#1b2838', { roughness: 0.1 }), -0.1, 2, z * 0.98); a(box(2.2, 0.22, 2.1), W, 0, 2.62, 0); a(box(0.3, 0.34, 1.3), M('#16150f'), 0.95, 2.86, 0); a(box(0.02, 0.2, 1.1), lamp('#ffb23a'), 1.11, 2.86, 0); for (const z of [0.68, -0.68]) a(ball(0.17), lamp('#fff3cf'), 1.06, 0.78, z); a(box(0.3, 0.24, 2.1), M('#33343a'), 1.02, 0.28, 0); a(tube(0.04, 0.04, 1.3, 6), M('#33343a'), -0.3, 3.2, 0, 0, 0, 0.75); a(box(0.1, 0.06, 1.5), M('#33343a'), 0.12, 3.62, 0); a(ball(0.6), M(SKIN), 0, 0.1, 0); }, fist(a, M) { for (const z of [0.16, -0.16]) a(tube(0.42, 0.42, 0.14, 18), M('#6b727b', { metalness: 0.5 }), 0, -0.2, z, Math.PI / 2); a(box(0.34, 0.34, 0.3), M('#33343a'), 0, -0.2, 0); } },
  carousel: { hip: 1.05, legs: 4, legR: 0.22, legW: 0.7, sh: [0.2, 1.05, 1.0], arm: [0.85, 0.18], tall: 5, eyes: [[0.74, 1.55, 0.24], [0.74, 1.55, -0.24], [0.8, 1.8, 0]], shell(a, M) { a(tube(1.75, 1.6, 0.3, 24), M('#e23b4e'), 0, 0.15, 0); a(tube(1.8, 1.8, 0.08, 24), M('#ffd34a', { metalness: 0.4 }), 0, 0.32, 0); a(tube(0.5, 0.6, 2.2, 16), M('#fff3d6'), 0, 1.4, 0); a(ball(0.68), M(SKIN), 0.12, 1.5, 0); for (let i = 0; i < 10; i++) a(new THREE.ConeGeometry(2.05, 0.95, 5, 1, true, i / 10 * TAU, TAU / 10), M(i % 2 ? '#e23b4e' : '#fff3d6', { side: THREE.DoubleSide }), 0, 2.95, 0); a(tube(2.06, 2.06, 0.22, 30), M('#ffd34a', { metalness: 0.4 }), 0, 2.42, 0); a(ball(0.2), M('#ffd34a'), 0, 3.5, 0); for (let i = 0; i < 12; i++) a(ball(0.07, 8), lamp('#fff0b8'), Math.cos(i / 12 * TAU) * 2.08, 2.42, Math.sin(i / 12 * TAU) * 2.08); for (let i = 0; i < 6; i++) { const q = (i + 0.5) / 6 * TAU, x = Math.cos(q) * 1.45, z = Math.sin(q) * 1.45; a(tube(0.035, 0.035, 2.1, 6), M('#ffd34a', { metalness: 0.5 }), x, 1.38, z); const y = 0.95 + (i % 2) * 0.3, c = M(['#5aa9e6', '#ffffff', '#ffb3c8'][i % 3]); a(pill(0.14, 0.34), c, x, y, z, 0, -q - Math.PI / 2, Math.PI / 2); a(box(0.14, 0.36, 0.12), c, x - Math.sin(q) * 0.28, y + 0.24, z + Math.cos(q) * 0.28, 0, -q, 0.3); } }, fist(a, M) { a(ball(0.33), M('#ffd34a', { metalness: 0.45, roughness: 0.3 }), 0, -0.18, 0); a(tube(0.36, 0.36, 0.1, 16), M('#e23b4e'), 0, -0.18, 0); } },
  crane: { hip: 2.1, legs: 4, legR: 0.14, legW: 0.7, sh: [0.1, 1.15, 0.7], arm: [1.0, 0.15], tall: 5, eyes: [[0.62, 1.75, 0.2], [0.62, 1.75, -0.2]], shell(a, M) { const Y = M('#ffbe12'); for (const [x, z] of [[0.36, 0.36], [0.36, -0.36], [-0.36, 0.36], [-0.36, -0.36]]) a(box(0.1, 2.0, 0.1), Y, x, 0.7, z); for (let i = 0; i < 4; i++) for (const s of [1, -1]) { a(box(0.06, 0.92, 0.06), Y, s * 0.36, -0.05 + i * 0.5, 0, 0.95 * (i % 2 ? 1 : -1)); a(box(0.06, 0.92, 0.06), Y, 0, -0.05 + i * 0.5, s * 0.36, 0, 0, 0.95 * (i % 2 ? 1 : -1)); } a(pill(0.26, 1.2), M(SKIN), 0, 0.7, 0); a(box(1.0, 0.85, 1.0), M('#e8e4d8'), 0.05, 2.05, 0); a(box(0.06, 0.55, 0.84), M('#16202e', { roughness: 0.1, metalness: 0.5 }), 0.56, 2.12, 0); a(ball(0.4), M(SKIN), 0.3, 1.72, 0); a(box(0.12, 0.9, 0.12), Y, 0, 2.9, 0); a(ball(0.12, 8), lamp('#ff3b30'), 0, 3.4, 0); }, fist(a, M, side) { if (side > 0) { const Y = M('#ffbe12'); for (const s of [1, -1]) a(box(0.09, 2.3, 0.09), Y, 0, -1.1, s * 0.16); for (let i = 0; i < 5; i++) a(box(0.06, 0.5, 0.06), Y, 0, -0.2 - i * 0.45, 0, 0.8 * (i % 2 ? 1 : -1)); a(new THREE.TorusGeometry(0.34, 0.1, 8, 18, 4.4), M('#c33a2a', { metalness: 0.4 }), 0.1, -2.6, 0, 0, 0, 2.4); } else a(box(0.75, 0.8, 0.75), M('#9b978f'), 0, -0.3, 0); } },
};
const V = (o) => ({ C: [0, 0, 0], l: [0.25, 0, 0.75, 1.1], r: [-0.25, 0, 0.75, 1.1], y: 0, big: 1, ...o });

class Hermit {
  constructor(e) {
    const B = this.B = BUILD[e.kind], root = this.root = new THREE.Group(), mats = this.mats = []; this.kind = e.kind; this.now = {}; this.t = e.id;
    const M = (color, o = {}) => { const k = mats.find((m) => m.key === color + JSON.stringify(o)); if (k) return k.m; const m = std(color, { roughness: 0.5, ...o }); mats.push({ key: color + JSON.stringify(o), m }); return m; };
    const into = (to) => { const a = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sc) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); if (sc) m.scale.set(...sc); m.castShadow = true; to.add(m); return m; }; a.to = to; return a; };
    const group = (to, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); to.add(g); return g; };
    this.body = group(root, 0, B.hip, 0); this.torso = group(this.body, 0, 0, 0); B.shell(into(this.torso), M);
    this.eyes = B.eyes.map(([x, y, z], i) => { const g = group(this.torso, x, y, z), s = HERMITS[e.kind].boss ? 0.2 : e.kind === 'cone' ? 0.13 : 0.115, a = into(g); a(ball(s), M('#fffbe8', { emissive: '#fff3c0', emissiveIntensity: 0.5 })); a(ball(s * 0.55, 10), M('#1a0c28'), s * 0.62, 0, 0); return g; });
    this.legs = Array.from({ length: B.legs }, (_, i) => { const n = B.legs, q = n === 2 ? (i ? 1 : -1) * Math.PI / 2 : (i + 0.5) / n * TAU, g = group(root, n === 2 ? 0 : Math.cos(q) * B.legW, B.hip, Math.sin(q) * B.legW), a = into(g), h = B.hip * 0.52; a(pill(B.legR, h * 0.7), M(SKIN), 0, -h * 0.45, 0); const shin = group(g, 0, -h * 0.95, 0), b = into(shin); b(pill(B.legR * 0.85, h * 0.6), M(SKIN2), 0, -h * 0.4, 0); b(ball(B.legR * 1.35, 10), M(SKIN), B.legR * 0.5, -h * 0.9 + B.legR * 0.5, 0, 0, 0, 0, [1.3, 0.6, 1]); return { g, shin, q, out: n === 2 ? 0 : 0.28 }; });
    this.arms = [-1, 1].map((s) => { const [x, y, z] = B.sh, [len, r] = B.arm, g = group(this.torso, x, y, z * s), a = into(g); a(ball(r * 1.35, 10), M(SKIN)); a(pill(r, len * 0.8), M(SKIN), 0, -len * 0.5, 0); const fore = group(g, 0, -len, 0), b = into(fore); b(pill(r * 0.92, len * 0.75), M(SKIN2), 0, -len * 0.45, 0); const fist = group(fore, 0, -len * 0.95, 0); B.fist(into(fist), M, s); return { g, fore }; });
    if (e.kind === 'lamp') { this.post = new THREE.Group(); const a = into(this.post); a(poleShape(), M('#3d4046', { metalness: 0.4 })); a(ball(0.2), lamp('#ffe2ae'), 1.25, 4.15, 0); this.soft = [this.body, ...this.legs.map((l) => l.g)]; }
    if (this.post) root.add(this.post);
  }
  pose(e, t) {
    const m = e.move, one = e.n % 2 ? 'l' : 'r', other = one === 'l' ? 'r' : 'l', s = one === 'r' ? 1 : -1, boss = HERMITS[e.kind].boss, breath = Math.sin(t * 2.4 + e.id) * 0.03;
    let p = V({ C: [0, -0.15, -0.05 + breath], y: breath }), rate = 9;
    if (!e.awake) return [V({ l: [0.1, 0, 0.1, 0.25], r: [-0.1, 0, 0.1, 0.25], C: [0, Math.sin(t * 0.9 + e.id) * 0.25, breath] }), 5];
    if (HERMITS[e.kind].wall && e.state === 'idle') p = V({ C: [0, 0.25, -0.05], l: [0.05, 0, 1.15, 0.5], r: [-0.5, 0, 0.4, 1.3], y: breath });
    if (e.block > 0 && !HERMITS[e.kind].wall) p = V({ C: [0, 0, 0.1], l: [-0.35, 0, 1.4, 1.2], r: [0.35, 0, 1.4, 1.2] });
    if (e.state === 'wind' || e.state === 'strike') {
      const w = e.state === 'wind', k = w ? smooth(e.t / (m.wind * 0.75)) : 1, hits = m.hits || [0], next = !w && e.n < hits.length ? hits[e.n] - e.t : 0, load = w || next > 0.16, tremble = w && e.t > m.wind * 0.6 ? Math.sin(t * 70) * 0.03 : 0, side = w ? 1 : load ? s : -s, A = side > 0 ? 'r' : 'l', Z = side > 0 ? 'l' : 'r'; rate = load ? 12 : 48;
      if (m.pose === 'swing') p = load ? V({ C: [0, -1.05 * side * k, 0.08 + tremble], [A]: [-1.05 * side * k, 0, 1.55, 0.35], [Z]: [0.3 * side, 0, 0.9, 1.2], y: -0.1 * k }) : V({ C: [0, 1.05 * side, -0.18], [A]: [-0.55 * side, 0, 1.5, 0], [Z]: [0.8 * side, 0, 0.3, 0.6], y: -0.12 });
      if (m.pose === 'thrust') p = load ? V({ C: [0, -0.7 * side * k, 0.12 + tremble], [A]: [-0.15 * side, 0, -0.55 * k, 2.2], [Z]: [0.1 * side, 0, 1.3, 0.6], y: -0.12 * k }) : V({ C: [0, 0.65 * side, -0.3], [A]: [0.1 * side, 0, 1.6, 0], [Z]: [0.4 * side, 0, 0.1, 1.2], y: -0.08 });
      if (m.pose === 'slam') p = load ? V({ C: [0, 0, 0.38 * k + tremble], l: [0.15, 0, 3.0 * k, 0.3], r: [-0.15, 0, 3.0 * k, 0.3], y: 0.16 * k, big: 1 + 0.04 * k }) : V({ C: [0, 0, -0.62], l: [0.1, 0, 0.75, 0], r: [-0.1, 0, 0.75, 0], y: -0.24 });
      if (m.pose === 'crouch') p = load ? V({ C: [0, 0, -0.42 * k + tremble], l: [0.7 * k, 0, -0.9 * k, 0.3], r: [-0.7 * k, 0, -0.9 * k, 0.3], y: -0.3 * k }) : V({ C: [0, 0, -0.62], l: [0.25, 0, 1.9, 0], r: [-0.25, 0, 1.9, 0], y: -0.06 });
      if (m.pose === 'shoot') p = load ? V({ C: [0, 0, 0.3 * k + tremble], l: [0.9 * k, 0, 0.3, 0.5], r: [-0.9 * k, 0, 0.3, 0.5], big: 1 + 0.1 * k }) : V({ C: [0, 0, -0.35], l: [0.9, 0, 0.6, 0.2], r: [-0.9, 0, 0.6, 0.2], big: 0.96 });
      if (m.pose === 'spin') p = V({ C: [0, load && w ? -1.3 * k : 0, 0.04], l: [1.5 * k, 0, 0.1, 0], r: [-1.5 * k, 0, 0.1, 0], y: -0.12 * k });
    }
    if (e.state === 'rest') p = V({ C: [0, 0.2, -0.38 + Math.sin(t * 9) * 0.05], l: [0.1, 0, 0.45, 0.4], r: [-0.1, 0, 0.45, 0.4], y: -0.14 });
    if (e.state === 'flinch') { p = V({ C: [0.15, 0.35, 0.42], l: [0.8, 0, 0.4, 0.4], r: [-0.8, 0, 0.4, 0.4], y: -0.04 }); rate = 30; }
    if (e.state === 'stagger') { p = V({ C: [Math.sin(t * 4) * 0.22, 0, 0.28 + Math.cos(t * 3.1) * 0.1], l: [0.25, 0, 0.05, 0.1], r: [-0.25, 0, 0.05, 0.1], y: -0.26 - (boss ? 0.2 : 0) }); rate = 14; }
    if (e.state === 'leap') { p = V({ C: [0, 0, -0.2], l: [1.1, 0, 2.4, 0.2], r: [-1.1, 0, 2.4, 0.2], y: 0.1 }); }
    if (e.state === 'hop') { p = V({ C: [0, 0, -0.3], y: 0.25 }); rate = 24; }
    return [p, rate];
  }
  update(dt, e, t, ahead) {
    const frozen = e.stun > 0.15, tt = frozen ? (this.froze ??= t) : t; if (!frozen) this.froze = undefined;
    this.root.position.set(e.x + (frozen ? 0 : e.vx * ahead), e.lift || 0, e.z + (frozen ? 0 : e.vz * ahead)); this.root.rotation.y = -e.yaw;
    if (this.post) { this.post.visible = !!e.post; for (const g of this.soft) g.visible = !e.post; if (e.post) return; }
    const [p, rate] = this.pose(e, tt), k = frozen ? 0 : 1 - Math.exp(-rate * dt), whirl = e.move?.pose === 'spin' && e.state === 'strike' ? (this.whirl = (this.whirl || 0) + dt * 15) : (this.whirl = 0), arm = (g) => (o) => { g.g.rotation.set(o[0], o[1], o[2]); g.fore.rotation.set(0, 0, o[3]); };
    settle(this.now, { C: (o) => this.torso.rotation.set(o[0], o[1] - whirl, o[2]), l: arm(this.arms[0]), r: arm(this.arms[1]), y: (o) => (this.body.position.y = this.B.hip * (1 + o)), big: (o) => this.torso.scale.setScalar(o) }, p, dt ? k : 1);
    const v = Math.hypot(e.vx, e.vz), go = clamp(v / 3.4, 0, 1.2), low = this.now.y * this.B.hip, stride = 2.9 / this.B.hip;
    this.legs.forEach((l, i) => { const ph = e.step * stride + (this.legs.length === 2 ? i * Math.PI : i * TAU / this.legs.length * 2), bend = clamp(-low / this.B.hip * 2.6, 0, 1.2); l.g.position.y = this.B.hip + low; l.g.rotation.set(-Math.sin(l.q) * l.out - (this.legs.length === 2 ? (i ? 0.1 : -0.1) : 0), 0, Math.cos(l.q) * l.out + Math.sin(ph) * 0.6 * go + bend * 0.7); l.shin.rotation.z = -Math.max(0, Math.cos(ph)) * 0.9 * go - bend * 1.3; });
    const blink = (tt * 0.31 + e.id * 0.37) % 1 < 0.03 || e.state === 'stagger' ? 0.15 : e.awake ? 1 : 0.35; for (const g of this.eyes) g.scale.y += (blink - g.scale.y) * 0.5;
    const hot = e.hurt > 0 ? Math.ceil(e.hurt / 0.13 * 4) * 0.055 : frozen ? 0.25 : 0; if (hot !== this.hot) { this.hot = hot; for (const { m, key } of this.mats) if (!key.includes('emissive')) { m.emissive.set(frozen && !(e.hurt > 0) ? '#6fd0ff' : '#fff0d0'); m.emissiveIntensity = hot; } }
    const grow = e.born === undefined ? 1 : Math.min(1, (t - e.born) * 3); this.root.scale.setScalar(Math.max(0.02, grow) * (HERMITS[e.kind].boss ? 1.06 : 1.12));
  }
}
export const tallOf = (e) => BUILD[e.kind].tall * 1.1 + (e.lift || 0);
export const colorsOf = { cone: ['#ff5a12', '#ffffff', '#7a4bb8'], lamp: ['#3d4046', '#8b949c', '#ffe2ae'], hydrant: ['#dd2424', '#ffc21a', '#7a4bb8'], shutter: ['#a3adb7', '#e23b6d', '#ffc21a'], tannoy: ['#e9e6da', '#4f7f74', '#7a4bb8'], skip: ['#f0ac12', '#8f8b84', '#c33a2a'], tram: ['#12806a', '#f7f0dc', '#33343a'], carousel: ['#e23b4e', '#fff3d6', '#ffd34a'], crane: ['#ffbe12', '#e8e4d8', '#33343a'] };

/** Everyone who is out there tonight. */
export class Horde {
  constructor(scene) { this.scene = scene; this.all = new Map(); }
  drop(id, h) { this.scene.remove(h.root); h.root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); this.all.delete(id); }
  clear() { for (const [id, h] of this.all) this.drop(id, h); }
  update(list, t, ahead, dt, eye) {
    const live = new Set();
    for (const e of list) {
      const far = Math.hypot(e.x - eye.x, e.z - eye.z); if (far > 130) continue; live.add(e.id);
      let h = this.all.get(e.id); if (!h) { h = new Hermit(e); this.all.set(e.id, h); this.scene.add(h.root); } h.update(dt, e, t, ahead);
    }
    for (const [id, h] of this.all) if (!live.has(id)) this.drop(id, h);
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
