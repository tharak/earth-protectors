// Pieces, sparks, the arcs of blades, warnings on the ground, and signs that show up in the world.
import * as THREE from 'three';
import { TAU, clamp } from './util.js';
import { glow } from './stage.js';
import { signShape } from './actors.js';

export class Fx {
  constructor(scene, low) {
    this.scene = scene; this.low = low; this.o = new THREE.Object3D(); this.c = new THREE.Color(); this.t = 0;
    const inst = (geo, mat, n, shadow) => { const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.frustumCulled = false; m.castShadow = !!shadow; m.setColorAt(0, this.c.set('#fff')); scene.add(m); return m; };
    this.shards = []; this.shardMesh = inst(new THREE.TetrahedronGeometry(0.24, 0), new THREE.MeshStandardMaterial({ roughness: 0.45, flatShading: true }), low ? 260 : 620, true);
    this.orbs = inst(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), 260);
    this.gems = inst(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), 160);
    this.boxes = inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 60, true);
    // sparks: soft points, each with its own colour and size
    const n = this.n = low ? 700 : 1600; this.p = { x: new Float32Array(n * 3), v: new Float32Array(n * 3), c: new Float32Array(n * 3), s: new Float32Array(n), life: new Float32Array(n), max: new Float32Array(n), size: new Float32Array(n), g: new Float32Array(n), drag: new Float32Array(n) }; this.at = 0;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p.x, 3)); g.setAttribute('tint', new THREE.BufferAttribute(this.p.c, 3)); g.setAttribute('size', new THREE.BufferAttribute(this.p.s, 1));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uScale: { value: 600 } }, vertexShader: 'attribute vec3 tint; attribute float size; varying vec3 vTint; uniform float uScale; void main() { vTint = tint; vec4 m = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = size * uScale / -m.z; }', fragmentShader: 'varying vec3 vTint; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 1.6); gl_FragColor = vec4(vTint * a, 1.0); }' })); this.points.frustumCulled = false; this.points.renderOrder = 8; scene.add(this.points);
    // warnings: a disc that fills up from the middle, and a lane
    const warn = (line) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, uniforms: { k: { value: 0 }, tint: { value: new THREE.Color('#ff3b30') } }, vertexShader: 'varying vec2 q; void main() { q = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: line ? 'varying vec2 q; uniform float k; uniform vec3 tint; void main() { float e = smoothstep(0.86, 0.92, abs(q.y)); float f = step(q.x * 0.5 + 0.5, k); float chev = step(0.5, fract((q.x * 0.5 + 0.5) * 7.0 - abs(q.y) * 0.4 - k * 2.0)); gl_FragColor = vec4(tint, e * 0.95 + f * 0.34 + chev * 0.16); }' : 'varying vec2 q; uniform float k; uniform vec3 tint; void main() { float d = length(q); if (d > 1.0) discard; float e = smoothstep(0.9, 0.94, d); float f = step(d, k); gl_FragColor = vec4(tint, e * 0.95 + f * 0.38 + 0.12); }' });
    const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); this.discs = Array.from({ length: 26 }, () => this.hide(new THREE.Mesh(flat, warn(false)))); this.lanes = Array.from({ length: 8 }, () => this.hide(new THREE.Mesh(flat, warn(true))));
    this.waves = Array.from({ length: 6 }, () => this.hide(new THREE.Mesh(new THREE.RingGeometry(0.94, 1.03, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c79bff', transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false }))));
    this.bangs = []; this.soft = glow(); this.arcs = []; this.runts = [];
    this.hoops = Array.from({ length: 4 }, () => this.hide(new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.11, 8, 36).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7db4ff', toneMapped: false }))));
    this.beam = this.hide(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#a8f3ff', toneMapped: false, transparent: true }))); this.beams = Array.from({ length: 10 }, () => this.hide(this.beam.clone()));
    this.lines = [];
    this.pools = Array.from({ length: 3 }, () => this.hide(new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: this.soft, color: '#fff0b0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))));
    this.signs = {}; for (const kind of ['caution', 'stop', 'go', 'detour']) { const s = new THREE.Group(), color = { caution: '#ffc21a', stop: '#e5282f', go: '#12b76a', detour: '#2b7bff' }[kind], P = (d, k, c, z) => { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(signShape(kind), { depth: d, bevelEnabled: false, curveSegments: 28 }).scale(k, k, 1), new THREE.MeshBasicMaterial({ color: c, transparent: true, toneMapped: false })); m.position.z = z; s.add(m); }; P(0.08, 1, '#ffffff', 0); P(0.1, 0.8, color, 0); this.signs[kind] = this.hide(s); }
    this.shown = []; // signs that flash up and fade: { mesh, t, dur, step }
  }
  hide(m) { m.visible = false; this.scene.add(m); return m; }
  clear() { this.shards = []; this.p.life.fill(0); this.p.s.fill(0); for (const b of this.bangs) this.scene.remove(b.m); this.bangs = []; this.lines = []; for (const q of [...this.arcs, ...this.runts]) this.scene.remove(q.m); this.arcs = []; this.runts = []; for (const q of this.shown) this.scene.remove(q.mesh); this.shown = []; }

  spark(x, y, z, vx, vy, vz, color, size, life, g = -9, drag = 1.5) { const i = this.at = (this.at + 1) % this.n, p = this.p, j = i * 3; p.x.set([x, y, z], j); p.v.set([vx, vy, vz], j); this.c.set(color); p.c.set([this.c.r, this.c.g, this.c.b], j); p.size[i] = size; p.life[i] = p.max[i] = life; p.g[i] = g; p.drag[i] = drag; }
  burst(x, y, z, n, speed, color, size, life, up = 1, g = -9) { if (this.low) n = Math.ceil(n * 0.6); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = speed * (0.3 + Math.random() * 0.7), e = Math.random() * 1.2 * up; this.spark(x, y, z, Math.cos(a) * s, e * s, Math.sin(a) * s, Array.isArray(color) ? color[i % color.length] : color, size * (0.6 + Math.random() * 0.8), life * (0.5 + Math.random() * 0.7), g); } }
  shatter(x, z, n, force, h, colors = ['#f8f3ec']) { for (let i = 0; i < (this.low ? n * 0.6 : n); i++) { const a = Math.random() * TAU, s = force * (0.2 + Math.random()); if (this.shards.length >= this.shardMesh.instanceMatrix.count) this.shards.shift(); this.shards.push({ x: x + Math.cos(a) * 0.3, y: 0.2 + Math.random() * h, z: z + Math.sin(a) * 0.3, vx: Math.cos(a) * s, vy: 2 + Math.random() * 6, vz: Math.sin(a) * s, rx: Math.random() * 6, rz: Math.random() * 6, spin: (Math.random() - 0.5) * 16, s: 0.5 + Math.random() * 1.1, color: colors[i % colors.length], t: 0, life: 1.6 + Math.random() * 1.6 }); } }
  /** The arc a blow leaves in the air. turn: which way it goes; tilt: how far it leans. */
  arc(x, y, z, yaw, r, { wide = 1, turn = 1, tilt = 0, color = '#ffffff', dur = 0.2, thin = 0.6 } = {}) {
    const n = 28, pos = [], col = [], ix = []; this.c.set(color); for (let i = 0; i <= n; i++) { const u = i / n, a = (u * 2 - 1) * wide * turn, k = u ** 1.6, w = 1 - (1 - thin) * Math.sin(u * Math.PI); for (const [q, f] of [[1, k], [w, k * 0.1]]) { pos.push(Math.cos(a) * q, 0, Math.sin(a) * q); col.push(this.c.r * f, this.c.g * f, this.c.b * f); } if (i < n) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.position.set(x, y, z); m.rotation.set(tilt, -yaw, 0, 'YXZ'); m.scale.setScalar(r); m.renderOrder = 7; this.scene.add(m); this.arcs.push({ m, t: 0, dur, r });
  }
  /** What lived in it gets away. */
  runt(x, z, yaw, size) {
    const m = new THREE.Group(), add = (r, c, px, py, pz) => { const q = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 })); q.position.set(px, py, pz); m.add(q); }; add(0.24, '#7a4bb8', 0, 0.24, 0); for (const s of [0.1, -0.1]) { add(0.085, '#fffbe8', -0.17, 0.33, s); add(0.045, '#1a0c28', -0.235, 0.33, s); }
    this.scene.add(m); this.runts.push({ m, x, z, yaw, t: 0, size });
  }
  /** A round of fire that swells and thins out. */
  bang(x, y, z, r, colors = ['#fff4cf', '#ffb03a', '#ff5a1f']) { colors.forEach((c, i) => { const m = new THREE.Mesh(this.ball ||= new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, toneMapped: false, depthWrite: false, blending: i ? THREE.AdditiveBlending : THREE.NormalBlending })); m.position.set(x + (Math.random() - 0.5) * r * 0.4 * i, y + i * r * 0.12, z + (Math.random() - 0.5) * r * 0.4 * i); this.scene.add(m); this.bangs.push({ m, t: -i * 0.03, dur: 0.34 + i * 0.12, r: r * (0.62 + i * 0.22), rise: r * 0.5 }); }); }
  line(x0, z0, x1, z1, y, w, color, dur) { this.lines.push({ x0, z0, x1, z1, y, w, color, t: 0, dur }); }
  /** Shows a road sign in the world. step(mesh, k) moves it as k goes from 0 to 1. */
  sign(kind, dur, step) { const mesh = this.signs[kind].clone(); mesh.traverse((q) => { if (q.material) q.material = q.material.clone(); }); mesh.visible = true; this.scene.add(mesh); this.shown.push({ mesh, t: 0, dur, step }); step(mesh, 0); }

  update(dt, h, ahead) {
    this.t += dt; const o = this.o, set = (m, i, color) => { o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (color) m.setColorAt(i, this.c.set(color)); }, done = (m, n) => { m.count = Math.min(n, m.instanceMatrix.count); m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; };
    this.shards = this.shards.filter((s) => { s.t += dt; s.vy -= 20 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.y < 0.08) { s.y = 0.08; s.vy *= -0.35; s.vx *= 0.6; s.vz *= 0.6; s.spin *= 0.5; } s.rx += s.spin * dt; s.rz += s.spin * 0.7 * dt; return s.t < s.life; });
    this.shards.forEach((s, i) => { o.position.set(s.x, s.y, s.z); o.rotation.set(s.rx, 0, s.rz); o.scale.setScalar(s.s * clamp((s.life - s.t) * 3, 0, 1)); set(this.shardMesh, i, s.color); }); done(this.shardMesh, this.shards.length);
    const p = this.p; for (let i = 0; i < this.n; i++) { if (p.life[i] <= 0) { p.s[i] = 0; continue; } p.life[i] -= dt; const j = i * 3, d = Math.exp(-p.drag[i] * dt); p.v[j] *= d; p.v[j + 2] *= d; p.v[j + 1] = p.v[j + 1] * d + p.g[i] * dt; p.x[j] += p.v[j] * dt; p.x[j + 1] = Math.max(0.05, p.x[j + 1] + p.v[j + 1] * dt); p.x[j + 2] += p.v[j + 2] * dt; p.s[i] = p.size[i] * clamp(p.life[i] / p.max[i] * 1.6, 0, 1); }
    for (const k of ['position', 'tint', 'size']) this.points.geometry.attributes[k].needsUpdate = true;
    this.bangs = this.bangs.filter((b) => { b.t += dt; const k = clamp(b.t / b.dur, 0, 1); b.m.visible = b.t > 0; b.m.scale.setScalar(Math.max(0.01, b.r * (1 - (1 - k) ** 3))); b.m.position.y += b.rise * dt; b.m.material.opacity = (1 - k) ** 1.4; if (k >= 1) { this.scene.remove(b.m); b.m.material.dispose(); } return k < 1; });
    this.arcs = this.arcs.filter((q) => { q.t += dt; const k = q.t / q.dur; q.m.material.opacity = Math.max(0, 1 - k) ** 1.3; q.m.scale.setScalar(q.r * (0.94 + k * 0.12)); if (k < 1) return true; this.scene.remove(q.m); q.m.geometry.dispose(); q.m.material.dispose(); return false; });
    this.runts = this.runts.filter((q) => { q.t += dt; const v = 5.5; q.x += Math.cos(q.yaw) * v * dt; q.z += Math.sin(q.yaw) * v * dt; q.m.position.set(q.x, Math.abs(Math.sin(q.t * 9)) * 0.55, q.z); q.m.rotation.y = -q.yaw; q.m.scale.setScalar(q.size * clamp((2.6 - q.t) * 2, 0, 1)); if (q.t < 2.6) return true; this.scene.remove(q.m); return false; });
    this.shown = this.shown.filter((q) => { q.t += dt; const k = q.t / q.dur; if (k >= 1) { this.scene.remove(q.mesh); return false; } q.step(q.mesh, k); return true; });

    let n = 0, m = 0;
    for (const s of h.shots) { if (m >= 240) break; const water = s.by?.kind === 'hydrant', c = s.back ? '#ffe27a' : water ? '#58c8ff' : '#c08bff'; o.rotation.set(0, 0, 0); o.position.set(s.x + s.vx * ahead, 1.25, s.z + s.vz * ahead); o.scale.setScalar(s.r); set(this.orbs, m++, c); o.position.y = 1.3; o.scale.setScalar(s.r * 0.6); set(this.orbs, m++, '#ffffff'); this.spark(s.x, 1.25, s.z, 0, 0.4, 0, c, 0.6, 0.28, water ? -6 : 0); }
    done(this.orbs, m); this.hoops.forEach((q, i) => { const d = h.discs[i]; q.visible = !!d; if (d) { q.position.set(d.x, 1.15, d.z); q.rotation.y = d.t * 30; this.spark(d.x + (Math.random() - 0.5), 1.15, d.z + (Math.random() - 0.5), 0, 0.5, 0, '#4d95ff', 0.6, 0.3, 0); } });
    n = 0; for (const d of h.drops) if (d.kind === 'core' && n < 158) { const big = d.worth > 100 ? 2 : d.worth > 25 ? 1.45 : 1; o.position.set(d.x, 0.55 + Math.sin(this.t * 3 + d.id) * 0.12, d.z); o.rotation.set(0, this.t * 2 + d.id, 0); o.scale.setScalar(big * Math.min(1, d.t * 4)); set(this.gems, n++, '#3dffc0'); } done(this.gems, n);
    n = 0; const box = (x, y, z, a, b, c, color, ry = 0) => { if (n >= 60) return; o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.set(a, b, c); set(this.boxes, n++, color); };
    for (const d of h.drops) { const y = 0.45 + Math.sin(this.t * 3 + d.id) * 0.08; if (d.kind === 'heal') { box(d.x, y, d.z, 0.5, 0.4, 0.5, '#ffffff'); box(d.x, y + 0.21, d.z, 0.36, 0.04, 0.12, '#e5282f'); box(d.x, y + 0.21, d.z, 0.12, 0.05, 0.36, '#e5282f'); } if (d.kind === 'ammo') box(d.x, y, d.z, 0.55, 0.32, 0.36, '#ffc21a', this.t); }
    for (const c of h.caches) { box(c.x, 0.4, c.z, 1.3, 0.75, 0.8, c.open ? '#6a4a36' : '#e8632c', 0.5); if (!c.open) box(c.x, 0.8, c.z, 1.1, 0.1, 0.25, '#ffffff', 0.5); else box(c.x - 0.3, 0.95, c.z - 0.5, 1.3, 0.75, 0.1, '#e8632c', 0.5); }
    for (const f of h.floods) { box(f.x, 1.1, f.z, 0.09, 2.2, 0.09, '#ffc21a'); box(f.x, 2.3, f.z, 0.2, 0.42, 0.9, '#33343a', this.t * 0.4); box(f.x + Math.cos(-this.t * 0.4) * 0.09, 2.3, f.z + Math.sin(-this.t * 0.4) * 0.09, 0.08, 0.34, 0.8, '#fffbe0', this.t * 0.4); } done(this.boxes, n);
    this.pools.forEach((q, i) => { const f = h.floods[i]; q.visible = !!f; if (f) { q.position.set(f.x, 0.13, f.z); q.scale.setScalar(f.r * 1.15); q.material.opacity = Math.min(1, f.t); } });

    this.discs.forEach((q) => (q.visible = false)); this.lanes.forEach((q) => (q.visible = false)); let a = 0, b = 0;
    for (const w of h.marks) { const k = clamp((w.t + ahead) / w.dur, 0, 1); if (w.line) { const q = this.lanes[b++]; if (!q) continue; q.visible = true; q.position.set(w.x + Math.cos(w.yaw) * w.len / 2, 0.12, w.z + Math.sin(w.yaw) * w.len / 2); q.rotation.y = -w.yaw; q.scale.set(w.len / 2, 1, w.r); q.material.uniforms.k.value = k; } else { const q = this.discs[a++]; if (!q) continue; q.visible = true; q.position.set(w.x, 0.12, w.z); q.scale.setScalar(w.r); q.material.uniforms.k.value = k; } }
    this.waves.forEach((q, i) => { const w = h.rings[i]; q.visible = !!w; if (w) { q.position.set(w.x, 0.35, w.z); q.scale.set(w.r, 1, w.r); q.material.opacity = clamp((w.most - w.r) / 3, 0, 0.95); for (let j = 0; j < 3; j++) { const e = Math.random() * TAU; this.spark(w.x + Math.cos(e) * w.r, 0.2, w.z + Math.sin(e) * w.r, 0, 3, 0, '#a57bff', 0.7, 0.3, 0); } } });
    this.beams.forEach((q) => (q.visible = false)); let u = 0; const seg = (x0, z0, x1, z1, y, w, color, alpha = 1) => { const q = this.beams[u++]; if (!q) return; q.visible = true; const l = Math.hypot(x1 - x0, z1 - z0); q.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); q.rotation.y = -Math.atan2(z1 - z0, x1 - x0); q.scale.set(l, w, w); if (!q.own) { q.material = q.material.clone(); q.own = true; } q.material.color.set(color); q.material.opacity = alpha; };
    this.lines = this.lines.filter((l) => { l.t += dt; const k = 1 - l.t / l.dur; if (k <= 0) return false; seg(l.x0, l.z0, l.x1, l.z1, l.y, l.w * k, l.color, k); return true; });
  }
}
