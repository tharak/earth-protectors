// Plays many hunts with the bot and says how they go, to see whether the numbers are fair.
//   node tools/measure.js [seconds] [skill]     every district, threats 1 to 9, on all cores but one
import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { AREAS } from '../src/areas.js';
import { City } from '../src/city.js';
import { Hunt, STEP } from '../src/hunt.js';
import { Bot } from '../src/bot.js';

/** Kit that someone would have by then. */
const KIT = { 1: ['gloves', 'rivet'], 3: ['crowbar', 'rivet'], 5: ['shovel', 'stapler'], 7: ['saw', 'salter'], 9: ['driver', 'transit'] };
export function play(id, threat, seed, skill, hands = 0, kit = KIT[threat], suit = 'caution') {
  const a = AREAS.find((q) => q.id === id), city = play[id] ||= new City(JSON.parse(readFileSync(new URL(`../maps/${id}.json`, import.meta.url))));
  const mk = threat < 5 ? 1 : 2, crew = [{ name: 'You', suit, hand: { id: kit[0], mk }, gun: { id: kit[1], mk }, gadgets: { medkit: 2, flood: 1 }, hp: threat > 4 ? 12 : 0 }];
  for (let i = 0; i < hands; i++) crew.push({ name: 'h', suit: 'caution', hand: { id: 'crowbar', mk: 1 }, gun: { id: 'rivet', mk: 1 }, gadgets: { medkit: 1 }, bot: true });
  const h = new Hunt(city, { seed, threat, boss: a.boss, crew }), bots = crew.map((c, i) => new Bot(i, { skill: i ? 0.5 : skill, lead: !i }));
  let bossAt = 0, savedAt = 0, armedAt = 0, hits = 0, parries = 0;
  while (!h.result && h.time < 420) { h.step(bots.map((b) => b.step(h, STEP))); for (const e of h.events) { if (e.type === 'boss') bossAt = h.time; if (e.type === 'saved') savedAt = h.time; if (e.type === 'signal' && e.id === h.players[0].id) armedAt = h.time; if (e.type === 'ouch') hits++; if (e.type === 'parry') parries++; } h.events.length = 0; }
  return { id, threat, saved: h.saved, out: h.result === 'out', time: h.time, bossAt, savedAt, armedAt, hits, parries, hold: h.hold(), hp: h.players[0].hp, bag: h.players[0].bag.reduce((s, b) => s + b.worth, 0), kills: h.kills, crewHome: hands ? h.aboard.filter((p) => p !== h.players[0]).length / hands : 0, late: !h.saved && h.players[0].state === 'up' };
}

if (isMainThread && process.argv[1] === new URL(import.meta.url).pathname) {
  const secs = +process.argv[2] || 40, skill = +process.argv[3] || 0.7, hands = +process.argv[4] || 0, n = Math.max(1, availableParallelism() - 1), all = [];
  await Promise.all(Array.from({ length: n }, (_, i) => new Promise((ok) => { const w = new Worker(new URL(import.meta.url), { workerData: { i, n, secs, skill, hands } }); w.on('message', (m) => all.push(m)); w.on('exit', ok); w.on('error', (e) => { throw e; }); })));
  const avg = (l, f) => (l.length ? l.reduce((s, q) => s + f(q), 0) / l.length : 0), pct = (l, f) => `${Math.round(100 * avg(l, (q) => +f(q)))}%`.padStart(5);
  console.log(`skill ${skill}, ${hands} hands, ${all.length} hunts\nthreat  hunts saved  home  saved at  boss at  armed at  hp left  cores  kills  hits  parries  crew home  too late`);
  for (const t of Object.keys(KIT).map(Number)) { const l = all.filter((q) => q.threat === t), s = l.filter((q) => q.saved); console.log(String(t).padStart(6), String(l.length).padStart(6), pct(l, (q) => q.saved), pct(l, (q) => q.out), avg(s, (q) => q.savedAt).toFixed(0).padStart(9), avg(l.filter((q) => q.bossAt), (q) => q.bossAt).toFixed(0).padStart(8), avg(l.filter((q) => q.armedAt), (q) => q.armedAt).toFixed(0).padStart(9), avg(l, (q) => q.hp).toFixed(0).padStart(8), avg(l, (q) => q.bag).toFixed(0).padStart(6), avg(l, (q) => q.kills).toFixed(0).padStart(6), avg(l, (q) => q.hits).toFixed(0).padStart(5), avg(l, (q) => q.parries).toFixed(0).padStart(8), pct(l, (q) => q.crewHome).padStart(10), pct(l, (q) => q.late).padStart(9)); }
  const worst = AREAS.map((a) => { const l = all.filter((q) => q.id === a.id); return [a.id, l.length, avg(l, (q) => +q.saved), avg(l, (q) => q.hold)]; }).sort((a, b) => a[2] - b[2]);
  console.log('by district:', worst.map(([id, k, s, hold]) => `${id} ${Math.round(s * 100)}%/${k}`).join('  '));
} else if (!isMainThread) {
  const { i, n, secs, skill, hands } = workerData, end = Date.now() + secs * 1000, threats = Object.keys(KIT).map(Number);
  for (let k = i; Date.now() < end; k += n) parentPort.postMessage(play(AREAS[k % 24].id, threats[k % 5], k * 13 + 1, skill, hands));
}
