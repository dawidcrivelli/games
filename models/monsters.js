// Wielkie stwory do gier o potworach: jaszczur-kaiju na dwóch nogach z płytami na grzbiecie, tyranozaur, triceratops.
// Skóra to gładkie powłoki rozpięte na przekrojach (monLoft), nie sklejone kule; brzuch, grzbiet i pręgi malowane w wierzchołkach.
// buildMonster(kind) → m = { g, kind, S, H, R, quad, mouth, P:{ hips, head, jaw, arms[], legs[], tail[], lids }, a:{…stan ruchu} }
//   kind: 'lizard' | 'rex' | 'tri'; przód +Z, stopy na y = 0; H wysokość, R promień zderzeń (metry), mouth — pysk w układzie głowy.
// monsterAct(m, gest) — 'punch' | 'bite' | 'ram' | 'stomp' | 'roar' | 'spit' | 'fart' | 'flinch' | 'cheer' | 'eat' | 'kick' | 'spin' (obrót wokół osi robi gra) | 'fire'; zwraca czas do uderzenia (s).
// monsterAnim(m, dt, walk) — co klatkę: chód (walk −1…1) z kolanami, oddech, ogon, mruganie, gest; m.a.step = true w klatce, gdy stopa stawia krok;
//   m.a.sleep = true — przysiada i śpi; m.a.look — obrót głowy w bok (rad, ±MON_LOOK).
// wymaga: lib/3d/three.js, lib/common/math.js (clamp), lib/3d/shapes.js (ell, cone, bakeVC, K, propMat)
'use strict';
const MON_ACTS = { punch:[.5, .45], bite:[.55, .5], ram:[.6, .45], stomp:[.6, .6], roar:[1.3, .25], spit:[.4, .3], fart:[1.1, .3], flinch:[.6, .5], cheer:[2.4, .5], eat:[1.5, .3], kick:[.5, .45], spin:[.8, .5], fire:[1.2, .3] };      // gest: [czas, chwila uderzenia 0–1]
const MON_LOOK = .6, MON_UP = new T.Vector3(0, 1, 0), MON_FW = new T.Vector3(0, 0, 1), MON_DN = new T.Vector3(0, -1, 0);

// powłoka na przekrojach wzdłuż krzywej. rings: [[x, y, z, rx, ra, rb], …] — środek, promień w bok, promień po stronie „ref" i po przeciwnej
// (krótszy wpis: ra = rb = rx). Między przekrojami krzywa Catmulla-Roma (sub odcinków). paint(d, v, p) → kolor: d kierunek od osi, v 0…1 wzdłuż.
function monLoft(par, rings, paint, ref, seg, sub) {
  ref = ref || MON_UP; seg = seg || 14; sub = sub || 3; const n = rings.length, Q = rings.map(r => [r[0], r[1], r[2], r[3], r[4] === undefined ? r[3] : r[4], r[5] === undefined ? (r[4] === undefined ? r[3] : r[4]) : r[5]]);
  const cr = (a, b, c, d, t) => .5*(2*b + (c - a)*t + (2*a - 5*b + 4*c - d)*t*t + (3*b - a - 3*c + d)*t*t*t), q = k => Q[clamp(k, 0, n - 1)], R = [];
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < sub; j++) R.push([0, 1, 2, 3, 4, 5].map(c => cr(q(i - 1)[c], q(i)[c], q(i + 1)[c], q(i + 2)[c], j/sub)));
  R.push(Q[n - 1]);
  const pos = [], col = [], idx = [], t = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3(), p = new T.Vector3(), N = R.length;
  for (let i = 0; i < N; i++) { const r = R[i], r0 = R[Math.max(0, i - 1)], r1 = R[Math.min(N - 1, i + 1)];
    t.set(r1[0] - r0[0], r1[1] - r0[1], r1[2] - r0[2]).normalize(); a.crossVectors(ref, t).normalize(); b.crossVectors(t, a);
    for (let j = 0; j < seg; j++) { const th = j/seg*Math.PI*2, c = Math.cos(th), s = Math.sin(th); d.copy(a).multiplyScalar(c).addScaledVector(b, s);
      p.set(r[0], r[1], r[2]).addScaledVector(a, c*Math.max(0, r[3])).addScaledVector(b, s*Math.max(0, s > 0 ? r[4] : r[5])); pos.push(p.x, p.y, p.z); const k = paint(d, i/(N - 1), p); col.push(k.r, k.g, k.b); } }
  [0, N - 1].forEach(i => { pos.push(R[i][0], R[i][1], R[i][2]); const k = paint(d.copy(t).multiplyScalar(i ? 1 : -1), i ? 1 : 0, p.set(R[i][0], R[i][1], R[i][2])); col.push(k.r, k.g, k.b); });
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < seg; j++) { const j1 = (j + 1) % seg, v0 = i*seg + j, v1 = i*seg + j1, w0 = v0 + seg, w1 = v1 + seg; idx.push(v0, v1, w0, v1, w1, w0); }
  for (let j = 0; j < seg; j++) { const j1 = (j + 1) % seg; idx.push(N*seg, j1, j, N*seg + 1, (N - 1)*seg + j, (N - 1)*seg + j1); }
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); G.setAttribute('color', new T.Float32BufferAttribute(col, 3)); G.setIndex(idx); G.computeVertexNormals();
  const m = new T.Mesh(G, propMat); par.add(m); return m;
}
// przekrój w miejscu, gdzie współrzędna c (1 = y, 2 = z) ma wartość v (liniowo między wpisami)
function monAt(rings, c, v) {
  for (let i = 0; i < rings.length - 1; i++) { const a = rings[i], b = rings[i + 1]; if ((v - a[c])*(v - b[c]) <= 0 && a[c] !== b[c]) { const u = (v - a[c])/(b[c] - a[c]); return a.map((q, k) => q + (b[k] - q)*u); } }
  return (Math.abs(v - rings[0][c]) < Math.abs(v - rings[rings.length - 1][c]) ? rings[0] : rings[rings.length - 1]).slice();
}
// malarz skóry: brzuch po stronie wektora belly, grzbiet ciemniejszy (stripes > 0: pręgi w poprzek), ribs — prążki na brzuchu; drobna nierówność koloru = łuski
function monSkin(C, belly, stripes, ribs) {
  const c = new T.Color();
  return (d, v, p) => { const bl = d.dot(belly), n = Math.sin(p.x*91.7 + p.y*47.3 + p.z*73.1)*43758.5, j = .95 + .1*(n - Math.floor(n)); c.copy(C.skin.color);
    if (bl < -.3) c.lerp(C.dark.color, clamp((-bl - .3)/.45, 0, 1)*(stripes ? .25 + .75*Math.max(0, Math.sin(v*stripes)) : .7));
    c.lerp(C.belly.color, clamp((bl - .3)/.3, 0, 1)); if (ribs && bl > .6 && Math.sin(v*ribs) > .72) c.multiplyScalar(.86); return c.multiplyScalar(j); };
}
const monFlat = K0 => { const c = new T.Color(); return (d, v) => c.copy(K0.color).multiplyScalar(.82 + .25*v); };      // jeden kolor, jaśniejszy ku końcowi (rogi, pazury)
const monMirror = (rings, s) => rings.map(r => [r[0]*s].concat(r.slice(1)));
// część ciała: przegub (Group) w punkcie x, y, z rodzica; bryły zbudowane przez build(g) sklejone w jedną siatkę z kolorami
function monPart(par, x, y, z, build) {
  const p = new T.Group(), tmp = new T.Group(); p.position.set(x, y, z); build(tmp);
  const m = new T.Mesh(bakeVC(tmp, 0), propMat); m.castShadow = true; p.add(m); par.add(p); p.userData.p0 = p.position.clone(); return p;
}
const monDown = m => { m.rotation.x = Math.PI; return m; }, monFwd = m => { m.rotation.x = Math.PI/2; return m; };
// oko patrzące w stronę dir: białko, tęczówka, źrenica, błysk — wszystko na powierzchni gałki; powieka osobno (mruganie, sen)
function monEye(g, lids, x, y, z, r, dir, C) {
  [g, lids.g].forEach((par, k) => { const e = new T.Group(); e.position.set(x, y, z); par.add(e); e.lookAt(x + dir[0], y + dir[1], z + dir[2]);
    if (k) { ell(r*1.16, r*1.16, r*1.16, lids.c, 0, 0, r*.1, e, 12); return; }
    ell(r, r, r, C.WH, 0, 0, 0, e, 14); ell(r*.64, r*.64, r*.3, C.IR, 0, 0, r*.76, e, 12); ell(r*.36, r*.42, r*.22, C.BK, 0, 0, r*.93, e, 10); ell(r*.13, r*.13, r*.08, C.WH, r*.2, r*.24, r*1.1, e, 6); });
}
// zęby wzdłuż krawędzi szczęki: po n na stronę między z0 i z1; up = 1 dolne (ostrzem w górę), −1 górne
function monTeeth(g, rings, z0, z1, n, len, up, WH) {
  for (let i = 0; i < n; i++) { const z = z0 + (z1 - z0)*i/(n - 1), r = monAt(rings, 2, z), L = len*(i % 2 ? .72 : 1);
    [-1, 1].forEach(s => { const c = cone(len*.3, 0, L, WH, s*r[3]*.8, up > 0 ? r[1] + r[4]*.55 + L*.35 : r[1] - r[5]*.58 - L*.35, z, g, 5); if (up < 0) c.rotation.x = Math.PI; }); }
}
// płyta grzbietowa: postrzępiony liść w płaszczyźnie YZ; pitch < 0 pochyla ją do tyłu
let monPlateGeo = null;
function monPlate(par, mat, x, y, z, s, pitch) {
  if (!monPlateGeo) { const sh = new T.Shape(); [[-.5, 0], [-.62, .42], [-.34, .4], [-.4, .9], [-.1, .74], [0, 1.3], [.12, .78], [.42, .86], [.32, .42], [.6, .4], [.5, 0]].forEach((q, i) => i ? sh.lineTo(q[0], q[1]) : sh.moveTo(q[0], q[1]));
    monPlateGeo = new T.ExtrudeGeometry(sh, { depth:.16, bevelEnabled:false }); monPlateGeo.translate(0, -.12, -.08); }
  const m = new T.Mesh(monPlateGeo, mat); m.position.set(x, y, z); m.rotation.set(pitch, Math.PI/2, 0); m.scale.setScalar(s); par.add(m); return m;
}
// noga z trzema przegubami: biodro (zwracane), kolano i kostka w userData; thigh/shin — przekroje, kneeAt/ankleAt — [x, y, z] w układzie rodzica
function monLimb(par, x, y, z, thigh, kneeAt, shin, ankleAt, paint, footFn) {
  const hip = monPart(par, x, y, z, g => monLoft(g, thigh, paint, MON_FW, 12)), knee = monPart(hip, kneeAt[0], kneeAt[1], kneeAt[2], g => monLoft(g, shin, paint, MON_FW, 12));
  hip.userData.knee = knee; hip.userData.foot = monPart(knee, ankleAt[0], ankleAt[1], ankleAt[2], footFn); hip.userData.k = kneeAt; hip.userData.an = ankleAt; return hip;
}
// ogon: łańcuch przegubów; lens — długości członów, rad — promienie na stykach (o jeden więcej); deco(g, k, r, L) dokłada kolce
function monTail(par, x, y, z, lens, rad, paint, deco) {
  let p = par, px = x, py = y, pz = z;
  return lens.map((L, k) => { const r0 = rad[k], r1 = rad[k + 1];
    p = monPart(p, px, py, pz, g => { monLoft(g, [[0, 0, r0*.45, r0*.6, r0*.6, r0*.5], [0, 0, 0, r0, r0, r0*.85], [0, 0, -L/2, (r0 + r1)/2, (r0 + r1)/2, (r0 + r1)*.42], [0, 0, -L, r1, r1, r1*.85]], paint, MON_UP, 12); if (deco) deco(g, k, r0, L); });
    px = 0; py = 0; pz = -L; return p; });
}
function buildMonster(kind) {
  const g = new T.Group(), P = { arms:[], legs:[], tail:[] }, EY = { WH:K(0xfffdf2), BK:K(0x16161a), IR:K(0xf2b01e) }, WH = EY.WH, BK = EY.BK, PK = K(0xe8707f), RD = K(0x9c2f3d), IV = K(0xefe4c4);
  const lids = { g:new T.Group(), c:null }; let S, H, R, quad = false, mouth, sq, tailAt, tailLen, tailRad;
  if (kind === 'lizard') {                           // kaiju: stoi prosto, masywne uda, ciężki ogon na ziemi, trzy rzędy płyt na grzbiecie
    const C = { skin:K(0x4a9a52), dark:K(0x2b6440), belly:K(0xdfe3a6), plate:K(0xff8a3d), claw:K(0xf4ead0) }; lids.c = C.dark; S = 2; H = 15.6; R = 3.4; sq = [-1.15, 2];
    const front = monSkin(C, MON_FW, 0, 34), down = monSkin(C, MON_DN), limb = monSkin({ skin:C.skin, dark:C.dark, belly:C.skin }, MON_FW);
    const torso = [[0, -1.05, -.15, .5], [0, -.5, -.1, 1.35, 1.2, 1.25], [0, .3, 0, 1.6, 1.45, 1.3], [0, 1.2, .1, 1.55, 1.4, 1.2], [0, 2, .25, 1.3, 1.15, 1.05], [0, 2.7, .45, 1, .85, .85], [0, 3.3, .7, .74, .66, .7], [0, 3.85, .95, .6, .55, .56]];
    P.hips = monPart(g, 0, 3.3, 0, b => { monLoft(b, torso, front, MON_FW, 18);
      for (let i = 0; i < 7; i++) { const y = -.3 + i*.6, r = monAt(torso, 1, y), s = .5 + .62*Math.sin((i + .6)/7.4*Math.PI); monPlate(b, C.plate, 0, y, r[2] - r[5]*.92, s, -1.15);
        if (i > 0 && i < 6) [-1, 1].forEach(q => monPlate(b, C.plate, q*r[3]*.42, y - .25, r[2] - r[5]*.84, s*.55, -1.15)); } });
    const skull = [[0, .1, -.7, .3], [0, .25, -.3, .72, .62, .5], [0, .3, .3, .8, .62, .45], [0, .2, .9, .68, .45, .3], [0, .1, 1.5, .55, .36, .22], [0, .02, 1.95, .42, .28, .18], [0, -.02, 2.15, .18, .12, .1]];
    P.head = monPart(P.hips, 0, 3.7, .9, b => { monLoft(b, skull, down, MON_UP, 16); monTeeth(b, skull, .75, 1.95, 7, .26, -1, WH); ell(.4, .08, .8, RD, 0, -.1, 1, b, 8);
      [-1, 1].forEach(s => { const br = ell(.34, .13, .4, C.dark, s*.5, .8, .5, b, 8); br.rotation.set(.25, 0, -s*.5); ell(.07, .05, .06, BK, s*.2, .27, 2.02, b, 6); monEye(b, lids, s*.55, .5, .58, .25, [s*.62, .12, .78], EY);
        monPlate(b, C.plate, s*.3, .7, -.45, .34, -.9); }); });
    const jaw = [[0, 0, -.1, .4, .1, .2], [0, -.02, .5, .62, .08, .32], [0, -.02, 1.2, .52, .07, .26], [0, 0, 1.75, .38, .06, .2], [0, .02, 1.98, .15, .04, .08]];
    P.jaw = monPart(P.head, 0, -.12, 0, b => { monLoft(b, jaw, down, MON_UP, 14); monTeeth(b, jaw, .8, 1.8, 6, .2, 1, WH); ell(.3, .07, .65, PK, 0, .08, .9, b, 8); });
    [-1, 1].forEach(s => { const side = new T.Vector3(s, 0, 0), arm = monMirror([[.05, .15, 0, .3], [.15, -.1, 0, .44], [.25, -.9, .1, .37], [.3, -1.5, .35, .31], [.25, -1.72, 1, .28], [.2, -1.75, 1.5, .26], [.2, -1.75, 1.85, .32], [.2, -1.75, 2.08, .14]], s);
      P.arms.push(monPart(P.hips, s*1.3, 2.35, .45, b => { monLoft(b, arm, limb, side, 12); [-.24, -.08, .08, .24].forEach(o => { const c = monFwd(cone(.08, .01, .42, C.claw, s*.2 + o, -1.78 - Math.abs(o)*.2, 2.22, b, 5)); c.rotation.x = 1.75; }); })); });
    const foot = b => { monLoft(b, [[0, -.15, -.55, .3, .22, .2], [0, -.05, -.05, .52, .42, .32], [0, -.1, .5, .62, .3, .27], [0, -.18, 1, .58, .2, .2], [0, -.24, 1.2, .3, .12, .12]], down, MON_UP, 12);
      [-.38, 0, .38].forEach(o => { ell(.2, .17, .36, C.skin, o, -.23, 1.22 - Math.abs(o)*.4, b, 8); monFwd(cone(.14, .01, .5, C.claw, o, -.27, 1.66 - Math.abs(o)*.4, b, 6)); }); };
    [-1, 1].forEach(s => P.legs.push(monLimb(g, s*1, 3.3, 0, monMirror([[0, .55, 0, .55, .6, .7], [.1, -.2, .1, .85, .95, 1], [.1, -1, .3, .72, .7, .75], [.1, -1.75, .4, .5]], s), [s*.1, -1.6, .4],
      [[0, .2, 0, .52], [0, -.5, -.15, .48, .42, .56], [0, -1.1, -.3, .36], [0, -1.45, -.3, .32]], [0, -1.3, -.3], limb, foot)));
    tailAt = [0, -.3, -.9]; tailLen = [1.6, 1.6, 1.5, 1.4, 1.4]; tailRad = [1.05, .85, .65, .47, .3, .04];
    P.tail = monTail(P.hips, tailAt[0], tailAt[1], tailAt[2], tailLen, tailRad, down, (b, k, r, L) => { [.25, .75].forEach((u, i) => monPlate(b, C.plate, 0, r*(.88 - u*.2), -L*u, (.78 - k*.14 - i*.07), -.5)); });
    [-.75, .15, .2, .25, .15].forEach((r, k) => { P.tail[k].rotation.x = r; }); mouth = new T.Vector3(0, -.05, 2);
  } else if (kind === 'rex') {                       // tyranozaur: tułów poziomo, wysoka wąska czaszka, wielkie zęby, dwupalczaste łapki, ptasie nogi
    const C = { skin:K(0xb9743c), dark:K(0x6a3a20), belly:K(0xf0ddb0), claw:K(0x3a2a22) }; lids.c = C.dark; S = 2.1; H = 13.6; R = 3.4; sq = [-1, 1.9];
    const down = monSkin(C, MON_DN, 44), plain = monSkin(C, MON_DN), limb = monSkin({ skin:C.skin, dark:C.dark, belly:C.skin }, MON_FW);
    const body = [[0, .35, -1.9, .55], [0, .3, -1.2, .95, .9, .9], [0, .2, -.2, 1.2, 1.05, 1.2], [0, .15, .8, 1.25, 1.05, 1.35], [0, .4, 1.6, 1, .9, 1.05], [0, .95, 2.2, .78, .72, .78], [0, 1.5, 2.6, .68, .62, .62], [0, 1.95, 2.88, .6, .55, .5]];
    P.hips = monPart(g, 0, 3.4, 0, b => { monLoft(b, body, down, MON_UP, 18, 4); });
    const skull = [[0, .15, -.7, .35], [0, .3, -.2, .82, .78, .6], [0, .35, .4, .86, .8, .55], [0, .25, 1, .62, .6, .42], [0, .2, 1.7, .6, .52, .4], [0, .15, 2.3, .55, .45, .36], [0, .1, 2.58, .26, .22, .18]];
    P.head = monPart(P.hips, 0, 1.85, 2.8, b => { monLoft(b, skull, plain, MON_UP, 16); monTeeth(b, skull, .7, 2.45, 9, .36, -1, WH); ell(.42, .08, 1, RD, 0, -.16, 1.3, b, 8);
      for (let i = 0; i < 4; i++) ell(.16, .1, .2, C.dark, 0, .78 - i*.04, .95 + i*.4, b, 6);
      [-1, 1].forEach(s => { const br = ell(.26, .2, .46, C.dark, s*.52, 1, .42, b, 8); br.rotation.set(.2, 0, -s*.4); ell(.08, .06, .07, BK, s*.24, .5, 2.5, b, 6); monEye(b, lids, s*.64, .62, .55, .23, [s*.74, .1, .66], EY); }); });
    const jaw = [[0, 0, -.1, .45, .1, .3], [0, -.05, .6, .68, .08, .46], [0, -.05, 1.5, .56, .07, .38], [0, -.02, 2.2, .48, .06, .3], [0, .02, 2.46, .2, .04, .1]];
    P.jaw = monPart(P.head, 0, -.18, -.1, b => { monLoft(b, jaw, plain, MON_UP, 14); monTeeth(b, jaw, .8, 2.3, 8, .24, 1, WH); ell(.32, .07, .9, PK, 0, .08, 1.2, b, 8); });
    [-1, 1].forEach(s => { const side = new T.Vector3(s, 0, 0);
      P.arms.push(monPart(P.hips, s*.98, -.35, 1.75, b => { monLoft(b, [[0, .1, 0, .16], [0, -.05, 0, .22], [0, -.5, .1, .17], [0, -.62, .45, .14], [0, -.62, .62, .08]], limb, side, 10); [-.07, .07].forEach(o => { const c = monFwd(cone(.05, .01, .26, C.claw, o, -.68, .72, b, 5)); c.rotation.x = 1.9; }); })); });
    const foot = b => { monLoft(b, [[0, .15, 0, .28], [0, -.3, .1, .25], [0, -.58, .25, .3, .3, .22]], limb, MON_FW, 10);
      [-.42, 0, .42].forEach(o => { monLoft(b, [[o*.3, -.62, .2, .2, .16, .14], [o*.8, -.66, .75, .19, .15, .12], [o, -.7, 1.25 - Math.abs(o)*.5, .15, .12, .1]], plain, MON_UP, 8, 2); const c = monFwd(cone(.12, .01, .46, C.claw, o, -.74, 1.42 - Math.abs(o)*.5, b, 6)); c.rotation.x = 1.8; });
      const hx = monFwd(cone(.09, .01, .3, C.claw, 0, -.6, -.2, b, 5)); hx.rotation.x = -1.9; };
    [-1, 1].forEach(s => P.legs.push(monLimb(g, s*1.05, 3.4, -.1, monMirror([[0, .5, 0, .5, .6, .7], [.05, -.3, .25, .8, 1, 1], [.05, -1.1, .6, .6, .65, .6], [.05, -1.65, .8, .42]], s), [s*.05, -1.5, .75],
      [[0, .15, 0, .45], [0, -.5, -.35, .42, .4, .52], [0, -1.05, -.68, .3], [0, -1.35, -.8, .26]], [0, -1.2, -.75], limb, foot)));
    tailAt = [0, .3, -1.7]; tailLen = [1.5, 1.4, 1.3, 1.2, 1.1]; tailRad = [.85, .68, .52, .38, .25, .03];
    P.tail = monTail(P.hips, tailAt[0], tailAt[1], tailAt[2], tailLen, tailRad, down); [-.08, .04, .05, .05, .05].forEach((r, k) => { P.tail[k].rotation.x = r; }); mouth = new T.Vector3(0, -.05, 2.5);
  } else {                                           // triceratops: beczkowaty tułów na czterech słupach, kryza z kolcami, dziób, dwa długie rogi i krótki na nosie
    const C = { skin:K(0x6f86c8), dark:K(0x45558f), belly:K(0xeadfc0), frill:K(0xe8854f), frill2:K(0xf6c58a), claw:IV }; lids.c = C.dark; S = 2.05; H = 11.5; R = 4; quad = true; sq = [-.8, 1.5];
    const down = monSkin(C, MON_DN), limb = monSkin({ skin:C.skin, dark:C.dark, belly:C.skin }, MON_FW), horn = monFlat(IV);
    const body = [[0, .5, -2.5, .5], [0, .55, -1.8, 1.2, 1, 1], [0, .5, -.6, 1.65, 1.3, 1.4], [0, .4, .6, 1.7, 1.3, 1.5], [0, .3, 1.6, 1.4, 1.1, 1.25], [0, .25, 2.3, 1, .9, .9], [0, .2, 2.75, .8, .75, .7]];
    P.hips = monPart(g, 0, 2.7, 0, b => { monLoft(b, body, down, MON_UP, 18, 4); for (let i = 0; i < 6; i++) { const z = -1.7 + i*.62, r = monAt(body, 2, z); ell(.22, .1, .22, C.dark, 0, r[1] + r[4]*.98, z, b, 6); } });
    const skull = [[0, .1, -.3, .7, .7, .6], [0, .1, .3, .86, .75, .62], [0, 0, .9, .7, .6, .5], [0, -.15, 1.5, .5, .42, .36], [0, -.33, 1.95, .32, .25, .25]];
    P.head = monPart(P.hips, 0, .2, 2.6, b => { monLoft(b, skull, down, MON_UP, 16);
      const f = new T.Group(); f.position.set(0, 1, -.35); f.rotation.x = -.5; b.add(f); ell(1.95, 1.75, .2, C.frill, 0, 0, 0, f, 20); ell(1.5, 1.32, .25, C.frill2, 0, 0, .02, f, 18); [-1, 1].forEach(s => ell(.42, .62, .27, C.frill, s*.72, .35, .03, f, 10));
      for (let i = 0; i < 11; i++) { const a = -1.75 + i*.35, c = cone(.17, 0, .42, IV, Math.sin(a)*1.98, Math.cos(a)*1.78, 0, f, 6); c.rotation.z = -a; }
      monLoft(b, [[0, -.3, 1.82, .31, .26, .22], [0, -.42, 2.12, .23, .2, .16], [0, -.72, 2.3, .05]], horn, MON_UP, 10); monLoft(b, [[0, .3, 1.42, .2], [0, .62, 1.6, .13], [0, .92, 1.72, .02]], horn, MON_FW, 8);
      [-1, 1].forEach(s => { monLoft(b, [[s*.45, .6, .5, .26], [s*.55, 1.2, 1, .2], [s*.62, 1.62, 1.75, .12], [s*.62, 1.8, 2.5, .02]], horn, MON_UP, 10, 4);
        const ck = cone(.16, 0, .45, IV, s*.82, -.32, .42, b, 6); ck.rotation.z = s*2.2; ell(.06, .045, .06, BK, s*.14, -.2, 1.9, b, 6); const br = ell(.24, .1, .3, C.dark, s*.62, .6, .78, b, 8); br.rotation.set(.2, 0, -s*.5);
        monEye(b, lids, s*.68, .32, .8, .21, [s*.8, .1, .6], EY); }); });
    P.jaw = monPart(P.head, 0, -.38, .1, b => { monLoft(b, [[0, 0, 0, .45, .1, .25], [0, -.02, .7, .5, .08, .28], [0, -.1, 1.4, .35, .06, .2], [0, -.2, 1.85, .1, .04, .08]], down, MON_UP, 12); ell(.24, .06, .5, PK, 0, .06, .8, b, 8); });
    const leg = (s, x, y, z) => { const f = y/2.7;
      return monLimb(g, s*x, y, z, [[0, .45, 0, .55], [0, -.4*f, .05, .72, .7, .78], [0, -1.3*f, .1, .55]], [0, -1.2*f, .1], [[0, .15, 0, .5], [0, -.5*f, -.05, .46], [0, -.95*f, -.05, .44], [0, -1.2*f, 0, .52]], [0, -1.1*f, 0], limb,
        b => { ell(.56, .26, .62, C.skin, 0, -.4*f + .26, .08, b, 10); [-.34, 0, .34].forEach(o => ell(.15, .15, .15, IV, o, -.4*f + .16, .62 - Math.abs(o)*.3, b, 6)); }); };
    [-1, 1].forEach(s => P.legs.push(leg(s, 1.15, 2.5, 1.5))); [-1, 1].forEach(s => P.legs.push(leg(s, 1.25, 2.7, -1.4)));
    tailAt = [0, .5, -2.4]; tailLen = [1.2, 1.1, 1, .9]; tailRad = [.7, .5, .34, .2, .03];
    P.tail = monTail(P.hips, tailAt[0], tailAt[1], tailAt[2], tailLen, tailRad, down); [-.4, .1, .1, .1].forEach((r, k) => { P.tail[k].rotation.x = r; }); mouth = new T.Vector3(0, -.45, 2.1);
  }
  P.lids = new T.Mesh(bakeVC(lids.g, 0), propMat); P.lids.visible = false; P.head.add(P.lids); P.tail.forEach(t => { t.userData.r0 = t.rotation.x; }); g.scale.setScalar(S);
  // przysiad do spania: o ile opada biodro, gdy udo obróci się o sq[0], a kolano o sq[1]
  const u = P.legs[0].userData, rot = (y, z, a) => [y*Math.cos(a) - z*Math.sin(a), y*Math.sin(a) + z*Math.cos(a)], an = rot(u.an[1], u.an[2], sq[1]), drop = rot(u.k[1] + an[0], u.k[2] + an[1], sq[0])[0] - (u.k[1] + u.an[1]);
  return { g, kind, S, H, R, quad, mouth, P, sq, drop, L:-(u.k[1] + u.an[1]), tailLenSum:tailLen.reduce((q, l) => q + l, 0),
    a:{ t:0, ph:0, walk:0, act:null, at:0, dur:1, side:1, jaw:0, look:0, lookS:0, sl:0, sleep:false, step:false } };
}
function monsterAct(m, act) { const a = m.a, d = MON_ACTS[act]; a.act = act; a.at = 0; a.dur = d[0]; a.side = -a.side; return d[0]*d[1]; }
function monsterAnim(m, dt, walk) {
  const a = m.a, P = m.P, w0 = a.walk; a.t += dt; a.walk += (walk - a.walk)*Math.min(1, dt*8); a.sl += ((a.sleep ? 1 : 0) - a.sl)*Math.min(1, dt*2.5);
  const k0 = Math.floor(a.ph/Math.PI); a.ph += dt*a.walk*6.2; a.step = Math.floor(a.ph/Math.PI) !== k0;
  const sl = a.sl, w = Math.abs(a.walk)*(1 - sl), ph = a.ph, t = a.t, br = Math.sin(t*1.7)*.04, legPh = i => ph + (m.quad ? [0, Math.PI, Math.PI, 0][i] : i*Math.PI);
  let u = 0, bell = 0, act = a.act; if (act) { a.at += dt; u = a.at/a.dur; if (u >= 1) { a.act = act = null; u = 0; } else bell = Math.sin(Math.PI*u); }
  let lean = w*.06, twist = 0, lift = 0, lunge = 0, headX = Math.sin(t*.9)*.04, jaw = 0, tailUp = 0, wig = 0; const armX = [0, 0], armZ = [0, 0], armF = [0, 0];
  const legX = P.legs.map((_, i) => Math.sin(legPh(i))*.5*w), knee = P.legs.map((_, i) => Math.max(0, -Math.cos(legPh(i)))*.8*w), si = a.side > 0 ? 1 : 0;
  if (!m.quad) { armX[0] = -Math.sin(ph + Math.PI)*.35*w; armX[1] = -Math.sin(ph)*.35*w; }
  if (act === 'punch') { armX[si] = -1.15*bell; armF[si] = .7*bell; twist = -a.side*.35*bell; lean += .14*bell; jaw = .3*bell; }
  else if (act === 'bite') { lean += .36*bell; lunge = .3*bell; jaw = u < .5 ? .9*Math.sin(Math.PI*u) : .15*bell; headX = .15*bell; }
  else if (act === 'ram') { lunge = .6*bell; headX = .5*bell; lean += .06*bell; }
  else if (act === 'stomp') { const q = u < .6 ? Math.sin(Math.PI*u/.6) : 0; legX[si] = -1*q; knee[si] = 1.2*q; lift = .2*q - (u > .6 ? .2*Math.sin(Math.PI*(u - .6)/.4) : 0); lean -= .08*q; }
  else if (act === 'roar') { const q = Math.min(1, bell*1.8); headX = -.5*q; jaw = .95*q; armX[0] = armX[1] = -1.5*q; armZ[0] = -.3*q; armZ[1] = .3*q; lean -= .1*q; wig = Math.sin(t*42)*.02*q; }
  else if (act === 'spit') { headX = .1*bell; jaw = u < .5 ? .8 : .8*(2 - 2*u); lunge = .2*bell; }
  else if (act === 'fart') { const q = Math.min(1, bell*1.6); lean += .3*q; tailUp = 1*q; wig = Math.sin(t*20)*.04*q; jaw = .25*q; }
  else if (act === 'flinch') { lean -= .15*bell; jaw = .85*bell; headX = -.25*bell; }
  else if (act === 'cheer') { lift = Math.abs(Math.sin(t*8))*.5*Math.min(1, bell*3); armX[0] = armX[1] = -2.4; armZ[0] = -.3; armZ[1] = .3; jaw = .5; twist = Math.sin(t*8)*.2; }
  else if (act === 'kick') { legX[si] = -1.35*bell; knee[si] = .25*bell; lean -= .16*bell; armX[0] = armX[1] = .5*bell; }
  else if (act === 'spin') { armZ[0] = -.9*bell; armZ[1] = .9*bell; lean += .12*bell; tailUp = .2*bell; jaw = .4*bell; }
  else if (act === 'fire') { const q = Math.min(1, bell*2.2); lean += .14*q; lunge = .2*q; headX = .05*q; jaw = .95*q; wig = Math.sin(t*38)*.012*q; }
  else if (act === 'eat') { const q = Math.min(1, bell*2.5); headX = -.3*q; jaw = u < .3 ? .9*u/.3 : .45 + .45*Math.sin(t*16); armX[si] = -1.9*q; }
  if (sl > .01) { jaw = Math.max(jaw, (.12 + .1*Math.sin(t*2.6))*sl); headX += .45*sl; lean += (m.quad ? 0 : .18)*sl; tailUp += sl*m.drop/m.tailLenSum; }
  a.jaw += (jaw - a.jaw)*Math.min(1, dt*18); a.lookS += (clamp(a.look, -MON_LOOK, MON_LOOK)*(1 - sl) - a.lookS)*Math.min(1, dt*6);
  const drop = m.drop*sl, h = P.hips, p0 = h.userData.p0; h.position.set(p0.x, p0.y + Math.abs(Math.sin(ph))*.14*w + br + lift - drop, p0.z + lunge); h.rotation.set(lean, twist + Math.sin(ph)*.06*w, Math.sin(ph)*.04*w + wig);
  P.head.rotation.set(headX, a.lookS, 0); P.jaw.rotation.x = a.jaw; P.lids.visible = a.sleep || (t % 4.3) < .13;
  P.arms.forEach((p, i) => { p.rotation.set(armX[i], 0, armZ[i]); p.position.z = p.userData.p0.z + armF[i]; });
  P.legs.forEach((p, i) => { const q = p.userData.p0, hx = legX[i]*(1 - sl) + m.sq[0]*sl + lunge/m.L, kx = knee[i]*(1 - sl) + m.sq[1]*sl; p.position.set(q.x, q.y + lift*.5 - drop, q.z + lunge); p.rotation.x = hx; p.userData.knee.rotation.x = kx; p.userData.foot.rotation.x = -(hx + kx)*.9; });
  P.tail.forEach((p, k) => p.rotation.set(p.userData.r0 + (k ? 0 : tailUp) + Math.sin(t*1.1 - k)*.03, Math.sin(t*1.3 - k*.7)*.12 + Math.sin(ph - k*.8)*.2*w, 0));
  if (w0 === 0 && walk === 0 && Math.abs(a.walk) < .01) a.walk = 0;
}
