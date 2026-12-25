// The world in hexes. Every hex belongs to the closest district and takes its colour.
import { AREAS } from './areas.js';

const TINT = { open: '#565c66', claimed: '#ffc21a', last: '#f0522c', saved: '#12a765', lost: '#8a3ff0' };
export class WorldMap {
  constructor(canvas, world, onPick) {
    Object.assign(this, { canvas, world, pick: null, over: null }); this.g = canvas.getContext('2d');
    const at = (ev) => { const b = canvas.getBoundingClientRect(); return this.closest(ev.clientX - b.left, ev.clientY - b.top); };
    canvas.addEventListener('pointermove', (ev) => { this.over = ev.pointerType === 'mouse' ? at(ev) : null; canvas.style.cursor = this.over === null ? '' : 'pointer'; });
    canvas.addEventListener('click', (ev) => { const i = at(ev); if (i !== null) onPick(i); });
    this.of = new Map(); for (let k = 0; k < world.cells.length; k += 3) this.of.set(world.cells[k + 1] * 1000 + world.cells[k], world.cells[k + 2]);
  }
  fit() {
    const b = this.canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); if (!b.width) return false;
    const W = Math.round(b.width * d), H = Math.round(b.height * d); if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    this.g.setTransform(d, 0, 0, d, 0, 0); const wide = b.width > 900, room = wide ? b.width - 410 : b.width, low = wide ? 105 : 6;
    this.p = Math.min(room / (this.world.cols + 1), (b.height - low) / (this.world.rows * 0.866 + 1)); this.x0 = (room - this.p * this.world.cols) / 2 + this.p * 0.25; this.y0 = Math.max(this.p * 0.6, (b.height - low - this.p * this.world.rows * 0.866) / 2 + 6); this.w = b.width; this.h = b.height; return true;
  }
  xy(c, r) { return [this.x0 + (c + (r & 1) / 2 + 0.5) * this.p, this.y0 + (r + 0.5) * 0.866 * this.p]; }
  closest(x, y) {
    let best = null, low = Math.max(22, this.p * 2.6); this.world.home.forEach(([c, r], i) => { const [a, b] = this.xy(c, r), d = Math.hypot(a - x, b - y); if (d < low) { low = d; best = i; } }); if (best !== null) return best;
    const r = Math.round((y - this.y0) / (0.866 * this.p) - 0.5), c = Math.round((x - this.x0) / this.p - 0.5 - (r & 1) / 2); return this.of.get(r * 1000 + c) ?? null;
  }
  draw(war, t) {
    if (!this.fit()) return; const { g, p } = this; g.clearRect(0, 0, this.w, this.h);
    g.strokeStyle = 'rgba(247,244,234,.09)'; g.lineWidth = 2; g.setLineDash([14, 18]); for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, this.h * i / 6); g.lineTo(this.w, this.h * i / 6); g.stroke(); } g.setLineDash([]);
    const hex = Array.from({ length: 6 }, (_, i) => [Math.sin(i * Math.PI / 3) * p * 0.54, Math.cos(i * Math.PI / 3) * p * 0.54]), W = this.world.cells;
    for (let k = 0; k < W.length; k += 3) {
      const i = W[k + 2], a = war.areas[i], [x, y] = this.xy(W[k], W[k + 1]), grain = ((W[k] * 7 + W[k + 1] * 13) % 10) / 10;
      g.globalAlpha = a.state === 'claimed' ? 0.62 + 0.3 * Math.sin(t * (a.fuse === 1 ? 6 : 2.6) + W[k] * 0.5 + W[k + 1] * 0.3) : 0.8 + grain * 0.2; if (i === this.pick) g.globalAlpha = 1;
      g.fillStyle = a.state === 'claimed' && a.fuse === 1 ? TINT.last : TINT[a.state]; g.beginPath(); hex.forEach(([u, v], j) => g[j ? 'lineTo' : 'moveTo'](x + u * 0.93, y + v * 0.93)); g.fill();
    }
    g.globalAlpha = 1;
    for (const q of [this.over, this.pick]) if (q !== null && q !== undefined) { // the outline of an area
      g.strokeStyle = '#fff'; g.lineWidth = q === this.pick ? 3 : 1.5; g.lineCap = 'round'; g.beginPath();
      for (let k = 0; k < W.length; k += 3) if (W[k + 2] === q) { const c = W[k], r = W[k + 1], odd = r & 1, [x, y] = this.xy(c, r); [[c + odd, r + 1], [c + 1, r], [c + odd, r - 1], [c - 1 + odd, r - 1], [c - 1, r], [c - 1 + odd, r + 1]].forEach(([u, v], j) => { if (this.of.get(v * 1000 + u) === q) return; const A = hex[j], B = hex[(j + 1) % 6]; g.moveTo(x + A[0], y + A[1]); g.lineTo(x + B[0], y + B[1]); }); }
      g.stroke();
    }
    const small = this.w < 700; g.font = `700 ${small ? 13 : 15}px Overpass, Arial, sans-serif`; g.textAlign = 'center';
    const names = [];
    this.world.home.forEach(([c, r], i) => {
      const a = war.areas[i], [x, y] = this.xy(c, r), s = small ? 6 : 8, live = a.state === 'claimed';
      if (!live) { g.fillStyle = a.state === 'open' ? '#aab0ba' : '#1c1d21'; g.beginPath(); g.arc(x, y, s * 0.42, 0, 7); g.fill(); if (i === this.pick || i === this.over) names.push([AREAS[i].city, x, y - s - 7, i === this.pick]); return; }
      g.fillStyle = '#16150f'; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); g.fillStyle = a.state === 'claimed' ? (a.fuse === 1 ? TINT.last : TINT.claimed) : TINT[a.state]; g.beginPath();
      { g.moveTo(x, y - s * 0.62); g.lineTo(x + s * 0.6, y + s * 0.42); g.lineTo(x - s * 0.6, y + s * 0.42); } g.fill();
      names.push([AREAS[i].city, x, y - s - 7, i === this.pick]);
    });
    const taken = [];
    for (const [text, x, y0] of names.sort((a, b) => b[3] - a[3])) { const w = g.measureText(text).width + 14, X = Math.max(w / 2 + 2, Math.min(this.w - w / 2 - 2, x)); let y = y0; for (let n = 0; n < 5 && taken.some((q) => Math.abs(q[0] - X) < (q[2] + w) / 2 && Math.abs(q[1] - y) < 22); n++) y -= 22; taken.push([X, y, w]); g.fillStyle = 'rgba(20,19,24,.88)'; g.beginPath(); g.roundRect(X - w / 2, y - 15, w, 21, 5); g.fill(); g.fillStyle = '#fff'; g.fillText(text, X, y); }
  }
}
