'use strict';
// Kuweta Augiasza — rekwizyty: kuweta (z kopiec żwirku jako siatka wysokości), kupki (rysunkowe, z oczkami), grudki, kałuże,
// łopatka, kubek, kosz z pedałem, worek żwirku, miski, drapak, doniczka, kapcie, dywanik, laser, saszetka, wąż strażacki.
// Każda funkcja zwraca THREE.Group (stopy na y = 0). wymaga: lib/3d/shapes.js (tex, lam, pho, mesh, box, rbox, cylY, ell, cone), three.js
const P3 = (() => {
  const S = o => { o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };
  const M = {
    poo: pho(0x7a4520, { roughness: .32, metalness: 0 }), pooL: pho(0x9a5a2c, { roughness: .35, metalness: 0 }), pooD: pho(0x5a3015, { roughness: .4, metalness: 0 }),
    eyeW: lam(0xffffff), eyeK: new T.MeshBasicMaterial({ color: 0x111111 }),
    clump: lam(0xc8b88e), clumpD: lam(0xb09a62), pee: new T.MeshStandardMaterial({ color: 0xf6d23a, emissive: 0x6a4a00, roughness: .08, metalness: .05, transparent: true, opacity: .9 }),
    wet: new T.MeshBasicMaterial({ color: 0xc8a43a, transparent: true, opacity: .5, depthWrite: false }),
    scoop: pho(0xff8a1f, { roughness: .35, metalness: 0 }), scoopD: pho(0xd96a10, { roughness: .4, metalness: 0 }),
    cup: pho(0x46b4ff, { roughness: .3, metalness: 0, transparent: true, opacity: .9 }), litter: lam(0xe7e0cf),
    binB: pho(0x8fc54a, { roughness: .4, metalness: .1 }), binL: pho(0x7ab33a, { roughness: .4, metalness: .1 }), steel: pho(0xc9d0d6, { metalness: .8, roughness: .3 }),
    sack: lam(0xffffff), bowlR: pho(0xe8443a, { roughness: .3, metalness: 0 }), bowlB: pho(0x3a8ee8, { roughness: .3, metalness: 0 }), food: lam(0x8a5530), water: pho(0x9ad8ff, { roughness: .05, metalness: .1, transparent: true, opacity: .8 }),
    sisal: lam(0xd9b27a), plush: lam(0xb7a6e0), plushD: lam(0x9584c8), pot: lam(0xd06a3a), potD: lam(0xa84f28), soil: lam(0x4a3220), leaf: lam(0x3e9e46), leafL: lam(0x5ec25e), petal: lam(0xff7ab0), yel: lam(0xffd23f),
    slip: lam(0x5a8de0), slipIn: lam(0xf3e6d0), pom: lam(0xffffff), red: new T.MeshBasicMaterial({ color: 0xff2020 }), laser: pho(0x333a44, { metalness: .6, roughness: .3 }),
    pouch: pho(0x9b4fd8, { roughness: .35, metalness: .3 }), hose: lam(0x2fa84a), brass: pho(0xd8a430, { metalness: .8, roughness: .3 }), fly: new T.MeshBasicMaterial({ color: 0x1a1a1a }),
    wing: new T.MeshBasicMaterial({ color: 0xdde8ff, transparent: true, opacity: .6, side: T.DoubleSide, depthWrite: false }),
  };
  // tekstura żwirku: drobne granulki
  const litterTex = tex(128, 128, (g, w, h) => { g.fillStyle = '#e9e2d0'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2400; i++) { g.fillStyle = ['#d8cfb8', '#f6f1e4', '#cbbf9f', '#e2d9c2', '#bfb291'][i % 5]; const r = 1 + Math.random()*1.8; g.beginPath(); g.arc(Math.random()*w, Math.random()*h, r, 0, 7); g.fill(); } }, 1, 1);
  const clumpTex = tex(64, 64, (g, w, h) => { g.fillStyle = '#c9b585'; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = ['#b49d68', '#dccb9c', '#a68e58', '#e6d6a8'][i % 4]; g.fillRect(Math.random()*w, Math.random()*h, 2, 2); } }, 1, 1);
  M.clump = lam(0xffffff, { map: clumpTex });

  // ---------- kuweta: plastikowa wanienka z rantem; wnętrze W×D, ściany wysokości H; kolor wg poziomu; deep = stajnia (drewno)
  function litterBox(W, D, col, wood) {
    const g = new T.Group(), H = .46, th = .07, mat = wood ? lam(0xb07a3e) : pho(col, { roughness: .38, metalness: 0 }), rim = wood ? lam(0x8a5a28) : pho(new T.Color(col).multiplyScalar(.82).getHex(), { roughness: .35, metalness: 0 });
    const inner = wood ? lam(0x9a6a34) : pho(new T.Color(col).lerp(new T.Color(0xffffff), .35).getHex(), { roughness: .5, metalness: 0 });
    rbox(W + 2*th, .06, D + 2*th, inner, 0, .03, 0, g, .03);
    for (const s of [-1, 1]) { rbox(W + 2*th, H, th, mat, 0, H/2, s*(D/2 + th/2), g, .03); rbox(th, H, D, mat, s*(W/2 + th/2), H/2, 0, g, .03); }
    for (const s of [-1, 1]) { rbox(W + 2*th + .1, .07, th + .08, rim, 0, H, s*(D/2 + th/2), g, .03); rbox(th + .08, .07, D + 2*th, rim, s*(W/2 + th/2), H, 0, g, .03); }
    if (wood) { for (let x = -W/2; x < W/2; x += .5) for (const s of [-1, 1]) box(.03, H*.9, .02, rim, x, H/2, s*(D/2 + th + .005), g);
      const sign = signMat('STAJNIA AUGIASZA', '#7a4a1c', '#ffe9a8'); const sg = new T.Mesh(new T.PlaneGeometry(2.4, .6), sign); sg.position.set(0, H + .5, -D/2 - th - .02); g.add(sg);
      for (const x of [-1.1, 1.1]) box(.08, .55, .08, rim, x, H + .25, -D/2 - th - .05, g); }
    return S(g);
  }
  // siatka żwirku: PlaneGeometry nx×nz, wysokości ustawia gra (litterSet)
  function litterMesh(W, D, nx, nz) {
    const geo = new T.PlaneGeometry(W, D, nx - 1, nz - 1); geo.rotateX(-Math.PI/2);
    const n = geo.attributes.position.count, col = new Float32Array(n*3); for (let i = 0; i < n*3; i++) col[i] = 1; geo.setAttribute('color', new T.BufferAttribute(col, 3));
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i)*W*1.3, uv.getY(i)*D*1.3);
    const m = new T.Mesh(geo, lam(0xffffff, { map: litterTex, vertexColors: true })); m.receiveShadow = true; return m;
  }
  // ---------- kupka „lody włoskie” z oczkami (rysunkowa); kind: 'swirl' | 'logs' (kociak) | 'mega' (Bonifacy)
  let swirlGeo = null;
  function poop(kind, face) {
    const g = new T.Group();
    if (kind === 'logs') {
      for (let i = 0; i < 3; i++) { const c = new T.Mesh(new T.CylinderGeometry(.042, .045, .14, 10), i % 2 ? M.pooL : M.poo);
        c.rotation.z = Math.PI/2; c.rotation.y = i*1.1 + .3; c.position.set(Math.cos(i*2.1)*.06, .045 + (i === 2 ? .05 : 0), Math.sin(i*2.1)*.06); g.add(c);
        for (const s of [-1, 1]) { const e = ell(.026, .026, .026, M.poo, 0, 0, 0, c); e.position.y = s*.08; } }
      return S(g);
    }
    if (!swirlGeo) {                    // profil spirali „lodów” z trzech zwojów
      const pts = [], N = 40; for (let i = 0; i <= N; i++) { const t = i/N, y = t*.36, r = (.17 - t*.15)*(1 + .14*Math.sin(t*Math.PI*6 - Math.PI/2)); pts.push(new T.Vector2(Math.max(.004, r), y)); }
      swirlGeo = new T.LatheGeometry(pts, 20); }
    const k = kind === 'mega' ? 1.9 : 1, body = new T.Mesh(swirlGeo, M.poo); body.scale.setScalar(k); g.add(body);
    const tip = new T.Mesh(new T.ConeGeometry(.03*k, .1*k, 10), M.poo); tip.position.set(.02*k, .38*k, 0); tip.rotation.z = -.6; g.add(tip);
    ell(.05*k, .03*k, .05*k, M.pooL, -.07*k, .19*k, .07*k, g);      // połysk
    if (face) { for (const s of [-1, 1]) { ell(.04*k, .048*k, .02*k, M.eyeW, s*.05*k, .2*k, .125*k, g); ell(.019*k, .025*k, .01*k, M.eyeK, s*.05*k + .006, .195*k, .142*k, g); }
      const m = new T.Mesh(new T.TorusGeometry(.035*k, .008*k, 6, 12, Math.PI), M.eyeK); m.rotation.z = Math.PI; m.position.set(0, .13*k, .14*k); g.add(m); }
    return S(g);
  }
  // grudka żwirku z siusiu (nieregularna, lekko żółta); big — z kałuży na dnie
  function clump(big) {
    const g = new T.Group(), geo = new T.IcosahedronGeometry(.11, 1), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const s = .8 + Math.abs(Math.sin(p.getX(i)*41 + p.getZ(i)*29))*.35; p.setXYZ(i, p.getX(i)*s*1.25, p.getY(i)*s*.6, p.getZ(i)*s); }
    geo.computeVertexNormals(); const m = new T.Mesh(geo, M.clump); m.position.y = .03; m.scale.setScalar(big ? 1.6 : 1); g.add(m);
    ell(.05, .015, .05, lam(0xe0c050), .02, .085*(big ? 1.6 : 1), 0, g); return S(g);
  }
  function wetSpot(r) { const m = new T.Mesh(new T.CircleGeometry(r || .16, 18), M.wet); m.rotation.x = -Math.PI/2; m.renderOrder = 3; return m; }
  function puddle(r) { const g = new T.Group(), sh = new T.Shape(); const N = 12; for (let i = 0; i <= N; i++) { const a = i/N*Math.PI*2, rr = r*(.8 + .25*Math.sin(i*2.3) + .1*Math.cos(i*5)); i ? sh.lineTo(Math.cos(a)*rr, Math.sin(a)*rr) : sh.moveTo(Math.cos(a)*rr, Math.sin(a)*rr); }
    const m = new T.Mesh(new T.ShapeGeometry(sh), M.pee); m.rotation.x = -Math.PI/2; m.position.y = .012; m.renderOrder = 2; g.add(m);
    const hl = new T.Mesh(new T.CircleGeometry(r*.25, 10), new T.MeshBasicMaterial({ color: 0xfff8c8, transparent: true, opacity: .7 })); hl.rotation.x = -Math.PI/2; hl.position.set(-r*.3, .014, -r*.2); g.add(hl); return g; }
  // ---------- łopatka z dziurkami (ostrze w +x od rączki), środek ostrza w (0,0,0)
  function scoop() {
    const g = new T.Group(), b = new T.Group(); g.add(b);
    for (let i = -3; i <= 3; i++) rbox(.34, .025, .03, M.scoop, 0, 0, i*.048, b, .01);      // listewki = szczeliny
    rbox(.03, .025, .33, M.scoop, .17, 0, 0, b, .01); rbox(.03, .025, .33, M.scoop, -.17, 0, 0, b, .01);
    for (const s of [-1, 1]) rbox(.36, .07, .025, M.scoopD, 0, .03, s*.17, b, .01);
    rbox(.025, .09, .36, M.scoopD, -.18, .04, 0, b, .01);
    const hd = rbox(.42, .05, .07, M.scoop, -.38, .1, 0, b, .025); hd.rotation.z = -.35;
    const hole = new T.Mesh(new T.TorusGeometry(.025, .008, 6, 12), M.scoopD); hole.position.set(-.55, .17, 0); hole.rotation.x = Math.PI/2; b.add(hole);
    g.userData.load = new T.Group(); g.userData.load.position.y = .03; b.add(g.userData.load);
    return S(g);
  }
  // kubek z żwirkiem (pochyla go gra), środek dna w (0,0,0)
  function cup() {
    const g = new T.Group(), pts = [[.0, 0], [.13, 0], [.15, .02], [.16, .26], [.17, .28], [.155, .28], [.145, .03], [.0, .03]].map(p => new T.Vector2(p[0], p[1]));
    const c = new T.Mesh(new T.LatheGeometry(pts, 22), M.cup); g.add(c); const lit = cylY(.142, .02, M.litter, 0, .2, 0, g, 18);
    const hd = new T.Mesh(new T.TorusGeometry(.08, .02, 8, 14, Math.PI), M.cup); hd.position.set(-.17, .15, 0); hd.rotation.z = Math.PI/2; g.add(hd);
    return S(g);
  }
  // ---------- kosz na kupy z pedałem i klapą (klapa: userData.lid, otwiera gra); naklejka z kupką
  function bin() {
    const g = new T.Group(), pts = [[0, 0], [.34, 0], [.38, .05], [.4, .86], [.37, .9], [0, .9]].map(p => new T.Vector2(p[0], p[1]));
    g.add(new T.Mesh(new T.LatheGeometry(pts, 24), M.binB));
    const lid = new T.Group(); lid.position.set(-.4, .92, 0); g.add(lid);
    const ld = new T.Mesh(new T.SphereGeometry(.41, 24, 8, 0, Math.PI*2, 0, Math.PI/2), M.binL); ld.scale.y = .28; ld.position.x = .4; lid.add(ld);
    const ped = rbox(.18, .04, .14, M.steel, .38, .04, 0, g, .02);
    const lb = tex(128, 128, (c, w, h) => { c.fillStyle = '#fff6d8'; c.beginPath(); c.arc(64, 64, 60, 0, 7); c.fill(); c.lineWidth = 6; c.strokeStyle = '#5a3015'; c.stroke(); c.font = '70px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#7a4520';
      c.beginPath(); c.ellipse(64, 92, 38, 14, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(64, 70, 28, 12, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(64, 50, 18, 10, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(56, 44); c.quadraticCurveTo(70, 20, 74, 34); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(54, 70, 7, 0, 7); c.arc(74, 70, 7, 0, 7); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(55, 71, 3.5, 0, 7); c.arc(75, 71, 3.5, 0, 7); c.fill(); });
    const st = new T.Mesh(new T.CircleGeometry(.16, 20), lam(0xffffff, { map: lb, transparent: true })); st.position.set(0, .5, .395); g.add(st);
    g.userData.lid = lid; return S(g);
  }
  function sack() {
    const g = new T.Group(), b = ell(.42, .5, .3, M.sack, 0, .48, 0, g, 18); b.scale.set(.42, .52, .3);
    const lb = tex(256, 256, (c, w, h) => { c.fillStyle = '#3aa0e0'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd23f'; c.fillRect(0, 150, w, 70); c.fillStyle = '#fff'; c.font = 'bold 54px Arial'; c.textAlign = 'center'; c.fillText('ŻWIREK', w/2, 90);
      c.fillStyle = '#1d4f86'; c.font = 'bold 34px Arial'; c.fillText('SUPER GRUDKI', w/2, 198); c.fillStyle = '#fff'; c.beginPath(); c.arc(60, 120, 18, 0, 7); c.fill(); });
    b.material = lam(0xffffff, { map: lb }); cone(.06, .15, .16, M.sack, 0, 1.0, 0, g).material = lam(0x2f80c0);
    return S(g);
  }
  function bowl(food) { const g = new T.Group(), pts = [[0, 0], [.2, 0], [.27, .1], [.25, .11], [.17, .03], [0, .03]].map(p => new T.Vector2(p[0], p[1]));
    g.add(new T.Mesh(new T.LatheGeometry(pts, 20), food ? M.bowlR : M.bowlB)); const f = cylY(.19, .03, food ? M.food : M.water, 0, .065, 0, g, 18); g.userData.fill = f;
    if (food) for (let i = 0; i < 9; i++) ell(.035, .025, .035, M.food, Math.cos(i*2.4)*.1, .085, Math.sin(i*2.4)*.1, g);
    return S(g); }
  function catTree() { const g = new T.Group(); rbox(1.1, .1, .8, M.plush, 0, .05, 0, g, .04);
    cylY(.09, 1.4, M.sisal, -.25, .75, 0, g, 12); cylY(.09, .9, M.sisal, .3, .5, -.1, g, 12); rbox(.7, .08, .6, M.plush, .25, 1.0, -.05, g, .04); rbox(.62, .08, .55, M.plush, -.25, 1.48, 0, g, .04);
    const bed = new T.Mesh(new T.TorusGeometry(.22, .08, 8, 18), M.plushD); bed.rotation.x = Math.PI/2; bed.position.set(-.25, 1.56, 0); g.add(bed);
    const toy = ell(.06, .06, .06, M.petal, .5, .82, .12, g); cylY(.006, .2, M.eyeK, .5, .93, .12, g); return S(g); }
  function plant() { const g = new T.Group(), pts = [[0, 0], [.18, 0], [.24, .38], [.27, .4], [.27, .44], [0, .44]].map(p => new T.Vector2(p[0], p[1]));
    g.add(new T.Mesh(new T.LatheGeometry(pts, 18), M.pot)); cylY(.23, .02, M.soil, 0, .42, 0, g, 16);
    const lv = new T.Group(); lv.position.y = .42; g.add(lv); g.userData.leaves = lv;
    for (let i = 0; i < 9; i++) { const l = ell(.07, .3, .025, i % 2 ? M.leaf : M.leafL, 0, .25, 0, lv); const a = i/9*Math.PI*2; l.position.set(Math.cos(a)*.08, .25, Math.sin(a)*.08); l.rotation.set(Math.sin(a)*.4, -a, Math.cos(a)*.4); }
    for (let i = 0; i < 3; i++) { const f = new T.Group(); f.position.set(Math.cos(i*2.1)*.12, .55 + i*.04, Math.sin(i*2.1)*.12); lv.add(f); for (let k = 0; k < 5; k++) ell(.05, .02, .03, M.petal, Math.cos(k*1.26)*.05, 0, Math.sin(k*1.26)*.05, f).rotation.y = -k*1.26; ell(.03, .03, .03, M.yel, 0, .01, 0, f); }
    return S(g); }
  function slippers() { const g = new T.Group(); for (const s of [-1, 1]) { const sl = new T.Group(); sl.position.set(0, 0, s*.14); sl.rotation.y = s*.1; g.add(sl);
    ell(.24, .07, .1, M.slip, 0, .05, 0, sl, 16); ell(.15, .03, .07, M.slipIn, -.04, .1, 0, sl, 12); ell(.06, .06, .06, M.pom, .17, .11, 0, sl, 10); } return S(g); }
  function rug(w, d) { const t = tex(256, 160, (c, W, H) => { c.fillStyle = '#e86a5a'; c.fillRect(0, 0, W, H); c.strokeStyle = '#ffd23f'; c.lineWidth = 10; c.strokeRect(14, 14, W - 28, H - 28);
      c.fillStyle = '#fff4d8'; for (let i = 0; i < 6; i++) { const x = 40 + i*36, y = H/2 + (i % 2 ? -18 : 18); c.beginPath(); c.ellipse(x, y, 10, 12, 0, 0, 7); c.fill(); for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(x - 12 + k*8, y - 16, 5, 0, 7); c.fill(); } } });
    const m = new T.Mesh(new T.PlaneGeometry(w, d), lam(0xffffff, { map: t })); m.rotation.x = -Math.PI/2; m.position.y = .008; m.receiveShadow = true; return m; }
  function laserPen() { const g = new T.Group(); const b = cylY(.04, .4, M.laser, 0, 0, 0, g, 12); b.rotation.z = Math.PI/2; const t = cylY(.025, .04, M.red, .22, 0, 0, g, 10); t.rotation.z = Math.PI/2;
    rbox(.06, .03, .04, M.red, -.02, .045, 0, g, .01); return S(g); }
  function laserDot() { const g = new T.Group(); const d = new T.Mesh(new T.CircleGeometry(.05, 14), M.red); d.rotation.x = -Math.PI/2; d.position.y = .015; g.add(d);
    const glow = new T.Mesh(new T.CircleGeometry(.16, 18), new T.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: .35, depthWrite: false })); glow.rotation.x = -Math.PI/2; glow.position.y = .013; g.add(glow); return g; }
  function pouch() { const g = new T.Group(); const b = rbox(.34, .44, .06, M.pouch, 0, .22, 0, g, .04);
    const t = tex(128, 160, (c, w, h) => { c.fillStyle = '#9b4fd8'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd23f'; c.font = 'bold 30px Arial'; c.textAlign = 'center'; c.fillText('MNIAM', w/2, 40);
      c.fillStyle = '#ff9a5a'; c.beginPath(); c.ellipse(w/2, 100, 36, 22, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(w/2 + 30, 100); c.lineTo(w/2 + 52, 84); c.lineTo(w/2 + 52, 116); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(w/2 - 18, 95, 4, 0, 7); c.fill(); });
    const lb = new T.Mesh(new T.PlaneGeometry(.3, .38), lam(0xffffff, { map: t })); lb.position.set(0, .22, .032); g.add(lb); return S(g); }
  function nozzle() { const g = new T.Group(); const h = cylY(.06, .45, M.hose, 0, 0, 0, g, 12); h.rotation.z = Math.PI/2; const n = cone(.07, .035, .22, M.brass, .32, 0, 0, g, 12); n.rotation.z = -Math.PI/2; return S(g); }
  function fly() { const g = new T.Group(); ell(.035, .025, .025, M.fly, 0, 0, 0, g, 8); for (const s of [-1, 1]) { const w = new T.Mesh(new T.CircleGeometry(.04, 8), M.wing); w.position.set(-.01, .025, s*.03); w.rotation.x = -Math.PI/2 + s*.4; g.add(w); g.userData['w' + s] = w; } return g; }
  return { M, litterBox, litterMesh, poop, clump, wetSpot, puddle, scoop, cup, bin, sack, bowl, catTree, plant, slippers, rug, laserPen, laserDot, pouch, nozzle, fly, litterTex };
})();
