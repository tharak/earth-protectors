// The four helmets: an animal's head in the manner of a transformation hero, its open mouth the visor. All of them stay close
// to the skull, because the camera looks past them. Head space: +x is forward, +y up, the skull is about 0.27 across its radius.
import * as THREE from 'three';
import { SUITS } from './data.js';
import { clamp } from './util.js';

const CENTRE = 0.06, soft = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
/** A swelling of the skull towards x, y, z: h high and w wide, w in radians. */
const lump = (x, y, z, h, w) => { const l = Math.hypot(x, y, z); return (d) => h * Math.exp(-((Math.acos(clamp((d.x * x + d.y * y + d.z * z) / l, -1, 1)) / w) ** 2)); };
const both = (x, y, z, h, w) => [lump(x, y, z, h, w), lump(x, y, -z, h, w)];
const bone = (d) => 1 / Math.hypot(d.x / 0.272, d.y / 0.288, d.z / 0.256);

/** A skull shaped by lumps and painted by direction. */
function mold(lumps, paint) {
  const g = new THREE.SphereGeometry(1, 104, 66), P = g.attributes.position, N = g.attributes.normal, col = new Float32Array(P.count * 3), c = new THREE.Color(), d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(), q = [0, 1, 2, 3].map(() => new THREE.Vector3());
  const at = (v, out) => { v.normalize(); let r = bone(v); for (const f of lumps) r += f(v); return out.copy(v).multiplyScalar(r); };
  for (let i = 0; i < P.count; i++) {
    d.fromBufferAttribute(P, i).normalize(); up.set(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0); a.crossVectors(up, d).normalize(); b.crossVectors(d, a);
    const e = 0.02; at(q[0].copy(d).addScaledVector(a, e), q[0]); at(q[1].copy(d).addScaledVector(a, -e), q[1]); at(q[2].copy(d).addScaledVector(b, e), q[2]); at(q[3].copy(d).addScaledVector(b, -e), q[3]);
    q[0].sub(q[1]); q[2].sub(q[3]); q[1].crossVectors(q[0], q[2]).normalize(); N.setXYZ(i, q[1].x, q[1].y, q[1].z);
    paint(d, c); col.set([c.r, c.g, c.b], i * 3); at(d, q[3]); P.setXYZ(i, q[3].x, q[3].y + CENTRE, q[3].z);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
/** A horn, a tuft, a feather: a tube along points that ends in a tip. */
function spike(points, r, flat = 1, tip = 0.04) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), n = 14, m = 9, F = curve.computeFrenetFrames(n), pos = [], ix = [], p = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { const u = i / n, w = r * Math.max(tip, 1 - u ** 1.6); curve.getPoint(u, p); for (let k = 0; k <= m; k++) { const t = k / m * Math.PI * 2, x = Math.cos(t) * w, y = Math.sin(t) * w * flat, A = F.normals[i], B = F.binormals[i]; pos.push(p.x + A.x * x + B.x * y, p.y + A.y * x + B.y * y, p.z + A.z * x + B.z * y); if (i < n && k < m) { const q = i * (m + 1) + k; ix.push(q, q + 1, q + m + 1, q + 1, q + m + 2, q + m + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** A flat piece with a rounded edge, drawn in x and y and as thick as t: ears and fins. */
function blade(points, t) { const s = new THREE.Shape(); s.moveTo(...points[0]); for (const p of points.slice(1)) p.length > 2 ? s.quadraticCurveTo(...p) : s.lineTo(...p); return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: t * 0.35, bevelThickness: t * 0.35, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, -t / 2); }
/** Part of a ball around the face: the visor and the light in it. */
const band = (r, wide, y0, y1) => new THREE.SphereGeometry(r, 28, 8, Math.PI - wide, wide * 2, Math.acos(y1), Math.acos(y0) - Math.acos(y1)).scale(1, 1.05, 0.95).translate(0, CENTRE, 0);

const WHITE = new THREE.Color('#fbf7ec'), INK = new THREE.Color('#17151b'), IVORY = '#f6ecd2';
const HEADS = {
  caution(add, C) { // a lynx: ears with tufts, a ruff on the cheeks
    add.skull([lump(1, 0.72, 0, 0.1, 0.33), lump(1, 0.55, 0, 0.03, 0.26), ...both(0.75, 0.72, 0.42, 0.018, 0.2), ...both(0.05, -0.38, 1, 0.105, 0.24), ...both(-0.25, -0.75, 0.8, 0.05, 0.3), ...both(0, 0.85, 0.62, 0.03, 0.25)], (d, c) => {
      c.copy(C); const z = Math.abs(d.z), low = soft(-0.12, -0.42, d.y - z * 0.1); c.lerp(WHITE, soft(0.55, 0.78, d.x) * soft(0.72, 0.5, d.y) * soft(0.42, 0.2, z)); c.lerp(WHITE, low * soft(-0.5, 0.1, d.x));
      const spots = Math.sin(d.x * 15 + d.y * 4) * Math.sin(z * 15 + d.y * 13); c.lerp(INK, soft(0.42, 0.62, spots) * soft(-0.25, 0.05, d.y) * soft(0.62, 0.45, d.x) * 0.9); c.lerp(INK, soft(0.05, 0.03, Math.abs(z - 0.26 + d.x * 0.08)) * soft(0.72, 0.8, d.y) * soft(0.1, 0.25, d.x)); c.lerp(INK, soft(0.055, 0.03, Math.abs(d.y + 0.02 - z * 0.12)) * soft(0.72, 0.84, z) * soft(0.62, 0.5, d.x) * soft(-0.2, 0, d.x));
    });
    for (const s of [1, -1]) {
      add(blade([[-0.07, 0], [-0.05, 0.085, -0.012, 0.135], [0.038, 0.085, 0.066, 0]], 0.026), 'main', -0.02, 0.285, s * 0.165, s * 0.32, -s * 0.75, 0.05); add(blade([[-0.045, 0.01], [-0.03, 0.065, -0.01, 0.1], [0.025, 0.065, 0.042, 0.01]], 0.014), WHITE, 0.007, 0.29, s * 0.171, s * 0.32, -s * 0.75, 0.05);
      add(spike([[-0.028, 0.395, s * 0.2], [-0.045, 0.435, s * 0.216], [-0.075, 0.462, s * 0.226]], 0.022), INK); add(spike([[0.272, 0.235, s * 0.085], [0.296, 0.185, s * 0.09], [0.294, 0.132, s * 0.088]], 0.021), IVORY);
      add.eye(0.216, 0.283, s * 0.112, s, '#ffffff');
    }
    add(new THREE.SphereGeometry(0.035, 12, 8), INK, 0.352, 0.305, 0, 0, 0, 0, [0.8, 0.7, 1.15]);
  },
  go(add, C) { // a falcon: a hooked beak over the visor, feathers laid back
    const deep = C.clone().multiplyScalar(0.32), pale = WHITE.clone();
    add.skull([lump(1, 0.75, 0, 0.045, 0.4), ...both(0.8, 0.62, 0.55, 0.03, 0.2), lump(-1, 0.55, 0, 0.05, 0.5), ...both(0.1, -0.5, 1, 0.018, 0.3)], (d, c) => {
      c.copy(C); const z = Math.abs(d.z); c.lerp(pale, soft(-0.18, -0.34, d.y) * soft(-0.3, 0.05, d.x)); c.lerp(deep, soft(0.13, 0.08, Math.abs(z - 0.72 - d.y * 0.15)) * soft(0.2, 0.05, d.y) * soft(-0.1, 0.2, d.x)); c.lerp(deep, soft(0.6, 0.75, d.y) * soft(0.42, 0.2, z) * soft(0.75, 0.5, d.x));
    });
    add(spike([[0.17, 0.235, 0], [0.29, 0.262, 0], [0.385, 0.205, 0], [0.39, 0.095, 0]], 0.094, 0.9), '#ffc21a'); add(spike([[0.374, 0.19, 0], [0.4, 0.145, 0], [0.391, 0.085, 0]], 0.046, 0.86), INK);
    for (const s of [1, -1]) {
      add.eye(0.225, 0.265, s * 0.135, s, '#ffe27a', 1.1);
      for (let i = 0; i < 3; i++) add(spike([[-0.02 - i * 0.02, 0.2 - i * 0.085, s * 0.225], [-0.2, 0.225 - i * 0.075, s * (0.262 - i * 0.012)], [-0.4 + i * 0.055, 0.265 - i * 0.07, s * (0.25 - i * 0.02)]], 0.052 - i * 0.006, 0.4), i % 2 ? '#fbf7ec' : 'main');
    }
    for (const [z, l, y, c] of [[0, 0.44, 0.4, 'main'], [0.075, 0.37, 0.365, '#fbf7ec'], [-0.075, 0.37, 0.365, '#fbf7ec']]) add(spike([[0.04, 0.325, z * 0.8], [-0.16, y - 0.02, z], [-l, y, z * 1.25]], 0.058, 0.42), c);
  },
  stop(add, C) { // a bull: horns to the side and forward, a heavy muzzle, a ring that is a stop sign
    const deep = C.clone().multiplyScalar(0.34);
    add.skull([lump(1, 0.68, 0, 0.09, 0.36), ...both(1, 0.6, 0.34, 0.036, 0.2), lump(0.62, 1, 0, 0.03, 0.32), ...both(0.55, 0.7, 0.62, 0.032, 0.24), ...both(0.2, -0.6, 0.9, 0.02, 0.35), lump(-1, -0.2, 0, 0.03, 0.6)], (d, c) => {
      c.copy(C); const z = Math.abs(d.z); c.lerp(deep, soft(0.72, 0.82, d.x) * soft(0.7, 0.55, d.y) * soft(0.2, 0.32, d.y)); c.lerp(deep, soft(0.62, 0.8, d.y + Math.sin(z * 26) * 0.05) * soft(0.45, 0.25, z) * soft(-0.45, 0, d.x)); c.lerp(WHITE, soft(0.05, 0.025, z) * soft(0.52, 0.6, d.y) * soft(0.4, 0.55, d.x));
    });
    for (const s of [1, -1]) {
      add(spike([[-0.01, 0.235, s * 0.2], [0, 0.262, s * 0.33], [0.07, 0.3, s * 0.405], [0.19, 0.385, s * 0.385]], 0.062), IVORY); add(spike([[0.1, 0.315, s * 0.41], [0.15, 0.35, s * 0.401], [0.2, 0.392, s * 0.383]], 0.036), INK); add(new THREE.TorusGeometry(0.058, 0.014, 6, 14), '#ffc21a', -0.005, 0.247, s * 0.262, 0.2 * s, 0, 0);
      add(spike([[-0.05, 0.14, s * 0.24], [-0.08, 0.13, s * 0.32], [-0.13, 0.1, s * 0.385]], 0.05, 0.45), 'main'); add(new THREE.SphereGeometry(0.02, 8, 6), INK, 0.352, 0.262, s * 0.066, 0, 0, 0, [0.6, 0.8, 1.2]); add.eye(0.205, 0.302, s * 0.128, s, '#ffe27a');
    }
    add(new THREE.TorusGeometry(0.048, 0.011, 6, 8).rotateY(Math.PI / 2).rotateX(Math.PI / 8), '#ffc21a', 0.362, 0.205, 0);
  },
  detour(add, C) { // a shark: snout, teeth above and below the visor, gills, a low fin
    const deep = C.clone().multiplyScalar(0.3);
    add.skull([lump(1, 0.76, 0, 0.145, 0.29), lump(1, 0.62, 0, 0.05, 0.5), lump(-1, 0.1, 0, 0.045, 0.55), ...both(0.55, -0.7, 0.45, 0.016, 0.3)], (d, c) => {
      c.copy(C); const z = Math.abs(d.z), line = -0.08 + d.x * 0.26; c.lerp(WHITE, soft(line + 0.04, line - 0.04, d.y + Math.sin(d.x * 9) * 0.02)); for (const x of [-0.02, -0.19, -0.36]) c.lerp(deep, soft(0.05, 0.03, Math.abs(d.x - x - d.y * 0.25)) * soft(0.6, 0.75, z) * soft(0.42, 0.32, Math.abs(d.y - 0.12)));
    });
    add(blade([[0.13, -0.02], [0.02, 0.05, -0.14, 0.125], [-0.12, 0.05, -0.15, -0.06]], 0.024), 'main', -0.04, 0.325, 0);
    for (const s of [1, -1]) { add(blade([[0.06, 0], [-0.02, 0.05, -0.15, 0.09], [-0.12, 0.02, -0.1, -0.02]], 0.026), 'main', -0.07, 0.03, s * 0.25, s * 1.15, 0, 0); add(new THREE.SphereGeometry(0.03, 12, 8), INK, 0.222, 0.262, s * 0.148); add(new THREE.SphereGeometry(0.011, 8, 6), '#ffffff', 0.243, 0.274, s * 0.156); }
    for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.215, r = 0.288, c = Math.cos(a), z = Math.sin(a) * 0.95; add(new THREE.ConeGeometry(0.021, 0.055, 4), IVORY, c * r, 0.158, z * r, 0, -a, Math.PI); if (i % 2) add(new THREE.ConeGeometry(0.018, 0.042, 4), IVORY, c * 0.285, 0.018, z * 0.285, 0, -a, 0); }
  },
};
const cast = {}; // the shapes are the same for everyone who wears that suit

/** Puts the helmet of a suit on a head. main: the suit's colour as a material. Gives back the material that carries the markings. */
export function helmet(kind, head, main) {
  const C = new THREE.Color(SUITS[kind].color), coat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.12 }), mats = { main, coat }, parts = cast[kind] ||= [];
  if (!parts.length) {
    const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sc = [1, 1, 1]) => parts.push({ geo, mat: mat === 'coat' ? 'main' : mat, x, y, z, rx, ry, rz, sc });
    add.skull = (lumps, paint) => parts.push({ geo: mold(lumps, paint), mat: 'coat', x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, sc: [1, 1, 1] });
    add.eye = (x, y, z, s, color, big = 1) => { add(new THREE.SphereGeometry(0.044 * big, 14, 8), INK, x, y, z, s * 0.35, -s * 0.55, -0.32, [0.55, 0.62, 1.15]); add(new THREE.SphereGeometry(0.032 * big, 12, 8), `glow ${color}`, x + 0.012, y - 0.003, z + s * 0.004, s * 0.35, -s * 0.55, -0.32, [0.55, 0.5, 1.1]); };
    HEADS[kind](add, C);
    add(band(0.281, 1.2, -0.3, 0.3), 'glass'); add(band(0.286, 1.0, -0.035, 0.075), `glow ${kind === 'caution' ? '#ffffff' : '#ffe27a'}`); add(new THREE.BoxGeometry(0.12, 0.1, 0.2), '#f7f4ea', 0.2, -0.085, 0, 0, 0, -0.12); add(new THREE.BoxGeometry(0.02, 0.012, 0.13), INK, 0.263, -0.075, 0, 0, 0, -0.12); add(new THREE.BoxGeometry(0.02, 0.012, 0.11), INK, 0.258, -0.105, 0, 0, 0, -0.12);
  }
  for (const p of parts) {
    const key = p.mat.isColor ? `#${p.mat.getHexString()}` : p.mat; mats[key] ||= key === 'glass' ? new THREE.MeshStandardMaterial({ color: '#0d0e14', roughness: 0.06, metalness: 0.75 }) : key.startsWith('glow ') ? new THREE.MeshBasicMaterial({ color: key.slice(5), toneMapped: false }) : new THREE.MeshStandardMaterial({ color: key, roughness: 0.4 });
    const m = new THREE.Mesh(p.geo, mats[key]); m.position.set(p.x, p.y, p.z); m.rotation.set(p.rx, p.ry, p.rz); m.scale.set(...p.sc); m.castShadow = true; head.add(m);
  }
  return coat;
}
