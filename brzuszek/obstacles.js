'use strict';
// Mikro-Doktor: Brzuszek — przeszkody, które trzeba ominąć sterowaniem, i efekty płynów na łodzi:
// fałda (fold): błona w poprzek jelita z jedną świecącą dziurą — łódź przepływa tylko przez dziurę, inaczej odbija się do tyłu;
//   pociski i bakterie też nie przechodzą przez błonę (wspólna reguła: foldBlocks w collideAll / updateBullets); pościg (kupa, tasiemiec) ją rozrywa.
// żółć (jet) spycha łódź w bok i ochlapuje szybę; śluz (mucus) klei się do szyby i spowalnia; kwas (krople, kałuże, dno żołądka) syczy i zielenieje na szybie.
// wymaga: brzuszek/gut.js, brzuszek/models.js, brzuszek/ents.js; stan gry z game.js (G, SUBS, say, splatGlass, puff, sparks, hurtSub)

// ---------- fałda z dziurą ----------
const FOLD_HOLE = () => G.adult ? 1.75 : 2.6;       // dziecko: duża dziura (środek przesunięty do osi, jeśli przy ścianie się nie mieści)
function rawR(s) { const x = clamp(s/GUT_DS, 0, GUT.N), i = Math.min(GUT.N - 1, Math.floor(x)); return GUT.RB[i] + (GUT.RB[i + 1] - GUT.RB[i])*(x - i); }
const _foldMats = {};
function foldMat() { const k = G.lv; if (_foldMats[k]) return _foldMats[k]; const D = LV(), map = GUT.wallMat.map ? GUT.wallMat.map.clone() : null;
  if (map) { map.needsUpdate = true; map.wrapS = map.wrapT = T.RepeatWrapping; map.repeat.set(.12, .12); }
  return (_foldMats[k] = { wall: new T.MeshPhysicalMaterial({ color: new T.Color(.42, .34, .36), map, roughness: .62, clearcoat: .35, clearcoatRoughness: .4, side: T.DoubleSide }),      // ciemniej: błona stoi naprzeciw reflektora
    rim: new T.MeshBasicMaterial({ color: new T.Color(D.sss).multiplyScalar(2.2), transparent: true, opacity: .9 }) }); }
function mkFold(e) {
  const R = rawR(e.s)*1.04, hr = FOLD_HOLE(), rh = Math.min(gutR(e.s) - SUB_R - .1, R - hr - .25), sh = new T.Shape(); sh.absarc(0, 0, R, 0, TAU, false);       // rh: odległość środka dziury od osi
  const hole = new T.Path(); hole.absarc(0, -rh, hr, 0, TAU, true); sh.holes.push(hole);                     // dziura na dnie (th = 0), obrót całej błony ustawia ją na kąt th
  const geo = new T.ExtrudeGeometry(sh, { depth: .35, bevelEnabled: true, bevelThickness: .35, bevelSize: .3, bevelSegments: 3, curveSegments: 48 }); geo.translate(0, 0, -.175);
  const M = foldMat(), g = new T.Group(), disc = new T.Mesh(geo, M.wall); disc.receiveShadow = disc.castShadow = true; g.add(disc);
  // układ błony: x = prawo rury, y = góra rury, z = x × y (±kierunek jelita); lokalne -y (dziura) = dno (th 0), obrót wokół z o th przesuwa dziurę jak gutAt
  const F = gutFrame(e.s), zz = new T.Vector3().crossVectors(F.r, F.u), toSub = -Math.sign(zz.dot(F.t)) || -1;
  const rim = mesh(new T.TorusGeometry(hr + .05, .14, 8, 40), M.rim, 0, -rh, .55*toSub, g);
  g.position.copy(F.p); g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(F.r, F.u, zz));
  return { g, disc, rim, rh, hr, anim(t, dt) { rim.material.opacity = .65 + Math.sin(t*4)*.3; } };
}
function foldUpdate(e, dt) {
  if (G.adult) e.th = clamp(e.th0 + Math.sin(e.t*.45)*.45, -1.1, 1.1);       // ruchoma dziura zawsze w zasięgu łodzi (|th| ≤ 1,3)
  e.wob = Math.max(0, (e.wob || 0) - dt*2.5); e.m.disc.scale.set(1 + Math.sin(e.t*30)*.03*e.wob, 1 + Math.cos(e.t*27)*.03*e.wob, 1 + e.wob*.6);
  e.m.g.quaternion.copy(e.q0); e.m.g.rotateZ(e.th);
  for (const c of [G.boss]) if (c && !e.torn && foldFree(c) && c.s + c.r + 4 > e.s && c.s - c.r < e.s) foldTear(e);       // rozdziera tuż przed sobą (nic nie zostaje ściśnięte)
}
function foldTear(e) { e.torn = true; e.m.g.visible = false; const p = gutFrame(e.s).p.clone(); puff(p, 3, 0xd87a7a, 1.5, 6); BZ.squish(); }
// czy punkt (kąt th, odległość od ściany d, promień r) mieści się w dziurze fałdy
function inHole(f, s, th, d, r) { const rho = gutR(s) - d, rh = f.m.rh, dist = Math.sqrt(Math.max(0, rho*rho + rh*rh - 2*rho*rh*Math.cos(angD(th, f.th))));
  return dist + r*.6 < f.m.hr; }
const folds = () => ents.filter(e => e.kind === 'fold' && !e.torn && !e.dead);
// łódź a fałda: przejście przez dziurę albo odbicie do tyłu
function foldSub(dt, prevS) {
  const S = SUBS; for (const f of folds()) {
    if (!G.adult && f.s - S.s < 18 && f.s > S.s) { const rho = gutR(S.s) - SUB_R - .1; S.thV += (clamp(angD(f.th, S.th)*rho/1.2, -1, 1)*4.5 + Math.sin(S.th)*2.2)*dt; }       // dziecko: magnes do dziury (w odległości, nie w kącie — szeroki żołądek) i bez zsuwania na dno; przechył (6) nadal wygrywa
    if (Math.abs(S.s - f.s) < 1.25 && prevS <= f.s) {
      if (inHole(f, S.s, S.th, SUB_R + .1, SUB_R)) { if (!f.passed) { f.passed = 1; BZ.ding(3); sparks(S.pos, 4, [1, .8, .6], .5); } continue; }
      S.s = f.s - 1.26; S.v = -4.5; f.wob = 1; G.shake = Math.max(G.shake, .45); G.bumps = (G.bumps || 0) + 1; BZ.bump(); BZ.squish();
      if ((f.bumps = (f.bumps || 0) + 1) >= (G.adult ? 5 : 3)) { foldTear(f); say('Fałda się rozciągnęła… przepływamy!'); continue; }           // bez przegranej: po kilku uderzeniach puszcza
      if (!G.said.foldBump) { G.said.foldBump = 1; say('Bum! Fałda jest zamknięta. Płyń do świecącej dziury!'); }
    }
  }
}
// pocisk a fałda
function foldStopsBullet(b, prevS) { for (const f of folds()) if (prevS < f.s && b.s >= f.s && !inHole(f, f.s, b.th, b.d, .2)) return f; return null; }
// obiekt a fałda (wspólna reguła kolizji): poza dziurą zostaje po swojej stronie błony
// pościg (wielka kupa, tasiemiec w drodze) rozrywa fałdy zamiast się zatrzymać
const foldFree = e => e.kind === 'boss' && (e.boss === 'chase' || e.boss === 'tapeworm' && e.phase !== 'fight');
function foldPush(e) { if (foldFree(e)) return 0; let pen = 0;
  for (const f of folds()) { const gap = e.r + .45; if (Math.abs(e.s - f.s) >= gap || inHole(f, e.s, e.th, e.d, e.r)) continue;
    e.s = e.s < f.s ? f.s - gap - .01 : f.s + gap + .01; pen++; } return pen; }
function foldPen(e) { if (foldFree(e)) return null; for (const f of folds()) if (Math.abs(e.s - f.s) < e.r + .2 && !inHole(f, e.s, e.th, e.d, e.r)) return f; return null; }

// ---------- płyny na łodzi ----------
function acidHit(strong) {
  BZ.sizzle(); puff(SUBS.pos, .9, 0xa8e050, 1.2, strong ? 4 : 2); for (let i = 0; i < (strong ? 10 : 5); i++) sparks(SUBS.pos, 3, [.6, 1, .2], .5);
  if (G.cam === 0) splatGlass('acid'); G.shake = Math.max(G.shake, strong ? .35 : .15);
}
function fluidsUpdate(dt) {
  const S = SUBS, D = LV(); G.slowT = Math.max(0, (G.slowT || 0) - dt);
  // dno żołądka: kwas szczypie — trzeba płynąć wyżej po ścianie
  if (D.liquid && D.liquid.acid && !G.ending && !fightBossArena() && Math.abs(S.th) < .45) { G.acidT = (G.acidT || 0) - dt; G.acidTime = (G.acidTime || 0) + dt; G.slowT = Math.max(G.slowT, .3);
    if (G.acidT <= 0) { G.acidT = 1.1; acidHit(false); if (G.adult && G.vits > 0) { G.vits--; G.lost++; hudBump('vits'); } }
    if (!G.said.acidPool) { G.said.acidPool = 1; say('Au! Kwas na dnie szczypie! Płyń wyżej po ścianie.'); } }
  for (const e of ents) {
    if (e.dead) continue;
    if (e.kind === 'jet' && e.on > .5 && Math.abs(e.s - S.s) < 1.6) { const lo = Math.min(e.th, -e.th*.25) - .25, hi = Math.max(e.th, -e.th*.25) + .25;
      if (S.th > lo && S.th < hi) { S.thV += -Math.sign(e.th)*7*dt; if (!e.hitSub) { e.hitSub = 1; if (G.cam === 0) splatGlass('bile'); BZ.splat(); puff(S.pos, 1, 0xd8e030, 1, 4); hurtSub(.35, G.adult); } } }
    if (e.kind === 'mucus' && !e.snap && Math.abs(e.s - S.s) < 1.1 && Math.abs(angD(S.th, e.th)) < .95) { e.snap = 1; e.m.g.visible = false; BZ.slurp(); puff(S.pos, .8, 0xe8e4b8, 1, 4); G.slowT = 1.8; S.v *= .4;
      if (G.cam === 0) splatGlass('mucus'); if (!G.said.mucusHit) { G.said.mucusHit = 1; say('Fuj, śluz! Klei się i spowalnia. Stuknij szybę, żeby zetrzeć.'); } }
    if (e.kind === 'puddle' && !e.hitSub && Math.abs(e.s - S.s) < 1.3 && Math.abs(angD(S.th, e.th)) < .3) { e.hitSub = 1; acidHit(true); hurtSub(.3, G.adult); }
  }
}
const fightBossArena = () => { const b = fightBoss(); return b && b.arena; };
