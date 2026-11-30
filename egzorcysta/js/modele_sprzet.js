/* Modele 3D sprzętu Zdzicha (strzela w +x) i Ursus. Pose dostaje stan sprzętu z gry (d.t, d.kick, d.rev, d.armed, d.hp/d.max…). wymaga: kit3d.js */
'use strict';
/* bimbrownia: piec z cegły z ogniem, miedziany kocioł, rurka do butli z samogonem */
MODEL3D.bimbrownia = { build() {
  const { G, P, sph, box, rbox, cyl, L, lathe } = X3, r = G();
  P(r, rbox(.42, .32, .38, .04), 0xb5553a, -.06, .16, 0);                                                                             // piec
  for (let i = 0; i < 3; i++) P(r, box(.43, .012, .39), 0x7a3422, -.06, .07 + i * .1, 0, { ol: 0 });
  P(r, box(.16, .12, .02), 0x2a1208, -.06, .11, .195, { ol: .01 }); const f = G(r, -.06, .1, .2, 'fire'); P(f, X3.cone(.05, .1, 6), X3.glow(0xffa020), 0, .02, 0, { ol: 0 }); P(f, X3.cone(.03, .07, 6), X3.glow(0xffe060), .03, .0, .01, { ol: 0 });
  P(r, lathe([[0, 0], [.17, .02], [.2, .14], [.16, .3], [.06, .36], [.04, .44], [0, .45]], 16), 0xc8743a, -.06, .32, 0);               // kocioł miedziany
  P(r, sph(.05), 0xe8a060, -.12, .55, .1, { ol: 0, s: [1, .5, 1] });
  L(r, [-.04, .75, 0], [.2, .82, 0], .022, .022, 0xc8743a, { capsule: false }); L(r, [.2, .82, 0], [.3, .45, 0], .022, .022, 0xc8743a, { capsule: false });
  const b = G(r, .32, 0, .02, 'bottle');
  P(b, lathe([[0, 0], [.11, 0], [.12, .04], [.12, .16], [.05, .22], [.035, .3], [0, .3]], 14), X3.toon(0xd8f0f0, { transparent: true, opacity: .8 }), 0, 0, 0);
  P(b, cyl(.1, .1, .08, 12), 0xf3d36b, 0, .06, 0, { ol: 0 }); P(b, cyl(.04, .04, .05, 8), 0xa0703a, 0, .32, 0, { ol: .01 });
  const s = G(r, -.06, .82, 0, 'smoke'); for (let i = 0; i < 3; i++) P(s, sph(.05 + i * .02, 8, 6), X3.toon(0xe8e8e0, { transparent: true, opacity: .7 }), 0, i * .1, 0, { ol: 0 });
  return r;
}, pose(P, d, t) { const ready = d && !d.icon && d.t < 1.2; P.fire.scale.set(1, .8 + .3 * Math.sin(t * 17) + (ready ? .5 : 0), 1);
  P.smoke.children.forEach((c, i) => { const k = ((t * .5 + i / 3) % 1); c.position.y = k * .35; c.position.x = Math.sin(t * 2 + i) * .03; c.scale.setScalar(.5 + k); });
  P.bottle.scale.setScalar(ready ? 1 + .08 * Math.sin(t * 20) : 1); } };
