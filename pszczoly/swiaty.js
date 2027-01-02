'use strict';
// Dwa światy: UL (ciepły plaster, świecąca podłoga, snopy światła) i LAKA (trawa z bliska, wysokie kwiaty, słomiany ul, las w tle).
// Pora dnia na łące zmienia się co cykl (PORY). wejdz('ul' | 'laka' | 'plaster', …) — pokazuje świat i ustawia światło.
const MIOD = ['#ffb21e', '#ff8a14', '#ffc840'];
const SWIATLO_UL = { fog: 0x6a2c06, fn: 9, ff: 34, sd: [.35, 1, .75], sc: 0xffdca0, si: .7, hs: 0xffcc88, hg: 0xa04c12, hi: .5, bloom: .5, thresh: 1.0, tilt: .25, vig: .4, rays: .0 };
const PORY = [
  { fog: 0xd2ecd8, fn: 34, ff: 150, top: 0x2f86e6, hor: 0xd6f2ff, sd: [.35, .62, 1], sc: 0xfff0c4, si: .95, hs: 0xe4f4ff, hg: 0x9cb848, hi: .74, cov: .5, rays: .36, bloom: .42, thresh: 1.02, tilt: .45 },       // słoneczne przedpołudnie
  { fog: 0xffdca0, fn: 30, ff: 140, top: 0x5a8ede, hor: 0xffdc98, sd: [-.5, .36, 1], sc: 0xffc468, si: .95, hs: 0xffeccc, hg: 0xa8a040, hi: .66, cov: .46, cloud: 0xfff0d0, rays: .62, bloom: .45, thresh: 1.02, tilt: .45 },   // złote popołudnie
  { fog: 0xffd4dc, fn: 26, ff: 130, top: 0x7a9cf0, hor: 0xffc8cc, sd: [.6, .3, 1], sc: 0xffc0a8, si: .95, hs: 0xffe8f2, hg: 0x94a860, hi: .72, cov: .56, cloud: 0xffe6ee, rays: .58, bloom: .46, thresh: 1.02, tilt: .5 },     // różowy poranek
  { fog: 0x8a78b8, fn: 24, ff: 125, top: 0x2a2f7a, hor: 0xff9a78, sd: [.2, .2, 1], sc: 0xff9a68, si: .82, hs: 0xc4bcff, hg: 0x6a7a58, hi: .74, cov: .42, cloud: 0xffa8b0, stars: .9, rays: .5, bloom: .62, thresh: .95, tilt: .45, fire: 1 },       // zmierzch ze świetlikami
];

/* ---------- UL ---------- */
const UL = { g: new T.Group(), floor: null, fl: [], beams: [], drips: [], crowd: [] }; scene.add(UL.g);
(function buildUl() {
  const R = .62, rad = 9.5, rows = 15, cols = Math.floor(TAU*.62*rad/(COMB.S3*R)), n = rows*cols, W = COMB.cells(n, R), H = COMB.honey(n, R), d = new T.Object3D(), caps = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const i = r*cols + c, [x, y] = COMB.at(c, r, R), a = (x/rad) - PI*.62, rr1 = rad - .045*Math.pow(Math.max(0, r - rows + 5), 2) - (r < 6 ? .11*Math.pow(6 - r, 2) : 0); d.position.set(Math.sin(a)*rr1, 12.2 + y, -Math.cos(a)*rr1 - 1); d.rotation.set(0, -a, 0, 'YXZ'); d.rotation.x = r < 6 ? .055*Math.pow(6 - r, 1.4) : 0; d.scale.setScalar(1); d.updateMatrix(); W.setMatrixAt(i, d.matrix); H.setMatrixAt(i, d.matrix); W.setColorAt(i, pal(0xffffff).multiplyScalar(rr(.82, 1.06)));
    const q = vnoise(c*.33 + 3, r*.4 + 9); H.setFill(i, q > .34 ? 1 : q > .27 ? rr(.3, .8) : 0); H.setCol(i, MIOD[Math.floor(rnd()*3)]); H.setGlow(i, q*.42 + rr(.06, .24)); if (q > .68) { caps.push(d.matrix.clone()); H.setFill(i, 0); } }
  const C = new T.InstancedMesh(COMB.capGeo(R), COMB.waxMat, caps.length); caps.forEach((m, i) => { C.setMatrixAt(i, m); C.setColorAt(i, pal(0xffffff).multiplyScalar(rr(.84, 1))); }); W.castShadow = false; UL.g.add(W, H, C);
  // podłoga do tańca: poziome komórki pełne miodu, UL.fl[i] = { x, z, k } (k — rozbłysk)
  const fr = .56, cells = []; for (let r = -12; r <= 12; r++) for (let c = -10; c <= 10; c++) { const [x, y] = COMB.at(c, r, fr), z = y - .6; if (Math.hypot(x, z + 1) < 8.7) cells.push([x, z]); }
  const FW = COMB.cells(cells.length, fr), F = UL.floor = COMB.honey(cells.length, fr); cells.forEach(([x, z], i) => { d.position.set(x, 0, z); d.rotation.set(-PI/2, 0, 0); d.scale.setScalar(1); d.updateMatrix(); FW.setMatrixAt(i, d.matrix); FW.setColorAt(i, pal(0xffffff)); F.setMatrixAt(i, d.matrix); F.setCol(i, MIOD[i % 3]); F.setGlow(i, .1); UL.fl.push({ x, z, k: 0, b: .04 + .16*vnoise(x*.6 + 4, z*.6) }); }); FW.receiveShadow = true; UL.g.add(FW, F);
  // snopy światła z otworu w górze, miodowe sople, drobiny
  for (const [x, z, k, r] of [[-3.4, -3, .17, 1.5], [3.4, -3.4, .15, 1.4], [.2, -1.6, .1, 2.2]]) { const b = GLOW.beam(r*.35, r, 11, 0xffc060, k); b.position.set(x*.6, 10.6, z - .8); b.rotation.z = x*.045; UL.g.add(b); UL.beams.push(b); }
  const geo = new T.LatheGeometry([[0, -1], [.1, -.96], [.15, -.84], [.1, -.66], [.07, -.4], [.12, -.12], [.34, .06], [.6, .14]].map(p => new T.Vector2(...p)), 16); for (let i = 0; i < 15; i++) { const a = rr(-1.5, 1.5), r = rr(5.2, 7.6), m = new T.Mesh(geo, COMB.honeyMat(MIOD[i % 3], .45)); m.position.set(Math.sin(a)*r, 9.3 + rr(-.6, 1), -Math.cos(a)*r - .6); const s = rr(.8, 1.5); m.scale.set(s, rr(1.2, 3.1), s); m.userData.y = m.scale.y; UL.g.add(m); UL.drips.push(m); }
  UL.motes = GLOW.motes(LITE ? 90 : 320, { box: [18, 10, 14], color: 0xffc458, size: .13, k: 1.5 }); UL.motes.material.uniforms.c.value.set(0, 5, -2); UL.g.add(UL.motes);
  const gl = GLOW.sprite(0xff8a18, 13, .2); gl.position.set(0, 4.4, -8.6); UL.g.add(gl);
  // publiczność: pszczoły z boków
  for (const [x, z, s] of [[-5.4, -2.9, .8], [-4.1, -4.9, .72], [-1.7, -6, .66], [1.5, -6.2, .66], [4, -5, .72], [5.5, -3, .8]]) { const b = INSECTS.bee({ fur: LITE ? 2 : 7, hat: rnd() < .35 ? 1 + Math.floor(rnd()*5) : 0 }); b.g.position.set(x, .78*s, z); b.g.scale.setScalar(s); b.g.rotation.y = Math.atan2(-x*.6, 4 - z); UL.g.add(b.g); UL.crowd.push(b); }
})();
function floorWave(x, z, r, k) { for (const f of UL.fl) { const d = Math.hypot(f.x - x, f.z - z); if (d < r) f.k = Math.max(f.k, k*(1 - d/r*.7)); } }
function ulUpdate(dt) {
  const t = G.t; UL.fl.forEach((f, i) => { f.k = Math.max(0, f.k - dt*1.1); UL.floor.setGlow(i, f.b + f.k*1.25 + .05*Math.sin(t*1.6 + f.x*.9 + f.z*.7)); }); UL.floor.flush();
  for (const m of UL.drips) m.scale.y = m.userData.y*(1 + .06*Math.sin(t*.9 + m.position.x*3)); UL.crowd.forEach((b, i) => { const c = UL.cheer || 0; INSECTS.anim(b, t, dt, { fly: c, y: Math.abs(Math.sin(t*3.9 + i))*(.06 + c*.7), look: Math.sin(t*.8 + i)*.2, wag: Math.sin(t*3.9 + i)*.2 }); b.g.rotation.z = Math.sin(t*3.9 + i*.5)*.07; });
}

/* ---------- ŁĄKA ---------- */
const LAKA = { g: new T.Group(), flowers: [], obst: [], flies: [], R: 62 }; scene.add(LAKA.g);
const hgt = (x, z) => { const d = Math.hypot(x, z), k = clamp((d - 7)/16, 0, 1); return ((vnoise(x*.045 + 20, z*.045 + 7) - .45)*5.2 + (vnoise(x*.15, z*.15) - .5)*.9)*k + Math.max(0, d - 74)*.11; };
const LOT_H = 3.55;                                // wysokość lotu nad ziemią (główki wysokich kwiatów)
const free = (x, z, r) => LAKA.obst.every(o => Math.hypot(o.x - x, o.z - z) > o.r + r) && LAKA.flowers.every(f => Math.hypot(f.x - x, f.z - z) > 2.2 + r);
(function buildLaka() {
  const geo = new T.PlaneGeometry(260, 260, 150, 150); geo.rotateX(-PI/2); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, hgt(p.getX(i), p.getZ(i))); geo.computeVertexNormals(); vcGrad(geo, 0x4c9028, 0x9ccc44, (x, y, z) => vnoise(x*.09, z*.09)*.8 + vnoise(x*.4, z*.4)*.3);
  const gr = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true })); gr.receiveShadow = true; LAKA.g.add(gr);
  LAKA.skep = COMB.skep(); LAKA.skep.scale.setScalar(1.15); LAKA.skep.position.set(0, 1.75, 0); LAKA.g.add(LAKA.skep); LAKA.obst.push({ x: 0, z: 0, r: 4.1, top: 8.5 }); LAKA.glow = GLOW.sprite(0xffa22a, 5, .6); LAKA.glow.position.set(0, 3.45, 3.9); LAKA.g.add(LAKA.glow);
  const spot = (r0, r1, r) => { for (let k = 0; k < 90; k++) { const a = rnd()*TAU, q = Math.sqrt(rr(r0*r0, r1*r1)), x = Math.sin(a)*q, z = Math.cos(a)*q; if (Math.hypot(x, z - 9) > 5 && free(x, z, r)) return [x, z]; } return null; };
  for (let i = 0; i < 13; i++) { const s = spot(13, 58, 4); if (!s) continue; const r = rr(1.1, 1.9), h = rr(2.6, 4.4), m = FLOWERS.mushroom(r, h, [0xe8352a, 0xf07a24, 0xc8452a][i % 3]); m.position.set(s[0], hgt(...s), s[1]); m.rotation.y = rnd()*6; LAKA.g.add(m); LAKA.obst.push({ x: s[0], z: s[1], r: r + .15, top: 99 }); }
  for (let i = 0; i < 9; i++) { const s = spot(14, 58, 4.5); if (!s) continue; const r = rr(1.9, 3.2), m = FLOWERS.rock(r), y = hgt(...s); m.position.set(s[0], y + r*.25, s[1]); m.rotation.y = rnd()*6; LAKA.g.add(m); LAKA.obst.push({ x: s[0], z: s[1], r: r*1.24, top: y + r*.98 }); }
  // wysokie kwiaty: 5 kolorów w kępach, główki na wysokości lotu
  KOLEJ.forEach((c, ci) => { for (let i = 0; i < 9; i++) { const s = spot(13 + (i % 3)*9, 26 + (i % 3)*14, 3); if (!s) continue; const y = hgt(...s), h = LOT_H - .75 + rr(-.15, .15), f = FLOWERS.tall(KOL[c].kind, KOL[c].hex, h); f.g.position.set(s[0], y, s[1]); f.head.rotation.set(rr(.1, .3), rnd()*6, 0, 'YXZ'); LAKA.g.add(f.g); LAKA.flowers.push({ x: s[0], z: s[1], y: y + h, c, f, ph: rnd()*6, shake: 0, lit: 0 }); } });
  // dywan: trawa i drobne kwiatki (jedna siatka na gatunek)
  const d = new T.Object3D(), carpet = (geo, n, s0, s1, tint, near) => { const m = new T.InstancedMesh(geo, FLOWERS.wind(), n); let i = 0; while (i < n) { const a = rnd()*TAU, q = Math.sqrt(rnd())*(near || 82), x = Math.sin(a)*q, z = Math.cos(a)*q; if (q < 4.4) continue; if (tint === 2 && vnoise(x*.13 + n, z*.13) < .5) { if (rnd() < .8) continue; } d.position.set(x, hgt(x, z) - .03, z); d.rotation.set(0, rnd()*6.3, 0); const s = rr(s0, s1); d.scale.set(s, s*rr(.85, 1.2), s); d.updateMatrix(); m.setMatrixAt(i, d.matrix); if (tint === 1) { const k = vnoise(x*.08, z*.08); m.setColorAt(i, pal().setRGB(.78 + k*.5, .84 + k*.26, .7 + k*.2)); } else m.setColorAt(i, pal(0xffffff)); i++; } m.frustumCulled = false; m.receiveShadow = true; LAKA.g.add(m); };
  const k = LITE ? .22 : 1; for (let i = 0; i < 3; i++) carpet(FLOWERS.grass(LITE ? 5 : 8), Math.floor(6200*k), 1.1, 1.9, 1);
  for (const [kd, c, n] of [['daisy', 0xffffff, 700], ['poppy', 0xff5040, 260], ['corn', 0x6a8cff, 420], ['cosmos', 0xff9ad0, 380], ['sun', 0xffe04a, 480], ['cosmos', 0xc89aff, 300]]) carpet(FLOWERS.small(kd, c), Math.floor(n*k), .9, 1.75, 2);
  // las i wzgórza w tle, motyle, drobiny, świetliki
  const tr = new T.Group(); for (let i = 0; i < 5; i++) { const a = i*1.3; vcPart(vcGrad(new T.IcosahedronGeometry(rr(4, 5.6), 3), 0x469a38, 0xa8dc5c, (x, y) => y/9 + .5), 0, Math.cos(a)*3.4, 13 + rr(-2, 3) + (i === 0 ? 4 : 0), Math.sin(a)*3.4, tr); } const cy = new T.CylinderGeometry(1, 1.8, 12, 10); vcPart(cy, 0x7a5634, 0, 5, 0, tr);
  const tm = new T.InstancedMesh(vcGeo(tr), new T.MeshLambertMaterial({ vertexColors: true }), 64); for (let i = 0; i < 64; i++) { const a = i/64*TAU + rr(-.04, .04), q = rr(92, 122); d.position.set(Math.sin(a)*q, hgt(Math.sin(a)*q, Math.cos(a)*q) - 1, Math.cos(a)*q); d.rotation.set(0, rnd()*6, 0); d.scale.setScalar(rr(.8, 1.55)); d.updateMatrix(); tm.setMatrixAt(i, d.matrix); tm.setColorAt(i, pal().setHSL(.25 + rnd()*.06, .3, .8 + rnd()*.15)); } tm.frustumCulled = false; LAKA.g.add(tm);
  [0xff8a2a, 0x58b0ff, 0xffe04a, 0xff7ac0, 0xffffff, 0xa88aff, 0xff8a2a, 0x58b0ff].forEach((c, i) => { const b = INSECTS.butterfly(c); b.scale.setScalar(rr(.9, 1.3)); b.userData.o = [rr(-30, 30), rr(6, 8), rr(-30, 30), rr(5, 12), rr(.2, .4), rnd()*6]; LAKA.g.add(b); LAKA.flies.push(b); });
  LAKA.motes = GLOW.motes(LITE ? 120 : 620, { box: [46, 13, 46], color: 0xffeeb0, size: .1, k: .95 }); LAKA.g.add(LAKA.motes); LAKA.fire = GLOW.motes(LITE ? 60 : 260, { box: [44, 9, 44], color: 0xd8ff5a, size: .34, k: 1.6, speed: .55 }); LAKA.g.add(LAKA.fire);
})();
function lakaUpdate(dt) {
  const t = G.t; for (const f of LAKA.flowers) { f.shake = Math.max(0, f.shake - dt*1.4); const h = f.f.head; h.position.x = Math.sin(t*1.3 + f.ph)*.09; h.rotation.z = Math.sin(t*1.3 + f.ph)*.06 + Math.sin(t*26)*f.shake*.2; h.scale.setScalar(1 + f.lit*.12*Math.sin(t*4 + f.ph)*.5 + f.lit*.1); }
  for (const b of LAKA.flies) { const [x, y, z, r, s, p] = b.userData.o, a = t*s + p; b.position.set(x + Math.sin(a)*r, 0, z + Math.cos(a*1.3)*r); b.position.y = hgt(b.position.x, b.position.z) + y + Math.sin(t*2 + p)*.6; b.rotation.y = Math.atan2(Math.cos(a), -Math.sin(a*1.3)*1.3); const w = Math.sin(t*11 + p)*.9 + .25; b.userData.w[0].rotation.z = w; b.userData.w[1].rotation.z = -w; }
  const c = LAKA.follow || ME.g.position; LAKA.motes.material.uniforms.c.value.copy(c); LAKA.fire.material.uniforms.c.value.copy(c); sunFollow(c); LAKA.glow.material.opacity = .5 + .12*Math.sin(t*2.2);
}
function wejdz(w) {
  world = w; UL.g.visible = w === 'ul'; LAKA.g.visible = w === 'laka' || w === 'kwiat'; if (typeof PANEL !== 'undefined') PANEL.g.visible = w === 'plaster'; if (typeof WIELKI !== 'undefined') WIELKI.g.visible = w === 'kwiat'; G.raySrc = null; LAKA.follow = null; UL.cheer = 0;
  if (w === 'ul' || w === 'plaster') { setLight(SWIATLO_UL); sunFollow(V3(0, 0, -1.5), 30); } else { const P = PORY[G.cyc % PORY.length]; setLight(P); LAKA.fire.visible = !!P.fire; FLOWERS.U.pos.value.set(0, -99, 0); }
}
function worldUpdate(dt) { GLOW.tick(G.t); COMB.U.t.value = G.t; FLOWERS.U.t.value = G.t; sky.position.copy(camera.position); const v = renderer.domElement.height*.5; for (const m of [UL.motes, LAKA.motes, LAKA.fire]) m.material.uniforms.res.value = v; if (world === 'ul') ulUpdate(dt); else if (world !== 'plaster') lakaUpdate(dt); }
