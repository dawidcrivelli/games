// Wielkie stwory do gier o potworach: jaszczur na dwóch nogach z kolcami na grzbiecie, tyranozaur, triceratops. Łagodne pyski, duże oczy.
// buildMonster(kind) → m = { g, kind, H, R, S, P:{ hips, head, jaw, arms[], legs[], tail[], lids }, a:{…stan ruchu} }
//   kind: 'lizard' | 'rex' | 'tri'; przód +Z, stopy na y = 0; H wysokość, R promień zderzeń (metry), mouth — pysk w układzie głowy.
// monsterAct(m, gest) — 'punch' | 'bite' | 'ram' | 'stomp' | 'roar' | 'spit' | 'fart' | 'flinch' | 'cheer'; zwraca czas do uderzenia (s).
// monsterAnim(m, dt, walk) — co klatkę: chód (walk −1…1), oddech, ogon, mruganie, gest; m.a.step = true w klatce, gdy stopa stawia krok;
//   m.a.sleep = true — kładzie się na boku i śpi; m.a.look — obrót głowy w bok (rad).
// wymaga: lib/3d/three.js, lib/3d/shapes.js (ell, cone, box, bakeVC, K, propMat)
'use strict';
const MON_ACTS = { punch:[.5, .45], bite:[.55, .5], ram:[.6, .45], stomp:[.6, .6], roar:[1.3, .25], spit:[.4, .3], fart:[1.1, .3], flinch:[.6, .5], cheer:[2.4, .5] };      // gest: [czas, chwila uderzenia 0–1]
// część ciała: przegub (Group) w punkcie x, y, z rodzica; bryły zbudowane przez build(g) sklejone w jedną siatkę z kolorami
function monPart(par, x, y, z, build) {
  const p = new T.Group(), tmp = new T.Group(); p.position.set(x, y, z); build(tmp);
  const m = new T.Mesh(bakeVC(tmp, 0), propMat); m.castShadow = true; p.add(m); par.add(p); p.userData.p0 = p.position.clone(); return p;
}
const monDown = m => { m.rotation.x = Math.PI; return m; }, monFwd = m => { m.rotation.x = Math.PI/2; return m; }, monBack = (m, a) => { m.rotation.x = -(a || Math.PI/2); return m; };
function monEyes(g, lids, x, y, z, r, BK, WH) {      // oczy: białko, źrenica, błysk; powieki osobno (mruganie, sen)
  [-1, 1].forEach(s => { ell(r, r*1.1, r*.8, WH, s*x, y, z, g, 12); ell(r*.5, r*.58, r*.3, BK, s*x*.96, y - r*.08, z + r*.62, g, 10); ell(r*.16, r*.16, r*.1, WH, s*x*.96 + r*.18, y + r*.2, z + r*.86, g, 6);
    ell(r*1.08, r*1.18, r*.9, lids.c, s*x, y, z + r*.06, lids.g, 12); });
}
function monLeg(par, s, x, y, z, L, C, toe) {       // noga: udo, podudzie, stopa z pazurami; L: długość do ziemi
  return monPart(par, s*x, y, z, g => { ell(.72, L*.42, .88, C.skin, 0, -L*.32, .05, g); ell(.48, L*.3, .5, C.skin, 0, -L*.72, -.08, g); ell(.66, .3, 1.05, C.skin, 0, -L + .3, .42, g);
    [-.4, 0, .4].forEach(o => monFwd(cone(.16, .02, .5, toe, o, -L + .2, 1.45 - Math.abs(o)*.3, g, 6))); });
}
function monTail(par, x, y, z, segs, C) {           // ogon: łańcuch przegubów, każdy z kolcem; segs: [[promień, długość], …]
  const out = []; let p = par, px = x, py = y, pz = z;
  segs.forEach((q, k) => { const last = k === segs.length - 1;
    p = monPart(p, px, py, pz, g => { if (last) monBack(cone(q[0], .04, q[1], C.skin, 0, 0, -q[1]/2, g, 10)); else ell(q[0], q[0]*.92, q[1]*.62, C.skin, 0, 0, -q[1]/2, g);
      if (C.spike) monBack(cone(q[0]*.3, 0, q[0]*.9, C.spike, 0, q[0]*.95, -q[1]/2, g, 6), .6); });
    out.push(p); px = 0; py = 0; pz = -q[1]*.92; });
  return out;
}
function buildMonster(kind) {
  const g = new T.Group(), P = { arms:[], legs:[], tail:[] }, WH = K(0xfffdf2), BK = K(0x1b1b1e), PK = K(0xf07a8c), IV = K(0xf4ead0); let S, H, R, quad = false, mouth;
  const lids = { g:new T.Group(), c:null }, lidMesh = () => { const m = new T.Mesh(bakeVC(lids.g, 0), propMat); m.visible = false; P.head.add(m); P.lids = m; };
  if (kind === 'lizard') {                           // stoi prosto: tułów, krótkie łapy z pazurami, kolce na grzbiecie
    const C = { skin:K(0x4fb04a), dark:K(0x2f7d3a), belly:K(0xe6efae), spike:K(0xff8a3d) }; lids.c = C.dark; S = 2; H = 15; R = 3.3;
    P.hips = monPart(g, 0, 3.1, 0, b => { ell(1.45, 1.9, 1.3, C.skin, 0, 1.2, .05, b); ell(1.15, 1.55, .9, C.belly, 0, 1, .55, b);
      for (let i = 0; i < 5; i++) monBack(cone(.34, 0, .9, C.spike, 0, 2.75 - i*.62, -1.02 - Math.sin(i*.7)*.28, b, 6), .95); });
    P.head = monPart(P.hips, 0, 2.75, .35, b => { ell(1.05, .9, 1.05, C.skin, 0, .55, .25, b); ell(.78, .5, .85, C.skin, 0, .3, 1.05, b); [-1, 1].forEach(s => { ell(.07, .07, .05, BK, s*.25, .5, 1.82, b, 6); ell(.4, .13, .22, C.dark, s*.45, 1.06, .85, b, 8); });
      for (let i = 0; i < 6; i++) monDown(cone(.09, 0, .26, WH, -.5 + i*.2, -.02, 1.55 + (i === 0 || i === 5 ? -.2 : .1), b, 5)); [-.3, .3].forEach(x => monBack(cone(.2, 0, .6, C.spike, x, 1.4, -.1, b, 6), .5));
      monEyes(b, lids, .46, .78, .86, .3, BK, WH); });
    P.jaw = monPart(P.head, 0, .1, .45, b => { ell(.66, .2, .8, C.belly, 0, -.12, .55, b); ell(.42, .06, .55, PK, 0, .03, .55, b, 8); for (let i = 0; i < 5; i++) cone(.08, 0, .22, WH, -.4 + i*.2, .12, 1.15 - Math.abs(i - 2)*.1, b, 5); });
    [-1, 1].forEach(s => P.arms.push(monPart(P.hips, s*1.3, 2.05, .35, b => { ell(.36, .75, .36, C.skin, s*.15, -.55, .15, b); ell(.3, .3, .6, C.skin, s*.2, -1.05, .6, b); ell(.38, .32, .38, C.skin, s*.2, -1.05, 1.15, b);
      [-.2, 0, .2].forEach(o => monFwd(cone(.09, .01, .4, WH, s*.2 + o, -1.05, 1.6, b, 5))); })));
    [-1, 1].forEach(s => P.legs.push(monLeg(g, s, .9, 3.1, 0, 3.1, C, WH)));
    P.tail = monTail(P.hips, 0, .1, -.9, [[.95, 2.1], [.65, 2], [.45, 2]], C); P.tail[0].rotation.x = -.5; mouth = new T.Vector3(0, .25, 1.9);
  } else if (kind === 'rex') {                       // tułów poziomo, wielka głowa, malutkie łapki, długi ogon
    const C = { skin:K(0xd0763a), dark:K(0x8a4320), belly:K(0xf6e3b4) }; lids.c = C.dark; S = 2.25; H = 14.5; R = 3.4;
    P.hips = monPart(g, 0, 3.35, 0, b => { ell(1.25, 1.35, 2.2, C.skin, 0, .35, .7, b); ell(1, 1, 1.8, C.belly, 0, -.02, .85, b); for (let i = 0; i < 5; i++) ell(.95 - Math.abs(i - 2)*.12, .1, .2, C.dark, 0, 1.58 - Math.abs(i - 2)*.1, -.6 + i*.65, b, 8); });
    P.head = monPart(P.hips, 0, 1.45, 2.45, b => { ell(1, 1, 1.25, C.skin, 0, .5, .45, b); ell(.82, .62, 1.1, C.skin, 0, .36, 1.55, b); [-1, 1].forEach(s => { ell(.08, .08, .05, BK, s*.28, .62, 2.56, b, 6); ell(.42, .15, .26, C.dark, s*.5, 1.2, .95, b, 8); });
      for (let i = 0; i < 7; i++) monDown(cone(.1, 0, .32, WH, -.6 + i*.2, -.06, 2 + (i === 0 || i === 6 ? -.35 : .15), b, 5)); monEyes(b, lids, .52, .86, .98, .3, BK, WH); });
    P.jaw = monPart(P.head, 0, .05, .55, b => { ell(.7, .25, 1.1, C.belly, 0, -.15, .85, b); ell(.45, .07, .8, PK, 0, .04, .85, b, 8); for (let i = 0; i < 6; i++) cone(.09, 0, .26, WH, -.5 + i*.2, .14, 1.65 - Math.abs(i - 2.5)*.12, b, 5); });
    [-1, 1].forEach(s => P.arms.push(monPart(P.hips, s*.95, -.1, 2.2, b => { ell(.2, .45, .2, C.skin, 0, -.3, .12, b); ell(.17, .17, .3, C.skin, 0, -.62, .35, b); [-.08, .08].forEach(o => monFwd(cone(.06, .01, .26, WH, o, -.62, .7, b, 5))); })));
    [-1, 1].forEach(s => P.legs.push(monLeg(g, s, .98, 3.35, 0, 3.35, C, WH)));
    P.tail = monTail(P.hips, 0, .4, -1.2, [[1, 2.3], [.7, 2.3], [.45, 2.4]], C); P.tail[0].rotation.x = -.12; mouth = new T.Vector3(0, .25, 2.6);
  } else {                                           // triceratops: cztery nogi, kryza, trzy rogi
    const C = { skin:K(0x6f86d6), dark:K(0x4658a8), belly:K(0xf0e6c8), frill:K(0xf08a5a) }; lids.c = C.dark; S = 2.35; H = 12.5; R = 4; quad = true;
    P.hips = monPart(g, 0, 2.5, 0, b => { ell(1.6, 1.45, 2.7, C.skin, 0, .2, .1, b); ell(1.3, 1.1, 2.2, C.belly, 0, -.2, .15, b); for (let i = 0; i < 4; i++) ell(.5, .12, .34, C.dark, (i % 2 ? .5 : -.5), 1.5, -1.3 + i*.8, b, 8); });
    P.head = monPart(P.hips, 0, .35, 2.55, b => { const f = ell(1.8, 1.65, .3, C.frill, 0, .85, -.1, b, 16); f.rotation.x = -.5; for (let i = 0; i < 7; i++) { const a = -1.3 + i*.433; ell(.2, .2, .14, IV, Math.sin(a)*1.6, 1.05 + Math.cos(a)*1.25, .12 - Math.cos(a)*.62, b, 6); }
      ell(.95, .9, 1.15, C.skin, 0, 0, .7, b); const bk = monFwd(cone(.55, .12, 1, IV, 0, -.22, 1.9, b, 8)); bk.rotation.x = 1.9;
      [-1, 1].forEach(s => { const h = cone(.2, .01, 1.9, IV, s*.5, .95, 1.5, b, 8); h.rotation.x = 1.05; h.rotation.z = -s*.12; ell(.07, .07, .05, BK, s*.2, .0, 2.25, b, 6); }); const n = cone(.16, .01, .7, IV, 0, .55, 2.1, b, 8); n.rotation.x = .7;
      monEyes(b, lids, .62, .28, 1.3, .27, BK, WH); });
    P.jaw = monPart(P.head, 0, -.3, .6, b => { ell(.6, .22, .85, C.belly, 0, -.14, .6, b); ell(.36, .06, .5, PK, 0, .04, .6, b, 8); });
    const leg = (s, x, y, z) => monPart(g, s*x, y, z, b => { ell(.62, y*.5, .68, C.skin, 0, -y*.45, 0, b); ell(.64, .32, .8, C.skin, 0, -y + .3, .12, b); [-.35, 0, .35].forEach(o => ell(.14, .14, .14, IV, o, -y + .2, .85, b, 6)); });
    [-1, 1].forEach(s => P.legs.push(leg(s, 1.15, 2.3, 1.7))); [-1, 1].forEach(s => P.legs.push(leg(s, 1.15, 2.5, -1.5)));
    P.tail = monTail(P.hips, 0, .2, -2.5, [[.8, 1.8], [.45, 1.8]], C); P.tail[0].rotation.x = -.35; mouth = new T.Vector3(0, -.1, 2);
  }
  lidMesh(); P.tail.forEach(t => { t.userData.r0 = t.rotation.x; }); g.scale.setScalar(S);
  return { g, kind, S, H, R, quad, mouth, P, a:{ t:0, ph:0, walk:0, act:null, at:0, dur:1, side:1, jaw:0, look:0, lookS:0, sl:0, sleep:false, step:false } };
}
function monsterAct(m, act) { const a = m.a, d = MON_ACTS[act]; a.act = act; a.at = 0; a.dur = d[0]; a.side = -a.side; return d[0]*d[1]; }
function monsterAnim(m, dt, walk) {
  const a = m.a, P = m.P, w0 = a.walk; a.t += dt; a.walk += (walk - a.walk)*Math.min(1, dt*8); a.sl += ((a.sleep ? 1 : 0) - a.sl)*Math.min(1, dt*2.5);
  const k0 = Math.floor(a.ph/Math.PI); a.ph += dt*a.walk*6.2; a.step = Math.floor(a.ph/Math.PI) !== k0;
  const w = Math.abs(a.walk)*(1 - a.sl), ph = a.ph, t = a.t, br = Math.sin(t*1.7)*.04;
  let u = 0, bell = 0, act = a.act; if (act) { a.at += dt; u = a.at/a.dur; if (u >= 1) { a.act = act = null; u = 0; } else bell = Math.sin(Math.PI*u); }
  let lean = w*.07, twist = 0, lift = 0, lunge = 0, headX = Math.sin(t*.9)*.04, jaw = 0, tailUp = 0, wig = 0; const armX = [0, 0], armZ = [0, 0], legX = P.legs.map((_, i) => Math.sin(ph + (m.quad ? [0, Math.PI, Math.PI, 0][i] : i*Math.PI))*.55*w);
  const si = a.side > 0 ? 1 : 0;
  if (!m.quad) { armX[0] = -Math.sin(ph + Math.PI)*.4*w; armX[1] = -Math.sin(ph)*.4*w; }
  if (act === 'punch') { armX[si] = -2.5*bell; twist = -a.side*.4*bell; lean += .22*bell; jaw = .3*bell; }
  else if (act === 'bite') { lean += .5*bell; jaw = u < .5 ? .9*Math.sin(Math.PI*u) : .15*bell; headX = .2*bell; }
  else if (act === 'ram') { lunge = 1.7*bell; headX = .45*bell; lean += .12*bell; }
  else if (act === 'stomp') { const q = u < .6 ? Math.sin(Math.PI*u/.6) : 0; legX[si] = -1.15*q; lift = .3*q - (u > .6 ? .25*Math.sin(Math.PI*(u - .6)/.4) : 0); lean -= .1*q; }
  else if (act === 'roar') { const q = Math.min(1, bell*1.8); headX = -.55*q; jaw = .95*q; armZ[0] = -.9*q; armZ[1] = .9*q; lean -= .12*q; wig = Math.sin(t*42)*.03*q; }
  else if (act === 'spit') { headX = .12*bell; jaw = u < .5 ? .8 : .8*(2 - 2*u); lunge = .25*bell; }
  else if (act === 'fart') { const q = Math.min(1, bell*1.6); lean += .42*q; tailUp = 1.15*q; wig = Math.sin(t*20)*.07*q; jaw = .25*q; }
  else if (act === 'flinch') { lean -= .2*bell; jaw = .85*bell; headX = -.25*bell; }
  else if (act === 'cheer') { lift = Math.abs(Math.sin(t*8))*.7; armZ[0] = -1.3; armZ[1] = 1.3; armX[0] = armX[1] = -.6; jaw = .5; twist = Math.sin(t*8)*.25; }
  if (a.sl > .01) { jaw = Math.max(jaw, (.12 + .1*Math.sin(t*2.6))*a.sl); headX += .15*a.sl; }
  a.jaw += (jaw - a.jaw)*Math.min(1, dt*18); a.lookS += (a.look*(1 - a.sl) - a.lookS)*Math.min(1, dt*6);
  const h = P.hips, p0 = h.userData.p0; h.position.set(p0.x, p0.y + Math.abs(Math.sin(ph))*.18*w + br + lift, p0.z + lunge); h.rotation.set(lean, twist + Math.sin(ph)*.08*w, Math.sin(ph)*.06*w + wig);
  P.head.rotation.set(headX, a.lookS, 0); P.jaw.rotation.x = a.jaw; P.lids.visible = a.sleep || (t % 4.3) < .13;
  P.arms.forEach((p, i) => p.rotation.set(armX[i], 0, armZ[i])); P.legs.forEach((p, i) => { p.rotation.x = legX[i]; p.position.y = p.userData.p0.y + Math.max(0, Math.cos(ph + (m.quad ? [0, Math.PI, Math.PI, 0][i] : i*Math.PI) + 1.2))*.22*w; });
  P.tail.forEach((p, k) => p.rotation.set(p.userData.r0 + (k ? 0 : tailUp) + Math.sin(t*1.1 - k)*.03, Math.sin(t*1.3 - k*.7)*.14 + Math.sin(ph - k*.8)*.24*w, 0));
  if (w0 === 0 && walk === 0 && Math.abs(a.walk) < .01) a.walk = 0;
}
