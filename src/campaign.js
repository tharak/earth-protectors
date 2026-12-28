// The war for the 24 districts, one night after the other. Plain data, so that it can be saved as it is.
import { rng } from './util.js';
import { BAG, CREW_NAMES, DEPOT, GADGETS, SUITS, TOOLS, markPrice } from './data.js';
import { AREAS } from './areas.js';
import { gifts, isHeld } from './gifts.js';

export const LOST_AT = 12, FUSE = 3, HANDS = 2;
export const BACK_FROM = 5, BACK_EVERY = 3; // from this night on, and every so many, they come back for a district you saved

const GONE = { welder: 880, mortar: 1050 }, GONE_DEPOT = { survey: [350, 700] };

/** Brings a war saved by an earlier version up to date. Whatever is no longer sold is paid back in full. */
export function load(w) {
  if (!w || !Array.isArray(w.areas) || w.areas.length !== AREAS.length || !(w.v >= 1 && w.v <= 3)) return null;
  if (w.v < 3) {
    for (const a of w.areas) if (a.state === 'pale') a.state = 'lost';
    for (const t of w.tools) if (!TOOLS[t.id]) w.pay += GONE[t.id] || 0;
    w.tools = w.tools.filter((t) => TOOLS[t.id]); w.pay += (GONE_DEPOT.survey.slice(0, w.depot.survey || 0)).reduce((x, y) => x + y, 0); delete w.depot.survey;
    const had = w.carry; w.carry = []; for (const uid of had) if (w.tools.some((t) => t.uid === uid)) carry(w, uid);
    for (const c of w.crew) if (TOOLS[c.tool]?.kind !== 'hand') c.tool = 'crowbar';
    w.v = 3; lineUp(w);
  }
  return w;
}
export function newWar(world, seed = Date.now() % 1e9) {
  const w = {
    v: 3, seed, night: 1, pay: 200, areas: AREAS.map(() => ({ state: 'open', fuse: 0, lean: 0 })),
    suit: 'caution', suits: ['caution'], tools: [], carry: [], gadgets: { medkit: 1, flare: 1, flood: 0 }, depot: {}, crew: [], hands: [], log: [], stats: { kills: 0, saved: 0, out: 0, lost: 0 }, over: null, ids: 1,
  };
  post(w, world); lineUp(w);
  return w;
}
const dice = (w, salt) => rng(w.seed * 31 + w.night * 977 + salt);

/** Puts new claims on the map: three at any time, and a fourth every third night. The Hermits prefer places next to what they hold. */
function post(w, world) {
  const r = dice(w, 1), want = 3 + (w.night % 3 === 0 ? 1 : 0);
  // Back for one of yours, next to one of theirs. It goes on helping you until it falls.
  if (w.night >= BACK_FROM && (w.night - BACK_FROM) % BACK_EVERY === 0 && w.areas.some((a) => a.state === 'open')) {
    const near = w.areas.map((a, i) => i).filter((i) => w.areas[i].state === 'saved' && world.near[i].some((j) => w.areas[j].state === 'lost'));
    if (near.length) { const a = w.areas[r.pick(near)]; a.state = 'claimed'; a.fuse = FUSE; a.lean = 1; a.again = true; }
  }
  for (;;) {
    const live = w.areas.filter((a) => a.state === 'claimed' && !a.again).length, open = w.areas.map((a, i) => i).filter((i) => w.areas[i].state === 'open');
    if (live >= want || !open.length) return;
    const odds = open.map((i) => 1 + 2.5 * world.near[i].filter((j) => w.areas[j].state === 'lost').length);
    let k = r() * odds.reduce((a, b) => a + b, 0), at = 0; while ((k -= odds[at]) > 0 && at < odds.length - 1) at++;
    const a = w.areas[open[at]]; a.state = 'claimed'; a.fuse = w.night === 1 ? 2 + (live > 0 ? 1 : 0) : FUSE; a.lean = r.int(3) - 1;
  }
}

/** How bad it is there, from 1 to 10. */
export function threat(w, world, i) {
  const a = w.areas[i], near = world.near[i].filter((j) => w.areas[j].state === 'lost').length;
  return Math.max(1, Math.min(10, Math.round(1 + (w.night - 1) * 0.3 + a.lean + near * 0.5 + (a.state === 'lost' ? 2 : 0))));
}
export const reward = (t, retake) => Math.round((190 + 65 * t) * (retake ? 1.3 : 1) / 10) * 10;
export const playable = (w, i) => !w.over && (w.areas[i].state === 'claimed' || w.areas[i].state === 'lost');
export const count = (w, state) => w.areas.filter((a) => a.state === state).length;

export const bagSize = (w) => BAG + 3 * (w.depot.locker || 0) + (gifts(w).bag || 0);
export const extraHp = (w) => 12 * (w.depot.clinic || 0) + (gifts(w).hp || 0);
/** What the depot and your districts do for a night out. */
export const perks = (w) => { const g = gifts(w); return { ...g, winch: (w.depot.winch || 0) + (g.winch || 0), line: (w.depot.line || 0) + (g.line || 0) }; };
/** What something costs you, with the districts you hold. kind: tool, mark, suit or hire. */
export function cost(w, kind, full) { const g = gifts(w), off = { tool: g.tools, mark: g.mark, suit: g.suits, hire: g.hire }[kind] || 0; return Math.round(full * (1 - off) / 10) * 10; }

/** Your gadgets, with those that your districts send every night. */
const free = (w) => { const g = gifts(w), all = { ...w.gadgets }; for (const k of ['medkit', 'flood']) if (g[k]) all[k] = Math.min(GADGETS[k].most, (all[k] || 0) + g[k]); return all; };

/** Who goes out tonight and with what; the first one is you. */
export function party(w) {
  const mine = (kind, free) => { const t = w.carry.map((id) => w.tools.find((q) => q.uid === id)).find((q) => q && TOOLS[q.id].kind === kind); return t ? { id: t.id, mk: t.mk } : { id: free, mk: 1 }; };
  return [
    { name: 'You', suit: w.suit, hand: mine('hand', 'gloves'), gun: mine('gun', 'rivet'), gadgets: free(w), hp: extraHp(w), bag: bagSize(w) },
    ...w.hands.map((id) => w.crew.find((c) => c.id === id)).filter(Boolean).map((c) => ({ id: c.id, name: c.name, suit: c.suit, hand: { id: c.tool, mk: 1 }, gun: { id: 'rivet', mk: 1 }, gadgets: { medkit: 1 }, hp: extraHp(w) + c.nights * 4, bot: true, skill: Math.min(0.95, c.skill + (gifts(w).crew || 0)) })),
  ];
}

/** What a finished hunt changes. Returns the report that the next screen shows. */
export function settleNight(w, world, i, hunt) {
  const a = w.areas[i], was = a.state, had = isHeld(a), g = gifts(w), t = threat(w, world, i), you = hunt.players[0], out = hunt.result === 'out' && hunt.aboard.includes(you), saved = hunt.saved;
  const rep = { area: i, night: w.night, saved, out, why: hunt.why, kills: hunt.kills, time: Math.round(hunt.time), lines: [], fell: [], lost: [], gone: [], retake: was === 'lost', kept: had && saved, ended: had && !saved ? [i] : [] };
  a.state = saved ? 'saved' : 'lost'; a.fuse = 0; delete a.again;
  w.stats.kills += hunt.kills; if (saved) w.stats.saved++; if (out) w.stats.out++; else w.stats.lost++;
  const cores = out ? Math.round(you.bag.reduce((s, b) => s + b.worth, 0) * (1 + (g.cores || 0))) : 0;
  if (cores) rep.lines.push([`${you.bag.length} cores`, cores]);
  const full = out || g.ferry;
  if (saved) rep.lines.push([full ? 'District saved' : 'District saved (half pay, you never signed off)', Math.round(reward(t, was === 'lost') * (full ? 1 : 0.5))]);
  if (g.wage) rep.lines.push(['The island market in Lagos', g.wage]);
  if (!out) {
    let covered = (w.depot.cover || 0) + (g.cover || 0);
    const carried = w.carry.map((id) => w.tools.find((q) => q.uid === id)).filter(Boolean).sort((p, q) => TOOLS[q.id].price * q.mk - TOOLS[p.id].price * p.mk);
    for (const q of carried) if (covered > 0) { covered--; rep.lines.push([`${TOOLS[q.id].name} covered by insurance`, 0]); } else { w.tools.splice(w.tools.indexOf(q), 1); rep.lost.push(TOOLS[q.id].name); }
    w.gadgets = { medkit: 0, flare: 0, flood: 0 };
  } else for (const k of Object.keys(w.gadgets)) w.gadgets[k] = you.gadgets[k] || 0;
  hunt.players.slice(1).forEach((p, n) => {
    const c = w.crew.find((q) => q.id === w.hands[n]); if (!c) return;
    if (hunt.aboard.includes(p)) { c.nights++; c.skill = Math.min(0.95, c.skill + 0.04); } else { w.crew.splice(w.crew.indexOf(c), 1); rep.gone.push(c.name); }
  });
  w.hands = w.hands.filter((id) => w.crew.some((c) => c.id === id)); w.carry = w.carry.filter((id) => w.tools.some((q) => q.uid === id));
  rep.pay = rep.lines.reduce((s, l) => s + l[1], 0); w.pay += rep.pay;
  w.night++;
  w.areas.forEach((q, j) => { if (q.state === 'claimed' && --q.fuse <= 0) { if (q.again) rep.ended.push(j); delete q.again; q.state = 'lost'; rep.fell.push(j); } });
  if (count(w, 'lost') >= LOST_AT) w.over = 'lost';
  else { post(w, world); if (!w.areas.some((q) => q.state === 'open' || q.state === 'claimed')) w.over = 'won'; }
  lineUp(w);
  w.log.unshift({ night: rep.night, area: i, saved, out, pay: rep.pay }); w.log.length = Math.min(w.log.length, 30);
  return rep;
}

/** Three people looking for work tonight. */
function lineUp(w) {
  const r = dice(w, 7), names = CREW_NAMES.filter((n) => !w.crew.some((c) => c.name === n)), tools = ['crowbar', 'shovel', 'crowbar', 'saw', 'maul', 'driver'], suits = Object.keys(SUITS);
  w.looking = [0, 1, 2].map(() => { const skill = 0.35 + r() * 0.35, tool = tools[r.int(Math.min(tools.length, 3 + Math.floor(w.night / 3)))]; return { id: w.ids++, name: names.splice(r.int(names.length), 1)[0], suit: r.pick(suits), tool, skill, nights: 0, price: Math.round((90 + skill * 260 + TOOLS[tool].price * 0.12) / 10) * 10 }; });
}

// ---- the depot

const pay = (w, n) => { if (w.pay < n) return false; w.pay -= n; return true; };
export function buyTool(w, id) { if (!TOOLS[id].price || !pay(w, cost(w, 'tool', TOOLS[id].price))) return false; const t = { uid: w.ids++, id, mk: 1 }; w.tools.push(t); if (!w.carry.some((u) => kindOf(w, u) === TOOLS[id].kind)) w.carry.push(t.uid); return true; }
const kindOf = (w, uid) => TOOLS[w.tools.find((t) => t.uid === uid)?.id]?.kind;
export function markUp(w, uid) { const t = w.tools.find((q) => q.uid === uid); if (!t || t.mk >= 3 || !pay(w, cost(w, 'mark', markPrice(t.id, t.mk)))) return false; t.mk++; return true; }
export const sellPrice = (t) => Math.round(TOOLS[t.id].price * (0.4 + 0.2 * (t.mk - 1)) / 10) * 10;
export function sellTool(w, uid) { const t = w.tools.find((q) => q.uid === uid); if (!t) return false; w.pay += sellPrice(t); w.tools.splice(w.tools.indexOf(t), 1); w.carry = w.carry.filter((q) => q !== uid); return true; }
/** One thing for your hands and one gun: taking another leaves the first at home. */
export function carry(w, uid) { if (w.carry.includes(uid)) w.carry = w.carry.filter((q) => q !== uid); else w.carry = [...w.carry.filter((q) => kindOf(w, q) !== kindOf(w, uid)), uid]; return true; }
export function buyGadget(w, id) { const g = GADGETS[id]; if ((w.gadgets[id] || 0) >= g.most || !pay(w, g.price)) return false; w.gadgets[id] = (w.gadgets[id] || 0) + 1; return true; }
export function buySuit(w, id) { if (!w.suits.includes(id)) { if (!pay(w, cost(w, 'suit', SUITS[id].price))) return false; w.suits.push(id); } w.suit = id; return true; }
export function buyDepot(w, id) { const have = w.depot[id] || 0, price = DEPOT[id].price[have]; if (!price || !pay(w, price)) return false; w.depot[id] = have + 1; return true; }
export function hire(w, id) { const c = w.looking.find((q) => q.id === id); if (!c || w.crew.length >= 4 || !pay(w, cost(w, 'hire', c.price))) return false; w.looking.splice(w.looking.indexOf(c), 1); w.crew.push(c); if (w.hands.length < HANDS) w.hands.push(c.id); return true; }
export function bring(w, id) { if (w.hands.includes(id)) w.hands = w.hands.filter((q) => q !== id); else { if (w.hands.length >= HANDS) w.hands.shift(); w.hands.push(id); } return true; }
