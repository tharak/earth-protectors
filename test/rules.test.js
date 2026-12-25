import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { AREAS } from '../src/areas.js';
import * as War from '../src/campaign.js';
import { City } from '../src/city.js';
import { HUNT, PALE, SUITS, TOOLS } from '../src/data.js';
import { Hunt, STEP } from '../src/hunt.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url))), world = read('maps/world.json'), cities = {};
const city = (id) => (cities[id] ||= new City(read(`maps/${id}.json`)));
const start = (o = {}, you = {}) => new Hunt(city(o.id || 'tokyo'), { seed: 3, threat: 2, boss: 'bellwether', crew: [{ name: 'You', suit: 'caution', tools: [{ id: 'rivet', mk: 1 }], gadgets: { medkit: 1 }, ...you }, ...(o.mates || [])], ...o });
const run = (h, sec, input = {}) => { const q = { mx: 0, mz: 0, ax: 1, az: 0, reach: 8, ...input }; for (let n = Math.round(sec / STEP); n > 0 && !h.result; n--) h.step([q]); };
const calm = (h) => { for (const e of h.pale) e.stun = 1e9; return h; };
const clear = (h) => { for (const e of h.pale) h.hurt(e, 1e9, h.players[0]); h.pale = []; h.shots = []; h.marks = []; };
const saved = () => { const h = calm(start()); clear(h); run(h, 0.05); clear(h); run(h, 0.05); return h; };

test('the districts are the same, in the same order, everywhere', () => {
  assert.deepEqual(read('tools/areas.json').map((a) => a.id), AREAS.map((a) => a.id));
  assert.equal(world.home.length, AREAS.length);
  for (let i = 0; i < AREAS.length; i++) { assert.ok(world.near[i].length >= 3); assert.ok(world.cells.some((v, k) => k % 3 === 2 && v === i)); assert.ok(PALE[AREAS[i].boss].boss); }
});

test('every district has streets to run in, lamps, and room for everyone', () => {
  for (const a of AREAS) {
    const c = city(a.id), h = new Hunt(c, { seed: 9, threat: 10, boss: a.boss, crew: [{ name: 'You', suit: 'go', tools: [{ id: 'rivet', mk: 1 }], gadgets: {} }] });
    assert.ok(c.open.length > 12000, a.id); assert.ok(c.lamps.length > 40, a.id);
    const to = c.field([h.start]);
    for (const e of h.pale) assert.ok(c.steps(to, e.x, e.z) < 900, `${a.id}: ${e.kind} cannot be reached`);
  }
});

test('nobody walks and nothing flies through a wall', () => {
  const h = calm(start()), p = h.players[0];
  for (let a = 0; a < 12; a++) { run(h, 3, { mx: Math.cos(a), mz: Math.sin(a), ax: Math.cos(a), az: Math.sin(a), fire: true, dash: true }); assert.ok(h.city.at(h.city.free, p.x, p.z) > p.r - 0.25); }
  for (const b of h.bolts) assert.ok(h.city.at(h.city.wall, b.x, b.z) > -0.3);
});

test('the same seed plays the same hunt', () => {
  const once = () => { const h = start(); run(h, 12, { mx: 1, mz: 0.3, fire: true }); return JSON.stringify([h.players[0].x, h.players[0].hp, h.pale.map((e) => [e.kind, e.x, e.hp])]); };
  assert.equal(once(), once());
});

test('the boss comes when most are gone, and the district is saved when it falls', () => {
  const h = calm(start()); assert.equal(h.hold(), 1);
  clear(h); run(h, 0.05); const boss = h.pale.find((e) => PALE[e.kind].boss); assert.ok(boss); assert.ok(!h.saved); assert.ok(h.hold() > 0 && h.hold() < 0.35);
  h.pale = h.pale.filter((e) => e !== boss); run(h, 0.05); assert.ok(h.saved); assert.equal(h.hold(), 0); assert.equal(h.lift.state, 'coming'); assert.ok(h.clock >= HUNT.afterSave);
});

test('the lift takes you home once you have stood in it', () => {
  const h = saved(), p = h.players[0]; run(h, h.lift.t + 0.1); assert.equal(h.lift.state, 'here');
  p.hp = p.maxHp = 1e6; for (let i = 0; i < 400 && !h.result; i++) { p.x = h.lift.x; p.z = h.lift.z; run(h, STEP); }
  assert.equal(h.result, 'out'); assert.ok(h.aboard.includes(p));
});

test('missing the lift loses the kit but not the district', () => {
  const h = saved(); h.players[0].hp = 1e9; run(h, h.clock + 1); assert.equal(h.result, 'lost'); assert.ok(h.saved);
});

test('leaving early keeps the kit and gives up the district', () => {
  const h = calm(start()), p = h.players[0]; run(h, 0.05, { lift: true }); assert.equal(h.lift.state, 'coming'); p.hp = p.maxHp = 1e6;
  for (let i = 0; i < 60 * 25 && !h.result; i++) { p.x = h.lift.x; p.z = h.lift.z; run(h, STEP); }
  assert.equal(h.result, 'out'); assert.ok(!h.saved);
});

test('a friend can lift you up; alone there is nobody to', () => {
  const mate = { name: 'Noor', suit: 'go', tools: [{ id: 'rivet', mk: 1 }], gadgets: {}, bot: true }, h = calm(start({ mates: [mate] })), [you, noor] = h.players;
  you.safe = 0; h.hurtPlayer(you, 1e4, 0, 0); assert.equal(you.state, 'down'); for (let i = 0; i < 200; i++) { noor.x = you.x + 1; noor.z = you.z; run(h, STEP); } assert.equal(you.state, 'up');
  const alone = calm(start()); alone.players[0].safe = 0; alone.hurtPlayer(alone.players[0], 1e4, 0, 0); run(alone, 0.1); assert.equal(alone.result, 'lost');
});

test('every tool and every finisher can hurt', () => {
  const target = (h, d) => { h.pale = []; const p = h.players[0], e = h.add('skitter', { x: p.x + d, z: p.z }, true); e.hp = e.maxHp = 5000; e.stun = 1e9; return e; };
  for (const id of Object.keys(TOOLS)) { const h = start({}, { tools: [{ id, mk: 1 }] }), e = target(h, 3.5); run(h, 2.5, { fire: true, reach: 3.5 }); assert.ok(e.hp < 5000, id); }
  for (const suit of Object.keys(SUITS)) { const h = start({}, { suit }), e = target(h, 4); h.players[0].meter = 100; run(h, STEP, { finisher: true, reach: 4 }); run(h, 3.5, { reach: 4 }); assert.ok(e.hp < 4920, suit); assert.ok(h.players[0].meter < 100); }
});

test('a bulwark has to be taken from behind', () => {
  const h = start(), e = h.add('bulwark', { x: 0, z: 0 }, true); e.awake = true; e.yaw = 0; const hp = e.hp;
  h.hurt(e, 50, null, 0, 0, 0); const front = hp - e.hp; h.hurt(e, 50, null, 0, 0, Math.PI); assert.ok(hp - front - e.hp > front * 5);
});

test('a full bag keeps the better cores', () => {
  const h = calm(start({}, { bag: 2 })), p = h.players[0]; h.pale.forEach((e) => (e.x = 140)); for (const worth of [5, 9, 40, 3]) { h.drops = [{ id: worth, kind: 'core', of: 'skitter', worth, x: p.x, z: p.z, t: 1 }]; run(h, 0.1); }
  assert.deepEqual(p.bag.map((b) => b.worth).sort((a, b) => a - b), [9, 40]);
});

// ---- the war

const night = (w, i, o) => { const you = { bag: [{ worth: 100 }], gadgets: { medkit: 1 } }; return War.settleNight(w, world, i, { players: [you], aboard: o.out ? [you] : [], result: o.out ? 'out' : 'lost', saved: o.saved, kills: 10, time: 200, why: '' }); };
const claimed = (w) => w.areas.map((a, i) => i).filter((i) => w.areas[i].state === 'claimed').sort((a, b) => w.areas[a].fuse - w.areas[b].fuse);

test('a night decides one district, and time runs for the others', () => {
  const w = War.newWar(world, 5), [a] = claimed(w); assert.equal(claimed(w).length, 3); night(w, a, { saved: true, out: true }); assert.equal(w.areas[a].state, 'saved'); assert.equal(w.night, 2);
  const [b] = claimed(w); night(w, b, { saved: false, out: true }); assert.equal(w.areas[b].state, 'pale');
  const [old] = claimed(w), fuse = w.areas[old].fuse; for (let i = 0; i < fuse; i++) night(w, claimed(w).at(-1), { saved: true, out: true }); assert.equal(w.areas[old].state, 'pale');
});

test('not coming home costs what you carried; insurance brings one back', () => {
  for (const cover of [0, 1]) { const w = War.newWar(world, 5); w.pay = 1e4; w.depot.cover = cover; War.buyTool(w, 'stapler'); War.buyTool(w, 'transit'); War.buyTool(w, 'salter'); const before = w.pay; night(w, claimed(w)[0], { saved: true, out: false }); assert.deepEqual(w.tools.map((t) => t.id).sort(), cover ? ['salter', 'transit'] : ['salter']); assert.ok(w.pay > before); assert.equal(w.gadgets.medkit, 0); assert.equal(War.party(w)[0].tools.at(-1).id, 'rivet'); }
});

test('the depot only sells what you can pay for', () => {
  const w = War.newWar(world, 5); w.pay = 0; assert.ok(!War.buyTool(w, 'stapler') && !War.buySuit(w, 'go') && !War.buyGadget(w, 'flood') && !War.buyDepot(w, 'clinic') && !War.hire(w, w.looking[0].id));
  w.pay = 5000; assert.ok(War.buyTool(w, 'stapler') && War.markUp(w, w.tools[0].uid) && War.buySuit(w, 'go') && War.buyDepot(w, 'clinic') && War.hire(w, w.looking[0].id)); assert.equal(War.party(w).length, 2); assert.equal(War.party(w)[0].tools[0].mk, 2);
});

test('the war is lost when half the world is pale, and won when every one is decided', () => {
  const bad = War.newWar(world, 8); for (let i = 0; i < 40 && !bad.over; i++) night(bad, claimed(bad)[0], { saved: false, out: false }); assert.equal(bad.over, 'lost'); assert.ok(War.count(bad, 'pale') >= War.LOST_AT);
  const good = War.newWar(world, 8); for (let i = 0; i < 40 && !good.over; i++) night(good, claimed(good)[0], { saved: true, out: true }); assert.equal(good.over, 'won'); assert.ok(War.count(good, 'pale') > 0 && War.count(good, 'pale') < War.LOST_AT);
});

test('a saved game goes on where it was', () => {
  const w = War.newWar(world, 5), back = JSON.parse(JSON.stringify(w)); const [i] = claimed(w); night(w, i, { saved: true, out: true }); night(back, i, { saved: true, out: true }); assert.deepEqual(back, w);
});
