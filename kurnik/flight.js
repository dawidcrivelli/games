'use strict';
// Kurnik — bonus „Call of Chicken: Nocto” (nocny lot): 3 misje nad górską doliną z kilkoma zagrodami. Samolot krąży nad wybranym miejscem (sam leci
// do zagrożonej zagrody, strzałki na brzegu ekranu pokazują resztę), obraz w noktowizji z delikatnymi zakłóceniami (szum, pasy,
// migotanie, prześwietlenie od wybuchów, burza). Lisy z lasu biegną do zagród, kopią, szybują na lotniach, porywają kury do worka;
// trafiony lis upuszcza kurę, która wraca do zagrody. Broń: seria jajek, jajo-bomba, chmura pieprzu, imadło z nieba.
// Lisy i kury lotu są osobne (raiders, flock) — nie mieszają się z płotem zwykłych nocy.
const LOTS = [
  { name: 'Dolina', pens: 3, len: 100, gap: [2.4, 1.1], pack: [1, 2], fronts: 1, swap: 20, weap: ['gun', 'bomb'], boss: [],
    types: { rudy: 6, szybki: 2, kopacz: 2, zloty: .5 } },
  { name: 'Burza', pens: 4, len: 110, gap: [2.1, 1], pack: [1, 3], fronts: 2, swap: 17, weap: ['gun', 'bomb', 'pepper'], boss: [80], storm: true,
    types: { rudy: 5, szybki: 3, kopacz: 3, lotnik: 2, gruby: 1, zloty: .5 } },
  { name: 'Lisi szturm', pens: 5, len: 120, gap: [1.9, .85], pack: [1, 3], fronts: 2, swap: 14, weap: ['gun', 'bomb', 'pepper', 'vise'], boss: [45, 80, 100],
    types: { rudy: 5, szybki: 4, kopacz: 3, lotnik: 3, gruby: 2, zloty: .6 } },
];
// fronts: ile zagród naraz atakują lisy (reszta ma spokój); swap: co ile sekund lisy zmieniają cel — gracz nadąża, kamera obejmuje wszystkie atakowane
const FLY = { R: 26, H: 31, fov: 34, edge: 60, henK: 1.25, foxK: 1.25, max: 22, manual: 6, stars: [.7, .9], valley: 46, zoomD: 25, zoomMax: 1.5, stuff: .9, bombTip: 4 };
const WEAP = { gun: { cd: .1, r: 1.3, t: .3, dmg: 1 }, bomb: { cd: 2, r: 3, t: .8, dmg: 3 }, pepper: { cd: 3.5, r: 3.5, t: .6, dmg: 2, cloud: 3 }, vise: { cd: 5, r: 2.6, t: .7, dmg: 6 } };
const RAID = { rudy: { hp: 1, sp: 4 }, szybki: { hp: 1, sp: 6.5, k: .9 }, kopacz: { hp: 1, sp: 3.5, dig: true }, lotnik: { hp: 1, sp: 5, glide: true },
  gruby: { hp: 3, sp: 2.6, k: 1.4, carry: 2 }, zloty: { hp: 1, sp: 7, gold: true, worth: 5 }, wielki: { hp: 14, sp: 2, k: 2.4, carry: 3, boss: true } };
const PENS = [{ x: -15, z: -8, w: 9, d: 7, style: 'stone', hens: 5 }, { x: 13, z: -11, w: 9, d: 7, style: 'wood', hens: 5 }, { x: 0, z: 10, w: 10, d: 7, style: 'palisade', hens: 5 },
  { x: -18, z: 11, w: 8, d: 7, style: 'wood', hens: 4 }, { x: 18, z: 7, w: 8, d: 7, style: 'stone', hens: 4 }];
const AIM_HELP = 2.6, GLIDE_H = 6, DIG_Y = -.45, PEN_H = 1.2, GRAB = .9;
// lis w noktowizji: jasny, ale z cieniowaniem (widać kształt, nie biała plama)
const hotM = new T.MeshLambertMaterial({ color: 0xc0c0c0, emissive: 0x505050, depthTest: false, transparent: true }), warmM = new T.MeshBasicMaterial({ color: 0x6a6a6a, depthTest: false, transparent: true, opacity: .9 });
const fl = { on: false, lot: 0, L: null, next: 0, weap: 'gun', cd: {}, fire: false, aim: V3(), sx: 0, sy: 0, hits: [], clouds: [], hum: null, bossI: 0, pens: [],
  focus: V3(), focusT: V3(), zoom: 1, zoomT: 1, hot: [], swapT: 0, manualT: 0, total: 0, noiseT: 0, flash: 0, glitch: 0, boltT: 8 };
const raiders = [], flock = [];
const ray = new T.Raycaster(), groundP = new T.Plane(V3(0, 1, 0), 0), ndc = new T.Vector2();
const vh = (x, z) => { const r = Math.hypot(x, z*1.15) - FLY.valley; return r <= 0 ? 0 : (r*.35)**1.6*.6 + Math.sin(x*.2)*Math.cos(z*.17)*Math.min(1, r/10)*1.5; };
const inPen = (P, x, z, m = 0) => Math.abs(x - P.x) < P.w/2 + m && Math.abs(z - P.z) < P.d/2 + m;

/* =====================================================================
   DOLINA: teren z łagodnymi stokami, rzeka z mostkiem, droga, zagrody (kamień / deski / palisada) z bacówkami, las, skały, szczyty
   ===================================================================== */
const VALLEY = new T.Group(); VALLEY.visible = false; scene.add(VALLEY);
const VM = { water: pho(0x3a7ab8, { roughness: .15, metalness: .2 }), stone: lam(0x9a968c), stone2: lam(0x7e7a72), slate: lam(0x4a4e58), spruce: lam(0x2a5a3a), spruce2: lam(0x346a44), snow: lam(0xf4f6fa) };
function ribbon(pts, w, mat, y) {                  // pas (rzeka, droga) wzdłuż punktów [x, z]
  const pos = []; pts.forEach(([x, z], i) => { const [x1, z1] = pts[Math.min(i + 1, pts.length - 1)], [x0, z0] = pts[Math.max(i - 1, 0)], dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1;
    const nx = -dz/l*w/2, nz = dx/l*w/2; pos.push(x + nx, y + vh(x, z), z + nz, x - nx, y + vh(x, z), z - nz); });
  const idx = []; for (let i = 0; i < pts.length - 1; i++) { const a = i*2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return mesh(g, mat);
}
function buildPen(P) {
  const g = new T.Group(), { w, d, style } = P, yd = mesh(new T.PlaneGeometry(w, d), M.yard, 0, .04, 0, g); yd.rotation.x = -PI/2;
  for (const [x0, z0, x1, z1] of [[-w/2, -d/2, w/2, -d/2], [w/2, -d/2, w/2, d/2], [w/2, d/2, -w/2, d/2], [-w/2, d/2, -w/2, -d/2]]) {
    const L = Math.hypot(x1 - x0, z1 - z0), step = style === 'wood' ? 1.2 : .5;
    for (let t = 0; t <= L; t += step) { const x = x0 + (x1 - x0)*t/L, z = z0 + (z1 - z0)*t/L;
      if (style === 'stone') box(.55, rr(.6, .9), .55, rnd() < .5 ? VM.stone : VM.stone2, x, .35, z, g).rotation.y = rr(-.3, .3);
      else if (style === 'palisade') { cylY(.09, PEN_H + .3, M.woodD, x, (PEN_H + .3)/2, z, g, 5); cone(.09, 0, .22, M.woodD, x, PEN_H + .5, z, g, 5); }
      else cylY(.08, PEN_H + .2, M.post, x, (PEN_H + .2)/2, z, g, 6); }
    if (style === 'wood') for (const y of [.45, 1]) box(L, .08, .06, M.plank, (x0 + x1)/2, y, (z0 + z1)/2, g).rotation.y = -Math.atan2(z1 - z0, x1 - x0);
  }
  const h = new T.Group(); h.position.set(-w/2 + 1.6, 0, -d/2 - 1.4); g.add(h);                         // bacówka za tylnym płotem
  box(2.6, 1.5, 1.8, M.log, 0, .75, 0, h); for (const s of [-1, 1]) box(3, .1, 1.35, style === 'stone' ? VM.slate : M.roof, 0, 1.85, s*.5, h).rotation.x = s*.8;
  box(.5, .4, .05, M.win, .6, .9, .91, h); box(.35, 1, .35, VM.stone2, .9, 2.2, -.2, h);
  ell(.6, .5, .6, M.straw, w/2 - .8, .4, -d/2 + .8, g, 8);
  const b = shade(bake(g)); b.position.set(P.x, 0, P.z); VALLEY.add(b); P.chimney = V3(P.x - w/2 + 2.5, 2.8, P.z - d/2 - 1.6);
}
function buildValley() {
  const tg = new T.PlaneGeometry(220, 220, 90, 90); tg.rotateX(-PI/2); const p = tg.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, vh(p.getX(i), p.getZ(i)) + .02); tg.computeVertexNormals();
  const terr = mesh(tg, M.grass); terr.receiveShadow = true; VALLEY.add(terr);
  const riverX = z => 5 + Math.sin(z*.07)*7, river = []; for (let z = -70; z <= 70; z += 2) river.push([riverX(z), z]); VALLEY.add(ribbon(river, 3.2, VM.water, .06));
  const road = []; for (let a = 0; a <= TAU + .01; a += .08) road.push([Math.cos(a)*27, Math.sin(a)*19]); VALLEY.add(ribbon(road, 1.6, M.yard, .05));
  const br = new T.Group(); box(4.4, .15, 1.8, M.plank, 0, .45, 0, br); for (const s of [-1, 1]) box(4.4, .4, .08, M.woodD, 0, .7, s*.85, br);   // mostek na drodze nad rzeką
  const [bx, bz] = road.filter(([, z]) => z > 0).sort((A, B) => Math.abs(A[0] - riverX(A[1])) - Math.abs(B[0] - riverX(B[1])))[0];   // mostek tam, gdzie droga przecina rzekę
  br.position.set(bx, 0, bz); br.rotation.y = -Math.atan2(-bx/27**2, bz/19**2); VALLEY.add(shade(bake(br)));
  PENS.forEach(buildPen);
  const f = new T.Group();
  for (let i = 0; i < 240; i++) { const a = rr(0, TAU), r = rr(34, 80), x = Math.cos(a)*r, z = Math.sin(a)*r*.9;
    if (PENS.some(P => inPen(P, x, z, 4)) || (r < FLY.valley && rnd() < .7)) continue;
    const s = rr(.9, 1.8), y = vh(x, z); cylY(.18*s, 1*s, M.trunk, x, y + .5*s, z, f, 5); for (let k = 0; k < 3; k++) cone((1.2 - k*.3)*s, 0, 1.6*s, k % 2 ? VM.spruce2 : VM.spruce, x, y + (1.3 + k)*s, z, f, 7); }
  for (let i = 0; i < 40; i++) { const x = rr(-60, 60), z = rr(-55, 55); if (PENS.some(P => inPen(P, x, z, 3))) continue; const r = mesh(new T.DodecahedronGeometry(rr(.4, 1.3)), VM.stone2, x, vh(x, z) + .2, z, f); r.scale.y = .6; }
  for (let i = 0; i < 9; i++) { const a = -PI/2 + (i - 4)*.32, x = Math.cos(a)*150, z = Math.sin(a)*150, hh = rr(45, 80); cone(hh*.6, 0, hh, VM.stone2, x, hh/2 - 4, z, f, 9); cone(hh*.24, 0, hh*.4, VM.snow, x, hh*.8 - 4, z, f, 9); }
  VALLEY.add(shade(bake(f)));
}
buildValley();

/* =====================================================================
   KURY W ZAGRODACH: chodzą i dziobią; uciekają przed lisem; uwolnione z worka wracają do swojej zagrody
   ===================================================================== */
function addHen(P) {
  const a = ZOO.MK.hen(HEN_LOOKS_GAME[rnd()*HEN_LOOKS_GAME.length | 0]); a.root.scale.setScalar(FLY.henK*BIRD_K); scene.add(a.root);
  const H = { a, P, x: P.x + rr(-P.w/2 + .8, P.w/2 - .8), z: P.z + rr(-P.d/2 + .8, P.d/2 - .8), ang: rr(0, TAU), st: 'walk', t: 0 }; H.tx = H.x; H.tz = H.z; flock.push(H); return H;
}
function updateHen(H, dt) {
  const a = H.a; if (H.st === 'sack') return ZOO.anim(a, dt);
  H.t -= dt; let sp = 1.6;
  if (H.st === 'home') { H.tx = H.P.x; H.tz = H.P.z; sp = 4; if (inPen(H.P, H.x, H.z, -.6)) H.st = 'walk'; }
  else { const R = raiders.find(R => !R.busy && R.st === 'in' && R.P === H.P && Math.hypot(R.x - H.x, R.z - H.z) < 3.5);
    if (R) { const d = Math.hypot(H.x - R.x, H.z - R.z) || 1; H.tx = clamp(H.x + (H.x - R.x)/d*3, H.P.x - H.P.w/2 + .5, H.P.x + H.P.w/2 - .5); H.tz = clamp(H.z + (H.z - R.z)/d*3, H.P.z - H.P.d/2 + .5, H.P.z + H.P.d/2 - .5); sp = 3.4; H.st = 'walk'; }
    else if (H.st === 'peck' && H.t <= 0) { H.st = 'walk'; H.tx = H.P.x + rr(-H.P.w/2 + .8, H.P.w/2 - .8); H.tz = H.P.z + rr(-H.P.d/2 + .8, H.P.d/2 - .8); } }
  const dx = H.tx - H.x, dz = H.tz - H.z, d = Math.hypot(dx, dz);
  if (H.st !== 'peck' && d > .2) { H.x += dx/d*Math.min(d, sp*dt); H.z += dz/d*Math.min(d, sp*dt); H.ang += wrap(Math.atan2(-dz, dx) - H.ang)*Math.min(1, dt*8); }
  else if (H.st === 'walk') { H.st = 'peck'; H.t = rr(1.5, 4); }
  a.moving = H.st !== 'peck' && d > .2; a.eat = H.st === 'peck'; a.gait = sp > 2 ? 22 : 13; ZOO.anim(a, dt);
  a.root.position.set(H.x, vh(H.x, H.z), H.z); a.root.rotation.y = H.ang;
}

/* =====================================================================
   LISY Z LASU: biegną do zagrody (kopacz pod ziemią, lotnik na lotni), przełażą płot, łapią kury do worka, uciekają do lasu
   ===================================================================== */
function spawnRaider(type, at, P) {
  const R_ = RAID[type], a = ZOO.MK.fox(), ang = at ?? rr(0, TAU); scene.add(a.root); a.root.rotation.order = 'YZX';
  const Rd = { type, R: R_, a, x: Math.cos(ang)*FLY.edge, z: Math.sin(ang)*FLY.edge*.85, y: 0, ang: 0, rz: 0, rx: 0, sq: 1, st: 'go', t: 0, hp: R_.hp, sp: R_.sp*rr(.9, 1.1),
    k: FLY.foxK*(R_.k || 1), loot: [], P: null, tgt: null, busy: false, stun: 0, vx: 0, vz: 0, vy: 0, stars: null };
  Rd.P = R_.gold ? null : P || pickPen(Rd);
  if (R_.glide) { Rd.glider = buildGlider(); a.root.add(Rd.glider); ZOO.pose(a, { rear: .1, legF: .6, legB: -.6, tail: .8 }); }
  if (R_.boss) { const cr = new T.Group(); a.head.add(cr); cr.position.set(-.02, .24, 0); for (let i = 0; i < 5; i++) cone(.05, 0, .16, M.gold, Math.cos(i*TAU/5)*.12, .1, Math.sin(i*TAU/5)*.12, cr, 4); say('Wielki Lis idzie do zagrody!'); }
  if (R_.gold) { Rd.goal = [-Rd.x, -Rd.z]; if (tip('zloty')) say('Złoty lis! Trafisz go — pięć punktów!'); }
  raiders.push(Rd); return Rd;
}
const henCount = P => flock.filter(H => H.P === P && H.st !== 'sack').length;
function pickPen(Rd) { let best = null, bs = -1; for (const P of fl.hot) { const s = (henCount(P) + .3)/(1 + Math.hypot(P.x - Rd.x, P.z - Rd.z)/20); if (s > bs) { bs = s; best = P; } } return best; }
function step(Rd, tx, tz, sp, dt, r = .3) {
  const dx = tx - Rd.x, dz = tz - Rd.z, d = Math.hypot(dx, dz); if (d < r) { Rd.a.moving = false; return true; }
  Rd.x += dx/d*Math.min(d, sp*dt); Rd.z += dz/d*Math.min(d, sp*dt); Rd.ang += wrap(Math.atan2(-dz, dx) - Rd.ang)*Math.min(1, dt*10); Rd.a.moving = true; Rd.a.gait = 8 + sp*1.6; return false;
}
const escapeOf = Rd => { const d = Math.hypot(Rd.x, Rd.z) || 1; return [Rd.x/d*(FLY.edge + 4), Rd.z/d*(FLY.edge + 4)]; };
function updateRaider(Rd, dt) {
  const a = Rd.a, P = Rd.P; Rd.t += dt;
  if (Rd.stun > 0) { Rd.stun -= dt; a.moving = false; if (Rd.stun <= 0) ZOO.pose(a, null); }
  else if (Rd.st === 'go') {
    if (Rd.R.gold) { if (step(Rd, Rd.goal[0], Rd.goal[1], Rd.sp, dt, 1)) return removeRaider(Rd); if (rnd() < .4) emit(Rd.x, 1, Rd.z, 0, .5, 0, .5, 1, .9, .3, 0); }
    else if (!henCount(P) && !(Rd.P = pickPen(Rd))) Rd.st = 'out';
    else { const Q = Rd.P; step(Rd, Q.x, Q.z, Rd.sp, dt);
      if (Rd.R.dig && rnd() < .5) dust(Rd.x, .15, Rd.z, 1, COL.dirt, 1, 6, .5);
      Rd.y = Rd.R.dig ? DIG_Y : Rd.glider ? GLIDE_H*clamp(Math.hypot(Q.x - Rd.x, Q.z - Rd.z)/14, 0, 1) : 0;
      if (Rd.glider && Rd.y < .3) { a.root.remove(Rd.glider); Rd.glider = null; ZOO.pose(a, null); Rd.st = 'in'; dust(Rd.x, .3, Rd.z, 10, COL.dirt, 2, 9, .5); }
      else if (!Rd.glider && inPen(Q, Rd.x, Rd.z, .8)) { if (Rd.R.dig) { Rd.y = 0; Rd.st = 'in'; dust(Rd.x, .3, Rd.z, 20, COL.dirt, 3, 9, .8); S.scratch(); }
        else { Rd.st = 'breach'; Rd.t = 0; ZOO.pose(a, 'crouch'); S.scratch(); } } }
  } else if (Rd.st === 'breach') {                     // przełazi przez płot: przykuc, skok łukiem do środka
    if (Rd.t > .6) { const k = Math.min(1, (Rd.t - .6)/.5); if (!Rd.hop) { Rd.hop = [Rd.x, Rd.z]; ZOO.pose(a, 'pounce'); }
      Rd.x = lerp(Rd.hop[0], P.x, k*.25); Rd.z = lerp(Rd.hop[1], P.z, k*.25); Rd.y = Math.sin(k*PI)*(PEN_H + .6); if (k >= 1) { Rd.st = 'in'; Rd.hop = null; Rd.y = 0; ZOO.pose(a, null); } }
  } else if (Rd.st === 'in') {
    if (!Rd.tgt || Rd.tgt.st === 'sack' || Rd.tgt.P !== P) Rd.tgt = flock.filter(H => H.P === P && H.st !== 'sack').sort((A, B) => Math.hypot(A.x - Rd.x, A.z - Rd.z) - Math.hypot(B.x - Rd.x, B.z - Rd.z))[0];
    if (!Rd.tgt) Rd.st = Rd.loot.length ? 'out' : 'go';
    else if (step(Rd, Rd.tgt.x, Rd.tgt.z, Rd.sp*1.1, dt, GRAB)) { Rd.st = 'stuff'; Rd.t = 0; ZOO.pose(a, 'crouch'); }
  } else if (Rd.st === 'stuff') {                      // wpychanie kury do worka trwa chwilę — czas na strzał
    const H = Rd.tgt; if (!H || H.st === 'sack') { Rd.st = 'in'; ZOO.pose(a, null); }
    else { H.x = Rd.x + Math.cos(Rd.ang)*GRAB; H.z = Rd.z - Math.sin(Rd.ang)*GRAB; H.a.jumpT = 1; if (rnd() < dt*10) dust(H.x, .8, H.z, 2, COL.feather, 2, 3, .6);
      if (Rd.t > FLY.stuff) { ZOO.pose(a, null); grabHen(Rd, H); Rd.tgt = null; Rd.st = Rd.loot.length >= (Rd.R.carry || 1) ? 'out' : 'in'; } }
  } else if (Rd.st === 'out') { const [ex, ez] = escapeOf(Rd); if (step(Rd, ex, ez, Rd.sp*.85, dt, 1)) return escaped(Rd); }
  else if (Rd.st === 'gag') Rd.gag(Rd, dt);
  else if (Rd.st === 'flee') { const [ex, ez] = escapeOf(Rd); if (step(Rd, ex, ez, 7, dt, 1) || Rd.t > 9) return removeRaider(Rd); }
  ZOO.anim(a, dt);
  a.root.position.set(Rd.x, vh(Rd.x, Rd.z) + Rd.y, Rd.z); a.root.rotation.set(Rd.rx, Rd.ang, Rd.rz);
  a.root.scale.set(Rd.k*(1 + (1 - Rd.sq)*.6), Rd.k*Rd.sq, Rd.k*(1 + (1 - Rd.sq)*.8));
  if (Rd.stars) { a.head.getWorldPosition(V); Rd.stars.position.set(V.x, V.y + .5*Rd.k, V.z); Rd.stars.rotation.y += dt*5; }
  Rd.loot.forEach(H => { H.a.root.rotation.z = Math.sin(G.t*14)*.25; });
}
function grabHen(Rd, H) {
  H.st = 'sack'; if (!Rd.sack) { Rd.sack = new T.Group(); Rd.sack.position.set(-.45, 1, 0); Rd.a.root.add(Rd.sack); ell(.3, .28, .28, M.sack, 0, 0, 0, Rd.sack, 10); }
  Rd.sack.visible = true; Rd.sack.add(H.a.root); H.a.root.position.set(0, .12 + Rd.loot.length*.15, Rd.loot.length*.12); H.a.root.rotation.set(0, PI, 0); H.a.root.scale.setScalar(.42);
  Rd.loot.push(H); dust(H.x, .8, H.z, 14, COL.feather, 2, 3, 1); S.squawk(); hudFly(); if (tip('fsack')) say('Lis niesie kurę w worku! Traf go jajkiem, a kura wróci.');
}
function dropHens(Rd) {                             // kury wyskakują z worka i biegną do swojej zagrody
  Rd.loot.forEach(H => { scene.add(H.a.root); H.a.root.scale.setScalar(FLY.henK*BIRD_K); H.a.root.rotation.z = 0; H.x = Rd.x; H.z = Rd.z; H.st = 'home'; H.a.jumpT = 1; dust(H.x, 1, H.z, 12, COL.feather, 2, 3, 1); });
  if (Rd.loot.length) S.hen(); Rd.loot.length = 0; if (Rd.sack) Rd.sack.visible = false; hudFly();
}
function escaped(Rd) { Rd.loot.forEach(H => { flock.splice(flock.indexOf(H), 1); G.lost.hens++; }); Rd.loot.length = 0; removeRaider(Rd); hudFly(); }
function removeRaider(Rd) { scene.remove(Rd.a.root); if (Rd.stars) scene.remove(Rd.stars); const i = raiders.indexOf(Rd); if (i >= 0) raiders.splice(i, 1); }

/* ---------- trafienia i gagi lotu ---------- */
function hurt(Rd, dmg, kind, p) {
  if (Rd.busy) return; Rd.hp -= dmg;
  if (Rd.hp > 0) { dropHens(Rd); if (Rd.st === 'stuff') { Rd.st = 'in'; Rd.tgt = null; } Rd.stun = .5; Rd.a.jumpT = 1; ZOO.pose(Rd.a, 'hurt'); S.yelp(); return; }
  Rd.busy = true; dropHens(Rd); heat(Rd.a, null); G.chased += Rd.R.worth || 1; hudN('nFox', G.chased); Rd.stun = 0; Rd.t = 0; Rd.st = 'gag'; Rd.y = Math.max(0, Rd.y);
  if (Rd.glider) { Rd.a.root.remove(Rd.glider); Rd.glider = null; Rd.y = GLIDE_H*.6; kind = 'crash'; }
  if (Rd.R.gold) { S.gold(); dust(Rd.x, 1, Rd.z, 40, COL.gold, 4, 3, 1.2); }
  if (Rd.R.boss) { S.boom(); MUS.sting('win'); say('Wielki Lis pokonany!'); nvFlash(.8); }
  const away = (sp, vy) => { const dx = Rd.x - p.x, dz = Rd.z - p.z, d = Math.hypot(dx, dz) || 1; Rd.vx = dx/d*sp; Rd.vz = dz/d*sp; Rd.vy = vy; };
  if (kind === 'yolk') { setSkin(Rd.a, M.rubber); S.splat(); S.yelp(); Rd.gag = gagYolk; }
  else if (kind === 'blast') { charr2(Rd); away(5, 11); S.yelp(); Rd.gag = gagFly(9); }
  else if (kind === 'sneeze') { ZOO.pose(Rd.a, { head: .9, jaw: .3 }); S.inhale(); away(6, 7); Rd.gag = gagSneeze; }
  else if (kind === 'vise') { Rd.gag = gagFlat; S.thud(); G.shake = .4; }
  else { Rd.vx = Rd.vz = Rd.vy = 0; Rd.gag = gagFly(6); S.yelp(); }                                      // lotnia trafiona: korkociąg w dół
}
function charr2(Rd) { setSkin(Rd.a, M.soot); for (let i = 0; i < 5; i++) puff(Rd.x + rr(-.5, .5), 1, Rd.z, rr(-.3, .3), 1.4, 0, 1.6, 1.1, .25, .8); }
function stars2(Rd) { if (Rd.stars) return; Rd.stars = new T.Group(); scene.add(Rd.stars); for (let i = 0; i < 4; i++) mesh(starGeo, M.star, Math.cos(i*PI/2)*.5, 0, Math.sin(i*PI/2)*.5, Rd.stars); }
const toFlee = Rd => { Rd.st = 'flee'; Rd.t = 0; Rd.rz = Rd.rx = 0; Rd.sq = 1; Rd.y = 0; stars2(Rd); ZOO.pose(Rd.a, 'dizzy'); if (rnd() < .3) MUS.sting('fail'); };
function gagYolk(Rd, dt) { Rd.rx = Math.sin(Rd.t*PI/.9)*1.3; Rd.ang += dt*9; if (Rd.t > .9) toFlee(Rd); }
const gagFly = spin => (Rd, dt) => { Rd.vy -= 18*dt; Rd.x += Rd.vx*dt; Rd.z += Rd.vz*dt; Rd.y += Rd.vy*dt; Rd.rz += dt*spin;
  if (Rd.y <= 0 && Rd.vy < 0) { S.thud(); dust(Rd.x, .2, Rd.z, 12, COL.dirt, 2.5, 9, .7); toFlee(Rd); } };
function gagSneeze(Rd) { Rd.sq = 1 + .2*Math.abs(Math.sin(Rd.t*PI*3)); if (Rd.t > .8) { S.achoo(); dust(Rd.x, 1, Rd.z, 24, COL.pepper, 3, 2, .8); Rd.sq = 1; Rd.ang += PI; Rd.gag = gagFly(0); } }
function gagFlat(Rd) { Rd.sq = Rd.t < .15 ? lerp(1, .14, Rd.t/.15) : Rd.t < 1.5 ? .14 : .14 + .86*Math.min(1, (Rd.t - 1.5)*2) + Math.sin(Rd.t*30)*.1*Math.max(0, 2 - Rd.t);
  if (Rd.t > 1.5 && !Rd.sq0) { Rd.sq0 = 1; S.squeak(); } if (Rd.t > 2.1) toFlee(Rd); }
function fleeAllRaiders() { raiders.forEach(Rd => { if (Rd.busy) return; Rd.busy = true; dropHens(Rd); heat(Rd.a, null); Rd.st = 'flee'; Rd.t = 0; Rd.y = 0; if (Rd.glider) { Rd.a.root.remove(Rd.glider); Rd.glider = null; } ZOO.pose(Rd.a, null); }); }

/* =====================================================================
   BROŃ: pocisk leci z samolotu (imadło z nieba) w punkt na ziemi; trafienie po czasie lotu
   ===================================================================== */
function fire(w, p) {
  const W = WEAP[w]; if (fl.cd[w] > 0 || !fl.L.weap.includes(w)) return; fl.cd[w] = W.cd;
  const m = w === 'gun' ? mesh(eggGeo, M.egg) : w === 'bomb' ? mesh(eggGeo, rotM) : w === 'pepper' ? ell(.3, .3, .3, pepperM, 0, 0, 0, null, 8) : shade(buildVise());
  m.scale.multiplyScalar(w === 'gun' ? .2 : w === 'vise' ? .9 : .45);
  const from = w === 'vise' ? p.clone().add(V3(0, 18, 0)) : camera.position.clone().add(V3(0, -3, 0)), to = p.clone().add(V3(rr(-.2, .2), 0, rr(-.2, .2)));
  const tgt = w === 'gun' && raiders.filter(Rd => !Rd.busy && Math.hypot(Rd.x - p.x, Rd.z - p.z) < AIM_HELP).sort((A, B) => Math.hypot(A.x - p.x, A.z - p.z) - Math.hypot(B.x - p.x, B.z - p.z))[0];
  const hit = { w, p: to, t: W.t, tgt };                                           // jajko naprowadza się na lisa pod celownikiem (dzieci nie muszą wyprzedzać)
  addFx(W.t, k => { if (tgt && !tgt.busy) to.set(tgt.x, 0, tgt.z); m.position.lerpVectors(from, to, w === 'vise' ? k*k : k); if (w !== 'vise') m.rotation.x += .3; }, m);
  fl.hits.push(hit);
  if (w === 'gun') S.gun(); else if (w === 'bomb' || w === 'vise') S.whistle(); else S.launch();
  if (w !== 'gun') weapUi();
}
function impact({ w, p, tgt }) {
  if (tgt && !tgt.busy && raiders.includes(tgt)) p.set(tgt.x, 0, tgt.z);
  const W = WEAP[w], near = raiders.filter(Rd => !Rd.busy && Math.hypot(Rd.x - p.x, Rd.z - p.z) < W.r*(Rd.R.boss ? 1.6 : 1));
  if (w === 'gun') { dust(p.x, .2, p.z, 8, [1, .85, .2], 1.6, 8, .5); burst(900, .05, .15, 0, 2);
    near.sort((A, B) => Math.hypot(A.x - p.x, A.z - p.z) - Math.hypot(B.x - p.x, B.z - p.z)).slice(0, 1).forEach(Rd => hurt(Rd, W.dmg, 'yolk', p)); return; }
  if (w === 'bomb') { S.boom(); G.shake = .6; nvFlash(.5); const f = mesh(new T.SphereGeometry(1, 16, 12), M.flash.clone(), p.x, .8, p.z);
    addFx(.6, k => { f.scale.setScalar(.5 + k*6); f.material.opacity = 1 - k; }, f); dust(p.x, .8, p.z, 60, COL.stink, 6, 6, 1); }
  if (w === 'pepper') { fl.clouds.push({ x: p.x, z: p.z, t: W.cloud }); for (let i = 0; i < 12; i++) puff(p.x + rr(-2, 2), .8, p.z + rr(-2, 2), rr(-.4, .4), .5, rr(-.4, .4), 2.6, .75, .3, .15); }
  if (w === 'vise') { S.thud(); G.shake = .7; nvFlash(.25); dust(p.x, .3, p.z, 30, COL.dirt, 4, 9, .8); }
  near.forEach(Rd => hurt(Rd, W.dmg, w === 'bomb' ? 'blast' : w, p));
}

/* =====================================================================
   PRZEBIEG MISJI, KAMERA, NOKTOWIZJA
   ===================================================================== */
function startFlight(i = 0) {
  clearNight(); clearFlight(); const L = fl.L = LOTS[i]; G.N = { name: L.name, len: L.len, flight: true };
  Object.assign(G, { night: -1, mode: 'fly', time: 0, eggs: 0, got: 0, chased: 0, lost: { eggs: 0, hens: 0 }, up: {}, again: () => startFlight(i) });
  Object.assign(fl, { on: true, lot: i, next: 2, fire: false, weap: 'gun', cd: { gun: 0, bomb: 0, pepper: 0, vise: 0 }, bossI: 0, manualT: 0, swapT: 0, hot: [], bombTip: false, zoom: 1.4, flash: 0, glitch: 0, boltT: 6 });
  fl.pens = PENS.slice(0, L.pens); fl.pens.forEach(P => { for (let k = 0; k < P.hens; k++) addHen(P); }); fl.total = flock.length;
  fl.focus.set(fl.pens[0].x, 0, fl.pens[0].z); fl.focusT.copy(fl.focus);
  buildCards([]); setLook(LOOK_FLIGHT); setDayTime(.75); hudFly(); hudN('nFox', 0);
  $('menu').hidden = $('wynik').hidden = true; $('hud').hidden = false; document.body.classList.add('nv'); document.body.classList.toggle('storm', !!L.storm); weapUi();
  camera.fov = FLY.fov; camera.updateProjectionMatrix(); humOn(true);
  say(i ? `Call of Chicken: Nocto. Misja ${i + 1}: ${L.name}. ` + (L.storm ? 'Nadciąga burza!' : 'Lisy szturmują całą dolinę!') : 'Call of Chicken: Nocto! Lecimy nad doliną. Stuknij i przytrzymaj, żeby strzelać jajkami. Strzałki pokazują, gdzie są lisy.');
  if (i === 1) after(6, () => say('Nowa broń: chmura pieprzu!'));
  if (i === 2) after(6, () => say('Nowa broń: imadło z nieba!'));
}
function clearFlight() { raiders.slice().forEach(removeRaider); flock.forEach(H => scene.remove(H.a.root)); flock.length = 0; fl.hits.length = 0; fl.clouds.length = 0; }
function endFlight() {
  const frac = flock.length/fl.total, st = 1 + FLY.stars.filter(s => frac >= s).length;
  G.mode = 'end'; fl.fire = false; fleeAllRaiders(); say('Świta! Lisy uciekają do lasu.'); humOn(false);
  (prog.fly = prog.fly || [])[fl.lot] = Math.max(prog.fly[fl.lot] || 0, st); saveProg(); after(END_WAIT, () => { stopFlightLook(); showResult(st); });
}
function stopFlightLook() {
  fl.on = false; clearFlight(); setLook(lastOpen()); document.body.classList.remove('nv', 'storm'); camera.fov = 34; camera.updateProjectionMatrix(); fitCamera(); humOn(false);
  $('c').style.transform = ''; $('arrows').innerHTML = ''; $('arrows').dataset.h = '';
}
const heatOrder = (a, n) => a.root.traverse(o => { if (o.isMesh) o.renderOrder = n; });
function heat(a, m) { if (a.heat === m) return; setSkin(a, m); heatOrder(a, m ? 5 : 0); a.heat = m; }
function hudFly() { hudN('nHens', flock.filter(H => H.st !== 'sack').length); }
function updateFlight(dt) {
  const L = fl.L;
  if (G.mode === 'fly') {
    G.time += dt; const k = Math.min(1, G.time/L.len); hudClock(k);
    if ((fl.next -= dt) <= 0 && raiders.filter(Rd => !Rd.busy).length < FLY.max) {                 // paczka lisów z jednej strony lasu
      fl.next = lerp(L.gap[0], L.gap[1], k)*rr(.7, 1.3); const n = Math.round(rr(L.pack[0], L.pack[1] + k)), ty = Object.entries(L.types), sum = ty.reduce((s, [, w]) => s + w, 0);
      const P = fl.hot[rnd()*fl.hot.length | 0], at = Math.atan2(P.z, P.x*.85) + rr(-.5, .5);            // z lasu najbliżej atakowanej zagrody
      for (let j = 0; j < n; j++) { let r = rr(0, sum), t = ty[0][0]; for (const [id, w] of ty) { if ((r -= w) <= 0) { t = id; break; } } spawnRaider(t, at + rr(-.25, .25), P); } }
    if ((fl.swapT -= dt) <= 0 || fl.hot.some(P => !henCount(P))) swapFronts();
    if (!fl.bombTip && fl.hot.some(P => threat(P) >= FLY.bombTip)) { fl.bombTip = true; if (tip('fbomb')) say('Dużo lisów naraz? Rzuć jajo-bombę!'); $('weap').classList.add('hint'); after(4, () => $('weap').classList.remove('hint')); }
    if (fl.bossI < L.boss.length && G.time > L.boss[fl.bossI]) { fl.bossI++; spawnRaider('wielki'); }
    if (L.storm && (fl.boltT -= dt) <= 0) { fl.boltT = rr(6, 12); nvFlash(.9); after(rr(.3, 1), S.thunder); }
    if (fl.fire) { aimAt(fl.sx, fl.sy); fire('gun', fl.aim); }
    if (k >= 1) endFlight();
  }
  for (const w in fl.cd) { const was = fl.cd[w] > 0; fl.cd[w] = Math.max(0, fl.cd[w] - dt); if (was && !fl.cd[w] && w !== 'gun') weapUi(); }
  for (let i = fl.hits.length - 1; i >= 0; i--) if ((fl.hits[i].t -= dt) <= 0) impact(fl.hits.splice(i, 1)[0]);
  for (let i = fl.clouds.length - 1; i >= 0; i--) { const c = fl.clouds[i]; c.t -= dt; if (rnd() < dt*8) puff(c.x + rr(-2, 2), .6, c.z + rr(-2, 2), 0, .3, 0, 2, .75, .3, .15);
    raiders.forEach(Rd => { if (!Rd.busy && Math.hypot(Rd.x - c.x, Rd.z - c.z) < WEAP.pepper.r) hurt(Rd, WEAP.pepper.dmg, 'sneeze', c); }); if (c.t <= 0) fl.clouds.splice(i, 1); }
  flock.forEach(H => { updateHen(H, dt); heat(H.a, warmM); });
  raiders.slice().forEach(Rd => { if (!Rd.busy) heat(Rd.a, hotM); updateRaider(Rd, dt); });
  if (rnd() < dt*2) fl.pens.forEach(P => puff(P.chimney.x, P.chimney.y, P.chimney.z, rr(-.1, .1), .6, 0, .7, .35, .35, .35));
  updateFocus(dt); flightCam(); camera.updateMatrixWorld(); arrows(); interference(dt);
  $('reticle').style.transform = `translate(${fl.sx}px,${fl.sy}px)`;
}
function threat(P) { return raiders.filter(Rd => !Rd.busy && Rd.P === P && Math.hypot(Rd.x - P.x, Rd.z - P.z) < 14).length; }
// lisy zmieniają cel: nowe zagrody (z kurami) atakowane, stare dostają spokój; lektor ostrzega, kamera przelatuje
function swapFronts() {
  const L = fl.L, live = fl.pens.filter(P => henCount(P)); fl.swapT = L.swap; if (!live.length) return;
  const old = fl.hot; fl.hot = live.filter(P => !old.includes(P)).sort(() => rnd() - .5).concat(live.filter(P => old.includes(P))).slice(0, L.fronts);
  if (old.length && fl.hot.some(P => !old.includes(P))) { say(rnd() < .5 ? 'Lisy idą do innej zagrody!' : 'Uwaga, lisy zmieniają cel!'); S.ding(); }
}
// kadr: wszystkie atakowane zagrody i lisy uciekające z kurą; dalej, gdy są daleko od siebie
function updateFocus(dt) {
  if ((fl.manualT -= dt) <= 0) { const pts = fl.hot.map(P => [P.x, P.z]).concat(raiders.filter(Rd => !Rd.busy && Rd.loot.length).map(Rd => [Rd.x, Rd.z]));
    if (pts.length) { const cx = pts.reduce((s, p) => s + p[0], 0)/pts.length, cz = pts.reduce((s, p) => s + p[1], 0)/pts.length;
      fl.focusT.set(cx, 0, cz); fl.zoomT = Math.min(FLY.zoomMax, 1 + Math.max(...pts.map(([x, z]) => Math.hypot(x - cx, z - cz)))/FLY.zoomD); } }
  else fl.zoomT = 1;
  fl.focus.lerp(fl.focusT, Math.min(1, dt*.8)); fl.zoom += (fl.zoomT - fl.zoom)*Math.min(1, dt*.8);
}
function flightCam() {
  const a = G.t*TAU/50; camera.position.set(fl.focus.x + Math.cos(a)*FLY.R*fl.zoom, FLY.H*fl.zoom + Math.sin(G.t*.7)*.6, fl.focus.z + Math.sin(a)*FLY.R*fl.zoom);
  camera.lookAt(fl.focus); camera.rotateZ(Math.sin(G.t*.5)*.03);
}
function aimAt(X, Y) { fl.sx = X; fl.sy = Y; ndc.set(X/innerWidth*2 - 1, -(Y/innerHeight)*2 + 1); ray.setFromCamera(ndc, camera); ray.ray.intersectPlane(groundP, fl.aim); }
// strzałki na brzegu ekranu: zagrody z lisami poza kadrem; stuknięcie — lot w tamtą stronę
function arrows() {
  const box = $('arrows'), W = innerWidth, H = innerHeight, m = 46; let html = '';
  fl.pens.forEach((P, i) => { const n = threat(P); if (!n || !fl.on) return; VS.set(P.x, 0, P.z).project(camera); let x = (VS.x + 1)/2*W, y = (1 - VS.y)/2*H;
    if (VS.z < 1 && x > m && x < W - m && y > m && y < H - m) return;
    if (VS.z >= 1) { x = W - x; y = H - y; } const cx = W/2, cy = H/2, dx = x - cx, dy = y - cy, s = Math.min((W/2 - m)/Math.abs(dx || 1), (H/2 - m)/Math.abs(dy || 1));
    html += `<button data-p="${i}" style="left:${(cx + dx*s) | 0}px;top:${(cy + dy*s) | 0}px"><i style="transform:rotate(${Math.atan2(dy, dx).toFixed(1)}rad)">➤</i>🦊${n}</button>`; });
  if (box.dataset.h !== html) { box.innerHTML = html; box.dataset.h = html; }
}
$('arrows').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); const P = fl.pens[+b.dataset.p]; fl.focusT.set(P.x, 0, P.z); fl.manualT = FLY.manual; S.ding(); });
// zakłócenia noktowizji: szum, jasny pas przewijający się w dół, lekkie migotanie; prześwietlenie i szarpnięcie przy wybuchu, deszcz w burzy
const NZ = $('noise'), NZG = NZ.getContext('2d'), NZI = NZG.createImageData(NZ.width, NZ.height);
function nvFlash(v) { fl.flash = Math.max(fl.flash, v); fl.glitch = .18; }
function interference(dt) {
  fl.flash = Math.max(0, fl.flash - dt*2.5); fl.glitch = Math.max(0, fl.glitch - dt); $('nvflash').style.opacity = fl.flash.toFixed(2);
  $('c').style.transform = fl.glitch > 0 ? `translateX(${rr(-7, 7).toFixed(1)}px) skewX(${rr(-1, 1).toFixed(2)}deg)` : '';
  if ((fl.noiseT -= dt) > 0) return; fl.noiseT = .07;
  const d = NZI.data, w = NZ.width, h = NZ.height, band = ((G.t*18) % (h + 30)) - 15;
  for (let y = 0; y < h; y++) { const b = Math.abs(y - band) < 2 ? 90 : 0;
    for (let x = 0; x < w; x++) { const i = (y*w + x)*4, v = rnd() < .5 ? rnd()*160 + b : b; d[i] = v*.5; d[i + 1] = v; d[i + 2] = v*.5; d[i + 3] = 255; } }
  if (fl.L && fl.L.storm) for (let k = 0; k < 40; k++) { let x = rnd()*w | 0, y = rnd()*h | 0; for (let s = 0; s < 6; s++, x++, y += 2) if (x < w && y < h) { const i = (y*w + x)*4; d[i] = d[i + 1] = d[i + 2] = 200; } }
  NZG.putImageData(NZI, 0, 0); NZ.style.opacity = (.07 + rnd()*.03 + fl.glitch*.8).toFixed(3);
  $('c').style.setProperty('--nvb', (1.55 + rnd()*.1).toFixed(3));
}
function weapUi() { document.querySelectorAll('#weap button').forEach(b => { b.hidden = !fl.L || !fl.L.weap.includes(b.dataset.w); b.classList.toggle('sel', b.dataset.w === fl.weap); b.classList.toggle('off', fl.cd[b.dataset.w] > .2); }); }
function humOn(on) {                                // silnik samolotu: nagranie w pętli
  if (!AU.ctx) return; if (fl.hum) { fl.hum.g.gain.setTargetAtTime(0, AU.ctx.currentTime, .1); fl.hum.o.stop(AU.ctx.currentTime + .5); fl.hum = null; }
  if (on) fl.hum = SND.play('engine', { loop: true });
}
const cv = $('c');
cv.addEventListener('pointerdown', e => { if (G.mode !== 'fly') return; aimAt(e.clientX, e.clientY); if (fl.weap === 'gun') fl.fire = true; else { fire(fl.weap, fl.aim); fl.weap = 'gun'; weapUi(); } });
cv.addEventListener('pointermove', e => { if (G.mode === 'fly') aimAt(e.clientX, e.clientY); });
['pointerup', 'pointercancel', 'pointerleave'].forEach(n => cv.addEventListener(n, () => { fl.fire = false; }));
document.querySelectorAll('#weap button').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); sound(); if (fl.cd[b.dataset.w] > .2) return S.bonk(); fl.weap = b.dataset.w; weapUi(); }));
