'use strict';
// Kurnik — obrona. Ulepszenia (G.up: drut kolczasty, pastuch, płyty, ziarno, złota grzęda) zmieniają wejścia lisów w gagi.
// Pułapki (miejsca przy płocie) strzelają, gdy lis podejdzie, i ładują się (cd). Wieże (rogi) celują w lisa w zasięgu.
// Wieże z załogą (DEFS.crew) biorą kury na posterunek. BUILD[id](D) — model; z D = null tylko ikona karty.
const RUBBER = { k: .85, box: .3, y: .52, hop: .14, hz: 3.4 };   // gumowa kura: skala, skrzynka, wysokość na sprężynie, podskok, tempo
const TRAP = { rubber: { r: 1.1, cd: 10, gag: 'glove' }, bomb: { r: 1, cd: 12, gag: 'boom' }, vise: { r: 1.3, cd: 12, gag: 'vise' }, sprinkler: { r: 2.3, cd: 8, gag: 'soak' }, glue: { r: 1, cd: 10, stuck: 5 } };
const TOWER = { goose: { r: 7, cd: 5, sp: 5.5 }, dog: { r: 8, cd: 4, sp: 6.5 }, rooster: { r: 9, cd: 1 }, pepper: { r: 6.5, cd: 5 }, catapult: { r: 13, cd: 4.5 }, tesla: { r: 6.5, cd: 4, n: 3 } };
const VISE_Y = 7, SHOT_SP = { pepper: 9, egg: 8 };
const defenses = [], shots = [];
const pepperM = lam(0xb5341c), rotM = lam(0x9be05a), copperM = pho(0xd0743a, { metalness: .7, roughness: .35 }), glueM = pho(0xe0a020, { roughness: .2, metalness: .1 });

/* ---------- modele obron ---------- */
function shed(g, w, h, d, door) {                  // budka z daszkiem dwuspadowym i ciemnym wejściem
  box(w, h, d, M.plank, 0, h/2, 0, g); for (const s of [-1, 1]) box(w + .2, .07, d*.62, M.roof, 0, h + d*.2, s*d*.27, g).rotation.x = s*.75;
  box(door, door*1.1, .04, lam(0x2a1a0c), 0, door*.55, d/2 + .01, g);
}
const BUILD = {
  rubber: D => {                                   // zabawka-pułapka: gumowa kura na sprężynie w skrzynce (od razu widać, że to nie żywa kura)
    const g = new T.Group(), a = ZOO.MK.hen(), bob = new T.Group(); setSkin(a, M.rubber); a.root.scale.setScalar(BIRD_K*RUBBER.k); a.root.rotation.y = -PI/2;
    box(.62, RUBBER.box, .62, M.plank, 0, RUBBER.box/2, 0, g); box(.66, .06, .66, M.woodD, 0, RUBBER.box, 0, g);
    for (let i = 0; i < 4; i++) mesh(new T.TorusGeometry(.12, .025, 5, 12), M.iron, 0, RUBBER.box + .04 + i*.06, 0, g).rotation.x = PI/2;
    bob.position.y = RUBBER.y; bob.add(a.root); g.add(bob);
    if (D) { D.dec = a; D.bob = bob; D.glove = buildGlove(); D.glove.position.y = .6; D.glove.visible = false; g.add(D.glove); } return g; },
  bomb: () => { const g = new T.Group(); mesh(eggGeo, M.egg, 0, .36, 0, g).scale.set(.3, .38, .3); cylY(.025, .25, M.fuse, 0, .82, 0, g, 5); ell(.05, .05, .05, M.star, 0, .96, 0, g); return g; },
  vise: D => { const g = new T.Group(), h = D ? VISE_Y : 1.3, v = buildVise(); cylY(.05, .4, M.woodD, 0, .2, 0, g, 5);
    cylY(.01, h, lam(0xffffff), 0, h/2, 0, g, 3); v.scale.setScalar(.5); v.position.y = h - .4; g.add(v); const b = ell(.55, .65, .55, M.balloon, 0, h + .9, 0, g, 14);
    if (D) { D.vise = v; D.balloon = b; D.vy = h - .4; } return g; },
  sprinkler: D => { const g = new T.Group(), hd = new T.Group(); cylY(.06, .5, M.steel, 0, .25, 0, g, 6); hd.position.y = .55; g.add(hd);
    cylX(.03, .7, M.steel, 0, 0, 0, hd, 5); for (const s of [-1, 1]) ell(.07, .05, .07, lam(0x3a8ad8), s*.35, 0, 0, hd);
    mesh(new T.TorusGeometry(.35, .05, 5, 14), lam(0x3faa4a), .4, .05, .2, g).rotation.x = PI/2; if (D) D.head = hd; return g; },
  glue: D => { const g = new T.Group(), p = cylY(.75, .04, glueM, 0, .03, 0, g, 18); p.scale.z = .75;
    const c = cylY(.18, .32, M.red, .55, .18, .35, g, 10); c.rotation.z = PI/2; cylY(.17, .02, M.steel, .72, .18, .35, g, 10).rotation.z = PI/2; if (D) D.puddle = p; return g; },
  goose: D => { const g = new T.Group(); shed(g, 1.1, .7, .9, .45); const a = ZOO.MK.goose(); if (D) D.ani = a; else { a.root.position.set(.3, 0, .9); a.root.rotation.y = -PI/2; g.add(a.root); } return g; },
  dog: D => { const g = new T.Group(); shed(g, 1.2, .8, 1, .5); const a = ZOO.MK.dog(); a.root.scale.setScalar(.8); if (D) D.ani = a; else { a.root.position.set(.3, 0, 1); a.root.rotation.y = -PI/2; g.add(a.root); } return g; },
  rooster: D => { const g = new T.Group(), h = 1.8;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cylY(.07, h, M.woodD, sx*.45, h/2, sz*.45, g, 6);
    box(1.2, .12, 1.2, M.plank, 0, h, 0, g); const a = ZOO.MK.rooster(); a.root.scale.setScalar(.75); a.root.position.y = h + .06; a.root.rotation.y = -PI/2; g.add(a.root);
    const l = new T.Group(); l.position.set(.4, h + .45, .3); g.add(l); cylZ(.15, .3, M.steel, 0, 0, .08, l); mesh(new T.ConeGeometry(1.6, 9, 16, 1, true), M.beam, 0, 0, 4.6, l).rotation.x = -PI/2;
    if (D) { D.ani = a; D.lamp = l; } return g; },
  pepper: D => { const g = new T.Group(), b = new T.Group(); box(.9, .25, .6, M.woodD, 0, .35, 0, g); for (const s of [-1, 1]) cylZ(.3, .1, M.wood, 0, .3, s*.36, g, 12);
    b.position.y = .6; g.add(b); cylX(.22, 1.1, pepperM, .3, 0, 0, b, 12); cylX(.26, .12, M.steel, .85, 0, 0, b, 12); ell(.25, .25, .25, pepperM, -.25, 0, 0, b, 10);
    ell(.25, .3, .25, M.sack, -.6, .3, .3, g, 8); if (D) D.barrel = b; return g; },
  catapult: D => { const g = new T.Group(), arm = new T.Group(); box(1.3, .15, .7, M.wood, 0, .3, 0, g); for (const s of [-1, 1]) { cylZ(.22, .1, M.woodD, .45, .22, s*.4, g, 10); cylZ(.22, .1, M.woodD, -.45, .22, s*.4, g, 10); box(.12, .8, .12, M.woodD, 0, .7, s*.3, g); }
    arm.position.set(0, 1, 0); g.add(arm); box(1.4, .1, .1, M.wood, -.3, 0, 0, arm); const c = cylY(.2, .15, M.wood, -1, .1, 0, arm, 10); mesh(eggGeo, rotM, -1, .25, 0, arm).scale.set(.15, .19, .15);
    arm.rotation.z = -.35; if (D) { D.arm = arm; } return g; },
  tesla: D => { const g = new T.Group(); box(.9, .3, .9, M.concrete, 0, .15, 0, g); cylY(.14, 2.6, M.steel, 0, 1.6, 0, g, 8);
    for (let i = 0; i < 6; i++) mesh(new T.TorusGeometry(.28 - i*.02, .05, 6, 14), copperM, 0, .7 + i*.3, 0, g).rotation.x = PI/2;
    ell(.42, .42, .42, M.steel, 0, 3.1, 0, g, 14); if (D) D.top = 3.1; return g; },
};
const ICON_ONLY = {                                 // ikony ulepszeń
  barbed: () => { const g = new T.Group(); cylY(.08, 1.2, M.post, 0, .6, 0, g); for (let i = 0; i < 5; i++) mesh(new T.TorusGeometry(.3, .03, 4, 10), M.steel, (i - 2)*.15, 1.2, 0, g).rotation.y = PI/2; return g; },
  electric: () => { const g = new T.Group(); cylY(.08, 1.2, M.post, 0, .6, 0, g); box(.14, .14, .14, M.ins, .12, .9, 0, g);
    mesh(flatShape([[0, .6], [.3, .6], [.12, .3], [.32, .3], [-.05, -.2], [.06, .15], [-.12, .15]], .08), M.ins, .35, .6, .1, g); return g; },
  plates: () => { const g = new T.Group(); box(1.2, .12, .8, M.concrete, 0, .06, 0, g); box(1.2, .12, .8, M.concrete, .1, .2, .1, g).rotation.y = .2; return g; },
  feed: () => { const g = new T.Group(); box(1.2, .3, .45, M.wood, 0, .15, 0, g); box(1.1, .12, .35, M.straw, 0, .3, 0, g); return g; },
  gold: () => { const g = new T.Group(); mesh(eggGeo, M.gold, 0, .3, 0, g).scale.set(.3, .38, .3); return g; },
};
const ICONS = {};
function makeIcons() { for (const id in DEFS) if (!ICONS[id]) try { ICONS[id] = ikonaModelu((BUILD[id] || ICON_ONLY[id])(null), { ry: -.6, rx: .3 }); } catch (e) { ICONS[id] = ''; } }

/* ---------- kupno ---------- */
function popIn(o) { addFx(.5, k => { const s = k < .7 ? smooth(k/.7)*1.15 : 1.15 - (k - .7)/.3*.15; o.scale.setScalar(Math.max(.01, s)); }); }
function buyUp(id) {
  G.up[id] = true; const o = FENCE_UP[id]; if (o) o.visible = true; S.build();
  if (id === 'electric') for (let i = 0; i < 30; i++) after(i*.04, () => dust(rr(FX0, FX1), rr(.5, 1.5), rnd() < .5 ? FZ0 : FZ1, 3, COL.spark, 2, 4, .4));
  else if (o) for (let i = 0; i < 20; i++) dust(rr(FX0, FX1), .5, rnd() < .5 ? FZ0 : FZ1, 2, COL.gold, 2, 5, .6);
}
function place(id, slot) {
  const def = DEFS[id], D = { id, def, slot, x: slot.x, z: slot.z, cd: 0, crew: [], st: 'idle' };
  D.obj = BUILD[id](D); D.obj.position.set(slot.x, 0, slot.z); scene.add(shade(D.obj)); slot.def = D; popIn(D.obj);
  if (D.ani && !D.ani.root.parent) { D.hx = slot.x + .3; D.hz = slot.z + 1.1; D.ani.root.position.set(D.hx, 0, D.hz); D.ani.root.rotation.y = D.ang = -PI/2; scene.add(shade(D.ani.root)); }
  if (def.crew) D.crew = assignCrew(D, def.crew, slot.x, slot.z);
  defenses.push(D); S.build(); dust(slot.x, .5, slot.z, 24, COL.wood, 2.5, 8, .7); puff(slot.x, .6, slot.z, 0, 1, 0, 1, 1.4, .95, .85);
  return D;
}
function clearDefenses() {
  defenses.forEach(D => { scene.remove(D.obj); if (D.ani && !D.obj.getObjectById(D.ani.root.id)) scene.remove(D.ani.root); D.crew.forEach(B => { B.post = null; }); D.slot.def = null; });
  defenses.length = 0; shots.forEach(s => scene.remove(s.m)); shots.length = 0;
  for (const k in FENCE_UP) FENCE_UP[k].visible = false;
}

/* ---------- działanie ---------- */
const alive = F => !F.busy && F.a.root.visible;
function nearest(x, z, r, ok = () => true) { let b = null, bd = r; for (const F of foxes) if (alive(F) && ok(F)) { const d = Math.hypot(F.x - x, F.z - z); if (d < bd) { bd = d; b = F; } } return b; }
function updateDefenses(dt) {
  for (const D of defenses) { D.cd = Math.max(0, D.cd - dt); (TRAP[D.id] ? updTrap : TOWER_UPD[D.id])(D, dt); }
  for (let i = shots.length - 1; i >= 0; i--) if (updShot(shots[i], dt)) shots.splice(i, 1);
}
function updTrap(D) {
  const P = TRAP[D.id], c = D.cd/P.cd;                       // c: 1 tuż po strzale → 0 gotowa
  if (D.id === 'rubber') { D.dec.root.scale.y = BIRD_K*RUBBER.k*Math.max(.15, 1 - c*1.4); const b = c ? 0 : Math.abs(Math.sin(G.t*RUBBER.hz + D.x)); D.bob.position.y = RUBBER.y + b*RUBBER.hop; D.bob.rotation.z = c ? 0 : Math.sin(G.t*RUBBER.hz*.5 + D.x)*.15; if (D.glove.visible && c < .7) { D.glove.scale.x = Math.max(.01, (c - .55)/.15); D.glove.visible = c > .56; } }
  else if (D.id === 'bomb') { D.obj.visible = c < .2; if (c > 0) D.obj.scale.setScalar(1 - c*5); }
  else if (D.id === 'vise') D.vise.visible = c < .05;
  else if (D.id === 'sprinkler') D.head.rotation.y += c > .8 ? .5 : 0;
  else if (D.id === 'glue') D.puddle.scale.set(1 - c*.5, 1, .75*(1 - c*.5));
  if (D.cd > 0) return;
  const F = nearest(D.x, D.z, P.r, F => F.inside && !F.fly); if (!F) return;
  if (P.stuck) { if (F.boss) return; F.stuck = P.stuck; D.cd = P.cd; trapFx(D, F); return; }
  if (F.boss) { trapFx(D, F); bossHit(F, BOSS_DMG[P.gag]); D.cd = P.cd; }
  else if (defeat(F, P.gag, D)) D.cd = P.cd;
}
// widowiskowa część pułapki (gag lisa woła ją w chwili trafienia)
function trapFx(D, F) {
  if (D.id === 'rubber') { D.glove.visible = true; D.glove.scale.x = .01; D.glove.rotation.y = Math.atan2(-(F.z - D.z), F.x - D.x); addFx(.12, k => { D.glove.scale.x = Math.max(.01, k); }); }
  else if (D.id === 'bomb') { S.boom(); G.shake = .7; D.obj.visible = false; const f = mesh(new T.SphereGeometry(1, 16, 12), M.flash.clone(), D.x, .8, D.z);
    addFx(.6, k => { f.scale.setScalar(.5 + k*5); f.material.opacity = 1 - k; }, f); dust(D.x, .8, D.z, 60, COL.fire, 6, 6, 1); for (let i = 0; i < 8; i++) puff(D.x + rr(-1, 1), 1, D.z + rr(-1, 1), rr(-1, 1), rr(1, 3), 0, 2, 2, .2, .9); }
  else if (D.id === 'vise') { D.vise.visible = false; const v = shade(buildVise()); v.scale.setScalar(.75); const y0 = D.vy, x = F.x, z = F.z;   // spada pół sekundy, leży, znika w obłoku
    addFx(3, k => { const f = Math.min(1, k*6); v.position.set(x, lerp(y0, .02, f*f), z); if (k > .9 && rnd() < .3) puff(x, .4, z, 0, 1, 0, .6, .8, .9, .7); }, v); }
  else if (D.id === 'sprinkler') addFx(1.3, () => { const dx = F.x - D.x, dz = F.z - D.z; for (let i = 0; i < 4; i++) emit(D.x, .6, D.z, dx*rr(.9, 1.3), rr(3, 5), dz*rr(.9, 1.3), .6, .55, .8, 1, 9); });
  else if (D.id === 'glue') { S.splat(); dust(F.x, .2, F.z, 12, [.9, .65, .15], 1.5, 8, .5); }
}
// goniec (gęś, pies): wybiega do lisa na podwórku, przegania go do płotu i wraca do budy
function updChaser(D, dt) {
  const P = TOWER[D.id], a = D.ani, F = D.F; let tx = D.hx, tz = D.hz, sp = P.sp;
  if (D.st === 'idle') { const f = D.cd <= 0 && nearest(D.hx, D.hz, P.r, F => F.inside && !F.fly); if (f) { D.F = f; D.st = 'go'; (D.id === 'dog' ? S.bark : S.honk)(); } }
  else if (D.st === 'go') { if (!foxes.includes(F) || F.busy) D.st = 'home'; else { tx = F.x; tz = F.z;
      if (Math.hypot(F.x - a.root.position.x, F.z - a.root.position.z) < .9) { defeat(F, 'chase'); D.st = F.boss ? 'home' : 'escort'; (D.id === 'dog' ? S.bark : S.honk)(); } } }
  else if (D.st === 'escort') { if (!foxes.includes(F) || F.u > -.8) D.st = 'home'; else { const [hx, hz] = lanePos(F, F.u - .9); tx = hx; tz = hz; sp = 8; if (rnd() < dt*2) (D.id === 'dog' ? S.bark : S.honk)(); } }
  const p = a.root.position, dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
  if (d > .15) { p.x += dx/d*Math.min(d, sp*dt); p.z += dz/d*Math.min(d, sp*dt); D.ang += wrap(Math.atan2(-dz, dx) - D.ang)*Math.min(1, dt*10); a.moving = true; }
  else { a.moving = false; if (D.st === 'home') { D.st = 'idle'; D.F = null; D.cd = P.cd; } D.ang += wrap(-PI/2 - D.ang)*Math.min(1, dt*3); }
  a.gait = D.st === 'idle' ? 10 : 18; a.root.rotation.y = D.ang;
  if (a.neck) a.neck.rotation.z = lerp(a.neck.rotation.z, D.st === 'go' ? -1 : -.15, dt*6);           // gęś wyciąga szyję
  if (a.tongue) a.tongue.scale.y = .14*(1 + Math.sin(G.t*20)*.3);
  ZOO.anim(a, dt);
}
const TOWER_UPD = {
  goose: updChaser, dog: updChaser,
  // kogut z reflektorem: snop szuka lisów, przebierańców demaskuje (pianie)
  rooster: (D, dt) => { ZOO.anim(D.ani, dt); const F = nearest(D.x, D.z, TOWER.rooster.r);
    const want = F ? Math.atan2(-(F.z - D.z), F.x - D.x) - PI/2 : Math.sin(G.t*.6)*1.2; D.lamp.rotation.y += wrap(want - D.lamp.rotation.y)*Math.min(1, dt*4);
    if (D.cd > 0) return; const M_ = nearest(D.x, D.z, TOWER.rooster.r, F => F.disguise); if (M_) { unmask(M_); S.crow(); D.ani.jumpT = 1; D.cd = TOWER.rooster.cd; } },
  // działko z pieprzem: obraca lufę, strzela chmurką pieprzu
  pepper: (D, dt) => { const F = nearest(D.x, D.z, TOWER.pepper.r, F => !F.fly);
    if (F) D.barrel.rotation.y += wrap(Math.atan2(-(F.z - D.z), F.x - D.x) - D.barrel.rotation.y)*Math.min(1, dt*8);
    if (F && D.cd <= 0) { shoot(D, F, 'pepper', .9); D.cd = TOWER.pepper.cd; S.launch(); D.barrel.position.x = -.15; addFx(.3, k => { D.barrel.position.x = -.15*(1 - k); }); } },
  // katapulta: zgniłe jajo po łuku, także w lotników
  catapult: D => { if (D.cd > 0) { D.arm.rotation.z = lerp(-.35, 1.1, Math.max(0, D.cd/TOWER.catapult.cd*3 - 2)); return; }
    const F = nearest(D.x, D.z, TOWER.catapult.r, F => F.fly) || nearest(D.x, D.z, TOWER.catapult.r); if (!F) return;
    shoot(D, F, 'egg', 2); D.cd = TOWER.catapult.cd; S.launch(); },
  // wieża Tesli: piorun naraz w kilka lisów
  tesla: D => { if (rnd() < .05) dust(D.x + rr(-.3, .3), D.top + rr(-.3, .3), D.z + rr(-.3, .3), 1, COL.spark, 1, 0, .2);
    if (D.cd > 0) return; const hit = foxes.filter(F => alive(F) && Math.hypot(F.x - D.x, F.z - D.z) < TOWER.tesla.r).slice(0, TOWER.tesla.n); if (!hit.length) return;
    hit.forEach(F => { bolt(V3(D.x, D.top, D.z), V3(F.x, F.y + .7*F.k, F.z)); defeat(F, 'zap'); }); S.bolt(); D.cd = TOWER.tesla.cd; },
};
function shoot(D, F, kind, y) {
  const m = kind === 'pepper' ? ell(.22, .22, .22, pepperM, 0, 0, 0, scene, 8) : mesh(eggGeo, rotM, 0, 0, 0, scene); if (kind === 'egg') m.scale.set(.2, .26, .2);
  const d = Math.hypot(F.x - D.x, F.z - D.z); shots.push({ m, F, kind, x0: D.x, y0: y, z0: D.z, t: 0, d: Math.max(.3, d/SHOT_SP[kind]), h: kind === 'egg' ? 2 + d*.3 : .4 });
}
function updShot(s, dt) {                          // pocisk naprowadza się na lisa, po łuku; na końcu trafienie albo plask
  s.t += dt; const k = Math.min(1, s.t/s.d), F = s.F, y1 = F.y + .7*F.k;
  s.m.position.set(lerp(s.x0, F.x, k), lerp(s.y0, y1, k) + Math.sin(k*PI)*s.h, lerp(s.z0, F.z, k)); s.m.rotation.z += dt*8;
  if (rnd() < .5) emit(s.m.position.x, s.m.position.y, s.m.position.z, 0, .3, 0, .4, ...(s.kind === 'pepper' ? COL.pepper : COL.stink), 0);
  if (k < 1) return false;
  scene.remove(s.m); dust(s.m.position.x, s.m.position.y, s.m.position.z, 20, s.kind === 'pepper' ? COL.pepper : COL.stink, 2.5, 6, .6);
  if (s.kind === 'egg') { S.splat(); for (let i = 0; i < 4; i++) puff(F.x, y1, F.z, rr(-.5, .5), .8, rr(-.5, .5), 1.2, .7, .9, .35); }
  if (foxes.includes(F) && !F.busy) defeat(F, s.kind === 'pepper' ? 'sneeze' : F.fly ? 'crash' : 'stink');
  return true;
}
const UP_Y = V3(0, 1, 0);
function bolt(a, b) {                              // zygzak z cienkich walców, miga i znika
  const g = new T.Group(), n = 6; let p = a.clone();
  for (let i = 1; i <= n; i++) { const q = a.clone().lerp(b, i/n); if (i < n) q.add(V3(rr(-.4, .4), rr(-.3, .3), rr(-.4, .4)));
    const d = q.clone().sub(p), m = mesh(G_CYL, M.xray, 0, 0, 0, g); m.position.copy(p).add(q).multiplyScalar(.5); m.scale.set(.06, d.length(), .06); m.quaternion.setFromUnitVectors(UP_Y, d.normalize()); p = q; }
  addFx(.4, k => { g.visible = (k*20 | 0) % 2 === 0; }, g);
}
const G_CYL = new T.CylinderGeometry(1, 1, 1, 5);
