// Plays a crew member: the hands you hire, the attract mode, and the measurements.
import { angleDiff, clamp, dist } from './util.js';
import { PALE, TOOLS } from './data.js';

const IDEAL = { bolt: 13, pellet: 6.5, ram: 2.6, beam: 8, lob: 16, laser: 18 };

export class Bot {
  /** skill from 0 to 1: how fast it reacts, how well it leads a target and how often it dodges in time. */
  constructor(seat, { skill = 0.6, lead = false } = {}) { Object.assign(this, { seat, skill, lead, field: null, think: seat * 0.07, goal: null, side: 1, sideIn: 0, stuck: 0, input: { mx: 0, mz: 0, ax: 1, az: 0, reach: 10 } }); }

  step(h, dt) {
    const p = h.players[this.seat], q = this.input;
    q.dash = q.swap = q.reload = q.finisher = q.lift = false; q.gadget = null; q.fire = false;
    if (!p || p.state !== 'up') { q.mx = q.mz = 0; return q; }
    this.think -= dt; this.sideIn -= dt;
    if (this.sideIn <= 0) { this.sideIn = 0.7 + h.r() * 1.3; this.side = h.r() < 0.5 ? -1 : 1; }
    if (this.think <= 0) { this.think = 0.55; this.plan(h, p); }
    const foe = this.foe(h, p), T = TOOLS[p.tools[p.tool].id];
    let mx = 0, mz = 0;
    const way = this.field && h.city.way(this.field, p.x, p.z), left = this.field ? h.city.steps(this.field, p.x, p.z) : 0;
    const pressed = h.lift.state !== 'gone' && this.goal === h.lift;
    if (way && left > (this.near || 1)) { mx = way.x; mz = way.z; }
    if (foe) {
      const d = dist(foe, p), ux = (foe.x - p.x) / d, uz = (foe.z - p.z) / d, lead = T.speed ? d / T.speed * this.skill : 0;
      const wob = (1 - this.skill) * 0.16 * Math.sin(h.time * 5 + this.seat * 2), tx = foe.x + foe.vx * lead - p.x, tz = foe.z + foe.vz * lead - p.z;
      q.ax = tx - tz * wob; q.az = tz + tx * wob; q.reach = Math.hypot(tx, tz);
      q.fire = d < T.range * 0.95 + foe.r && Math.abs(angleDiff(p.yaw, Math.atan2(q.az, q.ax))) < 0.5;
      if (!pressed) { // keeps its distance and circles
        const ideal = Math.max(IDEAL[T.kind], foe.r + 2.2 + (PALE[foe.kind].boss ? 7 : 0)), pull = clamp((d - ideal) / 3, -1, 1);
        if (d < ideal + 5 || !way) { mx = ux * pull - uz * this.side * 0.75; mz = uz * pull + ux * this.side * 0.75; }
      }
      const w = p.tools[p.tool]; if (w.ammo < 1 && w.reserve <= 0 && p.tools.length > 1) q.swap = true;
      if (p.tools.length > 1 && T.kind === 'bolt' && T.reserve === Infinity) { const o = p.tools[1 - p.tool]; if (o.ammo + o.reserve > 8) q.swap = true; }
      if (p.meter >= 100) { const crowd = h.pale.filter((e) => e.awake && dist(e, p) < 12).length; if (crowd >= 5 || (PALE[foe.kind].boss && d < 14)) q.finisher = true; }
      if (d < 12 && p.gadgets.flood > 0 && PALE[foe.kind].weight > 5) q.gadget = 'flood';
    } else { if (way) { q.ax = way.x; q.az = way.z; } const w = p.tools[p.tool]; if (w.ammo < T.mag * 0.5) q.reload = true; }
    if (p.hp < p.maxHp * 0.45 && p.gadgets.medkit > 0) q.gadget = 'medkit';
    // gets out of the circles, and out of the way of shots
    let ox = 0, oz = 0;
    for (const m of h.marks) {
      if (m.t < (1 - this.skill) * 0.5) continue;
      if (m.line) { const dx = p.x - m.x, dz = p.z - m.z, c = Math.cos(m.yaw), s = Math.sin(m.yaw), along = dx * c + dz * s, off = dz * c - dx * s; if (along > -1 && along < m.len + 2 && Math.abs(off) < m.r + 1.2) { const k = off < 0 ? -1 : 1; ox += -s * k * 3; oz += c * k * 3; if (m.dur - m.t < 0.25 && h.r() < this.skill * 0.3) q.dash = true; } continue; }
      const d = dist(p, m); if (d < m.r + 1) { ox += (p.x - m.x) / (d || 1) * 3; oz += (p.z - m.z) / (d || 1) * 3; if (m.dur - m.t < (m.r + 0.6 - d) / 6 && h.r() < this.skill * 0.35) q.dash = true; }
    }
    for (const s of h.shots) { const dx = p.x - s.x, dz = p.z - s.z, v = Math.hypot(s.vx, s.vz), t = (dx * s.vx + dz * s.vz) / v; if (t < 0 || t > 6) continue; const off = (dx * s.vz - dz * s.vx) / v; if (Math.abs(off) < 1.1) { const k = off < 0 ? -1 : 1; ox += s.vz / v * k; oz -= s.vx / v * k; } }
    for (const w of h.rings) { const d = dist(p, w); if (d > w.r && d - w.r < 1.1 && h.r() < this.skill * 0.6) q.dash = true; }
    for (const e of h.pale) if (e.state === 'crouch' && dist(e, p) < 3.6) { ox += (p.x - e.x) * 0.5; oz += (p.z - e.z) * 0.5; if (e.t > 0.25 && h.r() < this.skill * 0.12) q.dash = true; }
    if (ox || oz) { const l = Math.hypot(ox, oz); mx = mx * 0.3 + ox / l; mz = mz * 0.3 + oz / l; }
    q.mx = mx; q.mz = mz;
    return q;
  }

  foe(h, p) {
    let best = null, low = Infinity;
    for (const e of h.pale) {
      if (e.post || e.lift > 1.5) continue;
      const d = dist(e, p) - (e.kind === 'choir' ? 6 : 0) + (e.kind === 'root' ? 5 : 0); if (d > 26 || d >= low) continue;
      if (!h.city.sees(p, e)) continue;
      low = d; best = e;
    }
    return best;
  }

  plan(h, p) {
    const you = h.players[0], hurt = h.players.find((o) => o.state === 'down' && dist(o, p) < 40);
    let goal = null; this.near = 1;
    if (hurt) { goal = hurt; this.near = 0.5; }
    else if (h.lift.state !== 'gone' && (this.lead || you.state !== 'up' || dist(you, h.lift) < 14)) { goal = h.lift; this.near = 0.8; }
    else if (!this.lead && you.state === 'up') { goal = you; this.near = 5 + this.seat; }
    else {
      const old = this.goal; // keeps to what it set out for: finding the closest is the dear part
      if (old && old.counts && old.hp > 0 && h.time < this.again) { this.near = old.post ? 3 : 2; this.go(h, old); return; }
      let low = Infinity; this.again = h.time + 5; this.toAll = h.city.field([p], this.toAll);
      for (const e of h.pale) if (e.counts) { const d = h.city.steps(this.toAll, e.x, e.z); if (d < low) { low = d; goal = e; } }
      for (const c of h.caches) if (!c.open && h.city.steps(this.toAll, c.x, c.z) < Math.min(18, low)) { goal = c; low = 0; }
      this.near = !goal ? 1 : goal.post ? 3 : goal.kind ? 2 : 0.6;
    }
    this.goal = goal;
    if (this.lead && h.lift.state === 'gone' && !h.saved && (h.clock < 42 || (p.hp < p.maxHp * 0.2 && !p.gadgets.medkit && this.careful))) this.input.lift = true;
    if (goal) this.go(h, goal);
  }
  go(h, goal) {
    const k = h.city.closest(goal.x, goal.z);
    if (k === this.to) return;
    this.to = k; this.field = h.city.field([goal], this.field || undefined);
  }
}
