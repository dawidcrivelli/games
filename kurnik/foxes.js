'use strict';
// Kurnik — lisy. Podchodzą z każdej strony, wchodzą wg typu (przeciska się, kopie, wspina, tnie, lotnia, sprężyny, machina), na podwórku
// kradną jajka (złote najpierw) i kury (do worka) i uciekają. Każda porażka to kreskówkowy gag (GAGS), po którym lis odchodzi.
// Oś czasu lisa: kroki { d, on(F), f(F, k, dt) → true kończy krok, end(F) } w czasie gry; setTl podmienia oś (F.gen chroni przed starą).
// Pas: punkt na płocie + normalna na zewnątrz; u — odległość od płotu (+ na zewnątrz). F.free — ruch po podwórku (x, z wprost).
const FOX_START_U = 15, FOX_K = 1.05, BOSS_K = 1.45, GRAB_R = .6, FOX_MAX = 7, CLIMB = { u: .42, y0: .7, pulls: 4 }, TOP = FH - .35, GLIDE_Y = 4.5, HOLE_U = -1.3, MACH_Y = 2.2;
const LEAVE = { dizzy: 0, fast: 1, carry: 2 }, LEAVE_SP = [4.5, 7.5, 0];
const BOSS_DMG = { broom: 1, chase: 1, soak: 1, zap: 3, boom: 3, vise: 3, glove: 2, sneeze: 2, stink: 2, crash: 2 };
const foxes = [];
const CLUE_T = 1.4, DIG_T = 2.1, PEEK_T = 1.2, SHADOW_M = new T.MeshBasicMaterial({ color: 0x1a1a1a, transparent: true, opacity: .35, depthWrite: false });   // wskazówki przed sprytnym lisem: s
const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]], FRONT = 1, FOX_SIDES = [0, 2, 3];   // bez lisów od dołu ekranu (tam są przyciski)
function pickLane(side) {
  const [nx, nz] = SIDES[side];
  for (let i = 0; i < 40; i++) { const px = nx ? (nx > 0 ? FX1 : FX0) : rr(FX0 + 2, FX1 - 2), pz = nz ? (nz > 0 ? FZ1 : FZ0) : rr(FZ0 + 1.8, FZ1 - 1.8);
    if (inYard(px - nx*3.3, pz - nz*3.3) && inYard(px - nx*1.3, pz - nz*1.3)) return { px, pz, nx, nz }; }   // w środku musi być miejsce (nie kurnik)
  return { px: FX1, pz: 0, nx: 1, nz: 0 };
}
const lanePos = (F, u) => [F.L.px + F.L.nx*u, F.L.pz + F.L.nz*u];
const headingIn = F => Math.atan2(F.L.nz, -F.L.nx), headingOut = F => Math.atan2(-F.L.nz, F.L.nx);
const faceTo = (F, x, z) => { F.ang = Math.atan2(-(z - F.z), x - F.x); };
// lis na podwórku dostaje nowy pas: prostopadle do najbliższego boku płotu (stąd ucieka / odlatuje)
function relane(F) {
  const c = [[FX1 - F.x, 1, 0], [F.x - FX0, -1, 0], [FZ1 - F.z, 0, 1], [F.z - FZ0, 0, -1]].sort((a, b) => a[0] - b[0])[0];
  F.L = { px: F.x + c[1]*c[0], pz: F.z + c[2]*c[0], nx: c[1], nz: c[2] }; F.u = -c[0]; F.free = false; F.hole = false;
}
function setTl(F, tl) { F.tl = tl; F.i = 0; F.t = 0; F.gen++; }
function runTl(F, dt) {
  const g = F.gen, s = F.tl[F.i]; if (!s) return false;
  if (F.t === 0 && s.on) { s.on(F); if (F.gen !== g) return true; }
  const d = typeof s.d === 'function' ? (s.dd ??= s.d(F)) : s.d; F.t += dt;
  const done = s.f && s.f(F, Math.min(1, F.t/d), dt); if (F.gen !== g) return true;
  if (done === true || F.t >= d) { if (s.end) s.end(F); if (F.gen !== g) return true; F.i++; F.t = 0; }
  return true;
}
function prop(F, o) { scene.add(o); F.props.push(o); return o; }
const at = (o, F, u, y) => { const [x, z] = lanePos(F, u); o.position.set(x, y, z); return o; };

/* ---------- kroki ---------- */
const walkTo = (u, sp) => ({ d: F => Math.abs(F.u - u)/(sp || F.sp) + .01, on: F => { F.u0 = F.u; F.a.moving = true; F.ang = u < F.u ? headingIn(F) : headingOut(F); },
  f: (F, k) => { F.u = lerp(F.u0, u, k); }, end: F => { F.a.moving = false; } });
const wait = (d, on) => ({ d, on });
// odejście do lasu; z podwórka przez płot skokiem (chyba że tą samą dziurą, którą wszedł)
const leave = (mode = LEAVE.dizzy) => ({ d: F => (FOX_START_U + 4 - F.u)/(LEAVE_SP[mode] || F.sp*.8),
  on: F => { if (F.free) relane(F); F.a.moving = true; F.ang = headingOut(F); F.a.gait = mode === LEAVE.dizzy ? 7 : 15; ZOO.pose(F.a, mode === LEAVE.dizzy ? 'dizzy' : null);
    F.u0 = F.u; F.hop = !F.mach && F.u < -.3 && !F.hole; F.inside = false; },
  f: (F, k) => { F.u = lerp(F.u0, FOX_START_U + 4, k); F.y = F.hop ? Math.max(0, 1 - (F.u/1.3)**2)*(FH + .7) : F.mach ? MACH_Y : 0;
    F.sq = 1 - Math.abs(Math.sin(G.t*6))*.12*(F.flat ? 2 : 1);
    if (F.soot && rnd() < .05) puff(F.x, 1, F.z, 0, 1, 0, 1.2, .7, .3, .7); if (F.wet && rnd() < .3) dust(F.x, .6, F.z, 1, COL.water, .5, 8, .5); } });
const inside = () => ({ d: Infinity, on: F => { [F.x, F.z] = lanePos(F, F.u); F.free = F.inside = true; ZOO.pose(F.a, null); }, f: (F, k, dt) => brain(F, dt) });
// lot balistyczny na zewnątrz (lądowanie w toU), z obrotem; lądowanie: łup, gwiazdki, puzon
const fly = (toU, vy = 12.5, g = 11, spin = 9, on) => ({ d: 2*vy/g,
  on: F => { F.vu = (toU - F.u)/(2*vy/g); F.vy = vy; F.inside = false; on && on(F); },
  f: (F, k, dt) => { F.vy -= g*dt; F.u += F.vu*dt; F.y = Math.max(0, F.y + F.vy*dt); F.rz += dt*spin; if (F.soot && rnd() < .3) puff(F.x, F.y + .6, F.z, 0, 0, 0, .8, .5, .3, .6); },
  end: F => { F.rz = F.rx = 0; F.y = 0; F.sq = .5; S.thud(); dust(F.x, .2, F.z, 14, COL.dirt, 2.5, 9, .7); dizzy(F); MUS.sting('fail'); ZOO.pose(F.a, 'dizzy'); } });
const recover = () => ({ d: 1.4, f: (F, k) => { F.sq = lerp(.5, 1, Math.min(1, k*3)); } });
const drop = () => ({ d: .35, on: F => { F.y0 = F.y; F.rz0 = F.rz; }, f: (F, k) => { F.y = F.y0*(1 - k*k); F.rz = F.rz0*(1 - k); } });
function dizzy(F, on = true) {                    // gwiazdki krążące nad głową
  if (on && !F.stars) { F.stars = prop(F, new T.Group()); for (let i = 0; i < 4; i++) mesh(starGeo, M.star, Math.cos(i*PI/2)*.45, 0, Math.sin(i*PI/2)*.45, F.stars); }
  if (F.stars) F.stars.visible = on;
}
function charr(F) { setSkin(F.a, M.soot); F.soot = true; for (let i = 0; i < 6; i++) puff(F.x + rr(-.5, .5), 1, F.z, rr(-.3, .3), 1.4, 0, 1.6, 1.1, .25, .8); }
function spikes(F) { const g = new T.Group(); F.a.head.add(g);   // sierść dęba po prądzie
  for (let i = 0; i < 9; i++) cone(.05, 0, .38, M.soot, rr(-.18, .12), .18, rr(-.15, .15), g, 4).rotation.set(rr(-.6, .6), 0, rr(-.7, .5)); }
function shakeWire(F, amp) { const w = F.wire; if (w) { w.position.x = w.userData.x + F.L.nx*Math.sin(G.t*40)*amp; w.position.z = w.userData.z + F.L.nz*Math.sin(G.t*40)*amp; } }
const elecFlick = on => M.elec.color.setHex(on && (G.t*20 | 0) % 2 ? 0xbff6ff : 0x6a5a40);

/* =====================================================================
   WEJŚCIA: każdy typ ma swoją drogę; ulepszenia płotu zamieniają ją w gag
   ===================================================================== */
const climbUp = () => [walkTo(1.4), wait(.4, F => ZOO.pose(F.a, 'crouch')),
  { d: .3, on: F => { ZOO.pose(F.a, 'rear'); S.boing(); F.u0 = F.u; }, f: (F, k) => { F.u = lerp(F.u0, CLIMB.u, k); F.y = CLIMB.y0*k + Math.sin(k*PI)*.4; F.rz = 1.45*smooth(k); } },
  { d: 2.4, on: F => { F.wire = WIRES[F.L.nx + ',' + F.L.nz]; F.pull = -1; },          // łapa za łapą, siatka się trzęsie
    f: (F, k) => { const p = k*CLIMB.pulls, i = Math.min(CLIMB.pulls - 1, p | 0), f = p - i;
      if (i !== F.pull) { F.pull = i; burst(rr(700, 1300), .12, .3, 0, 2); burst(rr(2000, 3000), .05, .2, .08, 3); }
      F.y = CLIMB.y0 + (TOP - CLIMB.y0)*(i + smooth(Math.min(1, f/.7)))/CLIMB.pulls; F.a.moving = f < .7; F.a.gait = 16; F.rx = Math.sin(p*PI)*.22; shakeWire(F, f < .7 ? .05 : 0); },
    end: F => { F.a.moving = false; F.rx = 0; shakeWire(F, 0); } }];
const ENTER = {
  squeeze: () => [walkTo(.9), { d: .6, on: F => { if (G.up.electric) return defeat(F, 'zap'); ZOO.pose(F.a, 'crouch'); } },
    { d: 1.6, on: F => { F.u0 = F.u; S.scratch(); }, f: (F, k) => { F.u = lerp(F.u0, HOLE_U, k); F.sq = .55 + .45*Math.abs(k*2 - 1); if (rnd() < .3) dust(F.x, .2, F.z, 1, COL.dirt, 1, 6, .5); },
      end: F => { F.sq = 1; F.hole = true; } }, inside(), leave(LEAVE.carry)],
  cut: () => [walkTo(1), { d: CLUE_T, on: F => { ZOO.pose(F.a, 'crouch'); [0, .4].forEach(d => SND.play('snip', { delay: d })); },   // wskazówka: „ciach-ciach” i błysk ostrzy
      f: F => { if (rnd() < .25) { const [x, z] = lanePos(F, .6); emit(x + rr(-.2, .2), rr(.5, 1), z + rr(-.2, .2), 0, .4, 0, .5, 1, 1, 1, 0); } } },
    { d: 1.1, on: F => { if (G.up.electric) return defeat(F, 'zap'); ZOO.pose(F.a, 'swipe'); S.snip(); },
      f: F => { if (rnd() < .2) { const [x, z] = lanePos(F, 0); dust(x, rr(.3, 1.8), z, 2, COL.spark, 1.5, 6, .3); } } },
    { d: .01, on: F => { ZOO.pose(F.a, null); F.hole = true; const r = prop(F, mesh(new T.RingGeometry(.35, .5, 12), M.steel)); at(r, F, -.02, .55).rotation.y = headingOut(F) + PI/2; } },
    walkTo(HOLE_U, 1.6), inside(), leave(LEAVE.carry)],
  climb: () => [...climbUp(), { d: .01, on: F => G.up.barbed ? defeat(F, 'poke') : G.up.electric && defeat(F, 'zap') },
    { d: .6, on: F => { F.u0 = F.u; ZOO.pose(F.a, 'pounce'); }, f: (F, k) => { F.u = lerp(F.u0, HOLE_U, k); F.y = TOP*(1 - k) + Math.sin(k*PI)*.5; F.rz = 1.45*(1 - k) - Math.sin(k*PI)*.5; },
      end: F => { F.rz = 0; F.y = 0; dust(F.x, .2, F.z, 8, COL.dirt, 1.5, 9, .5); } }, inside(), leave(LEAVE.carry)],
  dig: () => [walkTo(1.6), { d: 2, on: F => { ZOO.pose(F.a, 'crouch'); S.scratch(); F.mound = prop(F, at(ell(.5, .3, .5, lam(0x7a5530), 0, 0, 0, null, 10), F, 1.2, 0)); },
      f: (F, k) => { if (k > .45 && G.up.plates) return defeat(F, 'clang'); if (rnd() < .5) dust(F.x, .2, F.z, 2, COL.dirt, 2, 9, .6); F.mound.scale.y = .3 + k; F.y = -Math.max(0, k - .5)*2.6; } },
    { d: DIG_T, on: F => { F.a.root.visible = false; F.u0 = F.u; F.ridge = prop(F, ell(.4, .25, .4, lam(0x7a5530), 0, 0, 0, null, 8)); F.mounds = 0; },   // kopczyk sunie pod ziemią, zostawia 3 kopczyki
      f: (F, k) => { F.u = lerp(F.u0, -1.8, k); at(F.ridge, F, F.u, 0); if (rnd() < .4) dust(F.x, .1, F.z, 1, COL.dirt, 1, 6, .5);
        if (k > (F.mounds + 1)/4) { F.mounds++; prop(F, at(ell(.28, .16 + F.mounds*.04, .28, lam(0x7a5530), 0, 0, 0, null, 8), F, F.u, 0)); S.scratch(); } } },
    { d: .5, on: F => { F.a.root.visible = true; F.hole = true; prop(F, at(ell(.5, .3, .5, lam(0x7a5530), 0, 0, 0, null, 10), F, F.u, 0)); dust(F.x, .3, F.z, 20, COL.dirt, 3, 9, .8); ZOO.pose(F.a, null); },
      f: (F, k) => { F.y = -1.3*(1 - k); } }, inside(), leave(LEAVE.carry)],
  glide: () => [{ d: CLUE_T, on: F => { F.shadow = prop(F, ell(1.2, .02, .5, SHADOW_M, 0, .04, 0, null, 12)); F.shadow.rotation.y = headingIn(F); F.a.root.visible = false; },   // wskazówka: cień przed lisem
      f: (F, k) => { at(F.shadow, F, lerp(F.u + 4, -3.4, k), .04); } },
    { d: 7, on: F => { F.a.root.visible = true; F.fly = true; F.glider = buildGlider(); F.a.root.add(F.glider); ZOO.pose(F.a, { rear: .1, legF: .6, legB: -.6, tail: .8 }); F.y = GLIDE_Y; F.u0 = F.u; },
      f: (F, k) => { F.u = lerp(F.u0, -3.4, k); F.y = GLIDE_Y*(1 - smooth(k)) + Math.sin(G.t*2)*.25*(1 - k); F.rx = Math.sin(G.t*1.7)*.15; at(F.shadow, F, F.u, .04); } },
    { d: .3, on: F => { F.fly = false; F.shadow.visible = false; F.a.root.remove(F.glider); F.rx = 0; dust(F.x, .3, F.z, 10, COL.dirt, 2, 9, .5); S.thud(); } }, inside(), leave(LEAVE.carry)],
  spring: () => [{ d: F => (F.u - 1.8)/F.sp, on: F => { F.springs = buildSprings(); F.a.root.add(F.springs); F.u0 = F.u; F.a.moving = false; },
      f: (F, k) => { F.u = lerp(F.u0, 1.8, k); const h = Math.abs(Math.sin(k*PI*7)); F.y = .3 + h*1.1; F.springs.scale.y = .5 + h; if (h < .08 && rnd() < .3) S.boing(); } },
    { d: .01, on: F => G.up.barbed ? defeat(F, 'snag') : rnd() < .35 && defeat(F, 'backfire') },
    { d: 1.1, on: F => { S.boing(); F.u0 = F.u; }, f: (F, k) => { F.u = lerp(F.u0, -2.4, k); F.y = .3 + Math.sin(k*PI)*(FH + 1.6); F.rz = Math.sin(k*TAU)*.4; }, end: F => { F.y = 0; F.rz = 0; dust(F.x, .2, F.z, 8, COL.dirt, 1.5, 9, .5); } },
    inside(), leave(LEAVE.carry)],
  boss: () => [walkTo(1.5), { d: 1.5, on: S.creak }, walkTo(-8.6), { d: 1.4, on: F => { bossGrab(F); } }, leave(LEAVE.carry)],
};

/* ---------- na podwórku: wybór celu (jajko > kura > gumowa kura-wabik), chwyt, powrót do dziury ---------- */
function brain(F, dt) {
  if (F.stuck > 0) { F.stuck -= dt; F.a.moving = true; F.a.gait = 24; F.jit = .03; if (F.stuck <= 0) F.jit = 0; return; }
  if (F.loot.length) { const [hx, hz] = lanePos(F, HOLE_U); if (moveTo(F, hx, hz, F.sp*.8, dt, .3)) { F.free = false; F.u = HOLE_U; return true; } return; }
  if (!valid(F.tgt) || (F.tgtT -= dt) < 0) { F.tgt = pickTarget(F); F.tgtT = 7; }
  const t = F.tgt;
  if (!t) { if (!F.wx || moveTo(F, F.wx, F.wz, F.sp*.5, dt, .3)) [F.wx, F.wz] = pickSpot(); return; }
  const o = t.E || t.B || t.D;
  if (moveTo(F, o.x, o.z, F.sp*(t.B ? 1.15 : 1), dt, t.D ? .9 : GRAB_R) && !t.D) grab(F, t);
}
const valid = t => t && (t.E ? eggs.includes(t.E) && t.E.st === 'lie' : t.B ? birds.includes(t.B) && !t.B.post : defenses.includes(t.D) && t.D.cd <= 0);
function pickTarget(F) {
  let best = null, bs = 0; const opt = (t, w, o) => { const s = w/(1 + Math.hypot(o.x - F.x, o.z - F.z)); if (s > bs) { bs = s; best = t; } };
  eggs.forEach(E => E.st === 'lie' && opt({ E }, E.gold ? 4 : 1, E));
  if (!F.disguise) birds.forEach(B => !B.post && !B.nest && opt({ B }, .7, B));
  defenses.forEach(D => D.id === 'rubber' && D.cd <= 0 && opt({ D }, 3, D));
  return best;
}
function moveTo(F, tx, tz, sp, dt, r) {
  const dx = tx - F.x, dz = tz - F.z, d = Math.hypot(dx, dz); if (d < r) { F.a.moving = false; return true; }
  F.x = clamp(F.x + dx/d*sp*dt, FX0 + .5, FX1 - .5); F.z = clamp(F.z + dz/d*sp*dt, FZ0 + .5, FZ1 - .5);
  F.ang += wrap(Math.atan2(-dz, dx) - F.ang)*Math.min(1, dt*10); F.a.moving = true; F.a.gait = 12; return false;
}
function grab(F, t) {
  F.tgt = null; F.a.jumpT = 1;
  if (t.E) { const E = t.E; eggs.splice(eggs.indexOf(E), 1); F.a.head.add(E.m); E.m.position.set(.42, -.14, 0); E.m.rotation.set(0, 0, PI/2); F.loot.push({ E }); S.squeak(); }
  else { const B = t.B; birds.splice(birds.indexOf(B), 1); hudBirds(); sackOn(F).add(B.a.root); B.a.root.position.set(0, .12, 0); B.a.root.rotation.set(0, PI, 0); B.a.root.scale.setScalar(.42);
    F.loot.push({ B }); dust(B.x, .6, B.z, 14, COL.feather, 2, 3, 1); S.squawk(); tip('sack'); }
}
function sackOn(F) { if (!F.sack) { F.sack = new T.Group(); F.sack.position.set(-.45, 1.0, 0); F.a.root.add(F.sack); ell(.3, .28, .28, M.sack, 0, 0, 0, F.sack, 10); cylY(.08, .1, M.fuse, 0, .26, 0, F.sack, 6); } F.sack.visible = true; return F.sack; }
function dropLoot(F) {                              // lis upuszcza łup: jajko spada, kura wyskakuje z worka
  for (const { E, B } of F.loot) {
    if (E) { scene.add(E.m); Object.assign(E, { x: F.x, y: 1, z: F.z, vx: rr(-1.5, 1.5), vy: 5, vz: rr(-1.5, 1.5), st: 'fly', t: 0 }); E.m.rotation.set(0, 0, 0); eggs.push(E); }
    if (B) { scene.add(B.a.root); B.x = clamp(F.x, FX0 + 1.2, FX1 - 1.2); B.z = clamp(F.z, FZ0 + 1.2, FZ1 - 1.2); Object.assign(B, { st: 'walk', flee: 1.5, hop: 0, spin: 0 }); B.a.jumpT = 1;
      birds.push(B); hudBirds(); dust(B.x, 1, B.z, 16, COL.feather, 2, 3, 1); (B.kind === 'hen' ? S.hen : S.peep)(); }
  }
  F.loot.length = 0; if (F.sack) F.sack.visible = false;
}
function lostLoot(F) {
  for (const { E, B } of F.loot) { if (E) G.lost.eggs++; if (B) { G.lost.hens++; scene.remove(B.a.root); } }
  F.loot.length = 0; if (!birds.length && (G.mode === 'play' || G.mode === 'fly')) after(2, grandmaHens);
}

/* ---------- przebieraniec: kostium kury (grzebień, dziób, pierzasta peleryna); zdemaskowany — kostium spada w chmurze piór ---------- */
function costume(F) {
  F.disguise = new T.Group(); const h = new T.Group(); F.a.head.add(h); F.mask = h;
  mesh(flatShape([[-.15, 0], [-.12, .12], [-.06, .06], [0, .17], [.06, .07], [.12, .12], [.15, 0]], .05), M.red, h, 0, .2, 0);
  cone(.07, 0, .18, lam(0xf7b62a), .36, -.02, 0, h, 6).rotation.z = -PI/2;
  F.a.root.add(F.disguise); ell(.62, .5, .46, lam(0xfff4df), -.05, .85, 0, F.disguise, 12); ell(.2, .32, .3, lam(0xfff4df), -.62, 1.05, 0, F.disguise, 8);
}
const flatShape = (pts, d) => new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(p[0], p[1]))), { depth: d, bevelEnabled: false }).translate(0, 0, -d/2);
function unmask(F) {
  if (!F.disguise) return; F.a.root.remove(F.disguise); F.a.head.remove(F.mask); F.disguise = null;
  dust(F.x, 1, F.z, 30, COL.feather, 3, 3, 1.2); S.squeak(); tip('unmask');
}

/* ---------- rekwizyty ---------- */
function buildGlider() {                            // lotnia w paski nad grzbietem
  const g = new T.Group(), wing = new T.Shape([[-1.6, 0], [1.6, 0], [0, 1.1]].map(p => new T.Vector2(p[0], p[1])));
  for (let i = 0; i < 3; i++) { const m = mesh(new T.ShapeGeometry(wing), lam([0xe8433a, 0xffd23f, 0x3a8ad8][i], { side: T.DoubleSide }), 0, 2 + i*.002, 0, g); m.rotation.set(-PI/2, 0, PI/2); m.scale.setScalar(1 - i*.3); }
  for (const s of [-1, 1]) cylY(.02, 1.1, M.steel, .1, 1.5, s*.5, g, 4).rotation.x = s*.4;
  g.scale.setScalar(.75); return g;
}
function buildSprings() { const g = new T.Group(); for (const x of [-.35, .35]) for (const z of [-.18, .18]) for (let i = 0; i < 5; i++) mesh(new T.TorusGeometry(.09, .02, 4, 10), M.spring, x, -.05 - i*.07, z, g).rotation.x = PI/2; return g; }
function buildVise() {                             // imadło ślusarskie jak z kreskówki: korpus, szczęki, śruba z korbą
  const g = new T.Group();
  box(1.4, .3, .9, M.iron, 0, .15, 0, g); box(.5, .7, .7, M.iron, -.35, .6, 0, g); box(.45, .6, .7, M.iron, .45, .55, 0, g);
  box(.08, .4, .72, M.steel, -.07, .8, 0, g); box(.08, .4, .72, M.steel, .2, .8, 0, g);
  cylX(.06, 1.3, M.steel, .9, .5, 0, g); cylZ(.04, .8, M.steel, 1.5, .5, 0, g); ell(.08, .08, .08, M.red, 1.5, .5, .42, g); ell(.08, .08, .08, M.red, 1.5, .5, -.42, g);
  return shade(g);
}
function buildGlove() {                            // rękawica bokserska na sprężynie (rośnie w +x)
  const g = new T.Group(), n = 7;
  for (let i = 0; i < n; i++) mesh(new T.TorusGeometry(.14, .025, 5, 12), M.spring, i*.12, 0, 0, g).rotation.y = PI/2;
  ell(.32, .3, .3, M.glove, n*.12 + .25, 0, 0, g); ell(.13, .12, .14, M.glove, n*.12 + .2, .05, .3, g); cylX(.2, .2, M.cuff, n*.12 - .02, 0, 0, g);
  return shade(g);
}
function twinkle(F) { S.ding(); F.a.root.visible = false; const s = mesh(starGeo, M.star, F.x, F.y, F.z);
  addFx(.9, k => { s.scale.setScalar(6*Math.sin(k*PI)); s.rotation.z += .2; s.lookAt(camera.position); }, s); }

/* =====================================================================
   GAGI: kreskówkowe porażki lisa. GAGS[k](F, D) → oś czasu; D — pułapka / wieża, która go dopadła
   ===================================================================== */
const GAGS = {
  // prąd: rentgen, iskry, zwęglony, sierść dęba, przewraca się
  zap: () => [wait(.25, F => ZOO.pose(F.a, 'rear')),
    { d: 1.9, on: () => { S.zap(); S.yelp(); }, f: F => { setSkin(F.a, (G.t*16 | 0) % 2 ? M.xray : M.xray2); F.jit = .06; elecFlick(F.u > -.3 && F.u < 1.6);
        if (rnd() < .6) dust(F.x + rr(-.4, .4), F.y + rr(.4, 1.4), F.z + rr(-.4, .4), 3, COL.spark, 3, 4, .3); },
      end: F => { F.jit = 0; elecFlick(false); charr(F); spikes(F); ZOO.pose(F.a, 'dizzy'); MUS.sting('fail'); } },
    drop(), wait(.9), { d: .45, f: (F, k) => { F.rx = k*1.4; }, end: F => dizzy(F) }, wait(1.4), { d: .4, f: (F, k) => { F.rx = 1.4*(1 - k); } }, leave()],
  // jajko-bomba: syczy lont, BUM, osmalony lis leci przez płot
  boom: (F, D) => [{ d: 1, on: F => { faceTo(F, D.x, D.z); S.hiss(); ZOO.pose(F.a, { jaw: 1, head: .3 }); }, f: () => dust(D.x, .85, D.z, 2, COL.fire, 1.5, 2, .3) },
    fly(3, 12.5, 11, 9, F => { trapFx(D, F); charr(F); S.yelp(); ZOO.pose(F.a, 'hurt'); }), recover(), leave()],
  // imadło spada z balonu: płaski jak naleśnik, gwiazdki, harmonijka
  vise: (F, D) => [wait(.6, F => { ZOO.pose(F.a, { head: 1.1, jaw: .7 }); S.whistle(); }), wait(.5, F => trapFx(D, F)),
    { d: .25, on: F => { S.thud(); G.shake = .5; S.yelp(); F.flat = true; }, f: (F, k) => { F.sq = lerp(1, .14, k); } },
    wait(1.3, F => { dizzy(F); MUS.sting('fail'); ZOO.pose(F.a, 'hurt'); }),
    { d: .7, on: () => S.squeak(), f: (F, k) => { F.sq = .14 + .86*Math.min(1, k*1.2) + Math.sin(k*30)*.12*(1 - k); } }, leave()],
  // gumowa kura: skok na wabika → rękawica na sprężynie → lis odlatuje w niebo, gwiazdka
  glove: (F, D) => [wait(.5, F => { faceTo(F, D.x, D.z); ZOO.pose(F.a, 'crouch'); }),
    { d: .3, on: F => ZOO.pose(F.a, 'pounce'), f: (F, k) => { F.y = Math.sin(k*PI)*.7; } },
    { d: 1.7, on: F => { relane(F); trapFx(D, F); S.boing(); G.shake = .3; S.yelp(); F.vu = 7; F.vy = 15; F.inside = false; ZOO.pose(F.a, 'hurt'); },
      f: (F, k, dt) => { F.vy -= 6*dt; F.u += F.vu*dt; F.y += F.vy*dt; F.rz += dt*14; F.sq = Math.max(.15, 1 - k*.9); } },
    { d: .9, on: twinkle }],
  // zraszacz: mokry lis chudnie jak patyk, trzęsie się i ucieka
  soak: (F, D) => [{ d: 1.3, on: F => { trapFx(D, F); S.spray(); ZOO.pose(F.a, 'hurt'); }, f: F => dust(F.x, 1.2, F.z, 3, COL.water, 1.5, 9, .5) },
    { d: .9, on: F => { F.thin = true; F.wet = true; setSkin(F.a, M.wet); S.yelp(); MUS.sting('fail'); }, f: F => { F.jit = .04; } }, { d: .01, on: F => { F.jit = 0; } }, leave(LEAVE.fast)],
  // pieprz: trzy wdechy i A-PSIK — lis leci ogonem do przodu za płot
  sneeze: () => [{ d: 1.3, on: F => { ZOO.pose(F.a, { head: .9, jaw: .3 }); S.inhale(); }, f: (F, k) => { F.sq = 1 + .2*Math.abs(Math.sin(k*PI*3)); } },
    fly(4, 8, 11, 0, F => { F.sq = 1; F.ang = headingIn(F); S.achoo(); ZOO.pose(F.a, 'hurt'); const [x, z] = [F.x, F.z]; dust(x, 1, z, 30, COL.pepper, 3, 2, .8); }), recover(), leave()],
  // zgniłe jajko: zielona chmura, lis mdleje na bok
  stink: () => [{ d: 1.2, on: F => { S.splat(); ZOO.pose(F.a, { head: -.3, jaw: 1 }); }, f: F => { if (rnd() < .5) puff(F.x + rr(-.4, .4), 1.2, F.z, 0, .6, 0, .9, .8, .85, .35); } },
    { d: .4, f: (F, k) => { F.rx = k*1.4; }, end: F => { dizzy(F); MUS.sting('fail'); } }, wait(1.6), { d: .4, f: (F, k) => { F.rx = 1.4*(1 - k); } }, leave()],
  // pogoń gęsi / psa: podskok z piskiem i ucieczka aż się kurzy
  chase: () => [{ d: .4, on: F => { S.yelp(); ZOO.pose(F.a, 'hurt'); }, f: (F, k) => { F.y = Math.sin(k*PI)*1.2; F.rz = Math.sin(k*PI)*.6; } },
    { d: .01, on: F => { F.rz = 0; F.y = 0; MUS.sting('fail'); } }, leave(LEAVE.fast)],
  // płyty w ziemi: kopie i trafia w beton — DZYŃ, wibruje, gwiazdki
  clang: () => [{ d: .5, on: F => { F.y = 0; S.clang(); G.shake = .2; ZOO.pose(F.a, 'hurt'); }, f: () => {}, end: F => { F.jit = 0; } },
    { d: .5, on: F => { F.jit = .08; }, end: F => { F.jit = 0; dizzy(F); MUS.sting('fail'); } }, wait(1.5), leave()],
  // drut kolczasty: kłuje na górze płotu, lis spada na plecy na zewnątrz
  poke: () => [{ d: .5, on: F => { S.yelp(); ZOO.pose(F.a, { rear: .2, jaw: 1, head: .5 }); dust(F.x, TOP + .9, F.z, 6, COL.rust, 1.2, 4, .6); }, f: (F, k) => { F.y = TOP + Math.sin(k*PI)*.35; } },
    { d: .7, on: F => { F.y0 = F.y; }, f: (F, k) => { F.y = F.y0*(1 - k*k); F.u = lerp(CLIMB.u, 1.4, k); F.rz = 1.45*(1 - k) - Math.sin(k*PI)*1.2; },
      end: F => { F.y = 0; F.rz = 0; F.sq = .6; S.thud(); dust(F.x, .2, F.z, 14, COL.dirt, 2.5, 9, .7); dizzy(F); MUS.sting('fail'); } }, recover(), leave()],
  // sprężyny + drut kolczasty: zawisa za portki, trrrach, sprężyny odbijają go daleko w las
  snag: () => [{ d: 1.6, on: F => { F.u = .05; F.y = FH - .3; S.yelp(); ZOO.pose(F.a, 'hurt'); }, f: F => { F.rz = Math.sin(G.t*10)*.3; F.a.moving = true; F.a.gait = 20; } },
    { d: .01, on: F => { S.rip(); F.a.moving = false; dust(F.x, FH, F.z, 10, COL.rust, 1.5, 6, .6); } }, fly(11, 13, 11, 6, () => S.boing()), recover(), leave()],
  // sprężyny wynalazcy strzelają w złą stronę
  backfire: () => [{ d: .4, on: F => { S.boing(); ZOO.pose(F.a, 'hurt'); }, f: (F, k) => { F.springs.scale.y = 1 + k*1.5; } }, fly(12, 14, 11, 8), recover(), leave()],
  // lotnia trafiona jajkiem: zwija się, lis spada korkociągiem
  crash: () => [{ d: 1, on: F => { S.yelp(); S.splat(); F.fly = false; }, f: (F, k) => { F.y = Math.max(0, F.y - k*.4); F.ang += .25; if (F.glider) F.glider.scale.set(1 - k*.6, 1, 1 - k*.6); },
      end: F => { F.y = 0; if (F.glider) F.a.root.remove(F.glider); S.thud(); dust(F.x, .2, F.z, 14, COL.dirt, 2.5, 9, .7); dizzy(F); MUS.sting('fail'); F.sq = .6; } }, recover(), leave()],
  // seria jajek z samolotu: lis cały w żółtku, ślizga się, kręci i zmyka
  yolk: () => [{ d: .9, on: F => { setSkin(F.a, M.rubber); S.splat(); S.yelp(); ZOO.pose(F.a, 'hurt'); }, f: (F, k) => { F.rx = Math.sin(k*PI)*1.3; F.ang += .35; F.y = Math.max(0, F.y); },
      end: F => { F.rx = 0; dizzy(F); MUS.sting('fail'); } }, wait(.5), leave(LEAVE.fast)],
  // jajo-bomba z samolotu: osmalony lis wylatuje za płot
  blast: () => [fly(4, 12.5, 11, 9, F => { F.y = Math.max(0, F.y); charr(F); S.yelp(); ZOO.pose(F.a, 'hurt'); }), recover(), leave()],
  // miotła babci: drugi raz w łeb — płasko, gwiazdki, do lasu
  broom: () => [{ d: .5, on: F => { F.sq = .45; ZOO.pose(F.a, 'hurt'); dizzy(F); MUS.sting('fail'); }, f: (F, k) => { F.sq = lerp(.45, 1, k) + Math.sin(k*25)*.1*(1 - k); } }, wait(.6), leave()],
};
// lis pokonany: upuszcza łup, traci kostium, odgrywa gag. Wielki Lis tylko traci zdrowie.
function defeat(F, kind, D) {
  if (F.busy) return false;
  if (F.boss) { bossHit(F, BOSS_DMG[kind] || 1); return true; }
  F.busy = true; F.stuck = 0; F.jit = 0; F.stun = 0; dropLoot(F); unmask(F); if (F.free) relane(F);
  F.a.moving = false; G.chased++; hudN('nFox', G.chased); setTl(F, GAGS[kind](F, D)); return true;
}
// stuknięcie: babcia wali miotłą; zwykły lis po pierwszym razie upuszcza łup i chwilę się słania, po drugim ucieka
function whack(F) {
  if (G.broomCd > 0 || F.busy) return; G.broomCd = .3; swingBroom(F);
  after(.2, () => { if (F.busy || !foxes.includes(F)) return; S.bonk(); dust(F.x, F.y + 1.2, F.z, 6, COL.gold, 1.5, 4, .4);
    if (F.boss) return bossHit(F, 1);
    if (--F.hp <= 0) return defeat(F, 'broom');
    dropLoot(F); unmask(F); F.stun = 1; F.stuck = 0; F.a.jumpT = 1; ZOO.pose(F.a, 'hurt'); S.yelp(); });
}
function swingBroom(F) {                           // miotła: kij i pęk słomy, z góry zza kadru na łeb lisa
  const g = new T.Group(), p = new T.Group(); g.add(p); cylY(.05, 2.4, M.woodD, 0, 1.2, 0, p, 6); cone(.32, .12, .8, M.straw, 0, 2.6, 0, p, 8).rotation.x = PI;
  g.position.set(F.x - .2, F.y, F.z + .9); g.rotation.y = .3;
  addFx(.55, k => { p.rotation.x = k < .35 ? lerp(-1.6, 1.25, smooth(k/.35)) : 1.25 - (k - .35)*.6; g.position.set(F.x - .2, F.y, F.z + 1.2); }, g);
}

/* ---------- Wielki Lis: drewniana machina krocząca nad płotem, z koroną; tylko zdrowie (pasek), na końcu się rozpada ---------- */
function bossInit(F) {
  F.boss = true; F.k = BOSS_K; F.L = { px: FX1, pz: .8, nx: 1, nz: 0 };                 // z prawej, środkiem podwórka — cały w kadrze
  F.y = MACH_Y; F.mach = new T.Group(); F.legs = [];
  box(2.2, .3, 1.6, M.plank, 0, MACH_Y - .15, 0, F.mach); box(2.3, .12, 1.7, M.woodD, 0, MACH_Y - .32, 0, F.mach);
  for (const [x, z] of [[.8, .6], [-.8, .6], [.8, -.6], [-.8, -.6]]) { const p = new T.Group(); p.position.set(x, MACH_Y - .3, z); F.mach.add(p); F.legs.push(p);
    box(.18, MACH_Y - .3, .18, M.wood, 0, -(MACH_Y - .3)/2, 0, p); box(.4, .12, .3, M.woodD, 0, -(MACH_Y - .3), 0, p); }
  const gear = mesh(new T.CylinderGeometry(.4, .4, .12, 10), M.steel, 0, MACH_Y - .4, .86, F.mach); gear.rotation.x = PI/2; F.gear = gear;
  cylY(.06, 1.2, M.woodD, -1, MACH_Y + .6, 0, F.mach, 5); box(.05, .5, .7, lam(0x2a2a2a), -1, MACH_Y + 1, .35, F.mach);   // czarna flaga
  F.panel = box(1.1, .95, .08, M.plank, -.6, MACH_Y + .48, .6, F.mach);   // burta zasłania worek; odpada w połowie zdrowia
  scene.add(F.mach); F.props.push(F.mach);
  const cr = new T.Group(); F.a.head.add(cr); cr.position.set(-.02, .24, 0);
  for (let i = 0; i < 5; i++) cone(.05, 0, .16, M.gold, Math.cos(i*TAU/5)*.12, .1, Math.sin(i*TAU/5)*.12, cr, 4); cylY(.14, .08, M.gold, 0, 0, 0, cr, 10);
  $('boss').hidden = false; bossBar(F);
}
const bossBar = F => { $('bossHp').style.width = Math.max(0, F.hp/F.T.hp*100) + '%'; };
function updateMachine(F) {
  const m = F.mach; m.position.set(F.x, F.y - MACH_Y, F.z); m.rotation.y = F.ang;
  F.legs.forEach((p, i) => { p.rotation.z = F.a.moving ? Math.sin(G.t*5 + (i % 2)*PI + (i > 1 ? PI : 0))*.35 : 0; }); F.gear.rotation.y += .1;
}
function bossGrab(F) {                             // przy kurniku: chwyta do dwóch kur do wielkiego worka
  const hens = birds.filter(B => !B.post).sort((A, B) => Math.hypot(A.x - F.x, A.z - F.z) - Math.hypot(B.x - F.x, B.z - F.z)).slice(0, 2);
  hens.forEach(B => grab(F, { B })); S.creak();
}
function bossHit(F, dmg) {
  if (F.busy) return; F.hp -= dmg; bossBar(F); F.jit = .12; after(.25, () => { F.jit = 0; }); dust(F.x, MACH_Y, F.z, 8, COL.wood, 2, 8, .6); S.creak();
  if (F.hp > 0) { if (F.hp <= F.T.hp/2 && F.panel) openLatch(F); return; }
  F.busy = true; dropLoot(F); G.chased++; hudN('nFox', G.chased); $('boss').hidden = true;
  F.mach.children.slice().forEach(c => {                 // machina rozlatuje się na deski
    const w = new T.Vector3(); c.getWorldPosition(w); scene.attach(c); const v = [rr(-5, 5), rr(4, 9), rr(-5, 5)], r = [rr(-8, 8), rr(-8, 8)];
    addFx(2, (k, dt) => { v[1] -= 18*dt; c.position.x += v[0]*dt; c.position.y = Math.max(.1, c.position.y + v[1]*dt); c.position.z += v[2]*dt; if (c.position.y > .1) { c.rotation.x += r[0]*dt; c.rotation.z += r[1]*dt; } }, c); });
  S.boom(); G.shake = .9; MUS.sting('win'); say('Hurra! Wielki Lis pokonany!');
  F.mach = null; setTl(F, [{ d: .6, on: F => { F.y0 = F.y; ZOO.pose(F.a, 'hurt'); }, f: (F, k) => { F.y = F.y0*(1 - k*k); F.rz = k*3; }, end: F => { F.y = 0; F.rz = 0; F.sq = .5; S.thud(); charr(F); dizzy(F); } },
    recover(), leave()]);
}

// połowa zdrowia: burta spada, widać worek z czerwonym zatrzaskiem — stuknięcie wypuszcza kury, lis zagląda do pustego worka
function openLatch(F) {
  const p = F.panel; F.panel = null; scene.attach(p); const v = [rr(-1, 1), 3, 3];
  addFx(1.5, (k, dt) => { v[1] -= 18*dt; p.position.x += v[0]*dt; p.position.y = Math.max(.1, p.position.y + v[1]*dt); p.position.z += v[2]*dt; if (p.position.y > .1) p.rotation.x += 6*dt; }, p);
  S.creak(); sackOn(F).visible = F.loot.length > 0; F.latch = ell(.09, .09, .09, M.red, 0, -.05, .3, F.sack, 8); say('Burta odpadła! Stuknij czerwony zatrzask worka!');
}
function latchTap(X, Y, R) {
  const F = foxes.find(F => F.latch && F.loot.length && !F.busy); if (!F) return false;
  F.latch.getWorldPosition(V); const [sx, sy] = toScreen(V.x, V.y, V.z); if (Math.hypot(sx - X, sy - Y) > R) return false;
  dropLoot(F); S.boing(); dust(F.x, 2, F.z, 20, COL.feather, 3, 3, 1);
  after(1.2, () => { if (F.busy) return; ZOO.pose(F.a, { head: .9 }); after(1.4, () => { if (!F.busy) ZOO.pose(F.a, null); }); MUS.sting('fail'); });   // zagląda do pustego worka
  return true;
}
// przebieraniec co kilka s rozgląda się, a spod kostiumu wystaje rudy ogon — da się go wypatrzyć
function peek(F, dt) {
  if ((F.peekT = (F.peekT ?? rr(2, 4)) - dt) > 0) { F.disguise.children[1].visible = true; return; }
  if (F.peekT < -PEEK_T) { F.peekT = rr(3, 5); return; }
  F.disguise.children[1].visible = false; F.a.head.rotation.y = Math.sin(G.t*8)*.6;
}

/* ---------- życie lisa ---------- */
function spawnFox(type, side = FOX_SIDES[rnd()*FOX_SIDES.length | 0]) {
  if (side === FRONT) side = FOX_SIDES[rnd()*FOX_SIDES.length | 0];
  const T_ = FOXES[type], a = ZOO.MK.fox(); scene.add(a.root); a.root.rotation.order = 'YZX';   // Rz unosi głowę, Rx przewraca na bok — w układzie lisa
  const F = { type, T: T_, a, L: pickLane(side), u: FOX_START_U, y: 0, x: 0, z: 0, ang: 0, rz: 0, rx: 0, sq: 1, i: 0, t: 0, gen: 0, tl: [],
    hp: T_.hp, sp: T_.sp, k: FOX_K, loot: [], props: [], stun: 0, stuck: 0 };
  F.ang = headingIn(F); [F.x, F.z] = lanePos(F, F.u);
  if (T_.disguise) costume(F); if (type === 'boss') bossInit(F);
  F.tl = ENTER[T_.how](F); foxes.push(F); bellRing(F); if (tip('fox_' + type)) say(T_.say); return F;
}
function endFox(F) {
  if (F.loot.length) lostLoot(F);
  scene.remove(F.a.root); F.props.forEach(p => scene.remove(p)); foxes.splice(foxes.indexOf(F), 1); if (F.boss) $('boss').hidden = true;
}
function fleeAll() { foxes.forEach(F => { if (F.busy) return; F.busy = true; dropLoot(F); unmask(F); F.stuck = 0; setTl(F, [leave(LEAVE.fast)]); }); }
const V = V3();
function updateFox(F, dt) {
  if (F.stun > 0) { F.stun -= dt; F.a.moving = false; if (F.stun <= 0) ZOO.pose(F.a, null); }
  else if (!runTl(F, dt)) return endFox(F);
  const a = F.a; ZOO.anim(a, dt);
  if (!F.free) [F.x, F.z] = lanePos(F, F.u);
  F.inside = !F.busy && (F.free || F.u < 0);
  const j = F.jit || 0; a.root.position.set(F.x + rr(-j, j), F.y, F.z + rr(-j, j)); a.root.rotation.set(F.rx, F.ang, F.rz);
  const k = F.k; a.root.scale.set(k*(1 + (1 - F.sq)*.6), k*F.sq*(F.thin ? 1.15 : 1), k*(1 + (1 - F.sq)*.8)*(F.thin ? .5 : 1));   // spłaszczony = szerszy, mokry = chudy
  if (F.stars) { a.head.getWorldPosition(V); F.stars.position.set(V.x, V.y + .45*k, V.z); F.stars.rotation.y += dt*5; }
  if (F.sack) F.loot.forEach(({ B }) => B && (B.a.root.rotation.z = Math.sin(G.t*14)*.25));   // kura wierci się w worku
  if (F.mach) updateMachine(F);
  if (F.disguise && !F.busy) peek(F, dt);
}
