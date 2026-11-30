/* Modele 3D stworów i pojazdów chołoty (twarzą w -x, stopy na y = 0): milicyjna Nysa, zła świnia, kura mutant, burak i buraczek,
   barszcz Sosnowskiego, krowa z Czarnobyla, Pałac Kultury na kurzych nogach. Styl „rysunek”: toon + kontur, wyłupiaste oczy,
   przesadzone miny i PRL-owskie rekwizyty. Każdy model: build() (szablon) + pose(P, st, t) (tylko obroty / pozycje / skale / visible)
   + period(sp) zgodny z cyklem chodu (NONH_P w ikony3d.js); jedzenie (st.eat) zawsze w cyklu sin(t·9).
   Skala: ludzik ≈ 1, fitH = 1 dla zwierząt (są niższe od człowieka jak w rysunku 2D); buraczek fitH = własna wysokość
   (gra rysuje go na 0,52), Pałac fitH = wysokość budynku od ziemi (gra: 2,7 × postać).   wymaga: kit3d.js */
'use strict';
(() => {
  const { G, P, L, sph, box, rbox, cyl, cone, cap, tor, ext, lathe, morph } = X3, PI = Math.PI;
  const S = Math.sin, C = Math.cos, ABS = Math.abs, MAX = Math.max;
  const DK = 0x15110c;
  // oko: białko (elipsoida o skali s) + źrenica na powierzchni w kierunku d; o: w (białko), pc (źrenica), p (wielkość źrenicy), iris
  function eye(par, x, y, z, r, o = {}) {
    const s = o.s || [.7, 1, 1], d = o.d || [-1, 0, 0];
    P(par, sph(r, 12, 10), o.w ?? 0xffffff, x, y, z, { s, ol: o.ol ?? .01 });
    const q = 1 / Math.sqrt((d[0] / (r * s[0])) ** 2 + (d[1] / (r * s[1])) ** 2 + (d[2] / (r * s[2])) ** 2), k = q * .86;
    if (o.iris) P(par, sph(r * (o.ir ?? .6), 10, 8), o.iris, x + d[0] * k * .97, y + d[1] * k * .97, z + d[2] * k * .97, { s, ol: 0 });
    P(par, sph(r * (o.p ?? .36), 8, 6), o.pc ?? DK, x + d[0] * k * 1.06, y + d[1] * k * 1.06, z + d[2] * k * 1.06, { s, ol: 0 });
    if (o.shine !== false) P(par, sph(r * .13, 6, 4), 0xffffff, x + d[0] * k * 1.1 - r * .05, y + d[1] * k + r * .25, z + d[2] * k * 1.1 + r * .1, { ol: 0 });
  }
  // brew: belka nad okiem; a = kąt (dodatni podnosi zewnętrzny koniec przy oku bliższym)
  function brow(par, x, y, z, len, th, col, a, tilt = 0) {
    P(par, box(th * 1.3, th, len), col, x, y, z, { r: [z > 0 ? -a : a, 0, tilt], ol: .008 });
  }
  // sklejenie kilku brył w jedną siatkę z jednym materiałem (świecące okna, łaty) — jedno wywołanie rysowania
  function merged(par, mat, fill, x = 0, y = 0, z = 0) {
    const tmp = G(null); fill(tmp); const gs = [];
    tmp.children.forEach(m => { m.updateMatrix(); const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g.deleteAttribute('uv'); g.applyMatrix4(m.matrix); gs.push(g); });
    let n = 0; gs.forEach(g => n += g.attributes.position.count);
    const Pp = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0;
    gs.forEach(g => { Pp.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; g.dispose(); });
    const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(Pp, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    out.computeBoundingSphere(); return P(par, out, mat, x, y, z, { ol: 0 });
  }
  // punkt na elipsoidzie (rx, ry, rz) nad (x, y) od strony +z / -z — do łat, szwów i plam na tułowiach
  const ellZ = (x, y, rx, ry, rz) => rz * Math.sqrt(MAX(0, 1 - (x / rx) ** 2 - (y / ry) ** 2));
  const ellY = (x, z, rx, ry, rz) => ry * Math.sqrt(MAX(0, 1 - (x / rx) ** 2 - (z / rz) ** 2));
  // szew: kreska + poprzeczne ściegi (na powierzchni od strony +z)
  function seam(par, x0, y0, x1, y1, zf, n, col = 0x3a1a20) {
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    P(par, box(len, .007, .006), col, (x0 + x1) / 2, (y0 + y1) / 2, zf((x0 + x1) / 2, (y0 + y1) / 2), { r: [0, 0, a], ol: 0 });
    for (let i = 0; i <= n; i++) { const x = x0 + dx * i / n, y = y0 + dy * i / n; P(par, box(.006, .03, .006), col, x, y, zf(x, y) + .002, { r: [0, 0, a + .2], ol: 0 }); }
  }

  /* ================= ZŁA ŚWINIA: różowy dzik z kolcami, szwy i łata-serce, przekrwione oko, kły, ślina; szarżuje ================= */
  MODEL3D.swinia = { fitH: 1.0, period: () => PI * 2 / 12, build() {
    const PK = 0xe99aaa, PKD = 0xd07f8e, PKB = 0xc97888, SPK = 0x5a2e3e, HOOF = 0x4a2a24;
    const root = G(null, 0, 0, 0, 'root'), body = G(root, 0, .4, 0, 'body');
    const RX = .44, RY = .25, RZ = .25;
    // tułów: masywny kark (garb), opadający zad, obwisły brzuch
    P(body, morph('swBody', sph(1, 16, 12), v => { const f = MAX(0, -v.x); if (v.y > 0) v.y *= 1 + .32 * f; else v.y *= 1.08 + .1 * (1 - v.x * v.x); v.z *= 1 + .08 * f; }), PK, 0, 0, 0, { s: [RX, RY, RZ] });
    P(body, sph(1, 14, 8), PKB, .02, -.12, 0, { s: [.36, .13, .22], ol: 0 });                     // ciemniejszy brzuch
    for (let i = 0; i < 4; i++) P(body, sph(.022, 6, 4), 0xd87a8c, -.12 + i * .08, -.25, .07 * (i % 2 ? 1 : -1), { ol: .006 });   // sutki
    // kolce: dwa rzędy wzdłuż grzbietu, wygięte do tyłu
    for (let i = 0; i < 9; i++) { const x = -.32 + i * .075, top = ellY(x, 0, RX * 1.02, RY, RZ) * (1 + .32 * MAX(0, -x / RX)) - .02, h = .1 + .05 * S(i * 1.7 + 1) + (i < 4 ? .04 : 0);
      for (const z of [.045, -.045]) P(body, cone(.03, h, 5), i % 2 ? SPK : 0x6e3a4c, x + (z > 0 ? .02 : 0), top + h * .35, z, { r: [z > 0 ? .35 : -.35, 0, -.55], ol: .008 }); }
    // szew przez bok i łata-serce przyszyta grubą nicią
    const zf = (x, y) => ellZ(x, y, RX * 1.01, RY * 1.12, RZ * 1.01) + .003;
    seam(body, -.3, .1, -.1, -.12, zf, 6);
    const heart = ext([[0, -.06], [.055, -.005], [.06, .035], [.035, .055], [0, .035], [-.035, .055], [-.06, .035], [-.055, -.005]], .012, .003, 1);
    P(body, heart, 0xe2506e, .06, .02, zf(.06, .02) - .006, { r: [0, .1, -.1], s: [1.3, 1.3, 1], ol: .006 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; P(body, box(.005, .018, .005), 0xfff0e0, .06 + C(a) * .07, .025 + S(a) * .06, zf(.06, .02) + .01, { r: [0, .1, a], ol: 0 }); }
    P(body, sph(.04, 8, 6), 0xb05a6c, -.05, -.02, zf(-.05, -.02) - .015, { s: [1.3, .5, .4], ol: 0 });   // siniak
    // ogon: świński korkociąg
    const tail = G(body, RX - .02, .06, 0, 'tail');
    P(tail, tor(.035, .011, 5, 12, PI * 1.7), PKD, .04, .02, 0, { r: [0, .3, 0], ol: .006 });
    P(tail, tor(.022, .009, 5, 10, PI * 1.5), PKD, .065, .06, .01, { r: [.4, .6, 1], ol: .005 });
    // --- głowa
    const head = G(body, -.42, .04, 0, 'head'); head.scale.setScalar(1.3);
    P(head, morph('swHead', sph(1, 16, 12), v => { if (v.x < 0) { v.x *= 1.15; v.y -= .12 * v.x * v.x; } if (v.y < -.3) v.z *= 1.08; }), PK, -.04, 0, 0, { s: [.17, .16, .16] });
    P(head, sph(.08, 10, 8), PK, .02, -.06, .11, { s: [1, .8, .6], ol: .01 }); P(head, sph(.08, 10, 8), PK, .02, -.06, -.11, { s: [1, .8, .6], ol: .01 });   // policzki
    // ryj: walec z talerzykiem, nozdrza
    P(head, cyl(.078, .088, .12, 12, 'x'), 0xd98a9a, -.21, -.035, 0);
    P(head, cyl(.08, .08, .02, 14, 'x'), 0xe8a0ae, -.272, -.035, 0, { ol: .01 });
    for (const z of [.03, -.03]) P(head, sph(.02, 8, 6), 0x5a1a2a, -.283, -.035, z, { s: [.35, 1.4, .85], ol: 0 });
    P(head, box(.05, .006, .07), 0xb06a7a, -.2, .025, 0, { r: [0, 0, .15], ol: 0 });                                  // zmarszczka na ryju
    // uszy: oklapnięte, postrzępione
    for (const z of [1, -1]) { P(head, ext([[0, 0], [.05, .02], [.03, .12], [.0, .14], [-.03, .09]], .02, .006, 1), PKD, -.0, .11, .09 * z, { r: [z * .9, z * .3, .55], ol: .009 });
      P(head, ext([[.005, .02], [.03, .03], [.018, .1], [-.012, .08]], .008, .002), 0xb86272, -.003, .113, .1 * z + .012 * z, { r: [z * .9, z * .3, .55], ol: 0 }); }
    P(head, box(.012, .02, .014), 0x2a1010, .015, .16, .14, { ol: 0 });                                                   // dziura w uchu (po kolczyku)
    // oczy: bliższe przekrwione z czerwoną tęczówką, dalsze żółte i mniejsze; groźne brwi
    eye(head, -.125, .09, .088, .056, { w: 0xffe4e0, iris: 0xd01010, ir: .5, p: .22, d: [-1, .05, .7], s: [.8, 1, .9] });
    for (let i = 0; i < 3; i++) P(head, box(.004, .004, .03), 0xd04040, -.15, .07 + i * .016, .125, { r: [.5 * i - .5, .6, 0], ol: 0 });   // żyłki
    eye(head, -.15, .075, -.06, .036, { w: 0xf6f080, p: .45, d: [-1, .1, -.1], s: [.7, 1, 1] });
    brow(head, -.15, .155, .085, .11, .022, SPK, .5, -.2); brow(head, -.17, .125, -.06, .08, .02, SPK, .5, -.2);
    for (let i = 0; i < 4; i++) P(head, cone(.022, .07, 5), SPK, .02 + i * .05, .14 - i * .005, 0, { r: [0, 0, -.7], ol: .007 });   // grzywa na łbie
    // żuchwa z kłami i ślina
    const jaw = G(head, -.12, -.09, 0, 'jaw');
    P(jaw, sph(1, 12, 8), PKD, -.04, 0, 0, { s: [.1, .035, .085] });
    P(jaw, box(.12, .02, .12), 0x6a1a26, -.04, .02, 0, { ol: 0 });
    for (const z of [.065, -.065]) P(jaw, cone(.016, .075, 6), 0xf2ede0, -.1, .045, z, { r: [z > 0 ? .25 : -.25, 0, -.25], ol: .006 });
    for (let i = 0; i < 4; i++) P(jaw, box(.014, .02, .014), 0xf2ede0, -.11 + (i % 2) * .005, .027, -.03 + i * .02, { ol: .004 });
    L(jaw, [-.13, .01, .05], [-.135, -.08, .055], .009, .014, 0x9fe05a, { ol: .005 });                              // ślina
    // nogi (racice na ziemi), L = bliżej widza
    const leg = (n, x, z, fat) => { const l = G(root, x, .3, z, n);
      P(l, sph(.1 * fat, 10, 8), z > 0 ? PK : PKD, x > 0 ? .02 : -.01, -.02, 0, { s: [1, 1.2, .8], ol: .012 });          // szynka
      P(l, cap(.05, .055, .14, 8), z > 0 ? PK : PKD, 0, -.22, 0, { ol: .013 });
      P(l, cyl(.055, .05, .055, 9), HOOF, -.005, -.255, 0, { ol: .012 }); P(l, box(.065, .05, .008), 0x1a0a08, -.025, -.255, 0, { ol: 0 }); };
    leg('lFL', -.25, .14, .9); leg('lFR', -.25, -.14, .9); leg('lBL', .25, .14, 1.15); leg('lBR', .25, -.14, 1.15);
    return root;
  }, pose(P, st, t) {
    const ph = t * 12, w = st.walk, s = w ? S(ph) : 0, A = .6;
    P.lFL.rotation.z = -A * s; P.lBR.rotation.z = -A * s * .8; P.lFR.rotation.z = A * s; P.lBL.rotation.z = A * s * .8;
    P.body.position.y = P.body.userData.y0 + (w ? ABS(C(ph)) * .03 : .005 * S(t * 2));
    P.body.position.x = P.body.userData.x0; P.body.rotation.z = w ? .1 + .03 * S(ph * 2) : .02;
    P.head.rotation.z = w ? .12 + .07 * S(ph + 1) : .02 * S(t * 1.3); P.head.rotation.x = w ? .05 * S(ph) : 0;
    P.jaw.rotation.z = st.talk ? .3 + .2 * S(t * 14) : w ? .18 + .08 * S(ph * 2) : .1 + .04 * S(t * 3);
    P.tail.rotation.x = w ? .5 * S(ph * 2) : .3 * S(t * 4);
    if (st.eat) { const k = S(t * 9);
      P.lFL.rotation.z = -.35; P.lFR.rotation.z = -.25; P.lBL.rotation.z = .35 + .1 * k; P.lBR.rotation.z = .3;
      P.body.position.x = P.body.userData.x0 - .04 * MAX(0, k); P.body.rotation.z = .16 + .06 * k;
      P.head.rotation.z = .25 + .28 * k; P.head.rotation.x = .1 * S(t * 18); P.jaw.rotation.z = .25 + .25 * S(t * 18); P.tail.rotation.x = .6 * S(t * 18); }
  } };

  /* ================= MILICYJNA NYSA: biało-niebieska furgonetka, „MILICJA”, kogut, szczekaczka, kierowca w czapce i zatrzymany za kratą ================= */
  MODEL3D.nysa = { fitH: 1.15, period: () => PI * 2 / 7, build() {
    const WH = 0xe6eaee, GR = 0xc8ced4, BL = 0x2f5fa8, WIN = 0x8fb8d4, TY = 0x141414, HUB = 0x9aa0a6, BM = 0x3a3a3a;
    const root = G(null, 0, 0, 0, 'root'), body = G(root, 0, 0, 0, 'body'), Z = .3;
    // nadwozie: profil Nysy 522 (krótka maska, pochyła szyba, wysoki dach) wyciągnięty na szerokość
    const prof = [[-.64, .16], [-.64, .36, 1], [-.6, .42], [-.52, .46], [-.44, .74], [-.4, .77], [.56, .77], [.6, .74], [.62, .7], [.62, .16, 1]];
    P(body, ext(prof, Z * 2, .03, 1), WH, 0, 0, 0);
    P(body, box(1.27, .13, Z * 2 + .02), GR, -.01, .215, 0, { ol: .012 });                        // szary próg
    P(body, box(1.275, .1, Z * 2 + .025), BL, -.01, .33, 0, { ol: .01 });                         // niebieski pas
    P(body, box(.06, .1, Z * 2 + .02), BL, -.62, .37, 0, { r: [0, 0, -.5], ol: 0 });
    for (const z of [1, -1]) { const lb = X3.label('MILICJA', .62, .095, '#2f5fa8', '#ffffff');
      P(body, X3.plane(.5, .075), lb, .14, .33, z * (Z + .015), { r: [0, z > 0 ? 0 : PI, 0], ol: 0 }); }
    // szyby: przednia pochyła (na zewnątrz fazki), boczne kabiny; z tyłu okna z kratami (zatrzymany w środku)
    P(body, box(.02, .27, Z * 1.75), WIN, -.512, .61, 0, { r: [0, 0, -.278], ol: .01 });
    P(body, box(.024, .05, Z * 1.6), 0xd8ecf8, -.522, .67, 0, { r: [0, 0, -.278], ol: 0 });
    P(body, box(.026, .28, .02), WH, -.515, .61, 0, { r: [0, 0, -.278], ol: .006 });               // słupek środkowy
    P(body, box(.03, .02, Z * 1.8), 0x2a2e34, -.535, .5, 0, { r: [0, 0, -.278], ol: 0 });           // wycieraczki
    for (const z of [1, -1]) P(body, box(.14, .2, .02), WIN, -.33, .6, z * (Z + .002), { ol: .008 });
    for (const z of [1, -1]) { P(body, box(.02, .26, .03), WH, -.25, .6, z * (Z + .006), { ol: .006 });
      for (let i = 0; i < 3; i++) { const x = -.12 + i * .24; P(body, box(.19, .2, .02), WIN, x, .6, z * (Z + .002), { ol: .008 });
        P(body, box(.03, .16, .022), 0xd8ecf8, x - .05, .61, z * (Z + .006), { ol: 0 });
        for (let j = 0; j < 4; j++) P(body, box(.012, .21, .03), 0x2a2e34, x - .07 + j * .047, .6, z * (Z + .016), { ol: .004 }); } }
    // zatrzymany za kratą (namalowany „w środku”): smutna łysa głowa z podbitym okiem
    const zz = Z + .006;
    P(body, sph(.07, 12, 10), 0xe8b898, .12, .6, zz, { s: [1, 1.05, .25], ol: .006 });
    eye(body, .1, .62, zz + .012, .016, { s: [1, 1, .4], d: [0, -.3, 1], p: .45, shine: false, ol: .004 });
    eye(body, .145, .62, zz + .012, .016, { s: [1, 1, .4], d: [0, -.3, 1], p: .45, shine: false, ol: .004 });
    P(body, sph(.02, 8, 6), 0x7a5aa0, .145, .62, zz + .006, { s: [1.4, 1.2, .4], ol: 0 });
    P(body, box(.04, .006, .006), 0x5a2a20, .122, .565, zz + .018, { r: [0, 0, .25], ol: 0 });
    // przód: grill, okrągłe reflektory, zderzak, tablica
    P(body, rbox(.03, .14, .3, .01), 0x50555c, -.673, .28, 0, { ol: .01 });
    for (let i = 0; i < 5; i++) P(body, box(.035, .012, .26), 0x22262a, -.68, .225 + i * .026, 0, { ol: 0 });
    for (const z of [.2, -.2]) { P(body, cyl(.055, .055, .04, 12, 'x'), 0xb8bcc0, -.67, .3, z, { ol: .01 });
      P(body, cyl(.042, .042, .02, 12, 'x'), X3.glow(0xfff0b0), -.692, .3, z, { ol: 0 });
      P(body, box(.03, .03, .05), 0xf0a020, -.672, .21, z * 1.15, { ol: .006 }); }
    P(body, rbox(.06, .06, Z * 2 + .06, .02), BM, -.685, .17, 0, { ol: .012 });
    P(body, X3.plane(.17, .045), X3.label('MO 1984', .7, .18, '#f4f4f0', '#111'), -.717, .17, 0, { r: [0, -PI / 2, 0], ol: 0 });
    P(body, rbox(.05, .06, Z * 2 + .04, .02), BM, .66, .17, 0, { ol: .012 });
    for (const z of [.22, -.22]) P(body, box(.02, .06, .05), 0xc02020, .652, .3, z, { ol: .006 });
    P(body, box(.008, .5, .008), 0x9aa0a6, .652, .48, 0, { ol: 0 });                                // szpara tylnych drzwi
    // drzwi, klamki, lusterko, nadkola
    for (const z of [1, -1]) { P(body, box(.006, .36, .006), 0x8a9098, -.25, .4, z * (Z + .01), { ol: 0 });
      P(body, box(.04, .012, .012), 0x5a5e64, -.3, .45, z * (Z + .012), { ol: .004 });
      L(body, [-.48, .5, z * Z], [-.53, .55, z * (Z + .07)], .008, .008, BM, { ol: .004 });
      P(body, rbox(.03, .07, .05, .01), BM, -.535, .57, z * (Z + .08), { ol: .006 });
      for (const x of [-.4, .38]) P(body, tor(.155, .025, 5, 12, PI), 0x2a2e34, x, .13, z * (Z + .005), { ol: 0 }); }
    // dach: kogut (ciemny klosz + świecący, miga), szczekaczka, antena
    P(body, box(.09, .03, .1), BM, -.3, .815, 0, { ol: .01 });
    P(body, cyl(.04, .035, .07, 10), 0x1a3a7a, -.3, .86, 0, { ol: .01 });
    const lamp = G(body, -.3, .86, 0, 'lamp');
    P(lamp, cyl(.043, .038, .075, 10), X3.glow(0x4a9bff), 0, 0, 0, { ol: 0 });
    P(lamp, sph(.13, 12, 8), X3.glow(0x6ab0ff, { transparent: true, opacity: .28, depthWrite: false }), 0, 0, 0, { s: [1, .7, 1], ol: 0 });
    P(body, box(.04, .06, .04), BM, -.12, .83, 0, { ol: .008 });
    P(body, cyl(.025, .065, .14, 10, 'x'), 0xd0d4d8, -.17, .88, 0, { ol: .01 });                    // szczekaczka
    P(body, cyl(.06, .06, .01, 10, 'x'), 0x2a2e34, -.24, .88, 0, { ol: 0 });
    L(body, [.5, .8, -.2], [.62, 1.15, -.22], .006, .003, 0x2a2a2a, { ol: .003 });
    P(body, sph(.012, 6, 4), 0x2a2a2a, .62, 1.15, -.22, { ol: 0 });
    // kierowca w bocznej szybie kabiny (płaskorzeźba z profilu): czapka z daszkiem, sumiasty wąs, nos jak kartofel
    const drv = G(body, -.325, .55, Z + .01, 'driver'), SKN = 0xe8b898;
    P(drv, box(.09, .06, .01), 0x4e5c70, .01, -.03, 0, { ol: .005 });
    P(drv, sph(.05, 12, 10), SKN, 0, .04, 0, { s: [1, 1.1, .3], ol: .006 });
    P(drv, sph(.02, 8, 6), 0xd88878, -.05, .035, .004, { s: [1, 1, .4], ol: .004 });
    P(drv, sph(.026, 8, 6), 0x3a2a1a, -.04, .012, .006, { s: [1.3, .45, .4], ol: .003 });
    eye(drv, -.025, .06, .01, .014, { s: [1, 1, .4], d: [-1, 0, .3], p: .5, shine: false, ol: .003 });
    P(drv, box(.03, .006, .006), 0x3a2a1a, -.025, .08, .014, { r: [0, 0, -.3], ol: 0 });
    P(drv, box(.1, .035, .02), 0x4e5c70, .005, .1, 0, { r: [0, 0, .08], ol: .005 }); P(drv, box(.1, .012, .022), 0xb02020, .005, .083, 0, { r: [0, 0, .08], ol: 0 });
    P(drv, box(.04, .008, .02), 0x1a1a1a, -.06, .083, 0, { r: [0, 0, .15], ol: .003 }); P(drv, sph(.008, 6, 4), 0xe8c040, -.04, .1, .012, { ol: 0 });
    L(drv, [.02, -.02, .002], [-.06, -.01, .002], .012, .01, 0x4e5c70, { ol: .004 }); P(drv, sph(.012, 6, 4), SKN, -.065, -.008, .004, { ol: .003 });   // ręka na kierownicy
    // koła: przednia i tylna oś (obie strony w jednym przegubie)
    for (const [n, x] of [['wF', -.4], ['wB', .38]]) { const w = G(root, x, .13, 0, n);
      for (const z of [1, -1]) { P(w, cyl(.13, .13, .09, 14, 'z'), TY, 0, 0, z * (Z - .04), { ol: .012 });
        P(w, cyl(.075, .075, .095, 10, 'z'), HUB, 0, 0, z * (Z - .038), { ol: 0 });
        for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; P(w, box(.018, .018, .01), 0x55585c, C(a) * .045, S(a) * .045, z * (Z + .01), { ol: 0 }); }
        P(w, box(.05, .012, .012), 0xe8e8e8, 0, .03, z * (Z + .012), { ol: 0 }); } }
    // dym (przy taranowaniu) i spaliny
    const smoke = G(root, -.5, .5, 0, 'smoke'), sm = X3.toon(0x8a8a84, { transparent: true, opacity: .65 });
    for (let i = 0; i < 3; i++) P(smoke, sph(.08 + i * .03, 8, 6), sm, 0, i * .12, 0, { ol: 0 });
    const ex = G(root, .66, .12, -.18, 'exhaust'), sm2 = X3.toon(0xb8b8b0, { transparent: true, opacity: .5 });
    for (let i = 0; i < 2; i++) P(ex, sph(.04 + i * .02, 8, 6), sm2, i * .08, i * .04, 0, { ol: 0 });
    L(body, [.6, .12, -.18], [.66, .12, -.18], .015, .015, 0x2a2a2a, { ol: .004 });
    return root;
  }, pose(P, st, t) {
    const ph = t * 7, w = st.walk, e = st.eat;
    const spin = e ? t * 27 : w ? ph : 0;
    P.wF.rotation.z = P.wB.rotation.z = spin;
    P.body.position.y = P.body.userData.y0 + (w ? .008 * S(ph * 2) : 0) + (e ? .015 * ABS(S(t * 18)) : 0);
    P.body.position.x = P.body.userData.x0 + (e ? -.04 * MAX(0, S(t * 9)) : 0);
    P.body.rotation.z = e ? -.03 + .035 * S(t * 18) : w ? .008 * S(ph) : 0;
    P.body.rotation.x = e ? .02 * S(t * 9) : 0;
    const on = w || e ? S((e ? t * 9 : ph) * 4) > 0 : true;
    P.lamp.visible = on; P.lamp.scale.setScalar(on ? 1 : .01);
    P.driver.position.y = P.driver.userData.y0 + (w ? .006 * S(ph * 2) : 0) + (e ? .012 * S(t * 18) : 0);
    P.driver.rotation.z = e ? -.15 : 0;
    P.smoke.visible = !!e || (st.hp ?? 1) < .5;   // taranuje albo rozbita: dymi spod maski
    P.smoke.children.forEach((c, i) => { const k = (((e ? t * 9 : ph) / (PI * 2) + i / 3) % 1); c.position.set(.06 * k, k * .45, .05 * S(i * 2)); c.scale.setScalar(.4 + k); });
    P.exhaust.visible = !!(w || e);
    P.exhaust.children.forEach((c, i) => { const k = ((ph / (PI * 2) * 2 + i / 2) % 1); c.position.set(k * .25, k * .1, 0); c.scale.setScalar(.5 + k); });
  } };

  /* ================= KURA MUTANT: dwie głowy (każda myśli co innego), trzy nogi, łysy placek ze szwem, zielona plama; drepcze szybko ================= */
  MODEL3D.kura = { fitH: .82, period: () => PI * 2 / 8, build() {
    const WH = 0xefe8dc, WD = 0xddd4c2, RED = 0xd42a1e, YL = 0xe0a020, SKN = 0xe8a8a0;
    const root = G(null, 0, 0, 0, 'root'), body = G(root, 0, .44, 0, 'body');
    // tułów: jajo pochylone, pierś do przodu
    P(body, morph('kuBody', sph(1, 16, 12), v => { if (v.x < 0) { v.y *= 1 + .15 * -v.x; v.x *= 1.1; } else v.y += .25 * v.x * v.x * (v.y > 0 ? 1 : .3); }), WH, 0, 0, 0, { s: [.2, .17, .16], r: [0, 0, -.15] });
    // ogon: postrzępione pióra sterczące w górę
    for (let i = 0; i < 6; i++) { const L2 = .13 + .05 * S(i * 2.3 + 1);
      P(body, ext([[0, 0], [.025, .01], [.04, L2 * .7], [.03, L2], [.012, L2 * .85], [-.004, L2 * .95], [-.015, .03]], .018, .005, 1), i === 4 ? 0x3a6a4a : i % 2 ? WD : WH,
        .15, .03, -.05 + i * .02, { r: [(i - 2.5) * .12, 0, -.25 - i * .22], ol: .008 }); }
    // łysy placek z szwem i zielona świecąca plama
    P(body, sph(.07, 10, 8), SKN, .02, .04, .13, { s: [1.2, .8, .4], ol: .006 });
    seam(body, -.03, .02, .08, .07, () => .162, 4, 0x6a2a20);
    P(body, sph(.04, 8, 6), X3.glow(0x9dff5a), -.08, -.07, .12, { s: [1.1, .8, .45], ol: 0 });
    // skrzydło bliższe (macha) i dalsze
    const wing = G(body, -.02, .03, .165, 'wing');
    P(wing, ext([[-.06, .02], [.04, .04], [.13, -.01], [.16, -.06], [.1, -.06], [.12, -.1], [.04, -.08], [-.05, -.04]], .03, .01, 1), WD, 0, 0, 0, { ol: .01 });
    P(body, ext([[-.06, .02], [.04, .04], [.14, -.02], [.1, -.08], [-.05, -.04]], .025, .008, 1), 0xccc2ae, -.02, .03, -.15, { ol: .008 });
    // dwie szyje i dwie głowy: A — wyżej, wytrzeszcz i dumny grzebień; B — niżej z boku, zezowata, z oklapniętym grzebieniem
    const headOf = (n, x, y, z, nx, ny, nz, big, droop) => {
      const g = G(body, x, y, z, n), r = .068 * big;
      L(g, [0, 0, 0], [nx, ny, nz], .045, .035, WH, { ol: .01 });
      for (let i = 0; i < 3; i++) P(g, sph(.03, 6, 4), WD, nx * (.3 + i * .2), ny * (.3 + i * .2), nz * (.3 + i * .2) + .03, { s: [1, .6, .6], ol: 0 });   // nastroszone pióra
      const h = G(g, nx, ny, nz);
      P(h, sph(r, 14, 10), WH, 0, 0, 0, { s: [1.1, 1, .95] });
      // grzebień: ząbki (A stoją, B oklapły na bok)
      P(h, ext([[-.05, 0], [-.05, .03], [-.03, .06], [-.015, .035], [0, .075], [.015, .035], [.03, .065], [.045, .02], [.05, 0]], .018, .005, 1), RED, .005, r * .82, 0, { r: [droop, 0, 0], s: [big, big, 1], ol: .008 });
      P(h, sph(.022, 8, 6), RED, -r * .7, -r * .75, 0, { s: [.7, 1.4, .7], ol: .006 });                      // korale
      P(h, cone(.026 * big, .07 * big, 7), YL, -r * 1.25, -.005, 0, { r: [0, 0, PI / 2 + .1], s: [1, 1, .8], ol: .008 });   // dziób górny
      P(h, cone(.018 * big, .045 * big, 6), 0xc88a18, -r * 1.05, -.025, 0, { r: [0, 0, PI / 2 - .5], s: [1, 1, .8], ol: .006 }); // dolny (rozdziawiony)
      return h;
    };
    const hA = headOf('nA', -.13, .08, .045, -.07, .3, .04, 1.05, 0);
    eye(hA, -.035, .025, .05, .03, { w: 0xfff8a0, p: .28, d: [-.4, .2, 1], s: [1, 1, .7] });             // wytrzeszcz (bliższe)
    eye(hA, -.04, .03, -.05, .022, { w: 0xfff8a0, p: .45, d: [-.3, -.2, -1], s: [1, 1, .7] });
    brow(hA, -.045, .06, .05, .035, .008, 0x5a2a1a, -.5);
    const hB = headOf('nB', -.15, .02, -.06, -.15, .06, -.1, .85, -.9);
    eye(hB, -.035, .02, .045, .028, { w: 0xfff8a0, p: .5, d: [.2, 0, 1], s: [1, 1, .7] });              // zez: jedno w bok
    eye(hB, -.045, .015, -.035, .02, { w: 0xfff8a0, p: .5, d: [-1, .4, .3], s: [1, 1, .7] });
    P(hB, box(.03, .008, .008), 0x5a3a20, -.05, -.015, .035, { r: [0, 0, .3], ol: 0 });
    // trzy nogi: dwie zwykłe, trzecia z tyłu krzywa; pazury
    const leg = (n, x, z, len, kink) => { const l = G(root, x, .3, z, n);
      P(l, sph(.05, 8, 6), WD, 0, 0, 0, { s: [1, 1.3, 1], ol: .01 });                                  // pióra na udzie
      L(l, [0, -.03, 0], [kink, -len * .55, 0], .016, .014, YL, { ol: .008 });
      L(l, [kink, -len * .55, 0], [0, -len, 0], .014, .013, YL, { ol: .008 });
      for (const [dx, dz] of [[-.07, 0], [-.05, .035], [-.05, -.035], [.04, 0]]) { L(l, [0, -len, 0], [dx, -len - .005, dz], .01, .007, YL, { ol: .006 });
        P(l, cone(.007, .02, 4), 0x3a2a1a, dx * 1.2, -len - .005, dz * 1.2, { r: [0, 0, dx < 0 ? PI / 2 : -PI / 2], ol: 0 }); } };
    leg('lg1', -.02, .07, .29, .03); leg('lg2', -.02, -.07, .29, .03); leg('lg3', .07, .0, .29, -.05);
    return root;
  }, pose(P, st, t) {
    const ph = t * 8, w = st.walk, A = .65;
    for (const [n, o] of [['lg1', 0], ['lg2', PI * 2 / 3], ['lg3', PI * 4 / 3]]) P[n].rotation.z = w ? -A * S(ph + o) : 0;
    P.body.position.y = P.body.userData.y0 + (w ? ABS(S(ph * 1.5)) * .035 : .004 * S(t * 3));
    P.body.rotation.z = w ? .06 + .05 * S(ph * 3) : 0; P.body.rotation.x = w ? .06 * S(ph) : 0;
    P.wing.rotation.x = w ? -.3 - .3 * ABS(S(ph * 2)) : -.1 + .05 * S(t * 5);
    P.nA.rotation.z = w ? .15 * S(ph * 2) : .1 * S(t * 2.3); P.nA.rotation.x = w ? .1 * S(ph) : 0;
    P.nB.rotation.z = w ? .2 * S(ph * 2 + 2) : .15 * S(t * 3.1 + 1); P.nB.rotation.x = w ? -.15 * S(ph * 3) : -.1;
    if (st.eat) { const k = S(t * 9);   // dziobie na zmianę obiema głowami
      P.nA.rotation.z = .55 + .5 * MAX(0, k); P.nB.rotation.z = .55 + .5 * MAX(0, -k); P.nA.rotation.x = .25; P.nB.rotation.x = -.45;
      P.body.rotation.z = .15 + .05 * S(t * 18); P.wing.rotation.x = -.5 - .4 * ABS(S(t * 18));
      P.lg1.rotation.z = -.2; P.lg2.rotation.z = .2; P.lg3.rotation.z = .35; }
  } };

  /* ================= BURAK MUTANT / BURACZEK: ciemnobordowa bulwa z pierścieniami, liście jak czupryna, wściekła mina z zębami,
     korzonki jako nóżki i rączki z pięściami; buraczek — mały, większe oczy, jeden ząb, krótka grzywka ================= */
  function beet(small) {
    const BT = 0x7a1640, BTD = 0x5a1034, BTL = 0xa8306a, LF = 0x4f9a3a, LFD = 0x3a7a2a, STM = 0x9a2050, RT = 0x6a1a3a, MO = 0x2a0818;
    const k = small ? 'bk' : 'bb', root = G(null, 0, 0, 0, 'root'), body = G(root, 0, .36, 0, 'body');
    // bulwa: kształt buraka (szeroka, zwężona w korzeń), lekko guzowata
    const bulb = morph(k + 'Bulb', lathe([[0, -.36], [.03, -.3], [.09, -.22], [.18, -.12], [.235, 0], [.235, .09], [.19, .17], [.11, .22], [.04, .235], [0, .238]], 16),
      v => { const a = Math.atan2(v.z, v.x); const r = 1 + .03 * S(a * 5 + v.y * 9) + .02 * S(a * 3 - v.y * 14); v.x *= r; v.z *= r; });
    P(body, bulb, BT, 0, 0, 0);
    for (const [y, rr] of [[-.06, .222], [.05, .232], [-.16, .155]]) P(body, tor(rr, .005, 4, 24, PI * 1.1), BTD, 0, y, 0, { r: [PI / 2, 0, PI * .15], ol: 0 });   // słoje
    P(body, sph(.06, 8, 6), BTL, -.08, .12, .16, { s: [1, .6, .5], ol: 0 });                                     // połysk
    for (const [x, y, z, a] of [[.12, -.18, .1, .6], [-.05, -.24, -.08, -.5], [.15, -.05, -.17, .9], [-.17, -.1, .13, -.8]]) L(body, [x, y, z], [x * 1.4, y - .04, z * 1.4], .006, .003, RT, { ol: .003 });   // włoski
    L(body, [0, -.35, 0], [.04, -.4, .02], .012, .006, RT, { ol: .005 });
    // twarz (obrócona ku widzowi): wielkie oczy, brwi w „V”, rozdziawiona paszcza z krzywymi zębami
    const er = small ? .075 : .062, face = G(body, 0, 0, 0, 'face'); face.rotation.y = .42;
    eye(face, -.19, .06, .085, er, { p: small ? .42 : .3, d: [-1, -.05, .1], s: [.55, 1, 1] });
    eye(face, -.195, .06, -.075, er * .92, { p: small ? .42 : .3, d: [-1, -.05, .25], s: [.55, 1, 1] });
    for (const z of [1, -1]) P(face, box(.03, .038, .14), MO, -.215, .125, z * .07, { r: [z * -.42, 0, 0], ol: .006 });   // brwi
    P(face, box(.02, .02, .03), BTD, -.235, .02, 0, { ol: 0 });                                                   // nos-guzek
    P(face, sph(.022, 8, 6), BT, -.24, .02, .0, { s: [1, .8, 1.2], ol: .006 });
    // górna warga + górne zęby (stałe), żuchwa z dolnymi
    const mouth = [[-.1, 0], [-.05, .025], [0, .03], [.05, .025], [.1, 0], [.06, -.03], [0, -.04], [-.06, -.03]];
    P(face, ext(mouth, .06, .006, 1), MO, -.205, -.06, 0, { r: [0, PI / 2, 0], s: [1, small ? 1.3 : 1, 1], ol: .007 });
    const teeth = small ? [[.02, .03]] : [[-.06, .02], [-.025, .03], [.015, .025], [.055, .02]];
    for (const [z, h] of teeth) P(face, cone(.014, h, 4), 0xf4efe0, -.232, -.03, z, { r: [PI, 0, 0], ol: .005 });
    const jaw = G(face, -.2, -.085, 0, 'jaw');
    P(jaw, ext([[-.08, 0], [.08, 0], [.05, -.03], [-.05, -.03]], .05, .006, 1), BTD, -.01, 0, 0, { r: [0, PI / 2, 0], ol: .006 });
    if (!small) for (const z of [-.04, .0, .045]) P(jaw, cone(.012, .022, 4), 0xf4efe0, -.03, .01, z, { ol: .004 });
    // czupryna z liści (zaczesana do tyłu) na łodyżkach
    const hair = G(body, .01, .2, 0, 'leaves'), N = small ? 3 : 6;
    const leaf = (len, wd, sd) => ext((() => { const p = []; for (let i = 0; i <= 9; i++) { const u = i / 9; p.push([wd * Math.sin(PI * u) ** .7 * (1 + .2 * S(u * 21 + sd)), len * u]); }
      for (let i = 8; i >= 1; i--) { const u = i / 9; p.push([-wd * Math.sin(PI * u) ** .7 * (1 + .2 * S(u * 25 + sd * 2)), len * u]); } return p; })(), .014, .005);
    for (let i = 0; i < N; i++) { const a = N > 1 ? (i / (N - 1)) * 2 - 1 : 0, len = (small ? .24 : .36) * (1 - .3 * ABS(a)) * (1 + .12 * S(i * 3.1)), sl = .09;
      const lg = G(hair, 0, 0, 0); lg.rotation.set(0, a * 1.3 + (small ? 0 : .1 * S(i * 5)), -.3 - .25 * ABS(a));
      L(lg, [0, 0, 0], [0, sl, 0], .014, .011, STM, { ol: .006 });
      P(lg, leaf(len, len * .36, i), i % 2 ? LFD : LF, 0, sl, 0, { r: [0, PI / 2 * .15, 0], ol: .009 });
      L(lg, [0, sl, .01], [0, sl + len * .85, .01], .005, .003, STM, { ol: 0 }); }
    if (!small) { const lg = G(hair, -.06, 0, 0); lg.rotation.z = .3; L(lg, [0, 0, 0], [0, .04, 0], .011, .009, STM, { ol: .005 }); P(lg, leaf(.13, .05, 7), LF, 0, .04, 0, { ol: .008 }); }   // kosmyk na czole
    // rączki-korzonki z pięściami
    for (const [n, z] of [['armL', 1], ['armR', -1]]) { const ag = G(body, -.04, -.02, z * .2, n);
      L(ag, [0, 0, 0], [-.04, -.09, z * .05], .016, .012, RT, { ol: .006 }); L(ag, [-.04, -.09, z * .05], [-.1, -.13, z * .04], .012, .01, RT, { ol: .006 });
      P(ag, sph(.03, 8, 6), RT, -.11, -.135, z * .04, { s: [1.1, .9, 1], ol: .007 }); }
    // nóżki-korzenie (krzywe, z rozczapierzonymi korzonkami)
    for (const [n, z] of [['legL', 1], ['legR', -1]]) { const lg = G(root, .0, .16, z * .07, n);
      L(lg, [0, 0, 0], [.025, -.08, z * .02], .028, .02, RT, { ol: .009 }); L(lg, [.025, -.08, z * .02], [-.01, -.15, z * .03], .02, .015, RT, { ol: .008 });
      for (const [dx, dz] of [[-.07, 0], [-.05, .03], [-.04, -.03], [.03, .015]]) L(lg, [-.01, -.15, z * .03], [-.01 + dx, -.158, z * .03 + dz], .009, .004, RT, { ol: .005 }); }
    return root;
  }
  const beetPose = (P, st, t) => {
    const ph = t * 9, w = st.walk, s = w ? S(ph) : 0;
    P.legL.rotation.z = -.5 * s; P.legR.rotation.z = .5 * s;
    P.body.position.y = P.body.userData.y0 + (w ? ABS(C(ph)) * .025 : .005 * S(t * 2));
    P.body.rotation.x = w ? .1 * s : 0; P.body.rotation.y = w ? .08 * s : 0; P.body.rotation.z = w ? .06 : 0;
    P.leaves.rotation.z = w ? .12 * S(ph - 1) : .05 * S(t * 2); P.leaves.rotation.x = w ? .1 * S(ph - 1.2) : 0;
    P.armL.rotation.z = w ? .5 * s : -.2 + .1 * S(t * 3); P.armR.rotation.z = w ? -.5 * s : -.2 - .1 * S(t * 3);   // wymachuje pięściami
    P.jaw.position.y = P.jaw.userData.y0 - (st.talk ? .015 * (1 + S(t * 14)) : .006);
    if (st.eat) { const k = S(t * 9);   // gryzie i okłada pięściami
      P.body.rotation.z = .14 + .12 * k; P.body.rotation.x = 0; P.body.rotation.y = 0;
      P.jaw.position.y = P.jaw.userData.y0 - .025 - .02 * S(t * 18);
      P.armL.rotation.z = -.7 - .5 * k; P.armR.rotation.z = -.7 + .5 * k; P.legL.rotation.z = -.25; P.legR.rotation.z = .25;
      P.leaves.rotation.z = -.2 * k; }
  };
  MODEL3D.burak = { fitH: 1.0, period: () => PI * 2 / 9, build: () => beet(false), pose: beetPose };
  MODEL3D.buraczek = { fitH: .86, period: () => PI * 2 / 9, build: () => beet(true), pose: beetPose };

  /* ================= BARSZCZ SOSNOWSKIEGO: łodyga w fioletowe plamki z włoskami, wielki biały baldach, liście-łapy,
     syczący pysk z rozdwojonym językiem, tabliczka „UWAGA! PARZY” przybita gwoździem; idzie na trzech korzeniach ================= */
  MODEL3D.barszcz = { fitH: 1.1, period: () => PI * 2 / 6, build() {
    const ST = 0x5f8a3a, STD = 0x4a7030, SPOT = 0x6a2a5a, LF = 0x4f7a2e, LFL = 0x6a9a3e, UM = 0xf2efe2, UMD = 0xd8d2be, RT = 0x7a8a4a;
    const root = G(null, 0, 0, 0, 'root'), H = .95;
    // korzenie-nogi (trzy, każdy z korzonkami)
    for (const [n, x, z] of [['r1', -.07, .05], ['r2', .07, .06], ['r3', .0, -.07]]) { const r = G(root, x * .4, .16, z * .4, n), dx = x * 1.6, dz = z * 1.6;
      L(r, [0, 0, 0], [dx * .6, -.07, dz * .6], .035, .026, RT, { ol: .01 }); L(r, [dx * .6, -.07, dz * .6], [dx, -.15, dz], .026, .016, RT, { ol: .009 });
      for (const [ax, az] of [[-.05, .02], [.04, .03], [0, -.05]]) L(r, [dx, -.15, dz], [dx + ax, -.16, dz + az], .01, .004, 0x6a7a3a, { ol: .005 }); }
    // łodyga
    const stem = G(root, 0, .15, 0, 'stem');
    P(stem, lathe([[0, -.03], [.075, -.02], [.07, .2], [.06, .5], [.05, H - .1], [.045, H], [0, H]], 12), ST, 0, 0, 0);
    for (const y of [.3, .58, .82]) P(stem, tor(.062 - y * .015, .012, 5, 14), STD, 0, y, 0, { r: [PI / 2, 0, 0], ol: 0 });   // kolanka
    for (let i = 0; i < 26; i++) { const y = .04 + (i * .037) % (H - .1), a = i * 2.4, r = .07 - y * .022;   // plamki
      P(stem, sph(.016 + (i % 3) * .006, 6, 4), SPOT, C(a) * r, y, S(a) * r, { s: [1, 1.4, 1], ol: 0 }); }
    for (let i = 0; i < 18; i++) { const y = .1 + i * .045, a = i * 1.7 + .5, r = .07 - y * .022;   // włoski parzące
      L(stem, [C(a) * r, y, S(a) * r], [C(a) * (r + .03), y + .015, S(a) * (r + .03)], .004, .002, 0xe8f0c0, { ol: 0 }); }
    // twarz na łodydze, obrócona ku widzowi: żółte wyłupiaste oczy, brwi, syczący pysk z językiem
    const face = G(stem, 0, .52, 0); face.rotation.y = .45;
    eye(face, -.06, .05, .035, .035, { w: 0xffe060, p: .4, d: [-1, 0, .2], s: [.6, 1.1, 1] });
    eye(face, -.058, .055, -.035, .03, { w: 0xffe060, p: .4, d: [-1, .15, -.1], s: [.6, 1.1, 1] });
    for (const z of [1, -1]) P(face, box(.02, .016, .06), 0x2a3a10, -.075, .1, z * .035, { r: [z * -.45, 0, 0], ol: .005 });
    P(face, ext([[-.04, 0], [-.02, .012], [.02, .012], [.04, 0], [.025, -.03], [-.025, -.03]], .03, .005, 1), 0x2a3a10, -.07, -.015, 0, { r: [0, PI / 2, 0], ol: .006 });
    for (const z of [-.02, .02]) P(face, cone(.007, .02, 4), 0xf4efe0, -.083, -.008, z, { r: [PI, 0, 0], ol: .003 });
    const tongue = G(stem, -.07, .5, .01, 'tongue');
    L(tongue, [0, 0, 0], [-.06, -.02, .01], .009, .007, 0xc83a4a, { ol: .004 });
    for (const z of [-.012, .012]) L(tongue, [-.06, -.02, .01], [-.085, -.03, .01 + z], .006, .003, 0xc83a4a, { ol: .003 });
    // tabliczka ostrzegawcza przybita do łodygi
    const sign = G(stem, -.03, .2, .075); sign.rotation.y = .5; sign.scale.setScalar(1.25);
    P(sign, ext([[-.075, 0], [.075, 0], [0, .13]], .012, .004), 0xf2c81e, 0, 0, 0, { ol: .008 });
    P(sign, ext([[-.055, .012], [.055, .012], [0, .107]], .006, .001), 0xf6d84a, 0, 0, .006, { ol: 0 });
    P(sign, box(.012, .045, .006), 0x111111, 0, .06, .011, { ol: 0 }); P(sign, box(.012, .012, .006), 0x111111, 0, .025, .011, { ol: 0 });
    P(sign, X3.plane(.14, .035), X3.label('PARZY!', .56, .14, '#f4f4f0', '#c42020'), 0, -.03, .008, { ol: 0 });
    P(sign, cyl(.008, .008, .02, 6, 'z'), 0x8a8a8a, 0, .1, .008, { ol: 0 });
    // liście jak łapy: ogonek + wielka postrzępiona blaszka z „palcami”
    const leafShape = (L0) => { const p = [[0, -.02]]; for (let i = 0; i <= 10; i++) { const u = i / 10, w = .09 * Math.sin(PI * u) * (1 + .35 * (i % 2 ? 1 : -.4));
      p.push([L0 * u, -w * .9]); } for (let i = 10; i >= 0; i--) { const u = i / 10, w = .09 * Math.sin(PI * u) * (1 + .35 * (i % 2 ? -.4 : 1)); p.push([L0 * u, w]); } return p; };
    for (const [n, y, z, d, sc] of [['leafL', .4, .04, -1, 1], ['leafR', .68, -.03, 1, .85]]) { const lg = G(stem, 0, y, z, n);
      L(lg, [0, 0, 0], [d * .1, .04, z], .016, .012, ST, { ol: .007 });
      const bl = G(lg, d * .1, .04, z); bl.rotation.set(0, d < 0 ? PI : 0, -.15); bl.scale.setScalar(sc);
      P(bl, ext(leafShape(.3), .016, .005), LF, 0, 0, 0, { ol: .009 });
      L(bl, [0, 0, .01], [.27, 0, .01], .006, .003, LFL, { ol: 0 });
      for (let i = 1; i < 5; i++) { L(bl, [i * .06, 0, .01], [i * .06 + .04, .05, .01], .003, .002, LFL, { ol: 0 }); L(bl, [i * .06, 0, .01], [i * .06 + .04, -.05, .01], .003, .002, LFL, { ol: 0 }); } }
    // baldach: promienie jak parasol, na górze kopuła z białych kwiatuszków
    const umb = G(stem, 0, H, 0, 'umb');
    for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; L(umb, [0, 0, 0], [C(a) * .26, .1, S(a) * .26], .008, .006, ST, { ol: .004 }); }
    P(umb, lathe([[0, .11], [.2, .1], [.3, .07], [.31, .09], [.24, .13], [.12, .16], [0, .17]], 16), UM, 0, 0, 0, { ol: .012 });
    const fl = []; for (let i = 0; i < 30; i++) { const a = i * 2.4, r = .03 + Math.sqrt(i / 30) * .27; fl.push([C(a) * r, .17 - (r / .31) ** 2 * .07, S(a) * r]); }
    for (const [x, y, z] of fl) P(umb, sph(.028, 6, 4), (x * 7 + z * 5) % .1 > .05 ? UM : UMD, x, y + .005, z, { s: [1, .55, 1], ol: 0 });
    // parzące iskierki
    const spark = G(root, 0, .9, 0, 'spark');
    for (let i = 0; i < 3; i++) P(spark, sph(.018, 6, 4), X3.glow(0xdcff78), 0, 0, 0, { ol: 0 });
    return root;
  }, pose(P, st, t) {
    const ph = t * 6, w = st.walk;
    [['r1', 0], ['r2', PI * 2 / 3], ['r3', PI * 4 / 3]].forEach(([n, o]) => { P[n].rotation.z = w ? -.45 * S(ph + o) : 0; P[n].rotation.x = w ? .15 * C(ph + o) : 0; });
    P.stem.rotation.z = w ? .07 * S(ph) + .05 : .03 * S(t * 1.5); P.stem.rotation.x = w ? .05 * S(ph * 2) : .02 * S(t * 1.1);
    P.stem.position.y = P.stem.userData.y0 + (w ? .012 * ABS(S(ph * 1.5)) : 0);
    P.umb.rotation.z = w ? -.08 * S(ph - .8) : -.03 * S(t * 1.5 - .5); P.umb.rotation.y = t * .3 % (PI * 2) * 0;
    P.leafL.rotation.z = w ? .35 * S(ph) : .1 * S(t * 2); P.leafR.rotation.z = w ? -.35 * S(ph) : -.1 * S(t * 2 + 1);
    P.leafL.rotation.x = .1; P.leafR.rotation.x = -.1;
    P.tongue.rotation.z = .3 * S((w ? ph : t) * 4); P.tongue.scale.x = .6 + .4 * ABS(S((w ? ph : t) * 2));
    P.spark.children.forEach((c, i) => { const k = ((w ? ph / (PI * 2) : t * .5) + i / 3) % 1; c.position.set(-.15 + i * .15 + .04 * S(k * 9), -.6 * k + .1, .1 * C(i * 2)); c.scale.setScalar(S(k * PI) + .01); });
    if (st.eat) { const k = S(t * 9);   // chłoszcze liśćmi i pochyla się nad sprzętem
      P.stem.rotation.z = .3 + .12 * k; P.umb.rotation.z = -.15 * k;
      P.leafL.rotation.z = -.9 + .8 * k; P.leafR.rotation.z = -.9 - .8 * k; P.leafL.rotation.x = .3; P.leafR.rotation.x = -.3;
      P.r1.rotation.z = -.2; P.r2.rotation.z = .2; P.r3.rotation.z = 0; }
  } };

  /* ================= KROWA Z CZARNOBYLA: łaciata, część łat świeci na zielono, trzecie oko na czole, dwa wymiona (jedno świecące),
     znak radioaktywności na boku, dzwonek, poświata pod brzuchem; człapie ciężko ================= */
  MODEL3D.krowa = { fitH: 1.12, period: () => PI * 2 / 7, build() {
    const WH = 0xefece4, WHD = 0xd8d4c8, BK = 0x1c1c1c, PNK = 0xf0a8b4, HF = 0x2a2420, HORN = 0xe8e0c8, GL = 0x9dff5a;
    const root = G(null, 0, 0, 0, 'root'), body = G(root, 0, .56, 0, 'body'), RX = .46, RY = .22, RZ = .24;
    // poświata na ziemi (radialny gradient, nie rzuca cienia)
    const halo = X3.tex(128, 128, (g, W, Hh) => { const gr = g.createRadialGradient(W / 2, Hh / 2, 4, W / 2, Hh / 2, W / 2);
      gr.addColorStop(0, 'rgba(160,255,90,.55)'); gr.addColorStop(1, 'rgba(160,255,90,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, Hh); }, false);
    halo.depthWrite = false;
    const aura = G(root, 0, .012, 0, 'aura'); P(aura, X3.plane(1.5, 1), halo, 0, 0, 0, { r: [-PI / 2, 0, 0], ol: 0 });
    // tułów: kanciasty (kości biodrowe, zapadnięty grzbiet)
    P(body, morph('krBody', sph(1, 16, 12), v => { for (const k of ['x', 'y', 'z']) v[k] = Math.sign(v[k]) * ABS(v[k]) ** .72;
      if (v.y > .5) v.y -= .12 * Math.exp(-((v.x * 2.2) ** 2)); }), WH, 0, 0, 0, { s: [RX, RY, RZ] });
    for (const z of [1, -1]) P(body, sph(.07, 8, 6), WH, .34, .17, z * .14, { ol: .01 });               // guzy biodrowe
    P(body, sph(.09, 10, 8), WH, -.32, .14, 0, { s: [1, .7, 1.4], ol: .01 });                           // kłąb
    // łaty: czarne + świecące (jedna siatka)
    const zf = (x, y) => RZ * Math.min(1, (1 - ABS(x / RX) ** 2.8) ** .36) * Math.min(1, (1 - ABS(y / RY) ** 2.8) ** .36);
    for (const [x, y, rx, ry] of [[-.2, .06, .1, .08], [.12, -.02, .13, .1], [.33, .1, .07, .06], [-.02, .15, .06, .05]]) P(body, sph(1, 12, 8), BK, x, y, zf(x, y) - .004, { s: [rx, ry, .03], ol: 0 });
    for (const [x, y, rx, ry] of [[.05, .1, .08, .07], [-.3, -.06, .07, .07]]) P(body, sph(1, 12, 8), BK, x, y, -zf(x, y) + .004, { s: [rx, ry, .03], ol: 0 });
    P(body, sph(1, 12, 8), BK, .1, RY * 1.05, .04, { s: [.12, .03, .1], ol: 0 });
    merged(body, X3.glow(GL), g => { for (const [x, y, r] of [[-.04, -.1, .06], [.25, -.06, .05], [-.34, .08, .04], [.22, .15, .045], [-.1, .17, .035]]) P(g, sph(r, 10, 8), 1, x, y, zf(x, y) + .001, { s: [1.2, 1, .3] }); });
    // znak radioaktywności na boku (świecący)
    const rad = X3.tex(128, 128, (g, W) => { const c = W / 2; g.fillStyle = '#d8ff60'; g.beginPath(); g.arc(c, c, c - 4, 0, 7); g.fill();
      g.strokeStyle = '#1a1a1a'; g.lineWidth = 6; g.stroke(); g.fillStyle = '#1a1a1a';
      for (let i = 0; i < 3; i++) { const a = -PI / 2 + i * PI * 2 / 3; g.beginPath(); g.arc(c, c, c * .82, a - .5, a + .5); g.arc(c, c, c * .24, a + .5, a - .5, true); g.fill(); }
      g.beginPath(); g.arc(c, c, c * .15, 0, 7); g.fill(); }, false);
    P(body, X3.plane(.17, .17), rad, -.12, -.06, zf(-.12, -.06) + .012, { ol: 0 });
    // ogon z czarnym chwostem
    const tail = G(body, RX - .01, .12, 0, 'tail');
    L(tail, [0, 0, 0], [.06, -.1, 0], .016, .012, WH, { ol: .006 }); L(tail, [.06, -.1, 0], [.07, -.32, 0], .012, .01, WH, { ol: .006 });
    P(tail, sph(.035, 8, 6), BK, .07, -.35, 0, { s: [.8, 1.6, .8], ol: .008 });
    // dwa wymiona: zwykłe różowe i drugie świecące, z którego kapie zielone mleko
    const ud = G(body, .12, -.2, 0, 'udder');
    P(ud, sph(.08, 12, 8), PNK, .0, -.03, 0, { s: [1, .8, 1], ol: .01 });
    for (const [x, z] of [[-.035, .035], [-.035, -.035], [.035, .035], [.035, -.035]]) P(ud, cap(.012, .009, .04, 6), 0xe08898, x, -.12, z, { ol: .005 });
    P(ud, sph(.065, 12, 8), 0xc8f0a0, -.17, -.02, 0, { s: [1, .85, 1], ol: .01 });
    for (const [x, z] of [[-.02, .03], [-.02, -.03], [.02, 0]]) P(ud, cap(.011, .008, .04, 6), 0xa0d870, x - .17, -.1, z, { ol: .005 });
    P(ud, sph(.014, 6, 4), X3.glow(GL), -.19, -.16, .03, { s: [.8, 1.4, .8], ol: 0 });
    // --- głowa: łaciata wokół oka, wielkie nozdrza, krzywe rogi, trzecie oko na czole, dzwonek na rzemieniu
    const head = G(body, -.44, .1, 0, 'head'); head.scale.setScalar(1.3);
    L(head, [.1, -.02, 0], [-.03, .0, 0], .11, .1, WH, { ol: .014 });                                    // szyja
    P(head, morph('krHead', sph(1, 14, 10), v => { if (v.x < 0) { v.y *= 1 - .25 * -v.x; v.z *= 1 - .2 * -v.x; } }), WH, -.1, -.03, 0, { s: [.15, .12, .11], r: [0, 0, .35] });
    P(head, sph(.08, 12, 8), 0xe8b0a8, -.23, -.1, 0, { s: [.9, .85, 1.15] });                            // chrapy
    for (const z of [.035, -.035]) P(head, sph(.016, 6, 4), 0x5a2a2a, -.3, -.1, z, { s: [.5, 1.2, .9], ol: 0 });
    P(head, sph(.07, 10, 8), BK, -.1, .03, .075, { s: [1.1, 1, .4], ol: 0 });                           // łata wokół oka
    eye(head, -.13, .03, .07, .046, { p: .36, d: [-1, -.1, .5], s: [.8, 1, .8] });
    eye(head, -.135, .035, -.065, .038, { p: .4, d: [-1, .3, -.4], s: [.8, 1, .8] });
    P(head, sph(.036, 10, 8), 0x2a3a20, -.14, .11, 0, { s: [.7, .85, 1.1], ol: .008 });                  // trzecie oko: powieka
    P(head, sph(.03, 10, 8), X3.glow(0xaaff6e), -.158, .11, 0, { s: [.6, .8, 1], ol: 0 });
    P(head, sph(.011, 6, 4), 0x0a1a04, -.176, .11, 0, { s: [.5, 1.6, .6], ol: 0 });
    for (const z of [1, -1]) {
      L(head, [-.04, .08, z * .06], [-.0, .14, z * .13], .02, .014, HORN, { ol: .007 });                 // rogi: jeden prosty, drugi zakręcony
      L(head, [-.0, .14, z * .13], [z > 0 ? -.06 : .04, .2, z * .14], .014, .006, HORN, { ol: .006 });
      P(head, ext([[0, 0], [.05, .02], [.09, -.01], [.05, -.03]], .015, .005, 1), WH, -.02, .02, z * .1, { r: [z * .5, z * .6, -.3], ol: .007 });   // uszy
      P(head, ext([[.01, -.003], [.05, .01], [.08, -.008], [.05, -.02]], .006, .002, 1), PNK, -.02, .02, z * .108, { r: [z * .5, z * .6, -.3], ol: 0 }); }
    const jaw = G(head, -.15, -.13, 0, 'jaw');
    P(jaw, sph(1, 10, 8), 0xe0a8a0, -.04, 0, 0, { s: [.06, .025, .055] });
    P(jaw, box(.03, .01, .025), 0x5aa83a, -.1, .005, .0, { r: [0, 0, -.4], ol: .004 });                 // źdźbło trawy
    P(head, tor(.075, .012, 5, 14), 0x6a4426, .03, -.05, 0, { r: [0, PI / 2, .3], ol: .005 });          // rzemień
    const bell = G(head, .0, -.13, 0, 'bell');
    P(bell, lathe([[0, -.06], [.04, -.06], [.035, -.02], [.022, .0], [0, .005]], 10), 0xc9a24a, 0, 0, 0, { ol: .008 });
    P(bell, sph(.012, 6, 4), 0x6a5020, 0, -.065, 0, { ol: 0 });
    // nogi z kopytami (łata na jednej)
    const leg = (n, x, z) => { const l = G(root, x, .42, z, n), c = z > 0 ? WH : WHD;
      P(l, cap(.065, .055, .2, 9), c, 0, -.22, 0, { ol: .013 }); P(l, sph(.05, 8, 6), c, 0, -.22, 0, { ol: .01 });
      P(l, cap(.045, .045, .14, 8), c, 0, -.37, 0, { ol: .012 });
      P(l, cyl(.055, .048, .06, 9), HF, 0, -.39, 0, { ol: .011 }); P(l, box(.07, .055, .008), 0x0a0806, -.02, -.39, 0, { ol: 0 }); };
    leg('lFL', -.3, .14); leg('lFR', -.3, -.14); leg('lBL', .3, .14); leg('lBR', .3, -.14);
    P(root, sph(1, 10, 8), BK, -.3, .3, .2, { s: [.045, .07, .015], ol: 0 });
    return root;
  }, pose(P, st, t) {
    const ph = t * 7, w = st.walk, s = w ? S(ph) : 0, A = .38;
    P.lFL.rotation.z = -A * s; P.lBL.rotation.z = -A * S(ph + PI / 2) * (w ? 1 : 0); P.lFR.rotation.z = A * s; P.lBR.rotation.z = A * S(ph + PI / 2) * (w ? 1 : 0);
    P.body.position.y = P.body.userData.y0 + (w ? ABS(C(ph)) * .02 : .004 * S(t * 2));
    P.body.position.x = P.body.userData.x0;
    P.body.rotation.x = w ? .04 * s : 0; P.body.rotation.z = w ? .02 * S(ph * 2) : 0;
    P.head.rotation.z = w ? .1 + .08 * S(ph * 2) : .05 * S(t * .9); P.head.rotation.y = .45 + (w ? .08 * s : .1 * S(t * .6));
    P.jaw.rotation.y = .4 * S((w ? ph : t) * 2); P.jaw.rotation.z = st.talk ? .35 + .15 * S(t * 7) : .05;   // przeżuwa / ryczy MUUU
    P.tail.rotation.x = w ? .3 * S(ph) : .25 * S(t * 2.5); P.tail.rotation.z = .15 * S((w ? ph : t) * 2);
    P.udder.rotation.x = w ? .12 * S(ph * 2) : 0; P.bell.rotation.x = w ? .4 * S(ph * 2) : .1 * S(t * 3); P.bell.rotation.z = w ? .3 * S(ph) : 0;
    const g = .95 + .1 * S((w ? ph : t * 3) * 2); P.aura.scale.set(g, 1, g);
    if (st.eat) { const k = S(t * 9);   // bodzie rogami i przeżuwa
      P.head.rotation.z = .45 + .3 * k; P.head.rotation.y = .2; P.body.position.x = P.body.userData.x0 - .035 * MAX(0, k);
      P.jaw.rotation.y = .5 * S(t * 18); P.jaw.rotation.z = .1 + .1 * S(t * 18);
      P.lFL.rotation.z = -.25; P.lFR.rotation.z = -.15; P.lBL.rotation.z = .3 + .1 * k; P.lBR.rotation.z = .25;
      P.bell.rotation.x = .5 * S(t * 18); P.aura.scale.set(1.15, 1, 1.15); }
  } };

  /* ================= PAŁAC KULTURY NA KURZYCH NOGACH: socrealistyczne piętra z attykami i pinaklami, iglica z czerwoną gwiazdą,
     zegar, świecące okna, oczy-okna z groźnymi gzymsami, paszcza-portal z zębami-kolumnami i czerwonym dywanem zamiast języka,
     szczekaczki po bokach, transparent „PRZYJAŹŃ NARODÓW”; dwie wielkie kurze nogi w pierzastych portkach ================= */
  MODEL3D.palac = { fitH: 2.85, period: () => PI * 2 / 3, build() {
    const ST = 0xd9ccb0, STD = 0xb3a58a, STL = 0xe6dcc4, WD = 0x5a5040, LG = 0xe8a83a, LGD = 0xc98a2a, FE = 0x9a6a3a, CL = 0x2a1a10;
    const root = G(null, 0, 0, 0, 'root'), body = G(root, 0, 1.1, 0, 'body'), b = G(body, 0, 0, 0, 'bld'); b.rotation.y = .5;
    const lit = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // piętro: bryła, cokół, gzyms, lizeny i okna na froncie (-x) i boku (+z), pinakle na narożnikach
    const tier = (y0, D, H, W, rows, cf, cs, frontWin = true) => {
      P(b, box(D, H, W), ST, 0, y0 + H / 2, 0, { ol: .028 });
      P(b, box(D + .06, .04, W + .06), STD, 0, y0 + H, 0, { ol: .014 });
      P(b, box(D + .03, .05, W + .03), STD, 0, y0 + .025, 0, { ol: .012 });
      for (let i = 0; i <= cf; i++) P(b, box(.02, H * .9, .032), STL, -D / 2 - .01, y0 + H * .48, -W / 2 + W * i / cf, { ol: 0 });
      for (let i = 0; i <= cs; i++) P(b, box(.032, H * .9, .02), STL, -D / 2 + D * i / cs, y0 + H * .48, W / 2 + .01, { ol: 0 });
      const win = (x, y, z, w, h, side) => { if (rnd() < .32) lit.push([x, y, z, w, h, side]);
        else P(b, box(side ? w : .012, h, side ? .012 : w), WD, x, y, z, { ol: 0 }); };
      for (let r = 0; r < rows; r++) { const y = y0 + H * (r + .55) / rows, h = H / rows * .5;
        if (frontWin) for (let c = 0; c < cf; c++) win(-D / 2 - .008, y, -W / 2 + W * (c + .5) / cf, W / cf * .42, h, 0);
        for (let c = 0; c < cs; c++) win(-D / 2 + D * (c + .5) / cs, y, W / 2 + .008, D / cs * .42, h, 1); }
      for (const x of [-D / 2, D / 2]) for (const z of [-W / 2, W / 2]) { P(b, box(.07, .07, .07), ST, x, y0 + H + .05, z, { ol: .01 });
        P(b, cone(.035, .2, 6), STL, x, y0 + H + .18, z, { ol: .01 }); }
      for (let i = 1; i < cf * 2; i++) P(b, box(.03, .045, .03), ST, -D / 2 + .01, y0 + H + .04, -W / 2 + W * i / (cf * 2), { ol: 0 });   // attyka
      for (let i = 1; i < cs * 2; i++) P(b, box(.03, .045, .03), ST, -D / 2 + D * i / (cs * 2), y0 + H + .04, W / 2 - .01, { ol: 0 });
    };
    tier(0, .8, .62, 1.3, 3, 9, 5, false); tier(.62, .6, .45, .95, 3, 7, 4); tier(1.07, .46, .4, .66, 3, 5, 3); tier(1.47, .34, .3, .46, 2, 3, 2);
    // bęben, iglica, gwiazda
    P(b, cyl(.16, .13, .12, 8), ST, 0, 1.83, 0, { ol: .014 });
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; P(b, box(.015, .08, .015), STD, C(a) * .15, 1.83, S(a) * .15, { ol: 0 }); }
    P(b, lathe([[0, 0], [.1, 0], [.07, .1], [.045, .35], [.02, .6], [0, .7]], 8), 0xc9b48a, 0, 1.89, 0, { ol: .014 });
    P(b, sph(.035, 8, 6), 0xe8c050, 0, 2.6, 0, { ol: .008 });
    const star = G(b, 0, 2.7, 0, 'star'), sp = []; for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, r = i % 2 ? .045 : .11; sp.push([C(a) * r, S(a) * r, 1]); }
    P(star, ext(sp, .035, .008), X3.glow(0xff2a20), 0, 0, 0, { ol: 0 }); P(star, ext(sp, .03, .004), 0x8a1010, 0, 0, 0, { s: [1.15, 1.15, 1], ol: .012 });
    // zegar na trzecim piętrze
    P(b, cyl(.09, .09, .02, 16, 'x'), 0xf4efe0, -.24, 1.27, 0, { ol: .012 }); P(b, tor(.09, .012, 5, 16), 0xc9a24a, -.245, 1.27, 0, { r: [0, PI / 2, 0], ol: 0 });
    P(b, box(.01, .065, .012), CL, -.252, 1.295, 0, { ol: 0 }); P(b, box(.01, .012, .05), CL, -.252, 1.27, .02, { ol: 0 });
    // transparent na drugim piętrze
    P(b, box(.02, .1, .8), 0xc42a20, -.31, .72, 0, { ol: .01 });
    P(b, X3.plane(.78, .085), X3.label('PRZYJAŹŃ NARODÓW', 3.1, .34, '#c42a20', '#fff6dc'), -.322, .72, 0, { r: [0, -PI / 2, 0], ol: 0 });
    // oczy-okna z gzymsami-brwiami (mrugają)
    const eyes = G(b, -.41, .44, 0, 'eyes');
    for (const z of [.27, -.27]) { P(eyes, box(.03, .19, .25), STD, 0, 0, z, { ol: .012 });
      P(eyes, box(.012, .15, .21), X3.glow(0xffe070), -.012, 0, z, { ol: 0 });
      P(eyes, sph(.055, 10, 8), CL, -.02, -.02, z - .03 * Math.sign(z), { s: [.3, 1, 1], ol: 0 });
      P(eyes, box(.014, .15, .012), STD, -.02, 0, z, { ol: 0 }); P(eyes, box(.014, .012, .21), STD, -.02, 0, z, { ol: 0 }); }
    for (const z of [1, -1]) P(b, box(.07, .05, .34), 0x8a7a5a, -.43, .58, z * .26, { r: [z * .35, 0, 0], ol: .012 });   // gzymsy-brwi
    // paszcza-portal: ciemne wnętrze, górne zęby-kolumny, żuchwa-schody z dolnymi zębami, czerwony dywan jako jęzor
    P(b, box(.03, .28, .56), 0x3a1410, -.4, .17, 0, { ol: .012 });
    P(b, box(.05, .05, .62), STD, -.41, .32, 0, { ol: .012 });
    for (let i = 0; i < 6; i++) P(b, cyl(.022, .026, .1, 8), 0xf4efe0, -.42, .26, -.22 + i * .088, { ol: .008 });
    const jaw = G(b, -.4, .05, 0, 'jaw');
    P(jaw, box(.08, .06, .6), STD, -.02, -.02, 0, { ol: .012 });
    for (let i = 0; i < 5; i++) P(jaw, cyl(.022, .02, .09, 8), 0xf4efe0, -.03, .05, -.18 + i * .09, { ol: .008 });
    P(jaw, box(.2, .012, .2), 0xc42a20, -.1, -.08, 0, { r: [0, 0, 1.05], ol: .008 });   // dywan-jęzor
    for (const z of [.1, -.1]) P(jaw, box(.2, .014, .022), 0xe8c050, -.1, -.078, z, { r: [0, 0, 1.05], ol: 0 });
    P(jaw, cyl(.035, .035, .2, 10, 'z'), 0xb02020, -.16, -.18, 0, { ol: .008 });
    // szczekaczki po bokach i delegacyjne flagi
    for (const z of [1, -1]) { P(b, box(.06, .06, .06), 0x6a6e74, -.15, .52, z * .66, { ol: .008 });
      P(b, cyl(.03, .1, .22, 10, 'z'), 0x8a8e94, -.18, .56, z * .78, { r: [0, z * -.4, 0], ol: .012 });
      P(b, cyl(.085, .085, .01, 10, 'z'), 0x2a2e34, -.22, .56, z * .885, { r: [0, z * -.4, 0], ol: 0 }); }
    L(b, [.2, 1.07, .4], [.2, 1.32, .4], .008, .008, 0x5a3a1e, { ol: .006 }); P(b, box(.14, .09, .01), 0xd42a1e, .27, 1.27, .4, { ol: .008 });
    // świecące okna w jednej siatce
    merged(b, X3.glow(0xffd860), g => lit.forEach(([x, y, z, w, h, side]) => P(g, box(side ? w : .012, h, side ? .012 : w), 1, x, y, z)));
    // kurze nogi: pierzaste portki, łuskowate skoki, palce ze szponami
    const leg = (side, z) => { const c = z > 0 ? LG : LGD, l = G(root, .05, 1.06, z, 'leg' + side);
      for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; P(l, cone(.07, .22, 5), i % 2 ? FE : 0xb8803a, C(a) * .1, -.08, S(a) * .1, { r: [S(a) * -.5, 0, C(a) * .5 + PI], ol: .01 }); }
      P(l, sph(.15, 10, 8), FE, 0, -.02, 0, { s: [1, 1.1, 1], ol: .014 });
      L(l, [0, -.05, 0], [.2, -.45, 0], .1, .075, c, { ol: .016 });
      const sh = G(l, .2, -.45, 0, 'shin' + side);
      P(sh, sph(.085, 10, 8), c, 0, 0, 0, { ol: .014 });
      L(sh, [0, 0, 0], [-.08, -.47, 0], .065, .05, c, { ol: .014 });
      for (let i = 1; i < 7; i++) P(sh, tor(.06 - i * .002, .009, 4, 12), LGD, -.08 * i / 7, -.47 * i / 7, 0, { r: [PI / 2, 0, .17], ol: 0 });
      const ft = G(sh, -.08, -.47, 0, 'foot' + side);
      P(ft, sph(.06, 8, 6), c, 0, 0, 0, { ol: .012 });
      for (const [dx, dz] of [[-.3, 0], [-.24, .12], [-.24, -.12], [.13, 0]]) { const m = [dx * .5, -.04, dz * .5], e = [dx, -.07, dz];
        L(ft, [0, 0, 0], m, .04, .033, c, { ol: .01 }); L(ft, m, e, .033, .025, c, { ol: .01 });
        P(ft, cone(.022, .07, 6), 0x2a1e14, e[0] + Math.sign(dx) * .03, e[1] - .005, e[2] + dz * .15, { r: [0, Math.atan2(dz, -dx) * 0, dx < 0 ? PI / 2 + .3 : -PI / 2 - .3], ol: .006 }); } };
    leg('L', .3); leg('R', -.3);
    return root;
  }, pose(P, st, t) {
    const ph = t * 3, w = st.walk, s = w ? S(ph) : 0, c = w ? C(ph) : 0;
    P.legL.rotation.z = .4 * s; P.legR.rotation.z = -.4 * s;
    P.shinL.rotation.z = w ? .7 * MAX(0, -c) : 0; P.shinR.rotation.z = w ? .7 * MAX(0, c) : 0;
    P.footL.rotation.z = -(P.legL.rotation.z + P.shinL.rotation.z) + (w ? .3 * MAX(0, -c) : 0);
    P.footR.rotation.z = -(P.legR.rotation.z + P.shinR.rotation.z) + (w ? .3 * MAX(0, c) : 0);
    P.body.position.y = P.body.userData.y0 - (w ? .06 * ABS(s) : 0) + (w ? 0 : .01 * S(t * 1.5));
    P.body.rotation.x = w ? .035 * s : 0; P.body.rotation.z = w ? .025 * S(ph * 2) : 0;
    P.star.rotation.y = w ? ph : t * 1.5;
    P.eyes.scale.y = !w && !st.eat && (t % 4) > 3.85 ? .15 : 1;
    P.jaw.position.y = P.jaw.userData.y0 - (st.talk ? .05 * (1 + S(t * 14)) : w ? .02 + .015 * S(ph * 2) : .02);
    if (st.eat) { const k = S(t * 9), up = MAX(0, k);   // depcze: podnosi lewą nogę i wali w sprzęt, paszcza kłapie
      P.legL.rotation.z = -.35 * up - .1; P.shinL.rotation.z = .9 * up; P.footL.rotation.z = -(P.legL.rotation.z + P.shinL.rotation.z) + .2 * up;
      P.legR.rotation.z = .15; P.shinR.rotation.z = .1; P.footR.rotation.z = -.25;
      P.body.position.y = P.body.userData.y0 - .05 * MAX(0, -k); P.body.rotation.x = .05 * k; P.body.rotation.z = .05 + .03 * k;
      P.jaw.position.y = P.jaw.userData.y0 - .04 - .04 * S(t * 18); }
  } };
})();
