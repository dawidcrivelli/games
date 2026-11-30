/* Modele 3D: zagroda (płot, chałupa, flagi), grób, pociski i zastępczy ludzik dla brakujących modeli.
   Kontrakt modelu: MODEL3D[k] = { build() → korzeń (X3.G, nazwane przeguby), pose(P, st, t, inst, dt), fitH?, fitW?, size?, period?(sp) }.
   Chołota patrzy w -x, sprzęt strzela w +x; ziemia y = 0. Skalę ustawia świat (swiat3d.js): chołota wg wysokości z gry,
   sprzęt wg pola; size = stała skala (pociski: 1 jednostka = wysokość rzędu).   wymaga: kit3d.js, rig3d.js */
'use strict';
MODEL3D._brak = { build: () => X3.human({}), pose: (P, st, t) => X3.walk(P, st, t), fitH: 1.05 };

/* sztacheta płotu (powielana wzdłuż zagrody) */
MODEL3D._fence = { build() { const { G, P, box, rbox } = X3, r = G();
  P(r, rbox(.07, .62, .1, .02), 0x9a7a4a, 0, .31, 0, { ol: .015 }); P(r, box(.03, .06, .26), 0x6a5030, .04, .44, 0, { ol: .01 }); P(r, box(.03, .06, .26), 0x6a5030, .04, .18, 0, { ol: .01 });
  P(r, X3.cone(.05, .07, 4), 0x9a7a4a, 0, .65, 0, { r: [0, .78, 0], ol: .012 }); return r; } };
/* czerwona flaga na drzewcu (noce z pochodem) */
MODEL3D._flag = { build() { const { G, P, cyl, box } = X3, r = G();
  P(r, cyl(.025, .02, 1.2, 6), 0x5a3a1e, 0, .6, 0, { ol: .012 }); P(r, X3.sph(.04), 0xe8c050, 0, 1.22, 0, { ol: .01 });
  const f = G(r, 0, 1.12, 0, 'flag'); P(f, box(.42, .26, .02), 0xd42a1e, .21, -.13, 0, { ol: .015 });
  P(f, box(.08, .08, .025), 0xf2d040, .08, -.08, 0, { ol: 0 }); return r; },
  pose(P, st, t) { P.flag.rotation.y = Math.sin(t * 4) * .35; P.flag.rotation.z = Math.sin(t * 3) * .05; } };

/* SP3.at(rodzic, x,y,z, skala, [rx,ry,rz], f) — część zbudowana przez f(grupa) wklejona do rodzica bez nowego przegubu
   (bryły przenoszone z przeliczonym położeniem, więc sklejają się z rodzicem w jedną siatkę). Używają tego pociski i sprzęt. */
const SP3 = {
  at(par, x, y, z, s, r, f) { const g = new THREE.Group(); f(g); g.position.set(x, y, z); if (r) g.rotation.set(r[0] || 0, r[1] || 0, r[2] || 0); g.scale.setScalar(s || 1); g.updateMatrix();
    for (const m of g.children.slice()) { m.updateMatrix(); m.matrix.premultiply(g.matrix); m.matrix.decompose(m.position, m.quaternion, m.scale); if (m.userData.ol) m.userData.ol *= s || 1; par.add(m); }
    return par; }
};

/* grób: kopiec z trawą, krzyż z tabliczką i daszkiem, wieniec, znicz; przed wstaniem z ziemi wyłania się ręka trupa, po wstaniu dziura */
MODEL3D.grob = { fitW: .95, fitH: .85, build() { const { G, P, L, sph, box, cyl, cone, tor, plane } = X3, r = G();
  P(r, sph(.42, 14, 8), 0x4a3622, 0, -.05, 0, { s: [1.05, .42, .75] });
  for (let i = 0; i < 7; i++) P(r, sph(.05, 8, 6), i % 2 ? 0x5e4630 : 0x3c2a18, -.33 + i * .11, .09 + (i % 2) * .03, .18 - (i % 3) * .13, { ol: 0, s: [1, .7, 1] });
  for (const [x, z] of [[-.42, .12], [.4, -.05], [-.2, .3], [.22, .3], [.05, -.3]]) for (let j = 0; j < 3; j++) P(r, X3.cone(.018, .09 + j * .02, 4), 0x4f8a2a, x + j * .025 - .025, .03, z, { r: [0, 0, (j - 1) * .35], ol: .006 });   // kępki trawy
  // krzyż z daszkiem i tabliczką
  const k = G(r, -.14, .05, -.12, 'cross');
  P(k, box(.07, .82, .07), 0x7a5634, 0, .39, 0); P(k, box(.44, .07, .07), 0x7a5634, 0, .58, 0);
  for (const s of [1, -1]) P(k, box(.16, .025, .12), 0x4a3422, s * .06, .86, 0, { r: [0, 0, -s * .5], ol: .01 });   // daszek
  P(k, box(.012, .5, .01), 0x5e4028, .02, .4, .036, { ol: 0 });                                                   // słoje drewna
  P(k, box(.17, .11, .012), 0xe8e2d0, 0, .42, .042, { ol: .008 });
  P(k, plane(.15, .09), X3.label('Ś.†P.\nZENON\n1921–1979', .6, .36, '#e8e2d0', '#2a1a10', '800 '), 0, .42, .049, { ol: 0 });
  // wieniec ze wstęgą (biało-czerwoną) oparty o krzyż
  P(r, tor(.11, .035, 6, 14), 0x2e6a2a, -.08, .27, -.04, { r: [-.25, 0, 0], ol: .012 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; P(r, sph(.025, 8, 6), i % 2 ? 0xe8e040 : 0xd83a3a, -.08 + Math.cos(a) * .11, .27 + Math.sin(a) * .107, -.04 + .035 - Math.sin(a) * .027, { ol: .006 }); }
  P(r, box(.035, .16, .006), 0xffffff, -.11, .12, .02, { r: [-.25, 0, .25], ol: .006 }); P(r, box(.035, .16, .006), 0xd42a2a, -.06, .12, .025, { r: [-.25, 0, -.2], ol: .006 });
  // znicz: czerwone szkło (przezroczyste), w środku płomyk, złota pokrywka z dziurkami
  const z = G(r, .3, 0, .2, 'candle');
  P(z, cyl(.075, .085, .2, 10), X3.toon(0xd02818, { transparent: true, opacity: .72 }), 0, .1, 0, { ol: .014 });
  P(z, cyl(.05, .05, .06, 8), 0xf2ecd8, 0, .03, 0, { ol: 0 });
  P(z, cyl(.08, .045, .07, 10), 0xc9a24a, 0, .235, 0, { ol: .012 }); P(z, cyl(.025, .025, .03, 6), 0xc9a24a, 0, .28, 0, { ol: .008 });
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28 + .3; P(z, sph(.012, 6, 4), 0x2a1a08, Math.cos(a) * .062, .24, Math.sin(a) * .062, { ol: 0 }); }
  const fl = G(z, 0, .1, 0, 'flame'); P(fl, sph(.03, 8, 6), X3.glow(0xffc040), 0, 0, 0, { s: [.8, 1.6, .8], ol: 0 }); P(fl, sph(.04, 8, 6), X3.glow(0xffe8a0, { transparent: true, opacity: .45 }), 0, .13, 0, { s: [1, 1.2, 1], ol: 0 });
  const o = G(r, 0, 0, 0, 'hole'); P(o, sph(.3, 12, 6), 0x1e140c, .05, .04, .05, { s: [1.1, .14, .7], ol: 0 });
  for (let i = 0; i < 4; i++) P(o, sph(.06, 8, 6), 0x5e4630, -.25 + i * .17, .1, .25 - (i % 2) * .4, { s: [1, .6, 1], ol: .01 });
  o.visible = false;
  // ręka trupa: zielona, kościste palce, strzęp rękawa
  const hand = G(r, .05, 0, .12, 'hand'), SKN = 0x8aa478;
  L(hand, [0, 0, 0], [0, .24, 0], .055, .045, SKN, { ol: .014 });
  P(hand, X3.cyl(.07, .062, .07, 8), 0x5e4430, 0, .05, 0, { ol: .012 }); for (let i = 0; i < 4; i++) P(hand, X3.cone(.025, .05, 4), 0x5e4430, Math.cos(i * 1.6) * .06, .1, Math.sin(i * 1.6) * .06, { r: [Math.PI, 0, 0], ol: .006 });
  P(hand, sph(.055, 10, 8), SKN, 0, .27, 0, { s: [1, .9, .55], ol: .012 });
  for (let i = 0; i < 4; i++) { const x = -.035 + i * .024; L(hand, [x, .3, 0], [x - .008 + i * .004, .37 + (i === 1 || i === 2 ? .025 : 0), .012], .012, .01, SKN, { ol: .007 }); P(hand, sph(.009, 6, 4), 0xd8d0a8, x - .008 + i * .004, .38 + (i === 1 || i === 2 ? .025 : 0), .018, { ol: 0 }); }
  L(hand, [.045, .26, 0], [.08, .31, .01], .013, .011, SKN, { ol: .007 });
  hand.visible = false; return r; },
  pose(P, q, t) { const warn = q && !q.rose && q.t < 5 && !q.grave, k = warn ? 1 - q.t / 5 : 0;
    P.hand.visible = warn; P.hand.position.y = -.38 + Math.min(1, k * 1.3) * .36; P.hand.rotation.z = Math.sin(t * 12) * .25 * k; P.hand.rotation.y = Math.sin(t * 3) * .4;
    P.hole.visible = !!(q && q.rose); P.cross.rotation.z = q && q.rose ? .5 : warn ? Math.sin(t * 30) * .04 * k : 0;
    P.flame.scale.set(1, 1 + .15 * Math.sin(t * 9) + .1 * Math.sin(t * 23), 1); P.flame.rotation.z = Math.sin(t * 5) * .1; } };

/* ---------- pociski (size: 1 jednostka = wysokość rzędu); części (.part) używa też sprzęt (sterty, amunicja) ---------- */
/* gumofilc: czarny gumiak z łatą z dętki, filcowa cholewka; kostka w (0,0,0), nosek w +x, wys. ≈ .26 */
MODEL3D.p_boot = { size: 1, part(g) { const { P, box, rbox, ext } = X3;
    P(g, ext([[-.055, .2], [.055, .2], [.058, .075], [.1, .062], [.135, .04], [.142, .014], [-.06, .014], [-.064, .08]], .1, .018, 1), 0x262626, 0, 0, 0);
    P(g, box(.215, .02, .108), 0x4e4a44, .04, .01, 0, { ol: .01 });
    P(g, rbox(.14, .055, .124, .02), 0xcfc6b0, 0, .225, 0, { ol: .012 });
    for (let i = 0; i < 5; i++) P(g, box(.006, .045, .128), 0x8e846e, -.05 + i * .025, .225, 0, { ol: 0 });
    P(g, box(.012, .1, .004), 0x6a6a66, -.03, .13, .051, { ol: 0 });
    P(g, box(.045, .038, .006), 0x9a2a20, .015, .09, .052, { r: [0, 0, .3], ol: .006 }); },
  build() { const r = X3.G(); SP3.at(r, -.04, -.13, 0, 1.15, null, MODEL3D.p_boot.part);
    for (let i = 0; i < 2; i++) X3.L(r, [-.07 + i * .06, .17, 0], [-.09 + i * .06, .25, .01], .008, .006, 0x9ac040, { ol: 0 });   // smród
    return r; } };
/* słoik z ogórkami: dno w y=0, wys. ≈ .19; opaque = szkło nieprzezroczyste (sterty), inaczej szkło przezroczyste */
MODEL3D.p_soap = { size: 1, part(g, opaque) { const { P, cyl, cap, box, sph, lathe } = X3;
    const glass = opaque ? 0xb4d6a4 : MODEL3D.p_soap._g || (MODEL3D.p_soap._g = X3.toon(0xd8f0e6, { transparent: true, opacity: .55 }));
    const rr = opaque ? .066 : .05;
    for (const [a, h, c] of [[.6, .12, 0x3e7a22], [2.2, .11, 0x4e8a2a], [3.9, .125, 0x2e6a1a], [5.2, .1, 0x5a9a32]]) P(g, cap(.024, .022, h, 6), c, Math.cos(a) * rr * .55 + (opaque ? Math.cos(a) * .012 : 0), .02, Math.sin(a) * rr, { ol: opaque ? .006 : 0 });
    if (!opaque) P(g, cyl(.06, .06, .1, 10), MODEL3D.p_soap._b || (MODEL3D.p_soap._b = X3.toon(0xc8d870, { transparent: true, opacity: .35 })), 0, .065, 0, { ol: 0 });
    P(g, lathe([[0, 0], [.064, 0], [.072, .012], [.072, .13], [.06, .152], [.06, .17], [0, .17]], 12), glass, 0, 0, 0, { ol: .012 });
    P(g, cyl(.067, .067, .03, 12), 0xc9a24a, 0, .178, 0, { ol: .01 }); P(g, cyl(.05, .05, .006, 10), 0xe8c870, 0, .194, 0, { ol: 0 });
    P(g, box(.07, .045, .01), 0xf2e8c8, 0, .075, .069, { ol: .006 }); P(g, box(.05, .008, .012), 0x3a7a22, 0, .085, .07, { ol: 0 });
    P(g, sph(.012, 6, 4), 0xffffff, -.04, .1, .055, { s: [.6, 2.5, .6], ol: 0 }); },
  build() { const r = X3.G(); SP3.at(r, 0, -.11, 0, 1.1, null, g => MODEL3D.p_soap.part(g, false)); return r; } };
/* jedzenie: kapusta, ziemniak z kiełkami, obgryziona kość */
MODEL3D.p_food0 = { size: 1, build() { const { G, P, sph } = X3, r = G();
  P(r, sph(.1, 12, 10), 0x8ccc58);
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; P(r, sph(.085, 10, 8), i % 2 ? 0x6aac3a : 0x7cbc4a, Math.cos(a) * .05, -.01 + (i % 2) * .02, Math.sin(a) * .05, { s: [.55, 1.05, 1], r: [0, -a, .3], ol: .01 }); }
  P(r, sph(.02, 6, 4), 0xd8f0a8, .0, .1, .02, { ol: 0, s: [1, .5, 1] }); return r; } };
MODEL3D.p_food1 = { size: 1, build() { const { G, P, sph, cap } = X3, r = G();
  P(r, X3.morph('ziemniak', sph(1, 12, 10), v => { v.x *= 1.3; v.y *= .85; v.multiplyScalar(1 + .07 * Math.sin(v.x * 6 + 1) * Math.cos(v.z * 5)); }), 0xc9a066, 0, 0, 0, { s: [.09, .09, .09] });
  for (const [x, y, z] of [[-.06, .04, .05], [.05, .05, .055], [.0, -.02, .08], [.08, -.03, .03]]) P(r, sph(.012, 6, 4), 0x7a5a32, x, y, z, { ol: 0 });
  X3.L(r, [.04, .06, .05], [.07, .11, .07], .008, .006, 0xe8d0e8, { ol: .005 }); X3.L(r, [-.05, .06, .04], [-.09, .1, .05], .007, .005, 0xe8d0e8, { ol: .005 });   // kiełki
  return r; } };
MODEL3D.p_food2 = { size: 1, build() { const { G, P, cyl, sph } = X3, r = G(); P(r, cyl(.025, .025, .22, 6, 'x'), 0xf1ead8, 0, 0, 0, { ol: .012 });
  for (const x of [-.11, .11]) for (const z of [-.025, .025]) P(r, sph(.036, 8, 6), 0xf1ead8, x, 0, z, { ol: .012 });
  P(r, sph(.035, 8, 6), 0xb84a3a, .02, .012, .01, { s: [1.4, .7, 1], ol: .008 }); P(r, sph(.02, 6, 4), 0xe88a7a, -.04, .015, -.01, { ol: .006 });   // resztki mięsa
  return r; } };
/* woda święcona w butelce-figurce Matki Boskiej (plastik, niebieska korona-zakrętka); dno w y=0, wys. ≈ .21 */
MODEL3D.p_holy = { size: 1, part(g) { const { P, sph, cyl, box, cone, lathe } = X3;
    P(g, lathe([[0, 0], [.05, 0], [.054, .02], [.046, .1], [.034, .13], [.028, .14], [.034, .158], [.03, .183], [.014, .193], [0, .195]], 12), MODEL3D.p_holy._g || (MODEL3D.p_holy._g = X3.toon(0xb8e0ff, { transparent: true, opacity: .7 })), 0, 0, 0, { ol: .01 });
    P(g, cyl(.04, .046, .09, 10), 0x6ab0f0, 0, .05, 0, { ol: 0 });
    P(g, sph(.014, 6, 4), 0xf0e8f8, 0, .115, .036, { s: [1, 1.4, .7], ol: .004 });                       // złożone dłonie
    P(g, cyl(.022, .026, .022, 8), 0x2a5ad8, 0, .2, 0, { ol: .006 }); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; P(g, cone(.008, .02, 4), 0xf2d040, Math.cos(a) * .018, .22, Math.sin(a) * .018, { ol: 0 }); }
    P(g, box(.008, .036, .004), 0xffffff, 0, .06, .05, { ol: 0 }); P(g, box(.024, .008, .004), 0xffffff, 0, .068, .05, { ol: 0 }); },
  build() { const r = X3.G(); SP3.at(r, 0, -.12, 0, 1.15, null, MODEL3D.p_holy.part); return r; } };
/* kula armatnia: żeliwo z odblaskiem i nitem */
MODEL3D.p_ball = { size: 1, part(g, s = 1) { const { P, sph } = X3; P(g, sph(.1 * s, 12, 10), 0x1e1e22, 0, 0, 0, { ol: .014 * s }); P(g, sph(.03 * s, 6, 4), 0x7a7a80, -.04 * s, .05 * s, .06 * s, { ol: 0, s: [1, .7, .5] }); },
  build() { const r = X3.G(); MODEL3D.p_ball.part(r, 1.1); return r; } };
