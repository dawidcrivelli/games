// Brass & Steam Tactics — computer opponent. Heuristic, scoring-based; runs inside a Web Worker (built from this
// function's source text), so it uses only the rules engine (CORE) and plain data.
// stAI(CORE) → { planTurn(state, { level: 'easy' | 'normal' | 'hard' }) → [commands for the whole turn, ending with 'end'] }
// Scores are in "funds": damage dealt/taken is valued by unit cost, captures by building value.
//  • attacks: expected damage dealt − expected counter damage, kill bonus, bonus for stopping captures / HQ threats
//  • infantry walk to buildings worth capturing (distance fields), indirect units keep out of enemy reach
//  • HQ defence: enemies near the HQ pull units back and become priority targets
//  • builds: counters the enemy mix, keeps enough infantry, caps artillery share
//  • easy: noisy scores, random slips and purchases · normal and hard: greedy per unit; hard also earns +15% income
//    (set by the game through newGame's bonus). Rollouts over unit orders were tried and played worse (DECISIONS.md).
//  • aggression rises with the day count and with a material lead, so games end
// wymaga: stCore (core.js) — no DOM
'use strict';
function stAI(C) {
  const { D } = C, U = D.UNITS, INF = 1e9;
  const PROPV = { hq: 30000, factory: 7000, dock: 5000, city: 3500 };

  // multi-source Dijkstra over terrain only (units ignored) for movement type mt → Float64Array of costs
  function field(s, mt, sources) {
    const n = s.w * s.h, d = new Float64Array(n).fill(INF), q = [];
    for (const [x, y, c0] of sources) { const i = y * s.w + x; if ((c0 || 0) < d[i]) { d[i] = c0 || 0; q.push(i); } }
    while (q.length) {
      let bi = 0; for (let i = 1; i < q.length; i++) if (d[q[i]] < d[q[bi]]) bi = i;
      const cur = q[bi]; q[bi] = q[q.length - 1]; q.pop();
      const cx = cur % s.w, cy = (cur - cx) / s.w;
      // cost of entering cur from a neighbour = cost of cur's terrain (symmetric enough for guidance)
      const step = D.TERRAIN[C.tAt(s, cx, cy)].cost[mt] || 0; if (!step && d[cur] > 0) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = cx + dx, y = cy + dy; if (!C.inside(s, x, y)) continue;
        const c = D.TERRAIN[C.tAt(s, x, y)].cost[mt]; if (!c) continue;
        const i = y * s.w + x, nd = d[cur] + c;
        if (nd < d[i]) { if (d[i] === INF) q.push(i); d[i] = nd; }
      }
    }
    return d;
  }
  function rngFor(s) { let a = (s.rng ^ (s.day * 2654435761) ^ (s.n * 40503)) | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, a | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // Everything the per-unit evaluation needs about the current turn (recomputed after each executed command).
  function context(s, me) {
    const foe = 1 - me, cx = { me, foe, f: {} };
    cx.myHQ = s.props.find(p => p.k === 'hq' && p.o === me);
    cx.foeHQ = s.props.find(p => p.k === 'hq' && p.o === foe);
    const foes = s.units.filter(u => u.o === foe);
    // threat: for every tile, the enemies able to hit it next turn (direct: reach + 1, indirect: range from where they stand)
    const occ = C.occGrid(s);
    cx.threat = new Array(s.w * s.h); for (let i = 0; i < cx.threat.length; i++) cx.threat[i] = [];
    for (const e of foes) {
      const [mn, mx] = C.rangeOf(s, e); if (!mx) continue;
      if (mn > 1) {
        for (let y = Math.max(0, e.y - mx); y <= Math.min(s.h - 1, e.y + mx); y++) for (let x = Math.max(0, e.x - mx); x <= Math.min(s.w - 1, e.x + mx); x++) {
          const d = Math.abs(x - e.x) + Math.abs(y - e.y); if (d >= mn && d <= mx) cx.threat[y * s.w + x].push(e);
        }
      } else {
        const ghost = { ...e, fuel: U[e.k].fuel };                 // assume it will be resupplied
        const r = C.reach(s, ghost, occ), seen = new Uint8Array(s.w * s.h);
        for (let i = 0; i < r.cost.length; i++) if (r.cost[i] >= 0) {
          const x = i % s.w, y = (i / s.w) | 0;
          for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (C.inside(s, X, Y) && !seen[Y * s.w + X]) { seen[Y * s.w + X] = 1; cx.threat[Y * s.w + X].push(e); } }
        }
      }
    }
    // HQ danger: enemy ground units within 7 tiles of our HQ, or someone capturing it
    cx.hqDanger = 0;
    if (cx.myHQ) for (const e of foes) { const d = C.dist(e.x, e.y, cx.myHQ.x, cx.myHQ.y); if (d <= 7 && U[e.k].cls !== 'air') cx.hqDanger += (8 - d) * (U[e.k].capture ? 2 : 1); }
    if (cx.myHQ && cx.myHQ.cb) cx.hqDanger += 30;
    // closing the game: aggression grows with the day count and with a material lead
    const worth = us => us.reduce((a, u) => a + U[u.k].cost * u.hp / 100, 0);
    cx.dom = (worth(s.units.filter(u => u.o === me)) + 1000) / (worth(foes) + 1000);
    cx.agg = Math.min(2.2, Math.max(1, 1 + (s.day - 14) / 18)) * (cx.dom > 1.6 ? 1.5 : 1) * (cx.dom > 3 ? 1.3 : 1);
    // distance fields per movement type
    const targets = s.props.filter(p => p.o !== me).map(p => [p.x, p.y, p.k === 'hq' ? 0 : p.k === 'factory' ? 1 : 2]);
    for (const mt of D.MT) {
      cx.f[mt] = {
        props: field(s, mt, targets),
        foes: field(s, mt, foes.map(e => [e.x, e.y])),
        hq: cx.myHQ ? field(s, mt, [[cx.myHQ.x, cx.myHQ.y]]) : null,
        foeHQ: cx.foeHQ ? field(s, mt, [[cx.foeHQ.x, cx.foeHQ.y]]) : null,
        docks: field(s, mt, s.props.filter(p => p.k === 'dock' && p.o === me).map(p => [p.x, p.y])),
        mine: field(s, mt, s.units.filter(u => u.o === me).map(u => [u.x, u.y])),
      };
    }
    return cx;
  }
  const hpOf = u => Math.ceil(u.hp / 10);
  // expected damage the enemies covering tile i would do to unit u standing there (in internal HP)
  function threatAt(s, cx, u, x, y) {
    let sum = 0;
    for (const e of cx.threat[y * s.w + x]) {
      const w = C.weapon(e, u); if (!w) continue;
      const stars = C.isAir(u) ? 0 : D.TERRAIN[C.tAt(s, x, y)].def;
      sum += w.base * hpOf(e) / 10 * (100 - D.RULES.starCut * stars) / 100;
    }
    return Math.min(u.hp, sum);
  }
  // Strategic value of standing on (x,y) at the end of this turn.
  function placeScore(s, cx, u, x, y, opt) {
    const d = U[u.k], mt = d.mt, F = cx.f[mt], i = y * s.w + x, i0 = u.y * s.w + u.x;
    const val = d.cost, mv = Math.max(1, d.move);
    let sc = 0;
    const gain = (fl, w) => { if (!fl || fl[i0] >= INF) return 0; const a = fl[i0], b = Math.min(fl[i], a + mv * 2); return (a - b) / mv * w; };
    if (d.capture) { sc += gain(F.props, val * .6 + 600); if (cx.agg > 1.3) sc += gain(F.foeHQ, val * .5 * (cx.agg - 1)); }
    else if (d.supply) sc += gain(F.mine, val * .05);
    else if (C.isIndirect(u)) {
      // indirect: want enemies at firing distance next turn, but not inside their reach
      const fd = F.foes[i]; const [mn, mx] = C.rangeOf(s, u);
      sc += fd < INF ? -Math.abs(fd - (mn + mx) / 2 - mv * .5) * val * .05 : 0;
    } else sc += gain(F.foes, val * .25 * cx.agg) + gain(F.foeHQ, val * .05 * cx.agg);
    if (cx.hqDanger > 0 && F.hq && !C.isAir(u)) sc += gain(F.hq, val * .03 * Math.min(10, cx.hqDanger));
    // air: go home before the tank runs dry
    if (C.isAir(u)) {
      const need = C.burnOf(s, u) * 2 + (F.docks[i] < INF ? F.docks[i] : 99);
      if (u.fuel - (C.dist(u.x, u.y, x, y)) < need + 4) sc -= (F.docks[i] < INF ? F.docks[i] : 30) * val * .05;
    }
    // supplies: low ammo/fuel ground units drift toward wagons or buildings
    // terrain cover and danger
    const stars = C.isAir(u) ? 0 : D.TERRAIN[C.tAt(s, x, y)].def;
    sc += stars * val * .02;
    const risk = .6 / cx.agg;
    sc -= threatAt(s, cx, u, x, y) / 100 * val * risk * (C.isIndirect(u) || u.k === 'wagon' ? 1.8 : 1);
    // don't park on our own factory (blocks building) unless defending it
    const p = C.propAt(s, x, y);
    if (p && p.o === cx.me && D.TERRAIN[p.k].build && !(x === u.x && y === u.y && u.hp < 60)) sc -= 1500;
    // damaged units retreat to repair
    if (u.hp <= 40 && p && p.o === cx.me && (p.k === 'dock') === C.isAir(u)) sc += val * .3;
    return sc;
  }
  function attackScore(s, cx, u, x, y, d) {
    const pv = C.expDamage(s, u, x, y, d); if (pv.dmg < 0) return -INF;
    const dmg = Math.min(pv.dmg, d.hp), cost = U[d.k].cost;
    let sc = dmg / 100 * cost;
    if (pv.dmg >= d.hp) sc += cost * .5 + 800;                                 // kill
    if (pv.counter > 0) sc -= Math.min(pv.counter, u.hp) / 100 * U[u.k].cost * .9;
    const p = C.propAt(s, d.x, d.y);
    if (p && p.cb === d.id) sc += (p.o === cx.me ? 2 : 1) * (PROPV[p.k] || 0) * .25 * (p.k === 'hq' && p.o === cx.me ? 4 : 1);
    if (cx.myHQ && C.dist(d.x, d.y, cx.myHQ.x, cx.myHQ.y) <= 3) sc += cost * .3;
    return sc;
  }
  function captureScore(s, cx, u, p) {
    const left = (p.cb === u.id ? p.cp : D.RULES.capture) - hpOf(u);
    const v = PROPV[p.k] || 2000;
    return left <= 0 ? v * (p.o >= 0 ? 1.6 : 1) + (p.k === 'hq' ? 1e6 : 0) : v * .55 * (1 - left / D.RULES.capture) + v * .2;
  }
  // Best command for unit u in the current state (or null).
  function bestFor(s, cx, u, opt, rnd) {
    const r = C.reach(s, u), occ = C.occGrid(s);
    let best = null;
    const consider = (sc, cmd) => {
      if (opt.level === 'easy') sc += (rnd() - .3) * U[u.k].cost * .9;
      if (!best || sc > best.sc) best = { sc, cmd };
    };
    for (let i = 0; i < r.cost.length; i++) {
      if (r.cost[i] < 0) continue;
      const x = i % s.w, y = (i / s.w) | 0, o = occ[i];
      if (o && o !== u) {
        if (C.canLoad(o, u)) { /* boarding: only when far from targets */ const path = C.pathTo(s, r, x, y);
          if (cx.f[U[u.k].mt].props[u.y * s.w + u.x] > 8) consider(placeScore(s, cx, u, x, y, opt) + 300, { t: 'act', id: u.id, path, a: 'load' }); }
        continue;
      }
      const path = C.pathTo(s, r, x, y);
      const base = placeScore(s, cx, u, x, y, opt);
      const acts = C.actionsAt(s, u, path, occ);
      if (acts.fire) for (const d of acts.fire) {
        const a = attackScore(s, cx, u, x, y, d);
        // after attacking we still stand here: count position too (lighter weight)
        consider(a + base * .5, { t: 'act', id: u.id, path, a: 'fire', tx: d.x, ty: d.y });
      }
      if (acts.capture) { const p = C.propAt(s, x, y); consider(captureScore(s, cx, u, p) + base * .3, { t: 'act', id: u.id, path, a: 'capture' }); }
      if (acts.supply) {
        const need = s.units.filter(o2 => o2.o === u.o && o2 !== u && C.dist(o2.x, o2.y, x, y) === 1 && (o2.ammo < U[o2.k].ammo / 2 || o2.fuel < U[o2.k].fuel / 3)).length;
        if (need) consider(base + need * 900, { t: 'act', id: u.id, path, a: 'supply' });
      }
      if (acts.unload) for (const [tx, ty] of acts.unload) consider(base + 600 + placeScore(s, cx, u.cargo, tx, ty, opt) * .5, { t: 'act', id: u.id, path, a: 'unload', tx, ty });
      consider(base, { t: 'act', id: u.id, path, a: 'wait' });
    }
    return best;
  }
  function order(s, me, rnd, shuffle) {
    const us = s.units.filter(u => u.o === me && !u.done);
    const pri = u => (C.isIndirect(u) ? 0 : U[u.k].capture ? 2 : U[u.k].supply ? 3 : 1) * 1e6 - U[u.k].cost;
    us.sort((a, b) => pri(a) - pri(b));
    if (shuffle) for (let i = us.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); if (rnd() < .6) [us[i], us[j]] = [us[j], us[i]]; }
    return us.map(u => u.id);
  }
  function playUnits(s, me, opt, rnd, shuffle, out) {
    const ids = order(s, me, rnd, shuffle);
    let cx = context(s, me);
    for (const id of ids) {
      const u = C.unitById(s, id); if (!u || u.done || s.win) continue;
      let pick = bestFor(s, cx, u, opt, rnd);
      if (opt.level === 'easy' && rnd() < .15) pick = null;                 // a sloppy commander forgets someone
      const cmd = pick ? pick.cmd : { t: 'act', id, path: [[u.x, u.y]], a: 'wait' };
      if (C.validate(s, cmd)) continue;
      C.exec(s, cmd); out.push(cmd);
      if (cmd.a !== 'wait' || cmd.path.length > 1) cx = context(s, me);
    }
  }
  // Position evaluation (material, buildings, exposure) — exported for tests and tools.
  function evaluate(s, me, opt) {
    if (s.win) return s.win.p === me ? 1e9 : -1e9;
    let v = 0; const cx = context(s, me);
    for (const u of s.units) { const w = u.hp / 100 * U[u.k].cost; v += u.o === me ? w : -w; }
    for (const p of s.props) v += (p.o === me ? 1 : p.o === 1 - me ? -1 : 0) * (PROPV[p.k] || 2000) * .5 + (p.cb && C.unitById(s, p.cb) && C.unitById(s, p.cb).o === me ? (PROPV[p.k] || 0) * .25 : 0);
    for (const u of s.units) if (u.o === me) {
      v -= threatAt(s, cx, u, u.x, u.y) / 100 * U[u.k].cost * .35 / cx.agg;
      // progress: how far each unit still is from its job (props for capturers, enemies for the rest)
      const F = cx.f[U[u.k].mt], i = u.y * s.w + u.x, d = U[u.k].capture ? F.props[i] : C.isIndirect(u) || u.k === 'wagon' ? 0 : F.foes[i];
      if (d < INF && opt && opt.progress) v -= Math.min(d, 30) * U[u.k].cost * .02 * cx.agg;
    }
    return v;
  }
  // ── production ─────────────────────────────────────────────────────────────
  function builds(s, me, opt, rnd, out) {
    const p = s.pl[me], foes = s.units.filter(u => u.o !== me), mine = s.units.filter(u => u.o === me);
    const sites = s.props.filter(q => q.o === me && D.TERRAIN[q.k].build && !C.unitAt(s, q.x, q.y));
    const enemyHQ = s.props.find(q => q.k === 'hq' && q.o !== me);
    sites.sort((a, b) => (enemyHQ ? C.dist(a.x, a.y, enemyHQ.x, enemyHQ.y) - C.dist(b.x, b.y, enemyHQ.x, enemyHQ.y) : 0));
    const unowned = s.props.filter(q => q.o !== me).length;
    let inf = mine.filter(u => U[u.k].cls === 'inf').length, ind = mine.filter(u => C.isIndirect(u)).length, wag = mine.filter(u => u.k === 'wagon').length;
    for (const site of sites) {
      const kind = D.TERRAIN[site.k].build;
      const opts = D.ORDER.filter(k => (U[k].cls === 'air') === (kind === 'air') && U[k].cost <= s.pl[me].funds);
      if (!opts.length) continue;
      let pick;
      if (opt.level === 'easy') {
        const rich = s.pl[me].funds > 14000, w = opts.map(k => (k === 'rifle' ? (rich ? 1 : 4) : k === 'tank' ? 2 : 1) * (rich && U[k].cost > 6000 ? 3 : 1)); let r = rnd() * w.reduce((a, b) => a + b), i = 0; while ((r -= w[i]) > 0) i++; pick = opts[i];
        if (rnd() < .25) continue;
      } else {
        let best = -INF;
        for (const k of opts) {
          const fake = { id: -1, k, o: me, x: site.x, y: site.y, hp: 100, ammo: U[k].ammo, fuel: U[k].fuel };
          // absolute usefulness vs the enemy mix (funds of damage dealt) minus vulnerability (funds lost);
          // one unit per factory per turn, so with money to spare the best *unit* wins, not the best per-cost one
          let good = 0, bad = 0, n = 0;
          for (const e of foes) {
            const w1 = C.weapon(fake, e), w2 = C.weapon(e, fake), hp = e.hp / 100; n += hp;
            if (w1) good += w1.base / 100 * U[e.k].cost * hp * (C.isIndirect(fake) ? 1.25 : 1);
            if (w2) bad += Math.min(100, w2.base * hp) / 100 * U[k].cost;
          }
          n = Math.max(1, n);
          let sc = (good - bad * .5) / n + U[k].cost * .08;
          // cheap units are worth more when money is short (keep fielding something every turn)
          const budget = s.pl[me].funds / Math.max(1, sites.length);
          if (U[k].cost > budget * .7 && budget < 9000) sc -= (U[k].cost - budget * .7) * .3;
          if (U[k].capture) sc += (inf < Math.max(3, Math.ceil(unowned / 3)) ? 4000 : inf > 7 ? -2500 : 0) + (s.day < 4 ? 2000 : 0);
          if (C.isIndirect(fake) && ind >= Math.max(1, mine.length * .3)) sc -= 3000;
          if (k === 'wagon') sc += wag === 0 && mine.length > 8 ? 500 : -8000;
          if (k === 'flak' && !foes.some(e => U[e.k].cls === 'air')) sc -= 1500;
          if (k === 'ornith' && !foes.some(e => U[e.k].cls === 'air')) sc -= 4000;
          if (k === 'scout' && foes.length > 6) sc -= 1000;
          sc *= .1;
          sc += rnd() * 30;
          if (sc > best) { best = sc; pick = k; }
        }
      }
      if (!pick) continue;
      const cmd = { t: 'build', x: site.x, y: site.y, k: pick };
      if (!C.validate(s, cmd)) { C.exec(s, cmd); out.push(cmd); if (U[pick].capture) inf++; if (C.isIndirect({ k: pick })) ind++; }
    }
  }
  function usePower(s, me, opt, out, phase) {
    const p = s.pl[me], co = D.COS[p.co];
    if (p.od || p.charge < co.charge || opt.level === 'easy' && phase !== 'start') return;
    if (co.od.refresh ? phase !== 'mid' : phase !== 'start') return;
    const cmd = { t: 'power' }; if (!C.validate(s, cmd)) { C.exec(s, cmd); out.push(cmd); }
  }
  function planTurn(s0, opt = {}) {
    opt = { level: 'normal', ...opt };
    const me = s0.cur, rnd = rngFor(s0);
    // one pass; Hard's edge is economic (income bonus set at game start) — tested: rollouts over unit orders made it weaker
    const s = C.clone(s0), out = [];
    usePower(s, me, opt, out, 'start');
    playUnits(s, me, opt, rnd, false, out);
    usePower(s, me, opt, out, 'mid');
    if (s.pl[me].od && D.COS[s.pl[me].co].od.refresh) playUnits(s, me, opt, rnd, false, out);
    if (!s.win) builds(s, me, opt, rnd, out);
    const best = { out, s };
    if (!best.s.win) best.out.push({ t: 'end' });
    return best.out;
  }
  return { planTurn, context, evaluate };
}
