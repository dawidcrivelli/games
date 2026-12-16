// Brass & Steam Tactics — rules engine. Pure and deterministic: no DOM, no three.js, no Math.random.
// GameState is plain JSON; every change goes through a Command (see `validate` / `exec`).
// Same start state + same command log → same final state (and the same `hash`): this drives
// replays, saves, the AI worker and online sync.
// stCore(stData()) → CORE  (one function, so the AI Worker can be built from its source text)
//
// Commands:
//   { t:'act', id, path:[[x,y],…], a:'wait'|'fire'|'capture'|'load'|'unload'|'supply', tx, ty }
//        path[0] is the unit's tile; tx,ty = target (fire) or drop tile (unload)
//   { t:'build', x, y, k }     { t:'power' }     { t:'end' }     { t:'resign', p }
// wymaga: stData (data.js)
'use strict';
function stCore(D) {
  const { TERRAIN, TCHAR, UNITS, DMG, COS, RULES: R } = D;
  const disp = hp => Math.ceil(hp / 10);                       // shown HP 1–10
  const dist = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
  const clone = s => JSON.parse(JSON.stringify(s));

  // ── Seeded RNG (mulberry32), state kept in s.rng ─────────────────────────────
  function rand(s) {
    let t = s.rng = (s.rng + 0x6D2B79F5) | 0;
    t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  const randInt = (s, n) => Math.floor(rand(s) * (n + 1));     // 0..n

  // ── Lookups ───────────────────────────────────────────────────────────────────
  const inside = (s, x, y) => x >= 0 && y >= 0 && x < s.w && y < s.h;
  const tAt = (s, x, y) => TCHAR[s.rows[y][x]];
  const propAt = (s, x, y) => s.props.find(p => p.x === x && p.y === y) || null;
  const unitAt = (s, x, y) => s.units.find(u => u.x === x && u.y === y) || null;
  const unitById = (s, id) => s.units.find(u => u.id === id) || null;
  const unitsOf = (s, o) => s.units.filter(u => u.o === o);
  const co = (s, o) => COS[s.pl[o].co];
  const U = u => UNITS[u.k];
  const isAir = u => U(u).cls === 'air';
  const isIndirect = u => U(u).rng[0] > 1;
  const isDirect = u => U(u).rng[0] === 1;
  function occGrid(s) {                                         // tile index → unit (or undefined)
    const g = new Array(s.w * s.h);
    for (const u of s.units) g[u.y * s.w + u.x] = u;
    return g;
  }

  // ── Commander effects ────────────────────────────────────────────────────────
  function atkMod(s, a) {
    const c = co(s, a.o), p = s.pl[a.o], u = U(a); let m = 0;
    if (c.passive.atkDirect && u.cls !== 'air' && isDirect(a)) m += c.passive.atkDirect;
    if (c.passive.atkAir && u.cls === 'air') m += c.passive.atkAir;
    if (c.passive.atkIndirect && isIndirect(a)) m += c.passive.atkIndirect;
    if (c.passive.atk) m += c.passive.atk;
    if (p.od) { if (c.od.atk) m += c.od.atk; if (c.od.atkIndirect && isIndirect(a)) m += c.od.atkIndirect; }
    return m;
  }
  function defMod(s, d) {
    const c = co(s, d.o), p = s.pl[d.o]; let m = c.passive.def || 0;
    if (p.od && c.od.def) m += c.od.def;
    return m;
  }
  const moveOf = (s, u) => U(u).move + (s.pl[u.o].od && co(s, u.o).od.move || 0);
  function rangeOf(s, u) {
    const r = U(u).rng; let max = r[1];
    const c = co(s, u.o);
    if (r[0] > 1) max += (c.passive.range || 0) + (s.pl[u.o].od && c.od.range || 0);
    return [r[0], max];
  }
  const burnOf = (s, u) => Math.max(1, (U(u).burn || 0) - (co(s, u.o).passive.burn || 0));

  // ── Movement ─────────────────────────────────────────────────────────────────
  const moveCost = (u, t) => TERRAIN[t].cost[U(u).mt] || 0;
  const canLoad = (carrier, u) => !!carrier && carrier.o === u.o && !!U(carrier).carry && !carrier.cargo && U(u).cls === 'inf' && carrier !== u;
  // Dijkstra over movement points (≤ move and ≤ fuel). Allies can be passed through, enemies block.
  // Returns { cost: Int16Array (−1 = unreachable), prev: Int32Array } indexed by y*w+x.
  function reach(s, u, occ) {
    occ = occ || occGrid(s);
    const n = s.w * s.h, cost = new Int16Array(n).fill(-1), prev = new Int32Array(n).fill(-1);
    const mp = Math.min(moveOf(s, u), u.fuel);
    const start = u.y * s.w + u.x; cost[start] = 0;
    const open = [start];
    while (open.length) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (cost[open[i]] < cost[open[bi]]) bi = i;
      const cur = open[bi]; open[bi] = open[open.length - 1]; open.pop();
      const cx = cur % s.w, cy = (cur - cx) / s.w;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = cx + dx, y = cy + dy; if (!inside(s, x, y)) continue;
        const c = moveCost(u, tAt(s, x, y)); if (!c) continue;
        const i = y * s.w + x, nc = cost[cur] + c; if (nc > mp) continue;
        const o = occ[i]; if (o && o.o !== u.o) continue;
        if (cost[i] === -1 || nc < cost[i]) { if (cost[i] === -1) open.push(i); cost[i] = nc; prev[i] = cur; }
      }
    }
    return { cost, prev };
  }
  // Tiles where the unit may end its move (empty, its own tile, or a wagon to board).
  function canStop(s, u, x, y, occ) {
    const o = (occ || occGrid(s))[y * s.w + x];
    return !o || o === u || canLoad(o, u);
  }
  function pathTo(s, r, x, y) {
    const out = []; let i = y * s.w + x;
    if (r.cost[i] < 0) return null;
    while (i >= 0) { out.unshift([i % s.w, (i / s.w) | 0]); i = r.prev[i]; }
    return out;
  }
  function pathCost(s, u, path) {
    let c = 0;
    for (let i = 1; i < path.length; i++) c += moveCost(u, tAt(s, path[i][0], path[i][1]));
    return c;
  }

  // ── Combat ───────────────────────────────────────────────────────────────────
  function weapon(a, d) {
    const t = DMG[a.k];
    if (t.P && t.P[d.k] != null && a.ammo > 0) return { w: 'P', base: t.P[d.k] };
    if (t.S && t.S[d.k] != null) return { w: 'S', base: t.S[d.k] };
    return null;
  }
  // Damage in internal HP (0–100+). luck: 0..R.luck (seeded at fire time, R.luck/2 for previews).
  function calcDamage(s, a, d, dx, dy, luck, aHp) {
    const w = weapon(a, d); if (!w) return -1;
    const stars = isAir(d) ? 0 : TERRAIN[tAt(s, dx, dy)].def;
    const v = (w.base * (100 + atkMod(s, a)) / 100 + luck) * disp(aHp ?? a.hp) / 10
      * (100 - R.starCut * stars) / 100 * 100 / (100 + defMod(s, d));
    return Math.max(0, Math.floor(v));
  }
  // Preview of an attack from (ax,ay) without luck: { dmg, counter } in internal HP (counter −1 = none).
  function expDamage(s, a, ax, ay, d) {
    const dmg = calcDamage(s, a, d, d.x, d.y, R.luck / 2);
    let counter = -1;
    const left = d.hp - dmg;
    if (dmg >= 0 && left > 0 && dist(ax, ay, d.x, d.y) === 1 && isDirect(d) && weapon(d, a)) {
      counter = calcDamage(s, d, a, ax, ay, R.luck / 2, left);
    }
    return { dmg, counter };
  }
  // Enemies the unit could fire at standing on (x,y). moved: has it moved this command?
  function targetsFrom(s, u, x, y, moved) {
    if (U(u).rng[1] === 0 || (moved && isIndirect(u))) return [];
    const [mn, mx] = rangeOf(s, u);
    return s.units.filter(d => d.o !== u.o && dist(x, y, d.x, d.y) >= mn && dist(x, y, d.x, d.y) <= mx && weapon(u, d));
  }

  // Actions available after moving `u` along `path` (UI action menu and AI share this).
  function actionsAt(s, u, path, occ) {
    occ = occ || occGrid(s);
    const [x, y] = path[path.length - 1], moved = path.length > 1, here = occ[y * s.w + x];
    if (here && here !== u) return canLoad(here, u) ? { load: true } : {};
    const out = { wait: true }, tg = targetsFrom(s, u, x, y, moved);
    if (tg.length) out.fire = tg;
    const p = propAt(s, x, y);
    if (p && U(u).capture && p.o !== u.o) out.capture = true;
    if (U(u).supply && s.units.some(o => o.o === u.o && o !== u && dist(o.x, o.y, x, y) === 1)) out.supply = true;
    if (u.cargo) {
      const drops = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy]).filter(([tx, ty]) =>
        inside(s, tx, ty) && moveCost(u.cargo, tAt(s, tx, ty)) > 0 && (!occ[ty * s.w + tx] || occ[ty * s.w + tx] === u));
      if (drops.length) out.unload = drops;
    }
    return out;
  }

  // ── Validation ───────────────────────────────────────────────────────────────
  // Returns null when the command is legal for player `by` (defaults to the current player), else a reason.
  function validate(s, c, by) {
    if (s.win) return 'game over';
    if (by == null) by = s.cur;
    if (c.t === 'resign') return c.p === 0 || c.p === 1 ? null : 'bad player';
    if (by !== s.cur) return 'not your turn';
    if (c.t === 'end') return null;
    if (c.t === 'power') {
      const p = s.pl[s.cur];
      return p.od ? 'already active' : p.charge < co(s, s.cur).charge ? 'not charged' : null;
    }
    if (c.t === 'build') {
      const p = propAt(s, c.x, c.y), def = UNITS[c.k];
      if (!p || p.o !== s.cur) return 'not your building';
      const kind = TERRAIN[p.k].build; if (!kind || !def) return 'cannot build here';
      if ((kind === 'air') !== (def.cls === 'air')) return 'wrong building';
      if (unitAt(s, c.x, c.y)) return 'tile occupied';
      if (s.pl[s.cur].funds < def.cost) return 'not enough funds';
      return null;
    }
    if (c.t !== 'act') return 'unknown command';
    const u = unitById(s, c.id);
    if (!u || u.o !== s.cur) return 'no such unit';
    if (u.done) return 'unit already acted';
    const path = c.path;
    if (!Array.isArray(path) || !path.length || path[0][0] !== u.x || path[0][1] !== u.y) return 'bad path start';
    const occ = occGrid(s);
    for (let i = 1; i < path.length; i++) {
      const [x, y] = path[i], [px, py] = path[i - 1];
      if (!inside(s, x, y) || dist(x, y, px, py) !== 1) return 'bad path';
      if (!moveCost(u, tAt(s, x, y))) return 'impassable';
      const o = occ[y * s.w + x]; if (o && o.o !== u.o) return 'blocked';
    }
    if (pathCost(s, u, path) > Math.min(moveOf(s, u), u.fuel)) return 'too far';
    const [ex, ey] = path[path.length - 1];
    if (!canStop(s, u, ex, ey, occ)) return 'tile occupied';
    const acts = actionsAt(s, u, path, occ);
    switch (c.a) {
      case 'wait': case 'capture': case 'supply': case 'load': return acts[c.a] ? null : 'cannot ' + c.a;
      case 'fire': return acts.fire && acts.fire.some(d => d.x === c.tx && d.y === c.ty) ? null : 'no target';
      case 'unload': return acts.unload && acts.unload.some(([x, y]) => x === c.tx && y === c.ty) ? null : 'cannot unload';
    }
    return 'unknown action';
  }

  // ── Execution ────────────────────────────────────────────────────────────────
  // exec mutates s, returns a list of events (for animation). Throws on an illegal command.
  function exec(s, c, by) {
    const err = validate(s, c, by); if (err) throw new Error(err + ' ' + JSON.stringify(c));
    const ev = [];
    s.n = (s.n || 0) + 1;
    if (c.t === 'resign') { setWin(s, 1 - c.p, 'resign', ev); return ev; }
    if (c.t === 'end') { beginTurn(s, ev); return ev; }
    if (c.t === 'power') { power(s, ev); return ev; }
    if (c.t === 'build') {
      const d = UNITS[c.k], u = { id: s.nid++, k: c.k, o: s.cur, x: c.x, y: c.y, hp: R.hp, ammo: d.ammo, fuel: d.fuel, done: true, cargo: null };
      s.pl[s.cur].funds -= d.cost; s.pl[s.cur].had = true; s.units.push(u);
      ev.push({ e: 'build', id: u.id, k: c.k, x: c.x, y: c.y, o: s.cur });
      return ev;
    }
    const u = unitById(s, c.id), path = c.path, [ex, ey] = path[path.length - 1];
    if (path.length > 1) {
      const from = propAt(s, u.x, u.y); if (from && from.cb === u.id) { from.cp = R.capture; from.cb = 0; }   // leaving resets capture
      u.fuel -= path.length - 1;
      ev.push({ e: 'move', id: u.id, path });
    }
    if (c.a === 'load') {
      const w = unitAt(s, ex, ey);
      s.units.splice(s.units.indexOf(u), 1); u.x = ex; u.y = ey; u.done = true; w.cargo = u;
      ev.push({ e: 'load', id: u.id, into: w.id });
      return ev;
    }
    u.x = ex; u.y = ey; u.done = true;
    if (u.cargo) { u.cargo.x = ex; u.cargo.y = ey; }
    if (c.a === 'capture') {
      const p = propAt(s, ex, ey);
      if (p.cb !== u.id) { p.cp = R.capture; p.cb = u.id; }
      p.cp -= disp(u.hp);
      if (p.cp <= 0) {
        const was = p.o; p.o = u.o; p.cp = R.capture; p.cb = 0;
        ev.push({ e: 'capture', id: u.id, x: ex, y: ey, cp: 0, o: u.o, was, done: true });
        if (p.k === 'hq' && was >= 0) setWin(s, u.o, 'hq', ev);
      } else ev.push({ e: 'capture', id: u.id, x: ex, y: ey, cp: p.cp, o: p.o });
    } else if (c.a === 'supply') {
      const ids = [];
      for (const o of s.units) if (o.o === u.o && o !== u && dist(o.x, o.y, ex, ey) === 1) { refill(o); ids.push(o.id); }
      ev.push({ e: 'supply', id: u.id, ids });
    } else if (c.a === 'unload') {
      const g = u.cargo; u.cargo = null; g.x = c.tx; g.y = c.ty; g.done = true; s.units.push(g);
      ev.push({ e: 'unload', id: u.id, cargo: g.id, x: c.tx, y: c.ty });
    } else if (c.a === 'fire') fire(s, u, unitAt(s, c.tx, c.ty), ev);
    else ev.push({ e: 'wait', id: u.id });
    return ev;
  }
  const refill = u => { u.ammo = U(u).ammo; u.fuel = U(u).fuel; };

  function addCharge(s, a, d, dmg) {
    const v = Math.min(dmg, d.hp) / 100 * U(d).cost / 1000;
    const pa = s.pl[a.o], pd = s.pl[d.o];
    if (!pa.od) pa.charge = Math.min(co(s, a.o).charge, pa.charge + v * R.chargeDealt);
    if (!pd.od) pd.charge = Math.min(co(s, d.o).charge, pd.charge + v * R.chargeTaken);
  }
  function fire(s, a, d, ev) {
    const w = weapon(a, d), dmg = Math.min(d.hp, calcDamage(s, a, d, d.x, d.y, randInt(s, R.luck)));
    if (w.w === 'P') a.ammo--;
    addCharge(s, a, d, dmg);
    d.hp = Math.max(0, d.hp - dmg);
    const e = { e: 'fire', id: a.id, k: a.k, tid: d.id, tk: d.k, dmg, hp: d.hp, w: w.w, counter: null, from: [a.x, a.y], to: [d.x, d.y] };
    ev.push(e);
    if (d.hp <= 0) { destroy(s, d, ev, 'shot'); return; }
    if (dist(a.x, a.y, d.x, d.y) === 1 && isDirect(d) && weapon(d, a)) {
      const cw = weapon(d, a), cd = Math.min(a.hp, calcDamage(s, d, a, a.x, a.y, randInt(s, R.luck)));
      if (cw.w === 'P') d.ammo--;
      addCharge(s, d, a, cd);
      a.hp = Math.max(0, a.hp - cd);
      e.counter = { dmg: cd, hp: a.hp, w: cw.w };
      if (a.hp <= 0) destroy(s, a, ev, 'shot');
    }
  }
  function destroy(s, u, ev, why) {
    const i = s.units.indexOf(u); if (i >= 0) s.units.splice(i, 1);
    const p = propAt(s, u.x, u.y); if (p && p.cb === u.id) { p.cp = R.capture; p.cb = 0; }
    ev.push({ e: 'destroy', id: u.id, k: u.k, o: u.o, x: u.x, y: u.y, why, cargo: u.cargo ? u.cargo.id : 0 });
    if (!s.win && s.pl[u.o].had && !s.units.some(o => o.o === u.o)) setWin(s, 1 - u.o, 'rout', ev);
  }
  function setWin(s, p, why, ev) { if (s.win) return; s.win = { p, why }; ev.push({ e: 'win', p, why }); }

  function power(s, ev) {
    const o = s.cur, p = s.pl[o], c = co(s, o);
    p.od = true; p.charge = 0; p.ods = (p.ods || 0) + 1;
    const e = { e: 'power', o, co: p.co, hits: [] }; ev.push(e);
    if (c.od.zap) for (const u of s.units) if (u.o !== o) { const nh = Math.max(1, u.hp - c.od.zap); e.hits.push({ id: u.id, dmg: u.hp - nh, hp: nh }); u.hp = nh; }
    if (c.od.heal) for (const u of s.units) if (u.o === o) { const nh = Math.min(R.hp, u.hp + c.od.heal); e.hits.push({ id: u.id, dmg: u.hp - nh, hp: nh }); u.hp = nh; }
    if (c.od.refresh) for (const u of s.units) if (u.o === o) { u.done = false; if (isAir(u)) refill(u); }
  }

  // bonus: per-player income percentage (the Hard computer opponent gets one; 0 otherwise)
  function income(s, o) { const b = s.pl[o].bonus || 0; return Math.round(s.props.reduce((a, p) => a + (p.o === o ? TERRAIN[p.k].income : 0), 0) * (100 + b) / 100); }
  function beginTurn(s, ev) {
    s.cur = 1 - s.cur; if (s.cur === 0) s.day++;
    const o = s.cur, p = s.pl[o];
    p.od = false;
    const inc = income(s, o); p.funds += inc;
    ev.push({ e: 'turn', o, day: s.day, income: inc });
    for (const u of unitsOf(s, o)) {
      u.done = false;
      if (isAir(u)) {
        u.fuel -= burnOf(s, u);
        if (u.fuel <= 0) { ev.push({ e: 'crash', id: u.id }); destroy(s, u, ev, 'fuel'); if (s.win) return; continue; }
      }
      const prop = propAt(s, u.x, u.y);
      if (prop && prop.o === o && (prop.k === 'dock') === isAir(u)) {   // ground units heal in cities/factories/HQ, air units at docks
        refill(u);
        if (u.hp < R.hp) {
          const want = Math.min(R.repair, R.hp - u.hp), per = U(u).cost / R.hp;
          const can = Math.min(want, Math.floor(p.funds / per));
          if (can > 0) { u.hp += can; p.funds -= Math.ceil(can * per); ev.push({ e: 'repair', id: u.id, hp: u.hp, paid: Math.ceil(can * per) }); }
        }
      }
    }
    for (const w of unitsOf(s, o)) if (U(w).supply) for (const u of unitsOf(s, o)) if (u !== w && dist(u.x, u.y, w.x, w.y) === 1) refill(u);
    if (s.day > R.maxDays && !s.win) {
      const v = [0, 1].map(i => s.props.filter(q => q.o === i).length);
      setWin(s, v[1] > v[0] ? 1 : 0, 'time', ev);
    }
  }

  // ── Setup ────────────────────────────────────────────────────────────────────
  // map: { id, name, w, h, rows:[string], props:[{x,y,o}] (owned buildings; others neutral), units:[{k,x,y,o}], funds:[a,b] }
  // opt: { seed, cos:[id,id], funds }
  function newGame(map, opt = {}) {
    if (map.rows.length !== map.h || map.rows.some(r => r.length !== map.w)) throw new Error('bad map size ' + map.id);
    const props = [];
    map.rows.forEach((r, y) => [...r].forEach((ch, x) => {
      const k = TCHAR[ch]; if (!k) throw new Error(`bad tile '${ch}' in ${map.id}`);
      if (TERRAIN[k].prop) { const own = (map.props || []).find(p => p.x === x && p.y === y); props.push({ x, y, k, o: own ? own.o : -1, cp: R.capture, cb: 0 }); }
    }));
    const cos = opt.cos || ['cogsworth', 'grimsteel'];
    const s = {
      v: 1, map: map.id, w: map.w, h: map.h, rows: map.rows.slice(), props, units: [],
      pl: [0, 1].map(i => ({ co: cos[i], fac: COS[cos[i]].fac, funds: (opt.funds || map.funds || [0, 0])[i], charge: 0, od: false, had: false, bonus: (opt.bonus || [0, 0])[i] })),
      cur: 0, day: 1, rng: (opt.seed >>> 0) || 1, nid: 1, win: null, n: 0,
    };
    for (const m of map.units || []) {
      const d = UNITS[m.k]; s.units.push({ id: s.nid++, k: m.k, o: m.o, x: m.x, y: m.y, hp: m.hp || R.hp, ammo: d.ammo, fuel: d.fuel, done: false, cargo: null });
      s.pl[m.o].had = true;
    }
    s.pl[0].funds += income(s, 0);                 // the first player collects day-1 income like every later turn start
    return s;
  }

  // FNV-1a over the canonical JSON (key order is fixed by construction) — compared by both peers each turn.
  function hash(s) {
    const str = JSON.stringify(s); let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(16).padStart(8, '0');
  }
  // Pure wrapper: returns a new state, leaves the input untouched.
  function step(s, c, by) { const n = clone(s); const ev = exec(n, c, by); return { state: n, events: ev }; }
  const buildable = (s, p) => { const kind = TERRAIN[p.k].build; return kind ? D.ORDER.filter(k => (UNITS[k].cls === 'air') === (kind === 'air')) : []; };

  return { D, R, disp, dist, clone, rand, inside, tAt, propAt, unitAt, unitById, unitsOf, occGrid, co, isAir, isIndirect, isDirect,
    atkMod, defMod, moveOf, rangeOf, burnOf, moveCost, canLoad, reach, canStop, pathTo, pathCost, weapon, calcDamage, expDamage,
    targetsFrom, actionsAt, validate, exec, step, newGame, hash, income, buildable };
}
