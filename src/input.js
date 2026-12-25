// Keyboard and mouse, two thumbs, or a gamepad: all end up as the same small order.
const TAPS = { light: ['Mouse0'], heavy: ['KeyE'], dodge: ['Space'], shoot: ['KeyR'], finisher: ['KeyF'], next: ['KeyQ', 'Tab', 'Wheel'], lift: ['KeyL'] };
const PAD = { 0: 'dodge', 1: 'next', 2: 'light', 3: 'heavy', 5: 'finisher', 7: 'shoot', 12: 'lift' }, PAD_GADGET = { 14: 'medkit', 13: 'flare', 15: 'flood' };

export class Input {
  constructor(el) {
    Object.assign(this, { el, on: false, keys: new Set(), once: new Set(), dx: 0, dy: 0, at: { x: innerWidth / 2, y: innerHeight / 2 }, stick: null, drag: null, touch: matchMedia('(pointer: coarse)').matches, was: {}, padUsed: false, gadget: null, hold: false });
    addEventListener('keydown', (e) => { if (!this.on) return; if (!e.repeat) { this.keys.add(e.code); this.once.add(e.code); } if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => this.rest());
    el.addEventListener('mousedown', (e) => { if (!this.on) return; this.padUsed = false; this.keys.add(`Mouse${e.button}`); this.once.add(`Mouse${e.button}`); this.catch(); e.preventDefault(); });
    addEventListener('mouseup', (e) => this.keys.delete(`Mouse${e.button}`)); addEventListener('contextmenu', (e) => { if (this.on) e.preventDefault(); });
    addEventListener('mousemove', (e) => { this.at.x = e.clientX; this.at.y = e.clientY; if (this.on && !this.touch) { this.dx += Math.max(-120, Math.min(120, e.movementX)) * 0.0024; this.dy += Math.max(-120, Math.min(120, e.movementY)) * 0.0018; } });
    el.addEventListener('wheel', () => { if (!(performance.now() - this.wheelAt < 250)) { this.once.add('Wheel'); this.wheelAt = performance.now(); } }, { passive: true });
    el.addEventListener('touchstart', (e) => { this.touch = true; for (const t of e.changedTouches) { if (t.clientX < innerWidth * 0.45) this.stick ||= { id: t.identifier, x0: t.clientX, y0: t.clientY, x: 0, y: 0 }; else this.drag ||= { id: t.identifier, x: t.clientX, y: t.clientY }; } e.preventDefault(); }, { passive: false });
    el.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) { const s = this.stick, d = this.drag; if (s?.id === t.identifier) { const x = t.clientX - s.x0, y = t.clientY - s.y0, l = Math.hypot(x, y), k = 46; if (l > k) { s.x0 += x * (1 - k / l); s.y0 += y * (1 - k / l); } s.x = x / Math.max(l, k); s.y = y / Math.max(l, k); } if (d?.id === t.identifier) { this.dx += (t.clientX - d.x) * 0.0065; this.dy += (t.clientY - d.y) * 0.0045; d.x = t.clientX; d.y = t.clientY; } } e.preventDefault(); }, { passive: false });
    const up = (e) => { for (const t of e.changedTouches) { if (this.stick?.id === t.identifier) this.stick = null; if (this.drag?.id === t.identifier) this.drag = null; } }; el.addEventListener('touchend', up); el.addEventListener('touchcancel', up);
    document.querySelectorAll('[data-do]').forEach((b) => { b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (b.dataset.do === 'guard') this.hold = true; else this.once.add(b.dataset.do); }); if (b.dataset.do === 'guard') for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, () => (this.hold = false)); });
    this.knob = document.querySelector('#stick i');
  }
  rest() { this.keys.clear(); this.once.clear(); this.hold = false; this.stick = this.drag = null; }
  /** Keeps the pointer in the window while you play, where the browser lets us. */
  catch() { if (this.touch || document.pointerLockElement) return; try { this.el.requestPointerLock?.()?.catch?.(() => {}); } catch { /* the edges of the window turn the camera instead */ } }
  hit(...names) { return names.some((n) => this.once.has(n) || TAPS[n]?.some((c) => this.once.has(c))); }
  /** How far to turn the camera, in radians. */
  look(dt) {
    let x = this.dx, y = this.dy; this.dx = this.dy = 0; const g = this.pad(); if (g) { const [, , c, d] = g.axes; if (Math.hypot(c, d) > 0.18) { x += c * 2.9 * dt; y += d * 1.7 * dt; this.padUsed = true; } }
    if (!this.touch && !this.padUsed && !document.pointerLockElement && this.on) { const u = this.at.x / innerWidth; if (u < 0.1) x -= (0.1 - u) * 22 * dt; if (u > 0.9) x += (u - 0.9) * 22 * dt; }
    return { x, y };
  }
  pad() { return [...(navigator.getGamepads?.() || [])].find((g) => g?.connected && g.mapping === 'standard'); }
  /** yaw: which way is forward. */
  order(yaw) {
    const k = this.keys; let r = (k.has('KeyD') || k.has('ArrowRight')) - (k.has('KeyA') || k.has('ArrowLeft')), f = (k.has('KeyW') || k.has('ArrowUp')) - (k.has('KeyS') || k.has('ArrowDown'));
    const q = { yaw, guard: k.has('Mouse2') || k.has('ShiftLeft') || this.hold, gadget: this.gadget || (this.hit('Digit1') ? 'medkit' : this.hit('Digit2') ? 'flare' : this.hit('Digit3') ? 'flood' : null) }; for (const name in TAPS) q[name] = this.hit(name);
    if (this.stick) { r = this.stick.x; f = -this.stick.y; }
    const g = this.pad(); if (g) { const [a, b] = g.axes, now = {}; if (Math.hypot(a, b) > 0.2) { r = a; f = -b; this.padUsed = true; } g.buttons.forEach((v, i) => (now[i] = v.pressed)); for (const i in PAD) if (now[i] && !this.was[i]) { q[PAD[i]] = true; this.padUsed = true; } for (const i in PAD_GADGET) if (now[i] && !this.was[i]) q.gadget = PAD_GADGET[i]; if (now[4] || now[6]) q.guard = true; this.was = now; }
    q.mx = Math.cos(yaw) * f - Math.sin(yaw) * r; q.mz = Math.sin(yaw) * f + Math.cos(yaw) * r; this.gadget = null; this.once.clear(); return q;
  }
  show() { const s = this.stick; this.knob.style.transform = s ? `translate(${s.x * 40}px, ${s.y * 40}px)` : ''; }
}
