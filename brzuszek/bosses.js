'use strict';
// Mikro-Doktor: Brzuszek — szefowie. Na każdym poziomie mini-szef w połowie (G.mini) i szef na końcu albo pościg (G.boss).
// Arena (e.arena): łódź zatrzymuje się ~10 przed szefem, dopóki go nie pokona; bąbel też ma arenę, ale po 35 s (dorosły 55 s) sam się wypuszcza i znika (bez przegranej).
// Rodzaje: queen (królowa gronkowców — wypuszcza małe gronkowce), armor (pancernik z tarczą — strzelaj z boku), virusKing (wirus-jeżozwierz —
// strzela pierścieniem kolców z dziurą, w którą trzeba wpłynąć), wormMom (mama owsik — wychyla się z dziur w ścianie, trafiasz tylko, gdy wystaje),
// bubble (połknięte powietrze / gazy — pęka z bekiem albo wielkim pierdem i daje turbo), helico, tapeworm (pościg, potem walka), plug (korek z kupy),
// chase (wielka kupa toczy się za łodzią). Ciężki szef (heavy) nie daje się przesunąć w kolizjach.
// wymaga: brzuszek/models.js, brzuszek/ents.js (spawnEnt, removeEnt, entPos, hitEnt, shoot), stan gry z game.js (G, SUBS, say, banner, puff, sparks, hudBoss)

const BOSS_INFO = {
  queen: { name: 'Królowa Gronkowców', hp: 14, say: 'Królowa Gronkowców! Wypuszcza małe gronkowce. Strzelaj w królową!' },
  armor: { name: 'Pancernik', hp: 10, say: 'Pancernik ma tarczę! Płyń w bok i strzelaj z boku, kiedy tarcza nie patrzy!' },
  virusKing: { name: 'Wirus-Jeżozwierz', hp: 12, say: 'Wirus-Jeżozwierz strzela kolcami! Wpłyń w dziurę między kolcami!' },
  wormMom: { name: 'Mama Owsik', hp: 8, say: 'Mama Owsik chowa się w dziurach! Strzelaj, kiedy wyjdzie!' },
  bubble: { name: 'Bąbel', hp: 10 },
  helico: { name: 'Helikobakter', hp: 18 }, tapeworm: { name: 'Tasiemiec', hp: 16 }, plug: { name: 'Korek z kupy', hp: 20 }, chase: { name: 'Wielka kupa', hp: 1e9 },
};
const ADULT_HP = 1.4;
function spawnBoss(p) {
  const kind = p.boss, I = BOSS_INFO[kind], e = { kind: 'boss', boss: kind, mini: !!p.mini, s: p.s, th: 0, d: 2, t: 0, solid: true, bad: true, heavy: kind !== 'tapeworm', arena: true, phase: 'wait', name: (LV().names || {})[kind] || I.name };      // names: inna nazwa szefa na poziomie (np. płuca)
  e.hp = e.hp0 = Math.round(I.hp*(G.adult && I.hp < 1e8 ? ADULT_HP : 1));
  if (kind === 'helico') { e.m = mkSpiral(3); e.d = 6; }
  else if (kind === 'tapeworm') { e.m = mkTapeHead(); e.m.g.scale.setScalar(1.7); e.m.r *= 1.7; e.s = -14; e.phase = 'chase'; e.d = gutR(0)*.6; e.parts = []; e.trail = [];
    for (let i = 0; i < 26; i++) { const sg = mkTapeSeg(i); scene.add(sg); e.parts.push(sg); } }
  else if (kind === 'plug') { e.m = mkPoop(2.7, 'angry'); e.d = 99; }
  else if (kind === 'chase') { e.m = mkPoop(2.6, 'grin'); e.s = p.s; e.d = 99; e.phase = 'chase'; e.bad = false; }
  else if (kind === 'queen') { e.m = mkQueen(); e.m.g.scale.setScalar(2.3); e.m.r *= 2.3; e.d = 3; }
  else if (kind === 'armor') { e.m = mkArmor(2.1); e.d = 3; e.shieldTh = 0; }
  else if (kind === 'virusKing') { const sk = (LV().skins || {}).virusKing; e.m = sk ? SKIN_MK[sk]() : mkVirus(); e.m.g.scale.setScalar(2.5); e.m.r *= 2.5; e.d = 3; }
  else if (kind === 'wormMom') { e.m = mkWormMom(); e.m.g.scale.setScalar(2.4); e.m.r *= 2.4; e.d = 1; e.ext = 0; e.hole = 2; e.holes = []; e.cyc = 0; }
  else if (kind === 'bubble') { e.gas = !!p.gas; e.m = mkBubbleBoss(e.gas); e.m.g.scale.setScalar(2.3); e.m.r *= 2.3; e.d = 3; e.name = e.gas ? 'Bąbel gazów' : 'Bąbel powietrza'; }
  e.r = e.m.r; e.sc0 = e.m.g.scale.x; scene.add(e.m.g); ents.push(e); if (e.mini) G.mini = e; else G.boss = e; entPos(e); return e;
}
// szef, z którym teraz walczymy (pasek życia, arena): najpierw mini
function fightBoss() { for (const b of [G.mini, G.boss]) if (b && !b.dead && b.phase === 'fight' && b.boss !== 'chase') return b; return null; }
const chaserWait = () => !!(G.mini && G.mini.phase === 'fight');
function bossUpdate(e, dt) {
  const sub = SUBS, t = (e.t += dt), near = sub.s > e.s - 40;
  if (e.phase === 'wait' && e.boss !== 'tapeworm' && e.boss !== 'chase' && near) { e.phase = 'fight'; bossStart(e, BOSS_INFO[e.boss].say || (e.gas ? 'Bąbel gazów! Przebij go — będzie wielki pierd!' : 'Połknięty bąbel powietrza! Przebij go!')); }
  if (e.boss === 'helico') {
    if (e.phase === 'fight') { e.th = Math.sin(t*.7)*1.3; e.d = gutR(e.s)*.55 + Math.sin(t*1.3)*1.5; e.s = e.s0 + Math.sin(t*.5)*3;
      if ((e.spit = (e.spit || 2) - dt) <= 0) { e.spit = rr(1.6, 2.6)/(G.adult ? 1.4 : 1); const d = spawnEnt({ kind: 'drop', s: e.s - 3, th: e.th }); d.d = e.d; d.vs = -9; d.dv = 0; d.homing = true; } }
  } else if (e.boss === 'tapeworm') {
    if (e.phase === 'chase') {      // goni łódź od tyłu; dogania, gdy łódź zwalnia; czeka, gdy łódź walczy z mini-szefem
      const want = sub.s - (chaserWait() ? 18 : sub.v > 9 ? 16 : 7), vv = clamp((want - e.s)*1.2, -2, 15); e.s += vv*dt; e.th += angD(sub.th, e.th)*dt*1.2; e.d = gutR(e.s)*.6;
      if (sub.s > GUT.L*.25 && !e.toldChase) { e.toldChase = 1; say('Tasiemiec nas goni! Płyń szybko do przodu!'); BZ.roar(); }
      if (sub.s > G.bossS - 30) { e.phase = 'over'; e.ot = 0; e.m.g.scale.setScalar(e.sc0 = .9); e.r = 1.6*.9;     /* przepływa górą — chudnie, żeby zmieścić się nad łodzią */ say('Tasiemiec przepływa górą… i zagradza drogę!'); }
    } else if (e.phase === 'over') { e.ot += dt; const k = Math.min(1, e.ot/2.2); e.s = lerp(e.s, G.bossS, k*.12 + .02); e.th += angD(PI, e.th)*.08; e.d = e.r + .1; if (k >= 1) { e.phase = 'fight'; e.heavy = true; e.m.g.scale.setScalar(e.sc0 = 1.7); e.r = 1.6*1.7; e.s = G.bossS; e.s0 = e.s; bossStart(e, 'Strzelaj tasiemcowi w głowę!'); } }
    else if (e.phase === 'fight') { e.th = Math.sin(t*.9)*.9; e.d = gutR(e.s) - .3 - Math.abs(Math.sin(t*1.7))*.8; e.s = e.s0 + Math.sin(t*.8)*2; }      // głowa na środku rury, nad łodzią
    // segmenty: ślad głowy w układzie rury
    e.trail.unshift({ s: e.s, th: e.th, d: e.d }); if (e.trail.length > 400) e.trail.pop();
    let acc = 0, j = 0; for (let i = 0; i < e.parts.length; i++) { const need = (i + 1)*1.25; while (j < e.trail.length - 1 && acc < need) { const a = e.trail[j], b = e.trail[j + 1]; acc += Math.abs(a.s - b.s) + Math.abs(a.th - b.th)*2 + .001; j++; }
      const q = e.trail[j]; gutAt(q.s + (e.phase === 'chase' ? -need*.2 : 0), q.th + Math.sin(t*3 - i*.5)*.12, q.d, e.parts[i].position); const F = gutFrame(q.s);
      e.parts[i].quaternion.setFromRotationMatrix(_m4.makeBasis(F.r, F.u, _z.copy(F.t).negate())); e.parts[i].rotateZ(q.th); e.parts[i].scale.setScalar(1 - i/e.parts.length*.55); }
  } else if (e.boss === 'plug') { e.d = 99; e.th = 0;
  } else if (e.boss === 'chase') {      // wielka kupa toczy się za łodzią (odbytnica)
    const want = sub.s - (chaserWait() ? 26 : sub.v > 10 ? 20 : 11), vv = clamp((want - e.s)*1.1, 0, 14); e.s = Math.max(e.s + vv*dt, -40); e.th = sub.th*.5; e.m.g.rotation.x -= vv*dt*.25;
    if (!e.told && sub.s > 25) { e.told = 1; say(LV().chaseSay || 'Wielka kupa toczy się za nami! Uciekaj do wyjścia!'); BZ.roar(); }
  } else if (e.boss === 'queen') {
    if (e.phase === 'fight') { e.th = Math.sin(t*.6)*.8; e.d = gutR(e.s)*.5 + Math.sin(t*1.1)*.6; e.s = e.s0 + Math.sin(t*.4)*2;
      if ((e.spit = (e.spit === undefined ? 1.5 : e.spit) - dt) <= 0) { e.spit = G.adult ? 1.6 : 2.4; const m = spawnEnt({ kind: 'staphMini', s: e.s - e.r - .6, th: e.th + rr(-.4, .4), d: e.d }); m.vs = -7; m.homing = true; BZ.pop(.8); }
      const k = e.hp/e.hp0; e.m.balls.forEach((b, i) => { b.visible = i === 0 || i/e.m.balls.length < k + .05; }); }
  } else if (e.boss === 'armor') {
    if (e.phase === 'fight') { e.th = Math.sin(t*.45)*.9; e.d = gutR(e.s)*.5; e.s = e.s0 + Math.sin(t*.5)*1.5; }
    shieldFollow(e, dt);
  } else if (e.boss === 'virusKing') {
    if (e.phase === 'fight') { e.th = Math.sin(t*.5)*.7; e.d = gutR(e.s)*.5 + Math.sin(t*1.4)*.5; e.s = e.s0 + Math.sin(t*.6)*1.5; e.m.g.rotation.z += dt*.5;
      if ((e.spit = (e.spit === undefined ? 2 : e.spit) - dt) <= 0) { e.spit = G.adult ? 2.3 : 3.3; spikeRing(e); } }
  } else if (e.boss === 'wormMom') {
    if (!e.holes.length) for (let i = 0; i < 5; i++) { const th = -1.15 + i*.575, g = mkHole(); scene.add(g); placeWallUp(g, e.s, th); e.holes.push({ th, g }); }
    if (e.phase === 'fight') { e.cyc += dt; const out = G.adult ? 1.9 : 2.6, cyc = out + 1.1;
      if (e.cyc > cyc) { e.cyc = 0; let h = e.hole; while (h === e.hole) h = rnd()*5 | 0; e.hole = h; if (!e.kids) { e.kids = 1; for (const k of [0, 4]) if (k !== e.hole) spawnEnt({ kind: 'worm', s: e.s + .2, th: e.holes[k].th }); } }
      const up = e.cyc > .35 && e.cyc < .35 + out; e.ext = clamp(e.ext + (up ? dt*3 : -dt*4), 0, 1); }
    e.th = e.holes.length ? e.holes[e.hole].th : 0; e.d = .5 + e.ext*2.4; e.m.g.visible = e.ext > .04; e.solid = e.ext > .3;
  } else if (e.boss === 'bubble') {
    if (e.phase === 'fight') { e.ft = (e.ft || 0) + dt;      // unosi się po całej rurze i co chwilę rusza na łódź (potem odbija); wypuszcza małe bąbelki
      const ch = Math.max(0, Math.sin(t*.55)), R = gutR(e.s); e.s = e.s0 - ch*ch*4; e.th = Math.sin(t*.7)*1.1; e.d = clamp(R*.55 + Math.sin(t*1.3)*R*.25, e.r + .1, R);
      if ((e.spit = (e.spit === undefined ? 1.5 : e.spit) - dt) <= 0) { e.spit = G.adult ? 1.4 : 2.1; const b = spawnEnt({ kind: 'bub', s: e.s - e.r - .6, th: e.th + rr(-.4, .4), gas: e.gas }); b.d = clamp(e.d + rr(-1, 1), 1, R); b.vs = -6; }
      if (e.ft > (G.adult ? 55 : 35)) { e.phase = 'flee'; e.ft = 0; $('bossBar').hidden = true; SFX.fart(.5); say('Bąbel zrobił pfff… i się rozpłynął.'); } }
    else if (e.phase === 'flee') { e.ft += dt; e.m.g.scale.setScalar(e.sc0*Math.max(.05, 1 - e.ft)); if (e.ft > 1) { removeEnt(e); G.mini = null; G.bossOn = false; } }
  }
}
// tarcza pancernika: obraca się w stronę łodzi z opóźnieniem; blokuje strzały wystrzelone z kąta bliskiego jej kierunkowi
// tarcza obraca się za łodzią, ale u dorosłego tylko do ±0,45 rad od dna — wysoko na ścianie (z boku) zawsze jest odsłonięte miejsce
function shieldFollow(e, dt) { const rate = G.adult ? .9 : .45; e.shieldTh += clamp(angD(SUBS.th, e.shieldTh), -rate*dt, rate*dt); if (G.adult && e.boss) e.shieldTh = clamp(e.shieldTh, -.45, .45);
  if (e.m.shield) { e.m.shield.lookAt(gutAt(e.s - 6, e.shieldTh, SUB_R + .1, _wq)); } }
function shieldBlocks(e, b) { return e.shieldTh !== undefined && !b.helper && Math.abs(angD(b.th0, e.shieldTh)) < .55; }
// pierścień kolców z jedną dziurą (2 sąsiednie miejsca wolne)
function spikeRing(e) { const n = 7, gap = 1 + (rnd()*(n - 3) | 0); BZ.crack();
  for (let k = 0; k < n; k++) { if (k === gap || k === gap + 1) continue; const th = clamp(SUBS.th, -.9, .9) + (k - (n - 1)/2)*.42, sp = spawnEnt({ kind: 'spike', s: e.s - e.r - 1, th }); sp.d = SUB_R + .1; sp.vs = G.adult ? -15 : -11; }
  e.gapTh = clamp(SUBS.th, -.9, .9) + (gap + .5 - (n - 1)/2)*.42; }
function placeWallUp(g, s, th) { const F = gutFrame(s), inw = _y.copy(F.u).multiplyScalar(Math.cos(th)).addScaledVector(F.r, -Math.sin(th)); g.position.copy(gutAt(s, th, 0)); g.quaternion.setFromUnitVectors(_x.set(0, 1, 0), inw); }
function bossStart(e, txt) { e.s0 = e.s; G.bossOn = true; G.bossT = 0; G.helpArmy = 0; if (txt) say(txt, true, true); BZ.roar(); banner(e.name + '!', 'red'); $('bossBar').hidden = false; hudBoss(e); }
function bossDown(e) {
  G.bossOn = false; G.kills++; $('bossBar').hidden = true; banner('Pokonany!', 'mint'); BZ.win(); if (e.boss !== 'bubble') SFX.fart(.9);
  const p = entPos(e, _wp.clone()); for (let i = 0; i < 40; i++) sparks(p, 7, e.boss === 'plug' ? [.55, .32, .15] : [1, .6, .3], 1.2);
  if (e.boss === 'plug') for (let i = 0; i < 4; i++) { const q = spawnEnt({ kind: 'poop', s: e.s + 2 + i*3.2, th: (i - 1.5)*.6 }); q.vs = 4 + i*.5; q.bad = false; q.hp = 99; q.fleeing = true; }     // kupki uciekają przez zwieracz
  if (e.boss === 'bubble') { if (e.gas) { SFX.fart(1); SFX.fart(.7); banner('MEGA PRRRT!', 'mint'); } else { SFX.burp(); banner('BEEEK!', 'mint'); } G.pu.turbo = 4; G.farts++; hudPower(); }
  if (e.holes) e.holes.forEach(h => scene.remove(h.g));
  puff(p, 3, 0x9adf3a, 2.5, 8); removeEnt(e); if (e === G.mini) G.mini = null; else G.boss = null;
  say(e.boss === 'tapeworm' ? 'Tasiemiec ucieka! Brawo!' : e.boss === 'bubble' ? 'Pękł! Turbo do przodu!' : e.mini ? 'Brawo! Płyniemy dalej!' : 'Brawo! Droga wolna!');
}
