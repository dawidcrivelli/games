// Brass & Steam Tactics — game flow: screens, input (mouse, touch, keys), the move → act → confirm loop with undo,
// command execution + event animation, AI turns (Web Worker), saves, hot-seat, online hooks, ?test API.
// Query: ?test (no rAF; window.TEST) · ?map=N&ai=easy|normal|hard (straight into a battle) · ?gallery (all units)
// wymaga: everything above it in index.html
'use strict';
const Q = new URLSearchParams(location.search), IS_TEST = Q.has('test');
const DATA = stData(), CORE = stCore(DATA);
const renderer = PIX.init($('c'));
UI.applySet();
const scene = new T.Scene(), camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 100);
FX.init(scene); BOARD.init(scene);

// ── game-time timers (so ?test stepping covers every delay) ─────────────────
let gtime = 0; const timers = [];
const wait = s => new Promise(r => timers.push({ t: gtime + Math.max(0, s), r }));

const G = { S: null, cfg: null, log: [], busy: false, ui: { st: 'idle' }, cam: { x: 7, z: 5, sx: 7, sz: 5 }, cursor: [0, 0], screen: 'title', stats: null };
const ctrlOf = o => G.cfg ? G.cfg.ctrl[o] : 'none';
const viewer = () => { if (!G.cfg) return -1; if (G.cfg.mode === 'net') return G.cfg.me; const h = G.cfg.ctrl.indexOf('human'); return G.cfg.ctrl.every(c => c === 'human') ? G.S.cur : h; };
const myTurn = () => G.S && !G.S.win && ctrlOf(G.S.cur) === 'human' && (G.cfg.mode !== 'net' || G.S.cur === G.cfg.me);
const speed = () => UI.set.fastAI && ctrlOf(G.S.cur) === 'ai' ? 2.6 : 1;

// ── AI in a Web Worker built from the rules' own source (falls back to the main thread) ──
const AIW = (() => {
  let w = null, seq = 0; const pending = new Map(), local = stAI(CORE);
  try {
    const src = [stData, stCore, stAI].map(f => f.toString()).join('\n') +
      '\nconst C = stCore(stData()), A = stAI(C);\nonmessage = e => { let plan; try { plan = A.planTurn(e.data.s, e.data.o); } catch (err) { plan = { error: String(err && err.stack || err) }; } postMessage({ id: e.data.id, plan }); };';
    w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    w.onmessage = e => { const p = pending.get(e.data.id); pending.delete(e.data.id); if (p) p.res(e.data.plan.error ? local.planTurn(p.s, p.o) : e.data.plan); };
    w.onerror = () => { w = null; for (const [id, p] of pending) { pending.delete(id); p.res(local.planTurn(p.s, p.o)); } };
  } catch (e) { w = null; }
  return { plan(s, o) {
    if (!w) return new Promise(r => setTimeout(() => r(local.planTurn(s, o)), 0));
    const id = ++seq; return new Promise(res => { pending.set(id, { res, s, o }); w.postMessage({ id, s, o }); });
  }, get worker() { return !!w; } };
})();

// ── camera ──────────────────────────────────────────────────────────────────
function viewHalf() { return [PIX.W / 2 / PIX.ppu, PIX.H / 2 / PIX.ppu / PIX.sin]; }
function clampCam() {
  if (!G.S) return; const [hw, hh] = viewHalf(), c = G.cam;
  const pad = 1.2;
  c.x = G.S.w + 2 * pad < hw * 2 ? G.S.w / 2 : Math.max(hw - pad, Math.min(G.S.w + pad - hw, c.x));
  // a little more room at the bottom/top for the HUD panels
  c.z = G.S.h + 2 * pad + 2 < hh * 2 ? G.S.h / 2 + .3 : Math.max(hh - pad - .8, Math.min(G.S.h + pad + 1.2 - hh, c.z));
}
function camTo(x, z, now) { G.cam.x = x; G.cam.z = z; clampCam(); if (now) { G.cam.sx = G.cam.x; G.cam.sz = G.cam.z; } }
// Pan only if the tile is near the screen edge.
function camFocus(x, y) {
  const [hw, hh] = viewHalf(); const dx = x + .5 - G.cam.x, dz = y + .5 - G.cam.z;
  if (Math.abs(dx) > hw * .62 || Math.abs(dz) > hh * .55) camTo(x + .5, y + .5);
}
// Tile under a screen point: what you see there wins — a unit's model first, then a building, then the ground
// (tall buildings and leaning units cover the tile behind them, so a ground-only hit picked the wrong tile).
const PICK_RAY = new T.Raycaster();
function tileAt(cx, cy) {
  const ndc = PIX.toNDC(cx, cy), ray = PICK_RAY; ray.setFromCamera(ndc, camera);
  if (G.S) {
    const units = [...BOARD.views.values()].filter(v => !v.dying).map(v => v.root);
    const hu = ray.intersectObjects(units, true)[0];
    if (hu) { for (const v of BOARD.views.values()) { let o = hu.object; while (o && o !== v.root) o = o.parent; if (o) return [Math.round(v.fx), Math.round(v.fy)]; } }
    const blds = [...WORLD.props.values()].map(e => e.g), hb = ray.intersectObjects(blds, true)[0];
    if (hb) { for (const [k, e] of WORLD.props) { let o = hb.object; while (o && o !== e.g) o = o.parent; if (o) return k.split(',').map(Number); } }
  }
  const t = -ray.ray.origin.y / ray.ray.direction.y; if (!(t > 0)) return null;
  const p = ray.ray.origin.clone().addScaledVector(ray.ray.direction, t);
  const x = Math.floor(p.x), y = Math.floor(p.z);
  return G.S && CORE.inside(G.S, x, y) ? [x, y] : null;
}
function toScreen(x, y, z) {
  const v = new T.Vector3(x, y, z).project(camera), sc = PIX.sc;
  const ax = (v.x + 1) / 2 * PIX.W, ay = (v.y + 1) / 2 * PIX.H;
  return [(ax * sc - (Math.round(PIX.off[0] * sc) + sc)) / PIX.dpr, (PIX.dh - (ay * sc - (Math.round(PIX.off[1] * sc) + sc))) / PIX.dpr];
}
const tileScreen = (x, y, h = .5) => toScreen(x + .5, h, y + .5);
function zoom(d) {
  const s = Math.max(1, Math.min(8, PIX.sc + d)); if (s === PIX.sc) return;
  PIX.auto = false; PIX.scale = s; UI.set.scale = s; UI.saveSet(); PIX.resize(); clampCam(); SFX.play('blip');
}

// ── saves & progress ────────────────────────────────────────────────────────
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
const saveKey = () => G.cfg && G.cfg.mode === 'net' ? 'bst-net-' + G.cfg.gameId : 'bst-save';
function save() { if (G.cfg && !G.cfg.demo) store.set(saveKey(), { cfg: G.cfg, log: G.log }); }
const progress = store.get('bst-progress', {});

// ── starting a battle ───────────────────────────────────────────────────────
// cfg: { mode: 'ai'|'hot'|'net', map: index, cos: [a, b], ctrl: ['human'|'ai'|'remote', …], level, seed, me (net), gameId (net) }
function countEvents(events) {
  for (const e of events) {
    if (e.e === 'build') G.stats.built[e.o]++;
    if (e.e === 'destroy') G.stats.lost[e.o] += e.cargo ? 2 : 1;
  }
}
function startGame(cfg, log = []) {
  UI.hideActions(); UI.hideForecast(); $('banner').replaceChildren();
  G.cfg = cfg; G.log = []; G.ui = { st: 'idle' }; G.busy = false;
  const map = ST_MAPS[cfg.map];
  G.S = CORE.newGame(map, { seed: cfg.seed, cos: cfg.cos, bonus: cfg.bonus });
  G.stats = { built: [0, 0], lost: [0, 0] };
  for (const c of log) { countEvents(CORE.exec(G.S, c, c.t === 'resign' ? c.p : undefined)); G.log.push(c); }
  WORLD.build(G.S, DATA, scene); PIX.setTint(map.tint); FX.init(scene); BOARD.init(scene); BOARD.sync(G.S, camera);
  const me = viewer(), hq = G.S.props.find(p => p.k === 'hq' && p.o === Math.max(0, me));
  camTo(hq ? hq.x + .5 : G.S.w / 2, hq ? hq.y + .5 : G.S.h / 2, true);
  G.cursor = hq ? [hq.x, hq.y] : [0, 0];
  if (cfg.demo) return;
  showScreen('game'); save(); redraw(); refreshHUD();
  if (G.S.win) { endGame(); return; }
  beginTurnFlow(log.length === 0);
}
function showScreen(s) {
  G.screen = s;
  $('title').hidden = s !== 'title'; $('setup').hidden = s !== 'setup'; $('hud').hidden = s !== 'game';
  $('bChat').hidden = !(G.cfg && G.cfg.mode === 'net');
  $('pass').hidden = true; $('end').hidden = true; $('pause').hidden = true;
  BOARD.cursor(G.cursor[0], G.cursor[1], s === 'game');
}
function refreshHUD() { if (!G.S) return; UI.hud(G.S, viewer()); UI.tileInfo(G.S, G.cursor[0], G.cursor[1]); const u = CORE.unitAt(G.S, G.cursor[0], G.cursor[1]); UI.unitInfo(G.S, u); }

// ── turn flow ───────────────────────────────────────────────────────────────
async function beginTurnFlow(first) {
  const S = G.S, o = S.cur, p = S.pl[o], fac = DATA.FACTIONS[o];
  refreshHUD();
  if (G.cfg.mode === 'hot' && (!IS_TEST || window.TEST_PASS)) await passDevice(o);
  if (G.S !== S || S.cur !== o || S.win) return;
  SFX.play('turn');
  await UI.banner(`<img class="px" src="${PORTRAIT.portraitURL(p.co, 'calm')}" alt=""><div><b>Day ${S.day}</b><span style="color:${o ? '#8fc6f6' : '#ff7f5c'}">${fac.name}</span></div>`, 't' + o, 1300);
  refreshHUD();
  if (G.S !== S || S.cur !== o || S.win) return;
  if (ctrlOf(o) === 'ai') runAI();
  else if (ctrlOf(o) === 'remote') NET.waitTurn && NET.waitTurn();
}
function passDevice(o) {
  return new Promise(res => {
    const p = G.S.pl[o], el = $('pass');
    el.innerHTML = `<img class="px" style="width:128px;height:128px" src="${PORTRAIT.portraitURL(p.co, 'happy')}" alt=""><p class="help">Hand the device to</p><h2>${DATA.FACTIONS[o].name} · Day ${G.S.day}</h2><p class="help">${DATA.COS[p.co].line}</p><button class="btn" id="passGo">Start turn</button>`;
    el.hidden = false; if (UI.keyboard) $('passGo').focus(); $('passGo').onclick = () => { el.hidden = true; SFX.init(); res(); };
  });
}
async function runAI() {
  G.busy = true; const S = G.S, o = S.cur;
  const plan = await AIW.plan(CORE.clone(S), { level: G.cfg.level || 'normal' });
  if (G.S !== S) return;                                     // game was quit meanwhile
  for (const cmd of plan) {
    if (G.S !== S || S.win || S.cur !== o) break;
    if (CORE.validate(S, cmd)) { console.warn('AI command rejected', CORE.validate(S, cmd), cmd); continue; }
    if (cmd.t === 'act') {
      const u = CORE.unitById(S, cmd.id); camFocus(u.x, u.y); G.cursor = [u.x, u.y];
      if (speed() === 1 && cmd.path.length > 1) { G.ui = { st: 'show', move: reachSet(u) }; redraw(); await wait(.35); G.ui = { st: 'idle' }; redraw(); }
      const [ex, ey] = cmd.path[cmd.path.length - 1]; camFocus(ex, ey);
    } else if (cmd.t === 'build') { camFocus(cmd.x, cmd.y); G.cursor = [cmd.x, cmd.y]; await wait(.2 / speed()); }
    if (G.S !== S || S.win || S.cur !== o) return;
    await execute(cmd);
    if (cmd.t !== 'end') await wait(.12 / speed());
  }
  if (G.S === S) G.busy = false;
}
// Run a command through the rules, record it, animate its events. by = issuing player (resign may come off-turn).
async function execute(cmd, opt = {}) {
  const S = G.S; G.busy = true;
  let ev;
  try { ev = CORE.exec(S, cmd, opt.by); } catch (e) { console.warn(e.message); G.busy = false; return null; }
  countEvents(ev); G.log.push(cmd); save();
  if (G.cfg.mode === 'net' && !opt.remote) NET.send(cmd, G.log.length);
  await playEvents(ev, opt);
  if (G.S !== S) return ev;
  BOARD.sync(S, camera); refreshHUD();
  G.busy = false;
  if (S.win) { endGame(); return ev; }
  if (cmd.t === 'end') { if (G.cfg.mode === 'net') NET.turnDone && NET.turnDone(); beginTurnFlow(); }
  return ev;
}
const unitName = k => DATA.UNITS[k].short;
async function playEvents(ev, opt) {
  const S = G.S, sp = speed();
  for (const e of ev) {
    if (G.S !== S) return;
    if (e.e === 'move') {
      if (opt.preview === e.id) continue;
      await BOARD.moveAlong(e.id, e.path, 6 * sp);
    } else if (e.e === 'fire') {
      const a = BOARD.view(e.id), d = BOARD.view(e.tid);
      const info = { aO: a ? a.o : 0, dO: d ? d.o : 1, aT: CORE.tAt(S, e.from[0], e.from[1]), dT: CORE.tAt(S, e.to[0], e.to[1]), aHp: (CORE.unitById(S, e.id) || { hp: 0 }).hp };
      if (UI.set.battle && !opt.noBattle) { await wait(.1); if (G.S !== S) return; document.body.classList.add('inBattle'); await BATTLE.play(e, info, scene); document.body.classList.remove('inBattle'); }
      else {
        FX.flash(e.from[0] + .5, .5, e.from[1] + .5); SFX.play(weaponKind(e.k, e.w)); await wait(.18 / sp);
        FX.sparks(e.to[0] + .5, .4, e.to[1] + .5, 8); BOARD.flash(e.tid); if (e.hp > 0) SFX.play('hit'); await wait(.25 / sp);
        if (e.counter) { SFX.play(weaponKind(e.tk, e.counter.w)); FX.flash(e.to[0] + .5, .5, e.to[1] + .5); await wait(.18 / sp); FX.sparks(e.from[0] + .5, .4, e.from[1] + .5, 8); BOARD.flash(e.id); if (e.counter.hp > 0) SFX.play('hit'); await wait(.2 / sp); }
      }
      const [dx, dy] = tileScreen(e.to[0], e.to[1], .9); UI.pop('-' + (Math.ceil((e.hp + e.dmg) / 10) - Math.ceil(e.hp / 10)), dx, dy, '#ff7f5c');
      if (e.counter) { const [ax, ay] = tileScreen(e.from[0], e.from[1], .9); UI.pop('-' + (Math.ceil((e.counter.hp + e.counter.dmg) / 10) - Math.ceil(e.counter.hp / 10)), ax, ay, '#ff7f5c'); }
      // HP badges update right away
      for (const id of [e.id, e.tid]) { const u = CORE.unitById(S, id), v = BOARD.view(id); if (u && v) { BOARD.sync(S, camera); } }
    } else if (e.e === 'destroy') {
      const v = BOARD.view(e.id); const x = v ? v.fx : e.x, y = v ? v.fy : e.y;
      FX.boom(x + .5, (v && v.fly ? v.fly : 0) + .3, y + .55, 1.2); SFX.play('boom');
      if (v) v.dying = true; await wait(.15); BOARD.remove(e.id);
      await wait(.35 / sp);
    } else if (e.e === 'capture') {
      const [sx, sy] = tileScreen(e.x, e.y, 1);
      if (e.done) { WORLD.setOwner(e.x, e.y, e.o); SFX.play('captured'); UI.pop('Captured!', sx, sy, '#f7d66a'); FX.puff(e.x + .5, .8, e.y + .5, 'steam', 4); }
      else { SFX.play('capture'); UI.pop('⚑ ' + e.cp + ' left', sx, sy); }
      await wait(.5 / sp);
    } else if (e.e === 'build') {
      BOARD.sync(S, camera); FX.puff(e.x + .5, .3, e.y + .5, 'steam', 6); SFX.play('build'); await wait(.25 / sp);
    } else if (e.e === 'load' || e.e === 'unload') { SFX.play('clank'); BOARD.sync(S, camera); await wait(.2 / sp); }
    else if (e.e === 'supply') { SFX.play('clank'); for (const id of e.ids) { const v = BOARD.view(id); if (v) { FX.sparks(v.fx + .5, .6, v.fy + .5, 5, 'ember'); const [sx, sy] = tileScreen(v.fx, v.fy, 1); UI.pop('Supplied', sx, sy, '#93b847'); } } await wait(.4 / sp); }
    else if (e.e === 'power') {
      const co = DATA.COS[e.co]; SFX.play('power');
      await UI.banner(`<img class="px" src="${PORTRAIT.portraitURL(e.co, 'happy')}" alt=""><div><b>${co.od.name}</b><span>${co.short}: “${co.line}”</span></div>`, 'power t' + e.o, 1800);
      for (const h of e.hits) { const v = BOARD.view(h.id); if (!v) continue; BOARD.flash(h.id, .3);
        if (co.od.zap) FX.bolt({ x: v.fx + .5, y: 6, z: v.fy + .5 }, { x: v.fx + .5, y: .4, z: v.fy + .5 }, 18);
        const [sx, sy] = tileScreen(v.fx, v.fy, 1); UI.pop((h.dmg > 0 ? '-' : '+') + Math.abs(Math.round(h.dmg / 10)), sx, sy, h.dmg > 0 ? '#ff7f5c' : '#93b847'); }
      if (co.od.zap) { SFX.play('zap'); FX.shake(2, .4); }
      BOARD.sync(S, camera); await wait(.6);
    } else if (e.e === 'repair') { const v = BOARD.view(e.id); if (v) { const [sx, sy] = tileScreen(v.fx, v.fy, 1); UI.pop('+repair', sx, sy, '#93b847'); } }
    else if (e.e === 'crash') { const v = BOARD.view(e.id); if (v) { SFX.play('crash'); UI.toast(unitName(v.k) + ' ran out of fuel!'); } }
  }
}
async function endGame() {
  const S = G.S, w = S.win, me = viewer(), vsAI = G.cfg.mode === 'ai', won = vsAI ? w.p === G.cfg.ctrl.indexOf('human') : true;
  await wait(.6);
  if (G.S !== S) return;
  const co = DATA.COS[S.pl[w.p].co], why = { hq: 'HQ captured', rout: 'All enemy units destroyed', resign: 'The opponent resigned', time: 'Time limit reached' }[w.why];
  SFX.play(vsAI && !won ? 'lose' : 'win');
  if (vsAI && won) { const m = ST_MAPS[G.cfg.map].id, pr = progress[m] || {}; progress[m] = { won: true, best: Math.min(pr.best || 999, S.day), level: G.cfg.level }; store.set('bst-progress', progress); }
  store.del(saveKey()); if (G.cfg.mode === 'net') NET.ended();
  $('endBody').innerHTML = `<img class="px" src="${PORTRAIT.portraitURL(S.pl[w.p].co, 'happy')}" alt="">
    <h2>${vsAI ? (won ? 'Victory!' : 'Defeat') : DATA.FACTIONS[w.p].name + ' wins!'}</h2>
    <div class="stats">${why} on day ${S.day}.<br>${co.short}: “${co.line}”<br>Units built ${G.stats.built.join(' / ')} · lost ${G.stats.lost.join(' / ')}</div>
    <div class="seg"><button class="btn dark" id="endTitle">Title</button><button class="btn dark" id="endSel">Battlefields</button><button class="btn" id="endAgain">Play again</button></div>`;
  $('end').hidden = false;
  $('endTitle').onclick = () => toTitle(); $('endSel').onclick = () => openSetup(G.cfg.mode); $('endAgain').onclick = () => startGame({ ...G.cfg, seed: (Math.random() * 1e9) | 0 });
}

// ── selection & actions (human) ────────────────────────────────────────────
function reachSet(u) {
  const r = CORE.reach(G.S, u), occ = CORE.occGrid(G.S), set = new Set();
  for (let i = 0; i < r.cost.length; i++) if (r.cost[i] >= 0) { const x = i % G.S.w, y = (i / G.S.w) | 0; if (CORE.canStop(G.S, u, x, y, occ)) set.add(x + ',' + y); }
  return set;
}
function attackSet(u, moveSet) {
  const set = new Set(), [mn, mx] = CORE.rangeOf(G.S, u); if (!mx) return set;
  const from = CORE.isIndirect(u) ? [[u.x, u.y]] : [...moveSet].map(k => k.split(',').map(Number));
  for (const [fx, fy] of from) for (let y = fy - mx; y <= fy + mx; y++) for (let x = fx - mx; x <= fx + mx; x++) {
    const d = Math.abs(x - fx) + Math.abs(y - fy); if (d >= mn && d <= mx && CORE.inside(G.S, x, y) && !moveSet.has(x + ',' + y)) set.add(x + ',' + y);
  }
  return set;
}
let pulse = 0;
function redraw() {
  const u = G.ui; const o = { pulse };
  if (u.st === 'sel') { o.move = u.move; o.attack = u.attack; o.path = u.path; }
  else if (u.st === 'show') { o.move = u.move; o.attack = u.attack; }
  else if (u.st === 'target') { o.attack = u.range; o.targets = u.targets.map(d => [d.x, d.y]); }
  else if (u.st === 'unload') o.drops = u.drops;
  BOARD.drawOverlay(o);
}
function select(u) {
  const r = CORE.reach(G.S, u);
  const move = reachSet(u);
  G.ui = { st: 'sel', id: u.id, from: [u.x, u.y], reach: r, move, attack: attackSet(u, move), path: [[u.x, u.y]] };
  SFX.play('select'); redraw(); UI.unitInfo(G.S, u);
}
function cancel() {
  const u = G.ui;
  UI.hideActions(); UI.hideForecast();
  if (u.st === 'menu' || u.st === 'target' || u.st === 'unload') {
    if (u.st !== 'menu') { openMenu(); return; }
    BOARD.snapTo(u.id, u.from[0], u.from[1]); const unit = CORE.unitById(G.S, u.id); select(unit); SFX.play('cancel'); return;
  }
  if (u.st !== 'idle') SFX.play('cancel');
  G.ui = { st: 'idle' }; redraw();
}
// Path follows the pointer like a drawn arrow; falls back to the cheapest path.
function extendPath(x, y) {
  const u = G.ui, unit = CORE.unitById(G.S, u.id); if (!u.move.has(x + ',' + y)) return;
  const p = u.path, last = p[p.length - 1], idx = p.findIndex(q => q[0] === x && q[1] === y);
  if (idx >= 0) u.path = p.slice(0, idx + 1);
  else if (Math.abs(last[0] - x) + Math.abs(last[1] - y) === 1) {
    const np = [...p, [x, y]];
    const occ = CORE.occGrid(G.S); const blocked = np.some(([a, b]) => { const o = occ[b * G.S.w + a]; return o && o.o !== unit.o; });
    u.path = !blocked && CORE.pathCost(G.S, unit, np) <= Math.min(CORE.moveOf(G.S, unit), unit.fuel) ? np : CORE.pathTo(G.S, u.reach, x, y);
  } else u.path = CORE.pathTo(G.S, u.reach, x, y);
  redraw();
}
async function moveSelected(x, y) {
  const u = G.ui, unit = CORE.unitById(G.S, u.id);
  if (!(u.path.length && u.path[u.path.length - 1][0] === x && u.path[u.path.length - 1][1] === y)) u.path = CORE.pathTo(G.S, u.reach, x, y);
  const path = u.path; G.ui = { ...u, st: 'moving' }; redraw();
  if (path.length > 1) {
    const state = G.S;
    G.busy = true; await BOARD.moveAlong(unit.id, path, 8);
    if (G.S !== state) return;
    G.busy = false;
  }
  if (G.ui.id !== u.id || G.ui.st !== 'moving') return;
  G.ui = { ...u, st: 'menu', path }; openMenu();
}
function openMenu() {
  const u = G.ui, unit = CORE.unitById(G.S, u.id), acts = CORE.actionsAt(G.S, unit, u.path);
  G.ui.st = 'menu'; redraw(); UI.hideForecast();
  const list = ['fire', 'capture', 'unload', 'supply', 'load', 'wait'].filter(a => acts[a]); list.push('cancel');
  const [ex, ey] = u.path[u.path.length - 1], [sx, sy] = tileScreen(ex, ey);
  const prop = acts.capture && CORE.propAt(G.S, ex, ey);
  const points = prop && prop.cb === unit.id && u.path.length === 1 ? prop.cp : CORE.R.capture;
  const turns = Math.ceil(points / CORE.disp(unit.hp));
  UI.actions(list, sx, sy, a => {
    UI.hideActions();
    if (a === 'cancel') return cancel();
    if (a === 'fire') { G.ui = { ...u, st: 'target', targets: acts.fire, range: attackSetFrom(unit, ex, ey) }; redraw(); if (acts.fire.length === 1) showForecast(acts.fire[0]); return; }
    if (a === 'unload') { G.ui = { ...u, st: 'unload', drops: acts.unload }; redraw(); return; }
    commit({ t: 'act', id: unit.id, path: u.path, a });
  }, turns === 1 ? 'Capture now' : 'Capture · ' + turns + ' turns');
}
function attackSetFrom(u, x, y) {
  const set = new Set(), [mn, mx] = CORE.rangeOf(G.S, u);
  for (let yy = y - mx; yy <= y + mx; yy++) for (let xx = x - mx; xx <= x + mx; xx++) { const d = Math.abs(xx - x) + Math.abs(yy - y); if (d >= mn && d <= mx && CORE.inside(G.S, xx, yy)) set.add(xx + ',' + yy); }
  return set;
}
function showForecast(d) {
  const u = G.ui, unit = CORE.unitById(G.S, u.id), [ex, ey] = u.path[u.path.length - 1];
  G.ui.fc = d.id; G.cursor = [d.x, d.y];
  UI.forecast(G.S, unit, ex, ey, d, () => { UI.hideForecast(); commit({ t: 'act', id: unit.id, path: u.path, a: 'fire', tx: d.x, ty: d.y }); }, () => { UI.hideForecast(); G.ui.fc = null; openMenu(); });
}
async function commit(cmd) {
  G.ui = { st: 'idle' }; redraw(); UI.hideActions(); UI.hideForecast();
  await execute(cmd, { preview: cmd.id });
}
async function onTap(x, y) {
  if (!G.S || G.screen !== 'game' || G.busy || BATTLE.active) return;
  G.cursor = [x, y]; UI.tileInfo(G.S, x, y);
  const S = G.S, u = G.ui, at = CORE.unitAt(S, x, y);
  if (!myTurn()) { if (at) showRange(at); else { G.ui = { st: 'idle' }; redraw(); } UI.unitInfo(S, at); return; }
  if (u.st === 'sel') {
    const k = x + ',' + y;
    if (u.move.has(k)) return moveSelected(x, y);
    if (at && at.o === S.cur && !at.done) return select(at);
    return cancel();
  }
  if (u.st === 'menu') return cancel();
  if (u.st === 'target') {
    const d = u.targets.find(t => t.x === x && t.y === y);
    if (d) { SFX.play('blip'); return showForecast(d); }
    return cancel();
  }
  if (u.st === 'unload') {
    if (u.drops.some(([a, b]) => a === x && b === y)) return commit({ t: 'act', id: u.id, path: u.path, a: 'unload', tx: x, ty: y });
    return cancel();
  }
  // idle / showing someone's range
  UI.unitInfo(S, at);
  if (at && at.o === S.cur && !at.done) return select(at);
  if (at) return showRange(at);
  const p = CORE.propAt(S, x, y);
  if (p && p.o === S.cur && DATA.TERRAIN[p.k].build) {
    SFX.play('select');
    return UI.build(S, p, k => { if (k) execute({ t: 'build', x, y, k }); });
  }
  G.ui = { st: 'idle' }; redraw();
}
function showRange(u) {
  if (G.ui.st === 'show' && G.ui.id === u.id) { G.ui = { st: 'idle' }; redraw(); return; }
  const mv = reachSet(u); G.ui = { st: 'show', id: u.id, move: mv, attack: attackSet(u, mv) }; SFX.play('blip'); redraw();
}
function onHover(x, y) {
  if (!G.S || G.screen !== 'game') return;
  if (G.cursor[0] === x && G.cursor[1] === y) return;
  G.cursor = [x, y]; UI.tileInfo(G.S, x, y);
  const at = CORE.unitAt(G.S, x, y); if (G.ui.st === 'idle' || G.ui.st === 'show') UI.unitInfo(G.S, at);
  if (G.ui.st === 'sel') extendPath(x, y);

}
function discardPreview() {
  UI.hideActions(); UI.hideForecast();
  G.ui = { st: 'idle' }; BOARD.sync(G.S, camera); redraw();
}
async function endTurn() {
  if (!myTurn() || G.busy) return;
  discardPreview();
  const idle = G.S.units.filter(u => u.o === G.S.cur && !u.done).length;
  if (idle && !(await UI.confirm('End turn?', `${idle} unit${idle > 1 ? 's have' : ' has'} not moved yet.`, 'End turn', 'Keep playing'))) return;
  execute({ t: 'end' });
}
async function power() {
  if (!myTurn() || G.busy) return; discardPreview(); execute({ t: 'power' });
}

// ── input: pointer (mouse + touch), wheel, keys ─────────────────────────────
const cv = $('c'), ptrs = new Map();
let drag = null, pinch = null, lpT = 0;
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  if (G.screen !== 'game' || BATTLE.active) return;
  SFX.init(); cv.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 1) {
    drag = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false, btn: e.button, long: false, touch: e.pointerType !== 'mouse' };
    clearTimeout(lpT);
    if (e.pointerType !== 'mouse') lpT = setTimeout(() => { if (drag && !drag.moved) { drag.long = true; const t = tileAt(drag.x, drag.y); if (t) longPress(t); } }, 480);
  } else if (ptrs.size === 2) {
    clearTimeout(lpT); drag = null;
    const [a, b] = [...ptrs.values()]; pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  }
});
cv.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId);
  if (!p) { if (e.pointerType === 'mouse') { const t = tileAt(e.clientX, e.clientY); if (t) onHover(t[0], t[1]); } return; }
  p.x = e.clientX; p.y = e.clientY;
  if (pinch && ptrs.size === 2) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    pan(mx - pinch.mx, my - pinch.my); pinch.mx = mx; pinch.my = my;
    if (d / pinch.d0 > 1.3) { zoom(1); pinch.d0 = d; } else if (d / pinch.d0 < .77) { zoom(-1); pinch.d0 = d; }
    return;
  }
  if (!drag) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 8) { drag.moved = true; clearTimeout(lpT); }
  if (drag.moved) { pan(e.clientX - drag.x, e.clientY - drag.y); }
  drag.x = e.clientX; drag.y = e.clientY;
  if (!drag.moved && e.pointerType === 'mouse') { const t = tileAt(e.clientX, e.clientY); if (t) onHover(t[0], t[1]); }
});
function endPtr(e) {
  ptrs.delete(e.pointerId); clearTimeout(lpT);
  if (ptrs.size < 2) pinch = null;
  if (drag && !drag.moved && !drag.long && ptrs.size === 0) {
    const t = tileAt(e.clientX, e.clientY);
    if (drag.btn === 2) { if (G.ui.st !== 'idle') cancel(); else if (t) longPress(t); }
    else if (t) { tapGuard = performance.now(); onTap(t[0], t[1]); }
  }
  if (ptrs.size === 0) drag = null;
}
// A tap on the map can open a menu right under the finger; the browser's click from that same tap must not press it.
let tapGuard = -Infinity;
// A fresh press on a button is intentional, including a fast second touch on mobile.
document.addEventListener('pointerdown', e => { if (e.target !== cv) tapGuard = -Infinity; }, true);
document.addEventListener('click', e => { if (e.target !== cv && performance.now() - tapGuard < 450) { e.stopPropagation(); e.preventDefault(); } }, true);
cv.addEventListener('pointerup', endPtr); cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); drag = null; pinch = null; });
cv.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1 : -1); }, { passive: false });
function pan(dx, dy) {
  const k = PIX.dpr / PIX.sc / PIX.ppu;
  G.cam.x -= dx * k; G.cam.z -= dy * k / PIX.sin; clampCam(); G.cam.sx = G.cam.x; G.cam.sz = G.cam.z;
}
function longPress([x, y]) {
  const u = CORE.unitAt(G.S, x, y); if (u) { SFX.play('blip'); UI.unitDialog(G.S, u); } else { UI.tileInfo(G.S, x, y); }
}
addEventListener('keydown', e => {
  if (!$('help').hidden || !$('settings').hidden) {
    if (e.key === 'Escape') { e.preventDefault(); (!$('help').hidden ? $('bHelpOk') : $('bSetOk')).click(); }
    return;
  }
  if (G.screen !== 'game') { if (e.key === 'Escape' && G.screen === 'setup') toTitle(); return; }
  if (!$('build').hidden || !$('confirm').hidden || !$('pause').hidden || !$('unitDlg').hidden || !$('end').hidden) {
    if (e.key === 'Escape') {
      if (!$('confirm').hidden) $('confNo').click();
      else if (!$('build').hidden) $('bBuildX').click();
      else if (!$('unitDlg').hidden) $('unitDlg').hidden = true;
      else $('pause').hidden = true;
    } return;
  }
  if (!$('pass').hidden) return;
  if (!$('forecast').hidden && (e.key === 'Enter' || e.key === ' ')) {
    if (!document.activeElement.closest('#forecast')) { e.preventDefault(); $('fcFire').click(); }
    return;
  }
  if (BATTLE.active && (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape')) { BATTLE.skip(); e.preventDefault(); return; }
  if (e.target.closest?.('button') && ['Enter',' '].includes(e.key)) return;
  if (!$('acts').hidden && /^(ArrowUp|ArrowDown|w|s)$/.test(e.key)) {
    const bs = [...$('acts').querySelectorAll('button')], i = bs.indexOf(document.activeElement);
    bs[(i + (/Up|w/.test(e.key) ? -1 : 1) + bs.length) % bs.length].focus(); e.preventDefault(); return;
  }
  if (!$('acts').hidden && (e.key === 'Enter' || e.key === ' ') && document.activeElement && document.activeElement.closest('#acts')) return;
  const d = { ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0], ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1] }[e.key];
  if (d && G.S) {
    e.preventDefault(); UI.keyboard = true;
    const x = Math.max(0, Math.min(G.S.w - 1, G.cursor[0] + d[0])), y = Math.max(0, Math.min(G.S.h - 1, G.cursor[1] + d[1]));
    G.cursor = [-1, -1]; onHover(x, y); camFocus(x, y);
  } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); UI.keyboard = true; onTap(G.cursor[0], G.cursor[1]); }
  else if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); if (G.ui.st !== 'idle') cancel(); else openPause(); }
  else if (e.key.toLowerCase() === 'n') nextUnit();
  else if (e.key === 'e' || e.key === 'E') endTurn();
});
document.addEventListener('pointerdown', e => { if (BATTLE.active && !e.target.closest('.modal')) { e.preventDefault(); e.stopPropagation(); BATTLE.skip(); } }, true);

// ── buttons & screens ───────────────────────────────────────────────────────
const on = (id, fn) => $(id).addEventListener('click', e => { e.preventDefault(); SFX.init(); fn(); });
function nextUnit() {
  if (!myTurn() || G.busy || !['idle','show','sel'].includes(G.ui.st)) return;
  const ready = G.S.units.filter(u => u.o === G.S.cur && !u.done);
  if (!ready.length) return;
  const index = ready.findIndex(u => u.id === G.ui.id);
  const u = ready[(index + 1) % ready.length];
  G.cursor = [u.x,u.y]; camTo(u.x+.5,u.y+.5); select(u); refreshHUD();
  if (document.activeElement === $('bReady')) $('bReady').blur();
}
on('bReady', nextUnit);
on('bEnd', endTurn); on('bPow', power);
on('bChat', () => { const r = $('bChat').getBoundingClientRect(); UI.chat(NET.emotes, r.left, r.bottom, i => NET.chat(i)); });
function openPause() { if (G.screen === 'game') { $('pause').hidden = false; SFX.play('blip'); } }
on('bMenu', openPause); on('bResume', () => $('pause').hidden = true);
on('bSet', openSettings); on('bSet2', openSettings);
function openSettings() { UI.renderSettings(); $('settings').hidden = false; }
on('bSetOk', () => { $('settings').hidden = true; clampCam(); });
on('bHelp', () => $('help').hidden = false); on('bHelp2', () => $('help').hidden = false); on('bHelpOk', () => $('help').hidden = true);
on('bResign', async () => {
  $('pause').hidden = true;
  if (!(await UI.confirm('Resign?', 'Surrender this battle to the enemy?', 'Resign', 'Keep fighting'))) return;
  const me = G.cfg.mode === 'net' ? G.cfg.me : G.cfg.mode === 'hot' ? G.S.cur : G.cfg.ctrl.indexOf('human');
  execute({ t: 'resign', p: me }, { by: me });
});
on('bQuit', () => { save(); toTitle(); });
function toTitle() {
  if (G.cfg && G.cfg.mode === 'net') NET.leave(false);
  G.cfg = null; G.S = null; G.busy = false; BATTLE.skip();
  $('end').hidden = true; $('pause').hidden = true; titleScene(); showScreen('title');
  $('bCont').hidden = !store.get('bst-save', null);
  $('bNetRes').hidden = !store.get('bst-net-last', null);
}
on('bCont', () => { const sv = store.get('bst-save', null); if (sv) startGame(sv.cfg, sv.log); });
on('bNetRes', () => NET.resume());
on('bVsAI', () => openSetup('ai')); on('bHot', () => openSetup('hot'));
on('bOnline', () => NET.open ? NET.open() : UI.toast('Online play works in the GitHub Pages version — here try Vs Computer or 2 Players.'));
on('bBack', toTitle);
// level select + army setup
const HARD_BONUS = 15;                                     // Hard: the computer earns +15% funds
const DIFF_TEXT = { easy: 'Makes mistakes and buys at random.', normal: 'Plays sensibly.', hard: 'Plays sensibly and earns +' + HARD_BONUS + '% funds.' };
const SETUP = { mode: 'ai', map: 0, side: 0, cos: ['cogsworth', 'grimsteel'], level: 'normal' };
function openSetup(mode) {
  SETUP.mode = mode; showScreen('setup');
  $('setupTitle').textContent = mode === 'hot' ? 'Two players · one device' : mode === 'net' ? 'Host an online battle' : 'Choose a battlefield';
  $('bStart').textContent = mode === 'net' ? 'Host' : 'Start';
  renderSetup();
}
function renderSetup() {
  const S2 = SETUP;
  $('maps').innerHTML = ST_MAPS.map((m, i) => { const pr = progress[m.id];
    return `<button class="mapc${i === S2.map ? ' sel' : ''}" data-i="${i}"><span class="mm"></span><div><b>${i + 1}. ${UI.esc(m.name)} ${pr && pr.won ? '<span class="medal">✪</span>' : ''}</b><span>${m.w}×${m.h} · ${UI.esc(m.blurb)}</span></div></button>`; }).join('');
  $('maps').querySelectorAll('.mapc').forEach((b, i) => { b.querySelector('.mm').replaceWith(UI.minimap(ST_MAPS[i], 3)); b.onclick = () => { S2.map = i; SFX.play('blip'); renderSetup(); }; });
  const hot = S2.mode === 'hot';
  $('sideSeg').innerHTML = DATA.FACTIONS.map((f, i) => `<button class="btn dark${S2.side === i ? ' on' : ''}" data-i="${i}">${f.short}</button>`).join('');
  $('sideSeg').parentElement.querySelector('h3').hidden = hot; $('sideSeg').hidden = hot;
  $('sideSeg').querySelectorAll('button').forEach(b => b.onclick = () => { S2.side = +b.dataset.i; SFX.play('blip'); renderSetup(); });
  const me = hot ? 0 : S2.side;
  $('coH0').textContent = hot ? DATA.FACTIONS[0].name : 'Your commander · ' + DATA.FACTIONS[me].short;
  $('coH1').textContent = hot ? DATA.FACTIONS[1].name : 'Enemy commander · ' + DATA.FACTIONS[1 - me].short;
  const coCards = (fac, slot) => Object.entries(DATA.COS).filter(([, c]) => c.fac === fac).map(([id, c]) =>
    `<button class="co${S2.cos[fac] === id ? ' sel' : ''}" data-id="${id}" data-f="${fac}"><img src="${PORTRAIT.portraitURL(id, S2.cos[fac] === id ? 'happy' : 'calm')}" alt=""><div><b>${c.short}</b>“${UI.esc(c.line)}”<br><i>${UI.esc(c.passive.text)}</i><br><i>Overdrive · ${UI.esc(c.od.name)}:</i> ${UI.esc(c.od.text)}</div></button>`).join('');
  $('cos0').innerHTML = coCards(me, 0); $('cos1').innerHTML = coCards(1 - me, 1);
  document.querySelectorAll('#setup .co').forEach(b => b.onclick = () => { S2.cos[+b.dataset.f] = b.dataset.id; SFX.play('blip'); renderSetup(); });
  $('diffBox').hidden = hot || S2.mode === 'net';
  $('diffSeg').innerHTML = ['easy', 'normal', 'hard'].map(l => `<button class="btn dark${S2.level === l ? ' on' : ''}" data-l="${l}">${l}</button>`).join('') + `<span class="dtext">${DIFF_TEXT[S2.level]}</span>`;
  $('diffSeg').querySelectorAll('button').forEach(b => b.onclick = () => { S2.level = b.dataset.l; SFX.play('blip'); renderSetup(); });
}
on('bStart', () => {
  const S2 = SETUP, hot = S2.mode === 'hot';
  if (S2.mode === 'net') { NET.host({ map: S2.map, cos: S2.cos.slice(), side: S2.side }); return; }
  const ctrl = hot ? ['human', 'human'] : S2.side === 0 ? ['human', 'ai'] : ['ai', 'human'];
  const bonus = ctrl.map(c => c === 'ai' && S2.level === 'hard' ? HARD_BONUS : 0);
  startGame({ mode: S2.mode, map: S2.map, cos: S2.cos.slice(), ctrl, level: S2.level, bonus, seed: (Math.random() * 1e9) | 0 });
});

// ── title diorama ───────────────────────────────────────────────────────────
function titleScene() {
  startGame({ mode: 'demo', demo: true, map: 2, cos: ['cogsworth', 'grimsteel'], ctrl: ['none', 'none'], seed: 3 });
  camTo(G.S.w / 2, G.S.h / 2, true); G.titleT = 0;
}

// ── main loop ───────────────────────────────────────────────────────────────
let time = 0, lastPulse = -1, puffT = 0;
function frame(dt, draw = true) {
  if (G.screen === 'game' && G.cfg.mode !== 'net' && !$('pause').hidden) return;
  time += dt; gtime += dt;
  for (let i = timers.length - 1; i >= 0; i--) if (timers[i].t <= gtime) { const r = timers[i].r; timers.splice(i, 1); r(); }
  if (BATTLE.active) { BATTLE.update(dt); if (BATTLE.active) { if (draw) BATTLE.render(); return; } }
  if (G.screen === 'title' && G.S) { G.titleT += dt; G.cam.x = G.S.w / 2 + Math.sin(G.titleT * .12) * 4; G.cam.z = G.S.h / 2 + Math.sin(G.titleT * .09) * 1.5; clampCam(); }
  // ease the camera toward its target; PIX.camera snaps it to whole pixels
  const c = G.cam, k = Math.min(1, dt * 8); c.sx += (c.x - c.sx) * k; c.sz += (c.z - c.sz) * k;
  WORLD.tick(time);
  BOARD.update(dt, time, camera);
  FX.update(dt, camera);
  // chimney smoke from buildings
  puffT -= dt;
  if (puffT <= 0 && WORLD.props.size) {
    puffT = .25; const all = [...WORLD.props.values()], e = all[(Math.random() * all.length) | 0];
    for (const s of e.g.userData.smoke) { const p = s.clone(); e.g.localToWorld(p); if (Math.random() < .6) FX.puff(p.x, p.y, p.z, e.p.k === 'factory' ? 'smoke' : 'steam'); }
  }
  const pl = Math.floor(time * 3) % 2; if (pl !== lastPulse && G.ui.st !== 'idle') { lastPulse = pl; pulse = pl; redraw(); }
  if (draw) { PIX.camera(camera, c.sx, c.sz); PIX.render(scene, camera, { shake: FX.off }); }
}
addEventListener('resize', () => { PIX.resize(); clampCam(); });

// ── online hooks (net.js calls these) ───────────────────────────────────────
const GAMEAPI = { startGame, execute, get G() { return G; }, showScreen, toTitle, refreshHUD, store, save, wait, openSetup };

// ── boot ────────────────────────────────────────────────────────────────────
if (Q.has('gallery')) {
  const GMAP = { id: 'gal', name: 'Gallery', w: 13, h: 5, rows: ['.............', '.............', '=============', '.............', '.............'], props: [], funds: [0, 0],
    units: DATA.ORDER.flatMap((k, i) => [{ k, x: 1 + i, y: 1, o: 0 }, { k, x: 1 + i, y: 3, o: 1 }]) };
  ST_MAPS.push(GMAP); startGame({ mode: 'demo', demo: true, map: ST_MAPS.length - 1, cos: ['cogsworth', 'grimsteel'], ctrl: ['none', 'none'], seed: 1 }); showScreen('none');
} else if (Q.has('map')) {
  const lvl = Q.get('ai') || 'normal', m = +Q.get('map');
  showScreen('game'); startGame({ mode: Q.has('hot') ? 'hot' : 'ai', map: m, cos: ['cogsworth', 'grimsteel'], ctrl: Q.has('hot') ? ['human', 'human'] : Q.has('aivai') ? ['ai', 'ai'] : ['human', 'ai'], level: lvl, bonus: [0, lvl === 'hard' ? HARD_BONUS : 0], seed: +(Q.get('seed') || 7) });
} else { toTitle(); if (Q.get('join') && NET.open) NET.open(Q.get('join')); }

if (IS_TEST) {
  window.TEST = { G, CORE, DATA, PIX, UI, BOARD, BATTLE, AIW, startGame, onTap, onHover, cancel, execute, endTurn, openSetup, toTitle, tileScreen, zoom,
    async step(sec, dt = 1 / 30) { for (let t = 0; t < sec; t += dt) { frame(dt, false); await Promise.resolve(); if (((t / dt) | 0) % 6 === 0) await new Promise(r => setTimeout(r, 0)); } },
    render() { frame(0, true); },
    async until(fn, max = 60, dt = 1 / 30) { for (let t = 0; t < max && !fn(); t += dt) { frame(dt, false); await Promise.resolve(); if (((t / dt) | 0) % 6 === 0) await new Promise(r => setTimeout(r, 0)); } return fn(); },
    set(k, v) { PIX[k] = v; PIX.resize(); clampCam(); } };
  frame(0, true);
} else {
  let last = performance.now();
  const loop = now => { frame(Math.min(.05, (now - last) / 1000)); last = now; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
