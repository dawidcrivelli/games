'use strict';
// Mikro-Doktor: rzeczy z poziomów 5–7 — łobuzy w szczelinach między zębami i nitka, koparka, dźwig, boss Kombajn Próchnicy.
// Ładowany przed game.js: przy ładowaniu tylko deklaracje; stan i funkcje game.js używane dopiero w czasie gry.
// Skrypt poziomu: { machine: 'excavator' | 'crane' | 'borer' }; LV().gaps — szansa, że kopacz idzie do szczeliny.
// wymaga (game.js): teeth, bacts, G, LV, MODE, spawnBact, releaseJob, pickJob, setSt, walkTo, routeGround, hitCell, removeCell, flick, say, banner,
//   footY, columnTop, cellPos, cellAt, tIdx, toScreen, debris, emit, DS, EDGE_X, LANE_Z, TOOTH_X, TWW, TDW, TY, TOP_Y, CS, TW, TH, TD, TN, MAT

/* =====================================================================
   SZCZELINY MIĘDZY ZĘBAMI + NITKA
   ===================================================================== */
const GAPS = TOOTH_X.slice(1).map((x, i) => (x + TOOTH_X[i])/2);
const inGap = b => b.gap !== null && b.gap !== undefined;
function jobGap(b) {
  const free = GAPS.filter(g => bacts.filter(o => o.gap === g).length < 2); if (!free.length) return false;
  const gx = pick(free); b.gap = gx; b.flossed = false; b.flT = 0; b.gapZ = rr(-.5, 1.8);
  walkTo(b, [...routeGround(b, gx, LANE_Z), { x: gx, z: TDW/2 + .8 }, { x: gx, z: b.gapZ }], () => { setSt(b, 'work'); });
  return true;
}
// kostka boku sąsiedniego zęba w zasięgu łobuza w szczelinie (najbliższa; gdy brak — wejdzie głębiej)
function gapTarget(b) {
  let best = null, bd = 1e9; const hy = b.y + 1.1;
  for (const t of teeth) { if (Math.abs(t.cx - b.gap) > TWW || !t.idx) continue;
    for (let n = 0; n < t.mesh.count; n++) { const k = t.idx[n], m = t.mat[k]; if (!m || m === MAT.SOFT) continue;
      const [a, bb, c] = kIdx(k), p = cellPos(t, a, bb, c), dx = Math.abs(p.x - b.x), dy = p.y - hy, dz = Math.abs(p.z - b.z);
      if (dx > 1.7 || dz > 1.3 || dy < -1.1 || dy > 1.3) continue; const d = Math.hypot(dx, dy, dz); if (d < bd) { bd = d; best = { t, a, b: bb, c, p }; } } }
  return best;
}
function gapWork(b, dt) {     // wołane z updateBact (stan 'work', b.gap): kopie boki zębów, przesuwa się w głąb szczeliny
  const tg = gapTarget(b);
  if (!tg) { if (b.gapZ > -2.6) { b.gapZ -= .7; walkTo(b, [{ x: b.gap, z: b.gapZ }], () => setSt(b, 'work')); } else pickJob(b); return; }
  b.ang = Math.atan2(tg.p.x - b.x, tg.p.z - b.z);
  if (swingHit(b, dt, .1)) hitCell(b, tg.t, tg.a, tg.b, tg.c, 1.05);
}
function flossAt(hit, dt) {      // nitka w szczelinie: łobuzy z tej szczeliny wylatują (→ ślina); zwraca x szczeliny albo null
  const gx = GAPS.find(g => Math.abs(g - hit.p.x) < 2.2); if (gx === undefined) return null;
  for (const b of bacts) if (b.gap === gx && ['work', 'walk', 'idle'].includes(b.st) && b.z < TDW/2 + 1.4) {
    b.flT = (b.flT || 0) + dt; if (rnd() < dt*20) emit(b.x, b.y + 1, b.z, rr(-1, 1), rr(1, 3), rr(-1, 1), .4, 1, 1, 1, 0);
    if (b.flT > .25) { b.flossed = true; flick(b, 0, 0, 1.3); G.flossed = (G.flossed || 0) + 1; DS.flick(); } }
  if (rnd() < dt*12) emit(gx, hit.p.y, rr(-1, 2), rr(-1, 1), rr(.5, 2), rr(0, 2), .35, 1, 1, 1, 0);
  return gx;
}

/* =====================================================================
   MASZYNY: koparka, dźwig, boss — wjeżdżają z boku po pasie z przodu, młotek je psuje (hp)
   ===================================================================== */
const machines = [], MLANE = LANE_Z + 1.2;
const MACH = { excavator: { hp: 3, r: 2.4, off: 0 }, crane: { hp: 3, r: 3, off: 0 }, acid: { hp: 3, r: 2.6, off: 0 }, borer: { hp: 14, r: 2.9, off: -PI/2 } };   // off: przód modelu (+x = 0, −z = −π/2)
function spawnMachine(kind) {
  const sd = pick([-1, 1]), m = CREW[kind](), mc = { kind, m, x: sd*(EDGE_X + 4), z: MLANE, y: 0, hp: MACH[kind].hp, st: 'in', t: 0, yaw: (sd > 0 ? PI : 0) + MACH[kind].off, home: sd*(EDGE_X + 5), shake: 0 };
  if (kind === 'crane') { scene.add(m.hook); scene.add(m.line); mc.cable = 2; }
  mc.goal = machineGoal(mc); if (!mc.goal) return null;
  m.g.position.set(mc.x, gumY(mc.x, mc.z), mc.z); scene.add(m.g); machines.push(mc);
  if (kind === 'borer') { banner('KOMBAJN PRÓCHNICY!', 'red'); say('Uwaga! Kombajn Próchnicy! Wali w niego młotkiem, dużo razy, aż się rozpadnie!'); }
  else if (kind === 'excavator') say('Koparka! Ona wygryza całe kawałki zęba. Walnij ją młotkiem trzy razy!');
  else if (kind === 'acid') say('Kwasiarka! Pryska kwasem i psuje szkliwo na brązowo. Walnij ją młotkiem, a brązowe kostki wywierć i zaplombuj!');
  else say('Dźwig! Wozi łobuzy na czubki zębów. Walnij go młotkiem!');
  if (LV().tools.includes('hammer')) G.machTut = mc;
  return mc;
}
// gdzie stanie: koparka i kombajn — przed zębem (najzdrowszym, bez innej maszyny), dźwig — w szczelinie obok zęba
function machineGoal(mc) {
  const busy = t => machines.some(o => o !== mc && o.goal && o.goal.t === t && o.st !== 'out');
  const ts = teeth.filter(t => !busy(t)).sort((u, v) => toothHealth(v) - toothHealth(u)); if (!ts.length) return null;
  const t = mc.kind === 'borer' ? ts[0] : pick(ts.slice(0, 2));
  if (mc.kind === 'crane') { const gx = GAPS.reduce((a, g) => Math.abs(g - t.cx) < Math.abs(a - t.cx) ? g : a, GAPS[0]); return { t, x: gx + (gx > t.cx ? 1.2 : -1.2), z: MLANE }; }
  if (mc.kind === 'acid') return { t, x: t.cx + rr(-4, 4), z: MLANE + .4 };
  return { t, x: t.cx + (mc.kind === 'borer' ? 0 : rr(-1.6, 1.6)), z: MLANE };
}
function nearMachine(sx, sy, r) { let best = null, bd = 1e9; for (const mc of machines) { if (mc.st === 'dead') continue; const s = toScreen(mc.x, mc.kind === 'borer' ? 2.5 : 1.8, mc.z), d = Math.hypot(s.X - sx, s.Y - sy); if (d < r*(mc.kind === 'borer' ? 2.6 : 2) && d < bd) { bd = d; best = mc; } } return best; }
function hitMachine(mc) {
  if (mc.st === 'out' || mc.st === 'dead' || mc.st === 'broken') return false;
  mc.hp--; mc.shake = 1; DS.bonk(); G.machTut = null;
  for (let i = 0; i < 16; i++) emit(mc.x + rr(-1.5, 1.5), rr(1, 3.5), mc.z + rr(-1, 1), rr(-4, 4), rr(2, 6), rr(-2, 3), .5, 1, .85, .3, 10);
  if (mc.kind === 'borer' && mc.hp > 0 && mc.hp % 4 === 0) { mc.st = 'back'; mc.t = 0; say('Kombajn się cofa! Jeszcze!', false); }
  if (mc.hp > 0) return true;
  if (mc.kind === 'borer') return bossDown(mc);
  mc.st = 'broken'; mc.t = 0; DS.collapse(); G.machDown = (G.machDown || 0) + 1;
  if (mc.rider) { const b = mc.rider; mc.rider = null; flick(b); }
  say(mc.kind === 'crane' ? 'Dźwig zepsuty! Odjeżdża!' : 'Koparka zepsuta! Odjeżdża!', false);
  return true;
}
function bossDown(mc) {
  mc.st = 'dead'; DS.collapse(); DS.whistle(); banner('BRAWO!', 'mint'); say('Kombajn Próchnicy rozbity! Teraz zalej tunel żywicą i utwardź lampą.'); G.bossDown = true; G.machDown = (G.machDown || 0) + 1;
  const parts = []; mc.m.body.traverse(o => { if (o.isMesh && o.parent === mc.m.body || o.parent === mc.m.head) parts.push(o); });
  for (const o of parts) { const p = new T.Vector3(), q = new T.Quaternion(); o.getWorldPosition(p); o.getWorldQuaternion(q); scene.add(o); o.position.copy(p); o.quaternion.copy(q);
    debris.push({ o, vx: rr(-5, 5), vy: rr(3, 9), vz: rr(-1, 6), rx: rr(-4, 4), rz: rr(-4, 4), t: 0 }); }
  for (const c of mc.m.crew) { const p = new T.Vector3(); c.g.getWorldPosition(p); const b = spawnBact('jack', { x: p.x, z: p.z }); b.y = p.y; flick(b); }
  for (let i = 0; i < 60; i++) emit(mc.x + rr(-2, 2), rr(1, 4), mc.z + rr(-2, 2), rr(-6, 6), rr(3, 9), rr(-6, 6), 1, 1, .7, .3, 8);
  scene.remove(mc.m.g); machines.splice(machines.indexOf(mc), 1); return true;
}
function removeMachine(mc) { scene.remove(mc.m.g); if (mc.m.hook) { scene.remove(mc.m.hook); scene.remove(mc.m.line); } if (mc.rider && bacts.includes(mc.rider)) removeBact(mc.rider); const i = machines.indexOf(mc); if (i >= 0) machines.splice(i, 1); }
function machinesHome() { for (const mc of machines) if (mc.st !== 'dead') { if (mc.rider) { const b = mc.rider; mc.rider = null; flick(b); } mc.st = mc.kind === 'borer' && mc.z < MLANE - .5 ? 'back' : 'out'; mc.leaving = true; } }
// jazda po pasie: najpierw do x celu, potem obrót przodem do zęba; zwraca true po dojechaniu
function driveTo(mc, x, z, dt, spd) {
  const s = spd*dt*MODE().spd, dx = x - mc.x, off = MACH[mc.kind].off;
  if (Math.abs(dx) > .05) { const want = (dx > 0 ? 0 : PI) + off; mc.yaw += clamp(angDiff(want, mc.yaw), -dt*3, dt*3); if (Math.abs(angDiff(want, mc.yaw)) < .3) mc.x += Math.sign(dx)*Math.min(Math.abs(dx), s); return false; }
  const dz = z - mc.z; if (Math.abs(dz) > .05) { const want = (dz < 0 ? PI/2 : -PI/2) + off; mc.yaw += clamp(angDiff(want, mc.yaw), -dt*3, dt*3); if (Math.abs(angDiff(want, mc.yaw)) < .2) mc.z += Math.sign(dz)*Math.min(Math.abs(dz), s); return false; }
  return true;
}
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
function updateMachines(dt) {
  let eng = 0, bore = 0;
  for (const mc of machines.slice()) {
    mc.t += dt; mc.shake = Math.max(0, mc.shake - dt*3); const m = mc.m;
    if (G.ending && !mc.leaving) machinesHome();
    if (mc.st === 'out') { eng = Math.max(eng, .6); if (mc.m.stream) mc.m.stream.visible = false; if (driveTo(mc, mc.z > MLANE + .1 || mc.z < MLANE - .1 ? mc.x : mc.home, MLANE, dt, 4) && Math.abs(mc.x - mc.home) < .1 || Math.abs(mc.x) > EDGE_X + 4.5) { removeMachine(mc); continue; } }
    else if (mc.st === 'broken') { if (rnd() < dt*10) emit(mc.x + rr(-.5, .5), 3, mc.z, rr(-.3, .3), rr(1.5, 3), 0, .9, .5, .5, .5, -2); if (mc.t > 2.2) mc.st = 'out'; }
    else if (mc.kind === 'excavator') updateExcavator(mc, dt);
    else if (mc.kind === 'crane') updateCrane(mc, dt);
    else if (mc.kind === 'acid') updateAcid(mc, dt);
    else if (mc.kind === 'borer') bore = Math.max(bore, updateBorer(mc, dt));
    if (mc.st === 'in' || mc.st === 'back') eng = Math.max(eng, .7);
    if (!machines.includes(mc)) continue;
    const gy = mc.kind === 'borer' && mc.inTunnel ? mc.y : gumY(mc.x, mc.z); mc.y = gy;
    m.g.position.set(mc.x + Math.sin(mc.t*40)*mc.shake*.15, gy, mc.z); m.g.rotation.y = mc.yaw; m.g.rotation.z = Math.sin(mc.t*33)*mc.shake*.05;
  }
  G.mEng = eng; G.boreOn = bore;
}
// KOPARKA: staje przed zębem, łyżka (2 ogniwa, odwrotna kinematyka) sięga do kostki ściany, zdejmuje do 3 kostek na kęs
function updateExcavator(mc, dt) {
  const m = mc.m, g = mc.goal;
  if (mc.st === 'in') { if (driveTo(mc, g.x, g.z, dt, 3)) { mc.st = 'turn'; mc.t = 0; } poseArm(m, .95, -.4, 0); return; }
  if (mc.st === 'turn') { mc.yaw += clamp(angDiff(PI/2, mc.yaw), -dt*2, dt*2); if (Math.abs(angDiff(PI/2, mc.yaw)) < .01) { mc.yaw = PI/2; mc.st = 'dig'; mc.t = 0; } return; }   /* przodem (łyżką) do zęba */
  if (mc.st !== 'dig') return;
  const per = 1.7/MODE().tempo, k = (mc.t % per)/per;
  if (!mc.tg || k < mc.lastK) { mc.tg = excTarget(mc); if (!mc.tg) { mc.goal = machineGoal(mc); mc.st = mc.goal ? 'in' : 'out'; return; } }
  const P = new T.Vector3(), q = mc.tg.p; m.arm.getWorldPosition(P);
  const lat = q.x - P.x, f = P.z - q.z + .2, slew = Math.atan2(lat, f), df = Math.hypot(f, lat) - .5, dy = q.y - P.y;
  const reach = ik2(df, dy, 3.5, 2.9), rest = { a: .95, b: -.4 };
  const w = k < .45 ? sstep(0, .45, k) : k < .6 ? 1 : 1 - sstep(.6, 1, k);
  m.body.rotation.y = -slew*w;
  poseArm(m, lerp(rest.a, reach.a, w), lerp(rest.b, reach.b, w), w);
  if (mc.lastK < .45 && k >= .45) { const t = mc.tg.t; let n = 0;      // kęs
    for (const c of excBite(mc.tg)) { if (removeCell(t, c.a, c.b, c.c, mc)) n++; } if (n) { DS.collapse(); t.attackT = .6; } }
  mc.lastK = k;
}
function poseArm(m, a, b, w) { m.arm.rotation.z = a; m.stick.rotation.z = b; m.bucket.rotation.z = -.4 - w*.8; }
function ik2(df, dy, L1, L2) {      // ramię (L1, od poziomu w górę) i drążek (L2, wisi w dół; obrót względem ramienia)
  const d = Math.min(L1 + L2 - .05, Math.max(.5, Math.hypot(df, dy))), base = Math.atan2(dy, df), a = base + Math.acos(clamp((L1*L1 + d*d - L2*L2)/(2*L1*d), -1, 1));
  const ex = Math.cos(a)*L1, ey = Math.sin(a)*L1, phi = Math.atan2(dy*d/Math.hypot(df, dy) - ey, df*d/Math.hypot(df, dy) - ex);
  return { a, b: phi + PI/2 - a };
}
function excTarget(mc) {     // najbardziej wysunięta kostka przedniej ściany przed koparką, nisko–średnio
  const t = mc.goal.t; let best = null, bs = 1e9;
  for (let a = 0; a < TW; a++) for (let bb = 0; bb < TH*.6; bb++) { let c = TD - 1; while (c >= 0 && !cellAt(t, a, bb, c)) c--; if (c < 0) continue;
    const p = cellPos(t, a, bb, c); if (Math.abs(p.x - mc.x) > 2.2) continue; const s = Math.abs(p.x - mc.x)*.5 + Math.abs(bb - 3)*.3 + (TD - 1 - c)*.8 + rnd()*.6; if (s < bs) { bs = s; best = { t, a, b: bb, c, p }; } }
  return best;
}
function excBite(tg) { const out = []; for (const [da, db] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) { const a = tg.a + da, bb = tg.b + db; let c = TD - 1; while (c >= 0 && !cellAt(tg.t, a, bb, c)) c--; if (c >= 0 && cellAt(tg.t, a, bb, c) !== MAT.SOFT) out.push({ a, b: bb, c }); if (out.length >= 3) break; } return out; }
// DŹWIG: staje w szczelinie przed zębami, obraca wysięgnik: gondola z łobuzem z pasa → na czubek zęba (cykl)
function updateCrane(mc, dt) {
  const m = mc.m, g = mc.goal;
  if (mc.st === 'in') { m.boom.rotation.z = .12; m.boom.scale.x = .55; mc.cable = 1.2; if (driveTo(mc, g.x, g.z, dt, 3)) { mc.st = 'pick'; mc.t = 0; } placeHook(mc, dt); return; }   // jazda: wysięgnik złożony
  const piv = new T.Vector3(); m.boom.getWorldPosition(piv);
  const top = V3(g.t.cx + (mc.x < g.t.cx ? -1 : 1)*1.2, 0, .6), d = Math.hypot(top.x - piv.x, top.z - piv.z), H = TOP_Y + 2.6 - piv.y, pitch = Math.atan2(H, d);   // teleskop: koniec zawsze 2,6 nad czubkami
  const lane = V3(piv.x + d*(mc.x < g.t.cx ? -1 : 1), 0, piv.z),   /* łobuz wsiada na pasie, po drugiej stronie niż ząb */ yaw = p => Math.atan2(-(p.z - piv.z), p.x - piv.x) - mc.yaw;
  m.boom.rotation.z = pitch; m.boom.scale.x = Math.hypot(H, d)/12; const per = 1/MODE().tempo, ph = mc.st;
  const slewTo = (p, sp) => { const w = angDiff(yaw(p), m.slew.rotation.y); m.slew.rotation.y += clamp(w, -dt*sp/per, dt*sp/per); return Math.abs(w) < .02; };
  if (ph === 'pick') { if (slewTo(lane, 1.2)) { mc.cable = Math.min(mc.cable + dt*6/per, tipY(mc) - gumY(lane.x, lane.z) - .1); if (tipY(mc) - mc.cable - gumY(lane.x, lane.z) < .2) { mc.st = 'load'; mc.t = 0; } } }
  else if (ph === 'load') { if (mc.t > .5/MODE().tempo && !mc.rider) { if (!G.ending && bacts.length < 22) { const h = m.hook.position, b = spawnBact(pick(['digger', 'digger', 'jack']), { x: h.x, z: h.z }); releaseJob(b); b.path = []; setSt(b, 'ride'); mc.rider = b; DS.hey && DS.hey(); } }
    if (mc.rider || mc.t > 2) { mc.st = 'lift'; } }
  else if (ph === 'lift') { mc.cable = Math.max(1.6, mc.cable - dt*5/per); if (mc.cable <= 1.6) mc.st = 'swing'; }
  else if (ph === 'swing') { if (slewTo(top, 1)) mc.st = 'lower'; }
  else if (ph === 'lower') { const fy = footY(g.t, top.x, top.z) ?? TOP_Y; mc.cable = Math.min(mc.cable + dt*4/per, tipY(mc) - fy - .05); if (tipY(mc) - mc.cable - fy < .1) { mc.st = 'drop'; mc.t = 0; } }
  else if (ph === 'drop') { const b = mc.rider; if (b && bacts.includes(b) && b.st === 'ride') { mc.rider = null; b.top = { t: g.t }; b.x = top.x; b.z = top.z; b.y = footY(g.t, top.x, top.z) ?? b.y; setSt(b, 'work'); } else mc.rider = null;
    if (mc.t > .4) { mc.st = 'lift2'; } }
  else if (ph === 'lift2') { mc.cable = Math.max(1.6, mc.cable - dt*5/per); if (mc.cable <= 1.6) mc.st = topCount(g.t) >= 4 ? 'wait' : 'pick'; }
  else if (ph === 'wait') { if (mc.t > 3 && topCount(g.t) < 4) mc.st = 'pick'; if (mc.t > 3) mc.t = 0; }
  if (mc.rider && (!bacts.includes(mc.rider) || mc.rider.st !== 'ride')) mc.rider = null;
  placeHook(mc, dt);
}
const topCount = t => bacts.filter(o => o.top && o.top.t === t).length;
function tipY(mc) { const p = new T.Vector3(); mc.m.tip.getWorldPosition(p); return p.y; }
function placeHook(mc) {
  const m = mc.m, tp = new T.Vector3(); m.g.updateMatrixWorld(true); m.tip.getWorldPosition(tp);
  m.hook.position.set(tp.x, tp.y - mc.cable, tp.z); m.line.position.copy(tp); m.line.scale.set(1, mc.cable, 1);
  if (mc.rider) { const b = mc.rider; b.x = tp.x; b.z = tp.z; b.y = tp.y - mc.cable - .05; b.ang = 0; }
}
// BOSS — KOMBAJN PRÓCHNICY: staje przed najzdrowszym zębem i drąży tunel (płaska podłoga, łukowe sklepienie, szerszy niż kombajn —
// nie wchodzi w kostki); kostki wylatują przed ząb; co 4 uderzenia młotkiem cofa się, po 14 — rozpada się. Kabina nie wjeżdża do zęba.
function updateBorer(mc, dt) {
  const m = mc.m, g = mc.goal; m.head.rotation.z += dt*(mc.st === 'bore' ? 9 : 2);
  for (const c of m.crew) CREW.anim(c, G.clock*1.3, mc.st === 'bore' ? 'work' : 'idle', dt);
  if (rnd() < dt*8) emit(mc.x - 1.2, mc.y + 5.6, mc.z + 3.2, rr(-.3, .3), rr(1.5, 3), rr(0, .5), .8, .4, .3, .45, -1);
  if (mc.st === 'in') { if (driveTo(mc, g.x, MLANE, dt, 2.6)) { mc.st = 'turn'; } mc.inTunnel = false; return 0; }
  if (mc.st === 'turn') { mc.yaw += clamp(angDiff(0, mc.yaw), -dt*1.5, dt*1.5); if (Math.abs(angDiff(0, mc.yaw)) < .01) { mc.yaw = 0; mc.st = 'bore'; mc.y0 = gumY(mc.x, mc.z); mc.acc = 0; } return 0; }
  if (mc.st === 'back') { mc.z = Math.min(MLANE, mc.z + dt*2.2); mc.inTunnel = mc.z < MLANE - .1; if (mc.z >= MLANE) { if (mc.leaving) { mc.st = 'out'; } else if (mc.t > 1.2) { mc.st = 'bore'; } } return 0; }
  if (mc.st !== 'bore') return 0;
  mc.inTunnel = true; mc.y = mc.y0;
  const t = g.t, face = mc.z - 2.55, axY = mc.y + 2.1;     // przód tarczy; najgłębiej do z = .3 (kabina zostaje przed zębem)
  if ((mc.acc += dt*MODE().tempo) > .22) { mc.acc = 0; let n = 0;
    for (const k of tunnelCells(t, mc.x, axY, face - .6)) { removeCell(t, k[0], k[1], k[2], mc); if (++n >= 4) break; } if (n) { t.attackT = .6; t.hurtT = .4; } }
  const blocked = tunnelCells(t, mc.x, axY, face - .35).length > 0;
  if (!blocked && face > .3) mc.z -= dt*.55*MODE().tempo;
  if (face <= .3 && !blocked) { mc.goal = machineGoal(mc) || g; mc.st = 'back'; mc.t = 0; mc.done = (mc.done || 0) + 1; }
  return 1;
}
function tunnelCells(t, x, axY, zFront) {      // kostki w profilu tunelu (|dx| ≤ 2.4, od −2.25 do łuku r 2.4) przed tarczą aż do zFront
  const out = [];
  for (let a = 0; a < TW; a++) for (let bb = 0; bb < TH; bb++) for (let c = TD - 1; c >= 0; c--) { if (!cellAt(t, a, bb, c)) continue; const p = cellPos(t, a, bb, c);
    if (p.z < zFront) break; const dx = p.x - x, dy = p.y - axY; if (Math.abs(dx) > 2.4 || dy < -2.25 || (dy > 0 && dx*dx + dy*dy > 2.4*2.4)) continue; out.push([a, bb, c, p.z]); }
  return out.sort((u, v) => v[3] - u[3]);
}
// KWASIARKA: staje na pasie przed zębem, celuje działkiem w przednią ścianę i pryska kwasem — szkliwo i zębina w plamie brązowieją
// (hp spada do ~0,3, kostki zostają na miejscu: wywiercić wiertarką, zalać żywicą, utwardzić lampą); co kilka sekund nowe miejsce
function updateAcid(mc, dt) {
  const m = mc.m, g = mc.goal;
  if (mc.st === 'in') { m.stream.visible = false; if (driveTo(mc, g.x, g.z, dt, 3.2)) { mc.st = 'aim'; mc.t = 0; mc.spot = acidSpot(mc); } return; }
  if (!mc.spot) { mc.goal = machineGoal(mc); mc.st = mc.goal ? 'in' : 'out'; return; }
  const P = new T.Vector3(); m.turret.getWorldPosition(P); const q = mc.spot.p, dx = q.x - P.x, dz = q.z - P.z, hd = Math.hypot(dx, dz);
  const want = Math.atan2(-dz, dx) - mc.yaw, pitch = Math.atan2(q.y - P.y - .25, hd);
  m.turret.rotation.y += clamp(angDiff(want, m.turret.rotation.y), -dt*2, dt*2); m.gun.rotation.z += clamp(pitch - m.gun.rotation.z, -dt*2, dt*2);
  const aimed = Math.abs(angDiff(want, m.turret.rotation.y)) < .03 && Math.abs(pitch - m.gun.rotation.z) < .03;
  if (mc.st === 'aim') { m.stream.visible = false; if (aimed) { mc.st = 'spray'; mc.t = 0; } return; }
  if (mc.st === 'spray') {
    const L = Math.hypot(hd, q.y - P.y - .25) - 2.3; m.stream.visible = true; m.stream.scale.set(Math.max(.1, L), 1 + Math.sin(G.clock*30)*.15, 1 + Math.cos(G.clock*27)*.15);
    if (rnd() < dt*40) emit(q.x + rr(-.6, .6), q.y + rr(-.4, .6), q.z + .4, rr(-2, 2), rr(.5, 2.5), rr(0, 2), .5, .6, 1, .25, 6);
    acidAt(g.t, q, dt*MODE().tempo); DS.uv && DS.uv(.4);
    if (mc.t > 4.5/MODE().tempo) { m.stream.visible = false; mc.spot = acidSpot(mc); mc.st = 'aim'; mc.t = 0; if (rnd() < .35) { mc.goal = machineGoal(mc) || g; mc.st = 'in'; } } }
}
function acidSpot(mc) {     // zdrowe miejsce przedniej ściany w zasięgu (najbardziej wysunięta kostka szkliwa)
  const t = mc.goal.t, cand = [];
  for (let a = 1; a < TW - 1; a += 2) for (let bb = 1; bb < TH - 1; bb += 2) { let c = TD - 1; while (c >= 0 && !cellAt(t, a, bb, c)) c--; if (c < 0) continue;
    const k = tIdx(a, bb, c); if (t.mat[k] !== MAT.ENAMEL && t.mat[k] !== MAT.DENTIN || t.hp[k] < .6) continue; const p = cellPos(t, a, bb, c); if (Math.abs(p.x - mc.x) < 6) cand.push({ p, s: rnd() }); }
  return cand.length ? pick(cand) : null;
}
function acidAt(t, p, dt) { let any = false;
  cellsNear(t, p, 1.5, (k, a, bb, c, q, d) => { const m = t.mat[k]; if (m !== MAT.ENAMEL && m !== MAT.DENTIN) return; const lo = .3; if (t.hp[k] > lo) { t.hp[k] = Math.max(lo, t.hp[k] - dt*.45*(1.6 - d)); t.shk[k] = .4; any = true; } });
  if (any) { t.dirty = true; t.attackT = .4; t.shaking = true; }
}
// łobuzy omijają maszyny (koło wokół maszyny)
// (tylko w bok, wzdłuż pasa — nigdy w stronę zęba; potem i tak pilnuje pushOut)
function pushMach(b) { for (const mc of machines) { if (mc.st === 'dead') continue; const r = MACH[mc.kind].r, dx = b.x - mc.x, dz = b.z - mc.z;
  if (Math.abs(dz) < r && Math.abs(dx) < r && b.y < 4) { const w = Math.sqrt(r*r - dz*dz); if (Math.abs(dx) < w) b.x = mc.x + (dx < 0 ? -w : w); } }
  const p = pushOut(b.x, b.z, BACT_R); b.x = p.x; b.z = p.z; }

