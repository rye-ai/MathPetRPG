/* Real 3D pets. pets/models.json says which picture has a 3D model (.glb). Everywhere the game shows that picture in 3D, the model is used.
   No model, or a slow internet? Then the rounded picture is shown as before. */
(function () {
  'use strict';
  if (!window.THREE) return;
  const norm = u => { u = String(u || '').split(/[?#]/)[0].replace(/^https:\/\/raw\.githubusercontent\.com\/[^/]+\/[^/]+\/main\//i, '').replace(location.origin, '').replace(/^\//, ''); try { return decodeURIComponent(u); } catch (e) { return u; } };
  let list = null, kit = null; const ready = new Map();
  const models = () => list || (list = fetch('pets/models.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).catch(() => { list = null; return {}; }));
  const loader = () => kit || (kit = window.GLB ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/glb-loader.min.js'; s.onload = ok; s.onerror = () => { kit = null; no(new Error('loader')); }; document.head.append(s); }));
  /* a model becomes: feet at 0, one unit tall, centered, nose to the right like the drawings */
  async function make(buf, turn = 0) {
    await loader(); const g = await GLB.parse(buf), root = new THREE.Group(), box = new THREE.Box3(), v = new THREE.Vector3(); root.add(g.scene); let skinned = false, tris = 0; g.scene.traverse(o => { if (o.isSkinnedMesh) skinned = true; }); root.rotation.y = (90 + (skinned ? turn : 0)) * Math.PI / 180; root.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); box.setFromObject(root, true); const h = box.max.y - box.min.y; if (!(h > 0)) throw new Error('empty'); const s = 1 / h, mid = box.getCenter(v).clone(), fix = new THREE.Matrix4().makeScale(s, s, s).multiply(new THREE.Matrix4().makeTranslation(-mid.x, -box.min.y, -mid.z)), long = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * s, parts = [];
    if (skinned) { const wrap = new THREE.Group(); wrap.add(root); root.applyMatrix4(fix); return { skinned: true, scene: wrap, clips: g.animations || [], long, tris }; }
    g.scene.traverse(o => {
      if (!o.isMesh) return; const a = o.geometry.attributes, n = a.position.count, M = fix.clone().multiply(o.matrixWorld), N = new THREE.Matrix3().getNormalMatrix(M), P = new Float32Array(n * 3), Q = new Float32Array(n * 3), geo = new THREE.BufferGeometry(), mat = [].concat(o.material)[0] || {}; if (!a.normal) o.geometry.computeVertexNormals(); const nor = o.geometry.attributes.normal;
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(M).toArray(P, i * 3); v.fromBufferAttribute(nor, i).applyMatrix3(N).normalize().toArray(Q, i * 3); } geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); if (a.uv) { const U = new Float32Array(n * 2); for (let i = 0; i < n; i++) { U[i * 2] = a.uv.getX(i); U[i * 2 + 1] = a.uv.getY(i); } geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); }
      // plain colors go into the model itself, so the game can still dim or brighten it
      const c = mat.color || new THREE.Color('#fff'), plain = Math.min(c.r, c.g, c.b) < 0.98; if (a.color || plain) { const K = new Float32Array(n * 3); for (let i = 0; i < n; i++) { K[i * 3] = c.r * (a.color ? a.color.getX(i) : 1); K[i * 3 + 1] = c.g * (a.color ? a.color.getY(i) : 1); K[i * 3 + 2] = c.b * (a.color ? a.color.getZ(i) : 1); } geo.setAttribute('color', new THREE.BufferAttribute(K, 3)); }
      if (o.geometry.index) { let ix = o.geometry.index; if (M.determinant() < 0) { ix = ix.clone(); for (let i = 0; i < ix.count; i += 3) { const k = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, k); } } geo.setIndex(ix); } parts.push({ geo, mat });
    }); if (!parts.length) throw new Error('empty'); const t = { parts, long, tris }; if (rigged(t, turn)) return t; t.feet = rig(t, 0); return t;
  }
  /* Finds the feet of a still model, straightens it, and works out which points belong to which leg. That is how a pet without any animation can walk. */
  function rigged(t, turn) { // four feet: the turn picks the next side. Anything else: turn the whole model first
    t.feet = rig(t, turn); if (t.feet === 4 || !turn) return true; const R = new THREE.Matrix4().makeRotationY(turn * Math.PI / 180); for (const p of t.parts) { p.geo.deleteAttribute('leg'); p.geo.deleteAttribute('part'); p.geo.applyMatrix4(R); } return false;
  }
  function rig(t, turn) {
    const C = 0.025, pts = []; for (const p of t.parts) { const a = p.geo.attributes.position, step = Math.max(1, Math.floor(a.count / 30000)); for (let i = 0; i < a.count; i += step) if (a.getY(i) < 0.42) pts.push([a.getX(i), a.getY(i), a.getZ(i)]); }
    const groups = lv => { const g = new Map(), out = [], seen = new Set(); for (const q of pts) if (q[1] < lv) { const k = Math.round(q[0] / C) + ',' + Math.round(q[2] / C); g.set(k, (g.get(k) || 0) + 1); } for (const k of g.keys()) { if (seen.has(k)) continue; seen.add(k); const st = [k], l = []; while (st.length) { const [a, b] = st.pop().split(',').map(Number); l.push([a * C, b * C]); for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) { const q = (a + i) + ',' + (b + j); if (g.has(q) && !seen.has(q)) { seen.add(q); st.push(q); } } } const x = l.reduce((s, v) => s + v[0], 0) / l.length, z = l.reduce((s, v) => s + v[1], 0) / l.length; out.push({ x, z, n: l.length, r: Math.max(...l.map(v => Math.hypot(v[0] - x, v[1] - z))) + C / 2 }); } const big = Math.max(0, ...out.map(o => o.n)); return out.filter(o => o.n > big * 0.25 && o.n > 2); };
    let feet = null, top = 0; for (let lv = 0.03; lv < 0.36; lv += 0.02) { const g = groups(lv); if (!feet) { if (g.length === 4 || g.length === 2) { feet = g; top = lv; } } else if (g.length === feet.length) top = lv; else break; } if (!feet || top < 0.05) return 0;
    if (feet.length === 4) { // the two front feet are the pair nearest to where the nose should be
      const cx = feet.reduce((s, f) => s + f.x, 0) / 4, cz = feet.reduce((s, f) => s + f.z, 0) / 4; feet.sort((a, b) => Math.atan2(a.z - cz, a.x - cx) - Math.atan2(b.z - cz, b.x - cx)); let best = null; for (let i = 0; i < 4; i++) { const A = feet[i], B = feet[(i + 1) % 4], D = feet[(i + 2) % 4], E = feet[(i + 3) % 4], x = (A.x + B.x - D.x - E.x) / 2, z = (A.z + B.z - D.z - E.z) / 2, l = Math.hypot(x, z); const wide = Math.hypot(A.x + E.x - B.x - D.x, A.z + E.z - B.z - D.z) / 2, k = (x / l) * 0.8 + (z / l) * -0.25 + 1.2 * Math.log(l / Math.max(0.05, wide)); if (l > 0.08 && (!best || k > best.k)) best = { k, a: Math.atan2(z, x), i }; } if (!best) return 0; for (let n = Math.round(turn / 90) % 4; n > 0; n--) { best.i = (best.i + 1) % 4; const A = feet[best.i], B = feet[(best.i + 1) % 4], D = feet[(best.i + 2) % 4], E = feet[(best.i + 3) % 4]; best.a = Math.atan2(A.z + B.z - D.z - E.z, A.x + B.x - D.x - E.x); }
      const R = new THREE.Matrix4().makeRotationY(best.a), v = new THREE.Vector3(); for (const p of t.parts) p.geo.applyMatrix4(R); for (const f of feet) { v.set(f.x, 0, f.z).applyMatrix4(R); f.x = v.x; f.z = v.z; } const fr = [feet[best.i], feet[(best.i + 1) % 4]]; feet.forEach(f => { f.front = fr.includes(f); }); const mid = (feet[0].z + feet[1].z + feet[2].z + feet[3].z) / 4; feet.forEach(f => { f.ph = (f.front === (f.z > mid) ? 0 : Math.PI) + (f.front ? 10 : 0); });
    } else { const z = (feet[0].z + feet[1].z) / 2, wide = Math.abs(feet[0].z - feet[1].z) > Math.abs(feet[0].x - feet[1].x); feet.forEach(f => { f.ph = (wide ? f.z > z : f === feet[0]) ? 0 : Math.PI; }); }
    const hip = Math.min(0.5, top + 0.13), s = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
    for (const p of t.parts) { const a = p.geo.attributes.position, L = new Float32Array(a.count * 4); for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); if (y > hip) continue; let f = feet[0], d = 9; for (const q of feet) { const e = Math.hypot(x - q.x, z - q.z) / q.r; if (e < d) { d = e; f = q; } } const w = (1 - s(top * 0.75, hip, y)) * (1 - s(1.25, 1.9, d)); if (w > 0.001) L.set([f.x, hip, f.ph, w], i * 4); } p.geo.setAttribute('leg', new THREE.BufferAttribute(L, 4)); }
    const four = feet.length === 4, mean = l => l.reduce((a, f) => a + f.x, 0) / l.length, xF = four ? mean(feet.filter(f => f.front)) : mean(feet), xH = four ? mean(feet.filter(f => !f.front)) : mean(feet), xM = (xF + xH) / 2, len = Math.max(0.12, xF - xH), low = four ? hip * 1.05 : 0.55, neck = four ? [xM + (xF - xM) * 0.7, Math.max(hip + 0.08, 0.42)] : [xM, 0.58], root = xH - 0.03;
    for (const p of t.parts) { const a = p.geo.attributes.position, K = new Float32Array(a.count * 2); for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i); K[i * 2] = four ? s(xM - len * 0.3, xM, x) * s(0, 0.3, x - xM + (y - 0.5) * 0.8) * s(low, low + 0.2, y) : s(0.52, 0.68, y); K[i * 2 + 1] = four ? s(0, 0.45, root - x) * s(hip * 0.3, hip, y) : s(0.12, 0.5, root - x) * s(0.1, 0.25, y); } p.geo.setAttribute('part', new THREE.BufferAttribute(K, 2)); }
    t.neck = neck; t.root = root; return feet.length;
  }
  /* how the body bends. Uniforms: H = head turn, nod, tilt. M = run, tuck (jump), paw, tail. N = neck and tail root */
  const LIVE = [`#include <common>
uniform float pT,pW,pA,pL;
#ifdef LEGS
uniform vec3 pH;uniform vec4 pM;uniform vec3 pN;attribute vec4 leg;attribute vec2 part;
vec2 rot(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}
vec3 headTurn(vec3 v){v.xz=rot(v.xz,pH.x*part.x);v.xy=rot(v.xy,pH.y*part.x);v.zy=rot(v.zy,pH.z*part.x);return v;}
#endif`, `#include <begin_vertex>
    { float y=position.y,x=position.x,z=position.z;
      #ifdef LEGS
      if(leg.w>0.){
        float fr=step(9.,leg.z),ph=pW+mix(leg.z-10.*fr,3.14*(1.-fr),pM.x),up=max(0.,cos(ph))*pA,hip=leg.y,knee=hip*.5;
        float an=sin(ph)*mix(.62,.85,pM.x)*pA+pM.y*mix(-.75,.85,fr)+pM.z*1.5*fr*smoothstep(0.,.02,z);
        float low=1.-smoothstep(knee*.7,knee*1.25,y);
        transformed.xy=vec2(leg.x,knee)+rot(transformed.xy-vec2(leg.x,knee),-(up*.75+pM.y*.5)*low);
        transformed.xy=mix(position.xy,leg.xy+rot(transformed.xy-leg.xy,an),leg.w);transformed.y+=up*.05*leg.w;
      }
      if(part.y>0.){vec3 o=vec3(pN.z,y*.5,0.);vec3 q=transformed-o;float sw=(sin(pT*2.4+z*3.)*(.16+.14*pA)+sin(pT*11.)*.3*pM.w)*part.y;q.xz=rot(q.xz,sw);q.xy=rot(q.xy,(-.05*sin(pT*1.7+z*2.)-.18*pM.x)*part.y);transformed=o+q;}
      vec3 o=vec3(pN.xy,0.);transformed=o+headTurn(transformed-o);transformed.y+=sin(pW*2.)*.016*pA*part.x;
      transformed.z*=1.+sin(pT*2.2)*.02;transformed.y+=sin(pT*2.2)*.007*smoothstep(.2,.7,y);
      #else
      float lg=pL*pA*(1.-smoothstep(.05,.34,y)),ph=pW+3.14*smoothstep(-.05,.05,x)+3.14*smoothstep(-.03,.03,z);
      transformed.x+=sin(ph)*lg*.13;transformed.y+=max(0.,cos(ph))*lg*.1;
      transformed.z*=1.+sin(pT*2.2)*.022;transformed.y+=sin(pT*2.2)*.008*smoothstep(.2,.7,y)+sin(pW*2.)*.014*pA*smoothstep(.35,.75,y);
      transformed.z+=sin(pT*3.1+x*5.)*smoothstep(.22,.75,-x)*(.035+.04*pA)+sin(pW+x*6.)*.05*pA*(1.-pL);
      #endif
    }`, `#include <beginnormal_vertex>
#ifdef LEGS
objectNormal=headTurn(objectNormal);
#endif`];
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, hill = k => Math.sin(Math.max(0, Math.min(1, k)) * Math.PI), ez = k => k * k * (3 - 2 * k);
  /* every move is a short recipe: k goes from 0 to 1. H = head, M = run, tuck, paw, tail. y = height, p = lean back, s = spin, x = forward */
  const MOVES = {
    swipe: [620, (k, o) => { o.paw = k < 0.35 ? -0.35 * ez(k / 0.35) : k < 0.55 ? -0.35 + 1.35 * (k - 0.35) / 0.2 : 1 - ez((k - 0.55) / 0.45); o.p = 0.3 * hill(k); o.nod = 0.15 * hill(k); o.x = 0.1 * hill(k); }],
    bite: [560, (k, o) => { o.nod = k < 0.4 ? 0.5 * ez(k / 0.4) : k < 0.6 ? 0.5 - 1 * (k - 0.4) / 0.2 : -0.5 * (1 - ez((k - 0.6) / 0.4)); o.p = 0.1 * hill(k * 2) - 0.1 * hill(k * 2 - 1); o.x = 0.16 * hill(k); }],
    spin: [720, (k, o) => { o.s = ez(k) * 6.2832; o.y = 0.14 * hill(k); o.wag = hill(k); o.tuck = 0.35 * hill(k); }],
    jump: [620, (k, o) => { o.y = 0.42 * hill(k); o.tuck = 0.9 * hill(k); o.p = 0.22 * Math.cos(k * Math.PI) * hill(k); }],
    happy: [1500, (k, o) => { const j = k * 3 % 1; o.y = 0.3 * hill(j) * (1 - k * 0.3); o.tuck = 0.7 * hill(j); o.wag = 1; o.nod = 0.25 * hill(j); o.turn = 0.3 * Math.sin(k * 12); }],
    hurt: [420, (k, o) => { o.nod = 0.35 * hill(k); o.p = 0.16 * hill(k); o.x = -0.1 * hill(k); o.tilt = 0.3 * Math.sin(k * 22) * (1 - k); }],
    look: [2600, (k, o) => { o.turn = 0.62 * Math.sin(k * 6.2832) * Math.min(1, hill(k) * 2); o.nod = 0.06 * hill(k); }],
    tilt: [1700, (k, o) => { o.tilt = 0.38 * Math.min(1, hill(k) * 1.8); o.turn = 0.2 * hill(k); }],
    sniff: [1900, (k, o) => { o.nod = -0.42 * Math.min(1, hill(k) * 1.6) + 0.05 * Math.sin(k * 40) * hill(k); }],
    stretch: [2000, (k, o) => { const h = Math.min(1, hill(k) * 1.5); o.p = -0.2 * h; o.nod = 0.38 * h; o.wag = 0.6 * h; }],
    wag: [1500, (k, o) => { o.wag = Math.min(1, hill(k) * 2); }]
  };
  function coat(src, geo) { const o = { map: src.map || null, normalMap: src.normalMap || null, vertexColors: !!(geo && geo.attributes.color), side: src.side === undefined ? THREE.FrontSide : src.side, alphaTest: src.alphaTest || (src.transparent ? 0.4 : 0), emissive: 0xffffff, emissiveMap: src.map || null, emissiveIntensity: src.map ? 0.24 : 0 }; const m = new THREE.MeshLambertMaterial(o); if (!src.map) m.emissive.set(0x000000); return m; }
  function build(t, relief, size, mirror) {
    const N = relief.N; let hi = N, lo = 0; for (let i = 0; i < N * N; i++) if (relief.h[i] > 0.15) { const y = Math.floor(i / N); if (y < hi) hi = y; if (y > lo) lo = y; } const tall = Math.min(1.05, Math.max(0.35, (lo - hi + 1) / N)), k = Math.min(tall, 1.2 / t.long) * (t.size || 1), group = new THREE.Group(), body = new THREE.Group(), mats = [], anim = { t: { value: Math.random() * 9 }, walk: { value: 0 }, amt: { value: 0 } }; body.scale.setScalar(k); group.add(body); const pet = { anim }; group.scale.set(mirror ? -size : size, size, size);
    director(pet, body, k, t); if (t.skinned) { const c = GLB.clone(t.scene); c.traverse(o => { if (o.isMesh) { const s = [].concat(o.material)[0]; o.material = coat(s, o.geometry); if (s.color && !s.map) o.material.color.copy(s.color); o.frustumCulled = false; mats.push(o.material); } }); body.add(c); if (t.clips.length) { const mix = new THREE.AnimationMixer(c), find = r => t.clips.find(a => r.test(a.name)), walk = find(/walk|run|trot|move/i), idle = find(/idle|stand|breath/i) || (walk ? null : t.clips[0]), A = idle && mix.clipAction(idle), W = walk && mix.clipAction(walk); [A, W].forEach(a => a && a.play()); let last = null, first = null; c.traverse(o => { if (o.isSkinnedMesh && !first) first = o; }); if (first) first.onBeforeRender = () => { pet.tick(); const n = anim.t.value, dt = last === null ? 0 : Math.max(0, Math.min(0.1, n - last)); last = n; if (!dt) return; const w = anim.amt.value; if (A) A.setEffectiveWeight(W ? 1 - w : 1); if (W) { W.setEffectiveWeight(A ? w : 1); W.timeScale = A ? 1 : w; } mix.update(dt); }; const hitAct = find(/attack|bite|claw|punch|swipe/i), hop = find(/jump|happy|victory/i); pet.clip = name => { const a = /swipe|bite|spin/.test(name) ? hitAct : /jump|happy/.test(name) ? hop : null; if (a) mix.clipAction(a).reset().setLoop(THREE.LoopOnce).setEffectiveWeight(2).play(); }; } else c.traverse(o => { if (o.isMesh && !pet.hooked) { pet.hooked = 1; o.onBeforeRender = () => pet.tick(); } }) }
    else for (const p of t.parts) { const m = coat(p.mat, p.geo); m.onBeforeCompile = s => { Object.assign(s.uniforms, { pT: anim.t, pW: anim.walk, pA: anim.amt, pH: pet.u.H, pM: pet.u.M, pN: pet.u.N, pL: { value: t.legs === 0 ? 0 : t.feet ? 1 : relief.legs } }); s.vertexShader = s.vertexShader.replace('#include <common>', LIVE[0]).replace('#include <begin_vertex>', LIVE[1]).replace('#include <beginnormal_vertex>', LIVE[2]); }; if (p.geo.attributes.leg) m.defines = { LEGS: 1 }; m.customProgramCacheKey = () => 'petmodel' + (p.geo.attributes.leg ? 'L' : ''); const mesh = new THREE.Mesh(p.geo, m); mesh.frustumCulled = false; mesh.onBeforeRender = () => pet.tick(); body.add(mesh); mats.push(m); }
    return Object.assign(pet, { group, mats, real: true, legs: t.feet || t.skinned ? 1 : relief.legs, foot: relief.foot, free() { mats.forEach(m => m.dispose()); } });
  }
  function director(pet, body, k, t) {
    const u = pet.u = { H: { value: new THREE.Vector3() }, M: { value: new THREE.Vector4() }, N: { value: new THREE.Vector3(...(t.neck || [0, 0.5]), t.root || -9) } }; let now = null, last = performance.now(), next = last + 2000 + Math.random() * 5000, air = 0, run = 0; pet.run = 0; pet.air = 0;
    pet.act = name => { if (!MOVES[name] || calm) return; now = { f: MOVES[name][1], ms: MOVES[name][0], s: performance.now(), idle: 0 }; if (pet.clip) pet.clip(name); };
    pet.tick = () => { const n = performance.now(), dt = Math.min(0.1, (n - last) / 1000); if (dt < 0.004) return; last = n; const o = { paw: 0, p: 0, nod: 0, x: 0, s: 0, y: 0, tuck: 0, wag: 0, turn: 0, tilt: 0 }, go = pet.anim.amt.value; if (!now && !calm && n > next) { next = n + 3500 + Math.random() * 6000; if (go < 0.1 && !pet.air) { const l = ['look', 'look', 'tilt', 'sniff', 'stretch', 'wag', 'wag'], m = MOVES[l[Math.floor(Math.random() * l.length)]]; now = { f: m[1], ms: m[0], s: n, idle: 1 }; } } if (now && now.idle && go > 0.2) now = null; if (now) { const q = (n - now.s) / now.ms; if (q >= 1) now = null; else now.f(q, o); }
      air += ((pet.air ? 1 : 0) - air) * Math.min(1, dt * 12); run += (Math.max(0, Math.min(1, pet.run)) - run) * Math.min(1, dt * 5); const gallop = run * go; u.H.value.set(o.turn, o.nod - 0.12 * gallop, o.tilt); u.M.value.set(run, Math.max(o.tuck, air * 0.8), o.paw, o.wag); body.position.set(o.x, o.y + Math.max(0, Math.sin(pet.anim.walk.value + 0.6)) * 0.09 * gallop, 0); body.rotation.set(0, o.s, o.p + Math.sin(pet.anim.walk.value) * 0.13 * gallop + air * 0.1); body.scale.setScalar(k); };
  }
  const drop = t => { if (t.parts) t.parts.forEach(p => { p.geo.dispose(); ['map', 'normalMap'].forEach(k => p.mat[k] && p.mat[k].dispose()); }); };
  const get = e => { if (!ready.has(e.file)) { ready.set(e.file, fetch(e.file).then(r => { if (!r.ok) throw new Error('model ' + r.status); return r.arrayBuffer(); }).then(b => make(b, e.turn || 0)).then(t => Object.assign(t, { size: e.size || 1, legs: e.legs })).catch(x => { console.warn('3D model not shown:', e.file, x.message); setTimeout(() => ready.delete(e.file), 60000); return null; })); if (ready.size > 30) { const [k, v] = ready.entries().next().value; ready.delete(k); v.then(t => t && drop(t)); } } return ready.get(e.file); };
  window.PetModel = {
    make, build, norm, models, MOVES: Object.keys(MOVES),
    /* gives a picture its model. Waits a few seconds at most, then the rounded picture goes first */
    async attach(img, url) { const e = (await models())[norm(url)]; if (!e || !e.file) return; if (e.file.includes('..') || /^(https?:)?\/\//.test(e.file)) return; let late = false; const got = get(e).then(t => { if (!t) return; img.__model = t; if (late) dispatchEvent(new CustomEvent('petmodel', { detail: norm(url) })); }); await Promise.race([got, new Promise(r => setTimeout(() => { late = true; r(); }, 6000))]); }
  };
})();
