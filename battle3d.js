/* 3D battle stage for Math Pet Adventure.
   Draws wild, boss, arena and quest battles in 3D from the game's own PNG art.
   Raids, PvP and the Tower keep their original look.
   If 3D can't run on a device, the original flat battle screen is used. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COLORS = { fire: 0xff7a2a, water: 0x3fa9ff, grass: 0x6fdc4b, electric: 0xffe14a, earth: 0xc99257, ice: 0xa5ecff, wind: 0xc9fff0, shadow: 0x9a5cff, light: 0xfff3b0, normal: 0xffffff };
  const colorOf = el => COLORS[String(Array.isArray(el) ? el[0] : el || 'normal').toLowerCase()] || 0xffffff;

  const css = document.createElement('style');
  css.textContent = `
  #battle-ui .battle-arena.b3d{aspect-ratio:auto;flex:1 1 0;min-height:190px;background-image:none!important;background-color:#16202e;overflow:hidden}
  #battle-ui .battle-arena.b3d ~ .battle-ui-panel{flex:0 0 auto;max-height:64%;padding:10px}
  .b3d-canvas{position:absolute;inset:0;width:100%;height:100%;display:block;z-index:1}
  .battle-arena.b3d .battler-visual{position:absolute;visibility:hidden;pointer-events:none}
  #battle-ui .battle-arena.b3d .battler{top:10px!important;bottom:auto!important;width:min(38%,280px)!important;max-width:none;transform:none!important;filter:none;z-index:30;background:rgba(15,23,42,.72);border-radius:12px;padding:8px 10px}
  #battle-ui .battle-arena.b3d #player-container{left:10px!important;right:auto!important}
  #battle-ui .battle-arena.b3d #enemy-container{right:10px!important;left:auto!important}
  .battle-arena.b3d .battle-name-plate{background:none;margin:2px 0 0;padding:0;flex-wrap:wrap}
  .battle-arena.b3d .hp-bar-container{margin:0}
  .b3d-toggle{position:absolute;right:10px;bottom:10px;z-index:40;border:0;border-radius:8px;padding:8px 12px;font:bold 13px Arial,sans-serif;color:#fff;background:rgba(15,23,42,.72);cursor:pointer}
  .b3d-toggle:focus-visible{outline:3px solid #ffe14a}`;
  document.head.appendChild(css);

  const images = new Map();
  function loadImage(url) {
    if (!images.has(url)) images.set(url, new Promise((ok, no) => {
      const i = new Image(); i.crossOrigin = 'anonymous';
      i.onload = () => window.PetModel ? PetModel.attach(i, url).catch(() => {}).then(() => ok(i)) : ok(i); i.onerror = () => { images.delete(url); no(new Error('image ' + url)); }; i.src = url;
    }));
    return images.get(url);
  }
  function emojiImage(ch) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'); g.font = '190px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch || '❓', 128, 140); return c;
  }
  function dot(soft) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(soft, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
  }

  /* Turns a flat drawing into a solid body: round where it is wide, thin at the tail, wings and outline. */
  function inflate(img) {
    const N = 96, c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, N, N);
    const px = g.getImageData(0, 0, N, N).data; // throws if the image host forbids reading
    const d = new Float32Array(N * N); let bottom = 0;
    for (let y = 0; y < N; y++) { let n = 0; for (let x = 0; x < N; x++) if (px[(y * N + x) * 4 + 3] > 110) { d[y * N + x] = 99; n++; } if (n > 2) bottom = y; }
    const at = (a, x, y) => x < 0 || y < 0 || x >= N || y >= N ? 0 : a[y * N + x], R = Math.SQRT2; // steps to the nearest edge
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (d[y * N + x]) d[y * N + x] = Math.min(d[y * N + x], at(d, x - 1, y) + 1, at(d, x, y - 1) + 1, at(d, x - 1, y - 1) + R, at(d, x + 1, y - 1) + R);
    for (let y = N - 1; y >= 0; y--) for (let x = N - 1; x >= 0; x--) if (d[y * N + x]) d[y * N + x] = Math.min(d[y * N + x], at(d, x + 1, y) + 1, at(d, x, y + 1) + 1, at(d, x + 1, y + 1) + R, at(d, x - 1, y + 1) + R);
    let s = d.map(v => v ? Math.sqrt(Math.min(1, (v - 0.5) / 15)) : 0);
    for (let k = 0; k < 4; k++) { const o = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let t = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) t += at(s, x + i, y + j); o[y * N + x] = t / 9; } s = o; }
    let legs = 0; for (const up of [0.05, 0.08, 0.11, 0.14]) { const y = Math.round(bottom - up * N); let runs = 0, len = 0; for (let x = 0; x <= N; x++) { if (at(d, x, y)) len++; else { if (len > 2) runs++; len = 0; } } if (runs > 1) legs++; }
    return { N, h: s, foot: 1 - (bottom + 1) / N, legs: legs > 1 ? 1 : 0 };
  }
  /* Near and far legs step in turn, tails sway, bodies breathe. Pets without legs wriggle instead. */
  const LIVE = ['#include <common>\nuniform float pT,pW,pA,pL,pF,pS;', `#include <begin_vertex>
    { float py=position.y+.5-pF,x=position.x,leg=pL*pA*(1.-smoothstep(.02,.3,py)),ph=pW+pS*1.57+3.14*smoothstep(-.07,.07,x);
      transformed.x+=sin(ph)*leg*.1;transformed.y+=max(0.,cos(ph))*leg*.07;
      transformed.z*=1.+sin(pT*2.2)*.035;transformed.y+=sin(pT*2.2)*.008*smoothstep(.2,.6,py)+sin(pW*2.)*.016*pA*smoothstep(.05,.3,x)*smoothstep(.3,.6,py);
      transformed.z+=sin(pT*3.1+x*6.)*smoothstep(.12,.5,-x)*(.03+.035*pA)+sin(pW+x*7.)*.045*pA*(1.-pL); }`];
  function buildPet(img, size, mirror, opt) {
    const relief = inflate(img); if (img.__model) try { return PetModel.build(img.__model, relief, size, mirror); } catch (e) { console.warn('3D model skipped', e); }
    const seg = opt && opt.seg || 56, fat = opt && opt.fat || 0.15, tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.needsUpdate = true;
    const group = new THREE.Group(), mats = [], geos = [], anim = { t: { value: Math.random() * 9 }, walk: { value: 0 }, amt: { value: 0 } };
    for (const side of [1, -1]) {
      const geo = new THREE.PlaneGeometry(1, 1, seg, seg), p = geo.attributes.position, uv = geo.attributes.uv, N = relief.N;
      for (let i = 0; i < p.count; i++) { const x = Math.min(N - 1, Math.round(uv.getX(i) * (N - 1))), y = Math.min(N - 1, Math.round((1 - uv.getY(i)) * (N - 1))); p.setZ(i, side * relief.h[y * N + x] * fat); }
      if (side < 0) { const ix = geo.index.array; for (let i = 0; i < ix.length; i += 3) { const k = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = k; } } geo.computeVertexNormals();
      const mat = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.45, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.28 });
      mat.onBeforeCompile = s => { Object.assign(s.uniforms, { pT: anim.t, pW: anim.walk, pA: anim.amt, pL: { value: relief.legs }, pF: { value: relief.foot }, pS: { value: side } }); s.vertexShader = s.vertexShader.replace('#include <common>', LIVE[0]).replace('#include <begin_vertex>', LIVE[1]); };
      const m = new THREE.Mesh(geo, mat); m.position.y = 0.5 - relief.foot; group.add(m); mats.push(mat); geos.push(geo);
    }
    group.scale.set(mirror ? -size : size, size, size);
    return { group, mats, anim, legs: relief.legs, foot: relief.foot, free() { geos.forEach(g => g.dispose()); mats.forEach(m => m.dispose()); tex.dispose(); } };
  }

  window.PetMesh = { inflate, build: buildPet, load: loadImage, emoji: emojiImage }; // the 3D world uses the same rounded pets

  class Stage {
    constructor(arena) {
      this.arena = arena;
      this.canvas = document.createElement('canvas'); this.canvas.className = 'b3d-canvas'; this.canvas.setAttribute('aria-hidden', 'true');
      this.r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'low-power' });
      this.quality = 1; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 120);
      this.home = new THREE.Vector3(0, 2.2, 11);
      this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f9c, 1.7));
      const sun = new THREE.DirectionalLight(0xfff1d6, 2.1); sun.position.set(-4, 7, 6); this.scene.add(sun);
      this.flash = new THREE.PointLight(0xffffff, 0, 14); this.scene.add(this.flash);
      this.soft = dot(0.35);
      this.f = { player: this.slot(-1), enemy: this.slot(1) };
      this.pool();
      this.tw = []; this.t = 0; this.punch = 0; this.shake = 0; this.px = 0; this.py = 0; this.lx = 0; this.ly = 0;
      arena.addEventListener('pointermove', e => { const b = arena.getBoundingClientRect(); this.px = (e.clientX - b.left) / b.width * 2 - 1; this.py = (e.clientY - b.top) / b.height * 2 - 1; });
      this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); api.fail('graphics were reset'); });
      this.slow = []; this.loop = this.loop.bind(this); this.fx = window.BattleFX ? new BattleFX(this) : null;
    }
    slot(dir) {
      const root = new THREE.Group(), shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.soft || (this.soft = dot(0.35)), color: 0, transparent: true, opacity: 0.62, depthWrite: false }));
      shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02; this.scene.add(root); this.scene.add(shadow);
      return { dir, root, shadow, key: '', size: 3, ox: 0, oy: 0, rz: 0, sq: 0, glow: 0, down: false };
    }
    pool() {
      const n = 220, g = new THREE.BufferGeometry(); this.pn = n; this.pp = new Float32Array(n * 3).fill(-99); this.pc = new Float32Array(n * 3); this.parts = []; this.next = 0;
      g.setAttribute('position', new THREE.BufferAttribute(this.pp, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.pc, 3));
      this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.3, map: this.soft, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.points.frustumCulled = false; this.scene.add(this.points);
      for (let i = 0; i < n; i++) this.parts.push({ life: 0 });
      const a = 70, ag = new THREE.BufferGeometry(); this.air = new Float32Array(a * 3); for (let i = 0; i < a; i++) { this.air[i * 3] = Math.random() * 18 - 9; this.air[i * 3 + 1] = Math.random() * 7; this.air[i * 3 + 2] = Math.random() * 11 - 5; }
      ag.setAttribute('position', new THREE.BufferAttribute(this.air, 3)); this.airP = new THREE.Points(ag, new THREE.PointsMaterial({ size: 0.11, map: this.soft, color: 0xfff6c4, transparent: true, opacity: 0.8, depthWrite: false })); this.airP.frustumCulled = false; this.scene.add(this.airP);
    }
    spark(x, y, z, vx, vy, vz, col, life) { const i = this.next; this.next = (i + 1) % this.pn; this.parts[i] = { life, max: life, vx, vy, vz, c: new THREE.Color(col) }; this.pp.set([x, y, z], i * 3); }
    burst(p, col, n, sp) { for (let i = 0; i < n * this.quality; i++) { const a = Math.random() * 6.28, b = Math.random() * 2 - 1, s = sp * (0.4 + Math.random()); this.spark(p.x, p.y, p.z + 0.4, Math.cos(a) * s, b * s + 1.5, Math.sin(a) * s * 0.6, col, 0.5 + Math.random() * 0.5); } }

    /* Folds the painted background into a floor, a far wall and nearer sides, so it shifts like a real place. */
    async background(url) {
      if (url === this.bgUrl) return; this.bgUrl = url;
      const img = await loadImage(url); if (this.bgUrl !== url) return;
      const proj = new THREE.PerspectiveCamera(47, 16 / 9, 0.1, 200); proj.position.copy(this.home); proj.updateMatrixWorld(true); proj.updateProjectionMatrix();
      const geo = new THREE.PlaneGeometry(1, 1, 64, 44), p = geo.attributes.position, uv = geo.attributes.uv, v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        const u = uv.getX(i) * 2 - 1, w = uv.getY(i) * 2 - 1; v.set(u, w, 0.5).unproject(proj).sub(this.home).normalize();
        let d = (29 - 17 * Math.pow(Math.abs(u), 2.2)) / -v.z; if (v.y < -0.001) d = Math.min(d, this.home.y / -v.y);
        v.multiplyScalar(d).add(this.home); p.setXYZ(i, v.x, v.y, v.z);
      }
      const tex = new THREE.Texture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true;
      if (this.bg) { this.scene.remove(this.bg); this.bg.geometry.dispose(); this.bg.material.map.dispose(); this.bg.material.dispose(); }
      this.bg = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })); this.bg.renderOrder = -1; this.scene.add(this.bg);
      const air = window.battleAir, name = url.startsWith('data:') ? '' : decodeURIComponent(url), snow = air ? air === 'snow' : /\(3\)/.test(name), sand = air ? air === 'sand' : /\(1\)/.test(name); this.fall = snow ? -0.9 : sand ? 0 : 0.12; this.drift = sand ? 1.6 : 0.15; this.airP.material.color.set(snow ? 0xffffff : sand ? 0xffd79a : 0xfff6c4);
    }
    async fighter(who, e, pxSize) {
      const s = this.f[who], key = (e.image || e.emoji) + pxSize; s.el = e.element;
      if (s.key === key) { if (s.down && e.up) this.revive(s); return; }
      s.key = key; let img; try { img = e.image ? await loadImage(e.image) : emojiImage(e.emoji); } catch (x) { img = emojiImage(e.emoji); }
      if (s.key !== key) return;
      const pet = buildPet(img, 1, who === 'enemy'); if (s.pet) { s.root.remove(s.pet.group); s.pet.free(); }
      s.pet = pet; s.size = pxSize / 54; s.root.add(pet.group); this.revive(s); this.place();
      s.oy = calm ? 0 : 3; this.tween(450, k => { s.oy = calm ? 0 : 3 * (1 - k * k); }, () => { s.sq = 0.22; this.burst(s.root.position, 0xd8cfae, 14, 1.6); });
    }
    revive(s) { s.down = false; if (this.fx) this.fx.clear(); s.rz = 0; s.glow = 0; s.ox = 0; s.oy = 0; if (s.pet) s.pet.mats.forEach(m => m.color.set(0xffffff)); }
    place() {
      const w = this.arena.clientWidth || 1, h = this.arena.clientHeight || 1, a = w / h; if (w === this.w && h === this.h && !this.dirty) { /* same size */ }
      this.w = w; this.h = h; this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.quality < 1 ? 0.75 : 1.5)); this.r.setSize(w, h, false); if (this.fx) this.fx.size(this.r.domElement.height * 1.35);
      const maxH = Math.tan(23.5 * Math.PI / 180) * (16 / 9) * 0.93; this.cam.aspect = a; this.cam.fov = Math.min(40, 2 * Math.atan(maxH / a) * 180 / Math.PI); this.cam.updateProjectionMatrix();
      const half = Math.tan(this.cam.fov * Math.PI / 360) * this.home.z; this.aim = Math.min(2.2, half * 0.78); // look lower on wide, short screens so feet stay in view
      const x = Math.min(3.5, half * a * 0.53), fit = Math.min(1, half * a / 5.6, half / 4);
      for (const s of [this.f.player, this.f.enemy]) { s.x = s.dir * x; s.z = s.dir > 0 ? -0.6 : 0.5; s.fit = fit; }
    }
    tween(ms, fn, done) { this.tw.push({ t: 0, ms, fn, done }); }
    center(who) { const s = this.f[who]; return new THREE.Vector3(s.x + s.ox, s.oy + s.size * s.fit * 0.42, s.z); }
    screen(who) { const v = this.center(who); v.y += this.f[who].size * this.f[who].fit * 0.3; v.project(this.cam); return { x: (v.x + 1) / 2 * this.arena.clientWidth, y: (1 - v.y) / 2 * this.arena.clientHeight }; }
    lunge(who) { const s = this.f[who]; if (s.pet && s.pet.act) s.pet.act(['swipe', 'bite', 'spin'][Math.floor(Math.random() * 3)]); this.tween(300, k => { const b = Math.sin(k * Math.PI); s.ox = -s.dir * b * 1.5; s.oy = b * 0.7; s.rz = s.dir * b * 0.18; }, () => { s.ox = s.oy = s.rz = 0; }); if (!calm) this.punch = 1; }
    get el() { return String(Array.isArray(this.moveEl) ? this.moveEl[0] : this.moveEl || 'normal').toLowerCase(); }
    /* gather power, leap, then launch. ATTACK_MS is when the hit lands. */
    shoot(who, image, power) {
      const el = this.el, col = colorOf(el), to = this.center(who === 'player' ? 'enemy' : 'player'), s = this.f[who]; if (this.fx) this.fx.charge(who, el, 380);
      if (!calm) this.tween(360, k => { s.sq = 0.12 * k; this.focus = { x: s.x * 0.25, k: Math.sin(k * Math.PI / 2) }; });
      const mat = new THREE.SpriteMaterial({ map: this.soft, color: col, transparent: true, opacity: 0, depthWrite: false }), sp = new THREE.Sprite(mat); sp.renderOrder = 6; this.scene.add(sp); let tex;
      if (image && /^(http|sprite|\.|\/)/.test(image)) loadImage(image).then(i => { tex = new THREE.Texture(i); tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true; mat.map = tex; mat.color.set(0xffffff); mat.needsUpdate = true; }).catch(() => {});
      const size = power ? 3.1 : 2.5;
      this.tween(360, () => {}, () => { this.lunge(who); const from = this.center(who); mat.opacity = 1;
        this.tween(430, k => { const q = k * k, a = Math.atan2(Math.cos(q * Math.PI) * 1.2, Math.abs(to.x - from.x)); sp.position.lerpVectors(from, to, q); sp.position.y += Math.sin(q * Math.PI) * 0.9; sp.position.z += Math.sin(q * Math.PI) * 1.3 + 0.4; sp.scale.setScalar(size * (0.6 + q * 0.6)); mat.rotation = s.dir < 0 ? a : Math.PI - a; this.flash.color.set(col); this.flash.position.copy(sp.position); this.flash.intensity = 40; if (this.fx) this.fx.trail(el, sp.position); this.focus = { x: (s.x + (to.x - s.x) * q) * 0.25, k: 1 }; },
          () => { this.scene.remove(sp); mat.dispose(); if (tex) tex.dispose(); }); });
    }
    hit(who, big) {
      const s = this.f[who], c = this.center(who), el = this.el; s.sq = big ? 0.45 : 0.3; s.glow = 1; if (s.pet && s.pet.act) s.pet.act('hurt'); if (!calm) { this.shake = big ? 0.42 : 0.2; this.freeze = big ? 0.11 : 0.06; } this.flash.color.set(colorOf(el)); this.flash.position.copy(c); this.flash.position.z += 2; this.flash.intensity = big ? 110 : 60;
      if (this.fx) this.fx.impact(who, el, big); else this.burst(c, colorOf(el), big ? 60 : 28, big ? 5 : 3); this.tween(260, k => { s.ox = s.dir * Math.sin(k * Math.PI) * (big ? 1 : 0.5); }, () => { s.ox = 0; });
    }
    faint(who) { const s = this.f[who]; if (s.down) return; s.down = true; const w = this.f[who === 'enemy' ? 'player' : 'enemy']; if (w.pet && w.pet.act && !w.down) setTimeout(() => w.pet && w.pet.act('happy'), 500); this.tween(650, k => { s.rz = -s.dir * k * k * 1.35; if (s.pet) s.pet.mats.forEach(m => m.color.setScalar(1 - 0.55 * k)); }, () => this.burst(s.root.position, 0xd8cfae, 24, 2)); }
    start() { if (!this.on) { this.on = true; this.last = 0; this.slow = []; requestAnimationFrame(this.loop); } }
    stop() { this.on = false; }
    loop(now) {
      if (!this.on) return; if (!this.canvas.isConnected || !this.canvas.offsetParent) { this.on = false; return; }
      requestAnimationFrame(this.loop); const gap = this.last ? now - this.last : 16; if (this.quality < 1 && this.last && gap < 30) return; this.last = now;
      if (!document.hidden && gap < 1000 && !api.forced) { this.slow.push(gap); if (this.slow.length === 60) { const mid = this.slow.slice(10).sort((a, b) => a - b)[25]; this.slow = []; if (mid > 110 && this.quality < 1) return api.fail('this device is too slow'); if (mid > 42 && this.quality === 1) { this.quality = 0.4; this.airP.visible = false; this.place(); } } }
      let dt = Math.min(0.05, gap / 1000); if (this.freeze > 0) { this.freeze -= dt; dt *= 0.12; } this.t += dt; const t = this.t;
      if (this.arena.clientWidth !== this.w || this.arena.clientHeight !== this.h) this.place();
      for (const w of this.tw.slice()) { w.t += Math.min(gap, 200); const k = Math.min(1, w.t / w.ms); w.fn(k); if (k === 1) { this.tw.splice(this.tw.indexOf(w), 1); if (w.done) w.done(); } }
      for (const s of [this.f.player, this.f.enemy]) {
        if (!s.pet) { s.shadow.visible = false; continue; } const S = s.size * s.fit, br = s.down || calm ? 0 : Math.sin(t * 2.3 + s.dir) * 0.022; s.sq *= Math.pow(0.0015, dt); s.glow *= Math.pow(0.002, dt); const q = s.sq * Math.cos(t * 26);
        s.root.position.set(s.x + s.ox, s.oy, s.z); s.root.scale.set(S * (1 - br + q * 0.5), S * (1 + br - q), S); s.root.rotation.set(0, s.dir * -0.3 + (calm ? 0 : Math.sin(t * 0.8 + s.dir) * 0.16), s.rz);
        if (!calm && !s.down) s.pet.anim.t.value += dt; s.pet.mats.forEach(m => { m.emissiveIntensity = 0.28 + s.glow * 1.6; }); s.shadow.visible = true; s.shadow.position.set(s.x + s.ox, 0.02, s.z); const sh = S * (0.95 - Math.min(0.5, s.oy * 0.14)); s.shadow.scale.set(sh, sh * 0.5, 1);
      }
      for (let i = 0; i < this.pn; i++) { const p = this.parts[i]; if (p.life <= 0) { this.pp[i * 3 + 1] = -99; continue; } p.life -= dt; p.vy -= 3.2 * dt; this.pp[i * 3] += p.vx * dt; this.pp[i * 3 + 1] += p.vy * dt; this.pp[i * 3 + 2] += p.vz * dt; const k = Math.max(0, p.life / p.max); this.pc[i * 3] = p.c.r * k; this.pc[i * 3 + 1] = p.c.g * k; this.pc[i * 3 + 2] = p.c.b * k; }
      if (this.fx) this.fx.step(dt);
      this.points.geometry.attributes.position.needsUpdate = this.points.geometry.attributes.color.needsUpdate = true;
      if (this.airP.visible && !calm) { const a = this.air; for (let i = 0; i < a.length; i += 3) { a[i] += ((this.drift || 0) + Math.sin(t + i) * 0.12) * dt; a[i + 1] += (this.fall || 0) * dt; if (a[i] > 9) a[i] = -9; if (a[i + 1] > 7) a[i + 1] = 0; if (a[i + 1] < 0) a[i + 1] = 7; } this.airP.geometry.attributes.position.needsUpdate = true; }
      this.flash.intensity *= Math.pow(0.0008, dt); this.punch *= Math.pow(0.04, dt); this.shake *= Math.pow(0.003, dt); this.lx += (this.px - this.lx) * 3 * dt; this.ly += (this.py - this.ly) * 3 * dt;
      this.fk = (this.fk || 0) + ((this.focus ? this.focus.k : 0) - (this.fk || 0)) * Math.min(1, dt * 7); this.fxx = (this.fxx || 0) + ((this.focus ? this.focus.x : 0) - (this.fxx || 0)) * Math.min(1, dt * 6); if (!this.tw.length) this.focus = null; const fk = calm ? 0 : this.fk, fx = calm ? 0 : this.fxx;
      if (this.bg) this.bg.material.color.setScalar(1 - 0.42 * this.fk);
      const m = calm ? 0 : 1, j = () => (Math.random() - 0.5) * this.shake;
      this.cam.position.set(this.home.x + fx * 0.5 + m * (Math.sin(t * 0.35) * 0.45 + this.lx * 0.45) + j(), this.home.y + m * (Math.sin(t * 0.5) * 0.08 - this.ly * 0.12) + j(), this.home.z - this.punch * 0.7 - fk * 1.1);
      this.cam.lookAt(this.cam.position.x * 0.35 + fx * 0.6, this.aim + (this.cam.position.y - 2.2) * 0.4, 0); this.r.render(this.scene, this.cam);
    }
  }

  const api = window.Battle3D = {
    stage: null, failed: false, forced: store.get('battle3d') === 'force', wanted: store.get('battle3d') !== 'off',
    get active() { return !!(this.stage && this.stage.on && this.stage.arena.classList.contains('b3d')); },
    hide() { if (this.stage) { this.stage.stop(); this.stage.arena.classList.remove('b3d'); this.stage.canvas.remove(); } },
    fail(why) { console.warn('3D battle switched off: ' + why); this.failed = true; this.hide(); this.button(); },
    button() {
      const arena = document.querySelector('#battle-ui .battle-arena'); let b = arena.querySelector('.b3d-toggle');
      if (this.failed) { if (b) b.remove(); return; }
      if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'b3d-toggle'; b.onclick = () => { this.wanted = !this.wanted; store.set('battle3d', this.wanted ? 'on' : 'off'); this.show(); }; arena.appendChild(b); }
      b.style.display = ''; b.textContent = this.wanted ? '3D: On' : '3D: Off';
    },
    show() {
      const bs = gameState.battleState, pet = gameState.pets.find(p => p.id === gameState.currentPetId); if (!gameState.inBattle || !bs || !pet) return;
      this.button(); if (this.failed || !this.wanted || !window.THREE) return this.hide();
      try {
        const arena = document.querySelector('#battle-ui .battle-arena'); if (!this.stage) this.stage = new Stage(arena); const s = this.stage;
        if (!s.canvas.isConnected) arena.prepend(s.canvas); arena.classList.add('b3d'); s.place(); s.start();
        const bg = (arena.style.backgroundImage.match(/url\(["']?(.*?)["']?\)$/) || [])[1]; if (bg) s.background(bg).catch(e => this.fail(e.message));
        const ok = p => p.catch(e => this.fail(e.message));
        ok(s.fighter('player', { image: pet.image, emoji: pet.emoji, element: pet.element, up: bs.playerHP > 0 }, getBattlerSize(pet, false, false)));
        ok(s.fighter('enemy', { image: bs.enemy.image, emoji: bs.enemy.emoji, element: bs.enemy.element, up: bs.enemyHP > 0 }, getBattlerSize(bs.enemy, bs.isBoss, bs.isArena)));
      } catch (e) { this.fail(e.message); }
    }
  };

  /* ---- Connect to the game ---- */
  const wrap = (name, fn) => { const old = window[name]; if (typeof old === 'function') window[name] = function (...a) { return fn.call(this, old, a); }; };
  const sideOf = el => el && (el.id === 'player-container' || el.id === 'battle-player-visual') ? 'player' : el && (el.id === 'enemy-container' || el.id === 'battle-enemy-visual') ? 'enemy' : null;
  wrap('startBattle', (old, a) => { if (api.stage) { api.stage.f.player.key = api.stage.f.enemy.key = ''; } return old(...a); });
  wrap('renderBattle', (old, a) => { const r = old(...a); api.show(); return r; });
  const flat = (old, a) => { api.hide(); const b = document.querySelector('.b3d-toggle'); if (b) b.style.display = 'none'; return old(...a); };
  ['startRaidEngine', 'joinRaid', 'renderPvPBattle', 'renderRaidPlayerSide'].forEach(n => wrap(n, flat));
  wrap('usePowerAsync', (old, a) => { if (api.stage) { const m = findShopItem(a[0]); api.stage.moveEl = m && m.element; } return old(...a); });
  wrap('processEnemyTurnAsync', (old, a) => { const b = gameState.battleState; if (api.stage) api.stage.moveEl = b && b.enemy && b.enemy.element; return old(...a); });
  wrap('createProjectile', (old, a) => { const w = sideOf(a[1]); if (!api.active || !w) return old(...a); api.stage.shoot(w, a[0], window.mathStrikeMult > 1); });
  wrap('showFloatingText', (old, a) => {
    const [el, text, type] = a, w = sideOf(el); if (!api.active || !w) return old(...a); const s = api.stage;
    if (/^-\d/.test(text)) { s.hit(w, type === 'crit' && w === 'enemy' || type === 'super'); const bs = gameState.battleState; if (w === 'enemy' && bs && bs.enemyHP <= 0) setTimeout(() => s.faint('enemy'), 250); }
    const p = s.screen(w), h = document.createElement('div'); h.style.cssText = `position:absolute;z-index:60;width:0;height:0;left:${p.x}px;top:${Math.max(90, p.y)}px`; s.arena.appendChild(h); old(h, text, type); setTimeout(() => h.remove(), 1100);
  });
  for (const w of ['player', 'enemy']) {
    const el = $(`battle-${w}-visual`); let was = '';
    new MutationObserver(() => { const an = el.style.animation; if (api.active) { if (w === 'enemy' && an.includes('attackLunge') && !was.includes('attackLunge')) api.stage.lunge(w); if (el.style.filter.includes('grayscale')) { if (!api.stage.f[w].down && window.GameSound) GameSound.play(GameSound.UI, 'faint'); api.stage.faint(w); } } was = an; }).observe(el, { attributes: true, attributeFilter: ['style'] });
  }
})();
