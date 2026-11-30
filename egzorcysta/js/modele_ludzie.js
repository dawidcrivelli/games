/* Modele 3D ludzi: chołota (twarzą w -x) i Zdzichu. Styl „rysunek”: duże głowy, krępe ciała, kontur. wymaga: rig3d.js */
'use strict';
/* trup z parafialnego — szczegółowy: kanciasta czaszka z zapadniętymi policzkami, oczodoły i żółte oczy (każde inne),
   opadająca żuchwa z krzywymi zębami, szwy, strąki włosów; zgarbiony, podarta marynarka, koszula w strzępach, spod niej żebra;
   chude ręce ze szponami, rozdarta nogawka z kolanem, jedna stopa bosa. Kuleje (prawa noga się wlecze), żuchwa kłapie. */
MODEL3D.trup = { fitH: 1.0, build() {
  const { G, P, L, sph, box, cyl, cap, cone, ext, morph } = X3;
  const SK = 0x8aa478, SKD = 0x667f57, BONE = 0xe6dcc0, JK = 0x5e4430, JKD = 0x4a3524, PN = 0x3a3630, SH = 0xd8d0b4, DK = 0x1f1a12;
  const root = G(null, 0, 0, 0, 'root'), hip = G(root, 0, .44, 0, 'hip'), torso = G(hip, 0, 0, 0, 'torso');
  // --- tułów: zgarbiony, chudy; marynarka z postrzępionym dołem, rozchylona
  P(torso, morph('trupTorso', sph(1, 16, 12), v => { v.y *= 1.25; if (v.x > 0) v.x *= 1.1; v.z *= .82; if (v.y < -.6) { v.x *= .85; v.z *= .9; } }), JK, .01, .17, 0, { s: [.105, .13, .13] });
  P(torso, sph(.07, 12, 10), JK, .045, .29, 0, { s: [1, .8, 1.5] });                                      // garb
  const hem = morph('trupHem', new THREE.CylinderGeometry(.115, .125, .1, 16, 1, true), v => { if (v.y < 0) { const a = Math.atan2(v.z, v.x); v.y += .035 * (1 + Math.sin(a * 7)) * (1 + .5 * Math.sin(a * 3 + 1)); } });
  P(torso, hem, JK, .015, .07, 0, { s: [1, 1, 1.05], ol: .012 });
  // koszula: front w strzępach, dziura z żebrami
  P(torso, ext([[0, .1], [-.045, .1], [-.02, -.09], [.0, -.05], [.02, -.1], [.045, .1]], .012, .004), SH, -.104, .19, 0, { r: [0, Math.PI / 2, -.12], ol: .008 });
  P(torso, box(.022, .09, .07), 0x3d4a2c, -.112, .15, .01, { r: [0, 0, -.12], ol: 0 });                 // dziura (ciało w cieniu)
  for (let i = 0; i < 3; i++) P(torso, cap(.006, .006, .06, 5), BONE, -.118, .12 + i * .028, -.025, { r: [Math.PI / 2, 0, -.15], ol: .006 });
  P(torso, ext([[0, 0], [.012, -.07], [0, -.11], [-.012, -.07]], .012, .003), 0x7a2018, -.118, .26, .035, { r: [0, Math.PI / 2, .25], ol: .008 });   // krawat na bok
  for (const z of [.06, -.06]) P(torso, box(.06, .09, .014), JKD, -.085, .23, z, { r: [0, 0, -.35], ol: .01 });   // klapy
  P(torso, box(.03, .03, .012), 0x9a8a6a, -.07, .12, .1, { r: [0, 0, .5], ol: .008 });                 // łata
  // szyja z żyłami
  const neck = G(torso, -.03, .3, 0);
  P(neck, cyl(.032, .028, .07, 8), SK, 0, .02, 0, { r: [0, 0, -.5] });
  L(neck, [-.02, -.01, .015], [-.045, .05, .01], .004, .003, SKD, { ol: 0 });
  // --- głowa: czaszka (odkształcona kula), wydłużona, wąska żuchwa, wystający łuk brwiowy, zapadnięte policzki
  const head = G(torso, -.06, .35, 0, 'head');
  const skull = morph('trupSkull', sph(1, 28, 20), v => {
    v.y *= 1.3; v.z *= .86; if (v.x > 0) v.x *= 1.1;                                    // wysoka, wąska, z potylicą
    if (v.y < .1) { const k = Math.min(1, (.1 - v.y) / 1.3); v.z *= 1 - .45 * k; v.x *= 1 - .2 * k; v.x -= .3 * k * k; v.y -= .15 * k * k; }   // długi wąski podbródek do przodu
    if (v.x < -.3 && v.y > -.05 && v.y < .2) v.z *= 1.1;                                 // kości policzkowe
    if (v.x < -.2 && v.y > -.6 && v.y < -.08) v.z *= .8;                                 // zapadnięte policzki
    if (v.x < -.5 && v.y > .15 && v.y < .5) v.x -= .14 * Math.exp(-(((v.y - .32) / .1) ** 2));   // wystający łuk brwiowy
    if (v.y > .95) v.y = .95 + (v.y - .95) * .5;                                        // spłaszczony czubek
  });
  const r = .125;
  P(head, skull, SK, 0, .13, 0, { s: [r, r, r * .92] });
  // oczodoły (głębokie, ciemne), świecące żółte oczy różnej wielkości, jedno opuszczone
  P(head, sph(.042, 12, 10), 0x1e2612, -.1, .17, .04, { s: [.5, .85, 1.05], ol: 0 });
  P(head, sph(.036, 12, 10), 0x1e2612, -.104, .158, -.036, { s: [.5, .8, 1], ol: 0 });
  // wyłupiaste oczy (śmiesznie, nie strasznie): bliższe duże, dalsze małe, źrenice patrzą w różne strony
  P(head, sph(.034, 12, 10), 0xfff4b0, -.112, .172, .044, { s: [.62, 1, 1], ol: .007 }); P(head, sph(.011, 8, 6), DK, -.133, .17, .056, { ol: 0 });
  P(head, sph(.021, 10, 8), 0xffeea0, -.114, .15, -.034, { s: [.6, .9, 1], ol: .006 }); P(head, sph(.008, 6, 6), DK, -.127, .158, -.042, { ol: 0 });
  for (const [x, y, z, rr] of [[-.02, .24, .09, .018], [.05, .17, .1, .014], [.04, .235, -.07, .02], [-.07, .05, .06, .012]]) P(head, sph(rr, 8, 6), SKD, x, y, z, { s: [.7, 1, .5], ol: 0 });   // plamy
  P(head, box(.012, .012, .05), 0x3a4a22, -.118, .19, .042, { r: [.35, 0, 0], ol: 0 });                   // zmarszczona brew
  P(head, sph(.02, 8, 6), SKD, -.13, .115, .0, { s: [1.2, .7, .7], ol: .008 });                          // nos (zapadnięty)
  P(head, sph(.006), DK, -.142, .11, .007, { ol: 0 });
  // szwy na czole i na policzku
  P(head, box(.006, .006, .09), 0x2a1a10, -.1, .225, .0, { r: [.15, .3, 0], ol: 0 });
  for (let i = 0; i < 5; i++) P(head, box(.006, .024, .005), 0x2a1a10, -.104 + i * .002, .225, -.036 + i * .018, { r: [0, .3, 0], ol: 0 });
  P(head, box(.004, .04, .004), 0x2a1a10, -.08, .1, .085, { r: [.3, 0, .1], ol: 0 });
  P(head, sph(.02, 8, 6), 0x6a3a2a, -.06, .22, .085, { s: [.6, 1, .4], ol: 0 });                        // rana
  // ucho poszarpane, drugie całe
  P(head, ext([[0, 0], [.03, .01], [.035, .04], [.02, .045], [.025, .03], [.008, .03]], .012, .003), SK, .0, .13, .108, { ol: .008 });
  P(head, sph(.022), SK, .005, .14, -.11, { s: [.6, 1, .3], ol: .008 });
  // strąki włosów
  for (const [x, z, a] of [[.1, .06, .9], [.12, -.03, .7], [.13, .02, .5]]) { L(head, [x, .262, z], [x + .06, .25 - a * .05, z * 1.4], .007, .004, 0x26261a, { ol: .004 }); L(head, [x + .06, .25 - a * .05, z * 1.4], [x + .07, .19 - a * .06, z * 1.6], .004, .002, 0x26261a, { ol: 0 }); }
  // górne zęby i warga
  P(head, box(.03, .012, .07), 0x4a2a1c, -.115, .088, .0, { ol: .006 });
  for (let i = 0; i < 4; i++) if (i !== 2) P(head, box(.01, .014 + (i % 2) * .006, .012), BONE, -.123, .078, -.024 + i * .016, { r: [0, 0, (i - 1.5) * .12], ol: .004 });
  // żuchwa (kłapie)
  const jaw = G(head, -.0, .085, 0, 'jaw');
  P(jaw, ext([[.035, .015], [-.07, .0], [-.125, -.02], [-.12, -.055], [-.05, -.065], [.035, -.025]], .075, .012, 1), SK, 0, 0, 0);
  P(jaw, ext([[-.02, .0], [-.115, -.012], [-.11, -.03], [-.03, -.03]], .062, .004), 0x3a1410, 0, .004, 0, { ol: 0 });     // wnętrze ust
  for (let i = 0; i < 5; i++) if (i !== 1) P(jaw, box(.012, .018 + (i % 2) * .01, .012), i === 3 ? 0xc8b890 : BONE, -.112, .006, -.028 + i * .014, { r: [0, 0, (i - 2) * .18], ol: .005 });
  P(head, box(.04, .03, .068), 0x3a1410, -.105, .075, 0, { ol: 0 });
  const tongue = G(jaw, -.1, .0, .012, 'tongue'); L(tongue, [0, 0, 0], [-.035, -.045, .006], .016, .013, 0xd8707a, { ol: .007 });                                                       // gardło (widać przy otwartej żuchwie)
  // --- ręce: chude, rękawy urwane na przedramieniu, kościste dłonie ze szponami
  const arm = (side, z) => {
    const a = G(torso, -.02, .26, z, 'arm' + side);
    P(a, cap(.035, .03, .1, 9), side === 'L' ? JK : JKD, 0, -.12, 0, { ol: .014 });
    P(a, cone(.042, .04, 7), side === 'L' ? JK : JKD, 0, -.13, 0, { r: [Math.PI, 0, 0], ol: .01 });          // postrzępiony mankiet
    const e = G(a, 0, -.13, 0, 'elb' + side);
    P(e, cap(.022, .018, .12, 8), SK, 0, -.13, 0, { ol: .012 });
    P(e, sph(.022), SKD, 0, -.005, 0, { ol: .01 });                                                          // łokieć
    const h = G(e, 0, -.15, 0, 'hand' + side); h.scale.setScalar(1.3);
    P(h, sph(.026, 10, 8), SK, 0, -.008, 0, { s: [.9, 1.1, 1.2], ol: .008 });
    for (let i = 0; i < 4; i++) { const zz = -.018 + i * .012, len = .05 + (i === 1 || i === 2 ? .012 : 0), f = G(h, 0, -.025, zz);
      L(f, [0, 0, 0], [-.006, -len * .6, 0], .008, .007, SK, { ol: .006 }); L(f, [-.006, -len * .6, 0], [-.022, -len, 0], .007, .005, SK, { ol: .006 });
      P(f, cone(.006, .018, 5), 0x2a2216, -.028, -len - .006, 0, { r: [0, 0, 2.3], ol: 0 }); }
    L(h, [0, -.01, .024], [-.03, -.03, .032], .008, .006, SK, { ol: .006 });
  };
  arm('L', .115); arm('R', -.115);
  // --- nogi: chude, nogawka rozdarta na kolanie, but z odklejoną podeszwą / bosa stopa
  const leg = (side, z, bare) => {
    const l = G(hip, 0, 0, z, 'leg' + side);
    P(l, cap(.046, .038, .17, 9), PN, 0, -.2, 0, { ol: .014 });
    const k = G(l, 0, -.21, 0, 'knee' + side);
    if (bare) { P(k, sph(.03), SK, -.012, 0, 0, { ol: .01 }); P(k, cap(.024, .02, .15, 8), SK, 0, -.18, 0, { ol: .012 });
      P(k, cone(.045, .05, 6), PN, 0, .005, 0, { r: [Math.PI, 0, 0], ol: .01 });                                // urwana nogawka
      P(k, box(.1, .028, .05), SK, -.03, -.2, 0, { ol: .01 }); for (let i = 0; i < 4; i++) P(k, sph(.009), SK, -.082, -.205, -.018 + i * .012, { ol: .005 }); }
    else { P(k, cap(.038, .034, .16, 9), PN, 0, -.19, 0, { ol: .014 });
      P(k, box(.13, .045, .06), 0x3a2a1e, -.035, -.205, 0, { ol: .012 }); P(k, box(.05, .008, .055), 0x1a120c, -.08, -.225, 0, { r: [0, 0, -.25], ol: 0 }); }
  };
  leg('L', .055, false); leg('R', -.055, true);
  return root;
}, pose(P, st, t) {
  const sp = st.sp || .22, ph = t * 16 * sp, w = st.walk;
  X3.walk(P, st, t, { arms: 'zombie', amp: .34, lean: .42, bob: 1.6 });
  if (w) { P.legR.rotation.z *= .55; P.kneeR.rotation.z = .25; P.hip.rotation.x = Math.sin(ph) * .06; P.torso.rotation.x = -.08 + Math.sin(ph) * .05; }  // kuleje
  if (st.eat) { const k = Math.sin(t * 9); P.armL.rotation.z = -1.05 - .35 * k; P.armR.rotation.z = -.95 + .35 * k; P.elbL.rotation.z = P.elbR.rotation.z = -.35; }   // drapie sprzęt
  else { P.armL.rotation.z += -.1 + .12 * Math.sin(t * 2.1); P.armR.rotation.z += .15 + .1 * Math.sin(t * 1.7 + 1); }
  P.armR.rotation.x = -.2;
  P.handL.rotation.z = .5; P.handR.rotation.z = .3;
  P.head.rotation.z = (st.eat ? .3 * Math.sin(t * 9) : .12) + .05 * Math.sin(t * 1.3); P.head.rotation.x = .18 * Math.sin(t * .9);
  P.tongue.rotation.z = .3 * Math.sin(t * 4);
  P.jaw.rotation.z = st.eat ? .45 + .3 * Math.sin(t * 18) : .38 + .12 * Math.sin(t * 5);
} };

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
