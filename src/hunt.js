// One night in one district. No drawing and no browser in here: the view reads the state and drains `events`.
import { TAU, angleDiff, clamp, dist, lerp, rng, turn } from './util.js';
import { BAG, CHAIN, FLYING, GUARD, HEAVY, HERMITS, HUNT, LOAD_AFTER, SIGNALS, SIGNAL_AT, SUITS, TOOLS, markDamage } from './data.js';

export const STEP = 1 / 60;
export const NO_INPUT = { mx: 0, mz: 0, yaw: null, light: false, heavy: false, guard: false, dodge: false, shoot: false, finisher: false, next: false, gadget: null, lift: false };
const BUSY = new Set(['wind', 'strike']), FREE = new Set(['idle', 'rest', 'flinch']);
const angleTo = (a, b) => Math.atan2(b.z - a.z, b.x - a.x);

export class Hunt {
  /**
   * crew: [{ name, suit, hand: { id, mk }, gun: { id, mk }, gadgets: { medkit: 1 }, hp, bag, bot }], the first one is you.
   * perks: what the depot and your districts add, see gifts.js.
   */
  constructor(city, { seed = 1, threat = 1, boss = 'tram', crew, perks = {} }) {
    Object.assign(this, { city, threat, perks, r: rng(seed), time: 0, clock: HUNT.time + (threat - 1) * 6 + (perks.clock || 0), phase: 'hunt', saved: false, result: null, events: [], ids: 1 });
    this.foes = []; this.shots = []; this.marks = []; this.rings = []; this.drops = []; this.floods = []; this.caches = []; this.discs = [];
    this.kills = 0; this.surgeIn = 6; this.fieldIn = 0; this.bossKind = boss; this.bossDone = false;
    const start = city.spot(this.r, 3, (p, slack) => Math.hypot(p.x, p.z) < 60 + slack * 90);
    this.start = start; this.lift = { state: 'gone', x: start.x, z: start.z, t: 0, on: 0 };
    this.players = crew.map((c, i) => this.recruit(c, i, start));
    this.settle(start);
  }

  recruit(c, i, at) {
    const suit = SUITS[c.suit], p = {
      id: this.ids++, who: i, name: c.name, suit: c.suit, bot: !!c.bot, x: at.x + (i % 2 ? 1.6 : i ? -1.6 : 0), z: at.z + (i ? 1.4 : 0), vx: 0, vz: 0, yaw: Math.PI / 2, r: 0.42,
      maxHp: suit.hp + (c.hp || 0), hp: 0, state: 'up', bleed: 0, lifted: 0, safe: 0, foe: null, act: null, queue: null, queued: 0, chain: 0, chainT: 0, guard: 0, parry: 0, again: 0, brace: 100, braceWait: 0, late: 0,
      hand: { mk: 1, ...(c.hand || { id: 'gloves' }) }, gun: { mk: 1, ...(c.gun || { id: 'rivet' }) }, landed: 0, signal: 0, armed: false, meter: 0,
      gadgets: { ...c.gadgets }, bag: [], room: c.bag || BAG, kills: 0,
    };
    p.gun.ammo = this.mag(p); p.hp = p.maxHp; this.city.push(p, p.r);
    return p;
  }
  tell(type, data = {}) { this.events.push({ type, ...data }); }
  /** What a player strikes with right now. */
  weapon(p) { return p.armed ? SIGNALS[p.suit] : TOOLS[p.hand.id]; }
  signalAt() { return Math.max(1, SIGNAL_AT - (this.perks.line || 0)); }
  mag(p) { return TOOLS[p.gun.id].mag + (this.perks.mag || 0); }
  fill(p, n) { p.meter = Math.min(100, p.meter + n * (1 + (this.perks.meter || 0))); }

  // ---- who lives here tonight

  settle(start) {
    const { city, r, threat } = this, taken = [start], n = 7 + Math.floor(threat * 0.5) + (this.players.length - 1) * 3;
    const kinds = ['hydrant', 'shutter', 'tannoy'].filter((k) => HERMITS[k].from <= threat);
    const spot = (first) => { const s = city.spot(r, 1.8, (q, slack) => taken.every((o) => dist(o, q) > 34 * (1 - slack)) && dist(q, start) < (first ? 34 : 105) + slack * 60 && dist(q, start) > (first ? 20 : 0)); taken.push(s); return s; };
    // lamp posts stand where a street lamp could be
    const posts = city.lamps.filter((l) => dist(l, start) > 28 && dist(l, start) < 110 && city.reachable(l.x, l.z));
    for (let i = 0; i < n; i++) {
      const u = r(), kind = i === 0 ? 'cone' : i === n - 1 && threat > 1 ? 'skip' : u < 0.34 - threat * 0.02 || !kinds.length && u < 0.6 ? 'cone' : u < 0.52 ? 'lamp' : kinds.length ? r.pick(kinds) : 'lamp';
      if (kind === 'lamp' && posts.length) {
        const free = posts.filter((l) => taken.every((o) => dist(o, l) > 24)), l = (free.length ? free : posts)[r.int((free.length ? free : posts).length)]; posts.splice(posts.indexOf(l), 1); taken.push(l);
        const e = this.add('lamp', l, true); e.yaw = l.yaw; e.post = true;
      } else this.add(kind, spot(i === 0), true);
    }
    for (let i = 0; i < 6; i++) this.caches.push({ ...city.spot(r, 1.4, (q, slack) => this.caches.every((o) => dist(o, q) > 60 * (1 - slack)) && dist(q, start) > 25), open: false });
    this.total = this.weight() + HERMITS[this.bossKind].weight;
  }
  near(p, spread) {
    for (let i = 0; i < 20; i++) { const a = this.r() * TAU, d = Math.sqrt(this.r()) * spread, q = { x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d }; if (this.city.reachable(q.x, q.z)) return q; }
    return { x: p.x, z: p.z };
  }
  add(kind, p, counts, extra = {}) {
    const D = HERMITS[kind], hp = D.hp * (1 + (this.threat - 1) * 0.075);
    const e = { id: this.ids++, kind, x: p.x, z: p.z, home: { x: p.x, z: p.z }, yaw: this.r() * TAU, hp, maxHp: hp, sway: 0, swayWait: 0, r: D.r, counts, state: 'idle', t: this.r() * 3, dur: 0, cd: 0.8, awake: false, stun: 0, hurt: 0, flinches: 0, vx: 0, vz: 0, lift: 0, step: this.r() * 9, side: this.r() < 0.5 ? -1 : 1, sideIn: 1, move: null, n: 0, ...extra };
    this.foes.push(e);
    return e;
  }
  weight() { let n = 0; for (const e of this.foes) if (e.counts) n += HERMITS[e.kind].weight; return n; }
  /** How much of the district is still theirs, from 1 to 0. */
  hold() { return this.saved ? 0 : (this.weight() + (this.bossDone ? 0 : HERMITS[this.bossKind].weight)) / this.total; }

  // ---- one step

  step(inputs = []) {
    if (this.result) return;
    this.time += STEP; this.fieldIn -= STEP;
    if (this.fieldIn <= 0) { this.fieldIn = 0.33; this.toCrew = this.city.field(this.players.filter((p) => p.state === 'up'), this.toCrew); }
    this.players.forEach((p, i) => this.player(p, inputs[i] || NO_INPUT));
    for (const e of this.foes) if (e.hp > 0) this.think(e);
    this.apart(); this.fly(); this.areas(); this.collect();
    this.foes = this.foes.filter((e) => e.hp > 0);
    this.tide(); this.clockwork();
  }

  clockwork() {
    const before = this.clock; this.clock -= STEP;
    for (const at of [60, HUNT.lastCall, 10]) if (before > at && this.clock <= at) this.tell('clock', { at });
    this.liftwork();
    if (this.result) return;
    if (this.clock <= 0) return this.end('lost', this.saved ? 'The lift has gone. You were not on it.' : 'Time ran out. Whatever was still standing keeps the place.');
    if (!this.players.some((p) => p.state === 'up')) this.end('lost', 'Nobody left standing.');
  }

  /** The boss comes when it is the last one; the district is saved when it falls. */
  tide() {
    if (this.saved || this.weight() > 0) return;
    if (!this.bossDone) {
      this.bossDone = true;
      const p = this.lead(), q = this.city.spot(this.r, 2.2, (s, slack) => { const d = dist(s, p); return d > 9 && d < 18 + slack * 60 && (slack > 0.4 || this.city.sees(p, s)); });
      this.add(this.bossKind, q, true, { awake: true, state: 'leap', t: 0, dur: 1.6, yaw: angleTo(q, p) });
      this.mark(q.x, q.z, 4.5, 1.6, HERMITS[this.bossKind].dmg);
      this.tell('boss', { kind: this.bossKind, x: q.x, z: q.z });
    } else {
      this.saved = true; this.phase = 'saved'; this.clock = Math.max(this.clock, HUNT.afterSave + this.liftWait());
      this.tell('saved'); this.callLift(this.lead());
    }
  }
  lead() { return this.players.find((p) => p.state === 'up') || this.players[0]; }

  // ---- the lift

  liftWait() { return HUNT.liftWait - 3 * (this.perks.winch || 0); }
  callLift(p) {
    if (this.lift.state !== 'gone' || this.result) return;
    const s = this.city.spot(this.r, 3, (q, slack) => { const d = dist(q, p); return d > 45 * (1 - slack) && d < 90 + slack * 80; });
    this.lift = { state: 'coming', x: s.x, z: s.z, t: this.liftWait(), on: 0 }; this.surgeIn = 4;
    for (const e of this.foes) if (dist(e, p) < 60) this.wake(e);
    this.tell('lift', { state: 'coming', x: s.x, z: s.z });
  }
  liftwork() {
    const l = this.lift; if (l.state === 'gone') return;
    if (l.state === 'coming') { l.t -= STEP; if (l.t <= 0) { l.state = 'here'; this.tell('lift', { state: 'here', x: l.x, z: l.z }); for (const e of this.foes) if (dist(e, l) < 4.5) this.hurt(e, 200, null, { heavy: true, sway: 200 }); } }
    this.surgeIn -= STEP;
    if (this.surgeIn <= 0) { // the ones who come running now were not invited, and do not count
      this.surgeIn = 7; const p = this.lead(), kinds = Object.keys(HERMITS).filter((k) => !HERMITS[k].boss && k !== 'skip' && HERMITS[k].from <= this.threat);
      if (this.foes.filter((e) => e.surge).length < 2 + Math.floor(this.threat / 4)) {
        const s = this.city.spot(this.r, 1, (q, slack) => { const d = dist(q, p); return d > 16 && d < 34 + slack * 40; });
        const e = this.add(this.r() < 0.6 ? 'cone' : this.r.pick(kinds), s, false, { surge: true }); e.hp = e.maxHp *= 0.6; this.wake(e); this.tell('rise', { x: s.x, z: s.z });
      }
    }
    if (l.state !== 'here') return;
    const you = this.players[0], aboard = this.players.filter((p) => p.state === 'up' && dist(p, l) < 3.1);
    l.on = aboard.includes(you) || (you.state !== 'up' && aboard.length) ? l.on + STEP : Math.max(0, l.on - STEP * 2);
    if (l.on >= HUNT.board) { this.aboard = aboard; this.end('out', this.saved ? 'District saved, crew home.' : 'You left with your kit. The district did not come with you.'); }
  }
  end(result, why) { this.result = result; this.why = why; this.aboard ||= []; this.tell('end', { result, saved: this.saved }); }

  // ---- the crew

  player(p, q) {
    p.safe -= STEP; p.chainT -= STEP; p.queued -= STEP; p.parry -= STEP; p.again -= STEP; p.late -= STEP; p.braceWait -= STEP;
    if (p.state === 'down') return this.down(p);
    if (p.state !== 'up') return;
    if (p.braceWait <= 0) p.brace = Math.min(100, p.brace + 30 * STEP);
    this.square(p, q);
    const suit = SUITS[p.suit], foe = p.foe, d = foe ? dist(p, foe) : 99;
    let mx = q.mx, mz = q.mz; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    // what was pressed a moment too early still counts
    for (const k of ['light', 'heavy', 'dodge', 'shoot']) if (q[k]) { p.queue = k; p.queued = k === 'dodge' ? 0.18 : 0.28; }
    if (p.queued <= 0) p.queue = null;
    if (q.finisher) this.finisher(p);
    this.action(p, mx, mz, ml);
    const a = p.act, held = q.guard && !a;
    if (held) { if (!p.guard && p.again <= 0) { p.parry = GUARD.parry * (p.suit === 'caution' ? 1.5 : 1) * (1 + (this.perks.parry || 0)); p.again = GUARD.again; } p.guard += STEP; } else p.guard = 0;
    if (!a) {
      const s = suit.speed * (1 + (this.perks.speed || 0)) * (held ? 0.42 : foe && d < 8 ? 0.8 : 1.25), k = 1 - Math.exp(-14 * STEP); p.vx = lerp(p.vx, mx * s, k); p.vz = lerp(p.vz, mz * s, k);
      if (foe) p.yaw = turn(p.yaw, angleTo(p, foe), 16 * STEP); else if (ml > 0.1) p.yaw = turn(p.yaw, Math.atan2(mz, mx), 13 * STEP); else if (held && q.yaw !== null) p.yaw = turn(p.yaw, q.yaw, 13 * STEP);
    }
    p.x += p.vx * STEP; p.z += p.vz * STEP; this.city.push(p, p.r);
    if (q.lift && !p.bot) this.callLift(p);
    if (q.gadget && p.gadgets[q.gadget] > 0) this.gadget(p, q.gadget);
    for (const o of this.players) if (o.state === 'down' && dist(o, p) < 2) { o.lifted += STEP * 1.4; if (o.lifted > 2.6) { o.state = 'up'; o.hp = o.maxHp * 0.45; o.safe = 1.5; o.lifted = 0; o.act = null; this.tell('revive', { id: o.id, x: o.x, z: o.z }); } }
  }

  /** Who you are fighting. You face them until one of you is done, or you ask for the next one. */
  square(p, q) {
    const was = p.foe, ok = (e, far) => e.hp > 0 && !e.post && e.lift < 3 && dist(e, p) < far;
    if (was && !ok(was, 21)) p.foe = null;
    if (p.foe && !q.next) return;
    let best = null, low = 1e9;
    for (const e of this.foes) {
      if (!ok(e, 14) || (!e.awake && dist(e, p) > 9) || e === was || !this.city.sees(p, e)) continue;
      const s = dist(e, p) + (this.players.some((o) => o !== p && o.foe === e) ? 9 : 0) + (HERMITS[e.kind].boss ? -8 : 0); if (s < low) { low = s; best = e; }
    }
    if (best) { p.foe = best; this.wake(best); this.tell('duel', { id: p.id, foe: best.id, kind: best.kind }); }
  }

  /** Starts and carries out strikes, dodges and shots. */
  action(p, mx, mz, ml) {
    const suit = SUITS[p.suit], W = this.weapon(p); let a = p.act;
    if (a) {
      a.t += STEP; const foe = p.foe && p.foe.hp > 0 ? p.foe : null;
      if (a.kind === 'dodge') { const k = a.t < 0.24 ? 1 : 0.25; p.vx = a.x * a.speed * k; p.vz = a.z * a.speed * k; }
      else if (a.move) {
        if (a.t < a.hit) { if (foe) p.yaw = turn(p.yaw, angleTo(p, foe), 14 * STEP); const gap = foe ? dist(foe, p) - foe.r - 0.75 : 9, go = gap > 0 ? Math.min(a.move.step / a.hit, gap / Math.max(STEP, a.hit - a.t)) : 0; p.vx = Math.cos(p.yaw) * go; p.vz = Math.sin(p.yaw) * go; } else { p.vx *= 0.82; p.vz *= 0.82; }
        if (!a.done && a.t >= a.hit) { a.done = true; this.swing(p, a); }
      } else { p.vx *= 0.84; p.vz *= 0.84; if (a.kind === 'shoot' && !a.done && a.t >= 0.09) { a.done = true; this.fire(p); } if (a.kind === 'finish') this.finishing(p, a); }
      if (a.t >= a.end) { if (a.kind === 'dodge') p.late = 0.3 + (this.perks.late || 0); p.act = a = null; }
    }
    const loose = !a || (a.move && (a.done ? a.t > a.hit + 0.07 : a.t < a.hit * 0.5)) || (a.kind === 'shoot' && a.done);
    if (p.queue === 'dodge' && loose) {
      const l = Math.max(ml, 0.01), back = ml < 0.15, x = back ? -Math.cos(p.yaw) : mx / l, z = back ? -Math.sin(p.yaw) : mz / l;
      p.act = { kind: 'dodge', t: 0, end: 0.36, x, z, speed: 12.5 * (suit.quick ? 1.22 : 1), side: Math.sin(Math.atan2(z, x) - p.yaw) }; p.safe = Math.max(p.safe, 0.27); p.queue = null; p.guard = 0; this.tell('dash', { id: p.id, x: p.x, z: p.z }); return;
    }
    if (!p.queue || (a && !(a.move && a.done && a.t >= a.end - 0.02))) return;
    const quick = (W.speed || 1) * (suit.quick || 1), begin = (kind, move, n = 0) => { p.act = { kind, move, n, t: 0, hit: move.hit / quick, end: move.end / quick, done: false }; p.queue = null; p.guard = 0; this.tell('swing', { id: p.id, kind, n, x: p.x, z: p.z }); };
    if (p.queue === 'light') { const n = p.chainT > 0 ? p.chain : 0; begin('light', CHAIN[n], n); p.chain = (n + 1) % CHAIN.length; p.chainT = CHAIN[n].end / quick + 0.35; }
    else if (p.queue === 'heavy') { begin(p.late > 0 ? 'flying' : 'heavy', p.late > 0 ? FLYING : HEAVY); p.chain = 0; }
    else if (p.queue === 'shoot') { p.queue = null; if (p.gun.ammo < 1) { this.tell('empty', { id: p.id }); return; } p.act = { kind: 'shoot', t: 0, end: 0.4, done: false }; if (p.foe) p.yaw = angleTo(p, p.foe); }
  }

  swing(p, a) {
    const W = this.weapon(p), m = a.move, k = markDamage(p.hand.mk) * (p.bot ? 0.7 : 1), strong = m.heavy ? W.heavy || 1 : 1, dmg = W.dmg * m.dmg * k * strong * (1 + (this.perks.hand || 0) + (m.heavy ? this.perks.heavy || 0 : 0)), sway = W.sway * m.sway * strong * (p.bot ? 0.8 : 1);
    if (W.throws && a.kind === 'heavy') { this.discs.push({ x: p.x, z: p.z, yaw: p.yaw, t: 0, far: W.throws, by: p, dmg: dmg * 0.62, sway: sway * 0.6, hit: new Set(), back: false }); this.tell('throw', { id: p.id, x: p.x, z: p.z }); return; }
    let any = false;
    for (const e of this.foes) {
      const d = dist(e, p) - e.r; if (e.hp <= 0 || d > W.reach + (a.kind === 'flying' ? 0.5 : 0) || (d > 0.3 && Math.abs(angleDiff(p.yaw, angleTo(p, e))) > m.arc)) continue;
      const kx = Math.cos(p.yaw) * (m.knock || 1.6), kz = Math.sin(p.yaw) * (m.knock || 1.6); const got = this.hurt(e, dmg, p, { kx, kz, sway, heavy: m.heavy, cuts: W.cuts });
      if (got) { any = true; if (got === 'clink') a.end += 0.14; }
    }
    this.tell('cut', { id: p.id, kind: a.kind, n: a.n, x: p.x, z: p.z, yaw: p.yaw, reach: W.reach, arc: m.arc, any, armed: p.armed });
    if (any) this.landed(p, m.heavy ? 8 : 4);
  }
  /** A strike went home: that loads the gun, and once you are armed it fills the bar. */
  landed(p, n) { if (p.armed) this.fill(p, n); if (p.gun.ammo < this.mag(p) && ++p.landed >= LOAD_AFTER) { p.landed = 0; p.gun.ammo++; this.tell('loaded', { id: p.id }); } }

  fire(p) {
    const T = TOOLS[p.gun.id], foe = p.foe; p.gun.ammo--;
    const yaw = foe ? angleTo(p, foe) : p.yaw, c = Math.cos(yaw), s = Math.sin(yaw), wall = this.city.ray(p.x, p.z, c, s, T.range); let len = wall;
    const line = this.foes.filter((e) => { const dx = e.x - p.x, dz = e.z - p.z, t = dx * c + dz * s; return e.hp > 0 && t > 0 && t < wall + e.r && Math.abs(dx * s - dz * c) < e.r + (T.range < 10 ? 0.9 : 0.15); }).sort((a, b) => dist(a, p) - dist(b, p));
    for (const e of T.through ? line : line.slice(0, 1)) { this.hurt(e, T.dmg * (T.times || 1) * markDamage(p.gun.mk) * (p.bot ? 0.7 : 1), p, { kx: c * 2, kz: s * 2, sway: T.sway * (T.times || 1), gun: true }); if (!T.through) len = dist(e, p); }
    this.tell('fire', { id: p.id, who: p.who, tool: p.gun.id, x: p.x + c * 0.6, z: p.z + s * 0.6, yaw, len, hit: line.length > 0 });
  }

  gadget(p, id) {
    if (id === 'medkit' && p.hp >= p.maxHp) return;
    p.gadgets[id]--;
    if (id === 'medkit') p.hp = Math.min(p.maxHp, p.hp + 60);
    if (id === 'flare') for (const e of this.foes) if (dist(e, p) < 9 && !e.post) { e.stun = HERMITS[e.kind].boss ? 1.3 : 2.6; e.state = 'idle'; e.cd = 0.5; }
    if (id === 'flood') this.floods.push({ x: p.x, z: p.z, t: 14, r: 9 });
    this.tell('gadget', { id: p.id, gadget: id, x: p.x, z: p.z });
  }

  // ---- the signal weapon and the finishing move

  /** Enough of them beaten in one night, and the weapon comes down. */
  signalled(p, n) {
    p.signal += n; if (p.armed || p.state !== 'up' || p.signal < this.signalAt()) return;
    p.armed = true; p.meter = 40; p.act = { kind: 'signal', t: 0, end: 1.5 }; p.queue = null; p.safe = 1.9; p.brace = 100; p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.25);
    for (const e of this.foes) { const d = dist(e, p); if (d < 7) { e.stun = Math.max(e.stun, 1.6); e.vx = (e.x - p.x) / (d || 1) * 9; e.vz = (e.z - p.z) / (d || 1) * 9; } }
    this.tell('signal', { id: p.id, suit: p.suit, x: p.x, z: p.z });
  }
  finisher(p) {
    const foe = p.foe; if (!p.armed || p.meter < 100 || !foe || dist(foe, p) > 9 || foe.lift > 1 || p.act?.kind === 'finish') return;
    p.meter = 0; p.guard = 0; p.queue = null; p.safe = 1.9; p.yaw = angleTo(p, foe); p.act = { kind: 'finish', t: 0, end: 1.55, hit: 1, foe, from: { x: p.x, z: p.z } }; foe.stun = 1.25; foe.state = 'idle';
    this.tell('finisher', { id: p.id, suit: p.suit, x: p.x, z: p.z, yaw: p.yaw, foe: foe.id, tx: foe.x, tz: foe.z });
  }
  finishing(p, a) {
    const e = a.foe, d = dist(e, p);
    if (a.t > 0.72 && a.t < a.hit && d > e.r + 0.8) { const go = Math.min(26, (d - e.r - 0.8) / (a.hit - a.t + STEP)); p.vx = Math.cos(p.yaw) * go; p.vz = Math.sin(p.yaw) * go; }
    if (a.done || a.t < a.hit) return;
    a.done = true; const W = SIGNALS[p.suit];
    if (e.hp > 0) this.hurt(e, (HERMITS[e.kind].boss ? 330 : 700) * markDamage(p.hand.mk), p, { heavy: true, sway: 90, kx: Math.cos(p.yaw) * 8, kz: Math.sin(p.yaw) * 8, cuts: true });
    for (const o of this.foes) if (o !== e && dist(o, e) < 5) this.hurt(o, W.dmg * 3, p, { heavy: true, sway: 60, cuts: true });
    if (p.suit === 'go') { p.vx = Math.cos(p.yaw) * 22; p.vz = Math.sin(p.yaw) * 22; }
    this.tell('finished', { id: p.id, suit: p.suit, x: e.x, z: e.z, yaw: p.yaw });
  }

  // ---- being hit

  /** A blow from e, or something it threw. Says what became of it. */
  strike(p, dmg, e, { red = false, shot = false, x = e.x, z = e.z, sway = 38 } = {}) {
    if (p.state !== 'up') return 'miss';
    if (p.act?.kind === 'dodge' && p.safe > 0) {
      if (!p.act.slip) { p.act.slip = true; if (p.armed) this.fill(p, 8); if (p.suit === 'detour' && !shot && !HERMITS[e.kind].boss) this.halt(e, 0.95); this.tell('slip', { id: p.id, x: p.x, z: p.z }); }
      return 'slip';
    }
    if (p.safe > 0) return 'miss';
    if (!red && p.guard > 0 && Math.abs(angleDiff(p.yaw, Math.atan2(z - p.z, x - p.x))) < 1.4) {
      if (p.parry > 0) {
        p.safe = 0.14; p.again = 0; p.brace = Math.min(100, p.brace + 25); if (p.armed) this.fill(p, 12);
        this.tell('parry', { id: p.id, x: (p.x + x) / 2, z: (p.z + z) / 2 });
        if (!shot) { if (!this.tilt(e, sway) && !HERMITS[e.kind].boss) this.halt(e, 0.8); }
        return 'parry';
      }
      p.brace -= dmg * GUARD.cost * (p.suit === 'stop' ? 0.5 : 1) * (1 - (this.perks.brace || 0)); p.braceWait = 0.9; p.hp = Math.max(1, p.hp - dmg * GUARD.chip); p.vx -= Math.cos(p.yaw) * 4; p.vz -= Math.sin(p.yaw) * 4;
      if (p.brace <= 0) { p.brace = 55; p.act = { kind: 'broken', t: 0, end: 0.95 }; p.queue = null; this.tell('broken', { id: p.id, x: p.x, z: p.z }); } else this.tell('block', { id: p.id, x: p.x, z: p.z });
      return 'block';
    }
    return this.hurtPlayer(p, dmg, x, z, red ? 9 : 5) ? 'hit' : 'miss';
  }
  hurtPlayer(p, dmg, x, z, knock = 0) {
    if (p.state !== 'up' || p.safe > 0) return false;
    p.hp -= dmg; p.safe = 0.42; p.chain = 0; p.queue = null; p.act = { kind: 'hurt', t: 0, end: knock > 7 ? 0.6 : 0.34 };
    const d = Math.hypot(p.x - x, p.z - z) || 1; p.vx = (p.x - x) / d * knock; p.vz = (p.z - z) / d * knock;
    this.tell('ouch', { id: p.id, x: p.x, z: p.z, dmg, hard: knock > 7 });
    if (p.hp <= 0) {
      const help = this.players.some((o) => o !== p && o.state === 'up');
      p.hp = 0; p.guard = 0; p.act = null; p.foe = null; p.state = help ? 'down' : 'gone'; p.bleed = 18; p.lifted = 0; this.tell(p.state, { id: p.id, name: p.name, x: p.x, z: p.z });
    }
    return true;
  }
  down(p) { p.bleed -= STEP; p.lifted = Math.max(0, p.lifted - STEP * 0.4); if (p.bleed <= 0) { p.state = 'gone'; this.tell('gone', { id: p.id, name: p.name, x: p.x, z: p.z }); } }

  // ---- the Hermits

  wake(e) { if (e.awake || e.post) return; e.awake = true; e.cd = this.r.range(0.7, 1.3); this.tell('wake', { kind: e.kind, x: e.x, z: e.z }); }
  halt(e, dur) { e.state = 'flinch'; e.t = 0; e.dur = dur; e.move = null; e.vx *= 0.3; e.vz *= 0.3; }
  /** Takes balance from one of them; true when that was the last of it. */
  tilt(e, n) {
    if (e.state === 'stagger' || n <= 0) return false;
    if (this.floods.some((f) => dist(f, e) < f.r)) n *= 2;
    e.sway += n; e.swayWait = 1.7; if (e.sway < HERMITS[e.kind].steady) return false;
    e.sway = 0; e.state = 'stagger'; e.t = 0; e.dur = HERMITS[e.kind].boss ? 2.8 : 2.3; e.move = null; e.flinches = 0; this.tell('stagger', { x: e.x, z: e.z, foe: e.id }); return true;
  }
  /** o: { kx, kz, sway, heavy, gun, cuts }. Returns false, true, or 'clink' when it was blocked. */
  hurt(e, dmg, by, o = {}) {
    if (e.hp <= 0 || (e.state === 'leap' && e.lift > 1.5)) return false;
    const D = HERMITS[e.kind]; if (e.post) { e.post = false; e.state = 'idle'; } if (!e.awake) this.wake(e);
    if (by && (!by.foe || by.foe.hp <= 0) && !o.gun) by.foe = e;
    const open = e.state === 'stagger', front = by && Math.abs(angleDiff(e.yaw, angleTo(e, by))) < 1.2, shut = (D.wall && FREE.has(e.state) && e.state !== 'rest' && e.state !== 'flinch' && e.stun <= 0) || e.block > 0;
    if (shut && front && !o.heavy && !o.cuts) { e.hp -= dmg * 0.12; this.tilt(e, (o.sway || 0) * 0.6); this.tell('clink', { x: e.x, z: e.z, yaw: e.yaw }); if (e.hp <= 0) this.fall(e, by); return 'clink'; }
    if (open) dmg *= o.heavy ? 2.3 : 1.5;
    e.hp -= dmg; e.hurt = 0.13; const k = D.boss ? 0.25 : 1 / (0.5 + D.r); e.vx = (o.kx || 0) * k; e.vz = (o.kz || 0) * k;
    this.tell('hit', { x: e.x, z: e.z, yaw: Math.atan2(o.kz || 0, o.kx || 1), heavy: !!o.heavy, open, gun: !!o.gun, foe: e.id, big: D.r });
    if (e.hp <= 0) { this.fall(e, by); return true; }
    if (open) { if (o.heavy) { e.t = Math.max(e.t, e.dur - 0.7); } return true; }
    if (this.tilt(e, o.sway || 0)) return true;
    if (FREE.has(e.state) && !D.boss) { this.halt(e, o.heavy ? 0.5 : 0.26); if (++e.flinches >= 5) { e.flinches = 0; if (this.r() < 0.45) { e.block = 0.9; e.state = 'idle'; e.cd = 0.35; } else { e.state = 'hop'; e.t = 0; e.cd = 0.15; } } }
    else if (!D.boss && e.state === 'wind' && (o.heavy || o.gun)) { this.halt(e, 0.55); this.tell('foiled', { x: e.x, z: e.z }); }
    return true;
  }
  fall(e, by) {
    const D = HERMITS[e.kind], much = 1 + this.threat * 0.05; this.kills++;
    if (by) by.kills++;
    this.tell('shatter', { kind: e.kind, x: e.x, z: e.z, yaw: e.yaw, foe: e.id, by: by?.id });
    for (let i = 0; i < (D.boss ? 3 : 1); i++) this.drops.push({ id: this.ids++, kind: 'core', of: e.kind, worth: Math.round(D.worth / (D.boss ? 3 : 1) * (e.surge ? 0.5 : 1) * much), x: e.x + i * 0.9, z: e.z, t: 0 });
    if (D.boss || this.r() < 0.42) this.drops.push({ id: this.ids++, kind: 'heal', x: e.x + 0.8, z: e.z + 0.8, t: 0 });
    for (const p of this.players) { if (p.foe === e) p.foe = null; if (by) this.signalled(p, p === by ? 1 : 0.5); }
  }

  goal(e) {
    let best = null, near = Infinity;
    for (const p of this.players) if (p.state === 'up') { const d = dist(e, p) - (p.foe === e ? 12 : 0); if (d < near) { near = d; best = p; } }
    if (!best) return null; const d = dist(e, best); return { p: best, d, see: d < 45 && this.city.sees(e, best) };
  }
  /** One at a time. Once the lift is on its way, two: manners only go so far. */
  turnOf(e, p) {
    if (p.foe === e) return true; if (p.foe && this.lift.state === 'gone') return false;
    return !this.foes.some((o) => o !== e && o !== p.foe && o.hp > 0 && BUSY.has(o.state) && o.at === p);
  }
  head(e, dx, dz, speed, rate = 9) { const k = 1 - Math.exp(-9 * STEP); e.vx = lerp(e.vx, dx * speed, k); e.vz = lerp(e.vz, dz * speed, k); if (rate && (dx || dz)) e.yaw = turn(e.yaw, Math.atan2(dz, dx), rate * STEP); }
  walk(e, g, speed) {
    if (g.see) return this.head(e, (g.p.x - e.x) / (g.d || 1), (g.p.z - e.z) / (g.d || 1), speed);
    const w = this.toCrew && this.city.way(this.toCrew, e.x, e.z); if (w) this.head(e, w.x, w.z, speed);
  }
  face(e, p, rate = 8) { e.yaw = turn(e.yaw, angleTo(e, p), rate * STEP); }
  mark(x, z, r, dur, dmg, extra) { const m = { x, z, r, t: 0, dur, dmg, ...extra }; this.marks.push(m); return m; }

  think(e) {
    const D = HERMITS[e.kind]; e.hurt -= STEP; e.cd -= STEP; e.block = (e.block || 0) - STEP; e.swayWait -= STEP; if (e.swayWait <= 0) e.sway = Math.max(0, e.sway - 16 * STEP);
    if (e.stun > 0) { e.stun -= STEP; e.vx *= 0.9; e.vz *= 0.9; return this.move(e); }
    e.t += STEP; const g = this.goal(e);
    if (e.state === 'leap') { const u = clamp(e.t / e.dur, 0, 1); e.lift = 34 * (1 - u) ** 1.6; e.vx = e.vz = 0; if (u >= 1) { e.lift = 0; e.state = 'idle'; e.t = 0; e.cd = 1.1; this.tell('slam', { x: e.x, z: e.z, big: true }); } return; }
    if (e.state === 'stagger' || e.state === 'flinch') { e.vx *= 0.88; e.vz *= 0.88; if (e.t > e.dur) { e.state = 'idle'; e.t = 0; e.cd = Math.min(e.cd, e.dur > 1 ? 0.5 : 0.3); } return this.move(e); }
    if (e.state === 'hop') { if (g) this.face(e, g.p, 20); e.vx = -Math.cos(e.yaw) * 9; e.vz = -Math.sin(e.yaw) * 9; if (e.t > 0.26) { e.state = 'idle'; e.t = 0; } return this.move(e); }
    if (!g) { e.vx *= 0.9; e.vz *= 0.9; return this.move(e); }
    if (!e.awake) {
      if (e.post) { if (g.d < 5.5 && g.see) { e.post = false; e.awake = true; this.tell('ambush', { x: e.x, z: e.z }); e.at = g.p; this.begin(e, D.moves[0]); } return; }
      if (g.d < 11 && g.see) this.wake(e);
      else { if (e.t > 3.5) { e.t = this.r(); e.stroll = this.r() < 0.6 ? this.near(e.home, 5) : null; } const s = e.stroll, l = s ? dist(s, e) : 0; this.head(e, l > 0.6 ? (s.x - e.x) / l : 0, l > 0.6 ? (s.z - e.z) / l : 0, 1.3); this.move(e); }
      return;
    }
    if (e.state === 'wind' || e.state === 'strike') this.carryOut(e, D);
    else if (e.state === 'rest') { e.vx *= 0.86; e.vz *= 0.86; if (e.t > e.dur) { e.state = 'idle'; e.t = 0; const mad = D.boss && e.hp < e.maxHp * 0.5; e.cd = this.r.range(0.4, 1.15) * (1 - this.threat * 0.04) * (mad ? 0.55 : 1); } }
    else this.spar(e, D, g);
    this.move(e);
  }
  /** On its feet and free to choose. */
  spar(e, D, g) {
    const gap = g.d - e.r - g.p.r, mine = this.turnOf(e, g.p); e.at = g.p;
    if (!g.see || g.d > 15) return this.walk(e, g, D.speed * (g.d > 15 ? 1.15 : 1));
    this.face(e, g.p, D.wall ? 3.2 : 8); e.sideIn -= STEP; if (e.sideIn <= 0) { e.sideIn = this.r.range(0.8, 2.2); if (this.r() < 0.5) e.side *= -1; }
    if (mine && e.cd <= 0) {
      const mad = e.hp < e.maxHp * 0.55, can = D.moves.filter((m) => gap >= (m.near || 0) && gap <= (m.far || m.reach + m.step - 0.15) && (!m.late || mad) && (m !== e.last || D.moves.length < 3));
      if (can.length) { e.last = this.r.pick(can); return this.begin(e, e.last); }
    }
    const keep = mine ? (e.cd <= 0 ? 0.5 : D.keep) : 6.5, pull = clamp((gap - keep) / 1.2, -0.8, 1), ux = Math.cos(e.yaw), uz = Math.sin(e.yaw), about = (mine ? 0.42 : 0.3) * e.side * (Math.abs(pull) < 0.6 ? 1 : 0.4);
    this.head(e, ux * pull - uz * about, uz * pull + ux * about, D.speed * (pull > 0.6 ? 1 : 0.7), 0);
  }
  begin(e, m) { e.state = 'wind'; e.t = 0; e.move = m; e.n = 0; this.tell('tell', { foe: e.id, red: !!m.red, x: e.x, z: e.z, shoot: !!m.shoot, wind: m.wind, r: e.r }); }
  carryOut(e, D) {
    const m = e.move, p = e.at, lunge = 0.22;
    if (e.state === 'wind') {
      const left = m.wind - e.t; if (p && left > 0.14) this.face(e, p, m.step > 6 ? 5 : 7.5);
      if (left < lunge && m.step && m.step < 5) { const gap = p ? dist(e, p) - e.r - p.r - 0.35 : 9, go = Math.max(0, Math.min(m.step / lunge, gap / Math.max(STEP, left))); e.vx = Math.cos(e.yaw) * go; e.vz = Math.sin(e.yaw) * go; } else { e.vx *= 0.8; e.vz *= 0.8; }
      if (left > 0) return; e.state = 'strike'; e.t = 0; if (m.step >= 5 && !m.hits) { e.far = m.step; e.hitSet = new Set(); this.tell('rush', { x: e.x, z: e.z }); }
    }
    if (m.step >= 5 && !m.hits) { // a charge down the street
      const v = 17; e.vx = Math.cos(e.yaw) * v; e.vz = Math.sin(e.yaw) * v; e.far -= v * STEP;
      for (const q of this.players) if (!e.hitSet.has(q.id) && dist(q, e) < e.r + q.r + 0.45) { e.hitSet.add(q.id); this.strike(q, this.power(e, D, m), e, { red: m.red }); }
      if (e.far <= 0 || this.city.at(this.city.free, e.x + Math.cos(e.yaw) * e.r, e.z + Math.sin(e.yaw) * e.r) < 0.35) { if (e.far > 0) this.tell('slam', { x: e.x, z: e.z }); this.rest(e, m.rest + (e.far > 0 ? 0.5 : 0)); }
      return;
    }
    const hits = m.hits || [0], next = hits[e.n];
    if (e.n < hits.length) {
      if (p && e.n > 0) this.face(e, p, 6); const wait = next - e.t;
      if (e.n > 0 && wait < 0.18 && m.step) { const gap = p ? dist(e, p) - e.r - p.r - 0.35 : 9, go = clamp(gap / 0.18, 0, m.step * 0.7 / 0.18); e.vx = Math.cos(e.yaw) * go; e.vz = Math.sin(e.yaw) * go; } else { e.vx *= 0.75; e.vz *= 0.75; }
      if (wait <= 0) { e.n++; this.land(e, D, m); }
    } else { e.vx *= 0.8; e.vz *= 0.8; if (e.t > hits.at(-1) + 0.2) this.rest(e, m.rest); }
  }
  rest(e, dur) { e.state = 'rest'; e.t = 0; e.dur = dur; e.flinches = 0; e.vx *= 0.3; e.vz *= 0.3; }
  power(e, D, m) { return D.dmg * (m.dmg || 1) * (1 + this.threat * 0.05) * (e.surge ? 0.8 : 1); }
  land(e, D, m) {
    const dmg = this.power(e, D, m), p = e.at;
    if (m.shoot && p) for (let i = 0; i < m.shoot; i++) { const a = angleTo(e, p) + (i - (m.shoot - 1) / 2) * 0.24; this.shots.push({ id: this.ids++, x: e.x + Math.cos(a) * e.r, z: e.z + Math.sin(a) * e.r, vx: Math.cos(a) * m.speed, vz: Math.sin(a) * m.speed, r: 0.36, dmg, left: 2.4, by: e }); }
    if (m.drop && p) for (let i = 0; i < m.drop; i++) this.mark(p.x + p.vx * i * 0.4, p.z + p.vz * i * 0.4, 2.3, 0.75 + i * 0.4, dmg, { stab: true });
    if (m.ring) { this.rings.push({ x: e.x, z: e.z, r: 1, most: m.ring, dmg, hit: new Set(), by: e }); this.tell('slam', { x: e.x, z: e.z }); }
    if (m.reach) for (const q of this.players) { const d = dist(e, q) - e.r - q.r; if (d < m.reach && (d < 0.2 || Math.abs(angleDiff(e.yaw, angleTo(e, q))) < m.arc)) this.strike(q, dmg, e, { red: m.red, sway: (m.hits ? 24 : 38) }); }
    this.tell('sweep', { foe: e.id, x: e.x, z: e.z, yaw: e.yaw, reach: m.reach ? m.reach + e.r : 0, arc: m.arc || 0, red: !!m.red, shoot: !!m.shoot, pose: m.pose, n: e.n });
  }
  move(e) { e.x += e.vx * STEP; e.z += e.vz * STEP; e.step += Math.hypot(e.vx, e.vz) * STEP; this.city.push(e, Math.min(e.r, 1.1)); }

  /** Bodies do not go through each other. */
  apart() {
    const F = this.foes;
    for (let i = 0; i < F.length; i++) {
      const a = F[i]; if (!a.awake || a.lift > 1) continue;
      for (let j = i + 1; j < F.length; j++) { const b = F[j], dx = b.x - a.x, dz = b.z - a.z, m = a.r + b.r + 0.5, q = dx * dx + dz * dz; if (q >= m * m || q < 1e-6) continue; const d = Math.sqrt(q), k = (m - d) * 0.2 / d; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; }
      for (const p of this.players) { if (p.state !== 'up' || p.act?.kind === 'dodge' || p.act?.kind === 'finish') continue; const dx = p.x - a.x, dz = p.z - a.z, d = Math.hypot(dx, dz) || 0.01, m = a.r + p.r; if (d < m) { p.x += dx / d * (m - d); p.z += dz / d * (m - d); this.city.push(p, p.r); } }
    }
  }

  // ---- things in the air and on the ground

  fly() {
    this.shots = this.shots.filter((s) => {
      s.x += s.vx * STEP; s.z += s.vz * STEP; s.left -= STEP;
      if (this.city.at(this.city.wall, s.x, s.z) < 0.1) { this.tell('spark', { x: s.x, z: s.z }); return false; }
      if (s.back) { for (const e of this.foes) if (dist(e, s) < e.r + s.r + 0.2) { this.hurt(e, 46, s.back, { sway: 48, heavy: true, kx: s.vx * 0.2, kz: s.vz * 0.2 }); return false; } return s.left > 0; }
      for (const p of this.players) if (p.state === 'up' && dist(p, s) < p.r + s.r + 0.1) {
        const got = this.strike(p, s.dmg, s.by, { shot: true, x: s.x - s.vx * 0.1, z: s.z - s.vz * 0.1 });
        if (got === 'parry') { const v = 24, a = s.by.hp > 0 ? angleTo(p, s.by) : p.yaw; s.back = p; s.vx = Math.cos(a) * v; s.vz = Math.sin(a) * v; s.left = 2; return true; } // return to sender
        if (got === 'hit' || got === 'block') return false;
      }
      return s.left > 0;
    });
    this.discs = this.discs.filter((d) => {
      d.t += STEP; const v = 26, home = Math.atan2(d.by.z - d.z, d.by.x - d.x), a = d.back ? home : d.yaw; d.x += Math.cos(a) * v * STEP; d.z += Math.sin(a) * v * STEP;
      for (const e of this.foes) if (!d.hit.has(e.id) && dist(e, d) < e.r + 1) { d.hit.add(e.id); if (this.hurt(e, d.dmg, d.by, { sway: d.sway, heavy: true, kx: Math.cos(a) * 3, kz: Math.sin(a) * 3 })) this.landed(d.by, 6); }
      if (!d.back && (d.t * v > d.far || this.city.at(this.city.wall, d.x, d.z) < 0.4)) { d.back = true; d.hit.clear(); }
      return d.t < 3 && !(d.back && dist(d, d.by) < 1.1);
    });
  }
  areas() {
    this.marks = this.marks.filter((m) => { m.t += STEP; if (m.t < m.dur) return true; for (const p of this.players) if (dist(p, m) < m.r + p.r * 0.5) this.strike(p, m.dmg, m, { red: true, shot: true }); this.tell('strike', { x: m.x, z: m.z, r: m.r, stab: m.stab }); return false; });
    this.rings = this.rings.filter((w) => {
      w.r += 11 * STEP;
      for (const p of this.players) if (!w.hit.has(p.id) && Math.abs(dist(p, w) - w.r) < 0.6) { const got = this.strike(p, w.dmg, w.by, { red: true, shot: true, x: w.x, z: w.z }); if (got !== 'miss') w.hit.add(p.id); }
      return w.r < w.most;
    });
    for (const f of this.floods) f.t -= STEP; this.floods = this.floods.filter((f) => f.t > 0);
  }

  collect() {
    this.drops = this.drops.filter((d) => {
      d.t += STEP;
      for (const p of this.players) {
        if (p.state !== 'up') continue;
        const q = dist(p, d), core = d.kind === 'core', you = this.players[0], to = core && you.state === 'up' ? you : p; // the crew hands cores to you
        if (!core && p.hp >= p.maxHp) continue;
        if (core && to.bag.length >= to.room && Math.min(...to.bag.map((b) => b.worth)) >= d.worth) continue;
        if (q < 3.2 && d.t > 0.5) { const k = Math.min(1, 8 * STEP * (4 - q) / 2); d.x = lerp(d.x, p.x, k); d.z = lerp(d.z, p.z, k); }
        if (q > 0.9 || d.t < 0.5) continue;
        if (core) { if (to.bag.length >= to.room) to.bag.splice(to.bag.indexOf(to.bag.reduce((a, b) => (b.worth < a.worth ? b : a))), 1); to.bag.push({ of: d.of, worth: d.worth }); } else p.hp = Math.min(p.maxHp, p.hp + 24);
        this.tell('pick', { id: p.id, kind: d.kind, worth: d.worth, x: d.x, z: d.z }); return false;
      }
      return d.t < 150;
    });
    for (const c of this.caches) if (!c.open) for (const p of this.players) if (p.state === 'up' && dist(c, p) < 1.9) {
      c.open = true; for (const o of this.players) o.gun.ammo = this.mag(o);
      this.drops.push({ id: this.ids++, kind: 'heal', x: c.x + 1, z: c.z, t: 0 }, { id: this.ids++, kind: 'core', of: 'cache', worth: Math.round(this.r.range(22, 45) * (1 + this.threat * 0.07)), x: c.x - 1, z: c.z, t: 0 });
      this.tell('cache', { x: c.x, z: c.z }); break;
    }
  }
}
