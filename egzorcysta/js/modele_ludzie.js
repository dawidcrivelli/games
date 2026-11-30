/* Modele 3D ludzi: chołota (twarzą w -x) i Zdzichu. Styl „rysunek”: duże głowy, krępe ciała, kontur, karykaturalne twarze.
   Zawiera: trup (wzorzec), HB (wspólny szczegółowy ludzik: tułów z X3.morph, twarz, dłonie, buty, kurtki, poły), urzednik, sasiad, milicjant,
   komunista (transparent = przegub 'shield'), wampir, mumia, lunatyk, lenin + boss (Lenin z brązu, wspólne leninBuild), carski,
   okupant (hełm = przegub 'helm'), przodownik, sekretarz, dziad (Zdzichu: pozy seat / scared / walk / kropi).
   Kontrakt: MODEL3D.k = { build() → korzeń, pose(P, st, t) }; w pose tylko obroty/pozycje/skale/visible.   wymaga: kit3d.js, rig3d.js */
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


/* ================= wspólne części ludzi (szczegółowy ludzik, twarz, dłonie, rekwizyty) =================
   HB.body(o) → { root, hip, torso, head, hL, hR, … } z przegubami jak X3.human (hip, torso, head, armL/R, elbL/R, handL/R, legL/R, kneeL/R),
   więc X3.walk działa. Tułów to kula odkształcona HB.torsoF (barki, biodra, brzuch, garb); HB.on(o, kąt, k) = punkt na tułowiu
   (kąt 0 = przód -x, π/2 = bok bliżej widza +z; k 0..1 = dół..góra) — guziki, paski, ordery. Twarz: HB.eye, HB.brow, HB.mouth. */
const HB = (() => {
  const { G, P, L, sph, box, rbox, cyl, cap, cone, tor, morph } = X3;
  const sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const gs = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
  // tułów: jednostkowa kula → kształt (o: sw barki, hw biodra (pół szerokości z), d pół głębokości x, h wysokość, belly, chest, hunch, p)
  function torsoF(o) {
    const p = o.p ?? 3;
    return (x, y, z) => {
      const rho = Math.hypot(x, z), f = Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(y)), p)), 1 / p);
      const nx = rho > 1e-6 ? x / rho * f : 0, nz = rho > 1e-6 ? z / rho * f : 0, k = (y + 1) / 2;
      const w = o.hw + (o.sw - o.hw) * sm(.12, .78, k);
      let X = nx * o.d * (1 + (o.dTop ?? 0) * sm(.5, 1, k));
      if (nx < 0) X += nx * ((o.belly || 0) * gs(k, o.bellyY ?? .32, .26) + (o.chest || 0) * gs(k, .72, .16));
      else X += nx * ((o.hunch || 0) * gs(k, .82, .18) + (o.bum || 0) * gs(k, .15, .15));
      return [X, k * o.h - (o.slope ?? .035) * nz * nz * sm(.72, 1, k), nz * w];
    };
  }
  const torsoGeo = (key, o, sc = 1, cut) => { const f = torsoF(o); return morph(key, X3.sph(1, 16, 12), v => {
    const r = f(v.x, v.y, v.z); let s = sc; if (cut && cut(v.x, v.y, v.z)) s = sc * .82; v.set(r[0] * s, r[1] * (sc > 1 ? 1 + (sc - 1) * .5 : 1) - (sc > 1 ? .004 : 0), r[2] * s); }); };
  const on = (o, a, k, out = 0) => { const y = 2 * k - 1, r = Math.sqrt(Math.max(0, 1 - y * y)), f = torsoF(o)(-Math.cos(a) * r, y, Math.sin(a) * r);
    const n = Math.hypot(f[0], f[2]) || 1; return [f[0] + f[0] / n * out, f[1], f[2] + f[2] / n * out]; };
  // dłoń: pięść (trzyma) albo otwarta; origin = nadgarstek, dłoń w dół (-y), palce do przodu (-x)
  function hand(g, col, kind = 'fist', s = 1) {
    if (kind === 'fist') {
      P(g, sph(.03 * s, 10, 8), col, 0, -.03 * s, 0, { s: [1.05, 1, .92], ol: .011 });
      for (let i = 0; i < 4; i++) P(g, sph(.011 * s, 6, 5), col, -.025 * s, -.04 * s + i * .002, -.018 * s + i * .012 * s, { ol: .006 });
      P(g, sph(.013 * s, 8, 6), col, -.018 * s, -.02 * s, .024 * s, { s: [1.2, .9, .8], ol: .006 });
    } else {   // otwarta: płaska dłoń i palce
      P(g, sph(.03 * s, 10, 8), col, 0, -.03 * s, 0, { s: [.62, 1, 1], ol: .01 });
      for (let i = 0; i < 4; i++) { const z = (-.018 + i * .012) * s, l = (.04 + (i === 1 || i === 2 ? .008 : 0)) * s;
        L(g, [-.004 * s, -.052 * s, z], [-.014 * s, -.052 * s - l, z * 1.15], .0085 * s, .0075 * s, col, { ol: .006 }); }
      L(g, [-.01 * s, -.03 * s, .022 * s], [-.035 * s, -.05 * s, .03 * s], .009 * s, .008 * s, col, { ol: .006 });
    }
  }
  // but: o.kind 'shoe' | 'boot' | 'sneaker'
  function shoe(g, y, col, o = {}) {
    const s = o.s ?? 1;
    P(g, X3.rbox(.13 * s, .05, .075 * s, .022), col, -.03 * s, y + .006, 0, { ol: .014 });
    P(g, sph(.04 * s, 12, 8), col, -.085 * s, y + .002, 0, { s: [1.1, .72, .95], ol: .014 });
    P(g, X3.rbox(.15 * s, .016, .08 * s, .006), o.sole ?? 0x2a2420, -.037 * s, y - .02, 0, { ol: .01 });
    if (o.lace) P(g, box(.03, .006, .05), o.lace, -.06 * s, y + .03, 0, { r: [0, 0, -.35], ol: 0 });
  }
  // oko: białko, źrenica (dx, dy — patrzy), powieka (lid: 0 otwarte … 1 zamknięte, tilt: skos), kolor powieki
  const lidGeo = () => morph('hbLid', sph(1, 10, 8), v => { if (v.y < 0) v.y *= .08; });
  function eye(g, x, y, z, r, o = {}) {
    P(g, sph(r, 10, 8), o.white ?? 0xfffdf4, x, y, z, { s: [.62, 1, .92], ol: o.ol ?? .009 });
    if (o.pupil !== false) P(g, sph(r * (o.pr ?? .46), 8, 6), o.pupil ?? 0x15110c, x - r * .5, y + (o.dy ?? 0) * r, z + (o.dz ?? 0) * r, { s: [.45, 1, 1], ol: 0 });
    if (o.glint !== false && o.pupil !== false) P(g, sph(r * .14, 6, 4), 0xffffff, x - r * .64, y + r * .2 + (o.dy ?? 0) * r, z + r * .14 + (o.dz ?? 0) * r, { ol: 0 });
    if (o.lid != null) { const a = (o.lid - .5) * Math.PI * .95;
      P(g, lidGeo(), o.lidC, x + r * .02, y, z, { s: [r * .7, r * 1.12, r * 1.02], r: [o.tilt ?? 0, 0, a], ol: o.lidOl ?? .008 }); }
  }
  // brew / kreska między dwoma punktami
  const brow = (g, a, b, r, col, ol = .006) => L(g, a, b, r, r * .8, col, { ol });
  // usta: łuk z kilku kapsułek (pts: punkty [x,y,z]), r grubość
  const line = (g, pts, r, col, ol = 0) => { for (let i = 1; i < pts.length; i++) L(g, pts[i - 1], pts[i], r, r, col, { ol }); };

  // ---- ludzik ----
  // o: key, skin, th/sh (udo/łydka), legR, pants, shoe, sole, boot (kolor cholewy), bootTop, torso{…}, top, ua/fa (ramię/przedramię), armR,
  //    sleeve, cuff, hand, handL/handR ('fist'|'open'), handS, head{r, y, sx, sy, sz, skull(v)}, neck{r, h, col}, noLegs
  function body(o) {
    const K = o.key, skin = o.skin, th = o.th ?? .2, sh = o.sh ?? .19, foot = .045, hipY = th + sh + foot;
    const T = Object.assign({ sw: .12, hw: .11, d: .085, h: .28 }, o.torso || {});
    const root = G(null, 0, 0, 0, 'root'), hip = G(root, 0, hipY, 0, 'hip'), torso = G(hip, 0, 0, 0, 'torso');
    const R = { root, hip, torso, T, hipY, th, sh };
    P(torso, torsoGeo(K + 'T', T), o.top, 0, -.035, 0, { ol: o.torsoOl ?? .02 });
    // miednica (spodnie) — w biodrach, nie pochyla się z tułowiem
    P(hip, sph(1, 14, 8), o.pants, 0, -.01, 0, { s: [T.d * .95 + (T.bum || 0) * .3, .065, T.hw * .98], ol: .016 });
    // szyja i głowa
    const nk = o.neck || {}, hr = o.head?.r ?? .135;
    if (nk.h !== 0) P(torso, cyl(nk.r ?? .04, (nk.r ?? .04) * .92, nk.h ?? .08, 10), nk.col ?? skin, -.01, T.h - .045 + (nk.h ?? .08) / 2, 0, { ol: .012 });
    const head = R.head = G(torso, o.head?.x ?? -.01, T.h + (o.head?.y ?? .01), 0, 'head'); R.hr = hr;
    const hs = o.head || {}, sk = hs.skull ? morph(K + 'Sk', sph(1, 18, 14), hs.skull) : sph(1, 18, 14);
    P(head, sk, hs.col ?? skin, 0, hr * .95, 0, { s: [hr * (hs.sx ?? 1), hr * (hs.sy ?? 1.04), hr * (hs.sz ?? .94)], ol: .02 });
    if (hs.ears !== false) for (const s of [1, -1]) { P(head, sph(hr * .27, 10, 8), hs.earC ?? skin, hr * .1, hr * .86, s * hr * .9 * (hs.sz ?? .94), { s: [.65, 1, .45], ol: .011 });
      P(head, sph(hr * .13, 8, 6), hs.earIn ?? 0xb06a50, hr * .06, hr * .86, s * hr * .97 * (hs.sz ?? .94), { s: [.6, 1, .3], ol: 0 }); }
    // ręce: L bliżej widza (+z)
    const ua = o.ua ?? .13, fa = o.fa ?? .12, ar = o.armR ?? .036;
    const arm = (sd, z) => {
      const a = R['a' + sd] = G(torso, o.shX ?? .0, T.h - (o.shY ?? .045), z, 'arm' + sd);
      P(a, sph(ar * 1.18, 10, 6), o.shoulder ?? o.sleeve ?? o.top, 0, 0, 0, { ol: .014 });
      P(a, cap(ar, ar * .9, ua * .92, 10), o.sleeve ?? o.top, 0, -ua, 0, { ol: .014 });
      const e = R['e' + sd] = G(a, 0, -ua, 0, 'elb' + sd);
      P(e, cap(ar * .86, ar * .78, fa * .9, 10), o.sleeve2 ?? o.sleeve ?? o.top, 0, -fa, 0, { ol: .014 });
      if (o.cuff) P(e, cyl(ar * .85, ar * .85, .02, 10), o.cuff, 0, -fa + .005, 0, { ol: .008 });
      const h = R['h' + sd] = G(e, 0, -fa - .006, 0, 'hand' + sd);
      hand(h, o.hand ?? skin, (sd === 'L' ? o.handL : o.handR) ?? 'fist', o.handS ?? 1);
      return a;
    };
    arm('L', T.sw + ar * .55); arm('R', -T.sw - ar * .55);
    // nogi
    const lr = o.legR ?? .045;
    const leg = (sd, z) => {
      const l = R['l' + sd] = G(hip, 0, 0, z, 'leg' + sd);
      P(l, cap(lr, lr * .86, th * .9, 10), o.pants, 0, -th, 0, { ol: .015 });
      const k = R['k' + sd] = G(l, 0, -th, 0, 'knee' + sd);
      P(k, cap(lr * .8, lr * .72, sh * .9, 10), o.boot ?? o.pants, 0, -sh + .01, 0, { ol: .015 });
      if (o.boot && o.bootTop !== false) P(k, cyl(lr * .92, lr * .98, .035, 10), o.bootTopC ?? o.boot, 0, -.01, 0, { ol: .01 });
      if (o.cuffLeg) P(k, cyl(lr * .9, lr * .92, .03, 10), o.cuffLeg, 0, -sh + .025, 0, { ol: .01 });
      shoe(k, -sh - .015, o.shoe, { sole: o.sole, s: o.shoeS, lace: o.lace });
    };
    leg('L', T.hw * .5); leg('R', -T.hw * .5);
    return R;
  }
  // kurtka / marynarka rozpięta: skorupa tułowia z wyciętym przodem (w = pół szerokości rozcięcia, k0 dół)
  const jacket = (key, T, o = {}) => torsoGeo(key, T, o.sc ?? 1.07, (x, y, z) => {
    const k = (y + 1) / 2; return (x < -(o.xc ?? .25) && Math.abs(z) < (o.w ?? .35) * (o.v ? sm(.2, 1, k) * 1.3 + .05 : 1) && k > (o.k0 ?? -1)) || k < (o.kb ?? -1); });
  // płaszcz / poła: stożek na biodrach
  const skirt = (g, y, r0, r1, h, col, o = {}) => P(g, morph('hbSk' + [r0, r1, h, o.d ?? 1, o.cut ?? 0], new THREE.CylinderGeometry(r1, r0, h, 18, 2, false), v => {
    v.x *= o.d ?? 1; if (o.cut && v.x < 0 && Math.abs(v.z) < o.cut && v.y < 0) v.y += (h * .3) * (1 - Math.abs(v.z) / o.cut); }), col, 0, y - h / 2, 0, { ol: o.ol ?? .016 });
  return { torsoF, torsoGeo, on, hand, shoe, eye, brow, line, body, jacket, skirt, sm, gs };
})();

/* sprawdzanie stanu: przegub wg nazwy może nie istnieć (np. ikona bez st) */
const hbT = (P, n, v) => { if (P[n]) P[n].visible = v; };

/* ---------- Urzędnik z gminy: gruszka (wąskie barki, szerokie biodra), łysina z zaczeskiem, okulary, podwójny podbródek,
   brązowy garnitur z czerwonym krawatem, długopisy w kieszonce; pieczątka w bliższej ręce, teczka w dalszej. Człapie powoli. */
MODEL3D.urzednik = { fitH: 1.0, build() {
  const { G, P, L, sph, box, rbox, cyl, cap, cone, tor, morph, ext } = X3;
  const SK = 0xedc29e, SU = 0x6a5640, SUD = 0x58472f, PN = 0x4e4030, SH = 0xece8de;
  const T = { sw: .092, hw: .128, d: .088, h: .27, belly: .035, bellyY: .28, slope: .045 };
  const B = HB.body({ key: 'urz', skin: SK, th: .19, sh: .18, legR: .047, pants: PN, shoe: 0x18161a, torso: T, top: SU, ua: .12, fa: .115, armR: .033,
    cuff: SH, handL: 'fist', handR: 'fist', head: { r: .14, y: .0, sy: 1.1, sz: .92, skull: v => {
      if (v.y > .2) { v.y = .2 + (v.y - .2) * 1.12; }                                     // wysokie czoło, jajowata łysina
      if (v.y < -.25) { const k = Math.min(1, (-.25 - v.y) / .75); v.z *= 1 + .18 * k; v.x *= 1 + .06 * k; }   // obwisłe policzki
      if (v.x < -.6 && v.y < -.5) v.x += .1;                                              // cofnięty podbródek
    } } });
  const { torso, head, hip } = B, r = B.hr;
  // marynarka: poły do bioder, klapy, koszula, krawat w paski, kieszonka z długopisami, gwiazdka na klapie
  HB.skirt(torso, .005, T.hw * 1.02, T.hw * 1.08, .07, SU, { d: .78, cut: .03 });
  P(torso, ext([[0, .11], [-.05, .11], [0, -.04], [.05, .11]], .01, .003), SH, -T.d - .033, .155, 0, { r: [0, Math.PI / 2, 0], ol: .006 });
  P(torso, ext([[-.012, 0], [.012, 0], [.016, -.1], [0, -.125], [-.016, -.1]], .012, .003), 0xa4241c, -T.d - .036, .25, 0, { r: [0, Math.PI / 2, .1], ol: .006 });
  for (let i = 0; i < 3; i++) P(torso, box(.006, .006, .03), 0xd84a3a, -T.d - .046, .21 - i * .035, 0, { r: [.7, 0, 0], ol: 0 });
  for (const s of [1, -1]) P(torso, ext([[0, 0], [.035, -.02], [.02, -.13], [0, -.15]], .012, .004), SUD, -T.d - .022, .265, s * .04, { r: [0, Math.PI / 2 + s * .5, s * .1], ol: .008 });
  for (const y of [.09, .05]) P(torso, sph(.009, 8, 6), 0x2a1a10, -T.d - .045, y, -.002, { ol: 0 });
  P(torso, box(.012, .03, .045), SUD, -T.d + .01, .2, .075, { r: [0, -.7, 0], ol: .006 });                  // kieszonka
  L(torso, [-T.d + .002, .2, .072], [-T.d + .006, .245, .07], .005, .005, 0x2a4fa0, { ol: .004 });
  L(torso, [-T.d + .01, .2, .084], [-T.d + .014, .235, .084], .005, .005, 0xc42a20, { ol: .004 });
  const star = []; for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? .006 : .015; star.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  P(torso, ext(star, .006, .001), 0xd4281e, -T.d - .02, .215, -.06, { r: [0, Math.PI / 2 - .6, 0], ol: .005 });
  // --- głowa: podwójny podbródek, siwe boki, zaczeska, okulary, wąsik, podkówka ust, kropla potu
  P(head, sph(r * .55, 12, 10), SK, -r * .42, r * .12, 0, { s: [1.05, .62, 1.25], ol: .012 });
  P(head, sph(r * .45, 12, 10), 0xe2b090, -r * .3, r * .0, 0, { s: [1, .5, 1.15], ol: .01 });
  for (const s of [1, -1]) P(head, sph(r * .5, 12, 8), 0x9a948a, r * .45, r * .95, s * r * .6, { s: [.8, .62, .5], ol: .012 });
  P(head, sph(r * .55, 12, 8), 0x9a948a, r * .75, r * .9, 0, { s: [.5, .6, 1.2], ol: .012 });
  for (let i = 0; i < 4; i++) { const x = r * (.42 - i * .2), R0 = r * Math.sqrt(1.02 - (x / r) ** 2);   // zaczeska: pasma z boku przez łysinę
    P(head, tor(R0, r * .028, 4, 18, Math.PI * .92), 0x5a5048, x, r * .95, 0, { r: [0, Math.PI / 2, .08], s: [1, 1.2, 1.02], ol: 0 }); }
  const ey = r * 1.0, ez = [r * .4, -r * .3];
  HB.eye(head, -r * .9, ey, ez[0], r * .25, { lid: .5, lidC: SK, dy: -.05 }); HB.eye(head, -r * .92, ey, ez[1], r * .22, { lid: .5, lidC: SK, dy: -.05 });
  for (const z of ez) P(head, tor(r * .27, r * .035, 6, 18), 0x1a1410, -r * 1.04, ey, z, { r: [0, Math.PI / 2, 0], ol: 0 });
  L(head, [-r * 1.07, ey + r * .02, ez[1] + r * .26], [-r * 1.07, ey + r * .02, ez[0] - r * .26], r * .03, r * .03, 0x1a1410, { ol: 0 });
  for (const z of ez) L(head, [-r * 1.02, ey + r * .05, z + Math.sign(z) * r * .26], [r * .1, ey + r * .1, Math.sign(z) * r * .93], r * .025, r * .025, 0x1a1410, { ol: 0 });
  P(head, box(.004, r * .1, r * .05), 0xffffff, -r * 1.1, ey + r * .12, ez[0] - r * .08, { r: [.5, 0, 0], ol: 0 });             // błysk szkła
  HB.brow(head, [-r * .92, ey + r * .3, ez[0] + r * .2], [-r * .95, ey + r * .26, ez[0] - r * .25], r * .045, 0x7a7068);
  HB.brow(head, [-r * .9, ey + r * .26, ez[1] + r * .2], [-r * .86, ey + r * .3, ez[1] - r * .2], r * .04, 0x7a7068);
  P(head, sph(r * .2, 10, 8), 0xe2a888, -r * 1.03, r * .72, r * .06, { s: [1.1, .95, .9], ol: .01 });
  P(head, sph(r * .2, 10, 6), 0x6a6058, -r * .98, r * .5, r * .05, { s: [.45, .35, 1.3], ol: .008 });
  HB.line(head, [[-r * .86, r * .28, r * .28], [-r * .97, r * .35, r * .12], [-r * .98, r * .36, -r * .04], [-r * .9, r * .29, -r * .2]], r * .035, 0x7a3a2a);
  P(head, sph(r * .08, 8, 6), X3.glow(0xaad4ff), r * .05, r * 1.55, r * .78, { s: [.7, 1.3, .7], ol: .005 });
  // --- pieczątka (L) i teczka (R)
  const st = G(B.hL, 0, -.03, 0, 'stamp');
  P(st, sph(.022, 10, 8), 0x7a4a24, 0, .035, 0, { ol: .008 });
  P(st, cyl(.009, .009, .06, 8), 0x8a5a30, 0, .005, 0, { ol: .006 });
  P(st, rbox(.075, .022, .05, .006), 0x1a1a1a, 0, -.035, 0, { ol: .01 }); P(st, box(.08, .012, .055), 0xc42a20, 0, -.052, 0, { ol: .008 });
  const tc = B.hR;
  P(tc, rbox(.16, .115, .04, .012), 0x6a3a1c, -.01, -.11, 0, { ol: .012 });
  P(tc, box(.164, .03, .043), 0x5a2e14, -.01, -.068, 0, { ol: 0 });
  P(tc, box(.02, .014, .046), 0xd4af37, -.01, -.075, 0, { ol: .005 });
  L(tc, [.025, -.05, 0], [-.045, -.05, 0], .006, .006, 0x3a1e0c, { ol: .004 });
  return B.root;
}, pose(P, st, t) {
  X3.walk(P, st, t, { amp: .28, lean: .02, bob: .7, eatArms: false });
  if (st.eat) { const k = Math.sin(t * 9);   // stempluje: zamach i walnięcie pieczątką
    P.armL.rotation.z = -1.5 - .7 * k; P.elbL.rotation.z = -.5 + .4 * k; P.handL.rotation.z = 1.3 + .5 * k;
    P.armR.rotation.z = .15; P.elbR.rotation.z = -.15; P.torso.rotation.z = -.2 - .1 * k; P.head.rotation.z = -.1 * k;
  } else {
    const s = st.walk ? Math.sin(t * 16 * (st.sp || .16)) : 0;
    P.armL.rotation.z = -.45 + .05 * s; P.elbL.rotation.z = -1.25; P.handL.rotation.z = 1.65;   // pieczątka wyciągnięta przed siebie
    P.armR.rotation.z = .1 - .12 * s; P.elbR.rotation.z = -.1; P.handR.rotation.z = 0;
    P.head.rotation.z = .08 + .03 * Math.sin(t * 1.3); P.head.rotation.x = .05 * Math.sin(t * .8);
  }
  P.head.rotation.y = .4;   // twarz lekko do widza
} };

/* ---------- Zazdrosny sąsiad: przysadzisty, brzuch spod podkoszulka, kamizelka w jodełkę, dres z lampasami, kaszkiet w kratkę,
   czerwony nos-kartofel, sumiaste wąsy, zarost; flaszka „XXX” w garści (co chwilę łyk). Kaczkowaty chód, odchylony do tyłu. */
MODEL3D.sasiad = { fitH: 1.0, build() {
  const { G, P, L, sph, box, rbox, cyl, cap, cone, tor, morph, ext } = X3;
  const SK = 0xeaa984, TT = 0xefece2, DR = 0x2f4f9a, VE = 0x6a5a3a;
  const T = { sw: .13, hw: .13, d: .1, h: .26, belly: .075, bellyY: .26, slope: .05 };
  const B = HB.body({ key: 'sas', skin: SK, th: .19, sh: .18, legR: .05, pants: DR, shoe: 0xeeeeee, sole: 0xb8b8b8, lace: 0xb8b8c8, torso: T, top: TT,
    sleeve: SK, shoulder: SK, ua: .12, fa: .115, armR: .038, handS: 1.15, neck: { r: .05, h: .06 },
    head: { r: .145, y: -.005, sy: 1.0, sz: .98, skull: v => {
      if (v.y < 0) { v.z *= 1 + .14 * Math.min(1, -v.y); v.x *= 1 + .05 * Math.min(1, -v.y); }   // szeroka szczęka
      if (v.y > .55) v.y = .55 + (v.y - .55) * .75;                                           // niskie czoło
    } } });
  const { torso, head, hip } = B, r = B.hr;
  // brzuch spod podkoszulka (goła skóra), gumka od dresu, plamy, owłosiony dekolt
  const tf = HB.torsoF(T);
  P(torso, sph(1, 16, 12), SK, -T.d * .45, .055, 0, { s: [T.d * .95 + .02, .075, T.hw * .9], ol: .016 });
  P(torso, sph(.007, 6, 4), 0x9a5a40, -T.d - .082, .06, .01, { ol: 0 });
  P(torso, cyl(T.hw * 1.02, T.hw * 1.0, .035, 16), DR, 0, -.012, 0, { s: [.86, 1, 1], ol: .012 });
  for (const [a, k, rr] of [[.3, .6, .02], [-.4, .75, .014], [.1, .45, .016]]) { const p = HB.on(T, a, k, .002); P(torso, sph(rr, 8, 6), 0xcfc080, p[0], p[1] - .035, p[2], { s: [.4, .8, 1], ol: 0 }); }
  for (let i = 0; i < 6; i++) { const p = HB.on(T, -.3 + i * .12, .93, .004); L(torso, [p[0], p[1] - .035, p[2]], [p[0] - .006, p[1] - .012, p[2] + .004], .003, .002, 0x4a2a18, { ol: 0 }); }
  // kamizelka w jodełkę, rozpięta
  P(torso, HB.jacket('sasVest', T, { sc: 1.06, xc: .05, w: .62, kb: .3 }), VE, 0, -.035, 0, { ol: .016 });
  for (const s of [1, -1]) for (let i = 0; i < 6; i++) { const p = HB.on(T, s * 1.05, .42 + i * .09, .012); P(torso, box(.004, .004, .03), 0x57482d, p[0], p[1] - .035, p[2], { r: [s * .5, 0, 0], ol: 0 }); }
  for (const k of [.5, .65, .8]) { const p = HB.on(T, .95, k, .014); P(torso, sph(.007, 6, 4), 0x2a2018, p[0], p[1] - .035, p[2], { ol: 0 }); }
  // lampasy na dresie
  for (const sd of ['L', 'R']) { const z = (sd === 'L' ? 1 : -1) * .047;
    L(B['l' + sd], [0, -.01, z], [0, -.17, z * .92], .009, .008, 0xf4f4f4, { ol: 0 }); L(B['k' + sd], [0, -.005, z * .8], [0, -.15, z * .75], .008, .007, 0xf4f4f4, { ol: 0 }); }
  // --- twarz: zarost, nos-kartofel, sumiaste wąsy, uśmieszek, przymrużone oczy
  P(head, sph(r * .7, 14, 10), 0xd09878, -r * .3, r * .3, 0, { s: [.95, .6, 1.25], ol: 0 });
  const ey = r * 1.02;
  HB.eye(head, -r * .9, ey, r * .38, r * .25, { lid: .42, lidC: SK, dz: -.1 }); HB.eye(head, -r * .92, ey, -r * .3, r * .22, { lid: .46, lidC: SK, dz: -.1 });
  HB.brow(head, [-r * .93, ey + r * .3, r * .6], [-r * .98, ey + r * .24, r * .16], r * .07, 0x3a2618);
  HB.brow(head, [-r * .95, ey + r * .27, -r * .1], [-r * .86, ey + r * .33, -r * .48], r * .065, 0x3a2618);
  P(head, sph(r * .3, 12, 10), 0xd9665a, -r * 1.08, r * .7, r * .06, { s: [1.05, .95, 1.05], ol: .012 });
  P(head, sph(r * .07, 6, 4), 0xffffff, -r * 1.3, r * .82, r * .14, { ol: 0 });
  for (const s of [1, -1]) P(head, sph(r * .26, 10, 8), 0x4a3020, -r * .98, r * .46, s * r * .22 + r * .05, { s: [.55, .45, 1.1], r: [s * .35, 0, 0], ol: .01 });
  HB.line(head, [[-r * .92, r * .25, r * .3], [-r * .98, r * .26, r * .1], [-r * .97, r * .3, -r * .12]], r * .035, 0x5a2018);
  P(head, sph(r * .1, 8, 6), 0xc98060, -r * .1, r * .45, r * .92, { s: [.5, 1, .3], ol: 0 });                                  // rumieniec
  // kaszkiet w kratkę: denko szersze, daszek nad nosem
  const cx = X3.tex(64, 64, (g, W, H) => { g.fillStyle = '#7a6a58'; g.fillRect(0, 0, W, H); g.strokeStyle = '#5a4c3c'; g.lineWidth = 3;
    for (let i = 0; i < W; i += 10) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, H); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(W, i); g.stroke(); }
    g.strokeStyle = '#a43a2a'; g.lineWidth = 1; for (let i = 5; i < W; i += 20) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, H); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(W, i); g.stroke(); } });
  cx.map.wrapS = cx.map.wrapT = THREE.RepeatWrapping; cx.map.repeat.set(3, 2);
  const capG = morph('sasCap', sph(1, 18, 12), v => { if (v.y < 0) v.y *= .25; if (v.x < 0) v.x *= 1 + .25 * Math.max(0, v.y); });
  P(head, capG, cx, r * .02, r * 1.66, 0, { s: [r * 1.12, r * .5, r * 1.02], r: [0, 0, .12], ol: .016 });
  P(head, morph('sasBrim', sph(1, 14, 8), v => { v.y *= .14; if (v.x > 0) v.x *= .2; }), 0x4e4236, -r * .8, r * 1.6, 0, { s: [r * .55, r, r * .78], r: [0, 0, .2], ol: .012 });
  P(head, sph(r * .08, 6, 4), 0x5e5040, r * .1, r * 1.93, 0, { ol: .006 });
  // flaszka „XXX” w bliższej ręce
  const bt = G(B.hL, -.005, -.035, 0, 'bottle');
  P(bt, cyl(.034, .034, .07, 12), 0xf3d36b, 0, -.03, 0, { ol: .01 });
  P(bt, cyl(.034, .03, .035, 12), 0xd8ece4, 0, .022, 0, { ol: .01 });
  P(bt, cyl(.013, .013, .045, 8), 0xd8ece4, 0, .06, 0, { ol: .008 }); P(bt, cyl(.015, .015, .016, 8), 0xa0703a, 0, .088, 0, { ol: .006 });
  const lab = X3.label('XXX', .5, .3, '#efe6c8', '#b8241c');
  P(bt, X3.plane(.045, .03), lab, -.002, -.025, .0345, { ol: 0 });
  P(bt, X3.plane(.045, .03), lab, -.002, -.025, -.0345, { r: [0, Math.PI, 0], ol: 0 });
  return B.root;
}, pose(P, st, t) {
  const sp = st.sp || .26, ph = t * 16 * sp;
  X3.walk(P, st, t, { amp: .34, lean: -.05, bob: 1.2, eatArms: false });
  P.hip.rotation.x = st.walk ? .07 * Math.sin(ph) : 0; P.torso.rotation.x = st.walk ? -.05 * Math.sin(ph) : 0;
  if (st.eat) { const k = Math.sin(t * 9);   // wali flaszką
    P.armL.rotation.z = -1.7 - .9 * k; P.elbL.rotation.z = -.6 + .3 * k; P.handL.rotation.z = .4;
    P.armR.rotation.z = -.6; P.elbR.rotation.z = -.9; P.torso.rotation.z = -.15 - .12 * k; P.head.rotation.z = .1;
  } else {
    const c = (t % 4.2) / 4.2, sw = c > .72 && c < .95 ? Math.sin((c - .72) / .23 * Math.PI) : 0;   // łyk z flaszki
    P.armL.rotation.z = -.25 - 1.1 * sw; P.elbL.rotation.z = -1.1 - 1.0 * sw; P.handL.rotation.z = 1.1 + .6 * sw;
    P.head.rotation.z = -.35 * sw + .03 * Math.sin(t * 1.5);
    P.armR.rotation.z = st.walk ? -.25 * Math.sin(ph) : .1; P.elbR.rotation.z = -.4;
  }
  P.head.rotation.y = .4;   // twarz lekko do widza
} };

/* ---------- Milicjant: krępy, mundur szaroniebieski, czapka MO z orzełkiem, wąsy jak szczotka, pas przez ramię, kabura, gwizdek;
   biała pałka w garści. Chodzi sprężyście i macha pałką; przy „Dowód!” wyciąga dłoń. */
MODEL3D.milicjant = { fitH: 1.0, build() {
  const { G, P, L, sph, box, rbox, cyl, cap, cone, tor, morph, ext } = X3;
  const SK = 0xe2b08a, UN = 0x5a6a80, UND = 0x4a586b, BR = 0x3a2414, BK = 0x161616;
  const T = { sw: .13, hw: .115, d: .095, h: .29, chest: .02, belly: .025, slope: .03 };
  const B = HB.body({ key: 'mil', skin: SK, th: .2, sh: .19, legR: .048, pants: UND, boot: BK, shoe: BK, torso: T, top: UN, ua: .13, fa: .12, armR: .038,
    handL: 'fist', handR: 'open', handS: 1.1, neck: { r: .045, h: .06, col: UN },
    head: { r: .135, y: .0, sz: .96, skull: v => {
      if (v.y < -.1) { const k = Math.min(1, (-.1 - v.y) / .9); v.z *= 1 + .16 * k; v.y = -.1 - (-.1 - v.y) * (1 - .12 * k); }   // kwadratowa szczęka
      if (v.x < -.3 && v.y < -.55) v.x -= .06;                                                                                  // broda do przodu
    } } });
  const { torso, head, hip } = B, r = B.hr;
  // mundur: listwa z guzikami, kieszenie z klapkami, pas główny, pas przez ramię, kabura, gwizdek na łańcuszku, naramienniki
  for (const k of [.3, .5, .7, .88]) { const p = HB.on(T, 0, k, .004); P(torso, sph(.008, 6, 4), 0xd4b04a, p[0], p[1] - .035, p[2], { ol: .004 }); }
  for (const a of [.55, -.55]) { const p = HB.on(T, a, .68, .003); P(torso, box(.012, .05, .06), 0x52627a, p[0], p[1] - .035, p[2], { r: [0, -a, 0], ol: .007 });
    const q = HB.on(T, a, .75, .008); P(torso, box(.012, .02, .065), 0x4a586e, q[0], q[1] - .035, q[2], { r: [0, -a, 0], ol: .007 }); }
  P(torso, cyl(T.hw * 1.04, T.hw * 1.04, .032, 18), BR, 0, .02, 0, { s: [(T.d + .03) / T.hw, 1, 1], ol: .01 });
  P(torso, rbox(.012, .035, .04, .004), 0xc9c9c9, -T.d - .03, .02, 0, { ol: .006 });
  { const a = HB.on(T, -1.1, .98, .006), b = HB.on(T, .9, .1, .008), c = HB.on(T, .1, .5, .016); L(torso, [a[0], a[1] - .035, a[2]], [c[0], c[1] - .035, c[2]], .009, .009, BR, { ol: .005 }); L(torso, [c[0], c[1] - .035, c[2]], [b[0], b[1] - .035, b[2]], .009, .009, BR, { ol: .005 }); }
  P(hip, rbox(.05, .07, .025, .01), BR, .02, .0, T.hw + .02, { r: [0, 0, .2], ol: .01 });
  L(torso, [-T.d - .01, .22, .06], [-T.d - .025, .14, .02], .003, .003, 0xd4b04a, { ol: 0 }); P(torso, cyl(.008, .008, .03, 6, 'z'), 0xc9c9c9, -T.d - .028, .13, .02, { ol: .005 });
  for (const s of [1, -1]) P(torso, rbox(.07, .012, .035, .004), 0x4a586b, .0, T.h - .045, s * (T.sw - .015), { r: [s * .25, 0, 0], ol: .007 });
  for (const s of [1, -1]) P(torso, box(.025, .02, .012), 0xb0241c, -.03, T.h - .03, s * .035, { r: [0, s * .5, 0], ol: .005 });
  // --- twarz: groźne oczy spod daszka, krzaczaste brwi w dół, kartoflany nos, wąsy-szczotka, zaciśnięte usta
  const ey = r * .98;
  HB.eye(head, -r * .9, ey, r * .38, r * .22, { lid: .48, tilt: -.35, lidC: SK }); HB.eye(head, -r * .92, ey, -r * .3, r * .22, { lid: .48, tilt: .35, lidC: SK });
  HB.brow(head, [-r * .9, ey + r * .2, r * .2], [-r * .95, ey + r * .32, r * .62], r * .07, 0x2a1a10);
  HB.brow(head, [-r * .92, ey + r * .2, -r * .08], [-r * .85, ey + r * .3, -r * .48], r * .065, 0x2a1a10);
  P(head, sph(r * .22, 10, 8), 0xd89a78, -r * 1.05, r * .72, r * .05, { s: [1.15, .9, .95], ol: .01 });
  P(head, morph('milMust', sph(1, 12, 8), v => { v.y *= .4; if (v.y < 0) v.y *= .5; v.x *= .5; }), 0x2a1a10, -r * .98, r * .5, r * .05, { s: [r * .6, r * .5, r * .62], ol: .01 });
  HB.line(head, [[-r * .86, r * .28, r * .28], [-r * .95, r * .33, r * .05], [-r * .9, r * .28, -r * .2]], r * .035, 0x5a1a14);
  P(head, sph(r * .5, 12, 8), 0x4a3020, r * .5, r * .78, 0, { s: [.8, .55, 1.6], ol: 0 });                                     // krótko przystrzyżone z tyłu
  // czapka MO: denko, ciemny otok, czarny daszek, orzełek
  const cap0 = G(head, r * .02, r * 1.52, 0);
  cap0.rotation.z = -.08;
  P(cap0, cyl(r * .98, r * 1.0, r * .32, 18), 0x2a3240, 0, 0, 0, { ol: .014 });
  P(cap0, morph('milCrown', sph(1, 18, 10), v => { if (v.y < 0) v.y *= .15; v.y *= .6; if (v.x < 0) v.y += .25 * -v.x * v.y; }), UN, -r * .06, r * .14, 0, { s: [r * 1.32, r * .7, r * 1.18], ol: .016 });
  P(cap0, morph('milVis', sph(1, 14, 8), v => { v.y *= .12; if (v.x > 0) v.x *= .1; }), 0x111111, -r * .9, -r * .14, 0, { s: [r * .55, r, r * .85], r: [0, 0, .3], ol: .012 });
  P(cap0, ext([[0, .04], [.03, .015], [.018, -.03], [-.018, -.03], [-.03, .015]], .008, .002), 0xe8e4da, -r * 1.0, r * .05, 0, { r: [0, Math.PI / 2, 0], s: [r * 4.2, r * 4.2, 1], ol: .005 });
  P(cap0, sph(r * .045, 6, 4), 0xc9a24a, -r * 1.04, r * .05, 0, { ol: 0 });
  // pałka (L)
  const bt = G(B.hL, -.002, -.032, 0, 'baton');
  L(bt, [.015, .04, 0], [-.02, -.25, 0], .014, .013, 0xecebe4, { ol: .009 });
  L(bt, [.02, .055, 0], [.006, -.03, 0], .017, .017, 0x222222, { ol: .008 });
  P(bt, cyl(.02, .02, .01, 8), 0x222222, .022, .062, 0, { r: [0, 0, .12], ol: .006 });
  return B.root;
}, pose(P, st, t) {
  const sp = st.sp || .3, ph = t * 16 * sp;
  X3.walk(P, st, t, { amp: .5, lean: .08, bob: 1.5, eatArms: false });
  if (st.eat) { const k = Math.sin(t * 9);   // okłada pałką z góry
    P.armL.rotation.z = -2.0 - .9 * k; P.elbL.rotation.z = -.5 - .4 * k; P.handL.rotation.z = -.2 + .5 * k;
    P.armR.rotation.z = -.7; P.elbR.rotation.z = -.9; P.torso.rotation.z = -.22 - .1 * k; P.head.rotation.z = -.05;
  } else if (st.talk) {   // „Dowód osobisty!” — wyciągnięta dłoń
    P.armR.rotation.z = -1.45 + .05 * Math.sin(t * 3); P.elbR.rotation.z = -.1; P.handR.rotation.z = -.9;
    P.armL.rotation.z = -.35; P.elbL.rotation.z = -.5; P.handL.rotation.z = .3;
  } else {   // macha pałką w rytm kroku
    const s = st.walk ? Math.sin(ph) : 0;
    P.armL.rotation.z = -.3 + .35 * s; P.elbL.rotation.z = -.55 - .25 * Math.max(0, s); P.handL.rotation.z = .5 + .4 * s;
    P.armR.rotation.z = -.4 * s; P.elbR.rotation.z = -.35; P.handR.rotation.z = -.2;
    P.head.rotation.z = .04 * Math.sin(t * 2);
  }
  P.head.rotation.y = .4;   // twarz lekko do widza
} };

/* ---------- Aktywista z transparentem: szerokie barki, oliwkowy mundur, galife i oficerki, czerwona chusta, maciejówka z gwiazdą,
   kwadratowa szczęka i wrzask; czerwony transparent „PLAN 5-LETNI” z sierpem i młotem na drzewcu (przegub 'shield', widoczny gdy st.shield>0).
   Bez transparentu wygraża pięścią. */
MODEL3D.komunista = { fitH: 1.0, build() {
  const { G, P, L, sph, box, rbox, cyl, cap, cone, tor, morph, ext } = X3;
  const SK = 0xe8b892, OL1 = 0x6e7444, OLD = 0x5a6036, PN = 0x3e3d32, BR = 0x4a3420, BK = 0x1c1a18;
  const T = { sw: .14, hw: .1, d: .09, h: .29, chest: .03, slope: .03 };
  const B = HB.body({ key: 'kom', skin: SK, th: .2, sh: .19, legR: .054, pants: PN, boot: BK, shoe: BK, torso: T, top: OL1, ua: .13, fa: .12, armR: .039,
    handL: 'fist', handR: 'fist', handS: 1.1, neck: { r: .046, h: .06 },
    head: { r: .135, y: .0, sz: .95, skull: v => {
      if (v.y < -.15) { const k = Math.min(1, (-.15 - v.y) / .85); v.z *= 1 + .2 * k; v.y = -.15 - (-.15 - v.y) * (1 - .15 * k); }
      if (v.x < -.4 && v.y < -.5) v.x -= .08;
    } } });
  const { torso, head, hip } = B, r = B.hr;
  // galife: bufiaste uda
  for (const sd of ['L', 'R']) P(B['l' + sd], sph(.062, 12, 8), PN, .005, -.1, 0, { s: [1, 1.3, .9], ol: .014 });
  // mundur: listwa z guzikami, kieszenie, pas z klamrą, pas przez ramię, pagony, kołnierz ze stójką
  for (const k of [.35, .55, .75, .9]) { const p = HB.on(T, 0, k, .004); P(torso, sph(.008, 6, 4), 0xc9a24a, p[0], p[1] - .035, p[2], { ol: .004 }); }
  for (const a of [.6, -.6]) { const p = HB.on(T, a, .7, .003); P(torso, box(.012, .05, .06), OLD, p[0], p[1] - .035, p[2], { r: [0, -a, 0], ol: .007 }); }
  P(torso, cyl(T.hw * 1.05, T.hw * 1.05, .034, 18), BR, 0, .02, 0, { s: [(T.d + .03) / T.hw, 1, 1], ol: .01 });
  P(torso, rbox(.012, .04, .045, .004), 0xd4af37, -T.d - .03, .02, 0, { ol: .006 });
  { const a = HB.on(T, -1.1, .98, .006), b = HB.on(T, .9, .1, .008), c = HB.on(T, .1, .5, .018); L(torso, [a[0], a[1] - .035, a[2]], [c[0], c[1] - .035, c[2]], .009, .009, BR, { ol: .005 }); L(torso, [c[0], c[1] - .035, c[2]], [b[0], b[1] - .035, b[2]], .009, .009, BR, { ol: .005 }); }
  for (const s of [1, -1]) P(torso, rbox(.07, .012, .035, .004), 0xc42a20, .0, T.h - .045, s * (T.sw - .015), { r: [s * .25, 0, 0], ol: .007 });
  // czerwona chusta z węzłem
  P(torso, tor(.05, .016, 6, 14), 0xd02c20, -.01, T.h - .03, 0, { r: [Math.PI / 2, 0, 0], s: [1.1, 1, 1], ol: .01 });
  P(torso, sph(.02, 8, 6), 0xd02c20, -.065, T.h - .045, .0, { ol: .008 });
  P(torso, ext([[0, 0], [.02, -.005], [.01, -.06], [-.012, -.055]], .01, .003), 0xb8241a, -.07, T.h - .055, .005, { r: [0, Math.PI / 2, .2], ol: .006 });
  // --- twarz: wrzeszczy (żuchwa), brwi ściągnięte, oczy wybałuszone
  const ey = r * 1.0;
  HB.eye(head, -r * .9, ey, r * .38, r * .25, { lid: .3, tilt: -.3, lidC: SK }); HB.eye(head, -r * .92, ey, -r * .3, r * .22, { lid: .3, tilt: .3, lidC: SK });
  HB.brow(head, [-r * 1.0, ey + r * .17, r * .12], [-r * .95, ey + r * .36, r * .6], r * .075, 0x2a1a10);
  HB.brow(head, [-r * 1.0, ey + r * .17, -r * .04], [-r * .88, ey + r * .32, -r * .46], r * .07, 0x2a1a10);
  P(head, sph(r * .22, 10, 8), 0xdca07e, -r * 1.06, r * .72, r * .05, { s: [1.2, .85, .9], ol: .01 });
  P(head, sph(r * .36, 10, 8), 0x2a1a10, -r * .92, r * .52, r * .05, { s: [.4, .25, 1.2], ol: .008 });      // wąsik
  P(head, sph(r * .32, 12, 8), 0x3a0d0d, -r * .84, r * .3, r * .03, { s: [.45, .5, .95], ol: .008 });     // otwarte usta
  for (let i = 0; i < 4; i++) P(head, box(r * .08, r * .07, r * .1), 0xf2ead6, -r * .97, r * .41, -r * .14 + i * r * .1, { ol: 0 });
  const jaw = G(head, -r * .2, r * .3, 0, 'jaw');
  P(jaw, morph('komJaw', sph(1, 14, 10), v => { if (v.y > 0) v.y *= .3; v.z *= 1 + .1 * Math.max(0, -v.y); }), SK, -r * .45, -r * .02, 0, { s: [r * .55, r * .38, r * .82], ol: .014 });
  P(jaw, box(r * .08, r * .06, r * .3), 0xf2ead6, -r * .78, r * .06, 0, { ol: 0 });
  P(jaw, sph(r * .14, 8, 6), 0xb03a34, -r * .62, r * .07, 0, { s: [1.2, .4, 1.4], ol: 0 });
  P(head, sph(r * .5, 12, 8), 0x2a1a10, r * .5, r * .8, 0, { s: [.8, .5, 1.6], ol: 0 });
  // maciejówka: wysokie, ścięte denko, otok, daszek, czerwona gwiazda
  const cp = G(head, r * .02, r * 1.6, 0); cp.rotation.z = -.1;
  P(cp, morph('komCap', new THREE.CylinderGeometry(1, 1, 1, 18, 2), v => { if (v.y > 0 && v.x < 0) v.y += .35 * -v.x; v.x *= 1.05; }), 0x5e6438, 0, r * .1, 0, { s: [r * .98, r * .5, r * .93], ol: .016 });
  P(cp, cyl(r * 1.0, r * 1.0, r * .14, 18), 0x4a5030, 0, -r * .12, 0, { s: [1, 1, .95], ol: .01 });
  P(cp, morph('komVis', sph(1, 14, 8), v => { v.y *= .12; if (v.x > 0) v.x *= .1; }), 0x1a1a14, -r * .88, -r * .18, 0, { s: [r * .5, r, r * .8], r: [0, 0, .3], ol: .012 });
  const star = []; for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? .4 : 1; star.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  P(cp, ext(star, .3, .06), 0xd42a1e, -r * 1.02, r * .1, 0, { r: [0, Math.PI / 2, 0], s: [r * .2, r * .2, r * .2], ol: .006 });
  // --- transparent na drzewcu (w bliższej dłoni): przegub 'shield'
  const sh = G(B.hL, -.002, -.03, 0, 'shield');
  L(sh, [0, -.1, 0], [0, .86, 0], .011, .01, 0x8a5a30, { ol: .008 });
  P(sh, sph(.02, 8, 6), 0xd4af37, 0, .88, 0, { ol: .007 });
  const fl = X3.tex(256, 160, (g, W, H) => { g.fillStyle = '#c8281e'; g.fillRect(0, 0, W, H); g.fillStyle = '#a81e16'; g.fillRect(0, H - 14, W, 14);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 40px Rubik, Arial, sans-serif'; g.fillText('PLAN', W * .38, H * .3); g.fillText('5-LETNI', W * .38, H * .64);
    g.save(); g.translate(W * .84, H * .42); g.strokeStyle = g.fillStyle = '#ffd23a'; g.lineCap = 'round';
    g.save(); g.rotate(-.78); g.fillRect(-5, -26, 10, 52); g.fillRect(-17, -34, 34, 13); g.restore();
    g.lineWidth = 9; g.beginPath(); g.arc(2, -2, 24, -2.2, 1.55); g.stroke(); g.lineWidth = 8; g.beginPath(); g.moveTo(-8, 22); g.lineTo(-22, 36); g.stroke(); g.restore(); });
  const flag = morph('komFlag', new THREE.PlaneGeometry(.38, .24, 8, 2), v => { v.z += .015 * Math.sin((v.x + .19) * 15); });
  P(sh, morph('komFlagB', new THREE.BoxGeometry(.38, .24, .008, 8, 1, 1), v => { v.z += .015 * Math.sin((v.x + .19) * 15); }), 0xa81e16, -.2, .72, 0, { ol: .01 });
  P(sh, flag, fl, -.2, .72, .006, { ol: 0 });
  P(sh, morph('komFlag2', new THREE.PlaneGeometry(.38, .24, 8, 2), v => { v.z -= .015 * Math.sin((-v.x + .19) * 15); }), fl, -.2, .72, -.006, { r: [0, Math.PI, 0], ol: 0 });
  return B.root;
}, pose(P, st, t) {
  const sp = st.sp || .2, ph = t * 16 * sp, shd = st.shield > 0;
  X3.walk(P, st, t, { amp: .46, lean: .08, bob: 1.3, eatArms: false });
  hbT(P, 'shield', shd);
  P.jaw.rotation.z = st.talk || st.eat || !shd ? .32 + .14 * Math.sin(t * (st.talk ? 20 : 9)) : .12 + .04 * Math.sin(t * 3);
  if (shd) {   // niesie transparent nad głową; przy gryzieniu dźga drzewcem
    const k = st.eat ? Math.sin(t * 9) : 0;
    P.armL.rotation.z = -.75 - .35 * k; P.elbL.rotation.z = -1.25 + .45 * k; P.handL.rotation.z = -(P.armL.rotation.z + P.elbL.rotation.z) - .1 - .3 * k;
    P.shield.rotation.y = .25 * Math.sin(t * 4); P.shield.rotation.x = .05 * Math.sin(t * 3);
    if (!st.eat) { P.armR.rotation.z = st.walk ? -.35 * Math.sin(ph) : .05; P.elbR.rotation.z = -.4; }
    else { P.armR.rotation.z = -.9; P.elbR.rotation.z = -.8; }
  } else {   // bez transparentu: wygraża pięścią
    const k = Math.sin(t * (st.eat ? 9 : 5));
    P.armL.rotation.z = st.eat ? -1.6 - .5 * k : -2.6 + .35 * Math.abs(k); P.elbL.rotation.z = st.eat ? -.3 + .3 * k : -.5; P.handL.rotation.z = 0;
    P.armR.rotation.z = st.eat ? -1.2 + .5 * k : (st.walk ? -.35 * Math.sin(ph) : 0); P.elbR.rotation.z = -.6;
  }
  P.head.rotation.z = -.12 + (st.eat ? .1 * Math.sin(t * 9) : 0); P.head.rotation.y = .4;
} };

/* ---------- Wampir: smukły, blady, peleryna czarno-czerwona z wysokim kołnierzem, wdowi szpic, spiczaste uszy, kły,
   czerwone świecące oczy, kamizelka i medalion; szponiaste dłonie. Sunie szybko, peleryna łopocze. */
MODEL3D.wampir = { fitH: 1.0, build() {
  const { G, P, L, sph, box, rbox, cyl, cap, cone, tor, morph, ext } = X3;
  const SK = 0xe4e0f2, SU = 0x1e1e26, PN = 0x18181c, RD = 0x8a0f1c, CP = 0x141418;
  const T = { sw: .115, hw: .088, d: .075, h: .3, chest: .025, slope: .03 };
  const B = HB.body({ key: 'wam', skin: SK, th: .22, sh: .205, legR: .04, pants: PN, shoe: 0x0e0e10, sole: 0x050505, torso: T, top: SU, ua: .14, fa: .13, armR: .032,
    cuff: 0xf0f0f0, handL: 'open', handR: 'open', handS: 1.15, neck: { r: .036, h: .06 },
    head: { r: .128, y: .02, sy: 1.14, sz: .9, skull: v => {
      if (v.y < -.1) { const k = Math.min(1, (-.1 - v.y) / .9); v.z *= 1 - .35 * k; v.x *= 1 - .1 * k; v.x -= .12 * k * k; v.y -= .1 * k * k; }   // spiczasty podbródek
      if (v.x < -.3 && v.y > -.2 && v.y < .15) v.z *= 1.06;
    }, ears: false } });
  const { torso, head, hip } = B, r = B.hr;
  // koszula, czerwona kamizelka, mucha, medalion, klapy fraka
  P(torso, ext([[0, .12], [-.045, .12], [0, -.03], [.045, .12]], .01, .003), 0xf0eee8, -T.d - .035, .17, 0, { r: [0, Math.PI / 2, 0], ol: .006 });
  for (const s of [1, -1]) P(torso, ext([[0, 0], [.03, -.02], [.026, -.16], [0, -.18]], .012, .004), RD, -T.d - .02, .25, s * .038, { r: [0, Math.PI / 2 + s * .45, s * .05], ol: .006 });
  for (const s of [1, -1]) P(torso, box(.01, .03, .03), 0x0e0e10, -T.d - .045, T.h - .055, s * .02, { r: [s * .5, 0, 0], ol: .005 });
  P(torso, sph(.009, 6, 4), 0x0e0e10, -T.d - .05, T.h - .055, 0, { ol: .004 });
  L(torso, [-T.d - .04, T.h - .06, .04], [-T.d - .06, .16, .0], .003, .003, 0xc9a24a, { ol: 0 }); L(torso, [-T.d - .06, .16, .0], [-T.d - .04, T.h - .06, -.04], .003, .003, 0xc9a24a, { ol: 0 });
  P(torso, cyl(.022, .022, .008, 12, 'x'), 0xd4af37, -T.d - .064, .15, 0, { ol: .006 }); P(torso, sph(.011, 8, 6), 0xc41a1a, -T.d - .07, .15, 0, { ol: 0 });
  // peleryna: zewnątrz czarna, wewnątrz czerwona; wysoki kołnierz za głową
  const cape = G(torso, .05, T.h - .03, 0, 'cape');
  const capeF = (w0, w1, h, d) => v => { const k = .5 - v.y; const w = w0 + (w1 - w0) * k; v.z *= w; v.y = -k * h; v.x = v.x * d + .045 - 2.2 * v.z * v.z - .012 * Math.sin(v.z * 40) * k; };
  P(cape, morph('wamCape', new THREE.BoxGeometry(1, 1, 2, 1, 8, 10), capeF(.12, .2, .7, .012)), CP, 0, 0, 0, { ol: .016 });
  P(cape, morph('wamCapeIn', new THREE.BoxGeometry(1, 1, 2, 1, 8, 10), capeF(.11, .19, .68, .008)), RD, -.014, -.005, 0, { ol: 0 });
  const col = G(torso, .015, T.h - .03, 0);
  for (const s of [1, -1]) { P(col, ext([[0, 0], [.03, .2], [.12, .17], [.11, .03]], .012, .004), CP, .0, -.015, s * .02, { r: [0, s * -1.2, 0], ol: .012 });
    P(col, ext([[.01, .01], [.035, .17], [.105, .15], [.1, .04]], .006, .002), RD, -.004, -.012, s * .02, { r: [0, s * -1.2, 0], ol: 0 }); }
  // --- głowa: włosy z wdowim szpicem, spiczaste uszy, cienie pod oczami, czerwone oczy, kły
  P(head, morph('wamHair', sph(1, 22, 16), v => { let hl = .28 - .62 * HB.sm(-.3, .7, v.x); if (v.x < .1) hl -= .5 * Math.max(0, 1 - Math.abs(v.z) * 2.8) * HB.sm(.1, -.6, v.x);
    if (v.y < hl) v.multiplyScalar(.72); }), 0x101014, .004, r * .95, 0, { s: [r * 1.07, r * 1.22, r * .98], ol: .016 });
  for (const z of [r * .3, -r * .1]) P(head, tor(r * .9, r * .02, 4, 12, 1.1), 0x3a3a52, r * .05, r * 1.0, z, { r: [0, 0, 1.0], s: [1, 1.15, 1], ol: 0 });   // połysk brylantyny
  for (const s of [1, -1]) P(head, cone(r * .16, r * .5, 8), SK, r * .2, r * 1.05, s * r * .82, { r: [s * -1.2, 0, -.5], ol: .01 });
  const ey = r * 1.05, glow = X3.glow(0xff2020);
  for (const [z, rr] of [[r * .34, r * .24], [-r * .26, r * .2]]) P(head, sph(rr, 10, 8), 0x9c88b8, -r * .78, ey - r * .1, z, { s: [.5, 1.05, 1.05], ol: 0 });
  HB.eye(head, -r * .87, ey, r * .34, r * .22, { white: 0xfbe8e8, pupil: glow, pr: .42, lid: .55, tilt: -.25, lidC: 0xd0cae6 });
  HB.eye(head, -r * .87, ey, -r * .26, r * .19, { white: 0xfbe8e8, pupil: glow, pr: .42, lid: .55, tilt: .25, lidC: 0xd0cae6 });
  HB.brow(head, [-r * .97, ey + r * .17, r * .1], [-r * .88, ey + r * .36, r * .58], r * .055, 0x0e0e10);
  HB.brow(head, [-r * .97, ey + r * .17, -r * .06], [-r * .86, ey + r * .32, -r * .42], r * .05, 0x0e0e10);
  P(head, morph('wamNose', sph(1, 10, 8), v => { if (v.x < 0 && v.y < .2) v.x *= 1.6; }), SK, -r * .98, r * .78, r * .04, { s: [r * .16, r * .22, r * .13], ol: .01 });
  HB.line(head, [[-r * .82, r * .52, r * .34], [-r * .92, r * .45, r * .14], [-r * .92, r * .47, -r * .06], [-r * .84, r * .56, -r * .24]], r * .045, 0x3a0710);
  for (const z of [r * .2, -r * .05]) P(head, cone(r * .06, r * .2, 6), 0xffffff, -r * .95, r * .36, z, { r: [Math.PI, 0, 0], ol: .005 });
  return B.root;
}, pose(P, st, t) {
  const sp = st.sp || .4, ph = t * 16 * sp;
  X3.walk(P, st, t, { amp: .4, lean: .14, bob: .6, eatArms: false });
  P.cape.rotation.z = (st.walk ? .28 : .08) + (st.walk ? .1 : .04) * Math.sin(t * 5); P.cape.rotation.x = .05 * Math.sin(t * 3.3);
  if (st.jump > 0) { P.armL.rotation.z = -2.3; P.armR.rotation.z = -2.1; P.elbL.rotation.z = P.elbR.rotation.z = -.3; P.cape.rotation.z = .9; }
  else if (st.eat) { const k = Math.sin(t * 10);   // rzuca się i gryzie
    P.armL.rotation.z = -1.25 - .3 * k; P.armR.rotation.z = -1.1 + .3 * k; P.elbL.rotation.z = -.5; P.elbR.rotation.z = -.6;
    P.torso.rotation.z = -.35; P.head.rotation.z = -.2 + .15 * Math.sin(t * 9);
  } else {   // hipnotyzujący szpon przed sobą
    P.armL.rotation.z = -1.15 + .1 * Math.sin(t * 2.4); P.elbL.rotation.z = -.55; P.handL.rotation.z = .6;
    P.armR.rotation.z = -.6 + (st.walk ? .15 * Math.sin(ph) : 0); P.elbR.rotation.z = -.7; P.handR.rotation.z = .4;
    P.head.rotation.z = st.talk ? .06 * Math.sin(t * 14) : -.05;
  }
  P.head.rotation.y = .45;
} };

/* ---------- Mumia: cała w bandażach (obwoje na tułowiu, rękach i nogach, plamy), luźne końce bandaży, jedno świecące oko
   spod opaski, skarabeusz na piersi. Sztywny chód: proste nogi, ręce przed siebie, kołysze się na boki. */
MODEL3D.mumia = { fitH: 1.0, period: sp => Math.PI * 2 / (16 * sp * .9), build() {
  const { G, P, L, sph, box, rbox, cyl, cap, cone, tor, morph, ext } = X3;
  const BD = 0xe0d6b9, BD2 = 0xd8cdae, BL = 0x9a8c66;
  const T = { sw: .115, hw: .105, d: .088, h: .28, belly: .01, slope: .03 };
  const B = HB.body({ key: 'mum', skin: BD, th: .2, sh: .19, legR: .046, pants: BD2, shoe: 0xcfc3a0, sole: 0x9a8c66, torso: T, top: BD, sleeve: 0xddd3b5, ua: .13, fa: .12, armR: .036,
    handL: 'open', handR: 'open', hand: BD2, neck: { r: .04, h: .07 },
    head: { r: .13, y: .0, sy: 1.08, sz: .92, skull: v => { if (v.x < 0 && v.y < -.3) v.x *= .92; }, ears: false } });
  const { torso, head, hip } = B, r = B.hr;
  const tf = HB.torsoF(T);
  // obwoje: pierścienie na tułowiu (wg kształtu tułowia), na kończynach
  for (let i = 0; i < 9; i++) { const k = .06 + i * .105, p0 = HB.on(T, 0, k), p2 = HB.on(T, Math.PI, k), p1 = HB.on(T, Math.PI / 2, k);
    const rx = Math.abs(p0[0] - p2[0]) / 2 + .003, rz = Math.abs(p1[2]) + .003, R0 = (rx + rz) / 2;
    P(torso, tor(R0, .011, 4, 20), i % 3 ? BL : 0xc8bc98, (p0[0] + p2[0]) / 2, p0[1] - .035, 0, { r: [Math.PI / 2, (i % 2 ? .12 : -.12), 0], s: [rx / R0, rz / R0, 1], ol: 0 }); }
  const rings = (g, y0, y1, r0, r1, n) => { for (let i = 0; i < n; i++) { const q = (i + .5) / n, rr = r0 + (r1 - r0) * q; P(g, tor(rr + .002, .006, 4, 14), BL, 0, y0 + (y1 - y0) * q, 0, { r: [Math.PI / 2 + (i % 2 ? .25 : -.2), 0, 0], ol: 0 }); } };
  for (const sd of ['L', 'R']) { rings(B['a' + sd], -.01, -.13, .036, .033, 4); rings(B['e' + sd], -.01, -.12, .031, .028, 4); rings(B['l' + sd], -.02, -.19, .046, .04, 5); rings(B['k' + sd], -.01, -.18, .037, .033, 5); }
  // plamy i skarabeusz
  for (const [a, k, rr] of [[.4, .3, .025], [-.5, .65, .02], [1.2, .5, .02]]) { const p = HB.on(T, a, k, .004); P(torso, sph(rr, 8, 6), 0xb8a478, p[0], p[1] - .035, p[2], { s: [.4, .7, 1], r: [0, -a, 0], ol: 0 }); }
  { const p = HB.on(T, .2, .72, .006); const sc = G(torso, p[0], p[1] - .035, p[2]); sc.rotation.y = -.2;
    P(sc, sph(.022, 10, 8), 0x2aa6a0, 0, 0, 0, { s: [.4, 1.2, 1], ol: .007 }); P(sc, sph(.012, 8, 6), 0x1e7a76, -.002, .03, 0, { s: [.5, 1, 1], ol: .005 });
    for (const s of [1, -1]) L(sc, [-.006, .005, s * .015], [-.008, .02, s * .035], .004, .003, 0xd4af37, { ol: 0 }); }
  // luźne końce bandaży
  const end = (g, x, y, z, len, a) => P(g, morph('mumEnd' + len, new THREE.BoxGeometry(.03, 1, .006, 1, 6, 1), v => { v.y = (v.y - .5) * len; v.x += .01 * Math.sin(v.y * 40); }), 0xe4dcc4, x, y, z, { r: [0, 0, a], ol: .006 });
  end(B.eL, .0, -.04, .036, .14, .25); end(B.eR, .0, -.05, -.034, .1, .2); end(hip, .06, .0, .1, .16, .15); end(B.lL, .02, -.08, .048, .1, .1);
  // --- głowa: obwoje, ciemna szpara na oczy, jedno świecące oko, pasek przez drugie, plama; koniec bandaża z tyłu
  for (let i = 0; i < 7; i++) { const y = r * (.25 + i * .27); P(head, tor(r * Math.sqrt(Math.max(.15, 1 - ((y - r * .95) / (r * 1.12)) ** 2)) * 1.01, r * .055, 4, 18), i % 2 ? BL : 0xc8bc98, 0, y, 0, { r: [Math.PI / 2, i % 2 ? .18 : -.15, 0], s: [1, .92, 1], ol: 0 }); }
  P(head, sph(r * .5, 12, 8), 0x1a140a, -r * .72, r * 1.0, r * .04, { s: [.6, .38, 1.35], ol: 0 });
  const gl = X3.glow(0xffe060);
  P(head, sph(r * .18, 10, 8), gl, -r * .98, r * 1.0, r * .3, { s: [.6, 1, 1], ol: .008 }); P(head, sph(r * .06, 6, 4), 0x7a3a00, -r * 1.06, r * .98, r * .3, { ol: 0 });
  P(head, sph(r * .1, 6, 4), gl, -r * .98, r * 1.0, -r * .3, { s: [.6, 1, 1], ol: 0 });
  P(head, box(r * .2, r * .22, r * .6), BD, -r * .86, r * 1.02, -r * .25, { r: [-.5, 0, 0], ol: .008 });
  P(head, box(r * .2, r * .06, r * .5), BL, -r * .8, r * 1.06, r * .2, { r: [.3, 0, 0], ol: 0 });
  HB.line(head, [[-r * .9, r * .48, r * .3], [-r * .97, r * .45, r * .05], [-r * .92, r * .5, -r * .2]], r * .04, 0x3a2a14);
  P(head, sph(r * .18, 8, 6), 0xb8a478, r * .4, r * 1.5, r * .55, { s: [.5, .8, .3], ol: 0 });
  end(head, r * .8, r * 1.5, -r * .2, .12, -1.2);
  return B.root;
}, pose(P, st, t) {
  const sp = (st.sp || .13) * .9, ph = t * 16 * sp, w = st.walk;
  X3.walk(P, st, t, { amp: .28, lean: .1, bob: .5, speed: 16 * sp, eatArms: false });
  P.kneeL.rotation.z = w ? .06 + .28 * Math.max(0, Math.sin(ph + 1.85)) ** 1.4 : .04; P.kneeR.rotation.z = w ? .06 + .28 * Math.max(0, Math.sin(ph + 1.85 + Math.PI)) ** 1.4 : .04;
  P.hip.rotation.x = w ? .08 * Math.sin(ph) : .02 * Math.sin(t); P.torso.rotation.x = -P.hip.rotation.x * .5;
  if (st.eat) { const k = Math.sin(t * 9);
    P.armL.rotation.z = -1.1 - .4 * k; P.armR.rotation.z = -.95 + .4 * k; P.elbL.rotation.z = -.4; P.elbR.rotation.z = -.5; P.torso.rotation.z = -.3;
  } else { P.armL.rotation.z = -1.45 + .06 * Math.sin(t * 2); P.armR.rotation.z = -1.35 + .06 * Math.sin(t * 2 + 1); P.elbL.rotation.z = -.06; P.elbR.rotation.z = -.12; }
  P.handL.rotation.z = .25; P.handR.rotation.z = .2;
  P.head.rotation.z = .05 * Math.sin(ph * .5); P.head.rotation.y = .35;
} };

/* ---------- Lunatyk: piżama w paski, szlafmyca z pomponem opadająca za głowę, oczy zamknięte z rzęsami, rumieńce, otwarte usta
   ze ślinką, kapcie; jedna ręka wyciągnięta przed siebie, w drugiej świeczka w lichtarzu. Nad głową unosi się „Zzz”. */
MODEL3D.lunatyk = { fitH: 1.0, build() {
  const { G, P, L, sph, box, rbox, cyl, cap, cone, tor, morph, ext } = X3;
  const SK = 0xecc29e, PJ = 0xa8c8e8, ST = 0xeef5fb, SL = 0x9a5a3a;
  const T = { sw: .11, hw: .115, d: .09, h: .27, belly: .045, slope: .045 };
  const B = HB.body({ key: 'lun', skin: SK, th: .19, sh: .18, legR: .048, pants: PJ, shoe: SL, sole: 0x6a3a22, torso: T, top: PJ, ua: .13, fa: .12, armR: .036,
    cuff: ST, cuffLeg: ST, handL: 'open', handR: 'fist', neck: { r: .04, h: .06 },
    head: { r: .14, y: .0, sy: 1.0, sz: .95, skull: v => { if (v.y < -.2) { v.z *= 1 + .1 * Math.min(1, -v.y); } } } });
  const { torso, head, hip } = B, r = B.hr;
  // paski: na tułowiu wzdłuż powierzchni, na kończynach wzdłuż osi
  for (let a = -2.8; a <= 2.9; a += .42) { const pts = []; for (let k = .04; k <= .97; k += .155) { const p = HB.on(T, a, k, .004); pts.push([p[0], p[1] - .035, p[2]]); } HB.line(torso, pts, .006, ST); }
  const str = (g, y0, y1, r0, r1, n) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; L(g, [Math.cos(a) * r0, y0, Math.sin(a) * r0], [Math.cos(a) * r1, y1, Math.sin(a) * r1], .0055, .0055, ST, { ol: 0 }); } };
  for (const sd of ['L', 'R']) { str(B['a' + sd], -.01, -.13, .037, .034, 8); str(B['e' + sd], -.005, -.115, .032, .029, 8); str(B['l' + sd], -.01, -.19, .049, .043, 9); str(B['k' + sd], -.005, -.16, .039, .035, 9); }
  // listwa z guzikami, kieszonka z monogramem, kołnierzyk
  for (const k of [.2, .42, .64, .86]) { const p = HB.on(T, 0, k, .006); P(torso, sph(.009, 6, 4), 0xd06a6a, p[0], p[1] - .035, p[2], { ol: .004 }); }
  { const p = HB.on(T, .6, .68, .006); P(torso, box(.008, .045, .045), 0xc8dcf0, p[0], p[1] - .035, p[2], { r: [0, -.6, 0], ol: .006 }); }
  for (const s of [1, -1]) P(torso, ext([[0, 0], [.05, -.01], [.02, -.05]], .008, .003), ST, -.03, T.h - .03, s * .025, { r: [0, Math.PI / 2 + s * .5, 0], ol: .006 });
  // --- twarz: zamknięte oczy (powieki), rzęsy, rumieńce, uniesione brwi, „o” z ust, kropla śliny
  const ey = r * 1.0;
  for (const [z, rr] of [[r * .38, r * .23], [-r * .3, r * .2]]) {
    HB.eye(head, -r * .88, ey, z, rr, { pupil: false, lid: 1, lidC: SK, lidOl: .01 });
    for (const a of [-.5, 0, .5]) L(head, [-r * .99, ey - rr * .2, z + a * rr * .7], [-r * 1.04, ey - rr * .5, z + a * rr * 1.0], .0025, .002, 0x2a1a10, { ol: 0 });
    P(head, sph(r * .16, 8, 6), 0xf0a090, -r * .78, r * .72, z * 1.35, { s: [.4, .7, 1], ol: 0 });
  }
  HB.brow(head, [-r * .96, ey + r * .3, r * .15], [-r * .88, ey + r * .4, r * .55], r * .045, 0x7a5030);
  HB.brow(head, [-r * .96, ey + r * .3, -r * .07], [-r * .86, ey + r * .38, -r * .42], r * .04, 0x7a5030);
  P(head, sph(r * .2, 10, 8), 0xe0a888, -r * 1.04, r * .74, r * .05, { s: [1, .9, .9], ol: .01 });
  P(head, sph(r * .14, 10, 8), 0x5a1a1a, -r * .93, r * .4, r * .05, { s: [.5, 1, .9], ol: .008 });
  P(head, sph(r * .05, 8, 6), X3.glow(0xc8e6ff), -r * .96, r * .22, r * .1, { s: [1, 1.5, 1], ol: .005 });
  P(head, sph(r * .4, 10, 8), 0x8a5a32, r * .55, r * .8, 0, { s: [.7, .5, 1.5], ol: 0 });
  // szlafmyca: opaska, stożek zgięty w tył, paski, pompon
  const cp = G(head, r * .05, r * 1.55, 0); cp.rotation.z = -.15;
  P(cp, cyl(r * 1.0, r * 1.02, r * .2, 18), ST, 0, -r * .05, 0, { s: [1, 1, .96], ol: .012 });
  P(cp, morph('lunCap', new THREE.CylinderGeometry(.05, 1, 1, 16, 10), v => { const k = v.y + .5; v.y = k * 1.35 - .95 * k * k * k; v.x += 1.25 * k * k; }), 0x4a78c0, 0, r * .05, 0, { s: [r * .98, r * .9, r * .94], ol: .015 });
  for (let i = 0; i < 4; i++) { const k = .15 + i * .2, rr = (1 - k * .95) * r * .99; P(cp, tor(rr, r * .04, 4, 16), ST, r * 1.25 * k * k, r * .05 + r * .9 * (k * 1.35 - .95 * k * k * k), 0, { r: [Math.PI / 2, 0, .1 + k * 1.3], s: [1, .96, 1], ol: 0 }); }
  P(cp, sph(r * .2, 10, 8), 0xffffff, r * 1.27, r * .4, 0, { ol: .01 });
  // świeczka w lichtarzu (dalsza ręka)
  const cd = G(B.hR, -.005, -.035, 0, 'candle');
  P(cd, cyl(.045, .04, .01, 12), 0xc9a24a, 0, -.005, 0, { ol: .008 }); P(cd, tor(.012, .004, 4, 8), 0xc9a24a, .05, -.002, 0, { ol: .004 });
  P(cd, cyl(.014, .014, .08, 8), 0xf6f0dc, 0, .04, 0, { ol: .007 }); P(cd, sph(.008, 6, 4), 0xf6f0dc, .012, .07, .006, { s: [.6, 1.4, .6], ol: 0 });
  P(cd, sph(.012, 8, 6), X3.glow(0xffb43a), 0, .1, 0, { s: [.8, 1.7, .8], ol: 0 }); P(cd, sph(.006, 6, 4), X3.glow(0xfff3b0), 0, .096, 0, { s: [1, 1.5, 1], ol: 0 });
  P(cd, sph(.07, 10, 8), X3.glow(0xffe080, { transparent: true, opacity: .18, depthWrite: false }), 0, .1, 0, { ol: 0 });
  // „Zzz”
  const zz = G(head, -r * .6, r * 2.3, r * .4, 'zzz');
  const zt = X3.tex(64, 64, (g, W, H) => { g.font = '900 54px Rubik, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = '#1e2850'; g.strokeText('z', W / 2, H / 2); g.fillStyle = '#e6f0ff'; g.fillText('z', W / 2, H / 2); }, false);
  for (let i = 0; i < 3; i++) P(zz, X3.plane(.07 + i * .03, .07 + i * .03), zt, -i * .04, i * .08, 0, { r: [0, -.6, 0], ol: 0 });
  return B.root;
}, pose(P, st, t) {
  const sp = st.sp || .24, ph = t * 16 * sp;
  X3.walk(P, st, t, { amp: .3, lean: -.05, bob: .8, eatArms: false });
  if (st.eat) { const k = Math.sin(t * 9);   // macha przez sen
    P.armL.rotation.z = -1.2 - .45 * k; P.elbL.rotation.z = -.3 - .25 * k; P.handL.rotation.z = .4;
  } else { P.armL.rotation.z = -1.5 + .05 * Math.sin(t * 2); P.elbL.rotation.z = -.08; P.handL.rotation.z = .1; }
  P.armR.rotation.z = -.75; P.elbR.rotation.z = -1.15; P.handR.rotation.z = -(P.armR.rotation.z + P.elbR.rotation.z);
  P.head.rotation.z = -.14 + .04 * Math.sin(t * 1.5); P.head.rotation.x = .1 * Math.sin(t * .9); P.head.rotation.y = .4;
  const q = (t * .45) % 1; P.zzz.position.y = P.zzz.userData.y0 + q * .1; P.zzz.position.x = P.zzz.userData.x0 + .02 * Math.sin(t * 2); P.zzz.scale.setScalar(.6 + .6 * q);
} };

/* ---------- Lenin (i Lenin z brązu): łysina, rudawy wianuszek i bródka w szpic, ciemny garnitur z kamizelką, czerwona kokarda,
   kaszkiet w dłoni. Zwykły Lenin to woskowy umarlak z mauzoleum; boss — pomnik z brązu z patyną, kawałkiem cokołu i gołębiem. */
function leninBuild(B0) {
  const { G, P, L, sph, box, rbox, cyl, cap, cone, tor, morph, ext } = X3;
  const z = B0.bronze, C = z ? { sk: 0xb4783c, co: 0x8a5a2a, coD: 0x7a4e22, pn: 0x7a4e24, sh: 0xc48a48, tie: 0x6e4420, hair: 0x8a5a26, shoe: 0x5e3a18, cap: 0x7a4e24, lid: 0xa86e34 }
    : { sk: 0xe8cca0, co: 0x2c2c34, coD: 0x3e3e48, pn: 0x26262c, sh: 0xece8de, tie: 0x8a1a1a, hair: 0x9a5a2a, shoe: 0x111111, cap: 0x2c2c30, lid: 0xdcbc92 };
  const T = z ? { sw: .135, hw: .12, d: .095, h: .29, chest: .03, belly: .025, slope: .03 } : { sw: .115, hw: .105, d: .085, h: .285, belly: .025, slope: .04 };
  const B = HB.body({ key: z ? 'lenB' : 'len', skin: C.sk, th: .2, sh: .19, legR: z ? .052 : .046, pants: C.pn, shoe: C.shoe, sole: z ? 0x4a2e14 : 0x222222, torso: T, top: C.co, ua: .13, fa: .12,
    armR: z ? .042 : .036, cuff: z ? 0xa06a32 : 0xe8e4da, handL: 'fist', handR: 'open', handS: z ? 1.2 : 1.05, neck: { r: .042, h: .06 },
    head: { r: .13, y: .0, sy: 1.02, sz: .93, skull: v => {
      if (v.y > .1) { v.y = .1 + (v.y - .1) * 1.06; if (v.x < 0) v.x *= 1 + .06 * (v.y - .1); }   // wysokie, wypukłe czoło
      if (v.y < -.3) { const k = Math.min(1, (-.3 - v.y) / .7); v.z *= 1 - .15 * k; }
    } } });
  const { torso, head, hip } = B, r = B.hr, Y = -.035;
  // marynarka rozpięta, kamizelka, koszula, krawat, kokarda
  P(torso, HB.jacket(B0.key + 'J', T, { sc: 1.06, xc: .3, w: .32, v: true }), C.co, 0, Y, 0, { ol: .016 });
  P(torso, HB.torsoGeo(B0.key + 'V', T, 1.02), C.coD, 0, Y, 0, { ol: 0 });
  HB.skirt(torso, .005, T.hw * 1.04, T.hw * 1.1, .08, C.co, { d: .8, cut: .04 });
  P(torso, ext([[0, .1], [-.04, .1], [0, .02], [.04, .1]], .01, .003), C.sh, -T.d - .03, .17, 0, { r: [0, Math.PI / 2, 0], ol: .005 });
  P(torso, ext([[-.01, 0], [.01, 0], [.013, -.07], [0, -.085], [-.013, -.07]], .01, .003), C.tie, -T.d - .035, .265, 0, { r: [0, Math.PI / 2, .08], ol: .005 });
  for (const k of [.3, .45, .6]) { const p = HB.on(T, 0, k, .03); P(torso, sph(.007, 6, 4), z ? 0x5a3a1a : 0x1a1a20, p[0], p[1] + Y, p[2], { ol: 0 }); }
  if (!z) { const p = HB.on(T, .75, .78, .03); const kk = G(torso, p[0], p[1] + Y, p[2]); kk.rotation.y = -.75;
    for (const s of [1, -1]) P(kk, sph(.016, 8, 6), 0xd42a1e, -.002, .0, s * .016, { s: [.4, .7, 1.1], ol: .006 });
    P(kk, sph(.01, 6, 4), 0xe03a2e, -.005, 0, 0, { ol: .005 }); for (const s of [1, -1]) L(kk, [-.003, 0, 0], [-.003, -.035, s * .012], .006, .004, 0xd42a1e, { ol: .004 }); }
  for (const s of [1, -1]) P(torso, ext([[0, 0], [.03, -.02], [.02, -.12], [0, -.14]], .012, .004), C.co, -T.d - .02, .27, s * .045, { r: [0, Math.PI / 2 + s * .55, s * .08], ol: .008 });
  // --- twarz: łysina z połyskiem, wianuszek, chytre oczy, brwi, nos, wąsy, bródka na żuchwie
  P(head, sph(r * .45, 10, 8), z ? 0xe0a860 : 0xf8e4c4, -r * .45, r * 1.85, r * .25, { s: [.6, .25, .8], r: [0, 0, .5], ol: 0 });
  P(head, morph('lenFringe', sph(1, 18, 12), v => { if (v.x < .15 || v.y > .35 || v.y < -.5) v.multiplyScalar(.8); }), C.hair, 0, r * .95, 0, { s: [r * 1.06, r * 1.1, r * 1.0], ol: .012 });
  const ey = r * 1.02;
  HB.eye(head, -r * .9, ey, r * .38, r * .22, { lid: .58, tilt: -.15, lidC: C.lid, white: z ? 0xd8a060 : 0xfffdf4, pupil: z ? 0x8a5420 : 0x3a2a1c, dz: -.15 });
  HB.eye(head, -r * .92, ey, -r * .3, r * .19, { lid: .58, tilt: .15, lidC: C.lid, white: z ? 0xd8a060 : 0xfffdf4, pupil: z ? 0x8a5420 : 0x3a2a1c, dz: -.15 });
  for (const zz of [r * .38, -r * .3]) L(head, [-r * .8, ey - r * .05, zz + Math.sign(zz) * r * .2], [-r * .72, ey - r * .02, zz + Math.sign(zz) * r * .3], .003, .003, z ? 0x7a4a1a : 0xb89070, { ol: 0 });
  HB.brow(head, [-r * .97, ey + r * .28, r * .14], [-r * .9, ey + r * .36, r * .58], r * .05, C.hair);
  HB.brow(head, [-r * .97, ey + r * .28, -r * .08], [-r * .86, ey + r * .33, -r * .44], r * .045, C.hair);
  P(head, sph(r * .2, 10, 8), z ? 0xa86e34 : 0xe0b088, -r * 1.04, r * .72, r * .05, { s: [1.05, .9, .95], ol: .01 });
  for (const s of [1, -1]) P(head, sph(r * .26, 10, 8), C.hair, -r * .95, r * .48, s * r * .22 + r * .04, { s: [.45, .32, 1.1], r: [s * .5, 0, 0], ol: .008 });
  if (!z) P(head, sph(r * .55, 12, 8), 0xd6c08a, -r * .3, r * .55, 0, { s: [.9, .5, 1.3], ol: 0 });            // woskowa szarość policzków
  const jaw = G(head, -r * .3, r * .3, 0, 'jaw');
  P(jaw, sph(r * .14, 8, 6), 0x4a1414, -r * .62, r * .06, r * .04, { s: [.5, .5, 1.3], ol: 0 });
  P(jaw, morph('lenGoatee', sph(1, 12, 10), v => { if (v.y < 0) { v.x -= .5 * v.y * v.y; v.z *= 1 + .6 * v.y; v.y *= 1.6; } }), C.hair, -r * .58, -r * .14, r * .03, { s: [r * .3, r * .32, r * .36], ol: .012 });
  // kaszkiet w bliższej dłoni
  const cp = G(B.hL, -.01, -.045, 0, 'kaszkiet'); cp.rotation.x = -1.3;
  P(cp, morph('lenCap', sph(1, 16, 10), v => { if (v.y < 0) v.y *= .2; }), C.cap, 0, 0, 0, { s: [.065, .035, .06], ol: .012 });
  P(cp, morph('lenBrim', sph(1, 12, 6), v => { v.y *= .14; if (v.x > 0) v.x *= .1; }), z ? 0x6a4420 : 0x1c1c20, -.058, -.005, 0, { s: [.04, .1, .05], ol: .01 });
  return B;
}
MODEL3D.lenin = { fitH: 1.0, build() { return leninBuild({ key: 'len' }).root; }, pose(P, st, t) {
  X3.walk(P, st, t, { amp: .36, lean: .12, bob: 1, eatArms: false });
  P.jaw.rotation.z = st.talk ? .1 + .12 * Math.abs(Math.sin(t * 9)) : .02;
  if (st.eat) { const k = Math.sin(t * 9);   // okłada kaszkietem
    P.armL.rotation.z = -1.5 - .8 * k; P.elbL.rotation.z = -.5 + .3 * k; P.handL.rotation.z = 0;
    P.armR.rotation.z = -.9; P.elbR.rotation.z = -.6; P.torso.rotation.z = -.25;
  } else if (st.talk) {   // przemawia: dalsza ręka wzniesiona, wskazuje drogę
    P.armR.rotation.z = -2.3 + .05 * Math.sin(t * 2); P.elbR.rotation.z = -.05; P.handR.rotation.z = .3;
    P.armL.rotation.z = -.2; P.elbL.rotation.z = -.75; P.head.rotation.z = -.15;
  } else { const s = st.walk ? Math.sin(t * 16 * (st.sp || .17)) : 0;
    P.armR.rotation.z = -.35 * s - .1; P.elbR.rotation.z = -.4; P.handR.rotation.z = .2;
    P.armL.rotation.z = -.15 + .1 * s; P.elbL.rotation.z = -.75; P.head.rotation.z = .05;
  }
  P.head.rotation.y = .4;
} };

/* ---------- Carski sołdat 1915: długi szynel, papacha z czerwonym denkiem i kokardą, wąsy jak kierownica, dwa rzędy guzików,
   czerwone pagony i mankiety, ładownice; karabin Mosin z bagnetem trzymany przed sobą. Maszeruje z wysokim kolanem. */
MODEL3D.carski = { fitH: 1.0, build() {
  const { G, P, L, sph, box, rbox, cyl, cap, cone, tor, morph, ext } = X3;
  const SK = 0xe2b590, CO = 0x7a7560, COD = 0x66614e, PN = 0x4e5434, BK = 0x151515, RD = 0xb42a20, BR = 0x3a2a18;
  const T = { sw: .125, hw: .12, d: .09, h: .29, chest: .02, belly: .02, slope: .03 };
  const B = HB.body({ key: 'car', skin: SK, th: .2, sh: .19, legR: .047, pants: PN, boot: BK, shoe: BK, torso: T, top: CO, ua: .13, fa: .12, armR: .039,
    cuff: RD, handL: 'fist', handR: 'fist', handS: 1.1, neck: { r: .044, h: .06, col: CO },
    head: { r: .13, y: .0, sz: .95, skull: v => { if (v.y < -.2) v.z *= 1 + .1 * Math.min(1, -v.y); } } });
  const { torso, head, hip } = B, r = B.hr, Y = -.035;
  // poły szynela od pasa do kolan
  HB.skirt(hip, .02, T.hw * 1.12, T.hw * 1.45, .25, CO, { d: .85, cut: .045 });
  for (let i = 0; i < 4; i++) for (const s of [1, -1]) { const p = HB.on(T, s * .32, .3 + i * .19, .006); P(torso, sph(.009, 6, 4), 0xd4af37, p[0], p[1] + Y, p[2], { ol: .004 }); }
  P(torso, cyl(T.hw * 1.06, T.hw * 1.06, .036, 18), BR, 0, .02, 0, { s: [(T.d + .03) / T.hw, 1, 1], ol: .01 });
  P(torso, rbox(.012, .042, .05, .005), 0xd4af37, -T.d - .03, .02, 0, { ol: .006 });
  for (const zz of [.05, .09]) P(torso, rbox(.04, .045, .03, .006), 0x5a4630, -T.d - .01, .015, zz, { r: [0, -.6, 0], ol: .008 });
  for (const s of [1, -1]) P(torso, rbox(.075, .013, .038, .004), RD, .0, T.h - .045, s * (T.sw - .015), { r: [s * .25, 0, 0], ol: .007 });
  P(torso, cyl(.055, .05, .05, 14), COD, -.005, T.h - .02, 0, { ol: .01 });                                         // stójka
  for (const s of [1, -1]) P(torso, box(.02, .03, .012), RD, -.05, T.h - .02, s * .025, { r: [0, s * .6, 0], ol: .005 });
  L(torso, [.02, T.h - .03, .1], [.08, .04, -.08], .01, .01, 0x4a3a22, { ol: .005 });                            // pas tornistra na plecach
  P(torso, rbox(.06, .09, .1, .015), 0x5a4a30, T.d + .035, .16, 0, { ol: .01 });                                      // tobołek
  P(torso, tor(.06, .02, 6, 14), 0x6a5a40, T.d + .04, .23, 0, { r: [0, Math.PI / 2, 0], s: [1, .7, 1], ol: .01 });     // zrolowany koc
  // --- twarz: groźne brwi, wąsy jak kierownica, czerwony nos, rumiany
  const ey = r * .98;
  HB.eye(head, -r * .9, ey, r * .38, r * .23, { lid: .5, tilt: -.3, lidC: SK }); HB.eye(head, -r * .92, ey, -r * .3, r * .2, { lid: .5, tilt: .3, lidC: SK });
  HB.brow(head, [-r * .98, ey + r * .18, r * .12], [-r * .93, ey + r * .36, r * .62], r * .075, 0x3a2410);
  HB.brow(head, [-r * .98, ey + r * .18, -r * .05], [-r * .88, ey + r * .32, -r * .46], r * .07, 0x3a2410);
  P(head, sph(r * .22, 10, 8), 0xd99a7a, -r * 1.05, r * .72, r * .05, { s: [1.1, .9, .95], ol: .01 });
  for (const s of [1, -1]) { P(head, sph(r * .2, 10, 8), 0x3a2410, -r * .98, r * .5, s * r * .18 + r * .04, { s: [.5, .4, 1.2], ol: .008 });
    P(head, tor(r * .2, r * .07, 6, 12, Math.PI * 1.25), 0x3a2410, -r * .92, r * .64, s * r * .46 + r * .04, { r: [0, Math.PI / 2 - s * .4, s > 0 ? -1.6 : 1.6 + Math.PI], ol: .008 }); }
  HB.line(head, [[-r * .88, r * .3, r * .22], [-r * .95, r * .27, r * .04], [-r * .9, r * .3, -r * .16]], r * .035, 0x5a1a14);
  P(head, sph(r * .14, 8, 6), 0xe69a80, -r * .72, r * .6, r * .62, { s: [.4, .6, .4], ol: 0 });
  // papacha: wysoka, futrzana, czerwone denko z krzyżem, kokarda
  const pp = G(head, r * .04, r * 1.55, 0); pp.rotation.z = -.06;
  P(pp, morph('carPap', new THREE.CylinderGeometry(1, .96, 1, 20, 3), v => { const a = Math.atan2(v.z, v.x); const f = 1 + .05 * Math.sin(a * 14); v.x *= f; v.z *= f; }), 0x6e6050, 0, r * .32, 0, { s: [r * 1.02, r * .85, r * .98], ol: .016 });
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; L(pp, [Math.cos(a) * r * 1.03, -r * .08, Math.sin(a) * r * 1.0], [Math.cos(a) * r * 1.01, r * .72, Math.sin(a) * r * .98], r * .025, r * .02, 0x4e4236, { ol: 0 }); }
  P(pp, cyl(r * .98, r * .98, r * .06, 20), RD, 0, r * .76, 0, { s: [1, 1, .96], ol: .01 });
  P(pp, box(r * .08, r * .02, r * 1.2), 0xd4af37, 0, r * .8, 0, { ol: 0 }); P(pp, box(r * 1.2, r * .02, r * .08), 0xd4af37, 0, r * .8, 0, { ol: 0 });
  P(pp, sph(r * .17, 10, 8), 0xe8e4da, -r * 1.02, r * .3, 0, { s: [.35, 1.2, 1], ol: .008 }); P(pp, sph(r * .1, 8, 6), 0x2a2a2a, -r * 1.06, r * .3, 0, { s: [.35, 1.2, 1], ol: 0 }); P(pp, sph(r * .04, 6, 4), 0xd4af37, -r * 1.09, r * .3, 0, { ol: 0 });
  // karabin z bagnetem (bliższa dłoń; lufa w -x)
  const rf = G(B.hL, -.005, -.035, 0, 'rifle'); rf.rotation.y = -.4;
  P(rf, ext([[.2, -.03], [.06, -.005], [-.05, -.005], [-.05, .012], [.06, .014], [.2, .03], [.22, .0]], .028, .006), 0x7a4a24, 0, 0, 0, { ol: .01 });
  L(rf, [-.05, .006, 0], [-.4, .012, 0], .009, .008, 0x5a3a1c, { ol: .008 });
  L(rf, [-.05, .018, 0], [-.46, .02, 0], .006, .006, 0x2a2a2a, { ol: .007 });
  P(rf, box(.02, .006, .012), 0x2a2a2a, .02, .02, .014, { r: [0, 0, .5], ol: .004 }); P(rf, sph(.008, 6, 4), 0x2a2a2a, .02, .02, .02, { ol: 0 });
  L(rf, [-.45, .02, 0], [-.64, .022, 0], .006, .001, 0xd8dcd8, { ol: .006 });
  L(rf, [.06, -.01, -.016], [-.2, -.005, -.016], .003, .003, 0x5a4630, { ol: 0 });
  return B.root;
}, pose(P, st, t) {
  const sp = st.sp || .2, ph = t * 16 * sp;
  X3.walk(P, st, t, { amp: .46, lean: .05, bob: 1.4, eatArms: false });
  if (st.walk) for (const [n, k] of [['L', 0], ['R', Math.PI]]) { const s = Math.sin(ph + k); if (s < 0) { P['leg' + n].rotation.z += .25 * s; P['knee' + n].rotation.z += .45 * -s; } }   // wysokie kolano
  const k = st.eat ? Math.sin(t * 9) : 0;   // dźga bagnetem
  P.armL.rotation.z = -1.0 - .3 * k; P.elbL.rotation.z = -.8 + .6 * k; P.handL.rotation.z = -(P.armL.rotation.z + P.elbL.rotation.z) - .1;
  P.armR.rotation.z = -1.15 - .25 * k; P.elbR.rotation.z = -.6 + .3 * k; P.handR.rotation.z = .4;
  P.torso.rotation.z += st.eat ? -.1 - .08 * k : 0;
  P.head.rotation.z = .02; P.head.rotation.y = .38;
} };

/* ---------- Okupant z ’44: chudy i wysoki, długi łeb, mundur feldgrau, ładownice, chlebak, wysokie buty; hełm M35 w przegubie 'helm'
   (widoczny gdy st.helm>0) — bez hełmu jasna szczecina, siniak i krążące gwiazdki. Karabin trzyma przed sobą, maszeruje krokiem defiladowym. */
MODEL3D.okupant = { fitH: 1.0, build() {
  const { G, P, L, sph, box, rbox, cyl, cap, cone, tor, morph, ext } = X3;
  const SK = 0xe2b590, FG = 0x6e705e, FGD = 0x5d5f50, BK = 0x141414, BL = 0x2a2a24;
  const T = { sw: .115, hw: .095, d: .08, h: .3, chest: .015, slope: .03 };
  const B = HB.body({ key: 'oku', skin: SK, th: .22, sh: .205, legR: .043, pants: FGD, boot: BK, shoe: BK, torso: T, top: FG, ua: .14, fa: .13, armR: .035,
    handL: 'fist', handR: 'fist', handS: 1.05, neck: { r: .036, h: .07 },
    head: { r: .125, y: .01, sy: 1.18, sz: .86, skull: v => { if (v.y < -.2) { const k = Math.min(1, (-.2 - v.y) / .8); v.z *= 1 - .12 * k; v.x -= .06 * k; } } } });
  const { torso, head, hip } = B, r = B.hr, Y = -.035;
  for (const k of [.3, .48, .66, .84]) { const p = HB.on(T, 0, k, .004); P(torso, sph(.008, 6, 4), 0x9a9a8a, p[0], p[1] + Y, p[2], { ol: .004 }); }
  for (const a of [.6, -.6]) for (const k of [.32, .68]) { const p = HB.on(T, a, k, .003); P(torso, box(.012, .055, .055), 0x666856, p[0], p[1] + Y, p[2], { r: [0, -a, 0], ol: .007 }); }
  P(torso, cyl(T.hw * 1.06, T.hw * 1.06, .03, 18), BL, 0, .02, 0, { s: [(T.d + .03) / T.hw, 1, 1], ol: .01 });
  P(torso, rbox(.012, .035, .045, .004), 0x8a8a7a, -T.d - .028, .02, 0, { ol: .006 });
  for (const a of [-.55, -.2, .35]) { const p = HB.on(T, a, .14, .02); P(torso, rbox(.03, .04, .035, .006), 0x3a3a30, p[0], p[1] + Y, p[2], { r: [0, -a, 0], ol: .007 }); }
  { const a = HB.on(T, .9, .98, .006), b = HB.on(T, -1.1, .2, .008), c = HB.on(T, -.1, .55, .015); L(torso, [a[0], a[1] + Y, a[2]], [c[0], c[1] + Y, c[2]], .008, .008, 0x4a4a3e, { ol: .005 }); L(torso, [c[0], c[1] + Y, c[2]], [b[0], b[1] + Y, b[2]], .008, .008, 0x4a4a3e, { ol: .005 }); }
  P(hip, rbox(.08, .07, .03, .012), 0x5a5a48, .03, .02, -T.hw - .03, { ol: .01 });                                   // chlebak
  P(torso, cyl(.045, .042, .045, 14), 0x5a5c4c, -.005, T.h - .02, 0, { ol: .01 });
  for (const s of [1, -1]) { P(torso, box(.022, .03, .01), 0x3a3e2e, -.042, T.h - .02, s * .022, { r: [0, s * .6, 0], ol: .004 }); P(torso, box(.016, .004, .012), 0xc8c8b8, -.046, T.h - .02, s * .022, { r: [0, s * .6, 0], ol: 0 }); }
  for (const s of [1, -1]) P(torso, rbox(.065, .011, .032, .004), FGD, .0, T.h - .045, s * (T.sw - .012), { r: [s * .25, 0, 0], ol: .007 });
  // --- twarz: przestraszone oczy, wystające uszy, długi nos, cienkie usta
  const ey = r * 1.02;
  HB.eye(head, -r * .9, ey, r * .36, r * .24, { lid: .4, tilt: .25, lidC: SK, dz: .1 }); HB.eye(head, -r * .92, ey, -r * .28, r * .21, { lid: .4, tilt: -.25, lidC: SK, dz: .1 });
  HB.brow(head, [-r * .98, ey + r * .32, r * .14], [-r * .93, ey + r * .26, r * .58], r * .045, 0x8a6a3a);
  HB.brow(head, [-r * .98, ey + r * .32, -r * .06], [-r * .88, ey + r * .26, -r * .42], r * .04, 0x8a6a3a);
  P(head, morph('okuNose', sph(1, 10, 8), v => { if (v.y < .3 && v.x < 0) v.x *= 1.5; }), 0xe0a684, -r * 1.0, r * .72, r * .04, { s: [r * .17, r * .25, r * .14], ol: .01 });
  HB.line(head, [[-r * .86, r * .34, r * .24], [-r * .94, r * .36, r * .04], [-r * .9, r * .33, -r * .16]], r * .03, 0x7a3a2a);
  P(head, morph('okuHair', sph(1, 16, 12), v => { if (v.y < .2 - .5 * HB.sm(-.2, .7, v.x)) v.multiplyScalar(.85); }), 0xd8b46a, 0, r * .95, 0, { s: [r * 1.04, r * 1.2, r * .9], ol: .012 });
  for (const s of [1, -1]) P(head, sph(r * .3, 10, 8), SK, r * .08, r * .9, s * r * .86, { s: [.55, 1, .4], r: [s * -.4, 0, 0], ol: .011 });
  // hełm M35 (przegub 'helm'): kopuła, ranty na boki i w tył, daszek, pasek pod brodą
  const hm = G(head, r * .03, r * 1.15, 0, 'helm'); hm.rotation.z = -.1;
  P(hm, morph('okuHelm', sph(1, 20, 14), v => { if (v.y < 0) { const sk = v.x > -.3 ? 1 : .3; v.y *= .15 + .4 * sk; v.x *= 1 + .14 * sk; v.z *= 1 + .16 * sk; } v.y += .0; }), 0x55594b, 0, r * .25, 0, { s: [r * 1.2, r * 1.08, r * 1.08], ol: .018 });
  P(hm, tor(r * 1.1, r * .04, 4, 22), 0x45493c, .0, r * .1, 0, { r: [Math.PI / 2, 0, 0], s: [1.08, 1, 1], ol: 0 });
  P(hm, sph(r * .4, 8, 6), 0x7a7e6e, -r * .45, r * .95, r * .25, { s: [.9, .2, .6], r: [0, 0, .7], ol: 0 });
  for (const s of [1, -1]) L(hm, [-r * .05, r * .0, s * r * .95], [-r * .55, -r * .95, s * r * .45], r * .03, r * .03, 0x2a2a1e, { ol: 0 });
  // gwiazdki (bez hełmu)
  const sts = G(head, 0, r * 2.3, 0, 'stars');
  const star = []; for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? .4 : 1; star.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  const sg = ext(star, .3, .05);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; P(sts, sg, X3.glow(0xffe066), Math.cos(a) * r * .8, 0, Math.sin(a) * r * .8, { s: [r * .18, r * .18, r * .18], ol: .005 }); }
  P(head, sph(r * .2, 8, 6), 0x8a6a9a, -r * .55, r * 1.65, r * .3, { s: [.5, .4, .8], ol: 0 });
  // karabin Kar98k
  const rf = G(B.hL, -.005, -.035, 0, 'rifle'); rf.rotation.y = -.4;
  P(rf, ext([[.2, -.035], [.06, -.006], [-.05, -.006], [-.05, .012], [.06, .014], [.2, .03], [.22, -.005]], .028, .006), 0x6a4020, 0, 0, 0, { ol: .01 });
  L(rf, [-.05, .006, 0], [-.36, .012, 0], .009, .008, 0x5a3418, { ol: .008 });
  L(rf, [-.05, .018, 0], [-.44, .02, 0], .006, .006, 0x2a2a2a, { ol: .007 });
  P(rf, box(.022, .006, .012), 0x2a2a2a, .025, .022, .014, { r: [0, 0, .3], ol: .004 }); P(rf, sph(.008, 6, 4), 0x2a2a2a, .015, .022, .022, { ol: 0 });
  return B.root;
}, pose(P, st, t) {
  const sp = st.sp || .22, ph = t * 16 * sp, hm = st.helm > 0;
  X3.walk(P, st, t, { amp: .42, lean: .04, bob: 1.1, eatArms: false });
  if (st.walk) for (const [n, k] of [['L', 0], ['R', Math.PI]]) { const s = Math.sin(ph + k); if (s < 0) { P['leg' + n].rotation.z += .3 * s; P['knee' + n].rotation.z = Math.max(.02, P['knee' + n].rotation.z - .5 * -s); } }   // krok defiladowy
  hbT(P, 'helm', hm); hbT(P, 'stars', !hm); if (!hm) P.stars.rotation.y = t * 4;
  const k = st.eat ? Math.sin(t * 9) : 0;   // bije kolbą
  if (st.eat) { P.armL.rotation.z = -1.6 - .6 * k; P.elbL.rotation.z = -.4 + .3 * k; P.handL.rotation.z = 1.4 + .5 * k; P.armR.rotation.z = -1.9 - .5 * k; P.elbR.rotation.z = -.3; P.torso.rotation.z -= .15; }
  else { P.armL.rotation.z = -1.0; P.elbL.rotation.z = -.8; P.handL.rotation.z = -(P.armL.rotation.z + P.elbL.rotation.z) - .1;
    P.armR.rotation.z = -1.15; P.elbR.rotation.z = -.6; P.handR.rotation.z = .4; }
  P.head.rotation.z = hm ? .0 : .1 * Math.sin(t * 3); P.head.rotation.y = .38;
} };

/* ---------- Przodownik pracy: kark jak szafa, szare rękawy, niebieski kombinezon z szelkami, order i plakietka „300%”, żółty kask
   z lampką i snopem światła, smar na policzku i pot; kilof na ramieniu, przy gryzieniu wali nim z góry. */
MODEL3D.przodownik = { fitH: 1.0, build() {
  const { G, P, L, sph, box, rbox, cyl, cap, cone, tor, morph, ext } = X3;
  const SK = 0xe0aa82, SH = 0x8a8a84, OV = 0x2e4a7a, OVD = 0x1e3256, BK = 0x1c1c1c;
  const T = { sw: .158, hw: .11, d: .1, h: .29, chest: .04, belly: .01, slope: .05, hunch: .02 };
  const B = HB.body({ key: 'prz', skin: SK, th: .19, sh: .18, legR: .052, pants: OV, boot: BK, shoe: 0x2a2420, torso: T, top: SH, ua: .13, fa: .125, armR: .046,
    sleeve: SH, sleeve2: SK, cuff: SH, handL: 'fist', handR: 'fist', handS: 1.3, neck: { r: .065, h: .05 },
    head: { r: .13, y: -.01, sz: 1.0, skull: v => { if (v.y < -.05) { const k = Math.min(1, (-.05 - v.y) / .95); v.z *= 1 + .25 * k; v.y = -.05 - (-.05 - v.y) * (1 - .18 * k); } if (v.y > .5) v.y = .5 + (v.y - .5) * .8; } } });
  const { torso, head, hip } = B, r = B.hr, Y = -.035;
  // kombinezon: śliniak, szelki, guziki, kieszeń; order, plakietka 300%
  P(torso, HB.torsoGeo('przBib', T, 1.025, (x, y, z) => { const k = (y + 1) / 2; return k > .62 || (x > -.3 && k > .45); }), OV, 0, Y, 0, { ol: .014 });
  for (const s of [1, -1]) { const a = HB.on(T, s * .35, .62, .01), b = HB.on(T, s * 1.0, .99, .006), c = HB.on(T, Math.PI - s * .4, .6, .01);
    L(torso, [a[0], a[1] + Y, a[2]], [b[0], b[1] + Y, b[2]], .011, .011, OVD, { ol: .005 }); L(torso, [b[0], b[1] + Y, b[2]], [c[0], c[1] + Y, c[2]], .011, .011, OVD, { ol: .005 });
    P(torso, sph(.009, 6, 4), 0xc9a24a, a[0] - .004, a[1] + Y, a[2], { ol: .004 }); }
  { const p = HB.on(T, 0, .5, .01); P(torso, box(.008, .045, .06), 0x284270, p[0], p[1] + Y, p[2], { ol: .006 }); }
  const star = []; for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? .4 : 1; star.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  { const p = HB.on(T, .55, .8, .006); const o = G(torso, p[0], p[1] + Y, p[2]); o.rotation.y = -.55 + Math.PI / 2;
    P(o, ext(star, .25, .05), 0xd4281e, 0, 0, 0, { s: [.02, .02, .02], ol: .005 }); L(o, [0, .015, 0], [0, .035, 0], .006, .006, 0xc9a24a, { ol: 0 }); }
  { const p = HB.on(T, -.45, .52, .012); P(torso, X3.plane(.05, .025), X3.label('300%', .5, .25, '#f0e6c0', '#b8241c'), p[0], p[1] + Y, p[2], { r: [0, -Math.PI / 2 - .45, 0], ol: 0 });
    P(torso, box(.054, .029, .004), 0x3a2a18, p[0] + .003, p[1] + Y, p[2] - .001, { r: [0, -Math.PI / 2 - .45, 0], ol: 0 }); }
  P(torso, cyl(T.hw * 1.05, T.hw * 1.05, .028, 18), 0x4a3420, 0, .01, 0, { s: [(T.d + .03) / T.hw, 1, 1], ol: .01 });
  for (const sd of ['L', 'R']) P(B['e' + sd], cyl(.044, .046, .035, 10), SH, 0, -.015, 0, { ol: .01 });                 // podwinięte rękawy
  for (const [a, k] of [[.3, .3], [-.7, .2]]) { const p = HB.on(T, a, k, .03); P(torso, sph(.02, 6, 4), 0x2a2a2a, p[0], p[1] + Y, p[2], { s: [.3, .6, 1], r: [0, -a, 0], ol: 0 }); }
  // --- twarz: szeroka szczęka z dołkiem, krzaczaste brwi, dumny uśmiech z zębami, smar, pot
  const ey = r * .98;
  HB.eye(head, -r * .9, ey, r * .38, r * .23, { lid: .45, lidC: SK }); HB.eye(head, -r * .92, ey, -r * .3, r * .2, { lid: .45, lidC: SK });
  HB.brow(head, [-r * .98, ey + r * .25, r * .14], [-r * .93, ey + r * .31, r * .6], r * .075, 0x3a2410);
  HB.brow(head, [-r * .98, ey + r * .25, -r * .06], [-r * .88, ey + r * .3, -r * .46], r * .07, 0x3a2410);
  P(head, sph(r * .24, 10, 8), 0xd89a74, -r * 1.06, r * .7, r * .05, { s: [1, .9, 1], ol: .01 });
  P(head, morph('przMouth', sph(1, 12, 8), v => { if (v.y > 0) v.y *= .3; }), 0x5a1a14, -r * .9, r * .36, r * .04, { s: [r * .3, r * .22, r * .5], ol: .008 });
  P(head, box(r * .1, r * .07, r * .62), 0xf6f0e0, -r * 1.05, r * .38, r * .04, { r: [0, .2, 0], ol: 0 });
  L(head, [-r * .85, r * .03, r * .02], [-r * .87, r * .14, r * .03], .003, .003, 0xb07a58, { ol: 0 });
  P(head, sph(r * .2, 8, 6), 0x3a3a3a, -r * .55, r * .62, r * .72, { s: [.4, .5, .3], ol: 0 });
  P(head, sph(r * .06, 6, 4), X3.glow(0xa8d8ff), r * .1, r * 1.3, r * .92, { s: [.7, 1.3, .7], ol: .004 });
  // kask z lampką i snopem światła
  const hm = G(head, r * .02, r * 1.4, 0); hm.rotation.z = -.08;
  P(hm, morph('przHelm', sph(1, 20, 12), v => { if (v.y < 0) v.y *= .1; }), 0xf0c020, 0, 0, 0, { s: [r * 1.13, r * .85, r * 1.08], ol: .018 });
  P(hm, tor(r * 1.12, r * .07, 4, 22), 0xd8a810, 0, 0, 0, { r: [Math.PI / 2, 0, 0], s: [1.06, 1, 1], ol: .01 });
  P(hm, box(r * 1.6, r * .14, r * .2), 0xd8a810, r * .1, r * .72, 0, { r: [0, 0, -.1], ol: 0 });
  P(hm, cyl(r * .2, r * .2, r * .2, 10, 'x'), 0x5a5a5a, -r * 1.12, r * .3, 0, { ol: .01 });
  P(hm, sph(r * .15, 8, 6), X3.glow(0xfff3a0), -r * 1.23, r * .3, 0, { s: [.5, 1, 1], ol: 0 });
  P(hm, morph('przBeam', new THREE.CylinderGeometry(.05, 1, 1, 12, 1, true), v => {}), X3.glow(0xfff0a0, { transparent: true, opacity: .12, depthWrite: false, side: THREE.DoubleSide }), -r * 2.3, r * .15, 0, { r: [0, 0, -Math.PI / 2 - .12], s: [r * .6, r * 2.2, r * .6], ol: 0 });
  // kilof
  const kf = G(B.hL, -.004, -.035, 0, 'pick');
  L(kf, [0, .07, 0], [0, -.36, 0], .013, .012, 0x8a5a30, { ol: .009 });
  P(kf, ext([[-.15, -.02], [-.06, .01], [0, .02], [.06, .01], [.15, -.02], [.06, -.005], [0, -.02], [-.06, -.005]], .022, .004, 1), 0x7a7a80, 0, -.36, 0, { ol: .01 });
  P(kf, cyl(.02, .02, .04, 8), 0x5a5a60, 0, -.36, 0, { ol: .007 });
  return B.root;
}, pose(P, st, t) {
  const sp = st.sp || .24, ph = t * 16 * sp;
  X3.walk(P, st, t, { amp: .4, lean: .06, bob: 1.3, eatArms: false });
  if (st.eat) { const k = Math.sin(t * 9);   // wali kilofem z góry, 300% normy
    P.armL.rotation.z = -1.4 - 1.5 * k; P.elbL.rotation.z = -.3 - .3 * k; P.handL.rotation.z = -.4 + .3 * k;
    P.armR.rotation.z = -1.2 - 1.2 * k; P.elbR.rotation.z = -.6; P.torso.rotation.z = -.12 - .18 * k; P.head.rotation.z = -.05;
  } else {   // kilof na ramieniu
    P.armL.rotation.z = -.35 + .05 * Math.sin(t * 3); P.elbL.rotation.z = -1.95; P.handL.rotation.z = 4.75;
    P.armR.rotation.z = st.walk ? -.4 * Math.sin(ph) : .05; P.elbR.rotation.z = -.4;
    P.head.rotation.z = .03;
  }
  P.head.rotation.y = .4;
} };

/* ---------- Sekretarz partii: okrągły jak beczka, brązowy garnitur, rząd orderów i złota gwiazda, siwa zaczeska, prostokątne okulary,
   podwójny podbródek; megafon przy ustach, uchwały w drugiej ręce. Kołysze się jak kaczka; przemowa = zielone krzyżyki (leczy). */
MODEL3D.sekretarz = { fitH: 1.0, build() {
  const { G, P, L, sph, box, rbox, cyl, cap, cone, tor, morph, ext } = X3;
  const SK = 0xe6b896, SU = 0x5a4632, SUD = 0x4a3826, PN = 0x3a2e22;
  const T = { sw: .11, hw: .14, d: .1, h: .3, belly: .095, bellyY: .38, slope: .06 };
  const B = HB.body({ key: 'sek', skin: SK, th: .17, sh: .16, legR: .05, pants: PN, shoe: 0x1a1a1a, torso: T, top: SU, ua: .12, fa: .11, armR: .038,
    cuff: 0xe8e4da, handL: 'fist', handR: 'fist', neck: { r: .05, h: .04 },
    head: { r: .145, y: -.015, sy: 1.0, sz: .98, skull: v => { if (v.y < -.2) { const k = Math.min(1, (-.2 - v.y) / .8); v.z *= 1 + .2 * k; v.x *= 1 + .1 * k; } } } });
  const { torso, head, hip } = B, r = B.hr, Y = -.035;
  P(torso, HB.jacket('sekJ', T, { sc: 1.05, xc: .3, w: .28, v: true }), SU, 0, Y, 0, { ol: .016 });
  HB.skirt(torso, .005, T.hw * 1.02, T.hw * 1.06, .07, SU, { d: .82, cut: .04 });
  P(torso, ext([[-.012, 0], [.012, 0], [.015, -.11], [0, -.13], [-.015, -.11]], .012, .003), 0x6a2a1a, -T.d - .03, .285, 0, { r: [0, Math.PI / 2, .25], ol: .006 });
  // ordery: baretki i medale w rzędzie, złota gwiazda
  for (let i = 0; i < 5; i++) { const p = HB.on(T, .32 + i * .17, .74 - (i % 2) * .02, .02); const o = G(torso, p[0], p[1] + Y, p[2]); o.rotation.y = -(.32 + i * .17);
    P(o, box(.006, .022, .016), [0xc42a20, 0x2a4fa0, 0xc9a24a, 0xc42a20, 0x3a8a4a][i], 0, .012, 0, { ol: .004 }); P(o, cyl(.011, .011, .005, 10, 'x'), i % 2 ? 0xd4af37 : 0xc0c4c8, -.002, -.008, 0, { ol: .004 }); }
  const star = []; for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? .4 : 1; star.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  { const p = HB.on(T, .5, .58, .02); const o = G(torso, p[0], p[1] + Y, p[2]); o.rotation.y = -.5 + Math.PI / 2; P(o, ext(star, .25, .05), 0xd4af37, 0, 0, 0, { s: [.022, .022, .022], ol: .005 }); }
  for (const k of [.2, .36]) { const p = HB.on(T, 0, k, .03); P(torso, sph(.008, 6, 4), 0x2a1a10, p[0], p[1] + Y, p[2], { ol: 0 }); }
  // --- twarz: podwójny podbródek, rumiane policzki, okulary prostokątne, siwa zaczeska i bokobrody
  P(head, sph(r * .55, 12, 10), SK, -r * .4, r * .1, 0, { s: [1.05, .6, 1.3], ol: .012 });
  P(head, sph(r * .45, 12, 10), 0xdcac88, -r * .3, -r * .05, 0, { s: [1, .5, 1.2], ol: .01 });
  const ey = r * 1.0, ez = [r * .38, -r * .3];
  HB.eye(head, -r * .9, ey, ez[0], r * .22, { lid: .52, lidC: SK, dy: -.1 }); HB.eye(head, -r * .92, ey, ez[1], r * .19, { lid: .52, lidC: SK, dy: -.1 });
  for (const zz of ez) { const g = G(head, -r * 1.04, ey, zz); P(g, X3.rbox(r * .04, r * .36, r * .48, r * .05), 0x1a1410, 0, 0, 0, { ol: 0 }); P(g, box(r * .05, r * .28, r * .4), 0xcfe6f4, -r * .005, 0, 0, { ol: 0 }); }
  P(head, box(r * .05, r * .06, r * .7), 0xffffff, -r * 1.09, ey + r * .08, ez[0] - r * .1, { r: [.6, 0, 0], s: [1, 1, .2], ol: 0 });
  for (const zz of ez) L(head, [-r * 1.0, ey + r * .1, zz + Math.sign(zz) * r * .24], [r * .05, ey + r * .15, Math.sign(zz) * r * .95], r * .025, r * .025, 0x1a1410, { ol: 0 });
  HB.brow(head, [-r * .98, ey + r * .3, r * .14], [-r * .93, ey + r * .26, r * .6], r * .06, 0x9a9a96);
  HB.brow(head, [-r * .98, ey + r * .3, -r * .06], [-r * .88, ey + r * .26, -r * .44], r * .055, 0x9a9a96);
  P(head, sph(r * .22, 10, 8), 0xe2a080, -r * 1.06, r * .7, r * .05, { s: [1.1, .95, .95], ol: .01 });
  for (const s of [1, -1]) P(head, sph(r * .2, 8, 6), 0xe88878, -r * .72, r * .58, s * r * .58, { s: [.5, .6, .6], ol: 0 });
  P(head, morph('sekHair', sph(1, 18, 12), v => { if (v.y < .35 - .7 * HB.sm(-.1, .8, v.x)) v.multiplyScalar(.85); if (v.x < -.2 && v.y > .3 && v.z < .4) v.y += .04; }), 0xb8b8b4, 0, r * .95, 0, { s: [r * 1.05, r * 1.06, r * 1.0], ol: .012 });
  for (let i = 0; i < 4; i++) P(head, tor(r * .9, r * .02, 3, 14, 1.4), 0x8a8a86, -r * .1 + i * r * .2, r * .95, 0, { r: [0, Math.PI / 2, .6], s: [1, 1.07, 1], ol: 0 });
  for (const s of [1, -1]) P(head, sph(r * .2, 8, 6), 0x9a9a96, -r * .1, r * .7, s * r * .9, { s: [.6, 1.2, .3], ol: .008 });
  const jaw = G(head, -r * .3, r * .32, 0, 'jaw');
  P(jaw, sph(r * .18, 10, 8), 0x5a1414, -r * .62, r * .02, r * .04, { s: [.45, .6, 1.25], ol: .008 });
  P(jaw, box(r * .06, r * .06, r * .26), 0xf2ead6, -r * .7, r * .08, r * .04, { ol: 0 });
  // megafon (L) i uchwały (R)
  const mg = G(B.hL, -.004, -.035, 0, 'mega');
  P(mg, cyl(.016, .016, .06, 8), 0x2a2a2a, 0, -.02, 0, { ol: .007 });
  P(mg, cyl(.07, .022, .17, 16, 'x'), 0xe8e4da, -.06, .04, 0, { ol: .012 });
  P(mg, cyl(.031, .031, .025, 14, 'x'), 0xc42a20, .02, .04, 0, { ol: .007 });
  P(mg, tor(.068, .009, 5, 18), 0xb8bcc0, -.145, .04, 0, { r: [0, Math.PI / 2, 0], ol: .006 }); P(mg, cyl(.06, .06, .005, 14, 'x'), 0x55585c, -.14, .04, 0, { ol: 0 });
  const pp = G(B.hR, -.01, -.04, 0, 'papers');
  P(pp, X3.rbox(.08, .1, .02, .004), 0xf4f0e4, -.02, -.035, 0, { ol: .009 });
  for (let i = 0; i < 4; i++) P(pp, box(.055, .004, .022), 0x9a9a9a, -.02, -.01 - i * .018, 0, { ol: 0 });
  P(pp, box(.06, .012, .022), 0xc42a20, -.02, .008, 0, { ol: 0 });
  // zielone krzyżyki (przemowa leczy) i fale z megafonu
  const hl = G(torso, -.32, T.h + .1, .05, 'heal'), gm = X3.glow(0x5ad06a);
  for (let i = 0; i < 3; i++) { const g = G(hl, -i * .06, i * .07, (i - 1) * .04); P(g, box(.012, .04, .012), gm, 0, 0, 0, { ol: .005 }); P(g, box(.04, .012, .012), gm, 0, 0, 0, { ol: .005 }); }
  return B.root;
}, pose(P, st, t) {
  const sp = st.sp || .18, ph = t * 16 * sp;
  X3.walk(P, st, t, { amp: .28, lean: -.04, bob: .8, eatArms: false });
  P.torso.rotation.x = st.walk ? -.08 * Math.sin(ph) : 0; P.hip.rotation.x = st.walk ? .06 * Math.sin(ph) : 0;   // kaczy chód
  P.jaw.rotation.z = st.talk ? .1 + .2 * Math.abs(Math.sin(t * 11)) : .04 + .03 * Math.sin(t * 3);
  if (st.eat) { const k = Math.sin(t * 9);   // wali megafonem
    P.armL.rotation.z = -1.5 - .8 * k; P.elbL.rotation.z = -.4 + .3 * k; P.handL.rotation.z = .8;
    P.torso.rotation.z = -.2 - .1 * k;
  } else { P.armL.rotation.z = -1.25 + (st.talk ? .06 * Math.sin(t * 5) : 0); P.elbL.rotation.z = -1.25; P.handL.rotation.z = -(P.armL.rotation.z + P.elbL.rotation.z) - .1; }
  P.armR.rotation.z = -.55; P.elbR.rotation.z = -1.3; P.handR.rotation.z = 1.2;
  const q = (t * .7) % 1; P.heal.position.y = P.heal.userData.y0 + q * .12; P.heal.position.x = P.heal.userData.x0 - q * .06; P.heal.scale.setScalar(Math.sin(q * Math.PI) * 1.1 + .05);
  P.head.rotation.z = -.05; P.head.rotation.y = .4;
} };

/* Lenin z brązu (boss): pomnik zszedł z cokołu — brąz z patyną i połyskiem, kawałki cokołu przyklejone do butów, ręka wyciągnięta
   przed siebie, kaszkiet w drugiej, gołąb na łysinie (kiwa łebkiem) i jego „pamiątki”. Pęknięcia: przeguby crk1* (hp<0.6) i crk2* (hp<0.3).
   W grze 1,7× wyższy (enemyHR), więc tu zwykła wysokość ≈ 1. Chód ciężki, tupie. */
MODEL3D.boss = { fitH: 1.0, build() {
  const { G, P, L, sph, box, rbox, cyl, cap, cone, tor, morph, ext } = X3;
  const B = leninBuild({ key: 'lenB', bronze: true }), { torso, head } = B, T = B.T, r = B.hr, Y = -.035;
  const PAT = 0x4aa07a, PAT2 = 0x5ab48a, HI = 0xe0a868;
  // patyna (zielone zacieki) i połysk brązu
  for (const [a, k, rr] of [[.5, .8, .03], [-.6, .45, .026], [1.3, .25, .024], [2.6, .7, .03], [.1, .15, .02], [-1.2, .85, .02]]) { const p = HB.on(T, a, k, .028); P(torso, sph(rr, 8, 6), a > 0 ? PAT : PAT2, p[0], p[1] + Y, p[2], { s: [.35, 1.4, 1], r: [0, -a, 0], ol: 0 }); }
  for (const [x, y, z, rr] of [[.4, 1.5, .6, .2], [-.85, .45, .5, .14], [.2, .6, -.85, .16], [.7, 1.1, -.5, .14]]) P(head, sph(r * rr, 8, 6), PAT, r * x, r * y, r * z, { s: [.5, 1.2, .5], ol: 0 });
  for (const s of [1, -1]) { const a = HB.on(T, s * .9, .75, .03), b = HB.on(T, s * .8, .25, .03); L(torso, [a[0], a[1] + Y, a[2]], [b[0], b[1] + Y, b[2]], .004, .004, HI, { ol: 0 }); }
  for (const sd of ['L', 'R']) { L(B['a' + sd], [-.03, -.02, .02], [-.03, -.11, .02], .005, .004, HI, { ol: 0 }); L(B['l' + sd], [-.04, -.03, .02], [-.035, -.17, .02], .005, .004, HI, { ol: 0 });
    // kawałek cokołu przyklejony do buta (z bolcem)
    P(B['k' + sd], X3.rbox(.2, .045, .12, .01), 0x8a8478, -.04, -.235, 0, { r: [0, sd === 'L' ? .1 : -.15, sd === 'L' ? .04 : -.03], ol: .014 });
    P(B['k' + sd], box(.06, .02, .05), 0x6a645a, .04, -.24, .03, { r: [0, .3, 0], ol: 0 }); P(B['k' + sd], cyl(.008, .008, .03, 6), 0x5a5a5a, -.07, -.2, .02, { ol: .005 }); }
  // pęknięcia
  const crack = (g, pts) => HB.line(g, pts, .0055, 0x2a1606);
  const ctp = (a, k) => { const p = HB.on(T, a, k, .03); return [p[0], p[1] + Y, p[2]]; };
  const chp = (u, v) => [-r * Math.cos(v) * Math.cos(u) * 1.02, r * .95 + r * 1.12 * Math.sin(v), r * Math.cos(v) * Math.sin(u) * .95];
  const c1t = G(torso, 0, 0, 0, 'crk1t'), c1h = G(head, 0, 0, 0, 'crk1h'), c2t = G(torso, 0, 0, 0, 'crk2t'), c2h = G(head, 0, 0, 0, 'crk2h');
  crack(c1t, [ctp(.25, .95), ctp(.4, .8), ctp(.3, .65), ctp(.5, .5), ctp(.42, .35)]); crack(c1t, [ctp(.4, .8), ctp(.6, .75)]);
  crack(c1h, [chp(.6, 1.2), chp(.5, .95), chp(.7, .75), chp(.6, .5)]);
  crack(c2t, [ctp(1.2, .9), ctp(1.0, .7), ctp(1.2, .5), ctp(.9, .3), ctp(1.1, .1)]); crack(c2t, [ctp(-.3, .7), ctp(-.15, .55), ctp(-.35, .4)]); crack(c2t, [ctp(1.0, .7), ctp(.8, .62)]);
  crack(c2h, [chp(1.3, 1.1), chp(1.1, .8), chp(1.3, .55), chp(1.15, .3)]); crack(c2h, [chp(.1, 1.3), chp(-.1, 1.05), chp(.05, .85)]);
  P(c2h, sph(r * .12, 6, 4), 0x3a2206, ...chp(1.1, .8), { s: [.5, 1, .5], ol: 0 });
  // gołąb na łysinie + „pamiątki”
  const pg = G(head, r * .1, r * 2.08, -r * .05, 'pigeon');
  P(pg, sph(.04, 12, 8), 0x9aa0a8, 0, .035, 0, { s: [1.3, .85, .9], ol: .01 });
  for (const s of [1, -1]) P(pg, sph(.03, 10, 6), 0x7e848c, .012, .04, s * .028, { s: [1.4, .6, .35], r: [s * .2, 0, -.15], ol: .008 });
  P(pg, ext([[0, 0], [.05, .015], [.055, -.01]], .03, .006), 0x6a7078, .04, .035, 0, { ol: .008 });
  for (const s of [1, -1]) L(pg, [-.005, .01, s * .012], [-.008, -.005, s * .014], .004, .003, 0xd07a4a, { ol: 0 });
  const ph = G(pg, -.035, .06, 0, 'pgHead');
  P(ph, sph(.022, 10, 8), 0x8c929a, 0, .015, 0, { ol: .008 }); P(ph, sph(.016, 8, 6), 0x6ac0a0, .008, -.005, 0, { s: [1, .8, 1.2], ol: 0 });
  P(ph, cone(.006, .02, 6), 0xe0a060, -.025, .014, 0, { r: [0, 0, Math.PI / 2], ol: .004 });
  for (const s of [1, -1]) P(ph, sph(.005, 6, 4), 0xd04a10, -.012, .022, s * .016, { ol: 0 });
  P(head, sph(r * .12, 8, 6), 0xf0f0e6, r * .5, r * 1.8, r * .45, { s: [1, .4, .8], ol: .006 });
  { const p = HB.on(T, 1.6, .97, .02); P(torso, sph(.016, 8, 6), 0xf0f0e6, p[0], p[1] + Y, p[2], { s: [1, .5, 1], ol: .005 }); }
  return B.root;
}, pose(P, st, t) {
  const sp = st.sp || .085, ph = t * 16 * sp, hp = st.hp ?? 1;
  X3.walk(P, st, t, { amp: .3, lean: .1, bob: 2, eatArms: false });
  P.kneeL.rotation.z *= .6; P.kneeR.rotation.z *= .6;
  if (st.walk) P.hip.position.y = P.hip.userData.y0 - .012 * Math.abs(Math.sin(ph));   // ciężki krok w dół
  hbT(P, 'crk1t', hp < .6); hbT(P, 'crk1h', hp < .6); hbT(P, 'crk2t', hp < .3); hbT(P, 'crk2h', hp < .3);
  P.jaw.rotation.z = st.talk ? .08 + .1 * Math.abs(Math.sin(t * 7)) : 0;
  // ręka wyciągnięta przed siebie jak na cokole; przy gryzieniu tupie i wali wyciągniętą ręką
  const k = st.eat ? Math.max(0, Math.sin(t * 9)) : 0;
  P.armR.rotation.z = -2.2 + .04 * Math.sin(t * 1.5) + (st.eat ? .9 * k : 0); P.elbR.rotation.z = -.08; P.handR.rotation.z = .5;
  P.armL.rotation.z = -.15; P.elbL.rotation.z = -.7;
  if (st.eat) { P.legL.rotation.z = -.7 * k; P.kneeL.rotation.z = .9 * k; P.torso.rotation.z = -.2 - .15 * k; }
  P.head.rotation.z = -.12; P.head.rotation.y = .3;
  P.pgHead.position.x = P.pgHead.userData.x0 - .012 * Math.max(0, Math.sin(t * 6.4)); P.pgHead.rotation.z = .3 * Math.max(0, Math.sin(t * 6.4));
  P.pigeon.rotation.y = -.5 + .4 * Math.sin(t * .7);
} };

/* ---------- Zdzichu — egzorcysta (bohater): krępy dziadek, wymięty kaszkiet, siwe kosmyki, krzaczaste białe brwi, nos-pomidor,
   sumiaste wąsy i biała broda do piersi; zielona kurtka z łatą, pas, czerwona stuła ze złotymi krzyżykami. Na plecach beczka „XXX”
   z miedzianym kotłem, wężownicą i manometrem; wąż biegnie po ręce do kropidła. W drugiej ręce flaszka święconej.
   Pozy: st.seat (siedzi na Ursusie, ręce na kierownicy), st.scared (ręce w górze, usta otwarte), st.walk, stoi i kropi. */
MODEL3D.dziad = { fitH: 1.05, build() {
  const { G, P, L, sph, box, rbox, cyl, cap, cone, tor, morph, ext, lathe } = X3;
  const SK = 0xe0a07a, JK = 0x4a5a3e, JKD = 0x3c4a32, PN = 0x3c3a34, BK = 0x1c1c1a, WH = 0xeeebe2, WHD = 0xc8c4b8, RD = 0xc42a20, GD = 0xe8c050;
  const T = { sw: .125, hw: .125, d: .1, h: .28, belly: .05, slope: .05, hunch: .015 };
  const B = HB.body({ key: 'dz', skin: SK, th: .19, sh: .18, legR: .05, pants: PN, boot: BK, shoe: BK, torso: T, top: JK, ua: .125, fa: .12, armR: .042,
    cuff: JKD, handL: 'fist', handR: 'fist', handS: 1.15, neck: { r: .045, h: .05 },
    head: { r: .145, y: -.005, sy: 1.0, sz: .96, skull: v => { if (v.y < -.2) v.z *= 1 + .12 * Math.min(1, -v.y); } } });
  const { torso, head, hip } = B, r = B.hr, Y = -.035;
  // kurtka: poły, guziki, kieszenie, łata ze ściegiem, pas z klamrą
  HB.skirt(torso, .0, T.hw * 1.04, T.hw * 1.1, .07, JK, { d: .85, cut: .035 });
  for (const k of [.35, .55, .75]) { const p = HB.on(T, 0, k, .004); P(torso, sph(.009, 6, 4), 0x2a2a1e, p[0], p[1] + Y, p[2], { ol: .004 }); }
  { const p = HB.on(T, .75, .55, .004); P(torso, box(.01, .055, .055), 0x6a7a50, p[0], p[1] + Y, p[2], { r: [0, -.75, 0], ol: .007 });
    for (let i = 0; i < 4; i++) P(torso, box(.004, .012, .003), 0xe8dcb0, p[0] - .006, p[1] + Y + .03, p[2] - .02 + i * .013, { r: [0, -.75, 0], ol: 0 }); }
  { const p = HB.on(T, -.6, .35, .004); P(torso, box(.012, .05, .06), JKD, p[0], p[1] + Y, p[2], { r: [0, .6, 0], ol: .007 }); }
  P(torso, cyl(T.hw * 1.05, T.hw * 1.05, .03, 18), 0x3a2a18, 0, .015, 0, { s: [(T.d + .045) / T.hw, 1, 1], ol: .01 });
  P(torso, rbox(.012, .04, .045, .005), 0xb8a050, -T.d - .045, .015, 0, { ol: .006 });
  // stuła: dwa czerwone pasy spod brody z krzyżykami i frędzlami
  for (const s of [1, -1]) { const a = HB.on(T, s * .3, .97, .014), b = HB.on(T, s * .22, .2, .05);
    const g = G(torso, 0, 0, 0); P(g, X3.rbox(.012, a[1] - b[1] + .02, .032, .005), RD, (a[0] + b[0]) / 2 - .008, (a[1] + b[1]) / 2 + Y, (a[2] + b[2]) / 2, { r: [0, 0, Math.atan2(a[0] - b[0], a[1] - b[1]) * -1], ol: .007 });
    L(g, [b[0] - .016, b[1] + Y + .05, b[2] - .009], [b[0] - .016, b[1] + Y + .015, b[2] - .009], .003, .003, GD, { ol: 0 }); L(g, [b[0] - .016, b[1] + Y + .04, b[2] - .02], [b[0] - .016, b[1] + Y + .04, b[2] + .002], .003, .003, GD, { ol: 0 });
    P(g, box(.014, .012, .034), GD, b[0] - .008, b[1] + Y - .012, b[2], { ol: .004 }); }
  // szelki aparatury
  for (const s of [1, -1]) { const a = HB.on(T, s * 1.25, .98, .008), b = HB.on(T, s * 1.4, .25, .008); L(torso, [a[0], a[1] + Y, a[2]], [b[0], b[1] + Y, b[2]], .012, .012, 0x6a4a2a, { ol: .006 }); }
  // --- aparatura na plecach: beczka, obręcze, „XXX”, miedziany kocioł, wężownica, manometr, kranik
  const ap = G(torso, T.d + .1, .13, 0, 'barrel');
  P(ap, lathe([[0, -.13], [.085, -.13], [.1, -.06], [.104, 0], [.1, .06], [.085, .13], [0, .13]], 16), 0x8a5a30, 0, 0, 0, { ol: .016 });
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; L(ap, [Math.cos(a) * .086, -.125, Math.sin(a) * .086], [Math.cos(a) * .086, .125, Math.sin(a) * .086], .003, .003, 0x5e3c1e, { ol: 0 }); }
  for (const y of [-.085, .085]) P(ap, tor(.098, .009, 4, 18), 0x5a5a5a, 0, y, 0, { r: [Math.PI / 2, 0, 0], ol: .006 });
  const xl = X3.label('XXX', .6, .3, '#f4e7c9', '#2a1608');
  P(ap, X3.plane(.08, .04), xl, -.03, 0, .1, { r: [0, -.3, 0], ol: 0 });
  P(ap, lathe([[0, 0], [.07, 0], [.085, .04], [.07, .08], [.03, .1], [.012, .11], [0, .11]], 14), 0xc8703a, 0, .13, 0, { ol: .014 });
  P(ap, sph(.03, 8, 6), 0xffc896, -.04, .2, .04, { s: [.4, 1, .6], ol: 0 });
  for (let i = 0; i < 3; i++) P(ap, tor(.03, .007, 5, 12), 0xc8703a, .0, .25 + i * .022, -.03, { r: [Math.PI / 2 + .2, 0, 0], ol: .005 });
  L(ap, [0, .24, -.03], [-.04, .3, -.08], .007, .006, 0xc8703a, { ol: .005 });
  const mn = G(ap, -.07, .18, .06); mn.rotation.y = -.9;
  P(mn, cyl(.026, .026, .012, 12, 'z'), 0xf2efe6, 0, 0, 0, { ol: .007 }); P(mn, box(.003, .02, .004), 0xc42a20, 0, .006, .008, { r: [0, 0, -.6], ol: 0 });
  P(ap, cyl(.012, .012, .03, 8, 'z'), 0x8a8a8a, -.06, -.1, .07, { r: [0, .6, 0], ol: .006 });
  // wąż: z kranika do barku, dalej po ramieniu i przedramieniu do kropidła (przechodzi przez stawy, więc się nie rwie)
  const ho = 0x34342e, ar = .045;
  { const tap = [T.d + .1 - .06, .03, .1], sh = [0, T.h - .045, T.sw + ar];
    HB.line(torso, [tap, [T.d + .02, -.04, .15], [.02, .05, T.sw + .06], [-.01, .15, T.sw + .06], sh], .011, ho, .006); }
  HB.line(B.aL, [[0, 0, ar], [-.02, -.06, ar + .004], [0, -.125, ar]], .011, ho, .006);
  HB.line(B.eL, [[0, 0, ar], [-.025, -.06, ar - .004], [-.01, -.11, ar - .012], [-.005, -.135, .03]], .011, ho, .006);
  // kropidło (w bliższej dłoni): rączka w przedłużeniu przedramienia, dziurkowana kula
  const kr = G(B.hL, -.004, -.035, 0, 'kropidlo');
  L(kr, [0, .03, 0], [0, -.27, 0], .009, .009, 0x6a4a2a, { ol: .007 });
  P(kr, cyl(.014, .014, .03, 8), 0x9a9aa0, 0, -.26, 0, { ol: .006 });
  P(kr, sph(.036, 12, 10), 0xb8bcc0, 0, -.3, 0, { ol: .01 });
  for (let i = 0; i < 7; i++) { const a = i * 2.4, b = .5 + (i % 3) * .5; P(kr, sph(.006, 5, 4), 0x3a3a3a, Math.cos(a) * Math.sin(b) * .035, -.3 - Math.cos(b) * .035, Math.sin(a) * Math.sin(b) * .035, { ol: 0 }); }
  const sp = G(kr, 0, -.3, 0, 'spray'), wg = X3.glow(0x9ccaff), gg = X3.glow(0xfff0a0);
  for (let i = 0; i < 9; i++) { const a = -.8 + i * .2, d = .07 + (i % 3) * .05; P(sp, sph(.009 + (i % 2) * .004, 6, 4), i % 4 === 3 ? gg : wg, -Math.sin(a) * d * .5, -d, Math.cos(a) * d * .4 - .02, { s: [1, 1.5, 1], ol: 0 }); }
  // flaszka święconej (dalsza ręka)
  const fb = G(B.hR, -.004, -.035, 0, 'bottle');
  P(fb, cyl(.026, .026, .07, 10), 0xcfe8f4, 0, -.025, 0, { ol: .009 }); P(fb, cyl(.01, .01, .035, 8), 0xcfe8f4, 0, .025, 0, { ol: .007 }); P(fb, cyl(.012, .012, .012, 8), 0xa0703a, 0, .045, 0, { ol: .005 });
  P(fb, box(.01, .03, .003), 0xe8c050, 0, -.025, .027, { ol: 0 }); P(fb, box(.022, .008, .003), 0xe8c050, 0, -.02, .027, { ol: 0 });
  // --- głowa: broda do piersi, wąsy, nos-pomidor, krzaczaste brwi, zmrużone oczy, kaszkiet, siwe kosmyki
  const ey = r * 1.02;
  HB.eye(head, -r * .9, ey, r * .38, r * .22, { lid: .62, tilt: -.1, lidC: SK, dz: -.05 }); HB.eye(head, -r * .92, ey, -r * .3, r * .19, { lid: .62, tilt: .1, lidC: SK, dz: -.05 });
  for (const [z, s] of [[r * .38, 1], [-r * .3, -1]]) P(head, morph('dzBrow', sph(1, 10, 8), v => { v.y *= .55; if (v.y > 0) v.y += .25 * Math.abs(v.z); }), WH, -r * .95, ey + r * .27, z + s * r * .05, { s: [r * .12, r * .14, r * .26], r: [s * .25, 0, 0], ol: .008 });
  P(head, sph(r * .3, 12, 10), 0xe0564a, -r * 1.1, r * .72, r * .06, { s: [1, .95, 1.02], ol: .012 });
  P(head, sph(r * .07, 6, 4), 0xffffff, -r * 1.32, r * .84, r * .14, { ol: 0 });
  P(head, morph('dzBeard', sph(1, 16, 14), v => { if (v.y < 0) { v.y *= 1.9; v.x -= .35 * v.y * v.y * .5; v.z *= 1 + .25 * v.y; } if (v.y > .3) v.y = .3 + (v.y - .3) * .4; }), WH, -r * .45, r * .32, 0, { s: [r * .62, r * .55, r * .82], ol: .016 });
  for (const [x, y, z] of [[-.95, .2, .3], [-.9, -.1, .05], [-.8, -.4, .2], [-1.0, .1, -.2], [-.7, -.5, -.1]]) L(head, [r * x, r * y, r * z], [r * (x + .02), r * (y - .22), r * (z + .02)], .003, .002, WHD, { ol: 0 });
  for (const s of [1, -1]) P(head, morph('dzMust', sph(1, 12, 8), v => { if (v.z > 0) { v.y -= .5 * v.z * v.z; } }), 0xf4f2ec, -r * 1.0, r * .5, s * r * .24 + r * .05, { s: [r * .18, r * .13, r * .32], r: [s * .3, 0, 0], ol: .01 });
  const mo = G(head, -r * .97, r * .32, r * .05, 'mouth');
  P(mo, sph(r * .12, 10, 8), 0x5a1a14, 0, 0, 0, { s: [.5, 1, 1.4], ol: .006 });
  P(head, sph(r * .5, 12, 8), 0xdcd8ce, r * .55, r * .82, 0, { s: [.8, .55, 1.65], ol: .01 });
  const cp = G(head, r * .02, r * 1.7, 0); cp.rotation.z = .06;
  P(cp, morph('dzCap', sph(1, 18, 12), v => { if (v.y < 0) v.y *= .25; if (v.x < 0) v.x *= 1 + .2 * Math.max(0, v.y); v.y += .06 * Math.sin(v.x * 7) * Math.max(0, v.y); }), 0x3d3934, 0, 0, 0, { s: [r * 1.13, r * .52, r * 1.04], ol: .016 });
  P(cp, morph('dzBrim', sph(1, 14, 8), v => { v.y *= .14; if (v.x > 0) v.x *= .2; }), 0x2a2724, -r * .82, -r * .07, 0, { s: [r * .58, r, r * .8], r: [0, 0, .22], ol: .012 });
  L(cp, [-r * .4, r * .38, -r * .4], [r * .3, r * .48, r * .2], r * .025, r * .025, 0x55504a, { ol: 0 });
  P(cp, sph(r * .08, 6, 4), 0x2a2724, r * .05, r * .52, 0, { ol: .006 });
  return B.root;
}, pose(P, st, t) {
  hbT(P, 'spray', false); P.mouth.scale.set(1, 1, 1); P.torso.rotation.x = 0; P.hip.rotation.x = 0; P.head.rotation.y = .3;
  P.handL.rotation.z = 0; P.handR.rotation.z = 0; P.head.rotation.x = 0;
  if (st.seat) {   // na Ursusie: nogi do przodu, ręce na kierownicy
    P.legL.rotation.z = P.legR.rotation.z = -1.45; P.kneeL.rotation.z = P.kneeR.rotation.z = 1.5; P.hip.position.y = P.hip.userData.y0;
    P.armL.rotation.z = -1.05; P.armR.rotation.z = -.95; P.elbL.rotation.z = P.elbR.rotation.z = -.55; P.handL.rotation.z = 1.2;
    P.torso.rotation.z = .05; P.head.rotation.z = .05 * Math.sin(t * 2); return;
  }
  if (st.scared) {   // ręce w górze, broda trzęsie się, usta otwarte
    X3.walk(P, { walk: false }, t); const q = .03 * Math.sin(t * 40);
    P.armL.rotation.z = -2.9 + q; P.armR.rotation.z = -2.7 - q; P.elbL.rotation.z = P.elbR.rotation.z = -.3;
    P.torso.rotation.z = .15; P.head.rotation.z = .12 + q; P.mouth.scale.set(1.2, 2.2, 1.2); return;
  }
  X3.walk(P, st, t, { amp: .45, lean: .05, bob: 1.2, eatArms: false });
  if (st.walk) { const s = Math.sin(t * 16 * (st.sp || .4));
    P.armL.rotation.z = -.5 + .2 * s; P.elbL.rotation.z = -.6; P.handL.rotation.z = .2;
    P.armR.rotation.z = -.35 * s; P.elbR.rotation.z = -.5; P.head.rotation.z = .04 * s;
  } else {   // stoi i kropi: zamach w górę, machnięcie w przód, święcona leci
    const c = (t % 2.8) / 2.8, e = X3.ease; let a, el;
    if (c < .3) { const k = e(c / .3); a = -.7 - 1.6 * k; el = -.5 - .4 * k; }
    else if (c < .4) { const k = Math.pow((c - .3) / .1, .6); a = -2.3 + 1.4 * k; el = -.9 + .8 * k; }
    else { const k = e((c - .4) / .6); a = -.9 + .2 * k; el = -.1 - .4 * k; }
    P.armL.rotation.z = a; P.elbL.rotation.z = el; hbT(P, 'spray', c > .36 && c < .62);
    if (P.spray.visible) P.spray.scale.setScalar(.6 + (c - .36) * 4);
    P.armR.rotation.z = -.35 + .03 * Math.sin(t * 2.2); P.elbR.rotation.z = -.5;
    P.torso.rotation.z = -.05 - (c > .3 && c < .45 ? .08 : 0); P.head.rotation.z = -.04;
  }
} };
