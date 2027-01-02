/* Natural surfaces for the 3D Wilds, made in code so there is nothing to download:
   tiling grass, dirt, rock and sand with normal, height and roughness detail, leaves, bark, and the camera finish (bloom and color). */
(function () {
  'use strict';
  if (!window.THREE) return;
  const rnd = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hash = (x, y, s) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const mod = (a, b) => ((a % b) + b) % b;
  /* noise and pebbles that repeat without a seam every P cells */
  const wrap = (x, y, P, s) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), h = (a, b) => hash(mod(a, P), mod(b, P), s); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
  const fbm = (u, v, P, s, n = 4) => { let a = 0, k = 0.5, t = 0; for (let i = 0; i < n; i++) { a += wrap(u * P, v * P, P, s + i) * k; t += k; k *= 0.5; P *= 2; } return a / t; };
  const cells = (u, v, P, s) => { const x = u * P, y = v * P, i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const m = mod(i + p, P), n = mod(j + q, P), d = Math.hypot(i + p + hash(m, n, s) - x, j + q + hash(m, n, s + 1) - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return [a, b]; };
  let arr = null;
  /* four layers in one texture: red and green = slope, blue = brightness, alpha = height */
  function layers() {
    if (arr) return arr; const N = 256, data = new Uint8Array(N * N * 4 * 4), H = new Float32Array(N * N), L = new Float32Array(N * N);
    const make = [ // grass, dirt, rock, sand
      () => { for (let i = 0; i < N * N; i++) { const u = (i % N) / N, v = Math.floor(i / N) / N; H[i] = fbm(u, v, 8, 1, 3) * 0.35; L[i] = 0.3 + fbm(u, v, 5, 9, 3) * 0.3; } const r = rnd(5); for (let k = 0; k < 5200; k++) { let x = r() * N, y = r() * N; const a = r() * 6.28, n = 7 + r() * 9, t = 0.35 + r() * 0.65; for (let s = 0; s < n; s++) { const i = mod(Math.round(y), N) * N + mod(Math.round(x), N), z = t * (1 - s / n * 0.5); if (z > H[i]) { H[i] = z; L[i] = 0.34 + t * 0.34 + s / n * 0.1; } x += Math.cos(a + s * 0.05); y += Math.sin(a + s * 0.05); } } },
      () => { for (let i = 0; i < N * N; i++) { const u = (i % N) / N, v = Math.floor(i / N) / N, [a, b] = cells(u, v, 15, 3), [c] = cells(u, v, 34, 7), stone = Math.max(0, 1 - a * 2.1) * (hash(Math.floor(u * 15), Math.floor(v * 15), 4) > 0.45 ? 1 : 0.2), f = fbm(u, v, 9, 21); H[i] = f * 0.45 + Math.sqrt(stone) * 0.45 + Math.max(0, 0.5 - c) * 0.2; L[i] = 0.36 + f * 0.24 + Math.min(0.16, stone * 0.3); } },
      () => { for (let i = 0; i < N * N; i++) { const u = (i % N) / N, v = Math.floor(i / N) / N, w = fbm(u, v, 5, 31), [a, b] = cells(u + w * 0.06, v + w * 0.06, 6, 11), crack = Math.min(1, (b - a) * 7), f = fbm(u, v, 12, 41); H[i] = crack * 0.45 + f * 0.35 + w * 0.3; L[i] = 0.26 + crack * 0.14 + f * 0.26; } },
      () => { for (let i = 0; i < N * N; i++) { const u = (i % N) / N, v = Math.floor(i / N) / N, w = fbm(u, v, 4, 51); H[i] = 0.45 + Math.sin((v * 9 + u * 4 + w * 2.6) * 6.283) * 0.07 * w * 2 + w * 0.2 + fbm(u, v, 40, 61, 2) * 0.2; L[i] = 0.42 + fbm(u, v, 48, 71, 2) * 0.18 + (H[i] - 0.5) * 0.12; } }
    ];
    make.forEach((f, k) => { f(); const o = k * N * N * 4, at = (x, y) => H[mod(y, N) * N + mod(x, N)], g = [3.2, 5, 6, 4][k]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, j = o + i * 4; data[j] = Math.max(0, Math.min(255, 127.5 - (at(x + 1, y) - at(x - 1, y)) * g * 40)); data[j + 1] = Math.max(0, Math.min(255, 127.5 - (at(x, y + 1) - at(x, y - 1)) * g * 40)); data[j + 2] = Math.max(0, Math.min(255, L[i] * 255)); data[j + 3] = Math.max(0, Math.min(255, H[i] * 255)); } });
    arr = new THREE.DataArrayTexture(data, N, N, 4); arr.wrapS = arr.wrapT = THREE.RepeatWrapping; arr.minFilter = THREE.LinearMipmapLinearFilter; arr.magFilter = THREE.LinearFilter; arr.generateMipmaps = true; arr.anisotropy = 4; arr.needsUpdate = true; return arr;
  }
  const NOISE = 'float hh(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}';
  const HEAD = 'varying vec3 wP,wN;uniform highp sampler2DArray tx;uniform float wt;vec3 gN;float gR,gO;' + NOISE + 'vec4 tri(float k,float s,vec3 n){vec3 a=pow(abs(n),vec3(4.));a/=a.x+a.y+a.z;return texture(tx,vec3(wP.zy*s,k))*a.x+texture(tx,vec3(wP.xz*s,k))*a.y+texture(tx,vec3(wP.xy*s,k))*a.z;}';
  const FINISH = s => s.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gO;reflectedLight.indirectSpecular*=gO;');
  const cloud = 'float cs=smoothstep(.42,.72,nn(wP.xz*.021+wt*.035)*.7+nn(wP.xz*.06-wt*.03)*.3);'; // slow cloud shadows
  /* the ground: real blending of four surfaces, wet banks, baked shading */
  function ground(d, time, rock, sand) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }); m.envMapIntensity = 0.75;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { tx: { value: layers() }, wt: time, cP: { value: new THREE.Color(d.path) }, cR: { value: rock }, cS: { value: sand }, hot: { value: d.lava ? 1 : 0 }, moist: { value: d.dry ? 0 : 1 }, ice: { value: d.id === 'frost' ? 1 : 0 }, cl: { value: d.stars || d.lava ? 0.25 : 0.42 } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mixw;varying vec4 vW;varying vec3 wP,wN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwP=position;wN=normal;vW=mixw;');
      s.fragmentShader = FINISH(s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD + 'varying vec4 vW;uniform vec3 cP,cR,cS;uniform float hot,ice,cl,moist;').replace('#include <color_fragment>', `
        vec3 bn=normalize(wN);vec2 q=wP.xz;
        vec4 t0=mix(texture(tx,vec3(q*.34,0.)),texture(tx,vec3(q.yx*.11+.37,0.)),.38),t1=mix(texture(tx,vec3(q*.27,1.)),texture(tx,vec3(q.yx*.09,1.)),.3),t2=tri(2.,.16,bn),t3=texture(tx,vec3(q*.23,3.));
        vec4 w=vec4(max(0.,1.-vW.x-vW.y-vW.z),vW.xyz),h=w+vec4(t0.a,t1.a,t2.a,t3.a)*.55*step(vec4(.01),w);float top=max(max(h.x,h.y),max(h.z,h.w))-.2;h=max(h-top,0.)*step(vec4(.01),w);h/=h.x+h.y+h.z+h.w;
        vec4 t=t0*h.x+t1*h.y+t2*h.z+t3*h.w;vec3 base=vColor*h.x+cP*h.y+cR*h.z+cS*h.w;
        float big=nn(q*.05)*.6+nn(q*.17)*.4;base=mix(base,vec3(dot(base,vec3(.3,.59,.11))),.12);base*=(.42+t.b*1.35)*(.84+big*.34);gR=dot(h,vec4(.93,.9,.74,mix(.86,.5,ice)));
        float wet=moist*(1.-hot)*(1.-smoothstep(.12,.62,wP.y+t.a*.16))*(1.-ice*.6);base*=1.-wet*.42;gR=mix(gR,.22,wet);
        gO=vW.w*(.62+.38*smoothstep(.1,.6,t.a));${cloud}base*=1.-cs*cl;diffuseColor.rgb=base;
        gN=normalize(bn+vec3(t.r-.5,0.,t.g-.5)*vec3(1.9)*(1.-wet*.6));`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=hot*vec3(1.,.24,.03)*(1.-smoothstep(.05,.6,wP.y))*.38;totalEmissiveRadiance+=ice*step(.9975,hh(floor(wP.xz*26.)))*.5;'));
    };
    return m;
  }
  /* rocks, ruins and stonework share the rock layer, wrapped around every side; moss grows on top */
  function stone(time, opt = {}) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 }); m.envMapIntensity = 0.5;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { tx: { value: layers() }, wt: time, moss: { value: new THREE.Color(opt.moss || '#000000') }, mk: { value: opt.moss ? 1 : 0 }, sc: { value: opt.scale || 0.34 } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP,wN;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wq=vec4(transformed,1.);vec3 wm=objectNormal;\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;wm=mat3(instanceMatrix)*wm;\n#endif\nwP=(modelMatrix*wq).xyz;wN=mat3(modelMatrix)*wm;');
      s.fragmentShader = FINISH(s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD + 'uniform vec3 moss;uniform float mk,sc;').replace('#include <color_fragment>', `
        vec3 bn=normalize(wN);vec4 t=tri(2.,sc,bn);vec3 base=vColor*(.3+t.b*1.75);float ms=mk*smoothstep(.35,.85,bn.y+t.a*.5-.25+nn(wP.xz*.9)*.25);base=mix(base,moss*(.35+t.a*.9),ms);
        gR=mix(.76,.95,ms);gO=.55+.45*smoothstep(.1,.6,t.a);diffuseColor.rgb=base;vec3 j=vec3(t.r-.5,t.g-.5,t.r-t.g);gN=normalize(bn+(j-bn*dot(j,bn))*1.7);`));
    };
    return m;
  }

  /* leaf clusters, pine branches and palm fronds, painted leaf by leaf */
  const made = new Map(); function card(kind) {
    if (made.has(kind)) return made.get(kind); const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), r = rnd(kind.length * 77 + 3);
    const leaf = (x, y, a, l, w, v) => { g.save(); g.translate(x, y); g.rotate(a); const q = g.createLinearGradient(0, 0, l, 0), k = n => `rgb(${n},${n},${n})`; q.addColorStop(0, k(v * 0.72)); q.addColorStop(1, k(Math.min(255, v * 1.12))); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.45, -w, l, 0); g.quadraticCurveTo(l * 0.45, w, 0, 0); g.fill(); g.strokeStyle = `rgba(0,0,0,.18)`; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * 0.9, 0); g.stroke(); g.restore(); };
    if (kind === 'round') for (let i = 0; i < 150; i++) { const a = r() * 6.28, k = Math.sqrt(r()) * 88; leaf(128 + Math.cos(a) * k, 128 + Math.sin(a) * k, a + (r() - 0.5) * 2, 30 + r() * 12, 9 + r() * 4, 120 + i / 150 * 115 + r() * 20); }
    else if (kind === 'pine' || kind === 'snow') { for (let b = 0; b < 7; b++) { const y0 = 128 + (b - 3) * 30, len = 235 - Math.abs(b - 3) * 34; for (let i = 0; i < 46; i++) { const x = 8 + i / 46 * len, dy = (b - 3) * i * 0.32; for (const s of [-1, 1]) leaf(x, y0 * 0.55 + 57.6 + dy, s * (0.75 + r() * 0.35), 22 + r() * 12 - i * 0.2, 2.6, 105 + r() * 90 + i); } } if (kind === 'snow') { g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 90; i++) { const q = g.createRadialGradient(0, 0, 0, 0, 0, 20); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.save(); g.translate(r() * 256, r() * 256); g.scale(1.6, 0.6); g.fillStyle = q; g.fillRect(-20, -20, 40, 40); g.restore(); } } }
    else if (kind === 'palm') { for (let i = 0; i < 44; i++) { const x = 6 + i * 5.4, l = 96 * Math.sin(Math.min(1, 0.16 + i / 44) * Math.PI * 0.92) + 14; for (const s of [-1, 1]) leaf(x, 128, s * (1.15 - i * 0.012), l, 5.5, 125 + r() * 70); } g.strokeStyle = '#c9c79a'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 128); g.lineTo(246, 128); g.stroke(); }
    else { for (let i = 0; i < 2600; i++) { const v = 70 + r() * 150; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * 256, r() * 256 - 30, 1 + r() * 3, 10 + r() * 50); } }
    /* spread color into the clear parts so edges stay clean */
    if (kind !== 'bark') { const im = g.getImageData(0, 0, S, S), p = im.data; for (let i = 0; i < p.length; i += 4) if (p[i + 3] < 8) { p[i] = p[i + 1] = p[i + 2] = 140; } const t = new THREE.DataTexture(new Uint8Array(p.buffer.slice(0)), S, S); t.flipY = true; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; made.set(kind, t); return t; }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; made.set(kind, t); return t;
  }

  /* camera finish: glow around bright things, gentle color and contrast */
  class Lens {
    constructor(R) { this.R = R; this.s = new THREE.Scene(); this.c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.s.add(this.q); const V = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', mk = (f, u) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: 'varying vec2 u;uniform sampler2D a;uniform vec2 p;' + f, uniforms: { a: { value: null }, p: { value: new THREE.Vector2() }, ...u }, depthTest: false, depthWrite: false, toneMapped: false });
      this.pick = mk('uniform float cut;void main(){vec3 c=(texture2D(a,u+p*vec2(.5)).rgb+texture2D(a,u-p*vec2(.5)).rgb+texture2D(a,u+p*vec2(.5,-.5)).rgb+texture2D(a,u+p*vec2(-.5,.5)).rgb)*.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(min(c,vec3(6.))*smoothstep(cut,cut+.7,l),1.);}', { cut: { value: 1 } });
      this.blur = mk('void main(){vec3 c=texture2D(a,u).rgb*.227;c+=(texture2D(a,u+p*1.385).rgb+texture2D(a,u-p*1.385).rgb)*.316;c+=(texture2D(a,u+p*3.231).rgb+texture2D(a,u-p*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}');
      this.out = mk('uniform sampler2D b,c;uniform float k,ex;vec3 aces(vec3 v){float m=dot(v,vec3(.3,.59,.11));v=mix(v,vec3(m),.06);return clamp((v*(2.51*v+.03))/(v*(2.43*v+.59)+.14),0.,1.);}void main(){vec3 v=texture2D(a,u).rgb+(texture2D(b,u).rgb*.6+texture2D(c,u).rgb*.5)*k;v=aces(v*ex);float l=dot(v,vec3(.3,.59,.11));v=mix(vec3(l),v,1.08);vec2 d=u-.5;v*=1.-dot(d,d)*.42;gl_FragColor=vec4(v,1.);\n#include <colorspace_fragment>\n}', { b: { value: null }, c: { value: null }, k: { value: 0.55 }, ex: { value: 0.86 } }); this.rt = []; }
    size(w, h) { this.rt.forEach(t => t.dispose()); const o = { type: THREE.HalfFloatType, depthBuffer: false }, a = (k, x) => new THREE.WebGLRenderTarget(Math.max(1, w >> k), Math.max(1, h >> k), { ...o, ...x }); this.rt = [a(0, { depthBuffer: true, samples: 4 }), a(2), a(2), a(4), a(4)]; this.w = w; this.h = h; }
    pass(m, src, dst, x, y) { m.uniforms.a.value = src.texture; m.uniforms.p.value.set(x, y); this.q.material = m; this.R.setRenderTarget(dst); this.R.render(this.s, this.c); }
    render(scene, cam) { const R = this.R, z = R.getDrawingBufferSize(new THREE.Vector2()); if (z.x !== this.w || z.y !== this.h) this.size(z.x, z.y); const [a, b, c, d, e] = this.rt, tone = R.toneMapping; R.toneMapping = THREE.NoToneMapping; R.setRenderTarget(a); R.render(scene, cam); const sh = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false;
      this.pass(this.pick, a, b, 1 / a.width, 1 / a.height); this.pass(this.blur, b, c, 1 / b.width, 0); this.pass(this.blur, c, b, 0, 1 / b.height); this.pass(this.blur, b, d, 2 / d.width, 0); this.pass(this.blur, d, e, 0, 1.4 / d.height); this.pass(this.blur, e, d, 1.4 / d.width, 0); this.out.uniforms.b.value = b.texture; this.out.uniforms.c.value = d.texture; this.pass(this.out, a, null, 0, 0); R.toneMapping = tone; R.shadowMap.autoUpdate = sh; }
    dispose() { this.rt.forEach(t => t.dispose()); this.rt = []; this.w = 0; [this.pick, this.blur, this.out].forEach(m => m.dispose()); }
  }
  window.WorldSurface = { layers, ground, stone, card, Lens, NOISE };
})();
