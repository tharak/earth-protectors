// The district from the pavement: streets, houses, cars, lamps, sky, weather, light and the camera.
import * as THREE from 'three';
import { HUNT } from './data.js';
import { angleDiff, clamp, lerp, rng } from './util.js';

const SPAN = 430;              // metres of city in the map files
export const shown = (h) => Math.min(64, h < 16 ? h : 16 + (h - 16) * 0.5); // towers a little lower, so that some light gets down

/** What stands right in front of the camera dissolves instead of filling the screen. */
export const shared = { uLit: { value: 0.3 }, uTime: { value: 0 }, uSky: { value: new THREE.Color() } };
export function cut(mat, near, extra) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uNear: { value: near } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt;${extra?.vertexHead || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 at4 = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          at4 = instanceMatrix * at4;
        #endif
        vAt = (modelMatrix * at4).xyz;${extra?.vertex || ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vAt; uniform float uNear, uLit, uTime; uniform vec3 uSky;
        float speck(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }${extra?.head || ''}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (vAt.y > 0.3 && uNear > 0.0 && smoothstep(uNear * 0.45, uNear, distance(vAt, cameraPosition)) < speck(gl_FragCoord.xy) * 0.98 + 0.01) discard;`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${extra?.color || ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${extra?.glow || ''}`);
  };
  return mat;
}

const WINDOWS = {
  vertexHead: 'attribute vec4 wall; varying vec4 vWall;', vertex: 'vWall = wall;',
  head: `varying vec4 vWall; vec3 paneGlow;
    float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`,
  color: `paneGlow = vec3(0.0);
    if (vWall.w >= 0.0) {
      float id = floor(vWall.w + 0.5), up = vWall.y, rim = step(vWall.z - 0.5, up);
      vec3 stone = diffuseColor.rgb; float along = vWall.x, fade = smoothstep(90.0, 30.0, distance(vAt, cameraPosition));
      stone *= (0.8 + 0.2 * smoothstep(0.0, 9.0, up)) * (1.0 + rim * 0.22); stone *= 0.95 + 0.08 * rnd(floor(vec2(along * 1.6, up * 3.2)) + id);
      if (up < 3.4 && vWall.z > 5.0) { // shops: glass, a door now and then, and a lit sign above
        vec2 c = vec2(along / 4.4, up / 3.4), f = fract(c); float n = rnd(vec2(floor(c.x), id)), door = step(0.66, n) * step(0.34, f.x) * step(f.x, 0.66);
        float glass = step(0.07, f.x) * step(f.x, 0.93) * step(mix(0.16, 0.02, door), f.y) * step(f.y, 0.74), bar = max(step(abs(f.x - 0.36), 0.012), max(step(abs(f.x - 0.64), 0.012), step(abs(f.y - 0.6), 0.012)));
        float board = step(0.05, f.x) * step(f.x, 0.95) * step(0.79, f.y) * step(f.y, 0.96), on = step(n, uLit * 1.1 + 0.12);
        vec3 hue = n < 0.2 ? vec3(0.95, 0.22, 0.2) : n < 0.4 ? vec3(1.0, 0.72, 0.1) : n < 0.6 ? vec3(0.12, 0.45, 0.95) : n < 0.8 ? vec3(0.95, 0.3, 0.6) : vec3(0.1, 0.72, 0.48);
        float words = step(0.3, rnd(vec2(floor(along * 5.0), id))) * step(0.83, f.y) * step(f.y, 0.92) * step(0.16, f.x) * step(f.x, 0.84);
        float shelf = 0.55 + 0.45 * rnd(floor(vec2(along * 2.3, up * 2.2)) + id);
        diffuseColor.rgb = mix(stone * 0.86, mix(vec3(0.05, 0.07, 0.1), uSky * 0.45, 0.35 + 0.3 * f.y), glass); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1), glass * bar); diffuseColor.rgb = mix(diffuseColor.rgb, hue * 0.75, board);
        paneGlow = on * (glass * (1.0 - bar) * vec3(1.0, 0.76, 0.46) * shelf * 0.62 + board * (hue * 0.6 + words * vec3(0.9)));
      } else {
        vec2 c = vec2(along / 2.7, (up - 3.4) / 3.0), f = fract(c); float n = rnd(floor(c) + id * 7.0), inside = step(up, vWall.z - 0.7);
        float frame = step(0.2, f.x) * step(f.x, 0.8) * step(0.16, f.y) * step(f.y, 0.86) * inside, pane = step(0.25, f.x) * step(f.x, 0.75) * step(0.21, f.y) * step(f.y, 0.82) * inside, sill = step(0.16, f.x) * step(f.x, 0.84) * step(0.1, f.y) * step(f.y, 0.16) * inside;
        float cross = max(step(abs(f.x - 0.5), 0.018), step(abs(f.y - 0.6), 0.014)), curtain = step(0.45, fract(n * 13.0)) * (step(f.x, 0.36) + step(0.64, f.x));
        diffuseColor.rgb = mix(stone, stone * 1.35 + 0.03, max(frame, sill) * fade); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.08, 0.1, 0.15), uSky * 0.6, 0.3 + 0.5 * f.y), pane); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.56, 0.5), pane * curtain * 0.45); diffuseColor.rgb = mix(diffuseColor.rgb, stone * 1.2, pane * cross * fade);
        diffuseColor.rgb *= 1.0 - 0.3 * step(f.y, 0.1) * step(0.07, f.y) * fade;
        paneGlow = pane * (1.0 - cross * fade) * step(n, uLit * 0.4) * mix(vec3(1.0, 0.7, 0.36), vec3(0.75, 0.88, 1.0), step(0.8, fract(n * 17.0))) * (0.6 + 0.4 * f.y);
      }
    } else { // roofs: rows of tiles or felt, kept dim so that the street stands out
      vec2 q = vAt.xz; float row = fract(q.x * 0.35 + q.y * 0.62), n = rnd(floor(vec2(q.x * 0.62 - q.y * 0.35, q.x * 0.35 + q.y * 0.62)));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.33))), 0.3) * (0.75 + n * 0.09 - smoothstep(0.86, 1.0, row) * 0.1);
    }`,
  glow: 'totalEmissiveRadiance += paneGlow;',
};

const GRIT = { head: `float hs(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }`,
  color: `{ float near = smoothstep(26.0, 4.0, distance(vAt, cameraPosition)); vec2 q = vAt.xz; float crack = smoothstep(0.035, 0.0, abs(ns(q * 0.55) - 0.5)) * step(0.55, ns(q * 0.13 + 7.0));
    diffuseColor.rgb *= 0.9 + (ns(q * 0.22) - 0.5) * 0.22 + (ns(q * 1.9) - 0.5) * 0.12 + (hs(floor(q * 34.0)) - 0.4) * 0.2 * near - crack * 0.09 * near; }` };

const area2 = (p) => { let s = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1]; return s; };

function houses(json, look) {
  const pos = [], nor = [], col = [], wall = [], idx = [], line = [], tops = [], signs = [], shades = [], c = new THREE.Color(), walls = look.walls.map((q) => new THREE.Color(q)), roofs = look.roofs.map((q) => new THREE.Color(q));
  const put = (x, y, z, nx, ny, nz, a, b, h, s) => { pos.push(x, y, z); nor.push(nx, ny, nz); col.push(c.r, c.g, c.b); wall.push(a, b, h, s); return pos.length / 3 - 1; };
  json.b.forEach(([tall, ...rings], n) => {
    const r = rng(n * 77 + 5), h = Math.max(2.6, shown(tall / 10)), seed = 1 + Math.floor(r() * 90), w = walls[Math.floor(r() * walls.length)], shade = 0.86 + r() * 0.24;
    rings.forEach((p, k) => {
      const s = (area2(p) > 0 ? 1 : -1) * (k ? -1 : 1); let along = 0;
      for (let j = p.length - 2, i = 0; i < p.length; j = i, i += 2) {
        const x0 = p[j] / 10, z0 = p[j + 1] / 10, x1 = p[i] / 10, z1 = p[i + 1] / 10, l = Math.hypot(x1 - x0, z1 - z0); if (l < 0.05) continue;
        const nx = s * (z1 - z0) / l, nz = -s * (x1 - x0) / l;
        c.copy(w).multiplyScalar(shade);
        const a = put(x0, 0, z0, nx, 0, nz, along, 0, h, seed), b = put(x1, 0, z1, nx, 0, nz, along + l, 0, h, seed), d = put(x1, h, z1, nx, 0, nz, along + l, h, h, seed), e = put(x0, h, z0, nx, 0, nz, along, h, h, seed);
        if (s > 0) idx.push(a, e, d, a, d, b); else idx.push(a, d, e, a, b, d);
        line.push(x0, h + 0.03, z0, x1, h + 0.03, z1); along += l;
        if (l > 6.5 && h > 6 && !k) for (let q = 2.4; q < l - 2; q += 4.4 + r() * 7) { const u = q / l, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u, yaw = Math.atan2(nz, nx); if (r() < 0.42) { const tall2 = 1 + r() * 2.2; signs.push([x + nx * 0.62, Math.min(h - 0.4 - tall2 / 2, 3.9 + tall2 / 2 + r() * 1.4), z + nz * 0.62, yaw, tall2, r()]); } else if (r() < 0.6) shades.push([x + nx * 0.6, 2.62, z + nz * 0.6, yaw, 2.4 + r() * 1.6, r()]); }
      }
    });
    const flatten = (p) => { const o = []; for (let i = 0; i < p.length; i += 2) o.push(new THREE.Vector2(p[i] / 10, p[i + 1] / 10)); return o; };
    const outer = flatten(rings[0]), holes = rings.slice(1).map(flatten);
    if (THREE.ShapeUtils.isClockWise(outer)) outer.reverse(); holes.forEach((q) => { if (!THREE.ShapeUtils.isClockWise(q)) q.reverse(); });
    c.copy(roofs[Math.floor(r() * roofs.length)]).multiplyScalar(0.85 + r() * 0.3);
    const base = pos.length / 3; for (const v of [outer, ...holes].flat()) put(v.x, h, v.y, 0, 1, 0, 0, 0, 0, -1);
    for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(outer, holes)) idx.push(base + a, base + d, base + b);
    // tanks and boxes on the larger roofs
    let lo = [1e9, 1e9], hi = [-1e9, -1e9]; for (const v of outer) { lo = [Math.min(lo[0], v.x), Math.min(lo[1], v.y)]; hi = [Math.max(hi[0], v.x), Math.max(hi[1], v.y)]; }
    const size = (hi[0] - lo[0]) * (hi[1] - lo[1]);
    for (let i = 0; i < Math.min(5, size / 180); i++) { const x = r.range(lo[0], hi[0]), z = r.range(lo[1], hi[1]); if (depth(outer, holes, x, z) > 1.8) tops.push([x, h, z, 0.8 + r() * 1.6, 0.6 + r() * 1.3, 0.8 + r() * 1.6, r() * 3]); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('wall', new THREE.Float32BufferAttribute(wall, 4)); g.setIndex(idx);
  const l = new THREE.BufferGeometry(); l.setAttribute('position', new THREE.Float32BufferAttribute(line, 3));
  return { g, l, tops, signs, shades };
}
/** Metres from the edge when inside the outline, else less than zero. */
function depth(outer, holes, x, z) {
  let inside = false, near = 1e9;
  for (const p of [outer, ...holes]) for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i], b = p[j]; if ((a.y > z) !== (b.y > z) && x < (b.x - a.x) * (z - a.y) / (b.y - a.y) + a.x) inside = !inside;
    const dx = b.x - a.x, dy = b.y - a.y, t = clamp(((x - a.x) * dx + (z - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1); near = Math.min(near, Math.hypot(a.x + dx * t - x, a.y + dy * t - z));
  }
  return inside ? near : -near;
}

/** Paints the ground: paving, grass, water, asphalt with its markings. Also used, small, for the radar and the map screen. */
export function paintGround(json, size, style) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const g = cv.getContext('2d'), k = size / SPAN, X = (v) => (v / 10 + SPAN / 2) * k;
  const path = (rings) => { g.beginPath(); for (const p of rings) { for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](X(p[i]), X(p[i + 1])); g.closePath(); } };
  const road = (p) => { g.beginPath(); for (let i = 1; i < p.length; i += 2) g[i > 1 ? 'lineTo' : 'moveTo'](X(p[i]), X(p[i + 1])); g.stroke(); };
  g.fillStyle = style.pave; g.fillRect(0, 0, size, size); g.lineJoin = 'round'; g.lineCap = 'round';
  if (style.slabs) { const r = rng(3); g.globalAlpha = 0.045; for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? '#fff' : '#000'; g.fillRect(Math.floor(r() * SPAN) * k, Math.floor(r() * SPAN) * k, r.range(1, 2.2) * k, 1 * k); } g.globalAlpha = 0.05; g.fillStyle = '#000'; for (let i = 0; i < SPAN; i += 2) { g.fillRect(i * k, 0, 1, size); g.fillRect(0, i * k, size, 1); } g.globalAlpha = 1; }
  g.fillStyle = style.grass; for (const p of json.g) { path(p); g.fill(); }
  g.fillStyle = style.water; for (const p of json.w) { path(p); g.fill('evenodd'); }
  if (style.kerb) { g.strokeStyle = style.kerb; for (const r of json.r) if (r[0] >= 6) { g.lineWidth = (r[0] + 0.7) * k; road(r); } }
  for (const r of [...json.r].sort((a, b) => a[0] - b[0])) { if (r[0] < 4 && !style.paths) continue; g.strokeStyle = r[0] < 4 ? style.paths : style.road; g.lineWidth = Math.max(r[0] < 4 ? 2 : r[0], style.least || 0) * k; road(r); }
  if (style.paint) {
    g.lineCap = 'butt'; g.strokeStyle = style.paint;
    for (const r of json.r) if (r[0] >= 10) { g.lineWidth = 0.16 * k; g.setLineDash([2.4 * k, 3.4 * k]); road(r); }
    g.setLineDash([]);
    // crossings where a street ends at another
    for (const r of json.r) if (r[0] >= 7) for (const [a, b] of [[1, 3], [r.length - 2, r.length - 4]]) {
      const dx = (r[b] - r[a]) / 10, dz = (r[b + 1] - r[a + 1]) / 10, l = Math.hypot(dx, dz); if (l < 16) continue;
      g.save(); g.translate(X(r[a]) + dx / l * 9 * k, X(r[a + 1]) + dz / l * 9 * k); g.rotate(Math.atan2(dz, dx)); g.fillStyle = style.paint;
      for (let o = -r[0] / 2 + 0.6; o < r[0] / 2 - 0.4; o += 1.15) g.fillRect(-1.6 * k, o * k, 3.2 * k, 0.55 * k); g.restore();
    }
  }
  g.fillStyle = style.house; if (style.houseLine) { g.strokeStyle = style.houseLine; g.lineWidth = 1; }
  for (const b of json.b) { path(b.slice(1)); g.fill('evenodd'); if (style.houseLine) g.stroke(); }
  if (style.grain) { const r = rng(9); g.globalAlpha = 0.07; for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? '#000' : '#fff'; g.fillRect(r() * size, r() * size, r.range(1, 4), r.range(1, 3)); } g.globalAlpha = 1; }
  return cv;
}

export class Stage {
  constructor(canvas, low) {
    this.low = low; this.sharp = 1; this.beats = [];
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
    this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.toneMapping = THREE.ACESFilmicToneMapping; this.gl.toneMappingExposure = 1.12;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(50, 1, 0.12, 700);
    this.hemi = new THREE.HemisphereLight('#ffffff', '#443a3a', 2.15); this.sun = new THREE.DirectionalLight('#ffffff', 1.9);
    this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.setScalar(low ? 1024 : 2048); s.camera.left = s.camera.bottom = -38; s.camera.right = s.camera.top = 38; s.camera.near = 10; s.camera.far = 170; s.bias = -0.0006; s.normalBias = 0.05;
    this.flashes = [0, 1, 2].map(() => { const l = new THREE.PointLight('#fff', 0, 26, 1.6); l.position.y = 2.5; this.scene.add(l); return l; });
    this.key = new THREE.PointLight('#fff1dc', 0, 22, 1.5); // lights the suit in close-ups
    this.scene.add(this.hemi, this.sun, this.sun.target, this.key);
    this.scene.fog = new THREE.Fog('#000', 60, 210); this.reach = 5;
    this.focus = new THREE.Vector3(); this.shake = 0; this.zoom = 1; this.town = null;
    this.resize();
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.gl.setPixelRatio(Math.min(devicePixelRatio || 1, this.low ? 1.25 : 2) * this.sharp); this.gl.setSize(w, h, false);
    this.cam.aspect = w / h; this.wide = w / h; this.cam.updateProjectionMatrix();
  }

  /** Builds one district. */
  build(city, look) {
    if (this.town) { this.scene.remove(this.town); this.town.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); }
    const T = this.town = new THREE.Group(), json = city.json, snow = look.weather === 'snow', dust = look.weather === 'dust', wet = look.weather === 'rain';
    this.scene.add(T); this.lookOf = look;
    const sky = new THREE.Color(look.sky).offsetHSL(0, 0.2, 0.03), low = sky.clone().lerp(new THREE.Color(look.sun), 0.62).offsetHSL(0, 0.1, -0.03); this.scene.background = low.clone(); this.scene.fog.color.copy(low).lerp(sky, 0.35); shared.uSky.value.copy(low); this.city = city;
    this.scene.fog.near = look.weather === 'fog' ? 14 : dust ? 20 : 45; this.scene.fog.far = look.weather === 'fog' ? 105 : dust ? 140 : 250; T.add(this.heavens(sky, low, new THREE.Color(look.sun)));
    this.hemi.color.copy(sky).lerp(new THREE.Color('#e4ecff'), 0.45); this.hemi.groundColor.set('#7a6c72'); this.sun.color.set(look.sun).lerp(new THREE.Color('#ffffff'), 0.3);
    const paper = paintGround(json, this.low ? 2048 : 4096, { pave: snow ? '#aeb9c6' : dust ? '#ab9068' : '#85838a', slabs: true, grass: snow ? '#c9d3d6' : '#5f7a4a', water: '#2d5a68', kerb: snow ? '#d9e0e6' : '#b3b0b2', road: snow ? '#70767f' : dust ? '#7d6c55' : wet ? '#50535f' : '#55565f', paths: snow ? '#a6afb8' : dust ? '#a48c67' : '#7c7875', paint: 'rgba(244,240,228,.72)', house: '#26242a', grain: true });
    const map = new THREE.CanvasTexture(paper); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(SPAN, SPAN), cut(new THREE.MeshStandardMaterial({ map, roughness: wet ? 0.34 : 0.92, metalness: wet ? 0.16 : 0 }), 0, GRIT)); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; T.add(ground);
    const under = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshBasicMaterial({ color: this.scene.background })); under.rotation.x = -Math.PI / 2; under.position.y = -0.3; T.add(under);

    const { g, l, tops, signs, shades } = houses(json, look);
    const house = new THREE.Mesh(g, cut(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), 1.5, WINDOWS)); house.castShadow = house.receiveShadow = true; T.add(house);
    T.add(new THREE.LineSegments(l, cut(new THREE.LineBasicMaterial({ color: snow ? '#eef4f8' : '#d8cfc4', transparent: true, opacity: snow ? 0.9 : 0.4 }), 1.5)));
    const D = new THREE.Object3D();
    const many = (geo, mat, list, place, shadow = true) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); list.forEach((q, i) => { D.position.set(0, 0, 0); D.rotation.set(0, 0, 0); D.scale.set(1, 1, 1); place(q, D, i, m); D.updateMatrix(); m.setMatrixAt(i, D.matrix); }); m.count = list.length; m.castShadow = shadow; m.receiveShadow = shadow; m.frustumCulled = false; T.add(m); return m; };
    many(new THREE.BoxGeometry(1, 1, 1), cut(new THREE.MeshStandardMaterial({ color: snow ? '#cdd5db' : '#8d8a86', roughness: 0.8 }), 1.5), tops, ([x, y, z, w, h, d, a], o) => { o.position.set(x, y + h / 2, z); o.rotation.y = a; o.scale.set(w, h, d); });

    const loud = ['#ff3b46', '#ffc21a', '#1f8bff', '#ff5fa8', '#18c98a', '#ffffff'], tint = new THREE.Color();
    const boards = many(new THREE.BoxGeometry(0.95, 1, 0.16), cut(new THREE.MeshStandardMaterial({ roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0.0 }), 1.5, { color: 'paneGlow = diffuseColor.rgb * 0.55 * (0.4 + uLit) + step(0.35, fract(sin(floor(vAt.y * 4.5) * 78.2 + floor((vAt.x + vAt.z) * 0.6) * 12.9) * 43758.5)) * step(0.25, fract(vAt.y * 4.5)) * 0.35;', head: 'vec3 paneGlow;', glow: 'totalEmissiveRadiance += paneGlow;' }), signs, ([x, y, z, yaw, t2, u], o, i, m) => { o.position.set(x, y, z); o.rotation.y = -yaw; o.scale.y = t2; m.setColorAt(i, tint.set(loud[Math.floor(u * 5.99)])); }); if (boards.instanceColor) boards.instanceColor.needsUpdate = true;
    const awnings = many(new THREE.BoxGeometry(1.25, 0.07, 1), cut(new THREE.MeshStandardMaterial({ roughness: 0.9 }), 1.5, { color: 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.9, 0.82), step(0.5, fract((vAt.x + vAt.z) * 0.9)));' }), shades, ([x, y, z, yaw, w, u], o, i, m) => { o.position.set(x, y, z); o.rotation.order = 'YXZ'; o.rotation.y = -yaw; o.rotation.z = -0.3; o.scale.z = w; m.setColorAt(i, tint.set(loud[Math.floor(u * 4.99)])); }); if (awnings.instanceColor) awnings.instanceColor.needsUpdate = true;
    this.traffic(many, city.cars, snow);

    const trees = []; for (let i = 0; i < json.t.length; i += 2) trees.push([json.t[i] / 10, json.t[i + 1] / 10]);
    const r = rng(11), leaf = new THREE.Color(snow ? '#c7d2d2' : dust ? '#7d8a4e' : '#4c7a4a');
    many(new THREE.CylinderGeometry(0.13, 0.2, 2.6, 5), new THREE.MeshStandardMaterial({ color: '#4b3a30', roughness: 1 }), trees, ([x, z], o) => o.position.set(x, 1.3, z));
    const crowns = many(new THREE.IcosahedronGeometry(1.5, 1), cut(new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), 6), trees, ([x, z], o, i, m) => { const s = 0.8 + r() * 0.5; o.position.set(x, 3.1 + s * 0.5, z); o.rotation.y = r() * 6; o.scale.set(s, s * 0.95, s); m.setColorAt(i, leaf.clone().offsetHSL((r() - 0.5) * 0.05, 0, (r() - 0.5) * 0.09)); }); if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;

    // street lamps: they come on as the district is won back
    this.lamps = city.lamps;
    many(poleShape(), new THREE.MeshStandardMaterial({ color: '#3d4046', roughness: 0.6, metalness: 0.4 }), this.lamps, (p, o) => { o.position.set(p.x, 0, p.z); o.rotation.y = -p.yaw; });
    this.bulbs = many(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), this.lamps, (p, o) => o.position.set(p.x + Math.cos(p.yaw) * 1.25, 4.15, p.z + Math.sin(p.yaw) * 1.25), false);
    this.pools = many(new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.glowMap ||= glow(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), this.lamps, (p, o) => o.position.set(p.x + Math.cos(p.yaw) * 1.4, 0.06, p.z + Math.sin(p.yaw) * 1.4), false);
    this.pools.receiveShadow = false; this.lit = -1; this.light(1); this.edge(T); this.weather(T, look.weather);
  }

  /** hold: how much of the district is still theirs. */
  light(hold) {
    const on = 0.22 + 0.78 * (1 - hold); shared.uLit.value = on;
    const n = Math.round(on * this.lamps.length); if (n === this.lit) return; this.lit = n;
    const c = new THREE.Color();
    this.lamps.forEach((l, i) => { const lit = (i * 61) % this.lamps.length < n; this.bulbs.setColorAt(i, c.set(lit ? '#ffe2ae' : '#30323a')); this.pools.setColorAt(i, c.set(lit ? '#b8782e' : '#000')); });
    this.bulbs.instanceColor.needsUpdate = this.pools.instanceColor.needsUpdate = true;
  }

  /** A sky with a low sun and long flat clouds. */
  heavens(sky, low, sun) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uTime: shared.uTime, a: { value: sky.clone().multiplyScalar(0.8) }, b: { value: low }, c: { value: sun } }, vertexShader: 'varying vec3 d; void main() { d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 d; uniform vec3 a, b, c; uniform float uTime;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main() { vec3 q = normalize(d); float up = max(q.y, 0.0); vec3 col = mix(b, a, smoothstep(0.0, 0.62, up)); vec3 s = normalize(vec3(-0.55, 0.42, 0.37)); float k = dot(q, s);
          col += c * (smoothstep(0.9962, 0.9972, k) * 0.7 + pow(max(k, 0.0), 24.0) * 0.28);
          vec2 p = q.xz / (up + 0.16) * vec2(0.9, 2.2) + uTime * 0.006; float w = n(p * 1.4) * 0.6 + n(p * 3.1) * 0.3 + n(p * 7.0) * 0.1; col = mix(col, mix(c, vec3(1.0), 0.35) * 0.92, smoothstep(0.52, 0.6, w) * smoothstep(0.02, 0.16, up) * 0.42);
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }` })); m.renderOrder = -5; m.frustumCulled = false; this.dome = m; return m;
  }
  /** Parked cars. */
  traffic(many, cars, snow) {
    const paint = ['#c8372d', '#e9e6dd', '#2f5fa8', '#3a3d45', '#e2a11f', '#7f8b93', '#1f7a66', '#b9bcc0'], c = new THREE.Color(), at = (q, o) => { o.position.set(q.x, 0, q.z); o.rotation.y = -q.yaw; };
    const wedge = (x0, x1, t0, t1, y0, y1, w0, w1) => { const v = [[x0, y0, -w0], [x1, y0, -w0], [x1, y0, w0], [x0, y0, w0], [t0, y1, -w1], [t1, y1, -w1], [t1, y1, w1], [t0, y1, w1]], f = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]], pos = []; for (const [a, b, d, e] of f) for (const i of [a, d, b, a, e, d]) pos.push(...v[i]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; };
    const body = many(merge([wedge(-2.1, 2.15, -2.05, 2, 0.32, 0.86, 0.86, 0.84), wedge(-1.35, 0.72, -1.15, 0.45, 1.38, 1.46, 0.68, 0.66)]), cut(new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.25, side: THREE.DoubleSide }), 4.5), cars, (q, o, i, m) => { at(q, o); m.setColorAt(i, c.set(paint[Math.floor(q.look * 7.99)])); }); if (body.instanceColor) body.instanceColor.needsUpdate = true;
    many(wedge(-1.75, 1.2, -1.3, 0.66, 0.84, 1.4, 0.8, 0.68), cut(new THREE.MeshStandardMaterial({ color: '#1b2430', roughness: 0.12, metalness: 0.6, side: THREE.DoubleSide }), 4.5), cars, at);
    many(merge([[1.3, 0.78], [1.3, -0.78], [-1.3, 0.78], [-1.3, -0.78]].map(([x, z]) => new THREE.CylinderGeometry(0.33, 0.33, 0.24, 14).rotateX(Math.PI / 2).translate(x, 0.33, z))), new THREE.MeshStandardMaterial({ color: '#17181c', roughness: 0.9 }), cars, at);
    many(merge([[2.09, 0.6], [2.09, -0.6]].map(([x, z]) => new THREE.BoxGeometry(0.06, 0.14, 0.34).translate(x, 0.66, z))), new THREE.MeshBasicMaterial({ color: '#fff3cf' }), cars, at, false); many(merge([[-2.09, 0.62], [-2.09, -0.62]].map(([x, z]) => new THREE.BoxGeometry(0.06, 0.14, 0.3).translate(x, 0.7, z))), new THREE.MeshBasicMaterial({ color: '#d3202a' }), cars, at, false);
    if (snow) many(new THREE.BoxGeometry(1.7, 0.1, 1.28), new THREE.MeshStandardMaterial({ color: '#f1f5f8', roughness: 1 }), cars, (q, o) => { at(q, o); o.position.y = 1.5; o.position.x -= Math.cos(q.yaw) * 0.33; o.position.z -= Math.sin(q.yaw) * 0.33; });
  }
  /** The edge of the district is taped off: nothing gets in or out through it. */
  edge(T) {
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: shared.uTime }, vertexShader: 'varying vec3 vAt; void main() { vAt = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }',
      fragmentShader: `varying vec3 vAt; uniform float uTime; void main() { float s = vAt.x + vAt.z, band = floor(vAt.y / 1.5), f = fract(vAt.y / 1.5); float tape = step(0.3, f) * step(f, 0.62), stripe = step(0.5, fract((s * (mod(band, 2.0) < 1.0 ? 1.0 : -1.0) + vAt.y * 1.2) * 0.55 - uTime * 0.25)); float d = smoothstep(75.0, 20.0, distance(vAt, cameraPosition)), a = tape * (1.0 - vAt.y / 9.5) * d; gl_FragColor = vec4(mix(vec3(0.07, 0.06, 0.05), vec3(1.0, 0.74, 0.08), stripe), a * 0.94 + d * 0.06); }` });
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(HUNT.half * 2, 9, 1, 1), mat); m.position.set([0, 0, 1, -1][i] * HUNT.half, 4.5, [1, -1, 0, 0][i] * HUNT.half); if (i > 1) m.rotation.y = Math.PI / 2; m.renderOrder = 5; T.add(m); }
  }

  weather(T, kind) {
    this.sky = null; if (kind !== 'rain' && kind !== 'snow' && kind !== 'dust') return;
    const n = this.low ? 500 : 1100, r = rng(4), p = new Float32Array(n * 6), g = new THREE.BufferGeometry(), rain = kind === 'rain';
    for (let i = 0; i < n; i++) { const x = r.range(-38, 38), y = r() * 26, z = r.range(-38, 38); p.set([x, y, z, x + (rain ? 0.06 : 0.09), y + (rain ? 1.1 : 0.09), z], i * 6); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.sky = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: rain ? '#b9cfe0' : kind === 'snow' ? '#ffffff' : '#e2c08a', transparent: true, opacity: rain ? 0.26 : kind === 'snow' ? 0.9 : 0.5 })); this.sky.frustumCulled = false; this.fall = rain ? 34 : kind === 'snow' ? 3.2 : 0.5; this.drift = kind === 'dust' ? 7 : kind === 'snow' ? 0.9 : 1.5; T.add(this.sky);
  }

  /** Where the machine cannot keep up, fewer pixels: a fight needs the frames more. */
  pace(now) {
    if (!now) { this.beats.length = 0; return; } this.beats.push(now); if (this.beats.length < 90) return;
    const each = (now - this.beats[0]) / (this.beats.length - 1); this.beats.length = 0; if (each > 24 && this.sharp > 0.5) { this.sharp = Math.max(0.5, this.sharp * 0.8); this.resize(); }
  }
  flash(x, z, color, power, y = 2.5) { const l = this.flashes.reduce((a, b) => (b.intensity < a.intensity ? b : a)); l.color.set(color); l.intensity = power; l.position.set(x, y, z); }

  /**
   * at: what to follow. eye: { yaw, pitch, dist, side, y } looking along yaw from behind. shot: a staged camera
   * { k, yaw, pitch, dist, y, side } where yaw says on which side of the subject it stands, or nothing.
   */
  frame(dt, at, eye, shot) {
    shared.uTime.value += dt; this.focus.lerp(new THREE.Vector3(at.x, 0, at.z), 1 - Math.exp(-13 * dt));
    const k = shot ? shot.k : 0, tall = this.wide < 0.8, back = eye.yaw + Math.PI, yaw = shot ? back + angleDiff(back, shot.yaw) * k : back, pitch = shot ? lerp(eye.pitch, shot.pitch, k) : eye.pitch, y = shot ? lerp(eye.y, shot.y, k) : eye.y, side = lerp(eye.side, shot?.side || 0, k), far = (shot ? lerp(eye.dist, shot.dist, k) : eye.dist) * (tall ? 1.18 : 1) * this.zoom;
    const fov = lerp(tall ? 62 : 50, 38, k); if (Math.abs(this.cam.fov - fov) > 0.05) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
    const c = Math.cos(yaw), s = Math.sin(yaw), x = this.focus.x + s * side, z = this.focus.z - c * side; // side: over which shoulder
    let room = far; if (this.city) { const flat = Math.cos(pitch) * far, free = this.city.ray(x, z, c, s, flat + 0.5, this.city.tall) - 0.5; if (free < flat) room = Math.max(1.1, free / Math.cos(pitch)); }
    this.reach = room < this.reach ? lerp(this.reach, room, 1 - Math.exp(-22 * dt)) : lerp(this.reach, room, 1 - Math.exp(-3.5 * dt)); const D = this.reach, squeeze = clamp(1 - D / far, 0, 1);
    this.cam.position.set(x + c * Math.cos(pitch) * D, Math.max(0.35, y + Math.sin(pitch) * D + squeeze * 0.9), z + s * Math.cos(pitch) * D); this.cam.lookAt(x, y + squeeze * 0.2, z);
    if (this.shake > 0.001) { const q = this.shake * 0.16; this.cam.position.x += (Math.random() - 0.5) * q; this.cam.position.y += (Math.random() - 0.5) * q; this.cam.position.z += (Math.random() - 0.5) * q; this.shake *= Math.exp(-8 * dt); }
    this.key.intensity = 11 + k * 14; this.key.position.set(this.focus.x + c * 3.2 - s * 2, 3.6, this.focus.z + s * 3.2 + c * 2); this.dome?.position.set(this.cam.position.x, 0, this.cam.position.z);
    const gx = Math.round(this.focus.x), gz = Math.round(this.focus.z); this.sun.position.set(gx - 38, 66, gz + 26); this.sun.target.position.set(gx, 0, gz);
    for (const l of this.flashes) l.intensity *= Math.exp(-11 * dt);
    if (this.sky) { const p = this.sky.geometry.attributes.position, a = p.array; for (let i = 0; i < a.length; i += 6) { const f = this.fall * dt, d = this.drift * dt; a[i + 1] -= f; a[i + 4] -= f; a[i] += d; a[i + 3] += d; if (a[i + 1] < 0) { a[i + 1] += 26; a[i + 4] += 26; } if (a[i] > 38) { a[i] -= 76; a[i + 3] -= 76; } } p.needsUpdate = true; this.sky.position.set(this.focus.x, 0, this.focus.z); }
  }
  draw() { this.gl.render(this.scene, this.cam); }
}

export function poleShape() {
  const parts = [new THREE.CylinderGeometry(0.07, 0.1, 4.3, 6).translate(0, 2.15, 0), new THREE.BoxGeometry(1.4, 0.09, 0.09).translate(0.65, 4.3, 0), new THREE.CylinderGeometry(0.12, 0.26, 0.2, 7).translate(1.25, 4.26, 0), new THREE.CylinderGeometry(0.17, 0.2, 0.4, 6).translate(0, 0.2, 0)];
  return merge(parts);
}
/** Joins simple shapes into one, keeping only positions and normals. */
export function merge(list) {
  const pos = [], nor = [];
  for (const q of list) { const g = q.index ? q.toNonIndexed() : q; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
export function glow() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'), d = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  d.addColorStop(0, '#fff'); d.addColorStop(0.35, 'rgba(255,255,255,.55)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
