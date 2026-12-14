'use strict';
// Mikro-Doktor: Brzuszek — modele: łódź podwodna z Mikro-Doktorem, bakterie (złe i dobre), szefowie (Helikobakter, tasiemiec, korek z kupy,
// wielka kupa w pościgu, mini-szefowie: królowa gronkowców, pancernik, wirus-jeżozwierz, mama owsik, bąbel), bakterie ze sztuczkami (pancernik z tarczą,
// skoczek, złodziejka witaminek), jedzenie, witaminki, kapsułki z power-upami, bańki gazu, krople i kałuże kwasu, nitki śluzu, strumień żółci (kropelki).
// Każdy stwór: mk*() → { g: Group, anim(t, dt, o) } — anim porusza wiciami, oczami, falowaniem; oczy patrzą na łódź (lookEyes).
// wymaga: lib/3d/three.js, mesh / ell / cone / tex (lib/3d/shapes.js), rnd / rr (lib/common/random.js)

const gloss = (c, o) => new T.MeshPhysicalMaterial(Object.assign({ color: c, roughness: .32, metalness: 0, clearcoat: 1, clearcoatRoughness: .15 }, o));
const MAT = {
  white: gloss(0xffffff, { roughness: .25 }), pupil: gloss(0x15121a, { roughness: .1 }), mint: gloss(0x4fd8c4), mintD: gloss(0x1f9f8e), red: gloss(0xff3b3b),
  glass: new T.MeshPhysicalMaterial({ color: 0xbff4ff, roughness: .02, metalness: 0, transparent: true, opacity: .28, clearcoat: 1, depthWrite: false }),
  skin: gloss(0xffc9a0, { roughness: .5, clearcoat: .3 }), steel: new T.MeshStandardMaterial({ color: 0xc8d2da, roughness: .25, metalness: .8 }),
  lamp: new T.MeshBasicMaterial({ color: new T.Color(3, 2.8, 2.2) }), shine: new T.MeshBasicMaterial({ color: new T.Color(1.3, 1.3, 1.25) }), brow: gloss(0x2a1020), mouth: gloss(0x3a0618, { roughness: .6 }), tooth: gloss(0xf4f0e8, { clearcoat: .3, roughness: .5 }),
  cheek: new T.MeshBasicMaterial({ color: 0xff8fb0, transparent: true, opacity: .6 }), halo: new T.MeshBasicMaterial({ color: new T.Color(2.4, 2.1, .6) }),
};
const SPH = new T.SphereGeometry(1, 20, 14), SPH_LO = new T.SphereGeometry(1, 12, 9);
const sph = (r, mat, x, y, z, p, lo) => { const m = mesh(lo ? SPH_LO : SPH, mat, x, y, z, p); m.scale.setScalar(r); return m; };

// oczy: dwa białka z źrenicami; angry — brwi w „V”; zwraca { eyes:[{w, p}], brows }
function addEyes(p, x, y, z, r, gap, angry, o = {}) {
  const E = [];
  for (const sx of [-1, 1]) { const w = sph(r, MAT.white, x + sx*gap, y, z, p); w.scale.z *= .8; const pu = sph(r*.52, MAT.pupil, 0, 0, .62, w); pu.scale.z = .5;
    const sh = sph(.22, MAT.shine, .28, .3, .62, pu, true); E.push({ w, p: pu });
    if (angry !== undefined) { const b = mesh(new T.BoxGeometry(r*1.5, r*.32, r*.4), MAT.brow, x + sx*gap, y + r*1.05, z + r*.35, p); b.rotation.z = (angry ? -.45 : .3)*sx; } }
  return E;
}
function lookEyes(E, target, root) {          // źrenice w stronę celu (świat) — przesunięcie po białku
  if (!E) return; const v = new T.Vector3();
  for (const e of E) { v.copy(target); e.w.worldToLocal(v); v.normalize(); e.p.position.set(v.x*.38, v.y*.38, .62); }
}
function addMouth(p, x, y, z, w, grin, teeth) {
  const m = mesh(new T.TorusGeometry(w, w*.22, 8, 16, PI), MAT.mouth, x, y, z, p); m.rotation.z = grin ? PI : 0; m.scale.set(1, grin ? .8 : .5, .6);
  if (teeth) for (let i = -1; i <= 1; i += 2) { const t = cone(w*.22, 0, w*.4, MAT.tooth, x + i*w*.45, y - (grin ? w*.25 : -w*.1), z + .05, p, 6); t.rotation.z = grin ? PI : 0; }
  return m;
}
// wić: krzywa sinusoidy jako rurka; obracana w anim
function flagellum(len, r, amp, mat) {
  const pts = []; for (let i = 0; i <= 12; i++) { const t = i/12; pts.push(new T.Vector3(Math.sin(t*TAU*1.5)*amp*t, Math.cos(t*TAU*1.5)*amp*t*.6, t*len)); }
  return new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, r, 5), mat);
}
function capsuleGeo(r, len, seg) { const g = new T.CylinderGeometry(r, r, len, seg || 18, 1, true), a = new T.SphereGeometry(r, seg || 18, 8, 0, TAU, 0, PI/2), b = new T.SphereGeometry(r, seg || 18, 8, 0, TAU, PI/2, PI/2);
  a.translate(0, len/2, 0); b.translate(0, -len/2, 0); const m = mergeGeos([g.toNonIndexed(), a.toNonIndexed(), b.toNonIndexed()]); m.rotateX(PI/2); return m; }

// ---------- łódź podwodna Mikro-Doktora (dziób w stronę -z) ----------
function mkSub() {
  const g = new T.Group(), hullM = gloss(0xf6fbff, { roughness: .2 });
  const prof = []; for (let i = 0; i <= 20; i++) { const t = i/20, z = -1.3 + t*2.7, r = Math.sin(Math.pow(t, .8)*PI)*.72*(t > .5 ? 1 - (t - .5)*.55 : 1); prof.push(new T.Vector2(Math.max(.02, r), z)); }
  const hull = new T.Mesh(new T.LatheGeometry(prof, 32), hullM); hull.rotation.x = -PI/2; hull.rotation.z = 0; g.add(hull); hull.rotateX(PI); hull.castShadow = true;
  const stripe = mesh(new T.TorusGeometry(.66, .07, 8, 32), MAT.mint, 0, 0, .25, g); stripe.scale.set(1, 1, 1);
  const stripe2 = mesh(new T.TorusGeometry(.6, .05, 8, 32), MAT.mint, 0, 0, .65, g);
  // kabina: szklana kopuła z przodu, w środku Mikro-Doktor
  const dome = sph(.55, MAT.glass, 0, .22, -.72, g); dome.scale.set(1, .85, 1.05); dome.renderOrder = 3;
  const ring = mesh(new T.TorusGeometry(.53, .06, 8, 28), MAT.steel, 0, .2, -.55, g); ring.rotation.x = .25;
  const doc = new T.Group(); doc.position.set(0, .12, -.68); g.add(doc);
  sph(.3, MAT.skin, 0, 0, 0, doc); const cap = sph(.31, MAT.white, 0, .1, .02, doc); cap.scale.set(1, .55, 1);
  const crossH = mesh(new T.BoxGeometry(.14, .045, .02), MAT.red, 0, .22, -.24, doc), crossV = mesh(new T.BoxGeometry(.045, .14, .02), MAT.red, 0, .22, -.245, doc); crossH.rotation.x = crossV.rotation.x = -.5;
  const mirror = mesh(new T.CylinderGeometry(.1, .1, .02, 16), MAT.steel, 0, .2, -.27, doc); mirror.rotation.x = PI/2 - .4;
  const E = []; for (const sx of [-1, 1]) { const w = sph(.075, MAT.white, sx*.1, .0, -.26, doc); sph(.04, MAT.pupil, 0, 0, -.8, w); E.push(w); }
  const smile = mesh(new T.TorusGeometry(.08, .018, 6, 12, PI), MAT.mouth, 0, -.1, -.27, doc); smile.rotation.z = PI;
  // czerwone krzyże na burtach
  for (const sx of [-1, 1]) { const c = new T.Group(); c.position.set(sx*.69, .05, .2); c.rotation.y = sx*PI/2; g.add(c);
    mesh(new T.BoxGeometry(.36, .11, .03), MAT.red, 0, 0, 0, c); mesh(new T.BoxGeometry(.11, .36, .03), MAT.red, 0, 0, 0, c); }
  // płetwy i śruba
  const finM = MAT.mint; for (let k = 0; k < 4; k++) { const f = new T.Group(); f.rotation.z = k*PI/2 + PI/4; f.position.z = 1.1; g.add(f); const b = mesh(new T.BoxGeometry(.06, .55, .45), finM, 0, .42, 0, f); b.rotation.x = .3; }
  for (const sx of [-1, 1]) { const f = mesh(new T.BoxGeometry(.5, .05, .32), finM, sx*.72, -.12, .1, g); f.rotation.z = sx*-.15; }
  const shroud = mesh(new T.TorusGeometry(.34, .05, 8, 24), MAT.mintD, 0, 0, 1.45, g);
  const prop = new T.Group(); prop.position.z = 1.45; g.add(prop); sph(.09, MAT.steel, 0, 0, 0, prop);
  for (let k = 0; k < 3; k++) { const b = mesh(new T.BoxGeometry(.08, .3, .02), MAT.steel, 0, .16, 0, new T.Group()); b.rotation.y = .5; const h = b.parent; h.rotation.z = k*TAU/3; prop.add(h); }
  // reflektory i działko
  const lamps = []; for (const sx of [-1, 1]) { const l = sph(.1, MAT.lamp, sx*.36, -.28, -1.02, g); l.scale.z = .5; lamps.push(l); }
  const gun = mesh(new T.CylinderGeometry(.08, .1, .55, 10), MAT.steel, 0, -.5, -.85, g); gun.rotation.x = PI/2; mesh(new T.BoxGeometry(.16, .14, .3), MAT.mintD, 0, -.42, -.6, g);
  const muzzle = sph(.12, new T.MeshBasicMaterial({ color: new T.Color(1, 4, 3), transparent: true, opacity: 0 }), 0, -.5, -1.15, g);
  g.traverse(o => { if (o.isMesh && o.material !== MAT.glass) o.castShadow = true; });
  return { g, prop, doc, muzzle, eyes: E, anim(t, dt, sp) { prop.rotation.z += dt*(4 + sp*2.2); doc.rotation.y = Math.sin(t*.7)*.25; muzzle.material.opacity = Math.max(0, muzzle.material.opacity - dt*8); } };
}

// ---------- bakterie ----------
// ciała bakterii: nieregularne (lumpGeo), matowiejsze, ciemniej w zagłębieniach (kolory wierzchołków)
const BUGBODY = (c, o) => gloss(c, Object.assign({ vertexColors: true, roughness: .5, clearcoat: .35, clearcoatRoughness: .4 }, o));
const BUGM = {
  rod: BUGBODY(0x63d84a), rodD: gloss(0x2f9a2a), staph: BUGBODY(0xffb432), strep: gloss(0xb062ff), strepB: BUGBODY(0xb062ff), spiral: gloss(0xff5a36), virus: gloss(0xff4fa4), spike: gloss(0x8ff0ff, { emissive: 0x2ab0c8 }),
  slime: gloss(0x9cff3a, { transparent: true, opacity: .82, emissive: 0x1a4a00 }), worm: gloss(0xf6f0dc), good1: BUGBODY(0x58c8ff), good2: BUGBODY(0xff8fd0), flag: gloss(0xb6ffa0),
  poop: gloss(0x7a4a22, { roughness: .45 }), poopD: gloss(0x5a3216, { roughness: .5 }), tape: gloss(0xe6d2a8, { roughness: .5, clearcoat: .4 }), tapeD: gloss(0xc8aa70, { roughness: .5, clearcoat: .4 }),
};
// rzęski: ciemniejsze i matowe w kolorze ciała
const FUZZM = { staph: gloss(0xc07a1c, { roughness: .7, clearcoat: 0 }), strep: gloss(0x7a3cc0, { roughness: .7, clearcoat: 0 }), dodger: gloss(0x1a9a90, { roughness: .7, clearcoat: 0 }), thief: gloss(0x4a4860, { roughness: .7, clearcoat: 0 }) };
// nieregularna bryła: kapsułka (oś z, len = długość części walcowej; 0 = kula) z wybrzuszeniami; kształt zależy tylko od seed (bez rnd() przy ładowaniu),
// amt — wielkość wybrzuszeń względem r; kolor wierzchołków: w zagłębieniach ciemniej
const _hs = (i, s) => { const x = Math.sin(i*12.9898 + s*78.233)*43758.5453; return x - Math.floor(x); };
// pole wybrzuszeń dla seed: (x, y, z) w promieniach → od -1 do 1 (suma kilku fal w losowych kierunkach)
function lumpField(seed, freq) { const D = [], W = [.5, .3, .2, .14];
  for (let k = 0; k < 4; k++) { const z = _hs(k, seed)*2 - 1, a = _hs(k + 9, seed)*TAU, q = Math.sqrt(1 - z*z); D.push([q*Math.cos(a), q*Math.sin(a), z, freq*(1 + k*.55), _hs(k + 19, seed)*TAU]); }
  return (x, y, z) => { let f = 0; for (let k = 0; k < 4; k++) f += Math.sin((x*D[k][0] + y*D[k][1] + z*D[k][2])*D[k][3] + D[k][4])*W[k]; return f/1.14; }; }
// rzęski (fimbrie) na nierównej kuli lumpGeo(1, 0, amt, seed, freq): n cienkich stożków równo po powierzchni, korzeń wpuszczony w ciało; jedna siatka
const _fzM = new T.Matrix4();
function fuzzGeo(n, len, amt, seed, freq) { const F = lumpField(seed, freq), parts = [], up = new T.Vector3(0, 1, 0), d = new T.Vector3(), q = new T.Quaternion();
  for (let i = 0; i < n; i++) { const z = 1 - 2*(i + .5)/n, w = Math.sqrt(1 - z*z), a = i*2.39996 + seed; d.set(w*Math.cos(a), w*Math.sin(a), z);
    const R = 1 + amt*F(d.x, d.y, d.z), L = len*(.55 + _hs(i, seed + 3)*.9), c = new T.ConeGeometry(.06, L, 4, 1); c.translate(0, R - .06 + L/2, 0); c.applyMatrix4(_fzM.makeRotationFromQuaternion(q.setFromUnitVectors(up, d))); parts.push(c.toNonIndexed()); }
  return mergeGeos(parts); }
function lumpGeo(r, len, amt, seed, freq = 2.4) {
  const pts = [], N = 10, M = len ? 6 : 0; for (let i = 0; i <= N; i++) { const a = -PI/2 + i/N*PI/2; pts.push(new T.Vector2(Math.max(1e-3, r*Math.cos(a)), -len/2 + r*Math.sin(a))); }
  for (let k = 1; k < M; k++) pts.push(new T.Vector2(r, -len/2 + k/M*len)); for (let i = 0; i <= N; i++) { const a = i/N*PI/2; pts.push(new T.Vector2(Math.max(1e-3, r*Math.cos(a)), len/2 + r*Math.sin(a))); }
  const g = new T.LatheGeometry(pts, 22); g.rotateX(PI/2); const F = lumpField(seed, freq);
  const P = g.attributes.position, col = new Float32Array(P.count*3), v = new T.Vector3(), d = new T.Vector3();
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); d.set(v.x, v.y, v.z - clamp(v.z, -len/2, len/2)); if (d.lengthSq() < 1e-8) d.set(0, 0, Math.sign(v.z) || 1); d.normalize();
    const f = F(v.x/r, v.y/r, v.z/r);
    const sp = Math.sin(v.x/r*9.1 + seed)*Math.sin(v.y/r*8.3 + seed*2)*Math.sin(v.z/r*7.7 + seed*3);       // cętki (ziarnistość komórki)
    v.addScaledVector(d, f*amt*r); P.setXYZ(i, v.x, v.y, v.z); const c = .66 + .3*(f*.5 + .5) - Math.max(0, sp)*.18; col[i*3] = col[i*3 + 1] = col[i*3 + 2] = c; }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
const LUMP_S = [1, 2, 3, 4].map(k => lumpGeo(1, 0, .3, k, 1.4)), FUZZ_S = [1, 2, 3, 4].map(k => fuzzGeo(44, .4, .3, k, 1.4)), STREP_G = lumpGeo(1, .5, .2, 7, 1.5), STREP_FZ = fuzzGeo(36, .45, .2, 7, 1.5), ROD_G = lumpGeo(.55, 1.2, .16, 11, 1.6), GOOD_G = lumpGeo(.6, .9, .08, 13), ARM_G = lumpGeo(.62, .9, .1, 17, 1.6);
// pałeczka: zielona, lekko powyginana pałeczka z kropkami, wici z tyłu wirują
function mkRod() {
  const g = new T.Group(), body = new T.Mesh(ROD_G, BUGM.rod); g.add(body); body.castShadow = true;
  for (let i = 0; i < 7; i++) { const a = rnd()*TAU, z = rr(-.5, .8); const d = sph(rr(.1, .18), BUGM.rodD, Math.cos(a)*.48, Math.sin(a)*.48, z, g, true); d.scale.z = .4; d.lookAt(0, 0, z); }
  const E = addEyes(g, 0, .2, -.95, .2, .2, true); addMouth(g, 0, -.15, -1.05, .16, false, true);
  const fl = new T.Group(); fl.position.z = 1.05; g.add(fl); for (let k = 0; k < 4; k++) { const f = flagellum(1.6, .05, .35, BUGM.flag); f.rotation.z = k*PI/2; fl.add(f); }
  return { g, E, r: .8, anim(t, dt) { fl.rotation.z += dt*9; body.scale.set(1 + Math.sin(t*6)*.04, 1 - Math.sin(t*6)*.04, 1); } };
}
// gronkowiec: kiść nierównych kulek różnej wielkości (mini: jedna)
function mkStaph(mini) {
  const g = new T.Group(), balls = [];
  const P = mini ? [[0, 0, 0]] : [[0, 0, 0], [.7, .25, .2], [-.65, .3, .15], [.15, .75, .25], [.3, -.6, .25], [-.4, -.55, .3], [0, .1, .65]];
  P.forEach((p, i) => { const k = (i + (rnd()*4 | 0)) % 4, b = mesh(LUMP_S[k], BUGM.staph, p[0], p[1], p[2], g); b.add(new T.Mesh(FUZZ_S[k], FUZZM.staph)); b.userData.k = (mini ? .55 : .5)*(i ? rr(.78, 1.1) : 1); b.userData.q = [rr(.85, 1.15), rr(.8, 1.1), rr(.85, 1.2)]; b.scale.set(...b.userData.q.map(q => q*b.userData.k)); b.rotation.set(rnd()*TAU, rnd()*TAU, 0); balls.push(b); });
  const E = addEyes(g, 0, .12, -(mini ? .5 : .45), mini ? .17 : .2, mini ? .17 : .2, true); addMouth(g, 0, -.2, -(mini ? .52 : .48), .14, false, true);
  return { g, E, r: mini ? .6 : 1.05, anim(t) { balls.forEach((b, i) => { b.position.y += Math.sin(t*5 + i)*.002; const k = b.userData.k*(1 + Math.sin(t*4 + i*1.7)*.05), q = b.userData.q; b.scale.set(q[0]*k, q[1]*k, q[2]*k); }); } };
}
// paciorkowiec: jedna kulka łańcucha (głowa ma oczy)
function mkStrep(head) {
  const g = new T.Group(), b = mesh(STREP_G, BUGM.strepB, 0, 0, 0, g); b.add(new T.Mesh(STREP_FZ, FUZZM.strep)); b.scale.setScalar(.44); b.rotation.set(rnd()*.6, rnd()*.6, rnd()*TAU); let E = null;
  if (head) { E = addEyes(g, 0, .14, -.42, .18, .18, true); addMouth(g, 0, -.18, -.47, .14, false, true); for (const sx of [-1, 1]) { const a = cone(.08, 0, .4, BUGM.strep, sx*.25, .5, -.1, g, 6); a.rotation.z = -sx*.4; } }
  return { g, E, r: .55, anim(t) { b.scale.set(.44*(1 + Math.sin(t*5)*.05), .44, .44); } };
}
// spirala (Helikobakter): korkociąg z buzią z przodu i kępką wici z tyłu
function mkSpiral(scale = 1) {
  const g = new T.Group(), pts = []; for (let i = 0; i <= 60; i++) { const t = i/60; pts.push(new T.Vector3(Math.cos(t*TAU*3)*.45, Math.sin(t*TAU*3)*.45, -1.2 + t*2.4)); }
  const coil = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 120, .3, 10), BUGM.spiral); coil.castShadow = true; g.add(coil);
  const head = sph(.55, BUGM.spiral, 0, 0, -1.35, g); const E = addEyes(g, 0, .18, -1.78, .2, .2, true); addMouth(g, 0, -.15, -1.85, .17, true, true);
  const fl = new T.Group(); fl.position.z = 1.25; g.add(fl); for (let k = 0; k < 5; k++) { const f = flagellum(1.3, .045, .3, BUGM.flag); f.rotation.z = k*TAU/5; fl.add(f); }
  g.scale.setScalar(scale);
  return { g, E, r: 1.2*scale, anim(t, dt) { coil.rotation.z += dt*6; fl.rotation.z -= dt*8; head.scale.setScalar(.55*(1 + Math.sin(t*7)*.04)); } };
}
// wirus-jeżyk: kolczasta kula, świecące końcówki kolców, pulsuje
function mkVirus() {
  const g = new T.Group(), core = new T.Mesh(new T.IcosahedronGeometry(.7, 1), BUGM.virus); g.add(core); core.castShadow = true;
  const ico = new T.IcosahedronGeometry(1, 0).attributes.position, dirs = []; for (let i = 0; i < ico.count; i++) { const v = new T.Vector3().fromBufferAttribute(ico, i).normalize(); if (!dirs.some(d => d.distanceTo(v) < .1)) dirs.push(v); }
  const spikes = new T.Group(); g.add(spikes);
  for (const d of dirs) { const s = mesh(new T.CylinderGeometry(.05, .08, .5, 6), BUGM.virus, 0, 0, 0, spikes); s.position.copy(d).multiplyScalar(.9); s.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d); sph(.12, BUGM.spike, 0, .3, 0, s, true); }
  const E = addEyes(g, 0, .15, -.62, .17, .2, true); addMouth(g, 0, -.2, -.66, .15, false, true);
  return { g, E, r: 1, anim(t) { const k = 1 + Math.sin(t*5)*.08; core.scale.setScalar(k); spikes.scale.setScalar(k); spikes.rotation.y += .01; } };
}
// glut: drgający zielony śluz z nierównymi oczami
function mkSlime() {
  const g = new T.Group(), geo = new T.SphereGeometry(.85, 24, 16), body = new T.Mesh(geo, BUGM.slime); g.add(body);
  const base = geo.attributes.position.array.slice();
  const drips = []; for (let i = 0; i < 3; i++) { const d = sph(.14, BUGM.slime, rr(-.4, .4), -.75, rr(-.3, .3), g, true); d.scale.y = 2; drips.push(d); }
  const E = addEyes(g, 0, .18, -.7, .2, .22); E[0].w.scale.multiplyScalar(1.3); addMouth(g, 0, -.22, -.78, .2, true, false);
  return { g, E, r: .9, anim(t) { const a = geo.attributes.position; for (let i = 0; i < a.count; i++) { const x = base[i*3], y = base[i*3 + 1], z = base[i*3 + 2], k = 1 + Math.sin(t*4 + x*4 + y*3)*.07 + Math.sin(t*6.3 + z*5)*.04;
      a.array[i*3] = x*k; a.array[i*3 + 1] = y*k*(1 - Math.max(0, -y)*.1); a.array[i*3 + 2] = z*k; } a.needsUpdate = true; drips.forEach((d, i) => { d.scale.y = 2 + Math.sin(t*2 + i)*.6; }); } };
}
// owsik: biały robak wychylający się ze ściany (oś +y = od ściany)
function mkWorm() {
  const g = new T.Group(), segs = []; for (let i = 0; i < 10; i++) { const s = sph(.22 - i*.008, BUGM.worm, 0, i*.3, 0, g, true); segs.push(s); }
  const head = segs[9]; const E = addEyes(head, 0, .25, -.75, .45, .45, true); head.scale.setScalar(.3);
  return { g, E, r: .7, segs, anim(t) { segs.forEach((s, i) => { const k = i/9; s.position.x = Math.sin(t*4 - i*.7)*.35*k; s.position.z = Math.cos(t*3 - i*.6)*.2*k; }); } };
}
// dobra bakteria (probiotyk): niebieska albo różowa kapsułka, wielkie oczy, uśmiech, rumieńce, aureolka
function mkGood(pink) {
  const g = new T.Group(), body = new T.Mesh(GOOD_G, pink ? BUGM.good2 : BUGM.good1); body.rotation.x = PI/2; g.add(body); body.castShadow = true;
  const E = addEyes(g, 0, .45, -.48, .24, .24, false); addMouth(g, 0, .05, -.58, .17, true, false);
  for (const sx of [-1, 1]) { const c = sph(.11, MAT.cheek, sx*.42, .15, -.45, g, true); c.scale.z = .3; }
  const halo = mesh(new T.TorusGeometry(.42, .05, 6, 24), MAT.halo, 0, 1.45, 0, g); halo.rotation.x = PI/2;
  return { g, E, r: .8, good: true, anim(t) { halo.position.y = 1.45 + Math.sin(t*3)*.08; halo.rotation.z += .02; body.scale.set(1 + Math.sin(t*5)*.05, 1, 1 - Math.sin(t*5)*.05); } };
}
// ---------- szefowie ----------
function mkTapeHead() {
  const g = new T.Group(), head = sph(1.3, BUGM.tape, 0, 0, 0, g); head.scale.set(1, .9, 1.1);
  for (let k = 0; k < 4; k++) { const a = k/4*TAU + PI/4, s = mesh(new T.TorusGeometry(.3, .12, 8, 16), BUGM.tapeD, Math.cos(a)*.9, Math.sin(a)*.8, -.75, g); s.lookAt(Math.cos(a)*3, Math.sin(a)*3, -3); }
  for (let k = 0; k < 12; k++) { const a = k/12*TAU, h = cone(.12, 0, .55, MAT.tooth, Math.cos(a)*.45, Math.sin(a)*.45, -1.35, g, 6); h.rotation.x = -PI/2; h.rotation.z = a; }
  const E = addEyes(g, 0, .55, -1.05, .38, .42, true); addMouth(g, 0, -.3, -1.32, .4, true, true);
  return { g, E, r: 1.6, anim(t) { head.scale.set(1 + Math.sin(t*3)*.04, .9, 1.1); } };
}
const TAPE_SEG = new T.BoxGeometry(2.1, .45, 1.1);
function mkTapeSeg(i) { const m = new T.Mesh(TAPE_SEG, i % 2 ? BUGM.tape : BUGM.tapeD); m.castShadow = true; return m; }
// kupa z oczkami (rozmiar 1 = zwykła; szef korek i pościg — duże)
function mkPoop(sz = 1, mood = 'happy') {
  const g = new T.Group(), parts = [];
  [[1, .55, 0], [.78, .46, .55], [.52, .36, 1.0], [.28, .26, 1.35]].forEach(([r, t, y], i) => { const m = mesh(new T.TorusGeometry(r, t, 12, 28), i % 2 ? BUGM.poopD : BUGM.poop, 0, y, 0, g); m.rotation.x = PI/2; m.castShadow = true; parts.push(m); });
  const tip = cone(.22, 0, .5, BUGM.poop, 0, 1.6, 0, g, 10); parts.push(tip); sph(.6, BUGM.poop, 0, .2, 0, g);
  const E = addEyes(g, 0, .75, -.8, .26, .3, mood === 'angry' ? true : mood === 'happy' ? undefined : false); addMouth(g, 0, .3, -.95, .3, mood !== 'angry', mood === 'angry');
  g.scale.setScalar(sz);
  return { g, E, r: 1.6*sz, parts, anim(t) { g.children.forEach((c, i) => { if (c.geometry && c.geometry.type === 'TorusGeometry') c.rotation.z = Math.sin(t*2 + i)*.08; }); } };
}
// ---------- jedzenie, witaminki, power-upy ----------
const FOODM = { crust: gloss(0xe0a050, { roughness: .6 }), cheese: gloss(0xffd84a, { roughness: .4 }), pep: gloss(0xd8342a), green: gloss(0x3cb43a, { roughness: .5 }), greenL: gloss(0x7ad84a), stem: gloss(0x9ad87a), corn: gloss(0xffd23a), banana: gloss(0xfff2b8, { roughness: .5 }),
  dust: gloss(0x9a96a0, { roughness: .95, clearcoat: 0 }), dustF: gloss(0xc8c4cc, { roughness: 1, clearcoat: 0 }), pollen: gloss(0xffc21a, { roughness: .55, clearcoat: .3, emissive: 0x2a1800 }),
  phlegm: gloss(0xc8d860, { roughness: .12, transparent: true, opacity: .78, emissive: 0x141a00 }), booger: gloss(0x6aa828, { roughness: .2, emissive: 0x0c1800 }), boogerL: gloss(0xa8d850, { roughness: .1, transparent: true, opacity: .7 }) };
// drogi oddechowe: kłaczek kurzu (szary, puchaty), ziarno pyłku (żółta kulka w kolcach), grudka flegmy (żółtozielona, szklista)
const POLLEN_G = (() => { const ico = new T.IcosahedronGeometry(1, 1), v = ico.attributes.position, seen = new Set(), parts = [new T.SphereGeometry(.5, 16, 12).toNonIndexed()], up = new T.Vector3(0, 1, 0), d = new T.Vector3(), q = new T.Quaternion(), M4 = new T.Matrix4();
  for (let i = 0; i < v.count; i++) { d.fromBufferAttribute(v, i).normalize(); const k = d.toArray().map(x => x.toFixed(3)).join(); if (seen.has(k)) continue; seen.add(k);
    const c = new T.ConeGeometry(.09, .3, 5); c.translate(0, .6, 0); q.setFromUnitVectors(up, d); c.applyMatrix4(M4.makeRotationFromQuaternion(q)); parts.push(c.toNonIndexed()); }
  return mergeGeos(parts); })(), PHLEGM_G = lumpGeo(.7, .2, .35, 21, 1.8), BOOGER_G = lumpGeo(.62, .15, .45, 33, 2.2);
function mkFood(kind) {
  const g = new T.Group();
  if (kind === 'pizza') { const w = mesh(new T.CylinderGeometry(1.6, 1.6, .22, 3, 1, false, 0, .8), FOODM.cheese, 0, 0, 0, g); w.rotation.z = PI/2; mesh(new T.TorusGeometry(1.6, .14, 6, 8, .8), FOODM.crust, 0, 0, 0, w).rotation.x = PI/2;
    for (let i = 0; i < 3; i++) { const p = mesh(new T.CylinderGeometry(.22, .22, .06, 14), FOODM.pep, .13, rr(.5, 1.2)*Math.cos(.15 + i*.22), rr(.5, 1.2)*Math.sin(.15 + i*.22), w); p.rotation.z = PI/2; p.position.set(.12, 0.0, 0); p.position.y = 0; const a = .1 + i*.25, d = .6 + i*.3; p.position.set(Math.sin(a)*d, .13, Math.cos(a)*d); p.rotation.set(0, 0, 0); } }
  else if (kind === 'broccoli') { mesh(new T.CylinderGeometry(.22, .3, 1, 10), FOODM.stem, 0, -.4, 0, g); [[0, .4, 0, .55], [.45, .2, .1, .4], [-.42, .22, .05, .42], [.1, .25, .42, .38], [-.1, .3, -.4, .4], [.2, .6, -.1, .35]].forEach(p => sph(p[3], FOODM.green, p[0], p[1], p[2], g, true)); }
  else if (kind === 'pea') { sph(.5, FOODM.greenL, 0, 0, 0, g); }
  else if (kind === 'corn') { const m = sph(.45, FOODM.corn, 0, 0, 0, g); m.scale.set(1, .8, .9); }
  else if (kind === 'dust') { const c = new T.Mesh(LUMP_S[2], FOODM.dust); c.scale.set(.6, .45, .55); g.add(c); const f = new T.Mesh(FUZZ_S[2], FOODM.dustF); f.scale.set(.95, .75, .85); g.add(f);
    for (let i = 0; i < 3; i++) { const s = new T.Mesh(FUZZ_S[i], FOODM.dustF); s.scale.setScalar(.45); s.position.set(Math.cos(i*2.1)*.55, (i - 1)*.22, Math.sin(i*2.1)*.45); g.add(s); } }      // bez rr(): model tworzony też przy rozgrzewaniu shaderów — nie może przesuwać losowania poziomu
  else if (kind === 'pollen') g.add(new T.Mesh(POLLEN_G, FOODM.pollen));
  else if (kind === 'phlegm') { const m = new T.Mesh(PHLEGM_G, FOODM.phlegm); m.scale.set(1.1, .8, 1); g.add(m); }
  else if (kind === 'booger') { const m = new T.Mesh(BOOGER_G, FOODM.booger); m.scale.set(1.05, .85, .95); g.add(m); const l = new T.Mesh(PHLEGM_G, FOODM.boogerL); l.scale.set(.75, .6, .7); l.position.set(.25, .35, .1); g.add(l);      // glut: zielona grudka z przezroczystą, mokrą częścią
    const dr = sph(.16, FOODM.boogerL, -.3, -.62, 0, g); dr.scale.multiply(new T.Vector3(1, 2.2, 1)); }
  else if (kind === 'banana') { const m = mesh(new T.CylinderGeometry(.8, .8, .4, 20), FOODM.banana, 0, 0, 0, g); m.rotation.x = PI/2; }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { g, r: kind === 'pizza' ? 1.4 : kind === 'broccoli' || kind === 'dust' ? 1 : kind === 'phlegm' || kind === 'booger' ? .85 : kind === 'pollen' ? .75 : .6, anim(t) { g.rotation.y += .01; g.rotation.x = Math.sin(t*.8)*.3; } };
}
const VIT = [{ k: 'A', c: 0xff6a2a }, { k: 'B', c: 0xffd23a }, { k: 'C', c: 0xff9a1a }, { k: 'D', c: 0x4aa8ff }];
// witaminka: kapsułka pół kolorowa, pół biała, w poprzek widoku; obraca się jak wskazówka wokół osi patrzenia — z każdej strony widać kształt kapsułki
// (cała grupa g jest co klatkę obracana przodem do łodzi, więc ruch kapsułki idzie w wewnętrznej grupie p)
function vitHalf(top) { const r = .25, h = .26, c = new T.CylinderGeometry(r, r, h, 14, 1, true), e = new T.SphereGeometry(r, 14, 7, 0, TAU, top ? 0 : PI/2, PI/2);
  c.translate(0, top ? h/2 : -h/2, 0); e.translate(0, top ? h : -h, 0); return mergeGeos([c.toNonIndexed(), e.toNonIndexed()]); }
const VIT_TOP = vitHalf(true), VIT_BOT = vitHalf(false), VIT_WHITE = gloss(0xeadfd4, { roughness: .6 });
function mkVit(i) {
  const v = VIT[i % 4], g = new T.Group(), p = new T.Group(), c = new T.Color(v.c), m1 = gloss(v.c, { emissive: c.clone().multiplyScalar(.25), roughness: .5 }), ph = i*1.7;
  p.add(new T.Mesh(VIT_TOP, m1), new T.Mesh(VIT_BOT, VIT_WHITE)); g.add(p);
  const glow = new T.Sprite(new T.SpriteMaterial({ map: GLOW_TEX(), color: c, transparent: true, opacity: .18, depthWrite: false, blending: T.AdditiveBlending })); glow.scale.setScalar(1.6); glow.position.z = .35; g.add(glow);      // poświata za kapsułką
  return { g, r: .6, anim(t) { p.rotation.set(Math.sin(t*2 + ph)*.35, 0, ph + t*1.3); } };
}
// bąbelek tlenu (znajdźka w płucach zamiast witaminki): przezroczysta błękitna bańka z odblaskiem, w środku dwie złączone kulki (cząsteczka O₂)
const O2_M = new T.MeshPhysicalMaterial({ color: 0x9ad8ff, emissive: 0x0a3a6a, transparent: true, opacity: .38, roughness: .05, clearcoat: 1, depthWrite: false }), O2_IN = gloss(0x3aa0ff, { emissive: 0x0a4a9a, roughness: .3 });
function mkO2(i) { const g = new T.Group(), p = new T.Group(), ph = i*1.7, b = sph(.5, O2_M, 0, 0, 0, g); b.renderOrder = 3; sph(.1, MAT.lamp, -.2, .22, .38, g, true);
  sph(.17, O2_IN, -.12, 0, 0, p, true); sph(.17, O2_IN, .12, 0, 0, p, true); g.add(p);
  const glow = new T.Sprite(new T.SpriteMaterial({ map: GLOW_TEX(), color: 0x6ac0ff, transparent: true, opacity: .2, depthWrite: false, blending: T.AdditiveBlending })); glow.scale.setScalar(1.7); glow.position.z = -.3; g.add(glow);
  return { g, r: .6, anim(t) { p.rotation.set(0, 0, ph + t*1.5); g.scale.setScalar(1 + Math.sin(t*3 + ph)*.05); } }; }
let _glowTex = null;
// złota gwiazdka (skarb w wyrostku): wypukła, świeci, kręci się; też jako znak nad drzwiami do wyrostka
const STAR_M = gloss(0xffc83a, { emissive: 0x8a5200, roughness: .25, metalness: .3 });
function starGeo() { if (starGeo.g) return starGeo.g; const sh = new T.Shape(); for (let i = 0; i <= 10; i++) { const a = i/10*TAU + PI/2, r = i % 2 ? .24 : .58; i ? sh.lineTo(Math.cos(a)*r, Math.sin(a)*r) : sh.moveTo(Math.cos(a)*r, Math.sin(a)*r); }
  const g = new T.ExtrudeGeometry(sh, { depth: .12, bevelEnabled: true, bevelThickness: .1, bevelSize: .06, bevelSegments: 2 }); g.translate(0, 0, -.06); return (starGeo.g = g); }
function mkStar() { const g = new T.Group(), st = new T.Mesh(starGeo(), STAR_M); st.castShadow = true; g.add(st);
  const glow = new T.Sprite(new T.SpriteMaterial({ map: GLOW_TEX(), color: 0xffd060, transparent: true, opacity: .55, depthWrite: false, blending: T.AdditiveBlending })); glow.scale.setScalar(2.2); g.add(glow);
  return { g, r: .65, anim(t) { st.rotation.y = t*2.4; st.position.y = Math.sin(t*3)*.08; glow.material.opacity = .45 + Math.sin(t*5)*.15; } }; }
function GLOW_TEX() { return _glowTex || (_glowTex = tex(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); })); }
const PU = {
  triple: { ico: '🔱', c: 0x7affc8, name: 'Potrójny strzał!' }, laser: { ico: '⚡', c: 0xfff06a, name: 'Laser!' }, shield: { ico: '🛡️', c: 0x7ac8ff, name: 'Tarcza ze śluzu!' },
  magnet: { ico: '🧲', c: 0xff7a7a, name: 'Magnes na witaminki!' }, turbo: { ico: '💨', c: 0xc8ff6a, name: 'Pierd w puszce — turbo!' }, helpers: { ico: '🦠', c: 0x8ad8ff, name: 'Probiotyki-pomocnicy!' },
  bomb: { ico: '💊', c: 0xff9ae0, name: 'Antybiotyk!' },
};
const _icoTex = {};
function icoTex(e) { return _icoTex[e] || (_icoTex[e] = tex(128, 128, (g, w, h) => { g.font = '96px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, w/2, h/2 + 6); })); }
function mkPower(kind) {
  const P = PU[kind], g = new T.Group(), c = new T.Color(P.c);
  const shell = sph(.85, new T.MeshPhysicalMaterial({ color: c, emissive: c.clone().multiplyScalar(.25), transparent: true, opacity: .35, roughness: .05, clearcoat: 1, depthWrite: false }), 0, 0, 0, g); shell.renderOrder = 3;
  const ring = mesh(new T.TorusGeometry(.95, .05, 6, 32), new T.MeshBasicMaterial({ color: c.clone().multiplyScalar(1.6) }), 0, 0, 0, g);
  const ic = new T.Sprite(new T.SpriteMaterial({ map: icoTex(P.ico), transparent: true, depthWrite: false })); ic.scale.setScalar(1.1); g.add(ic);
  const glow = new T.Sprite(new T.SpriteMaterial({ map: GLOW_TEX(), color: c, transparent: true, opacity: .3, depthWrite: false, blending: T.AdditiveBlending })); glow.scale.setScalar(2.6); g.add(glow);
  return { g, r: 1, anim(t) { ring.rotation.x = t*2; ring.rotation.y = t*1.3; shell.scale.setScalar(.85*(1 + Math.sin(t*4)*.05)); } };
}
// bańka gazu (turbo) i kropla kwasu
const GAS_M = new T.MeshPhysicalMaterial({ color: 0xd8ff7a, emissive: 0x3a5a00, transparent: true, opacity: .32, roughness: .05, clearcoat: 1, depthWrite: false });
function mkGas(sz) { const g = new T.Group(), b = sph(sz, GAS_M, 0, 0, 0, g); b.renderOrder = 3; const hl = sph(sz*.18, MAT.lamp, -sz*.4, sz*.45, -sz*.6, g, true); hl.material = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .7 });
  return { g, r: sz, anim(t) { b.scale.set(sz*(1 + Math.sin(t*3)*.06), sz*(1 - Math.sin(t*3)*.05), sz); } }; }
const ACID_M = new T.MeshBasicMaterial({ color: new T.Color(.9, 2.4, .3) });
function mkDrop() { const g = new T.Group(), d = sph(.32, ACID_M, 0, 0, 0, g, true); d.scale.y = 1.6; const t = cone(.2, 0, .5, ACID_M, 0, .55, 0, g, 8); return { g, r: .45, anim() {} }; }
// śluz: lepka pajęczyna — grudka śluzu na wysokości łodzi i 4 ciągnące się nitki do ściany (matowe, półprzezroczyste), z grudki kapią krople
const MUCUS_M = new T.MeshStandardMaterial({ color: 0x8e8a64, roughness: .7, metalness: 0, transparent: true, opacity: .78 });
function mkMucus(c, anchors, down) {
  const g = new T.Group(), drips = [], blob = sph(.55, MUCUS_M, c.x, c.y, c.z, g); blob.scale.set(1.2, .8, 1);
  for (const a of anchors) { const m = a.clone().lerp(c, .5).addScaledVector(down, a.distanceTo(c)*.18), cv = new T.QuadraticBezierCurve3(c, m, a);
    const tg = new T.TubeGeometry(cv, 20, .1, 6), pa = tg.attributes.position;                  // nitka grubsza przy grudce
    for (let i = 0; i < pa.count; i++) { const k = Math.floor(i/7)/20, p = cv.getPoint(k), w = 1.6 - k*1.1; pa.setXYZ(i, p.x + (pa.getX(i) - p.x)*w, p.y + (pa.getY(i) - p.y)*w, p.z + (pa.getZ(i) - p.z)*w); }
    tg.computeVertexNormals(); g.add(new T.Mesh(tg, MUCUS_M)); }
  for (let i = 0; i < 3; i++) { const d = sph(.13, MUCUS_M, c.x + rr(-.3, .3), c.y, c.z + rr(-.3, .3), g, true); drips.push({ d, p0: d.position.clone(), ph: i/3 }); }
  return { g, anim(t) { blob.scale.set(1.2 + Math.sin(t*2)*.05, .8 + Math.sin(t*2.6)*.05, 1); for (const q of drips) { const k = (t*.45 + q.ph) % 1; q.d.position.copy(q.p0).addScaledVector(down, .3 + k*.6); q.d.scale.set(.1 + k*.04, .16 + k*.2, .1 + k*.04); } } };
}
// strumień żółci: ujście na ścianie + chmura żółto-zielonych kropel lecących łukiem w poprzek jelita (oś +y = od ściany)
const BILE_D = gloss(0xc8d028, { emissive: 0x2a3400, roughness: .15, transparent: true, opacity: .85 });
function mkJet() {
  const g = new T.Group(), lip = mesh(new T.TorusGeometry(.6, .26, 10, 20), gloss(0xb8883a, { roughness: .4 }), 0, 0, 0, g); lip.rotation.x = PI/2;
  sph(.45, gloss(0x5a3a10, { roughness: .7 }), 0, -.1, 0, g, true).scale.y = .4;
  const N = 140, im = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), BILE_D, N); im.frustumCulled = false; g.add(im);
  const P = []; for (let i = 0; i < N; i++) P.push({ a: rnd()*TAU, sp: rr(.8, 1.1), ph: rnd(), sz: rr(.07, .17), w: rr(-.35, .35) });
  const m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(), v = new T.Vector3(), vel = new T.Vector3(), Y = new T.Vector3(0, 1, 0);
  return { g, im, anim(t, dt, o) {     // o: { on 0..1, len } — kropla leci z ujścia (y) i opada w stronę dna (-x w układzie ujścia ustawia ents)
    const on = o ? o.on : 0, L = o ? o.len : 8; for (let i = 0; i < N; i++) { const p = P[i], k = (t*.9*p.sp + p.ph) % 1, alive = on > 0 && (p.ph + t*.13) % 1 < on;
      v.set(Math.cos(p.a)*k*.55 + p.w*k, k*L, Math.sin(p.a)*k*.55 - k*k*L*.35); vel.set(Math.cos(p.a)*.55 + p.w, L, Math.sin(p.a)*.55 - 2*k*L*.35).normalize(); q.setFromUnitVectors(Y, vel);
      const z = alive ? p.sz*(1.2 - k*.5) : 0; sc.set(z, z*3.2, z); m4.compose(v, q, sc); im.setMatrixAt(i, m4); }
    im.instanceMatrix.needsUpdate = true; } };
}
// kałuża kwasu po kropli (płaski, bulgoczący dysk na dnie; oś +y = od ściany)
const ACID_P = gloss(0xa8ff30, { emissive: 0x2a6a00, transparent: true, opacity: .8, roughness: .1 });
function mkPuddle() { const g = new T.Group(), d = mesh(new T.CylinderGeometry(1, 1, .06, 24), ACID_P, 0, .05, 0, g), B = [];
  for (let i = 0; i < 5; i++) B.push(sph(.12, ACID_P, rr(-.6, .6), .1, rr(-.6, .6), g, true));
  return { g, r: .9, anim(t) { B.forEach((b, i) => { const k = (t*1.3 + i*.37) % 1; b.position.y = .08 + k*.25; b.scale.setScalar(.06 + k*.12); }); d.scale.set(1 + Math.sin(t*3)*.04, 1, 1 + Math.cos(t*3)*.04); } };
}

// ---------- bakterie ze sztuczkami ----------
// pancernik: fioletowa kapsułka z okrągłą tarczą (tarcza obraca się w stronę łodzi z opóźnieniem — strzelaj z boku)
const ARM_M = { body: BUGBODY(0x7a5aff), plate: gloss(0x4a2ac8), shield: gloss(0xbfe8ff, { metalness: .5, roughness: .18 }), rim: gloss(0xffc83a, { metalness: .4, roughness: .25 }) };
function mkArmor(sc = 1, crown) {
  const g = new T.Group(), body = new T.Mesh(ARM_G, ARM_M.body); g.add(body); body.castShadow = true;
  for (let i = 0; i < 3; i++) { const b = mesh(new T.TorusGeometry(.64, .09, 8, 24), ARM_M.plate, 0, 0, -.3 + i*.4, g); }
  const E = addEyes(g, 0, .22, -.98, .2, .21, true); addMouth(g, 0, -.18, -1.08, .16, false, true);
  const shield = new T.Group(), sh = new T.Group(); g.add(shield); sh.rotation.y = PI; shield.add(sh);       // lookAt kieruje +z tarczy na łódź; wypukła płyta po stronie -z w sh → odwrócona do łodzi
  const plate = new T.Mesh(new T.SphereGeometry(1.25, 28, 12, 0, TAU, 0, .62), ARM_M.shield); plate.rotation.x = -PI/2; plate.position.z = -.3; sh.add(plate);       // wierzchołek tarczy 1,55 przed środkiem — przed buzią
  mesh(new T.TorusGeometry(1.25*Math.sin(.62), .07, 8, 32), ARM_M.rim, 0, 0, -.3 - 1.25*Math.cos(.62), sh);
  mesh(new T.SphereGeometry(.16, 12, 8), ARM_M.rim, 0, 0, -.3 - 1.25, sh);
  sh.children.forEach(c => c.castShadow = true);
  if (crown) for (let i = 0; i < 6; i++) { const a = i/6*TAU; cone(.1, 0, .35, ARM_M.rim, Math.cos(a)*.35, .78, Math.sin(a)*.35, g, 6); }
  g.scale.setScalar(sc);
  return { g, E, shield, r: 1.15*sc, anim(t) { body.scale.set(1 + Math.sin(t*5)*.03, 1 - Math.sin(t*5)*.03, 1); } };
}
// skoczek: mała turkusowa bakteria na sprężystych nóżkach — robi unik przed strzałem
function mkDodger() {
  const g = new T.Group(), body = mesh(LUMP_S[1], BUGBODY(0x2ad8c8), 0, 0, 0, g); body.add(new T.Mesh(FUZZ_S[1], FUZZM.dodger)); body.scale.set(.55, .47, .6); body.castShadow = true;
  const E = addEyes(g, 0, .2, -.6, .21, .2, false); addMouth(g, 0, -.16, -.62, .13, true, false);
  const legs = []; for (let i = 0; i < 4; i++) { const a = (i + .5)/4*TAU, l = new T.Group(); l.position.set(Math.cos(a)*.35, -.35, Math.sin(a)*.35); g.add(l);
    mesh(new T.CylinderGeometry(.04, .04, .45, 6), MAT.steel, 0, -.2, 0, l); sph(.11, gloss(0xff5a8a), 0, -.45, 0, l, true).scale.z = 1.5; legs.push(l); }
  return { g, E, r: .75, legs, anim(t, dt, o) { const j = o && o.jump || 0; legs.forEach((l, i) => { l.scale.y = 1 + Math.sin(t*12 + i)*.15 + j*.6; }); body.position.y = Math.abs(Math.sin(t*6))*.12 + j*.3; } };
}
// złodziejka witaminek: szara kulka w czarnej masce, z workiem na plecach (worek rośnie z łupem)
function mkThief() {
  const g = new T.Group(), body = mesh(LUMP_S[2], BUGBODY(0x6a6888), 0, 0, 0, g); body.add(new T.Mesh(FUZZ_S[2], FUZZM.thief)); body.scale.setScalar(.62); body.castShadow = true;
  const mask = mesh(new T.TorusGeometry(.62, .12, 8, 28), gloss(0x16121a, { roughness: .5 }), 0, .18, 0, g); mask.rotation.x = PI/2; mask.scale.set(1, 1, 1);
  const E = addEyes(g, 0, .2, -.66, .17, .2, true); addMouth(g, 0, -.22, -.62, .14, true, false);
  for (const sx of [-1, 1]) { const tail = cone(.07, 0, .35, gloss(0x16121a), sx*.4, .18, .5, g, 6); tail.rotation.x = 1.2; }
  const sack = sph(.38, gloss(0xc8a46a, { roughness: .7 }), 0, .45, .55, g); sack.visible = false;
  return { g, E, r: .8, sack, anim(t) { body.scale.set(.62, .62*(1 + Math.sin(t*8)*.04), .62); sack.rotation.z = Math.sin(t*6)*.2; } };
}
// kolec wirusa-jeżozwierza (pocisk lecący w stronę łodzi)
const SPIKE_M = gloss(0x8ff0ff, { emissive: 0x2ab0c8 });
function mkSpike() { const g = new T.Group(), c = cone(.22, 0, 1.1, SPIKE_M, 0, 0, 0, g, 8); c.rotation.x = -PI/2; sph(.2, BUGM.virus, 0, 0, .1, g, true);
  const glow = new T.Sprite(new T.SpriteMaterial({ map: GLOW_TEX(), color: 0x8ff0ff, transparent: true, opacity: .45, depthWrite: false, blending: T.AdditiveBlending })); glow.scale.setScalar(1.3); g.add(glow);
  return { g, r: .45, anim(t) { c.rotation.z = t*8; } }; }
// królowa gronkowców: duża kiść z koroną; traci kulki, gdy słabnie
function mkQueen() {
  const M = mkStaph(false), qm = BUGBODY(0xe8941c); M.g.traverse(o => { if (o.isMesh && o.material === BUGM.staph) o.material = qm; }); const crown = new T.Group(); crown.position.set(0, 1.05, .1); M.g.add(crown);
  mesh(new T.CylinderGeometry(.42, .38, .22, 18, 1, true), ARM_M.rim, 0, 0, 0, crown).material.side = T.DoubleSide;
  for (let i = 0; i < 6; i++) { const a = i/6*TAU; cone(.09, 0, .3, ARM_M.rim, Math.cos(a)*.4, .25, Math.sin(a)*.4, crown, 6); sph(.06, MAT.red, Math.cos(a)*.4, .42, Math.sin(a)*.4, crown, true); }
  M.balls = M.g.children.filter(c => c.isMesh && c.material === qm); return M;
}
// bąbel-szef: wielka bańka z twarzą (air — połknięte powietrze, gas — gazy w jelicie)
function mkBubbleBoss(gas) {
  const col = gas ? 0xb8f040 : 0x9ad8ff, g = new T.Group(), mat = new T.MeshPhysicalMaterial({ color: col, emissive: new T.Color(col).multiplyScalar(.35), transparent: true, opacity: .62, roughness: .04, clearcoat: 1, depthWrite: false });
  const b = sph(1, mat, 0, 0, 0, g); b.renderOrder = 3; const rimM = new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(1.3), transparent: true, opacity: .35, side: T.BackSide, depthWrite: false }); sph(1.06, rimM, 0, 0, 0, g).renderOrder = 2; const hl = sph(.2, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8 }), -.4, .45, -.7, g, true);
  const E = addEyes(g, 0, .2, -.86, .17, .22, true); addMouth(g, 0, -.22, -.9, .2, false, false);
  return { g, E, r: 1, body: b, anim(t) { b.scale.set(1 + Math.sin(t*2.6)*.06, 1 - Math.sin(t*2.6)*.05, 1 + Math.cos(t*2.6)*.04); } };
}
// mama owsik: duży owsik z kokardą (wychyla się z dziur w ścianie)
function mkWormMom() { const M = mkWorm(), head = M.segs[9], bow = new T.Group(); bow.position.set(0, .9, .2); head.add(bow);
  for (const sx of [-1, 1]) { const w = cone(.45, .05, .7, gloss(0xff4a8a), sx*.35, 0, 0, bow, 10); w.rotation.z = sx*PI/2; } sph(.16, gloss(0xff4a8a), 0, 0, 0, bow, true); return M; }
const HOLE_M = new T.MeshStandardMaterial({ color: 0x1a0606, roughness: .9 }), HOLE_RIM = gloss(0x8a3a3a, { roughness: .5 });
function mkHole() { const g = new T.Group(), d = mesh(new T.CircleGeometry(1.1, 24), HOLE_M, 0, .04, 0, g); d.rotation.x = -PI/2; const r = mesh(new T.TorusGeometry(1.1, .22, 8, 24), HOLE_RIM, 0, .02, 0, g); r.rotation.x = PI/2; return g; }
// ---------- drogi oddechowe (trasa Płuca): wrogowie inni niż w jelitach — te same zachowania (skins w poziomie), nowe kształty ----------
// wirus kataru: kanciasty kryształ (dwudziestościan, płaskie ścianki) z pomarańczowymi guziczkami na rogach; dwoinki zapalenia płuc: dwa ostre owale
// w przezroczystym płaszczyku, każdy z oczami; roztocze: owalny tułów, 8 nóżek idących falą; chmurka dymu: kłęby szarego dymu ze złymi oczami
const AIRM = { cold: gloss(0x8ad83a, { flatShading: true, roughness: .45, clearcoat: .5 }), knob: gloss(0xff9a2a, { emissive: 0x3a1800 }), pneumo: BUGBODY(0x8a5ae0), caps: new T.MeshPhysicalMaterial({ color: 0xe8dcff, transparent: true, opacity: .28, roughness: .1, clearcoat: 1, depthWrite: false }),
  mite: BUGBODY(0xe0c090), miteL: gloss(0xb08a5a, { roughness: .6 }), smoke: gloss(0x55555e, { transparent: true, opacity: .82, roughness: 1, clearcoat: 0 }), smokeL: gloss(0x8a8a94, { transparent: true, opacity: .6, roughness: 1, clearcoat: 0 }) };
const COLD_G = new T.IcosahedronGeometry(.72, 0), PNEUMO_G = lumpGeo(.32, .38, .15, 31, 1.6);
function mkCold() {
  const g = new T.Group(), core = new T.Mesh(COLD_G, AIRM.cold); core.castShadow = true; g.add(core); const v = COLD_G.attributes.position, seen = [];
  for (let i = 0; i < v.count; i++) { const d = new T.Vector3().fromBufferAttribute(v, i); if (seen.some(o => o.distanceTo(d) < .05)) continue; seen.push(d.clone()); sph(.13, AIRM.knob, d.x*1.05, d.y*1.05, d.z*1.05, core, true); }
  const E = addEyes(g, 0, .12, -.6, .17, .19, true); addMouth(g, 0, -.22, -.6, .14, false, true);
  return { g, E, r: .95, anim(t) { core.rotation.set(t*.4, t*.55, 0); g.scale.setScalar(1 + Math.sin(t*4)*.05); } };
}
function mkPneumo() {
  const g = new T.Group(), cells = [], E = []; for (const sx of [-1, 1]) { const c = new T.Mesh(PNEUMO_G, AIRM.pneumo); c.castShadow = true; c.rotation.z = sx*(PI/2 - .25); c.position.x = sx*.38; g.add(c); cells.push(c);
    E.push(...addEyes(g, sx*.4, .1, -.3, .1, .11, false)); }
  const cap = sph(1, AIRM.caps, 0, 0, 0, g); cap.scale.set(1.05, .62, .62); cap.renderOrder = 3; addMouth(g, 0, -.18, -.4, .1, true, false);
  return { g, E, r: .85, anim(t, dt, o) { const j = o && o.jump || 0; cells.forEach((c, i) => { c.position.y = Math.sin(t*5 + i*PI)*.06 + j*.25; }); cap.scale.y = .62 + Math.sin(t*3)*.03 + j*.1; } };
}
function mkMite() {
  const g = new T.Group(), body = mesh(LUMP_S[3], AIRM.mite, 0, 0, 0, g); body.scale.set(.62, .42, .78); body.castShadow = true; sph(.24, AIRM.mite, 0, .02, -.72, g, true).scale.multiply(new T.Vector3(1, .8, .9));
  const legs = []; for (let i = 0; i < 8; i++) { const sx = i < 4 ? -1 : 1, k = i % 4, l = new T.Group(); l.position.set(sx*.45, -.08, -.42 + k*.28); g.add(l);
    const a = mesh(new T.CylinderGeometry(.045, .035, .5, 5), AIRM.miteL, 0, 0, 0, l); a.rotation.z = sx*1.1; a.position.set(sx*.22, .08, 0); const b = mesh(new T.CylinderGeometry(.035, .025, .45, 5), AIRM.miteL, 0, 0, 0, l); b.position.set(sx*.48, -.15, 0); b.rotation.z = -sx*.35; legs.push(l); }
  const E = addEyes(g, 0, .12, -.9, .1, .11, true);
  return { g, E, r: .85, anim(t) { legs.forEach((l, i) => { l.rotation.y = Math.sin(t*9 + i*1.3)*.35; l.rotation.x = Math.cos(t*9 + i*1.3)*.15; }); body.position.y = Math.abs(Math.sin(t*9))*.03; } };
}
function mkSmoke() {
  const g = new T.Group(), puffs = []; [[0, 0, 0, .62], [.5, .15, .1, .45], [-.48, .12, .05, .48], [.2, .45, .15, .4], [-.2, -.3, .2, .42], [.35, -.32, -.1, .36]].forEach(([x, y, z, r], i) => { const p = sph(r, i % 2 ? AIRM.smokeL : AIRM.smoke, x, y, z, g); p.renderOrder = 2; puffs.push([p, x, y, z, r]); });
  const E = addEyes(g, 0, .14, -.6, .15, .17, true); addMouth(g, 0, -.18, -.64, .13, false, false);
  return { g, E, r: .9, anim(t) { puffs.forEach(([p, x, y, z, r], i) => { const k = 1 + Math.sin(t*2 + i*1.7)*.12; p.scale.setScalar(r*k); p.position.set(x*(1 + Math.sin(t + i)*.08), y + Math.sin(t*1.5 + i)*.05, z); }); } };
}
// wirus grypy (szef w płucach): kanciasty fioletowy dwunastościan, na ściankach wypustki na przemian czerwone grzybki i żółte młoteczki
const FLU_G = new T.DodecahedronGeometry(.8, 0), FLU_M = gloss(0x7a5ae0, { flatShading: true, roughness: .4, clearcoat: .5 }), FLU_A = gloss(0xff4a4a, { emissive: 0x3a0000 }), FLU_B = gloss(0xffd23a, { emissive: 0x3a2a00 });
function mkFlu() {
  const g = new T.Group(), core = new T.Mesh(FLU_G, FLU_M); core.castShadow = true; g.add(core); const v = FLU_G.attributes.position, seen = [], up = new T.Vector3(0, 1, 0);
  for (let i = 0; i < v.count; i += 3) { const d = new T.Vector3().fromBufferAttribute(v, i).add(new T.Vector3().fromBufferAttribute(v, i + 1)).add(new T.Vector3().fromBufferAttribute(v, i + 2)).normalize(); if (seen.some(o => o.distanceTo(d) < .2)) continue; seen.push(d);
    const k = seen.length % 2, st = new T.Group(); st.position.copy(d).multiplyScalar(.62); st.quaternion.setFromUnitVectors(up, d); core.add(st); mesh(new T.CylinderGeometry(.04, .05, .32, 5), k ? FLU_A : FLU_B, 0, .16, 0, st);
    if (k) sph(.11, FLU_A, 0, .34, 0, st, true); else mesh(new T.BoxGeometry(.26, .07, .07), FLU_B, 0, .34, 0, st); }
  const E = addEyes(g, 0, .14, -.68, .18, .22, true); addMouth(g, 0, -.24, -.7, .16, false, true);
  return { g, E, r: 1, anim(t) { core.rotation.set(Math.sin(t*.5)*.4, t*.35, 0); } };
}
const SKIN_MK = { cold: mkCold, pneumo: mkPneumo, mite: mkMite, smoke: mkSmoke, flu: mkFlu };
// bańka do jazdy (oskrzeliki): wielki bąbel powietrza — łódź wpływa do środka, wydech niesie ją do następnego rozwidlenia;
// jak bańka mydlana: środek prawie przezroczysty, krawędź jasna i tęczowa (widać ją na jasnej ścianie i od środka, z kabiny)
const RIDE_M = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uT: { value: 0 } },
  vertexShader: 'varying vec3 vN; varying vec3 vV; void main() { vec4 mv = modelViewMatrix*vec4(position, 1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
  fragmentShader: 'uniform float uT; varying vec3 vN; varying vec3 vV; void main() { float f = 1. - abs(dot(normalize(vN), normalize(vV))); float a = .05 + .8*pow(f, 2.4), h = pow(max(dot(normalize(vN), normalize(vec3(-.45, .55, .7))), 0.), 60.);\n'
    + '  vec3 c = mix(vec3(.62, .9, 1.), vec3(1., .72, .95), .5 + .5*sin(f*8. + uT*1.3)); gl_FragColor = vec4(c + h, min(1., a + h*.8)); }' });      // h: odblask światła
function mkRide() { const g = new T.Group(), b = sph(1.9, RIDE_M, 0, 0, 0, g); b.renderOrder = 4;
  const glow = new T.Sprite(new T.SpriteMaterial({ map: GLOW_TEX(), color: 0x9ad8ff, transparent: true, opacity: .14, depthWrite: false, blending: T.AdditiveBlending })); glow.scale.setScalar(5); g.add(glow);
  return { g, r: 1.9, anim(t) { RIDE_M.uniforms.uT.value = t; b.scale.set(1.9*(1 + Math.sin(t*3)*.04), 1.9*(1 + Math.sin(t*3 + 1.6)*.04), 1.9*(1 + Math.sin(t*2.4)*.03)); } }; }
