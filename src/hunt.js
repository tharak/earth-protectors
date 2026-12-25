// One night in one district. No drawing and no browser in here: the view reads the state and drains `events`.
import { TAU, angleDiff, clamp, dist, lerp, rng, turn } from './util.js';
import { BAG, GADGETS, HUNT, PALE, SUITS, TOOLS, markDamage } from './data.js';

export const STEP = 1 / 60;
const NO_INPUT = { mx: 0, mz: 0, ax: 0, az: 1, reach: 10, fire: false, dash: false, reload: false, swap: false, gadget: null, finisher: false, lift: false };
const LURE = 20;

export class Hunt {
  /**
   * crew: [{ name, suit, tools: [{ id, mk }], gadgets: { medkit: 1 }, hp, bag, bot }], the first one is you.
   * perks: { winch, survey } from the depot.
   */
  constructor(city, { seed = 1, threat = 1, boss = 'bellwether', crew, perks = {} }) {
    Object.assign(this, { city, threat, perks, r: rng(seed), time: 0, clock: HUNT.time + (threat - 1) * 9, phase: 'hunt', saved: false, result: null, events: [], ids: 1 });
    this.pale = []; this.bolts = []; this.shots = []; this.lobs = []; this.marks = []; this.rings = []; this.fires = []; this.drops = []; this.lures = []; this.floods = []; this.signs = []; this.whirls = []; this.caches = [];
    this.kills = 0; this.surgeIn = 6; this.fieldIn = 0; this.bossKind = boss; this.bossDone = false;
    const start = city.spot(this.r, 3, (p, slack) => Math.hypot(p.x, p.z) < 60 + slack * 90);
    this.start = start;
    this.lift = { state: 'gone', x: start.x, z: start.z, t: 0, on: 0 };
    this.players = crew.map((c, i) => this.recruit(c, i, start));
    this.settle(start);
  }

  recruit(c, i, at) {
    const suit = SUITS[c.suit], p = {
      id: this.ids++, who: i, name: c.name, suit: c.suit, bot: !!c.bot, x: at.x + (i % 2 ? 1.4 : i ? -1.4 : 0), z: at.z + (i ? 1.2 : 0), vx: 0, vz: 0, yaw: Math.PI / 2, aim: { x: 0, z: 1, reach: 10 }, r: 0.5,
      maxHp: suit.hp + (c.hp || 0), hp: 0, state: 'up', bleed: 0, lifted: 0, safe: 0, meter: 0, dash: { t: 0, x: 0, z: 0, left: suit.dashes, cool: 0 }, pose: 0, hold: 0,
      tools: c.tools.map((t) => ({ id: t.id, mk: t.mk, ammo: TOOLS[t.id].mag, reserve: TOOLS[t.id].reserve })), tool: 0, cool: 0, reload: 0, charge: 0, beam: null,
      gadgets: { ...c.gadgets }, bag: [], room: c.bag || BAG, kills: 0, still: 0,
    };
    p.hp = p.maxHp; this.city.push(p, p.r);
    return p;
  }
  tell(type, data = {}) { this.events.push({ type, ...data }); }

  // ---- who lives here tonight

  settle(start) {
    const { city, r, threat } = this, away = (min) => (p, slack) => dist(p, start) > min * (1 - slack * 0.7);
    const roots = [];
    for (let i = 0; i < 2 + Math.floor(threat / 4); i++) {
      const p = city.spot(r, 3, (q, slack) => away(75)(q, slack) && roots.every((o) => dist(o, q) > 90 * (1 - slack)));
      roots.push(p); this.add('root', p, true);
      this.pack(p, 5 + threat * 0.45, 9);
    }
    let left = 27 + threat * 2.6;
    while (left > 0) {
      const p = city.spot(r, 1.6, (q, slack) => away(42)(q, slack) && roots.every((o) => dist(o, q) > 30 * (1 - slack)));
      const n = Math.min(left, 5 + r.int(5)); left -= n; this.pack(p, n, 8);
    }
    // loiterers stand where a street lamp could be
    const posts = city.lamps.filter((l) => dist(l, start) > 26 && city.reachable(l.x, l.z));
    for (let i = 0; i < 4 + threat * 0.6 && posts.length; i++) { const l = posts.splice(r.int(posts.length), 1)[0]; const e = this.add('loiterer', l, true); e.yaw = l.yaw; e.state = 'posing'; e.post = true; }
    for (let i = 0; i < 7; i++) this.caches.push({ ...city.spot(r, 1.4, (q, slack) => this.caches.every((o) => dist(o, q) > 60 * (1 - slack)) && dist(q, start) > 25), open: false });
    this.total = this.weight() + PALE[this.bossKind].weight;
  }
  pack(p, budget, spread) {
    const kinds = ['gargler', 'bulwark', 'choir'].filter((k) => PALE[k].from <= this.threat);
    while (budget > 0) {
      const big = kinds.length && budget >= 2 && this.r() < 0.2 + this.threat * 0.025, kind = big ? this.r.pick(kinds) : 'skitter';
      budget -= PALE[kind].weight;
      this.add(kind, this.near(p, spread), true);
    }
  }
  near(p, spread) {
    for (let i = 0; i < 20; i++) { const a = this.r() * TAU, d = Math.sqrt(this.r()) * spread, q = { x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d }; if (this.city.reachable(q.x, q.z)) return q; }
    return { x: p.x, z: p.z };
  }
  add(kind, p, counts, extra = {}) {
    const d = PALE[kind], hp = d.hp * (d.boss ? 0.75 + this.threat * 0.15 : 1 + (this.threat - 1) * 0.06);
    const e = { id: this.ids++, kind, x: p.x, z: p.z, home: { x: p.x, z: p.z }, yaw: this.r() * TAU, hp, maxHp: hp, r: d.r, counts, state: 'idle', t: this.r() * 3, cd: this.r.range(0.5, 2.5), awake: false, stun: 0, ward: 0, hurt: 0, vx: 0, vz: 0, lift: 0, step: this.r() * 9, ...extra };
    this.pale.push(e);
    return e;
  }
  weight() { let n = 0; for (const e of this.pale) if (e.counts) n += PALE[e.kind].weight; return n; }
  /** How much of the district is still theirs, from 1 to 0. */
  hold() { return this.saved ? 0 : (this.weight() + (this.bossDone ? 0 : PALE[this.bossKind].weight)) / this.total; }

  // ---- one step

  step(inputs = []) {
    if (this.result) return;
    this.time += STEP;
    this.fieldIn -= STEP;
    const up = this.players.filter((p) => p.state === 'up');
    if (this.fieldIn <= 0) { this.fieldIn = 0.33; this.toCrew = this.city.field(up, this.toCrew); }
    this.players.forEach((p, i) => this.player(p, inputs[i] || NO_INPUT));
    for (const e of this.pale) if (e.hp > 0) this.think(e);
    this.apart();
    this.fly();
    this.areas();
    this.collect();
    this.pale = this.pale.filter((e) => e.hp > 0);
    this.tide();
    this.clockwork();
  }

  clockwork() {
    const before = this.clock;
    this.clock -= STEP;
    for (const at of [60, HUNT.lastCall, 10]) if (before > at && this.clock <= at) this.tell('clock', { at });
    this.liftwork();
    if (this.result) return;
    if (this.clock <= 0) return this.end('lost', this.saved ? 'The lift has gone. You were not on it.' : 'Time ran out. Whatever was still outside went pale.');
    if (!this.players.some((p) => p.state === 'up')) this.end('lost', 'Nobody left standing.');
  }

  /** The boss comes when two thirds are gone; the district is saved when nothing that counts is left. */
  tide() {
    if (this.saved) return;
    const left = this.weight();
    if (!this.bossDone && left <= this.total * 0.32) {
      this.bossDone = true;
      const p = this.lead(), q = this.city.spot(this.r, 2.6, (s, slack) => { const d = dist(s, p); return d > 12 && d < 26 + slack * 60; });
      const e = this.add(this.bossKind, q, true, { awake: true, state: 'leap', t: 0, dur: 1.8, from: { x: q.x, z: q.z }, to: q, move: 0 });
      this.mark(q.x, q.z, 6, 1.8, PALE[e.kind].dmg);
      this.tell('boss', { kind: this.bossKind, x: q.x, z: q.z });
    } else if (this.bossDone && left === 0) {
      this.saved = true; this.phase = 'saved';
      this.clock = Math.max(this.clock, HUNT.afterSave + this.liftWait());
      this.tell('saved');
      this.callLift(this.lead());
    }
    if (this.lastFew === undefined && this.bossDone && this.pale.filter((e) => e.counts).length <= 6) { this.lastFew = true; for (const e of this.pale) this.wake(e); }
  }
  lead() { return this.players.find((p) => p.state === 'up') || this.players[0]; }

  // ---- the lift

  liftWait() { return HUNT.liftWait - 3 * (this.perks.winch || 0); }
  callLift(p) {
    if (this.lift.state !== 'gone' || this.result) return;
    const s = this.city.spot(this.r, 3, (q, slack) => { const d = dist(q, p); return d > 45 * (1 - slack) && d < 95 + slack * 80; });
    this.lift = { state: 'coming', x: s.x, z: s.z, t: this.liftWait(), on: 0 };
    this.surgeIn = 3;
    for (const e of this.pale) if (dist(e, p) < 70) this.wake(e);
    this.tell('lift', { state: 'coming', x: s.x, z: s.z });
  }
  liftwork() {
    const l = this.lift;
    if (l.state === 'gone') return;
    if (l.state === 'coming') { l.t -= STEP; if (l.t <= 0) { l.state = 'here'; this.tell('lift', { state: 'here', x: l.x, z: l.z }); for (const e of this.pale) if (dist(e, l) < 5) this.hurt(e, 400, null); } }
    this.surgeIn -= STEP;
    if (this.surgeIn <= 0) {
      this.surgeIn = 5.5;
      const p = this.lead(), n = 3 + Math.round(this.threat * 0.55), kinds = Object.keys(PALE).filter((k) => PALE[k].speed && !PALE[k].boss && PALE[k].from <= this.threat);
      if (this.pale.length < 60) for (let i = 0; i < n; i++) {
        const s = this.city.spot(this.r, 1, (q, slack) => { const d = dist(q, p); return d > 24 && d < 44 + slack * 40; });
        this.wake(this.add(this.r() < 0.72 ? 'skitter' : this.r.pick(kinds), s, false, { surge: true }));
        this.tell('rise', { x: s.x, z: s.z });
      }
    }
    if (l.state !== 'here') return;
    const you = this.players[0], aboard = this.players.filter((p) => p.state === 'up' && dist(p, l) < 3.1);
    l.on = aboard.includes(you) || (you.state !== 'up' && aboard.length) ? l.on + STEP : Math.max(0, l.on - STEP * 2);
    if (l.on >= HUNT.board) { this.aboard = aboard; this.end('out', this.saved ? 'District saved, crew home.' : 'You left with your kit. The district did not come with you.'); }
  }
  end(result, why) {
    this.result = result; this.why = why; this.aboard ||= [];
    this.tell('end', { result, saved: this.saved });
  }

  // ---- the crew

  player(p, q) {
    p.safe -= STEP; p.cool -= STEP; p.pose -= STEP; p.beam = null;
    if (p.state === 'down') return this.down(p);
    if (p.state !== 'up') return;
    const suit = SUITS[p.suit], d = p.dash, a = p.aim;
    const l = Math.hypot(q.ax, q.az); if (l > 0.01) { a.x = q.ax / l; a.z = q.az / l; } a.reach = q.reach || 10;
    p.yaw = Math.atan2(a.z, a.x);
    d.cool -= STEP; if (d.left < suit.dashes && d.cool <= 0) { d.left++; d.cool = 1.7; }
    let mx = q.mx, mz = q.mz; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    if (q.dash && d.left > 0 && d.t <= 0) { d.t = 0.2; d.left--; d.cool = 1.7; d.x = ml > 0.1 ? mx / Math.max(ml > 1 ? 1 : ml, 0.01) : a.x; d.z = ml > 0.1 ? mz / Math.max(ml > 1 ? 1 : ml, 0.01) : a.z; p.safe = Math.max(p.safe, 0.28); this.tell('dash', { id: p.id, x: p.x, z: p.z }); }
    if (p.rush) { p.rush.t -= STEP; p.vx = p.rush.x * 96; p.vz = p.rush.z * 96; p.safe = 0.3; if (p.rush.t <= 0) p.rush = null; }
    else if (d.t > 0) { d.t -= STEP; p.vx = d.x * 23; p.vz = d.z * 23; }
    else { const s = suit.speed * (p.reload > 0 ? 0.88 : 1) * (p.charge > 0 ? 0.6 : 1), k = 1 - Math.exp(-16 * STEP); p.vx = lerp(p.vx, mx * s, k); p.vz = lerp(p.vz, mz * s, k); }
    p.still = Math.hypot(p.vx, p.vz) < 0.8 ? p.still + STEP : 0;
    p.x += p.vx * STEP; p.z += p.vz * STEP;
    if (this.city.push(p, p.r) && p.rush) p.rush = null;
    if (q.lift && !p.bot) this.callLift(p);
    if (q.finisher && p.meter >= 100) this.finisher(p);
    if (q.gadget && p.gadgets[q.gadget] > 0) this.gadget(p, q.gadget);
    this.work(p, q);
    for (const o of this.players) if (o.state === 'down' && dist(o, p) < 2) { o.lifted += STEP * 1.4; if (o.lifted > 2.6) { o.state = 'up'; o.hp = o.maxHp * 0.45; o.safe = 1.5; o.lifted = 0; this.tell('revive', { id: o.id, x: o.x, z: o.z }); } }
  }
  down(p) {
    p.bleed -= STEP; p.lifted = Math.max(0, p.lifted - STEP * 0.4);
    if (p.bleed <= 0) { p.state = 'gone'; this.tell('gone', { id: p.id, name: p.name, x: p.x, z: p.z }); }
  }

  work(p, q) {
    const w = p.tools[p.tool], T = TOOLS[w.id];
    if (q.swap && p.tools.length > 1) { p.tool = (p.tool + 1) % p.tools.length; p.reload = 0; p.charge = 0; p.cool = 0.25; this.tell('swap', { id: p.id }); return; }
    if (p.reload > 0) { p.reload -= STEP; if (p.reload <= 0) { const n = Math.min(T.mag - w.ammo, w.reserve); w.ammo += n; w.reserve -= n; this.tell('loaded', { id: p.id }); } return; }
    if ((q.reload && w.ammo < T.mag || w.ammo < 1) && w.reserve > 0) { p.reload = T.reload; p.charge = 0; this.tell('reload', { id: p.id, x: p.x, z: p.z }); return; }
    if (w.ammo < 1) return;
    if (T.kind === 'laser') {
      if (q.fire && p.cool <= 0) { if (!p.charge) this.tell('charge', { id: p.id, x: p.x, z: p.z }); p.charge += STEP; }
      else if (!q.fire && p.charge < T.charge) p.charge = 0;
      if (p.charge < T.charge) return;
      p.charge = 0;
    } else if (!q.fire || p.cool > 0) return;
    const a = p.aim, dmg = T.dmg * markDamage(w.mk) * (p.bot ? 0.6 : 1), sx = p.x + a.x * 0.7, sz = p.z + a.z * 0.7;
    if (T.kind === 'beam') { w.ammo = Math.max(0, w.ammo - T.drain * STEP); this.weld(p, T, dmg * STEP); this.noise(p, T.noise); return; }
    p.cool = 1 / T.rate; if (T.mag !== Infinity) w.ammo--;
    this.noise(p, T.noise);
    const bolt = (spread) => { const y = p.yaw + (this.r() + this.r() - 1) * spread; this.bolts.push({ id: this.ids++, x: sx, z: sz, vx: Math.cos(y) * T.speed, vz: Math.sin(y) * T.speed, left: T.range, dmg, knock: T.knock, by: p, bounce: p.suit === 'detour' ? 1 : 0, tool: w.id }); };
    if (T.kind === 'bolt') bolt(T.spread * (1 + Math.hypot(p.vx, p.vz) * 0.06));
    if (T.kind === 'pellet') for (let i = 0; i < T.pellets; i++) bolt(T.spread);
    if (T.kind === 'lob') { const d = clamp(a.reach, 4, T.range); this.lobs.push({ x0: p.x, z0: p.z, x1: p.x + a.x * d, z1: p.z + a.z * d, t: 0, dur: 0.45 + d * 0.022, r: T.blast, dmg, knock: T.knock, by: p, burn: true }); }
    if (T.kind === 'ram') {
      for (const e of this.pale) { const d = dist(e, p); if (d < T.range + e.r && Math.abs(angleDiff(p.yaw, Math.atan2(e.z - p.z, e.x - p.x))) < T.arc) this.hurt(e, dmg, p, (e.x - p.x) / d * T.knock, (e.z - p.z) / d * T.knock); }
      this.shots = this.shots.filter((s) => !(dist(s, p) < T.range && Math.abs(angleDiff(p.yaw, Math.atan2(s.z - p.z, s.x - p.x))) < T.arc));
    }
    let len = T.range;
    if (T.kind === 'laser') {
      len = this.city.ray(sx, sz, a.x, a.z, T.range);
      for (const e of this.pale) { const dx = e.x - sx, dz = e.z - sz, t = dx * a.x + dz * a.z; if (t > 0 && t < len + e.r && Math.abs(dx * a.z - dz * a.x) < e.r + 0.35) this.hurt(e, dmg, p, a.x * T.knock, a.z * T.knock); }
    }
    this.tell('fire', { id: p.id, tool: w.id, x: sx, z: sz, yaw: p.yaw, len, who: p.who });
  }
  weld(p, T, dmg) {
    let from = p, best = null, near = T.range; const chain = [], had = new Set();
    for (const e of this.pale) { const d = dist(e, p) - e.r; if (d < near && Math.abs(angleDiff(p.yaw, Math.atan2(e.z - p.z, e.x - p.x))) < 0.5 && this.city.sees(p, e)) { near = d; best = e; } }
    for (let i = 0; best && i < T.chain; i++) {
      this.hurt(best, dmg * [1, 0.7, 0.5][i], p); chain.push({ x: best.x, z: best.z }); had.add(best); from = best; best = null; near = 6.5;
      for (const e of this.pale) if (!had.has(e) && e.hp > 0) { const d = dist(e, from) - e.r; if (d < near) { near = d; best = e; } }
    }
    const len = chain.length ? 0 : this.city.ray(p.x, p.z, p.aim.x, p.aim.z, T.range * 0.7);
    p.beam = chain.length ? chain : [{ x: p.x + p.aim.x * len, z: p.z + p.aim.z * len, miss: true }];
  }
  noise(p, reach) { for (const e of this.pale) if (!e.awake && !e.post && dist(e, p) < reach) this.wake(e); }

  gadget(p, id) {
    if (id === 'medkit' && p.hp >= p.maxHp) return;
    p.gadgets[id]--;
    if (id === 'medkit') { p.hp = Math.min(p.maxHp, p.hp + 60); }
    if (id === 'flare') { const d = Math.min(p.aim.reach, 14), len = Math.max(0, this.city.ray(p.x, p.z, p.aim.x, p.aim.z, d) - 0.6); this.lures.push({ x: p.x + p.aim.x * len, z: p.z + p.aim.z * len, t: 6 }); }
    if (id === 'flood') this.floods.push({ x: p.x + p.aim.x * 1.2, z: p.z + p.aim.z * 1.2, t: 20, cool: 0.4, yaw: p.yaw, by: p });
    this.tell('gadget', { id: p.id, gadget: id, x: p.x, z: p.z });
  }

  finisher(p) {
    p.meter = 0; p.pose = 0.9; p.safe = 1.1;
    const a = p.aim;
    if (p.suit === 'caution') { const d = clamp(a.reach, 3, 16); this.signs.push({ x: p.x + a.x * d, z: p.z + a.z * d, t: 0.75, dur: 0.75, r: 7, by: p }); }
    if (p.suit === 'go') {
      const len = this.city.ray(p.x, p.z, a.x, a.z, 24);
      for (const e of this.pale) { const dx = e.x - p.x, dz = e.z - p.z, t = dx * a.x + dz * a.z; if (t > -1 && t < len + 2 && Math.abs(dx * a.z - dz * a.x) < e.r + 2) this.hurt(e, 300, p, a.x * 6, a.z * 6); }
      p.rush = { t: Math.max(0.02, (len - 0.8) / 96), x: a.x, z: a.z };
    }
    if (p.suit === 'stop') for (const e of this.pale) if (dist(e, p) < 17) { e.stun = PALE[e.kind].boss ? 2 : 4; this.hurt(e, 90, p); }
    if (p.suit === 'detour') { const d = clamp(a.reach, 3, 15), len = Math.max(1, this.city.ray(p.x, p.z, a.x, a.z, d) - 0.5); this.whirls.push({ x: p.x + a.x * len, z: p.z + a.z * len, t: 2.8, r: 9, by: p }); }
    if (p.suit === 'stop') { this.shots = []; }
    this.tell('finisher', { id: p.id, suit: p.suit, x: p.x, z: p.z, yaw: p.yaw });
  }

  hurtPlayer(p, dmg, x, z, knock = 0) {
    if (p.state !== 'up' || p.safe > 0) return false;
    if (p.suit === 'stop' && p.still > 0.25) dmg *= 0.67;
    p.hp -= dmg; p.safe = 0.3; p.meter = Math.min(100, p.meter + dmg * 0.25);
    const d = Math.hypot(p.x - x, p.z - z) || 1; p.vx += (p.x - x) / d * knock; p.vz += (p.z - z) / d * knock;
    this.tell('ouch', { id: p.id, x: p.x, z: p.z, dmg, from: Math.atan2(z - p.z, x - p.x) });
    if (p.hp <= 0) {
      p.hp = 0; p.charge = 0; p.reload = 0; p.rush = null;
      const help = this.players.some((o) => o !== p && o.state === 'up');
      p.state = help ? 'down' : 'gone'; p.bleed = 18; p.lifted = 0;
      this.tell(help ? 'down' : 'gone', { id: p.id, name: p.name, x: p.x, z: p.z });
    }
    return true;
  }

  // ---- the Pale

  wake(e) { if (e.awake || e.post) return; e.awake = true; e.cd = this.r.range(0.4, 1.4); this.tell('wake', { kind: e.kind, x: e.x, z: e.z }); }
  hurt(e, dmg, by, kx = 0, kz = 0, from) {
    if (e.hp <= 0 || (e.state === 'leap' && e.lift > 1.5)) return false;
    const D = PALE[e.kind];
    if (e.post) { e.post = false; e.state = 'idle'; }
    if (e.kind === 'bulwark' && from !== undefined && e.stun <= 0 && Math.abs(angleDiff(e.yaw, from)) < 1.05) { dmg *= 0.14; kx *= 0.1; kz *= 0.1; this.tell('clink', { x: e.x, z: e.z, yaw: e.yaw }); }
    if (e.ward > 0 && e.kind !== 'choir') dmg *= 0.45;
    e.hp -= dmg; e.hurt = 0.12;
    const k = D.boss || e.kind === 'root' ? 0 : 1 / D.r; e.vx += kx * k; e.vz += kz * k;
    if (!e.awake) { this.wake(e); for (const o of this.pale) if (!o.awake && dist(o, e) < 11) this.wake(o); }
    if (e.hp <= 0) this.shatter(e, by);
    return true;
  }
  shatter(e, by) {
    const D = PALE[e.kind];
    this.kills++;
    if (by) { by.kills++; by.meter = Math.min(100, by.meter + D.weight * (e.surge ? 3 : 4.5)); }
    this.tell('shatter', { kind: e.kind, x: e.x, z: e.z, yaw: e.yaw });
    if (this.r() < (e.surge || e.brood ? 0.35 : 0.8) || D.weight > 1) this.drops.push({ id: this.ids++, kind: 'core', of: e.kind, worth: Math.round(D.worth * (e.surge ? 0.6 : 1) * (1 + this.threat * 0.05)), x: e.x, z: e.z, t: 0 });
    if (this.r() < 0.08) this.drops.push({ id: this.ids++, kind: 'heal', x: e.x + 0.8, z: e.z, t: 0 });
    if (this.r() < 0.1) this.drops.push({ id: this.ids++, kind: 'ammo', x: e.x - 0.8, z: e.z, t: 0 });
    if (D.boss) { for (let i = 0; i < 3; i++) this.drops.push({ id: this.ids++, kind: i ? 'heal' : 'ammo', x: e.x + i * 1.5 - 1.5, z: e.z + 2, t: 0 }); for (const o of this.pale) if (o.brood === e.id) o.hp = 0; }
  }

  goal(e) {
    let best = null, near = Infinity;
    for (const f of this.lures) { const d = dist(e, f); if (d < LURE && d < near) { near = d; best = f; } }
    if (best && !PALE[e.kind].boss) return { p: best, d: near, lure: true, see: this.city.sees(e, best) };
    for (const p of this.players) if (p.state === 'up') { const d = dist(e, p); if (d < near) { near = d; best = p; } }
    return best && { p: best, d: near, see: near < 45 && this.city.sees(e, best) };
  }
  /** Walks towards the goal: straight when it is in sight, along the streets when it is not. */
  walk(e, g, speed, want = 1) {
    let dx, dz;
    if (g.see || g.lure) { dx = (g.p.x - e.x) / (g.d || 1); dz = (g.p.z - e.z) / (g.d || 1); }
    else { const w = this.toCrew && this.city.way(this.toCrew, e.x, e.z); if (!w) return; dx = w.x; dz = w.z; }
    this.head(e, dx * want, dz * want, speed);
  }
  head(e, dx, dz, speed) {
    const k = 1 - Math.exp(-9 * STEP); e.vx = lerp(e.vx, dx * speed, k); e.vz = lerp(e.vz, dz * speed, k);
    if (dx || dz) e.yaw = turn(e.yaw, Math.atan2(dz, dx), (e.kind === 'bulwark' ? 2 : 9) * STEP);
  }
  face(e, p, rate = 8) { e.yaw = turn(e.yaw, Math.atan2(p.z - e.z, p.x - e.x), rate * STEP); }
  mark(x, z, r, dur, dmg, extra) { const m = { x, z, r, t: 0, dur, dmg, ...extra }; this.marks.push(m); return m; }
  shoot(e, yaw, speed, dmg, r = 0.35) { this.shots.push({ id: this.ids++, x: e.x + Math.cos(yaw) * e.r, z: e.z + Math.sin(yaw) * e.r, vx: Math.cos(yaw) * speed, vz: Math.sin(yaw) * speed, r, dmg, left: 4 }); }

  think(e) {
    const D = PALE[e.kind];
    e.hurt -= STEP; e.ward -= STEP; e.cd -= STEP;
    if (e.stun > 0) { e.stun -= STEP; e.vx = e.vz = 0; return; }
    e.t += STEP;
    const g = this.goal(e);
    if (!g) { e.vx *= 0.9; e.vz *= 0.9; return this.move(e); }
    const tough = 1 + this.threat * 0.05, dmg = D.dmg * tough;
    if (!e.awake) {
      if (e.post) { if (g.d < 6.5 && g.see && !g.lure) { e.post = false; e.awake = true; e.state = 'sweep'; e.t = 0; this.mark(e.x, e.z, 4, 0.7, dmg, { by: e.id }); this.tell('ambush', { x: e.x, z: e.z }); } return; }
      if (g.d < 17 && g.see) { this.wake(e); for (const o of this.pale) if (!o.awake && dist(o, e) < 9) this.wake(o); }
      else if (e.kind !== 'root') { // potters about at home
        if (e.t > 3.5) { e.t = this.r(); e.stroll = this.r() < 0.6 ? this.near(e.home, 6) : null; }
        const s = e.stroll, l = s ? dist(s, e) : 0; this.head(e, l > 0.6 ? (s.x - e.x) / l : 0, l > 0.6 ? (s.z - e.z) / l : 0, 1.4); this.move(e);
      }
      return;
    }
    if (D.boss) this.boss(e, D, g, dmg); else this[e.kind](e, D, g, dmg);
    this.move(e);
  }
  move(e) {
    if (e.kind === 'root') return;
    e.x += e.vx * STEP; e.z += e.vz * STEP; e.step += Math.hypot(e.vx, e.vz) * STEP;
    if (e.state !== 'leap') this.city.push(e, Math.min(e.r, 1.6));
  }

  skitter(e, D, g, dmg) {
    if (e.state === 'crouch') { e.vx *= 0.8; e.vz *= 0.8; this.face(e, g.p); if (e.t > 0.36) { e.state = 'lunge'; e.t = 0; e.vx = Math.cos(e.yaw) * 14; e.vz = Math.sin(e.yaw) * 14; } return; }
    if (e.state === 'lunge') { for (const p of this.players) if (dist(p, e) < e.r + p.r + 0.25) this.hurtPlayer(p, dmg, e.x, e.z, 3); if (e.t > 0.26) { e.state = 'rest'; e.t = 0; } return; }
    if (e.state === 'rest') { e.vx *= 0.86; e.vz *= 0.86; if (e.t > 0.6) e.state = 'idle'; return; }
    if (g.d < 3.1 && g.see && !g.lure) { e.state = 'crouch'; e.t = 0; return; }
    const sway = g.see && g.d < 14 ? Math.sin(e.t * 3 + e.id) * 0.6 : 0, s = D.speed * (0.92 + (e.id % 7) * 0.03);
    this.walk(e, g, s); if (sway) { e.vx += -Math.sin(e.yaw) * sway; e.vz += Math.cos(e.yaw) * sway; }
  }
  loiterer(e, D, g, dmg) {
    if (e.state === 'sweep') { e.vx *= 0.8; e.vz *= 0.8; if (e.t > 1.15) e.state = 'idle'; return; }
    if (g.d < 3 && !g.lure && e.cd <= 0) { e.state = 'sweep'; e.t = 0; e.cd = 1.6; this.mark(e.x, e.z, 4, 0.62, dmg, { by: e.id }); return; }
    this.walk(e, g, D.speed, g.d < 2 ? 0 : 1);
  }
  gargler(e, D, g, dmg) {
    this.walk(e, g, D.speed, !g.see || g.d > 17 ? 1 : g.d < 10 ? -1 : 0); if (g.see) this.face(e, g.p);
    if (e.cd <= 0 && g.d < 24) {
      e.cd = this.r.range(2.4, 3.4); const x = g.p.x + (g.p.vx || 0) * 0.7, z = g.p.z + (g.p.vz || 0) * 0.7;
      this.lobs.push({ x0: e.x, z0: e.z, x1: x, z1: z, t: 0, dur: 1.15, r: 2.7, dmg, pale: true }); this.mark(x, z, 2.7, 1.15, 0); this.tell('spit', { x: e.x, z: e.z });
    }
  }
  bulwark(e, D, g, dmg) {
    if (e.state === 'aim') { e.vx *= 0.8; e.vz *= 0.8; if (e.t > 0.75) { e.state = 'charge'; e.t = 0; } return; }
    if (e.state === 'charge') {
      e.vx = Math.cos(e.yaw) * 16; e.vz = Math.sin(e.yaw) * 16;
      for (const p of this.players) if (dist(p, e) < e.r + p.r + 0.3) this.hurtPlayer(p, dmg, e.x, e.z, 12);
      if (e.t > 0.85 || this.city.at(this.city.free, e.x + Math.cos(e.yaw), e.z + Math.sin(e.yaw)) < 0.4) { e.state = 'rest'; e.t = 0; this.tell('thud', { x: e.x, z: e.z }); }
      return;
    }
    if (e.state === 'rest') { e.vx *= 0.85; e.vz *= 0.85; if (e.t > 1.4) e.state = 'idle'; return; }
    if (g.see && g.d < 13 && !g.lure && e.cd <= 0 && Math.abs(angleDiff(e.yaw, Math.atan2(g.p.z - e.z, g.p.x - e.x))) < 0.25) { e.state = 'aim'; e.t = 0; e.cd = 3.4; this.marks.push({ line: true, x: e.x, z: e.z, yaw: e.yaw, len: this.city.ray(e.x, e.z, Math.cos(e.yaw), Math.sin(e.yaw), 13.5), r: e.r, t: 0, dur: 0.75, dmg: 0 }); return; }
    this.walk(e, g, D.speed, g.d < 1.8 ? 0 : 1);
  }
  choir(e, D, g, dmg) {
    this.walk(e, g, D.speed, !g.see || g.d > 15 ? 1 : g.d < 9 ? -1 : 0); if (g.see) this.face(e, g.p);
    for (const o of this.pale) if (o !== e && dist(o, e) < 11) o.ward = 0.3;
    if (e.cd <= 0 && g.see && g.d < 26) { e.cd = this.r.range(3, 4.2); for (let i = -1; i <= 1; i++) this.shoot(e, Math.atan2(g.p.z - e.z, g.p.x - e.x) + i * 0.26, 9, dmg); this.tell('sing', { x: e.x, z: e.z }); }
  }
  root(e, D, g) {
    if (e.cd > 0 || g.d > 42) return;
    e.cd = 7.5 - this.threat * 0.25;
    if (this.pale.filter((o) => o.brood === e.id).length >= 5) return;
    for (let i = 0; i < 2; i++) this.wake(this.add('skitter', this.near(e, 3.5), false, { brood: e.id }));
    this.tell('rise', { x: e.x, z: e.z });
  }

  boss(e, D, g, dmg) {
    const mad = e.hp < e.maxHp * 0.5, to = Math.atan2(g.p.z - e.z, g.p.x - e.x);
    if (e.state === 'leap') {
      const u = clamp(e.t / e.dur, 0, 1); e.x = lerp(e.from.x, e.to.x, u); e.z = lerp(e.from.z, e.to.z, u); e.vx = e.vz = 0; e.lift = Math.sin(u * Math.PI) * 13 + (u < 0.5 && e.from === e.to ? 30 * (1 - u * 2) : 0);
      if (u >= 1) { e.lift = 0; e.state = 'idle'; e.cd = mad ? 0.7 : 1.2; this.ring(e, 15, dmg * 0.7); this.tell('slam', { x: e.x, z: e.z, big: true }); }
      return;
    }
    if (e.state === 'slam') { e.vx = e.vz = 0; if (e.t > 0.95) { e.state = 'idle'; e.cd = mad ? 0.8 : 1.5; this.ring(e, 17, dmg * 0.7); this.tell('slam', { x: e.x, z: e.z }); } return; }
    if (e.state === 'aim') { e.vx = e.vz = 0; if (e.t > (mad ? 0.6 : 0.85)) { e.state = 'charge'; e.t = 0; } return; }
    if (e.state === 'charge') {
      e.vx = Math.cos(e.yaw) * 25; e.vz = Math.sin(e.yaw) * 25;
      for (const p of this.players) if (dist(p, e) < e.r + p.r + 0.4) this.hurtPlayer(p, dmg, e.x, e.z, 16);
      if (e.t > 0.9 || this.city.at(this.city.free, e.x + Math.cos(e.yaw) * 1.8, e.z + Math.sin(e.yaw) * 1.8) < 0.5) { e.state = 'idle'; e.cd = mad ? 0.9 : 1.6; e.vx = e.vz = 0; this.tell('slam', { x: e.x, z: e.z }); }
      return;
    }
    if (e.state === 'volley') {
      e.vx *= 0.8; e.vz *= 0.8; e.beat -= STEP;
      if (e.beat <= 0 && e.left > 0) {
        e.left--;
        if (e.act === 'fan') { e.beat = 0.42; this.face(e, g.p, 60); for (let i = -4; i <= 4; i++) this.shoot(e, to + i * 0.17 + (e.left % 2) * 0.085, 11, dmg * 0.8); this.tell('sing', { x: e.x, z: e.z }); }
        if (e.act === 'spiral') { e.beat = 0.1; e.turn += 0.21; for (let i = 0; i < 3; i++) this.shoot(e, e.turn + i * TAU / 3, 8.5, dmg * 0.8); e.yaw = e.turn; if (e.left % 6 === 0) this.tell('sing', { x: e.x, z: e.z }); }
        if (e.act === 'stab') { e.beat = mad ? 0.26 : 0.34; const k = this.r.range(0.1, 0.9); this.mark(g.p.x + (g.p.vx || 0) * k, g.p.z + (g.p.vz || 0) * k, 2.4, 0.72, dmg * 0.85, { stab: true }); }
      }
      if (e.left <= 0 && e.beat < -0.35) { e.state = 'idle'; e.cd = mad ? 0.8 : 1.5; }
      return;
    }
    if (e.cd <= 0) {
      const act = !g.see && g.d > 9 ? 'leap' : D.boss[e.move++ % D.boss.length]; e.t = 0; e.act = act;
      if (act === 'leap') {
        const aim = { x: g.p.x + (g.p.vx || 0) * 0.5, z: g.p.z + (g.p.vz || 0) * 0.5 }; let to2 = null;
        for (let i = 0; i < 30 && !to2; i++) { const q = this.near(aim, 1 + i * 0.4); if (this.city.at(this.city.free, q.x, q.z) > (i < 20 ? 1.8 : 1)) to2 = q; }
        if (to2) { e.state = 'leap'; e.dur = mad ? 1.1 : 1.35; e.from = { x: e.x, z: e.z }; e.to = to2; this.mark(to2.x, to2.z, 5, e.dur, dmg); this.tell('jump', { x: e.x, z: e.z }); } else e.cd = 0.5;
      }
      if (act === 'slam') { e.state = 'slam'; this.mark(e.x, e.z, 6.5, 0.95, dmg); }
      if (act === 'charge') { e.state = 'aim'; e.yaw = to; const len = this.city.ray(e.x, e.z, Math.cos(to), Math.sin(to), 23); this.marks.push({ line: true, x: e.x, z: e.z, yaw: to, len, r: e.r + 0.4, t: 0, dur: mad ? 0.6 : 0.85, dmg: 0 }); }
      if (act === 'fan' || act === 'spiral' || act === 'stab') { e.state = 'volley'; e.beat = 0.45; e.turn = to; e.left = act === 'fan' ? (mad ? 4 : 3) : act === 'spiral' ? (mad ? 32 : 24) : mad ? 9 : 6; }
      if (act === 'summon') { e.cd = 1; if (this.pale.length < 60) for (let i = 0; i < 4 + this.threat / 3; i++) { const s = this.near(e, 6); this.wake(this.add('skitter', s, false, { brood: e.id })); this.tell('rise', s); } }
      return;
    }
    this.walk(e, g, D.speed, g.d < 5 ? 0 : 1);
  }
  ring(e, most, dmg) { this.rings.push({ x: e.x, z: e.z, r: 1.5, most, dmg, hit: new Set() }); }

  apart() {
    const P = this.pale;
    for (let i = 0; i < P.length; i++) { const a = P[i]; if (!a.awake || a.state === 'leap') continue; for (let j = i + 1; j < P.length; j++) {
      const b = P[j]; const dx = b.x - a.x; if (dx > 4 || dx < -4) continue; const dz = b.z - a.z, m = a.r + b.r, q = dx * dx + dz * dz;
      if (q >= m * m || q < 1e-6 || b.state === 'leap') continue;
      const d = Math.sqrt(q), push = (m - d) * 0.35, wa = a.kind === 'root' || PALE[a.kind].boss ? 0 : b.kind === 'root' || PALE[b.kind].boss ? 1 : b.r / m, wb = b.kind === 'root' || PALE[b.kind].boss ? 0 : 1 - wa;
      a.x -= dx / d * push * wa; a.z -= dz / d * push * wa; b.x += dx / d * push * wb; b.z += dz / d * push * wb;
    } }
  }

  // ---- things in the air

  fly() {
    const C = this.city;
    this.bolts = this.bolts.filter((b) => {
      const v = Math.hypot(b.vx, b.vz), go = Math.min(v * STEP, b.left), ux = b.vx / v, uz = b.vz / v, wall = C.ray(b.x, b.z, ux, uz, go);
      let best = null, at = wall;
      for (const e of this.pale) { if (e.hp <= 0) continue; const dx = e.x - b.x, dz = e.z - b.z, r = e.r + 0.15, t = dx * ux + dz * uz; if (t < -r || t > at + r) continue; const s = dx * uz - dz * ux; if (s * s < r * r && t - r < at && !(e.state === 'leap' && e.lift > 1.5)) { at = Math.max(0, t - r); best = e; } }
      if (best) { this.hurt(best, b.dmg, b.by, ux * b.knock, uz * b.knock, Math.atan2(-uz, -ux)); this.tell('hit', { x: b.x + ux * at, z: b.z + uz * at, yaw: Math.atan2(uz, ux) }); return false; }
      b.x += ux * wall; b.z += uz * wall; b.left -= go;
      if (wall < go) {
        const nx = C.at(C.wall, b.x + 0.4, b.z) - C.at(C.wall, b.x - 0.4, b.z), nz = C.at(C.wall, b.x, b.z + 0.4) - C.at(C.wall, b.x, b.z - 0.4), n = Math.hypot(nx, nz) || 1;
        if (b.bounce-- > 0) { const k = 2 * (b.vx * nx + b.vz * nz) / (n * n); b.vx -= k * nx; b.vz -= k * nz; b.x += nx / n * 0.3; b.z += nz / n * 0.3; b.left = Math.max(b.left, 12); this.tell('spark', { x: b.x, z: b.z }); return true; }
        this.tell('spark', { x: b.x, z: b.z }); return false;
      }
      return b.left > 0;
    });
    this.shots = this.shots.filter((s) => {
      s.x += s.vx * STEP; s.z += s.vz * STEP; s.left -= STEP;
      if (C.at(C.wall, s.x, s.z) < 0.1) { this.tell('spark', { x: s.x, z: s.z, pale: true }); return false; }
      for (const p of this.players) if (p.state === 'up' && dist(p, s) < p.r + s.r && this.hurtPlayer(p, s.dmg, s.x, s.z, 2)) return false;
      return s.left > 0;
    });
    this.lobs = this.lobs.filter((l) => {
      l.t += STEP; if (l.t < l.dur) return true;
      if (l.pale) { for (const p of this.players) if (dist(p, { x: l.x1, z: l.z1 }) < l.r + p.r * 0.5) this.hurtPlayer(p, l.dmg, l.x1, l.z1, 4); this.tell('splat', { x: l.x1, z: l.z1, r: l.r }); }
      else { this.blast(l.x1, l.z1, l.r, l.dmg, l.by, l.knock); if (l.burn) this.fires.push({ x: l.x1, z: l.z1, r: l.r * 0.7, t: 3.5, dps: l.dmg * 0.22, by: l.by }); }
      return false;
    });
  }
  blast(x, z, r, dmg, by, knock = 6) {
    for (const e of this.pale) { const d = Math.hypot(e.x - x, e.z - z); if (d < r + e.r) this.hurt(e, dmg * (1 - 0.45 * clamp(d / r, 0, 1)), by, (e.x - x) / (d || 1) * knock, (e.z - z) / (d || 1) * knock); }
    this.tell('blast', { x, z, r });
  }

  areas() {
    this.marks = this.marks.filter((m) => {
      if (m.by && !this.pale.some((e) => e.id === m.by && e.hp > 0 && e.stun <= 0)) return false;
      m.t += STEP; if (m.t < m.dur) return true;
      if (m.dmg) { for (const p of this.players) if (dist(p, m) < m.r + p.r * 0.5) this.hurtPlayer(p, m.dmg, m.x, m.z, 6); this.tell('strike', { x: m.x, z: m.z, r: m.r, stab: m.stab }); }
      return false;
    });
    this.rings = this.rings.filter((w) => {
      w.r += 13 * STEP;
      for (const p of this.players) if (!w.hit.has(p.id) && Math.abs(dist(p, w) - w.r) < 0.7) { if (p.safe > 0) w.hit.add(p.id); else if (this.hurtPlayer(p, w.dmg, w.x, w.z, 5)) w.hit.add(p.id); }
      return w.r < w.most;
    });
    for (const f of this.fires) { f.t -= STEP; for (const e of this.pale) if (dist(e, f) < f.r + e.r) this.hurt(e, f.dps * STEP, f.by); }
    this.fires = this.fires.filter((f) => f.t > 0);
    for (const f of this.lures) f.t -= STEP; this.lures = this.lures.filter((f) => f.t > 0);
    for (const f of this.floods) {
      f.t -= STEP; f.cool -= STEP;
      let best = null, near = 17; for (const e of this.pale) { if (e.post || e.lift > 1.5) continue; const d = dist(e, f); if (d < near && this.city.sees(f, e)) { near = d; best = e; } }
      if (best) { f.yaw = turn(f.yaw, Math.atan2(best.z - f.z, best.x - f.x), 9 * STEP); if (f.cool <= 0) { f.cool = 0.16; this.bolts.push({ id: this.ids++, x: f.x, z: f.z, vx: Math.cos(f.yaw) * 60, vz: Math.sin(f.yaw) * 60, left: 19, dmg: 11, knock: 0.5, by: f.by, bounce: 0, tool: 'stapler' }); this.tell('fire', { tool: 'flood', x: f.x, z: f.z, yaw: f.yaw }); } }
    }
    this.floods = this.floods.filter((f) => f.t > 0);
    this.signs = this.signs.filter((s) => { s.t -= STEP; if (s.t > 0) return true; this.blast(s.x, s.z, s.r, 420, s.by, 9); this.tell('signfall', { x: s.x, z: s.z }); return false; });
    this.whirls = this.whirls.filter((w) => {
      w.t -= STEP;
      for (const e of this.pale) { const d = dist(e, w); if (d > w.r || e.kind === 'root' || PALE[e.kind].boss) { if (d < w.r) this.hurt(e, 60 * STEP, w.by); continue; } const ux = (w.x - e.x) / (d || 1), uz = (w.z - e.z) / (d || 1); e.vx = ux * (d > 2 ? 9 : 0) - uz * 9; e.vz = uz * (d > 2 ? 9 : 0) + ux * 9; e.x += e.vx * STEP; e.z += e.vz * STEP; e.stun = Math.max(e.stun, 0.1); e.yaw += 9 * STEP; this.city.push(e, e.r); this.hurt(e, 34 * STEP, w.by); }
      if (w.t > 0) return true;
      this.blast(w.x, w.z, w.r * 0.75, 240, w.by, 14); return false;
    });
  }

  collect() {
    this.drops = this.drops.filter((d) => {
      d.t += STEP;
      for (const p of this.players) {
        if (p.state !== 'up') continue;
        const q = dist(p, d), full = d.kind === 'core' && p.bag.length >= p.room, taker = d.kind === 'core' ? this.players[0] : p;
        if (d.kind === 'core' && p !== taker && taker.state === 'up') { if (q > 1.2) continue; } // the crew hands cores to you
        if (d.kind === 'heal' && p.hp >= p.maxHp) continue;
        if (full && Math.min(...p.bag.map((b) => b.worth)) >= d.worth) continue;
        if (q < 3.4 && d.t > 0.35) { const k = Math.min(1, 9 * STEP * (4 - q) / 2); d.x = lerp(d.x, p.x, k); d.z = lerp(d.z, p.z, k); }
        if (q > 0.9 || d.t < 0.35) continue;
        const to = taker.state === 'up' ? taker : p;
        if (d.kind === 'core') {
          if (to.bag.length >= to.room) { const low = to.bag.reduce((a, b) => (b.worth < a.worth ? b : a)); if (low.worth >= d.worth) continue; to.bag.splice(to.bag.indexOf(low), 1); }
          to.bag.push({ of: d.of, worth: d.worth });
        }
        if (d.kind === 'heal') p.hp = Math.min(p.maxHp, p.hp + 22);
        if (d.kind === 'ammo') this.restock(p, 0.35);
        this.tell('pick', { id: p.id, kind: d.kind, worth: d.worth, x: d.x, z: d.z });
        return false;
      }
      return d.t < 120;
    });
    for (const c of this.caches) if (!c.open) for (const p of this.players) if (p.state === 'up' && dist(c, p) < 1.9) {
      c.open = true; for (const o of this.players) this.restock(o, 0.5);
      this.drops.push({ id: this.ids++, kind: 'heal', x: c.x + 1, z: c.z, t: 0 }, { id: this.ids++, kind: 'core', of: 'cache', worth: Math.round(this.r.range(18, 40) * (1 + this.threat * 0.08)), x: c.x - 1, z: c.z, t: 0 });
      this.tell('cache', { x: c.x, z: c.z }); break;
    }
  }
  restock(p, share) { for (const w of p.tools) { const most = TOOLS[w.id].reserve; if (most !== Infinity) w.reserve = Math.min(most, w.reserve + Math.ceil(most * share)); } }
}
export { GADGETS };
