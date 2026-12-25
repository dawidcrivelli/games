// Świąteczne klocki gry: kolory liniowe (mt), tekstury z płótna, choinka, prezenty, meble, światełka, sprężysty łańcuch.
// Wszystko w metrach; przód modelu = +z. Bez scene.add — zwracają grupy.
'use strict';
const lin = c => new T.Color(c).convertSRGBToLinear();
const MC = {};
function mt(c, o = {}) {                                   // materiał z pamięcią podręczną (kolor sRGB → liniowy)
  const k = c + JSON.stringify(o); if (MC[k]) return MC[k];
  const p = Object.assign({ roughness:.78, metalness:0 }, o); if (p.emissive !== undefined) p.emissive = lin(p.emissive);
  return MC[k] = new T.MeshStandardMaterial(Object.assign(p, { color:lin(c) }));
}
function ctex(w, h, draw, rx, ry) { const t = tex(w, h, draw, rx, ry); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t; }
const texMat = (map, o) => new T.MeshStandardMaterial(Object.assign({ map, roughness:.8, metalness:0 }, o));
const glow = (c, k = 3) => { const key = 'g' + c + k; return MC[key] || (MC[key] = new T.MeshBasicMaterial({ color:lin(c).multiplyScalar(k), toneMapped:false })); };
const once = {}; const memo = (k, f) => once[k] || (once[k] = f());

/* ---------- bryły ---------- */
function capsGeo(r, len, r2 = r, seg = 14) {               // zaokrąglony walec od y = 0 (góra, promień r) do y = -len (dół, r2)
  return memo('caps' + [r, len, r2, seg], () => { const p = [];
    for (let i = 0; i <= 6; i++) { const a = -PI/2 + i/6*PI/2; p.push(new T.Vector2(Math.max(.0001, Math.cos(a)*r2), -len + Math.sin(a)*r2)); }
    for (let i = 0; i <= 6; i++) { const a = i/6*PI/2; p.push(new T.Vector2(Math.max(.0001, Math.cos(a)*r), Math.sin(a)*r)); }
    return new T.LatheGeometry(p, seg); });
}
const caps = (r, len, m, x, y, z, p, r2) => mesh(capsGeo(r, len, r2), m, x, y, z, p);
const lathe = (pts, m, x, y, z, p, seg = 28) => mesh(new T.LatheGeometry((pts[0][1] > pts[pts.length - 1][1] ? pts.slice().reverse() : pts).map(a => new T.Vector2(a[0], a[1])), seg), m, x, y, z, p);
function taper(pts, r0, r1, m, p, seg = 22, sides = 9) {   // wygięty stożek wzdłuż krzywej (rogi, kły, ogony)
  const c = new T.CatmullRomCurve3(pts.map(a => new T.Vector3(...a))), g = new T.TubeGeometry(c, seg, 1, sides, false), P = g.attributes.position, v = new T.Vector3(), q = new T.Vector3();
  for (let i = 0; i <= seg; i++) { c.getPointAt(i/seg, q); const r = lerp(r0, r1, i/seg)*(1 + (r0 > .03 ? .06*Math.sin(i*2.2) : 0));
    for (let j = 0; j <= sides; j++) { const k = i*(sides + 1) + j; v.fromBufferAttribute(P, k).sub(q).multiplyScalar(r).add(q); P.setXYZ(k, v.x, v.y, v.z); } }
  g.computeVertexNormals(); return mesh(g, m, 0, 0, 0, p);
}
const starShape = (R, r, n = 5) => { const s = new T.Shape(); for (let i = 0; i < n*2; i++) { const a = PI/2 + i*PI/n, q = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a)*q, Math.sin(a)*q); } s.closePath(); return s; };
const starGeo = () => memo('star', () => { const g = new T.ExtrudeGeometry(starShape(1, .46), { depth:.12, bevelEnabled:true, bevelThickness:.18, bevelSize:.1, bevelSegments:1 }); g.translate(0, 0, -.06); return g; });
function shadowed(g) { g.traverse(o => { if (o.isMesh) { o.castShadow = !o.material.transparent && !o.material.isMeshBasicMaterial; o.receiveShadow = true; } }); return g; }

/* ---------- tekstury ---------- */
const grain = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = Math.random() < .5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; g.fillRect(Math.random()*w, Math.random()*h, 1 + Math.random()*2, 1 + Math.random()*2); } };
const TX = {
  planks: () => memo('planks', () => ctex(1024, 1024, (g, w, h) => { const n = 8, c = ['#8a5630', '#7c4b28', '#96603a', '#84522d', '#8f5a34'];
    for (let i = 0; i < n; i++) { const x = i*w/n, ph = h/2; for (let j = 0; j < 3; j++) { const y = j*ph - (i % 3)*ph/3; g.fillStyle = c[(i*3 + j*2) % 5]; g.fillRect(x, y, w/n, ph);
      g.save(); g.beginPath(); g.rect(x, y, w/n, ph); g.clip(); for (let k = 0; k < 26; k++) { g.strokeStyle = `rgba(50,22,6,${.06 + Math.random()*.14})`; g.lineWidth = .6 + Math.random()*1.6; const X = x + Math.random()*w/n; g.beginPath(); g.moveTo(X, y); g.bezierCurveTo(X + 8*Math.random(), y + ph*.3, X - 9*Math.random(), y + ph*.7, X + 3, y + ph); g.stroke(); }
      g.restore(); g.fillStyle = 'rgba(30,12,4,.7)'; g.fillRect(x, y, 2, ph); g.fillRect(x, y, w/n, 2); } } grain(g, w, h, 5000, .035); })),
  wall: (a, b, c) => memo('wall' + a + b, () => ctex(512, 512, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) { g.fillStyle = b; g.globalAlpha = .5; g.fillRect(i*64, 0, 30, h); g.globalAlpha = 1; }
    g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 2; g.globalAlpha = .75;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i*128 + (j % 2 ? 79 : 15), y = j*128 + 50; for (let k = 0; k < 6; k++) { g.save(); g.translate(x, y); g.rotate(k*PI/3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -17); g.moveTo(0, -10); g.lineTo(5, -15); g.moveTo(0, -10); g.lineTo(-5, -15); g.stroke(); g.restore(); } }
    g.globalAlpha = 1; grain(g, w, h, 2500, .025); })),
  check: (a, b) => memo('check' + a + b, () => ctex(512, 512, (g, w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i*128, j*128, 128, 128); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 3; g.strokeRect(i*128, j*128, 128, 128); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(i*128 + 6, j*128 + 6, 116, 8); } grain(g, w, h, 3000, .03); })),
  brick: (a = '#9b4a38', m = '#d9cbb8') => memo('brick' + a, () => ctex(512, 512, (g, w, h) => { g.fillStyle = m; g.fillRect(0, 0, w, h); const c = new T.Color(a);
    for (let j = 0; j < 16; j++) for (let i = -1; i < 8; i++) { const k = c.clone().offsetHSL((Math.random() - .5)*.02, 0, (Math.random() - .5)*.09); g.fillStyle = '#' + k.getHexString(); g.fillRect(i*64 + (j % 2)*32 + 2, j*32 + 2, 60, 28); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(i*64 + (j % 2)*32 + 2, j*32 + 2, 60, 4); } grain(g, w, h, 5000, .05); })),
  snow: () => memo('snow', () => ctex(512, 512, (g, w, h) => { g.fillStyle = '#dfe9f8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 240; i++) { const x = Math.random()*w, y = Math.random()*h, r = 15 + Math.random()*46; const q = g.createRadialGradient(x, y, 0, x, y, r), d = Math.random() < .5; q.addColorStop(0, d ? 'rgba(160,185,226,.16)' : 'rgba(255,255,255,.3)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r*2, r*2); } grain(g, w, h, 2500, .08); })),
  rug: (a, b, c) => memo('rug' + a + b, () => ctex(512, 512, (g, w, h) => { g.clearRect(0, 0, w, h); const R = 254, ring = (r, col) => { g.fillStyle = col; g.beginPath(); g.arc(256, 256, r, 0, TAU); g.fill(); };
    ring(R, c); ring(R - 12, a); ring(R - 34, b); ring(R - 42, a); g.fillStyle = c; for (let i = 0; i < 28; i++) { g.save(); g.translate(256, 256); g.rotate(i*TAU/28); g.beginPath(); g.moveTo(0, -204); g.lineTo(13, -178); g.lineTo(0, -152); g.lineTo(-13, -178); g.fill(); g.restore(); }
    ring(136, b); ring(126, a); g.strokeStyle = c; g.lineWidth = 7; for (let k = 0; k < 6; k++) { g.save(); g.translate(256, 256); g.rotate(k*PI/3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -108); for (const q of [-45, -74]) { g.moveTo(0, q); g.lineTo(23, q - 23); g.moveTo(0, q); g.lineTo(-23, q - 23); } g.stroke(); g.restore(); } g.globalCompositeOperation = 'source-atop'; grain(g, w, h, 16000, .07); })),
  knit: (a, b, c) => memo('knit' + a + b + c, () => ctex(512, 256, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h);
    const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x*8, y*8, 8, 8); };
    for (let x = 0; x < 64; x++) { for (const y of [3, 28]) px(x, y, b); const z = Math.abs(x % 8 - 4); px(x, 6 + z, c); px(x, 7 + z, c); px(x, 24 - z, b); if (x % 4 === 0) px(x, 14, c); if (x % 4 === 2) px(x, 17, b); if (x % 16 > 5 && x % 16 < 10) px(x, 15, b), px(x, 16, b); }
    for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) { g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x*8, y*8); g.lineTo(x*8 + 4, y*8 + 6); g.lineTo(x*8 + 8, y*8); g.stroke(); } })),
  wood: (a = '#6d3f20') => memo('wood' + a, () => ctex(256, 256, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); for (let k = 0; k < 90; k++) { g.strokeStyle = `rgba(${Math.random() < .4 ? '255,210,160' : '25,8,0'},${.05 + Math.random()*.12})`; g.lineWidth = .6 + Math.random()*2; const y = Math.random()*h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w*.3, y + 9*Math.random(), w*.6, y - 9*Math.random(), w, y); g.stroke(); } })),
  plaid: (a, b, c) => memo('plaid' + a, () => ctex(256, 256, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { g.globalAlpha = .45; g.fillStyle = b; g.fillRect(i*64 + 8, 0, 22, h); g.fillRect(0, i*64 + 8, w, 22); g.globalAlpha = .8; g.fillStyle = c; g.fillRect(i*64 + 44, 0, 4, h); g.fillRect(0, i*64 + 44, w, 4); } g.globalAlpha = 1; grain(g, w, h, 5000, .05); })),
};
const woodM = (c = '#6d3f20', o) => memo('wm' + c, () => texMat(TX.wood(c), Object.assign({ roughness:.5 }, o)));

/* ---------- mapa otoczenia: odbicia na bombkach ---------- */
function makeEnv(renderer) {
  const s = new T.Scene(), room = new T.Mesh(new T.BoxGeometry(20, 12, 20), new T.MeshBasicMaterial({ color:lin(0x41344a), side:T.BackSide })); s.add(room);
  const p = (c, k, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color:lin(c).multiplyScalar(k), side:T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  p(0xffc27a, 7, 6, 4, 0, 5, 3); p(0xffd9a8, 5, 3, 5, 8, 1, -4); p(0x7fa8ff, 3.4, 4, 5, -8, 2, 2); p(0xff7a3a, 5, 4, 2.4, 3, -3, 8); p(0xfff0d0, 3.5, 5, 3, -3, 1, -9);
  for (let i = 0; i < 26; i++) { const a = i*2.4; p([0xff4a3a, 0xffd23f, 0x4ad06a, 0x4aa8ff][i % 4], 12, .4, .4, Math.cos(a)*8, Math.sin(i*1.7)*4, Math.sin(a)*8); }
  const g = new T.PMREMGenerator(renderer), rt = g.fromScene(s, .02, .1, 100); g.dispose(); return rt.texture;
}

/* ---------- światełka: jedna siatka na zestaw, gasną razem ze świętami ---------- */
const BULB = [0xff3b2a, 0xffc32e, 0x36d45a, 0x3f9bff, 0xff63c8].map(lin), WARM = [lin(0xffc46a)];
function bulbs(pts, o = {}) {                              // pts: [x, y, z][] → { im, on (0..1 ile świeci), upd(t) }
  const pal = o.warm ? WARM : BULB, im = new T.InstancedMesh(memo('bg', () => new T.SphereGeometry(1, 8, 6)), new T.MeshBasicMaterial({ toneMapped:false }), pts.length), m = new T.Matrix4(), r = o.r || .035, col = new T.Color();
  pts.forEach((p, i) => { m.makeScale(r, r*1.35, r).setPosition(p[0], p[1], p[2]); im.setMatrixAt(i, m); im.setColorAt(i, pal[i % pal.length]); }); im.frustumCulled = false;
  const B = { im, on:1, over:0, order:pts.map(() => Math.random()), upd(t) { for (let i = 0; i < pts.length; i++) { const lit = B.order[i] < B.on, tw = .65 + .35*Math.sin(t*(1.6 + (i % 5)*.4) + i*2.1);
    col.copy(pal[i % pal.length]).multiplyScalar(lit ? (o.k || 4.2)*tw*(1 + B.over*3) : .06); if (B.over) col.lerp(new T.Color(9, 9, 7), B.over*.5); im.setColorAt(i, col); } im.instanceColor.needsUpdate = true; } };
  B.upd(0); return B;
}

/* ---------- choinka ---------- */
function branchTex() { return memo('branch', () => ctex(512, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.lineCap = 'round';
  const twig = (x0, y0, a, len, s) => { const n = len/5 | 0; for (let i = 0; i <= n; i++) { const t = i/n, x = x0 + Math.cos(a)*len*t, y = y0 + Math.sin(a)*len*t; for (const q of [-1, 1]) for (let k = 0; k < 2; k++) { const b = a + q*(.55 + Math.random()*.5), l = s*(1 - t*.45)*(.7 + Math.random()*.5);
      const L = 20 + Math.random()*24 + (k ? 9 : 0); g.strokeStyle = `hsl(${138 + Math.random()*20},${46 + Math.random()*16}%,${L}%)`; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b)*l, y + Math.sin(b)*l); g.stroke(); } }
    g.strokeStyle = '#4a3018'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(a)*len, y0 + Math.sin(a)*len); g.stroke(); };
  for (let i = 1; i < 7; i++) for (const q of [-1, 1]) twig(i*62, 128, q*.72, 118*(1 - i/9), 25);
  twig(0, 128, 0, 484, 30); })); }
function branchGeo() { return memo('branchG', () => { const mk = rot => { const g = new T.PlaneGeometry(1, .52, 4, 1); g.rotateX(-PI/2 + rot); g.translate(.5, 0, 0); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i); P.setY(i, P.getY(i) - .3*x*x + .1*x); } return g.toNonIndexed(); };
  const g = mergeGeos([mk(.35), mk(-.35), mk(PI/2)]), N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, .62, .78, 0); return g; }); }
const oneSide = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;'); };   // liście i futro: normalna bez odwracania na tylnej stronie
function branchMat() { return memo('branchM', () => { const m = texMat(branchTex(), { alphaTest:.42, side:T.DoubleSide, roughness:.85, envMapIntensity:.45 });
  m.onBeforeCompile = oneSide; return m; }); }
function makeTree(h, R, o = {}) {                          // choinka: gałęzie z igłami, bombki, lampki, łańcuch, gwiazda
  const g = new T.Group(), rows = Math.round(h*7), M4 = [], col = [], e = new T.Euler(), q = new T.Quaternion(), rad = t => R*Math.pow(1 - t, .88) + .05, y0 = o.y0 ?? h*.1;
  for (let i = 0; i < rows; i++) { const t = i/rows, r = rad(t), n = Math.max(5, Math.round(r*17));
    for (let k = 0; k < n; k++) { const a = (k + (i % 2)*.5 + (rnd() - .5)*.5)/n*TAU, L = (r*.8 + .12)*rr(.86, 1.1), y = y0 + t*(h - y0)*.97 + rr(-.03, .03); e.set(0, a, lerp(.02, .75, t*t) + rr(-.1, .1), 'YZX'); q.setFromEuler(e);
      M4.push(new T.Matrix4().compose(new T.Vector3(Math.cos(a)*r*.2, y, -Math.sin(a)*r*.2), q, new T.Vector3(L, L*.8 + .1, L*.9 + .16))); const c = new T.Color().setScalar(rr(.8, 1.35)); if (o.snow && rnd() < .5) c.lerp(new T.Color(4.2, 4.6, 5.4), rr(.2, .6)); col.push(c); } }
  const im = new T.InstancedMesh(branchGeo(), branchMat(), M4.length); M4.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, col[i]); });
  im.castShadow = im.receiveShadow = true; im.customDepthMaterial = memo('branchD', () => new T.MeshDepthMaterial({ depthPacking:T.RGBADepthPacking, map:branchTex(), alphaTest:.42, side:T.DoubleSide })); im.frustumCulled = false; g.add(im);
  cone(R*.5, .02, h*.86, mt(0x10301c), 0, y0 + h*.43, 0, g, 12); cone(h*.035, h*.028, y0 + .3, mt(0x5a3a20), 0, (y0 + .3)/2, 0, g, 10);
  if (o.bare) return Object.assign(g, { bulbs:null });
  // bombki
  const NB = Math.round(h*h*R*5.2), bi = new T.InstancedMesh(new T.SphereGeometry(1, 20, 14), new T.MeshStandardMaterial({ metalness:.82, roughness:.16, envMapIntensity:1.5 }), NB), m4 = new T.Matrix4(), pal = [0xd3202c, 0xe8a52a, 0xd3202c, 0xf3e6d0, 0x2b63b8, 0xb3208a, 0x1f9a5a].map(lin);
  for (let i = 0; i < NB; i++) { const t = Math.pow((i + .5)/NB, 1.35)*.9, a = i*2.39996, r = rad(t)*1.02, s = rr(.045, .085)*(1 + h*.09); m4.makeScale(s, s, s).setPosition(Math.cos(a)*r, y0 + t*(h - y0)*.95 - .1 - r*.12, Math.sin(a)*r); bi.setMatrixAt(i, m4); bi.setColorAt(i, pal[i % pal.length]); }
  bi.castShadow = true; bi.frustumCulled = false; g.add(bi);
  // lampki spiralą i złoty łańcuch
  const pts = [], NL = Math.round(h*R*46); for (let i = 0; i < NL; i++) { const t = i/NL*.95, a = Math.sqrt(t)*h*9 + i*.02, r = rad(t)*1.05; pts.push([Math.cos(a)*r, y0 + t*(h - y0)*.96 - .04 - r*.1, Math.sin(a)*r]); }
  g.bulbs = bulbs(pts, { r:.026 + h*.004, k:4.6 }); g.add(g.bulbs.im);
  const cp = []; for (let i = 0; i <= 150; i++) { const t = i/150*.93, a = t*TAU*(h*1.15) + 1, r = rad(t)*1.03; cp.push(new T.Vector3(Math.cos(a)*r, y0 + t*(h - y0)*.95 - .06 - r*.13 - .035*h*Math.abs(Math.sin(a*3)), Math.sin(a)*r)); }
  const tin = new T.TubeGeometry(new T.CatmullRomCurve3(cp), 520, .016 + h*.003, 5), TP = tin.attributes.position; for (let i = 0; i < TP.count; i++) TP.setXYZ(i, TP.getX(i) + rr(-.012, .012), TP.getY(i) + rr(-.012, .012), TP.getZ(i) + rr(-.012, .012)); tin.computeVertexNormals();
  mesh(tin, mt(0xf0b63a, { metalness:.9, roughness:.25, flatShading:true }), 0, 0, 0, g);
  const st = mesh(starGeo(), new T.MeshStandardMaterial({ color:lin(0xffcf4a), emissive:lin(0xffb52a), emissiveIntensity:2.2, metalness:.5, roughness:.3 }), 0, h + .06 + h*.03, 0, g); st.scale.setScalar(.07*h + .03); g.star = st;
  return g;
}

/* ---------- prezenty ---------- */
const WRAPS = [['#c8202c', '#f7e6c4', 'star'], ['#1f6b43', '#f0c04a', 'dots'], ['#2a5fb4', '#eef4ff', 'snow'], ['#f3e4c6', '#c8202c', 'stripe'], ['#7a2a86', '#f0c04a', 'star'], ['#e07a1f', '#fff1d8', 'dots'], ['#17808a', '#f7f1dd', 'stripe'], ['#e4b03a', '#a3202a', 'snow']], RIB = [0xf0b93a, 0xd3202c, 0xf5f0e4, 0x1f7a48, 0xe9e2f5, 0xd3202c, 0xe8862a, 0x8c1f2a];
const wrapMat = i => memo('wrap' + i, () => { const [a, b, k] = WRAPS[i]; return texMat(ctex(256, 256, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = g.strokeStyle = b; g.lineWidth = 3;
  if (k === 'stripe') { for (let q = -8; q < 16; q++) { g.beginPath(); g.moveTo(q*32, 0); g.lineTo(q*32 + 14, 0); g.lineTo(q*32 + 14 + 256, 256); g.lineTo(q*32 + 256, 256); g.fill(); } return; }
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) { g.save(); g.translate(x*51 + (y % 2)*26 + 12, y*51 + 26); g.rotate(x + y); if (k === 'dots') { g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.fill(); } else if (k === 'star') { g.beginPath(); for (let s = 0; s < 10; s++) { const r = s % 2 ? 5 : 12, A = s*PI/5; g.lineTo(Math.cos(A)*r, Math.sin(A)*r); } g.fill(); } else for (let s = 0; s < 3; s++) { g.rotate(PI/3); g.beginPath(); g.moveTo(0, -13); g.lineTo(0, 13); g.stroke(); } g.restore(); } }), { roughness:.42, envMapIntensity:.8 }); });
function makeGift(i, w = .5, h = .4, d = .5) {
  const g = new T.Group(), rb = mt(RIB[i % 8], { roughness:.3, metalness:.25 }), k = Math.min(w, d); rbox(w, h, d, wrapMat(i % 8), 0, h/2, 0, g, .03);
  box(w*.16, h + .012, d + .012, rb, 0, h/2, 0, g); box(w + .012, h + .012, d*.16, rb, 0, h/2, 0, g); rbox(w + .03, h*.2, d + .03, wrapMat(i % 8), 0, h*.92, 0, g, .02);
  for (let q = 0; q < 6; q++) { const t = mesh(memo('loop', () => new T.TorusGeometry(.5, .16, 6, 14)), rb, Math.cos(q*PI/3)*k*.14, h*1.02 + k*.1, Math.sin(q*PI/3)*k*.14, g); t.scale.set(k*.24, k*.17, k*.32); t.rotation.set(0, -q*PI/3, .5, 'YXZ'); }
  ell(k*.07, k*.06, k*.07, rb, 0, h*1.02 + k*.14, 0, g, 8); return bake(g);
}

/* ---------- łańcuchy (festony) ---------- */
const SPN = 26, _ma = new T.Matrix4(), _va = new T.Vector3(), _qa = new T.Quaternion(), _ea = new T.Euler(), _sa = new T.Vector3();
function garlandGeo() { return memo('garG', () => { const gs = []; for (let i = 0; i < 15; i++) { const c = new T.ConeGeometry(.02, .17, 3); c.translate(0, .085, 0); c.rotateX(rr(.7, 1.5)); c.rotateY(i*2.4); c.translate(0, 0, 0); gs.push(c.toNonIndexed()); } return mergeGeos(gs); }); }
function garlandSet(spans) {                               // spans: [{ a:[x,y,z], b:[…], sag }] → set(i, punkt zaczepu | null, opadnięcie 0..1)
  const g = new T.Group(), n = spans.length, im = new T.InstancedMesh(garlandGeo(), mt(0x2c7a3e, { roughness:.85 }), n*SPN), bl = new T.InstancedMesh(new T.SphereGeometry(1, 14, 10), new T.MeshStandardMaterial({ metalness:.8, roughness:.18, envMapIntensity:1.5 }), n*4), lt = new T.InstancedMesh(new T.SphereGeometry(1, 7, 5), new T.MeshBasicMaterial({ toneMapped:false }), n*13), bows = [], pal = [0xd3202c, 0xe8a52a, 0xf3e6d0, 0x2b63b8].map(lin), rb = mt(0xc8202c, { roughness:.4 });
  im.castShadow = true; [im, bl, lt].forEach(m => { m.frustumCulled = false; g.add(m); });
  spans.forEach((s, i) => { const b = new T.Group(); [-1, 1].forEach(q => { const t = mesh(memo('loop', () => new T.TorusGeometry(.5, .16, 6, 14)), rb, q*.13, .02, 0, b); t.scale.set(.26, .17, .2); t.rotation.z = q*.35; const l = box(.07, .3, .02, rb, q*.07, -.17, 0, b); l.rotation.z = q*.25; }); ell(.05, .05, .05, rb, 0, 0, .02, b, 8); const B = bake(b); g.add(B); bows.push(B); for (let k = 0; k < 4; k++) bl.setColorAt(i*4 + k, pal[(i + k) % 4]); });
  const P = (s, t, h, f, out) => { let x = lerp(s.a[0], s.b[0], t), y = lerp(s.a[1], s.b[1], t) - s.sag*4*t*(1 - t), z = lerp(s.a[2], s.b[2], t);
    if (h) { const k = t < .5 ? t*2 : (1 - t)*2, w = k*k*(3 - 2*k)*.5 + k*.5; x = lerp(lerp(s.a[0], s.b[0], t < .5 ? 0 : 1), h.x, w); y = lerp(s.a[1], h.y, w); z = lerp(lerp(s.a[2], s.b[2], t < .5 ? 0 : 1), h.z, w); }
    if (f) { const q = s.drop || { x:0, z:0 }; x = lerp(x, x*.86 + (s.a[0] + s.b[0])*.07 + Math.sin(t*17)*.14 + q.x*.35, f); z = lerp(z, z*.86 + (s.a[2] + s.b[2])*.07 + Math.cos(t*13)*.18 + q.z*.35, f); y = lerp(y, .07, f*f); } return out.set(x, y, z); };
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Color();
  return { g, set(i, h, f = 0) { const s = spans[i];
      for (let k = 0; k < SPN; k++) { P(s, k/(SPN - 1), h, f, a); P(s, (k + .5)/(SPN - 1), h, f, b); _ea.set(0, k*1.3, 0); _qa.setFromEuler(_ea); _ma.compose(a, _qa, _sa.set(1, f ? .55 : 1, 1)); im.setMatrixAt(i*SPN + k, _ma); }
      for (let k = 0; k < 4; k++) { P(s, (k + .5)/4, h, f, a); a.y -= f ? 0 : .13; a.y = Math.max(a.y, .075); _ma.makeScale(.072, .072, .072).setPosition(a); bl.setMatrixAt(i*4 + k, _ma); }
      for (let k = 0; k < 13; k++) { P(s, (k + .3)/13, h, f, a); _ma.makeScale(.03, .036, .03).setPosition(a.x, a.y - .06*(1 - f), a.z + .05); lt.setMatrixAt(i*13 + k, _ma); }
      P(s, .5, h, f, a); bows[i].position.set(a.x, a.y + .04, a.z); bows[i].rotation.set(f*1.4, Math.atan2(s.b[0] - s.a[0], s.b[2] - s.a[2]) + PI/2, 0);
      [im, bl, lt].forEach(m => { m.instanceMatrix.needsUpdate = true; }); },
    upd(t, off) { for (let i = 0; i < n; i++) for (let k = 0; k < 13; k++) { c.copy(WARM[0]).multiplyScalar(off(i) ? .05 : 3.6*(.7 + .3*Math.sin(t*2 + k + i))); lt.setColorAt(i*13 + k, c); } lt.instanceColor.needsUpdate = true; } };
}

/* ---------- meble i dekoracje: rysują do grupy p ---------- */
const FUR = {
  sofa(p, w, m) { rbox(w, .34, .95, m, 0, .36, 0, p, .14); rbox(w, .75, .3, m, 0, .75, -.38, p, .16); [-1, 1].forEach(q => { rbox(.28, .62, .98, m, q*(w/2 - .1), .5, 0, p, .16); [-.36, .36].forEach(z => cylY(.04, .2, woodM(), q*(w/2 - .18), .1, z, p)); });
    const n = Math.max(1, Math.round(w/1)); for (let i = 0; i < n; i++) rbox((w - .5)/n - .02, .2, .74, m, -w/2 + .25 + (w - .5)*(i + .5)/n, .6, .07, p, .1); },
  pillow(p, m, x, y, z, r) { const q = rbox(.42, .42, .16, m, x, y, z, p, .15); q.rotation.set(-.35, r || 0, .15); },
  table(p, w, d, h, m = woodM()) { rbox(w, .07, d, m, 0, h - .035, 0, p, .03); [-1, 1].forEach(a => [-1, 1].forEach(b => cone(.03, .05, h - .07, m, a*(w/2 - .12), (h - .07)/2, b*(d/2 - .12), p, 10))); },
  cloth(p, w, d, h, map) { rbox(w + .08, .03, d + .08, map, 0, h + .012, 0, p, .012); [-1, 1].forEach(q => { box(w + .09, .3, .02, map, 0, h - .14, q*(d/2 + .04), p); box(.02, .3, d + .09, map, q*(w/2 + .04), h - .14, 0, p); }); },
  shelf(p, w, h, d, n, m = woodM()) { box(w, h, .05, m, 0, h/2, -d/2 + .025, p); [-1, 1].forEach(q => box(.06, h, d, m, q*(w/2 - .03), h/2, 0, p)); for (let i = 0; i <= n; i++) box(w, .05, d, m, 0, i ? i*h/n - .025 : .06, 0, p); rbox(w + .12, .1, d + .1, m, 0, h + .04, 0, p, .03); },
  books(p, w, y, z) { const c = [0x8c2f2a, 0x2c5a4a, 0x2f4a7a, 0xb88a3a, 0x5a3a6a, 0xd8c8a8]; for (let x = -w/2 + .05; x < w/2 - .06;) { const t = rr(.035, .075), h = rr(.24, .36); if (rnd() < .9) box(t - .004, h, .2, mt(c[rnd()*6 | 0]), x + t/2, y + h/2, z, p); x += t; } },
  lamp(p) { cone(.17, .13, .05, mt(0xb98a3a, { metalness:.8, roughness:.3 }), 0, .025, 0, p, 18); cylY(.018, 1.35, mt(0xb98a3a, { metalness:.8, roughness:.3 }), 0, .7, 0, p); lathe([[.15, .32], [.29, 0]], mt(0xffdca0, { emissive:0xffa948, emissiveIntensity:1.1, side:T.DoubleSide }), 0, 1.32, 0, p); },
  fireplace(p) { const br = memo('fpB', () => texMat(TX.brick('#8f4636'), { roughness:.9 })), st = mt(0xd8ccba), dk = mt(0x120b08);
    box(.55, 1.35, .7, br, -.92, .675, 0, p); box(.55, 1.35, .7, br, .92, .675, 0, p); box(2.4, .34, .7, br, 0, 1.44, 0, p); box(1.5, 3, .5, br, 0, 3.1, -.1, p); box(1.3, 1.3, .06, dk, 0, .65, -.3, p); rbox(2.8, .12, .95, woodM('#5a3018'), 0, 1.67, .05, p, .03); rbox(2.6, .08, 1.15, st, 0, .04, .15, p, .03);
    [-.2, .16, 0].forEach((x, i) => { const l = cylX(.085, .85, woodM('#4a2c16'), x*.3, i === 2 ? .32 : .17, (i - .5)*.12, p); l.rotation.y = (i - 1)*.3; });
    [-.95, -.35, .35, .95].forEach((x, i) => { const c = mt([0xc8202c, 0x1f6b43, 0xc8202c, 0x2a5fb4][i], { roughness:.95 }), w = mt(0xf6f0e6, { roughness:1 }); cylY(.09, .34, c, x, 1.36, .5, p); ell(.1, .1, .17, c, x + .02, 1.18, .56, p); cylY(.112, .11, w, x, 1.54, .5, p); }); },
  window(p, w, h) { const f = mt(0xf4eee2); box(w, h, .03, memo('night', () => new T.MeshBasicMaterial({ map:ctex(256, 256, (g, W, H) => { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#0e1c44'); q.addColorStop(1, '#4a6db0'); g.fillStyle = q; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { g.globalAlpha = .3 + Math.random()*.7; g.beginPath(); g.arc(Math.random()*W, Math.random()*H, .7 + Math.random()*2.2, 0, TAU); g.fill(); } g.globalAlpha = 1; g.fillStyle = '#cfe0fa'; g.beginPath(); g.moveTo(0, H); g.lineTo(0, H*.8); g.quadraticCurveTo(W*.3, H*.68, W*.55, H*.8); g.quadraticCurveTo(W*.8, H*.88, W, H*.76); g.lineTo(W, H); g.fill(); g.fillStyle = '#fbe9b0'; g.beginPath(); g.arc(W*.72, H*.24, 17, 0, TAU); g.fill(); }) })), 0, 0, 0, p);
    box(w + .16, .1, .14, f, 0, h/2, .04, p); rbox(w + .34, .08, .3, f, 0, -h/2, .1, p, .03); [-1, 0, 1].forEach(q => box(q ? .1 : .045, h, .1, f, q*w/2, 0, .04, p)); box(w, .045, .09, f, 0, h*.12, .04, p); ell(w*.52, .07, .13, mt(0xffffff, { roughness:1 }), 0, -h/2 + .06, .09, p); },
  curtain(p, w, h, m) { [-1, 1].forEach(q => { const g = new T.PlaneGeometry(w*.38, h, 22, 6), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const v = .5 - P.getY(i)/h, tie = 1 - .5*Math.exp(-Math.pow((v - .62)*4, 2)); P.setX(i, q*w*.19 + (P.getX(i) - q*w*.19)*tie + 0); P.setZ(i, .07*Math.sin(P.getX(i)*34) + .1); } g.computeVertexNormals(); mesh(g, m, q*w*.62, 0, .06, p); }); const r = cylX(.03, w*1.75, mt(0xb98a3a, { metalness:.8, roughness:.3 }), 0, h/2 + .03, .12, p); },
  wreath(p, r) { const t = new T.Group(); for (let i = 0; i < 26; i++) { const a = i/26*TAU, m = mesh(garlandGeo(), mt(0x2c7a3e, { roughness:.85 }), Math.cos(a)*r, Math.sin(a)*r, 0, t); m.rotation.set(1.5, i, a); if (i % 4 === 0) ell(.055, .055, .055, mt(0xd3202c, { metalness:.7, roughness:.2 }), Math.cos(a)*r, Math.sin(a)*r, .1, t); } const rb = mt(0xc8202c, { roughness:.4 }); [-1, 1].forEach(q => { const l = mesh(memo('loop', () => new T.TorusGeometry(.5, .16, 6, 14)), rb, q*.12, -r, .1, t); l.scale.set(.25, .17, .2); }); p.add(t); return t; },
  cane(p, h, x, z) { const m = memo('cane', () => texMat(ctex(64, 256, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 256); g.fillStyle = '#d0202c'; for (let i = -1; i < 8; i++) { g.beginPath(); g.moveTo(0, i*32); g.lineTo(64, i*32 + 32); g.lineTo(64, i*32 + 48); g.lineTo(0, i*32 + 16); g.fill(); } }), { roughness:.25 })), c = []; for (let i = 0; i <= 8; i++) c.push(new T.Vector3(0, h*.8*i/8, 0)); for (let i = 1; i <= 8; i++) { const a = i/8*PI*1.05; c.push(new T.Vector3(h*.16*(1 - Math.cos(a)), h*.8 + h*.18*Math.sin(a), 0)); } const t = new T.TubeGeometry(new T.CatmullRomCurve3(c), 40, h*.045, 9); const u = t.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i), u.getX(i)*2); return mesh(t, m, x, 0, z, p); },
  snowman(p) { const w = mt(0xf4f8ff, { roughness:.95 }), k = mt(0x1a1a22); ell(.52, .48, .52, w, 0, .42, 0, p, 20); ell(.38, .36, .38, w, 0, 1.06, 0, p, 18); ell(.27, .26, .27, w, 0, 1.56, 0, p, 18); [-.09, .09].forEach(x => ell(.032, .032, .032, k, x, 1.62, .24, p, 8)); const n = cone(.04, .004, .26, mt(0xf07a1f), 0, 1.55, .37, p, 8); n.rotation.x = PI/2; for (let i = 0; i < 3; i++) ell(.035, .035, .035, k, 0, .92 + i*.14, .36 - i*.012, p, 8); for (let i = -2; i <= 2; i++) ell(.018, .018, .018, k, i*.05, 1.47 + i*i*.008, .245, p, 6); cylY(.27, .03, k, 0, 1.76, 0, p, 18); cylY(.18, .28, k, 0, 1.9, 0, p, 18); cylY(.185, .06, mt(0xc8202c), 0, 1.8, 0, p, 18);
    const s = mesh(new T.TorusGeometry(.24, .06, 8, 20), mt(0x2a7fc0), 0, 1.36, 0, p); s.rotation.x = PI/2; [-1, 1].forEach(q => taper([[q*.33, 1.15, 0], [q*.6, 1.35, .05], [q*.8, 1.4, .1]], .025, .012, mt(0x5a3a20), p, 6, 5)); },
  cupcake(p, c, x, y, z, s = 1) { cone(.055*s, .075*s, .08*s, mt(0xb8763a), x, y + .04*s, z, p, 12); ell(.08*s, .05*s, .08*s, mt(c, { roughness:.5 }), x, y + .1*s, z, p, 12); ell(.052*s, .045*s, .052*s, mt(c, { roughness:.5 }), x, y + .145*s, z, p, 10); ell(.02*s, .02*s, .02*s, mt(0xd3202c, { roughness:.2 }), x, y + .19*s, z, p, 8); },
};
