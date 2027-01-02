// Owady-słodziaki (łąka, ul): pszczoła z puchatym futerkiem, szerszeń, biedronka, motyl. Obiekt globalny INSECTS. Przód +z, środek w tułowiu.
// b = INSECTS.bee({ fur: 12, hat: 0 }) — fur: ile warstw futerka (bliski plan 12, tłum 4); długość ok. 1,7. b.g → Group.
//   b.pollen.value 0..1 — pyłek na futerku i w koszyczkach; b.trunk — trąbka (scale.y = wysunięcie; INSECTS.trunk(b, 0..1)); b.abd / b.head — części do ruchu.
// h = INSECTS.hornet({ fur: 6 }) — większy, pomarańczowy, groźne brwi; h.heat.value 0..1 — czerwienieje z gorąca.
// INSECTS.anim(b, t, dt, { fly: 0..1, look }) co klatkę — skrzydła, bujanie, czułki. INSECTS.ladybug(), INSECTS.butterfly(kolor) → Group (motyl: userData.w — skrzydła).
// INSECTS.hat(nr) → Group: 1 wianek, 2 kokarda, 3 cylinder, 4 korona, 5 czapka ze śmigłem (0 — nic). INSECTS.HATS — ile.
// INSECTS.light(kierunek słońca (Vector3), kolor słońca, kolor nieba, kolor od ziemi) — światło futerka (własny shader, ta sama scena).
// wymaga: lib/3d/three.js, lib/3d/vertex-color.js
'use strict';
const INSECTS = (() => {
  const L = { sd: { value: new T.Vector3(.4, .7, .5).normalize() }, sc: { value: new T.Color(.75, .7, .6) }, sk: { value: new T.Color(.6, .66, .7) }, gr: { value: new T.Color(.35, .33, .2) } };
  const light = (d, s, k, g) => { L.sd.value.copy(d).normalize(); L.sc.value.copy(s); L.sk.value.copy(k); L.gr.value.copy(g); };
  const solid = new T.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: 0 });
  const VS = 'uniform float uH, uLen; varying vec3 vP, vN, vV;\n#include <fog_pars_vertex>\nvoid main() { vP = position; vec3 p = position + normal*uLen*uH; p.y -= uLen*uH*uH*.3; p.z -= uLen*uH*uH*.35; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(p, 1.); vV = cameraPosition - w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;\n#include <fog_vertex>\n}';
  const FS = 'uniform float uH, uDen, uBand, uOff, uPol, uHeat; uniform vec3 cA, cB, sd, sc, sk, gr; varying vec3 vP, vN, vV;\n#include <fog_pars_fragment>\nfloat h3(vec3 p) { p = fract(p*.3183099 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x + p.y + p.z)); }\n' +
    'void main() { vec3 q = vP*uDen, c = floor(q), f = fract(q) - .5; float r = h3(c); if (uH > 0. && (r < uH*.92 || length(f) > .72 - uH*.42)) discard;\n' +
    ' float z = vP.z*uBand + uOff + (r - .5)*.12; vec3 col = uBand > 0. ? mix(cA, cB, smoothstep(.0, .16, sin(z))) : cA; col *= .62 + .5*uH + .14*r;\n' +
    ' if (h3(c*1.7 + 3.) < uPol*.42 && uH > .35) col = vec3(1.25, .98, .2);\n' +
    ' vec3 N = normalize(vN), V = normalize(vV); float d = dot(N, normalize(sd)), w = max(0., (d + .35)/1.35), rim = pow(clamp(1. - dot(N, V), 0., 1.), 2.5); vec3 lit = mix(gr, sk, N.y*.5 + .5) + sc*w; col = col*lit + col*sc*rim*(.5 + .7*max(0., dot(-V, normalize(sd)))) + cA*rim*.1;\n' +
    ' col = mix(col, vec3(1.5, .35, .1)*(.6 + .4*col), uHeat*.7); gl_FragColor = vec4(col, 1.);\n#include <fog_fragment>\n}';
  // warstwy futerka: ta sama bryła coraz bardziej napompowana, każda wyżej rzadsza
  function fur(geo, n, len, o, shared) {
    const g = new T.Group(), base = Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog), { uLen: { value: len }, uDen: { value: o.den || 26 }, uBand: { value: o.band || 0 }, uOff: { value: o.off || 0 }, cA: { value: new T.Color(o.a) }, cB: { value: new T.Color(o.b || o.a) } });
    for (let i = 0; i <= n; i++) { const mat = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, fog: true, uniforms: Object.assign({}, base, L, shared, { uH: { value: n ? i/n : 0 } }) }), m = new T.Mesh(geo, mat); m.castShadow = i === 0; g.add(m); }
    return g;
  }
  // bryły wspólne dla wszystkich (raz)
  const GEO = {}; const once = (k, f) => GEO[k] || (GEO[k] = f());
  const sph = (r, x, y, z, k = 20) => { const g = new T.SphereGeometry(r, k, Math.round(k*.7)); g.scale(x, y, z); return g; };
  const abdGeo = () => once('abd', () => { const g = new T.SphereGeometry(1, 28, 22), p = g.attributes.position; g.rotateX(PI/2);
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i), k = 1 - .26*Math.max(0, -z - .1); p.setXYZ(i, p.getX(i)*.47*k, p.getY(i)*.45*k - .1*Math.max(0, -z)*Math.max(0, -z), z*.68); } g.computeVertexNormals(); return g; });
  function wingGeo(l, w) { const s = new T.Shape(); s.moveTo(0, 0); s.bezierCurveTo(l*.2, w*.95, l*.75, w*1.15, l, w*.35); s.bezierCurveTo(l*1.08, -w*.2, l*.7, -w*.62, l*.35, -w*.42); s.bezierCurveTo(l*.15, -w*.3, l*.05, -w*.1, 0, 0);
    const g = new T.ShapeGeometry(s, 10), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i)/l, p.getY(i)/w*.5 + .4); g.rotateX(-PI/2); return g; }
  let wingM = null;
  function wingMat() { if (wingM) return wingM; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = g.createLinearGradient(0, 0, 256, 120); r.addColorStop(0, 'rgba(255,236,190,.62)'); r.addColorStop(.45, 'rgba(214,240,255,.42)'); r.addColorStop(.8, 'rgba(255,214,246,.5)'); r.addColorStop(1, 'rgba(210,255,236,.6)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(150,92,30,.75)'; g.lineWidth = 3; for (const a of [[30, 180], [90, 110], [150, 70], [200, 160]]) { g.beginPath(); g.moveTo(0, 150); g.bezierCurveTo(80, a[0], 170, a[1] - 20, 256, a[1]); g.stroke(); } g.lineWidth = 2; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(50 + i*28, 60 + (i % 2)*20); g.lineTo(62 + i*26, 190); g.stroke(); }
    return wingM = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, side: T.DoubleSide, depthWrite: false, opacity: .8 }); }
  function wings(b, par, k = 1) { b.wings = []; for (const s of [1, -1]) for (const q of [0, 1]) { const p = new T.Group(); p.position.set(s*.13*k, .37*k, (q ? -.06 : .14)*k); const m = new T.Mesh(once('w' + q, () => q ? wingGeo(.72, .34) : wingGeo(1.08, .48)), wingMat()); m.scale.set(s*k, k, k); m.rotation.y = s*(q ? .75 : .28); m.renderOrder = 3; p.add(m); par.add(p); b.wings.push({ p, s, q }); } }
  function face(src, o) {                          // oczy, uśmiech, policzki, czułki — jedna siatka
    for (const s of [1, -1]) {
      const e = vcPart(sph(.165, .82, 1.12, .6), o.eye, s*.2, .1, .3, src); e.rotation.set(-.12, s*.42, 0);
      const i = vcPart(sph(.11, .85, 1.1, .5, 14), o.iris, s*.215, .075, .362, src); i.rotation.copy(e.rotation); const pu = vcPart(sph(.075, .85, 1.1, .5, 12), 0x180c06, s*.216, .08, .392, src); pu.rotation.copy(e.rotation);
      vcPart(sph(.05, 1, 1.1, .5, 10), 0xffffff, s*.2 + .035, .155, .415, src); vcPart(sph(.022, 1, 1, .6, 8), 0xffffff, s*.2 - .03, .035, .422, src);
      if (o.cheek) { const c = vcPart(sph(.075, 1.15, .75, .35, 12), o.cheek, s*.265, -.085, .285, src); c.rotation.y = s*.75; }
      vcTube([[s*.1, .3, .12], [s*.17, .5, .2], [s*.26, .6, .36]], .018, 0x3a2210, src); vcPart(sph(.055, 1, 1, 1, 12), o.tip, s*.265, .605, .375, src);
      if (o.brow) { const w = vcPart(new T.BoxGeometry(.26, .06, .07), 0x2a1206, s*.19, .265, .36, src); w.rotation.set(0, s*.35, s*.5); vcTube([[s*.06, -.2, .33], [s*.11, -.27, .42], [s*.03, -.31, .46]], .03, 0x5a2a0c, src); }
    }
    const m = o.brow ? [[-.09, -.16, .375], [0, -.125, .395], [.09, -.16, .375]] : [[-.1, -.085, .375], [-.055, -.14, .385], [0, -.158, .388], [.055, -.14, .385], [.1, -.085, .375]]; vcTube(m, .017, 0x6a2a12, src, 12);
  }
  const legGeo = () => once('legs', () => { const g = new T.Group(); for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const z = .26 - i*.2, o = .1 + i*.05; vcTube([[s*.2, -.24, z], [s*(.3 + o*.4), -.4, z - i*.04], [s*(.24 + o*.3), -.62 + i*.02, z + .04 - i*.1]], .034, 0x3c2412, g); vcPart(sph(.05, 1, .8, 1.2, 8), 0x2a180c, s*(.24 + o*.3), -.63 + i*.02, z + .05 - i*.1, g); } return vcGeo(g); });
  function bee(o = {}) {
    const n = o.fur ?? 8, b = { g: new T.Group(), body: new T.Group(), pollen: { value: 0 }, heat: { value: 0 }, ph: Math.random()*9, kind: 'bee' }, sh = { uPol: b.pollen, uHeat: b.heat }; b.g.add(b.body); b.g.rotation.order = 'YXZ';
    const th = fur(once('th', () => sph(.4, 1, .96, 1.02, 24)), n, .17, { a: 0xffbe34, den: 33 }, sh); th.position.set(0, .05, .12); b.body.add(th);
    b.abd = new T.Group(); b.abd.position.set(0, 0, -.16); const ab = fur(abdGeo(), n, .09, { a: 0xffb526, b: 0x54300f, band: 11.5, off: .5, den: 38 }, sh); ab.position.set(0, -.03, -.5); ab.rotation.x = -.12; b.abd.add(ab); b.body.add(b.abd);
    const st = new T.Mesh(once('sting', () => { const g = new T.Group(), c = vcPart(new T.ConeGeometry(.045, .16, 8), 0x3a2210, 0, -.2, -1.2, g); c.rotation.x = -PI/2 - .2; return vcGeo(g); }), solid); b.abd.add(st);
    b.head = new T.Group(); b.head.position.set(0, .13, .56); b.head.add(fur(once('hd', () => sph(.34, 1.06, .98, .94, 24)), Math.min(n, 7), .06, { a: 0xffc648, den: 38 }, sh)); b.body.add(b.head);
    const fm = new T.Mesh(once('face', () => { const g = new T.Group(); face(g, { eye: 0xffffff, iris: 0x6a3a14, cheek: 0xff8f8a, tip: 0xffb526 }); return vcGeo(g); }), solid); fm.castShadow = true; b.head.add(fm);
    const lg = new T.Mesh(legGeo(), solid); lg.castShadow = true; b.body.add(lg);
    b.baskets = [1, -1].map(s => { const m = new T.Mesh(once('bask', () => sph(.12, 1, 1.15, 1, 12)), once('baskM', () => new T.MeshLambertMaterial({ color: 0xffd21e, emissive: 0x7a4a00 }))); m.position.set(s*.33, -.47, -.14); m.scale.setScalar(.01); b.body.add(m); return m; });
    b.trunk = new T.Group(); b.trunk.position.set(0, -.14, .36); b.trunk.rotation.x = .25; const tm = new T.Mesh(once('trk', () => { const g = new T.Group(); vcTube([[0, 0, 0], [0, -.3, .02], [0, -.68, 0]], .038, 0x8a4a1c, g); vcPart(sph(.06, 1, .8, 1, 10), 0xc87832, 0, -.7, 0, g); return vcGeo(g); }), solid); b.trunk.add(tm); b.head.add(b.trunk); trunk(b, 0);
    wings(b, b.body); setHat(b, o.hat || 0); return b;
  }
  function trunk(b, k) { b.trunk.visible = k > .02; b.trunk.scale.set(1, Math.max(.02, k), 1); }
  function setHat(b, n) { if (b.hatG) b.head.remove(b.hatG); b.hatG = null; if (n > 0) { b.hatG = hat(n); b.hatG.position.set(0, .3, -.02); b.head.add(b.hatG); } }
  function hornet(o = {}) {
    const n = o.fur ?? 5, b = { g: new T.Group(), body: new T.Group(), pollen: { value: 0 }, heat: { value: 0 }, ph: Math.random()*9, kind: 'hornet' }, sh = { uPol: b.pollen, uHeat: b.heat }; b.g.add(b.body); b.g.rotation.order = 'YXZ';
    const th = fur(once('hth', () => sph(.36, 1, .95, 1.1, 22)), n, .07, { a: 0x6e2c0c, den: 28 }, sh); th.position.set(0, .05, .12); b.body.add(th);
    b.abd = new T.Group(); b.abd.position.set(0, 0, -.2); const ab = fur(abdGeo(), n, .035, { a: 0xff8a1a, b: 0x3a1406, band: 10, off: .2, den: 34 }, sh); ab.scale.set(.95, .95, 1.25); ab.position.set(0, -.03, -.72); ab.rotation.x = -.16; b.abd.add(ab); b.body.add(b.abd);
    b.abd.add(new T.Mesh(once('hst', () => { const g = new T.Group(), c = vcPart(new T.ConeGeometry(.06, .34, 8), 0x2a1206, 0, -.27, -1.66, g); c.rotation.x = -PI/2 - .25; return vcGeo(g); }), solid));
    b.head = new T.Group(); b.head.position.set(0, .12, .58); b.head.add(fur(once('hhd', () => sph(.34, 1.12, .95, .94, 22)), Math.min(n, 4), .03, { a: 0xff9a2a, den: 32 }, sh)); b.body.add(b.head);
    b.head.add(new T.Mesh(once('hface', () => { const g = new T.Group(); face(g, { eye: 0xfff2c8, iris: 0xb02a10, tip: 0x5a2208, brow: 1 }); return vcGeo(g); }), solid)); b.body.add(new T.Mesh(legGeo(), solid)); b.trunk = null; b.baskets = [];
    wings(b, b.body); b.body.scale.setScalar(o.scale || 1.9); return b;
  }
  function anim(b, t, dt, o = {}) {
    const f = o.fly ?? 1, p = b.ph; if (f > .05) for (const w of b.wings) w.p.rotation.z = w.s*(.25 + Math.sin(t*(b.kind === 'hornet' ? 47 : 61) + w.q*.9 + p)*.75*f); else for (const w of b.wings) { w.p.rotation.z += (w.s*-.12 - w.p.rotation.z)*Math.min(1, dt*10); }
    b.body.position.y = Math.sin(t*3.1 + p)*.07*f + (o.y || 0); b.abd.rotation.x = Math.sin(t*3.1 + p - .8)*.07 + (o.abdX || 0); b.abd.rotation.y = (o.wag || 0) + Math.sin(t*2 + p)*.04; b.head.rotation.y = (o.look || 0) + Math.sin(t*.9 + p)*.06; b.head.rotation.x = (o.nod || 0) + Math.sin(t*1.3 + p)*.03;
    for (const m of b.baskets) m.scale.setScalar(Math.max(.01, b.pollen.value)); if (b.hatG && b.hatG.userData.spin) b.hatG.userData.spin.rotation.y += dt*(4 + 12*f);
  }
  function hat(n) {
    const g = new T.Group(), s = new T.Group(); let spin = null;
    if (n === 1) for (let i = 0; i < 9; i++) { const a = i/9*TAU, c = [0xff5c9a, 0xffffff, 0x7aa8ff][i % 3]; for (let k = 0; k < 5; k++) vcPart(sph(.04, 1, .5, 1, 8), c, Math.cos(a)*.3 + Math.cos(k/5*TAU)*.05, -.03, Math.sin(a)*.27 + Math.sin(k/5*TAU)*.05, s); vcPart(sph(.032, 1, 1, 1, 8), 0xffc21e, Math.cos(a)*.3, -.005, Math.sin(a)*.27, s); }
    if (n === 2) { for (const q of [1, -1]) { const c = vcPart(sph(.17, 1.1, .75, .5, 14), 0xff3b5c, q*.16, .07, .06, s); c.rotation.z = q*.35; } vcPart(sph(.075, 1, 1, .9, 12), 0xc81e3c, 0, .05, .09, s); }
    if (n === 3) { vcPart(new T.CylinderGeometry(.33, .33, .035, 24), 0x2b2540, 0, .02, 0, s); vcPart(new T.CylinderGeometry(.22, .19, .34, 24), 0x2b2540, 0, .2, 0, s); vcPart(new T.CylinderGeometry(.2, .197, .07, 24), 0xff4a6a, 0, .07, 0, s); }
    if (n === 4) { vcPart(new T.CylinderGeometry(.24, .21, .12, 20, 1, false), 0xffc21e, 0, .05, 0, s); for (let i = 0; i < 6; i++) { const a = i/6*TAU; vcPart(new T.ConeGeometry(.06, .18, 6), 0xffc21e, Math.cos(a)*.2, .18, Math.sin(a)*.2, s); vcPart(sph(.032, 1, 1, 1, 8), [0xff3b5c, 0x3da0ff][i % 2], Math.cos(a)*.2, .28, Math.sin(a)*.2, s); } }
    if (n === 5) { for (let i = 0; i < 8; i++) vcPart(new T.SphereGeometry(.25, 4, 8, i/8*TAU, TAU/8, 0, PI/2), [0xff4a4a, 0xffd21e, 0x3da0ff, 0x4ac85a][i % 4], 0, -.02, 0, s); vcPart(new T.CylinderGeometry(.015, .015, .12, 6), 0x888888, 0, .28, 0, s); spin = new T.Group(); const q = new T.Group(); for (const k of [1, -1]) vcPart(sph(.13, 1, .12, .35, 10), 0xff4a4a, k*.13, 0, 0, q); spin.add(new T.Mesh(vcGeo(q), solid)); spin.position.y = .34; g.add(spin); g.userData.spin = spin; }
    const m = new T.Mesh(vcGeo(s), solid); m.castShadow = true; g.add(m); g.rotation.x = -.12; return g;
  }
  function ladybug() { const g = new T.Group(), s = new T.Group(); vcPart(new T.SphereGeometry(.5, 22, 12, 0, TAU, 0, PI/2), 0xe8281e, 0, .06, 0, s).scale.set(.92, .8, 1.05); vcPart(new T.BoxGeometry(.025, .02, .9), 0x1c0c0a, 0, .46, 0, s);
    for (const q of [1, -1]) { for (const p of [[.2, .4, .2], [.33, .29, -.1], [.17, .42, -.24]]) vcPart(sph(.085, 1, .45, 1, 10), 0x1c0c0a, q*p[0], p[1], p[2], s); vcPart(sph(.075, 1, 1.1, .7, 10), 0xffffff, q*.11, .25, .69, s); vcPart(sph(.04, 1, 1.1, .7, 8), 0x120806, q*.11, .25, .74, s); vcTube([[q*.07, .34, .56], [q*.13, .48, .64], [q*.2, .52, .74]], .014, 0x1c0c0a, s); for (let i = 0; i < 3; i++) vcTube([[q*.34, .1, .25 - i*.25], [q*.52, .1, .26 - i*.27], [q*.56, -.03, .27 - i*.28]], .028, 0x1c0c0a, s); }
    vcPart(sph(.24, 1, .85, .8, 16), 0x241410, 0, .2, .52, s); const m = new T.Mesh(vcGeo(s), solid); m.castShadow = true; g.add(m); return g; }
  function butterfly(color) { const g = new T.Group(), s = new T.Group(), w = []; vcPart(sph(.05, 1, 1, 5, 10), 0x2a1a14, 0, 0, 0, s); g.add(new T.Mesh(vcGeo(s), solid));
    const wg = () => once('bfly', () => { const a = new T.Shape(); a.moveTo(0, .05); a.bezierCurveTo(.15, .7, .75, .75, .68, .3); a.bezierCurveTo(.66, .08, .4, 0, .3, -.02); a.bezierCurveTo(.6, -.1, .55, -.55, .28, -.5); a.bezierCurveTo(.12, -.46, .04, -.2, 0, -.05); const q = new T.ShapeGeometry(a, 10); q.rotateX(-PI/2); vcGrad(q, 0xffffff, 0x222222, (x, y, z) => Math.hypot(x, z)*1.9 - .95); return q; });
    const mat = new T.MeshLambertMaterial({ color, vertexColors: true, side: T.DoubleSide, emissive: color, emissiveIntensity: .25 }); for (const q of [1, -1]) { const m = new T.Mesh(wg(), mat); m.scale.x = q; const p = new T.Group(); p.add(m); g.add(p); w.push(p); } g.userData.w = w; return g; }
  return { bee, hornet, anim, trunk, hat, setHat, HATS: 5, ladybug, butterfly, light, L, solid };
})();
