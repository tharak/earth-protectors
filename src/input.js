// Keyboard and mouse, two thumbs, or a gamepad: all end up as the same small order.
export class Input {
  constructor(el) {
    this.keys = new Set(); this.once = new Set(); this.mouse = { x: innerWidth / 2, y: innerHeight / 2, down: false, used: true }; this.sticks = { L: null, R: null }; this.touch = matchMedia('(pointer: coarse)').matches; this.pad = null; this.gadget = null;
    addEventListener('keydown', (e) => { if (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter') && !this.on) return; if (!e.repeat) { this.keys.add(e.code); this.once.add(e.code); } if (this.on && ['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; });
    addEventListener('mousemove', (e) => { this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.used = true; });
    el.addEventListener('mousedown', (e) => { if (e.button === 0) this.mouse.down = true; if (e.button === 2) this.once.add('Finish'); }); addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse.down = false; });
    addEventListener('contextmenu', (e) => { if (this.on) e.preventDefault(); }); el.addEventListener('wheel', () => { if (!this.wheelAt || performance.now() - this.wheelAt > 250) { this.once.add('Swap'); this.wheelAt = performance.now(); } }, { passive: true });
    el.addEventListener('touchstart', (e) => { this.setTouch(true); for (const t of e.changedTouches) { const s = t.clientX < innerWidth / 2 ? 'L' : 'R'; if (!this.sticks[s]) this.sticks[s] = { id: t.identifier, x0: t.clientX, y0: t.clientY, x: 0, y: 0 }; } e.preventDefault(); }, { passive: false });
    el.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) for (const s of Object.values(this.sticks)) if (s && s.id === t.identifier) { const dx = t.clientX - s.x0, dy = t.clientY - s.y0, l = Math.hypot(dx, dy), k = 46; if (l > k) { s.x0 += dx * (1 - k / l); s.y0 += dy * (1 - k / l); } s.x = dx / Math.max(l, k); s.y = dy / Math.max(l, k); } e.preventDefault(); }, { passive: false });
    const lift = (e) => { for (const t of e.changedTouches) for (const k of ['L', 'R']) if (this.sticks[k]?.id === t.identifier) this.sticks[k] = null; }; el.addEventListener('touchend', lift); el.addEventListener('touchcancel', lift);
    document.querySelectorAll('[data-do]').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.once.add({ dash: 'Space', finisher: 'Finish', swap: 'Swap', lift: 'KeyL' }[b.dataset.do]); }));
    this.knobs = { L: document.querySelector('#stickL i'), R: document.querySelector('#stickR i') };
  }
  setTouch(v) { this.touch = v; }
  hit(...codes) { return codes.some((c) => this.once.has(c)); }
  /** at: the player; world: where the mouse points on the ground; foes: for helping thumbs aim. */
  order(at, world, foes) {
    const k = this.keys, q = { mx: (k.has('KeyD') || k.has('ArrowRight')) - (k.has('KeyA') || k.has('ArrowLeft')), mz: (k.has('KeyS') || k.has('ArrowDown')) - (k.has('KeyW') || k.has('ArrowUp')), ax: 0, az: 0, reach: 10, fire: false, dash: this.hit('Space', 'ShiftLeft'), reload: this.hit('KeyR'), swap: this.hit('KeyQ', 'Swap'), finisher: this.hit('KeyF', 'Finish'), lift: this.hit('KeyL'), gadget: this.gadget || (this.hit('Digit1') ? 'medkit' : this.hit('Digit2') ? 'flare' : this.hit('Digit3') ? 'flood' : null) };
    this.gadget = null; let ax = 0, ay = 0, thumbs = false;
    if (this.touch) { const { L, R } = this.sticks; if (L) { q.mx = L.x; q.mz = L.y; } if (R) { ax = R.x; ay = R.y; } thumbs = true; }
    const pad = [...(navigator.getGamepads?.() || [])].find((g) => g?.connected && g.mapping === 'standard');
    if (pad) {
      const [a, b, c, d] = pad.axes, on = (i) => pad.buttons[i]?.pressed, was = this.pad || {}, now = {}; for (const i of [0, 1, 2, 3, 4, 5, 12, 14, 15]) now[i] = on(i); const tap = (i) => now[i] && !was[i]; this.pad = now;
      if (Math.hypot(a, b) > 0.18) { q.mx = a; q.mz = b; this.padUsed = true; this.mouse.used = false; } if (Math.hypot(c, d) > 0.25) { ax = c; ay = d; this.padUsed = true; this.mouse.used = false; }
      q.dash ||= tap(0) || tap(4); q.reload ||= tap(2); q.swap ||= tap(3); q.finisher ||= tap(5) || tap(1); q.lift ||= tap(12); if (tap(14)) q.gadget = 'medkit'; if (tap(15)) q.gadget = 'flood'; if (on(7)) q.fire = true; if (this.padUsed && !this.mouse.used) thumbs = true;
    }
    if (thumbs) {
      const l = Math.hypot(ax, ay); let dx = ax, dz = ay, reach = 6 + l * 12;
      if (l > 0.2 || q.fire || q.finisher || q.gadget) { const yaw = l > 0.2 ? Math.atan2(ay, ax) : at.yaw; dx = Math.cos(yaw); dz = Math.sin(yaw); let best = null, low = l > 0.2 ? 0.34 : 7; for (const e of foes) { const ex = e.x - at.x, ez = e.z - at.z, d = Math.hypot(ex, ez); if (d > 30) continue; let off = Math.abs(Math.atan2(ez, ex) - yaw); if (off > Math.PI) off = Math.PI * 2 - off; const s = l > 0.2 ? off + d * 0.004 : d * 0.1 + off * 0.3; if (s < low) { low = s; best = e; } } if (best) { dx = best.x + best.vx * 0.12 - at.x; dz = best.z + best.vz * 0.12 - at.z; reach = Math.hypot(dx, dz); } if (this.touch && l > 0.45) q.fire = true; q.ax = dx; q.az = dz; }
      else if (Math.hypot(q.mx, q.mz) > 0.2) { q.ax = q.mx; q.az = q.mz; } q.reach = reach;
    } else { q.ax = world.x - at.x; q.az = world.z - at.z; q.reach = Math.hypot(q.ax, q.az); q.fire ||= this.mouse.down; }
    this.once.clear(); return q;
  }
  show() { for (const s of ['L', 'R']) { const q = this.sticks[s]; this.knobs[s].style.transform = q ? `translate(${q.x * 40}px, ${q.y * 40}px)` : ''; } }
}
