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

/* grób: kopiec, krzyż, znicz; przed wstaniem trzęsie się, po wstaniu rozkopany */
MODEL3D.grob = { build() { const { G, P, sph, box, cyl } = X3, r = G();
  P(r, sph(.42, 14, 8), 0x4a3622, 0, -.05, 0, { s: [1.05, .42, .75] });
  for (let i = 0; i < 6; i++) P(r, sph(.05), 0x5e4630, -.3 + i * .12, .1 + (i % 2) * .03, .2 - (i % 3) * .12, { ol: 0 });
  const k = G(r, -.12, .05, -.1, 'cross'); P(k, box(.07, .78, .07), 0x7a5634, 0, .39, 0); P(k, box(.42, .07, .07), 0x7a5634, 0, .56, 0);
  const z = G(r, .3, 0, .18, 'candle'); P(z, cyl(.08, .07, .2, 8), 0xc42a20, 0, .1, 0, { ol: .015 }); P(z, cyl(.075, .045, .07, 8), 0x8a1a14, 0, .23, 0, { ol: .01 });
  P(z, sph(.035), X3.glow(0xffd25a), 0, .3, 0, { s: [.8, 1.5, .8], ol: 0 });
  const o = G(r, 0, 0, 0, 'hole'); P(o, sph(.3, 12, 6), 0x1e140c, 0, .02, 0, { s: [1.1, .12, .7], ol: 0 }); o.visible = false;
  const hand = G(r, .05, 0, .12, 'hand'); X3.L(hand, [0, 0, 0], [0, .25, 0], .06, .05, 0x9fc07e, { ol: .015 });
  for (let i = 0; i < 3; i++) X3.L(hand, [-.03 + i * .03, .27, 0], [-.04 + i * .04, .37, 0], .017, .014, 0x9fc07e, { ol: .01 });
  hand.visible = false; return r; },
  pose(P, q, t) { const warn = q && !q.rose && q.t < 5 && !q.grave, k = warn ? 1 - q.t / 5 : 0;
    P.hand.visible = warn; P.hand.position.y = -.35 + k * .35; P.hand.rotation.z = Math.sin(t * 12) * .25;
    P.hole.visible = !!(q && q.rose); P.cross.rotation.z = q && q.rose ? .5 : 0; P.candle.children.forEach(c => c.scale && 0);
    P.candle.scale.y = 1 + .06 * Math.sin(t * 9); } };

/* ---------- pociski (size: 1 jednostka = wysokość rzędu) ---------- */
MODEL3D.p_boot = { size: 1, build() { const { G, P, rbox, cyl } = X3, r = G(), b = G(r, 0, 0, 0);
  P(b, rbox(.1, .2, .1, .03), 0x23231f, 0, .05, 0); P(b, rbox(.2, .07, .1, .03), 0x23231f, -.05, -.06, 0); P(b, rbox(.11, .04, .11, .015), 0x9a948a, 0, .15, 0, { ol: .01 }); return r; } };
MODEL3D.p_soap = { size: 1, build() { const { G, P, cyl, rbox } = X3, r = G();
  P(r, cyl(.07, .07, .15, 12), X3.toon(0xd8f0e6, { transparent: true, opacity: .85 }), 0, 0, 0); P(r, cyl(.035, .03, .11, 6), 0x5e9a2a, -.02, 0, .02, { ol: 0 }); P(r, cyl(.03, .03, .1, 6), 0x6aa630, .025, 0, -.01, { ol: 0 });
  P(r, cyl(.075, .075, .04, 12), 0xc9a24a, 0, .09, 0, { ol: .012 }); return r; } };
MODEL3D.p_food0 = { size: 1, build() { const r = X3.G(); X3.P(r, X3.sph(.11, 10, 8), 0x7cc24a); X3.P(r, X3.sph(.07, 8, 6), 0xa8e07a, -.04, .04, .05, { ol: 0, s: [1, .6, 1] }); return r; } };   // kapusta
MODEL3D.p_food1 = { size: 1, build() { const r = X3.G(); X3.P(r, X3.sph(.1, 10, 8), 0xc9a066, 0, 0, 0, { s: [1.2, .8, .9] }); X3.P(r, X3.sph(.015), 0x8a6a3a, -.05, .05, .07, { ol: 0 }); return r; } };   // ziemniak
MODEL3D.p_food2 = { size: 1, build() { const { G, P, cyl, sph } = X3, r = G(); P(r, cyl(.025, .025, .22, 6, 'x'), 0xf1ead8, 0, 0, 0, { ol: .012 });
  for (const x of [-.11, .11]) for (const z of [-.025, .025]) P(r, sph(.035), 0xf1ead8, x, 0, z, { ol: .012 }); return r; } };   // kość
MODEL3D.p_holy = { size: 1, build() { const { G, P, cyl, box } = X3, r = G();
  P(r, cyl(.055, .055, .15, 10), X3.toon(0x78b4ff, { transparent: true, opacity: .9 }), 0, 0, 0); P(r, cyl(.025, .025, .06, 8), 0x78b4ff, 0, .1, 0, { ol: .01 });
  P(r, box(.012, .08, .115), 0xffffff, 0, 0, 0, { ol: 0, s: [1, 1, 1] }); P(r, box(.012, .02, .115), 0xffffff, 0, .015, 0, { ol: 0, s: [1, 1, .9], r: [Math.PI / 2, 0, 0] }); return r; } };
MODEL3D.p_ball = { size: 1, build() { const r = X3.G(); X3.P(r, X3.sph(.1, 12, 10), 0x1b1b1b); X3.P(r, X3.sph(.03), 0x6a6a6a, -.04, .05, .06, { ol: 0 }); return r; } };
