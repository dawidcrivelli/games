'use strict';
// Mikro-Doktor: ciężki sprzęt złych bakterii — koparka, dźwig, kwasiarka, boss Kombajn Próchnicy — i DROGA, po której jeżdżą (razem z wywrotkami).
// Ładowany przed game.js: przy ładowaniu tylko deklaracje; stan i funkcje game.js używane dopiero w czasie gry.
// Skrypt poziomu: { machine: 'excavator' | 'crane' | 'acid' | 'borer' }.
// DROGA (ROAD_Z, mouth.js): jeden pas przed zębami. Pojazdy się nie mijają, więc każdy REZERWUJE odcinek od miejsca, gdzie stoi, do celu (v.gx);
//   nowy cel wolno wybrać tylko wtedy, gdy odcinek nie nachodzi na cudze rezerwacje (roadFree). Za ekranem (|x| > EDGE_X + 1) miejsca jest dowoli.
// Zepsuta maszyna nie odjeżdża: po każdym uderzeniu młotka gubi części i dymi, po ostatnim rozpada się w miejscu, a kierowca ucieka.
// wymaga (game.js): teeth, bacts, trucks, candies, chunks, G, LV, MODE, spawnBact, releaseJob, setSt, removeCell, flick, say, banner, after, cloud,
//   footY, cellPos, cellAt, tIdx, toScreen, debris, emit, DS, EDGE_X, pushOut, BACT_R; (mouth.js) LANE_Z, ROAD_Z, gumY; (teeth.js) TOOTH_P, TY, TOP_Y, TW, TH, TD, MAT

/* =====================================================================
   DROGA: rezerwacje odcinków
   ===================================================================== */
const machines = [], ROAD_HL = { excavator: 2.7, crane: 3.7, acid: 3.1, borer: 3.7, truck: 2.8 };   // pół długości pojazdu wzdłuż drogi
const vehicles = () => machines.concat(trucks);
function roadSpan(v, a, b) { const E = EDGE_X + 1, h = ROAD_HL[v.kind]; return [Math.max(-E, Math.min(a, b) - h), Math.min(E, Math.max(a, b) + h)]; }
function roadFree(v, a, b) { const [lo, hi] = roadSpan(v, a, b); if (hi <= lo) return true;
  for (const o of vehicles()) { if (o === v) continue; const [p, q] = roadSpan(o, o.x, o.gx ?? o.x); if (q > p && lo < q + .6 && hi > p - .6) return false; } return true; }
// wyjazd za ekran: najpierw w swoją stronę, potem w drugą; gdy obie zajęte — czeka (zwraca null)
function roadExit(v) { const s = v.x < 0 ? -1 : 1; for (const sd of [s, -s]) { const x = sd*(EDGE_X + 5); if (roadFree(v, v.x, x)) { v.gx = x; return x; } } return null; }

/* =====================================================================
   MASZYNY: wjeżdżają z boku po drodze, młotek je psuje (hp)
   ===================================================================== */
const MACH = { excavator: { hp: 3, off: 0 }, crane: { hp: 3, off: 0 }, acid: { hp: 3, off: 0 }, borer: { hp: 14, off: -PI/2 } };   // off: przód modelu (+x = 0, −z = −π/2)
const MACH_NAME = { excavator: 'Koparka', crane: 'Dźwig', acid: 'Kwasiarka' };
function spawnMachine(kind, tries = 0) {
  let goal = null, sd = 0;
  for (const s of rnd() < .5 ? [-1, 1] : [1, -1]) { goal = machineGoal({ kind, x: s*(EDGE_X + 4) }); if (goal) { sd = s; break; } }
  if (!goal) { if (tries < 14) after(3, () => { if (!G.ending && G.run) spawnMachine(kind, tries + 1); }); return null; }   // droga zajęta — spróbuje za chwilę
  const m = CREW[kind](), mc = { kind, m, x: sd*(EDGE_X + 4), z: ROAD_Z, y: 0, hp: MACH[kind].hp, hp0: MACH[kind].hp, st: 'in', t: 0, yaw: (sd > 0 ? PI : 0) + MACH[kind].off, shake: 0, lean: 0, leanX: 0, goal, gx: goal.x };
  for (const d of m.crew || [m.drv]) d.g.traverse(o => { o.userData.drv = true; }); if (m.stream) m.stream.traverse(o => { o.userData.drv = true; });
  if (kind === 'crane') { scene.add(m.hook); scene.add(m.line); mc.cable = 1.2; mc.rad = 3; }
  m.g.position.set(mc.x, gumY(mc.x, mc.z), mc.z); scene.add(m.g); machines.push(mc);
  if (kind === 'borer') { banner('KOMBAJN PRÓCHNICY!', 'red'); say('Uwaga! Kombajn Próchnicy! Wal w niego młotkiem, dużo razy, aż się rozpadnie!'); }
  else if (kind === 'excavator') say('Koparka! Ona wygryza całe kawałki zęba. Walnij ją młotkiem trzy razy!');
  else if (kind === 'acid') say('Kwasiarka! Pryska kwasem i psuje szkliwo na brązowo. Walnij ją młotkiem, a brązowe kostki wywierć i zaplombuj!');
  else say('Dźwig! Wozi łobuzy na czubki zębów. Walnij go młotkiem!');
  return mc;
}
// gdzie stanie: przed zębem (najzdrowszym, bez innej maszyny), do którego da się dojechać wolną drogą; dźwig — przed szczeliną obok zęba (oś obrotu w osi szczeliny)
function machineGoal(mc) {
  const busy = t => machines.some(o => o !== mc && o.goal && o.goal.t === t), cand = [];
  for (const t of teeth) { if (busy(t)) continue;
    const xs = mc.kind === 'crane' ? [-1, 1].map(s => { const g = t.cx + s*TOOTH_P/2; return { x: g + (mc.x < g ? 1 : -1), piv: g, s }; }).filter(c => Math.abs(c.piv) < 15)
      : [{ x: t.cx + (mc.kind === 'borer' ? 0 : mc.kind === 'acid' ? rr(-3.5, 3.5) : rr(-1.6, 1.6)) }];
    for (const c of xs) { if (!roadFree(mc, mc.x, c.x)) continue; if (c.piv !== undefined && candies.some(k => Math.abs(k.x - c.piv) < 3)) continue;
      cand.push({ t, x: c.x, z: ROAD_Z, piv: c.piv, s: c.s, sc: toothHealth(t) + rnd()*.2 }); } }
  cand.sort((u, v) => v.sc - u.sc); return cand[0] || null;
}
function setGoal(mc, g) { mc.goal = g; mc.gx = g.x; mc.st = 'in'; mc.t = 0; }
function nearMachine(sx, sy, r) { let best = null, bd = 1e9; for (const mc of machines) { const s = toScreen(mc.x, mc.kind === 'borer' ? 2.5 : 1.8, mc.z), d = Math.hypot(s.X - sx, s.Y - sy); if (d < r*(mc.kind === 'borer' ? 2.6 : 2) && d < bd) { bd = d; best = mc; } } return best; }
function hitMachine(mc) {
  mc.hp--; mc.shake = 1; DS.bonk(); G.shake = Math.max(G.shake || 0, .5);
  for (let i = 0; i < 18; i++) emit(mc.x + rr(-1.5, 1.5), rr(1, 3.5), mc.z + rr(-1, 1), rr(-5, 5), rr(2, 7), rr(-2, 4), .5, 2.6, 2, .6, 12);
  if (mc.hp <= 0) return wreck(mc);
  if (mc.kind !== 'borer' || mc.hp % 2 === 0) damage(mc);
  if (mc.kind === 'borer' && mc.hp % 4 === 0) { mc.st = 'back'; mc.t = 0; say('Kombajn się cofa! Jeszcze!', false); }
  return true;
}
// USZKODZENIA: wgniecenia i okopcenie (kilka części krzywo i ciemniej), drobne części odpadają (koła, lampy, szyby, obręcze), maszyna się przechyla
const SOOT = new Map();
const soot = mat => { if (!SOOT.has(mat)) { const c = mat.clone(); if (c.color) c.color.multiplyScalar(.5); SOOT.set(mat, c); } return SOOT.get(mat); };
function toDebris(o, pow) { const p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3(); o.updateWorldMatrix(true, false); o.matrixWorld.decompose(p, q, s); scene.add(o); o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s);
  debris.push({ o, vx: rr(-4, 4)*pow, vy: rr(4, 9)*pow, vz: rr(-1.5, 5)*pow, rx: rr(-6, 6), rz: rr(-6, 6), t: 0, bounce: 2 }); }
function damage(mc) {
  const m = mc.m, parts = [], loose = []; m.g.updateMatrixWorld(true);
  m.g.traverse(o => { if (!o.isMesh || o.userData.drv) return; parts.push(o); if (o.parent === m.g || o.parent === m.body) { o.geometry.boundingSphere || o.geometry.computeBoundingSphere(); const sc = new T.Vector3(); o.getWorldScale(sc); if (o.geometry.boundingSphere.radius*Math.max(sc.x, sc.y, sc.z) < 1.25) loose.push(o); } });
  for (let i = 0; i < 4 && parts.length; i++) { const o = pick(parts); o.rotation.x += rr(-.14, .14); o.rotation.z += rr(-.14, .14); o.material = soot(o.material); }
  for (let i = 0; i < 2 && loose.length; i++) { const o = loose.splice(Math.floor(rnd()*loose.length), 1)[0]; toDebris(o, .8); }
  mc.lean += rr(.05, .09)*(rnd() < .5 ? -1 : 1); mc.leanX += rr(-.05, .05);
  for (let i = 0; i < 5; i++) cloud(mc.x + rr(-1, 1), mc.y + rr(2, 3.5), mc.z + rr(-.6, .6), rr(-.6, .6), rr(1.5, 3), rr(-.3, .3), rr(.9, 1.5), 1.4, 4.2, 0x3a3a40, .8);
  DS.collapse();
}
// ROZPAD: wszystkie części lecą na boki i odbijają się od dziąsła, kierowca wyskakuje (oszołomiony, potem ucieka do bazy); boss — załoga leci do śliny
function wreck(mc) {
  const m = mc.m, boss = mc.kind === 'borer', parts = []; m.g.updateMatrixWorld(true); G.machDown = (G.machDown || 0) + 1; G.shake = 1; DS.collapse();
  if (mc.rider) { const b = mc.rider; mc.rider = null; flick(b); }
  const crew = m.crew || [m.drv], at = crew.map(c => { const p = new T.Vector3(); c.g.getWorldPosition(p); return p; });
  for (const c of crew) if (c.g.parent) c.g.parent.remove(c.g);
  m.g.traverse(o => { if (o.isMesh && !o.userData.drv) parts.push(o); }); if (m.hook) m.hook.traverse(o => { if (o.isMesh) parts.push(o); });
  for (const o of parts) toDebris(o, boss ? 1.4 : 1.1);
  removeMachine(mc);
  for (let i = 0; i < (boss ? 70 : 34); i++) emit(mc.x + rr(-2, 2), rr(1, 4), mc.z + rr(-1.5, 1.5), rr(-7, 7), rr(3, 10), rr(-5, 6), 1, 2.6, rr(1.2, 2.2), .5, 10);
  for (let i = 0; i < (boss ? 16 : 9); i++) cloud(mc.x + rr(-2, 2), mc.y + rr(1, 4), mc.z + rr(-1, 1), rr(-1.5, 1.5), rr(1.5, 4), rr(-.5, 1), rr(1, 2), 1.2, 4.5, i % 3 ? 0x34343a : 0xff9a3a, .75, i % 3 === 0);
  at.forEach((p, i) => { const b = spawnBact(boss ? 'jack' : crew[i].kind === 'builder' ? 'builder' : 'digger', { x: p.x, z: Math.min(p.z, ROAD_Z) }); if (!b) return; b.y = p.y;
    if (boss) flick(b); else { releaseJob(b); b.path = []; setSt(b, 'dizzy'); b.dizzyT = 1.4; b.fall = true; b.vy = 9; b.vz = -1.5; b.vx = rr(-1.5, 1.5); b.bonked = true; DS.hey(); } });
  if (boss) { DS.whistle(); banner('BRAWO!', 'mint'); say('Kombajn Próchnicy rozbity! Teraz zalej tunel żywicą i utwardź lampą.'); G.bossDown = true; }
  else say(MACH_NAME[mc.kind] + ' rozbita na kawałki! Kierowca ucieka!'.replace('rozbita', mc.kind === 'crane' ? 'rozbity' : 'rozbita'), false);
  return true;
}
function removeMachine(mc) { scene.remove(mc.m.g); if (mc.m.hook) { scene.remove(mc.m.hook); scene.remove(mc.m.line); } if (mc.rider && bacts.includes(mc.rider)) removeBact(mc.rider); const i = machines.indexOf(mc); if (i >= 0) machines.splice(i, 1); }
function machinesHome() { for (const mc of machines) { if (mc.rider) { const b = mc.rider; mc.rider = null; flick(b); } mc.st = mc.kind === 'borer' && mc.z < BORE_Z - .05 ? 'back' : 'out'; mc.leaving = true; mc.exit = null; } }
// jazda: najpierw na drogę (z — tylko kombajn z niej zjeżdża), potem wzdłuż niej do x; zwraca true po dojechaniu
function driveTo(mc, x, z, dt, spd) {
  const s = spd*dt*MODE().spd, off = MACH[mc.kind].off, dz = z - mc.z, dx = x - mc.x;
  if (Math.abs(dz) > .05) { mc.z += Math.sign(dz)*Math.min(Math.abs(dz), s); return false; }
  if (Math.abs(dx) > .05) { const want = (dx > 0 ? 0 : PI) + off; mc.yaw += clamp(angDiff(want, mc.yaw), -dt*3, dt*3); if (Math.abs(angDiff(want, mc.yaw)) < .3) mc.x += Math.sign(dx)*Math.min(Math.abs(dx), s); return false; }
  return true;
}
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
function updateMachines(dt) {
  let eng = 0, bore = 0;
  for (const mc of machines.slice()) {
    mc.t += dt; mc.shake = Math.max(0, mc.shake - dt*3); const m = mc.m;
    if (G.ending && !mc.leaving) machinesHome();
    if (mc.st === 'out') { eng = Math.max(eng, .6); if (m.stream) m.stream.visible = false;
      if (mc.kind === 'excavator') { m.body.rotation.y += clamp(angDiff(0, m.body.rotation.y), -dt*2.5, dt*2.5); poseArm(m, .95, -.4, 0); }
      if (mc.kind === 'crane') { craneFold(mc, dt); placeHook(mc); }
      if (mc.exit == null) mc.exit = roadExit(mc);
      if (mc.exit != null && (driveTo(mc, mc.exit, ROAD_Z, dt, 4.5) || Math.abs(mc.x) > EDGE_X + 4.5)) { removeMachine(mc); continue; } }
    else if (mc.st === 'idle') { if (mc.kind === 'crane') { craneFold(mc, dt); placeHook(mc); } if (mc.t > 3) { mc.t = 0; const g = machineGoal(mc); if (g) setGoal(mc, g); } }   // nie ma dokąd jechać — czeka
    else if (mc.kind === 'excavator') updateExcavator(mc, dt);
    else if (mc.kind === 'crane') updateCrane(mc, dt);
    else if (mc.kind === 'acid') updateAcid(mc, dt);
    else if (mc.kind === 'borer') bore = Math.max(bore, updateBorer(mc, dt));
    if (mc.st === 'in' || mc.st === 'back') eng = Math.max(eng, .7);
    if (!machines.includes(mc)) continue;
    const gy = mc.kind === 'borer' && mc.inTunnel ? mc.y : gumY(mc.x, mc.z); mc.y = gy;
    m.g.position.set(mc.x + Math.sin(mc.t*40)*mc.shake*.15, gy, mc.z); m.g.rotation.set(mc.leanX, mc.yaw, Math.sin(mc.t*33)*mc.shake*.05 + mc.lean);
    const k = 1 - mc.hp/mc.hp0;      // dym z uszkodzonej maszyny (im gorzej, tym gęstszy i ciemniejszy), przy końcu iskry
    if (k > 0 && rnd() < dt*(3 + k*12)) cloud(mc.x + rr(-.8, .8), gy + rr(2.4, 3.4), mc.z + rr(-.5, .5), rr(-.3, .3), rr(1.2, 2.4), rr(-.2, .2), rr(1.1, 2), 1.2, 3.6 + k*2, k > .6 ? 0x2a2a30 : 0x77777f, .5 + k*.35);
    if (k > .6 && rnd() < dt*8) emit(mc.x + rr(-1, 1), gy + rr(1.5, 3), mc.z + rr(-.6, .6), rr(-3, 3), rr(2, 5), rr(-2, 2), .5, 2.6, 1.6, .4, 12);
    for (const ch of chunks) if (ch.st === 'ground' && ch.z > ROAD_Z - 1.9 && Math.abs(ch.x - mc.x) < ROAD_HL[mc.kind]) ch.z = ROAD_Z - 1.9;   // kostki nie leżą pod maszyną
  }
  G.mEng = eng; G.boreOn = bore;
}
// KOPARKA: gąsienice zostają wzdłuż drogi, obraca się samo nadwozie (body) — łyżką do zęba; ramię (2 ogniwa, odwrotna kinematyka) sięga do kostki ściany, do 3 kostek na kęs
function updateExcavator(mc, dt) {
  const m = mc.m, g = mc.goal, toTooth = PI/2 - mc.yaw;
  if (mc.st === 'in') { m.body.rotation.y += clamp(angDiff(0, m.body.rotation.y), -dt*2.5, dt*2.5); poseArm(m, .95, -.4, 0); if (driveTo(mc, g.x, g.z, dt, 3)) { mc.st = 'turn'; mc.t = 0; } return; }
  if (mc.st === 'turn') { const d = angDiff(toTooth, m.body.rotation.y); m.body.rotation.y += clamp(d, -dt*2, dt*2); if (Math.abs(d) < .02) { mc.st = 'dig'; mc.t = 0; mc.lastK = 1; mc.tg = null; } return; }
  if (mc.st !== 'dig') return;
  const per = 1.7/MODE().tempo, k = (mc.t % per)/per;
  if (!mc.tg || k < mc.lastK) { mc.tg = excTarget(mc); if (!mc.tg) { const ng = machineGoal(mc); if (ng) setGoal(mc, ng); else { mc.st = 'idle'; mc.t = 0; } return; } }
  const P = new T.Vector3(), q = mc.tg.p; m.arm.getWorldPosition(P);
  const lat = q.x - P.x, f = P.z - q.z + .2, slew = Math.atan2(lat, f), df = Math.hypot(f, lat) - .5, dy = q.y - P.y;
  const reach = ik2(df, dy, 3.5, 2.9), rest = { a: .95, b: -.4 };
  const w = k < .45 ? sstep(0, .45, k) : k < .6 ? 1 : 1 - sstep(.6, 1, k);
  m.body.rotation.y = toTooth - slew*w;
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
// DŹWIG: stoi na drodze przed szczeliną obok zęba (oś obrotu w osi szczeliny). Wysięgnik teleskopowy: koniec zawsze CRANE_H nad czubkami zębów,
// zmienia się tylko zasięg (mc.rad). Cykl: gondola w dół przed dźwig (pas łobuzów) → łobuz wsiada → w górę → obrót nad ząb → w dół na czubek → wysiada.
const CRANE_H = 3.2, CRANE_SPD = 1.9;      // ×1,9 szybciej niż pierwsza wersja — łobuz na czubku co ~5 s (rusztowanie: 12 s budowy)
function craneAim(mc, dt, ang, rad, sp) { const m = mc.m, w = angDiff(ang - mc.yaw, m.slew.rotation.y), dr = rad - mc.rad; m.slew.rotation.y += clamp(w, -dt*sp, dt*sp); mc.rad += clamp(dr, -dt*sp*4, dt*sp*4);
  const pv = new T.Vector3(); m.boom.getWorldPosition(pv); const H = TOP_Y + CRANE_H - pv.y; m.boom.rotation.z = Math.atan2(H, mc.rad); m.boom.scale.x = Math.hypot(H, mc.rad)/12; return Math.abs(w) < .02 && Math.abs(dr) < .05; }
function craneFold(mc, dt) { const m = mc.m; m.slew.rotation.y += clamp(angDiff(0, m.slew.rotation.y), -dt*2, dt*2); m.boom.rotation.z += clamp(.12 - m.boom.rotation.z, -dt*2, dt*2); m.boom.scale.x += clamp(.55 - m.boom.scale.x, -dt, dt); mc.cable = Math.max(1.2, mc.cable - dt*8); mc.rad = 3; }
function updateCrane(mc, dt) {
  const m = mc.m, g = mc.goal;
  if (mc.st === 'in') { craneFold(mc, dt); if (driveTo(mc, g.x, g.z, dt, 3.4)) { mc.st = 'pick'; mc.t = 0; } placeHook(mc); return; }   // jazda: wysięgnik złożony
  const piv = new T.Vector3(); m.slew.getWorldPosition(piv);
  const top = V3(g.t.cx + g.s*1.6, 0, .6), lane = V3(piv.x, 0, LANE_Z - .5), sp = CRANE_SPD*MODE().tempo, ph = mc.st;
  const aim = p => craneAim(mc, dt, Math.atan2(-(p.z - piv.z), p.x - piv.x), Math.hypot(p.x - piv.x, p.z - piv.z), sp);
  if (ph === 'pick') { if (aim(lane)) { const gy = gumY(lane.x, lane.z); mc.cable = Math.min(mc.cable + dt*6*sp, tipY(mc) - gy - .1); if (tipY(mc) - mc.cable - gy < .2) { mc.st = 'load'; mc.t = 0; } } }
  else if (ph === 'load') { if (mc.t > .35/MODE().tempo && !mc.rider) { if (!G.ending && bacts.length < 22) { const h = m.hook.position, b = spawnBact(pick(['digger', 'digger', 'jack']), { x: h.x, z: h.z }); releaseJob(b); b.path = []; setSt(b, 'ride'); mc.rider = b; DS.hey && DS.hey(); } }
    if (mc.rider || mc.t > 2) { mc.st = 'lift'; } }
  else if (ph === 'lift') { mc.cable = Math.max(1.6, mc.cable - dt*6*sp); if (mc.cable <= 1.6) mc.st = 'swing'; }
  else if (ph === 'swing') { if (aim(top)) mc.st = 'lower'; }
  else if (ph === 'lower') { aim(top); const fy = footY(g.t, top.x, top.z) ?? TOP_Y; mc.cable = Math.min(mc.cable + dt*4*sp, tipY(mc) - fy - .05); if (tipY(mc) - mc.cable - fy < .1) { mc.st = 'drop'; mc.t = 0; } }
  else if (ph === 'drop') { const b = mc.rider; if (b && bacts.includes(b) && b.st === 'ride') { mc.rider = null; b.top = { t: g.t }; b.x = top.x; b.z = top.z; b.y = footY(g.t, top.x, top.z) ?? b.y; setSt(b, 'work'); } else mc.rider = null;
    if (mc.t > .3) { mc.st = 'lift2'; } }
  else if (ph === 'lift2') { mc.cable = Math.max(1.6, mc.cable - dt*6*sp); if (mc.cable <= 1.6) { mc.st = topCount(g.t) >= 4 ? 'wait' : 'pick'; mc.t = 0; } }
  else if (ph === 'wait') { if (mc.t > 3 && topCount(g.t) < 4) mc.st = 'pick'; if (mc.t > 3) mc.t = 0; }
  if (mc.rider && (!bacts.includes(mc.rider) || mc.rider.st !== 'ride')) mc.rider = null;
  placeHook(mc);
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
const BORE_D = 1.6, BORE_Z = 6.2;      // tu kombajn stoi przodem do zęba, zanim zacznie drążyć (tarcza tuż przed ścianą)
function updateBorer(mc, dt) {
  const m = mc.m, g = mc.goal; m.head.rotation.z += dt*(mc.st === 'bore' ? 9 : 2);
  if (mc.st === 'bore') mc.sw = (mc.sw || 0) + dt*1.7; m.head.position.x = lerp(m.head.position.x, mc.st === 'bore' ? Math.sin(mc.sw)*1.9 : 0, Math.min(1, dt*6));      // tarcza jeździ w bok po całej szerokości zęba
  for (const c of m.crew) CREW.anim(c, G.clock*1.3, mc.st === 'bore' ? 'work' : 'idle', dt);
  if (rnd() < dt*8) emit(mc.x - 1.2, mc.y + 5.6, mc.z + 3.2, rr(-.3, .3), rr(1.5, 3), rr(0, .5), .8, .4, .3, .45, -1);
  if (mc.st === 'in') { if (driveTo(mc, g.x, ROAD_Z, dt, 2.6)) { mc.st = 'turn'; } mc.inTunnel = false; return 0; }
  if (mc.st === 'turn') { mc.yaw += clamp(angDiff(0, mc.yaw), -dt*1.5, dt*1.5); mc.z = Math.max(BORE_Z, mc.z - dt*1.2); if (Math.abs(angDiff(0, mc.yaw)) < .01 && mc.z <= BORE_Z) { mc.yaw = 0; mc.st = 'bore'; mc.y0 = gumY(mc.x, mc.z); mc.acc = 0; } return 0; }
  if (mc.st === 'back') { mc.z = Math.min(BORE_Z, mc.z + dt*2.2); mc.inTunnel = mc.z < BORE_Z - .1; if (mc.z >= BORE_Z) { if (mc.leaving) { mc.st = 'out'; } else if (Math.abs(g.x - mc.x) > .1) { mc.st = 'in'; } else if (mc.t > 1.2) { mc.st = 'bore'; } } return 0; }
  if (mc.st !== 'bore') return 0;
  mc.inTunnel = true; mc.y = mc.y0;
  const t = g.t, face = mc.z - 2.55, axY = mc.y + 2.1, hx = mc.x + m.head.position.x, END = TDW/2 - BORE_D;     // przód tarczy; frezuje cały dół przodu zęba (cała szerokość) na głębokość BORE_D, nie tunel w głąb
  if ((mc.acc += dt*MODE().tempo) > .14) { mc.acc = 0; let n = 0;
    for (const k of tunnelCells(t, hx, axY, face - .6)) { removeCell(t, k[0], k[1], k[2], mc); if (++n >= 12) break; } if (n) { t.attackT = .6; t.hurtT = .4; } }
  const blocked = tunnelCells(t, hx, axY, face - .35).length > 0;
  if (!blocked && face > END) mc.z -= dt*.8*MODE().tempo;
  if (face <= END && !blocked) { const ng = machineGoal(mc); if (ng) { mc.goal = ng; mc.gx = ng.x; } mc.st = 'back'; mc.t = 0; mc.done = (mc.done || 0) + 1; }
  return 1;
}
function tunnelCells(t, x, axY, zFront) {      // kostki w pasie frezowania: cała szerokość zęba, od −2.25 do +2.4 wokół osi tarczy, przed tarczą aż do zFront; najpierw najbliższe tarczy (x)
  const out = [];
  for (let a = 0; a < TW; a++) for (let bb = 0; bb < TH; bb++) for (let c = TD - 1; c >= 0; c--) { if (!cellAt(t, a, bb, c)) continue; const p = cellPos(t, a, bb, c);
    if (p.z < zFront) break; const dy = p.y - axY; if (dy < -2.25 || dy > 2.4) continue; out.push([a, bb, c, p.z - Math.abs(p.x - x)*.12]); }
  return out.sort((u, v) => v[3] - u[3]);
}
// KWASIARKA: staje na pasie przed zębem, celuje działkiem w przednią ścianę i pryska kwasem — szkliwo i zębina w plamie brązowieją
// (hp spada do ~0,3, kostki zostają na miejscu: wywiercić wiertarką, zalać żywicą, utwardzić lampą); co kilka sekund nowe miejsce
function updateAcid(mc, dt) {
  const m = mc.m, g = mc.goal;
  if (mc.st === 'in') { m.stream.visible = false; if (driveTo(mc, g.x, g.z, dt, 3.2)) { mc.st = 'aim'; mc.t = 0; mc.spot = acidSpot(mc); } return; }
  if (!mc.spot) { m.stream.visible = false; const ng = machineGoal(mc); if (ng) setGoal(mc, ng); else { mc.st = 'idle'; mc.t = 0; mc.spot = acidSpot(mc); if (mc.spot) mc.st = 'aim'; } return; }
  const P = new T.Vector3(); m.turret.getWorldPosition(P); const q = mc.spot.p, dx = q.x - P.x, dz = q.z - P.z, hd = Math.hypot(dx, dz);
  const want = Math.atan2(-dz, dx) - mc.yaw, pitch = Math.atan2(q.y - P.y - .25, hd);
  m.turret.rotation.y += clamp(angDiff(want, m.turret.rotation.y), -dt*2, dt*2); m.gun.rotation.z += clamp(pitch - m.gun.rotation.z, -dt*2, dt*2);
  const aimed = Math.abs(angDiff(want, m.turret.rotation.y)) < .03 && Math.abs(pitch - m.gun.rotation.z) < .03;
  if (mc.st === 'aim') { m.stream.visible = false; if (aimed) { mc.st = 'spray'; mc.t = 0; } return; }
  if (mc.st === 'spray') {
    const L = Math.hypot(hd, q.y - P.y - .25) - 2.3; m.stream.visible = true; m.stream.scale.set(Math.max(.1, L), 1 + Math.sin(G.clock*30)*.15, 1 + Math.cos(G.clock*27)*.15);
    if (rnd() < dt*5) cloud(q.x + rr(-.5, .5), q.y + rr(-.2, .5), q.z + .5, rr(-.3, .3), rr(.8, 1.6), rr(.2, .8), rr(.7, 1.2), .5, 1.8, 0xa8ff5a, .45);
    if (rnd() < dt*40) emit(q.x + rr(-.6, .6), q.y + rr(-.4, .6), q.z + .4, rr(-2, 2), rr(.5, 2.5), rr(0, 2), .5, .6, 1, .25, 6);
    acidAt(g.t, q, dt*MODE().tempo); DS.uv && DS.uv(.4);
    if (mc.t > 4.5/MODE().tempo) { m.stream.visible = false; mc.spot = acidSpot(mc); mc.st = 'aim'; mc.t = 0; if (rnd() < .35) { const ng = machineGoal(mc); if (ng) setGoal(mc, ng); } } }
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
// łobuzy omijają pojazdy na drodze: prostokąt pojazdu, wypychanie tylko wzdłuż drogi (nigdy w stronę zęba), płynnie; potem i tak pilnuje pushOut
function pushMach(b, dt) { for (const v of vehicles()) { const h = ROAD_HL[v.kind] + .5, dx = b.x - v.x, dz = b.z - v.z;
  if (Math.abs(dz) < 2.1 && Math.abs(dx) < h && b.y < 4) b.x += (dx < 0 ? -1 : 1)*Math.min(h - Math.abs(dx), 9*dt); }
  const p = pushOut(b.x, b.z, BACT_R); b.x = p.x; b.z = p.z; }
