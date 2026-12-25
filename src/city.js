// A real district turned into something that can be walked in and shot in.
// Two distance fields answer every question about walls: one for bodies (buildings and water), one for shots (buildings only).
import { HUNT } from './data.js';
import { rng } from './util.js';

const CELL = 0.5, N = 608, EDGE = N * CELL / 2;   // the fine grid
const G = 304, OFF = G / 2;                       // the 1 metre grid for finding the way
const FAR = 65535;

/** Fills a polygon with holes, even-odd, into a grid. Points are flat lists in decimetres. */
function fill(grid, rings, value) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 1; i < rings[0].length; i += 2) { lo = Math.min(lo, rings[0][i]); hi = Math.max(hi, rings[0][i]); }
  const r0 = Math.max(0, Math.floor((lo / 10 + EDGE) / CELL)), r1 = Math.min(N - 1, Math.ceil((hi / 10 + EDGE) / CELL));
  for (let r = r0; r <= r1; r++) {
    const y = ((r + 0.5) * CELL - EDGE) * 10, xs = [];
    for (const p of rings) for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const y0 = p[j + 1], y1 = p[i + 1];
      if ((y0 > y) !== (y1 > y)) xs.push(p[j] + (y - y0) / (y1 - y0) * (p[i] - p[j]));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const c0 = Math.max(0, Math.ceil((xs[k] / 10 + EDGE) / CELL - 0.5)), c1 = Math.min(N - 1, Math.floor((xs[k + 1] / 10 + EDGE) / CELL - 0.5));
      for (let c = c0; c <= c1; c++) grid[r * N + c] = value;
    }
  }
}

/** Exact distance to the closest cell where grid equals want (Felzenszwalb and Huttenlocher), in metres. */
function reachTo(grid, want) {
  const f = new Float32Array(N * N), d = new Float32Array(N), v = new Int32Array(N), z = new Float32Array(N + 1), line = new Float32Array(N);
  for (let i = 0; i < f.length; i++) f[i] = grid[i] === want ? 0 : 1e9;
  const pass = (start, step) => {
    for (let q = 0; q < N; q++) line[q] = f[start + q * step];
    let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
    for (let q = 1; q < N; q++) {
      let s;
      do { const p = v[k]; s = (line[q] + q * q - line[p] - p * p) / (2 * q - 2 * p); } while (s <= z[k] && --k >= 0);
      k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
    }
    k = 0;
    for (let q = 0; q < N; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + line[v[k]]; }
    for (let q = 0; q < N; q++) f[start + q * step] = d[q];
  };
  for (let c = 0; c < N; c++) pass(c, N);
  for (let r = 0; r < N; r++) pass(r * N, 1);
  for (let i = 0; i < f.length; i++) f[i] = Math.sqrt(f[i]) * CELL;
  return f;
}
function signed(grid) {
  const out = reachTo(grid, 1), inside = reachTo(grid, 0);
  for (let i = 0; i < out.length; i++) out[i] -= inside[i];
  return out;
}

export class City {
  constructor(json) {
    this.id = json.id; this.json = json;
    const solid = new Uint8Array(N * N), wet = new Uint8Array(N * N);
    for (const w of json.w) fill(wet, w, 1);
    this.bridges(json, wet);
    for (const b of json.b) fill(solid, b.slice(1), 1);
    this.tall = reachTo(solid, 1); // houses only: the camera looks over cars
    this.park(json, solid, wet);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const x = (c + 0.5) * CELL - EDGE, z = (r + 0.5) * CELL - EDGE;
      if (Math.abs(x) > HUNT.half || Math.abs(z) > HUNT.half) solid[r * N + c] = 1;
      if (solid[r * N + c]) wet[r * N + c] = 1;
    }
    this.wall = signed(solid);   // shots
    this.free = signed(wet);     // bodies
    this.N = N; this.EDGE = EDGE;
    this.findReach();
    this.placeLamps();
  }

  /** Streets that cross water stay walkable: that is what a bridge is. */
  bridges(json, wet) {
    if (!json.w.length) return;
    for (const [w, ...p] of json.r) for (let i = 0; i + 3 < p.length; i += 2) {
      const x0 = p[i] / 10, z0 = p[i + 1] / 10, dx = p[i + 2] / 10 - x0, dz = p[i + 3] / 10 - z0, len = Math.hypot(dx, dz), half = Math.max(w, 4) / 2;
      for (let s = 0; s <= len; s += 0.4) for (let o = -half; o <= half; o += 0.4) {
        const x = x0 + dx * s / len - dz * o / len, z = z0 + dz * s / len + dx * o / len;
        const c = Math.floor((x + EDGE) / CELL), r = Math.floor((z + EDGE) / CELL);
        if (c >= 0 && r >= 0 && c < N && r < N) wet[r * N + c] = 0;
      }
    }
  }

  /** Parked cars along the wider streets: something to take cover behind. */
  park(json, solid, wet) {
    this.cars = []; const r = rng(json.b.length * 31 + json.r.length);
    for (const [w, ...p] of json.r) {
      if (w < 10) continue;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const x0 = p[i] / 10, z0 = p[i + 1] / 10, dx = p[i + 2] / 10 - x0, dz = p[i + 3] / 10 - z0, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
        for (let at = 13 + r() * 8; at < len - 13; at += 6.4 + (r() < 0.45 ? 0 : r() * 26)) {
          const side = r() < 0.5 ? 1 : -1, o = side * (w / 2 - 1.15), x = x0 + ux * at - uz * o, z = z0 + uz * at + ux * o, yaw = Math.atan2(uz, ux) + (side < 0 ? Math.PI : 0);
          if (Math.abs(x) > 205 || Math.abs(z) > 205 || this.cars.some((c) => Math.hypot(c.x - x, c.z - z) < 5.6)) continue;
          const mine = (fn) => { for (let a = -2.1; a <= 2.1; a += 0.35) for (let b = -0.9; b <= 0.9; b += 0.3) { const c = Math.floor((x + ux * a - uz * b + EDGE) / CELL), q = Math.floor((z + uz * a + ux * b + EDGE) / CELL); if (c >= 0 && q >= 0 && c < N && q < N && fn(q * N + c) === false) return false; } return true; };
          if (!mine((k) => !solid[k] && !wet[k])) continue;
          mine((k) => { solid[k] = 1; }); this.cars.push({ x, z, yaw, look: r() });
        }
      }
    }
  }

  at(field, x, z) {
    let c = (x + EDGE) / CELL - 0.5, r = (z + EDGE) / CELL - 0.5;
    c = c < 0 ? 0 : c > N - 1.001 ? N - 1.001 : c; r = r < 0 ? 0 : r > N - 1.001 ? N - 1.001 : r;
    const i = c | 0, j = r | 0, u = c - i, v = r - j, k = j * N + i;
    return (field[k] * (1 - u) + field[k + 1] * u) * (1 - v) + (field[k + N] * (1 - u) + field[k + N + 1] * u) * v;
  }

  /** Pushes a round body out of whatever it stands in. Returns true when it touched something. */
  push(b, r) {
    let hit = false;
    for (let n = 0; n < 3; n++) {
      const d = this.at(this.free, b.x, b.z);
      if (d >= r) break;
      const gx = this.at(this.free, b.x + 0.4, b.z) - this.at(this.free, b.x - 0.4, b.z), gz = this.at(this.free, b.x, b.z + 0.4) - this.at(this.free, b.x, b.z - 0.4), l = Math.hypot(gx, gz);
      if (l < 1e-4) break;
      b.x += gx / l * (r - d); b.z += gz / l * (r - d); hit = true;
    }
    return hit;
  }

  /** How far a shot gets before a wall, up to most. */
  ray(x, z, dx, dz, most, field = this.wall) {
    let t = 0;
    while (t < most) { const d = this.at(field, x + dx * t, z + dz * t); if (d < 0.08) return t; t += Math.max(d * 0.9, 0.12); }
    return most;
  }
  sees(a, b) { const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz); return l < 0.5 || this.ray(a.x, a.z, dx / l, dz / l, l) >= l; }

  cell(x, z) { const c = Math.floor(x + OFF), r = Math.floor(z + OFF); return c < 1 || r < 1 || c > G - 2 || r > G - 2 ? -1 : r * G + c; }

  /** Marks the largest connected stretch of street; courtyards nobody can get to are left out. */
  findReach() {
    this.cost = new Uint8Array(G * G);   // 0 is blocked; more is slower, so that paths keep off the walls
    for (let r = 1; r < G - 1; r++) for (let c = 1; c < G - 1; c++) { const d = this.at(this.free, c + 0.5 - OFF, r + 0.5 - OFF); this.cost[r * G + c] = d < 0.5 ? 0 : d < 1.1 ? 3 : d < 1.8 ? 2 : 1; }
    const part = new Int32Array(G * G), size = [0];
    for (let s = 0; s < part.length; s++) if (this.cost[s] && !part[s]) {
      const id = size.length, todo = [s]; part[s] = id; let n = 0;
      while (todo.length) { const k = todo.pop(); n++; for (const o of [1, -1, G, -G]) if (this.cost[k + o] && !part[k + o]) { part[k + o] = id; todo.push(k + o); } }
      size.push(n);
    }
    const main = size.indexOf(Math.max(...size));
    this.open = [];
    for (let k = 0; k < part.length; k++) if (part[k] !== main) this.cost[k] = 0; else this.open.push(k);
  }
  reachable(x, z) { const k = this.cell(x, z); return k >= 0 && this.cost[k] > 0; }

  /** A random spot in the street with room around it, that passes the test; the test gets easier to pass the longer it takes. */
  spot(r, room, ok = () => true) {
    let best = null;
    for (let i = 0; i < 400; i++) {
      const k = this.open[r.int(this.open.length)], p = { x: k % G + 0.5 - OFF, z: Math.floor(k / G) + 0.5 - OFF };
      if (this.at(this.free, p.x, p.z) < (i < 250 ? room : Math.min(room, 1.2))) continue;
      best = p;
      if (ok(p, i / 400)) return p;
    }
    return best;
  }

  /** Walking distance to the closest of the targets for every square metre, in tenths. */
  field(targets, out = new Uint16Array(G * G)) {
    out.fill(FAR);
    const R = 64, rings = this.rings || (this.rings = Array.from({ length: R }, () => []));
    let left = 0;
    for (const t of targets) { const k = this.closest(t.x, t.z); if (k >= 0) { out[k] = 0; rings[0].push(k); left++; } }
    for (let d = 0; left > 0 && d < 60000; d++) {
      const ring = rings[d % R];
      for (let i = 0; i < ring.length; i++) {
        const k = ring[i]; left--;
        if (out[k] !== d) continue;
        for (let n = 0; n < 8; n++) {
          const o = STEP[n], c = this.cost[k + o];
          if (!c || (n > 3 && (!this.cost[k + SIDE[n][0]] || !this.cost[k + SIDE[n][1]]))) continue;
          const e = d + (n > 3 ? 14 : 10) + (c - 1) * 6;
          if (e < out[k + o]) { out[k + o] = e; rings[e % R].push(k + o); left++; }
        }
      }
      ring.length = 0;
    }
    for (const ring of rings) ring.length = 0;
    return out;
  }
  closest(x, z) {
    const k = this.cell(x, z);
    if (k >= 0 && this.cost[k]) return k;
    for (let n = 1; n < 7; n++) for (let a = 0; a < 12; a++) { const q = this.cell(x + Math.cos(a * 0.5236) * n, z + Math.sin(a * 0.5236) * n); if (q >= 0 && this.cost[q]) return q; }
    return -1;
  }
  /** The direction to walk in to get closer, or null. */
  way(field, x, z) {
    const k = this.closest(x, z);
    if (k < 0) return null;
    let best = field[k], at = -1;
    for (let n = 0; n < 8; n++) {
      const q = k + STEP[n];
      if (field[q] < best && (n < 4 || (this.cost[k + SIDE[n][0]] && this.cost[k + SIDE[n][1]]))) { best = field[q]; at = q; }
    }
    if (at < 0) return field[k] < 5 ? { x: 0, z: 0 } : null;
    const dx = at % G + 0.5 - OFF - x, dz = Math.floor(at / G) + 0.5 - OFF - z, l = Math.hypot(dx, dz) || 1;
    return { x: dx / l, z: dz / l };
  }
  steps(field, x, z) { const k = this.closest(x, z); return k < 0 ? Infinity : field[k] / 10; }

  placeLamps() {
    this.lamps = [];
    let side = 1;
    for (const [w, ...p] of this.json.r) {
      if (w < 6) continue;
      let left = 9;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const x0 = p[i] / 10, z0 = p[i + 1] / 10, dx = p[i + 2] / 10 - x0, dz = p[i + 3] / 10 - z0, len = Math.hypot(dx, dz);
        for (; left < len; left += 24) {
          side = -side;
          const o = side * (w / 2 + 0.7), x = x0 + dx * left / len - dz * o / len, z = z0 + dz * left / len + dx * o / len;
          if (Math.abs(x) > 205 || Math.abs(z) > 205) continue;
          const inside = Math.abs(x) < HUNT.half && Math.abs(z) < HUNT.half;
          if (inside && (this.at(this.free, x, z) < 0.6 || !this.reachable(x, z))) continue;
          if (this.lamps.some((l) => Math.hypot(l.x - x, l.z - z) < 13)) continue;
          this.lamps.push({ x, z, yaw: Math.atan2(dz * side, -dx * side) });
        }
        left -= len;
      }
    }
  }
}
const STEP = [1, -1, G, -G, G + 1, G - 1, -G + 1, -G - 1];
const SIDE = [0, 0, 0, 0, [G, 1], [G, -1], [-G, 1], [-G, -1]];
