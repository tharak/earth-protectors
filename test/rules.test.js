import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { AREAS } from '../src/areas.js';
import * as War from '../src/campaign.js';
import { GIFTS, giftOf, gifts, isHeld } from '../src/gifts.js';
import { City } from '../src/city.js';
import { HERMITS, HUNT, SIGNAL_AT, SUITS, TOOLS } from '../src/data.js';
import { Hunt, NO_INPUT, STEP } from '../src/hunt.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url))), world = read('maps/world.json'), cities = {};
const city = (id) => (cities[id] ||= new City(read(`maps/${id}.json`)));
const YOU = { name: 'You', suit: 'caution', hand: { id: 'gloves' }, gun: { id: 'rivet' }, gadgets: { medkit: 1 } };
const start = (o = {}, you = {}) => new Hunt(city(o.id || 'tokyo'), { seed: 3, threat: 2, boss: 'tram', ...o, crew: [{ ...YOU, ...you }, ...(o.mates || [])] });
const run = (h, sec, input = {}) => { for (let n = Math.max(1, Math.round(sec / STEP)); n > 0 && !h.result; n--) h.step([{ ...NO_INPUT, ...input }]); };
const until = (h, stop, input = {}, most = 20) => { for (let n = most / STEP; n > 0 && !h.result && !stop(); n--) h.step([{ ...NO_INPUT, ...input }]); return stop(); };
/** An empty street with you and one of them, face to face. */
const duel = (kind = 'cone', you = {}, gap = 1.6, o = {}) => { const h = start(o, you), p = h.players[0]; h.foes = []; h.caches = []; h.bossDone = true; const e = h.add(kind, { x: p.x + gap + HERMITS[kind].r, z: p.z }, true); e.yaw = Math.PI; e.awake = true; e.cd = 1e9; p.yaw = 0; p.foe = e; return [h, p, e]; };
const attack = (h, e, move) => { e.stun = 0; e.at = h.players[0]; h.begin(e, move); };
const plain = { pose: 'thrust', wind: 0.5, reach: 3, arc: 1, step: 0, rest: 0.6 };
const calm = (h) => { for (const e of h.foes) e.stun = 1e9; return h; };
const clear = (h) => { h.foes = []; h.shots = []; h.marks = []; };
const saved = () => { const h = calm(start()); clear(h); run(h, 0.05); clear(h); run(h, 0.05); return h; };

test('the districts are the same, in the same order, everywhere', () => {
  assert.deepEqual(read('tools/areas.json').map((a) => a.id), AREAS.map((a) => a.id));
  assert.equal(world.home.length, AREAS.length);
  for (let i = 0; i < AREAS.length; i++) { assert.ok(world.near[i].length >= 3); assert.ok(world.cells.some((v, k) => k % 3 === 2 && v === i)); assert.ok(HERMITS[AREAS[i].boss].boss); }
});

test('every district has streets to run in, lamps, and room for everyone', () => {
  for (const a of AREAS) {
    const c = city(a.id), h = new Hunt(c, { seed: 9, threat: 10, boss: a.boss, crew: [{ ...YOU, suit: 'go' }] });
    assert.ok(c.open.length > 12000, a.id); assert.ok(c.lamps.length > 40, a.id);
    const to = c.field([h.start]);
    for (const e of h.foes) assert.ok(c.steps(to, e.x, e.z) < 900, `${a.id}: ${e.kind} cannot be reached`);
  }
});

test('nobody walks through a wall', () => {
  const h = calm(start()), p = h.players[0];
  for (let a = 0; a < 12; a++) { run(h, 3, { mx: Math.cos(a), mz: Math.sin(a), dodge: a % 2 > 0 }); assert.ok(h.city.at(h.city.free, p.x, p.z) > p.r - 0.25); }
});

test('the same seed plays the same hunt', () => {
  const once = () => { const h = start(); run(h, 12, { mx: 1, mz: 0.3, light: true }); return JSON.stringify([h.players[0].x, h.players[0].hp, h.foes.map((e) => [e.kind, e.x, e.hp])]); };
  assert.equal(once(), once());
});

test('they come one at a time, and two at a time once the lift is called', () => {
  for (const called of [false, true]) {
    const [h, p, first] = duel('cone'); for (let i = 0; i < 4; i++) h.wake(h.add('cone', { x: p.x + 3, z: p.z - 3 + i * 2 }, true)); first.cd = 0; p.hp = p.maxHp = 1e6; if (called) { h.callLift(p); h.lift.t = 1e9; h.surgeIn = 1e9; }
    let most = 0; for (let n = 0; n < 60 * 25; n++) { p.hp = 1e6; run(h, STEP); const busy = h.foes.filter((e) => e.state === 'wind' || e.state === 'strike'); most = Math.max(most, busy.length); if (!called) assert.ok(busy.every((e) => e === p.foe || busy.length < 2)); }
    assert.equal(most, called ? 2 : 1);
  }
});

test('every hand tool, signal weapon and gun can hurt', () => {
  for (const [id, T] of Object.entries(TOOLS)) { const [h, , e] = duel('cone', { [T.kind]: { id } }); e.hp = 5000; run(h, STEP, T.kind === 'hand' ? { light: true } : { shoot: true }); run(h, 0.6); assert.ok(e.hp < 5000, id); }
  for (const suit of Object.keys(SUITS)) for (const k of ['light', 'heavy']) { const [h, p, e] = duel('cone', { suit }); p.armed = true; e.hp = 5000; run(h, STEP, { [k]: true }); run(h, 1.2); assert.ok(e.hp < 5000, `${suit} ${k}`); }
});

test('a blow can be taken, blocked, parried or dodged', () => {
  const how = (input, at, move = plain) => { const [h, p, e] = duel('cone'); attack(h, e, move); run(h, at); let first = true; const seen = []; for (let n = 0; n < 60 && !h.result; n++) { h.step([{ ...NO_INPUT, ...input, dodge: input.dodge && first }]); first = false; seen.push(...h.events.map((q) => q.type)); h.events.length = 0; } return { p, e, seen, lost: p.maxHp - p.hp }; };
  const hit = how({}, 0.1), block = how({ guard: true }, 0.1), parry = how({ guard: true }, 0.42), dodge = how({ dodge: true }, 0.38);
  assert.ok(hit.lost > 5 && hit.seen.includes('ouch')); assert.ok(block.lost > 0 && block.lost < hit.lost * 0.3 && block.seen.includes('block'));
  assert.ok(parry.lost === 0 && parry.seen.includes('parry') && parry.e.sway > 0); assert.ok(dodge.lost === 0 && dodge.seen.includes('slip'));
  const red = { ...plain, red: true }; assert.ok(how({ guard: true }, 0.42, red).lost > 5); assert.equal(how({ dodge: true }, 0.38, red).lost, 0);
});

test('a shot that is parried goes back to whoever sent it', () => {
  const [h, p, e] = duel('hydrant', {}, 6); attack(h, e, { pose: 'shoot', wind: 0.1, shoot: 1, speed: 15, rest: 0.5 }); until(h, () => h.shots.length); const hp = e.hp;
  until(h, () => Math.hypot(h.shots[0].x - p.x, h.shots[0].z - p.z) < 1.8); run(h, 1, { guard: true }); assert.equal(p.hp, p.maxHp); assert.ok(e.hp < hp);
});

test('a shutter has to be opened with a heavy strike', () => {
  const [h, , e] = duel('shutter'); const hp = e.hp; run(h, STEP, { light: true }); run(h, 0.4); const light = hp - e.hp; run(h, 0.5); const was = e.hp; run(h, STEP, { heavy: true }); run(h, 0.9); assert.ok(was - e.hp > light * 8);
});

test('losing its balance leaves one of them wide open', () => {
  const [h, p, e] = duel('lamp'); e.hp = 5000; h.hurt(e, 10, p); const plainHit = 5000 - e.hp; assert.ok(h.tilt(e, 1e3)); assert.equal(e.state, 'stagger'); const was = e.hp; h.hurt(e, 10, p, { heavy: true }); assert.ok(was - e.hp > plainHit * 2);
});

test('beating enough of them in one night brings down the signal weapon, and with it the finishing move', () => {
  const [h, p] = duel('cone'); h.foes = []; const reach = h.weapon(p).reach;
  for (let i = 0; i < SIGNAL_AT; i++) { assert.ok(!p.armed); const e = h.add('cone', { x: p.x + 1.5, z: p.z }, false); p.meter = 100; h.finisher(p); assert.notEqual(p.act?.kind, 'finish'); h.hurt(e, 1e4, p); }
  assert.ok(p.armed); assert.equal(p.act.kind, 'signal'); assert.ok(h.weapon(p).reach > reach); h.foes = []; h.add('skip', { x: 1e3, z: 1e3 }, true); run(h, 1.6); assert.equal(p.act, null);
  const e = h.add('cone', { x: p.x + 3, z: p.z }, false); e.stun = 5; p.foe = e; p.meter = 100; run(h, STEP, { finisher: true }); run(h, 1.6); assert.ok(e.hp <= 0); assert.ok(p.meter < 100);
  const near = start({ perks: { line: 1 } }); assert.equal(near.signalAt(), SIGNAL_AT - 1);
});

test('a kill by your crew counts for half', () => { const h = start({ mates: [{ ...YOU, name: 'Noor', bot: true }] }); h.hurt(h.foes[0], 1e5, h.players[1]); assert.equal(h.players[0].signal, 0.5); assert.equal(h.players[1].signal, 1); });

test('strikes that land load the gun', () => { const [h, p, e] = duel('skip'); e.hp = 1e5; p.gun.ammo = 0; run(h, STEP, { shoot: true }); assert.equal(e.hp, 1e5); run(h, 4, { light: true }); assert.ok(p.gun.ammo > 0); });

test('the boss comes last, and the district is saved when it falls', () => {
  const h = calm(start()); assert.equal(h.hold(), 1); clear(h); run(h, 0.05); const boss = h.foes.find((e) => HERMITS[e.kind].boss); assert.ok(boss); assert.ok(!h.saved); assert.ok(h.hold() > 0 && h.hold() < 0.35);
  h.foes = []; run(h, 0.05); assert.ok(h.saved); assert.equal(h.hold(), 0); assert.equal(h.lift.state, 'coming'); assert.ok(h.clock >= HUNT.afterSave);
});

test('the lift takes you home once you have stood in it', () => {
  const h = saved(), p = h.players[0]; run(h, h.lift.t + 0.1); assert.equal(h.lift.state, 'here');
  p.hp = p.maxHp = 1e6; for (let i = 0; i < 400 && !h.result; i++) { p.x = h.lift.x; p.z = h.lift.z; run(h, STEP); }
  assert.equal(h.result, 'out'); assert.ok(h.aboard.includes(p));
});

test('missing the lift loses the kit but not the district', () => { const h = saved(); h.players[0].hp = 1e9; run(h, h.clock + 1); assert.equal(h.result, 'lost'); assert.ok(h.saved); });

test('leaving early keeps the kit and gives up the district', () => {
  const h = calm(start()), p = h.players[0]; run(h, 0.05, { lift: true }); assert.equal(h.lift.state, 'coming'); p.hp = p.maxHp = 1e6;
  for (let i = 0; i < 60 * 25 && !h.result; i++) { p.x = h.lift.x; p.z = h.lift.z; run(h, STEP); }
  assert.equal(h.result, 'out'); assert.ok(!h.saved);
});

test('a friend can lift you up; alone there is nobody to', () => {
  const h = calm(start({ mates: [{ ...YOU, name: 'Noor', bot: true }] })), [you, noor] = h.players;
  you.safe = 0; h.hurtPlayer(you, 1e4, 0, 0); assert.equal(you.state, 'down'); for (let i = 0; i < 200; i++) { noor.x = you.x + 1; noor.z = you.z; run(h, STEP); } assert.equal(you.state, 'up');
  const alone = calm(start()); alone.players[0].safe = 0; alone.hurtPlayer(alone.players[0], 1e4, 0, 0); run(alone, 0.1); assert.equal(alone.result, 'lost');
});

test('a full bag keeps the better cores', () => {
  const h = calm(start({}, { bag: 2 })), p = h.players[0]; h.foes.forEach((e) => (e.x = 140)); h.caches = []; for (const worth of [5, 9, 40, 3]) { h.drops = [{ id: worth, kind: 'core', of: 'cone', worth, x: p.x, z: p.z, t: 1 }]; run(h, 0.1); }
  assert.deepEqual(p.bag.map((b) => b.worth).sort((a, b) => a - b), [9, 40]);
});

// ---- the war

const night = (w, i, o) => { const you = { bag: [{ worth: 100 }], gadgets: { medkit: 1 } }; return War.settleNight(w, world, i, { players: [you], aboard: o.out ? [you] : [], result: o.out ? 'out' : 'lost', saved: o.saved, kills: 10, time: 200, why: '' }); };
const claimed = (w) => w.areas.map((a, i) => i).filter((i) => w.areas[i].state === 'claimed').sort((a, b) => w.areas[a].fuse - w.areas[b].fuse);

test('a night decides one district, and time runs for the others', () => {
  const w = War.newWar(world, 5), [a] = claimed(w); assert.equal(claimed(w).length, 3); night(w, a, { saved: true, out: true }); assert.equal(w.areas[a].state, 'saved'); assert.equal(w.night, 2);
  const [b] = claimed(w); night(w, b, { saved: false, out: true }); assert.equal(w.areas[b].state, 'lost');
  const [old] = claimed(w), fuse = w.areas[old].fuse; for (let i = 0; i < fuse; i++) night(w, claimed(w).at(-1), { saved: true, out: true }); assert.equal(w.areas[old].state, 'lost');
});

test('not coming home costs what you carried; insurance brings one back', () => {
  for (const cover of [0, 1]) { const w = War.newWar(world, 5); w.pay = 1e4; w.depot.cover = cover; War.buyTool(w, 'crowbar'); War.buyTool(w, 'transit'); War.buyTool(w, 'salter'); const before = w.pay; night(w, claimed(w)[0], { saved: true, out: false }); assert.deepEqual(w.tools.map((t) => t.id).sort(), cover ? ['salter', 'transit'] : ['salter']); assert.ok(w.pay > before); assert.equal(w.gadgets.medkit, 0); assert.equal(War.party(w)[0].hand.id, 'gloves'); assert.equal(War.party(w)[0].gun.id, cover ? 'transit' : 'rivet'); }
});

test('the depot only sells what you can pay for', () => {
  const w = War.newWar(world, 5); w.pay = 0; assert.ok(!War.buyTool(w, 'stapler') && !War.buySuit(w, 'go') && !War.buyGadget(w, 'flood') && !War.buyDepot(w, 'clinic') && !War.hire(w, w.looking[0].id));
  w.pay = 5000; assert.ok(War.buyTool(w, 'stapler') && War.markUp(w, w.tools[0].uid) && War.buySuit(w, 'go') && War.buyDepot(w, 'clinic') && War.hire(w, w.looking[0].id)); assert.equal(War.party(w).length, 2); assert.equal(War.party(w)[0].gun.mk, 2);
});

test('the war is lost when half the world is lost, and won when every one is decided', () => {
  const bad = War.newWar(world, 8); for (let i = 0; i < 40 && !bad.over; i++) night(bad, claimed(bad)[0], { saved: false, out: false }); assert.equal(bad.over, 'lost'); assert.ok(War.count(bad, 'lost') >= War.LOST_AT);
  const good = War.newWar(world, 8); for (let i = 0; i < 40 && !good.over; i++) night(good, claimed(good)[0], { saved: true, out: true }); assert.equal(good.over, 'won'); assert.ok(War.count(good, 'lost') > 0 && War.count(good, 'lost') < War.LOST_AT);
});

test('a saved game goes on where it was', () => {
  const w = War.newWar(world, 5), back = JSON.parse(JSON.stringify(w)); const [i] = claimed(w); night(w, i, { saved: true, out: true }); night(back, i, { saved: true, out: true }); assert.deepEqual(back, w);
});

test('you carry one thing for your hands and one gun', () => {
  const w = War.newWar(world, 5); w.pay = 1e4; for (const id of ['crowbar', 'maul', 'salter']) War.buyTool(w, id); assert.equal(War.party(w)[0].hand.id, 'crowbar'); War.carry(w, w.tools[1].uid); assert.deepEqual([War.party(w)[0].hand.id, War.party(w)[0].gun.id], ['maul', 'salter']); assert.equal(w.carry.length, 2);
});

test('a war saved by an earlier version goes on, and what is no longer sold is paid back', () => {
  const w = War.newWar(world, 5); Object.assign(w, { v: 1, pay: 100, tools: [{ uid: 90, id: 'welder', mk: 1 }, { uid: 91, id: 'salter', mk: 2 }, { uid: 92, id: 'stapler', mk: 1 }], carry: [91, 92], depot: { survey: 1 }, crew: [{ id: 95, name: 'Rui', suit: 'go', tool: 'welder', skill: 0.5, nights: 1, price: 200 }] }); w.areas[3].state = 'pale';
  const back = War.load(JSON.parse(JSON.stringify(w))); assert.equal(back.v, 3); assert.equal(back.areas[3].state, 'lost'); assert.equal(back.pay, 100 + 880 + 350); assert.deepEqual(back.tools.map((t) => t.id), ['salter', 'stapler']); assert.equal(back.carry.length, 1); assert.ok(new Hunt(city('tokyo'), { crew: War.party(back) }));
  assert.equal(TOOLS[back.crew[0].tool].kind, 'hand'); assert.deepEqual(War.load(JSON.parse(JSON.stringify(back))), back); assert.equal(War.load({ v: 9 }), null); assert.equal(War.load(null), null);
});

test('every district helps in its own way, for as long as it is yours', () => {
  assert.deepEqual(Object.keys(GIFTS).sort(), AREAS.map((a) => a.id).sort());
  assert.equal(new Set(Object.values(GIFTS).map((g) => Object.keys(g[2])[0])).size, AREAS.length, 'no two alike');
  const w = War.newWar(world, 5); assert.deepEqual(gifts(w), {});
  const plain = { ...War.perks(w), hp: War.extraHp(w), bag: War.bagSize(w) }, set = (id, state) => { w.areas[AREAS.findIndex((a) => a.id === id)].state = state; };
  for (const id of ['mexico', 'mumbai', 'istanbul', 'saopaulo', 'nairobi']) set(id, 'saved');
  assert.equal(War.extraHp(w), plain.hp + 12); assert.equal(War.bagSize(w), plain.bag + 3); assert.equal(War.cost(w, 'tool', 1000), 800); assert.equal(War.party(w)[0].gadgets.medkit, 2);
  const h = new Hunt(city('tokyo'), { crew: War.party(w), perks: War.perks(w) }); assert.equal(h.clock, HUNT.time + 30);
  set('istanbul', 'lost'); assert.equal(War.cost(w, 'tool', 1000), 1000);
});

test('what a district adds is felt in a fight', () => {
  const dealt = (perks) => { const [h, p, e] = duel('skip', {}, 1.6, { perks }); e.hp = e.maxHp = 1e5; run(h, STEP, { heavy: true }); run(h, 1); return 1e5 - e.hp; };
  assert.ok(dealt({ heavy: 0.15 }) > dealt({}) * 1.1);
  const [h, p] = duel('cone', {}, 1.6, { perks: { mag: 1 } }); assert.equal(p.gun.ammo, TOOLS.rivet.mag + 1); assert.equal(h.mag(p), p.gun.ammo);
});

test('they come back for what you saved, and take its help away when it falls', () => {
  const w = War.newWar(world, 5); let i = -1;
  for (let n = 0; n < 14 && i < 0; n++) { const [a, b] = claimed(w).filter((k) => !w.areas[k].again); night(w, n % 2 ? a : b ?? a, { saved: n % 3 !== 0, out: true }); i = w.areas.findIndex((a2) => a2.again); }
  assert.ok(i >= 0, 'a saved district is claimed again'); assert.equal(w.areas[i].state, 'claimed'); assert.ok(isHeld(w.areas[i])); const key = Object.keys(giftOf(i).adds)[0]; assert.ok(gifts(w)[key]);
  const kept = JSON.parse(JSON.stringify(w)); night(kept, i, { saved: true, out: true }); assert.equal(kept.areas[i].state, 'saved'); assert.ok(!kept.areas[i].again);
  const rep = night(w, i, { saved: false, out: true }); assert.equal(w.areas[i].state, 'lost'); assert.deepEqual(rep.ended, [i]); assert.ok(!gifts(w)[key]);
});
