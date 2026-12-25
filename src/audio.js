// All sound is made on the spot: noise, a few oscillators, and a small band that plays harder the closer they get.
export class Sound {
  constructor() { this.off = false; this.heat = 0; this.last = {}; }
  start() { if (this.ac) { this.ac.resume?.(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const ac = this.ac = new AC(); this.out = ac.createGain(); this.out.gain.value = this.off ? 0 : 0.5; const c = ac.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 6; this.out.connect(c).connect(ac.destination); this.band = ac.createGain(); this.band.gain.value = 0.5; this.band.connect(this.out); const n = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.hiss = n; }
  mute(v) { this.off = v; if (this.out) this.out.gain.setTargetAtTime(v ? 0 : 0.5, this.ac.currentTime, 0.03); }
  noise(t, dur, freq, q, vol, type = 'bandpass', to = freq, dest = this.out) { const ac = this.ac, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = this.hiss; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur); f.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f).connect(g).connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02); }
  tone(t, dur, freq, to, vol, type = 'sine', dest = this.out) { const ac = this.ac, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.02); }
  /** near: 1 close by, 0 far off. */
  play(name, near = 1) {
    if (!this.ac || this.off || near <= 0.03) return; const t = this.ac.currentTime, gap = { shatter: 0.035, hit: 0.04, spark: 0.05, wake: 0.12, clink: 0.06, pick: 0.04, swing: 0.05 }[name] || 0.02; if (t - (this.last[name] || 0) < gap) return; this.last[name] = t; const v = near * near, N = (...a) => this.noise(t, ...a), T = (...a) => this.tone(t, ...a);
    switch (name) {
      case 'rivet': N(0.09, 1900, 0.8, 0.5 * v, 'bandpass', 500); T(0.08, 300, 90, 0.4 * v, 'square'); break;
      case 'stapler': N(0.05, 2800, 0.9, 0.34 * v, 'bandpass', 900); T(0.045, 420, 150, 0.2 * v, 'square'); break;
      case 'salter': N(0.26, 1500, 0.4, 0.8 * v, 'lowpass', 200); N(0.3, 6000, 0.5, 0.2 * v, 'highpass'); break;
      case 'transit': T(0.35, 2400, 180, 0.4 * v, 'sawtooth'); N(0.3, 3500, 1.5, 0.35 * v, 'bandpass', 400); break;
      case 'swing': N(0.13, 700, 1.2, 0.3 * v, 'bandpass', 2100); break; case 'heave': N(0.3, 300, 1, 0.4 * v, 'bandpass', 1700); break;
      case 'hit': N(0.07, 1500, 0.7, 0.75 * v, 'lowpass', 260); T(0.1, 190, 62, 0.6 * v, 'triangle'); break;
      case 'smash': T(0.26, 150, 34, 1 * v, 'triangle'); N(0.2, 2600, 0.5, 0.75 * v, 'lowpass', 160); N(0.06, 4200, 1, 0.3 * v, 'highpass'); break;
      case 'parry': for (const f of [1980, 2970, 4400]) T(0.5, f, f * 0.99, 0.14 * v, 'triangle'); N(0.08, 6500, 0.8, 0.5 * v, 'highpass'); T(0.12, 260, 120, 0.4 * v, 'square'); break;
      case 'block': N(0.09, 900, 0.8, 0.6 * v, 'bandpass', 300); T(0.08, 240, 130, 0.35 * v, 'square'); break;
      case 'slip': N(0.34, 2400, 0.8, 0.4 * v, 'bandpass', 380); break;
      case 'tell': T(0.12, 1250, 1500, 0.13 * v, 'triangle'); break; case 'tellred': T(0.2, 520, 392, 0.17 * v, 'square'); T(0.2, 260, 196, 0.17 * v, 'sawtooth'); break;
      case 'stagger': T(0.5, 900, 180, 0.22 * v, 'triangle'); N(0.3, 1800, 0.6, 0.45 * v, 'lowpass', 200); break;
      case 'broken': T(0.4, 300, 70, 0.4, 'sawtooth'); break; case 'empty': N(0.04, 2400, 3, 0.25); break; case 'loaded': N(0.05, 2600, 2, 0.3); break;
      case 'signal': [294, 440, 587, 880, 1175].forEach((f, i) => { this.tone(t + i * 0.09, 0.5, f, f, 0.13, 'sawtooth'); this.tone(t + 0.62, 1.1, f, f * 1.003, 0.09, 'sawtooth'); }); T(0.6, 1800, 60, 0.4, 'triangle'); this.noise(t + 0.6, 0.7, 1500, 0.4, 0.8, 'lowpass', 80); break;
      case 'spark': N(0.05, 2200, 2, 0.1 * v); break;
      case 'clink': T(0.14, 2300, 2100, 0.16 * v, 'triangle'); T(0.1, 3450, 3300, 0.1 * v, 'triangle'); break;
      case 'shatter': for (let i = 0; i < 4; i++) this.tone(t + i * 0.018, 0.16, 1700 + Math.random() * 3200, 1500 + Math.random() * 2000, 0.09 * v, 'triangle'); N(0.24, 5200, 0.7, 0.3 * v, 'highpass'); break;
      case 'blast': T(0.6, 110, 28, 1 * v); N(0.55, 1400, 0.4, 0.9 * v, 'lowpass', 90); break;
      case 'slam': T(0.5, 75, 25, 1.1 * v); N(0.35, 420, 0.5, 0.8 * v, 'lowpass', 60); break;
      case 'spit': T(0.2, 180, 520, 0.2 * v, 'sine'); break;
      case 'wake': T(0.2, 700, 1300, 0.07 * v, 'triangle'); break;
      case 'ambush': T(0.5, 90, 240, 0.4 * v, 'sawtooth'); N(0.3, 2200, 3, 0.3 * v); break;
      case 'ouch': T(0.16, 210, 80, 0.5, 'square'); N(0.12, 900, 0.7, 0.5, 'lowpass', 200); break;
      case 'dash': N(0.2, 900, 0.7, 0.35 * v, 'bandpass', 2600); break;
      case 'pick': T(0.1, 880, 1320, 0.14, 'triangle'); break; case 'good': [523, 659, 784].forEach((f, i) => this.tone(t + i * 0.06, 0.16, f, f, 0.16, 'triangle')); break;
      case 'tap': T(0.06, 520, 700, 0.14, 'triangle'); break; case 'no': T(0.14, 170, 120, 0.25, 'square'); break;
      case 'tick': T(0.07, 1100, 1100, 0.16, 'square'); break;
      case 'alarm': for (let i = 0; i < 3; i++) { this.tone(t + i * 0.36, 0.17, 740, 740, 0.2, 'square'); this.tone(t + i * 0.36 + 0.18, 0.17, 554, 554, 0.2, 'square'); } break;
      case 'change': T(0.5, 160, 1900, 0.28, 'sawtooth'); [392, 587, 784, 1175].forEach((f, i) => this.tone(t + 0.34 + i * 0.03, 0.9, f, f, 0.13, 'sawtooth')); this.noise(t + 0.34, 0.6, 5000, 0.4, 0.35, 'highpass'); break;
      case 'finisher': [196, 294, 392, 587].forEach((f, i) => this.tone(t + i * 0.05, 0.75, f, f * 1.01, 0.16, 'sawtooth')); T(0.8, 60, 40, 0.7); break;
      case 'saved': [[0, 392], [0.14, 523], [0.28, 659], [0.42, 784], [0.42, 523], [0.42, 1046]].forEach(([d, f]) => this.tone(t + d, d > 0.4 ? 1.5 : 0.22, f, f, 0.15, 'sawtooth')); break;
      case 'lost': [330, 311, 262, 196].forEach((f, i) => this.tone(t + i * 0.25, 0.5, f, f * 0.98, 0.16, 'sawtooth')); break;
      case 'lift': T(1.4, 50, 90, 0.5 * v, 'sawtooth'); N(1.2, 300, 0.6, 0.4 * v); break;
    }
  }
  /** The band, at 128 beats a minute; heat from 0 to 1 brings in more of it. */
  tick(playing, heat) {
    const ac = this.ac; if (!ac || this.off) return; this.heat += ((playing ? heat : 0.12) - this.heat) * 0.02; const step = 60 / 128 / 4; if (!this.next || this.next < ac.currentTime - 0.2) { this.next = ac.currentTime + 0.05; this.n = this.n || 0; }
    while (this.next < ac.currentTime + 0.12) {
      const n = this.n++, t = this.next, s = n % 16, bar = Math.floor(n / 16) % 8, h = this.heat, B = this.band, root = [73.42, 73.42, 87.31, 65.41, 73.42, 73.42, 98, 110][bar]; this.next += step;
      if (h > 0.08 && [0, 3, 6, 8, 11, 14].includes(s)) this.tone(t, 0.17, root * (s === 14 ? 1.5 : 1), root, 0.26, 'triangle', B);
      if (h > 0.25 && (s === 0 || s === 8 || (h > 0.6 && s === 10))) this.tone(t, 0.2, 130, 42, 0.75, 'sine', B); if (h > 0.3 && s % 8 === 4) this.noise(t, 0.13, 1800, 0.6, 0.32, 'bandpass', 1100, B); if (h > 0.4 && s % 2 === 0) this.noise(t, 0.03, 8000, 0.6, s % 4 === 2 ? 0.16 : 0.08, 'highpass', 8000, B);
      if (h > 0.55) { const riff = [0, 0, 7, 0, 10, 0, 7, 5, 0, 0, 7, 0, 12, 10, 7, 5]; if (s % 2 === 0 || h > 0.8) this.tone(t, 0.1, root * 4 * 2 ** (riff[s] / 12), root * 4 * 2 ** (riff[s] / 12), 0.055, 'sawtooth', B); }
      if (s === 0 && bar % 2 === 0) for (const k of [1, 1.5, 2.4]) this.tone(t, step * 30, root * 2 * k, root * 2 * k, 0.035, 'triangle', B);
    }
  }
}
