/* Modele 3D sprzętu Zdzicha (strzela w +x, przód skrzyni / ekranu do widza = +z), Ursus C-330, pług i łopata (ikona karty).
   Pose dostaje stan sprzętu z gry d: d.t, d.kick (0,25 s po strzale), d.rev, d.armed/d.armT, d.reload, d.life, d.fuse, d.hp/d.max, d.icon;
   Ursus i pług: {moving}. Części wspólne z pociskami (gumiak, słoik, kula, butelka) przez SP3.at i MODEL3D.p_*.part (modele_baza.js).
   wymaga: kit3d.js, modele_baza.js (SP3, p_boot, p_soap, p_ball, p_holy) */
'use strict';
(() => {
const { G, P, L, sph, box, rbox, cyl, cone, cap, tor, ext, lathe, plane } = X3;
const PI = Math.PI, cl = (v, a, b) => Math.max(a, Math.min(b, v)), ease = X3.ease, lerp = (a, b, k) => a + (b - a) * k;
const M = {};   // materiały wspólne (tworzone przy pierwszym build)
const smokeM = () => M.s || (M.s = X3.toon(0xeeece4, { transparent: true, opacity: .72 }));
const dSmokeM = () => M.d || (M.d = X3.toon(0x5e5a56, { transparent: true, opacity: .72 }));
const glassM = (c, o) => M['g' + c + o] || (M['g' + c + o] = X3.toon(c, { transparent: true, opacity: o }));
const ph = d => d ? (d.c || 0) * .73 + (d.r || 0) * 1.37 : 0;          // przesunięcie fazy, żeby sprzęt nie ruszał się równo
// kłęby dymu/pary: n kul w grupie; animPuffs przesuwa je w górę (rise) i w bok (drift), rosną i znikają
function puffs(par, n, r0, m) { for (let i = 0; i < n; i++) P(par, sph(r0, 10, 8), m || smokeM(), 0, i * .1, 0, { ol: 0 }); }
function animPuffs(g, t, sp, rise, drift, base) { const ch = g.children, n = ch.length;
  for (let i = 0; i < n; i++) { const c = ch[i], k = ((t * sp + i / n) % 1 + 1) % 1; c.position.set(k * drift + Math.sin(t * 2 + i * 2) * .02, k * rise, 0); c.scale.setScalar(base * (.45 + k) * (k > .8 ? (1 - k) / .2 : 1) + 1e-4); } }
// mucha (czarna, skrzydełka) i smród (zielony zygzak)
function fly(par, x, y, z) { P(par, sph(.017, 8, 6), 0x161616, x, y, z, { ol: .005 }); P(par, sph(.015, 6, 4), 0xdce8f0, x - .006, y + .016, z + .008, { s: [1, .35, .6], ol: 0 }); P(par, sph(.015, 6, 4), 0xdce8f0, x + .008, y + .016, z - .006, { s: [1, .35, .6], ol: 0 }); }
function stink(par, x, y, z, h, c = 0x9ac040) { let p = [x, y, z]; for (let i = 1; i <= 4; i++) { const q = [x + (i % 2 ? .03 : -.03), y + h * i / 4, z]; L(par, p, q, .009, .008, c, { ol: .004 }); p = q; } }
// opona ciągnika z bieżnikiem i felgą; meble w (x,y,z) rodzica, oś koła = z
function tire(par, x, y, z, R, W, rim) {
  P(par, cyl(R, R, W, 18, 'z'), 0x262422, x, y, z); P(par, cyl(R * .62, R * .62, W + .012, 16, 'z'), rim, x, y, z, { ol: .008 });
  P(par, cyl(R * .3, R * .3, W + .03, 10, 'z'), 0xa88a20, x, y, z, { ol: .006 }); P(par, cyl(R * .12, R * .12, W + .05, 8, 'z'), 0x3a3a3a, x, y, z, { ol: .005 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; P(par, sph(R * .05, 6, 4), 0x5a5a5a, x + Math.cos(a) * R * .2, y + Math.sin(a) * R * .2, z + Math.sign(z || 1) * (W / 2 + .015), { ol: 0 }); }
  const n = Math.round(R * 64); for (let i = 0; i < n; i++) { const a = i / n * PI * 2, o = (i % 2 ? 1 : -1) * W * .22;
    P(par, box(R * .1, R * .1, W * .5), 0x1a1816, x + Math.cos(a) * R, y + Math.sin(a) * R, z + o, { r: [0, 0, a], ol: 0 }); }
}
// drewniane koło szprychowe (armata, pług)
function spokeWheel(par, x, y, z, R, wood, n = 8) {
  P(par, tor(R, R * .11, 6, 20), wood, x, y, z, { ol: .01 }); P(par, tor(R * 1.04, R * .06, 5, 20), 0x3a3a3e, x, y, z, { ol: .006 });
  P(par, cyl(R * .2, R * .2, R * .5, 10, 'z'), 0x4a3020, x, y, z, { ol: .008 }); P(par, cyl(R * .1, R * .1, R * .62, 8, 'z'), 0x2a2a2a, x, y, z, { ol: 0 });
  for (let i = 0; i < n / 2; i++) P(par, box(R * 2, R * .1, R * .1), wood, x, y, z, { r: [0, 0, i / n * PI * 2], ol: .006 });
}
// pas taśmy w procy: grupa w punkcie zaczepu, walec wzdłuż +x skalowany na długość
function bandTo(g, x, y, z) { const dx = x - g.userData.x0, dy = y - g.userData.y0, dz = z - g.userData.z0, h = Math.hypot(dx, dz), len = Math.hypot(h, dy) || .001;
  g.rotation.set(0, Math.atan2(-dz, dx), Math.atan2(dy, h)); g.scale.set(len, 1, 1); }
// napis/obrazek: płaska tabliczka z materiałem z płótna
const sign = (par, w, h, mat, x, y, z, r) => P(par, plane(w, h), mat, x, y, z, { ol: 0, r });

/* ---------- bimbrownia: piec z cegły z ogniem, miedziany kocioł z manometrem, rurka do gąsiora z samogonem ---------- */
MODEL3D.bimbrownia = { fitW: .8, fitH: .85, build() {
  const r = G();
  P(r, rbox(.42, .32, .38, .04), 0xb5553a, -.06, .16, 0);                                                                             // piec
  for (let i = 0; i < 3; i++) P(r, box(.43, .012, .39), 0x7a3422, -.06, .07 + i * .1, 0, { ol: 0 });
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) P(r, box(.012, .088, .392), 0x7a3422, -.2 + j * .14 + (i % 2) * .07, .115 + i * .1 - .05 + .05, 0, { ol: 0 });
  P(r, box(.16, .12, .02), 0x2a1208, -.06, .11, .195, { ol: .01 }); const f = G(r, -.06, .1, .2, 'fire'); P(f, cone(.05, .1, 6), X3.glow(0xffa020), 0, .02, 0, { ol: 0 }); P(f, cone(.03, .07, 6), X3.glow(0xffe060), .03, .0, .01, { ol: 0 });
  P(r, box(.06, .06, .04), 0x5a5a5a, .03, .05, .2, { ol: .008 });                                                                     // drzwiczki popielnika
  P(r, lathe([[0, 0], [.17, .02], [.2, .14], [.16, .3], [.06, .36], [.04, .44], [0, .45]], 16), 0xc8743a, -.06, .32, 0);               // kocioł miedziany
  P(r, sph(.05), 0xe8a060, -.12, .55, .1, { ol: 0, s: [1, .5, 1] });
  for (let i = 0; i < 7; i++) { const a = -.6 + i * .4; P(r, sph(.012, 6, 4), 0x8a4a20, -.06 + Math.cos(a) * .2, .46, Math.sin(a) * .2, { ol: 0 }); }   // nity
  L(r, [.06, .52, .1], [.1, .56, .14], .012, .012, 0x8a4a20, { ol: .006 }); P(r, cyl(.045, .045, .02, 12, 'z'), 0xf4f0e6, .11, .58, .15, { r: [0, .5, 0], ol: .008 });   // manometr
  P(r, box(.004, .035, .004), 0xd02a1a, .115, .59, .162, { r: [0, .5, -.8], ol: 0 });
  L(r, [-.04, .75, 0], [.2, .82, 0], .022, .022, 0xc8743a, { capsule: false }); L(r, [.2, .82, 0], [.3, .45, 0], .022, .022, 0xc8743a, { capsule: false });
  const b = G(r, .32, 0, .02, 'bottle');
  P(b, lathe([[0, 0], [.11, 0], [.12, .04], [.12, .16], [.05, .22], [.035, .3], [0, .3]], 14), glassM(0xd8f0f0, .8), 0, 0, 0);
  P(b, cyl(.1, .1, .08, 12), 0xf3d36b, 0, .06, 0, { ol: 0 }); P(b, cyl(.04, .04, .05, 8), 0xa0703a, 0, .32, 0, { ol: .01 });
  P(b, box(.1, .05, .01), 0xefe6c8, 0, .14, .118, { ol: .006 }); P(b, box(.06, .01, .012), 0xc8201a, 0, .15, .12, { ol: 0 });
  const s = G(r, -.06, .82, 0, 'smoke'); puffs(s, 3, .05);
  return r;
}, pose(P, d, t) { const ready = d && !d.icon && d.t < 1.2; P.fire.scale.set(1, .8 + .3 * Math.sin(t * 17) + (ready ? .5 : 0), 1);
  animPuffs(P.smoke, t + ph(d), .5, .35, .05, 1);
  P.bottle.scale.setScalar(ready ? 1 + .08 * Math.sin(t * 20) : 1); } };

/* ---------- wyrzutnia gumofilców: proca z konara z dętką, w skórzanej kieszeni gumiak; z tyłu śmierdząca sterta z muchami ---------- */
MODEL3D.gumofilce = { fitW: .82, fitH: .92, build() {
  const r = G(), WD = 0x8a5a32, WDD = 0x5e3a1e;
  P(r, sph(.16, 12, 8), 0x6a4a2a, .12, 0, 0, { s: [1, .3, .9] });
  L(r, [.12, 0, 0], [.12, .44, 0], .05, .043, WD);
  L(r, [.12, .41, 0], [.03, .8, .14], .037, .03, WD); L(r, [.12, .41, 0], [.2, .8, -.14], .037, .03, WD);
  P(r, sph(.055, 10, 8), WD, .12, .43, 0, { s: [1, .9, 1.3] });
  P(r, sph(.018, 6, 4), WDD, .165, .2, .03, { s: [.6, 1, 1], ol: .006 }); P(r, sph(.014, 6, 4), WDD, .16, .32, -.02, { s: [.6, 1, 1], ol: .006 });
  for (const z of [1, -1]) { P(r, cyl(.036, .036, .045, 10), 0xc8302a, .115 - z * .078, .75, z * .124, { r: [z * .35, 0, z * .22], ol: .008 }); L(r, [.11, .3, z * .02], [.11, .38, z * .03], .006, .006, WDD, { ol: 0 }); }
  // skarpeta suszy się na ramieniu procy
  L(r, [.03, .79, .16], [.03, .64, .21], .026, .024, 0xd8d0c0, { ol: .008 }); L(r, [.03, .64, .21], [.1, .62, .21], .024, .022, 0xd8d0c0, { ol: .008 });
  P(r, cyl(.028, .028, .025, 8), 0xc8302a, .03, .74, .18, { r: [.4, 0, 0], ol: 0 }); P(r, sph(.012, 6, 4), 0xe8c8a8, .105, .625, .225, { ol: 0 });
  // dętka (dwa pasy) i kieszeń z gumiakiem
  for (const [n, x, z] of [['bandA', .03, .14], ['bandB', .2, -.14]]) { const b = G(r, x, .8, z, n); P(b, cyl(.016, .016, 1, 6, 'x'), 0x3a3434, .5, 0, 0, { ol: .007 }); }
  const pc = G(r, .1, .78, 0, 'pouch'); P(pc, rbox(.07, .11, .12, .02), 0x6a4022, -.02, 0, 0, { ol: .01 });
  const am = G(pc, 0, 0, 0, 'ammo'); SP3.at(am, .0, -.07, 0, .75, [0, 0, -.25], MODEL3D.p_boot.part);
  // sterta gumiaków
  SP3.at(r, -.34, 0, .1, 1.05, [0, .3, 0], MODEL3D.p_boot.part); SP3.at(r, -.2, 0, -.06, 1.05, [0, -.2, 0], MODEL3D.p_boot.part);
  SP3.at(r, -.3, .17, .0, 1, [0, .4, 1.3], MODEL3D.p_boot.part); SP3.at(r, -.42, 0, -.12, .95, [0, .9, -1.55], MODEL3D.p_boot.part);
  const sk = G(r, -.3, .3, .02, 'stink'); stink(sk, -.06, 0, .03, .18); stink(sk, .05, .02, -.02, .15); stink(sk, .0, .05, .05, .2);
  const fl = G(r, -.28, .45, 0, 'flies'); fly(fl, .12, 0, .04); fly(fl, -.1, .05, -.06);
  return r;
}, pose(P, d, t) { d = d || {}; const tt = t + ph(d), kick = d.kick > 0 ? d.kick / .25 : 0;
  const pull = ease(d.icon ? .8 : cl(1.15 - (d.t || 0) / 1.2, 0, 1));
  let px, py;
  if (kick > 0) { px = .14 + .14 * Math.sin((1 - kick) * PI); py = .8; } else { px = .1 - .32 * pull; py = .78 - .09 * pull; }
  P.pouch.position.set(px, py, 0); P.pouch.rotation.z = kick > 0 ? 0 : -.35 * pull;
  P.ammo.visible = kick <= 0 && (d.icon || pull > .12);
  bandTo(P.bandA, px - .02, py, .055); bandTo(P.bandB, px - .02, py, -.055);
  P.flies.rotation.y = tt * 3.1; P.flies.position.y = P.flies.userData.y0 + Math.sin(tt * 7) * .03;
  P.stink.scale.set(1, .85 + .2 * Math.sin(tt * 2.3), 1); P.stink.rotation.y = Math.sin(tt * 1.3) * .5; } };

/* ---------- wyrzutnia resztek: emaliowany gar w kropki z niedzielnym obiadem, chochla na sprężynie jako katapulta ---------- */
MODEL3D.resztki = { fitW: .82, fitH: .88, build() {
  const r = G(), EM = 0xf4f0e6, RED = 0xd8302a, BL = 0x2a5aa8, IRON = 0x55585e;
  P(r, lathe([[0, 0], [.22, 0], [.25, .03], [.26, .28], [.27, .3], [.245, .3], [.24, .28], [0, .28]], 18), EM, -.04, 0, 0);
  P(r, tor(.257, .013, 6, 24), BL, -.04, .3, 0, { r: [PI / 2, 0, 0], ol: .008 }); P(r, tor(.24, .01, 6, 24), BL, -.04, .012, 0, { r: [PI / 2, 0, 0], ol: 0 });
  for (const x of [-.31, .23]) P(r, tor(.045, .014, 6, 12), BL, x, .25, 0, { r: [PI / 2, 0, 0], ol: .008 });
  for (let i = 0; i < 12; i++) { const a = -.5 + (i % 6) * .55 + (i > 5 ? .27 : 0), y = i > 5 ? .1 : .2; P(r, sph(.028, 8, 6), RED, -.04 + Math.cos(a) * .257, y, Math.sin(a) * .257, { s: [.25, 1, 1], r: [0, -a, 0], ol: 0 }); }
  P(r, sph(.03, 8, 6), 0x3a2a20, -.04 + Math.cos(1.2) * .258, .16, Math.sin(1.2) * .258, { s: [.2, 1.3, 1], r: [0, -1.2, .3], ol: 0 });   // odprysk emalii
  // obiad: gulasz, kapusta, ziemniak, kość, ogon ryby
  P(r, cyl(.236, .236, .02, 18), 0x7a4a22, -.04, .284, 0, { ol: 0 });
  for (const [x, z, c, s] of [[-.1, .1, 0xd8b878, .05], [.05, .08, 0xe8782a, .03], [-.12, -.08, 0x8ccc58, .06], [.08, -.1, 0xd8b878, .04], [.0, .14, 0xe8782a, .025]]) P(r, sph(s, 8, 6), c, x, .285, z, { s: [1, .6, 1], ol: .008 });
  L(r, [-.1, .26, .1], [-.2, .43, .14], .022, .02, 0xf1ead8, { ol: .01 }); for (const z of [-.02, .02]) P(r, sph(.03, 8, 6), 0xf1ead8, -.205, .44, .14 + z, { ol: .008 });
  P(r, ext([[0, 0], [.05, .1], [.0, .08], [-.05, .1]], .015, .004), 0x8a9aa8, .08, .28, -.1, { r: [0, .3, -.3], ol: .008 });
  // wspornik z osią i sprężyną
  for (const z of [.075, -.075]) L(r, [-.27, .29, z], [-.2, .47, z * .8], .016, .014, IRON, { ol: .008 });
  P(r, cyl(.016, .016, .2, 8, 'z'), IRON, -.2, .47, 0, { ol: .008 }); for (let i = 0; i < 4; i++) P(r, tor(.03, .008, 5, 10), 0x9aa0a6, -.2, .47, -.045 + i * .03, { ol: .005 });
  // chochla (ramię katapulty): obraca się wokół osi; miska otwarta w lokalne +x
  const a = G(r, -.2, .47, 0, 'arm'), ST = 0xb8bec4;
  L(a, [0, 0, 0], [0, .4, 0], .016, .016, ST, { ol: .008 }); P(a, tor(.025, .007, 5, 10), ST, 0, -.02, 0, { r: [0, PI / 2, 0], ol: .005 });
  P(a, sph(.075, 12, 10), ST, -.01, .46, 0, { s: [.55, 1, 1], ol: .01 }); P(a, cyl(.06, .06, .01, 12, 'x'), 0x6a6e74, .03, .46, 0, { ol: 0 });
  const am = G(a, .05, .46, 0, 'ammo'); P(am, sph(.05, 10, 8), 0xc9a066, 0, 0, 0, { s: [1.2, .85, .95], ol: .01 }); P(am, sph(.01, 6, 4), 0x7a5a32, .04, .02, .04, { ol: 0 });
  const st = G(r, -.04, .3, 0, 'steam'); puffs(st, 3, .055);
  const fl = G(r, -.04, .5, 0, 'flies'); fly(fl, .16, 0, .05); fly(fl, -.12, .06, -.04);
  return r;
}, pose(P, d, t) { d = d || {}; const tt = t + ph(d), f = d.kick > 0 ? 1 - d.kick / .25 : 1;
  const k = d.kick > 0 ? (f < .3 ? ease(f / .3) : 1 - ease((f - .3) / .7)) : 0;
  P.arm.rotation.z = lerp(.72 + .03 * Math.sin(tt * 3), -.75, k); P.ammo.visible = d.kick > 0 ? f < .22 : true;
  animPuffs(P.steam, tt, .4, .3, .04, 1); P.flies.rotation.y = -tt * 2.7; P.flies.position.y = P.flies.userData.y0 + Math.sin(tt * 6) * .03; } };

/* ---------- miotacz wody święconej: kamienna chrzcielnica ze świecącą wodą, kropidło na sprężynie, skrzynka butelek, gołąbek ---------- */
MODEL3D.woda = { fitW: .8, fitH: .95, build() {
  const r = G(), ST = 0xc0bcae, STD = 0x9a968a, GOLD = 0xe8c040;
  P(r, rbox(.32, .06, .32, .02), STD, -.05, .03, 0);
  P(r, lathe([[0, 0], [.1, 0], [.1, .03], [.07, .05], [.058, .24], [.08, .27], [.1, .3], [0, .3]], 12), ST, -.05, .06, 0);
  P(r, lathe([[0, 0], [.08, 0], [.2, .05], [.25, .11], [.265, .14], [.245, .145], [0, .13]], 16), ST, -.05, .36, 0);
  P(r, tor(.255, .014, 6, 24), STD, -.05, .5, 0, { r: [PI / 2, 0, 0], ol: .008 });
  P(r, cyl(.24, .24, .01, 18), X3.glow(0x9ad8ff), -.05, .495, 0, { ol: 0 });
  for (const [x, z] of [[-.12, .05], [.02, -.08], [-.02, .1]]) P(r, sph(.02, 6, 4), X3.glow(0xffffff), x, .5, z, { s: [1.6, .2, 1], ol: 0 });
  P(r, box(.022, .1, .01), GOLD, -.05, .2, .065, { ol: .006 }); P(r, box(.06, .022, .01), GOLD, -.05, .22, .065, { ol: .006 });   // krzyżyk
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; P(r, sph(.02, 6, 4), STD, -.05 + Math.cos(a) * .2, .43, Math.sin(a) * .2, { ol: 0 }); }
  // wspornik, sprężyna i kropidło
  L(r, [.18, .42, 0], [.27, .6, 0], .02, .018, 0x55585e, { ol: .008 }); for (let i = 0; i < 4; i++) P(r, tor(.026, .008, 5, 10), 0xb8bec4, .225 + i * .016, .46 + i * .04, 0, { r: [PI / 2, 0, .5], ol: .005 });
  const a = G(r, .28, .6, 0, 'arm');
  L(a, [0, 0, 0], [0, .32, 0], .018, .016, 0x7a4a26, { ol: .008 }); P(a, cyl(.025, .025, .03, 8), 0xc9a24a, 0, .3, 0, { ol: .006 });
  P(a, sph(.055, 12, 10), 0xc8ccd0, 0, .36, 0, { ol: .01 }); for (let i = 0; i < 8; i++) { const b = i / 8 * PI * 2; P(a, sph(.009, 5, 4), 0x2a2a30, Math.cos(b) * .052, .36 + (i % 2 ? .02 : -.02), Math.sin(b) * .052, { ol: 0 }); }
  const dr = G(a, 0, .36, 0, 'drops'); for (let i = 0; i < 5; i++) P(dr, sph(.018, 6, 4), X3.glow(0x9ad8ff), .08 + i * .04, (i % 2 ? .03 : -.03) + i * .01, (i - 2) * .03, { s: [1.4, 1, 1], ol: 0 });
  // skrzynka z butelkami święconej
  P(r, rbox(.2, .12, .16, .015), 0xb08a52, -.33, .06, -.14, { ol: .012 }); P(r, box(.205, .015, .165), 0x7a5a32, -.33, .1, -.14, { ol: 0 });
  SP3.at(r, -.38, .06, -.14, .85, null, MODEL3D.p_holy.part); SP3.at(r, -.28, .06, -.12, .85, [0, 0, -.15], MODEL3D.p_holy.part);
  // gołąbek z gałązką
  const dv = G(r, -.05, .88, 0, 'dove');
  P(dv, sph(.045, 10, 8), 0xffffff, 0, 0, 0, { s: [1.5, .9, .9], ol: .008 }); P(dv, sph(.03, 8, 6), 0xffffff, .06, .03, 0, { ol: .008 });
  P(dv, cone(.012, .03, 5), 0xe8a030, .095, .03, 0, { r: [0, 0, -PI / 2], ol: .004 }); P(dv, sph(.007, 5, 4), 0x151515, .075, .04, .02, { ol: 0 });
  P(dv, ext([[0, 0], [-.07, .02], [-.09, -.01], [-.06, -.03]], .01, .003), 0xf4f4f4, -.06, 0, 0, { ol: .005 });
  const w = G(dv, 0, .02, 0, 'wing'); P(w, ext([[-.04, 0], [.04, 0], [.0, .02], [-.05, .09]], .01, .003), 0xf4f4f4, 0, 0, .02, { r: [-1.2, 0, 0], ol: .005 }); P(w, ext([[-.04, 0], [.04, 0], [.0, .02], [-.05, .09]], .01, .003), 0xe8e8e8, 0, 0, -.02, { r: [1.2, 0, 0], ol: .005 });
  L(dv, [.09, .02, 0], [.13, -.01, .01], .004, .004, 0x4a7a2a, { ol: 0 }); P(dv, sph(.012, 5, 4), 0x6a9a3a, .12, 0, .015, { s: [1.4, .6, .8], ol: 0 });
  return r;
}, pose(P, d, t) { d = d || {}; const tt = t + ph(d);
  let rot;
  if (d.icon) rot = .3 + .05 * Math.sin(tt * 2);
  else if (d.kick > 0) { const f = 1 - d.kick / .25; rot = lerp(1.8, -.7, ease(f * 3)) + (f > .5 ? (f - .5) * .6 : 0); }
  else { const k = cl(1 - (d.t || 0) / 2.4, 0, 1); rot = k < .7 ? lerp(-.5, 1.8, ease(k / .7)) : 1.8 + Math.sin(tt * 9) * .04; }
  P.arm.rotation.z = rot; P.drops.visible = !!(d.kick > 0); P.drops.scale.setScalar(.5 + (d.kick > 0 ? 1 - d.kick / .25 : 0));
  const a = tt * .9; P.dove.position.set(-.05 + Math.cos(a) * .16, .88 + Math.sin(tt * 2) * .03, Math.sin(a) * .1); P.dove.rotation.y = -a - PI / 2 + PI;
  P.wing.rotation.x = Math.sin(tt * 18) * .5; } };

/* ---------- słoje z ogórkami: wielki słój na taborecie (ogórek z oczami, koperek, czosnek), kraciasta szmatka, piramida słoików ---------- */
MODEL3D.pralka = { fitW: .82, fitH: .9, build() {
  const r = G(), WD = 0xb07a42, WDD = 0x7a5230;
  P(r, rbox(.38, .04, .34, .015), WD, .1, .3, 0);
  for (const x of [-.14, .14]) for (const z of [-.12, .12]) L(r, [.1 + x, .29, z], [.1 + x * 1.18, 0, z * 1.2], .02, .018, WDD, { ol: .008 });
  P(r, box(.32, .02, .02), WDD, .1, .1, .13, { ol: .006 }); P(r, box(.02, .02, .27), WDD, .26, .1, 0, { ol: .006 });
  const j = G(r, .1, .32, 0, 'jar');
  // ogórki (jeden z oczami i uśmiechem), koperek, czosnek, ziele
  for (const [x, z, h, c, a] of [[-.07, -.06, .24, 0x3e7a22, .1], [.06, -.07, .22, 0x4e8a2a, -.15], [-.08, .06, .2, 0x2e6a1a, -.08], [.08, .05, .23, 0x5a9a32, .12]]) {
    P(j, cap(.036, .032, h, 8), c, x, .03, z, { r: [0, 0, a], ol: .008 }); for (let i = 0; i < 4; i++) P(j, sph(.009, 5, 4), 0x2a5a14, x - Math.sin(a) * (.05 + i * .045) + .03, .07 + i * .045, z + .025, { ol: 0 }); }
  const pk = G(j, .0, .02, .07, 'pick'); P(pk, cap(.04, .036, .2, 8), 0x5a9a32, 0, 0, 0, { ol: .008 });
  for (const x of [-.018, .018]) { P(pk, sph(.017, 8, 6), 0xffffff, x, .17, .03, { ol: .004 }); P(pk, sph(.008, 6, 4), 0x151515, x + .004, .168, .045, { ol: 0 }); }
  P(pk, tor(.016, .004, 4, 10, PI), 0x1a3a0a, 0, .135, .038, { r: [0, 0, PI], ol: 0 }); for (let i = 0; i < 3; i++) P(pk, sph(.008, 5, 4), 0x2e6a1a, (i - 1) * .022, .07 + i * .02, .037, { ol: 0 });
  for (const [x, z] of [[.1, -.02], [-.1, .0]]) { L(j, [x, .02, z], [x * .8, .32, z], .005, .005, 0x2e5a14, { ol: 0 }); for (let i = 0; i < 5; i++) P(j, sph(.01, 5, 4), 0xd8c840, x * .8 + Math.cos(i * 1.3) * .025, .33, z + Math.sin(i * 1.3) * .025, { ol: 0 }); }
  P(j, sph(.025, 8, 6), 0xf4f0e0, .03, .02, .1, { s: [1, .8, 1], ol: .006 }); P(j, sph(.022, 8, 6), 0xf4f0e0, -.1, .02, -.02, { ol: .006 });
  P(j, cyl(.138, .138, .008, 18), 0xc8d47a, 0, .3, 0, { ol: 0 });
  P(j, lathe([[0, 0], [.14, 0], [.15, .02], [.15, .34], [.125, .38], [.125, .41], [0, .41]], 18), glassM(0xe2f0c8, .42), 0, 0, 0, { ol: .014 });
  P(j, sph(.02, 6, 4), 0xffffff, -.1, .2, .1, { s: [.5, 4, .5], ol: 0 });
  sign(j, .17, .1, X3.label('OGÓRKI\n1982', .68, .4, '#f4ecd0', '#2e5a1a', '900 '), 0, .15, .153);
  P(j, box(.18, .11, .004), 0x2e5a1a, 0, .15, .1505, { ol: 0 });
  // pokrywka z szmatką w kratkę i sznurkiem
  const ld = G(j, 0, .41, 0, 'lid');
  P(ld, cyl(.13, .13, .03, 16), 0xc9a24a, 0, .01, 0, { ol: .01 });
  const chk = X3.tex(64, 64, (g, W, H) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#f4f0e8' : '#d02a20'; g.fillRect(x * 8, y * 8, 8, 8); } });
  P(ld, cyl(.175, .14, .06, 16), chk, 0, .0, 0, { ol: .012 }); P(ld, tor(.135, .008, 4, 18), 0x8a6a3a, 0, -.005, 0, { r: [PI / 2, 0, 0], ol: 0 });
  // piramida słoików
  const jr = (x, y, z) => SP3.at(r, x, y, z, .82, null, g => MODEL3D.p_soap.part(g, true));
  jr(-.4, 0, .06); jr(-.285, 0, .07); jr(-.17, 0, .08); jr(-.345, .165, .06); jr(-.23, .165, .07); jr(-.29, .33, .065);
  return r;
}, pose(P, d, t) { d = d || {}; const tt = t + ph(d), f = d.kick > 0 ? 1 - d.kick / .25 : 1, k = d.kick > 0 ? Math.sin(f * PI) : 0;
  P.lid.position.y = P.lid.userData.y0 + k * .12; P.lid.rotation.z = k * .35;
  P.pick.position.y = P.pick.userData.y0 + k * .07 + .006 * Math.sin(tt * 5); P.pick.rotation.z = Math.sin(tt * 2) * .06;
  P.jar.scale.set(1 + k * .05, 1 - k * .05, 1 + k * .05); } };

/* ---------- carski samowar: mosiądz z medalami, kranik w +x, uchwyty, korona i czajniczek w kwiatki; strzał = bucha parą ---------- */
MODEL3D.samowar = { fitW: .72, fitH: .9, build() {
  const r = G(), BR = 0xd4a43a, BRD = 0xa87a20, WH = 0xf4f0e6;
  for (const x of [-.1, .1]) for (const z of [-.1, .1]) P(r, sph(.03, 8, 6), BRD, x, .03, z, { ol: .008 });
  P(r, rbox(.27, .04, .27, .015), BRD, 0, .07, 0);
  P(r, lathe([[0, 0], [.1, 0], [.06, .04], [.05, .08], [.09, .1], [0, .1]], 14), BR, 0, .09, 0);
  P(r, lathe([[0, 0], [.12, 0], [.18, .06], [.2, .16], [.19, .28], [.14, .36], [.09, .4], [0, .4]], 18), BR, 0, .19, 0);
  P(r, tor(.2, .012, 6, 24), BRD, 0, .35, 0, { r: [PI / 2, 0, 0], ol: .006 }); P(r, tor(.185, .01, 6, 24), BRD, 0, .23, 0, { r: [PI / 2, 0, 0], ol: .006 });
  for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; P(r, box(.008, .1, .008), BRD, Math.cos(a) * .194, .29, Math.sin(a) * .194, { r: [0, -a, 0], ol: 0 }); }
  // medale z wystaw (front, +z)
  for (const [a, y] of [[.85, .4], [1.25, .41], [1.65, .4], [1.25, .31]]) { const x = Math.cos(a) * .196, z = Math.sin(a) * .196;
    P(r, cyl(.024, .024, .008, 12, 'x'), 0xf2d860, x, y, z, { r: [0, -a, 0], ol: .005 }); P(r, cyl(.013, .013, .01, 10, 'x'), 0xb88a20, x * 1.02, y, z * 1.02, { r: [0, -a, 0], ol: 0 }); }
  // uchwyty (w ±z) z czarnymi rączkami
  for (const a of [2.2, -2.2]) { const c = Math.cos(a), sn = Math.sin(a); P(r, tor(.06, .012, 6, 12, PI), BRD, c * .17, .45, sn * .17, { r: [0, -a, -PI / 2], ol: .006 }); P(r, cap(.018, .018, .07, 8), 0x2a1a10, c * .235, .415, sn * .235, { ol: .006 }); }
  // kranik w +x
  L(r, [.17, .28, 0], [.3, .28, 0], .022, .02, BR, { capsule: false, ol: .008 }); P(r, cyl(.024, .014, .06, 8), BR, .3, .24, 0, { ol: .008 });
  P(r, box(.022, .07, .018), 0x2a1a10, .27, .32, 0, { r: [0, 0, -.4], ol: .006 }); P(r, sph(.012, 6, 4), 0xd8eef8, .3, .195, 0, { s: [1, 1.4, 1], ol: 0 });
  // komin z koroną, czajniczek
  P(r, cyl(.055, .05, .08, 12), BR, 0, .62, 0); P(r, cyl(.09, .075, .04, 12), BRD, 0, .67, 0);
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; P(r, cone(.016, .04, 4), BR, Math.cos(a) * .08, .705, Math.sin(a) * .08, { ol: .004 }); }
  P(r, sph(.085, 14, 10), WH, 0, .77, 0, { s: [1.15, .8, 1] });
  for (const [a, y, c] of [[1.2, .78, 0x2a5ad8], [1.9, .76, 0xd8302a], [.6, .76, 0x2a5ad8], [2.6, .78, 0x3a9a3a]]) P(r, sph(.018, 6, 4), c, Math.cos(a) * .095, y, Math.sin(a) * .083, { s: [.4, 1, 1], r: [0, -a, 0], ol: 0 });
  L(r, [.07, .76, 0], [.15, .82, 0], .022, .012, WH, { ol: .007 }); P(r, tor(.035, .01, 5, 10, PI * 1.2), WH, -.1, .78, 0, { r: [0, 0, PI / 2 + .3], ol: .006 });
  const ld = G(r, 0, .83, 0, 'lid'); P(ld, sph(.045, 10, 6), WH, 0, 0, 0, { s: [1, .5, 1], ol: .006 }); P(ld, sph(.016, 6, 4), 0xe8c040, 0, .025, 0, { ol: .005 });
  const st = G(r, .16, .84, 0, 'steam'); puffs(st, 3, .04);
  const jt = G(r, .32, .2, 0, 'jet'); for (let i = 0; i < 5; i++) P(jt, sph(.05 + i * .015, 10, 8), smokeM(), .06 + i * .09, .03 + i * .02, 0, { ol: 0 });
  return r;
}, pose(P, d, t) { d = d || {}; const tt = t + ph(d), kick = d.kick > 0 ? d.kick / .25 : 0;
  animPuffs(P.steam, tt, .45, .25, .06, 1);
  P.jet.visible = kick > 0; if (kick > 0) { const f = 1 - kick; P.jet.scale.set(.4 + f * 1.4, .6 + f * .8, .6 + f * .8); }
  P.lid.position.y = P.lid.userData.y0 + Math.abs(Math.sin(tt * (kick > 0 ? 40 : 6))) * (kick > 0 ? .03 : .005); P.lid.rotation.z = kick > 0 ? Math.sin(tt * 30) * .2 : 0; } };

/* ---------- carska armata: brązowa lufa z pierścieniami na drewnianej lawecie, koła ze szprychami, stos kul; odrzut przy strzale ---------- */
MODEL3D.armata = { fitW: .92, fitH: .62, build() {
  const r = G(), WD = 0x7a4a26, BZ = 0xc8962e, BZD = 0x8a6418, IRON = 0x3a3a3e;
  const gun = G(r, 0, 0, 0, 'gun');
  for (const z of [.08, -.08]) { P(gun, ext([[-.4, 0], [-.32, 0], [.08, .2], [.16, .26], [.12, .32], [.04, .32], [-.38, .07]], .035, .008), WD, 0, 0, z, { ol: .012 });
    P(gun, box(.18, .015, .04), IRON, -.12, .13, z, { r: [0, 0, .46], ol: .005 }); }
  P(gun, box(.12, .04, .14), WD, -.3, .06, 0, { r: [0, 0, .4], ol: .01 }); P(gun, box(.1, .05, .14), WD, .06, .2, 0, { ol: .01 });
  P(gun, cyl(.025, .025, .44, 8, 'z'), IRON, .04, .19, 0, { ol: .008 });
  const wh = G(gun, .04, .19, 0, 'wheels'); for (const z of [.19, -.19]) spokeWheel(wh, 0, 0, z, .18, 0x8a5a32);
  const b = G(gun, .1, .33, 0, 'barrel');
  P(b, lathe([[0, -.3], [.07, -.3], [.092, -.27], [.096, -.2], [.084, -.18], [.088, -.1], [.08, -.08], [.076, .1], [.068, .12], [.07, .3], [.08, .33], [.1, .38], [.094, .42], [.06, .42], [.055, .38], [0, .38]], 16), BZ, 0, 0, 0, { r: [0, 0, -PI / 2] });
  for (const x of [-.22, .1, .32]) P(b, tor(x > 0 ? .078 : .094, .014, 6, 18), BZD, x, 0, 0, { r: [0, PI / 2, 0], ol: .006 });
  P(b, cyl(.056, .056, .01, 14, 'x'), 0x151210, .42, 0, 0, { ol: 0 });
  P(b, sph(.04, 10, 8), BZ, -.33, 0, 0, { ol: .01 }); P(b, cyl(.02, .02, .05, 8, 'x'), BZ, -.31, 0, 0, { ol: .006 });
  P(b, cyl(.03, .03, .26, 10, 'z'), BZD, 0, 0, 0, { ol: .008 });
  for (const x of [-.06, .04]) P(b, tor(.03, .01, 5, 10, PI), BZD, x, .075, 0, { r: [0, 0, 0], ol: .005 });   // delfiny (uchwyty)
  P(b, box(.5, .008, .01), 0xf4dc8a, .05, .07, .045, { ol: 0, r: [.6, 0, 0] });                                // odblask
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; P(b, sph(.014, 6, 4), BZD, .39, Math.cos(a) * .09, Math.sin(a) * .09, { ol: 0 }); }   // ornament wylotu
  const sp = G(b, -.24, .09, 0, 'spark'); L(sp, [0, -.03, 0], [0, .02, 0], .006, .006, 0x6a5a40, { ol: 0 }); P(sp, sph(.022, 6, 4), X3.glow(0xffd040), 0, .03, 0, { ol: 0 }); P(sp, sph(.012, 6, 4), X3.glow(0xffffff), 0, .03, 0, { ol: 0 });
  // stos kul (z boku, z tyłu)
  for (const [x, y, z] of [[-.36, .07, .17], [-.22, .07, .22], [-.3, .07, .3], [-.29, .18, .23]]) SP3.at(r, x, y, z, .7, null, g => MODEL3D.p_ball.part(g, 1));
  const sm = G(r, .5, .43, 0, 'smoke'); for (let i = 0; i < 5; i++) P(sm, sph(.06 + i * .012, 10, 8), smokeM(), i * .07, Math.sin(i * 2) * .03, (i % 2 - .5) * .06, { ol: 0 });
  return r;
}, pose(P, d, t) { d = d || {}; const tt = t + ph(d), k = d.kick > 0 ? d.kick / .25 : 0, rec = k * k;
  P.gun.position.x = -.1 * rec; P.barrel.rotation.z = .2 + .12 * rec; P.wheels.rotation.z = .1 / .18 * rec;
  P.smoke.visible = k > 0; if (k > 0) P.smoke.scale.setScalar(.5 + (1 - k) * 1.3);
  P.spark.scale.setScalar(.8 + .4 * Math.abs(Math.sin(tt * 23))); P.spark.rotation.y = tt * 5; } };

/* ---------- meblościanka PRL: przeszklona witryna z kryształami, szuflady, serwetka, jeleń i wazon na górze; im mniej hp, tym bardziej rozbita ---------- */
MODEL3D.szafa = { fitW: .8, fitH: 1.0, build() {
  const r = G(), WD = 0x6e4426, WL = 0x8a5a32, IN = 0x3a2414, BRASS = 0xe8c050;
  P(r, box(.74, .05, .3), 0x4a2c16, 0, .025, 0);
  P(r, box(.76, .04, .33), WL, 0, .95, 0, { ol: .014 });
  for (const x of [-.355, .355]) P(r, box(.03, .9, .3), WD, x, .5, 0);
  P(r, box(.7, .9, .02), IN, 0, .5, -.14, { ol: 0 }); P(r, box(.7, .03, .3), WD, 0, .465, 0, { ol: .01 }); P(r, box(.7, .02, .26), WD, 0, .7, -.01, { ol: .008 });
  // szuflady (dolna stała, górna wysuwa się przy zniszczeniu)
  P(r, box(.68, .19, .02), WL, 0, .155, .14, { ol: .012 }); P(r, cyl(.012, .012, .1, 8, 'x'), BRASS, 0, .16, .16, { ol: .006 });
  const dw = G(r, 0, .345, .14, 'drawer'); P(dw, box(.68, .17, .02), WL, 0, 0, 0, { ol: .012 }); P(dw, cyl(.012, .012, .1, 8, 'x'), BRASS, 0, 0, .02, { ol: .006 });
  P(dw, box(.64, .14, .2), 0x9a6a3a, 0, 0, -.1, { ol: .008 });
  // kryształy i filiżanki w witrynie
  const cr = G(r, 0, 0, 0, 'crys'), CR = 0xd6ecf8;
  for (let i = 0; i < 5; i++) { const x = -.26 + i * .13; P(cr, lathe([[0, 0], [.035, 0], [.012, .02], [.01, .07], [.04, .1], [.045, .15], [0, .14]], 6), CR, x, .71, .02, { ol: .007 }); }
  P(cr, lathe([[0, 0], [.04, 0], [.06, .04], [.1, .1], [.0, .08]], 8), CR, .17, .48, .01, { ol: .008 });     // misa
  P(cr, lathe([[0, 0], [.04, 0], [.05, .1], [.03, .16], [.045, .2], [0, .19]], 6), 0xb8dcf0, -.2, .48, .0, { ol: .008 });   // wazon kryształowy
  for (const [x, c] of [[-.06, 0xd83a2a], [.02, 0x3a9a3a], [-.02, 0xe8c040]]) { P(cr, cyl(.028, .022, .05, 10), c, x, .505, .05, { ol: .006 }); P(cr, cyl(.04, .04, .006, 10), 0xf4f0e6, x, .482, .05, { ol: .004 }); }
  // drzwi szklane: prawe stałe, lewe na zawiasie
  const GL = glassM(0xcfeaf8, .3);
  const fr = (g, x0) => { for (const [x, y, w, h] of [[x0, .7, .02, .46], [x0 + .33, .7, .02, .46], [x0 + .165, .48, .35, .02], [x0 + .165, .92, .35, .02]]) P(g, box(w, h, .02), WL, x, y, 0, { ol: .008 });
    P(g, plane(.33, .42), GL, x0 + .165, .7, 0, { ol: 0 }); P(g, box(.012, .25, .003), 0xffffff, x0 + .1, .72, .005, { r: [0, 0, -.5], ol: 0 }); };
  fr(r, .015); r.children.slice(-6).forEach(m => m.position.z += .15);
  const door = G(r, -.345, 0, .15, 'door'); fr(door, 0);
  P(r, cyl(.01, .01, .05, 6), BRASS, -.015, .7, .17, { ol: .004 }); P(r, cyl(.01, .01, .05, 6), BRASS, .015, .7, .17, { ol: .004 });
  // serwetka, wazon z kwiatkiem, jeleń
  P(r, cyl(.16, .16, .006, 16), 0xffffff, -.02, .972, .03, { ol: .006 }); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; P(r, sph(.02, 6, 4), 0xffffff, -.02 + Math.cos(a) * .16, .972, .03 + Math.sin(a) * .16, { s: [1, .3, 1], ol: 0 }); }
  P(r, lathe([[0, 0], [.03, 0], [.04, .05], [.02, .1], [.03, .12], [0, .12]], 10), 0x2a5ad8, -.24, .97, 0, { ol: .008 });
  L(r, [-.24, 1.08, 0], [-.23, 1.17, 0], .005, .005, 0x3a7a22, { ol: 0 }); P(r, sph(.025, 8, 6), 0xd82a2a, -.23, 1.18, 0, { ol: .006 });
  const dr = G(r, .12, .975, .02, 'deer'), DC = 0xb07a3a;
  P(dr, rbox(.11, .022, .06, .008), 0x3a2a1a, 0, .011, 0, { ol: .005 });
  P(dr, cap(.03, .028, .1, 8), DC, -.05, .1, 0, { r: [0, 0, -PI / 2], ol: .007 });
  for (const [x, z] of [[-.045, .015], [-.045, -.015], [.035, .015], [.035, -.015]]) L(dr, [x, .1, z], [x, .02, z], .008, .006, DC, { ol: .005 });
  L(dr, [.05, .11, 0], [.075, .17, 0], .015, .013, DC, { ol: .006 }); P(dr, sph(.022, 8, 6), DC, .09, .18, 0, { s: [1.4, .9, .9], ol: .006 }); P(dr, sph(.006, 5, 4), 0x151515, .118, .175, 0, { ol: 0 });
  for (const z of [.012, -.012]) { L(dr, [.08, .2, z], [.06, .26, z * 3], .005, .004, 0x5a3a1a, { ol: .003 }); L(dr, [.065, .24, z * 2.5], [.09, .27, z * 3], .004, .003, 0x5a3a1a, { ol: .003 }); L(dr, [.06, .26, z * 3], [.04, .29, z * 3.5], .004, .003, 0x5a3a1a, { ol: .003 }); }
  P(dr, sph(.012, 6, 4), 0xffffff, -.1, .11, 0, { ol: .004 });
  // pęknięcia: c1 (lżej), c2 (rozbita: dziura w boku, odłamki szkła na ziemi)
  const c1 = G(r, 0, 0, .162, 'crack1');
  for (const [x, y, a, l] of [[.12, .75, .6, .14], [.17, .69, -.4, .1], [.08, .67, -1.2, .09], [.21, .79, 1.1, .08]]) P(c1, box(l, .006, .004), 0x151010, x, y, 0, { r: [0, 0, a], ol: 0 });
  P(c1, box(.12, .01, .004), 0x151010, .25, .2, -.02, { r: [0, 0, .3], ol: 0 }); P(c1, box(.05, .03, .02), 0xd8b080, .3, .07, 0, { r: [0, 0, .8], ol: .004 });
  const c2 = G(r, 0, 0, 0, 'crack2');
  P(c2, ext([[0, 0], [.06, .03], [.1, -.02], [.08, -.08], [.03, -.06], [-.02, -.1], [-.03, -.03]], .04, .005), 0x1a0e06, .36, .3, 0, { r: [0, PI / 2, 0], ol: .006 });
  for (let i = 0; i < 6; i++) P(c2, cone(.03, .02, 3), CR, -.3 + i * .12, .01, .22 + (i % 2) * .06, { r: [PI / 2, i, 0], s: [1, 1, .3], ol: .004 });
  for (const [x, y, a] of [[-.2, .3, .4], [-.1, .2, -.8], [.15, .62, 1.3]]) P(c2, box(.14, .006, .004), 0x151010, x, y, .17, { r: [0, 0, a], ol: 0 });
  P(c2, box(.08, .02, .03), WL, .25, .015, .25, { r: [0, .6, 0], ol: .006 });
  return r;
}, pose(P, d, t) { d = d || {}; const h = d.max ? d.hp / d.max : 1, tt = t + ph(d);
  P.crack1.visible = h < .66; P.crack2.visible = h < .33; P.crys.visible = h >= .33;
  P.drawer.position.z = P.drawer.userData.z0 + (h < .66 ? .1 : 0); P.drawer.rotation.z = h < .33 ? -.12 : 0;
  P.door.rotation.y = h < .33 ? -.75 + Math.sin(tt * 2) * .05 : h < .66 ? -.2 : 0; P.door.rotation.z = h < .33 ? -.14 : 0;
  P.deer.rotation.z = h < .33 ? PI / 2 : h < .66 ? .3 : 0; P.deer.position.y = P.deer.userData.y0 + (h < .33 ? .03 : 0); } };

/* ---------- telewizor Rubin: drewniana skrzynka na nóżkach, świecący obraz kontrolny, gałki, antena z folią; przy połowie hp pęknięty ekran ---------- */
MODEL3D.rubin = { fitW: .8, fitH: 1.0, build() {
  const r = G(), WD = 0x7a4a26, WDD = 0x4a2a14;
  for (const x of [-.24, .24]) for (const z of [-.13, .13]) { L(r, [x, .24, z], [x * 1.2, 0, z * 1.25], .022, .014, WDD, { ol: .008 }); P(r, cyl(.016, .016, .03, 6), 0xc9a24a, x * 1.2, .015, z * 1.25, { ol: .004 }); }
  const tv = G(r, 0, 0, 0, 'tv');
  P(tv, rbox(.66, .48, .44, .05), WD, 0, .47, 0);
  P(tv, rbox(.62, .44, .02, .03), 0x5a3418, 0, .47, .215, { ol: .008 });
  P(tv, rbox(.44, .34, .03, .045), 0x1e1814, -.07, .49, .225, { ol: .01 });
  const card = X3.tex(256, 192, (g, W, H) => {
    g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, W, H); g.strokeStyle = '#e8e8e8'; g.lineWidth = 2;
    for (let x = 0; x <= W; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y <= H; y += 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    const cols = ['#ffffff', '#f0e020', '#20e0e8', '#20d040', '#e030e0', '#f02a20', '#2040f0', '#101010'];
    g.save(); g.beginPath(); g.arc(W / 2, H / 2, H * .44, 0, 7); g.clip(); cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(W * .14 + i * W * .09, H * .22, W * .09 + 1, H * .38); });
    g.fillStyle = '#101010'; g.fillRect(0, H * .6, W, H * .1); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fff' : '#111'; g.fillRect(W * .14 + i * W * .09, H * .6, W * .09, H * .1); }
    g.fillStyle = '#f0f0f0'; g.fillRect(0, H * .7, W, H * .1); g.restore();
    g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.beginPath(); g.arc(W / 2, H / 2, H * .44, 0, 7); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.moveTo(W / 2, H * .08); g.lineTo(W / 2, H * .92); g.moveTo(W * .3, H / 2); g.lineTo(W * .7, H / 2); g.stroke();
    g.fillStyle = '#101010'; g.fillRect(W * .4, H * .73, W * .2, H * .12); g.fillStyle = '#fff'; g.font = '900 20px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ПТВ 1', W / 2, H * .79);
    const v = g.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, W * .62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = v; g.fillRect(0, 0, W, H); }, false);
  sign(tv, .4, .3, card, -.07, .49, .242);
  P(tv, box(.03, .25, .002), 0xffffff, -.2, .52, .243, { r: [0, 0, -.4], ol: 0 });
  // panel z gałkami i głośnikiem
  for (const y of [.62, .52]) { P(tv, cyl(.034, .034, .03, 12, 'z'), 0xd8c8a0, .215, y, .235, { ol: .008 }); P(tv, box(.006, .03, .01), 0x3a2414, .215, y + .008, .252, { r: [0, 0, y > .6 ? .6 : -.3], ol: 0 }); }
  for (let i = 0; i < 5; i++) P(tv, box(.08, .008, .006), 0x2a1a0e, .215, .33 + i * .022, .228, { ol: 0 });
  P(tv, sph(.01, 6, 4), X3.glow(0xff4020), .17, .7 - .0, .228, { ol: 0 });
  sign(tv, .22, .05, X3.label('РУБИН', .88, .2, '#5a3418', '#f0c850', '900 '), -.07, .285, .228);
  // serwetka, wazonik, antena z folią
  P(tv, cyl(.17, .17, .006, 16), 0xffffff, -.08, .715, .02, { ol: .005 }); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; P(tv, sph(.022, 6, 4), 0xffffff, -.08 + Math.cos(a) * .17, .715, .02 + Math.sin(a) * .17, { s: [1, .3, 1], ol: 0 }); }
  P(tv, lathe([[0, 0], [.03, 0], [.035, .04], [.015, .08], [.022, .1], [0, .1]], 10), 0xd8402a, -.2, .715, .05, { ol: .007 }); L(tv, [-.2, .8, .05], [-.19, .88, .05], .004, .004, 0x3a7a22, { ol: 0 }); P(tv, sph(.022, 6, 4), 0xf2d040, -.19, .89, .05, { ol: .005 });
  const an = G(tv, .1, .72, -.06, 'ant'); P(an, sph(.05, 10, 6), 0x1e1e1e, 0, 0, 0, { s: [1, .5, 1], ol: .008 });
  L(an, [0, .02, 0], [-.22, .3, -.04], .007, .006, 0xc0c4c8, { ol: .005 }); L(an, [0, .02, 0], [.17, .3, .0], .007, .006, 0xc0c4c8, { ol: .005 });
  P(an, sph(.012, 6, 4), 0xc0c4c8, .17, .3, 0, { ol: .004 }); P(an, sph(.04, 8, 6), 0xdde2e8, -.22, .3, -.04, { s: [1, .8, .7], ol: .007 });   // folia aluminiowa
  // pęknięty ekran i iskry
  const ck = G(tv, -.07, .49, .245, 'crack');
  sign(ck, .4, .3, X3.tex(256, 192, (g, W, H) => { g.lineCap = 'round'; const cx = W * .62, cy = H * .4;
    for (const [w, c] of [[6, 'rgba(10,10,10,.95)'], [2, 'rgba(255,255,255,.9)']]) { g.strokeStyle = c; g.lineWidth = w;
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + .3; let x = cx, y = cy; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 4; j++) { x += Math.cos(a + (j % 2 ? .4 : -.3)) * 26; y += Math.sin(a + (j % 2 ? .4 : -.3)) * 22; g.lineTo(x, y); } g.stroke(); }
      g.beginPath(); g.arc(cx, cy, 18, 0, 7); g.stroke(); g.beginPath(); g.arc(cx, cy, 40, .5, 4); g.stroke(); }
    g.fillStyle = 'rgba(20,20,20,.6)'; g.beginPath(); g.arc(cx, cy, 10, 0, 7); g.fill(); }, false), 0, 0, .002);
  const spk = G(ck, .1, -.04, .02, 'spark'); for (let i = 0; i < 4; i++) P(spk, box(.04, .008, .008), X3.glow(i % 2 ? 0xfff080 : 0xbfe8ff), Math.cos(i * 1.6) * .03, Math.sin(i * 1.6) * .03, 0, { r: [0, 0, i * 1.6], ol: 0 });
  return r;
}, pose(P, d, t) { d = d || {}; const h = d.max ? d.hp / d.max : 1, tt = t + ph(d);
  P.crack.visible = h < .5; P.spark.visible = h < .5 && (tt * 3) % 1 < .35; P.spark.rotation.z = tt * 7;
  P.ant.rotation.z = Math.sin(tt * 1.7) * .06; P.ant.rotation.x = Math.sin(tt * 1.1) * .05; } };

/* ---------- piła łańcuchowa „Дружба” na kozłach: przy pracy (d.rev) łańcuch biegnie, piła drży, dymi i warczy; kanister bimbru ---------- */
MODEL3D.pila = { fitW: .92, fitH: .82, build() {
  const r = G(), WD = 0xa87440, WDD = 0x7a5230, OR = 0xe8701a, BK = 0x1e1e1e;
  P(r, box(.76, .05, .09), WD, .02, .35, 0, { ol: .012 });
  for (const x of [-.24, .22]) { for (const s of [1, -1]) for (const q of [1, -1]) L(r, [x, .34, 0], [x + s * .07, 0, q * .15], .02, .018, WDD, { ol: .008 }); P(r, box(.02, .02, .22), WDD, x, .14, 0, { ol: .006 }); }
  P(r, sph(.1, 10, 6), 0xe8d0a0, .3, 0, 0, { s: [1.4, .2, 1], ol: 0 }); for (let i = 0; i < 6; i++) P(r, box(.015, .006, .01), 0xd8b880, .2 + i * .04, .02, (i % 3 - 1) * .06, { r: [0, i, 0], ol: 0 });
  // kanister „XXX”
  P(r, rbox(.13, .18, .09, .02), 0xc8201a, -.3, .09, .22); P(r, tor(.03, .01, 5, 10, PI), 0xa01810, -.3, .18, .22, { ol: .006 }); P(r, cyl(.015, .015, .03, 6), 0xd8c040, -.26, .19, .22, { ol: .005 });
  sign(r, .09, .045, X3.label('XXX', .5, .25, '#f4f0e6', '#c8201a', '900 '), -.3, .1, .2655);
  const s = G(r, 0, .375, 0, 'saw');
  P(s, rbox(.28, .17, .15, .03), OR, -.12, .1, 0); P(s, rbox(.12, .14, .16, .02), 0x3a3a3e, -.2, .1, 0, { ol: .008 });
  for (let i = 0; i < 4; i++) P(s, box(.1, .008, .17), 0x5a5a5e, -.2, .05 + i * .03, 0, { ol: 0 });
  P(s, tor(.075, .014, 6, 12, PI), BK, -.12, .18, 0, { ol: .008 }); P(s, tor(.05, .014, 6, 12), BK, -.32, .1, 0, { ol: .008 });
  P(s, cyl(.05, .05, .02, 12, 'z'), 0x4a4a4e, -.18, .09, .085, { ol: .006 }); P(s, cap(.012, .012, .05, 6), BK, -.18, .12, .1, { r: [0, 0, PI / 2], ol: .005 });
  P(s, cyl(.018, .018, .02, 8), 0xd8201a, -.05, .2, .04, { ol: .005 });
  sign(s, .19, .045, X3.label('ДРУЖБА', .86, .2, '#e8701a', '#ffffff', '900 '), -.06, .1, .0765);
  P(s, box(.06, .1, .1), BK, .05, .08, 0, { ol: .008 });
  P(s, ext([[0, -.035], [.4, -.035], [.44, 0], [.4, .035], [0, .035]], .016, .004), 0xa8acb0, .06, .08, 0, { ol: .008 });
  P(s, box(.34, .008, .018), 0xd8dce0, .24, .085, 0, { ol: 0 });
  const ch = G(s, 0, 0, 0, 'chain');
  for (let i = 0; i < 10; i++) for (const y of [.118, .042]) P(ch, box(.02, .02, .022), 0x3a3a3e, .09 + i * .04, y, 0, { r: [0, 0, PI / 4], ol: 0 });
  const sm = G(s, -.32, .2, 0, 'smoke'); puffs(sm, 3, .04, dSmokeM());
  const w = G(r, .2, .78, .05, 'wrr'); sign(w, .3, .1, X3.label('WRRR!', 1.2, .4, null, '#fff3c0', '900 ', false), 0, 0, 0);
  return r;
}, pose(P, d, t) { d = d || {}; const tt = t + ph(d), rev = !!d.rev;
  P.saw.position.y = P.saw.userData.y0 + (rev ? Math.sin(tt * 70) * .008 : Math.sin(tt * 30) * .002); P.saw.rotation.z = rev ? Math.sin(tt * 53) * .03 : 0;
  P.chain.position.x = rev ? (tt * 2.4) % .04 : 0;
  animPuffs(P.smoke, tt, rev ? 1.6 : .35, .28, -.08, rev ? 1.4 : .8);
  P.wrr.visible = rev; P.wrr.position.x = P.wrr.userData.x0 + Math.sin(tt * 40) * .01; P.wrr.rotation.z = Math.sin(tt * 31) * .05; } };

/* ---------- kombajn Bizon z PGR: czerwony, kabina z kierowcą w kaszkiecie, heder z nożami i żółtym nagarniaczem ---------- */
MODEL3D.kombajn = { fitW: .95, fitH: .95, build() {
  const r = G(), RD = 0xd8352a, RDD = 0xa8281e, YL = 0xf0c020, BK = 0x262422;
  const b = G(r, 0, 0, 0, 'body');
  P(b, rbox(.56, .36, .38, .04), RD, -.1, .36, 0); P(b, box(.5, .06, .3), 0x3a2a22, -.1, .16, 0, { ol: .01 });
  P(b, rbox(.3, .13, .34, .05), 0xc02a20, -.23, .6, 0); P(b, box(.565, .015, .385), 0xf4f0e6, -.1, .41, 0, { ol: 0 });
  sign(b, .24, .07, X3.label('BIZON', 1.2, .35, '#f4f0e6', '#c8201a', '900 '), -.12, .48, .1935); P(b, box(.25, .08, .004), 0x8a1a10, -.12, .48, .19, { ol: 0 });
  for (let i = 0; i < 5; i++) P(b, box(.03, .006, .05), 0x9aa0a6, .07, .22 + i * .065, .2, { ol: .003 });                       // drabinka
  for (let i = 0; i < 6; i++) P(b, box(.006, .14, .006), 0xa8281e, -.34 + i * .04, .29, .192, { ol: 0 });                       // żaluzje silnika
  L(b, [-.32, .66, -.08], [-.32, .8, -.08], .025, .025, 0x4a4a4a, { capsule: false, ol: .008 }); L(b, [-.32, .8, -.08], [-.38, .85, -.08], .025, .022, 0x4a4a4a, { capsule: false, ol: .008 });
  // kabina z kierowcą
  P(b, box(.22, .03, .3), 0xe8e8e0, .1, .555, 0, { ol: .008 });
  for (const [x, z] of [[.0, .14], [.2, .14], [.0, -.14], [.2, -.14]]) P(b, box(.02, .34, .02), 0xe8e8e0, x, .72, z, { ol: .006 });
  P(b, rbox(.26, .04, .32, .015), RD, .1, .9, 0); P(b, box(.08, .03, .05), 0xf2d040, .1, .93, 0, { ol: .006 }); P(b, sph(.02, 6, 4), X3.glow(0xffa020), .1, .95, 0, { ol: 0 });
  P(b, box(.2, .32, .28), glassM(0xbfe4f0, .32), .1, .725, 0, { ol: 0 });
  P(b, rbox(.1, .12, .12, .03), 0x3a6ab8, .07, .62, 0, { ol: .008 });
  const hd = G(b, .08, .74, .02, 'head');
  P(hd, sph(.066, 12, 10), 0xe8b090, 0, 0, 0, { ol: .008 }); P(hd, sph(.022, 6, 4), 0xd86a5a, .06, -.005, .0, { ol: .005 });
  P(hd, cyl(.068, .07, .03, 12), 0x5a5a4a, -.005, .045, 0, { ol: .007 }); P(hd, box(.05, .008, .08), 0x4a4a3a, .055, .035, 0, { ol: .005 });
  P(hd, box(.012, .016, .06), 0x3a2a1a, .055, -.025, 0, { ol: 0 }); for (const z of [.025, -.025]) P(hd, sph(.009, 5, 4), 0x151515, .055, .012, z, { ol: 0 });
  L(hd, [.06, -.035, .02], [.1, -.04, .03], .004, .004, 0xf4f0e6, { ol: 0 }); P(hd, sph(.006, 4, 4), X3.glow(0xff6020), .102, -.04, .03, { ol: 0 });   // „sport” w zębach
  L(b, [.16, .58, 0], [.17, .66, 0], .008, .008, BK, { ol: 0 }); P(b, tor(.035, .007, 4, 10), BK, .17, .67, 0, { r: [PI / 2, .4, 0], ol: .004 });
  // koła (żółte felgi)
  for (const z of [.21, -.21]) tire(b, .05, .17, z, .17, .08, YL); for (const z of [.17, -.17]) tire(b, -.3, .1, z, .1, .06, YL);
  // heder z nożami i nagarniacz
  P(b, box(.16, .12, .22), RDD, .25, .22, 0, { r: [0, 0, -.45], ol: .01 });
  P(b, box(.2, .1, .62), RDD, .4, .07, 0); P(b, cyl(.035, .035, .58, 10, 'z'), YL, .38, .08, 0, { ol: .006 });
  for (const z of [.31, -.31]) P(b, ext([[0, 0], [.22, 0], [.18, .14], [.02, .14]], .015, .004), RDD, .3, .02, z, { ol: .006 });
  for (let i = 0; i < 11; i++) P(b, cone(.014, .05, 4), 0xd8dce0, .52, .03, -.28 + i * .056, { r: [0, 0, -PI / 2], ol: .004 });
  for (const z of [.29, -.29]) L(b, [.2, .48, z], [.42, .28, z], .014, .012, RD, { ol: .006 });
  const rl = G(r, .42, .28, 0, 'reel'); P(rl, cyl(.015, .015, .6, 8, 'z'), 0x5a5a5a, 0, 0, 0, { ol: .005 });
  for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2, x = Math.cos(a) * .12, y = Math.sin(a) * .12;
    for (const z of [.27, -.27, 0]) P(rl, box(.12, .012, .012), YL, x / 2, y / 2, z, { r: [0, 0, a], ol: .004 });
    P(rl, box(.025, .025, .58), YL, x, y, 0, { r: [0, 0, a], ol: .006 }); for (let j = 0; j < 4; j++) P(rl, box(.006, .05, .006), 0x9aa0a6, x * 1.18, y * 1.18, -.21 + j * .14, { r: [0, 0, a + PI / 2], ol: 0 }); }
  const sm = G(r, -.38, .87, -.08, 'smoke'); puffs(sm, 3, .04, dSmokeM());
  return r;
}, pose(P, d, t) { d = d || {}; const tt = t + ph(d), rev = !!d.rev;
  P.reel.rotation.z = tt * (rev ? 9 : 2.2);
  P.body.position.y = P.body.userData.y0 + Math.sin(tt * (rev ? 45 : 25)) * (rev ? .006 : .002);
  P.head.rotation.y = -.7 + Math.sin(tt * .8) * .4; P.head.rotation.z = rev ? Math.sin(tt * 12) * .1 : 0;
  animPuffs(P.smoke, tt, rev ? 1.2 : .4, .3, -.06, rev ? 1.4 : 1); } };

/* ---------- relikwia: puszka po landrynkach na stoliczku z koronką, aureola, skrzydełka, złota poświata pulsuje ---------- */
MODEL3D.relikwia = { fitW: .7, fitH: .8, build() {
  const r = G(), WD = 0x9a6a3a;
  P(r, rbox(.4, .035, .28, .012), WD, 0, .22, 0); for (const x of [-.16, .16]) for (const z of [-.1, .1]) L(r, [x, .21, z], [x * 1.1, 0, z * 1.1], .016, .014, 0x7a4a26, { ol: .007 });
  P(r, box(.36, .008, .24), 0xffffff, 0, .242, 0, { ol: .005 }); for (let i = 0; i < 9; i++) P(r, sph(.02, 6, 4), 0xffffff, -.16 + i * .04, .23, .12, { s: [1, 1, .4], ol: .004 });
  for (const [x, z, c] of [[.15, .07, 0xd8302a], [.17, .02, 0xf2d040], [-.16, .08, 0x3a9a3a], [.13, .1, 0x3a6ad8]]) P(r, sph(.016, 6, 4), c, x, .255, z, { s: [1, .7, 1], ol: .005 });
  const au = G(r, 0, .4, 0, 'aura'); P(au, sph(.32, 16, 12), X3.glow(0xfff0a0, { transparent: true, opacity: .16, depthWrite: false }), 0, 0, 0, { ol: 0 });
  const cn = G(r, 0, .25, 0, 'can');
  P(cn, rbox(.32, .16, .18, .03), 0x2e8a4a, 0, .085, 0); P(cn, rbox(.34, .045, .2, .02), 0xd8302a, 0, .18, 0, { ol: .01 }); P(cn, box(.3, .006, .16), 0xe8c050, 0, .204, 0, { ol: 0 });
  sign(cn, .3, .14, X3.tex(300, 140, (g, W, H) => { g.fillStyle = '#2e8a4a'; g.fillRect(0, 0, W, H); g.fillStyle = '#d8302a'; g.fillRect(0, 0, W, 44); g.fillStyle = '#f2d040'; g.fillRect(0, 44, W, 6);
    g.fillStyle = '#ffe890'; g.font = '900 34px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LANDRYNKI', W / 2, 24);
    const cs = ['#ff5040', '#ffd040', '#60d0ff', '#ff90d0', '#90f060', '#ffffff'];
    for (let y = 0; y < 2; y++) for (let x = 0; x < 7; x++) { g.fillStyle = cs[(x + y * 3) % 6]; g.beginPath(); g.arc(28 + x * 41 + y * 18, 76 + y * 36, 13, 0, 7); g.fill(); g.strokeStyle = '#123'; g.lineWidth = 2.5; g.stroke(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(24 + x * 41 + y * 18, 72 + y * 36, 4, 0, 7); g.fill(); } }), 0, .085, .091);
  const wing = [[0, 0], [.06, .05], [.14, .1], [.24, .13], [.22, .09], [.26, .07], [.2, .045], [.23, .015], [.15, .0], [.17, -.03], [.08, -.03]];
  for (const [n, s] of [['wingR', 1], ['wingL', -1]]) { const w = G(cn, s * .16, .12, -.02, n);
    P(w, ext(wing, .016, .004), 0xffffff, 0, 0, 0, { r: [0, s > 0 ? 0 : PI, 0], ol: .008 });
    for (let i = 0; i < 3; i++) P(w, box(.07, .005, .02), 0xc8d0d8, s * (.08 + i * .05), .03 + i * .02, 0, { r: [0, 0, s * .4], ol: 0 }); }
  const ha = G(r, 0, .56, 0, 'halo'); P(ha, tor(.11, .016, 6, 22), X3.glow(0xffe060), 0, 0, 0, { r: [PI / 2 - .25, 0, 0], ol: .006 });
  const sp = G(r, 0, .42, 0, 'spark'); for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2; P(sp, box(.03, .03, .03), X3.glow(0xfff6c0), Math.cos(a) * .25, (i % 2) * .12, Math.sin(a) * .2, { r: [PI / 4, 0, PI / 4], ol: 0 }); }
  return r;
}, pose(P, d, t) { d = d || {}; const tt = t + ph(d), hit = !d.icon && d.t > 1.55 ? (d.t - 1.55) / .45 : 0;
  const p = .5 + .5 * Math.sin(tt * 4);
  P.can.scale.setScalar(1 + .04 * p + .08 * hit); P.can.position.y = P.can.userData.y0 + .015 * Math.sin(tt * 2);
  P.aura.scale.setScalar(.8 + .15 * p + 1.1 * hit);
  P.halo.position.y = P.halo.userData.y0 + .02 * Math.sin(tt * 2); P.halo.rotation.y = tt * 1.5;
  P.wingR.rotation.y = -.3 + Math.sin(tt * 9) * .5; P.wingL.rotation.y = .3 - Math.sin(tt * 9) * .5;
  P.spark.rotation.y = tt * .9; P.spark.scale.setScalar(.8 + .3 * Math.sin(tt * 6)); } };

/* ---------- goły kabel: słupek z izolatorami i tabliczką z czaszką, kabel w trawie (łatany taśmą), iskrzący koniec ---------- */
MODEL3D.kabel = { fitW: .9, fitH: .8, build() {
  const r = G(), WD = 0x7a5634;
  L(r, [-.34, 0, -.1], [-.34, .74, -.1], .035, .03, WD); P(r, box(.24, .035, .04), WD, -.34, .66, -.1, { ol: .01 });
  for (const x of [-.44, -.24]) P(r, lathe([[0, 0], [.025, 0], [.03, .02], [.018, .03], [.025, .05], [0, .06]], 8), 0xf4f0e6, x, .68, -.1, { ol: .006 });
  P(r, box(.15, .15, .012), 0xf2d040, -.34, .42, -.06, { ol: .01 });
  sign(r, .13, .13, X3.tex(96, 96, (g, W, H) => { g.fillStyle = '#f2d040'; g.fillRect(0, 0, W, H); g.fillStyle = '#151010'; g.beginPath(); g.arc(48, 40, 22, 0, 7); g.fill(); g.fillRect(36, 52, 24, 18);
    g.fillStyle = '#f2d040'; g.beginPath(); g.arc(39, 40, 7, 0, 7); g.arc(57, 40, 7, 0, 7); g.fill(); g.fillRect(41, 60, 3, 9); g.fillRect(47, 60, 3, 9); g.fillRect(53, 60, 3, 9);
    g.strokeStyle = '#151010'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(22, 74); g.lineTo(74, 90); g.moveTo(74, 74); g.lineTo(22, 90); g.stroke(); }), -.34, .42, -.0535);
  const pts = [[-.24, .73, -.1], [-.21, .55, -.07], [-.17, .3, -.03], [-.13, .08, .01], [-.06, .02, .05], [.04, .02, .03], [.12, .02, -.02], [.21, .02, -.01], [.3, .02, .04]];
  for (let i = 1; i < pts.length; i++) L(r, pts[i - 1], pts[i], .018, .018, 0x222226, { ol: .007 });
  P(r, cyl(.024, .024, .05, 8, 'x'), 0x2a5ad8, .08, .022, .005, { r: [0, .5, 0], ol: .006 });   // łata z taśmy
  for (let i = 0; i < 5; i++) L(r, [.3, .02, .04], [.36 + Math.cos(i * 1.3 - 2.6) * .02, .03 + (i % 3) * .015, .04 + Math.sin(i * 1.3) * .04], .005, .004, 0xd87a3a, { ol: .003 });
  P(r, sph(.12, 10, 6), 0x2a2a1a, .36, .003, .04, { s: [1, .04, .7], ol: 0 });
  const sk = (g, n) => { for (let i = 0; i < n; i++) { const a = i / n * PI * 2; let x = 0, y = 0;
    for (let j = 0; j < 3; j++) { const nx = x + Math.cos(a + (j % 2 ? .6 : -.6)) * .04, ny = y + Math.abs(Math.sin(a)) * .03 + .02; L(g, [x, y, 0], [nx, ny, Math.sin(a) * .02 * j], .006, .005, X3.glow(0xbfe8ff), { ol: 0 }); x = nx; y = ny; } }
    P(g, sph(.025, 6, 4), X3.glow(0xffffff), 0, .01, 0, { ol: 0 }); P(g, sph(.012, 4, 4), X3.glow(0xffe040), .03, .05, .02, { ol: 0 }); P(g, sph(.012, 4, 4), X3.glow(0xffe040), -.03, .06, -.01, { ol: 0 }); };
  sk(G(r, .37, .04, .04, 'spark'), 5); sk(G(r, .08, .04, .02, 'spark2'), 3);
  const sm = G(r, .37, .06, .04, 'smoke'); puffs(sm, 2, .03, dSmokeM());
  return r;
}, pose(P, d, t) { d = d || {}; const tt = t + ph(d), f1 = (tt * 5.3) % 1, f2 = (tt * 3.7 + .4) % 1;
  P.spark.visible = d.icon || f1 < .55; P.spark.rotation.y = Math.floor(tt * 11) * 1.7; P.spark.scale.setScalar(.7 + .6 * ((tt * 13) % 1));
  P.spark2.visible = f2 < .25; P.spark2.rotation.y = Math.floor(tt * 7) * 2.1;
  animPuffs(P.smoke, tt, .5, .25, .03, .9); } };

/* ---------- sklep mięsny „MIĘSO”: budka z markizą w paski, szynka i kiełbasy, ekspedientka z trwałą; d.reload = pusta lada „NIE MA” ---------- */
MODEL3D.lancuch = { fitW: .72, fitH: 1.05, build() {
  const r = G(), CRM = 0xe8dcc0, GRN = 0x5a8a6a, RD = 0xd8302a, WH = 0xf4f0e8;
  P(r, box(.6, .04, .42), 0x8a8478, 0, .02, 0, { ol: .01 });
  P(r, box(.56, .78, .03), CRM, 0, .42, -.18); for (const x of [-.28, .28]) P(r, box(.03, .78, .38), CRM, x, .42, 0);
  P(r, box(.56, .27, .03), CRM, 0, .175, .18); P(r, box(.565, .05, .035), GRN, 0, .08, .18, { ol: .006 });
  for (const x of [-.255, .255]) P(r, box(.05, .46, .03), CRM, x, .54, .18, { ol: .01 });
  P(r, box(.56, .06, .03), GRN, 0, .79, .18); P(r, box(.62, .04, .44), 0x5a6a5a, 0, .83, 0, { ol: .012 });
  P(r, box(.5, .46, .01), 0x5a3a2a, 0, .54, -.16, { ol: 0 }); P(r, box(.5, .01, .3), 0x4a3022, 0, .3, 0, { ol: 0 });
  P(r, box(.62, .03, .13), 0xc8a070, 0, .31, .22, { ol: .01 });
  for (let i = 0; i < 3; i++) P(r, box(.12, .16, .006), [0xc8b898, 0xd8c8a8, 0xb8a888][i], -.15 + i * .15, .52, -.153, { ol: .004 });   // kafelki
  P(r, box(.5, .012, .012), 0x9aa0a6, 0, .72, -.06, { ol: .004 }); for (const x of [-.15, -.05, .05, .15]) P(r, cone(.008, .03, 4), 0x9aa0a6, x, .7, -.06, { r: [PI, 0, 0], ol: 0 });
  // szyld i markiza
  for (const x of [-.2, .2]) P(r, box(.025, .14, .025), 0x5a6a5a, x, .9, .05, { ol: .006 });
  P(r, box(.54, .16, .03), RD, 0, 1.0, .05, { ol: .012 }); sign(r, .5, .13, X3.label('MIĘSO', 1.6, .42, '#f4f0e8', '#c8201a', '900 '), 0, 1.0, .0655);
  for (let i = 0; i < 8; i++) { const x = -.28 + .04 + i * .0743, c = i % 2 ? WH : RD;
    P(r, box(.075, .012, .13), c, x, .745, .25, { r: [.67, 0, 0], ol: .005 }); P(r, sph(.037, 8, 6), c, x, .7, .3, { s: [1, .7, .25], ol: .005 }); }
  // towar: szynka, kiełbasa, wisząca kiełbasa i boczek
  const mt = G(r, 0, 0, 0, 'meat');
  P(mt, sph(.075, 12, 10), 0xe88a8a, -.1, .38, .22, { s: [1.3, .85, 1] }); P(mt, sph(.06, 10, 8), 0xf8e0d0, -.155, .385, .235, { s: [.3, .9, .9], ol: 0 });
  P(mt, sph(.042, 10, 8), 0xd85a5a, -.162, .385, .24, { s: [.32, .9, .9], ol: 0 }); L(mt, [-.03, .39, .22], [.02, .41, .22], .014, .012, WH, { ol: .006 }); P(mt, sph(.02, 6, 4), WH, .025, .412, .22, { ol: .005 });
  P(mt, tor(.05, .02, 6, 14), 0xa8402a, .14, .345, .22, { r: [PI / 2, 0, 0], ol: .008 });
  for (const [x, l] of [[-.15, .16], [-.05, .2], [.05, .14]]) L(mt, [x, .7, -.06], [x + .01, .7 - l, -.04], .022, .02, 0x9a3022, { ol: .007 });
  P(mt, rbox(.08, .12, .03, .01), 0xf0b0a0, .15, .62, -.06, { ol: .007 });
  sign(mt, .08, .04, X3.label('12 zł', .4, .2, '#ffffff', '#151010', '800 '), .14, .44, .29);
  const em = G(r, 0, .4, .26, 'empty'); P(em, box(.2, .08, .008), WH, 0, 0, 0, { r: [-.2, 0, 0], ol: .006 }); sign(em, .19, .07, X3.label('NIE MA', .76, .28, '#ffffff', '#c8201a', '900 '), 0, 0, .005, [-.2, 0, 0]);
  // ekspedientka (trwała, korale, fartuch)
  const lg = G(r, .02, .15, -.02, 'lady');
  P(lg, cap(.09, .07, .14, 10), WH, 0, 0, 0); P(lg, sph(.012, 6, 4), RD, -.02, .13, .07, { ol: 0 });
  for (let i = 0; i < 7; i++) P(lg, sph(.011, 5, 4), 0xf2d040, Math.cos(i * .45 + .3) * .06, .16 - Math.sin(i * .45 + .3) * .02, .05, { ol: 0 });
  const hd = G(lg, 0, .27, 0, 'ladyHead');
  P(hd, sph(.075, 12, 10), 0xf0c09a, 0, 0, 0, { s: [1, 1.05, 1] });
  for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 1.6 - .3; P(hd, sph(.042, 8, 6), 0xa8402a, Math.cos(a) * .065 - .005, .045 + Math.sin(a) * .045, -.025 + (i % 3 - 1) * .035, { ol: .007 }); }
  for (const x of [-.026, .026]) { P(hd, sph(.017, 8, 6), 0xffffff, x, .01, .065, { ol: .004 }); P(hd, sph(.008, 5, 4), 0x2a4a8a, x, .008, .08, { ol: 0 }); P(hd, box(.03, .006, .006), 0x3a2010, x, .035, .07, { r: [0, 0, x > 0 ? -.3 : .3], ol: 0 }); }
  P(hd, sph(.018, 6, 4), 0xe8a080, 0, -.01, .078, { ol: .004 }); P(hd, sph(.018, 6, 4), 0xd8201a, 0, -.04, .068, { s: [1.4, .5, .6], ol: .004 });
  for (const x of [-.075, .075]) P(hd, sph(.012, 5, 4), 0xf2d040, x, -.02, 0, { ol: .004 });
  return r;
}, pose(P, d, t) { d = d || {}; const tt = t + ph(d), empty = d.reload > 0;
  P.meat.visible = !empty; P.empty.visible = empty;
  P.ladyHead.rotation.y = empty ? Math.sin(tt * 7) * .45 : Math.sin(tt * .7) * .25; P.ladyHead.rotation.z = empty ? 0 : Math.sin(tt * 1.3) * .08;
  P.lady.position.y = P.lady.userData.y0 + (empty ? -.02 : .01 * Math.sin(tt * 2)); } };

/* ---------- gnojówka: kałuża z przewróconego wiadra, bąble, kaczuszka, muchy i smród; schnie (kurczy się) z d.life ---------- */
MODEL3D.rozlew = { fitW: .95, fitH: .5, build() {
  const r = G(), MUD = 0x6a5a26, MUDL = 0x8a7a3a;
  const pl = G(r, .05, 0, 0, 'pool');
  P(pl, ext([[-.4, 0], [-.32, .17], [-.08, .25], [.2, .21], [.38, .12], [.43, -.05], [.27, -.2], [0, -.25], [-.26, -.2]], .02, .006, 2), MUD, 0, .01, 0, { r: [-PI / 2, 0, 0], ol: .008 });
  for (const [x, z, s] of [[-.15, .05, .1], [.12, -.06, .08], [.22, .1, .06]]) P(pl, sph(s, 10, 6), MUDL, x, .018, z, { s: [1.3, .06, .8], ol: 0 });
  for (const [x, z, a] of [[-.05, .12, .4], [.15, .02, -.6], [-.2, -.1, 1.2], [.3, -.08, .2]]) P(pl, box(.07, .008, .01), 0xe8c860, x, .024, z, { r: [0, a, 0], ol: .003 });
  const bb = G(pl, 0, .02, 0, 'bub'); for (const [x, z, s] of [[-.1, -.05, .025], [.08, .1, .018], [.2, -.12, .022]]) P(bb, sph(s, 8, 6), 0x9a8a4a, x, 0, z, { ol: .004 });
  // wiadro na boku z wylewającą się strugą
  P(r, cyl(.09, .07, .17, 12, 'x'), 0xa0a6ac, -.38, .085, -.12, { r: [0, .35, 0] }); P(r, cyl(.08, .08, .01, 12, 'x'), 0x3a3424, -.3, .085, -.15, { r: [0, .35, 0], ol: 0 });
  P(r, tor(.088, .01, 5, 16), 0x8a9096, -.3, .085, -.15, { r: [0, PI / 2 + .35, 0], ol: .005 }); P(r, tor(.09, .006, 4, 12, PI), 0x6a7076, -.38, .085, -.12, { r: [PI / 2, .35, 0], ol: .004 });
  P(r, sph(.06, 8, 6), MUD, -.27, .025, -.12, { s: [1.3, .35, 1], ol: .006 });
  // kaczuszka
  const dk = G(r, .15, .02, .06, 'duck');
  P(dk, sph(.05, 10, 8), 0xf8d830, 0, .025, 0, { s: [1.35, .8, 1], ol: .008 }); P(dk, sph(.033, 10, 8), 0xf8d830, .045, .075, 0, { ol: .007 });
  P(dk, sph(.018, 6, 4), 0xf08020, .08, .07, 0, { s: [1.3, .5, 1], ol: .005 }); for (const z of [.018, -.018]) P(dk, sph(.007, 5, 4), 0x151515, .065, .088, z, { ol: 0 });
  P(dk, sph(.02, 6, 4), 0xf0c820, -.07, .05, 0, { s: [1, .5, .6], ol: .005 });
  const fl = G(r, 0, .2, 0, 'flies'); fly(fl, .16, 0, .05); fly(fl, -.14, .05, -.06); fly(fl, .02, .1, .14);
  const sk = G(r, 0, .02, 0, 'stink'); stink(sk, -.15, 0, .05, .2); stink(sk, .05, 0, -.05, .25); stink(sk, .25, 0, .02, .18);
  return r;
}, pose(P, d, t) { d = d || {}; const tt = t + ph(d), k = d.icon ? 1 : cl((d.life ?? 30) / 30, 0, 1), s = .35 + .65 * k;
  P.pool.scale.set(s, 1, s); P.duck.position.x = .05 + .1 * s; P.duck.position.z = .06 * s; P.duck.position.y = P.duck.userData.y0 + .006 * Math.sin(tt * 3); P.duck.rotation.y = Math.sin(tt * .6) * .8; P.duck.rotation.z = Math.sin(tt * 2.2) * .08;
  P.bub.children.forEach((c, i) => { const f = (tt * .7 + i * .37) % 1; c.scale.setScalar(.3 + f); c.visible = f < .9; });
  P.flies.rotation.y = tt * 2.9; P.flies.position.y = P.flies.userData.y0 + Math.sin(tt * 5) * .04;
  P.stink.scale.set(s, (.7 + .3 * Math.sin(tt * 2)) * (.4 + .6 * k), s); P.stink.rotation.y = Math.sin(tt) * .4; } };

/* ---------- aparatura do destylacji zdalnej: miedziany zbiornik z nitami, manometr, wężownica, lampka; rozgrzewa się (d.armT), uzbrojona miga ---------- */
MODEL3D.aparatura = { fitW: .78, fitH: .72, build() {
  const r = G(), CU = 0xc8743a, CUD = 0x9a4a20;
  P(r, sph(.32, 12, 8), 0x6a4a2a, 0, 0, 0, { s: [1, .2, .8] }); for (let i = 0; i < 5; i++) P(r, sph(.04, 6, 4), 0x5a3e22, -.25 + i * .12, .04, .2 - (i % 2) * .35, { s: [1, .6, 1], ol: 0 });
  const fi = G(r, .0, .05, .12, 'fire'); P(fi, cone(.04, .1, 6), X3.glow(0xff8a20), -.03, .04, 0, { ol: 0 }); P(fi, cone(.03, .08, 6), X3.glow(0xffd040), .02, .03, .01, { ol: 0 });
  const tk = G(r, 0, 0, 0, 'tank');
  P(tk, cyl(.1, .13, .1, 12), CUD, 0, .1, 0, { ol: .01 });
  P(tk, sph(.19, 16, 12), CU, 0, .29, 0, { s: [1, .95, 1] }); P(tk, tor(.19, .012, 6, 24), CUD, 0, .29, 0, { r: [PI / 2, 0, 0], ol: .006 });
  for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; P(tk, sph(.011, 6, 4), 0xe8a060, Math.cos(a) * .2, .31, Math.sin(a) * .2, { ol: 0 }); }
  P(tk, sph(.06, 8, 6), 0xe8a060, -.07, .37, .1, { s: [1, .5, 1], ol: 0 });
  P(tk, cyl(.04, .05, .08, 10), CUD, 0, .49, 0, { ol: .008 }); P(tk, cyl(.06, .06, .02, 10), CU, 0, .53, 0, { ol: .008 });
  P(tk, cyl(.02, .02, .04, 8), 0x2a2a2a, 0, .56, 0, { ol: .006 });
  const on = G(tk, 0, .6, 0, 'lampOn'); P(on, sph(.035, 10, 8), X3.glow(0xff3020), 0, 0, 0, { ol: .006 }); P(on, sph(.07, 10, 8), X3.glow(0xff6040, { transparent: true, opacity: .3, depthWrite: false }), 0, 0, 0, { ol: 0 });
  const of = G(tk, 0, .6, 0, 'lampOff'); P(of, sph(.035, 10, 8), 0x7a1a14, 0, 0, 0, { ol: .006 });
  P(tk, tor(.037, .005, 4, 10), 0x3a3a3a, 0, .6, 0, { ol: 0 }); P(tk, tor(.037, .005, 4, 10), 0x3a3a3a, 0, .6, 0, { r: [PI / 2, 0, 0], ol: 0 });
  // manometr
  L(tk, [.06, .36, .14], [.09, .4, .2], .012, .012, CUD, { ol: .005 });
  P(tk, cyl(.075, .075, .03, 16, 'z'), 0x2a2a2a, .09, .42, .215, { ol: .008 });
  sign(tk, .13, .13, X3.tex(96, 96, (g, W, H) => { g.fillStyle = '#f4f0e6'; g.beginPath(); g.arc(48, 48, 47, 0, 7); g.fill();
    g.strokeStyle = '#d82a1a'; g.lineWidth = 10; g.beginPath(); g.arc(48, 48, 36, -.9, .5); g.stroke(); g.strokeStyle = '#151010'; g.lineWidth = 3;
    for (let i = 0; i <= 10; i++) { const a = 2.4 - i * .34 * -1 + PI; const b = -3.9 + i * .44; g.beginPath(); g.moveTo(48 + Math.cos(b) * 40, 48 + Math.sin(b) * 40); g.lineTo(48 + Math.cos(b) * 30, 48 + Math.sin(b) * 30); g.stroke(); }
    g.fillStyle = '#151010'; g.font = '900 13px Arial'; g.textAlign = 'center'; g.fillText('atm', 48, 74); }), .09, .42, .2315);
  const nd = G(tk, .09, .42, .235, 'needle'); P(nd, box(.006, .055, .004), 0x151010, 0, .024, 0, { ol: 0 }); P(nd, sph(.008, 5, 4), 0x151010, 0, 0, 0, { ol: 0 });
  sign(tk, .15, .045, X3.label('NIE RUSZAĆ!', .9, .27, '#f2d040', '#151010', '900 '), -.09, .2, .17, [-.35, -.45, 0]);
  // wężownica
  const pts = []; for (let i = 0; i <= 64; i++) { const a = i / 16 * PI * 2; pts.push(new THREE.Vector3(.28 + Math.cos(a) * .07, .44 - i / 64 * .36, Math.sin(a) * .07)); }
  P(tk, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, .014, 6, false), CU, 0, 0, 0, { ol: .006 });
  L(tk, [.1, .45, 0], [.28 + .07, .44, 0], .014, .014, CU, { ol: .006 }); P(tk, cyl(.03, .03, .03, 8), 0x2a2a2a, .35, .05, 0, { ol: .006 }); P(tk, sph(.012, 6, 4), 0xf3d36b, .35, .025, .0, { ol: 0 });
  const st = G(tk, -.04, .55, -.02, 'steam'); puffs(st, 3, .035);
  return r;
}, pose(P, d, t) { d = d || {}; const tt = t + ph(d), armed = d.armed !== false, k = armed ? 1 : cl(1 - (d.armT ?? 5) / 5, 0, 1);
  const sc = .72 + .28 * ease(k); P.tank.scale.setScalar(sc); P.tank.rotation.z = armed ? Math.sin(tt * 25) * .015 : 0;
  P.needle.rotation.z = 2.1 - 3.0 * k + (armed ? Math.sin(tt * 17) * .12 : 0);
  const blink = armed && (tt * 2.5) % 1 < .5; P.lampOn.visible = blink; P.lampOff.visible = !blink;
  P.fire.visible = !armed; P.fire.scale.set(.6 + .6 * k, (.7 + .5 * k) * (1 + .2 * Math.sin(tt * 17)), .6 + .6 * k);
  animPuffs(P.steam, tt, armed ? .9 : .3 + .6 * k, .25, -.04, .6 + .6 * k); } };

/* ---------- płonąca flaszka „96%”: spirytus z etykietą, szmata w szyjce, płomień rośnie, gdy lont się kończy ---------- */
MODEL3D.flaszka = { fitW: .5, fitH: .92, build() {
  const r = G();
  P(r, lathe([[0, 0], [.08, 0], [.082, .01], [.082, .27], [0, .27]], 14), 0xf0e4a0, 0, .005, 0, { ol: 0 });
  P(r, lathe([[0, 0], [.085, 0], [.09, .015], [.09, .3], [.07, .36], [.036, .42], [.032, .5], [.037, .52], [0, .52]], 16), glassM(0xe8f4ec, .42), 0, 0, 0, { ol: .014 });
  P(r, sph(.02, 6, 4), 0xffffff, -.06, .22, .055, { s: [.5, 5, .5], ol: 0 });
  sign(r, .15, .17, X3.tex(150, 170, (g, W, H) => { g.fillStyle = '#f4ecd0'; g.fillRect(0, 0, W, H); g.fillStyle = '#d02a20'; g.fillRect(0, 0, W, 40); g.fillStyle = '#fff'; g.font = '900 24px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SPIRYTUS', W / 2, 21);
    g.fillStyle = '#151010'; g.font = '900 56px Arial'; g.fillText('96%', W / 2, 92); g.fillStyle = '#d02a20'; g.fillRect(10, 126, W - 20, 4); g.fillStyle = '#4a3a2a'; g.font = '700 16px Arial'; g.fillText('POLMOS', W / 2, 148);
    g.strokeStyle = '#8a6a3a'; g.lineWidth = 4; g.strokeRect(2, 2, W - 4, H - 4); }), 0, .17, .093);
  // szmata
  const RG = 0xd8ccb0;
  P(r, cyl(.034, .03, .05, 8), RG, 0, .53, 0, { ol: .008 });
  for (const [x, y, z, s] of [[.0, .57, 0, .045], [.02, .6, .01, .035], [-.02, .59, -.01, .03]]) P(r, sph(s, 8, 6), RG, x, y, z, { s: [1, .8, 1], ol: .008 });
  P(r, ext([[0, 0], [.03, -.01], [.05, -.12], [.03, -.15], [.02, -.1], [-.01, -.02]], .012, .004), RG, .025, .55, .02, { r: [0, -.4, 0], ol: .007 });
  P(r, box(.02, .005, .016), 0x8a7a5a, .045, .5, .03, { r: [0, -.4, .3], ol: 0 }); P(r, sph(.02, 6, 4), 0x2a2018, .015, .6, .03, { s: [1, .5, .6], ol: 0 });
  const fl = G(r, .0, .6, 0, 'flame');
  for (const [rr, h, c, z] of [[.07, .26, 0xff6a1a, 0], [.05, .19, 0xffb030, .02], [.028, .11, 0xfff0a0, .045]]) { P(fl, sph(rr, 10, 8), X3.glow(c), 0, .05, z, { ol: 0 }); P(fl, cone(rr * .98, h, 8), X3.glow(c), 0, .05 + h / 2, z, { ol: 0 }); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; P(fl, cone(.025, .08 + (i % 2) * .04, 5), X3.glow(i % 2 ? 0xff8a20 : 0xffa030), Math.cos(a) * .05, .1, Math.sin(a) * .05, { r: [Math.sin(a) * .6, 0, -Math.cos(a) * .6], ol: 0 }); }
  P(fl, cone(.025, .1, 5), X3.glow(0xff5010), .03, .3, 0, { r: [0, 0, -.4], ol: 0 });
  const sp = G(r, 0, .72, 0, 'spark'); for (let i = 0; i < 3; i++) P(sp, sph(.012, 4, 4), X3.glow(0xffd040), (i - 1) * .04, i * .05, 0, { ol: 0 });
  return r;
}, pose(P, d, t) { d = d || {}; const tt = t + ph(d), g = d.icon ? 1 : 1 + .7 * cl(1 - (d.fuse ?? .7) / .7, 0, 1);
  P.flame.scale.set(g * (1 + .1 * Math.sin(tt * 21)), g * (1 + .18 * Math.sin(tt * 13) + .08 * Math.sin(tt * 31)), g); P.flame.rotation.z = Math.sin(tt * 7) * .12; P.flame.rotation.y = tt * 3;
  P.spark.children.forEach((c, i) => { const f = (tt * 1.4 + i / 3) % 1; c.position.set(Math.sin(tt * 3 + i * 2) * .05, f * .3, 0); c.scale.setScalar(1 - f + .01); }); } };

/* ---------- pług konny: drewniana grządziel i rękojeści, stalowy lemiesz, kółko z przodu, wrona na rączce; jadąc sypie ziemią ---------- */
MODEL3D.plug = { fitW: .92, fitH: .7, build() {
  const r = G(), WD = 0x7a4a26, ST = 0xc8ccd2;
  P(r, sph(.1, 10, 6), 0x5a3e22, .28, 0, 0, { s: [1.6, .45, 1.2], ol: .008 });
  const b = G(r, 0, 0, 0, 'body');
  P(b, ext([[0, 0], [.27, 0], [.2, .04], [.1, .13], [0, .13]], .02, .006), ST, .04, 0, .02, { r: [0, -.35, 0], ol: .01 });
  P(b, ext([[0, 0], [.16, .03], [.12, .14], [-.02, .15]], .015, .005), 0xa8acb2, .02, .01, -.04, { r: [0, .5, 0], ol: .01 });
  P(b, box(.2, .006, .02), 0xffffff, .14, .03, .055, { r: [0, -.35, .2], ol: 0 });
  P(b, box(.045, .2, .045), WD, .07, .15, 0, { r: [0, 0, -.2] });
  L(b, [-.06, .2, 0], [.44, .31, 0], .032, .028, WD);
  L(b, [.43, .3, 0], [.45, .08, 0], .015, .015, 0x3a3a3e, { ol: .006 }); spokeWheel(b, .45, .075, .04, .07, 0x8a5a32, 6);
  P(b, tor(.03, .008, 5, 10), 0x3a3a3e, .48, .32, 0, { ol: .005 });
  for (const z of [.09, -.09]) { L(b, [.02, .2, z * .3], [-.4, .55, z], .022, .02, WD); L(b, [-.4, .55, z], [-.47, .56, z], .026, .026, 0x4a2a14, { ol: .008 }); }
  P(b, box(.03, .03, .2), WD, -.22, .4, 0, { ol: .008 });
  const cw = G(b, -.38, .58, .095, 'crow');
  P(cw, sph(.05, 10, 8), 0x1a1a22, 0, .04, 0, { s: [1.4, 1, .9], ol: .008 }); P(cw, ext([[0, 0], [-.09, .03], [-.1, -.01], [-.04, -.02]], .012, .003), 0x1a1a22, -.05, .03, 0, { ol: .006 });
  const ch = G(cw, .05, .08, 0, 'crowHead'); P(ch, sph(.033, 8, 6), 0x1a1a22, 0, 0, 0, { ol: .007 }); P(ch, cone(.012, .05, 5), 0x6a6a5a, .045, -.005, 0, { r: [0, 0, -PI / 2], ol: .004 });
  P(ch, sph(.008, 5, 4), 0xffffff, .02, .01, .022, { ol: 0 }); P(ch, sph(.004, 4, 4), 0x151515, .024, .01, .028, { ol: 0 });
  for (const z of [.012, -.012]) L(cw, [0, 0, z], [0, -.03, z], .004, .004, 0x5a5a4a, { ol: 0 });
  const dt = G(r, 0, 0, 0, 'dirt'); for (let i = 0; i < 6; i++) P(dt, sph(.025 + (i % 3) * .008, 6, 5), i % 2 ? 0x5a3e22 : 0x6a4a2a, .2 - i * .06, .03, (i % 3 - 1) * .07, { s: [1, .8, 1.1], ol: .006 });
  return r;
}, pose(P, d, t) { d = d || {}; const tt = t + ph(d), mv = !!d.moving;
  P.body.position.y = mv ? Math.abs(Math.sin(tt * 30)) * .012 : 0; P.body.rotation.z = mv ? Math.sin(tt * 23) * .03 : 0;
  P.crowHead.rotation.z = mv ? Math.sin(tt * 20) * .3 : (Math.sin(tt * 2) > .7 ? -.6 : .1); P.crow.position.y = P.crow.userData.y0 + (mv ? Math.abs(Math.sin(tt * 9)) * .05 : 0);
  P.dirt.children.forEach((c, i) => { if (!mv) { c.position.set(-.05 - i * .05, .02, (i % 3 - 1) * .09); return; } const f = (tt * 2.2 + i / 6) % 1;
    c.position.set(.1 - f * .45, .03 + Math.sin(f * PI) * .3, (i % 3 - 1) * (.05 + f * .15)); }); } };

/* ---------- Ursus C-330: czerwony, duże tylne koła z bieżnikiem, wydech, siedzisko z poduszką, podkowa na szczęście ---------- */
MODEL3D.ursus = { fitW: .86, fitH: .8, build() {
  const r = G(), RD = 0xd8301e, RDD = 0xa8221a, BK = 0x1e1e1e, YL = 0xe8c030;
  const b = G(r, 0, 0, 0, 'body');
  P(b, box(.5, .08, .2), 0x3a3a3a, .05, .2, 0, { ol: .01 }); P(b, box(.28, .14, .16), 0x4a4a4e, .17, .27, 0, { ol: .01 });
  for (let i = 0; i < 4; i++) P(b, box(.02, .12, .17), 0x6a6a6e, .07 + i * .06, .27, 0, { ol: 0 });
  P(b, rbox(.42, .18, .22, .04), RD, .15, .42, 0);
  P(b, box(.025, .17, .19), BK, .37, .42, 0, { ol: .008 }); for (let i = 0; i < 5; i++) P(b, box(.03, .012, .17), 0x6a6a6a, .375, .35 + i * .033, 0, { ol: 0 });
  P(b, tor(.035, .009, 5, 12, PI * 1.3), 0xc8ccd0, .39, .44, 0, { r: [0, PI / 2, -PI * .15 - PI / 2], ol: .004 });   // podkowa
  for (const z of [.085, -.085]) { P(b, cyl(.03, .03, .03, 10, 'x'), 0xc8ccd0, .37, .5, z, { ol: .006 }); P(b, cyl(.022, .022, .035, 10, 'x'), X3.glow(0xfff4c0), .375, .5, z, { ol: 0 }); }
  sign(b, .27, .12, X3.label('URSUS\nC-330', 1.1, .5, '#d8301e', '#ffffff', '900 '), .15, .43, .1115);
  sign(b, .27, .12, X3.label('URSUS\nC-330', 1.1, .5, '#d8301e', '#ffffff', '900 '), .15, .43, -.1115, [0, PI, 0]);
  L(b, [.28, .5, -.05], [.28, .78, -.05], .022, .022, BK, { capsule: false, ol: .008 }); P(b, cyl(.03, .026, .03, 10), BK, .28, .79, -.05, { ol: .006 });
  P(b, cyl(.03, .03, .06, 10), 0x8a8a8a, .2, .53, .06, { ol: .006 });
  P(b, box(.06, .16, .2), RDD, -.08, .45, 0, { ol: .01 });
  L(b, [-.06, .52, 0], [-.13, .63, 0], .012, .012, BK, { ol: .006 }); P(b, tor(.06, .01, 5, 16), BK, -.135, .64, 0, { r: [PI / 2, .6, 0], ol: .006 });
  P(b, box(.11, .008, .012), BK, -.135, .64, 0, { r: [0, 0, .6], ol: 0 });
  // siedzisko z różową poduszką i kwiatkiem
  L(b, [-.2, .25, 0], [-.25, .46, 0], .016, .016, 0x3a3a3a, { ol: .006 }); P(b, box(.13, .025, .14), 0x5a5a5a, -.26, .47, 0, { ol: .008 });
  P(b, rbox(.12, .035, .13, .015), 0xd86aa8, -.26, .495, 0, { ol: .007 }); P(b, box(.025, .1, .13), 0x5a5a5a, -.32, .53, 0, { ol: .006 });
  for (let i = 0; i < 5; i++) P(b, sph(.009, 5, 4), 0xf2e040, -.23 + Math.cos(i * 1.26) * .016, .515, .04 + Math.sin(i * 1.26) * .016, { ol: 0 });
  // błotniki i mosty
  for (const z of [.18, -.18]) { P(b, tor(.29, .028, 5, 18, PI * .82), RD, -.18, .25, z, { r: [0, 0, -.12], s: [1, 1, 2.7], ol: .01 }); P(b, box(.1, .02, .12), RD, -.06, .38, z * .9, { ol: .006 }); }
  P(b, cyl(.035, .035, .3, 8, 'z'), 0x3a3a3a, -.18, .25, 0, { ol: .006 }); P(b, box(.04, .04, .26), 0x3a3a3a, .28, .14, 0, { ol: .006 });
  const re = G(r, -.18, .25, 0, 'rear'); for (const z of [.18, -.18]) tire(re, 0, 0, z, .25, .13, YL);
  const fr = G(r, .28, .13, 0, 'front'); for (const z of [.14, -.14]) tire(fr, 0, 0, z, .13, .07, YL);
  const sm = G(r, .28, .82, -.05, 'smoke'); puffs(sm, 3, .04, dSmokeM());
  return r;
}, pose(P, d, t) { d = d || {}; const mv = !!d.moving;
  P.body.position.y = mv ? Math.abs(Math.sin(t * 22)) * .015 : Math.sin(t * 50) * .003;
  P.body.rotation.z = mv ? Math.sin(t * 17) * .015 : 0;
  P.rear.rotation.z = mv ? -t * 12 : 0; P.front.rotation.z = mv ? -t * 12 * .25 / .13 : 0;
  animPuffs(P.smoke, t, mv ? 2.2 : .6, .3, mv ? -.25 : -.04, mv ? 1.5 : 1); } };

/* ---------- łopata (tylko ikona karty): wbita w kopczyk ziemi ---------- */
MODEL3D.lopata = { fitW: .6, fitH: .95, build() {
  const r = G();
  P(r, sph(.22, 12, 8), 0x6a4a2a, 0, 0, 0, { s: [1, .3, .8] }); for (let i = 0; i < 4; i++) P(r, sph(.035, 6, 4), 0x5a3e22, -.18 + i * .12, .04, .12 - (i % 2) * .2, { s: [1, .7, 1], ol: 0 });
  const s = G(r, 0, 0, 0); s.rotation.z = -.22;
  P(s, ext([[0, -.04], [.1, .03], [.1, .2], [.06, .22], [-.06, .22], [-.1, .2], [-.1, .03]], .018, .005), 0x9aa0a8, 0, .0, 0, { ol: .01 });
  P(s, sph(.02, 6, 4), 0xa86a3a, .04, .12, .012, { s: [1, .7, .3], ol: 0 }); P(s, sph(.015, 6, 4), 0xa86a3a, -.05, .17, .012, { s: [1, .7, .3], ol: 0 });
  P(s, cyl(.03, .026, .08, 8), 0x7a7e86, 0, .25, 0, { ol: .008 });
  L(s, [0, .28, 0], [0, .86, 0], .022, .022, 0xb08048, { ol: .01 }); P(s, box(.14, .03, .035), 0x8a5a32, 0, .88, 0, { ol: .008 });
  return r;
} };
})();
