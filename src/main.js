import * as THREE from 'three';
import { AREAS } from './areas.js';
import { Bot } from './bot.js';
import * as War from './campaign.js';
import { City } from './city.js';
import { giftOf, isHeld } from './gifts.js';
import { DEPOT, GADGETS, HERMITS, HUNT, SIGNALS, SUITS, TOOLS, markDamage, markPrice } from './data.js';
import { Fx } from './fx.js';
import { Hero, Horde, Lift, colorsOf, tallOf } from './actors.js';
import { Hud, PLAN } from './hud.js';
import { Hunt, NO_INPUT, STEP } from './hunt.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { Stage, paintGround } from './stage.js';
import { WorldMap } from './worldmap.js';
import { suitArt, toolArt } from './art.js';
import { angleDiff, clamp, dist, lerp } from './util.js';

const $ = (id) => document.getElementById(id), KEY = 'earth-protectors', WAS = 'earth-extraction', esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const store = { get(k) { try { return JSON.parse(localStorage.getItem(`${KEY}-${k}`) ?? localStorage.getItem(`${WAS}-${k}`)); /* saves from before the game was renamed */ } catch { return null; } }, set(k, v) { try { localStorage.setItem(`${KEY}-${k}`, JSON.stringify(v)); } catch { /* private window: the war lasts as long as the page */ } } };
const world = await (await fetch('maps/world.json')).json(), maps = {};
const mapOf = async (id) => (maps[id] ||= await (await fetch(`maps/${id}.json`)).json());

const coarse = matchMedia('(pointer: coarse)').matches, prefs = { low: coarse, mute: false, ...store.get('prefs') };
const stage = new Stage($('view'), prefs.low), fx = new Fx(stage.scene, prefs.low), horde = new Horde(stage.scene), lift = new Lift(stage.scene), input = new Input($('view')), sound = new Sound(), hud = new Hud(input);
sound.mute(prefs.mute); let war = War.load(store.get('war'));
let mode = 'title', hunt = null, heroes = [], bots = [], act = null, later = [], slow = 1, over = 0, t = 0, paused = false, globe = null, chosen = null;
const eye = { yaw: 0, pitch: 0.2, dist: 5, side: 0.6, y: 1.35, off: 0, still: 9, hand: 1, swap: 0 }, at = { x: 0, z: 0 };

const show = (id) => { for (const s of ['title', 'map', 'report']) $(s).hidden = s !== id; $('credit').hidden = !(id === 'title' || id === 'map'); if (id) $('hud').hidden = true; };
stage.toScreen = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(stage.cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, behind: v.z > 1 }; };
const after = (sec, fn) => later.push({ t: sec, fn });
const flash = (k, color = '#fff') => { const f = $('flash'); f.style.background = color; f.style.transition = 'none'; f.style.opacity = k; void f.offsetWidth; f.style.transition = 'opacity .5s'; f.style.opacity = 0; };

// ---- into a district

async function enter(i, crew, seed, threat, perks = {}) {
  const look = AREAS[i], city = new City(await mapOf(look.id)); fx.clear(); horde.clear(); later = []; $('view').style.filter = '';
  hunt = new Hunt(city, { seed, threat, boss: look.boss, crew, perks }); hunt.area = i; stage.build(city, look);
  for (const h of heroes) { stage.scene.remove(h.root, h.scarf); } heroes = hunt.players.map((p) => { const h = new Hero(p.suit); stage.scene.add(h.root, h.scarf); return h; });
  bots = hunt.players.map((p, n) => (p.bot ? new Bot(n, { skill: crew[n].skill ?? 0.5 }) : null)); over = 0; slow = 1; stage.zoom = 1; const p = hunt.players[0]; stage.focus.set(p.x, 0, p.z); stage.zoomNow = 1; stage.reach = 5;
}

/** The title: a suit striking a pose in a street somewhere. */
async function title() {
  mode = 'title'; show('title'); $('play').textContent = war && !war.over ? `Continue, night ${war.night}` : 'Start the war'; $('again').hidden = !war || !!war.over;
  $('keys').innerHTML = coarse ? '<b>Left thumb</b> runs, <b>right thumb</b> looks around, buttons fight. Better with the phone on its side.' : '<b>WASD</b> run, <b>left click</b> strike, <b>E</b> heavy strike, <b>right click</b> guard, <b>Space</b> dodge, <b>R</b> gun, <b>Q</b> next opponent, <b>1 2 3</b> gadgets, <b>L</b> call the lift. A gamepad works too.';
  const suits = Object.keys(SUITS), kind = war?.suit || suits[Math.floor(Math.random() * 4)], places = ['tokyo', 'paris', 'saopaulo', 'istanbul', 'buenosaires', 'london'], place = places[Math.floor(Math.random() * places.length)]; await enter(AREAS.findIndex((a) => a.id === place), [{ name: 'You', suit: kind, gadgets: {} }], 7, 1);
  hunt.foes = []; const p = hunt.players[0]; p.armed = true; let open = 0, far = 0; for (let k = 0; k < 32; k++) { const a = k / 32 * Math.PI * 2, d = hunt.city.ray(p.x, p.z, Math.cos(a), Math.sin(a), 40); if (d > far) { far = d; open = a; } } p.yaw = open + Math.PI - 0.5; stage.light(0.35); act = { kind: 'title', t: 0 };
  const kinds = ['hydrant', 'lamp', 'shutter', 'cone', 'skip', 'tannoy'].sort(() => Math.random() - 0.5); for (let i = 0; i < 4; i++) { const d = Math.min(far - 3, 6.5 + i * 2.6), a = open + (i % 2 ? 0.2 : -0.16) * (i + 1) * 0.6, q = { x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d }; if (d > 4 && hunt.city.at(hunt.city.free, q.x, q.z) > 0.8) hunt.add(kinds[i], q, false, { yaw: Math.atan2(p.z - q.z, p.x - q.x), awake: true, cd: 9 }); }
}

async function go(i) {
  sound.start(); const a = War.threat(war, world, i); $('credit').hidden = true; await enter(i, War.party(war), war.seed + war.night * 101 + i, a, War.perks(war));
  mode = 'hunt'; show(null); hud.open(hunt, maps[AREAS[i].id]); hud.update(hunt, stage); act = { kind: 'arrive', t: 0 }; stage.light(1); $('hud').classList.add('busy'); hud.card(AREAS[i].city, AREAS[i].place); $('touch').hidden = !input.touch; document.body.classList.toggle('touch', input.touch); input.rest(); input.on = true; if (!input.touch) input.catch(); hud.teach = war.night < 3; const p = hunt.players[0]; let far = 0; for (let k = 0; k < 32; k++) { const q = k / 32 * Math.PI * 2, d = hunt.city.ray(p.x, p.z, Math.cos(q), Math.sin(q), 60); if (d > far) { far = d; eye.yaw = q; } } p.yaw = eye.yaw; eye.pitch = 0.2; sound.play('lift');
}

/** The change: the lift leaves, the lamp on the belt goes off, and the suit is there. */
function arrive(dt) {
  const a = act, was = a.t; a.t += dt * (input.hit('dodge', 'light') || input.stick ? 60 : 1); input.once.clear(); const at = (s) => was < s && a.t >= s, p = hunt.players[0], S = SUITS[p.suit];
  if (at(1.25)) { flash(0.85, '#fff6d8'); sound.play('change'); stage.flash(p.x, p.z, S.color, 90, 2); for (const q of hunt.players) { const c = SUITS[q.suit].color; fx.burst(q.x, 1.2, q.z, 60, 11, [c, '#ffffff', c], 0.55, 0.9, 1, -4); fx.sign(q.suit, 0.75, (m, k) => { m.position.set(q.x - Math.cos(q.yaw) * 0.9, 1.5, q.z - Math.sin(q.yaw) * 0.9); m.rotation.y = -q.yaw + Math.PI / 2; m.scale.setScalar(1 + k * 5.5); m.traverse((o) => { if (o.material) o.material.opacity = (1 - k) * 0.9; }); }); } }
  if (a.t > 3.7) { act = null; $('hud').classList.remove('busy'); hud.card(); hud.news('They fight one at a time. Beat them all in time.'); if (war.night < 3) after(4.5, () => hud.news('White ring: guard, or parry just as it closes. Red ring: dodge.')); }
}

function endHunt() {
  const h = hunt; mode = 'over'; input.on = false; document.exitPointerLock?.(); const rep = War.settleNight(war, world, h.area, h); store.set('war', war); $('hud').hidden = true; sound.play(rep.out ? 'good' : 'lost');
  const a = AREAS[rep.area], row = (l, r, c = '') => `<tr class="${c}"><td>${esc(l)}</td><td>${r}</td></tr>`, list = (q) => q.map((i) => AREAS[i].city).join(', ');
  $('report').innerHTML = `<div class="sheet ${rep.saved ? '' : 'bad'}"><h2>${esc(a.city)} ${rep.saved ? 'is saved' : 'is theirs'}</h2><p>${esc(rep.why)}</p><table>${rep.lines.map((l) => row(l[0], l[1] ? `+${l[1]}` : 'back')).join('')}${rep.lost.map((n) => row(`${n}`, 'lost')).join('')}${rep.gone.map((n) => row(`${n} did not come home`, '')).join('')}${row(`${rep.kills} beaten in ${Math.floor(rep.time / 60)}:${String(rep.time % 60).padStart(2, '0')}`, '')}${row('Pay', `+${rep.pay}`, 'sum')}</table>${rep.fell.length ? `<p>While you were away, ${esc(list(rep.fell))} fell with nobody there.</p>` : ''}${rep.saved && !rep.kept ? `<p class="gift on"><b>${esc(giftOf(rep.area).name)}</b>${esc(giftOf(rep.area).note)}</p>` : ''}${rep.ended.map((i) => `<p class="gift off"><b>You have lost ${esc(giftOf(i).name.replace(/^The/, 'the'))} of ${esc(AREAS[i].city)}</b>${esc(giftOf(i).note)} Not any more.</p>`).join('')}<p>${War.count(war, 'saved')} saved, ${War.count(war, 'lost')} lost. At ${War.LOST_AT} the world is theirs.</p><button class="go" id="on">${war.over ? 'How it ended' : `On to night ${war.night}`}</button></div>`;
  $('report').hidden = false; $('on').onclick = () => { sound.play('tap'); if (war.over) ending(); else openMap(); };
}
function ending() {
  const won = war.over === 'won', saved = War.count(war, 'saved'); $('report').innerHTML = `<div class="sheet ${won ? '' : 'bad'}"><h2>${won ? 'Morning' : 'Everything has moved in'}</h2><p>${won ? `Every district has been decided, and ${saved} of 24 are still ours. The lift stops running. You keep the scarf.` : `${War.LOST_AT} districts belong to the Hermits now. The lift goes up without anyone in it.`}</p><table><tr><td>Nights</td><td>${war.night - 1}</td></tr><tr><td>Saved</td><td>${saved}</td></tr><tr><td>Beaten</td><td>${war.stats.kills}</td></tr></table><button class="go" id="on">Start a new war</button></div>`; $('on').onclick = () => { war = War.newWar(world); store.set('war', war); openMap(); };
}

// ---- between nights

function openMap(tab = 'world') {
  mode = 'map'; hunt = null; paused = false; show('map'); chosen = null; const live = AREAS.map((a, i) => i).filter((i) => war.areas[i].state === 'claimed').sort((a, b) => war.areas[a].fuse - war.areas[b].fuse); chosen = live[0] ?? AREAS.findIndex((a, i) => War.playable(war, i)); globe ||= new WorldMap($('globe'), world, (i) => { chosen = i; sound.play('tap'); brief(); }); tabTo(tab); refresh();
}
function tabTo(id) { for (const s of ['world', 'depot', 'crew']) $(s).hidden = s !== id; document.querySelectorAll('nav button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === id)); }
function refresh() {
  store.set('war', war); const order = ['saved', 'open', 'claimed', 'lost'];
  $('pay').textContent = `¤ ${war.pay}`; $('tally').innerHTML = `<span>Night ${war.night}</span><div class="strip" title="Saved, undecided, claimed, lost">${war.areas.map((a) => a.state).sort((a, b) => order.indexOf(a) - order.indexOf(b)).map((s) => `<i class="${s}"></i>`).join('')}</div><span>${War.count(war, 'saved')} saved, ${War.count(war, 'lost')}/${War.LOST_AT} lost</span>`;
  brief(); depot(); crew();
}
/** What a district does for you, or would. */
const present = (i) => { const g = giftOf(i), on = isHeld(war.areas[i]); return `<p class="gift ${on ? 'on' : ''}"><b>${esc(g.name)}</b>${esc(g.note)}<small>${on ? 'Yours while you hold it' : war.areas[i].state === 'lost' ? 'Gone, until you take it back' : 'Yours if you save it'}</small></p>`; };
const nights = (n) => (n === 1 ? 'tonight or never' : `falls in ${n} nights`);
async function brief() {
  const live = AREAS.map((a, i) => i).filter((i) => war.areas[i].state === 'claimed').sort((a, b) => war.areas[a].fuse - war.areas[b].fuse); globe.pick = chosen;
  $('claims').innerHTML = live.map((i) => `<button data-i="${i}" class="${war.areas[i].fuse === 1 ? 'last' : ''} ${war.areas[i].again ? 'again' : ''}" aria-pressed="${i === chosen}">${esc(AREAS[i].city)}<small>${war.areas[i].again ? 'Yours: ' : ''}${nights(war.areas[i].fuse)}</small></button>`).join(''); $('claims').querySelectorAll('button').forEach((b) => (b.onclick = () => { chosen = +b.dataset.i; sound.play('tap'); brief(); }));
  const i = chosen, a = AREAS[i], q = war.areas[i], th = War.threat(war, world, i), can = War.playable(war, i), say = { open: 'Quiet for now. No claim here yet.', saved: 'Saved. The lamps are on.', claimed: q.again ? `They want it back: ${nights(q.fuse)}. It still helps you until then.` : `Claimed by the Hermits: ${nights(q.fuse)}.`, lost: 'They live here now. You can take it back, but they have made themselves at home.' }[q.state], party = War.party(war);
  $('brief').innerHTML = `<h2>${esc(a.city)}<small>${esc(a.place)}</small></h2><canvas width="640" height="420" aria-label="Street plan"></canvas><p>${say}</p>${present(i)}${can ? `<dl><dt>Threat</dt><dd class="pips">${th} of 10</dd><dt>Boss</dt><dd>${HERMITS[a.boss].name}</dd><dt>Pay when saved</dt><dd>${War.reward(th, q.state === 'lost')}</dd><dt>You carry</dt><dd>${TOOLS[party[0].hand.id].name}, ${TOOLS[party[0].gun.id].name.toLowerCase()}</dd>${party.length > 1 ? `<dt>With you</dt><dd>${esc(party.slice(1).map((c) => c.name).join(', '))}</dd>` : ''}</dl><button class="go">${q.state === 'lost' ? 'Take it back' : 'Go tonight'}</button>` : ''}`;
  const b = $('brief').querySelector('.go'); if (b) b.onclick = () => { b.disabled = true; b.textContent = 'The lift is moving...'; setTimeout(() => go(i), 30); };
  const cv = $('brief').querySelector('canvas'), json = await mapOf(a.id); if (chosen !== i || !cv.isConnected) return; const plan = paintGround(json, 900, { ...PLAN, pave: '#0a4796', road: '#6fa3e0', paths: '#3f78c0', house: '#f7f4ea', water: '#06285a', grass: '#0f7f58' }), k = 900 / 430; cv.getContext('2d').drawImage(plan, (215 - 150) * k, (215 - 98) * k, 300 * k, 197 * k, 0, 0, 640, 420);
}
function depot() {
  const bar = (n, v) => `<span>${n}</span><i><b style="width:${Math.round(clamp(v, 0.04, 1) * 100)}%"></b></i>`;
  const stats = (id, mk) => { const T = TOOLS[id], d = T.dmg * markDamage(mk); return `<div class="stats">${T.kind === 'hand' ? bar('Damage', d * T.speed / 38) + bar('Speed', (T.speed - 0.45) / 0.8) + bar('Reach', (T.reach - 1) / 2.4) + bar('Balance', T.sway * T.speed / 24) : bar('Damage', d * (T.times || 1) * T.mag / 210) + bar('Reach', T.range / 60) + bar('Shots', T.mag / 5)}</div>`; }, btn = (act, id, text, on, buy) => `<button data-act="${act}" data-id="${id}" ${on ? '' : 'disabled'} class="${buy ? 'buy' : ''}">${text}</button>`;
  const mine = war.tools.map((q) => { const T = TOOLS[q.id], on = war.carry.includes(q.uid); return `<div class="item mine ${on ? 'on' : ''}"><h3>${T.name} mk ${q.mk}<span>${on ? 'Carried' : ''}</span></h3>${toolArt(q.id)}${stats(q.id, q.mk)}<div class="grow"></div><div class="row">${btn('carry', q.uid, on ? 'Leave' : 'Carry', true)}${q.mk < 3 ? btn('mark', q.uid, `Mk ${q.mk + 1}: ${War.cost(war, 'mark', markPrice(q.id, q.mk))}`, war.pay >= War.cost(war, 'mark', markPrice(q.id, q.mk)), true) : ''}${btn('sell', q.uid, `Sell ${War.sellPrice(q)}`, true)}</div></div>`; }).join('');
  const held = AREAS.map((a, i) => i).filter((i) => isHeld(war.areas[i]));
  $('depot').innerHTML = `${held.length ? `<div class="shelf"><h2>From the districts you hold</h2><p>Each of these ends the night its district falls.</p><div class="goods">${held.map((i) => `<div class="item mine ${war.areas[i].again ? 'risk' : ''}"><h3>${esc(AREAS[i].city)}<span>${war.areas[i].again ? nights(war.areas[i].fuse) : ''}</span></h3><p><b>${esc(giftOf(i).name)}.</b> ${esc(giftOf(i).note)}</p></div>`).join('')}</div></div>` : ''}<div class="shelf"><h2>Your tools</h2><p>You carry one thing for your hands and one gun. If you do not come home, both are gone. Gloves and a rivet gun are always in the truck.</p><div class="goods">${mine + ['gloves', 'rivet'].filter((id) => !war.carry.some((u) => TOOLS[war.tools.find((t) => t.uid === u).id].kind === TOOLS[id].kind)).map((id) => `<div class="item mine on"><h3>${TOOLS[id].name}<span>Free</span></h3>${toolArt(id)}${stats(id, 1)}<p>${TOOLS[id].note}</p></div>`).join('')}</div></div>
    ${[['hand', 'For your hands', 'Hands win fights.'], ['gun', 'Guns', 'A shot breaks up a blow before it lands. Every four strikes that land load one more.']].map(([kind, title, say]) => `<div class="shelf"><h2>${title}</h2><p>${say}</p><div class="goods">${Object.entries(TOOLS).filter(([, T]) => T.price && T.kind === kind).map(([id, T]) => `<div class="item"><h3>${T.name}<span>${War.cost(war, 'tool', T.price)}</span></h3>${toolArt(id)}${stats(id, 1)}<p>${T.note}</p><div class="grow"></div>${btn('tool', id, 'Buy', war.pay >= War.cost(war, 'tool', T.price), true)}</div>`).join('')}</div></div>`).join('')}
    <div class="shelf"><h2>Gadgets</h2><div class="goods">${Object.entries(GADGETS).map(([id, g]) => `<div class="item"><h3>${g.name}<span>${war.gadgets[id] || 0} of ${g.most}</span></h3><p>${g.note}</p><div class="grow"></div>${btn('gadget', id, (war.gadgets[id] || 0) >= g.most ? 'Full' : `Buy one: ${g.price}`, war.pay >= g.price && (war.gadgets[id] || 0) < g.most, true)}</div>`).join('')}</div></div>
    <div class="shelf"><h2>Suits</h2><p>A suit is yours for good. Beat four of them in one night and its own weapon comes down to you, and with it the finishing move.</p><div class="goods">${Object.entries(SUITS).map(([id, s]) => { const own = war.suits.includes(id), on = war.suit === id; return `<div class="item ${own ? 'mine' : ''} ${on ? 'on' : ''}"><h3>${s.name}<span>${own ? '' : War.cost(war, 'suit', s.price)}</span></h3>${suitArt(id)}<div class="stats">${bar('Health', s.hp / 160)}${bar('Speed', (s.speed - 4.5) / 3.2)}</div><p>${s.gift}</p><p><b>${SIGNALS[id].name}.</b> ${SIGNALS[id].note}</p><p><b>${s.finisher}.</b> ${s.move}</p><div class="grow"></div>${btn('suit', id, on ? 'Worn tonight' : own ? 'Wear' : 'Buy', !on && (own || war.pay >= War.cost(war, 'suit', s.price)), !own)}</div>`; }).join('')}</div></div>
    <div class="shelf"><h2>The depot itself</h2><p>These stay, whatever happens out there.</p><div class="goods">${Object.entries(DEPOT).map(([id, d]) => { const n = war.depot[id] || 0, price = d.price[n]; return `<div class="item ${n ? 'mine' : ''}"><h3>${d.name}<span>${n} of ${d.price.length}</span></h3><p>${d.note}</p><div class="grow"></div>${btn('depot', id, price ? `Build: ${price}` : 'Finished', price && war.pay >= price, true)}</div>`; }).join('')}</div></div>`;
}
function crew() {
  const card = (c, act, text, on, buy) => `<div class="item ${act === 'bring' ? 'mine' : ''} ${war.hands.includes(c.id) ? 'on' : ''}"><h3>${esc(c.name)}<span>${act === 'hire' ? War.cost(war, 'hire', c.price) : `${c.nights} nights`}</span></h3>${suitArt(c.suit)}<p>${SUITS[c.suit].name} suit, ${TOOLS[c.tool].name.toLowerCase()}. ${c.skill < 0.5 ? 'New at this.' : c.skill < 0.65 ? 'Has done this before.' : 'Has seen it all.'}</p><div class="grow"></div><button data-act="${act}" data-id="${c.id}" ${on ? '' : 'disabled'} class="${buy ? 'buy' : ''}">${text}</button></div>`;
  $('crew').innerHTML = `<div class="shelf"><h2>Your crew</h2><p>Up to two come along. Everyone takes on their own opponent. They can lift you up when you fall, and you can lift them. Whoever is not on the lift when it leaves is gone.</p><div class="goods">${war.crew.map((c) => card(c, 'bring', war.hands.includes(c.id) ? 'Stay home' : 'Bring along', true)).join('') || '<div class="item"><p>Nobody yet. You go alone.</p></div>'}</div></div><div class="shelf"><h2>Looking for work tonight</h2><div class="goods">${war.looking.map((c) => card(c, 'hire', 'Hire', war.pay >= War.cost(war, 'hire', c.price) && war.crew.length < 4, true)).join('')}</div></div>`;
}
$('map').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; if (b.dataset.tab) { sound.play('tap'); tabTo(b.dataset.tab); return; } const { act: what, id } = b.dataset; if (!what) return;
  const ok = { tool: () => War.buyTool(war, id), mark: () => War.markUp(war, +id), sell: () => War.sellTool(war, +id), carry: () => War.carry(war, +id), gadget: () => War.buyGadget(war, id), suit: () => War.buySuit(war, id), depot: () => War.buyDepot(war, id), hire: () => War.hire(war, +id), bring: () => War.bring(war, +id) }[what](); sound.play(ok ? (b.classList.contains('buy') ? 'good' : 'tap') : 'no');
  const box = $(what === 'hire' || what === 'bring' ? 'crew' : 'depot'), y = box.scrollTop; refresh(); box.scrollTop = y;
});

// ---- what happens, seen and heard

const near = (e) => { const p = hunt.players[0]; return clamp(1.15 - Math.hypot(e.x - p.x, e.z - p.z) / 52, 0, 1); }, jolt = (k, e) => { stage.shake = Math.min(1.6, Math.max(stage.shake, k * (e ? near(e) : 1))); };
const freeze = (sec, to = 0.06) => { slow = to; after(sec, () => (slow = 1)); };
const foeOf = (id) => hunt.foes.find((e) => e.id === id);
function notice(e) {
  const you = hunt.players[0], mine = e.id === you.id, away = (k) => [Math.cos(e.yaw + 1.35) * -k, Math.sin(e.yaw + 1.35) * -k]; // away: behind it, as a finishing move is filmed
  switch (e.type) {
    case 'swing': sound.play(e.kind === 'light' && e.n < 3 ? 'swing' : 'heave', near(e)); break;
    case 'cut': { const p = hunt.players.find((q) => q.id === e.id), c = e.armed ? SUITS[p.suit].color : '#fff6df', turn = e.n === 1 ? -1 : 1, up = e.kind === 'heavy' || e.n === 2, bare = !e.armed && p.hand.id === 'gloves'; if (e.kind === 'flying') { for (let i = 0; i < 8; i++) fx.spark(e.x - Math.cos(e.yaw) * i * 0.4, 1.1 + Math.random() * 0.4, e.z - Math.sin(e.yaw) * i * 0.4, 0, 0, 0, i % 2 ? SUITS[p.suit].color : '#ffffff', 0.9, 0.3, 0); break; }
      if (!bare || e.n === 3) fx.arc(e.x, 1.2, e.z, e.yaw, e.reach + 0.5, { wide: up ? 1.2 : e.n === 3 ? 2.9 : 1.25, turn, tilt: up ? 1.35 : turn * -0.62, color: c, dur: e.armed ? 0.3 : 0.2, thin: e.armed ? 0.5 : 0.72 }); if (mine && e.any && !freezing()) freeze(e.kind === 'light' ? (e.n === 3 ? 0.075 : 0.035) : 0.09); break; }
    case 'hit': { const h = tallOf({ kind: foeOf(e.foe)?.kind || 'cone' }) * 0.5; sound.play(e.heavy || e.open ? 'smash' : 'hit', near(e)); const c = Math.cos(e.yaw), s = Math.sin(e.yaw), x = e.x - c * e.big, z = e.z - s * e.big; for (let i = 0; i < (e.heavy ? 16 : 8); i++) { const a = e.yaw + (Math.random() - 0.5) * 2.2, v = 5 + Math.random() * 9; fx.spark(x, h, z, Math.cos(a) * v, (Math.random() - 0.2) * 7, Math.sin(a) * v, i % 3 ? '#ffd88a' : '#ffffff', 0.3, 0.3); } fx.spark(x, h, z, 0, 0, 0, '#ffffff', e.heavy ? 2.6 : 1.5, 0.12, 0); jolt(e.heavy ? 0.7 : 0.25, e); break; }
    case 'clink': sound.play('clink', near(e)); fx.burst(e.x + Math.cos(e.yaw), 1.2, e.z + Math.sin(e.yaw), 9, 7, ['#ffffff', '#ffd88a'], 0.3, 0.25); if (hud.teach) hud.once('clink', 'It is shut. A heavy strike opens it.'); break;
    case 'foiled': sound.play('stagger', near(e) * 0.6); fx.burst(e.x, 1.5, e.z, 10, 5, ['#ffe27a', '#ffffff'], 0.35, 0.4); break;
    case 'tell': if (you.foe?.id === e.foe) { sound.play(e.red ? 'tellred' : 'tell'); const f = foeOf(e.foe); if (f) fx.spark(e.x + Math.cos(f.yaw) * e.r, tallOf(f) * 0.72, e.z + Math.sin(f.yaw) * e.r, 0, 0, 0, e.red ? '#ff2a1f' : '#dff1ff', 3, 0.3, 0, 0); } break;
    case 'sweep': { const f = foeOf(e.foe); if (!f) break; sound.play('heave', near(e)); if (e.reach) { const flat = e.pose === 'swing' || e.pose === 'spin' || e.arc > 2; fx.arc(e.x, tallOf(f) * (e.arc > 2 ? 0.12 : 0.42), e.z, e.yaw, e.reach, { wide: Math.min(3, Math.max(0.7, e.arc)), turn: e.n % 2 ? -1 : 1, tilt: flat ? 0.12 : 1.4, color: e.red ? '#ff4a3a' : '#cfa8ff', dur: 0.24 }); } if (e.shoot) sound.play('spit', near(e)); break; }
    case 'rush': sound.play('dash', near(e)); jolt(0.3, e); break;
    case 'duel': if (mine) { const f = foeOf(e.foe); if (f && !HERMITS[f.kind].boss && !f.met) { f.met = true; sound.play('wake', 1); } } break;
    case 'dash': sound.play('dash', near(e)); fx.burst(e.x, 0.25, e.z, 9, 4, '#e8e2d4', 0.8, 0.35, 0.3, 0); break;
    case 'slip': if (mine) { sound.play('slip'); freeze(0.22, 0.3); } break;
    case 'parry': sound.play('parry', near(e)); fx.spark(e.x, 1.4, e.z, 0, 0, 0, '#ffffff', 4.5, 0.18, 0); fx.burst(e.x, 1.4, e.z, 26, 11, ['#ffffff', '#ffe27a', '#9ad8ff'], 0.35, 0.4); stage.flash(e.x, e.z, '#dff1ff', 12, 1.8); if (mine) { jolt(0.5); freeze(0.13); } break;
    case 'block': sound.play('block', near(e)); fx.burst(e.x, 1.3, e.z, 8, 6, ['#ffffff', '#ffd88a'], 0.3, 0.22); if (mine) jolt(0.35); break;
    case 'broken': sound.play('broken', near(e)); fx.burst(e.x, 1.5, e.z, 16, 6, ['#ffffff', '#ff8a5a'], 0.4, 0.5); if (mine) { jolt(0.8); hud.news('Your guard is broken.'); } break;
    case 'stagger': { sound.play('stagger', near(e)); const f = foeOf(e.foe); fx.burst(e.x, f ? tallOf(f) * 0.8 : 2, e.z, 20, 5, ['#ffe27a', '#ffffff'], 0.45, 0.7, 1, -5); if (you.foe?.id === e.foe) { freeze(0.12, 0.2); hud.once('stagger', 'Off balance. Now the heavy strike.'); } break; }
    case 'fire': { sound.play(e.tool, near(e)); if (e.who === 0) jolt({ salter: 0.5, transit: 0.6 }[e.tool] || 0.25); const c = Math.cos(e.yaw), s = Math.sin(e.yaw), [color, w] = { rivet: ['#ffe9b0', 0.05], stapler: ['#ffb36b', 0.05], salter: ['#ffffff', 0.5], transit: ['#ff5147', 0.2] }[e.tool]; stage.flash(e.x + c, e.z + s, '#ffd08a', 26, 1.6); fx.line(e.x, e.z, e.x + c * e.len, e.z + s * e.len, 1.4, w, color, e.tool === 'transit' ? 0.4 : 0.12); if (e.tool === 'transit') fx.line(e.x, e.z, e.x + c * e.len, e.z + s * e.len, 1.4, 0.07, '#ffffff', 0.25); fx.burst(e.x + c * 0.4, 1.4, e.z + s * 0.4, 6, 5, '#ffcf7a', 0.4, 0.14, 0.4, 0); break; }
    case 'empty': case 'loaded': if (mine) sound.play(e.type); if (mine && e.type === 'empty') hud.once('empty', 'Empty. Strikes that land load it again.'); break;
    case 'throw': sound.play('heave', near(e)); break; case 'wake': sound.play('wake', near(e)); break;
    case 'spark': sound.play('spark', near(e)); fx.burst(e.x, 1.2, e.z, 5, 5, ['#58c8ff', '#ffffff'], 0.3, 0.25); break;
    case 'shatter': { const D = HERMITS[e.kind], colors = colorsOf[e.kind]; sound.play('shatter', near(e)); fx.runt(e.x, e.z, e.yaw + Math.PI + (Math.random() - 0.5) * 1.4, D.boss ? 1.5 : 1);
      if (D.boss) { for (let i = 0; i < 7; i++) after(i * 0.13, () => { const x = e.x + (Math.random() - 0.5) * 4, z = e.z + (Math.random() - 0.5) * 4; fx.bang(x, 1 + Math.random() * 3, z, 2.6); fx.shatter(x, z, 18, 9, 4, colors); stage.flash(x, z, '#ffb060', 60, 3); sound.play('blast'); jolt(1.1); }); freeze(0.6, 0.25); break; }
      fx.shatter(e.x, e.z, 18 + D.weight * 5, 5 + D.r * 2, 1.4 + D.r, colors); fx.burst(e.x, 1.1, e.z, 22, 9, [...colors, '#ffffff'], 0.5, 0.5); jolt(0.6, e); if (e.by === you.id) freeze(0.3, 0.22); break; }
    case 'strike': sound.play('slam', near(e)); jolt(0.5, e); fx.burst(e.x, 0.2, e.z, 16, 8, ['#e8e2d4', '#ffbe12'], 0.7, 0.4, 1.4); fx.shatter(e.x, e.z, 8, 5, 0.5, ['#9b978f']); break;
    case 'slam': sound.play('slam', near(e)); jolt(e.big ? 1.3 : 0.7, e); fx.burst(e.x, 0.25, e.z, e.big ? 44 : 22, 11, ['#d8d0c2', '#ffffff'], 0.9, 0.6, 0.5, -3); break;
    case 'ambush': sound.play('ambush', near(e)); fx.burst(e.x, 4, e.z, 14, 5, '#ffe2ae', 0.5, 0.5); if (near(e) > 0.7) hud.news('That was not a street lamp.'); break;
    case 'rise': fx.burst(e.x, 0.2, e.z, 12, 5, ['#ffffff', '#b07bff'], 0.6, 0.6, 2); break;
    case 'ouch': fx.burst(e.x, 1.3, e.z, 10, 7, ['#ff5147', '#ffffff'], 0.4, 0.3); if (mine) { sound.play('ouch'); jolt(e.hard ? 1.1 : 0.7); flash(Math.min(0.42, 0.16 + e.dmg * 0.007), '#c8102e'); if (!freezing()) freeze(0.05); } break;
    case 'down': hud.news(mine ? 'You are down. Your crew has 18 seconds.' : `${e.name} is down. Stand close to help.`); sound.play('lost'); break;
    case 'gone': if (!mine) hud.news(`${e.name} is lost.`); break; case 'revive': sound.play('good'); fx.burst(e.x, 0.5, e.z, 24, 5, ['#3dffc0', '#ffffff'], 0.5, 0.7, 2, 2); break;
    case 'pick': if (mine) sound.play(e.worth > 70 || e.kind !== 'core' ? 'good' : 'pick'); fx.burst(e.x, 0.8, e.z, 5, 3, e.kind === 'core' ? '#3dffc0' : '#ffffff', 0.35, 0.35); break;
    case 'cache': sound.play('good'); hud.news('A road crew left supplies here.'); break;
    case 'gadget': sound.play(e.gadget === 'flare' ? 'salter' : 'good', near(e)); if (e.gadget === 'medkit') fx.burst(e.x, 0.4, e.z, 20, 4, ['#ffffff', '#ff8a80'], 0.5, 0.7, 2, 2); if (e.gadget === 'flare') { flash(0.45, '#ffb0a0'); stage.flash(e.x, e.z, '#ff4a3a', 160, 2); fx.burst(e.x, 1.2, e.z, 60, 13, ['#ff4a3a', '#ffd0b0', '#ffffff'], 0.6, 0.8); } break;
    case 'clock': sound.play('alarm'); hud.news(e.at === 60 ? 'One minute left.' : e.at === HUNT.lastCall ? (hunt.saved ? 'Get to the lift.' : `Last call: ${input.touch ? 'press Lift' : 'L calls the lift'} now, or stay behind.`) : 'Ten seconds.'); break;
    case 'boss': sound.play('alarm'); hud.shout(HERMITS[e.kind].name, '#8a3ff0'); jolt(0.6); break;
    case 'lift': sound.play('lift'); if (e.state === 'coming') { if (!hunt.saved) hud.news('Lift called. From now on they come two at a time.'); } else { jolt(0.8, e); fx.burst(e.x, 0.2, e.z, 34, 10, ['#e8e2d4', '#ffc21a'], 0.9, 0.7, 0.4, -2); hud.news('The lift is down. Stand in it.'); } break;
    case 'signal': { const S = SUITS[e.suit], p = hunt.players.find((q) => q.id === e.id); sound.play('signal', near(e)); fx.burst(e.x, 0.4, e.z, 30, 7, [S.color, '#ffffff'], 0.5, 0.8, 2, 1); fx.sign(e.suit, 0.62, (m, k) => { m.position.set(p.x, 2.4 + (1 - k) ** 2 * 26, p.z); m.rotation.set(0, -p.yaw + Math.PI / 2 + (1 - k) * 9, 0); m.scale.setScalar(1.5 + (1 - k) * 2); });
      after(0.6, () => { stage.flash(p.x, p.z, S.color, 130, 2.4); jolt(1); fx.bang(p.x, 2.4, p.z, 1.3, ['#ffffff', S.color]); fx.burst(p.x, 1.4, p.z, 60, 12, [S.color, '#ffffff'], 0.55, 0.8); if (mine) flash(0.55, S.color); });
      if (mine) { act = { kind: 'signal', t: 0 }; hud.shout(SIGNALS[e.suit].name, S.color); after(1.7, () => hud.news(`Fill the bar and finish it${input.touch || input.padUsed ? '.' : ' with F.'}`)); } break; }
    case 'finisher': { const S = SUITS[e.suit], p = hunt.players.find((q) => q.id === e.id), x = e.tx, z = e.tz, face = -e.yaw + 0.22; sound.play('finisher', near(e)); fx.burst(e.x, 1, e.z, 34, 9, [S.color, '#ffffff'], 0.6, 0.6); stage.flash(e.x, e.z, S.color, 60, 2.5);
      if (mine) { act = { kind: 'finish', t: 0 }; hud.shout(S.finisher, S.color); if (e.suit === 'stop') { $('view').style.filter = 'grayscale(1) contrast(1.2)'; after(0.98, () => ($('view').style.filter = '')); } }
      fx.sign(e.suit, 0.72, (m, k) => { m.position.set(p.x - Math.cos(e.yaw + 0.75) * 1.2, 1.7, p.z - Math.sin(e.yaw + 0.75) * 1.2); m.rotation.set(0, -e.yaw + 0.82, 0); m.scale.setScalar(3.6 * Math.min(1, k * 6)); m.traverse((o) => { if (o.material) o.material.opacity = Math.min(1, (1 - k) * 3) * 0.85; }); });
      if (e.suit === 'caution') after(0.5, () => fx.sign('caution', 1.05, (m, k) => { const q = Math.min(1, k / 0.48); m.position.set(x + away(0.9)[0], 3.1 + (1 - q * q) * 24, z + away(0.9)[1]); m.rotation.set(0, face, Math.PI); m.scale.setScalar(7.5); m.traverse((o) => { if (o.material) o.material.opacity = k > 0.7 ? (1 - k) / 0.3 : 1; }); }));
      if (e.suit === 'detour') after(0.35, () => fx.sign('detour', 0.68, (m, k) => { m.position.set(x, 0.9 + k * 0.6, z); m.rotation.set(-Math.PI / 2, 0, -k * 22); m.scale.setScalar(6.5 * Math.min(1, k * 6)); m.traverse((o) => { if (o.material) o.material.opacity = 0.8 * Math.min(1, (1 - k) * 6); }); }));
      if (e.suit === 'go') for (let i = 0; i < 4; i++) after(0.7 + i * 0.05, () => { const u = (i + 0.5) / 4; fx.sign('go', 0.5, (m, k) => { m.position.set(e.x + (x - e.x) * u * 1.6, 1.3, e.z + (z - e.z) * u * 1.6); m.rotation.set(0, -e.yaw, -Math.PI / 2); m.scale.setScalar(2.2 + k); m.traverse((o) => { if (o.material) o.material.opacity = 1 - k; }); }); });
      if (e.suit === 'stop') after(0.55, () => fx.sign('stop', 0.6, (m, k) => { m.position.set(x + away(2.4)[0], 2.4, z + away(2.4)[1]); m.rotation.set(0, face, 0); m.scale.setScalar(6.4 - k * 2); m.traverse((o) => { if (o.material) o.material.opacity = Math.min(1, k * 5) * Math.min(1, (1 - k) * 4) * 0.9; }); }));
      break; }
    case 'finished': { const S = SUITS[e.suit]; sound.play('smash', near(e)); sound.play('blast', near(e)); jolt(1.6, e); if (e.id === you.id) freeze(0.16, 0.04); stage.flash(e.x, e.z, S.color, 150, 3); fx.arc(e.x, 1.4, e.z, e.yaw, 5, { wide: 1.5, tilt: 1.3, color: S.color, dur: 0.45 }); fx.burst(e.x, 1.4, e.z, 70, 16, [S.color, '#ffffff', '#ffb03a'], 0.6, 0.8); fx.shatter(e.x, e.z, 14, 10, 1, ['#8f8b84']);
      after(0.34, () => { for (const k of [-1, 0, 1]) fx.bang(e.x + k * 1.6 + away(1.5)[0], 1.3 + Math.abs(k) * 0.3, e.z - k * 1.4 + away(1.5)[1], 2.1); sound.play('blast'); jolt(1); }); break; }
    case 'saved': { sound.play('saved'); hud.shout('District saved', '#12b76a'); slow = 0.25; act = { kind: 'saved', t: 0, yaw: you.yaw }; after(0.45, () => { for (const k of [-1, 0, 1]) fx.bang(you.x + Math.cos(act.yaw + 0.3 + k * 0.5) * 8, 1.6, you.z + Math.sin(act.yaw + 0.3 + k * 0.5) * 8, 2.8); jolt(1); stage.flash(you.x, you.z, '#ffb060', 80, 4); sound.play('blast'); }); after(1.9, () => { slow = 1; if (act?.kind === 'saved') act = null; hud.news('The lift is on its way. Everything left out here knows where you are.'); }); break; }
    case 'end': input.on = false; slow = 1; $('view').style.filter = ''; if (hunt.result === 'out') { sound.play('lift'); let far = 0; act = { kind: 'leave', t: 0, yaw: 0 }; for (let k = 0; k < 24; k++) { const q = k / 24 * Math.PI * 2, d = hunt.city.ray(you.x, you.z, Math.cos(q), Math.sin(q), 20, hunt.city.tall); if (d > far) { far = d; act.yaw = q; } } } else { act = { kind: 'fall', t: 0 }; flash(0.8, '#2a1246'); sound.play('lost'); hud.shout(hunt.saved ? 'Left behind' : 'District lost', '#8a3ff0'); } break;
  }
}
const freezing = () => slow < 0.9;

// ---- the loop

/** Follows you, and once you have an opponent keeps both of you in the picture. */
function watch(dt, you) {
  const m = input.look(dt), foe = mode === 'hunt' && you.foe && you.foe.hp > 0 ? you.foe : null, v = Math.hypot(you.vx, you.vz), ease = (k) => 1 - Math.exp(-k * dt); let want = { dist: 5, side: 0.62, y: 1.4 }; at.x = you.x; at.z = you.z;
  if (foe) {
    const D = HERMITS[foe.kind], d = dist(you, foe), to = d > 0.3 ? Math.atan2(foe.z - you.z, foe.x - you.x) : eye.to ?? 0, near2 = clamp(1.25 - d / 9, 0, 1), turn = (D.boss ? 0.5 : 0.35) + near2 * 0.45, mid = 0.3 + near2 * 0.2, tall = Math.max(0, tallOf(foe) - 2.4), far = 4.3 + Math.min(d, 12) * 0.42 + D.r * 0.5 + tall * 1.15; eye.to = to;
    const mx = lerp(you.x, foe.x, mid), mz = lerp(you.z, foe.z, mid), room = (s) => stage.city.ray(mx, mz, -Math.cos(to - turn * s), -Math.sin(to - turn * s), far, stage.city.tall); eye.swap = Math.max(0, eye.swap - dt); if (!eye.swap && room(eye.hand) < 2.8) { if (room(-eye.hand) > 4.2) eye.hand *= -1; eye.swap = 1.2; } else if (!eye.swap && eye.hand < 0 && room(1) > far - 0.6) { eye.hand = 1; eye.swap = 1.2; } // you on the left, they on the right, unless a house is in the way
    eye.off = clamp(eye.off + m.x, -1.3, 1.3) * Math.exp(-1.1 * dt); eye.yaw += angleDiff(eye.yaw, to - turn * eye.hand + eye.off) * ease(5.5); want = { dist: far, side: 0, y: 1.3 + tall * 0.36 }; eye.pitch += ((D.boss ? 0.12 : 0.15) - eye.pitch) * ease(3) + m.y * 0.5; at.x = mx; at.z = mz; eye.still = 9;
  } else { eye.off = 0; eye.still = m.x || m.y ? 0 : eye.still + dt; eye.yaw += m.x; eye.pitch += m.y; if (eye.still > 1.1 && v > 2) { eye.yaw += angleDiff(eye.yaw, Math.atan2(you.vz, you.vx)) * ease(1.3); eye.pitch += (0.18 - eye.pitch) * ease(1); } }
  eye.pitch = clamp(eye.pitch, -0.12, 0.85); for (const k in want) eye[k] += (want[k] - eye[k]) * ease(4);
}
function frame(dt) {
  t += dt; const live = hunt && (mode === 'hunt' || mode === 'title' || mode === 'over'); if (mode === 'map') { if (!$('world').hidden) globe.draw(war, t); sound.tick(false, 0); return; } if (!live) return;
  const run = dt * (paused ? 0 : slow), you = hunt.players[0], seen = you.state === 'gone' ? hunt.lead() : you; let shot = null, posing = null, k = 1, rise = 0;
  later = later.filter((q) => { q.t -= paused ? 0 : dt; if (q.t <= 0) q.fn(); return q.t > 0; });
  if (mode === 'title') { act.t += dt; const a = act.t * 0.13, wide = innerWidth > innerHeight; shot = { k: 1, yaw: you.yaw + Math.sin(a) * 0.4 - 0.1, pitch: 0.06, dist: wide ? 5.6 : 7.6, y: wide ? 1.4 : 0.5, side: wide ? -2 : 0 }; posing = 'title'; k = act.t / 0.4; }
  else if (act?.kind === 'arrive' && !paused) { arrive(dt); const a = act?.t ?? 9, out = clamp((a - 2.7) / 1, 0, 1), e = 1 - out * out * (3 - 2 * out); if (act) shot = { k: e, yaw: you.yaw + 0.75 - a * 0.28, pitch: 0.1 + a * 0.03, dist: 5.2 + a * 0.3, y: 1.3, side: 0 }; posing = a < 1.25 ? 'ready' : 'signal'; k = a < 1.25 ? a / 0.8 : (a - 1.25) / 0.28; rise = Math.max(0, a - 0.3) ** 2 * 22; }
  if (act?.kind === 'signal' && !paused) { act.t += dt; const u = clamp(act.t / 0.18, 0, 1) * clamp((1.55 - act.t) / 0.3, 0, 1); shot = { k: u, yaw: you.yaw + 0.55 - act.t * 0.3, pitch: act.t < 0.6 ? -0.02 : 0.08, dist: act.t < 0.6 ? 4 : 3.3, y: act.t < 0.6 ? 1.9 : 1.4, side: 0 }; if (act.t > 1.55) act = null; }
  if (act?.kind === 'finish' && !paused) { act.t += dt; const u = clamp(act.t / 0.12, 0, 1) * clamp((1.75 - act.t) / 0.35, 0, 1); shot = { k: u, yaw: you.yaw + (act.t < 0.68 ? 0.75 : 1.35), pitch: act.t < 0.68 ? 0.02 : 0.1, dist: act.t < 0.68 ? 3.4 : 9, y: 1.5, side: 0 }; if (act.t > 1.75) act = null; }
  if (mode === 'hunt' && !act?.kind.match(/arrive|leave|fall/) && !paused) {
    const foe = you.foe && you.foe.hp > 0 ? you.foe : null, ahead = foe && dist(foe, you) > 0.5 ? Math.atan2(foe.z - you.z, foe.x - you.x) : eye.yaw, q = act ? { ...NO_INPUT } : input.order(ahead); if (act) input.once.clear(); over = Math.min(over + run, 0.1); let first = true;
    while (over >= STEP) { over -= STEP; hunt.step(hunt.players.map((p, i) => (bots[i] ? bots[i].step(hunt, STEP) : first ? q : { ...NO_INPUT, mx: q.mx, mz: q.mz, yaw: q.yaw, guard: q.guard }))); first = false; }
    if (first) { for (const n of ['light', 'heavy', 'dodge', 'shoot', 'finisher', 'next', 'lift']) if (q[n]) input.once.add(n); if (q.gadget) input.gadget = q.gadget; }
    const events = hunt.events; hunt.events = []; events.forEach(notice); if (hunt.clock < 10 && Math.ceil(hunt.clock) !== hunt.beep) { hunt.beep = Math.ceil(hunt.clock); sound.play('tick'); }
  }
  if (act?.kind === 'saved') { act.t += dt; const u = clamp(act.t / 0.3, 0, 1) * clamp((1.9 - act.t) / 0.4, 0, 1); posing = 'turned'; k = 1; shot = { k: u, yaw: act.yaw + Math.PI + 0.35, pitch: 0.03, dist: 5, y: 1.35, side: 0 }; } // your back to the blast
  if (act?.kind === 'leave') { act.t += dt; rise = Math.max(0, act.t - 0.25) ** 2 * 11; shot = { k: clamp(act.t / 0.5, 0, 1), yaw: act.yaw, pitch: -0.08 - Math.min(rise, 12) * 0.015, dist: 11, y: 1.6 + Math.min(rise, 16) * 0.7, side: 0 }; if (act.t > 2.1 && mode === 'hunt') endHunt(); } if (act?.kind === 'fall') { act.t += dt; if (act.t > 2.3 && mode === 'hunt') endHunt(); }
  const ahead = paused || act?.kind === 'arrive' ? 0 : Math.min(over, STEP), up = act?.kind === 'leave';
  hunt.players.forEach((p, i) => { const H = heroes[i], still = act?.kind === 'arrive', thrown = hunt.discs.some((d) => d.by === p), calling = p.act?.kind === 'signal' && p.act.t < 0.6; H.update(paused ? 0 : run || dt * 0.0001, { x: p.x + p.vx * ahead, z: p.z + p.vz * ahead, yaw: posing === 'turned' && !i ? act.yaw + Math.PI * clamp(act.t / 0.28, 0, 1) * clamp((1.9 - act.t) / 0.25, 0, 1) : p.yaw, vx: still ? 0 : p.vx, vz: still ? 0 : p.vz, state: p.state, act: p.act, guard: p.guard > 0, fight: !!p.foe, posing: posing === 'turned' && i ? null : posing, k, tool: p.armed && !calling ? 'signal' : p.hand.id, gun: p.gun.id, bare: thrown || calling || (still && act.t < 1.25) }); H.root.visible = H.scarf.visible = !(up && hunt.aboard.includes(p) && rise > 45); if (up && hunt.aboard.includes(p)) H.root.position.y = rise; const off = still && act.t < 1.25; H.main.color.set(off ? '#3b3a40' : SUITS[p.suit].color); H.coat.color.set(off ? '#3b3a40' : '#ffffff'); });
  for (const e of hunt.foes) e.born ??= hunt.time < 0.2 ? -9 : t; watch(paused ? 0 : dt, seen); if (mode === 'title' || shot?.k > 0.5) { at.x = act?.kind === 'finish' && act.t > 0.68 && you.act?.foe ? (you.x + you.act.foe.x) / 2 : seen.x; at.z = act?.kind === 'finish' && act.t > 0.68 && you.act?.foe ? (you.z + you.act.foe.z) / 2 : seen.z; }
  horde.update(hunt.foes, t, ahead, paused ? 0 : run || dt * 0.0001, seen); fx.update(paused ? 0 : run, hunt, ahead); fx.points.material.uniforms.uScale.value = stage.gl.domElement.height * 1.05;
  lift.update(act?.kind === 'arrive' ? { state: 'here', x: hunt.start.x, z: hunt.start.z, on: 0, up: rise } : up ? { ...hunt.lift, on: 0, up: rise } : hunt.lift, t, HUNT.board); if (act?.kind === 'arrive' && rise > 40) lift.root.visible = false;
  if (mode !== 'title') stage.light(hunt.hold()); if (!paused || shot) stage.frame(dt, at, eye, shot); stage.draw();
  if (mode === 'hunt') { hud.update(hunt, stage); $('view').style.cursor = 'none'; if (input.touch) input.show(); } else $('view').style.cursor = '';
  let heat = 0; if (mode === 'hunt') { heat = clamp(0.14 + (you.foe ? 0.36 + (HERMITS[you.foe.kind].boss ? 0.4 : 0) : 0) + (you.armed ? 0.22 : 0) + (hunt.lift.state !== 'gone' ? 0.25 : 0) + (hunt.clock < 60 ? 0.2 : 0), 0, 1); } sound.tick(mode === 'hunt' && !paused, heat);
}
let lockedAt = 0;
function pause(v) { if (mode !== 'hunt' || act?.kind === 'leave' || act?.kind === 'fall') return; paused = v; $('pause').hidden = !v; input.on = !v; input.rest(); if (v) document.exitPointerLock?.(); else input.catch(); $('mute').textContent = prefs.mute ? 'Sound is off' : 'Sound is on'; $('quality').textContent = prefs.low ? 'Drawing: light (reload to change)' : 'Drawing: full (reload to change)'; }
$('menu').onclick = () => pause(true); $('resume').onclick = () => pause(false); $('mute').onclick = () => { prefs.mute = !prefs.mute; store.set('prefs', prefs); sound.mute(prefs.mute); pause(true); }; $('quality').onclick = () => { prefs.low = !prefs.low; store.set('prefs', prefs); pause(true); };
$('quit').onclick = () => { pause(false); $('pause').hidden = true; hunt.end('lost', 'You walked away.'); hunt.events.length = 0; notice({ type: 'end' }); };
$('play').onclick = () => { sound.start(); sound.play('tap'); if (!war || war.over) { war = War.newWar(world); store.set('war', war); } openMap(); }; $('again').onclick = () => { if ($('again').dataset.sure) { war = War.newWar(world); store.set('war', war); sound.start(); openMap(); } else { $('again').dataset.sure = 1; $('again').textContent = 'Give up this war? Press again'; } };
addEventListener('keydown', (e) => { if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) pause(!paused); }); document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && mode === 'hunt' && !paused && input.on && !input.padUsed && performance.now() - lockedAt > 400) pause(true); lockedAt = performance.now(); }); addEventListener('resize', () => stage.resize()); document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'hunt') pause(true); });

let last = performance.now(); const loop = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!window.__still) { if (mode === 'hunt' && !paused && !document.hidden) stage.pace(now); else stage.pace(0); frame(dt); } requestAnimationFrame(loop); };
self.claude?.hot?.snapshot?.(() => ({ war })); const boot = async (d) => { if (d?.war && !war) war = War.load(d.war); await title(); requestAnimationFrame(loop); };
if (self.claude?.hot?.ready) self.claude.hot.ready(boot); else boot(self.claude?.hot?.data);
window.__game = { eye, frame, notice, go, openMap, title, get hunt() { return hunt; }, get war() { return war; }, set war(v) { war = v; }, War, world, input, Bot, STEP, stage, fx, set mode(v) { mode = v; }, get act() { return act; }, bot(skill = 0.7) { bots[0] = skill ? new Bot(0, { skill, lead: true }) : null; }, tabTo, refresh };
