'use strict';
// Mikro-Doktor: Brzuszek — przeszkody, które trzeba ominąć sterowaniem, i efekty płynów na łodzi:
// fałda (fold): błona w poprzek jelita z jedną świecącą dziurą — łódź przepływa tylko przez dziurę, inaczej odbija się do tyłu;
//   pociski i bakterie też nie przechodzą przez błonę (wspólna reguła: foldBlocks w collideAll / updateBullets); pościg (kupa, tasiemiec) ją rozrywa.
// nagłośnia (fold, shape 'lid'): klapka przy suficie, przy przełykaniu zamyka całą rurę (jak fałda bez dziury), potem się otwiera — przepłynąć w porę;
// małżowina (fold, shape 'turb'): wał z boku nosa (elipsoida wchodząca w ścianę) — slalom; ta sama reguła: łódź, stwory i pociski nie wchodzą do środka.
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
  if (e.shape === 'lid') return mkLid(e); if (e.shape === 'turb') return mkTurb(e);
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
  if (e.shape === 'lid') return lidUpdate(e, dt); if (e.shape === 'turb') { e.wob = Math.max(0, (e.wob || 0) - dt*3); if (e.shrink) e.ax[0] = e.m.ax[0] = Math.max(e.ax[3]*.35, e.ax[0] - dt*3); e.m.body.scale.set(e.m.ax[0]*(1 + Math.sin(e.t*24)*.02*e.wob), e.m.ax[1], e.m.ax[2]); return; }
  if (G.adult) e.th = clamp(e.th0 + Math.sin(e.t*.45)*.45, -1.1, 1.1);       // ruchoma dziura zawsze w zasięgu łodzi (|th| ≤ 1,3)
  e.wob = Math.max(0, (e.wob || 0) - dt*2.5); e.m.disc.scale.set(1 + Math.sin(e.t*30)*.03*e.wob, 1 + Math.cos(e.t*27)*.03*e.wob, 1 + e.wob*.6);
  e.m.g.quaternion.copy(e.q0); e.m.g.rotateZ(e.th);
  for (const c of [G.boss]) if (c && !e.torn && foldFree(c) && c.s + c.r + 4 > e.s && c.s - c.r < e.s) foldTear(e);       // rozdziera tuż przed sobą (nic nie zostaje ściśnięte)
}
function foldTear(e) { e.torn = true; e.m.g.visible = false; const p = gutFrame(e.s).p.clone(); puff(p, 3, 0xd87a7a, 1.5, 6); BZ.squish(); }
// czy punkt (kąt th, odległość od ściany d, promień r) mieści się w dziurze fałdy
function inHole(f, s, th, d, r) { if (f.shape === 'lid') return !(f.shut >= .5); if (f.shape === 'turb') return turbQ(f, s, th, d, r) >= 1;
  const rho = gutR(s) - d, rh = f.m.rh, dist = Math.sqrt(Math.max(0, rho*rho + rh*rh - 2*rho*rh*Math.cos(angD(th, f.th))));
  return dist + r*.6 < f.m.hr; }
const folds = () => ents.filter(e => e.kind === 'fold' && !e.torn && !e.dead);
// łódź a fałda: przejście przez dziurę albo odbicie do tyłu
function foldSub(dt, prevS) {
  const S = SUBS; for (const f of folds()) {
    if (f.shape === 'turb') { turbSub(f, dt, prevS); continue; }
    if (!G.adult && f.s - S.s < 18 && f.s > S.s) { const rho = gutR(S.s) - SUB_R - .1; S.thV += (clamp(angD(f.th, S.th)*rho/1.2, -1, 1)*4.5 + Math.sin(S.th)*2.2)*dt; }       // dziecko: magnes do dziury (w odległości, nie w kącie — szeroki żołądek) i bez zsuwania na dno; przechył (6) nadal wygrywa
    if (Math.abs(S.s - f.s) < 1.25 && prevS <= f.s) {
      if (inHole(f, S.s, S.th, SUB_R + .1, SUB_R)) { if (!f.passed) { f.passed = 1; BZ.ding(3); sparks(S.pos, 4, [1, .8, .6], .5); } continue; }
      S.s = f.s - 1.26; S.v = -4.5; f.wob = 1; G.shake = Math.max(G.shake, .45); G.bumps = (G.bumps || 0) + 1; BZ.bump(); BZ.squish();
      if (f.shape === 'lid') { if (!G.said.lidBump) { G.said.lidBump = 1; say('Bum! Nagłośnia jest zamknięta. Poczekaj chwilkę — zaraz się otworzy.'); } continue; }      // nagłośnia nie puszcza — sama się otwiera
      if ((f.bumps = (f.bumps || 0) + 1) >= (G.adult ? 5 : 3)) { foldTear(f); say('Fałda się rozciągnęła… przepływamy!'); continue; }           // bez przegranej: po kilku uderzeniach puszcza
      if (!G.said.foldBump) { G.said.foldBump = 1; say('Bum! Fałda jest zamknięta. Płyń do świecącej dziury!'); }
    }
  }
}
// pocisk a fałda
function foldStopsBullet(b, prevS) { for (const f of folds()) { if (f.shape === 'turb') { if (turbQ(f, b.s, b.th, b.d, .15) < 1) return f; continue; } if (prevS < f.s && b.s >= f.s && !inHole(f, f.s, b.th, b.d, .2)) return f; } return null; }
// obiekt a fałda (wspólna reguła kolizji): poza dziurą zostaje po swojej stronie błony
// pościg (wielka kupa, tasiemiec w drodze) rozrywa fałdy zamiast się zatrzymać
const foldFree = e => e.kind === 'boss' && (e.boss === 'chase' || e.boss === 'tapeworm' && e.phase !== 'fight');
function foldPush(e) { if (foldFree(e)) return 0; let pen = 0;
  for (const f of folds()) { if (f.shape === 'turb') { pen += turbPush(e, f); continue; } const gap = e.r + .45; if (Math.abs(e.s - f.s) >= gap || inHole(f, e.s, e.th, e.d, e.r)) continue;
    e.s = e.s < f.s ? f.s - gap - .01 : f.s + gap + .01; pen++; } return pen; }
function foldPen(e) { if (foldFree(e)) return null; for (const f of folds()) if (f.shape === 'turb' ? turbQ(f, e.s, e.th, e.d, e.r - .2) < 1 : Math.abs(e.s - f.s) < e.r + .2 && !inHole(f, e.s, e.th, e.d, e.r)) return f; return null; }

// ---------- nagłośnia ----------
const LID = () => G.adult ? { open: 3.2, shut: 2.4 } : { open: 5, shut: 1.8 };      // ile sekund otwarta / zamknięta
function mkLid(e) {
  const R = rawR(e.s)*1.02, F = gutFrame(e.s), zz = new T.Vector3().crossVectors(F.r, F.u), toSub = -Math.sign(zz.dot(F.t)) || -1, g = new T.Group(), piv = new T.Group(); piv.position.y = R*.97; g.add(piv);
  const map = GUT.wallMat.map ? GUT.wallMat.map.clone() : null; if (map) { map.needsUpdate = true; map.repeat.set(.5, .5); }
  const pm = new T.MeshPhysicalMaterial({ color: new T.Color(.62, .5, .5), map, emissive: new T.Color(LV().sss).multiplyScalar(.12), roughness: .6, clearcoat: .3, clearcoatRoughness: .5, side: T.DoubleSide }), leaf = new T.Mesh(new T.SphereGeometry(1, 32, 20), pm);
  leaf.scale.set(R*1.02, R*.99, .38); leaf.position.y = -R*.97; piv.add(leaf);      // stoi naprzeciw reflektora (jak fałda) — ciemniejszy kolor, matowo; bez cienia na sobie
  const rim = new T.Mesh(new T.TorusGeometry(1, .05, 6, 40), new T.MeshBasicMaterial({ color: new T.Color(LV().sss).multiplyScalar(1.6), transparent: true, opacity: .7 })); rim.scale.set(R*1.02, R*.99, 1); rim.position.set(0, -R*.97, .4*toSub); piv.add(rim);
  g.position.copy(F.p); g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(F.r, F.u, zz));
  const M = { g, piv, rim, toSub, set(k) { piv.rotation.x = toSub*1.38*(1 - k); rim.material.opacity = .15 + .6*k; } }; M.set(0); return M;      // k: 0 otwarta (przy suficie, do przodu), 1 zamknięta
}
function lidUpdate(e, dt) {
  const S = SUBS, T0 = LID(); if (e.st === undefined) { e.st = 'open'; e.cyc = 99; e.shut = 0; }
  if (!e.first && e.s - S.s < 22 && e.s > S.s + 6) { e.first = 1; e.st = 'shut'; e.cyc = T0.shut + .5; lidGulp(true); }      // pierwszy raz zamyka się, kiedy łódź podpływa — widać, po co jest nagłośnia
  e.cyc -= dt;
  if (e.st === 'open' && e.cyc <= 0) { if (Math.abs(S.s - e.s) < 4) e.cyc = .4; else { e.st = 'shut'; e.cyc = T0.shut; lidGulp(); } }      // nie zamyka się na łodzi
  else if (e.st === 'shut' && e.cyc <= 0) { e.st = 'open'; e.cyc = T0.open; }
  e.shut = clamp(e.shut + (e.st === 'shut' ? dt : -dt)/.45, 0, 1); e.m.set(e.shut);
}
function lidGulp(first) { BZ.gulp(); if (!first) banner('Glup!', 'mint');      // pierwszy raz bez napisu (jeszcze wisi nazwa poziomu)
 
  if (!G.said.lid) { G.said.lid = 1; say('Glup! Ktoś przełyka. Nagłośnia zamyka tchawicę jak klapka, żeby jedzenie nie wpadło do płuc. Poczekaj — zaraz się otworzy!'); } }

// ---------- małżowiny: elipsoida przy ścianie (środek w ścianie, side ±1 = prawa / lewa), wystaje za oś rury ----------
// obkurczona małżowina (shrink, po kilku uderzeniach): półoś w bok maleje do 0,35 R — wystaje tylko trochę ze ściany
function turbAx(f) { const R = rawR(f.s); return [R*(G.adult ? 1.42 : 1.3), R*.9, f.half + 1, R]; }      // półosie: w bok, w górę, wzdłuż; promień
function turbQ(f, s, th, d, r) { const [a, b, c, R] = f.ax, rho = Math.max(0, gutR(s) - d), x = rho*Math.sin(th) - f.side*R, y = -rho*Math.cos(th) + .1*R, z = s - f.s;
  return (z/(c + r))**2 + (x/(a + r))**2 + (y/(b + r))**2; }
function mkTurb(e) {
  e.half = e.half || 7; e.ax = turbAx(e); const [a, b, c, R] = e.ax, D = LV(), F = gutFrame(e.s), zz = new T.Vector3().crossVectors(F.r, F.u), g = new T.Group(), map = GUT.wallMat.map ? GUT.wallMat.map.clone() : null;
  if (map) { map.needsUpdate = true; map.wrapS = map.wrapT = T.RepeatWrapping; map.repeat.set(3, 2); }
  const pm = new T.MeshPhysicalMaterial({ color: new T.Color(D.wall[0]).lerp(new T.Color(D.wall[1]), .3), map, normalMap: GUT.wallMat.normalMap || null, emissive: new T.Color(D.wall[1]).multiplyScalar(.16), roughness: .65, clearcoat: .25, clearcoatRoughness: .6 }), body = new T.Mesh(TURB_G, pm);      // matowiej: bez białej plamy reflektora
  body.scale.set(a, b, c); body.position.set(e.side*R, -.1*R, 0); body.receiveShadow = true; g.add(body);
  g.position.copy(F.p); g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(F.r, F.u, zz)); return { g, body, ax: [a, b, c] };
}
// kamera (punkt w świecie) w małżowinie: przesuwa się na wolną stronę
const _tc = new T.Vector3();
function turbCam(p) { for (const f of folds()) { if (f.shape !== 'turb' || Math.abs(f.s - SUBS.s) > 25) continue; const g = f.m.g, b = f.m.body.position, [a, bb, c] = f.m.ax; g.updateMatrixWorld(); _tc.copy(p); g.worldToLocal(_tc);
  const q = () => ((_tc.x - b.x)/(a + .7))**2 + ((_tc.y - b.y)/(bb + .7))**2 + (_tc.z/(c + .7))**2; if (q() >= 1) continue;
  for (let k = 0; k < 80 && q() < 1; k++) _tc.x -= f.side*.15; p.copy(g.localToWorld(_tc)); } }
// kształt małżowiny: elipsoida z podłużnymi wałkami (zwinięta śluzówka) — wałki do środka, więc obrys z turbQ jej nie zmniejsza
const TURB_G = (() => { const g = new T.SphereGeometry(1, 56, 32), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(y, x);
  const k = 1 - .05*Math.pow(.5 + .5*Math.cos(a*7 + z*1.5), 3) - .02*Math.sin(z*9 + a*3); p.setXYZ(i, x*k, y*k, z*k); } g.computeVertexNormals(); return g; })();
// łódź przy małżowinie: wjazd w czoło — odbicie do tyłu; skręt w bok — ściana (kąt wraca); dziecko: magnes na wolną stronę
function turbSub(f, dt, prevS) {
  const S = SUBS, r = SUB_R*.8, dS = SUB_R + .1;
  const fr = f.s - f.half - 1 - S.s; if (!G.adult && fr < 18 && fr > -2) S.th += clamp((f.th - S.th)*3, -2.2, 2.2)*dt*(IN.st || IN.tilt ? .35 : 1);      // dziecko: magnes przed czołem małżowiny (słabszy, gdy ktoś steruje)
  if (turbQ(f, S.s, S.th, dS, r) >= 1) return;
  if (turbQ(f, prevS, S.th, dS, r) >= 1) { S.s = prevS; S.v = Math.min(S.v, 0) - 2; f.wob = 1;
    if ((G.turbT || 0) < G.t) { G.turbT = G.t + .6; G.bumps = (G.bumps || 0) + 1; BZ.bump(); G.shake = Math.max(G.shake, .3); if (!G.said.turbBump) { G.said.turbBump = 1; say('Bum! Małżowina! Opłyń ją z drugiej strony.'); }
      if ((f.bumps = (f.bumps || 0) + 1) >= (G.adult ? 5 : 3) && !f.shrink) { f.shrink = 1; BZ.squish(); say('Małżowina się obkurczyła… przepływamy!'); } } }      // bez przegranej: po kilku uderzeniach robi przejście (jak fałda)
  for (let k = 0; k < 40 && turbQ(f, S.s, S.th, dS, r) < 1; k++) { S.th = clamp(S.th - f.side*.03, -1.3, 1.3); S.thV = 0; }      // ściana małżowiny: łódź zsuwa się na wolną stronę
}
// stwór w małżowinie: zsuwa się na wolną stronę, a jak się nie da — przed albo za nią
function turbPush(e, f) { const r = e.r*.9; if (Math.abs(e.s - f.s) > f.half + 1 + e.r || turbQ(f, e.s, e.th, e.d, r) >= 1) return 0; const th0 = e.th;
  for (let k = 0; k < 40 && turbQ(f, e.s, e.th, e.d, r) < 1; k++) e.th -= f.side*.05;
  if (turbQ(f, e.s, e.th, e.d, r) < 1 || Math.abs(e.th) > 1.45) { e.th = th0; const sg = e.s < f.s ? -1 : 1; for (let k = 0; k < 120 && turbQ(f, e.s, e.th, e.d, r) < 1; k++) e.s += sg*.12; }
  return 1; }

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
