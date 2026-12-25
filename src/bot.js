// Plays a crew member: the hands you hire, and the measurements.
import { angleDiff, dist } from './util.js';
import { HERMITS, TOOLS } from './data.js';

export class Bot {
  /** skill from 0 to 1: how often it reads a blow, and how well it times the answer. */
  constructor(seat, { skill = 0.6, lead = false } = {}) { Object.assign(this, { seat, skill, lead, field: null, think: seat * 0.07, goal: null, side: 1, sideIn: 0, read: null, answer: '', wait: 0, input: { mx: 0, mz: 0, yaw: null } }); }

  step(h, dt) {
    const p = h.players[this.seat], q = this.input;
    q.light = q.heavy = q.dodge = q.shoot = q.finisher = q.next = q.lift = q.guard = false; q.gadget = null;
    if (!p || p.state !== 'up') { q.mx = q.mz = 0; return q; }
    this.think -= dt; this.sideIn -= dt; this.wait -= dt;
    if (this.sideIn <= 0) { this.sideIn = 0.7 + h.r() * 1.3; this.side = h.r() < 0.5 ? -1 : 1; }
    if (this.think <= 0) { this.think = 0.55; this.plan(h, p); }
    const way = this.field && h.city.way(this.field, p.x, p.z), left = this.field ? h.city.steps(this.field, p.x, p.z) : 0, leaving = h.lift.state !== 'gone' && this.goal === h.lift, foe = p.foe;
    q.mx = q.mz = 0; if (way && left > (this.near || 1)) { q.mx = way.x; q.mz = way.z; }
    if (p.hp < p.maxHp * 0.45 && p.gadgets.medkit > 0) q.gadget = 'medkit';
    if (foe && !(leaving && left > 4)) this.fight(h, p, q, foe);
    this.beware(h, p, q);
    return q;
  }

  fight(h, p, q, e) {
    const d = dist(e, p), ux = (e.x - p.x) / d, uz = (e.z - p.z) / d, W = h.weapon(p), reach = W.reach + e.r - 0.25, gap = d - reach, m = e.move, coming = e.at === p && (e.state === 'wind' || e.state === 'strike');
    q.mx = ux; q.mz = uz;
    if (coming) {
      const key = `${e.id}:${m.pose}:${e.state === 'wind' ? 0 : e.n}:${h.time - e.t | 0}`, left = e.state === 'wind' ? m.wind - e.t : m.hits && e.n < m.hits.length ? m.hits[e.n] - e.t : 9;
      if (this.read !== key) { this.read = key; const u = h.r(); this.answer = u > this.skill + 0.12 ? '' : m.red || m.shoot && u < 0.1 ? 'dodge' : u < this.skill * 0.62 ? 'parry' : 'block'; this.lag = (h.r() - 0.5) * 0.16 * (1.15 - this.skill); }
      if (left < 0.6 || (m.step >= 5 && e.state === 'strike')) { q.mx = -uz * this.side * 0.4; q.mz = ux * this.side * 0.4; }
      if (m.shoot) return void (q.mx = ux);
      if (this.answer === 'dodge') { const close = m.step >= 5 && !m.hits ? e.state === 'strike' && d < 4.6 + this.lag * 8 : left < 0.13 + this.lag; if (close && !p.act?.kind?.startsWith('dodge')) { q.dodge = true; q.mx = -uz * this.side; q.mz = ux * this.side; } if (left < 0.5) return; }
      if (this.answer === 'parry' && left < 0.5) { q.guard = left < 0.12 + this.lag; return; }
      if (this.answer === 'block' && left < 0.5) { q.guard = true; return; }
      if (left < 0.4 && this.answer) return;
    }
    if (p.meter >= 100 && d < 8 && (HERMITS[e.kind].boss || e.hp > 90)) { q.finisher = true; return; }
    if (e.lift > 1) { q.mx = q.mz = 0; return; }
    if (gap > 0) { if (p.gun.ammo > 0 && gap > 1.5 && d < TOOLS[p.gun.id].range && this.wait <= 0 && h.r() < 0.03) { q.shoot = true; this.wait = 0.8; } return; }
    q.mx = -uz * this.side * 0.4; q.mz = ux * this.side * 0.4;
    if (this.wait > 0 || Math.abs(angleDiff(p.yaw, Math.atan2(uz, ux))) > 0.7) return;
    const shut = HERMITS[e.kind].wall && e.state === 'idle' || e.block > 0;
    if (e.state === 'stagger' || shut) q.heavy = !p.act; else q.light = true;
    if (p.act?.n === 3 || e.cd < 0.1) this.wait = 0.15 + (1 - this.skill) * h.r() * 0.7; // looks before going on
    if (p.gadgets.flood > 0 && HERMITS[e.kind].boss) q.gadget = 'flood';
  }

  beware(h, p, q) {
    for (const s of h.shots) if (!s.back) { const t = dist(p, s) / Math.hypot(s.vx, s.vz), off = Math.abs((p.x - s.x) * s.vz - (p.z - s.z) * s.vx) / Math.hypot(s.vx, s.vz); if (off < 1 && t < 0.45) { s.read ??= h.r(); if (s.read < this.skill * 0.6) q.guard = t < 0.15; else if (s.read < this.skill + 0.15) q.guard = true; } }
    for (const w of h.rings) { const d = dist(p, w); w.read ??= h.r(); if (d > w.r && d - w.r < 1.6 && !w.hit.has(p.id) && w.read < this.skill + 0.1) q.dodge = true; }
    for (const m of h.marks) { const d = dist(p, m); if (d < m.r + 0.8 && m.t > (1 - this.skill) * 0.5) { q.mx = (p.x - m.x) / (d || 1); q.mz = (p.z - m.z) / (d || 1); q.light = q.heavy = false; if (m.dur - m.t < 0.16 && h.r() < this.skill) q.dodge = true; } }
  }

  plan(h, p) {
    const you = h.players[0], hurt = h.players.find((o) => o.state === 'down' && dist(o, p) < 40); let goal = null; this.near = 1;
    if (hurt) { goal = hurt; this.near = 0.5; }
    else if (h.lift.state !== 'gone' && (this.lead || you.state !== 'up' || dist(you, h.lift) < 14)) { goal = h.lift; this.near = 0.8; }
    else {
      const old = this.goal; // keeps to what it set out for: finding the closest is the dear part
      if (old && old.counts && old.hp > 0 && h.time < this.again) { this.near = 2; this.go(h, old); return; }
      let low = Infinity; this.again = h.time + 5; this.toAll = h.city.field([p], this.toAll);
      for (const e of h.foes) if (e.counts && !h.players.some((o) => o !== p && o.foe === e)) { const d = h.city.steps(this.toAll, e.x, e.z) + (this.lead ? 0 : dist(e, you) * 0.7); if (d < low) { low = d; goal = e; } }
      for (const c of h.caches) if (this.lead && !c.open && h.city.steps(this.toAll, c.x, c.z) < Math.min(18, low)) { goal = c; low = 0; }
      if (!goal && !this.lead) { goal = you; this.near = 4 + this.seat; } else this.near = !goal ? 1 : goal.kind ? 2 : 0.6;
    }
    this.goal = goal;
    if (this.lead && h.lift.state === 'gone' && !h.saved && h.clock < 38) this.input.lift = true;
    if (goal) this.go(h, goal);
  }
  go(h, goal) { const k = h.city.closest(goal.x, goal.z); if (k === this.to) return; this.to = k; this.field = h.city.field([goal], this.field || undefined); }
}
