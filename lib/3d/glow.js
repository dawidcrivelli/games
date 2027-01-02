// Świetlne dodatki (addytywne, bez cieni): GLOW.sprite(kolor, rozmiar) — miękka poświata; GLOW.beam(promień0, promień1, wysokość, kolor, siła) — snop
// światła z góry; GLOW.motes(n, { box: [x, y, z], color, size, speed }) — drobiny w powietrzu (kurz w słońcu, świetliki), ruch liczy karta;
// GLOW.trail(kolor, szerokość) → { mesh, set(punkty), } — świecąca smuga po ścieżce z płynącymi falami, zawsze przodem do kamery.
// (beam i trail: .material.blending = THREE.NormalBlending, gdy kolor ma być wierny na jasnym tle — światło dodawane do zieleni zmienia czerwień w żółć)
// GLOW.sky() → kopuła nieba z chmurami i słońcem: mesh.material.uniforms: top, hor, sunCol, sunDir, cloud (kolor), cov (ile chmur 0..1), stars.
// GLOW.tick(t) co klatkę (czas w sekundach).
// wymaga: lib/3d/three.js
'use strict';
const GLOW = (() => {
  const U = { t: { value: 0 } };
  let soft = null;
  function softTex() { if (soft) return soft; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.18, 'rgba(255,255,255,.62)'); r.addColorStop(.45, 'rgba(255,255,255,.17)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return soft = new T.CanvasTexture(c); }
  function sprite(color, size, op = 1) { const s = new T.Sprite(new T.SpriteMaterial({ map: softTex(), color, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: op, fog: false })); s.scale.setScalar(size); return s; }
  const add = { transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false };
  const NOISE = 'float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); } float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }\n';
  function beam(r0, r1, h, color, k = .3) {
    const geo = new T.CylinderGeometry(r0, r1, h, 32, 1, true); geo.translate(0, -h/2, 0);
    return new T.Mesh(geo, new T.ShaderMaterial(Object.assign({ uniforms: { t: U.t, col: { value: new T.Color(color) }, k: { value: k } },
      vertexShader: 'varying vec2 vU; varying vec3 vN, vV; void main() { vU = uv; vN = normalMatrix*normal; vec4 m = modelViewMatrix*vec4(position, 1.); vV = -m.xyz; gl_Position = projectionMatrix*m; }',
      fragmentShader: NOISE + 'varying vec2 vU; varying vec3 vN, vV; uniform float t, k; uniform vec3 col; void main() { float f = abs(dot(normalize(vN), normalize(vV))); float s = ns(vec2(vU.x*26., t*.15))*.6 + ns(vec2(vU.x*61., t*.22 + 7.))*.4; gl_FragColor = vec4(col, k*f*f*(.35 + s)*smoothstep(0., .55, vU.y)*smoothstep(1., .9, vU.y)); }' }, add)));
  }
  function motes(n, o = {}) {
    const B = o.box || [20, 8, 20], P = new Float32Array(n*3), R = new Float32Array(n*3);
    for (let i = 0; i < n*3; i++) { P[i] = Math.random(); R[i] = Math.random(); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('rn', new T.BufferAttribute(R, 3));
    const m = new T.Points(g, new T.ShaderMaterial(Object.assign({ uniforms: { t: U.t, map: { value: softTex() }, col: { value: new T.Color(o.color ?? 0xffe0a0) }, box: { value: new T.Vector3(...B) }, size: { value: o.size ?? .12 }, sp: { value: o.speed ?? .3 }, c: { value: new T.Vector3() }, k: { value: o.k ?? 1 }, res: { value: 600 } },
      // pudełko zawija się wokół środka c (kamera / gracz) — drobiny są wszędzie, gdzie patrzysz
      vertexShader: 'attribute vec3 rn; uniform float t, size, sp, res; uniform vec3 box, c; varying float vA; void main() { vec3 p = position*box + vec3(sin(t*sp*rn.x + rn.y*6.3), sin(t*sp*.7*rn.y + rn.z*6.3)*.6 + t*sp*.12*(rn.x - .3), cos(t*sp*rn.z + rn.x*6.3))*1.4; p = mod(p - c, box) - box*.5 + c;' +
        ' vec4 m = viewMatrix*vec4(p, 1.); vA = (.35 + .65*sin(t*(1. + rn.y*2.) + rn.x*40.))*smoothstep(.5, 2.5, -m.z)*smoothstep(0., .18, .5 - max(abs(p.x - c.x)/box.x, abs(p.z - c.z)/box.z)); gl_Position = projectionMatrix*m; gl_PointSize = size*(.5 + rn.z)*res*projectionMatrix[1][1]/max(.3, -m.z); }',
      fragmentShader: 'uniform sampler2D map; uniform vec3 col; uniform float k; varying float vA; void main() { gl_FragColor = vec4(col*k*max(0., vA)*texture2D(map, gl_PointCoord).a, 1.); }' }, add)));
    m.frustumCulled = false; return m;
  }
  function trail(color, w = .5, max = 160) {
    const P = new Float32Array(max*6), D = new Float32Array(max*6), S = new Float32Array(max*4), I = [];
    for (let i = 0; i < max - 1; i++) { const a = i*2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('dir', new T.BufferAttribute(D, 3)); g.setAttribute('sd', new T.BufferAttribute(S, 2)); g.setIndex(I);
    const mat = new T.ShaderMaterial(Object.assign({ uniforms: { t: U.t, col: { value: new T.Color(color) }, w: { value: w }, k: { value: 1 }, from: { value: 0 }, len: { value: 1 } },
      vertexShader: 'attribute vec3 dir; attribute vec2 sd; uniform float w, t; varying vec2 vS; varying float vZ; void main() { vS = sd; vec3 p = position; p.y += sin(sd.x*.5 - t*1.7)*.16; vec3 s = normalize(cross(dir, cameraPosition - p)); p += s*sd.y*w; vec4 m = viewMatrix*vec4(p, 1.); vZ = -m.z; gl_Position = projectionMatrix*m; }',
      fragmentShader: NOISE + 'uniform float t, k, from, len; uniform vec3 col; varying vec2 vS; varying float vZ; void main() { float y = abs(vS.y), core = exp(-y*y*9.), edge = exp(-y*y*2.6) - .07; float wv = .5 + .5*sin(vS.x*1.5 - t*5.); wv = wv*wv; float sp = smoothstep(.72, 1., ns(vec2(vS.x*3. - t*3., vS.y*3. + 9.)));' +
        ' float a = max(0., edge)*(.28 + .5*wv) + core*(.14 + .5*wv) + sp*edge*1.2; a *= smoothstep(from, from + 3., vS.x)*smoothstep(0., 2.5, len - vS.x)*smoothstep(1., 4., vZ)*k; gl_FragColor = vec4(mix(col*(1.05 + .5*wv), vec3(1.5), core*wv*.3), min(a, 1.)); }' }, add));
    const mesh = new T.Mesh(g, mat); mesh.frustumCulled = false; const d = new T.Vector3();
    return { mesh, mat, set(pts) { const n = Math.min(max, pts.length); let s = 0;
      for (let i = 0; i < n; i++) { const p = pts[i]; if (i) s += p.distanceTo(pts[i - 1]); d.copy(pts[Math.min(n - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize();
        for (let k = 0; k < 2; k++) { const j = i*2 + k; P[j*3] = p.x; P[j*3 + 1] = p.y; P[j*3 + 2] = p.z; D[j*3] = d.x; D[j*3 + 1] = d.y; D[j*3 + 2] = d.z; S[j*2] = s; S[j*2 + 1] = k*2 - 1; } }
      mat.uniforms.len.value = s; g.setDrawRange(0, Math.max(0, (n - 1)*6)); for (const a of ['position', 'dir', 'sd']) g.attributes[a].needsUpdate = true; } };
  }
  function sky(R = 400) {
    const m = new T.Mesh(new T.SphereGeometry(R, 40, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { t: U.t, top: { value: new T.Color(0x3f8fe0) }, hor: { value: new T.Color(0xd8f0ff) }, sunCol: { value: new T.Color(0xfff0c0) }, sunDir: { value: new T.Vector3(0, .5, 1) }, cloud: { value: new T.Color(0xffffff) }, cov: { value: .5 }, stars: { value: 0 } },
      vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader: NOISE + 'varying vec3 vD; uniform float t, cov, stars; uniform vec3 top, hor, sunCol, sunDir, cloud; void main() { vec3 d = normalize(vD); float y = max(d.y, 0.), sd = max(dot(d, normalize(sunDir)), 0.); vec3 c = mix(hor, top, pow(y, .55));' +
        ' c += sunCol*(pow(sd, 6.)*.16 + pow(sd, 40.)*.35 + pow(sd, 260.)*.9 + smoothstep(.9991, .9995, sd)*4.);' +
        ' vec2 q = d.xz/(y + .18)*1.5 + t*.008; float n = ns(q)*.5 + ns(q*2.1 + 3.)*.27 + ns(q*4.3 + 8.)*.15 + ns(q*9.1)*.08; float a = smoothstep(1. - cov, 1.25 - cov, n + .12)*smoothstep(.02, .2, d.y);' +
        ' c = mix(c, cloud*(.88 + .2*ns(q*2.1 + 3.4)) + sunCol*pow(sd, 8.)*.45, a*.85); if (stars > 0.) { vec2 g = vec2(atan(d.x, d.z)*40., d.y*60.), i = floor(g); float s = h2(i); c += stars*step(.93, s)*smoothstep(.22, .0, length(fract(g) - .5))*(.6 + .4*sin(t*3. + s*90.))*(1. - a)*y*2.; } gl_FragColor = vec4(c, 1.); }' }));
    m.frustumCulled = false; m.renderOrder = -10; return m;
  }
  return { U, softTex, sprite, beam, motes, trail, sky, NOISE, tick(t) { U.t.value = t; } };
})();
