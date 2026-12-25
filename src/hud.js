// What you read while you run.
import { GADGETS, HUNT, PALE, SUITS, TOOLS } from './data.js';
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
  open(h, json) { this.plan = paintGround(json, 860, PLAN); $('hud').hidden = false; $('news').textContent = ''; $('hud').style.setProperty('--tint', SUITS[h.players[0].suit].color); $('mates').innerHTML = h.players.slice(1).map((p) => `<div><span></span><div class="bar"><i></i></div></div>`).join(''); put($('suitname'), SUITS[h.players[0].suit].name); }
  news(text) { const d = document.createElement('div'); d.textContent = text; $('news').append(d); while ($('news').children.length > 3) $('news').firstChild.remove(); setTimeout(() => d.remove(), 4200); }
  shout(text, tint) { const s = $('shout'); s.className = ''; s.innerHTML = '<span></span>'; s.firstChild.textContent = text; s.firstChild.style.setProperty('--tint', tint); s.firstChild.style.color = tint === '#ffc21a' ? '#16150f' : '#fff'; void s.offsetWidth; s.className = 'on'; }
  card(a, b) { const c = $('card'); if (a) { c.innerHTML = '<h2></h2><p></p>'; c.firstChild.textContent = a; c.lastChild.textContent = b; } c.className = a ? 'on' : ''; }

  update(h, view) {
    const p = h.players[0], w = p.tools[p.tool], T = TOOLS[w.id], hold = h.hold();
    put($('clock'), clock(Math.ceil(h.clock))); $('clock').className = h.clock < HUNT.lastCall ? 'late' : '';
    fill($('hold').firstElementChild, hold); put($('hold').lastElementChild, h.saved ? 'District saved. Get to the lift' : `The Pale hold ${Math.ceil(hold * 100)}%`);
    fill($('hpbar').firstChild, p.hp / p.maxHp); $('hpbar').className = p.hp < p.maxHp * 0.35 ? 'bar low' : 'bar'; put($('hp'), p.state === 'down' ? `Down, ${Math.ceil(p.bleed)} s` : `${Math.ceil(p.hp)}`);
    fill($('meter').firstChild, p.meter / 100); const full = p.meter >= 100; put($('meter').lastChild, full ? `${SUITS[p.suit].finisher}${this.input.touch ? '' : ': F'}` : 'Finisher'); $('meter').className = full ? 'bar full' : 'bar'; $('pads').children[1].className = full ? 'hot' : ''; $('pads').children[3].className = h.lift.state === 'gone' ? '' : 'hot';
    this.gadgets.forEach((b, i) => { const n = p.gadgets[b.dataset.g] || 0; put(b.firstChild, `${n}×`); b.className = n ? '' : 'none'; });
    put($('toolname'), `${T.name}${w.mk > 1 ? ` mk ${w.mk}` : ''}`); const ammo = T.mag === Infinity ? '∞' : p.reload > 0 ? '...' : `${Math.ceil(w.ammo)}`, rest = T.mag === Infinity ? '' : ` / ${T.reserve === Infinity ? '∞' : Math.ceil(w.reserve)}`; if (this.ammo !== ammo + rest) { this.ammo = ammo + rest; $('ammo').innerHTML = `${ammo}<small>${rest}</small>`; }
    const o = p.tools[1 - p.tool]; put($('other'), o ? `${this.input.touch ? '' : 'Q: '}${TOOLS[o.id].name}` : ''); put($('bag'), `${p.bag.length}/${p.room} cores, worth ${p.bag.reduce((s, b) => s + b.worth, 0)}`);
    h.players.slice(1).forEach((q, i) => { const d = $('mates').children[i]; put(d.firstChild, `${q.name}${q.state === 'down' ? ' is down!' : q.state === 'gone' ? ' is lost' : ''}`); fill(d.lastChild.firstChild, q.hp / q.maxHp); });
    const boss = h.pale.find((e) => PALE[e.kind].boss); $('bossbar').hidden = !boss; if (boss) { put($('bossbar').firstChild, PALE[boss.kind].name); fill($('bossbar').lastElementChild.firstChild, boss.hp / boss.maxHp); }
    this.radar(h, p); this.arrow(h, p, view);
  }
  radar(h, p) {
    const g = this.g, S = 320, R = S / 2, reach = p.suit === 'caution' ? 96 : 58, k = R / reach, u = 860 / 430; g.save(); g.clearRect(0, 0, S, S); g.beginPath(); g.arc(R, R, R, 0, 7); g.clip(); g.fillStyle = '#26272d'; g.fillRect(0, 0, S, S);
    g.drawImage(this.plan, (p.x - reach + 215) * u, (p.z - reach + 215) * u, reach * 2 * u, reach * 2 * u, 0, 0, S, S); g.strokeStyle = '#ece4f3'; g.lineWidth = 5; g.strokeRect(R + (-150 - p.x) * k, R + (-150 - p.z) * k, 300 * k, 300 * k);
    const dot = (e, r, color, edge) => { let x = (e.x - p.x) * k, z = (e.z - p.z) * k; const d = Math.hypot(x, z); if (d > R - 12) { if (!edge) return; x *= (R - 13) / d; z *= (R - 13) / d; } g.fillStyle = color; g.beginPath(); g.arc(R + x, R + z, r, 0, 7); g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(20,18,24,.8)'; g.stroke(); };
    const survey = h.perks.survey || 0, few = h.pale.filter((e) => e.counts).length <= 9;
    for (const c of h.caches) if (!c.open) dot(c, 6, '#e8632c'); for (const e of h.pale) { if (e.post && survey < 2) continue; const D = PALE[e.kind]; dot(e, D.boss ? 13 : e.kind === 'root' ? 10 : D.weight > 1 ? 8 : 6, e.kind === 'root' ? '#b07bff' : '#fff', D.boss || (e.counts && (few || survey > 1)) || (e.kind === 'root' && survey > 0)); }
    if (h.lift.state !== 'gone') dot(h.lift, 11, '#ffc21a', true); for (const q of h.players.slice(1)) if (q.state !== 'gone') dot(q, 7, q.state === 'down' ? '#ff6257' : '#3dffc0', q.state === 'down');
    g.translate(R, R); g.rotate(p.yaw); g.fillStyle = SUITS[p.suit].color; g.strokeStyle = '#16150f'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(15, 0); g.lineTo(-9, -10); g.lineTo(-4, 0); g.lineTo(-9, 10); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
  arrow(h, p, view) {
    const a = $('arrow'), l = h.lift; if (l.state === 'gone' || p.state !== 'up') { a.style.opacity = 0; return; } a.style.opacity = 1;
    const v = view.toScreen(l.x, 2, l.z), W = innerWidth, H = innerHeight, m = 74; let x = v.x, y = v.y; const out = v.behind || x < m || y < m + 40 || x > W - m || y > H - m - 60, ang = Math.atan2((v.behind ? -1 : 1) * (y - H / 2), (v.behind ? -1 : 1) * (x - W / 2));
    if (out) { const k = Math.min((W / 2 - m) / Math.max(0.01, Math.abs(Math.cos(ang))), (H / 2 - m - 60) / Math.max(0.01, Math.abs(Math.sin(ang)))); x = W / 2 + Math.cos(ang) * k; y = H / 2 + Math.sin(ang) * k; } else y -= 96;
    a.style.transform = `translate(${x}px, ${y}px)`; a.firstChild.style.transform = `rotate(${out ? ang : Math.PI / 2}rad)`;
    const d = Math.round(dist(l, p)); put(a.lastChild, l.state === 'coming' ? `Lift in ${Math.ceil(l.t)} s` : l.on > 0 ? `Hold on ${Math.max(0, HUNT.board - l.on).toFixed(1)}` : `Lift ${d} m`);
  }
}
