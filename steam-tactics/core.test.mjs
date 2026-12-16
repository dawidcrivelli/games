// Rules-engine tests (no browser): node --test steam-tactics/
// Loads the classic scripts data.js / core.js / maps.js / ai.js into a VM context, the same way the AI Worker does.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const dir = new URL('.', import.meta.url).pathname;
const ctx = vm.createContext({ console });
for (const f of ['data.js', 'core.js', 'maps.js', 'ai.js']) if (fs.existsSync(dir + f)) vm.runInContext(fs.readFileSync(dir + f, 'utf8'), ctx, { filename: f });
const { stData, stCore, ST_MAPS } = vm.runInContext('({ stData, stCore, ST_MAPS })', ctx);
const D = stData(), C = stCore(D);
const hasAI = vm.runInContext('typeof stAI', ctx) === 'function';

// Small test map: 8×5, P0 HQ left, P1 HQ right.
const MAP = { id: 't', name: 'Test', w: 8, h: 5, funds: [10000, 10000],
  rows: ['........',
         '.H.c..H.',
         '.F.f~.F.',
         '..hm.=..',
         '........'],
  props: [{ x: 1, y: 1, o: 0 }, { x: 1, y: 2, o: 0 }, { x: 6, y: 1, o: 1 }, { x: 6, y: 2, o: 1 }], units: [] };
const game = (units = [], opt = {}) => C.newGame({ ...MAP, units }, { seed: 7, ...opt });
const eq = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), m);
const act = (s, id, path, a = 'wait', extra = {}) => C.exec(s, { t: 'act', id, path, a, ...extra });

test('maps load, are mirrored and every building is reachable on foot', () => {
  assert.ok(ST_MAPS.length >= 6);
  for (const m of ST_MAPS) {
    const s = C.newGame(m, { seed: 1 });
    assert.equal(s.props.filter(p => p.k === 'hq').length, 2, m.id + ' has two HQs');
    // symmetry: terrain identical under the mirror that maps P0's HQ onto P1's
    const h0 = s.props.find(p => p.k === 'hq' && p.o === 0), h1 = s.props.find(p => p.k === 'hq' && p.o === 1);
    // (left/right mirror, or 180° rotation; with both HQs on the middle row either one can apply)
    const sym = rot => { for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.rows[y][x] !== m.rows[rot ? m.h - 1 - y : y][m.w - 1 - x]) return `${x},${y}`; return ''; };
    const mid = h1.y === h0.y && h0.y === (m.h - 1) / 2, rot = h1.y === m.h - 1 - h0.y && h1.y !== h0.y;
    const bad = mid ? (sym(false) && sym(true)) : sym(rot);
    assert.equal(bad, '', `${m.id} not symmetric at ${bad}`);
    // foot soldiers from P0's HQ can reach every property (no sealed-off buildings)
    const probe = { id: 999, k: 'rifle', o: 0, x: h0.x, y: h0.y, hp: 100, ammo: 0, fuel: 999, done: false, cargo: null };
    const t = { ...s, units: [], pl: s.pl.map(p => ({ ...p })) };
    const big = { ...probe }; const save = D.UNITS.rifle.move; D.UNITS.rifle.move = 999;
    const r = C.reach(t, big); D.UNITS.rifle.move = save;
    for (const p of s.props) assert.ok(r.cost[p.y * m.w + p.x] >= 0, `${m.id}: ${p.k} at ${p.x},${p.y} unreachable`);
  }
});

test('movement: costs per movement type, blocked by enemies, passes allies', () => {
  const s = game([{ k: 'tank', x: 2, y: 4, o: 0 }, { k: 'rifle', x: 3, y: 4, o: 0 }, { k: 'rifle', x: 2, y: 3, o: 1 }]);
  const tank = s.units[0], r = C.reach(s, tank);
  const at = (x, y) => r.cost[y * s.w + x];
  assert.equal(at(3, 3), -1, 'tank cannot enter mountains');
  assert.equal(at(4, 4), 2, 'passes through own rifle');
  assert.equal(at(2, 2), 4, 'enemy blocks the column: detour');
  assert.equal(at(4, 2), -1, 'river impassable for treads');
  assert.equal(C.canStop(s, tank, 3, 4), false, 'cannot stop on an ally');
  // sapper (boots) crosses hills for 1, river for 1
  const s2 = game([{ k: 'sapper', x: 2, y: 4, o: 0 }]);
  const r2 = C.reach(s2, s2.units[0]);
  assert.equal(r2.cost[3 * 8 + 2], 1, 'hills cost 1 for boots');
  assert.equal(r2.cost[3 * 8 + 3], -1, 'mountain: 1 + 2 > 2 move points');
  assert.equal(C.moveCost(s2.units[0], 'mountain'), 2);
  // illegal paths are rejected
  assert.throws(() => act(s, tank.id, [[2, 4], [4, 4]]), /bad path/);
  assert.throws(() => act(s, tank.id, [[2, 4], [2, 3]]), /blocked/);
  act(s, tank.id, [[2, 4], [3, 4], [4, 4], [5, 4]]);
  eq([tank.x, tank.y, tank.fuel, tank.done], [5, 4, 57, true]);
  assert.throws(() => act(s, tank.id, [[5, 4]]), /already acted/);
});

test('damage: matchup table × HP × terrain, seeded luck, counterattack', () => {
  const s = game([{ k: 'tank', x: 4, y: 4, o: 0 }, { k: 'tank', x: 5, y: 4, o: 1 }]);
  const [a, d] = s.units;
  const lo = C.calcDamage(s, a, d, 5, 4, 0), hi = C.calcDamage(s, a, d, 5, 4, D.RULES.luck);
  // 50 base, plains = 1 star (−8%), Cogsworth's direct-fire bonus, Grimsteel's defence bonus (read from the data)
  const atk = 1 + D.COS.cogsworth.passive.atkDirect / 100, def = 1 + D.COS.grimsteel.passive.def / 100;
  assert.equal(lo, Math.floor(50 * atk * .92 / def));
  assert.ok(hi > lo);
  const ev = act(s, a.id, [[4, 4]], 'fire', { tx: 5, ty: 4 });
  const f = ev.find(e => e.e === 'fire');
  assert.ok(f.dmg >= lo && f.dmg <= hi, 'damage within luck range');
  assert.ok(f.counter && f.counter.dmg > 0, 'defender counterattacks');
  assert.ok(f.counter.dmg < f.dmg, 'counter is weaker (damaged defender)');
  assert.equal(a.ammo, D.UNITS.tank.ammo - 1, 'primary weapon used ammo');
  // half-HP attacker deals about half
  const s2 = game([{ k: 'tank', x: 4, y: 4, o: 0, hp: 50 }, { k: 'tank', x: 5, y: 4, o: 1 }]);
  assert.equal(C.calcDamage(s2, s2.units[0], s2.units[1], 5, 4, 0), Math.floor(50 * atk * .5 * .92 / def));
  // forest gives the defender more protection than road
  const s3 = game([{ k: 'rifle', x: 3, y: 1, o: 0 }, { k: 'rifle', x: 3, y: 2, o: 1 }, { k: 'rifle', x: 5, y: 3, o: 1 }]);
  assert.ok(C.calcDamage(s3, s3.units[0], s3.units[1], 3, 2, 0) < C.calcDamage(s3, s3.units[0], s3.units[2], 5, 3, 0));
});

test('indirect fire: no counter, cannot fire after moving, minimum range', () => {
  const s = game([{ k: 'mortar', x: 2, y: 4, o: 0 }, { k: 'tank', x: 4, y: 4, o: 1 }, { k: 'rifle', x: 3, y: 4, o: 1 }]);
  const m = s.units[0];
  assert.equal(C.targetsFrom(s, m, 2, 4, false).map(u => u.k).join(), 'tank', 'adjacent rifle is inside minimum range');
  eq(C.targetsFrom(s, m, 2, 3, true), [], 'no targets after moving');
  assert.throws(() => act(s, m.id, [[2, 4], [1, 4]], 'fire', { tx: 4, ty: 4 }), /no target/);
  const ev = act(s, m.id, [[2, 4]], 'fire', { tx: 4, ty: 4 });
  assert.equal(ev.find(e => e.e === 'fire').counter, null);
});

test('capture: HP-based points, reset when the capturer leaves, HQ capture wins', () => {
  const s = game([{ k: 'rifle', x: 3, y: 1, o: 0, hp: 75 }, { k: 'rifle', x: 0, y: 0, o: 1 }]);
  const r = s.units[0], city = C.propAt(s, 3, 1);
  act(s, r.id, [[3, 1]], 'capture');
  assert.equal(city.cp, 20 - 8, '8 shown HP → 8 points');
  C.exec(s, { t: 'end' }); C.exec(s, { t: 'end' });
  act(s, r.id, [[3, 1], [3, 0]]);
  assert.equal(city.cp, 20, 'moving away resets progress');
  // full-HP rifle on the enemy HQ: two turns
  const s2 = game([{ k: 'rifle', x: 6, y: 0, o: 0 }, { k: 'rifle', x: 0, y: 4, o: 1 }]);
  const q = s2.units[0];
  act(s2, q.id, [[6, 0], [6, 1]], 'capture');
  assert.equal(C.propAt(s2, 6, 1).cp, 10); assert.equal(s2.win, null);
  C.exec(s2, { t: 'end' }); C.exec(s2, { t: 'end' });
  const ev = act(s2, q.id, [[6, 1]], 'capture');
  eq(s2.win, { p: 0, why: 'hq' });
  assert.ok(ev.some(e => e.e === 'win'));
  assert.throws(() => C.exec(s2, { t: 'end' }), /game over/);
});

test('income, building, new units wait a turn, repair costs funds', () => {
  const s = game([{ k: 'tank', x: 1, y: 1, o: 0, hp: 41 }, { k: 'rifle', x: 7, y: 4, o: 1 }]);
  assert.equal(s.pl[0].funds, 10000 + 2000, 'P0 collects day-1 income (HQ + factory)');
  C.exec(s, { t: 'build', x: 1, y: 2, k: 'rifle' });
  assert.equal(s.pl[0].funds, 10800);
  const nu = s.units[s.units.length - 1];
  assert.throws(() => act(s, nu.id, [[1, 2]]), /already acted/);
  assert.throws(() => C.exec(s, { t: 'build', x: 1, y: 2, k: 'rifle' }), /occupied/);
  assert.throws(() => C.exec(s, { t: 'build', x: 1, y: 2, k: 'gunship' }), /wrong building/);
  C.exec(s, { t: 'end' });
  assert.equal(s.pl[1].funds, 10000 + 2000);
  C.exec(s, { t: 'end' });
  const tank = s.units[0];
  assert.equal(tank.hp, 61, 'healed 2 HP on own HQ');
  assert.equal(s.pl[0].funds, 10800 + 2000 - 1500, 'repair paid: 20% of 7500');
  assert.equal(nu.done, false, 'new unit may act on the next turn');
});

test('supply wagon: carries one infantry, unloads, resupplies', () => {
  const s = game([{ k: 'wagon', x: 2, y: 4, o: 0 }, { k: 'rifle', x: 1, y: 4, o: 0 }, { k: 'tank', x: 4, y: 0, o: 0 }, { k: 'rifle', x: 7, y: 0, o: 1 }]);
  const [w, r, t] = s.units;
  t.ammo = 0; t.fuel = 5;
  act(s, r.id, [[1, 4], [2, 4]], 'load');
  assert.equal(w.cargo.id, r.id); assert.ok(!s.units.includes(r));
  act(s, w.id, [[2, 4], [3, 4], [4, 4], [5, 4]], 'unload', { tx: 5, ty: 3 });
  eq([r.x, r.y, r.done], [5, 3, true]);
  C.exec(s, { t: 'end' }); C.exec(s, { t: 'end' });
  act(s, w.id, [[5, 4], [5, 3]].slice(0, 1), 'wait');
  // move the tank next to the wagon and supply
  const s2 = game([{ k: 'wagon', x: 4, y: 1, o: 0 }, { k: 'tank', x: 4, y: 0, o: 0, }, { k: 'rifle', x: 7, y: 4, o: 1 }]);
  s2.units[1].ammo = 0;
  act(s2, s2.units[0].id, [[4, 1]], 'supply');
  assert.equal(s2.units[1].ammo, D.UNITS.tank.ammo);
});

test('air units burn fuel each turn and crash at zero', () => {
  const s = game([{ k: 'gunship', x: 4, y: 4, o: 0 }, { k: 'gunship', x: 0, y: 0, o: 0 }, { k: 'rifle', x: 7, y: 4, o: 1 }]);
  s.units[0].fuel = 3;
  C.exec(s, { t: 'end' });
  const ev = C.exec(s, { t: 'end' });
  assert.ok(ev.some(e => e.e === 'crash'));
  assert.equal(s.units.filter(u => u.k === 'gunship').length, 1);
  assert.equal(s.units[0].fuel, 70 - 3);
});

test('destroying every enemy unit wins; resign wins', () => {
  const s = game([{ k: 'dread', x: 4, y: 4, o: 0 }, { k: 'rifle', x: 5, y: 4, o: 1, hp: 10 }]);
  act(s, s.units[0].id, [[4, 4]], 'fire', { tx: 5, ty: 4 });
  eq(s.win, { p: 0, why: 'rout' });
  const s2 = game([{ k: 'rifle', x: 4, y: 4, o: 0 }]);
  C.exec(s2, { t: 'resign', p: 0 }, 1);
  eq(s2.win, { p: 1, why: 'resign' });
});

test('overdrive charges from damage and applies commander effects', () => {
  const s = game([{ k: 'tank', x: 4, y: 4, o: 0 }, { k: 'tank', x: 5, y: 4, o: 1 }, { k: 'rifle', x: 0, y: 4, o: 1 }], { cos: ['fizzlewick', 'grimsteel'] });
  act(s, s.units[0].id, [[4, 4]], 'fire', { tx: 5, ty: 4 });
  assert.ok(s.pl[0].charge > 0 && s.pl[1].charge > s.pl[0].charge * 0, 'both sides charge');
  assert.throws(() => C.exec(s, { t: 'power' }), /not charged/);
  s.pl[0].charge = 99;
  const ev = C.exec(s, { t: 'power' });
  assert.ok(ev[0].hits.length === 2 && s.units.filter(u => u.o === 1).every(u => u.hp >= 1));
  assert.equal(s.pl[0].od, true);
  C.exec(s, { t: 'end' }); C.exec(s, { t: 'end' });
  assert.equal(s.pl[0].od, false, 'overdrive ends at the start of your next turn');
});

test('determinism: the same command log gives the same hash', () => {
  const run = () => {
    const s = C.newGame(ST_MAPS[0], { seed: 1234 });
    const log = [];
    // scripted skirmish: everyone walks toward the middle and fires when possible, 6 turns
    for (let turn = 0; turn < 12 && !s.win; turn++) {
      for (const u of C.unitsOf(s, s.cur).slice()) {
        if (u.done || !s.units.includes(u)) continue;
        const r = C.reach(s, u); let best = null;
        for (let i = 0; i < r.cost.length; i++) {
          if (r.cost[i] < 0) continue; const x = i % s.w, y = (i / s.w) | 0;
          if (!C.canStop(s, u, x, y) || (C.unitAt(s, x, y) && C.unitAt(s, x, y) !== u)) continue;
          const sc = -Math.abs(x - 7) - Math.abs(y - 4) * .5;
          if (!best || sc > best.sc) best = { sc, x, y };
        }
        const path = C.pathTo(s, r, best.x, best.y), tg = C.targetsFrom(s, u, best.x, best.y, path.length > 1);
        const cmd = tg.length ? { t: 'act', id: u.id, path, a: 'fire', tx: tg[0].x, ty: tg[0].y } : { t: 'act', id: u.id, path, a: 'wait' };
        C.exec(s, cmd); log.push(cmd);
        if (s.win) break;
      }
      if (!s.win) { C.exec(s, { t: 'end' }); log.push({ t: 'end' }); }
    }
    return { h: C.hash(s), log, s };
  };
  const a = run(), b = run();
  assert.equal(a.h, b.h);
  // replay of the log from scratch matches too, and the pure step() never mutates its input
  let s = C.newGame(ST_MAPS[0], { seed: 1234 }); const before = C.hash(s);
  const r1 = C.step(s, a.log[0]); assert.equal(C.hash(s), before);
  s = r1.state; for (const c of a.log.slice(1)) s = C.step(s, c).state;
  assert.equal(C.hash(s), a.h);
  assert.ok(a.log.some(c => c.a === 'fire'), 'the skirmish had fights');
});

test('AI plays a full legal game on every map (if ai.js present)', { skip: !hasAI }, () => {
  const AI = vm.runInContext('stAI(stCore(stData()))', ctx);
  for (const m of ST_MAPS) {
    let s = C.newGame(m, { seed: 99, bonus: [0, 15] });
    let turns = 0, overlaps = 0;
    while (!s.win && turns < 60) {
      const plan = AI.planTurn(s, { level: s.cur ? 'hard' : 'easy' });
      for (const c of plan) {
        C.exec(s, c);
        // "collisions": one unit per tile, and every unit on terrain it may enter
        const seen = new Set();
        for (const u of s.units) { const k = u.x + ',' + u.y; if (seen.has(k) || !(C.moveCost(u, C.tAt(s, u.x, u.y)) > 0)) overlaps++; seen.add(k); }
        if (s.win) break;
      }
      turns++;
    }
    assert.ok(turns > 2, m.id + ' game lasted more than 2 turns');
    assert.equal(overlaps, 0, m.id + ': units sharing a tile or standing on impassable terrain');
  }
});
