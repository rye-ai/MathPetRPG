/* Sound engine: every element has its own charge, launch and impact sound, made live in the browser
   (nothing extra to download). Music files stay the same, with smooth fades between songs. */
(function () {
  'use strict';
  let ctx, out, noiseBuf, loud = 1;
  function setup(c) {
    ctx = c; out = ctx.createDynamicsCompressor(); out.threshold.value = -9; out.ratio.value = 5; out.attack.value = 0.002;
    const g = ctx.createGain(); g.gain.value = 0.72; out.connect(g); g.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function ready() { if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return false; setup(new C()); } if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return true; }
  const env = (t, a, hold, r, v) => { v *= loud; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + r); g.connect(out); return g; };
  /* air, fire, water, rock: filtered noise that sweeps from one pitch to another */
  function hiss(at, { type = 'bandpass', from, to, q = 1, a = 0.01, hold = 0, r = 0.3, v = 0.5 }) {
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), len = a + hold + r; s.buffer = noiseBuf; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len); s.connect(f); f.connect(env(t, a, hold, r, v)); s.start(t, Math.random()); s.stop(t + len + 0.05);
  }
  /* body, zaps and bells: a tone that slides */
  function tone(at, { type = 'sine', from, to = from, a = 0.005, hold = 0, r = 0.25, v = 0.4 }) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), len = a + hold + r; o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len); o.connect(env(t, a, hold, r, v)); o.start(t); o.stop(t + len + 0.05);
  }
  const thump = (at, v = 0.9, f = 150) => tone(at, { from: f, to: 38, r: 0.32, v });
  const crackle = (at, dur, n, lo = 1500, v = 0.25) => { for (let i = 0; i < n; i++) hiss(at + Math.random() * dur, { type: 'highpass', from: lo + Math.random() * 3000, to: lo, a: 0.001, r: 0.02 + Math.random() * 0.03, v: v * (0.4 + Math.random()) }); };
  const bell = (at, f, v = 0.2, r = 0.6) => { tone(at, { from: f, r, v }); tone(at, { from: f * 2.76, r: r * 0.5, v: v * 0.35 }); };

  const CAST = {
    fire() { hiss(0, { from: 200, to: 900, a: 0.3, r: 0.15, v: 0.5, q: 0.7 }); hiss(0.34, { from: 1400, to: 260, a: 0.02, r: 0.45, v: 0.9, q: 0.6 }); crackle(0.1, 0.6, 12); },
    water() { hiss(0, { from: 300, to: 1600, a: 0.3, r: 0.1, v: 0.35, q: 2 }); hiss(0.34, { from: 700, to: 1900, a: 0.08, r: 0.4, v: 0.7, q: 0.8 }); for (let i = 0; i < 6; i++) tone(i * 0.07, { from: 400 + Math.random() * 500, to: 1100, r: 0.06, v: 0.12 }); },
    ice() { for (let i = 0; i < 7; i++) bell(i * 0.05, 1500 + i * 230, 0.09, 0.25); hiss(0.34, { type: 'highpass', from: 3000, to: 7000, a: 0.03, r: 0.35, v: 0.4 }); },
    electric() { for (let i = 0; i < 6; i++) tone(i * 0.055, { type: 'sawtooth', from: 90 + Math.random() * 900, to: 60, r: 0.05, v: 0.2 }); tone(0.34, { type: 'sawtooth', from: 1800, to: 90, r: 0.3, v: 0.35 }); crackle(0, 0.7, 22, 2500, 0.35); },
    earth() { tone(0, { type: 'triangle', from: 48, to: 75, a: 0.25, r: 0.25, v: 0.8 }); hiss(0, { type: 'lowpass', from: 180, to: 500, a: 0.3, r: 0.25, v: 0.8 }); hiss(0.34, { from: 260, to: 700, a: 0.05, r: 0.35, v: 0.6 }); },
    grass() { for (let i = 0; i < 5; i++) hiss(i * 0.07, { type: 'highpass', from: 2500, to: 5200, a: 0.02, r: 0.08, v: 0.25 }); hiss(0.34, { from: 900, to: 3200, a: 0.05, r: 0.35, v: 0.55, q: 1.5 }); },
    wind() { hiss(0, { from: 350, to: 1500, a: 0.35, r: 0.15, v: 0.5, q: 3 }); hiss(0.34, { from: 2600, to: 450, a: 0.03, r: 0.45, v: 0.8, q: 2.5 }); },
    shadow() { tone(0, { type: 'sawtooth', from: 65, to: 42, a: 0.3, r: 0.4, v: 0.3 }); tone(0, { from: 311, to: 98, a: 0.25, r: 0.55, v: 0.3 }); hiss(0.3, { from: 1200, to: 120, a: 0.1, r: 0.5, v: 0.5, q: 4 }); },
    light() { [523, 659, 784, 1047, 1319].forEach((f, i) => bell(i * 0.06, f, 0.15, 0.6)); hiss(0.34, { type: 'highpass', from: 2500, to: 8000, a: 0.08, r: 0.4, v: 0.3 }); },
    normal() { hiss(0.02, { from: 400, to: 900, a: 0.2, r: 0.1, v: 0.25 }); hiss(0.34, { from: 3200, to: 600, a: 0.01, r: 0.18, v: 0.8, q: 1.2 }); hiss(0.42, { from: 3800, to: 700, a: 0.01, r: 0.16, v: 0.7, q: 1.2 }); }
  };
  const HIT = {
    fire() { thump(0, 1, 170); hiss(0, { type: 'lowpass', from: 2600, to: 150, a: 0.004, r: 0.7, v: 1 }); hiss(0.1, { from: 500, to: 300, a: 0.1, hold: 0.5, r: 0.6, v: 0.25, q: 0.6 }); crackle(0.1, 1.2, 26); },
    water() { thump(0, 0.7, 120); hiss(0, { from: 1900, to: 320, a: 0.005, r: 0.6, v: 0.95, q: 0.5 }); for (let i = 0; i < 9; i++) tone(0.12 + Math.random() * 0.5, { from: 500 + Math.random() * 900, to: 1500, r: 0.05, v: 0.13 }); },
    ice() { thump(0, 0.6, 200); hiss(0, { type: 'highpass', from: 5500, to: 2200, a: 0.002, r: 0.28, v: 0.8 }); for (let i = 0; i < 11; i++) bell(0.02 + Math.random() * 0.4, 1800 + Math.random() * 3000, 0.11, 0.25); },
    electric() { thump(0, 0.9, 220); hiss(0, { type: 'highpass', from: 4000, to: 900, a: 0.001, r: 0.25, v: 1 }); for (let i = 0; i < 9; i++) tone(i * 0.05, { type: 'square', from: 120 + Math.random() * 1400, to: 70, r: 0.04, v: 0.16 }); crackle(0.05, 0.8, 24, 3000, 0.35); },
    earth() { thump(0, 1, 110); thump(0.12, 0.7, 80); hiss(0, { type: 'lowpass', from: 900, to: 90, a: 0.004, r: 0.8, v: 1 }); for (let i = 0; i < 8; i++) hiss(0.15 + Math.random() * 0.5, { from: 300 + Math.random() * 500, to: 160, a: 0.002, r: 0.07, v: 0.5 }); },
    grass() { thump(0, 0.5, 160); for (let i = 0; i < 4; i++) hiss(i * 0.06, { from: 3800, to: 900, a: 0.003, r: 0.11, v: 0.6, q: 1.5 }); hiss(0.2, { type: 'highpass', from: 3000, to: 5000, a: 0.1, r: 0.4, v: 0.2 }); },
    wind() { thump(0, 0.5, 140); for (let i = 0; i < 3; i++) hiss(i * 0.09, { from: 3400, to: 500, a: 0.008, r: 0.16, v: 0.75, q: 2 }); },
    shadow() { thump(0, 1, 90); tone(0, { type: 'sawtooth', from: 180, to: 32, r: 0.8, v: 0.4 }); hiss(0, { type: 'lowpass', from: 1300, to: 70, a: 0.01, r: 0.9, v: 0.8 }); },
    light() { thump(0, 0.6, 180); [1047, 1319, 1568, 2093].forEach((f, i) => bell(i * 0.03, f, 0.2, 0.9)); hiss(0, { type: 'highpass', from: 7000, to: 2500, a: 0.004, r: 0.5, v: 0.5 }); },
    normal() { thump(0, 1, 190); hiss(0, { from: 1500, to: 300, a: 0.002, r: 0.16, v: 1, q: 0.7 }); }
  };
  const UI = {
    click() { tone(0, { type: 'triangle', from: 620, to: 880, r: 0.07, v: 0.28 }); },
    open() { hiss(0, { from: 500, to: 2200, a: 0.05, r: 0.15, v: 0.2 }); tone(0.02, { type: 'triangle', from: 440, to: 740, r: 0.15, v: 0.2 }); },
    correct() { [659, 784, 1047].forEach((f, i) => bell(i * 0.075, f, 0.26, 0.45)); },
    wrong() { tone(0, { type: 'triangle', from: 300, to: 230, r: 0.18, v: 0.35 }); tone(0.15, { type: 'triangle', from: 220, to: 160, r: 0.28, v: 0.35 }); },
    burst() { tone(0, { type: 'sawtooth', from: 110, to: 880, a: 0.4, r: 0.2, v: 0.22 }); [523, 659, 784, 1047, 1319].forEach((f, i) => bell(0.3 + i * 0.05, f, 0.24, 0.8)); thump(0.45, 0.9, 200); },
    gacha() { for (let i = 0; i < 14; i++) bell(i * 0.09, 400 * Math.pow(1.09, i), 0.13, 0.35); hiss(0, { from: 300, to: 5000, a: 1.2, r: 0.3, v: 0.35 }); UI.light(1.35); },
    light(at = 0) { [784, 988, 1175, 1568].forEach((f, i) => bell(at + i * 0.04, f, 0.24, 1)); },
    heal() { [523, 659, 784, 1047].forEach((f, i) => bell(i * 0.09, f, 0.16, 0.6)); },
    faint() { tone(0, { type: 'triangle', from: 420, to: 70, r: 0.8, v: 0.4 }); thump(0.6, 0.7); },
    step() { hiss(0, { type: 'lowpass', from: 700, to: 250, a: 0.002, r: 0.06, v: 0.25 }); }
  };
  const key = el => String(Array.isArray(el) ? el[0] : el || 'normal').toLowerCase();
  const VOL = new Map([[CAST, 1], [HIT, 2.1], [UI, 1.1]]);
  const api = window.GameSound = { element: 'normal', setup, CAST, HIT, UI, run(group, name) { loud = (VOL.get(group) || 1) * (name === 'click' || name === 'open' ? 2.6 : 1); (group[name] || group.normal || UI.click)(); loud = 1; },
    play(group, name) { if (soundManager.isMuted || !ready()) return; try { api.run(group, name); } catch (e) { /* sound must never stop the game */ } } };

  const files = AUDIO_ASSETS.sfx, MP3 = { levelUp: files.levelUp, victory: AUDIO_ASSETS.bgm.victory };
  soundManager.playSFX = function (name) {
    if (this.isMuted) return;
    if (MP3[name]) { const s = new Audio(MP3[name]); s.volume = 0.6; s.play().catch(() => {}); return; }
    if (name === 'attack') api.play(CAST, key(api.element)); else if (name === 'hit') api.play(HIT, key(api.element)); else api.play(UI, name);
  };
  /* music: fade instead of cutting */
  const fade = (a, to, ms, done) => { const from = a.volume, t0 = performance.now(); clearInterval(a.fader); a.fader = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / ms); a.volume = Math.max(0, Math.min(1, from + (to - from) * k)); if (k === 1) { clearInterval(a.fader); if (done) done(); } }, 40); };
  const songs = {};
  soundManager.playBGM = function (k) {
    if (this.isMuted || this.currentBGMKey === k || !AUDIO_ASSETS.bgm[k]) return; this.stopBGM();
    const a = songs[k] || (songs[k] = new Audio(AUDIO_ASSETS.bgm[k])); a.loop = true; a.volume = 0; this.currentBGM = a; this.currentBGMKey = k; a.play().then(() => { if (this.currentBGM === a) fade(a, 0.32, 900); }).catch(() => {});
  };
  soundManager.stopBGM = function () { const a = this.currentBGM; this.currentBGM = null; this.currentBGMKey = null; if (a) fade(a, 0, 500, () => { if (this.currentBGM !== a) { a.pause(); a.currentTime = 0; } }); };
  // Phones only allow sound after a tap: start the song then
  document.addEventListener('pointerdown', () => { if (!soundManager.isMuted) { ready(); const a = soundManager.currentBGM; if (a && a.paused) a.play().then(() => fade(a, 0.32, 600)).catch(() => {}); } });
  document.addEventListener('visibilitychange', () => { const a = soundManager.currentBGM; if (!a) return; if (document.hidden) a.pause(); else if (!soundManager.isMuted) a.play().catch(() => {}); });
  document.addEventListener('click', e => { const b = e.target.closest('button,.d-btn,.sidebar-pet-card,.spot'); if (b && !b.disabled && !b.closest('.ms-opts,#mcq-mode-container')) api.play(UI, 'click'); });

  /* which element is attacking right now */
  const wrap = (n, fn) => { const old = window[n]; if (typeof old === 'function') window[n] = function (...a) { fn(a); return old.apply(this, a); }; };
  const ofMove = id => { const m = findShopItem(id); return m && m.element; };
  wrap('usePowerAsync', a => { api.element = ofMove(a[0]); });
  wrap('processEnemyTurnAsync', () => { const b = gameState.battleState; api.element = b && b.enemy && b.enemy.element; });
  wrap('useRaidMove', a => { api.element = ofMove(a[0]); });
  wrap('usePvPAttack', a => { api.element = ofMove(a[0]); });
  wrap('towerAnimate', a => { api.element = (a[1] && a[1].element) || (a[0] && a[0].element); });
})();
