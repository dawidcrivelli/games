'use strict';
// Mikro-Doktor: modele — bakterie-budowlańcy (kask, kamizelka, narzędzie), rusztowanie (piętra po 2 kostki), taczka, wywrotka,
// żelek (cukrowa dostawa), pachołki, kostka-urobek,
// narzędzia gracza w skali „olbrzyma”: dłoń w rękawiczce (palec wskazujący), szczoteczka, młotek, wiertarka budowlana, strzykawka z żywicą, lampa UV.
// CREW.bact(rodzaj) → { g, body, armL, armR, legL, legR, eyes, brows, tool, kind } · CREW.anim(b, t, stan) · CREW.scaffold() · CREW.level(k) …
// wymaga: T, mesh/box/cylY/rbox/hose (lib/3d/shapes.js), rr
const CREW = (() => {
  const ph = (c, o) => new T.MeshPhongMaterial(Object.assign({ color: c, shininess: 45, specular: 0x333333 }, o));
  const M = { hat: ph(0xffcf2a, { shininess: 90 }), vest: ph(0xff7a1a), stripe: ph(0xf0f4f4, { shininess: 120, specular: 0xffffff }), white: ph(0xffffff, { shininess: 80 }),
    pupil: ph(0x1a1410), mouth: ph(0x5a1820), boot: ph(0x3a3230), steel: ph(0x9aa6ad, { shininess: 100, specular: 0x999999 }), wood: ph(0xc98a4a), woodD: ph(0x8a5a2e),
    pole: ph(0x2f7fd0, { shininess: 80 }), poleY: ph(0xffcf2a), red: ph(0xe0402a), black: ph(0x26292b), tire: ph(0x1f1f1f, { shininess: 10 }), green: ph(0x3aa86a),
    glass: ph(0xbfe8ff, { transparent: true, opacity: .55 }), cone: ph(0xff6a1a), gummy: ph(0xff3a5a, { transparent: true, opacity: .82, shininess: 120, specular: 0xffffff }),
    teal: ph(0x2bb8a6, { shininess: 90 }), tealD: ph(0x13786f), bristle: ph(0xf4fbff), bristleB: ph(0x4fc3e0), yellow: ph(0xffc21a), dark: ph(0x2c3236),
    syr: ph(0xeaf6fb, { transparent: true, opacity: .55, shininess: 140, specular: 0xffffff }), goo: ph(0x6fd2ff, { shininess: 140, specular: 0xffffff }),
    uv: new T.MeshBasicMaterial({ color: 0x7a5cff }), uvGlass: ph(0xb9a8ff, { transparent: true, opacity: .75, shininess: 140, specular: 0xffffff, emissive: 0x3a2a90 }), uvCone: new T.MeshBasicMaterial({ color: 0x8f7aff, transparent: true, opacity: .28, depthWrite: false, blending: T.AdditiveBlending }),
    sugar: ph(0xffffff, { shininess: 70 }) };
  const BS = 1.45, BODY = { digger: 0x86d65a, builder: 0xb48af0, barrow: 0xffa24a, jack: 0x4fb4f0, driver: 0xff6fb0, climber: 0xff6a6a };
  const G = { sph: new T.SphereGeometry(1, 18, 14), half: new T.SphereGeometry(1, 18, 10, 0, TAU, 0, PI/2), cyl: new T.CylinderGeometry(1, 1, 1, 12), box: new T.BoxGeometry(1, 1, 1) };
  const sph = (m, r, x, y, z, p, sx, sy, sz) => { const o = mesh(G.sph, m, x, y, z, p); o.scale.set(r*(sx || 1), r*(sy || 1), r*(sz || 1)); return o; };
  const cyl = (m, r, h, x, y, z, p) => { const o = mesh(G.cyl, m, x, y, z, p); o.scale.set(r, h, r); return o; };
  const bx = (m, w, h, d, x, y, z, p) => { const o = mesh(G.box, m, x, y, z, p); o.scale.set(w, h, d); return o; };
  const shadowAll = (g, on) => g.traverse(o => { if (o.isMesh) o.castShadow = on; });
  // ---------- bakteria ----------
  function bact(kind) {
    const g = new T.Group(), body = new T.Group(); g.add(body);
    const skin = ph(BODY[kind] || 0x86d65a, { shininess: 70, specular: 0x557755 });
    sph(skin, .62, 0, 1.02, 0, body, 1, .92, .95);
    for (let i = 0; i < 7; i++) { const a = i/7*TAU + .3; sph(skin, .11, Math.cos(a)*.56, .9 + (i % 2)*.32, Math.sin(a)*.5 - .05, body); }       // wypustki (rzęski)
    const vest = cyl(M.vest, .6, .34, 0, .74, 0, body); vest.scale.set(.6, .34, .58);
    cyl(M.stripe, .615, .07, 0, .76, 0, body).scale.set(.615, .07, .595);
    const hat = sph(M.hat, .5, 0, 1.46, 0, body, 1, .62, 1); hat.geometry = G.half; hat.scale.set(.5, .38, .5);
    cyl(M.hat, .62, .06, 0, 1.47, .06, body).scale.set(.62, .06, .58); bx(M.hat, .08, .14, .62, 0, 1.6, 0, body);
    const eyes = new T.Group(); eyes.position.set(0, 1.12, .46); body.add(eyes);
    for (const s of [-1, 1]) { sph(M.white, .17, .19*s, 0, 0, eyes, 1, 1.15, .7); sph(M.pupil, .085, .2*s, -.01, .11, eyes); }
    const brows = new T.Group(); brows.position.set(0, 1.33, .52); body.add(brows);
    for (const s of [-1, 1]) { const b = bx(M.pupil, .2, .05, .05, .19*s, 0, 0, brows); b.rotation.z = -.35*s; }
    const mouth = sph(M.mouth, .2, 0, .9, .52, body, 1, .5, .4); bx(M.white, .2, .05, .05, 0, .96, .6, body);
    const leg = s => { const l = new T.Group(); l.position.set(.24*s, .42, 0); g.add(l); cyl(M.boot, .09, .3, 0, -.15, 0, l); sph(M.boot, .14, 0, -.34, .06, l, 1, .7, 1.3); return l; };
    const arm = s => { const a = new T.Group(); a.position.set(.58*s, 1.0, 0); body.add(a); const u = cyl(skin, .07, .5, 0, -.25, 0, a); sph(skin, .11, 0, -.5, 0, a); return a; };
    const B = { g, body, eyes, brows, mouth, kind, legL: leg(-1), legR: leg(1), armL: arm(-1), armR: arm(1), tool: null };
    if (kind === 'digger') { const p = new T.Group(); p.position.set(0, -.5, 0); B.armR.add(p); cyl(M.wood, .05, 1.25, 0, 0, .55, p).rotation.x = PI/2;
      const hd = bx(M.steel, .13, 1.05, .15, 0, 0, 1.15, p); hd.rotation.x = .15; sph(M.steel, .08, 0, .52, 1.2, p); B.tool = p; }
    if (kind === 'builder') { const p = new T.Group(); p.position.set(0, -.5, 0); B.armR.add(p); cyl(M.wood, .05, .7, 0, 0, .2, p).rotation.x = PI/2; bx(M.steel, .32, .16, .16, 0, 0, .55, p); B.tool = p;
      const pl = bx(M.wood, .9, .07, .25, 0, 1.25, -.5, body); pl.rotation.z = .2; }
    if (kind === 'jack') { const p = new T.Group(); p.position.set(0, .55, .62); body.add(p); cyl(M.red, .17, .7, 0, 0, 0, p); bx(M.black, .7, .08, .08, 0, .38, 0, p); cyl(M.steel, .05, .5, 0, -.58, 0, p); B.tool = p;
      B.armL.rotation.x = B.armR.rotation.x = -.9; }
    if (kind === 'climber') { const coil = new T.Mesh(new T.TorusGeometry(.38, .09, 8, 18), M.wood); coil.position.set(0, 1.0, -.55); body.add(coil);
      const hk = hook(); hk.scale.setScalar(.6); hk.position.set(0, -.55, .1); B.armR.add(hk); B.hook = hk; }
    if (kind === 'barrow') { const p = new T.Group(); p.position.set(0, 0, .95); g.add(p);
      const tray = new T.Mesh(new T.CylinderGeometry(.62, .42, .4, 4, 1, true), M.red); tray.material.side = T.DoubleSide; tray.rotation.y = PI/4; tray.scale.set(1, 1, 1.3); tray.position.set(0, .6, .25); p.add(tray);
      bx(M.red, .58, .04, .7, 0, .42, .25, p); const w = cyl(M.tire, .22, .12, 0, .22, .85, p); w.rotation.z = PI/2; B.wheel = w;
      for (const s of [-1, 1]) { const h = cyl(M.steel, .03, 1.3, .32*s, .62, -.2, p); h.rotation.x = 1.25; } B.tray = p; B.load = new T.Group(); B.load.position.set(0, .7, .25); p.add(B.load);
      B.armL.rotation.x = B.armR.rotation.x = -.6; }
    g.scale.setScalar(BS); shadowAll(g, true); return B;
  }
  function hook() { const g = new T.Group(); cyl(M.steel, .06, .7, 0, .35, 0, g); for (let i = 0; i < 3; i++) { const p = new T.Group(); p.rotation.y = i*TAU/3; g.add(p); const a = cyl(M.steel, .05, .45, .18, .1, 0, p); a.rotation.z = -.9; } g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; }
  const SWING = 2;   // zamachy na sekundę; uderzenie (koniec zamachu) w fazie HIT — gra zdejmuje kostkę w tym samym momencie
  function anim(B, t, st, dt) {
    const w = st === 'walk' || st === 'carry' || st === 'swim', s = Math.sin(t*12);
    B.body.position.y = w ? Math.abs(s)*.1 : 0; B.body.rotation.z = w ? s*.06 : 0;
    B.legL.rotation.x = w ? s*.6 : 0; B.legR.rotation.x = w ? -s*.6 : 0;
    if (B.kind === 'digger' || B.kind === 'builder' || B.kind === 'climber' && st === 'work') {
      if (st === 'work') { const k = (t*SWING) % 1, sw = k < .7 ? -2.4 + k/.7*1.4 : -1 - (k - .7)/.3*1.6 + .2; B.armR.rotation.x = k < .7 ? -2.6*k/.7 : -2.6 + (k - .7)/.3*2.9; B.body.rotation.x = k < .7 ? -.08 : .18; }
      else { B.armR.rotation.x = w ? -s*.4 : -.2; B.body.rotation.x = 0; }
      B.armL.rotation.x = st === 'carry' ? -2.9 : w ? s*.4 : 0;
    }
    if (B.kind === 'jack') { if (st === 'work') { B.body.position.y = Math.abs(Math.sin(t*55))*.06; B.tool.position.y = .55 + Math.sin(t*55)*.04; } }
    if (st === 'climb') { const c = Math.sin(t*9); B.armL.rotation.x = -2.6 + c*.4; B.armR.rotation.x = -2.6 - c*.4; B.legL.rotation.x = -.6 + c*.5; B.legR.rotation.x = -.6 - c*.5; B.body.rotation.x = .15; }
    else if (st === 'throw') { B.armR.rotation.x = -2.8 + Math.sin(t*14)*.6; }
    else if (B.kind === 'climber' && st !== 'work') { B.armR.rotation.x = w ? -Math.sin(t*12)*.4 : -.2; B.armL.rotation.x = w ? Math.sin(t*12)*.4 : 0; }
    if (B.wheel) B.wheel.rotation.x += w ? dt*8 : 0;
    B.eyes.children[1].position.x = .2 + Math.sin(t*.7)*.03; B.eyes.children[3].position.x = -.2 + Math.sin(t*.7)*.03;
  }
  function mood(B, m) { const r = m === 'angry' ? .45 : m === 'scared' ? -.35 : 0; B.brows.children[0].rotation.z = -r - .1; B.brows.children[1].rotation.z = r + .1; B.brows.position.y = 1.33 + (m === 'scared' ? .06 : 0);
    B.mouth.scale.set(.2, m === 'scared' ? .2 : .1, .08); }
  // ---------- rusztowanie: piętro k (wysokość 2) ----------
  function level(k) {
    const g = new T.Group(), s = .78, y0 = k*2;
    for (const [x, z] of [[-s, -s], [s, -s], [-s, s], [s, s]]) cyl(k % 2 ? M.poleY : M.pole, .07, 2, x, y0 + 1, z, g);
    for (let i = 0; i < 4; i++) { const pl = bx(M.wood, 1.9, .12, .3, 0, y0 + 2, -.72 + i*.48, g); pl.receiveShadow = true; }   // pomost z desek ze szparami — widać, co pod spodem
    for (const x of [-.9, .9]) bx(M.woodD, .1, .16, 1.9, x, y0 + 2, 0, g);
    const br2 = cyl(M.steel, .04, 2.6, -s, y0 + 1, 0, g); br2.rotation.x = .9;
    bx(M.steel, 1.6, .05, .05, 0, y0 + 2.7, -s, g); for (const x of [-s, s]) cyl(M.steel, .04, .7, x, y0 + 2.35, -s, g);
    for (let r = 0; r < 4; r++) bx(M.wood, .5, .05, .05, s + .12, y0 + .3 + r*.5, -.3, g);       // szczeble drabinki
    for (const z of [-.55, -.05]) cyl(M.wood, .04, 2, s + .12, y0 + 1, z - .0, g);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g;
  }
  function flag() { const g = new T.Group(); cyl(M.steel, .04, 1.4, 0, .7, 0, g); const f = bx(M.red, .02, .4, .6, 0, 1.2, .3, g); f.material = new T.MeshPhongMaterial({ color: 0xffcf2a, side: T.DoubleSide });
    const tx = new T.Mesh(new T.CircleGeometry(.14, 10), M.mouth); tx.position.set(.02, 1.2, .3); tx.rotation.y = PI/2; g.add(tx); return g; }
  // ---------- kostka-urobek ----------
  const chunkGeo = rboxGeo(.48, .48, .48, .08);   // kawałek = jedna kostka zęba (CS .5)
  function chunk(color) { const m = new T.Mesh(chunkGeo, new T.MeshPhongMaterial({ color, map: sugarTex, shininess: 70, specular: 0x777777 })); m.castShadow = true; return m; }
  // ---------- wywrotka ----------
  function truck() {
    const g = new T.Group(), body = new T.Group(); g.add(body);
    rbox(4.6, .5, 2.2, M.dark, 0, .8, 0, body, .1);
    const cab = rbox(1.5, 1.6, 2.1, M.yellow, 1.7, 1.8, 0, body, .25); rbox(.08, .8, 1.7, M.glass, 2.47, 2.05, 0, body, .03);
    const bed = new T.Group(); bed.position.set(-2.3, 1.1, 0); body.add(bed);      // zawias z tyłu: wywrotka podnosi skrzynię obrotem bed.rotation.z
    rbox(3, .2, 2.2, M.yellow, 1.5, 0, 0, bed, .05); rbox(3, 1, .15, M.yellow, 1.5, .55, 1.05, bed, .05); rbox(3, 1, .15, M.yellow, 1.5, .55, -1.05, bed, .05); rbox(.15, 1, 2.2, M.yellow, 3, .55, 0, bed, .05); rbox(.12, .9, 2.1, M.yellow, 0, .5, 0, bed, .05);
    for (let i = 0; i < 9; i++) bx(i % 2 ? M.yellow : M.black, .32, .12, .02, -2.2 + i*.32 + .0, 1.3, 1.12, body);   // pasy
    const wheels = []; for (const [x, z] of [[1.6, 1.05], [1.6, -1.05], [-1.3, 1.05], [-1.3, -1.05]]) { const w = mesh(new T.CylinderGeometry(.55, .55, .45, 16), M.tire, x, .55, z, body); w.rotation.x = PI/2; wheels.push(w); cyl(M.steel, .25, .47, x, .55, z, body).rotation.x = PI/2; }
    const drv = bact('driver'); drv.g.scale.setScalar(.55); drv.g.position.set(1.6, 1.15, 0); drv.g.rotation.y = PI/2; body.add(drv.g);
    const load = new T.Group(); load.position.set(1.5, .2, 0); bed.add(load);
    mesh(new T.SphereGeometry(.18, 10, 8), new T.MeshBasicMaterial({ color: 0xff9a1a }), 1.75, 2.72, 0, body);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return { g, body, bed, wheels, load, drv };
  }
  // ---------- żelek ----------
  function gummy() { const g = new T.Group(); sph(M.gummy, 1.6, 0, 1.6, 0, g, 1, 1.05, .8); sph(M.gummy, 1.2, 0, 3.6, 0, g, 1, .9, .85);
    for (const s of [-1, 1]) { sph(M.gummy, .45, .8*s, 4.5, 0, g); sph(M.gummy, .55, 1.4*s, 2.2, .3, g); sph(M.gummy, .6, .8*s, .45, .4, g); }
    sph(M.gummy, .4, 0, 3.4, 1, g, 1.2, .8, .6); for (const s of [-1, 1]) sph(M.pupil, .12, .45*s, 3.85, .95, g);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; }
  function cone(p, x, z) { const g = new T.Group(); g.position.set(x, 0, z); p.add(g); mesh(new T.ConeGeometry(.32, .9, 14), M.cone, 0, .45, 0, g); bx(M.stripe, .44, .1, .44, 0, .42, 0, g).scale.set(.46, .12, .46); bx(M.cone, .7, .08, .7, 0, .04, 0, g); return g; }
  // ---------- narzędzia gracza (olbrzymie) — punkt pracy w (0,0,0), korpus wzdłuż +y, „przód” narzędzia (włosie, dysza, światło) w stronę −z;
  // gra obraca je tak, by +y szło do kamery i w prawo-dół ekranu (nie zasłaniają miejsca pracy)
  function brush() { const g = new T.Group();
    for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) cyl((i + j) % 2 ? M.bristle : M.bristleB, .16, 1.1, -.48 + j*.48, -.4 + i*.5, .55, g).rotation.x = PI/2;   // włosie (końce w z = 0)
    rbox(1.7, 4, .55, M.teal, 0, 1.1, 1.35, g, .25);                                            // główka
    const neck = rbox(.8, 3, .5, M.teal, 0, 4.4, 1.55, g, .2); neck.rotation.x = -.12;             // szyjka
    rbox(1.1, 6, .75, M.teal, 0, 8.7, 2.05, g, .3).rotation.x = -.12; rbox(1.16, 2.4, .5, M.tealD, 0, 8.3, 2.35, g, .2).rotation.x = -.12;   // rączka z gumowym uchwytem
    g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; }
  // młotek: oś obrotu (pv) nad miejscem uderzenia; arm.rotation.x = .2 → obuch uderza w (0,0,0)
  function hammer() { const g = new T.Group(), pv = new T.Group(); pv.position.set(0, 7.5, 5); g.add(pv);
    const arm = new T.Group(); pv.add(arm); const rig = new T.Group(); rig.rotation.x = Math.atan2(5, 7.5) - .2; arm.add(rig); const L = Math.hypot(7.5, 5) - .75;   // spód obucha dotyka punktu uderzenia
    cyl(M.wood, .28, L - .2, 0, -(L - .2)/2, 0, rig); cyl(M.dark, .34, 1.6, 0, -1.4, 0, rig);                      // trzonek z gumowym uchwytem
    rbox(1.5, 1.5, 3.2, M.steel, 0, -L, 0, rig, .2); rbox(1.62, 1.62, .55, M.red, 0, -L, 0, rig, .1);              // obuch na końcu trzonka
    g.userData.arm = arm; g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; }
  function drill() { const g = new T.Group(), r = new T.Group(); g.add(r);
    const bit = cyl(M.steel, .16, 2.6, 0, 1.3, 0, r); const sp = new T.Group(); r.add(sp); for (let i = 0; i < 6; i++) { const s = bx(M.steel, .5, .08, .14, 0, .3 + i*.38, 0, sp); s.rotation.y = i*1.05; }
    cyl(M.dark, .45, .9, 0, 2.9, 0, r); const body = rbox(1.4, 3, 1.5, M.yellow, 0, 4.6, 0, r, .35); rbox(1.45, 1.1, 1.55, M.dark, 0, 5.5, 0, r, .3);
    const grip = rbox(1, 2.6, 1, M.dark, 0, 5.6, 1.6, r, .3); grip.rotation.x = -.5; rbox(1.6, .8, 1.6, M.yellow, 0, 6.8, 2.2, r, .25);
    g.userData.spin = sp; g.userData.bit = bit; g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; }
  // żywica: duża strzykawka dentystyczna — wygięta metalowa końcówka, przezroczysty cylinder z niebieską masą, skrzydełka, tłok z uchwytem
  function syringe() { const g = new T.Group();
    const tip = new T.Group(); tip.rotation.x = -.5; g.add(tip); cyl(M.steel, .13, 1.6, 0, .8, 0, tip);       // wygięta igła
    cyl(M.steel, .2, .9, 0, 1.75, -.35, g); mesh(new T.CylinderGeometry(.7, .22, .8, 16), M.white, 0, 2.5, -.35, g);
    cyl(M.syr, .78, 4.6, 0, 5.1, -.35, g); const goo = cyl(M.goo, .66, 4.2, 0, 4.95, -.35, g);
    for (let i = 0; i < 5; i++) bx(M.dark, .5, .05, .05, .55, 3.5 + i*.8, .25, g);                           // podziałka
    rbox(3.2, .3, 1.1, M.white, 0, 7.55, -.35, g, .12);                                                       // skrzydełka na palce
    cyl(M.teal, .55, .5, 0, 7.4, -.35, g); cyl(M.white, .22, 2.6, 0, 8.9, -.35, g); cyl(M.teal, .95, .3, 0, 10.2, -.35, g);   // tłok
    g.userData.goo = goo; goo.userData.base = 4.2; g.traverse(o => { if (o.isMesh && o.material !== M.syr) o.castShadow = true; }); return g; }
  // lampa polimeryzacyjna: pistolet z wygiętym światłowodem; niebieskie światło świeci z końcówki na punkt pracy
  function uvLamp() { const g = new T.Group();
    const c = mesh(new T.ConeGeometry(1.7, 2.3, 24, 1, true), M.uvCone, 0, 1.15, 0, g); g.userData.cone = c;   // stożek światła (wierzchołek przy końcówce)
    sph(M.uv, .32, 0, 2.35, 0, g); const wand = new T.Group(); wand.position.set(0, 2.35, 0); wand.rotation.x = .35; g.add(wand);
    cyl(M.uvGlass, .28, 3.2, 0, 1.6, 0, wand);                                                                 // światłowód
    const body = new T.Group(); body.position.set(0, 5.4, .55); body.rotation.x = .35; g.add(body);
    rbox(1.3, 4.4, 1.5, M.white, 0, 2, 0, body, .5); rbox(1.36, 1.2, 1.56, M.teal, 0, .3, 0, body, .3);
    const grip = rbox(1, 3, 1.2, M.tealD, 0, 2.6, 1.9, body, .4); grip.rotation.x = .9;                      // rękojeść pistoletu
    rbox(.5, .7, .3, M.uv, 0, 3, -.8, body, .1);                                                              // przycisk
    g.traverse(o => { if (o.isMesh && o !== c) o.castShadow = true; }); return g; }
  // dłoń w niebieskiej rękawiczce dentysty (bez obracania przez grę): czubek palca wskazującego w (0,0,0), lekko zgięty, reszta palców zwinięta, mankiet
  function finger() { const g = new T.Group(), glove = ph(0x8fd0ff, { shininess: 80, specular: 0x6688aa }), cuff = ph(0xb8e4ff, { shininess: 60 });
    const h = new T.Group(); h.rotation.set(.3, .2, -.22); g.add(h);
    // rurka: walec z kulami na końcach (gładki „kapsułowy” kształt), od a do b
    const tube = (p, ax, ay, az, bx2, by, bz, ra, rb) => { const A = new T.Vector3(ax, ay, az), B = new T.Vector3(bx2, by, bz), d = B.clone().sub(A), L = d.length();
      const c = new T.Mesh(new T.CylinderGeometry(rb, ra, L, 16), glove); c.position.copy(A).addScaledVector(d, .5); c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); p.add(c);
      sph(glove, ra, ax, ay, az, p); sph(glove, rb, bx2, by, bz, p); return c; };
    tube(h, 0, .4, 0, 0, 1.6, .05, .4, .46); tube(h, 0, 1.6, .05, .05, 2.9, -.05, .46, .52); tube(h, .05, 2.9, -.05, .15, 4.1, -.2, .52, .58);   // palec wskazujący, lekko zgięty
    sph(glove, 1.5, 1.05, 4.75, -.3, h, 1.05, .95, .62);                                                  // śródręcze
    tube(h, .75, 3.85, .45, 2.55, 3.6, .3, .5, .46);                                                       // zwinięte palce (wałek pięści)
    tube(h, .8, 3.25, .15, 2.45, 3.1, 0, .44, .4);
    tube(h, -.45, 4.9, .3, -.15, 3.6, .55, .5, .42);                                                       // kciuk przy palcu
    const c = new T.Group(); c.position.set(1.05, 6.1, -.35); h.add(c);                                   // mankiet z rolowanym brzegiem
    cyl(cuff, 1, .9, 0, .45, 0, c).scale.set(1.45, .9, .95); const rim = mesh(new T.TorusGeometry(1.45, .2, 8, 24), cuff, 0, .9, 0, c); rim.rotation.x = PI/2; rim.scale.set(1, .66, 1);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; }
  return { BS, SWING, HIT: .93, hook, bact, anim, mood, level, flag, chunk, truck, gummy, cone, brush, hammer, drill, syringe, uvLamp, finger, M };
})();
