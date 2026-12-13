'use strict';
// Kurnik — trwała rozbudowa gospodarstwa (FARM_UP w data.js, zakupy w prog.farm, waluta: spiżarnia = jajka niewydane o świcie).
// Gniazda z pochylnią przy prawej ścianie kurnika: właścicielka gniazda wchodzi po desce, znosi, jajko samo toczy się do koszyka.
// Dzwonki na płocie: gdy lis podchodzi, dzwonek z jego strony dzwoni i trzęsie się, a na ziemi pulsuje czerwony krąg.
// farmLook() — pokaż zbudowane; nestFor(B), rollEgg(N, złote), bellRing(F) — wołane z birds.js / foxes.js; updateFarm(dt).
const NEST_X = COOP.x + COOP.w/2, NEST_Y = 1.15, BASKET = V3(.35, 0, -2.15), CLIMB_T = 1.2, ROLL_T = 1.1, BELL_T = 3;
const farmHas = id => !!(prog.farm || {})[id];
const NEST_W = .8, NEST_FLOOR = NEST_Y - .3, NEST_K = .5;   // kura w gnieździe mniejsza (balon nie wchodzi w ścianę)
const NESTS = [{ id: 'nest', z: -2.75 }, { id: 'nest2', z: -1.65 }].map(n => ({ ...n, top: V3(NEST_X + .55, NEST_FLOOR + .04, n.z),
  foot: V3(BASKET.x - .35, 0, BASKET.z + (n.z - BASKET.z)*.35), owner: null, obj: null }));
const INCUB = { x: -6.3, z: -.4, t: 8, wobble: 2 }, incub = { obj: null, hen: null, E: null, t: 0 };   // kwoka: s wysiadywania, s chybotania przed wykluciem
const BELLS = [[0, FX1, 0], [2, FX0, 1.5], [3, 0, FZ0]].map(([side, x, z]) => ({ side, x, z, shake: 0, obj: null }));

function buildFarmUps() {
  NESTS.forEach(N => {                              // budka z sianem na ścianie + deska-pochylnia do koszyka
    const g = new T.Group(), cx = NEST_X + NEST_W/2, H = .26;   // niska skrzynka z sianem na wsporniku (kura puchnie — bez daszku)
    box(NEST_W, .06, NEST_W, M.plank, cx, NEST_FLOOR, N.z, g); box(.06, H, NEST_W, M.woodD, NEST_X + .03, NEST_FLOOR + H/2, N.z, g);
    for (const s of [-1, 1]) box(NEST_W, H, .06, M.plank, cx, NEST_FLOOR + H/2, N.z + s*(NEST_W/2 - .03), g);
    box(.08, NEST_FLOOR, .08, M.woodD, cx + .25, NEST_FLOOR/2, N.z, g);
    ell(.34, .12, .32, M.straw, cx, NEST_FLOOR + .06, N.z, g, 8);
    const a = V3(NEST_X + NEST_W + .02, NEST_FLOOR, N.z), b = V3(BASKET.x - .3, .42, BASKET.z + (N.z - BASKET.z)*.3), d = b.clone().sub(a), L = d.length();
    const r = box(L, .05, .32, M.plank, (a.x + b.x)/2, (a.y + b.y)/2, (a.z + b.z)/2, g); r.rotation.set(0, -Math.atan2(d.z, d.x), Math.atan2(d.y, Math.hypot(d.x, d.z)), 'YZX');
    N.ramp = [a, b]; N.obj = shade(g); scene.add(N.obj);
  });
  const k = new T.Group(); cylY(.42, .38, M.straw, BASKET.x, .19, BASKET.z, k, 12); mesh(new T.TorusGeometry(.42, .04, 6, 16), M.woodD, BASKET.x, .4, BASKET.z, k).rotation.x = PI/2;
  NESTS.basket = shade(k); scene.add(NESTS.basket);
  { const g = new T.Group(); g.position.set(INCUB.x, 0, INCUB.z); mesh(new T.TorusGeometry(.42, .16, 6, 14), M.straw, 0, .12, 0, g).rotation.x = PI/2;
    incub.hen = ZOO.MK.hen('biala'); incub.hen.root.scale.setScalar(BIRD_K*.9); incub.hen.root.position.y = .05; incub.hen.root.rotation.y = -.5; g.add(incub.hen.root);
    incub.obj = shade(g); scene.add(g); }
  BELLS.forEach(B => { const g = new T.Group(); g.position.set(B.x, FH + .15, B.z); cone(.16, .05, .3, M.gold, 0, 0, 0, g, 10); ell(.05, .05, .05, M.iron, 0, -.17, 0, g, 6); B.obj = shade(g); scene.add(g); });
}
buildFarmUps();
function farmLook() {
  NESTS.forEach(N => { N.obj.visible = farmHas(N.id); N.owner = null; }); NESTS.basket.visible = farmHas('nest');
  BELLS.forEach(B => { B.obj.visible = farmHas('bell'); B.shake = 0; });
  incub.obj.visible = farmHas('incub'); incub.t = 0; incub.E = null;
}
// gniazdo dla kury gotowej do zniesienia: każde gniazdo ma jedną właścicielkę (pierwsza chętna; nowa, gdy tamtej zabraknie)
function nestFor(B) {
  for (const N of NESTS) { if (!farmHas(N.id)) continue;
    if (!N.owner || !birds.includes(N.owner) || N.owner.post) N.owner = NESTS.some(o => o.owner === B) ? N.owner : B;
    if (N.owner === B) return N; }
  return null;
}
function rollEgg(N, gold) { const E = addEgg(N.top.x, N.top.y, N.top.z, 0, 0, 0, gold); E.st = 'roll'; E.t = 0; E.path = [N.top, ...N.ramp]; return E; }
function rollStep(E, dt) {                         // jajko: z gniazda na deskę, w dół, do koszyka → zebrane
  E.t += dt/ROLL_T; const [p0, a, b] = E.path, k = Math.min(1, E.t);
  if (k < .2) VS.lerpVectors(p0, a, k/.2); else VS.lerpVectors(a, b, (k - .2)/.8);
  E.x = VS.x; E.y = VS.y + .12; E.z = VS.z; E.m.rotation.z -= dt*14;
  if (k >= 1) { dust(BASKET.x, .5, BASKET.z, 6, [1, .95, .6], 1, 3, .4); collectEgg(E); }
}
function bellRing(F) {
  if (!farmHas('bell')) return; const B = BELLS.find(B => SIDES[B.side][0] === F.L.nx && SIDES[B.side][1] === F.L.nz); if (!B) return;
  B.shake = BELL_T; S.ding(); const r = mesh(new T.RingGeometry(.5, .75, 24), M.flash.clone(), F.L.px, .06, F.L.pz); r.rotation.x = -PI/2; r.material.color.setHex(0xff4a2a);
  addFx(BELL_T, k => { r.scale.setScalar(1 + Math.sin(k*30)*.15); r.material.opacity = 1 - k; }, r);
}
// kwoka: stuknięta bierze jedno jajko z zapasu i po INCUB.t s wykluwa kurczątko (jajko chybocze się pod nią)
function incubTap(X, Y) {
  if (!farmHas('incub') || incub.t > 0) return false; const [sx, sy] = toScreen(INCUB.x, .5, INCUB.z); if (Math.hypot(sx - X, sy - Y) > Math.max(48, innerHeight*.09)) return false;
  if (G.eggs < 1) { S.bonk(); say('Kwoka potrzebuje jednego jajka.'); return true; }
  G.eggs--; G.spent++; hudEggs(); incub.t = INCUB.t; incub.E = addEgg(INCUB.x + .25, .2, INCUB.z + .25); incub.E.st = 'incub'; incub.hen.jumpT = 1; S.hen();
  if (tip('incubOn')) say('Kwoka wysiaduje jajko. Zaraz będzie kurczątko!'); return true;
}
function updateFarm(dt) {
  if (incub.obj.visible) { ZOO.anim(incub.hen, dt); if (incub.t > 0 && (incub.t -= dt) < INCUB.wobble) { const E = incub.E; E.m.rotation.x = Math.sin(G.t*25)*.3; E.y = .2 + Math.abs(Math.sin(G.t*12))*.06; }
    if (incub.E && incub.t <= 0) { const E = incub.E; incub.E = null; if (birds.length < MAX_BIRDS) hatch(E); else { E.st = 'lie'; E.t = 0; } } } BELLS.forEach(B => { if (B.shake <= 0) return; B.shake -= dt; B.obj.rotation.z = Math.sin(G.t*30)*.5*Math.min(1, B.shake); }); }
