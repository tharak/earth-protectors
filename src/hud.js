// What you read while you run.
import { GADGETS, HERMITS, HUNT, SIGNALS, SUITS, TOOLS } from './data.js';
import { tallOf } from './actors.js';
import { sign } from './art.js';
import { paintGround } from './stage.js';
import { clamp, dist } from './util.js';

const $ = (id) => document.getElementById(id), put = (el, v) => { if (el.textContent !== v) el.textContent = v; }, fill = (el, k) => { el.style.transform = `scaleX(${clamp(k, 0, 1).toFixed(3)})`; };
export const clock = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
export const PLAN = { pave: '#5b606b', grass: '#5f7f5a', water: '#2f6b8f', road: '#8b919c', least: 4, paths: '#747a85', house: '#26272d' };

export class Hud {
  constructor(input) {
    this.input = input; this.g = $('radar').getContext('2d');
    $('gadgets').innerHTML = Object.entries(GADGETS).map(([id, g], i) => `<button data-g="${id}"><span></span> ${g.name}</button>`).join('');
    this.gadgets = [...$('gadgets').children]; for (const b of this.gadgets) b.addEventListener('pointerdown', (e) => { e.preventDefault(); input.gadget = b.dataset.g; });
  }
  open(h, json) { this.plan = paintGround(json, 860, PLAN); $('hud').hidden = false; $('news').textContent = ''; $('hud').style.setProperty('--tint', SUITS[h.players[0].suit].color); this.sig = this.ammo = ''; $('mates').innerHTML = h.players.slice(1).map((p) => `<div><span></span><div class="bar"><i></i></div></div>`).join(''); put($('suitname'), SUITS[h.players[0].suit].name); }
  news(text) { const d = document.createElement('div'); d.textContent = text; $('news').append(d); while ($('news').children.length > 3) $('news').firstChild.remove(); setTimeout(() => d.remove(), 4200); }
  /** Something worth saying the first time only. */
  once(key, text) { this.said ||= new Set(); if (this.said.has(key)) return; this.said.add(key); this.news(text); }
  shout(text, tint) { const s = $('shout'); s.className = ''; s.innerHTML = '<span></span>'; s.firstChild.textContent = text; s.firstChild.style.setProperty('--tint', tint); s.firstChild.style.color = tint === '#ffc21a' ? '#16150f' : '#fff'; void s.offsetWidth; s.className = 'on'; }
  card(a, b) { const c = $('card'); if (a) { c.innerHTML = '<h2></h2><p></p>'; c.firstChild.textContent = a; c.lastChild.textContent = b; } c.className = a ? 'on' : ''; }

  update(h, view) {
    const p = h.players[0], hold = h.hold(), foe = p.foe && p.foe.hp > 0 ? p.foe : null, left = h.foes.filter((e) => e.counts).length + (h.bossDone ? 0 : 1);
    put($('clock'), clock(Math.ceil(h.clock))); $('clock').className = h.clock < HUNT.lastCall ? 'late' : '';
    fill($('hold').firstElementChild, hold); put($('hold').lastElementChild, h.saved ? 'Saved. Get to the lift' : left === 1 ? 'The last one' : `${left} left`);
    fill($('hpbar').firstChild, p.hp / p.maxHp); $('hpbar').className = p.hp < p.maxHp * 0.35 ? 'bar low' : 'bar'; put($('hp'), p.state === 'down' ? `Down, ${Math.ceil(p.bleed)} s` : `${Math.ceil(p.hp)}`); fill($('brace').firstChild, p.brace / 100);
    $('them').style.opacity = foe ? 1 : 0; if (foe) { const D = HERMITS[foe.kind]; put($('foename'), D.name); fill($('foehp').firstChild, foe.hp / foe.maxHp); fill($('foesway').firstChild, foe.state === 'stagger' ? 1 : 1 - foe.sway / D.steady); $('foesway').className = foe.state === 'stagger' ? 'bar thin open' : 'bar thin'; put($('foesay'), foe.state === 'stagger' ? 'Off balance' : D.wall && foe.state !== 'rest' ? 'Shut' : ''); }
    this.signal(h, p); this.gadgets.forEach((b) => { const n = p.gadgets[b.dataset.g] || 0; put(b.firstChild, `${n}×`); b.className = n ? '' : 'none'; });
    const W = p.armed ? SIGNALS[p.suit] : TOOLS[p.hand.id], T = TOOLS[p.gun.id]; put($('toolname'), W.name); put($('gunname'), T.name); const mag = h.mag(p), key = `${p.gun.ammo}/${mag}`; if (this.ammo !== key) { this.ammo = key; $('ammo').innerHTML = Array.from({ length: mag }, (_, i) => `<i class="${i < p.gun.ammo ? '' : 'out'}"></i>`).join(''); }
    put($('bag'), `${p.bag.length}/${p.room} cores, worth ${p.bag.reduce((s, b) => s + b.worth, 0)}`);
    h.players.slice(1).forEach((q, i) => { const d = $('mates').children[i]; put(d.firstChild, `${q.name}${q.state === 'down' ? ' is down!' : q.state === 'gone' ? ' is lost' : ''}`); fill(d.lastChild.firstChild, q.hp / q.maxHp); });
    this.cue(p, foe, view); this.radar(h, p); this.arrow(h, p, view);
  }
  /** Before: a sign for every one you still have to beat. After: the bar for the finishing move. */
  signal(h, p) {
    const box = $('signal'), need = h.signalAt(), key = p.armed ? 'armed' : `${p.signal}/${need}`, full = p.armed && p.meter >= 100; if (this.sig !== key) { this.sig = key; const c = SUITS[p.suit].color; box.innerHTML = p.armed ? `<div class="bar" id="meter"><i></i><span></span></div>` : `<div class="pips">${Array.from({ length: need }, (_, i) => `<svg viewBox="-16 -16 32 32">${sign(p.suit, 14, '#f7f4ea')}${sign(p.suit, 10.5, p.signal >= i + 1 ? c : p.signal > i ? '#a59a80' : '#24252b')}</svg>`).join('')}</div>`; }
    if (p.armed) { const m = $('meter'); fill(m.firstChild, p.meter / 100); put(m.lastChild, full ? `${SUITS[p.suit].finisher}${this.input.touch || this.input.padUsed ? '' : ': F'}` : SIGNALS[p.suit].name); m.className = full ? 'bar full' : 'bar'; }
    $('touch').classList.toggle('ready', full); $('touch').classList.toggle('called', h.lift.state !== 'gone');
  }
  /** The ring that closes on whoever is about to strike: white can be blocked, red cannot. */
  cue(p, foe, view) {
    const c = $('cue'), e = foe && foe.at === p && (foe.state === 'wind' || (foe.state === 'strike' && foe.move?.hits && foe.n < foe.move.hits.length)) ? foe : null; if (!e || p.state !== 'up') { c.style.opacity = 0; return; }
    const m = e.move, hits = m.hits || [0], span = e.state === 'wind' ? m.wind : hits[e.n] - hits[e.n - 1], left = e.state === 'wind' ? m.wind - e.t : hits[e.n] - e.t, v = view.toScreen(e.x, tallOf(e) * 0.62, e.z);
    c.style.opacity = v.behind ? 0 : 1; c.className = m.red ? 'red' : ''; c.style.transform = `translate(${v.x}px, ${v.y}px)`; c.firstChild.style.transform = `scale(${(1 + 1.7 * clamp(left / Math.max(0.3, span), 0, 1)).toFixed(3)})`; put(c.lastChild, this.teach ? (m.red ? 'Dodge' : 'Guard') : '');
  }
  radar(h, p) {
    const g = this.g, S = 320, R = S / 2, reach = 70, k = R / reach, u = 860 / 430; g.save(); g.clearRect(0, 0, S, S); g.beginPath(); g.arc(R, R, R, 0, 7); g.clip(); g.fillStyle = '#26272d'; g.fillRect(0, 0, S, S);
    g.drawImage(this.plan, (p.x - reach + 215) * u, (p.z - reach + 215) * u, reach * 2 * u, reach * 2 * u, 0, 0, S, S); g.strokeStyle = '#ffc21a'; g.lineWidth = 5; g.strokeRect(R + (-150 - p.x) * k, R + (-150 - p.z) * k, 300 * k, 300 * k);
    const dot = (e, r, color, edge) => { let x = (e.x - p.x) * k, z = (e.z - p.z) * k; const d = Math.hypot(x, z); if (d > R - 12) { if (!edge) return; x *= (R - 13) / d; z *= (R - 13) / d; } g.fillStyle = color; g.beginPath(); g.arc(R + x, R + z, r, 0, 7); g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(20,18,24,.8)'; g.stroke(); };
    for (const c of h.caches) if (!c.open) dot(c, 6, '#e8632c'); for (const e of h.foes) { if (e.post) continue; const D = HERMITS[e.kind]; dot(e, D.boss ? 13 : D.weight > 4 ? 11 : 8, e === p.foe ? '#ff5147' : D.boss ? '#ff9ad5' : '#c79bff', e.counts || D.boss); }
    if (h.lift.state !== 'gone') dot(h.lift, 11, '#ffc21a', true); for (const q of h.players.slice(1)) if (q.state !== 'gone') dot(q, 7, q.state === 'down' ? '#ff6257' : '#3dffc0', q.state === 'down');
    g.translate(R, R); g.rotate(p.yaw); g.fillStyle = SUITS[p.suit].color; g.strokeStyle = '#16150f'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(15, 0); g.lineTo(-9, -10); g.lineTo(-4, 0); g.lineTo(-9, 10); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
  arrow(h, p, view) {
    const a = $('arrow'), l = h.lift; if (l.state === 'gone' || p.state !== 'up') { a.style.opacity = 0; return; } a.style.opacity = 1;
    const v = view.toScreen(l.x, 2, l.z), W = innerWidth, H = innerHeight, m = 74; let x = v.x, y = v.y; const out = v.behind || x < m || y < m + 90 || x > W - m || y > H - m - 60, ang = Math.atan2((v.behind ? -1 : 1) * (y - H / 2), (v.behind ? -1 : 1) * (x - W / 2));
    if (out) { const k = Math.min((W / 2 - m) / Math.max(0.01, Math.abs(Math.cos(ang))), (H / 2 - m - 70) / Math.max(0.01, Math.abs(Math.sin(ang)))); x = W / 2 + Math.cos(ang) * k; y = H / 2 + Math.sin(ang) * k; } else y -= 96;
    a.style.transform = `translate(${x}px, ${y}px)`; a.firstChild.style.transform = `rotate(${out ? ang : Math.PI / 2}rad)`;
    const d = Math.round(dist(l, p)); put(a.lastChild, l.state === 'coming' ? `Lift in ${Math.ceil(l.t)} s` : l.on > 0 ? `Hold on ${Math.max(0, HUNT.board - l.on).toFixed(1)}` : `Lift ${d} m`);
  }
}
