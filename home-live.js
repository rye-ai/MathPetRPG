/* Brings the island painting to life: rippling sea, falling water, swaying leaves, glowing cave.
   island-live.png says what moves (red = water, green = waterfall, blue = leaves). If a device can't run it, the still picture shows. */
(function () {
  'use strict';
  const host = document.getElementById('island-live'); if (!host || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const gl = host.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' }); if (!gl) return host.remove();
  const load = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
  const FRAG = `precision highp float;varying vec2 v;uniform sampler2D a,m;uniform float t;
  float h(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){vec3 k=texture2D(m,v).rgb;vec2 u=v,q=v*vec2(2.1,1.);
    float w1=n(q*vec2(16.,42.)+vec2(t*.5,t*.35)),w2=n(q*vec2(26.,60.)-vec2(t*.45,-t*.2));
    u+=k.r*vec2(w1-.5,(w2-.5)*.7)*.0062;
    u.x+=k.g*(n(vec2(q.x*70.,q.y*14.-t*3.2))-.5)*.0035;
    u+=k.b*vec2(sin(t*1.25+v.y*9.+v.x*6.)*.0032,sin(t*1.7+v.x*14.)*.0012);
    vec3 c=texture2D(a,u).rgb;
    float s=pow(w1*w2,3.)*3.2;c+=k.r*s*vec3(.55,.8,.85);
    float f=n(vec2(q.x*95.,q.y*9.-t*4.2))*n(vec2(q.x*40.,q.y*5.-t*2.6));c+=k.g*vec3(.5,.62,.68)*smoothstep(.22,.7,f);
    vec2 d=(v-vec2(.88,.47))*vec2(2.1,1.);float g=exp(-dot(d,d)*26.)*(.5+.5*sin(t*1.6));c+=vec3(.42,.14,.62)*g*.55;
    vec2 e=(v-vec2(.645,.415))*vec2(2.1,1.);c+=vec3(.75,.9,1.)*exp(-dot(e,e)*260.)*n(q*22.-vec2(0.,t*.9))*.55;
    float ray=max(0.,n(vec2((v.x+v.y*.55)*9.,t*.08))-.45);c+=vec3(1.,.93,.66)*ray*.2*(1.-v.y)*step(.0,1.);
    gl_FragColor=vec4(c,1.);}`;
  const sh = (ty, s) => { const o = gl.createShader(ty); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  Promise.all([load('sprite/home/island.webp'), load('sprite/home/island-live.png')]).then(([img, mask]) => {
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p); gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    [[img, 'a'], [mask, 'm']].forEach(([i, n], k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, i); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.uniform1i(gl.getUniformLocation(p, n), k); });
    const ut = gl.getUniformLocation(p, 't'); let last = 0, slow = 0, count = 0, scale = 1, dead = false;
    const size = () => { const w = Math.min(2400, Math.round(host.clientWidth * Math.min(devicePixelRatio || 1, 2) * scale)), h = Math.round(w * host.clientHeight / (host.clientWidth || 1)); if (w && (host.width !== w || host.height !== h)) { host.width = w; host.height = h; gl.viewport(0, 0, w, h); } };
    host.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true; host.remove(); });
    (function loop(now) {
      if (dead) return; requestAnimationFrame(loop); if (document.hidden || !host.offsetParent || now - last < 30) return; const gap = now - last; last = now; size(); gl.uniform1f(ut, now / 1000 % 3600); gl.drawArrays(gl.TRIANGLES, 0, 3); host.classList.add('on');
      if (gap < 1000 && ++count > 10) { slow += gap > 75 ? 1 : 0; if (count === 60) { if (slow > 30 && !window.__keepLive) { if (scale > 0.5) scale = 0.5; else { dead = true; host.remove(); } } count = slow = 0; } } // weak device: lighter, then still
    })(0);
  }).catch(e => { console.warn('Island stays still:', e.message || e); host.remove(); });
})();
