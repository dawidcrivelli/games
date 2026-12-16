// Steampunk army units for a tile map (1 world unit = 1 tile), chunky toy-like proportions that stay readable as pixel art:
// big wheels, big smokestacks, big helmets. Every model faces +x, stands at y = 0, fits in about 0.85 × 0.85.
// buildSteamUnit(kind, tm) → THREE.Group; kind: rifle | sapper | scout | tank | dread | mortar | tesla | wagon | flak | gunship | ornith
//   tm (team materials): { hull, hullD, acc, accD, trim, coat, pants, helmet, flag }
//   userData: { smoke: [Vector3 local stack tops], muzzle: Vector3 local, fly: hover height (air), anim(t, moving) — stepped
//   animation at 8–12 fps (wheels, legs, gears, propellers, wings, coil sparks) }
// Static parts are baked into one mesh per material; moving parts stay as small separate groups.
// wymaga: lib/3d/three.js, lib/3d/shapes.js (mesh, box, cylX, cylY, cylZ, cone, ell, bake),
//         models/steam-town.js (gearWheel, _bakeNode), palette M (toon materials)
'use strict';
// spoked wheel, axis along z
function spokeWheel(r, w, spokes, rim, hub) {
  const g = new T.Group();
  const t = new T.Mesh(new T.TorusGeometry(r * .88, r * .14, 5, 14), rim); t.scale.z = w / (r * .28); g.add(t);
  cylZ(r * .22, w * 1.3, hub, 0, 0, 0, g, 8);
  for (let i = 0; i < spokes; i++) { const s = box(r * 1.6, r * .1, w * .5, hub, 0, 0, 0, g); s.rotation.z = i / spokes * Math.PI; }
  return g;
}
// caterpillar track along x at side z: rubber band + road wheels; returns { g, wheels:[] }
function trackUnit(len, h, z, wheelN, tm) {
  const g = new T.Group(), wheels = [];
  const band = rbox(len, h, .14, M.rubber, 0, h / 2, z, g, h * .45);
  for (let i = 0; i < wheelN; i++) {
    const w = new T.Group(); w.position.set(-len / 2 + h * .45 + i * (len - h * .9) / (wheelN - 1), h * .45, z + (z > 0 ? .075 : -.075)); g.add(w);
    cylZ(h * .34, .03, M.brassR, 0, 0, 0, w, 8); box(h * .5, h * .08, .035, M.soot, 0, 0, 0, w);
    wheels.push(w);
  }
  return { g, wheels };
}
function rivets(p, x0, x1, y, z, n, mat) { for (let i = 0; i < n; i++) ell(.018, .018, .018, mat, x0 + (x1 - x0) * i / (n - 1), y, z, p, 5); }
function soldier(p, tm, o = {}) {
  // returns { g, legL, legR, armR } — chibi soldier ~0.95 tall with a big pith helmet
  const g = new T.Group(); p.add(g);
  const legL = new T.Group(), legR = new T.Group(); legL.position.set(0, .26, -.07); legR.position.set(0, .26, .07); g.add(legL, legR);
  box(.1, .24, .09, tm.pants, 0, -.12, 0, legL); box(.14, .07, .1, M.leather, .02, -.23, 0, legL);
  box(.1, .24, .09, tm.pants, 0, -.12, 0, legR); box(.14, .07, .1, M.leather, .02, -.23, 0, legR);
  // coat (flared), belt, buttons, epaulettes
  box(.22, .3, .28, tm.coat, 0, .4, 0, g); box(.25, .1, .3, tm.coat, 0, .29, 0, g);
  box(.235, .04, .295, M.leather, 0, .32, 0, g); box(.03, .04, .05, tm.trim, .12, .32, 0, g);
  for (let i = 0; i < 3; i++) ell(.016, .016, .016, tm.trim, .113, .46 - i * .06, 0, g, 5);
  box(.12, .04, .07, tm.trim, 0, .55, -.16, g); box(.12, .04, .07, tm.trim, 0, .55, .16, g);
  // backpack / bedroll
  box(.12, .2, .22, o.pack || M.canvas, -.17, .44, 0, g); cylZ(.05, .26, M.khaki, -.17, .57, 0, g, 6);
  // head: face, moustache, goggles on a big helmet
  ell(.12, .12, .12, M.skin, .02, .7, 0, g, 10);
  box(.03, .025, .1, M.leather, .13, .67, 0, g);
  const hel = o.helmet || 'pith';
  if (hel === 'pith') {
    const h = ell(.17, .13, .17, tm.helmet, .0, .76, 0, g, 10); h.scale.y = .11;
    cylY(.22, .025, tm.helmet, .0, .75, 0, g, 12);
    cylY(.02, .06, tm.trim, 0, .9, 0, g, 6); ell(.025, .025, .025, tm.trim, 0, .94, 0, g, 6);
    box(.02, .03, .2, M.leather, .1, .8, 0, g);
  } else {
    const h = ell(.16, .12, .16, tm.helmet, .0, .77, 0, g, 10); h.scale.y = .1;
    cylY(.17, .03, tm.helmet, 0, .76, 0, g, 12);
  }
  for (const z of [-.05, .05]) { cylX(.035, .04, M.brassR, .14, .79, z, g, 8); cylX(.026, .045, M.glass, .15, .79, z, g, 8); }
  // arm holding the weapon
  const armR = new T.Group(); armR.position.set(.02, .5, .17); g.add(armR);
  box(.08, .2, .08, tm.coat, .03, -.06, 0, armR); ell(.045, .045, .045, M.skin, .09, -.15, 0, armR, 6);
  return { g, legL, legR, armR };
}
function buildSteamUnit(k, tm) {
  const out = new T.Group(), st = new T.Group(), anims = [], smoke = [];
  let muzzle = new T.Vector3(.4, .4, 0), fly = 0;
  const A = (o, f) => { anims.push({ o, f }); return o; };
  const step = (t, fps) => Math.floor(t * fps);
  if (k === 'rifle' || k === 'sapper') {
    const sap = k === 'sapper';
    const s = soldier(st, tm, { helmet: sap ? 'round' : 'pith', pack: sap ? M.leather : M.canvas });
    // rifle (long) or carbine + dynamite bundle
    const gun = new T.Group(); gun.position.set(.13, -.12, 0); s.armR.add(gun);
    box(.42, .035, .035, M.wood, .1, 0, 0, gun); cylX(.014, .26, M.iron, .38, .02, 0, gun, 5); box(.06, .05, .04, M.brassD, -.08, -.02, 0, gun);
    if (sap) {
      for (let i = 0; i < 3; i++) cylY(.025, .16, M.red, -.22, .46, -.06 + i * .05, s.g, 6);
      box(.03, .02, .17, M.leather, -.22, .5, 0, s.g);
      const pick = box(.02, .3, .02, M.wood, -.2, .58, .1, s.g); pick.rotation.x = .5; box(.12, .03, .03, M.steel, -.2, .72, .17, s.g);
      s.g.scale.set(1.08, 1.02, 1.12);
    }
    muzzle = new T.Vector3(.48, .4, .17);
    // legs and arm are animated: soldier group stays static except these
    const legs = [s.legL, s.legR];
    out.userData.walk = true;
    st.remove(s.g); const body = new T.Group(); body.add(s.g); st.add(body);
    // bake body without the legs/arm (those animate)
    s.g.remove(s.legL); s.g.remove(s.legR);
    const lL = s.legL, lR = s.legR; lL.position.y = .26; lR.position.y = .26;
    A(lL, (t, mv) => { lL.rotation.z = mv ? [.45, 0, -.45, 0][step(t, 10) % 4] : 0; });
    A(lR, (t, mv) => { lR.rotation.z = mv ? [-.45, 0, .45, 0][step(t, 10) % 4] : 0; });
    if (sap) { lL.scale.set(1.08, 1.02, 1.12); lR.scale.set(1.08, 1.02, 1.12); lL.position.z *= 1.12; lR.position.z *= 1.12; }
  } else if (k === 'scout') {
    // steam velocipede: huge front wheel, little rear wheel, boiler on the back, Gatling on the bars
    const fw = A(spokeWheel(.3, .06, 6, M.rubber, M.brassR), (t, mv) => { fw.rotation.z = -step(t, 12) * (mv ? .5 : .06); }); fw.position.set(.14, .3, 0);
    const rw = A(spokeWheel(.13, .05, 4, M.rubber, M.brassR), (t, mv) => { rw.rotation.z = -step(t, 12) * (mv ? 1.1 : .12); }); rw.position.set(-.3, .13, 0);
    box(.46, .04, .04, M.brassR, -.08, .34, 0, st).rotation.z = .35;
    box(.04, .3, .04, M.brass, .14, .45, 0, st);
    cylX(.11, .22, tm.hull, -.26, .34, 0, st, 10); cylX(.115, .03, tm.trim, -.16, .34, 0, st, 10); cylX(.115, .03, tm.trim, -.36, .34, 0, st, 10);
    cylY(.04, .24, M.soot, -.32, .54, 0, st, 6); cylY(.055, .04, M.brassR, -.32, .66, 0, st, 6); smoke.push(new T.Vector3(-.32, .7, 0));
    box(.16, .03, .1, M.leather, -.05, .5, 0, st);
    // rider
    box(.14, .22, .18, tm.coat, -.04, .62, 0, st); ell(.09, .09, .09, M.skin, -.02, .8, 0, st, 8);
    const h = ell(.11, .07, .11, tm.helmet, -.03, .86, 0, st, 8); h.scale.y = .07;
    for (const z of [-.04, .04]) cylX(.028, .03, M.glass, .07, .82, z, st, 6);
    box(.16, .05, .05, tm.coat, .07, .66, .08, st);
    // gatling
    const gat = A(new T.Group(), (t, mv) => { gat.rotation.x = step(t, 12) * .3 * (out.userData.firing ? 3 : 0); }); gat.position.set(.32, .58, 0);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; cylX(.012, .24, M.iron, 0, Math.cos(a) * .035, Math.sin(a) * .035, gat, 4); }
    cylX(.05, .05, M.brassR, -.1, 0, 0, gat, 8);
    box(.04, .12, .04, M.brass, .2, .5, 0, st);
    muzzle = new T.Vector3(.48, .58, 0);
  } else if (k === 'tank' || k === 'dread') {
    const big = k === 'dread', L = big ? .92 : .76, Wd = big ? .36 : .29;
    const tr = [trackUnit(L, big ? .24 : .2, -Wd, big ? 5 : 4, tm), trackUnit(L, big ? .24 : .2, Wd, big ? 5 : 4, tm)];
    tr.forEach(t => { st.add(t.g); t.wheels.forEach(w => { st.remove(w); }); });
    const wheels = tr.flatMap(t => t.wheels);
    wheels.forEach(w => { const q = A(w, (tt, mv) => { q.rotation.z = -step(tt, 10) * (mv ? .7 : 0); }); });
    const hy = big ? .24 : .2;
    rbox(L * .9, big ? .22 : .18, Wd * 2 - .02, tm.hull, 0, hy + (big ? .1 : .08), 0, st, .05);
    box(L * .94, .04, Wd * 2 + .16, tm.hullD, 0, hy + .02, 0, st);                // track guards
    rivets(st, -L * .4, L * .4, hy + (big ? .21 : .17), Wd + .005, big ? 7 : 5, M.brassR);
    rivets(st, -L * .4, L * .4, hy + (big ? .21 : .17), -Wd - .005, big ? 7 : 5, M.brassR);
    box(L * .3, .04, Wd * 1.2, tm.acc, L * .25, hy + (big ? .21 : .17), 0, st);   // team stripe
    // boiler + stacks at the back
    cylY(.1, big ? .28 : .2, M.copperR, -L * .32, hy + .3, 0, st, 10);
    const stacks = big ? [[-L * .36, -.12], [-L * .36, .12]] : [[-L * .36, 0]];
    for (const [x, z] of stacks) {
      const h = big ? .42 : .34;
      cylY(.045, h, M.soot, x, hy + .2 + h / 2 + .1, z, st, 7); cone(.05, .075, .07, M.soot, x, hy + .3 + h, z, st, 7);
      cylY(.055, .035, M.brassR, x, hy + .3 + h * .6, z, st, 7);
      smoke.push(new T.Vector3(x, hy + .36 + h, z));
    }
    // turret with cannon and wind-up key
    const ty = hy + (big ? .3 : .24);
    const tur = new T.Group(); tur.position.set(big ? .1 : .06, ty, 0); st.add(tur);
    rbox(big ? .4 : .32, big ? .18 : .15, big ? .34 : .28, tm.hull, 0, big ? .09 : .075, 0, tur, .05);
    box(big ? .42 : .34, .03, big ? .36 : .3, tm.trim, 0, .02, 0, tur);
    const barrels = big ? [-.06, .06] : [0];
    for (const z of barrels) { cylX(big ? .045 : .04, big ? .5 : .42, M.ironR, big ? .42 : .34, big ? .1 : .08, z, tur, 8); cylX(big ? .06 : .052, .06, tm.trim, big ? .66 : .55, big ? .1 : .08, z, tur, 8); }
    cylY(.05, .04, tm.trim, -.02, big ? .2 : .17, 0, tur, 8);                     // hatch
    box(.06, .05, .03, M.glass, .12, .12, .145, tur);
    const key = A(new T.Group(), (t) => { key.rotation.x = step(t, 6) * Math.PI / 4; });
    key.position.set((big ? .1 : .06) - .2, ty + .1, 0);
    box(.1, .03, .03, M.brassR, -.04, 0, 0, key); box(.03, .12, .03, M.brassR, -.09, 0, 0, key); ell(.03, .03, .03, M.brassR, -.09, .07, 0, key, 6); ell(.03, .03, .03, M.brassR, -.09, -.07, 0, key, 6);
    if (big) {   // secondary gun pod and pipes
      const pod = cylY(.07, .08, tm.hull, -.12, ty + .04, -.22, st, 8); cylX(.02, .2, M.iron, -.02, ty + .06, -.22, st, 6);
      for (const z of [-.3, .3]) cylX(.025, L * .7, M.copperR, 0, hy + .06, z * 1.05, st, 6);
    }
    muzzle = new T.Vector3((big ? .1 : .06) + (big ? .7 : .6), ty + (big ? .1 : .08), 0);
  } else if (k === 'mortar') {
    const w1 = A(spokeWheel(.2, .06, 6, M.rubber, M.brassR), (t, mv) => { w1.rotation.z = -step(t, 10) * (mv ? .7 : 0); }); w1.position.set(-.05, .2, -.26);
    const w2 = A(spokeWheel(.2, .06, 6, M.rubber, M.brassR), (t, mv) => { w2.rotation.z = -step(t, 10) * (mv ? .7 : 0); }); w2.position.set(-.05, .2, .26);
    cylZ(.025, .56, M.iron, -.05, .2, 0, st, 6);
    rbox(.6, .1, .34, tm.hull, 0, .32, 0, st, .03);
    box(.4, .05, .06, M.wood, -.38, .14, 0, st).rotation.z = .3;                   // trail
    box(.12, .14, .3, tm.hullD, .2, .26, 0, st);
    // fat mortar barrel at 50°
    const b = new T.Group(); b.position.set(.06, .42, 0); b.rotation.z = .85; st.add(b);
    cylX(.1, .34, M.ironR, .12, 0, 0, b, 10); cylX(.12, .06, tm.trim, .28, 0, 0, b, 10); cylX(.11, .05, tm.trim, .02, 0, 0, b, 10);
    ell(.12, .12, .12, M.iron, -.04, 0, 0, b, 8);
    cylY(.07, .16, M.copperR, -.22, .44, -.1, st, 8); cylY(.03, .2, M.soot, -.22, .6, -.1, st, 6); smoke.push(new T.Vector3(-.22, .72, -.1));
    box(.1, .08, .1, M.wood, -.2, .4, .12, st);                                   // shell crate
    muzzle = new T.Vector3(.06 + Math.cos(.85) * .34, .42 + Math.sin(.85) * .34, 0);
  } else if (k === 'tesla') {
    const wl = [[-.24, -.27], [.22, -.27], [-.24, .27], [.22, .27]].map(([x, z]) => { const w = A(spokeWheel(.14, .05, 4, M.rubber, M.copperR), (t, mv) => { w.rotation.z = -step(t, 10) * (mv ? 1 : 0); }); w.position.set(x, .14, z); return w; });
    rbox(.72, .14, .44, tm.hull, 0, .26, 0, st, .03);
    box(.74, .03, .46, tm.trim, 0, .34, 0, st);
    // the coil: copper windings, insulator rings, sphere on top
    cylY(.08, .4, M.copperR, .02, .56, 0, st, 10);
    for (let i = 0; i < 4; i++) cylY(.12 - i * .015, .03, M.white, .02, .4 + i * .1, 0, st, 10);
    const top = new T.Mesh(new T.TorusGeometry(.13, .04, 6, 14), M.brassR); top.rotation.x = Math.PI / 2; top.position.set(.02, .8, 0); st.add(top);
    ell(.09, .09, .09, M.glow, .02, .84, 0, st, 10);
    for (const z of [-.16, .16]) { cylY(.05, .14, M.glass, -.24, .42, z, st, 8); cylY(.055, .02, M.brassR, -.24, .5, z, st, 8); }
    out.userData.spark = new T.Vector3(.02, .86, 0);
    muzzle = new T.Vector3(.02, .86, 0);
  } else if (k === 'wagon') {
    const wl = [[.26, -.25, .15], [-.22, -.25, .17], [.26, .25, .15], [-.22, .25, .17]].map(([x, z, r]) => { const w = A(spokeWheel(r, .06, 6, M.rubber, M.brassR), (t, mv) => { w.rotation.z = -step(t, 10) * (mv ? .8 : 0); }); w.position.set(x, r, z); return w; });
    box(.74, .06, .42, M.woodL, 0, .26, 0, st);
    // front boiler
    cylX(.12, .3, tm.hull, .2, .4, 0, st, 10); cylX(.13, .03, tm.trim, .34, .4, 0, st, 10); cylX(.125, .03, tm.trim, .08, .4, 0, st, 10);
    cylY(.035, .26, M.soot, .28, .62, 0, st, 6); cone(.04, .065, .06, M.soot, .28, .76, 0, st, 6); smoke.push(new T.Vector3(.28, .8, 0));
    box(.12, .18, .32, tm.acc, -.02, .4, 0, st); box(.13, .03, .33, tm.trim, -.02, .5, 0, st);
    // cargo under a canvas hood, crates and a barrel
    const hood = new T.Mesh(new T.CylinderGeometry(.18, .18, .34, 8, 1, false, 0, Math.PI), M.canvas); hood.rotation.z = Math.PI / 2; hood.rotation.y = 0; hood.position.set(-.24, .3, 0); hood.rotation.set(0, Math.PI / 2, Math.PI / 2); hood.rotation.set(Math.PI / 2, 0, Math.PI / 2); st.add(hood);
    box(.12, .1, .1, M.wood, -.3, .34, .16, st); cylY(.05, .1, M.woodL, -.14, .34, .17, st, 8);
    box(.36, .02, .02, M.leather, -.24, .48, 0, st);
  } else if (k === 'flak') {
    const tr = [trackUnit(.7, .18, -.27, 4, tm), trackUnit(.7, .18, .27, 4, tm)];
    tr.forEach(t => st.add(t.g));
    tr.flatMap(t => t.wheels).forEach(w => { w.parent.remove(w); const q = A(w, (tt, mv) => { q.rotation.z = -step(tt, 10) * (mv ? .7 : 0); }); });
    rbox(.66, .16, .5, tm.hull, 0, .26, 0, st, .04); box(.7, .03, .64, tm.hullD, 0, .19, 0, st);
    box(.2, .03, .3, tm.acc, -.18, .35, 0, st);
    // rotating mount with four pom-pom barrels pointing up-forward
    const m = new T.Group(); m.position.set(.04, .36, 0); st.add(m);
    cylY(.16, .06, tm.trim, 0, .03, 0, m, 10);
    box(.08, .26, .36, tm.hull, -.04, .2, 0, m);                                  // gun shield
    const bar = new T.Group(); bar.position.set(.02, .2, 0); bar.rotation.z = .7; m.add(bar);
    for (const [y, z] of [[.03, -.07], [.03, .07], [-.05, -.07], [-.05, .07]]) { cylX(.022, .36, M.ironR, .2, y, z, bar, 6); cylX(.03, .05, M.brassR, .36, y, z, bar, 6); }
    for (const z of [-.18, .18]) cylZ(.06, .06, M.brassR, -.08, .16, z, m, 8);   // ammo drums
    muzzle = new T.Vector3(.04 + .06 + Math.cos(.7) * .4, .56 + Math.sin(.7) * .4, 0);
  } else if (k === 'gunship') {
    fly = .62;
    const env = ell(.46, .17, .17, tm.hull, 0, .3, 0, st, 14);
    for (const x of [-.22, .02, .24]) { const rg = cylX(.17 * Math.sqrt(1 - (x / .46) ** 2) + .006, .05, tm.acc, x, .3, 0, st, 14); }
    ell(.1, .1, .1, tm.trim, .4, .3, 0, st, 8);
    // fins
    box(.14, .02, .3, tm.accD, -.42, .3, 0, st); box(.14, .26, .02, tm.accD, -.42, .32, 0, st);
    // gondola with bomb rack
    box(.36, .1, .16, M.woodL, .02, .07, 0, st); box(.38, .03, .18, tm.trim, .02, .12, 0, st);
    for (const x of [-.1, .14]) box(.015, .12, .015, M.iron, x, .17, .06, st), box(.015, .12, .015, M.iron, x, .17, -.06, st);
    for (const z of [-.04, .04]) ell(.03, .05, .03, M.soot, .02, 0, z, st, 6);
    box(.05, .05, .1, M.glass, .2, .1, 0, st);
    const prop = A(new T.Group(), (t) => { prop.rotation.x = step(t, 12) * Math.PI / 3; }); prop.position.set(-.22, .07, 0);
    box(.02, .2, .04, M.wood, 0, 0, 0, prop); box(.02, .04, .2, M.wood, 0, 0, 0, prop);
    cylX(.025, .08, M.brassR, -.18, .07, 0, st, 6);
    smoke.push(new T.Vector3(-.12, .14, .08));
    muzzle = new T.Vector3(.02, -.02, 0);
  } else if (k === 'ornith') {
    fly = .7;
    // brass teardrop fuselage with glass canopy and a tail fan
    const body = ell(.3, .11, .11, tm.hull, 0, .2, 0, st, 10);
    ell(.09, .07, .07, M.glass, .14, .28, 0, st, 8);
    cone(.06, .02, .26, tm.hullD, -.34, .22, 0, st, 6).rotation.z = Math.PI / 2;
    box(.12, .02, .2, tm.acc, -.44, .22, 0, st); box(.1, .14, .02, tm.acc, -.44, .27, 0, st);
    cylX(.11, .03, tm.trim, .04, .2, 0, st, 10);
    for (const z of [-.05, .05]) cylX(.015, .16, M.iron, .32, .16, z, st, 4);       // rocket tubes
    // two pairs of flapping wings (canvas on wooden ribs)
    for (const s of [-1, 1]) {
      const wing = A(new T.Group(), (t) => { wing.rotation.x = s * [.5, .1, -.35, .1][step(t, 10) % 4]; }); wing.position.set(.02, .26, s * .08);
      const m = box(.26, .015, .42, M.canvas, 0, 0, s * .22, wing); box(.03, .03, .46, M.wood, .1, 0, s * .23, wing); box(.02, .02, .4, M.wood, -.04, 0, s * .2, wing);
      box(.14, .016, .2, tm.acc, .02, .004, s * .36, wing);
    }
    muzzle = new T.Vector3(.4, .16, 0);
  }
  out.add(bake(st));
  for (const a of anims) { const p = a.o.parent; if (p && p !== out) p.remove(a.o); const b = _bakeNode(a.o); out.add(b); a.o = b; }
  // re-point animation closures at the baked copies
  const fns = anims.map(a => ({ o: a.o, f: a.f }));
  out.userData.smoke = smoke; out.userData.muzzle = muzzle; out.userData.fly = fly;
  out.userData.anim = (t, mv) => { for (const a of fns) a.f.call(null, t, mv, a.o); };
  out.userData.parts = fns;
  return out;
}
