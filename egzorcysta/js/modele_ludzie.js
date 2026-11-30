/* Modele 3D ludzi: chołota (twarzą w -x) i Zdzichu. Styl „rysunek”: duże głowy, krępe ciała, kontur. wymaga: rig3d.js */
'use strict';
/* trup z parafialnego: zielony, podarta marynarka, ręce przed siebie, żółte oczy, szwy */
MODEL3D.trup = { fitH: 1.05, build() {
  const { G, P, sph, box, cyl, L } = X3;
  return X3.human({ skin: 0x9fc07e, top: 0x6a4a2e, sleeve: 0x6a4a2e, pants: 0x3e3a34, shoe: 0x3a2a1e, w: .11,
    eyes: { white: 0xf4e04a, pupil: 0x2a1a0a, r: .24 }, noseR: .18, ears: true,
    onHead(h, r) { P(h, box(r * .5, r * .05, r * .6), 0x2a1a10, -r * .5, r * 1.6, r * .2, { r: [0, 0, .3], ol: 0 });          // szew na czole
      for (let i = 0; i < 4; i++) P(h, box(r * .04, r * .2, r * .04), 0x2a1a10, -r * .62 + i * r * .14, r * 1.6, r * .32, { ol: 0 });
      for (let i = 0; i < 4; i++) L(h, [r * (.1 * i - .2), r * 1.85, 0], [r * (.1 * i - .1), r * 2.25, r * .05 * i], .006, .004, 0x2a2a1a, { ol: 0 });   // kilka włosów
      P(h, box(r * .5, r * .12, r * .7), 0x3a1a14, -r * .9, r * .45, r * .1, { ol: .01 });                                         // otwarte usta
      P(h, box(r * .1, r * .1, r * .1), 0xf4f0d8, -r * .95, r * .52, r * .3, { ol: 0 }); },
    onTorso(t, w) { P(t, box(w * .5, .12, w * .9), 0xc8c0a8, -w * .62, .14, 0, { ol: .01 });                                          // koszula spod marynarki
      P(t, box(w * .3, .06, w * .5), 0x8a2a20, -w * .82, .12, 0, { ol: 0 });                                                         // krawat w strzępach
      P(t, box(.05, .05, .02), 0x8a7a5a, -w * .3, .06, w * .95, { r: [0, 0, .4], ol: .008 }); P(t, box(.04, .03, .02), 0x5a7a3a, .02, .18, w * .98, { ol: .008 }); } });
}, pose(P, st, t) { X3.walk(P, st, t, { arms: 'zombie', amp: .38, lean: .1 }); P.head.rotation.x = .15 * Math.sin(t * 1.3); } };

/* Zdzichu — egzorcysta: kaszkiet, siwa broda, czerwony nos, zielona kurtka, beczka z święconą na plecach, wąż i kropidło */
MODEL3D.dziad = { fitH: 1.05, build() {
  const { G, P, sph, box, cyl, L, tor } = X3;
  return X3.human({ skin: 0xd8a07a, top: 0x4a5140, sleeve: 0x4a5140, pants: 0x3c3a34, shoe: 0x1c1c1a, boot: 0x1c1c1a, w: .12,
    noseC: 0xd8504a, noseR: .3, beard: 0xe8e4dc, mustache: 0xf0ece4, brow: 0xe8e4dc, eyes: { r: .17 },
    onHead(h, r) { P(h, sph(r * 1.08, 16, 10), 0x2c2c2c, r * .08, r * 1.42, 0, { s: [1.06, .55, 1.04] });                               // kaszkiet
      P(h, box(r * .9, r * .1, r * 1.3), 0x222222, -r * .85, r * 1.42, 0, { r: [0, 0, -.12] }); },
    onTorso(t, w) { const b = G(t, w * 1.6, .12, 0, 'barrel');                                                                        // beczka na plecach
      P(b, cyl(.1, .1, .26, 14), 0x8a5a30, 0, 0, 0); P(b, X3.tor(.103, .012, 6, 18), 0x3a3a3a, 0, .08, 0, { r: [Math.PI / 2, 0, 0], ol: 0 }); P(b, X3.tor(.103, .012, 6, 18), 0x3a3a3a, 0, -.08, 0, { r: [Math.PI / 2, 0, 0], ol: 0 });
      P(b, box(.03, .06, .08), 0xf0e0b0, -.09, .02, .03, { ol: .008 }); },
    onHandL(hd) { P(hd, cyl(.012, .012, .26, 6), 0x6a4a2a, -.08, -.08, 0, { r: [0, 0, 1.1], ol: .01 }); P(hd, sph(.04), 0xb8bcc0, -.2, -.14, 0, { ol: .012 }); } });
}, pose(P, st, t) {
  if (st.seat) { P.legL.rotation.z = P.legR.rotation.z = -1.45; P.kneeL.rotation.z = P.kneeR.rotation.z = 1.5; P.armL.rotation.z = -1.1; P.armR.rotation.z = -1; P.elbL.rotation.z = P.elbR.rotation.z = -.5; P.torso.rotation.z = .05; P.head.rotation.z = 0; P.hip.position.y = P.hip.userData.y0; return; }
  if (st.scared) { X3.walk(P, { walk: false }, t); P.armL.rotation.z = -2.9; P.armR.rotation.z = -2.7; P.elbL.rotation.z = P.elbR.rotation.z = -.3; P.torso.rotation.z = .15; return; }
  X3.walk(P, st, t, { amp: .45, lean: .04, speed: st.walk ? 9 : 0 });
  if (!st.walk) { const c = (t % 2.8) / 2.8; P.armL.rotation.z = c > .36 && c < .75 ? -1.4 : -.5; P.elbL.rotation.z = -.4; }   // kropi święconą
} };
