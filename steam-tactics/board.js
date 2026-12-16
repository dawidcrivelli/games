// Brass & Steam Tactics — what sits on the map: unit models (leaning toward the camera like classic sprites), blob shadows,
// HP / status badges, the tile cursor and the ground overlay (move & attack ranges, path arrow).
// BOARD.init(scene) · BOARD.sync(state) · BOARD.update(dt, t, cam) · BOARD.moveAlong(id, path, speed) → Promise
// BOARD.drawOverlay({ move, attack, path, targets, drops }) · BOARD.cursor(x, y) · BOARD.flash(id) · BOARD.remove(id)
// wymaga: lib/3d/three.js, pixel.js, mats.js (TEAMS), models/steam-army.js (buildSteamUnit), world.js (TW, TH, WORLD), fx.js
'use strict';
const LEAN = -.5;                                    // units lean back so the camera sees their side (sprite look)
const UNIT_BIAS = .55;                               // depth bias: a unit is drawn over its own tile's building/trees, still behind the row in front
const BOARD = (() => {
  const B = { views: new Map(), t: 0 };
  let scene;
  // ── tiny bitmap font (3×5) for badges ──────────────────────────────────────
  const GLYPH = {
    0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
    5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111',
  };
  function badgeCanvas(draw, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); return c; }
  const tex = {};
  function makeTextures() {
    // HP digit: 5×7 box (dark outline, light digit)
    for (let d = 1; d <= 9; d++) tex['hp' + d] = PIX.pixTex(badgeCanvas(g => {
      g.fillStyle = PAL.ink0; g.fillRect(0, 0, 5, 7); g.fillStyle = PAL.wht;
      const s = GLYPH[d]; for (let i = 0; i < 15; i++) if (s[i] === '1') g.fillRect(1 + i % 3, 1 + (i / 3 | 0), 1, 1);
    }, 5, 7));
    const icon = (rows, cols) => PIX.pixTex(badgeCanvas(g => rows.forEach((r, y) => [...r].forEach((ch, x) => { if (cols[ch]) { g.fillStyle = PAL[cols[ch]]; g.fillRect(x, y, 1, 1); } })), rows[0].length, rows.length));
    tex.cap = icon(['k......', 'kfff...', 'kffffk.', 'kffk...', 'k......', 'k......', 'kk.....'], { k: 'ink0', f: 'br4' });
    tex.fuel = icon(['.kkk.', 'krrrk', 'krwrk', 'krrrk', '.kkk.'], { k: 'ink0', r: 'rd3', w: 'wht' });
    tex.ammo = icon(['.k.k.', 'kbkbk', 'kbkbk', 'kbkbk', 'kkkkk'], { k: 'ink0', b: 'br3' });
    tex.cargo = icon(['kkkkk', 'kwwwk', 'kwkwk', 'kwwwk', 'kkkkk'], { k: 'ink0', w: 'gr4' });
    // cursor: 4 corner brackets around a 32×24 tile footprint, two pulse frames
    for (const f of [0, 1]) tex['cur' + f] = PIX.pixTex(badgeCanvas(g => {
      const w = 40, h = 32, o = f ? 0 : 1, L = 7;
      const corner = (x, y, sx, sy) => { g.fillStyle = PAL.ink0; g.fillRect(x - (sx < 0 ? 2 : 0), y - (sy < 0 ? 2 : 0), L * sx < 0 ? -L : L, 3); g.fillRect(x - (sx < 0 ? 2 : 0), y - (sy < 0 ? 2 : 0), 3, L);
        g.fillStyle = PAL.wht; };
      g.fillStyle = PAL.ink0;
      const seg = (x, y, w2, h2) => { g.fillStyle = PAL.ink0; g.fillRect(x - 1, y - 1, w2 + 2, h2 + 2); };
      const lines = [];
      for (const [cx, cy, sx, sy] of [[o, o, 1, 1], [w - 1 - o, o, -1, 1], [o, h - 1 - o, 1, -1], [w - 1 - o, h - 1 - o, -1, -1]]) {
        lines.push([sx > 0 ? cx : cx - L + 1, cy, L, 1], [cx, sy > 0 ? cy : cy - L + 1, 1, L]);
      }
      lines.forEach(l => seg(...l)); g.fillStyle = PAL.br5; lines.forEach(l => g.fillRect(...l));
    }, 40, 32));
  }
  function quad(t, w, h, order = 20) {
    const m = new T.Mesh(new T.PlaneGeometry(w / PIX.ppu, h / PIX.ppu), PIX.texMat(t, 0, { depthTest: false, depthWrite: false }));
    m.renderOrder = order; return m;
  }
  B.init = sc => {
    scene = sc; if (!tex.hp1) makeTextures();
    for (const id of B.views.keys()) B.remove(id);
    if (B.cur) { scene.remove(B.cur); B.cur.geometry.dispose(); B.cur.material.dispose(); }
    B.cur = quad(tex.cur0, 40, 32, 30); scene.add(B.cur); B.curPos = null; B.cur.visible = false;
  };
  const SHADOW = { rifle: .32, sapper: .36, scout: .5, tank: .7, dread: .86, mortar: .62, tesla: .66, wagon: .7, flak: .66, gunship: .7, ornith: .55 };
  function makeView(u) {
    const root = new T.Group(); scene.add(root);
    const lean = new T.Group(); lean.rotation.x = LEAN; root.add(lean);
    const model = buildSteamUnit(u.k, TEAMS[u.o]); PIX.bias(model, UNIT_BIAS); lean.add(model);
    const sh = new T.Mesh(new T.PlaneGeometry(SHADOW[u.k], SHADOW[u.k] * .55), PIX.shadowMat); sh.rotation.x = -Math.PI / 2; sh.renderOrder = 2; scene.add(sh);
    const badge = quad(tex.hp9, 5, 7, 21); scene.add(badge);
    const icon = quad(tex.cap, 7, 7, 21); scene.add(icon);
    const v = { id: u.id, k: u.k, o: u.o, root, lean, model, sh, badge, icon, x: u.x, y: u.y, fx: u.x, fy: u.y, face: u.o ? -1 : 1, moving: false, mode: -1, hp: 10, fly: model.userData.fly, nextPuff: Math.random() * 2 };
    B.views.set(u.id, v); place(v); return v;
  }
  function place(v) {
    const bob = v.fly ? [0, 1, 1, 0, -1, -1][Math.floor(B.t * 5 + v.id) % 6] / PIX.ppu : 0;
    PIX.snap(v.root, v.fx + .5, v.fly + bob, v.fy + .5);
    v.model.rotation.y = v.face > 0 ? 0 : Math.PI;
    PIX.snap(v.sh, v.fx + .5, .006, v.fy + .55);
    // badges at the bottom-right of the tile, on top of everything (screen-facing)
    PIX.snap(v.badge, v.fx + .5 + 11 / PIX.ppu, .02, v.fy + .5 + 4 / PIX.ppu / PIX.sin);
    PIX.snap(v.icon, v.fx + .5 - 11 / PIX.ppu, .02, v.fy + .5 + 4 / PIX.ppu / PIX.sin);
  }
  B.view = id => B.views.get(id);
  // Bring views in line with the state (new units, removed units, hp, greyed when acted, icons).
  B.sync = (S, cam) => {
    const all = new Set();
    for (const u of S.units) {
      all.add(u.id);
      const v = B.views.get(u.id) || makeView(u);
      if (!v.moving) { v.x = v.fx = u.x; v.y = v.fy = u.y; }
      const hp = Math.ceil(u.hp / 10);
      v.hp = hp; v.badge.visible = hp < 10; if (hp < 10) v.badge.material.uniforms.map.value = tex['hp' + Math.max(1, hp)];
      const mode = u.done && S.cur === u.o ? 1 : 0;
      if (mode !== v.mode && !v.flashT) { PIX.setMode(v.model, mode); v.mode = mode; }
      const D = CORE.D.UNITS[u.k], prop = CORE.propAt(S, u.x, u.y);
      let ic = null;
      if (prop && prop.cb === u.id) ic = 'cap'; else if (u.cargo) ic = 'cargo';
      else if (u.fuel <= Math.max(5, D.fuel * .2) || (D.cls === 'air' && u.fuel <= CORE.burnOf(S, u) * 2)) ic = 'fuel';
      else if (D.ammo && u.ammo === 0) ic = 'ammo';
      v.ic = ic; v.icon.visible = !!ic; if (ic) v.icon.material.uniforms.map.value = tex[ic];
      place(v);
    }
    for (const [id, v] of B.views) if (!all.has(id) && !v.dying) B.remove(id);
  };
  B.remove = id => { const v = B.views.get(id); if (!v) return; scene.remove(v.root, v.sh, v.badge, v.icon);
    v.root.traverse(obj => { if (obj.geometry) obj.geometry.dispose(); });
    for (const obj of [v.sh, v.badge, v.icon]) obj.geometry.dispose();
    v.badge.material.dispose(); v.icon.material.dispose(); B.views.delete(id);
    if (v.done) v.done(); };
  B.flash = (id, t = .25) => { const v = B.views.get(id); if (!v) return; PIX.setMode(v.model, 2); v.flashT = t; };
  // Walk a unit along a path, one whole art pixel at a time (positions are snapped every frame).
  B.moveAlong = (id, path, speed = 5) => new Promise(res => {
    const v = B.views.get(id); if (!v || path.length < 2) { res(); return; }
    SFX.play('move', v.k, (path.length - 1) / speed);
    v.moving = true; v.path = path; v.seg = 0; v.segT = 0; v.speed = speed; v.done = res;
  });
  B.snapTo = (id, x, y) => { const v = B.views.get(id); if (!v) return; v.moving = false; v.x = v.fx = x; v.y = v.fy = y; place(v); };
  B.cursor = (x, y, show = true) => { B.curPos = show ? [x, y] : null; B.cur.visible = show; };
  B.update = (dt, t, cam) => {
    B.t = t;
    for (const v of B.views.values()) {
      if (v.moving) {
        v.segT += dt * v.speed;
        while (v.segT >= 1 && v.seg < v.path.length - 1) { v.segT -= 1; v.seg++; }
        if (v.seg >= v.path.length - 1) { const e = v.path[v.path.length - 1]; v.fx = v.x = e[0]; v.fy = v.y = e[1]; v.moving = false; const d = v.done; v.done = null; d && d(); }
        else {
          const a = v.path[v.seg], b = v.path[v.seg + 1];
          v.fx = a[0] + (b[0] - a[0]) * v.segT; v.fy = a[1] + (b[1] - a[1]) * v.segT;
          if (b[0] !== a[0]) v.face = b[0] > a[0] ? 1 : -1;
          if (!v.fly && Math.random() < dt * 10) FX.dust(v.fx + .5, v.fy + .6, 1);
        }
      }
      if (v.flashT) { v.flashT -= dt; if (v.flashT <= 0) { v.flashT = 0; PIX.setMode(v.model, Math.max(0, v.mode)); } }
      v.model.userData.anim(t, v.moving);
      // exhaust puffs from stacks: stepped, more when moving
      v.nextPuff -= dt * (v.moving ? 3 : 1);
      if (v.nextPuff <= 0 && v.model.userData.smoke.length) {
        v.nextPuff = 1.1 + Math.random() * .8;
        for (const s of v.model.userData.smoke) { const p = s.clone(); v.model.localToWorld(p); FX.puff(p.x, p.y, p.z, v.k === 'dread' || v.k === 'tank' ? 'smoke' : 'steam'); }
      }
      if (v.model.userData.spark && Math.random() < dt * 1.5) { const p = v.model.userData.spark.clone(); v.model.localToWorld(p); FX.sparks(p.x, p.y, p.z, 3, 'bolt'); }
      place(v);
      for (const q of [v.badge, v.icon]) q.quaternion.copy(cam.quaternion);
    }
    if (B.curPos) {
      B.cur.material.uniforms.map.value = tex['cur' + (Math.floor(t * 3) % 2)];
      B.cur.quaternion.copy(cam.quaternion);
      PIX.snap(B.cur, B.curPos[0] + .5, .01, B.curPos[1] + .5);
    }
  };

  // ── ground overlay: ranges and the movement arrow ──────────────────────────
  // o: { move:Set('x,y'), attack:Set, targets:[[x,y]], drops:[[x,y]], path:[[x,y],…], pulse:0|1 }
  B.drawOverlay = (o = {}) => {
    const ov = WORLD.overlay; if (!ov) return; const g = ov.g;
    g.clearRect(0, 0, ov.cv.width, ov.cv.height);
    const fill = (set, a, b, pulse, c) => {
      for (const k of set) {
        const [x, y] = k.split(',').map(Number), px = x * TW, py = y * TH;
        if (a) { g.fillStyle = a; g.fillRect(px + 1, py + 1, TW - 2, TH - 2); }
        g.fillStyle = b; g.fillRect(px + 1, py + 1, TW - 2, 1); g.fillRect(px + 1, py + 1, 1, TH - 2);
        g.fillRect(px + 1, py + TH - 2, TW - 2, 1); g.fillRect(px + TW - 2, py + 1, 1, TH - 2);
        // checker dither (pixel-art "transparency"); shifts by one pixel on the pulse frame
        g.fillStyle = c; for (let yy = 2; yy < TH - 2; yy++) for (let xx = 2 + ((yy + (pulse ? 1 : 0)) & 1); xx < TW - 2; xx += 2) g.fillRect(px + xx, py + yy, 1, 1);
      }
    };
    if (o.move) fill(o.move, 'rgba(74,136,216,.22)', PAL.bl4, o.pulse, PAL.bl3);
    if (o.attack) fill(o.attack, 'rgba(216,65,58,.2)', PAL.rd4, o.pulse, PAL.rd3);
    if (o.drops) fill(new Set(o.drops.map(d => d.join())), 'rgba(147,184,71,.2)', PAL.gr5, o.pulse, PAL.gr4);
    if (o.targets) for (const [x, y] of o.targets) {
      const px = x * TW, py = y * TH; g.fillStyle = o.pulse ? PAL.rd4 : PAL.rd3;
      g.fillRect(px, py, TW, 2); g.fillRect(px, py + TH - 2, TW, 2); g.fillRect(px, py, 2, TH); g.fillRect(px + TW - 2, py, 2, TH);
    }
    if (o.path && o.path.length > 1) drawArrow(g, o.path);
    ov.tex.needsUpdate = true;
  };
  function drawArrow(g, path) {
    const c = p => [p[0] * TW + TW / 2, p[1] * TH + TH / 2];
    const seg = (a, b, w, col) => { const [ax, ay] = c(a), [bx, by] = c(b); g.fillStyle = col;
      g.fillRect(Math.min(ax, bx) - w / 2, Math.min(ay, by) - w / 2, Math.abs(bx - ax) + w, Math.abs(by - ay) + w); };
    for (let i = 0; i < path.length - 1; i++) seg(path[i], path[i + 1], 8, PAL.ink0);
    for (let i = 0; i < path.length - 1; i++) seg(path[i], path[i + 1], 4, PAL.br4);
    for (let i = 0; i < path.length - 1; i++) seg(path[i], path[i + 1], 2, PAL.br5);
    // arrow head pointing along the last step
    const a = path[path.length - 2], b = path[path.length - 1], [bx, by] = c(b), dx = Math.sign(b[0] - a[0]), dy = Math.sign(b[1] - a[1]);
    for (const [col, grow] of [[PAL.ink0, 2], [PAL.br4, 0]]) {
      g.fillStyle = col;
      for (let i = 0; i < 7 + grow; i++) {
        const half = 7 + grow - i;
        if (dx) g.fillRect(bx + dx * (i - 3 - grow / 2) - (dx < 0 ? 1 : 0), by - half, 1, half * 2);
        else g.fillRect(bx - half, by + dy * (i - 3 - grow / 2) - (dy < 0 ? 1 : 0), half * 2, 1);
      }
    }
  }
  return B;
})();
