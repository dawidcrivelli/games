'use strict';
// Kurnik — kury, kurczęta, jajka. Kura dziobie → puchnie jak balon → „pyk” jajko → sflaczenie; kurczę rośnie i zmienia się w kurę.
// Jajko stuknięte → koszyk; zostawione → kurczątko w skorupce. Złote jajko = 5 zwykłych. Kura na służbie (załoga wieży) stoi przy wieży
// i nie znosi jaj. Lis zabiera kurę lub jajko do worka (takeBird / takeEgg), upuszcza po uderzeniu (dropLoot w foxes.js).
const LAY_RATE = .065, BIRD_K = .85, MAX_BIRDS = 12, HATCH_T = 12, GOLD_P = [.04, .15], GOLD_VAL = 5, HEN_LOOKS_GAME = ['zlota', 'biala', 'czubatka'];
const birds = [], eggs = [];
function inYard(x, z, m = 1) { return x > FX0 + m && x < FX1 - m && z > FZ0 + m && z < FZ1 - m && !(Math.abs(x - COOP.x) < COOP.w/2 + 1.1 && Math.abs(z - COOP.z) < COOP.d/2 + .6); }
function pickSpot() { for (let i = 0; i < 30; i++) { const x = rr(FX0 + 1, FX1 - 1), z = rr(FZ0 + 1, FZ1 - 1); if (inYard(x, z)) return [x, z]; } return [1, 1]; }
const freeHens = () => birds.filter(B => B.kind === 'hen' && !B.post);
function addBird(kind, x, z, s = 1, look) {
  look = look || HEN_LOOKS_GAME[rnd()*HEN_LOOKS_GAME.length | 0];
  const a = kind === 'hen' ? ZOO.MK.hen(look) : ZOO.MK.chick(); scene.add(a.root);
  const B = { kind, look, a, x, z, s, ang: rr(0, TAU), st: 'walk', t: 0, food: kind === 'hen' ? rr(0, .5) : 0, tx: x, tz: z, spin: 0, hop: 0, flee: 0, post: null };
  [B.tx, B.tz] = pickSpot(); birds.push(B); hudBirds(); return B;
}
function removeBird(B) { scene.remove(B.a.root); const i = birds.indexOf(B); if (i >= 0) birds.splice(i, 1); hudBirds(); }
function birdScale(B) {                           // balon: pełniejsza kura szersza, z bujaniem; trzęsie się przed jajkiem
  const f = B.kind === 'hen' ? B.food : 0, p = 1 + .6*f**2, w = Math.sin(G.t*7 + B.a.seed)*.05*f, j = B.st === 'full' ? Math.sin(G.t*70)*.06 : 0;
  const k = BIRD_K*B.s*(B.nest ? NEST_K : 1); B.a.root.scale.set(k*p*(1 + w + j), k*(1 + .5*(p - 1))*(1 - w - j), k*p*(1 + w - j));
}
function scared(B) {                               // najbliższy lis na podwórku (przebieraniec nie straszy)
  let best = null, bd = 4.2; for (const F of foxes) if (F.inside && !F.disguise) { const d = Math.hypot(F.x - B.x, F.z - B.z); if (d < bd) { bd = d; best = F; } } return best;
}
function updateBird(B, dt) {
  const a = B.a; B.t -= dt;
  if (B.post) {                                    // załoga wieży: idzie na posterunek i tam stoi, kręci głową
    const dx = B.post.x - B.x, dz = B.post.z - B.z, d = Math.hypot(dx, dz);
    if (d > .15) { B.x += dx/d*Math.min(d, 2.2*dt); B.z += dz/d*Math.min(d, 2.2*dt); B.ang += wrap(Math.atan2(-dz, dx) - B.ang)*Math.min(1, dt*8); a.moving = true; }
    else { a.moving = false; B.ang += wrap(B.post.ang - B.ang)*Math.min(1, dt*4); }
    B.food = 0; a.eat = false; ZOO.anim(a, dt); birdScale(B); a.root.position.set(B.x, 0, B.z); a.root.rotation.y = B.ang; return;
  }
  const F = !B.nest && B.st !== 'full' && scared(B);
  if (F && B.flee <= 0) { const d = Math.hypot(B.x - F.x, B.z - F.z) || 1; B.tx = clamp(B.x + (B.x - F.x)/d*5, FX0 + 1, FX1 - 1); B.tz = clamp(B.z + (B.z - F.z)/d*5, FZ0 + 1, FZ1 - 1); B.st = 'walk'; B.flee = 1.2; }
  B.flee -= dt;
  if (B.st === 'walk') {
    const dx = B.tx - B.x, dz = B.tz - B.z, d = Math.hypot(dx, dz), sp = (B.kind === 'chick' ? 1.3 : 1.6)*(B.flee > 0 ? 2.1 : 1);
    if (d < .2) { B.st = 'peck'; B.t = rr(2, 4); }
    else { const nx = B.x + dx/d*sp*dt, nz = B.z + dz/d*sp*dt; if (inYard(nx, nz, .6)) { B.x = nx; B.z = nz; } else [B.tx, B.tz] = pickSpot();
      B.ang += wrap(Math.atan2(-dz, dx) - B.ang)*Math.min(1, dt*8); }
  } else if (B.st === 'peck') {
    if (rnd() < dt*4) dust(B.x + Math.cos(B.ang)*.45*B.s, .1, B.z - Math.sin(B.ang)*.45*B.s, 2, COL.grain, .6, 6, .4);
    if (B.kind === 'hen') { B.food += dt*LAY_RATE*(G.up.feed ? 1.6 : 1); if (B.s < 1) B.s = Math.min(1, B.s + dt*.08); } else B.s += dt*.045;
    if (B.kind === 'hen' && B.food >= 1) { const N = nestFor(B); if (N) { B.nest = N; B.st = 'toNest'; } else { B.st = 'full'; B.t = 1.1; } }
    else if (B.kind === 'chick' && B.s >= 1.6) return growUp(B);
    else if (B.t <= 0) { B.st = 'walk'; [B.tx, B.tz] = pickSpot(); }
  } else if (B.st === 'toNest') {                   // właścicielka gniazda: do stóp pochylni, potem po desce w górę
    const N = B.nest, dx = N.foot.x - B.x, dz = N.foot.z - B.z, d = Math.hypot(dx, dz);
    if (d < .15) { B.st = 'climb'; B.k = 0; } else { B.x += dx/d*Math.min(d, 2*dt); B.z += dz/d*Math.min(d, 2*dt); B.ang += wrap(Math.atan2(-dz, dx) - B.ang)*Math.min(1, dt*8); }
  } else if (B.st === 'climb' || B.st === 'descend') {
    const N = B.nest, P = [N.foot, N.ramp[1], N.ramp[0], N.top], k = Math.min(1, (B.k += dt/CLIMB_T)), u = (B.st === 'climb' ? k : 1 - k)*(P.length - 1), i = Math.min(P.length - 2, u | 0);
    VS.lerpVectors(P[i], P[i + 1], u - i); const dx = VS.x - B.x, dz = VS.z - B.z; if (Math.hypot(dx, dz) > .001) B.ang = Math.atan2(-dz, dx); B.x = VS.x; B.y = VS.y; B.z = VS.z;
    if (k >= 1) { if (B.st === 'climb') { B.st = 'full'; B.t = 1.1; B.ang = 0; } else { B.st = 'walk'; B.nest = null; B.y = 0; [B.tx, B.tz] = pickSpot(); } }
  } else if (B.st === 'full' && B.t <= 0) {                          // pyk! jajko spod ogona (w gnieździe: na pochylnię), kura flaczeje jak balon
    const bx = -Math.cos(B.ang), bz = Math.sin(B.ang), gold = rnd() < GOLD_P[G.up.gold ? 1 : 0];
    if (B.nest) rollEgg(B.nest, gold); else addEgg(B.x + bx*.5, .7, B.z + bz*.5, bx*2.2, 4.5, bz*2.2, gold);
    B.st = 'deflate'; B.t = .9; B.spin = 0; S.plop(); after(.12, S.deflate); after(.28, S.hen); dust(B.x, .9, B.z, 8, COL.rust, 2, 5, .7);
  } else if (B.st === 'deflate') {
    B.food = Math.max(0, B.food - dt*1.3); B.spin += dt*(14*B.t + 2); B.hop = Math.abs(Math.sin(B.t*12))*.5*B.t;
    if (B.t <= 0) { B.spin = B.hop = 0; if (B.nest) { B.st = 'descend'; B.k = 0; } else { B.st = 'walk'; [B.tx, B.tz] = pickSpot(); } }
  }
  a.moving = ['walk', 'toNest', 'climb', 'descend'].includes(B.st); a.eat = B.st === 'peck'; a.gait = (B.kind === 'chick' ? 18 : 13)*(B.flee > 0 ? 1.8 : 1);
  ZOO.anim(a, dt); birdScale(B);
  a.root.position.set(B.x, B.hop + (B.y || 0), B.z); a.root.rotation.y = B.ang + B.spin;
}
function growUp(B) {                               // kurczę dorosło: chmura piór i w jego miejscu młoda kura
  dust(B.x, .6, B.z, 26, COL.feather, 2.5, 3, 1); puff(B.x, .8, B.z, 0, 1, 0, .8, 1.6, 1, .9); S.squeak();
  removeBird(B); const H = addBird('hen', B.x, B.z, .72); H.ang = B.ang; H.food = 0; H.a.jumpT = 1;
}
// załoga wieży: n wolnych kur najbliżej wieży idzie na posterunek (zwalnia removeCrew)
function assignCrew(D, n, x, z) {
  const hens = freeHens().sort((A, B) => Math.hypot(A.x - x, A.z - z) - Math.hypot(B.x - x, B.z - z)).slice(0, n);
  hens.forEach((B, i) => { B.post = { x: x + .8 + i*.55, z: z + .7, ang: Math.atan2(-(-.7), -.8) }; B.st = 'walk'; B.food = 0; }); hudBirds(); return hens;
}

/* ---------- jajka: lecą, odbijają się, leżą; stuknięte → koszyk; po HATCH_T s pękają i wychodzi kurczątko w skorupce ---------- */
const eggGeo = new T.SphereGeometry(1, 16, 12);
function addEgg(x, y, z, vx = 0, vy = 0, vz = 0, gold = false) {
  const m = mesh(eggGeo, gold ? M.gold : rnd() < .5 ? M.egg : M.eggB, x, y, z, scene); m.scale.set(.19, .25, .19); m.castShadow = !LITE;
  const E = { m, x, y, z, vx, vy, vz, t: 0, st: 'fly', gold }; eggs.push(E); return E;
}
function updateEgg(E, dt) {
  if (E.st === 'fly') { E.vy -= 18*dt; E.x += E.vx*dt; E.y += E.vy*dt; E.z += E.vz*dt;
    if (E.y < .25) { E.y = .25; E.vy = -E.vy*.4; E.vx *= .6; E.vz *= .6; if (Math.abs(E.vy) < .8) { E.st = 'lie'; E.vy = 0; } }
    E.x = clamp(E.x, FX0 + .5, FX1 - .5); E.z = clamp(E.z, FZ0 + .5, FZ1 - .5); E.m.rotation.z += dt*6; }
  else if (E.st === 'lie') { E.t += dt; E.m.rotation.z *= .9;
    if (E.gold && rnd() < dt*3) emit(E.x + rr(-.2, .2), E.y + .2, E.z + rr(-.2, .2), 0, .6, 0, .6, 1, .9, .4, 0);   // złoto błyszczy
    const w = E.t > HATCH_T - 2.5 ? (E.t - HATCH_T + 2.5)/2.5 : 0; E.m.rotation.x = Math.sin(E.t*25)*.25*w; E.y = .25 + Math.abs(Math.sin(E.t*12))*.08*w;
    if (E.t >= HATCH_T && birds.length < MAX_BIRDS && !E.gold) hatch(E); else if (E.t >= HATCH_T) E.t = HATCH_T - 2.5; }
  else if (E.st === 'roll') rollStep(E, dt);
  else if (E.st === 'collect') { E.t += dt; E.y += dt*9; E.m.scale.multiplyScalar(1 - dt*2); if (E.t >= .5) dropEgg(E); }
  E.m.position.set(E.x, E.y, E.z);
}
function dropEgg(E) { scene.remove(E.m); const i = eggs.indexOf(E); if (i >= 0) eggs.splice(i, 1); }
function hatch(E) {
  dust(E.x, .3, E.z, 14, COL.shell, 1.6, 8, .7); S.crack(); after(.25, S.peep); dropEgg(E); if (G.mode === 'play') tip('hatch');
  const C = addBird('chick', E.x, E.z, 1); C.a.jumpT = 1;
  const shell = mesh(new T.SphereGeometry(1, 12, 8, 0, TAU, 0, PI/2), M.egg, 0, -.05, 0, C.a.hat); shell.scale.set(.16, .2, .16);   // skorupka na głowie
}
function collectEgg(E) { E.st = 'collect'; E.t = 0; addEggs(E.gold ? GOLD_VAL : 1); S.collect(); dust(E.x, .4, E.z, E.gold ? 24 : 10, [1, .95, .5], 1.5, 2, .6); if (E.gold) S.gold(); tip('egg'); }

// babcia: gdy lisy zabiorą wszystkie kury (i kurczęta), przynosi dwie z targu — gra toczy się dalej
function grandmaHens() {
  for (let i = 0; i < 2; i++) { const B = addBird('hen', DOOR.x + i*.8 - .4, DOOR.z, 1); B.a.jumpT = 1; puff(B.x, .8, B.z, 0, 1, 0, .8, 1.4, 1, .9); dust(B.x, .6, B.z, 16, COL.feather, 2, 3, 1); }
  say('Babcia przyniosła dwie kurki z targu!');
}
