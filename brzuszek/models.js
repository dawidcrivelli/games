'use strict';
// Mikro-Doktor: Brzuszek — modele: łódź podwodna z Mikro-Doktorem, bakterie (złe i dobre), szefowie (Helikobakter, tasiemiec, korek z kupy,
// wielka kupa w pościgu), jedzenie, witaminki, kapsułki z power-upami, bańki gazu, krople kwasu, nitki śluzu.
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
const BUGM = {
  rod: gloss(0x63d84a), rodD: gloss(0x2f9a2a), staph: gloss(0xffb432), strep: gloss(0xb062ff), spiral: gloss(0xff5a36), virus: gloss(0xff4fa4), spike: gloss(0x8ff0ff, { emissive: 0x2ab0c8 }),
  slime: gloss(0x9cff3a, { transparent: true, opacity: .82, emissive: 0x1a4a00 }), worm: gloss(0xf6f0dc), good1: gloss(0x58c8ff), good2: gloss(0xff8fd0), flag: gloss(0xb6ffa0),
  poop: gloss(0x7a4a22, { roughness: .45 }), poopD: gloss(0x5a3216, { roughness: .5 }), tape: gloss(0xe6d2a8, { roughness: .5, clearcoat: .4 }), tapeD: gloss(0xc8aa70, { roughness: .5, clearcoat: .4 }),
};
// pałeczka: zielona kapsułka z kropkami, wici z tyłu wirują
function mkRod() {
  const g = new T.Group(), body = new T.Mesh(capsuleGeo(.55, 1.2), BUGM.rod); g.add(body); body.castShadow = true;
  for (let i = 0; i < 7; i++) { const a = rnd()*TAU, z = rr(-.5, .8); const d = sph(rr(.1, .18), BUGM.rodD, Math.cos(a)*.52, Math.sin(a)*.52, z, g, true); d.scale.z = .4; d.lookAt(0, 0, z); }
  const E = addEyes(g, 0, .2, -.95, .2, .2, true); addMouth(g, 0, -.15, -1.05, .16, false, true);
  const fl = new T.Group(); fl.position.z = 1.05; g.add(fl); for (let k = 0; k < 4; k++) { const f = flagellum(1.6, .05, .35, BUGM.flag); f.rotation.z = k*PI/2; fl.add(f); }
  return { g, E, r: .8, anim(t, dt) { fl.rotation.z += dt*9; body.scale.set(1 + Math.sin(t*6)*.04, 1 - Math.sin(t*6)*.04, 1); } };
}
// gronkowiec: kiść kulek (mini: jedna kulka)
function mkStaph(mini) {
  const g = new T.Group(), balls = [];
  const P = mini ? [[0, 0, 0]] : [[0, 0, 0], [.7, .25, .2], [-.65, .3, .15], [.15, .75, .25], [.3, -.6, .25], [-.4, -.55, .3], [0, .1, .65]];
  for (const p of P) balls.push(sph(mini ? .55 : .5, BUGM.staph, p[0], p[1], p[2], g));
  const E = addEyes(g, 0, .12, -(mini ? .5 : .45), mini ? .17 : .2, mini ? .17 : .2, true); addMouth(g, 0, -.2, -(mini ? .52 : .48), .14, false, true);
  return { g, E, r: mini ? .6 : 1.05, anim(t) { balls.forEach((b, i) => { b.position.y += Math.sin(t*5 + i)*.002; b.scale.setScalar((mini ? .55 : .5)*(1 + Math.sin(t*4 + i*1.7)*.05)); }); } };
}
// paciorkowiec: jedna kulka łańcucha (głowa ma oczy)
function mkStrep(head) {
  const g = new T.Group(), b = sph(.5, BUGM.strep, 0, 0, 0, g); let E = null;
  if (head) { E = addEyes(g, 0, .14, -.42, .18, .18, true); addMouth(g, 0, -.18, -.47, .14, false, true); for (const sx of [-1, 1]) { const a = cone(.08, 0, .4, BUGM.strep, sx*.25, .5, -.1, g, 6); a.rotation.z = -sx*.4; } }
  return { g, E, r: .55, anim(t) { b.scale.set(.5*(1 + Math.sin(t*5)*.05), .5, .5); } };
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
  const g = new T.Group(), body = new T.Mesh(capsuleGeo(.6, .9), pink ? BUGM.good2 : BUGM.good1); body.rotation.x = PI/2; g.add(body); body.castShadow = true;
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
const FOODM = { crust: gloss(0xe0a050, { roughness: .6 }), cheese: gloss(0xffd84a, { roughness: .4 }), pep: gloss(0xd8342a), green: gloss(0x3cb43a, { roughness: .5 }), greenL: gloss(0x7ad84a), stem: gloss(0x9ad87a), corn: gloss(0xffd23a), banana: gloss(0xfff2b8, { roughness: .5 }) };
function mkFood(kind) {
  const g = new T.Group();
  if (kind === 'pizza') { const w = mesh(new T.CylinderGeometry(1.6, 1.6, .22, 3, 1, false, 0, .8), FOODM.cheese, 0, 0, 0, g); w.rotation.z = PI/2; mesh(new T.TorusGeometry(1.6, .14, 6, 8, .8), FOODM.crust, 0, 0, 0, w).rotation.x = PI/2;
    for (let i = 0; i < 3; i++) { const p = mesh(new T.CylinderGeometry(.22, .22, .06, 14), FOODM.pep, .13, rr(.5, 1.2)*Math.cos(.15 + i*.22), rr(.5, 1.2)*Math.sin(.15 + i*.22), w); p.rotation.z = PI/2; p.position.set(.12, 0.0, 0); p.position.y = 0; const a = .1 + i*.25, d = .6 + i*.3; p.position.set(Math.sin(a)*d, .13, Math.cos(a)*d); p.rotation.set(0, 0, 0); } }
  else if (kind === 'broccoli') { mesh(new T.CylinderGeometry(.22, .3, 1, 10), FOODM.stem, 0, -.4, 0, g); [[0, .4, 0, .55], [.45, .2, .1, .4], [-.42, .22, .05, .42], [.1, .25, .42, .38], [-.1, .3, -.4, .4], [.2, .6, -.1, .35]].forEach(p => sph(p[3], FOODM.green, p[0], p[1], p[2], g, true)); }
  else if (kind === 'pea') { sph(.5, FOODM.greenL, 0, 0, 0, g); }
  else if (kind === 'corn') { const m = sph(.45, FOODM.corn, 0, 0, 0, g); m.scale.set(1, .8, .9); }
  else if (kind === 'banana') { const m = mesh(new T.CylinderGeometry(.8, .8, .4, 20), FOODM.banana, 0, 0, 0, g); m.rotation.x = PI/2; }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { g, r: kind === 'pizza' ? 1.4 : kind === 'broccoli' ? 1 : .6, anim(t) { g.rotation.y += .01; g.rotation.x = Math.sin(t*.8)*.3; } };
}
const VIT = [{ k: 'A', c: 0xff6a2a }, { k: 'B', c: 0xffd23a }, { k: 'C', c: 0xff9a1a }, { k: 'D', c: 0x4aa8ff }];
const VIT_G = capsuleGeo(.22, .38, 12), VIT_HALF = new T.CylinderGeometry(.225, .225, .2, 12);
function mkVit(i) {
  const v = VIT[i % 4], g = new T.Group(), c = new T.Color(v.c), m1 = gloss(v.c, { emissive: c.clone().multiplyScalar(.45) });
  const b = new T.Mesh(VIT_G, MAT.white); g.add(b); const h = new T.Mesh(VIT_HALF, m1); h.rotation.x = PI/2; h.position.z = -.12; h.scale.set(1.02, 1.6, 1.02); g.add(h);
  const glow = new T.Sprite(new T.SpriteMaterial({ map: GLOW_TEX(), color: c, transparent: true, opacity: .3, depthWrite: false, blending: T.AdditiveBlending })); glow.scale.setScalar(1.3); g.add(glow);
  return { g, r: .6, anim(t, dt) { g.rotation.y += dt*3; g.rotation.x = .5; } };
}
let _glowTex = null;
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
// nitka śluzu między dwoma punktami ściany (zwisa)
const MUCUS_M = new T.MeshPhysicalMaterial({ color: 0xf6ffd0, emissive: 0x2a3a10, transparent: true, opacity: .55, roughness: .1, clearcoat: 1 });
function mkMucus(a, b, sag) { const m = a.clone().lerp(b, .5); m.y -= sag; const c = new T.QuadraticBezierCurve3(a, m, b); const g = new T.Group(); g.add(new T.Mesh(new T.TubeGeometry(c, 24, .16, 8), MUCUS_M)); for (let i = 1; i < 6; i++) { const p = c.getPoint(i/6), d = sph(rr(.18, .3), MUCUS_M, p.x, p.y - .15, p.z, g, true); d.scale.y = 1.6; } return g; }
// strumień żółci: ujście na ścianie + świecący stożek (pulsuje, gdy tryska)
const BILE_M = new T.MeshBasicMaterial({ color: new T.Color(1.2, 1.9, .2), transparent: true, opacity: .0, depthWrite: false, blending: T.AdditiveBlending });
function mkJet(len) { const g = new T.Group(), lip = mesh(new T.TorusGeometry(.55, .25, 8, 18), gloss(0xc89a3a), 0, 0, 0, g); lip.rotation.x = PI/2;
  const c = cone(.5, 1.4, len, BILE_M.clone(), 0, len/2, 0, g, 16); return { g, cone: c, anim(t) {} }; }
