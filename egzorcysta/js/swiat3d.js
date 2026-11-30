/* Świat 3D Egzorcysty (three.js): plansza „na płasko” — kamera ortograficzna pochylona o EL, tak że płaska plansza 2D z logiki
   (PX, RY, FY w jednostkach logicznych ekranu) trafia dokładnie w te same miejsca ekranu. Dzięki temu logika gry, dotyk,
   efekty i nakładka 2D (pasek, napisy, iskry) zostają bez zmian, a postacie i sprzęt to bryły 3D z cieniami.
   Mapowanie (U = L.rowH logicznych pikseli na jednostkę świata):  X = x/U,  Z = y/(U·sin EL) (ziemia),  wysokość h px → Y = h/(U·cos EL).
   W3.world(…) — świat (scena + kamera); główny rysuje planszę, mały świat — „pokaz działania” w okienku.
   W3.sync(świat, G) — postacie / sprzęt / pociski z G do sceny (pule instancji wg rodzaju modelu).   wymaga: kit3d.js, modele_*.js */
'use strict';
const W3 = (() => {
  const Q = new URLSearchParams(location.search);
  const EL = (+Q.get('el') || 32) * Math.PI / 180, SN = Math.sin(EL), CS = Math.cos(EL);
  const GL_NAME = (() => { try { const g = document.createElement('canvas').getContext('webgl'), e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; } catch (e) { return ''; } })();
  const SOFT = /swiftshader|llvmpipe|software/i.test(GL_NAME);
  const LITE = !Q.has('hq') && (Q.has('lite') || SOFT);
  const YAW_E = .62, YAW_D = -.36;          // postacie lekko twarzą do widza (3/4 jak w rysunku), sprzęt też
  let renderer = null, main = null, aux = null;
  const TPL = {};                            // szablony modeli: { root, pose, fitH, bb }

  /* ---------- szablony i instancje ---------- */
  function tpl(k) {
    if (TPL[k]) return TPL[k];
    const def = MODEL3D[k] || MODEL3D._brak;
    const spec = typeof def === 'function' ? def() : def;
    const root = spec.build ? spec.build() : spec.root;
    X3.bake(root);
    // cień rzucają tylko większe przeguby (palce, żuchwa, drobiazgi — nie): mniej rysowania w przebiegu cieni
    root.traverse(o => { if (o.isMesh && !o.userData.line) { o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius < (spec.shadowMin ?? .07)) o.castShadow = false; } });
    const bb = new THREE.Box3().setFromObject(root), sz = bb.getSize(new THREE.Vector3());
    return TPL[k] = { k, root, pose: spec.pose || null, fitH: spec.fitH || sz.y, fitW: spec.fitW || Math.max(sz.x, sz.z * .6), size: spec.size || null, bb, sz, spec };
  }
  function instance(k) {
    const t = tpl(k), root = t.root.clone(true), P = {};
    root.traverse(o => { if (o.name) { P[o.name] = o; o.userData.y0 = o.position.y; o.userData.x0 = o.position.x; o.userData.z0 = o.position.z; } });
    const outer = new THREE.Group(); outer.add(root);
    return { k, t, root, outer, P, st: {} };
  }

  /* ---------- świat: scena, kamera, światło ---------- */
  function world(o = {}) {
    const W = { scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(0, 1, 0, -1, 1, 400), map: new Map(), pool: {}, seen: new Set(), field: null, fieldKey: '', mini: !!o.mini };
    W.hemi = new THREE.HemisphereLight(0xe8f0ff, 0x6a6040, .55); W.scene.add(W.hemi);
    W.sun = new THREE.DirectionalLight(0xfff0d8, .62); W.sun.position.set(-4, 10, 7); W.scene.add(W.sun, W.sun.target);
    if (!LITE && !o.mini) { W.sun.castShadow = true; W.sun.shadow.mapSize.set(2048, 1024); W.sun.shadow.bias = -.0008; W.sun.shadow.normalBias = .02; }
    W.cam.rotation.x = -EL; W.scene.add(W.cam);
    W.ents = new THREE.Group(); W.scene.add(W.ents);
    return W;
  }
  // kamera pokazuje prostokąt logiczny (x0,y0)-(x1,y1); dx, dy — przesunięcie (trzęsienie)
  function frame(W, x0, y0, x1, y1, dx = 0, dy = 0) {
    const U = L.rowH, c = W.cam;
    c.left = (x0 - dx) / U; c.right = (x1 - dx) / U; c.top = -(y0 - dy) / U; c.bottom = -(y1 - dy) / U;
    c.position.set(0, SN * 100, CS * 100); c.near = 1; c.far = 400; c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  const wx = x => x / L.rowH, wz = y => y / (L.rowH * SN), wy = h => h / (L.rowH * CS);

  /* ---------- pole: ziemia (tekstura z płótna) + płot, chałupa, flagi ---------- */
  const FIELD_PAD = 60;
  function buildField(W, th, demo) {
    const key = (demo ? 'd' : '') + G.lv.theme + '|' + LW + '|' + L.rowH + '|' + L.x0 + '|' + L.top + '|' + LITE;
    if (W.fieldKey === key) return; W.fieldKey = key;
    if (W.field) { W.scene.remove(W.field); W.field.traverse(o => { if (o.isMesh && o.userData.own) { o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); }
    const F = W.field = new THREE.Group(); W.scene.add(F); W.groundFix = false;
    // ziemia rysowana 2D w jednostkach logicznych (jak dawniej), na płaszczyźnie y = 0
    const ya = demo ? demo.y : L.top - FIELD_PAD, yb = demo ? demo.y + demo.h : LH + 20, xa = demo ? demo.x : 0, xb = demo ? demo.x + demo.w : LW;
    const k = Math.min(LITE ? 1.2 : 2.5, 4096 / (xb - xa)), c = document.createElement('canvas');
    c.width = Math.ceil((xb - xa) * k); c.height = Math.ceil((yb - ya) * k);
    const old = ctx; ctx = c.getContext('2d');
    try { ctx.setTransform(k, 0, 0, k, -xa * k, -ya * k); groundRaw(th, ya, yb, demo); } finally { ctx = old; }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.minFilter = THREE.LinearFilter;
    const g = new THREE.PlaneGeometry(wx(xb - xa), wz(yb - ya)); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: t })); m.receiveShadow = true; m.userData.own = true;
    m.position.set(wx((xa + xb) / 2), 0, wz((ya + yb) / 2)); F.add(m);
    if (demo && !demo.fence) return;
    // płot przy zagrodzie (sztachety) i ściana chałupy
    const fx = wx(L.x0 - 5), z0 = wz(demo ? demo.y : L.top - 30), z1 = wz(demo ? demo.y + demo.h : LH + 10), n = Math.ceil((z1 - z0) / .22);
    if (MODEL3D._fence) {   // cały płot sklejony w jedną siatkę (+ kontur): 2 wywołania rysowania zamiast setek
      const fr = new THREE.Group();
      for (let i = 0; i <= n; i++) { const o = MODEL3D._fence.build(); o.name = ''; o.position.set(fx, 0, z0 + i * (z1 - z0) / n); o.scale.setScalar(.9); fr.add(o); }
      X3.bake(fr); fr.traverse(o => { if (o.isMesh) o.userData.own = true; }); F.add(fr);
    }
    if (!demo && MODEL3D._house) { const h = tpl('_house').root.clone(true); h.position.set(wx(8), 0, wz((L.top + LH) / 2)); F.add(h); }
    if (!demo && th.flags && MODEL3D._flag) for (let r = 0; r < 5; r += 2) { const f = instance('_flag'); f.outer.position.set(wx(L.x1 + 16), 0, wz(RY(r) + L.rowH * .72)); f.outer.scale.setScalar(.85); F.add(f.outer); (W.flags = W.flags || []).push(f); }
  }
  function groundRaw(th, ya, yb, demo) {
    const x1 = demo ? L.x1 : L.x1;
    ctx.fillStyle = th.edge; ctx.fillRect(-10, ya, LW + 20, yb - ya + 10);
    ctx.fillStyle = th.road; ctx.fillRect(x1, ya, LW - x1 + 10, yb - ya + 10);
    for (let i = 0; i < 260; i++) { const x = x1 + ((i * 97.3) % Math.max(10, LW - x1)), y = ya + ((i * 53.7) % (yb - ya)); ctx.fillStyle = i % 3 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.06)'; ctx.fillRect(x, y, 2 + i % 4, 1.5); }
    const rows = demo ? 3 : 5;
    for (let r = 0; r < rows; r++) line(x1 + 4, RY(r) + L.rowH * .75, LW, RY(r) + L.rowH * .75, 2, 'rgba(0,0,0,.12)');
    for (let r = 0; r < rows; r++) for (let c = 0; c < 9; c++) { ctx.fillStyle = ((r + c) % 2) ? th.g1 : th.g2; ctx.fillRect(PX(c), RY(r), L.cellW + 0.5, L.rowH + 0.5); }
    // źdźbła i kwiatki (jak w grze) + drobne plamy
    if (!demo) for (const d of G.deco) { const x = PX(d.x), y = RY(d.r) + d.dy * L.rowH; if (d.k === 0) { ctx.fillStyle = '#f6f0c8'; circ(x, y, 1.6); ctx.fillStyle = '#f3c63a'; circ(x, y, .7); } else { line(x, y, x - 2, y - 5, 1, 'rgba(30,60,20,.45)'); line(x, y, x + 2, y - 5, 1, 'rgba(30,60,20,.45)'); } }
    ctx.fillStyle = '#7d5f38'; ctx.fillRect(-10, ya, L.x0 + 10, yb - ya + 10);
    for (let i = 0; i < 120; i++) { const x = (i * 37.1) % L.x0, y = ya + ((i * 71.9) % (yb - ya)); ctx.fillStyle = i % 2 ? 'rgba(60,40,20,.25)' : 'rgba(200,170,120,.18)'; ctx.fillRect(x, y, 3, 2); }
    ctx.fillStyle = '#6a4424'; ctx.fillRect(-10, ya, 26, yb - ya + 10);
  }
  // światło wg motywu nocy (ciemność, barwa)
  function lightTheme(W, th) {
    // ziemia ma wyglądać jak rysunek 2D w dzień: kolor materiału = 1 / (oświetlenie dzienne), noc ściemnia jak dawniej
    if (W.field && !W.groundFix) { const day = (X3.SOFT ? .87 : .62) + (X3.SOFT ? 1 : .71) * .8; W.field.children[0].material.color.setScalar(Math.min(1, 1.02 / day)); W.groundFix = true; }
    const d = th.dark || 0, k = 1 - d * 1.15, tc = new THREE.Color('rgb(' + th.tint + ')');
    W.hemi.color.setRGB(.9, .95, 1).lerp(tc, d * .9); W.hemi.groundColor.setRGB(.42, .38, .25).lerp(tc, d * .6); W.hemi.intensity = (X3.SOFT ? .75 : .5) * k + .12;
    W.sun.color.setRGB(1, .94, .85).lerp(th.moon ? new THREE.Color(.6, .7, 1) : tc, d * (th.moon ? .9 : .5)); W.sun.intensity = (X3.SOFT ? .95 : .66) * k + .05;
  }

  /* ---------- synchronizacja bytów gry ---------- */
  function take(W, k, obj) {
    let I = W.map.get(obj);
    if (I && I.k !== k) { release(W, obj, I); I = null; }
    if (!I) { const p = W.pool[k]; I = p && p.length ? p.pop() : instance(k); I.outer.visible = true; W.ents.add(I.outer); W.map.set(obj, I); }
    W.seen.add(obj); return I;
  }
  function release(W, obj, I) { W.map.delete(obj); I.outer.visible = false; W.ents.remove(I.outer); (W.pool[I.k] = W.pool[I.k] || []).push(I); }
  // ustaw instancję: x, y (logiczne, podstawa), skala, obrót
  function place(I, x, y, lift, sc, yaw) {
    I.outer.position.set(wx(x), wy(lift || 0), wz(y)); I.outer.scale.setScalar(sc); I.outer.rotation.set(0, yaw, 0);
  }
  const ENEMY_K = .92;   // wysokość bryły na ekranie względem wysokości rysunku 2D
  function enemyScale(I, k, hpx) { const t = I.t; return hpx / L.rowH * ENEMY_K / (t.fitH * CS + .18 * SN); }
  function defScale(I, sz) { const t = I.t; if (t.size) return sz / L.rowH * t.size; return sz / L.rowH * .95 / Math.max(t.fitW, t.fitH * CS + t.sz.z * SN * .5); }

  function sync(W, g, dt) {
    W.seen.clear();
    const sz = Math.min(L.cellW * .92, L.rowH * .95);
    for (const d of g.defs) {
      if (d.dead) continue;
      const I = take(W, d.k, d), sh = d.hitT > 0 ? Math.sin(T * 80) * 1.4 * sz / 72 : 0;
      place(I, PX(d.c + .5) + sh, FY(d.r) + 3, 0, defScale(I, sz), YAW_D);
      if (I.t.pose) I.t.pose(I.P, d, T, I, dt);
    }
    for (const e of g.ens) {
      if (e.dead) continue;
      const I = take(W, e.k, e), h = L.rowH * enemyHR(e.k);
      let lift = 0; if (e.jump > 0) { const p = 1 - e.jump / .6; lift = Math.sin(p * Math.PI) * L.rowH * .9; }
      place(I, PX(e.x), EY(e.y), lift, enemyScale(I, e.k, h), YAW_E);
      if (e.drunk > 0) I.outer.rotation.x = Math.sin(T * 3 + e.anim) * .16, I.outer.rotation.z = Math.sin(T * 3 + e.anim) * .1;
      const st = I.st; st.t = e.anim; st.walk = !e.eating && e.stun <= 0 && e.jump <= 0; st.eat = !!e.eating; st.shield = e.shield; st.helm = e.helm;
      st.hp = e.hp / e.mx; st.talk = !!e.bub; st.sp = e.sp; st.stun = e.stun; st.jump = e.jump; st.flash = e.flash;
      if (I.t.pose) I.t.pose(I.P, st, e.anim, I, dt);
    }
    // Ursus w każdym rzędzie + Zdzichu (rusza / siedzi)
    if (g.urs) for (let r = 0; r < g.urs.length; r++) {
      const u = g.urs[r]; if (u.st === 'used') continue;
      const I = take(W, 'ursus', u); place(I, PX(u.x), FY(r) - 2, 0, defScale(I, L.rowH * .78), YAW_D * .6);
      if (I.t.pose) I.t.pose(I.P, { moving: u.st === 'go' }, T, I, dt);
      if (u.st === 'arm' || u.st === 'go') {
        const D = take(W, 'dziad', u.dz || (u.dz = {})), k = u.st === 'arm' ? 1 - u.armT / .7 : 0;
        if (u.st === 'arm') { place(D, PX(lerp(-.98, -.62, k)), EY(r), 0, enemyScale(D, 'dziad', L.rowH * .62), -YAW_E); D.t.pose && D.t.pose(D.P, { walk: true, sp: .5 }, T, D, dt); }
        else { place(D, PX(u.x) - L.rowH * .1, FY(r) - 2, L.rowH * .32, enemyScale(D, 'dziad', L.rowH * .6), Math.PI + YAW_E * .6); D.t.pose && D.t.pose(D.P, { seat: true }, T, D, dt); }
      }
    }
    if (g.intro && !DEMO) {   // Zdzichu na początku nocy rozstawia butelki
      const t = g.intro.t, x = zdzX(t), back = t >= 3.2, D = take(W, 'dziad', g.intro);
      place(D, PX(x), EY(2), 0, enemyScale(D, 'dziad', L.rowH * .86), back ? -YAW_E : Math.PI + YAW_E);
      D.t.pose && D.t.pose(D.P, { walk: t < 3 || t >= 3.2, sp: .55 }, T, D, dt);
    }
    for (const p of g.plows) { const I = take(W, p.k || 'plug', p); place(I, PX(p.x), FY(p.r) + 3, 0, defScale(I, sz), YAW_D); I.t.pose && I.t.pose(I.P, { moving: true }, T, I, dt); }
    for (const p of g.proj) {
      if (p.dead) continue;
      const k = p.k === 'food' ? 'p_food' + (p.v || 0) : 'p_' + p.k, I = take(W, MODEL3D[k] ? k : 'p_boot', p);
      let x, lift, rot;
      if (p.k === 'boot' || p.k === 'soap') { x = PX(p.x); lift = L.rowH * .42; rot = p.rot; }
      else { const q = p.t / p.T; x = PX(lerp(p.x0, p.x1, q)); lift = L.rowH * .45 + Math.sin(q * Math.PI) * L.rowH * (p.k === 'ball' ? 1.5 : .9); rot = q * 9; }
      place(I, x, FY(p.r), lift, I.t.size || 1, 0); I.root.rotation.z = -rot;
    }
    const tsz = Math.min(L.cellW, L.rowH) * .85;
    if (g.tombs) for (const q of g.tombs) { const I = take(W, 'grob', q); place(I, PX(q.c + .5) + (!q.rose && q.t < 5 ? Math.sin(T * 40) * 1.2 * (1 - q.t / 5) : 0), FY(q.r) + 3, 0, defScale(I, tsz), YAW_D); I.t.pose && I.t.pose(I.P, q, T, I, dt); }
    if (g.graves) for (const q of g.graves) { const I = take(W, 'grob', q); place(I, PX(q.c + .5), FY(q.r) + 3, 0, defScale(I, tsz), YAW_D); I.t.pose && I.t.pose(I.P, { grave: true }, T + q.c * .37, I, dt); }
    for (const [obj, I] of W.map) if (!W.seen.has(obj)) release(W, obj, I);
    if (W.flags) for (const f of W.flags) f.t.pose && f.t.pose(f.P, {}, T, f, dt);
  }

  /* ---------- rysowanie ---------- */
  function ensure() {
    if (renderer) return true;
    const c = document.getElementById('g');
    try { renderer = new THREE.WebGLRenderer({ canvas: c, antialias: !LITE, powerPreference: 'high-performance' }); }
    catch (e) { return false; }
    renderer.shadowMap.enabled = !LITE; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    main = world(); resize(); return true;
  }
  function pixelRatio() { const d = window.devicePixelRatio || 1; return LITE ? (Q.has('test') ? .75 : .6) : Math.min(d, save.lowres ? 1.25 : 2); }
  function resize() { if (!renderer) return; renderer.setPixelRatio(pixelRatio()); renderer.setSize(CW, CH, false); main.fieldKey = '';
    main.sun.castShadow = !LITE && !save.lowres; }   // grafika oszczędna: bez cieni i mniej pikseli
  // główna plansza
  function render(dt) {
    if (!G || !ensure()) return;
    const th = THEMES[G.lv.theme];
    buildField(main, th); lightTheme(main, th);
    sync(main, G, dt || 0);
    const sh = G.shake > 0 ? G.shake * 4 : 0, dx = sh ? rr(-3, 3) * sh : 0, dy = sh ? rr(-3, 3) * sh : 0;
    W3.shake = [dx, dy];
    frame(main, 0, 0, LW, LH, dx, dy);
    // cień słońca: ramka obejmuje planszę
    const s = main.sun, cx = wx(LW / 2), cz = wz((L.top + LH) / 2);
    s.target.position.set(cx, 0, cz); s.position.set(cx - 5, 12, cz + 7);
    if (s.castShadow) { const sc = s.shadow.camera, hw = wx(LW) * .62 + 2, hz = wz(LH - L.top) * .62 + 2; sc.left = -hw; sc.right = hw; sc.top = hz + 2; sc.bottom = -hz - 2; sc.near = 1; sc.far = 40; sc.updateProjectionMatrix(); }
    renderer.setClearColor(new THREE.Color(th.edge));
    renderer.render(main.scene, main.cam);
  }
  function clear() { if (!ensure()) return; renderer.setClearColor(0x140d07); renderer.clear(); }

  /* ---------- mały renderer: ikony postaci / sprzętu i „pokaz działania” (obraz kopiowany na płótno 2D) ---------- */
  const AUX = 1024;
  function auxR() {
    if (aux) return aux;
    const c = document.createElement('canvas'); c.width = c.height = AUX;
    const r = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: !LITE, premultipliedAlpha: true });
    r.setPixelRatio(1); r.setSize(AUX, AUX, false); r.autoClear = false;
    const W = world({ mini: true }); W.hemi.intensity = X3.SOFT ? .85 : .62; W.sun.intensity = X3.SOFT ? 1 : .66;
    return aux = { r, c, W, demo: world({ mini: true }), one: new Map() };
  }
  // narysuj obraz z małego renderera w (x, y, w, h) logicznych na ctx; f(W) ustawia scenę i kamerę
  function auxDraw(W, pw, ph, dst) {
    const A = auxR(), w = Math.max(1, Math.min(AUX, Math.round(pw))), h = Math.max(1, Math.min(AUX, Math.round(ph)));
    A.r.setViewport(0, 0, w, h); A.r.setScissor(0, 0, w, h); A.r.setScissorTest(true); A.r.setClearColor(0x000000, 0); A.r.clear();
    A.r.render(W.scene, W.cam); A.r.setScissorTest(false);
    dst.drawImage(A.c, 0, AUX - h, w, h, 0, 0, dst.canvas.width, dst.canvas.height);
  }
  // ikona modelu k w pozie st → płótno (bw×bh logicznych, kotwica ax, ay); unit = ile pikseli logicznych na jednostkę świata
  function icon(k, st, bw, bh, ax, ay, scale, yaw, pxScale) {
    const A = auxR(), W = A.W, U = L.rowH;
    let I = A.one.get(k); if (!I) { I = instance(k); A.one.set(k, I); }
    W.ents.children.slice().forEach(o => W.ents.remove(o)); W.ents.add(I.outer);
    I.outer.position.set(0, 0, 0); I.outer.scale.setScalar(scale); I.outer.rotation.set(0, yaw, 0);
    if (I.t.pose) I.t.pose(I.P, st, st.t || 0, I, 0);
    // kamera: punkt (0,0,0) świata w kotwicy (ax, ay); jednostka = U px logicznych
    const c = W.cam; c.left = -ax / U; c.right = (bw - ax) / U; c.top = ay / U; c.bottom = -(bh - ay) / U;
    c.position.set(0, SN * 100, CS * 100); c.near = 1; c.far = 400; c.updateProjectionMatrix(); c.updateMatrixWorld();
    W.sun.position.set(-4, 10, 7); W.sun.target.position.set(0, 0, 0);
    const cv2 = document.createElement('canvas'); cv2.width = Math.max(1, Math.min(AUX, Math.ceil(bw * pxScale))); cv2.height = Math.max(1, Math.min(AUX, Math.ceil(bh * pxScale)));
    auxDraw(W, cv2.width, cv2.height, cv2.getContext('2d'));
    return cv2;
  }
  // pokaz działania: mały świat z własnym G (DM.g), w prostokącie bx,by,bw,bh logicznych
  function demoRender(g, bx, by, bw, bh, fence) {
    const A = auxR(), W = A.demo, th = THEMES[0];
    buildField(W, th, { x: bx, y: by, w: bw, h: bh, fence }); lightTheme(W, th);
    sync(W, g, FDT);
    frame(W, bx, by, bx + bw, by + bh);
    const k = Math.min(S * DPR, AUX / Math.max(bw, bh)), w = Math.round(bw * k), h = Math.round(bh * k);
    A.r.setViewport(0, 0, w, h); A.r.setScissor(0, 0, w, h); A.r.setScissorTest(true); A.r.setClearColor(0x5e8f33, 1); A.r.clear();
    A.r.render(W.scene, W.cam); A.r.setScissorTest(false);
    ctx.drawImage(A.c, 0, AUX - h, w, h, bx, by, bw, bh);
  }
  const defScaleFor = (k, sz) => defScale({ t: tpl(k) }, sz), enemyScaleFor = (k, h) => enemyScale({ t: tpl(k) }, k, h);
  return { defScaleFor, enemyScaleFor, EL, SN, CS, LITE, SOFT, GL_NAME, render, clear, resize, icon, demoRender, tpl, instance, YAW_E, YAW_D, ENEMY_K, shake: [0, 0], get renderer() { return renderer; }, get main() { return main; }, ensure };
})();
