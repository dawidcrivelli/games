'use strict';
// Kurnik — sceneria. Gospodarstwo rośnie z każdą nocą: DECOR[i] widoczne od nocy i (stogi, studnia, ogródek ze strachem na wróble,
// staw, wiatrak, stodoła z jabłoniami, lampki i słoneczniki, wieżyczki „Alcatraz” na finał); liście żółkną na ostatnich nocach.
// Bonus „Nocny lot” ma własną dolinę (flight.js) — tu tylko ją pokazujemy zamiast gospodarstwa.
// setLook(noc) lub setLook(LOOK_FLIGHT); updateScenery(dt) — wiatrak, flagi, migające lampki.
const LOOK_FLIGHT = -1;
const LEAVES = [[0x3f8f3a, 0x5aa848], [0x3f8f3a, 0x5aa848], [0x3f8f3a, 0x5aa848], [0x478f36, 0x6aa840], [0x5a9a30, 0x8aa83a], [0x6a9a2a, 0xb0a030], [0x8a8a28, 0xd08a2a], [0x9a6a20, 0xd0502a]];
const SC = { water: pho(0x3a7ab8, { roughness: .15, metalness: .2 }), stone: lam(0x9a968c), stone2: lam(0x7e7a72), barn: lam(0xb83a2a), cabbage: lam(0x7ac04a), apple: lam(0xe0302a), sun: lam(0xffc82a), cloth: lam(0x3a6ab8),
  bulb: [0xff5a5a, 0xffd23f, 0x5aff8a, 0x5ab8ff].map(c => new T.MeshBasicMaterial({ color: c })), flag: lam(0xe8433a, { side: T.DoubleSide }) };
const DECOR = [], ANIM = { blades: null, flags: [], lights: null };
const placed = (g, x, z, ry = 0) => { const b = shade(bake(g)); b.position.set(x, 0, z); b.rotation.y = ry; b.visible = false; scene.add(b); return b; };

function buildDecor() {
  // noc 2: stogi siana i kopka z widłami
  { const g = new T.Group(); for (const [x, z] of [[0, 0], [1.3, .4], [.6, 1.3]]) { cylZ(.55, 1, M.straw, x, .55, z, g, 12); for (const s of [-.3, .3]) cylZ(.57, .06, M.woodD, x, .55, z + s, g, 12); }
    cone(1.3, 0, 2.2, M.straw, -1.8, 1.1, -.6, g, 10); cylY(.03, 1.8, M.woodD, -1, .9, .3, g, 4).rotation.z = .4; DECOR[1] = [placed(g, -12, -7.5, .4)]; }
  // noc 3: studnia z daszkiem i wiadrem
  { const g = new T.Group(); for (let i = 0; i < 10; i++) { const a = i*TAU/10; box(.4, .7, .25, i % 2 ? SC.stone : SC.stone2, Math.cos(a)*.62, .35, Math.sin(a)*.62, g).rotation.y = -a; }
    mesh(new T.CircleGeometry(.5, 14), SC.water, 0, .5, 0, g).rotation.x = -PI/2; for (const s of [-1, 1]) cylY(.06, 1.6, M.woodD, s*.7, 1.1, 0, g, 6);
    for (const s of [-1, 1]) box(1.8, .06, .7, M.roof, 0, 2.05, s*.3, g).rotation.x = s*.6; cylX(.07, 1.4, M.wood, 0, 1.5, 0, g, 6); cylY(.15, .25, M.steel, 0, 1.1, 0, g, 8);
    DECOR[2] = [placed(g, 9.8, -7.6)]; }
  // noc 4: ogródek warzywny z płotkiem i strachem na wróble
  { const g = new T.Group(); for (let r = 0; r < 3; r++) { box(3.6, .2, .7, lam(0x6a4a2a), 0, .1, r*1 - 1, g); for (let i = 0; i < 6; i++) r === 1
      ? cone(.07, 0, .3, M.leaf, -1.5 + i*.6, .35, 0, g, 5) : ell(.22, .18, .22, SC.cabbage, -1.5 + i*.6, .3, r - 1, g, 8); }
    for (let i = 0; i < 9; i++) box(.08, .55, .08, M.plank, -2 + i*.5, .27, 1.7, g); box(4.2, .06, .04, M.plank, 0, .42, 1.7, g);
    const s = new T.Group(); s.position.set(2.6, 0, 0); g.add(s); cylY(.05, 2.2, M.woodD, 0, 1.1, 0, s, 5); cylX(.04, 1.6, M.woodD, 0, 1.6, 0, s, 5);
    box(.7, .7, .35, SC.cloth, 0, 1.45, 0, s); ell(.22, .24, .22, M.straw, 0, 2.1, 0, s, 8); cylY(.32, .04, M.straw, 0, 2.3, 0, s, 12); cylY(.16, .25, M.straw, 0, 2.42, 0, s, 10);
    DECOR[3] = [placed(g, -3, -9.6)]; }
  // noc 5: staw z trzciną, liśćmi lilii i pomostem
  { const g = new T.Group(), w = mesh(new T.CircleGeometry(2.4, 24), SC.water, 0, .03, 0, g); w.rotation.x = -PI/2; w.scale.y = .65; w.receiveShadow = true;
    for (let i = 0; i < 14; i++) { const a = rr(0, TAU); cylY(.03, rr(.6, 1.1), M.leaf2, Math.cos(a)*2.5, .45, Math.sin(a)*1.6, g, 4); }
    for (let i = 0; i < 5; i++) cylY(.22, .02, M.leaf, rr(-1.3, 1.3), .05, rr(-.7, .7), g, 10); box(.8, .08, 1.8, M.plank, -1.6, .25, .9, g);
    DECOR[4] = [placed(g, 11.5, 3.2)]; }
  // noc 6: wiatrak na wzgórzu (śmigła kręcą się)
  { const g = new T.Group(); ell(5, 1.6, 4, M.hill, 0, -.6, 0, g, 14); cylY(1.2, 4, M.plank, 0, 2.6, 0, g, 8); cone(1.5, 0, 1.6, M.roof, 0, 5.4, 0, g, 8);
    box(.5, .9, .05, M.woodD, 0, 1.2, 1.15, g); const b = placed(g, -16, -15, .5);
    const bl = new T.Group(); bl.position.set(-16 + Math.sin(.5)*1.4, 4.5, -15 + Math.cos(.5)*1.4); bl.rotation.y = .5; for (let i = 0; i < 4; i++) { const p = new T.Group(); p.rotation.z = i*PI/2; bl.add(p);
      box(.12, 2.6, .05, M.woodD, 0, 1.3, 0, p); box(.55, 2, .03, M.white, .3, 1.5, 0, p); } bl.visible = false; scene.add(shade(bl)); ANIM.blades = bl; DECOR[5] = [b, bl]; }
  // noc 7: czerwona stodoła i jabłonie z jabłkami
  { const g = new T.Group(); box(4, 2.6, 3, SC.barn, 0, 1.3, 0, g); const gab = new T.Shape([[-1.55, 0], [1.55, 0], [0, 1.3]].map(p => new T.Vector2(p[0], p[1])));
    for (const s of [-1, 1]) mesh(new T.ExtrudeGeometry(gab, { depth: .1, bevelEnabled: false }), SC.barn, s*2 - (s > 0 ? .1 : 0), 2.6, 0, g).rotation.y = PI/2;
    for (const s of [-1, 1]) box(4.3, .1, 2, M.roof, 0, 3.3, s*.78, g).rotation.x = s*.7; box(1.4, 1.8, .06, M.white, 0, .9, 1.52, g);
    for (const s of [-1, 1]) box(.1, 2.2, .08, SC.barn, 0, .9, 1.56, g).rotation.z = s*.66;
    const t = new T.Group(); for (const [x, z] of [[0, 0], [2.2, 1], [-1.8, 1.4]]) { cylY(.15, 1.4, M.trunk, x, .7, z, t, 6); ell(1, .85, 1, M.leaf2, x, 1.9, z, t, 10);
      for (let i = 0; i < 7; i++) { const a = rr(0, TAU); ell(.1, .1, .1, SC.apple, x + Math.cos(a)*.85, rr(1.6, 2.3), z + Math.sin(a)*.85, t, 6); } }
    DECOR[6] = [placed(g, 3.5, -12.5), placed(t, -12.5, 2.5)]; }
  // noc 7 też: kolorowe lampki na płocie i słoneczniki przed kurnikiem
  { const g = new T.Group(); [[FX0, FZ0, FX1, FZ0], [FX1, FZ0, FX1, FZ1], [FX0, FZ0, FX0, FZ1]].forEach(([x0, z0, x1, z1]) => { const L = Math.hypot(x1 - x0, z1 - z0);
      for (let t = .3; t < L; t += .6) ell(.07, .09, .07, SC.bulb[(t/.6 | 0) % 4], x0 + (x1 - x0)*t/L, FH + .3 - Math.sin(t*PI/2 % PI)*.15, z0 + (z1 - z0)*t/L, g, 6); });
    for (let i = 0; i < 7; i++) { const x = FX0 + .5 + i*.7; cylY(.03, 1.5, M.leaf, x, .75, FZ1 + .5, g, 4); ell(.22, .22, .06, SC.sun, x, 1.55, FZ1 + .55, g, 10); ell(.1, .1, .07, M.woodD, x, 1.55, FZ1 + .6, g, 8); }
    const b = ANIM.lights = shade(bake(g)); b.visible = false; scene.add(b); DECOR[6].push(b); }
}
// finał (Wielki Lis): kamienne wieżyczki z flagami w tylnych rogach płotu (przednie zasłaniałyby podwórko) — kurnik jak twierdza
function buildTurrets() {
  const out = []; for (const [x, z] of [[FX0 - .6, FZ0 - .6], [FX1 + .6, FZ0 - .6]]) {
    const g = new T.Group(); cylY(.75, 3.6, SC.stone, 0, 1.8, 0, g, 10); for (let i = 0; i < 6; i++) { const a = i*TAU/6; box(.32, .4, .32, SC.stone2, Math.cos(a)*.62, 3.8, Math.sin(a)*.62, g); }
    cylY(.03, 1.4, M.woodD, 0, 4.3, 0, g, 4); const b = placed(g, x, z), f = mesh(new T.PlaneGeometry(.8, .45, 6, 1), SC.flag, x + .4, 4.75, z); f.visible = false; ANIM.flags.push(f); out.push(b, f); }
  return out;
}

buildDecor(); DECOR[7] = buildTurrets();

function setLook(night) {
  const fl_ = night === LOOK_FLIGHT, n = fl_ ? NIGHTS.length - 1 : night;
  [FARM.coop, FARM.fence, FARM.forest, watch].forEach(o => { o.visible = !fl_; }); Object.values(WIRES).forEach(w => { w.visible = !fl_; });
  VALLEY.visible = fl_; ground.visible = yard.visible = !fl_;
  DECOR.forEach((list, i) => list && list.forEach(o => { o.visible = !fl_ && i <= n; }));
  const [a, b] = LEAVES[n]; M.leaf.color.setHex(a); M.leaf2.color.setHex(b);
}
function updateScenery(dt) {
  if (ANIM.blades && ANIM.blades.visible) ANIM.blades.rotation.z += dt*.8;
  ANIM.flags.forEach((f, i) => { if (!f.visible) return; const p = f.geometry.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k) + .4; p.setZ(k, Math.sin(G.t*6 + x*5 + i)*.08*x); } p.needsUpdate = true; });
  if (ANIM.lights.visible && isNight(skyK)) SC.bulb.forEach((m, i) => { m.color.setHSL(i/4, 1, .5 + .25*Math.sin(G.t*3 + i*1.6)); });
}
