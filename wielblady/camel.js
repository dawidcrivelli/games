// Wielbłąd (dromader) z jednej siatki: kości, chód inochodem i galop liczone odwrotną kinematyką (stopa stoi na piasku), garb, ogon i język na sprężynach.
// Przód +x, ziemia y = 0, jednostki: metry. camelInit() raz (rzeźbi siatki, ok. 0,5 s), potem CAMEL.make({ col, fur, num, hat }) → K:
// K.g (Group), K.set({ s: czynność, v: prędkość, … }) i K.update(dt) co klatkę; K.head (Object3D głowy, +x), K.top — punkt nad głową.
// Czynności (s) jak w core.js: run, sprint, eat, drink, look, sit, spit, hit, trip, conf, love, dance, hop, ride, leap, nap, sneeze, fart, rest.
// wymaga: lib/3d/three.js, sdf.js, lin (swiat.js), tex (lib/3d/shapes.js)
'use strict';
const CAMEL = (() => {
  // ---------- kości (pozycja spoczynkowa w układzie modelu)
  const B = {}, BL = []; const bone = (n, p, x, y, z = 0) => { B[n] = BL.length; BL.push({ n, p: p ? B[p] : -1, x, y, z }); };
  bone('body', null, 0, 1.5); bone('pelvis', 'body', -.3, 1.5); bone('chest', 'body', .25, 1.5); bone('hump', 'body', -.04, 1.78);
  bone('n1', 'chest', .7, 1.5); bone('n2', 'n1', 1.0, 1.33); bone('n3', 'n2', 1.27, 1.45); bone('n4', 'n3', 1.43, 1.76); bone('head', 'n4', 1.5, 2.1);
  bone('t1', 'pelvis', -.9, 1.6); bone('t2', 't1', -1.0, 1.28);
  const LEG = [];      // 0 LT, 1 PT (tylne), 2 LP, 3 PP (przednie); L: z < 0
  for (const [nm, par, pts, z] of [['hl', 'pelvis', [[-.6, 1.48], [-.47, 1.08], [-.76, .66], [-.68, .13]], -.18], ['hr', 'pelvis', [[-.6, 1.48], [-.47, 1.08], [-.76, .66], [-.68, .13]], .18],
    ['fl', 'chest', [[.52, 1.45], [.4, 1.1], [.46, .62], [.45, .13]], -.18], ['fr', 'chest', [[.52, 1.45], [.4, 1.1], [.46, .62], [.45, .13]], .18]]) {
    let p = par; pts.forEach((q, i) => { bone(nm + i, p, q[0], q[1], i ? z*(i === 3 ? .92 : 1) : z*.85); p = nm + i; });
    const L = [0, 1, 2].map(i => Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])), A = [0, 1, 2].map(i => Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]));
    LEG.push({ b: [0, 1, 2, 3].map(i => B[nm + i]), pts, L, A, z: Math.sign(z), front: par === 'chest', par: B[par] }); }

  const c = SDF.cap, e = SDF.ell; let bodyP, headP, geoBody, geoHead, geoJaw, geoRug, geoTail, matCache = {};
  function prims() {
    const P = [
      e([.42, 1.43, 0], [.42, .36, .3], B.chest, .1, .12), e([.0, 1.45, 0], [.52, .34, .33], B.body, .16), e([-.5, 1.5, 0], [.4, .3, .27], B.pelvis, .14, .1),
      e([.5, 1.24, 0], [.2, .2, .16], B.chest, .12), e([.48, 1.66, 0], [.2, .16, .13], B.chest, .14), e([-.62, 1.64, 0], [.24, .15, .17], B.pelvis, .12, .35),
      e([-.05, 1.8, 0], [.36, .26, .2], B.hump, .16), e([-.07, 1.98, 0], [.2, .2, .13], B.hump, .14),
      c([.66, 1.48, 0], [.98, 1.33, 0], .235, .165, B.n1, .12), c([.98, 1.33, 0], [1.24, 1.43, 0], .165, .135, B.n2, .1), c([1.24, 1.43, 0], [1.41, 1.74, 0], .135, .112, B.n3, .09), c([1.41, 1.74, 0], [1.49, 2.12, 0], .112, .1, B.n4, .08),
      c([-.86, 1.6, 0], [-.98, 1.3, 0], .05, .028, B.t1, .07), c([-.98, 1.3, 0], [-.99, 1.0, 0], .026, .02, B.t2, .04), e([-.99, .96, 0], [.035, .13, .035], B.t2, .04)];
    for (const L of LEG) { const b = L.b, p = L.pts, z = i => BL[b[i]].z, q = i => [p[i][0], p[i][1], z(i)];
      if (L.front) P.push(e([.47, 1.34, z(0)*1.18], [.15, .28, .1], b[0], .1, -.25), c(q(1), q(2), .1, .062, b[1], .07), e(q(2), [.068, .085, .066], b[2], .03), c(q(2), q(3), .052, .046, b[2], .03));
      else P.push(e([-.56, 1.3, z(0)*1.1], [.2, .32, .115], b[0], .12, .2), c([-.5, 1.1, z(1)], [-.72, .74, z(2)], .13, .055, b[1], .08), e([p[2][0], p[2][1] + .01, z(2)], [.064, .085, .055], b[2], .04), c(q(2), q(3), .05, .046, b[2], .03));
      P.push(e([p[3][0] + .01, .13, z(3)], [.062, .06, .06], b[3], .03), e([p[3][0] + .055, .05, z(3)], [.135, .052, .105], b[3], .04), c([p[3][0] + .13, .05, z(3) - .045], [p[3][0] + .18, .035, z(3) - .05], .04, .026, b[3], .02), c([p[3][0] + .13, .05, z(3) + .045], [p[3][0] + .18, .035, z(3) + .05], .04, .026, b[3], .02)); }
    return P;
  }
  function headPrims() {
    const P = [c([-.02, .0, 0], [.1, .07, 0], .105, .115, 0, .05), e([.16, .06, 0], [.15, .105, .1], 0, .06, -.2), c([.16, .03, 0], [.4, -.045, 0], .092, .062, 0, .05), e([.43, -.045, 0], [.085, .058, .07], 0, .05, -.25), e([.475, -.085, 0], [.055, .05, .062], 0, .035)];
    for (const s of [-1, 1]) P.push(e([.14, -.03, s*.065], [.11, .075, .045], 0, .05), e([.165, .115, s*.083], [.065, .028, .035], 0, .035, -.15), e([.48, -.09, s*.032], [.05, .05, .034], 0, .02),
      c([-.03, .13, s*.085], [-.075, .225, s*.125], .03, .014, 0, .03));
    for (const s of [-1, 1]) P.push(e([.178, .083, s*.118], [.045, .03, .034], 0, .02, 0, { cut: true }), e([.475, -.025, s*.05], [.04, .012, .02], 0, .016, -.6, { cut: true }), e([-.045, .185, s*.125], [.014, .05, .02], 0, .012, .3, { cut: true }));
    P.push(e([.54, -.1, 0], [.05, .06, .007], 0, .014, 0, { cut: true })); return P;
  }
  const jawPrims = () => [c([.08, -.02, 0], [.36, -.045, 0], .05, .034, 0, .04), e([.375, -.05, 0], [.06, .034, .046], 0, .035), e([.1, .0, 0], [.1, .05, .06], 0, .04)];

  const smooth = (a, b, x) => { x = clamp((x - a)/(b - a), 0, 1); return x*x*(3 - 2*x); };
  function paint(g, f) { const p = g.attributes.position, n = g.attributes.normal, C = new Float32Array(p.count*3); for (let i = 0; i < p.count; i++) { const k = f(p.getX(i), p.getY(i), p.getZ(i), n.getY(i)); C[i*3] = k[0]; C[i*3 + 1] = k[1]; C[i*3 + 2] = k[2]; } g.setAttribute('color', new T.BufferAttribute(C, 3)); }
  const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  function camelInit() {
    bodyP = prims(); headP = headPrims();
    // wełna na garbie, karku i barkach: drobne kępki w samej siatce
    const wool = (x, y) => Math.max(smooth(1.86, 2.05, y)*smooth(.5, .2, Math.abs(x + .05)), smooth(.13, .03, Math.abs(y - 1.27 - Math.max(0, x - 1.0)*.9))*smooth(.62, .8, x)*smooth(1.5, 1.3, x));
    geoBody = SDF.mesh(bodyP, { min: [-1.12, -.03, -.42], max: [1.68, 2.3, .42], h: .034, warp: (x, y, z) => { const w = wool(x, y); return w > .01 ? w*.016*(Math.sin(x*41 + z*23)*Math.sin(y*37 + x*9) + Math.sin(z*52 + y*17)*.6) : 0; } });
    paint(geoBody, (x, y, z, ny) => { let k = [1, 1, 1]; k = mix3(k, [1.18, 1.16, 1.12], smooth(.1, -.75, ny)*smooth(.9, 1.2, y)); k = mix3(k, [.56, .46, .38], Math.min(1, wool(x, y)*1.1)*.75); k = mix3(k, [.72, .62, .54], smooth(1.95, 2.2, y)*.5*(x < .6 ? 1 : 0));
      k = mix3(k, [1.12, 1.1, 1.06], smooth(.75, .35, y)*.7); k = mix3(k, [.5, .42, .36], smooth(.07, .02, y)); k = mix3(k, [.5, .42, .36], smooth(1.12, .98, y)*(x < -.9 ? 1 : 0)); k = mix3(k, [.68, .58, .5], smooth(.07, .02, Math.abs(y - .62))*(x > .2 && ny > -2 ? 1 : 0)*.55); return k; });
    geoHead = SDF.mesh(headP, { min: [-.16, -.18, -.17], max: [.58, .28, .17], h: .0135, skin: false });
    paint(geoHead, (x, y, z, ny) => { let k = [1.02, 1.01, 1]; k = mix3(k, [.72, .56, .5], smooth(.44, .52, x)*.8); k = mix3(k, [1.16, 1.14, 1.1], smooth(.0, -.1, y)*.6); const d = Math.hypot(x - .178, (y - .085)*1.3, Math.abs(z) - .11); k = mix3(k, [.3, .22, .18], smooth(.062, .034, d)); k = mix3(k, [.5, .4, .33], smooth(.15, .2, y)*(x < .12 && Math.abs(z) < .07 ? 1 : 0)); const n = Math.hypot(x - .48, y + .025, Math.abs(z) - .05); k = mix3(k, [.22, .15, .13], smooth(.034, .012, n)); return k; });
    geoJaw = SDF.mesh(jawPrims(), { min: [-.05, -.13, -.1], max: [.47, .08, .1], h: .014, skin: false }); paint(geoJaw, x => mix3([1.1, 1.08, 1.04], [.72, .56, .5], smooth(.3, .42, x)*.7));
    // derka: promienie od osi tułowia do skóry, więc leży na garbie bez prześwitów
    const NX = 18, NA = 34, pos = [], uv = [], idx = []; for (let i = 0; i <= NX; i++) for (let j = 0; j <= NA; j++) { const u = i/NX, v = j/NA, x = lerp(-.52, .36, u), a = (v - .5)*2*2.02, oy = 1.5; let r = .05; for (let q = 0; q < 40; q++) { const d = SDF.dist(bodyP, x, oy + Math.cos(a)*r, Math.sin(a)*r) - .028; if (d > -.002) break; r += Math.max(.004, -d*.8); } const fl = smooth(1.5, 2.02, Math.abs(a)); r += fl*.03 + fl*.018*Math.sin(u*25);
      pos.push(x, oy + Math.cos(a)*r, Math.sin(a)*r); uv.push(u, v); if (i < NX && j < NA) { const k = i*(NA + 1) + j; idx.push(k, k + 1, k + NA + 1, k + 1, k + NA + 2, k + NA + 1); } }
    geoRug = new T.BufferGeometry(); geoRug.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geoRug.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geoRug.setIndex(idx); geoRug.computeVertexNormals(); SDF.skinTo(geoRug, bodyP.filter(p => p.bone < 4));
  }

  // ---------- materiały: sierść (pasma, połysk pod słońce), derka z wzorem i numerem
  function furMat(col, skin) {
    const m = new T.MeshStandardMaterial({ color: lin(col), vertexColors: true, roughness: .92, metalness: 0, envMapIntensity: .55, skinning: skin });
    m.onBeforeCompile = s => { s.uniforms.fz = m.userData.fz = { value: new T.Color(0, 0, 0) }; s.uniforms.fs = { value: skin ? 1 : 1.5 };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; uniform vec3 fz; uniform float fs; float fh(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.72)))*43758.55); } float fn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(mix(fh(i), fh(i + vec3(1, 0, 0)), f.x), mix(fh(i + vec3(0, 1, 0)), fh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(fh(i + vec3(0, 0, 1)), fh(i + vec3(1, 0, 1)), f.x), mix(fh(i + vec3(0, 1, 1)), fh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }')
        .replace('#include <color_fragment>', '#include <color_fragment>\n vec3 fq = vO*fs; fq.x += fq.y*.35; float fw = fn(fq*vec3(95., 22., 95.)), fb = fn(fq*vec3(26., 7., 26.)), fc = fn(fq*4.); diffuseColor.rgb *= (.7 + .42*fw)*(.84 + .3*fb)*(.9 + .2*fc); diffuseColor.rgb += fz*.5;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + (vec3(fw, fb, fn(fq*vec3(80., 20., 80.) + 9.)) - .5)*vec3(.55, .3, .55));');
      // r128: końcowe przypisanie koloru jest wpisane w szablon materiału
      s.fragmentShader = s.fragmentShader.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'float fr = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.); outgoingLight += diffuseColor.rgb*fr*(vec3(1.25, .95, .7) + fz*2.);\ngl_FragColor = vec4( outgoingLight, diffuseColor.a );'); };
    return m;
  }
  function rugTex(col, num, dark) {
    const t = tex(256, 512, (g, w, h) => { const z = (y, H, c) => { g.fillStyle = c; g.fillRect(0, y, w, H); }; z(0, h, col); const gold = '#f4c552', ink = dark;
      for (const s of [0, 1]) { g.save(); if (s) { g.translate(0, h); g.scale(1, -1); } z(0, 10, gold); z(10, 16, ink); z(26, 5, gold); for (let x = 0; x < 9; x++) { g.fillStyle = x % 2 ? gold : '#fff4dc'; g.beginPath(); g.moveTo(x*32 - 16, 50); g.lineTo(x*32, 34); g.lineTo(x*32 + 16, 50); g.lineTo(x*32, 66); g.fill(); } z(70, 4, gold); z(74, 9, ink); g.restore(); }
      for (const x of [0, w - 18]) { g.fillStyle = gold; g.fillRect(x, 0, 18, h); g.fillStyle = ink; for (let y = 0; y < h; y += 22) { g.beginPath(); g.moveTo(x + 9, y + 2); g.lineTo(x + 16, y + 11); g.lineTo(x + 9, y + 20); g.lineTo(x + 2, y + 11); g.fill(); } }
      for (let y = 200; y < 320; y += 24) for (let x = 40; x < 230; x += 24) { g.fillStyle = (x + y)/8 % 2 ? gold : '#fff4dc'; g.globalAlpha = .55; g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); g.globalAlpha = 1; }
      for (const [y, r] of [[130, -1], [h - 130, 1]]) { g.save(); g.translate(w/2, y); g.fillStyle = '#fff8e6'; g.beginPath(); g.arc(0, 0, 44, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = ink; g.stroke(); g.scale(r, -r); g.fillStyle = ink; g.font = '900 66px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(num, 0, 4); g.restore(); }
      g.globalAlpha = .07; for (let i = 0; i < 5200; i++) { g.fillStyle = i & 1 ? '#000' : '#fff'; g.fillRect(Math.random()*w, Math.random()*h, 1.5, 4); } });
    t.encoding = T.sRGBEncoding; return t;
  }
  const std = (k, r = .7, m = 0, o) => new T.MeshStandardMaterial(Object.assign({ color: lin(k), roughness: r, metalness: m }, o));
  const M = (geo, mat, x, y, z, p) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; p.add(m); return m; };
  const S = (r, w = 14, h = 10) => new T.SphereGeometry(r, w, h);
  function tube(pts, r, mat, p, closed) { return M(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(q => new T.Vector3(...q)), closed), pts.length*5, r, 6, closed), mat, 0, 0, 0, p); }
  function hat(kind, h, col) {
    const g = new T.Group(); h.add(g); g.position.set(.035, .165, 0); g.rotation.z = .12; const gold = std('#f2c14e', .3, .9);
    if (kind === 'fez') { M(new T.CylinderGeometry(.062, .085, .12, 20), std('#b3141c', .8), 0, .055, 0, g); M(S(.012), gold, 0, .118, 0, g); tube([[0, .12, 0], [-.05, .12, .03], [-.085, .08, .05], [-.09, .02, .055]], .005, gold, g); M(new T.CylinderGeometry(.006, .018, .05, 8), gold, -.09, 0, .055, g); }
    if (kind === 'bow') { const m = std('#ff4f9a', .55); for (const s of [-1, 1]) { const b = M(S(1), m, 0, .035, s*.075, g); b.scale.set(.022, .055, .07); b.rotation.x = s*.35; } M(S(.028), std('#ffd1e6', .5), .008, .03, 0, g); for (let i = 0; i < 3; i++) { const l = M(new T.ConeGeometry(.012, .09, 5), std('#15100c', .5), .17, -.06 + i*.002, 0, g); l.visible = false; } }
    if (kind === 'shades') { const k = new T.MeshStandardMaterial({ color: 0x0a0a10, roughness: .08, metalness: .6, envMapIntensity: 2 }); g.position.set(0, 0, 0); g.rotation.z = 0; for (const s of [-1, 1]) { const l = M(S(1, 18, 12), k, .19, .088, s*.122, g); l.scale.set(.062, .046, .026); tube([[.19, .115, s*.14], [.08, .12, s*.14], [-.02, .12, s*.12]], .007, gold, g); } tube([[.2, .12, -.12], [.222, .137, -.04], [.222, .137, .04], [.2, .12, .12]], .01, gold, g); }
    if (kind === 'crown') { M(new T.CylinderGeometry(.082, .074, .045, 20, 1, true), Object.assign(gold.clone(), { side: T.DoubleSide }), 0, .03, 0, g); for (let i = 0; i < 7; i++) { const a = i/7*TAU; M(new T.ConeGeometry(.02, .075, 6), gold, Math.cos(a)*.078, .083, Math.sin(a)*.078, g); M(S(.012), std(i % 2 ? '#35e0d0' : '#ff3b6b', .1, .2), Math.cos(a)*.08, .03, Math.sin(a)*.08, g); } }
    if (kind === 'straw') { const m = std('#e8c877', .95); M(new T.CylinderGeometry(.19, .2, .012, 28), m, 0, .012, 0, g); M(new T.CylinderGeometry(.07, .092, .085, 20), m, 0, .055, 0, g); M(new T.CylinderGeometry(.09, .094, .022, 20), std(col), 0, .028, 0, g); }
    if (kind === 'prop') { const a = M(new T.SphereGeometry(.088, 20, 10, 0, TAU, 0, PI/2), std('#f5d03a', .6), 0, 0, 0, g); a.scale.y = .8; for (let i = 0; i < 3; i++) { const q = M(new T.SphereGeometry(.0895, 6, 10, i*TAU/3, TAU/6, 0, PI/2), std('#2b7de0', .6), 0, 0, 0, g); q.scale.y = .8; } M(new T.CylinderGeometry(.005, .005, .05), gold, 0, .09, 0, g); const p = new T.Group(); p.position.y = .115; g.add(p); for (const s of [-1, 1]) { const b = M(S(1), std('#e5322c', .4), s*.06, 0, 0, p); b.scale.set(.06, .006, .02); b.rotation.x = .3*s; } g.userData.spin = p; }
    if (kind === 'goggles') { const k = std('#3a2412', .8), gl = new T.MeshStandardMaterial({ color: 0x66d6ff, roughness: .05, metalness: .3, emissive: 0x0a3040 }); g.position.set(0, 0, 0); g.rotation.z = 0; for (const s of [-1, 1]) { const r = M(new T.TorusGeometry(.046, .012, 8, 20), std('#c9a14a', .3, .9), .19, .09, s*.13, g); r.rotation.y = s*.35; const l = M(new T.CircleGeometry(.044, 18), gl, .19, .09, s*.135, g); l.rotation.y = s > 0 ? .35 : PI - .35; } tube([[.16, .12, -.135], [.02, .15, -.13], [-.08, .1, 0], [.02, .15, .13], [.16, .12, .135]], .012, k, g); tube([[.2, .125, -.11], [.22, .135, 0], [.2, .125, .11]], .012, k, g);
      M(new T.SphereGeometry(.128, 18, 9, 0, TAU, 0, 1.45), std('#7a4a22', .75), .03, .045, 0, g).scale.set(1, 1.08, .95); }
    return g;
  }

  let RUGN = 0;
  function make(o) {
    const g = new T.Group(), fur = furMat(o.fur, true), furH = furMat(o.fur, false), bones = BL.map(b => { const q = new T.Bone(); q.name = b.n; return q; });
    BL.forEach((b, i) => { const p = b.p < 0 ? { x: 0, y: 0, z: 0 } : BL[b.p]; bones[i].position.set(b.x - p.x, b.y - p.y, b.z - p.z); if (b.p >= 0) bones[b.p].add(bones[i]); });
    const rig = new T.Group(); g.add(rig); rig.add(bones[0]); rig.updateMatrixWorld(true); const sk = new T.Skeleton(bones);
    const body = new T.SkinnedMesh(geoBody, fur), rugM = new T.MeshStandardMaterial({ map: rugTex(o.col, o.num, o.dark || '#2a1230'), roughness: .85, side: T.DoubleSide, skinning: true, envMapIntensity: .5 }), rug = new T.SkinnedMesh(geoRug, rugM);
    for (const m of [body, rug]) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; rig.add(m); m.bind(sk, new T.Matrix4()); }
    const H = bones[B.head], h = M(geoHead, furH, 0, 0, 0, H); h.receiveShadow = true; const head = new T.Group(); H.add(head);
    const jaw = new T.Group(); jaw.position.set(.06, -.085, 0); H.add(jaw); M(geoJaw, furH, 0, 0, 0, jaw);
    const inn = std('#7a2a2e', .5); const mo = M(S(1), inn, .2, .012, 0, jaw); mo.scale.set(.2, .02, .032); const teeth = std('#efe3bd', .35); for (let i = -2; i <= 2; i++) { const t = M(new T.BoxGeometry(.022, .03, .016, 1, 1, 1), teeth, .4 - Math.abs(i)*.008, -.016, i*.017, jaw); t.rotation.z = -.35; }
    // język: 6 członów, każdy buja się za poprzednim
    const tm = new T.MeshStandardMaterial({ color: lin('#ee6b80'), roughness: .28, envMapIntensity: .8 }), ton = []; let q = new T.Group(); q.position.set(.3, .02, .012); jaw.add(q); const tonR = q; for (let i = 0; i < 6; i++) { const s = M(S(1, 12, 8), tm, .032, 0, 0, q); s.scale.set(.042, .0125, .04 - Math.abs(i - 3.2)*.0025 - (i === 5 ? .006 : 0)); ton.push(q); const n = new T.Group(); n.position.x = .05; q.add(n); q = n; }
    // oczy z powiekami i rzęsami
    const eyeM = new T.MeshStandardMaterial({ color: lin('#2a1408'), roughness: .04, metalness: .0, envMapIntensity: 1.6 }), lidM = furMat(o.fur, false), lash = std('#120b08', .8), lids = [], eyes = [];
    for (const s of [-1, 1]) { const E = new T.Group(); E.position.set(.178, .083, s*.096); E.rotation.y = -s*.28; H.add(E); const b = M(S(.035, 18, 14), eyeM, 0, 0, 0, E); M(S(.006, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff }), .012, .014, s*.031, E); const L = new T.Group(); E.add(L);
      const lg = new T.SphereGeometry(.0385, 16, 8, 0, TAU, 0, PI/2); if (!lg.attributes.color) { const C = new Float32Array(lg.attributes.position.count*3).fill(.72); lg.setAttribute('color', new T.BufferAttribute(C, 3)); } M(lg, lidM, 0, 0, 0, L);
      for (let i = 0; i < 9; i++) { const a = (i - 4)*.27, l = M(new T.ConeGeometry(.0032, .038, 4), lash, Math.sin(a)*.04, -.002, s*Math.cos(a)*.04, L); l.rotation.set(s*(1.25)*Math.cos(a), 0, -1.25*Math.sin(a), 'XYZ'); } lids.push([L, s]); eyes.push(E); }
    // uzda w barwach, dzwonek, naszyjnik z frędzlami
    const strap = std(o.col, .6), gold = std('#f2c14e', .28, .95), ring = (x, y, rx, ry, a, m, r, p) => { const P = []; for (let i = 0; i < 16; i++) { const t = i/16*TAU, u = Math.sin(t)*ry; P.push([x - u*Math.sin(a), y + u*Math.cos(a), Math.cos(t)*rx]); } return tube(P, r, m, p, true); };
    ring(.335, -.03, .081, .081, -.2, strap, .0095, H); ring(.0, .025, .119, .142, .3, strap, .0095, H); for (const s of [-1, 1]) { tube([[.335, -.02, s*.084], [.2, -.01, s*.116], [.03, -.03, s*.126]], .008, strap, H); M(S(.016, 10, 8), gold, .335, -.02, s*.086, H); }
    const N = bones[B.n2], nk = new T.Group(); N.add(nk); ring(.12, .05, .166, .166, .42, strap, .017, nk); for (let i = 0; i < 9; i++) { const t = -PI/2 + (i - 4)*.33, a = .42, u = Math.sin(t)*.17, x = .12 - u*Math.sin(a), y = .05 + u*Math.cos(a), zz = Math.cos(t)*.18*(1); const c1 = M(new T.ConeGeometry(.018, .085, 7), i % 2 ? gold : strap, x, y - .045, Math.sin((i - 4)*.33)*.17, nk); c1.rotation.x = PI; } const bell = M(S(.036, 12, 9), gold, .195, -.19, 0, nk);
    const ht = hat(o.hat, head, o.col);
    const K = { g, rig, bones, head: H, mouth: new T.Object3D(), o, t: Math.random()*9, ph: Math.random(), s: 'run', v: 0, tv: 0, look: 0, fur: [fur, furH, lidM], body, rug, blink: 2, sprT: 0, sprV: 0, hx: 0, hv: 0, P: null, st: 0, side: 1 };
    K.mouth.position.set(.5, -.1, 0); H.add(K.mouth); K.P = { y: 0, pit: 0, roll: 0, n1: 0, n2: 0, n3: 0, n4: 0, hd: 0, yaw: 0, hyaw: 0, jaw: .04, ton: 0, fold: 0, splay: 0, gal: 0, lid: .25, tail: .1, run: 0, hang: 0 };
    K.set = s => { if (s.s && s.s !== K.s) { K.s = s.s; K.st = 0; K.d = s.d; if (s.s === 'look' || s.s === 'sneeze') K.side = Math.random() < .5 ? -1 : 1; } if (s.v !== undefined) K.v = s.v; if (s.side) K.side = s.side; K.fast = s.fast; };
    K.tint = (r, gg, b) => { for (const m of K.fur) if (m.userData.fz) m.userData.fz.value.setRGB(r, gg, b); };
    K.update = dt => pose(K, dt, { jaw, ton, tonR, lids, ht, nk, bell, eyes }); K.update(.016); return K;
  }

  // ---------- ruch
  const OFF = [[0, .5, .08, .58], [0, .12, .5, .62]];            // fazy nóg: inochód (obie z jednej strony razem), galop
  const PO = {   // pozy: szyja n1..n4 (obrót względem spoczynku), hd — kąt głowy względem poziomu
    stand: { y: 0, n1: 0, n2: .05, n3: .05, n4: .05, hd: -.12, jaw: .03, lid: .3 }, walk: { n1: -.02, n2: -.03, n3: -.12, n4: -.1, hd: -.08, jaw: .05, lid: .22, run: .6 },
    run: { n1: .04, n2: -.1, n3: -.3, n4: -.28, hd: -.06, jaw: .1, lid: .12, run: 1 }, sprint: { n1: .1, n2: -.18, n3: -.52, n4: -.42, hd: .02, jaw: .34, lid: .0, run: 1, ton: 1, pit: -.03, tail: 1.1 },
    eat: { n1: -.75, n2: -.5, n3: -.42, n4: -.3, hd: -1.0, jaw: .1, lid: .3, pit: -.02 }, sit: { y: -.88, n1: .1, n2: .12, n3: .05, n4: 0, hd: .12, jaw: .06, lid: .62, fold: 1, pit: .02 },
    nap: { y: -.88, n1: -.5, n2: -.25, n3: -.55, n4: -.62, hd: -.1, jaw: .1, lid: 1, fold: 1, ton: .5 }, ride: { y: -.5, n1: .12, n2: .1, n3: .0, n4: -.1, hd: .05, jaw: .3, lid: .0, fold: .75, splay: 1, ton: .8 },
    trip: { y: -.78, n1: -.45, n2: -.2, n3: -.5, n4: -.5, hd: .15, jaw: .5, lid: .0, fold: .8, splay: .8, pit: -.1, ton: 1 }, hop: { y: 0, n1: .2, n2: .1, n3: -.2, n4: -.2, hd: .3, jaw: .5, lid: 0, fold: .5, pit: .35, ton: .7 } };
  function pose(K, dt, X) {
    K.t += dt; K.st += dt; const P = K.P, s = K.s, t = K.t, moving = Math.abs(K.v) > .35; let q = PO.stand, yaw = 0, hy = 0, roll = 0, rate = 7;
    if (s === 'sprint' || s === 'fart' || s === 'leap') q = PO.sprint; else if (s === 'eat' || s === 'drink') q = K.v < 1.2 ? PO.eat : PO.walk; else if (s === 'sit') q = PO.sit; else if (s === 'nap') q = PO.nap; else if (s === 'ride') q = PO.ride; else if (s === 'trip') { q = PO.trip; rate = 12; } else if (s === 'hop') { q = PO.hop; rate = 12; }
    else if (moving) q = Math.abs(K.v) > 3.2 ? PO.run : PO.walk;
    const W = Object.assign({ y: 0, pit: 0, roll: 0, ton: 0, fold: 0, splay: 0, tail: .12, run: 0, n1: 0, n2: 0, n3: 0, n4: 0 }, q);
    if (s === 'look') { yaw = .5*K.side; hy = .55*K.side; W.jaw = .3; W.lid = 0; W.n3 += .15; W.hd = .15 + .1*Math.sin(t*3); W.ton = K.d === 'selfie' ? 1 : 0; }
    if (s === 'spit') { const k = K.st; yaw = .25*K.side; hy = .5*K.side; W.n4 = k < .4 ? .35 : -.5; W.hd = k < .4 ? .4 : -.15; W.jaw = k < .35 ? .0 : .6; rate = 16; }
    if (s === 'hit') { hy = Math.sin(t*26)*.5; W.lid = .9; W.jaw = .25; W.n4 = .25; rate = 20; }
    if (s === 'sneeze') { const k = K.st < .5; W.n4 = k ? .45 : -.7; W.hd = k ? .6 : -.5; W.jaw = k ? .35 : .7; W.lid = k ? .5 : 1; rate = 18; }
    if (s === 'conf') { yaw = Math.sin(t*5)*.4; hy = Math.sin(t*7)*.5; W.jaw = .35; W.ton = .6; }
    if (s === 'love') { yaw = -.3*K.side; hy = -.35*K.side; W.lid = .55; W.hd = .15; W.ton = .3; }
    if (s === 'dance') { const b = Math.sin(t*9); W.y = -.1 + Math.abs(b)*.12; roll = b*.13; yaw = Math.sin(t*4.5)*.35; W.n3 = Math.sin(t*9 + 1)*.3; W.n4 = Math.sin(t*9)*.3; W.jaw = .3; W.ton = .6; W.tail = 1; }
    if (s === 'nap') { W.y += Math.sin(t*1.6)*.015; } if (s === 'ride') { roll = Math.sin(t*3.1)*.06; W.n3 += Math.sin(t*8)*.08; }
    if (s === 'eat' || s === 'drink') W.jaw = .12 + .12*Math.sin(t*(s === 'eat' ? 11 : 7)); if (s === 'rest' || s === 'stand' || s === 'sit') { W.jaw = .05 + .05*Math.max(0, Math.sin(t*4.2)); hy += Math.sin(t*.7 + K.ph*9)*.25; yaw += Math.sin(t*.43 + K.ph*5)*.15; W.chew = 1; }
    const a = 1 - Math.exp(-dt*rate), a2 = 1 - Math.exp(-dt*4); for (const k of ['y', 'pit', 'n1', 'n2', 'n3', 'n4', 'hd', 'jaw', 'lid', 'fold', 'splay', 'ton', 'tail']) P[k] += ((W[k] || 0) - P[k])*a; P.run += (W.run - P.run)*a2; P.yaw += (yaw - P.yaw)*a; P.hyaw += (hy - P.hyaw)*a; P.roll += (roll - P.roll)*a;
    const gal = s === 'sprint' || s === 'fart' || s === 'leap' ? 1 : 0; P.gal += (gal - P.gal)*(1 - Math.exp(-dt*5)); K.tv += (K.v - K.tv)*(1 - Math.exp(-dt*9));
    // krok: długość i częstość z prędkości — stopa w podporze stoi w miejscu na ziemi
    const v = K.tv, av = Math.abs(v), duty = lerp(lerp(.62, .4, clamp(av/5, 0, 1)), .3, P.gal), Sm = lerp(1.25, 1.5, P.gal), S0 = Math.min(Sm, .35 + av*.24), T0 = av > .3 ? S0/(av*duty) : 1.2, rt = av > .15 ? clamp(1/T0, .3, 2.5)*Math.sign(v) : s === 'dance' ? 1.4 : 0;
    K.ph = ((K.ph + rt*dt) % 1 + 1) % 1; const amp = clamp(av/.8, 0, 1), air = av*duty/Math.max(.3, Math.abs(rt));
    const ph = K.ph*TAU, bob = amp*(1 - P.fold)*lerp(Math.cos(ph*2)*.035, Math.sin(ph + .6)*.1, P.gal), pit = P.pit + amp*(1 - P.fold)*lerp(Math.sin(ph*2 + .6)*.018, Math.sin(ph + 2.2)*.11, P.gal), rl = P.roll + amp*(1 - P.gal)*(1 - P.fold)*Math.sin(ph + .5)*.05;
    const bn = K.bones, by = 1.5 + P.y + bob - .03*amp - .02; bn[0].position.y = by; bn[0].rotation.set(rl, 0, pit); const flex = P.gal*amp*Math.sin(ph + 1.2)*.13; bn[B.pelvis].rotation.z = flex; bn[B.chest].rotation.z = -flex*.5;
    // garb i ogon na sprężynach
    const acc = (by - (K.py ?? by))/Math.max(dt, .004); K.py = by; K.hv += (-K.hx*190 - K.hv*9 - (acc - (K.pa ?? acc))*26)*dt; K.pa = acc; K.hv = clamp(K.hv, -4, 4); K.hx = clamp(K.hx + K.hv*dt, -.16, .16); bn[B.hump].rotation.z = K.hx*.9; bn[B.hump].rotation.x = Math.sin(ph + 2)*amp*.07; bn[B.hump].scale.y = 1 + K.hx*.5;
    bn[B.t1].rotation.set(Math.sin(t*3.1 + K.ph*4)*.25*(1 + P.tail), 0, -P.tail*.9 - amp*Math.sin(ph*2)*.1); bn[B.t2].rotation.set(Math.sin(t*3.1 - .9)*.35, 0, -P.tail*.5 + Math.sin(ph*2 - 1)*.15*amp);
    // szyja: łuk + kiwanie w rytm kroku, głowa trzyma poziom
    const nb = amp*P.run*(Math.sin(ph*(P.gal > .5 ? 1 : 2) + 2.6)*lerp(.045, .1, P.gal)), n = [P.n1 + nb, P.n2 + nb*.6, P.n3 - nb*.5, P.n4 - nb*.6]; ['n1', 'n2', 'n3', 'n4'].forEach((k, i) => { bn[B[k]].rotation.set(0, P.yaw*[.15, .25, .3, .3][i], n[i]); });
    const sum = n[0] + n[1] + n[2] + n[3] + pit - flex*.5; bn[B.head].rotation.set(0, P.hyaw, P.hd - sum + Math.sin(ph*2 + 1)*amp*.03, 'YZX');
    const chew = W.chew ? Math.sin(t*4.2)*.02 : 0; X.jaw.rotation.z = -P.jaw*.75; X.jaw.position.z = chew;
    // język
    X.tonR.visible = P.ton > .05; if (X.tonR.visible) { const k = P.ton; X.tonR.position.x = lerp(.1, .31, k); X.tonR.rotation.set(0, .5*Math.sin(t*2.3) + .35, 0); X.ton.forEach((u, i) => { if (i) u.rotation.set(0, Math.sin(t*9 - i*.8)*.14, (i === 1 ? -.55 : -.28) + Math.sin(t*13 - i*.9)*.22*clamp(av/5, .12, 1) + clamp(av*.035, 0, .3)); }); }
    // mruganie
    K.blink -= dt; if (K.blink < -.14) K.blink = 1.5 + Math.random()*4; const lid = Math.max(P.lid, K.blink < 0 ? 1 : 0); for (const [L, sg] of X.lids) L.rotation.x = sg*lerp(-.55, .95, lid); if (X.ht.userData.spin) X.ht.userData.spin.rotation.y += dt*(3 + av*4);
    X.bell.position.x = .195 + Math.sin(ph*2)*.02*amp;
    // nogi
    for (let i = 0; i < 4; i++) leg(K, i, by, pit, flex, amp, duty, S0, P, t, s);
  }
  function leg(K, i, by, pit, flex, amp, duty, S0, P, t, s) {
    const L = LEG[i], bn = K.bones, f = ((K.ph + lerp(OFF[0][i], OFF[1][i], Math.round(P.gal))) % 1 + 1) % 1, pa = pit + (L.front ? -flex*.5 : flex), pv = BL[L.par], hp = L.pts[0];
    // biodro / bark po obrocie tułowia
    const c0 = Math.cos(pit), s0 = Math.sin(pit), px = pv.x*c0 - (pv.y - 1.5)*s0, py = by + pv.x*s0 + (pv.y - 1.5)*c0, c1 = Math.cos(pa), s1 = Math.sin(pa), dx = hp[0] - pv.x, dy = hp[1] - pv.y, hx = px + dx*c1 - dy*s1, hy = py + dx*s1 + dy*c1;
    const x0 = L.pts[3][0], y0 = L.pts[3][1]; let fx = x0, fy = y0, ca = L.A[2], ft = 0;
    if (amp > .01 || s === 'dance') { const A = S0*Math.max(amp, s === 'dance' ? .15 : 0), lift = lerp(.2, .36, P.gal)*Math.max(amp, s === 'dance' ? .7 : 0), cx = x0 + (L.front ? .08 : .1)*P.run;
      if (f < duty) { const u = f/duty; fx = cx + A*(.5 - u); ca += (u - .5)*-.55*A*(L.front ? 1 : .8); ft = -Math.max(0, u - .72)*1.3; fy += Math.max(0, u - .72)*.1; }
      else { const u = (f - duty)/(1 - duty), e1 = u*u*(3 - 2*u); fx = cx + A*(-.5 + e1); fy += Math.sin(u*PI)*lift + (1 - u)*.028; const k = Math.sin(Math.min(1, u*1.15)*PI); ca += lerp(.275, -.275, e1)*A*-1*(-1) - k*(L.front ? 1.25 : .95)*(.45 + .55*clamp(A/1.3, 0, 1)); ft = -k*.9 - (1 - u)*.35; } }
    // złożone nogi (siad, jazda na gapę)
    if (P.fold > .01) { const k = P.fold, gx = L.front ? .3 : -.42, gy = by - 1.5 + .97, ga = L.front ? -PI + .08 : -.06; fx = lerp(fx, gx, k); fy = lerp(fy, gy, k); ca = lerp(ca, ga + (L.front ? 0 : 0), k); ft = lerp(ft, L.front ? -1.5 : -.05, k); }
    const kx = fx - Math.cos(ca)*L.L[2], ky = fy - Math.sin(ca)*L.L[2]; let ex = kx - hx, ey = ky - hy, D = Math.hypot(ex, ey); const Dm = L.L[0] + L.L[1] - .004, D1 = clamp(D, .12, Dm), ba = Math.atan2(ey, ex), q = Math.acos(clamp((L.L[0]*L.L[0] + D1*D1 - L.L[1]*L.L[1])/(2*L.L[0]*D1), -1, 1));
    const a1 = ba + (L.front ? -q : q), jx = hx + Math.cos(a1)*L.L[0], jy = hy + Math.sin(a1)*L.L[0], a2 = Math.atan2(hy + Math.sin(ba)*D1 - jy, hx + Math.cos(ba)*D1 - jx), r1 = wrap(a1 - L.A[0]), r2 = wrap(a2 - L.A[1]), r3 = wrap(ca - L.A[2]);
    bn[L.b[0]].rotation.set(-L.z*(P.splay*.62 + P.fold*.12), 0, wrap(r1 - pa)); bn[L.b[1]].rotation.z = wrap(r2 - r1); bn[L.b[2]].rotation.z = wrap(r3 - r2); bn[L.b[3]].rotation.z = wrap(ft - r3);
  }
  return { init: camelInit, make, B, headGeo: () => geoHead };
})();
