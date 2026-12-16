// Brass & Steam Tactics — the map as a 3D diorama.
// Flat terrain (grass, cobbled roads, rivers, sea with foam) is painted pixel by pixel into a canvas at exactly
// 32×24 art pixels per tile, so with the snapped camera every texel is one screen pixel. Water lives in 4 painted
// frames (stepped shimmer and foam). Raised terrain (forests, hills, mountains, bridges) and buildings are meshes.
// WORLD.build(state, scene) · WORLD.tick(t) (stepped animations) · WORLD.setOwner(x, y, o) · WORLD.overlay — highlight canvas
// wymaga: lib/3d/three.js, lib/3d/shapes.js, pixel.js (PIX, PAL, palRGB), models/steam-town.js, stData
'use strict';
const TW = 32, TH = 24;                                   // art pixels per tile (width, depth)
const WORLD = (() => {
  const W = { group: null, frame: 0 };
  // integer hash → [0,1)
  const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const b2 = (a, b) => (2 * a + 3 * b) % 4;
  const bayer = (x, y) => (4 * b2(x & 1, y & 1) + b2((x >> 1) & 1, (y >> 1) & 1)) / 16;
  W.hash = hash; W.bayer = bayer;
  const C = k => palRGB(k);

  let S, D, T2;                                         // state, data, terrain ids grid
  const tid = (x, y) => (x < 0 || y < 0 || x >= S.w || y >= S.h) ? null : D.TCHAR[S.rows[y][x]];
  const isWater = t => t === 'river' || t === 'sea' || t === 'bridge';
  const isRoadish = t => t === 'road' || t === 'bridge' || t === 'city' || t === 'factory' || t === 'dock' || t === 'hq';

  // ── ground painting ────────────────────────────────────────────────────────
  function paintGround() {
    const w = S.w * TW, h = S.h * TH;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d'), img = g.createImageData(w, h), d = img.data;
    const water = [];                                       // pixel indices painted per frame
    const put = (i, c) => { d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255; };
    const P = {}; for (const k of Object.keys(PAL)) P[k] = C(k);
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
      const tx = (px / TW) | 0, ty = (py / TH) | 0, lx = px - tx * TW, ly = py - ty * TH, t = tid(tx, ty), i = py * w + px;
      if (isWater(t)) { water.push(i); continue; }
      put(i, landPixel(P, t, tx, ty, lx, ly, px, py));
    }
    W.water = water; W.img = img; W.cv = cv; W.P = P;
    // shore distances for water pixels (for foam and depth)
    W.frames = [0, 1, 2, 3].map(f => { paintWater(P, f); g.putImageData(img, 0, 0); const c2 = document.createElement('canvas'); c2.width = w; c2.height = h; c2.getContext('2d').drawImage(cv, 0, 0); return PIX.pixTex(c2); });
  }
  function grassPixel(P, px, py, tx, ty, dark) {
    const n = hash(px, py), big = hash(px >> 3, py >> 3, 7);
    let c = dark ? P.gr2 : P.gr3;
    if (!dark && big < .25 && bayer(px, py) < .5) c = P.gr2;                      // a few dithered darker patches
    if (n < .07) c = dark ? P.gr1 : P.gr2;
    else if (n > .955) c = dark ? P.gr3 : P.gr4;
    // little grass tufts: light pixel with a dark one under it
    if (!dark && hash(px, py - 1) > .985) c = P.gr2;
    if (!dark && hash(px, py) > .985) c = P.gr4;
    // rare flowers on plains
    if (!dark && hash(px, py, 3) > .9975) c = hash(tx, ty, 9) > .5 ? P.br4 : P.wht;
    return c;
  }
  function landPixel(P, t, tx, ty, lx, ly, px, py) {
    // tile grid: dotted darker line on the top/left edge of grassy tiles (readability of the square grid)
    const edge = (lx === 0 || ly === 0) && ((px + py) & 1) === 0;
    if (t === 'plains' || t === 'forest' || t === 'hills') {
      let c = grassPixel(P, px, py, tx, ty, t === 'forest');
      if (t === 'hills' && hash(px, py, 5) < .06) c = P.ea2;
      if (edge) c = t === 'forest' ? P.gr1 : P.gr2;
      return c;
    }
    if (t === 'mountain') {
      const n = hash(px, py); return n < .12 ? P.gry3 : n > .93 ? P.ea3 : (hash(px >> 1, py >> 1, 2) < .5 ? P.ea2 : P.gry4);
    }
    if (t === 'road') return roadPixel(P, tx, ty, lx, ly, px, py, false);
    // building plots: paved plaza with a cobbled road through it
    const plaza = roadPixel(P, tx, ty, lx, ly, px, py, true);
    return plaza;
  }
  // Cobbled road: a centre square plus arms toward connected neighbours; curbs 1 px darker.
  function roadPixel(P, tx, ty, lx, ly, px, py, plaza) {
    const cx0 = 8, cx1 = 23, cy0 = 6, cy1 = 17;              // centre square (inclusive) inside the 32×24 tile
    const L = isRoadish(tid(tx - 1, ty)), Rr = isRoadish(tid(tx + 1, ty)), U = isRoadish(tid(tx, ty - 1)), Dn = isRoadish(tid(tx, ty + 1));
    const inRoad = (x, y) => (x >= cx0 && x <= cx1 && y >= cy0 && y <= cy1) ||
      (L && x < cx0 && y >= cy0 && y <= cy1) || (Rr && x > cx1 && y >= cy0 && y <= cy1) ||
      (U && y < cy0 && x >= cx0 && x <= cx1) || (Dn && y > cy1 && x >= cx0 && x <= cx1);
    if (plaza) {
      // paved flagstones everywhere on a building plot
      const sx = Math.floor((lx + (ly >> 2) % 2 * 4) / 8), sy = ly >> 2;
      const mortar = (lx + (ly >> 2) % 2 * 4) % 8 === 0 || ly % 4 === 0;
      const tone = hash(tx * 8 + sx, ty * 8 + sy, 4);
      return mortar ? P.gry3 : tone < .3 ? P.gry4 : tone > .85 ? P.gry6 : P.gry5;
    }
    if (!inRoad(lx, ly)) {
      let c = grassPixel(P, px, py, tx, ty, false);
      // dark rim of grass right next to the curb (contact shading)
      if (inRoad(lx + 1, ly) || inRoad(lx - 1, ly) || inRoad(lx, ly - 1)) c = P.gr2;
      return c;
    }
    const curb = !inRoad(lx - 1, ly) || !inRoad(lx + 1, ly) || !inRoad(lx, ly - 1) || !inRoad(lx, ly + 1);
    if (curb) return !inRoad(lx, ly - 1) ? P.gry5 : P.gry3;              // lit top curb, dark lower curb
    // cobbles: 4×3 stones in offset rows, mortar lines between
    const row = Math.floor(ly / 3), off = row & 1 ? 2 : 0, col = Math.floor((lx + off) / 4);
    const mortar = (lx + off) % 4 === 0 || ly % 3 === 0;
    const tone = hash(tx * 9 + col, ty * 9 + row, 11);
    if (mortar) return P.ea1;
    return tone < .25 ? P.ea2 : tone > .8 ? P.ea4 : P.ea3;
  }
  function paintWater(P, f) {
    const d = W.img.data, w = S.w * TW;
    for (const i of W.water) {
      const px = i % w, py = (i / w) | 0, tx = (px / TW) | 0, ty = (py / TH) | 0, lx = px - tx * TW, ly = py - ty * TH;
      // distance (in px) to the nearest land edge of this tile
      const land = (dx, dy) => { const t = tid(tx + dx, ty + dy); return t !== null && !isWater(t); };
      let e = 99;
      if (land(-1, 0)) e = Math.min(e, lx); if (land(1, 0)) e = Math.min(e, TW - 1 - lx);
      if (land(0, -1)) e = Math.min(e, ly); if (land(0, 1)) e = Math.min(e, TH - 1 - ly);
      if (land(-1, -1)) e = Math.min(e, Math.max(lx, ly)); if (land(1, -1)) e = Math.min(e, Math.max(TW - 1 - lx, ly));
      if (land(-1, 1)) e = Math.min(e, Math.max(lx, TH - 1 - ly)); if (land(1, 1)) e = Math.min(e, Math.max(TW - 1 - lx, TH - 1 - ly));
      const sea = tid(tx, ty) === 'sea';
      let c = P.wa2;
      if (sea) { const deep = Math.min(1, Math.max(0, (e - 3) / 8)); if (bayer(px, py) < deep) c = P.wa1; }
      // stepped shimmer: short light dashes drifting sideways one pixel per frame
      const drift = sea ? f : -f, k = Math.floor((px + drift) / 5);
      const hsh = hash(k, py, 21);
      if (hsh < .05) c = P.wa3; else if (hsh > .993) c = P.wa4;
      // banks and foam
      if (e === 0) c = ly === 0 || (ly < 1) ? P.ea1 : P.ea2;
      else if (e === 1) c = ((px + py + f) & 3) < 2 ? P.wa4 : P.wa3;
      else if (e === 2 && ((px + f * 2) % 5 === 0)) c = P.wa4;
      d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255;
    }
  }

  // ── decor meshes ───────────────────────────────────────────────────────────
  const rnd = (x, y, s) => hash(x, y, s);
  function pine(par, x, z, s, sway) {
    const g = new T.Group(); g.position.set(x, 0, z); par.add(g);
    cylY(.05 * s, .3 * s, PIX.toon('wood'), 0, .15 * s, 0, g, 5);
    const top = new T.Group(); top.position.y = .2 * s; g.add(top);
    cone(.3 * s, 0, .38 * s, PIX.toon('leaf'), 0, .16 * s, 0, top, 7);
    cone(.24 * s, 0, .32 * s, PIX.toon('leafL'), 0, .36 * s, 0, top, 7);
    cone(.16 * s, 0, .26 * s, PIX.toon('leafL'), 0, .54 * s, 0, top, 6);
    sway.push({ o: top, ph: (x * 7 + z * 3) % 3 | 0 });
  }
  function buildDecor(par) {
    W.sway = [];
    for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
      const t = tid(x, y), cx = x + .5, cz = y + .5;
      if (t === 'forest') {
        const n = 3 + (rnd(x, y, 1) > .6 ? 1 : 0);
        const spots = [[-.24, -.2], [.22, -.16], [-.05, .16], [.3, .22]];
        for (let i = 0; i < n; i++) pine(par, cx + spots[i][0] + (rnd(x, y, i) - .5) * .08, cz + spots[i][1], .95 + rnd(x, y, i + 9) * .3, W.sway);
      } else if (t === 'hills') {
        const m = ell(.46, .24, .38, PIX.toon('grass'), cx - .02, 0, cz, par, 10); m.scale.y = .26;
        ell(.24, .16, .2, PIX.toon('leafL'), cx + .22, 0, cz - .14, par, 8);
        if (rnd(x, y, 2) > .4) ell(.07, .05, .06, PIX.toon('rock', F_OUT, { flat: true }), cx - .25, .04, cz + .2, par, 5);
      } else if (t === 'mountain') {
        const rk = PIX.toon('rock', F_OUT, { flat: true });
        const p1 = cone(.42, 0, .95, rk, cx - .08, .47, cz - .06, par, 5); p1.rotation.y = rnd(x, y, 3) * 2;
        cone(.17, 0, .3, PIX.toon('snow', F_OUT, { flat: true }), cx - .08, .8, cz - .06, par, 5).rotation.y = p1.rotation.y;
        const p2 = cone(.3, 0, .6, rk, cx + .24, .3, cz + .16, par, 5); p2.rotation.y = rnd(x, y, 4) * 2;
      } else if (t === 'bridge') {
        const horiz = isWater(tid(x - 1, y)) === false || isWater(tid(x + 1, y)) === false || tid(x - 1, y) === 'bridge' || tid(x + 1, y) === 'bridge';
        const g = new T.Group(); g.position.set(cx, 0, cz); if (!horiz) g.rotation.y = Math.PI / 2; par.add(g);
        box(1.02, .08, .62, PIX.toon('woodL'), 0, .14, 0, g);
        for (const s of [-1, 1]) {
          box(1.02, .05, .05, PIX.toon('iron', F_OUT | F_RIM), 0, .34, s * .3, g);
          for (let i = -2; i <= 2; i++) box(.04, .2, .04, PIX.toon('iron'), i * .24, .24, s * .3, g);
          box(1.02, .07, .07, PIX.toon('brassD', F_OUT | F_RIM), 0, .06, s * .31, g);
        }
        cylY(.07, .3, PIX.toon('brick'), -.5, -.05, -.32, g, 6); cylY(.07, .3, PIX.toon('brick'), .5, -.05, -.32, g, 6);
      }
    }
  }

  // ── buildings ──────────────────────────────────────────────────────────────
  W.props = new Map();
  function placeProp(p) {
    const old = W.props.get(p.x + ',' + p.y); if (old) { W.group.remove(old.g); old.g.traverse(obj => { if (obj.geometry) obj.geometry.dispose(); }); }
    const g = buildProperty(p.k, p.o, rnd(p.x, p.y, 13), TOWN(p.o));
    g.position.set(p.x + .5, 0, p.y + .5); W.group.add(g);
    W.props.set(p.x + ',' + p.y, { g, p });
  }
  W.setOwner = (x, y, o) => { const e = W.props.get(x + ',' + y); if (e) { e.p = { ...e.p, o }; placeProp(e.p); } };

  // ── overlay (movement / attack highlights, path arrow, cursor) ─────────────
  function makeOverlay() {
    const cv = document.createElement('canvas'); cv.width = S.w * TW; cv.height = S.h * TH;
    const tex = PIX.pixTex(cv);
    const m = new T.Mesh(new T.PlaneGeometry(S.w, S.h), PIX.texMat(tex, 0, { depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(S.w / 2, .004, S.h / 2); m.renderOrder = 1;
    W.overlay = { cv, g: cv.getContext('2d'), tex, mesh: m };
    return m;
  }

  W.build = (state, data, scene) => {
    S = state; D = data;
    if (W.group) {
      scene.remove(W.group);
      W.group.traverse(obj => { if (obj.geometry) obj.geometry.dispose(); });
      W.frames.forEach(texture => texture.dispose());
      W.ground.material.dispose(); W.overlay.mesh.material.dispose(); W.overlay.tex.dispose();
    }
    W.group = new T.Group(); scene.add(W.group); W.props.clear();
    paintGround();
    const ground = new T.Mesh(new T.PlaneGeometry(S.w, S.h), PIX.texMat(W.frames[0], 0));
    ground.rotation.x = -Math.PI / 2; ground.position.set(S.w / 2, 0, S.h / 2); W.group.add(ground); W.ground = ground;
    // dark earth skirt under the map edge (the board reads as a thick tabletop)
    const sk = box(S.w, .5, S.h, PIX.toon('rockW'), S.w / 2, -.251, S.h / 2, W.group);
    buildDecor(W.group);
    for (const p of S.props) placeProp(p);
    W.group.add(makeOverlay());
  };
  // Stepped animation: water at 4 fps, tree sway at 3 fps.
  W.tick = (t) => {
    const f = Math.floor(t * 4) % 4;
    if (f !== W.frame && W.ground) { W.frame = f; W.ground.material.uniforms.map.value = W.frames[f]; }
    const sf = Math.floor(t * 3);
    for (const s of W.sway || []) { const k = (sf + s.ph) % 4; s.o.rotation.z = [0, .05, 0, -.05][k]; }
    for (const e of W.props.values()) if (e.g.userData.tick) e.g.userData.tick(t);
  };
  return W;
})();
