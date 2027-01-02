// Plaster miodu: sześciokątne komórki z wosku i świecący miód (własny shader: prześwietlenie, fale, odbłyski). Obiekt globalny COMB.
// Siatka „ostrym w górę”: środek komórki COMB.at(kolumna, rząd, R) → [x, y]; nieparzyste rzędy przesunięte o pół.
// COMB.cells(n, R) → InstancedMesh pustych komórek (przód +z, głębokość 0,8 R) · COMB.honey(n, R) → InstancedMesh miodu w komórkach
//   z atrybutami: setFill(i, 0..1), setCol(i, kolor), setGlow(i, siła) (po zmianie .flush()) · COMB.capGeo(R, biały?) — woskowe wieczko (białe: do własnych kolorów)
// COMB.honeyMat(kolor) — ten sam miód na dowolnej bryle (krople, sople) · COMB.drop(r) — kropla · COMB.skep() — słomiany ul z wejściem.
// COMB.waxMat jest dla InstancedMesh z kolorami (setColorAt na każdej sztuce — wymóg three r128); na zwykłą bryłę weź .clone().
// COMB.U.t — czas; COMB.U.sun — kierunek światła.
// wymaga: lib/3d/three.js, lib/3d/vertex-color.js
'use strict';
const COMB = (() => {
  const S3 = Math.sqrt(3), U = { t: { value: 0 }, sun: { value: new T.Vector3(.3, .8, .6).normalize() } };
  const at = (c, r, R) => [S3*R*(c + (r & 1 ? .5 : 0)), -1.5*R*r];
  const hx = (k, r) => { const a = PI/2 - k*PI/3; return [Math.cos(a)*r, Math.sin(a)*r]; };
  function strip(P, N, C, rings) {                 // kolejne obręcze sześciokątów: [promień, z, kolor]
    const v = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3();
    for (let i = 0; i < rings.length - 1; i++) { const [r0, z0, c0] = rings[i], [r1, z1, c1] = rings[i + 1], A = new T.Color(c0), B = new T.Color(c1);
      for (let k = 0; k < 6; k++) { const p = hx(k, r0), q = hx(k + 1, r0), s = hx(k, r1), u = hx(k + 1, r1), T1 = [[...p, z0, A], [...s, z1, B], [...q, z0, A], [...q, z0, A], [...s, z1, B], [...u, z1, B]];
        for (let t = 0; t < 2; t++) { const t3 = T1.slice(t*3, t*3 + 3); a.set(t3[1][0] - t3[0][0], t3[1][1] - t3[0][1], t3[1][2] - t3[0][2]); b.set(t3[2][0] - t3[0][0], t3[2][1] - t3[0][1], t3[2][2] - t3[0][2]); v.crossVectors(a, b); if (v.z < 0 || (Math.abs(v.z) < 1e-6 && v.x*t3[0][0] + v.y*t3[0][1] > 0)) { v.negate(); t3.reverse(); } v.normalize(); if (!isFinite(v.x)) v.set(0, 0, 1);
          for (const q3 of t3) { P.push(q3[0], q3[1], q3[2]); N.push(v.x, v.y, v.z); C.push(q3[3].r, q3[3].g, q3[3].b); } } } } }
  const mk = (P, N, C) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return g; };
  function cellGeo(R) { const P = [], N = [], C = []; strip(P, N, C, [[R*1.005, -.03*R, 0xe8a234], [R*.95, .05*R, 0xffdc86], [R*.86, .04*R, 0xffcf6a], [R*.81, -.06*R, 0xf0a030], [R*.76, -.8*R, 0xa84c08], [.001, -.8*R, 0xc8680e]]); return mk(P, N, C); }
  const waxMat = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a1000 });
  function cells(n, R) { const m = new T.InstancedMesh(cellGeo(R), waxMat, n); m.receiveShadow = true; return m; }
  function capGeo(R, white) { const P = [], N = [], C = []; strip(P, N, C, white ? [[R*.84, 0, 0xc8c8c8], [R*.7, .09*R, 0xe8e8e8], [R*.4, .15*R, 0xf8f8f8], [.001, .17*R, 0xffffff]] : [[R*.84, 0, 0xffd27a], [R*.7, .09*R, 0xffe6a8], [R*.4, .15*R, 0xfff2cc], [.001, .17*R, 0xfff8e2]]); const g = mk(P, N, C); return g; }
  const HFS = `uniform float t; uniform vec3 sun; varying vec3 vN, vV, vC, vW; varying vec4 vI;
    #include <fog_pars_fragment>
    float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); } float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
    vec3 honey(vec3 N, vec3 V, vec3 c, vec3 w, float glow) { float nv = max(0., dot(N, V)), f = pow(max(0., 1. - nv), 3.); vec3 R = reflect(-V, N); float ca = ns(w.xy*2.6 + vec2(t*.22, -t*.13)) * ns(w.xy*4.7 + w.z*3. - vec2(t*.17, t*.2));
      vec3 deep = c*c*vec3(.95, .62, .4), o = mix(deep, c*1.12, .3 + .7*smoothstep(.12, .55, ca)); o += c*f*.7; o += vec3(1., .86, .55)*(smoothstep(.9, .985, dot(R, sun))*1.1 + smoothstep(.55, .8, R.y)*.16*(1. - nv*.5)); return o*(.62 + .62*glow) + c*glow*.42; }`;
  function honeyMat(color, glow = .2) { return new T.ShaderMaterial({ fog: true, uniforms: Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog), { t: U.t, sun: U.sun, col: { value: new T.Color(color) }, glow: { value: glow } }),
    vertexShader: 'varying vec3 vN, vV, vC, vW; varying vec4 vI; uniform vec3 col; uniform float glow;\n#include <fog_pars_vertex>\nvoid main() { vec4 w = modelMatrix*vec4(position, 1.); vN = mat3(modelMatrix)*normal; vV = cameraPosition - w.xyz; vC = col; vW = w.xyz; vI = vec4(0., 1., glow, 0.); vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: HFS + 'void main() { gl_FragColor = vec4(honey(normalize(vN), normalize(vV), vC, vW, vI.z), 1.);\n#include <fog_fragment>\n}' }); }
  function honey(n, R) {
    const P = [], N = [], C = [], r0 = R*.8; for (let j = 0; j < 4; j++) { const a = j/4, b = (j + 1)/4; for (let k = 0; k < 12; k++) { const q = (i, s) => { const e = hx(i/2, 1), e0 = hx(Math.floor(i/2), 1), e1 = hx(Math.floor(i/2) + 1, 1), m = i % 2 ? [(e0[0] + e1[0])/2, (e0[1] + e1[1])/2] : e; return [m[0]*s*r0, m[1]*s*r0, R*.05*(1 - s*s*s) - .07*R, m[0]*s*s*.5, m[1]*s*s*.5]; }; const A = q(k, a), B = q(k + 1, a), D = q(k, b), E = q(k + 1, b); for (const v of [A, D, B, B, D, E]) { P.push(v[0], v[1], v[2]); const l = Math.hypot(v[3], v[4], 1); N.push(v[3]/l, v[4]/l, 1/l); } } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    const aI = new T.InstancedBufferAttribute(new Float32Array(n*4), 4), aC = new T.InstancedBufferAttribute(new Float32Array(n*3), 3); g.setAttribute('aI', aI); g.setAttribute('aC', aC); for (let i = 0; i < n; i++) { aI.setXYZW(i, 1, .2, (i*.618) % 1*6.3, 0); aC.setXYZ(i, 1, .62, .1); }
    const mat = new T.ShaderMaterial({ fog: true, side: T.DoubleSide, uniforms: Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog), { t: U.t, sun: U.sun, RR: { value: R } }),
      vertexShader: 'attribute vec4 aI; attribute vec3 aC; varying vec3 vN, vV, vC, vW; varying vec4 vI; varying vec3 vL;\n#include <fog_pars_vertex>\nvoid main() { mat4 im = modelMatrix*instanceMatrix; vec4 w = im*vec4(position, 1.); vL = position; vN = mat3(im)*normal; vV = cameraPosition - w.xyz; vC = aC; vW = w.xyz; vI = aI; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: 'uniform float RR; varying vec3 vL;\n' + HFS + 'void main() { float lv = (vI.x*1.72 - .86)*RR + (vI.x < .99 ? sin(vL.x/RR*5. + t*5. + vI.z)*.05*RR : RR); if (vL.y > lv || vI.x < .01) discard; vec3 o = honey(normalize(vN), normalize(vV), vC, vW + vI.z, vI.y + .06*sin(t*1.3 + vI.z)); if (vI.x < .99) o += vC*smoothstep(.1*RR, 0., lv - vL.y)*.7; gl_FragColor = vec4(o, 1.);\n#include <fog_fragment>\n}' });
    const m = new T.InstancedMesh(g, mat, n), c = new T.Color(); m.frustumCulled = false;
    m.setFill = (i, v) => { aI.setX(i, v); }; m.setGlow = (i, v) => { aI.setY(i, v); }; m.setCol = (i, k) => { c.set(k); aC.setXYZ(i, c.r, c.g, c.b); }; m.flush = () => { aI.needsUpdate = aC.needsUpdate = true; }; return m;
  }
  function dropGeo(r = 1) { const p = []; for (let i = 0; i <= 16; i++) { const a = i/16*PI; p.push(new T.Vector2(Math.sin(a)*r*(a > PI*.5 ? Math.pow(Math.sin(a), .55) : 1), -Math.cos(a)*r*(a > PI/2 ? 1.5 : 1))); } p[0].x = p[16].x = 0; return new T.LatheGeometry(p, 20); }
  const drop = (r, color, glow) => new T.Mesh(dropGeo(r), honeyMat(color ?? 0xffa81e, glow ?? .3));
  // słomiany ul (kószka): pierścienie ze słomy, wejście z przodu (+z) na wysokości ok. 1,5; promień ok. 3, wysokość ok. 5
  function skep() {
    const g = new T.Group(), s = new T.Group(), n = 13; for (let i = 0; i < n; i++) { const k = i/(n - 1), y = .2 + k*4.5, r = 3*Math.pow(Math.max(.02, 1 - Math.pow(k, 2.6)), .52), to = new T.TorusGeometry(r, .25, 9, 44), c0 = i % 2 ? 0xe8b04a : 0xd89a34; to.rotateX(PI/2); vcGrad(to, c0, 0xffdc8a, (x, yy, z) => .5 + .5*Math.sin(Math.atan2(z, x)*46 + i)*(Math.abs(yy) < .2 ? 1 : .3)); vcPart(to, 0, 0, y, 0, s); }
    vcPart(new T.SphereGeometry(.34, 14, 10), 0xd89a34, 0, 4.95, 0, s); const body = new T.LatheGeometry([...Array(14)].map((_, i) => { const k = i/13; return new T.Vector2(3*Math.pow(Math.max(0, 1 - Math.pow(k, 2.6)), .52), .2 + k*4.5); }), 36); vcPart(body, 0x8a5418, 0, 0, 0, s);
    const arch = new T.TorusGeometry(.78, .17, 10, 28); vcPart(arch, 0xffe0a0, 0, 1.45, 3.02, s); vcPart(new T.BoxGeometry(3.2, .18, 1.9), 0xb87a3c, 0, .28, 3.5, s); const st = new T.CylinderGeometry(3.1, 3.5, 2.4, 26); vcGrad(st, 0x6a4422, 0x9a6a3a, (x, y, z) => .5 + .5*Math.sin(Math.atan2(z, x)*30)); vcPart(st, 0, 0, -1.1, 0, s); vcPart(new T.CylinderGeometry(3.05, 3.05, .06, 26), 0xe0b87a, 0, .13, 0, s);
    const m = new T.Mesh(vcGeo(s), new T.MeshLambertMaterial({ vertexColors: true })); m.castShadow = m.receiveShadow = true; g.add(m); const d = new T.Mesh(new T.CircleGeometry(.76, 26), honeyMat(0xff9a14, .9)); d.position.set(0, 1.45, 3.04); g.add(d); g.userData.door = d; return g;
  }
  return { U, S3, at, cells, honey, capGeo, waxMat, honeyMat, dropGeo, drop, skep };
})();
