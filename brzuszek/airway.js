'use strict';
// Mikro-Doktor: trasa Płuca — mechaniki dróg oddechowych.
// Oddech (LEVELS[i].breath): cykl = 2 takty muzyki poziomu; faza pchająca: wdech (breath: true, trasa w głąb) albo wydech (breath: 'out', trasa do nosa),
//   w drugiej fazie wieje pod prąd; ściany poszerzają się przy wdechu; ikonka płuc w HUD rośnie z wdechem.
// Bańki (rides): łódź wpływa w wielką bańkę powietrza — unosi się do jej środka, wydech niesie ją RIDE.len dalej, w środku nic jej nie rani,
//   małe złe bakterie po drodze pękają (taran); bańka pęka przed areną szefa i na końcu poziomu.
// Kaszel (cough): co kilkanaście sekund ostrzeżenie (ściany się zaciskają), potem podmuch — wystrzał łodzi do przodu (trasa do nosa: kaszel pomaga).
// airReset() — start poziomu; airWant(want, dt) — prędkość łodzi (w driveSub); airwayUpdate(dt) — co klatkę.
// wymaga: G, SUBS, LV, GUT, SONGS, ents, say, banner, puff, BZ, removeEnt, hitEnt, entPos, fightBoss, angD, gutR, SUB_R (brzuszek/*)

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
}
