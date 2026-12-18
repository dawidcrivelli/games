// Zabawkowe wojsko do gier o potworach (bez strzelania na serio): czołg z armatą na poduszki, superbohater w pelerynie, spadochron, poduszka.
// buildPillowTank() → { g, turret, muzzle } — przód +Z; turret obraca się wokół Y, muzzle: wylot lufy w układzie wieży.
// buildHero(kolor, peleryna) → { g, cape } — leci poziomo, przód +Z; cape: przegub peleryny (falowanie rotation.x).
// buildChute(kolor) → Group — czasza z linkami, pod nią miejsce na ludzika (y = 0 to stopy). pillowGeo() — geometria poduszki (kolory w wierzchołkach).
// buildPillowRobot() → { g, arms[2], legs[2], head } — wielki robot z rękawicami z poduszek; przeguby do machania (rotation.x).
// wymaga: lib/3d/three.js, lib/3d/shapes.js (box, rbox, ell, cone, cylX, cylY, cylZ, bakeVC, K, propMat, vc)
'use strict';
function buildPillowTank() {
  const g = new T.Group(), b = new T.Group(), t = new T.Group(), tg = new T.Group(), GR = K(0x6aa04e), GD = K(0x4d7a3a), DK = K(0x2e3034), WH = K(0xfaf6ea), ST = K(0x9aa3ad), BL = K(0x6fb4ea);
  rbox(3.6, 1.2, 5.6, GR, 0, 1.5, 0, b, .25); rbox(2.6, .5, 3.4, GD, 0, 2.3, -.2, b, .15);
  [-1, 1].forEach(s => { rbox(.9, 1.3, 6.2, DK, s*2, .75, 0, b, .4); for (let i = 0; i < 5; i++) cylX(.42, .96, ST, s*2, .62, -2.3 + i*1.15, b, 10); rbox(1.2, .16, 6.3, GD, s*2, 1.5, 0, b, .06); });
  ell(.5, .5, .08, WH, 0, 1.6, 2.82, b, 12); [-1, 1].forEach(s => ell(.2, .2, .1, K(0xfff3b0), s*1.2, 1.7, 2.8, b, 8));
  ell(1.35, .85, 1.6, GR, 0, .3, 0, tg, 14); cylZ(.62, 2.6, GD, 0, .35, 2.2, tg, 12); cylZ(.72, .5, GR, 0, .35, 3.4, tg, 12); ell(.6, .6, .35, WH, 0, .35, 3.65, tg, 10); ell(.3, .3, .2, BL, 0, .35, 3.9, tg, 8);
  cylY(.4, .3, GD, -.5, 1.1, -.4, tg, 10); box(.06, 1.2, .06, DK, .8, 1.3, -.9, tg); box(.5, .32, .04, K(0xf5c41f), 1.05, 1.75, -.9, tg);
  const bm = vc(b); bm.receiveShadow = true; g.add(bm); t.position.set(0, 2.5, -.1); t.add(vc(tg)); g.add(t);
  return { g, turret:t, muzzle:new T.Vector3(0, .35, 3.9) };
}
function buildHero(col, capeCol) {
  const g = new T.Group(), b = new T.Group(), cg = new T.Group(), c = new T.Group(), BD = K(col), CP = K(capeCol), SK = K(0xf1c7a0), HR = K(0x3a2a1c), YL = K(0xffd21f), BT = K(0xd8301f);
  ell(.5, .42, 1, BD, 0, 0, 0, b, 12); ell(.36, .36, .36, SK, 0, .12, 1.2, b, 12); ell(.38, .3, .36, HR, 0, .26, 1.12, b, 10); box(.5, .14, .08, BD, 0, .16, 1.5, b); [-.14, .14].forEach(x => ell(.06, .06, .04, K(0xffffff), x, .16, 1.54, b, 6));
  ell(.2, .12, .2, YL, 0, -.36, .3, b, 5); [-1, 1].forEach(s => { ell(.16, .16, .7, BD, s*.42, -.05, 1.05, b, 8); ell(.18, .18, .18, YL, s*.42, -.05, 1.8, b, 8); ell(.2, .2, .8, BD, s*.24, -.05, -1.4, b, 8); ell(.22, .2, .3, BT, s*.24, -.05, -2.1, b, 8); });
  box(1.5, .06, 2.2, CP, 0, 0, -1.1, cg); box(1.1, .06, .5, CP, 0, 0, -2.4, cg);
  g.add(vc(b)); c.position.set(0, .42, .55); c.add(vc(cg)); g.add(c); g.scale.setScalar(2.2);
  return { g, cape:c };
}
function buildChute(col) {
  const g = new T.Group(), m = new T.Mesh(new T.SphereGeometry(1.9, 12, 6, 0, 6.3, 0, 1.3), lam(col, { side:T.DoubleSide })), l = new T.Group(); m.position.y = 3.6; m.castShadow = true; g.add(m);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(q => { const s = box(.04, 2.7, .04, K(0x2e3034), q[0]*.8, 3.2, q[1]*.8, l); s.rotation.set(q[1]*.3, 0, -q[0]*.3); }); g.add(vc(l)); return g;
}
function pillowGeo() { const g = new T.Group(), WH = K(0xfffaf0), BL = K(0x8fc4f0); ell(1.1, .5, .8, WH, 0, 0, 0, g, 10); [-.5, 0, .5].forEach(x => ell(.1, .52, .82, BL, x, 0, 0, g, 8)); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(q => ell(.2, .16, .2, WH, q[0]*.95, 0, q[1]*.6, g, 6)); return bakeVC(g, 0); }
// wielki robot-zabawka z rękawicami z poduszek: { g, arms[2], legs[2], head }; stopy na y = 0, przód +Z, ok. 13 m
function buildPillowRobot() {
  const g = new T.Group(), GY = K(0xb9c2cc), DK = K(0x5b6570), RD = K(0xd8452f), YL = K(0xf5c41f), SC = K(0x1d2a33), CY = K(0x7fe3ff), WH = K(0xfffaf0), BL = K(0x8fc4f0);
  const part = (x, y, z, build) => { const p = new T.Group(), t = new T.Group(); p.position.set(x, y, z); build(t); p.add(vc(t)); g.add(p); return p; };
  part(0, 0, 0, b => { box(4.6, 4.4, 3, GY, 0, 7.6, 0, b); box(3.4, 1, 2.6, DK, 0, 5, 0, b); box(2.6, 1.6, .2, SC, 0, 8, 1.55, b); [-.8, 0, .8].forEach((x, i) => cylZ(.28, .2, [RD, YL, CY][i], x, 8, 1.7, b, 10)); box(3, .3, .25, YL, 0, 6.2, 1.5, b);
    [-1, 1].forEach(s => { cylX(.7, .8, DK, s*2.6, 9, 0, b, 12); }); });
  const head = part(0, 10, 0, b => { box(.8, .5, .8, DK, 0, 0, 0, b); box(3, 2.3, 2.4, GY, 0, 1.4, 0, b); box(2.4, 1.3, .2, SC, 0, 1.5, 1.25, b); [-1, 1].forEach(s => { ell(.36, .36, .12, CY, s*.6, 1.7, 1.38, b, 10); cylX(.35, .5, RD, s*1.7, 1.4, 0, b, 10); });
    box(.9, .14, .1, CY, 0, 1.1, 1.38, b); cylY(.08, 1.3, DK, 0, 3.1, 0, b, 6); ell(.3, .3, .3, RD, 0, 3.8, 0, b, 8); });
  const arms = [-1, 1].map(s => part(s*3.2, 9, 0, b => { box(1, 3.2, 1, GY, 0, -1.6, 0, b); box(.9, 2.4, .9, DK, 0, -4.2, .2, b); ell(1.5, 1.1, 1.3, WH, 0, -6, .3, b, 10); [-.6, 0, .6].forEach(x => box(.16, 2.1, 2.5, BL, x, -6, .3, b)); }));
  const legs = [-1, 1].map(s => part(s*1.2, 4.6, 0, b => { box(1.3, 3.6, 1.4, GY, 0, -1.9, 0, b); box(1.9, 1, 2.6, DK, 0, -4.1, .4, b); box(1.5, .3, .3, YL, 0, -3.7, 1.6, b); }));
  return { g, arms, legs, head };
}

