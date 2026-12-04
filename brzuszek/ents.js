'use strict';
// Mikro-Doktor: Brzuszek — wszystko, co pływa w jelicie: plan poziomu (planLevel), zachowania bakterii i szefów, zbieranie,
// strzały, power-upy i JEDNA reguła kolizji dla wszystkich (collideAll): obiekt ma obrys (r), nie wchodzi w ścianę (gutR),
// nie przenika innych (rozsuwanie w układzie rury), a dotknięcie łodzi wywołuje onTouch. TEST liczy przenikania (penetrations).
// Współrzędne obiektu: s (wzdłuż), th (kąt: 0 dno), d (odległość środka od ściany); świat: gutAt(s, th, d).
// wymaga: brzuszek/gut.js, brzuszek/models.js, brzuszek/route.js, brzuszek/sfx.js; stan gry (G, SUBS, say, banner, puff, sparks) z game.js

const ents = [], bullets = [], plan = [];
const SUB_R = .95;
const BUG_SC = { rod: 1.35, staph: 1.3, staphMini: 1.3, strep: 1.3, spiral: 1.3, virus: 1.3, slime: 1.35, good: 1.3, worm: 1.4, food: 1.2, poop: 1.2 };     // powiększenie stworów (czytelne na telefonie)
const BAD = { rod: 1, staph: 2, staphMini: 1, strep: 1, spiral: 3, virus: 2, slime: 2, worm: 1 };           // życie złych bakterii
const KIND_SAY = {
  rod: 'Pałeczka! Pływa wężykiem. Strzelaj!', staph: 'Gronkowiec! Trafiony rozpada się na małe kulki.', strep: 'Paciorkowiec — długi łańcuszek. Strzelaj po kolei!',
  spiral: 'Spiralka wierci się w ścianie. Trzy strzały!', virus: 'Wirus-jeżyk! Kłuje — omiń go albo zestrzel.', slime: 'Glut! Spada z sufitu i klei się do szyby.',
  worm: 'Owsiki wychylają się ze ściany!', good: 'To dobra bakteria — niebieska albo różowa, z aureolką. Nie strzelaj! Dotknij jej, to będzie ci pomagać.',
  food: 'Kawałek jedzenia! Omiń go albo rozstrzel.', gas: 'Bańka gazu! Wpłyń w nią — pierd-turbo!', poop: 'Kupa się toczy! Omiń ją albo rozstrzel.', jet: 'Uwaga, żółć tryska ze ściany! Przepłyń, kiedy przestanie.',
  power: 'Kapsułka z niespodzianką! Wpłyń w nią.', mucus: 'Nitki śluzu — przepłyń, same się zerwą.',
};
const _wp = new T.Vector3(), _wq = new T.Vector3();
function entPos(e, out) { return gutAt(e.s, e.th, e.d, out || e.m.g.position); }

// ---------- plan poziomu (deterministyczny) ----------
function planLevel(lv) {
  plan.length = 0; const D = LEVELS[lv], L = GUT.L, end = L - (D.boss ? 75 : 45); seed = 9100 + lv*131; let badN = 0, vitN = 0;
  const kinds = Object.keys(D.mix), wsum = kinds.reduce((a, k) => a + D.mix[k], 0), pickKind = () => { let x = rnd()*wsum; for (const k of kinds) { x -= D.mix[k]; if (x <= 0) return k; } return kinds[0]; };
  const add = o => { plan.push(o); return o; };
  for (let s = 55; s < end; s += D.every*rr(.7, 1.25)) {
    const k = pickKind(), th0 = rr(-1, 1);
    if (k === 'rod') for (let i = 0, n = 1 + (rnd()*2.5 | 0); i < n; i++) { add({ s: s + i*4, kind: 'rod', th: th0 + rr(-.6, .6) }); badN++; }
    else if (k === 'staph') for (let i = 0, n = 1 + (rnd() < .4); i < n; i++) { add({ s: s + i*6, kind: 'staph', th: rr(-1.2, 1.2) }); badN += 7; }
    else if (k === 'strep') { add({ s, kind: 'strep', th: th0, n: 5 + (rnd()*3 | 0) }); badN += 6; }
    else if (k === 'spiral') for (let i = 0, n = 1 + (rnd() < .5); i < n; i++) { add({ s: s + i*7, kind: 'spiral', th: rr(.5, 2.6)*(rnd() < .5 ? -1 : 1) }); badN++; }
    else if (k === 'virus') for (let i = 0, n = 2 + (rnd()*2 | 0); i < n; i++) { add({ s: s + i*5 + rr(-2, 2), kind: 'virus', th: rr(-1.1, 1.1) }); badN++; }
    else if (k === 'slime') { add({ s, kind: 'slime', th: PI + rr(-.4, .4) }); badN++; }
    else if (k === 'worm') for (let i = 0, n = 2 + (rnd()*2 | 0); i < n; i++) { add({ s: s + i*3.5, kind: 'worm', th: rr(.4, 1.3)*(i % 2 ? 1 : -1) }); badN++; }
    if (rnd() < D.good) add({ s: s + rr(8, 16), kind: 'good', th: rr(-1, 1), pink: rnd() < .5 });
  }
  // witaminki: łuki po 6 (prowadzą sterowanie); jelito cienkie — więcej
  for (let s = 40; s < end; s += 34/(D.vitaminsX || 1)*rr(.8, 1.2)) { const a = rr(-1.15, 1.15), b = clamp(a + rr(-1, 1), -1.2, 1.2), n = 6;
    for (let i = 0; i < n; i++) { add({ s: s + i*2.2, kind: 'vit', th: a + (b - a)*i/(n - 1), v: (s/9 | 0) + i }); vitN++; } }
  const pus = lv === 0 ? ['triple', 'shield', 'turbo', 'magnet'] : ['triple', 'laser', 'shield', 'magnet', 'turbo', 'helpers', 'bomb'];
  for (let s = 95, i = 0; s < end; s += rr(110, 150), i++) add({ s, kind: 'power', th: rr(-.8, .8), pu: i < pus.length ? pus[i] : pus[rnd()*pus.length | 0] });
  if (D.food.length) for (let s = 70; s < end; s += rr(45, 75)) add({ s, kind: 'food', th: rr(-1, 1), food: D.food[rnd()*D.food.length | 0] });
  if (D.gas) for (let s = 60; s < L - 30; s += rr(38, 60)) add({ s, kind: 'gas', th: rr(-.9, .9) });
  if (D.poop) for (let s = 120; s < end; s += rr(70, 100)) { add({ s, kind: 'poop', th: rr(-.5, .5) }); badN++; }
  if (D.jets) for (let s = 80; s < end; s += rr(70, 95)) add({ s, kind: 'jet', th: rr(.7, 1.3)*(rnd() < .5 ? -1 : 1) });
  for (let s = 85; s < end; s += rr(80, 120)) add({ s, kind: 'mucus', th: rr(-.5, .5) });
  if (lv === 0) add({ s: 7, kind: 'uvula', th: PI });
  if (D.boss && D.boss !== 'tapeworm') add({ s: L - 48, kind: 'boss', boss: D.boss });     // tasiemiec startuje z łodzią (pościg)
  plan.sort((a, b) => a.s - b.s);
  G.badTotal = badN + (D.boss ? 1 : 0); G.vitTotal = vitN;
}
// ---------- tworzenie ----------
function spawnEnt(p) {
  const e = Object.assign({ hp: 1, d: 2, t: rnd()*10, vs: 0, solid: true, bad: false }, p); let M;
  switch (p.kind) {
    case 'rod': M = mkRod(); Object.assign(e, { hp: BAD.rod, bad: true, d: rr(2, 3.6), vs: -rr(.5, 2) }); break;
    case 'staph': case 'staphMini': M = mkStaph(p.kind === 'staphMini'); Object.assign(e, { hp: BAD[p.kind], bad: true, d: p.d || rr(2.2, 3.4) }); break;
    case 'strep': M = mkStrep(!p.chainI); Object.assign(e, { hp: 1, bad: true, d: 2.6 }); break;
    case 'spiral': M = mkSpiral(); Object.assign(e, { hp: BAD.spiral, bad: true, d: 1.3 }); break;
    case 'virus': M = mkVirus(); Object.assign(e, { hp: BAD.virus, bad: true, d: rr(1.6, 3) }); break;
    case 'slime': M = mkSlime(); Object.assign(e, { hp: BAD.slime, bad: true, d: 1 }); break;
    case 'worm': M = mkWorm(); Object.assign(e, { hp: 1, bad: true, d: .8, ext: 0 }); break;
    case 'good': M = mkGood(p.pink); Object.assign(e, { good: true, d: rr(2.2, 3.4) }); break;
    case 'vit': M = mkVit(p.v || 0); Object.assign(e, { solid: false, d: 1.6, pick: true }); break;
    case 'power': M = mkPower(p.pu); Object.assign(e, { solid: false, d: 1.9, pick: true }); break;
    case 'food': M = mkFood(p.food); Object.assign(e, { hp: 2, d: rr(1.6, 3) }); break;
    case 'gas': { const sz = rr(.9, 1.4); M = mkGas(sz); Object.assign(e, { solid: false, d: sz + rr(.3, 2), pick: true }); break; }
    case 'poop': M = mkPoop(.75, rnd() < .5 ? 'happy' : 'angry'); Object.assign(e, { hp: 3, bad: true, d: 1.1, vs: -3 }); break;
    case 'drop': M = mkDrop(); Object.assign(e, { hp: 1, bad: true, d: .5, solid: true, drop: true }); break;
    case 'jet': { M = mkJet(1); Object.assign(e, { solid: false, d: 0, on: 0, jt: rnd()*4 }); break; }
    case 'mucus': { const a = gutAt(p.s, p.th + 1.6, -.4), b = gutAt(p.s + 1.5, p.th - 1.6, -.4); M = { g: mkMucus(a, b, gutR(p.s)*.45), anim() {} }; Object.assign(e, { solid: false, d: 0, fixed: true, a, b }); break; }
    case 'uvula': { const g = new T.Group(), b = ell(1.2, 2.4, 1.2, gloss(0xf07a8a), 0, -1.6, 0, g); M = { g, anim(t) { g.rotation.z = Math.sin(t*2)*.15; } }; Object.assign(e, { solid: false, d: 0, wallUp: true }); break; }
    case 'boss': return spawnBoss(p);
  }
  if (BUG_SC[p.kind]) { M.g.scale.multiplyScalar(BUG_SC[p.kind]); M.r *= BUG_SC[p.kind]; }
  e.m = M; e.r = p.r || M.r; e.sc0 = M.g.scale.x; scene.add(M.g); if (!e.fixed) entPos(e); ents.push(e);
  if (e.wallUp) { const F = gutFrame(e.s); M.g.position.copy(gutAt(e.s, e.th, 0)); M.g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(F.r, F.u, F.t.clone().negate())); }
  if (p.kind === 'strep' && !p.chainI) { e.chain = ++G.chainId; let prev = e; for (let i = 1; i < (p.n || 5); i++) { const f = spawnEnt({ kind: 'strep', s: p.s + i*1.05, th: p.th, chainI: i }); f.chain = e.chain; f.lead = prev; prev = f; } }
  if (KIND_SAY[e.kind] && e.kind !== 'vit' && !G.said[e.kind]) { G.said[e.kind] = 1; G.sayQ.push({ s: e.s - 30, txt: KIND_SAY[e.kind] }); }
  return e;
}
function removeEnt(e) { e.dead = true; scene.remove(e.m.g); const i = ents.indexOf(e); if (i >= 0) ents.splice(i, 1); if (e.parts) e.parts.forEach(p => scene.remove(p)); }

// ---------- szefowie ----------
function spawnBoss(p) {
  const kind = p.boss, e = { kind: 'boss', boss: kind, s: p.s, th: 0, d: 2, t: 0, solid: true, bad: true, heavy: kind !== 'tapeworm', hp: 0, phase: 'wait' };
  if (kind === 'helico') { e.m = mkSpiral(3); e.hp = e.hp0 = 18; e.d = 6; e.name = 'Helikobakter'; }
  else if (kind === 'tapeworm') { e.m = mkTapeHead(); e.m.g.scale.setScalar(1.7); e.m.r *= 1.7; e.hp = e.hp0 = 16; e.name = 'Tasiemiec'; e.s = -14; e.phase = 'chase'; e.d = gutR(0)*.6; e.parts = []; e.trail = [];
    for (let i = 0; i < 26; i++) { const sg = mkTapeSeg(i); scene.add(sg); e.parts.push(sg); } }
  else if (kind === 'plug') { e.m = mkPoop(2.7, 'angry'); e.hp = e.hp0 = 20; e.name = 'Korek z kupy'; e.d = 99; }
  else if (kind === 'chase') { e.m = mkPoop(2.6, 'grin'); e.hp = 1e9; e.name = 'Wielka kupa'; e.s = -30; e.d = 99; e.phase = 'chase'; e.bad = false; }
  e.r = e.m.r; e.sc0 = e.m.g.scale.x; scene.add(e.m.g); ents.push(e); G.boss = e; entPos(e); return e;
}
function bossUpdate(e, dt) {
  const sub = SUBS, t = (e.t += dt);
  if (e.boss === 'helico') {
    if (e.phase === 'wait' && sub.s > e.s - 40) { e.phase = 'fight'; bossStart(e, 'Helikobakter! Wierci wrzód w żołądku. Strzelaj w niego!'); }
    if (e.phase === 'fight') { e.th = Math.sin(t*.7)*1.3; e.d = gutR(e.s)*.55 + Math.sin(t*1.3)*1.5; e.s = e.s0 + Math.sin(t*.5)*3;
      if ((e.spit = (e.spit || 2) - dt) <= 0) { e.spit = rr(1.6, 2.6)/(G.adult ? 1.4 : 1); const d = spawnEnt({ kind: 'drop', s: e.s - 3, th: e.th }); d.d = e.d; d.vs = -9; d.dv = 0; d.homing = true; } }
  } else if (e.boss === 'tapeworm') {
    if (e.phase === 'chase') {      // goni łódź od tyłu; dogania, gdy łódź zwalnia
      const want = sub.s - (sub.v > 9 ? 16 : 7), vv = clamp((want - e.s)*1.2, -2, 15); e.s += vv*dt; e.th += angD(sub.th, e.th)*dt*1.2; e.d = gutR(e.s)*.6;
      if (sub.s > GUT.L*.25 && !e.toldChase) { e.toldChase = 1; say('Tasiemiec nas goni! Płyń szybko do przodu!'); BZ.roar(); }
      if (sub.s > G.bossS - 30) { e.phase = 'over'; e.ot = 0; e.m.g.scale.setScalar(e.sc0 = .9); e.r = 1.6*.9;     /* przepływa górą — chudnie, żeby zmieścić się nad łodzią */ say('Tasiemiec przepływa górą… i zagradza drogę!'); }
    } else if (e.phase === 'over') { e.ot += dt; const k = Math.min(1, e.ot/2.2); e.s = lerp(e.s, G.bossS, k*.12 + .02); e.th += angD(PI, e.th)*.08; e.d = e.r + .1; if (k >= 1) { e.phase = 'fight'; e.heavy = true; e.m.g.scale.setScalar(e.sc0 = 1.7); e.r = 1.6*1.7; e.s = G.bossS; e.s0 = e.s; bossStart(e, 'Strzelaj tasiemcowi w głowę!'); } }
    else if (e.phase === 'fight') { e.th = Math.sin(t*.9)*.9; e.d = gutR(e.s) - .3 - Math.abs(Math.sin(t*1.7))*.8; e.s = e.s0 + Math.sin(t*.8)*2; }      // głowa na środku rury, nad łodzią
    // segmenty: ślad głowy w układzie rury
    e.trail.unshift({ s: e.s, th: e.th, d: e.d }); if (e.trail.length > 400) e.trail.pop();
    let acc = 0, j = 0; for (let i = 0; i < e.parts.length; i++) { const need = (i + 1)*1.25; while (j < e.trail.length - 1 && acc < need) { const a = e.trail[j], b = e.trail[j + 1]; acc += Math.abs(a.s - b.s) + Math.abs(a.th - b.th)*2 + .001; j++; }
      const q = e.trail[j], pp = gutAt(q.s + (e.phase === 'chase' ? -need*.2 : 0), q.th + Math.sin(t*3 - i*.5)*.12, q.d, e.parts[i].position), F = gutFrame(q.s);
      e.parts[i].quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(F.r, F.u, F.t.clone().negate())); e.parts[i].rotateZ(q.th); e.parts[i].scale.setScalar(1 - i/e.parts.length*.55); }
  } else if (e.boss === 'plug') {
    if (e.phase === 'wait' && sub.s > e.s - 40) { e.phase = 'fight'; bossStart(e, 'Wielki korek z kupy zatkał jelito! Rozstrzel go!'); }
    e.d = 99; e.th = 0;
  } else if (e.boss === 'chase') {      // wielka kupa toczy się za łodzią (odbytnica)
    const want = sub.s - (sub.v > 10 ? 20 : 11), vv = clamp((want - e.s)*1.1, 0, 14); e.s = Math.max(e.s + vv*dt, -40); e.th = sub.th*.5; e.m.g.rotation.x -= vv*dt*.25;
    if (!e.told && sub.s > 25) { e.told = 1; say('Wielka kupa toczy się za nami! Uciekaj do wyjścia!'); BZ.roar(); }
  }
}
function bossStart(e, txt) { e.s0 = e.s; G.bossOn = true; G.bossT = 0; say(txt); BZ.roar(); banner(e.name + '!', 'red'); $('bossBar').hidden = false; }
function bossDown(e) {
  G.bossOn = false; G.kills++; $('bossBar').hidden = true; banner('Pokonany!', 'mint'); BZ.win(); SFX.fart(.9);
  const p = entPos(e, _wp.clone()); for (let i = 0; i < 40; i++) sparks(p, 7, e.boss === 'plug' ? [.55, .32, .15] : [1, .6, .3], 1.2);
  if (e.boss === 'plug') for (let i = 0; i < 4; i++) { const q = spawnEnt({ kind: 'poop', s: e.s + 2 + i*3.2, th: (i - 1.5)*.6 }); q.vs = 4 + i*.5; q.bad = false; q.hp = 99; q.fleeing = true; }     // kupki uciekają przez zwieracz
  puff(p, 3, 0x9adf3a, 2.5, 8); removeEnt(e); G.boss = null; say(e.boss === 'tapeworm' ? 'Tasiemiec ucieka! Brawo!' : 'Brawo! Droga wolna!');
}

// ---------- zachowania ----------
function updateEnts(dt) {
  const sub = SUBS;
  // pojawianie z planu (70 jednostek przed łodzią), znikanie za łodzią
  while (G.planI < plan.length && plan[G.planI].s < sub.s + 75) spawnEnt(plan[G.planI++]);
  while (G.sayQ.length && G.sayQ[0].s < sub.s) { const q = G.sayQ.shift(); say(q.txt); }
  for (const e of ents.slice()) {
    if (e.dead) continue; e.t += dt; const t = e.t;
    if (e.kind !== 'boss' && e.kind !== 'mucus' && e.kind !== 'uvula' && e.s < sub.s - 22 && !e.follow) { removeEnt(e); continue; }
    if (e.stun > 0) { e.stun -= dt; e.th += Math.sin(t*20)*dt; }
    else switch (e.kind) {
      case 'rod': e.s += e.vs*dt; e.th += Math.sin(t*1.7)*dt*.7; e.d += Math.cos(t*1.3)*dt*.8; if (e.s - sub.s < 25 && e.s > sub.s) e.th += clamp(angD(sub.th, e.th), -1, 1)*dt*.5; break;
      case 'staph': case 'staphMini': e.th += Math.sin(t*.9)*dt*.3; e.d += Math.sin(t*1.1)*dt*.4; if (e.kind === 'staphMini') { e.s += (e.vs || 0)*dt; e.vs *= .97; } break;
      case 'strep': if (!e.lead || e.lead.dead) { e.lead = null; e.s -= dt*1.2; e.th += Math.sin(t*1.4)*dt*.9; e.d = clamp(e.d + Math.cos(t*1.1)*dt*1.2, 1.5, 4); }
        else { const L = e.lead; e.th += angD(L.th, e.th)*dt*3; e.d += (L.d - e.d)*dt*3; e.s += (L.s + 1.05 - e.s)*dt*4; } break;
      case 'spiral': if (!e.lunge && e.s - sub.s < 14 && e.s > sub.s && rnd() < dt*.5) e.lunge = 1; if (e.lunge) { e.d += dt*2.4; e.th += clamp(angD(sub.th, e.th), -1, 1)*dt; if (e.d > 3.5) e.lunge = 0; } else e.d = Math.max(e.r + .1, e.d - dt); break;
      case 'virus': e.d += Math.sin(t*1.6)*dt*.5; e.th += Math.sin(t*.7)*dt*.15; break;
      case 'slime': if (!e.fall && e.s - sub.s < 16) { e.fall = 1; BZ.slurp(); } if (e.fall) { const down = Math.abs(e.th) < PI/2; e.d += (down ? -1 : 1)*dt*4.5; if (down) { e.th += clamp(angD(sub.th, e.th), -1, 1)*dt*.8; if (e.d < e.r + .3) { removeEnt(e); continue; } } } break;
      case 'worm': { const near = e.s - sub.s < 18 && e.s > sub.s - 4; e.ext = clamp(e.ext + (near ? dt*1.5 : -dt), 0, 1); e.d = .5 + e.ext*1.4; e.m.g.visible = e.ext > .05; break; }
      case 'good': if (e.follow) { if (!e.small) { e.small = 1; e.m.g.scale.multiplyScalar(.6); e.sc0 = e.m.g.scale.x; e.r *= .6; }      // pomocnik: mniejszy, płynie obok łodzi (nie zasłania kamery)
          const side = e.slot % 2 ? 1 : -1, a = G.t*1.6 + e.slot; e.s += (sub.s + .4 + (e.slot >> 1)*1.3 + Math.sin(a)*.3 - e.s)*dt*4; e.th += angD(sub.th + side*(1.05 + (e.slot >> 1)*.25), e.th)*dt*4; e.d += (SUB_R + .5 + Math.cos(a)*.3 - e.d)*dt*3;
          if ((e.eatT = (e.eatT || 0) - dt) <= 0) { const v = ents.find(o => o.bad && !o.dead && o.kind !== 'boss' && Math.abs(o.s - e.s) < 16 && o.kind !== 'drop' && o.kind !== 'poop'); if (v) { e.eatT = 2.6; shoot(e, v, true); } } }
        else { e.th += Math.sin(t*.8)*dt*.4; e.d += Math.cos(t*.9)*dt*.4; } break;
      case 'food': e.th += Math.sin(t*.4)*dt*.2; break;
      case 'poop': e.s += e.vs*dt; e.m.g.rotation.x -= e.vs*dt*.6; if (e.fleeing) { e.th += Math.sin(t)*dt; if (GUT.gate && e.s > GUT.gate.s - 8) { removeEnt(e); continue; } } break;
      case 'drop': if (e.homing) { e.s += e.vs*dt; e.th += clamp(angD(sub.th, e.th), -1, 1)*dt*1.5; e.d += (SUB_R + .1 - e.d)*dt*1.2; if (e.t > 4) { removeEnt(e); continue; } }
        else { const down = Math.abs(e.th) < PI/2; e.dv = (e.dv || 0) + 18*dt; e.d += (down ? -1 : 1)*e.dv*dt; if (down && e.d < e.r + .3) { puff(entPos(e, _wq), .8, 0xb8ff3a, .6, 2); BZ.sizzle(); removeEnt(e); continue; } } break;
      case 'gas': e.d += Math.sin(t)*dt*.3; break;
      case 'jet': { e.jt += dt; const ph = e.jt % 4.5; e.on = ph > 2.5 && ph < 4.3 ? 1 : 0; const c = e.m.cone; c.material.opacity = e.on ? .55 + Math.sin(t*30)*.1 : (ph > 2 && ph < 2.5 ? .12 : 0);
        const R = gutR(e.s)*1.9; c.scale.set(1, R, 1); c.position.y = R/2; if (e.on && rnd() < .5) sparks(gutAt(e.s, e.th, rr(.5, R)), 1.5, [1, .9, .2], .5); break; }
      case 'boss': bossUpdate(e, dt); break;
    }
    if (e.kind === 'vit' && G.pu.magnet > 0 && Math.abs(e.s - sub.s) < 14) { e.s += (sub.s - e.s)*dt*4; e.th += angD(sub.th, e.th)*dt*4; e.d += (SUB_R + .1 - e.d)*dt*4; }
    if (e.popT > 0 && (e.popT -= dt) <= 0) e.m.g.scale.setScalar(e.sc0);
    if (e.m.anim) e.m.anim(t, dt);
  }
  collideAll(dt);
  for (const e of ents) if (!e.fixed && !e.wallUp && !e.dead) placeEnt(e);
}
// ustawienie w świecie: pozycja z (s, th, d), przód (-z) w stronę łodzi, „góra” od ściany
const _m4 = new T.Matrix4(), _x = new T.Vector3(), _y = new T.Vector3(), _z = new T.Vector3();
function placeEnt(e) {
  const g = e.m.g; entPos(e);
  if (e.kind === 'worm' || e.kind === 'spiral' && !e.lunge) { const F = gutFrame(e.s), inw = _y.copy(F.u).multiplyScalar(Math.cos(e.th)).addScaledVector(F.r, -Math.sin(e.th));
    if (e.kind === 'worm') { g.quaternion.setFromUnitVectors(_x.set(0, 1, 0), inw); g.position.copy(gutAt(e.s, e.th, 0)); return; } }
  if (e.kind === 'jet') { const F = gutFrame(e.s), inw = _y.copy(F.u).multiplyScalar(Math.cos(e.th)).addScaledVector(F.r, -Math.sin(e.th)); g.position.copy(gutAt(e.s, e.th, 0)); g.quaternion.setFromUnitVectors(_x.set(0, 1, 0), inw); return; }
  const F = gutFrame(e.s); _z.copy(SUBS.pos).sub(g.position); if (e.kind === 'boss' && e.boss === 'chase') _z.copy(F.t);
  if (_z.lengthSq() < .01) _z.copy(F.t).negate(); _z.normalize().negate(); _x.crossVectors(F.u, _z).normalize(); _y.crossVectors(_z, _x);
  _m4.makeBasis(_x, _y, _z); g.quaternion.setFromRotationMatrix(_m4);
  if (e.m.E) lookEyes(e.m.E, SUBS.pos);
}

// ---------- JEDNA reguła kolizji ----------
const _sep = new T.Vector3(), _lat = new T.Vector3(), _rad = new T.Vector3(), _pa = new T.Vector3(), _pb = new T.Vector3();
// ściana: środek co najmniej r od najbliższej możliwej ściany; za osią rury → przejście na drugą stronę (th + π); obiekt szerszy niż rura — na osi
function wallClamp(e) { if (e.fixed || e.wallUp || e.kind === 'jet' || e.kind === 'worm') return; const R = gutR(e.s);
  if (e.d > R) { if (e.r + .05 > R || e.kind === 'boss') e.d = R; else { e.d = Math.max(e.r + .05, 2*R - e.d); e.th += PI; } }
  if (e.d < e.r + .05) e.d = Math.min(R, e.r + .05); e.th = Math.atan2(Math.sin(e.th), Math.cos(e.th)); }
function nudge(e, sep, k) {      // przesunięcie w świecie → (s, th, d)
  if (e.heavy || e.fixed || e.wallUp) return; const F = gutFrame(e.s), rad = Math.max(.3, gutR(e.s) - e.d);
  _lat.copy(F.u).multiplyScalar(Math.sin(e.th)).addScaledVector(F.r, Math.cos(e.th)); _rad.copy(F.u).multiplyScalar(Math.cos(e.th)).addScaledVector(F.r, -Math.sin(e.th));
  e.s += sep.dot(F.t)*k; e.th += sep.dot(_lat)*k/rad; e.d += sep.dot(_rad)*k;
}
function collideAll(dt) {
  const L = ents.filter(e => e.solid && !e.dead && !(e.kind === 'worm' && e.ext < .3)); let pen = 0;
  for (let it = 0; it < 3; it++) {
    for (const e of L) wallClamp(e);
    for (let i = 0; i < L.length; i++) { const a = L[i]; if (a.dead) continue; entPos(a, _pa);
      for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (b.dead || a.dead) continue; if (a.chain && a.chain === b.chain) continue; if (Math.abs(a.s - b.s) > a.r + b.r + 1) continue;
        if (a.boss === 'chase' || b.boss === 'chase') { const v = a.boss === 'chase' ? b : a; if (entPos(v, _pb).distanceTo(entPos(a.boss === 'chase' ? a : b, _pa)) < a.r + b.r) { if (v.bad || v.kind === 'food') hitEnt(v, 99, true); else v.s += 1; } entPos(a, _pa); continue; }
        entPos(b, _pb); _sep.subVectors(_pa, _pb); const dd = _sep.length(), need = a.r + b.r; if (dd >= need) continue;
        if (dd < 1e-4) _sep.set(rnd() - .5, rnd() - .5, rnd() - .5); _sep.normalize().multiplyScalar(need - dd + .02);
        const wa = b.heavy ? 1 : a.heavy ? 0 : .5; nudge(a, _sep, wa); nudge(b, _sep, -(1 - wa)); entPos(a, _pa); } }
  }
  for (const e of L) wallClamp(e);
  // łódź: dotknięcie (zbieranie / uderzenie), potem obiekt odsunięty od łodzi
  const sp = SUBS.pos;
  for (const e of ents.slice()) { if (e.dead || e.kind === 'jet' || e.kind === 'uvula') continue;
    if (e.kind === 'mucus') { if (!e.snap && Math.abs(e.s - SUBS.s) < 1.2) { e.snap = 1; BZ.slurp(); puff(SUBS.pos, .6, 0xf6ffd0, .8, 3); e.m.g.visible = false; } continue; }
    if (e.kind === 'worm' && e.ext < .3) continue;
    entPos(e, _pa); _sep.subVectors(_pa, sp); const dd = _sep.length(), need = e.r + SUB_R; if (dd >= need) continue;
    if (e.pick) { collect(e); continue; }
    onTouch(e);
    if (e.dead) continue; if (dd < 1e-4) _sep.copy(gutFrame(e.s).t); _sep.normalize().multiplyScalar(need - dd + .05);
    if (e.heavy) { const dir = e.s > SUBS.s ? -1 : 1; if (dir < 0) SUBS.v = Math.min(SUBS.v, 0);       // ciężki (szef): odsuwa łódź wzdłuż jelita, aż się nie stykają
      for (let k = 0; k < 40 && entPos(e, _pa).distanceTo(gutAt(SUBS.s, SUBS.th, SUB_R + .1, SUBS.pos)) < need + .02; k++) SUBS.s += dir*.15; } else { nudge(e, _sep, 1); wallClamp(e); const sg = e.s >= SUBS.s ? 1 : -1; for (let k = 0; k < 60 && entPos(e, _pa).distanceTo(SUBS.pos) < need; k++) e.s += sg*.12; }
    wallClamp(e);
  }
  // ostatni krok: para, która dalej na siebie nachodzi (ściśnięta przy ścianie / w zwężeniu), rozsuwa się wzdłuż jelita (lżejszy obiekt)
  for (let i = 0; i < L.length; i++) { const a = L[i]; if (a.dead) continue; entPos(a, _pa);
    for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (b.dead || a.chain && a.chain === b.chain || Math.abs(a.s - b.s) > a.r + b.r + 1) continue; const dd = _pa.distanceTo(entPos(b, _pb)), need = a.r + b.r; if (dd >= need - .1) continue;
      const m = b.heavy || b.kind === 'boss' ? a : b, o = m === a ? b : a, sg = m.s >= o.s ? 1 : -1; for (let k = 0; k < 90 && entPos(m, _pb).distanceTo(entPos(o, _pa)) < need; k++) m.s += sg*.12; entPos(a, _pa); } }
  // przenikania po rozsunięciu (TEST: ma być 0)
  for (let i = 0; i < L.length; i++) { const a = L[i]; if (a.dead) continue; entPos(a, _pa); if (_pa.distanceTo(sp) < a.r + SUB_R - .15) { pen++; if (G.penLog && G.penLog.length < 30) G.penLog.push('sub~' + a.kind + (a.boss || '') + (a.phase || '') + ' ' + (_pa.distanceTo(sp) - a.r - SUB_R).toFixed(2)); }
    for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (b.dead || (a.chain && a.chain === b.chain) || Math.abs(a.s - b.s) > a.r + b.r + 1) continue; if (_pa.distanceTo(entPos(b, _pb)) < a.r + b.r - .15) { pen++; if (G.penLog && G.penLog.length < 30) G.penLog.push(a.kind + (a.phase || '') + '~' + b.kind + ' ' + (_pa.distanceTo(_pb) - a.r - b.r).toFixed(2) + ' d' + a.d.toFixed(1) + '/' + b.d.toFixed(1)); } } }
  G.pen += pen; G.penMax = Math.max(G.penMax, pen);
}
function onTouch(e) {
  if (e.good) { if (!e.follow) { const n = ents.filter(o => o.follow).length; if (n < 3) { e.follow = true; e.slot = n; e.solid = false; BZ.ding(5); say('Dobra bakteria płynie z nami! Będzie zjadać złe.', true); } } return; }
  if (e.kind === 'food') { hurtSub(.35, false); return; }
  if (e.kind === 'boss' && e.boss === 'chase') { hurtSub(1, true); SUBS.v = Math.max(SUBS.v, 14); return; }
  if (e.kind === 'slime' && G.cam === 0) splatGlass();
  if (e.bad) { if (G.pu.turbo > 0) { hitEnt(e, 99); return; } hurtSub(1, true); if (e.kind === 'drop' || e.kind === 'slime') removeEnt(e); }
}
function collect(e) {
  if (e.kind === 'vit') { G.vits++; G.streak = G.vitT > 0 ? G.streak + 1 : 0; G.vitT = 1.2; BZ.ding(G.streak); sparks(entPos(e, _wp), 3, [1, .9, .4], .5); hudBump('vits'); }
  else if (e.kind === 'power') givePower(e.pu);
  else if (e.kind === 'gas') { G.pu.turbo = Math.max(G.pu.turbo, 2.2); SFX.fart(rr(.5, .9)); puff(SUBS.pos, 1.2, 0xbfe86a, 1.8, 6); banner('PRRRT! Turbo!', 'mint'); G.farts++; }
  removeEnt(e);
}
function givePower(k) {
  BZ.power(); const P = PU[k]; say(P.name + (k === 'bomb' ? ' Naciśnij przycisk z pigułką, kiedy będzie dużo złych bakterii.' : ''));
  if (k === 'bomb') { G.bombs++; hudPower(); return; }
  if (k === 'helpers') { for (let i = 0; i < 2; i++) { const h = spawnEnt({ kind: 'good', s: SUBS.s - 2, th: SUBS.th + (i ? .5 : -.5), pink: !!i }); const n = ents.filter(o => o.follow).length; if (n >= 4) { removeEnt(h); continue; } h.follow = true; h.slot = n; h.solid = false; } return; }
  G.pu[k] = k === 'shield' ? 12 : k === 'turbo' ? 3.5 : 10; hudPower();
}
function useBomb() {
  if (!G.bombs || !G.run) return; G.bombs--; hudPower(); BZ.roar(); flash('#ff9ae0');
  let goodN = 0; for (const e of ents.slice()) { if (e.s < SUBS.s - 5 || e.s > SUBS.s + 60) continue; if (e.good && !e.follow) { e.stun = 3; goodN++; } else if (e.bad && e.kind !== 'boss') hitEnt(e, 99); else if (e.kind === 'boss' && e.phase === 'fight') hitEnt(e, 4); }
  say(goodN ? 'Antybiotyk zabił złe bakterie… ale dobre też się przestraszyły! Dlatego antybiotyk bierzemy tylko, kiedy trzeba.' : 'Antybiotyk! Złe bakterie zniknęły.');
}
function hurtSub(k, loseVits) {
  if (SUBS.inv > 0) return; if (G.pu.shield > 0) { G.pu.shield = 0; hudPower(); BZ.pop(.6); puff(SUBS.pos, 1, 0x7ac8ff, 1.6, 5); SUBS.inv = .8; return; }
  G.hits++; SUBS.inv = 1.2; SUBS.v *= 1 - .6*k; G.shake = Math.max(G.shake, .5*k + .2); BZ.hit();
  if (loseVits && G.vits > 0) { const n = Math.min(3, G.vits); G.vits -= n; G.lost += n; for (let i = 0; i < n; i++) spawnEnt({ kind: 'vit', s: SUBS.s + rr(5, 10), th: SUBS.th + rr(-.6, .6), v: i }); hudBump('vits'); }
}
function hitEnt(e, dmg, byOther) {
  if (e.dead) return;
  if (e.good) { if (!e.follow) { e.stun = 1.5; G.goodHit++; BZ.ojej(); say('Ojej! To dobra bakteria! Nie strzelaj do niej.'); } return; }
  if (e.kind === 'boss') { if (e.phase !== 'fight' || e.boss === 'chase') { BZ.bump(); return; } e.hp -= dmg; e.m.g.scale.setScalar(e.sc0*1.07); e.popT = .12; BZ.splat(); hudBoss(e); if (e.hp <= 0) bossDown(e); return; }
  if (e.kind === 'vit' || e.kind === 'power' || e.kind === 'gas' || e.kind === 'jet' || e.kind === 'mucus' || e.kind === 'uvula') return;
  e.hp -= dmg; const p = entPos(e, _wp.clone());
  if (e.hp > 0) { BZ.splat(); sparks(p, 3, [1, 1, .6], .4); e.m.g.scale.setScalar(e.sc0*1.15); e.popT = .12; return; }
  const col = { rod: [.4, 1, .3], staph: [1, .75, .2], staphMini: [1, .75, .2], strep: [.75, .4, 1], spiral: [1, .4, .2], virus: [1, .35, .7], slime: [.6, 1, .2], worm: [1, 1, .9], poop: [.5, .3, .15], drop: [.7, 1, .2], food: [1, .8, .4] }[e.kind] || [1, 1, 1];
  for (let i = 0; i < 14; i++) sparks(p, 5, col, .7); puff(p, .7, new T.Color(col[0], col[1], col[2]).getHex(), 1.4, 3);
  BZ.pop(e.kind === 'staphMini' ? 1.5 : e.kind === 'poop' ? .6 : 1); if (e.bad && e.kind !== 'drop') { if (byOther) G.helpKills++; else { G.kills++; hudBump('kills'); } }
  if (e.kind === 'staph') for (let i = 0; i < 3; i++) { const m = spawnEnt({ kind: 'staphMini', s: e.s + rr(-.5, .5), th: e.th + (i - 1)*.5, d: e.d }); m.vs = rr(-2, 2); }
  if (e.kind === 'poop') for (let i = 0; i < 2; i++) { const q = spawnEnt({ kind: 'food', food: 'pea', s: e.s + rr(-1, 1), th: e.th + (i - .5) }); q.m.g.traverse(o => { if (o.isMesh) o.material = BUGM.poopD; }); q.hp = 1; }
  if (e.kind === 'food') { BZ.crack(); for (let i = 0; i < 6; i++) sparks(p, 4, [1, .85, .5], .8); }
  removeEnt(e);
}
// ---------- strzały ----------
const BUL_G = new T.SphereGeometry(.16, 10, 8), BUL_M = new T.MeshBasicMaterial({ color: new T.Color(.7, 2, 1.6) }), BUL_GOOD = new T.MeshBasicMaterial({ color: new T.Color(.9, 1.4, 2.2) });
function shoot(from, target, helper, thOff) {
  const m = new T.Mesh(BUL_G, helper ? BUL_GOOD : BUL_M); m.scale.set(1, 1, 2.6); scene.add(m);
  const b = { m, s: from.s + (helper ? 0 : 2.6), th: from.th + (thOff || 0), d: helper ? from.d : gutR(from.s) - SUB_R - .15, life: 1.5, target, v: (helper ? 4 : SUBS.v) + 38, helper };
  if (target && target.s !== undefined && !target.kind) { b.target = null; b.aim = target; }
  bullets.push(b); return b;
}
function updateBullets(dt) {
  for (const b of bullets.slice()) {
    b.life -= dt; const tg = b.target && !b.target.dead ? b.target : null, aim = tg || b.aim;
    b.s += b.v*dt; if (aim) { const k = Math.min(1, dt*(tg ? 9 : 4)); b.th += angD(aim.th, b.th)*k; b.d += ((tg ? tg.d : aim.d) - b.d)*k; if (tg && b.s > tg.s + 1) b.s = tg.s + .5; }
    const R = gutR(b.s); b.d = clamp(b.d, .2, R); gutAt(b.s, b.th, b.d, b.m.position); const F = gutFrame(b.s); b.m.lookAt(_wq.copy(b.m.position).add(F.t));
    let hit = null; for (const e of ents) { if (e.dead || !(e.bad || e.good || e.kind === 'food' || e.kind === 'boss') || (e.good && b.target !== e) || (b.helper && e.kind === 'boss')) continue; if (Math.abs(e.s - b.s) > e.r + 2) continue;
      if (entPos(e, _pa).distanceTo(b.m.position) < e.r + .35) { hit = e; break; } }
    if (hit) { hitEnt(hit, 1, b.helper); sparks(b.m.position, 2, [.6, 1, .9], .3); }
    if (hit || b.life <= 0) { scene.remove(b.m); bullets.splice(bullets.indexOf(b), 1); }
  }
}
// cel dla FIRE: najbliższa zła bakteria przed łodzią, w kadrze
function autoTarget(maxS) {
  let best = null, bs = 1e9; for (const e of ents) { if (e.dead || !(e.bad || e.kind === 'food') || e.kind === 'drop' && !e.homing) continue; if (e.kind === 'worm' && e.ext < .3) continue;
    const ds = e.s - SUBS.s; if (ds < 1 || ds > (maxS || 42)) continue; if (e.kind === 'boss' && e.phase !== 'fight') continue;
    const sc = ds + Math.abs(angD(e.th, SUBS.th))*gutR(e.s)*1.5 + (e.kind === 'food' ? 20 : 0); if (sc < bs) { bs = sc; best = e; } }
  return best;
}
function clearEnts() { for (const e of ents.slice()) removeEnt(e); for (const b of bullets) scene.remove(b.m); bullets.length = 0; G.boss = null; }
