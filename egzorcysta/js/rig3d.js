/* Ludzik 3D (komiks): krępe ciało, duża głowa, przeguby do animacji. Twarz w stronę -X (chołota idzie w lewo).
   X3.human(spec) → korzeń z nazwanymi przegubami: hip (biodra, kołysanie), torso (pochylenie), head, armL/armR (bark),
   elbL/elbR (łokieć), handL/handR, legL/legR (biodro), kneeL/kneeR. L = bliżej widza (+z), R = dalej (-z).
   Jednostki: wzrost ≈ 1 (czubek głowy), ziemia y = 0. Kąty (rotation.z): ujemne = do przodu (-x).
   spec: { skin, top (tułów), sleeve, pants, shoe, hand, belly, w (szerokość barków), head:{r, sx, sy}, hair, eyes:{white,pupil},
     nose, brow, mustache, beard, glasses, ears, legLen, armLen, onHead(g), onTorso(g), onHandL(g), onHandR(g), onHip(g) }
   X3.walk(P, st, t, o) — chód / gryzienie / stanie dla ludzika (o: amp, arms:'swing'|'zombie'|'front'|'none', lean, bob, hop).
   wymaga: kit3d.js */
'use strict';
X3.human = function (s = {}) {
  const { G, P, L, sph, cap, cyl, box, rbox } = X3;
  const skin = s.skin ?? 0xf0c09a, top = s.top ?? 0x6a5a48, sleeve = s.sleeve ?? top, pants = s.pants ?? 0x3a3a44, shoe = s.shoe ?? 0x1c1a18, hand = s.hand ?? skin;
  const legLen = (s.legLen ?? .2) * (X3.SOFT ? .86 : 1), armLen = s.armLen ?? .15, hipY = .045 + legLen * 2, w = s.w ?? .12, belly = s.belly ?? 0;
  const root = G(null, 0, 0, 0, 'root'), hip = G(root, 0, hipY, 0, 'hip'), torso = G(hip, 0, 0, 0, 'torso');
  // tułów: kapsuła spłaszczona na boki
  P(torso, cap(w * .95, w * .85, .2, 12), top, 0, .04, 0, { s: [1 + belly, 1, 1.05] });
  if (belly) P(torso, sph(w * .9), top, -w * .25 * belly * 2, .1, 0, { s: [1, .95, 1.1] });
  P(torso, cap(w * .62, w * .62, .04, 10), pants, 0, -.01, 0, { s: [1.15 + belly * .5, 1, 1.3], ol: .015 });   // pas / miednica
  // głowa
  const hr = (s.head?.r ?? .165) * (X3.SOFT ? 1.12 : 1), head = G(torso, -.01, .3, 0, 'head');
  P(head, sph(hr, 18, 14), skin, 0, hr * .95, 0, { s: [s.head?.sx ?? 1, s.head?.sy ?? 1.05, s.head?.sz ?? .98] });
  if (s.ears !== false) { P(head, sph(hr * .26), skin, hr * .1, hr * .9, hr * .95, { s: [.7, 1, .5], ol: .015 }); P(head, sph(hr * .26), skin, hr * .1, hr * .9, -hr * .95, { s: [.7, 1, .5], ol: .015 }); }
  if (s.nose !== false) P(head, sph(hr * (s.noseR ?? .24)), s.nose ?? (s.noseC ?? skin), -hr * 1.02, hr * .78, hr * .1, { s: [1.1, .9, .9], ol: .015 });
  const ey = s.eyes || {}, ew = ey.white ?? 0xffffff, ep = ey.pupil ?? 0x15110c, er = hr * (ey.r ?? .2);
  for (const z of [hr * .42, -hr * .22]) {   // oko bliższe (z +) i dalsze
    if (X3.SOFT) {   // miękki styl: duże okrągłe oczy z połyskiem jak u słodziaków
      const r2 = er * 1.3; P(head, sph(r2), ew, -hr * .8, hr * 1.1, z * 1.08, { s: [.62, 1.12, 1] });
      P(head, sph(r2 * .62), ep, -hr * .8 - r2 * .42, hr * 1.1 + (ey.dy ?? 0) * hr, z * 1.08 - r2 * .08, { s: [.5, 1, 1] });
      P(head, sph(r2 * .2, 8, 6), 0xffffff, -hr * .8 - r2 * .72, hr * 1.1 + r2 * .35, z * 1.08 + r2 * .18, {});
      if (s.brow) P(head, cap(r2 * .14, r2 * .14, r2 * 1.1), s.brow, -hr * .86, hr * 1.1 + r2 * 1.3, z * 1.08 - r2 * .55, { r: [Math.PI / 2 + (z > 0 ? -.25 : .25), 0, 0] });
      continue;
    }
    const e = P(head, sph(er, 10, 8), ew, -hr * .84, hr * 1.12, z, { s: [.55, 1.1, 1], ol: .012 });
    P(head, sph(er * .5, 8, 6), ep, -hr * .84 - er * .3, hr * 1.12 + (ey.dy ?? 0) * hr, z - er * .05, { ol: 0 });
    if (s.brow) P(head, box(er * .5, er * .35, er * 2.2), s.brow, -hr * .86, hr * 1.12 + er * 1.25, z, { r: [z > 0 ? -.25 : .25, 0, 0], ol: 0 });
  }
  if (s.mustache) P(head, sph(hr * .32), s.mustache, -hr * .92, hr * .58, hr * .05, { s: [.5, .38, 1.5], ol: .012 });
  if (s.beard) P(head, sph(hr * .62), s.beard, -hr * .45, hr * .35, 0, { s: [.95, .9, 1.05], ol: .015 });
  if (s.glasses) { for (const z of [hr * .42, -hr * .22]) P(head, X3.tor(hr * .22, hr * .045, 6, 14), s.glasses, -hr * .93, hr * 1.12, z, { r: [0, Math.PI / 2, 0], ol: 0 }); }
  if (s.hair) P(head, sph(hr * 1.03, 16, 10, ), s.hair, hr * .1, hr * 1.12, 0, { s: [1, .75, 1.01] });
  // ręce: L bliżej widza
  const arm = (side, z) => {
    const a = G(torso, 0, .25, z, 'arm' + side);
    P(a, cap(w * .42, w * .38, armLen * .85, 9), sleeve, 0, -armLen, 0, { ol: .016 });
    const e = G(a, 0, -armLen, 0, 'elb' + side);
    P(e, cap(w * .36, w * .34, armLen * .8, 9), sleeve, 0, -armLen * .92, 0, { ol: .016 });
    const hd = G(e, 0, -armLen * 1.05, 0, 'hand' + side); P(hd, sph(w * .4), hand, 0, -.01, 0, { ol: .015 });
    return hd;
  };
  const hL = arm('L', w * 1.05 + .01), hR = arm('R', -w * 1.05 - .01);
  // nogi
  const leg = (side, z) => {
    const l = G(hip, 0, 0, z, 'leg' + side);
    P(l, cap(w * .5, w * .44, legLen * .8, 9), pants, 0, -legLen, 0, { ol: .016 });
    const k = G(l, 0, -legLen, 0, 'knee' + side);
    P(k, cap(w * .43, w * .4, legLen * .75, 9), s.boot ?? pants, 0, -legLen * .92, 0, { ol: .016 });
    if (s.feet !== false) P(k, rbox(.13, .055, w * .72, .025), shoe, -.03, -legLen - .012, 0, { ol: .016 });
  };
  leg('L', w * .48); leg('R', -w * .48);
  s.onHead && s.onHead(head, hr); s.onTorso && s.onTorso(torso, w); s.onHandL && s.onHandL(hL); s.onHandR && s.onHandR(hR); s.onHip && s.onHip(hip);
  return root;
};
/* poza ludzika ze stanu wroga: st.walk / st.eat / stoi; o: amp (krok), arms ('swing'|'zombie'|'front'|'none'), lean, bob, speed */
X3.walk = function (P, st, t, o = {}) {
  const sp = st.sp || .22, ph = t * (o.speed ?? 16 * sp) * (o.mul ?? 1), A = o.amp ?? .5;
  const s = st.walk ? Math.sin(ph) : 0, c = st.walk ? Math.cos(ph) : 0;
  P.legL.rotation.z = -A * s; P.legR.rotation.z = A * s;
  P.kneeL.rotation.z = st.walk ? .9 * Math.max(0, Math.sin(ph + 1.9)) ** 1.4 + .05 : .05;
  P.kneeR.rotation.z = st.walk ? .9 * Math.max(0, Math.sin(ph + 1.9 + Math.PI)) ** 1.4 + .05 : .05;
  P.hip.position.y = P.hip.userData.y0 + (st.walk ? Math.abs(c) * .018 * (o.bob ?? 1) : 0);
  P.torso.rotation.z = -(o.lean ?? .06) - (st.eat ? .25 + .12 * Math.sin(t * 9) : 0);
  P.head.rotation.z = st.eat ? .15 * Math.sin(t * 9) : (st.talk ? .06 * Math.sin(t * 14) : 0);
  const arms = o.arms ?? 'swing';
  if (st.eat && o.eatArms !== false) {   // gryzie / bije: ręce do przodu, uderzają
    const k = Math.sin(t * 9);
    P.armL.rotation.z = -1.3 - .45 * k; P.armR.rotation.z = -1.1 + .45 * k; P.elbL.rotation.z = -.4; P.elbR.rotation.z = -.4;
  } else if (arms === 'zombie') {
    P.armL.rotation.z = -1.45 + .08 * s; P.armR.rotation.z = -1.35 - .08 * s; P.elbL.rotation.z = -.1; P.elbR.rotation.z = -.15;
  } else if (arms === 'front') {
    P.armL.rotation.z = -.9 + .05 * s; P.armR.rotation.z = -.7; P.elbL.rotation.z = -.9; P.elbR.rotation.z = -1;
  } else if (arms === 'swing') {
    P.armL.rotation.z = A * .85 * s; P.armR.rotation.z = -A * .85 * s; P.elbL.rotation.z = -.35 - .3 * Math.max(0, -s); P.elbR.rotation.z = -.35 - .3 * Math.max(0, s);
  }
};
