'use strict';
// Mikro-Doktor: trasa Płuca — mechaniki dróg oddechowych.
// Oddech (LEVELS[i].breath): cykl = 2 takty muzyki poziomu; faza pchająca: wdech (breath: true, trasa w głąb) albo wydech (breath: 'out', trasa do nosa),
//   w drugiej fazie wieje pod prąd; ściany poszerzają się przy wdechu; ikonka płuc w HUD rośnie z wdechem.
// Bańki (rides): łódź wpływa w wielką bańkę powietrza — unosi się do jej środka, wydech niesie ją RIDE.len dalej, w środku nic jej nie rani,
//   małe złe bakterie po drodze pękają (taran); bańka pęka przed areną szefa i na końcu poziomu.
// Kaszel (cough): co kilkanaście sekund ostrzeżenie (ściany się zaciskają), potem podmuch — wystrzał łodzi do przodu (trasa do nosa: kaszel pomaga).
// Kichnięcie (end: 'sneeze'): pod koniec nosa łaskocze — „A… a… a…” (ściany się rozszerzają), potem „Apsik!” i finał out: 'tissue' — łódź wylatuje z nosa do chusteczki.
// Włoski w nosie (gut.js): co klatkę pozycje łodzi, kamery i najbliższych stworów do GUT.hairP — włoski się przed nimi rozchylają.
// airReset() — start poziomu; airWant(want, dt) — prędkość łodzi (w driveSub); airwayUpdate(dt) — co klatkę; tissueBuild / tissueStart / tissueUpdate / tissueCamera — scena finału (game.js: outStart).
// wymaga: G, SUBS, LV, GUT, SONGS, ents, say, banner, puff, sparks, BZ, removeEnt, hitEnt, entPos, fightBoss, angD, gutR, SUB_R, SUB, camera, tex, mesh, gloss (brzuszek/*, lib/3d)

const RIDE = { v: 24, len: 62, max: 4, lift: 1 }, _ap = new T.Vector3();
function airReset() { G.ride = null; G.cough = { t: 10, ph: 0 }; G.brW = null; G.rides = G.coughs = 0; SUBS.lift = 0; }
const breathT = () => { const S = SONGS[LV().song]; return S ? 8*60/S.bpm : 5; };      // jeden oddech = 2 takty utworu poziomu
function airWant(want, dt) {
  const D = LV(), S = SUBS; S.lift += ((G.ride ? RIDE.lift : 0) - S.lift)*Math.min(1, dt*6);
  if (!D.breath) return want;
  const f = Math.sin(G.t*TAU/breathT()), out = D.breath === 'out', inh = out ? -f : f;
  want = Math.max(1.6, want + (f > 0 ? f*4.5 : f*2.4)); GUT.breath = Math.max(0, inh)*.045 - (G.cough.ph === 1 ? .05 : 0) + (G.cough.ph === 2 ? .03 : 0);
  breathHud(f, inh, out);
  if (G.ride) want = RIDE.v;
  if (G.cough.ph === 2) want = Math.max(want, 27);
  return want;
}
function breathHud(f, inh, out) {
  const w = f > 0; $('breathI').style.transform = `scale(${1 + Math.max(0, inh)*.35})`; if (G.brW === w) return; G.brW = w; BZ.breath(w !== out); $('breathP').classList.toggle('out', !w);
  if (!G.said.breath && w) { G.said.breath = 1; G.later.push({ t: G.t + 4, fn: () => say(out ? 'Wydech — płyniemy z wiatrem! Wdech — wieje pod prąd.' : 'Wdech — płyniemy z wiatrem! Wydech — wieje pod prąd.') }); }
}
function rideStart(e) { const S = SUBS; G.ride = { e, t: 0, s1: S.s + RIDE.len }; G.rides++; BZ.slurp(); banner('Bąbelek!', 'mint');
  if (!G.said.ride) { G.said.ride = 1; say('Jedziemy w bańce! Wydech niesie nas do przodu. W środku nic nam nie zrobi — taranuj bakterie!'); } }
function ridePop() { const r = G.ride; G.ride = null; $('rideFx').hidden = true; if (!r) return; BZ.pop(1.2); puff(SUBS.pos, 2.2, 0xbfe6ff, 1.4, 8); removeEnt(r.e); }
function airwayUpdate(dt) {
  const D = LV(), S = SUBS;
  if (G.ride) { const r = G.ride, e = r.e; r.t += dt; S.inv = Math.max(S.inv, .25); e.s = S.s; e.th = S.th; e.d = SUB_R + .1 + S.lift; e.m.g.position.copy(S.pos);
    for (const o of ents) if (!o.dead && o.bad && o.kind !== 'boss' && o.kind !== 'thief' && Math.abs(o.s - S.s) < 3 && entPos(o, _ap).distanceTo(S.pos) < 1.9 + o.r) hitEnt(o, 99, true);      // taran
    if (S.s >= r.s1 || r.t > RIDE.max || fightBoss() || G.ending) ridePop(); }
  else if (!G.ending) for (const e of ents) if (e.kind === 'ride' && !e.dead && Math.abs(e.s - S.s) < 1.8 && Math.abs(angD(S.th, e.th))*gutR(e.s) < 2.4) { rideStart(e); break; }
  $('rideFx').hidden = !(G.ride && G.cam === 0);      // z kabiny: tęczowa obwódka ekranu — siedzimy w bańce
  // kaszel: 0 spokój → 1 ostrzeżenie (1,4 s, ściany się zaciskają) → 2 podmuch (1,1 s)
  if (D.cough && !G.ending) { const C = G.cough; C.t -= dt;
    if (C.ph === 0 && C.t <= 0 && !fightBoss() && !G.ride) { C.ph = 1; C.t = 1.4; BZ.breath(true); banner('Uwaga, kaszel!', 'red');
      if (!G.said.cough) { G.said.cough = 1; say('Uwaga, kaszel! Trzymaj się — wystrzeli nas do przodu!'); } }
    else if (C.ph === 1 && C.t <= 0) { C.ph = 2; C.t = 1.1; G.coughs++; BZ.cough(); G.shake = Math.max(G.shake, .7); puff(S.pos, 1.6, 0xe8eef8, 1.2, 8); }
    else if (C.ph === 2 && C.t <= 0) { C.ph = 0; C.t = rr(9, 13); }
    if (C.ph === 2) S.inv = Math.max(S.inv, .3); }      // w podmuchu łódź nietykalna (pędzi 27)
  if (D.end === 'sneeze') sneezeUpdate();
  if (GUT.hairP) hairPush();
}
// koniec nosa: łaskotanie i nabieranie powietrza (3 × „a”), „Apsik!” robi outStart (game.js) po 2,8 s
function sneezeUpdate() {
  const S = SUBS; if (!G.ending) { if (S.s > GUT.L - 34 && !G.boss) { G.ending = true; G.endT = 0; G.sneezeK = 0; } return; }
  const k = Math.min(3, 1 + Math.floor(G.endT/.9)); GUT.breath = .025*k;
  if (k > G.sneezeK) { G.sneezeK = k; BZ.breath(true); banner('A' + '… a'.repeat(k - 1) + '…', 'mint'); if (k === 1) say('Ojej, włoski łaskoczą w nosie… zaraz będzie… A… a…', true); }
}
const _hp = [];
function hairPush() {
  const S = SUBS, P = GUT.hairP; if (S.s < GUT.L - GUT.D.hairs - 40) return; P[0].set(S.pos.x, S.pos.y, S.pos.z, 1.8); const c = camera.position; P[1].set(c.x, c.y, c.z, G.cam === 0 ? 0 : 1.1);
  _hp.length = 0; for (const e of ents) if (!e.dead && e.kind !== 'fold' && e.m && e.s > S.s - 8 && e.s < S.s + 45) _hp.push(e); _hp.sort((a, b) => Math.abs(a.s - S.s) - Math.abs(b.s - S.s));
  for (let k = 2; k < 8; k++) { const e = _hp[k - 2]; if (e) { const p = e.m.g.position; P[k].set(p.x, p.y, p.z, (e.r || 1) + .35); } else P[k].set(0, -9999, 0, 0); }
}

// ---------- finał: „Apsik!” — z nosa do chusteczki ----------
let TIS = null;
const TIS_NOSE = new T.Vector3(-11.5, 6.5, -1), TIS_AX = new T.Vector3(4.4, 3.4, 3.8), TIS_AT = new T.Vector3(6, -1.6, 0);      // nos (środek, półosie), środek chusteczki
function tissueBuild() {
  const g = new T.Group(), skin = new T.MeshPhysicalMaterial({ color: 0xf8c8a8, emissive: 0x2a1208, roughness: .55, clearcoat: .2 }), SG = new T.SphereGeometry(1, 48, 32);
  // wielki nos z lewej (grzbiet wychodzi poza kadr): czubek i grzbiet, dziurka od spodu
  const nose = new T.Mesh(SG, skin); nose.scale.copy(TIS_AX); nose.position.copy(TIS_NOSE); g.add(nose);
  const bridge = new T.Mesh(SG, skin); bridge.scale.set(3.2, 8, 3.4); bridge.position.set(-15.5, 12.5, -1.5); bridge.rotation.z = -.55; g.add(bridge);
  const hole = new T.MeshBasicMaterial({ color: 0x4a2028 }), nost = [];      // dziurki na spodzie nosa, zwrócone w stronę chusteczki
  for (const dz of [1.6]) { const u = new T.Vector3(.4, -.8, dz*.3).normalize(), p = new T.Vector3(u.x*TIS_AX.x, u.y*TIS_AX.y, u.z*TIS_AX.z).add(TIS_NOSE), n = new T.Vector3(u.x/TIS_AX.x, u.y/TIS_AX.y, u.z/TIS_AX.z).normalize();
    const h = new T.Mesh(new T.CircleGeometry(1, 28), hole); h.scale.set(1.7, .9, 1); h.position.copy(p).addScaledVector(n, .03); h.lookAt(p.clone().add(n)); g.add(h); nost.push({ p, n }); }
  const table = new T.Mesh(new T.PlaneGeometry(400, 200), new T.MeshStandardMaterial({ color: 0x7a9ab8, roughness: .85 })); table.rotation.x = -PI/2; table.position.y = -6; table.receiveShadow = true; g.add(table);
  const boxTex = tex(256, 128, (c, w, h) => { c.fillStyle = '#b8a8f0'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; for (let i = 0; i < 40; i++) { c.globalAlpha = .55; c.beginPath(); c.arc((i*53) % w, (i*37) % h, 5 + (i % 3)*2, 0, TAU); c.fill(); } });
  const box = new T.Mesh(new T.BoxGeometry(12, 4, 8), new T.MeshStandardMaterial({ map: boxTex, roughness: .6 })); box.position.set(TIS_AT.x, -4, 0); box.castShadow = box.receiveShadow = true; g.add(box);
  // chusteczka: miękka, pikowana, zawija się wokół łodzi (wygięcie zależne od odległości od środka)
  const ttex = tex(256, 256, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(160,180,210,.35)'; c.lineWidth = 2; for (let i = 0; i <= 16; i++) { c.beginPath(); c.moveTo(i*16, 0); c.lineTo(i*16, h); c.moveTo(0, i*16); c.lineTo(w, i*16); c.stroke(); }
    c.fillStyle = 'rgba(150,190,240,.5)'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(30 + (i % 2)*196, 30 + (i >> 1)*196, 12, 0, TAU); c.fill(); } });
  const sg = new T.PlaneGeometry(13, 13, 30, 30); sg.rotateX(-PI/2); const base = sg.attributes.position.array.slice(), sheet = new T.Mesh(sg, new T.MeshStandardMaterial({ map: ttex, roughness: .9, side: T.DoubleSide }));
  sheet.position.copy(TIS_AT); sheet.castShadow = sheet.receiveShadow = true; g.add(sheet);
  const sun = new T.DirectionalLight(0xffffff, .8); sun.position.set(10, 16, 16); g.add(sun); g.add(new T.HemisphereLight(0xffffff, 0x8a7060, .2));      // jasno, ale bez prześwietlenia (w scenie świeci też ogólna lampa gry)
  TIS = { g, sheet, base, nost, bg: 0xbfe0f0 }; tissueWrap(0); return TIS;
}
function tissueWrap(w) {
  const a = TIS.sheet.geometry.attributes.position, B = TIS.base, k = w*2.35/9.2;
  for (let i = 0; i < a.count; i++) { const x = B[i*3], z = B[i*3 + 2], r = Math.hypot(x, z), wave = Math.sin(x*.8)*Math.sin(z*.7)*.22*(1 - w);
    if (k < 1e-4 || r < 1e-4) { a.setXYZ(i, x, wave, z); continue; } const r2 = Math.sin(k*r)/k, y = (1 - Math.cos(k*r))/k; a.setXYZ(i, x/r*r2, y + wave, z/r*r2); }
  a.needsUpdate = true; TIS.sheet.geometry.computeVertexNormals();
}
function tissueStart() {
  const o = TIS.g.position, N = TIS.nost[0]; TIS.from = N.p.clone().add(o).addScaledVector(N.n, .6); TIS.to = TIS_AT.clone().add(o).add(new T.Vector3(0, 1.6, 0)); TIS.landed = TIS.wrapped = false; tissueWrap(0);
  $('fx').querySelectorAll('.banner').forEach(b => b.remove()); hemi.color.set(0xffffff); hemi.groundColor.set(0x8a96a8);      // światło jak w pokoju (poziom ustawia je od nowa)
  SUB.g.position.copy(TIS.from); BZ.sneeze(); banner('APSIK!', 'red'); say('APSIK!', true); G.shake = 1;
  for (let i = 0; i < 40; i++) sparks(TIS.from, 7, i % 3 ? [1, 1, 1] : [.75, 1, .5], 1); puff(TIS.from, 2.2, 0xffffff, 2.2, 8);
}
function tissueUpdate(dt, t) {
  const A = TIS.from, B = TIS.to;
  if (t < 1.3) { const k = t/1.3; SUB.g.position.lerpVectors(A, B, k); SUB.g.position.y += Math.sin(k*PI)*5; SUB.g.rotation.set(Math.sin(k*9)*.3, -PI/2 + k*PI*2, k*2); if (Math.random() < .5) sparks(SUB.g.position, 2, [1, 1, 1], .4); }
  else { if (!TIS.landed) { TIS.landed = true; BZ.pop(.5); puff(B, 2.5, 0xffffff, 1.2, 8); say('Na zdrowie! Wylądowaliśmy w chusteczce. Cała droga oddechowa przepłynięta — od pęcherzyków do nosa!', true); }
    const w = smooth(1.6, 3.4, t)*.55; tissueWrap(w); SUB.g.position.copy(B); SUB.g.position.y += -w*.3 + Math.sin(t*3)*.08;      // chusteczka obejmuje łódź, ale łódź wystaje — widać ją SUB.g.rotation.set(0, PI/2 + Math.sin(t*1.5)*.2, Math.sin(t*2)*.1);
    if (t > 3.6 && !TIS.wrapped) { TIS.wrapped = true; banner('Na zdrowie!', 'mint'); BZ.win && BZ.ding(6); } }
}
function tissueCamera() { const o = TIS.g.position; camera.position.set(o.x - 2.5, o.y + 12, o.z + 23); camera.up.set(0, 1, 0); camera.lookAt(o.x - 2.5, o.y + 1, o.z); camera.fov = 50; camera.updateProjectionMatrix(); }
