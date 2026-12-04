'use strict';
// Mikro-Doktor: Brzuszek — rozwidlenie trasy: boczny tunel do wyrostka (pokój bonusowy) w jelicie grubym, tuż za kątnicą.
// W ścianie świecą złote drzwi (LEVELS[i].fork = { s, th }). Łódź, która w nie wpłynie, trafia do osobnej rury: wąski, kręty, ślepo zakończony
// wyrostek z witaminkami i 5 złotymi gwiazdkami (+5 witaminek każda) i kapsułką na końcu; ze ślepego końca wraca do jelita grubego tuż za drzwi.
// Na czas wizyty rura i obiekty poziomu czekają odłożone (GUT, ents); pomocnicy płyną z łodzią. Kto drzwi minie, nic nie traci
// (witaminki z wyrostka nie wliczają się do puli poziomu). Przejścia przez krótkie przyciemnienie ekranu (#fade), opóźnienia w czasie gry (G.later).
// forkInit(D) — po gutBuild w startLevel; forkUpdate(dt, prevS) — w driveSub; appxAbort() — przy restarcie / wyjściu do menu.
// wymaga: brzuszek/gut.js (gutBuild, gutFrame, foldAt, GUT), brzuszek/models.js (mkStar, GLOW_TEX), brzuszek/ents.js (ents, spawnEnt, removeEnt, bullets),
//   stan gry z game.js (G, SUBS, LV, say, banner, puff, sparks, BZ, camSnap, LITE, scene)

const APPX = { id: 'wyrostek', name: 'Wyrostek', len: 170, R: 3.7, fold: 'long', slope: -.1, wind: 1.1,
  wall: ['#f4b894', '#cc7060', '#8e3c3c'], sss: 0xffa860, fog: 0x2c1408, rough: .3 };
const APPX_STARS = 5, DOOR_R = 1.9;

// ---------- drzwi w ścianie jelita grubego ----------
function doorTex() { return doorTex.t || (doorTex.t = tex(128, 128, (g, w) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,190,90,1)'); r.addColorStop(.18, 'rgba(120,50,20,1)'); r.addColorStop(.6, 'rgba(26,8,4,1)');
  r.addColorStop(.86, 'rgba(40,12,8,.9)'); r.addColorStop(1, 'rgba(60,20,12,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); })); }
function forkInit(D) {
  G.fork = null; if (!D.fork) return; const f = D.fork, F = gutFrame(f.s), out = new T.Vector3().copy(F.u).multiplyScalar(-Math.cos(f.th)).addScaledVector(F.r, Math.sin(f.th));
  // drzwi na wysokości grzbietów fałd (w zatoce między fałdami nie byłoby ich widać z łodzi), nad drogą łodzi, lekko zwrócone do nadpływającej łodzi
  const Rw = gutR(f.s) + .15;
  const g = new T.Group(), z = out.clone().negate(), x = F.t.clone(), y = new T.Vector3().crossVectors(z, x);
  g.position.copy(F.p).addScaledVector(out, Rw); g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)); g.rotateY(-.6);
  const hole = new T.Mesh(new T.CircleGeometry(DOOR_R*1.25, 40), new T.MeshBasicMaterial({ map: doorTex(), transparent: true, depthWrite: false, fog: true })); hole.renderOrder = 1; g.add(hole);
  const rimM = new T.MeshPhysicalMaterial({ color: 0xffc83a, emissive: 0xb06a00, roughness: .25, metalness: .3, clearcoat: 1 }), rim = new T.Mesh(new T.TorusGeometry(DOOR_R, .17, 10, 48), rimM); rim.position.z = .08; g.add(rim);
  const star = mkStar(); star.g.scale.setScalar(1.4); star.g.position.z = 1.1; g.add(star.g);
  const glow = new T.Sprite(new T.SpriteMaterial({ map: GLOW_TEX(), color: 0xffc040, transparent: true, opacity: .5, depthWrite: false, blending: T.AdditiveBlending })); glow.scale.setScalar(7); glow.position.z = .6; g.add(glow);       // widać z daleka
  GUT.g.add(g); G.fork = { s: f.s, th: f.th, g, rimM, star, glow, done: false };
}
function forkDoorAnim(t) { const f = G.fork; if (!f) return; f.star.anim(t); f.star.g.visible = f.glow.visible = !f.done; f.rimM.emissiveIntensity = f.done ? .15 : .8 + Math.sin(t*4)*.4; }

// ---------- wejście, wizyta, powrót ----------
function forkUpdate(dt, prevS) {
  const f = G.fork, S = SUBS; if (!f) return; forkDoorAnim(G.t);
  const A = G.appx;
  if (!A) {
    if (f.done) return;
    if (S.s > f.s - 26 && S.s < f.s && !G.said.fork) { G.said.fork = 1; say('Złote drzwi! Tam jest wyrostek — boczny tunel ze skarbami. Chcesz zajrzeć? Płyń do drzwi!', true, true); }
    if (prevS < f.s && S.s >= f.s) { if (Math.abs(angD(S.th, f.th)) < .42) appxGo(); else f.done = true; }       // minięte — drzwi zostają za łodzią
    return;
  }
  S.s = Math.min(S.s, GUT.L - 9);
  if (A.phase === 'in' && S.s > GUT.L - 15) { A.phase = 'out'; say('Ślepy zaułek — wracamy do jelita grubego!'); banner(`⭐ ${A.stars}/${APPX_STARS}`, 'mint'); fade(() => appxLeave()); }
}
// przyciemnienie: ekran ciemnieje, w połowie zamiana świata, potem rozjaśnia (czas gry)
function fade(mid) { const el = $('fade'); el.classList.add('on'); G.later.push({ t: G.t + .38, fn: () => { mid(); G.later.push({ t: G.t + .12, fn: () => el.classList.remove('on') }); } }); }
function appxGo() {
  const f = G.fork; f.done = true; G.appx = { phase: 'enter', stars: 0, vits0: G.vits }; BZ.slurp(); puff(SUBS.pos, 1.2, 0xffd080, 1.4, 6);
  fade(() => appxEnter());
}
function appxEnter() {
  const A = G.appx, f = G.fork; if (!A) return;
  A.main = GUT; A.fog = scene.fog; A.bg = scene.background; A.prog = clamp(f.s/(GUT.gate ? GUT.gate.s + 2 : GUT.L), 0, 1);
  A.stash = ents.filter(e => !e.follow); for (const e of A.stash) { ents.splice(ents.indexOf(e), 1); stashMesh(e, false); }
  for (const b of bullets) scene.remove(b.m); bullets.length = 0;
  scene.remove(A.main.g); GUT = null; const g = gutBuild(APPX, 11, LITE); scene.add(g.g); appxCap();
  scene.fog = new T.FogExp2(APPX.fog, .03); scene.background = new T.Color(APPX.fog);
  Object.assign(SUBS, { s: 3, th: 0, thV: 0, v: Math.min(SUBS.v, 7) }); for (const e of ents) if (e.follow) e.s = SUBS.s - 1.5;
  A.phase = 'in'; appxFill(); camSnap = true; say('Wpływamy do wyrostka! Zbieraj złote gwiazdki.');
}
function appxLeave() {
  const A = G.appx; if (!A) return;
  for (const e of ents.filter(e => !e.follow)) removeEnt(e); for (const b of bullets) scene.remove(b.m); bullets.length = 0;
  GUT.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); scene.remove(GUT.g);
  GUT = A.main; scene.add(GUT.g); scene.fog = A.fog; scene.background = A.bg;
  for (const e of A.stash) { stashMesh(e, true); ents.push(e); }
  const f = G.fork; Object.assign(SUBS, { s: f.s + 2.5, th: f.th*.6, thV: 0, v: 6 }); for (const e of ents) if (e.follow) e.s = SUBS.s - 1.5;
  for (const e of ents) if (!e.dead && !e.follow && e.solid && Math.abs(e.s - SUBS.s) < e.r + SUB_R + .5) e.s = SUBS.s + e.r + SUB_R + .6;       // nic nie stoi na łodzi po powrocie
  G.appxStars = A.stars; G.appx = null; camSnap = true;
}
// odłożenie obiektu poziomu na czas wizyty (bez usuwania stanu)
function stashMesh(e, back) { const f = back ? o => scene.add(o) : o => scene.remove(o); f(e.m.g); if (e.parts) e.parts.forEach(f); if (e.holes) e.holes.forEach(h => f(h.g)); }
// restart / menu w trakcie wizyty: przywróć jelito grube bez przejścia (stan poziomu i tak jest czyszczony)
function appxAbort() { if (G.appx && G.appx.main) appxLeave(); G.appx = null; $('fade').classList.remove('on'); }
// ślepy koniec wyrostka: zaokrąglona ściana
function appxCap() { const L = GUT.L, F = gutFrame(L - .4), R = GUT.RB[GUT.N]*1.02, m = new T.Mesh(new T.SphereGeometry(R, 24, 12, 0, TAU, 0, PI/2),
  new T.MeshPhysicalMaterial({ color: new T.Color(APPX.wall[1]), roughness: .35, clearcoat: 1, clearcoatRoughness: .25, side: T.DoubleSide }));
  m.position.copy(F.p); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), F.t); GUT.g.add(m); }
// skarby: łuki witaminek, 5 gwiazdek w równych odstępach, kapsułka przed ślepym końcem
function appxFill() {
  const L = GUT.L, s0 = 14, s1 = L - 26, starS = []; for (let i = 0; i < APPX_STARS; i++) starS.push(s0 + (s1 - s0)*(i + .5)/APPX_STARS);
  starS.forEach((s, i) => spawnEnt({ kind: 'star', s, th: (i % 2 ? 1 : -1)*.75 }));
  for (let s = s0, k = 0; s < s1; s += 6.5, k++) { if (starS.some(x => Math.abs(x - s) < 4)) continue; const ph = s*.11;
    for (let i = 0; i < 3; i++) spawnEnt({ kind: 'vit', s: s + i*1.7, th: Math.sin(ph + i*.3)*.95, v: (k + i) % 4 }); }
  spawnEnt({ kind: 'power', pu: 'helpers', s: L - 19, th: 0 });
}
function appxStar(e) { const A = G.appx; G.vits += 5; hudBump('vits'); BZ.ding(6); sparks(entPos(e, new T.Vector3()), 10, [1, .85, .3], .8); puff(SUBS.pos, .8, 0xffd060, 1.2, 4);
  if (A) { A.stars++; banner(`⭐ ${A.stars}/${APPX_STARS}`, 'mint'); } }
