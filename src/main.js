import * as THREE from 'three';
import { AREAS } from './areas.js';
import { Bot } from './bot.js';
import * as War from './campaign.js';
import { City } from './city.js';
import { DEPOT, GADGETS, HUNT, PALE, SUITS, TOOLS, markDamage, markPrice } from './data.js';
import { Fx } from './fx.js';
import { Hero, Horde, Lift } from './actors.js';
import { Hud, PLAN } from './hud.js';
import { Hunt, STEP } from './hunt.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { Stage, paintGround } from './stage.js';
import { WorldMap } from './worldmap.js';
import { suitArt, toolArt } from './art.js';
import { clamp, dist } from './util.js';

const $ = (id) => document.getElementById(id), KEY = 'earth-extraction', esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const store = { get(k) { try { return JSON.parse(localStorage.getItem(`${KEY}-${k}`)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(`${KEY}-${k}`, JSON.stringify(v)); } catch { /* private window: the war lasts as long as the page */ } } };
const world = await (await fetch('maps/world.json')).json(), maps = {};
const mapOf = async (id) => (maps[id] ||= await (await fetch(`maps/${id}.json`)).json());

const coarse = matchMedia('(pointer: coarse)').matches, prefs = { low: coarse, mute: false, ...store.get('prefs') };
const stage = new Stage($('view'), prefs.low), fx = new Fx(stage.scene, prefs.low), horde = new Horde(stage.scene), lift = new Lift(stage.scene), halo = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.12, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false })), input = new Input($('view')), sound = new Sound(), hud = new Hud(input);
stage.scene.add(halo); halo.position.y = 0.1; sound.mute(prefs.mute); let war = store.get('war'); if (war?.v !== 1 || war.areas?.length !== AREAS.length) war = null;
let mode = 'title', hunt = null, heroes = [], bots = [], act = null, later = [], slow = 1, over = 0, t = 0, paused = false, globe = null, chosen = null;

const show = (id) => { for (const s of ['title', 'map', 'report']) $(s).hidden = s !== id; $('credit').hidden = !(id === 'title' || id === 'map'); if (id) $('hud').hidden = true; };
stage.toScreen = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(stage.cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, behind: v.z > 1 }; };
const after = (sec, fn) => later.push({ t: sec, fn });
const flash = (k, color = '#fff') => { const f = $('flash'); f.style.background = color; f.style.transition = 'none'; f.style.opacity = k; void f.offsetWidth; f.style.transition = 'opacity .5s'; f.style.opacity = 0; };

// ---- into a district

async function enter(i, crew, seed, threat, perks = {}) {
  const look = AREAS[i], city = new City(await mapOf(look.id)); fx.clear(); later = [];
  hunt = new Hunt(city, { seed, threat, boss: look.boss, crew, perks }); hunt.area = i; stage.build(city, look);
  for (const h of heroes) { stage.scene.remove(h.root, h.scarf); } heroes = hunt.players.map((p) => { const h = new Hero(p.suit); stage.scene.add(h.root, h.scarf); return h; });
  bots = hunt.players.map((p, n) => (p.bot ? new Bot(n, { skill: crew[n].skill ?? 0.5 }) : null)); over = 0; slow = 1; stage.zoom = 1; const p = hunt.players[0]; stage.focus.set(p.x, 0, p.z); stage.look.set(0, 0, 0);
}

/** The title: a suit striking a pose in a street somewhere. */
async function title() {
  mode = 'title'; show('title'); $('play').textContent = war && !war.over ? `Continue, night ${war.night}` : 'Start the war'; $('again').hidden = !war || !!war.over;
  $('keys').innerHTML = coarse ? '<b>Left thumb</b> runs, <b>right thumb</b> aims and fires. Better with the phone on its side.' : '<b>WASD</b> run, <b>mouse</b> aim and fire, <b>Space</b> dash, <b>F</b> or right button finisher, <b>Q</b> swap, <b>R</b> reload, <b>1 2 3</b> gadgets, <b>L</b> call the lift. A gamepad works too.';
  const suits = Object.keys(SUITS), kind = war?.suit || suits[Math.floor(Math.random() * 4)], places = ['tokyo', 'paris', 'saopaulo', 'istanbul', 'buenosaires', 'london'], place = places[Math.floor(Math.random() * places.length)]; await enter(AREAS.findIndex((a) => a.id === place), [{ name: 'You', suit: kind, tools: [{ id: 'rivet', mk: 1 }], gadgets: {} }], 7, 1);
  hunt.pale = []; const r = hunt.r, p = hunt.players[0]; stage.light(0.35); act = { kind: 'title', t: 0 }; for (let i = 0; i < 9; i++) { const q = hunt.near({ x: p.x - 9, z: p.z - 9 }, 9); if (dist(q, p) > 5) hunt.add(['skitter', 'gargler', 'bulwark', 'choir', 'skitter'][i % 5], q, false, { yaw: Math.atan2(p.z - q.z, p.x - q.x), awake: true, cd: 9 }); }
}

async function go(i) {
  sound.start(); const a = War.threat(war, world, i); $('credit').hidden = true; await enter(i, War.party(war), war.seed + war.night * 101 + i, a, { winch: war.depot.winch || 0, survey: war.depot.survey || 0 });
  mode = 'hunt'; show(null); hud.open(hunt, maps[AREAS[i].id]); hud.update(hunt, stage); act = { kind: 'arrive', t: 0 }; stage.light(1); $('hud').classList.add('busy'); hud.card(AREAS[i].city, AREAS[i].place); $('touch').hidden = !input.touch; document.body.classList.toggle('touch', input.touch); input.once.clear(); input.on = true; sound.play('lift');
}

/** The change: the lift leaves, the lamp on the belt goes off, and the suit is there. */
function arrive(dt) {
  const a = act, was = a.t; a.t += dt * (input.hit('Space', 'Finish') || input.mouse.down || input.sticks.L || input.sticks.R ? 60 : 1); input.once.clear(); const at = (s) => was < s && a.t >= s, p = hunt.players[0], S = SUITS[p.suit];
  if (at(1.25)) { flash(0.85, '#fff6d8'); sound.play('change'); stage.flash(p.x, p.z, S.color, 90, 2); for (const q of hunt.players) { const c = SUITS[q.suit].color; fx.burst(q.x, 1.2, q.z, 60, 11, [c, '#ffffff', c], 0.55, 0.9, 1, -4); fx.sign(q.suit, 0.75, (m, k) => { m.position.set(q.x - Math.cos(q.yaw) * 0.9, 1.5, q.z - Math.sin(q.yaw) * 0.9); m.rotation.y = -q.yaw + Math.PI / 2; m.scale.setScalar(1 + k * 5.5); m.traverse((o) => { if (o.material) o.material.opacity = (1 - k) * 0.9; }); }); } }
  if (a.t > 3.7) { act = null; $('hud').classList.remove('busy'); hud.card(); hud.news(input.touch ? 'Clear the district before the clock runs out.' : 'Clear the district before the clock runs out. L calls the lift early.'); }
}

function endHunt() {
  const h = hunt; mode = 'over'; input.on = false; const rep = War.settleNight(war, world, h.area, h); store.set('war', war); $('hud').hidden = true; sound.play(rep.out ? 'good' : 'lost');
  const a = AREAS[rep.area], row = (l, r, c = '') => `<tr class="${c}"><td>${esc(l)}</td><td>${r}</td></tr>`, list = (q) => q.map((i) => AREAS[i].city).join(', ');
  $('report').innerHTML = `<div class="sheet ${rep.saved ? '' : 'bad'}"><h2>${esc(a.city)} ${rep.saved ? 'is saved' : 'went pale'}</h2><p>${esc(rep.why)}</p><table>${rep.lines.map((l) => row(l[0], l[1] ? `+${l[1]}` : 'back')).join('')}${rep.lost.map((n) => row(`${n}`, 'lost')).join('')}${rep.gone.map((n) => row(`${n} did not come home`, '')).join('')}${row(`${rep.kills} shattered in ${Math.floor(rep.time / 60)}:${String(rep.time % 60).padStart(2, '0')}`, '')}${row('Pay', `+${rep.pay}`, 'sum')}</table>${rep.fell.length ? `<p>While you were away, ${esc(list(rep.fell))} fell with nobody there.</p>` : ''}<p>${War.count(war, 'saved')} saved, ${War.count(war, 'pale')} pale. At ${War.LOST_AT} pale the world is theirs.</p><button class="go" id="on">${war.over ? 'How it ended' : `On to night ${war.night}`}</button></div>`;
  $('report').hidden = false; $('on').onclick = () => { sound.play('tap'); if (war.over) ending(); else openMap(); };
}
function ending() {
  const won = war.over === 'won', saved = War.count(war, 'saved'); $('report').innerHTML = `<div class="sheet ${won ? '' : 'bad'}"><h2>${won ? 'Morning' : 'Everything is white'}</h2><p>${won ? `Every district has been decided, and ${saved} of 24 are still ours. The lift stops running. You keep the scarf.` : `${War.LOST_AT} districts have gone pale. The lift goes up without anyone in it.`}</p><table><tr><td>Nights</td><td>${war.night - 1}</td></tr><tr><td>Saved</td><td>${saved}</td></tr><tr><td>Shattered</td><td>${war.stats.kills}</td></tr></table><button class="go" id="on">Start a new war</button></div>`; $('on').onclick = () => { war = War.newWar(world); store.set('war', war); openMap(); };
}

// ---- between nights

function openMap(tab = 'world') {
  mode = 'map'; hunt = null; paused = false; show('map'); chosen = null; const live = AREAS.map((a, i) => i).filter((i) => war.areas[i].state === 'claimed').sort((a, b) => war.areas[a].fuse - war.areas[b].fuse); chosen = live[0] ?? AREAS.findIndex((a, i) => War.playable(war, i)); globe ||= new WorldMap($('globe'), world, (i) => { chosen = i; sound.play('tap'); brief(); }); tabTo(tab); refresh();
}
function tabTo(id) { for (const s of ['world', 'depot', 'crew']) $(s).hidden = s !== id; document.querySelectorAll('nav button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === id)); }
function refresh() {
  store.set('war', war); const order = ['saved', 'open', 'claimed', 'pale'];
  $('pay').textContent = `¤ ${war.pay}`; $('tally').innerHTML = `<span>Night ${war.night}</span><div class="strip" title="Saved, undecided, claimed, pale">${war.areas.map((a) => a.state).sort((a, b) => order.indexOf(a) - order.indexOf(b)).map((s) => `<i class="${s}"></i>`).join('')}</div><span>${War.count(war, 'saved')} saved, ${War.count(war, 'pale')}/${War.LOST_AT} pale</span>`;
  brief(); depot(); crew();
}
const nights = (n) => (n === 1 ? 'tonight or never' : `falls in ${n} nights`);
async function brief() {
  const live = AREAS.map((a, i) => i).filter((i) => war.areas[i].state === 'claimed').sort((a, b) => war.areas[a].fuse - war.areas[b].fuse); globe.pick = chosen;
  $('claims').innerHTML = live.map((i) => `<button data-i="${i}" class="${war.areas[i].fuse === 1 ? 'last' : ''}" aria-pressed="${i === chosen}">${esc(AREAS[i].city)}<small>${nights(war.areas[i].fuse)}</small></button>`).join(''); $('claims').querySelectorAll('button').forEach((b) => (b.onclick = () => { chosen = +b.dataset.i; sound.play('tap'); brief(); }));
  const i = chosen, a = AREAS[i], q = war.areas[i], th = War.threat(war, world, i), can = War.playable(war, i), say = { open: 'Quiet for now. No claim here yet.', saved: 'Saved. The lamps are on.', claimed: `Claimed by the Pale: ${nights(q.fuse)}.`, pale: 'Gone pale. You can take it back, but they are dug in.' }[q.state], party = War.party(war);
  $('brief').innerHTML = `<h2>${esc(a.city)}<small>${esc(a.place)}</small></h2><canvas width="640" height="420" aria-label="Street plan"></canvas><p>${say}</p>${can ? `<dl><dt>Threat</dt><dd class="pips">${th} of 10</dd><dt>Boss</dt><dd>${PALE[a.boss].name}</dd><dt>Pay when saved</dt><dd>${War.reward(th, q.state === 'pale')}</dd><dt>You carry</dt><dd>${party[0].tools.map((w) => TOOLS[w.id].name).join(', ')}</dd>${party.length > 1 ? `<dt>With you</dt><dd>${esc(party.slice(1).map((c) => c.name).join(', '))}</dd>` : ''}</dl><button class="go">${q.state === 'pale' ? 'Take it back' : 'Go tonight'}</button>` : ''}`;
  const b = $('brief').querySelector('.go'); if (b) b.onclick = () => { b.disabled = true; b.textContent = 'The lift is moving...'; setTimeout(() => go(i), 30); };
  const cv = $('brief').querySelector('canvas'), json = await mapOf(a.id); if (chosen !== i || !cv.isConnected) return; const plan = paintGround(json, 900, { ...PLAN, pave: '#0a4796', road: '#6fa3e0', paths: '#3f78c0', house: '#f7f4ea', water: '#06285a', grass: '#0f7f58' }), k = 900 / 430; cv.getContext('2d').drawImage(plan, (215 - 150) * k, (215 - 98) * k, 300 * k, 197 * k, 0, 0, 640, 420);
}
function depot() {
  const bar = (n, v) => `<span>${n}</span><i><b style="width:${Math.round(clamp(v, 0.04, 1) * 100)}%"></b></i>`, power = (T, mk) => { const d = T.dmg * markDamage(mk); return T.kind === 'beam' ? d : d * (T.pellets || 1) * T.rate; };
  const stats = (id, mk) => { const T = TOOLS[id]; return `<div class="stats">${bar('Power', power(T, mk) / 330)}${bar('Reach', T.range / 60)}</div>`; }, btn = (act, id, text, on, buy) => `<button data-act="${act}" data-id="${id}" ${on ? '' : 'disabled'} class="${buy ? 'buy' : ''}">${text}</button>`;
  const mine = war.tools.map((q) => { const T = TOOLS[q.id], on = war.carry.includes(q.uid); return `<div class="item mine ${on ? 'on' : ''}"><h3>${T.name} mk ${q.mk}<span>${on ? 'Carried' : ''}</span></h3>${toolArt(q.id)}${stats(q.id, q.mk)}<div class="grow"></div><div class="row">${btn('carry', q.uid, on ? 'Leave' : 'Carry', true)}${q.mk < 3 ? btn('mark', q.uid, `Mk ${q.mk + 1}: ${markPrice(q.id, q.mk)}`, war.pay >= markPrice(q.id, q.mk), true) : ''}${btn('sell', q.uid, `Sell ${War.sellPrice(q)}`, true)}</div></div>`; }).join('');
  $('depot').innerHTML = `<div class="shelf"><h2>Your tools</h2><p>You carry two. If you do not come home, what you carried is gone. The rivet gun is free and fills an empty hand.</p><div class="goods">${mine || '<div class="item mine"><h3>Rivet gun<span>Free</span></h3>' + toolArt('rivet') + stats('rivet', 1) + '<p>All you have so far.</p></div>'}</div></div>
    <div class="shelf"><h2>Tools for sale</h2><div class="goods">${Object.entries(TOOLS).filter(([, T]) => T.price).map(([id, T]) => `<div class="item"><h3>${T.name}<span>${T.price}</span></h3>${toolArt(id)}${stats(id, 1)}<p>${T.note}</p><div class="grow"></div>${btn('tool', id, 'Buy', war.pay >= T.price, true)}</div>`).join('')}</div></div>
    <div class="shelf"><h2>Gadgets</h2><div class="goods">${Object.entries(GADGETS).map(([id, g]) => `<div class="item"><h3>${g.name}<span>${war.gadgets[id] || 0} of ${g.most}</span></h3><p>${g.note}</p><div class="grow"></div>${btn('gadget', id, (war.gadgets[id] || 0) >= g.most ? 'Full' : `Buy one: ${g.price}`, war.pay >= g.price && (war.gadgets[id] || 0) < g.most, true)}</div>`).join('')}</div></div>
    <div class="shelf"><h2>Suits</h2><p>A suit is yours for good. It always comes back, with or without you.</p><div class="goods">${Object.entries(SUITS).map(([id, s]) => { const own = war.suits.includes(id), on = war.suit === id; return `<div class="item ${own ? 'mine' : ''} ${on ? 'on' : ''}"><h3>${s.name}<span>${own ? '' : s.price}</span></h3>${suitArt(id)}<div class="stats">${bar('Health', s.hp / 160)}${bar('Speed', (s.speed - 4.5) / 3.5)}</div><p>${s.gift}</p><p><b>${s.finisher}.</b> ${s.move}</p><div class="grow"></div>${btn('suit', id, on ? 'Worn tonight' : own ? 'Wear' : 'Buy', !on && (own || war.pay >= s.price), !own)}</div>`; }).join('')}</div></div>
    <div class="shelf"><h2>The depot itself</h2><p>These stay, whatever happens out there.</p><div class="goods">${Object.entries(DEPOT).map(([id, d]) => { const n = war.depot[id] || 0, price = d.price[n]; return `<div class="item ${n ? 'mine' : ''}"><h3>${d.name}<span>${n} of ${d.price.length}</span></h3><p>${d.note}</p><div class="grow"></div>${btn('depot', id, price ? `Build: ${price}` : 'Finished', price && war.pay >= price, true)}</div>`; }).join('')}</div></div>`;
}
function crew() {
  const card = (c, act, text, on, buy) => `<div class="item ${act === 'bring' ? 'mine' : ''} ${war.hands.includes(c.id) ? 'on' : ''}"><h3>${esc(c.name)}<span>${act === 'hire' ? c.price : `${c.nights} nights`}</span></h3>${suitArt(c.suit)}<p>${SUITS[c.suit].name} suit, ${TOOLS[c.tool].name.toLowerCase()}. ${c.skill < 0.5 ? 'New at this.' : c.skill < 0.65 ? 'Has done this before.' : 'Hardly ever misses.'}</p><div class="grow"></div><button data-act="${act}" data-id="${c.id}" ${on ? '' : 'disabled'} class="${buy ? 'buy' : ''}">${text}</button></div>`;
  $('crew').innerHTML = `<div class="shelf"><h2>Your crew</h2><p>Up to two come along. They can lift you up when you fall, and you can lift them. Whoever is not on the lift when it leaves is gone.</p><div class="goods">${war.crew.map((c) => card(c, 'bring', war.hands.includes(c.id) ? 'Stay home' : 'Bring along', true)).join('') || '<div class="item"><p>Nobody yet. You go alone.</p></div>'}</div></div><div class="shelf"><h2>Looking for work tonight</h2><div class="goods">${war.looking.map((c) => card(c, 'hire', 'Hire', war.pay >= c.price && war.crew.length < 4, true)).join('')}</div></div>`;
}
$('map').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; if (b.dataset.tab) { sound.play('tap'); tabTo(b.dataset.tab); return; } const { act: what, id } = b.dataset; if (!what) return;
  const ok = { tool: () => War.buyTool(war, id), mark: () => War.markUp(war, +id), sell: () => War.sellTool(war, +id), carry: () => War.carry(war, +id), gadget: () => War.buyGadget(war, id), suit: () => War.buySuit(war, id), depot: () => War.buyDepot(war, id), hire: () => War.hire(war, +id), bring: () => War.bring(war, +id) }[what](); sound.play(ok ? (b.classList.contains('buy') ? 'good' : 'tap') : 'no');
  const box = $(what === 'hire' || what === 'bring' ? 'crew' : 'depot'), y = box.scrollTop; refresh(); box.scrollTop = y;
});

// ---- what happens, seen and heard

const near = (e) => { const p = hunt.players[0]; return clamp(1.15 - Math.hypot(e.x - p.x, e.z - p.z) / 52, 0, 1); }, jolt = (k, e) => { stage.shake = Math.min(1.6, Math.max(stage.shake, k * (e ? near(e) : 1))); };
function notice(e) {
  const you = hunt.players[0];
  switch (e.type) {
    case 'fire': { sound.play(e.tool, near(e)); if (e.who === 0) jolt({ salter: 0.24, driver: 0.42, mortar: 0.3, transit: 0.4 }[e.tool] || 0.07); const c = Math.cos(e.yaw), s = Math.sin(e.yaw); stage.flash(e.x + c, e.z + s, '#ffd08a', e.tool === 'salter' || e.tool === 'mortar' ? 26 : 11, 1.6); fx.burst(e.x + c * 0.5, 1.15, e.z + s * 0.5, 3, 5, '#ffcf7a', 0.4, 0.13, 0.4, 0);
      if (e.tool === 'transit') { fx.line(e.x, e.z, e.x + c * e.len, e.z + s * e.len, 1.2, 0.34, '#ff5147', 0.35); fx.line(e.x, e.z, e.x + c * e.len, e.z + s * e.len, 1.2, 0.12, '#ffffff', 0.22); }
      if (e.tool === 'driver') for (let i = -6; i <= 6; i++) { const a = e.yaw + i * 0.15; fx.spark(e.x, 0.8, e.z, Math.cos(a) * 26, 1.5, Math.sin(a) * 26, i % 2 ? '#ffc21a' : '#ffffff', 0.9, 0.22, 0, 3); } break; }
    case 'charge': case 'reload': case 'spit': case 'sing': case 'wake': case 'dash': sound.play(e.type, near(e)); if (e.type === 'dash') fx.burst(e.x, 0.3, e.z, 9, 4, '#e8e2d4', 0.8, 0.35, 0.3, 0); break;
    case 'loaded': if (e.id === you.id) sound.play('loaded'); break;
    case 'hit': sound.play('hit', near(e)); fx.burst(e.x, 1.1, e.z, 4, 6, ['#ffffff', '#c9a8ff'], 0.3, 0.25); break;
    case 'spark': sound.play('spark', near(e)); fx.burst(e.x, 1.1, e.z, 3, 5, e.pale ? '#b07bff' : '#ffd08a', 0.28, 0.22); break;
    case 'clink': sound.play('clink', near(e)); fx.burst(e.x + Math.cos(e.yaw), 1.3, e.z + Math.sin(e.yaw), 3, 7, '#ffffff', 0.3, 0.2); break;
    case 'shatter': { const D = PALE[e.kind]; sound.play('shatter', near(e)); if (D.boss) { for (let i = 0; i < 7; i++) after(i * 0.13, () => { const x = e.x + (Math.random() - 0.5) * 6, z = e.z + (Math.random() - 0.5) * 6; fx.bang(x, 1 + Math.random() * 4, z, 3.4); fx.shatter(x, z, 22, 10, 5); stage.flash(x, z, '#ffb060', 60, 4); sound.play('blast'); jolt(1.1); }); slow = 0.3; after(0.5, () => (slow = 1)); break; } fx.shatter(e.x, e.z, { skitter: 9, root: 46, bulwark: 26 }[e.kind] || 15, 4 + D.r * 2.2, 1 + D.r); fx.burst(e.x, 1, e.z, 8 + D.weight * 3, 6, ['#c9a8ff', '#ffffff', '#a06bff'], 0.5, 0.5); if (e.kind === 'root') { sound.play('blast', near(e)); jolt(0.7, e); hud.news('A root is out.'); } break; }
    case 'blast': sound.play('blast', near(e)); jolt(0.8, e); fx.bang(e.x, 0.8, e.z, e.r * 0.8); fx.burst(e.x, 0.6, e.z, 26, 13, ['#ffb03a', '#fff1c4', '#ff5a1f'], 0.6, 0.6); stage.flash(e.x, e.z, '#ffa050', 70, 3); break;
    case 'splat': sound.play('splat', near(e)); fx.burst(e.x, 0.3, e.z, 18, 8, ['#b07bff', '#e6d6ff'], 0.6, 0.45); break;
    case 'strike': sound.play(e.stab ? 'hit' : 'slam', near(e)); jolt(e.stab ? 0.2 : 0.4, e); fx.burst(e.x, 0.2, e.z, e.stab ? 8 : 18, 9, ['#e8e2d4', '#c9a8ff'], 0.7, 0.4, 1.4); if (e.stab) fx.line(e.x, e.z, e.x + 0.01, e.z, 3, 6, '#ffffff', 0.12); break;
    case 'slam': case 'thud': sound.play('slam', near(e)); jolt(e.type === 'slam' ? 1 : 0.35, e); fx.burst(e.x, 0.3, e.z, e.big ? 40 : 18, 12, ['#d8d0c2', '#ffffff'], 0.9, 0.6, 0.5, -3); break;
    case 'jump': sound.play('dash', near(e)); break;
    case 'ambush': sound.play('ambush', near(e)); fx.burst(e.x, 4, e.z, 14, 5, '#b07bff', 0.5, 0.5); if (near(e) > 0.7) hud.news('That was not a street lamp.'); break;
    case 'rise': fx.burst(e.x, 0.2, e.z, 9, 4, ['#ffffff', '#b07bff'], 0.6, 0.6, 2); break;
    case 'ouch': if (e.id === you.id) { sound.play('ouch'); jolt(0.5); flash(Math.min(0.4, 0.12 + e.dmg * 0.008), '#c8102e'); } fx.burst(e.x, 1.2, e.z, 7, 6, ['#ff5147', '#ffffff'], 0.4, 0.3); break;
    case 'down': hud.news(e.id === you.id ? 'You are down. Your crew has 18 seconds.' : `${e.name} is down. Stand close to help.`); sound.play('lost'); break;
    case 'gone': if (e.id !== you.id) hud.news(`${e.name} is lost.`); break; case 'revive': sound.play('good'); fx.burst(e.x, 0.5, e.z, 24, 5, ['#3dffc0', '#ffffff'], 0.5, 0.7, 2, 2); break;
    case 'pick': if (e.id === you.id) sound.play(e.worth > 50 || e.kind !== 'core' ? 'good' : 'pick'); fx.burst(e.x, 0.8, e.z, 5, 3, e.kind === 'core' ? '#3dffc0' : '#ffffff', 0.35, 0.35); break;
    case 'cache': sound.play('good'); hud.news('A road crew left supplies here.'); break;
    case 'gadget': sound.play('good', near(e)); if (e.gadget === 'medkit') fx.burst(e.x, 0.4, e.z, 20, 4, ['#ffffff', '#ff8a80'], 0.5, 0.7, 2, 2); break;
    case 'clock': sound.play('alarm'); hud.news(e.at === 60 ? 'One minute left.' : e.at === HUNT.lastCall ? (hunt.saved ? 'Get to the lift.' : `Last call: ${input.touch ? 'press Lift' : 'L calls the lift'} now, or stay behind.`) : 'Ten seconds.'); break;
    case 'boss': sound.play('alarm'); hud.shout(PALE[e.kind].name, '#8a5cff'); jolt(0.6); break;
    case 'lift': sound.play('lift'); if (e.state === 'coming') { if (!hunt.saved) hud.news('Lift called. Leave now and the district is theirs.'); } else { jolt(0.8, e); fx.burst(e.x, 0.2, e.z, 34, 10, ['#e8e2d4', '#ffc21a'], 0.9, 0.7, 0.4, -2); hud.news('The lift is down. Stand in it.'); } break;
    case 'finisher': { const S = SUITS[e.suit], who = hunt.players.find((p) => p.id === e.id); sound.play('finisher', near(e)); fx.burst(e.x, 1, e.z, 34, 12, [S.color, '#ffffff'], 0.6, 0.6); stage.flash(e.x, e.z, S.color, 60, 3);
      if (e.id === you.id) { hud.shout(S.finisher, S.color); slow = 0.22; stage.zoom = 0.62; after(0.62, () => { slow = 1; stage.zoom = 1; }); }
      const c = Math.cos(e.yaw), s = Math.sin(e.yaw), s2 = hunt.signs.at(-1), w = hunt.whirls.at(-1);
      if (e.suit === 'caution' && s2) fx.sign('caution', 0.95, (m, k) => { const q = Math.min(1, k / 0.79); m.position.set(s2.x, 0.3 + (1 - q) ** 1 * 26 * (1 - q * q), s2.z); m.rotation.set(-Math.PI / 2 * (0.2 + 0.8 * q), 0, k * 2); m.scale.setScalar(10); m.traverse((o) => { if (o.material) o.material.opacity = k > 0.8 ? (1 - k) * 5 : 0.95; }); });
      if (e.suit === 'stop') fx.sign('stop', 0.9, (m, k) => { m.position.set(e.x, 0.4 + k * 1.2, e.z); m.rotation.set(-Math.PI / 2, 0, 0); m.scale.setScalar(2 + 31 * (1 - (1 - k) ** 3)); m.traverse((o) => { if (o.material) o.material.opacity = (1 - k) * 0.7; }); });
      if (e.suit === 'go') { const len = who.rush ? who.rush.t * 96 : 20; for (let i = 0; i < 5; i++) after(i * 0.03, () => { const x = e.x + c * len * (i + 0.5) / 5, z = e.z + s * len * (i + 0.5) / 5; fx.sign('go', 0.6, (m, k) => { m.position.set(x, 0.4, z); m.rotation.set(-Math.PI / 2, 0, -e.yaw - Math.PI / 2); m.scale.setScalar(4 + k * 1.5); m.traverse((o) => { if (o.material) o.material.opacity = (1 - k) * 0.95; }); }); fx.bang(x, 1, z, 2.4, ['#e9fff4', '#4dffa8']); }); fx.line(e.x, e.z, e.x + c * len, e.z + s * len, 1.1, 1.3, '#d8ffea', 0.5); }
      if (e.suit === 'detour' && w) fx.sign('detour', 3, (m, k) => { m.position.set(w.x, 0.35, w.z); m.rotation.set(-Math.PI / 2, 0, -k * 26); m.scale.setScalar(w.r * 1.75 * Math.min(1, k * 8)); m.traverse((o) => { if (o.material) o.material.opacity = 0.55 * Math.min(1, (1 - k) * 8); }); });
      after(1.15, () => { if (who.state === 'up') { fx.bang(who.x - Math.cos(who.yaw) * 4, 1.4, who.z - Math.sin(who.yaw) * 4, 3.6); jolt(0.5); sound.play('blast', 0.6); } }); break; }
    case 'signfall': jolt(1.5, e); fx.shatter(e.x, e.z, 20, 14, 1); break;
    case 'saved': { sound.play('saved'); hud.shout('District saved', '#12b76a'); slow = 0.25; stage.zoom = 0.6; you.pose = -5; act = { kind: 'saved', t: 0 }; after(0.45, () => { for (const k of [-1, 0, 1]) fx.bang(you.x - Math.cos(you.yaw + k * 0.7) * 5, 1.5, you.z - Math.sin(you.yaw + k * 0.7) * 5, 4.2); jolt(1); stage.flash(you.x, you.z, '#ffb060', 80, 4); sound.play('blast'); }); after(0.9, () => { slow = 1; stage.zoom = 1; act = null; hud.news('The lift is on its way. Everything left out here knows where you are.'); }); break; }
    case 'end': input.on = false; if (hunt.result === 'out') { sound.play('lift'); act = { kind: 'leave', t: 0 }; } else { act = { kind: 'fall', t: 0 }; flash(0.9, '#f3edf7'); sound.play('lost'); hud.shout(hunt.saved ? 'Left behind' : 'District lost', '#6d6379'); } break;
  }
}

// ---- the loop

const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.1), ray = new THREE.Raycaster(), hitAt = new THREE.Vector3(), aimAt = { x: 0, z: 0 };
function frame(dt) {
  t += dt; const live = hunt && (mode === 'hunt' || mode === 'title' || mode === 'over'); if (mode === 'map') { if (!$('world').hidden) globe.draw(war, t); sound.tick(false, 0); return; } if (!live) return;
  const run = dt * (paused ? 0 : slow), you = hunt.players[0]; let shot = null, posing = null, k = 1, rise = 0;
  later = later.filter((q) => { q.t -= paused ? 0 : dt; if (q.t <= 0) q.fn(); return q.t > 0; });
  if (mode === 'title') { act.t += dt; const a = act.t * 0.13, side = innerWidth > innerHeight ? -2.1 : 0; shot = { k: 1, yaw: you.yaw + Math.sin(a) * 0.55 - 0.35, pitch: 0.13, dist: innerWidth > innerHeight ? 6.4 : 8, y: innerWidth > innerHeight ? 1.35 : 0.4, side }; posing = 'signal'; k = act.t / 0.4; if (Math.random() < dt * 1.2) fx.burst(you.x - 6 + Math.random() * 4, 0.3, you.z - 4 + Math.random() * 8, 8, 5, ['#ffb03a', '#ff5a1f'], 0.4, 1.4, 2, 1); }
  else if (act?.kind === 'arrive' && !paused) { arrive(dt); const a = act?.t ?? 9, out = clamp((a - 2.7) / 1, 0, 1), e = 1 - out * out * (3 - 2 * out); if (act) shot = { k: e, yaw: you.yaw + 0.75 - a * 0.28, pitch: 0.16 + a * 0.03, dist: 5.6 + a * 0.35, y: 1.3 }; posing = a < 1.25 ? 'ready' : 'signal'; k = a < 1.25 ? a / 0.8 : (a - 1.25) / 0.28; rise = Math.max(0, a - 0.3) ** 2 * 22; }
  if (mode === 'hunt' && !act?.kind.match(/arrive|leave|fall/) && !paused) {
    ray.setFromCamera({ x: input.mouse.x / innerWidth * 2 - 1, y: 1 - input.mouse.y / innerHeight * 2 }, stage.cam); if (ray.ray.intersectPlane(plane, hitAt)) { aimAt.x = hitAt.x; aimAt.z = hitAt.z; }
    const foes = input.touch || input.padUsed ? hunt.pale.filter((e) => !e.post && dist(e, you) < 30 && hunt.city.sees(you, e)) : [], q = input.order(you, aimAt, foes); over = Math.min(over + run, 0.1); let first = true;
    while (over >= STEP) { over -= STEP; hunt.step(hunt.players.map((p, i) => (bots[i] ? bots[i].step(hunt, STEP) : first ? q : { ...q, dash: false, reload: false, swap: false, gadget: null, finisher: false, lift: false }))); first = false; }
    if (first) for (const [k2, c] of [['dash', 'Space'], ['swap', 'Swap'], ['finisher', 'Finish'], ['lift', 'KeyL'], ['reload', 'KeyR']]) if (q[k2]) input.once.add(c); if (first && q.gadget) input.gadget = q.gadget;
    const events = hunt.events; hunt.events = []; events.forEach(notice); if (you.beam) sound.play('weld'); if (hunt.clock < 10 && Math.ceil(hunt.clock) !== hunt.beep) { hunt.beep = Math.ceil(hunt.clock); sound.play('tick'); }
  }
  if (act?.kind === 'saved') { posing = 'turned'; k = 1; }
  if (act?.kind === 'leave') { act.t += dt; rise = Math.max(0, act.t - 0.25) ** 2 * 11; if (act.t > 2.1 && mode === 'hunt') endHunt(); } if (act?.kind === 'fall') { act.t += dt; if (act.t > 2.3 && mode === 'hunt') endHunt(); }
  const ahead = paused || act?.kind === 'arrive' ? 0 : Math.min(over, STEP), up = act?.kind === 'leave';
  hunt.players.forEach((p, i) => { const H = heroes[i], q = p.pose > 0 ? 'signal' : p.pose < -4 ? posing : i ? (posing === 'turned' ? null : posing) : posing, s = { x: p.x + p.vx * ahead, z: p.z + p.vz * ahead, yaw: p.yaw, vx: act?.kind === 'arrive' ? 0 : p.vx, vz: act?.kind === 'arrive' ? 0 : p.vz, tool: p.tools[p.tool].id, state: p.state, dash: p.dash.t > 0 || p.rush, reload: p.reload > 0, posing: q, close: shot ? shot.k : 0, k: p.pose > 0 ? (0.9 - p.pose) / 0.2 : k }; H.update(paused ? 0 : run || dt * 0.0001, s); H.root.visible = H.scarf.visible = !(up && hunt.aboard.includes(p) && rise > 45); if (up && hunt.aboard.includes(p)) H.root.position.y = rise; H.main.color.set(act?.kind === 'arrive' && act.t < 1.25 ? '#3b3a40' : SUITS[p.suit].color); });
  halo.visible = mode === 'hunt' && !act && you.state === 'up'; halo.position.x = you.x + you.vx * ahead; halo.position.z = you.z + you.vz * ahead; halo.material.color.set(SUITS[you.suit].color);
  for (const e of hunt.pale) e.born ??= hunt.time < 0.2 ? -9 : t; horde.update(hunt.pale, t, ahead); fx.update(paused ? 0 : run, hunt, ahead); fx.points.material.uniforms.uScale.value = stage.gl.domElement.height * 1.4;
  lift.update(act?.kind === 'arrive' ? { state: 'here', x: hunt.start.x, z: hunt.start.z, on: 0, up: rise } : up ? { ...hunt.lift, on: 0, up: rise } : hunt.lift, t, HUNT.board); if (act?.kind === 'arrive' && rise > 40) lift.root.visible = false;
  if (mode !== 'title') stage.light(hunt.hold()); const lean = input.touch || input.padUsed ? { x: you.aim.x * 2.5, z: you.aim.z * 2.5 } : { x: clamp((aimAt.x - you.x) * 0.2, -4.5, 4.5), z: clamp((aimAt.z - you.z) * 0.2, -4.5, 4.5) }, watch = you.state === 'gone' ? hunt.lead() : you; stage.zoomNow = (stage.zoomNow ?? 1) + (stage.zoom - (stage.zoomNow ?? 1)) * (1 - Math.exp(-9 * dt)); const z = stage.zoom; stage.zoom = stage.zoomNow; stage.frame(dt, watch, act?.kind === 'arrive' ? { x: 0, z: 0 } : lean, shot); stage.zoom = z; stage.draw();
  if (mode === 'hunt') { hud.update(hunt, stage); const c = $('cross'); c.style.transform = `translate(${input.mouse.x}px, ${input.mouse.y}px)`; c.style.display = input.mouse.used && !input.touch ? '' : 'none'; $('view').style.cursor = 'none'; if (input.touch) input.show(); } else $('view').style.cursor = '';
  let heat = 0; if (mode === 'hunt') { for (const e of hunt.pale) if (e.awake) heat += near(e) * PALE[e.kind].weight * 0.045; heat = clamp(0.2 + heat + (hunt.lift.state !== 'gone' ? 0.35 : 0) + (hunt.clock < 60 ? 0.2 : 0), 0, 1); } sound.tick(mode === 'hunt' && !paused, heat);
}
function pause(v) { if (mode !== 'hunt' || act?.kind === 'leave' || act?.kind === 'fall') return; paused = v; $('pause').hidden = !v; input.on = !v; input.keys.clear(); $('mute').textContent = prefs.mute ? 'Sound is off' : 'Sound is on'; $('quality').textContent = prefs.low ? 'Drawing: light (reload to change)' : 'Drawing: full (reload to change)'; }
$('menu').onclick = () => pause(true); $('resume').onclick = () => pause(false); $('mute').onclick = () => { prefs.mute = !prefs.mute; store.set('prefs', prefs); sound.mute(prefs.mute); pause(true); }; $('quality').onclick = () => { prefs.low = !prefs.low; store.set('prefs', prefs); pause(true); };
$('quit').onclick = () => { pause(false); $('pause').hidden = true; hunt.end('lost', 'You walked away.'); hunt.events.length = 0; notice({ type: 'end' }); };
$('play').onclick = () => { sound.start(); sound.play('tap'); if (!war || war.over) { war = War.newWar(world); store.set('war', war); } openMap(); }; $('again').onclick = () => { if ($('again').dataset.sure) { war = War.newWar(world); store.set('war', war); sound.start(); openMap(); } else { $('again').dataset.sure = 1; $('again').textContent = 'Give up this war? Press again'; } };
addEventListener('keydown', (e) => { if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) pause(!paused); }); addEventListener('resize', () => stage.resize()); document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'hunt') pause(true); });

let last = performance.now(); const loop = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!window.__still) frame(dt); requestAnimationFrame(loop); };
self.claude?.hot?.snapshot?.(() => ({ war })); const boot = async (d) => { if (d?.war?.v === 1 && !war) war = d.war; await title(); requestAnimationFrame(loop); };
if (self.claude?.hot?.ready) self.claude.hot.ready(boot); else boot(self.claude?.hot?.data);
window.__game = { frame, go, openMap, title, get hunt() { return hunt; }, get war() { return war; }, set war(v) { war = v; }, War, world, input, Bot, STEP, stage, fx, set mode(v) { mode = v; }, get act() { return act; }, bot(skill = 0.7) { bots[0] = skill ? new Bot(0, { skill, lead: true }) : null; }, tabTo, refresh };
