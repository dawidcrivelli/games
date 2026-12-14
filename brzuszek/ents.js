'use strict';
// Mikro-Doktor: Brzuszek — wszystko, co pływa w jelicie: plan poziomu (planLevel), zachowania bakterii i szefów, zbieranie,
// strzały (przegrzewanie działka w game.js), power-upy i JEDNA reguła kolizji dla wszystkich (collideAll): obiekt ma obrys (r), nie wchodzi w ścianę (gutR),
// nie przenika innych (rozsuwanie w układzie rury) ani fałd poza dziurą (foldPush), a dotknięcie łodzi wywołuje onTouch. TEST liczy przenikania (penetrations).
// Bakterie ze sztuczkami: pancernik (tarcza — strzał z boku), skoczek (uniki), złodziejka (podpływa od tyłu, kradnie witaminki, oddaje po zestrzeleniu).
// Współrzędne obiektu: s (wzdłuż), th (kąt: 0 dno), d (odległość środka od ściany); świat: gutAt(s, th, d).
// wymaga: brzuszek/gut.js, brzuszek/models.js, brzuszek/route.js, brzuszek/sfx.js, brzuszek/bosses.js, brzuszek/obstacles.js; stan gry (G, SUBS, say, banner, puff, sparks) z game.js

const ents = [], bullets = [], plan = [];
const SUB_R = .95;
const BUG_SC = { rod: 1.35, staph: 1.3, staphMini: 1.3, strep: 1.3, spiral: 1.3, virus: 1.3, slime: 1.35, good: 1.3, worm: 1.4, food: 1.2, poop: 1.2, armor: 1.15, dodger: 1.3, thief: 1.3 };     // powiększenie stworów (czytelne na telefonie)
const BAD = { rod: 1, staph: 2, staphMini: 1, strep: 1, spiral: 3, virus: 2, slime: 2, worm: 1, armor: 3, dodger: 1, thief: 2 };
const NOT_KILL = { drop: 1, spike: 1, bub: 1 };            // pociski szefów — nie liczą się jako bakterie           // życie złych bakterii
const KIND_SAY = {
  rod: 'Pałeczka! Pływa wężykiem. Strzelaj!', staph: 'Gronkowiec! Trafiony rozpada się na małe kulki.', strep: 'Paciorkowiec — długi łańcuszek. Strzelaj po kolei!',
  spiral: 'Spiralka wierci się w ścianie. Trzy strzały!', virus: 'Wirus-jeżyk! Kłuje — omiń go albo zestrzel.', slime: 'Glut! Spada z sufitu i klei się do szyby.',
  worm: 'Owsiki wychylają się ze ściany!', good: 'To dobra bakteria — niebieska albo różowa, z aureolką. Nie strzelaj! Dotknij jej, to będzie ci pomagać.',
  food: 'Kawałek jedzenia! Omiń go albo rozstrzel.', gas: 'Bańka gazu! Wpłyń w nią — pierd-turbo!', poop: 'Kupa się toczy! Omiń ją albo rozstrzel.', jet: 'Żółć tryska ze ściany! Płyń drugą stroną albo poczekaj, aż przestanie.',
  power: 'Kapsułka z niespodzianką! Wpłyń w nią.', mucus: 'Nitki śluzu! Omiń je bokiem — kleją się.', fold: 'Fałda z dziurą! Płyń do świecącej dziury.',
  armor: 'Pancernik ma tarczę! Płyń w bok i strzelaj z boku.', dodger: 'Skoczek robi uniki! Strzelaj kilka razy.', thief: 'Uwaga, z tyłu płynie złodziejka witaminek! Uciekaj w bok. Zestrzel ją, to odda witaminki.',
};
// skórki (skins w poziomie, trasa Płuca): ten sam rodzaj i zachowanie, inny model i podpowiedź
const SKIN_SAY = { cold: 'Wirus kataru! Kanciasty, z pomarańczowymi guziczkami. Strzelaj!', pneumo: 'Dwoinki zapalenia płuc — dwie bakterie w płaszczyku. Robią uniki, strzelaj kilka razy!',
  mite: 'Roztocze z kurzu! Osiem nóżek. Pływa wężykiem — strzelaj!', smoke: 'Chmurka dymu! Spada z sufitu i brudzi szybę. Rozwiej ją strzałem.' };
const _wp = new T.Vector3(), _wq = new T.Vector3();
function entPos(e, out) { return gutAt(e.s, e.th, e.d, out || e.m.g.position); }

// ---------- plan poziomu (deterministyczny) ----------
function planLevel(lv) {
  plan.length = 0; const D = LEVELS[lv], L = GUT.L, end = L - (D.boss ? 75 : 45); seed = 9100 + lv*131 + (G.adult ? 7 : 0); let badN = 0, vitN = 0;
  const midS = D.mini ? Math.round(L*.5) : -999, every = D.every*(G.adult ? .78 : 1), clear = s => Math.abs(s - midS) > 30 && s < end;     // pusto wokół areny mini-szefa
  const kinds = Object.keys(D.mix), wsum = kinds.reduce((a, k) => a + D.mix[k], 0), pickKind = () => { let x = rnd()*wsum; for (const k of kinds) { x -= D.mix[k]; if (x <= 0) return k; } return kinds[0]; };
  const add = o => { plan.push(o); return o; };
  for (let s = 55; s < end; s += every*rr(.7, 1.25)) {
    if (!clear(s)) continue; const k = pickKind(), th0 = rr(-1, 1);
    if (k === 'rod') for (let i = 0, n = 1 + (rnd()*2.5 | 0); i < n; i++) { add({ s: s + i*4, kind: 'rod', th: th0 + rr(-.6, .6) }); badN++; }
    else if (k === 'staph') for (let i = 0, n = 1 + (rnd() < .4); i < n; i++) { add({ s: s + i*6, kind: 'staph', th: rr(-1.2, 1.2) }); badN += 7; }
    else if (k === 'strep') { add({ s, kind: 'strep', th: th0, n: 5 + (rnd()*3 | 0) }); badN += 6; }
    else if (k === 'spiral') for (let i = 0, n = 1 + (rnd() < .5); i < n; i++) { add({ s: s + i*7, kind: 'spiral', th: rr(.5, 2.6)*(rnd() < .5 ? -1 : 1) }); badN++; }
    else if (k === 'virus') for (let i = 0, n = 2 + (rnd()*2 | 0); i < n; i++) { add({ s: s + i*5 + rr(-2, 2), kind: 'virus', th: rr(-1.1, 1.1) }); badN++; }
    else if (k === 'slime') { add({ s, kind: 'slime', th: PI + rr(-.4, .4) }); badN++; }
    else if (k === 'worm') for (let i = 0, n = 2 + (rnd()*2 | 0); i < n; i++) { add({ s: s + i*3.5, kind: 'worm', th: rr(.4, 1.3)*(i % 2 ? 1 : -1) }); badN++; }
    else if (k === 'armor') { add({ s, kind: 'armor', th: th0*.8 }); badN++; }
    else if (k === 'dodger') for (let i = 0, n = 1 + (rnd() < .5); i < n; i++) { add({ s: s + i*5, kind: 'dodger', th: rr(-1, 1) }); badN++; }
    if (rnd() < D.good) add({ s: s + rr(8, 16), kind: 'good', th: rr(-1, 1), pink: rnd() < .5 });
  }
  // witaminki: łuki po 6 (prowadzą sterowanie); jelito cienkie — więcej
  for (let s = 40; s < end; s += 34/(D.vitaminsX || 1)*rr(.8, 1.2)) { const a = rr(-1.15, 1.15), b = clamp(a + rr(-1, 1), -1.2, 1.2), n = 6;
    for (let i = 0; i < n; i++) { let th = a + (b - a)*i/(n - 1); if (D.liquid && D.liquid.acid) th = (th >= 0 ? 1 : -1)*(.6 + Math.abs(th)*.5); add({ s: s + i*2.2, kind: 'vit', th, v: (s/9 | 0) + i }); vitN++; } }      // żołądek: na ścianach, z dala od kwasu
  const pus = lv === 0 ? ['triple', 'shield', 'turbo', 'magnet'] : ['triple', 'laser', 'shield', 'magnet', 'turbo', 'helpers', 'bomb'];
  for (let s = 95, i = 0; s < end; s += rr(110, 150), i++) add({ s, kind: 'power', th: rr(-.8, .8), pu: i < pus.length ? pus[i] : pus[rnd()*pus.length | 0] });
  if (D.food.length) for (let s = 70; s < end; s += rr(45, 75)) add({ s, kind: 'food', th: rr(-1, 1), food: D.food[rnd()*D.food.length | 0] });
  if (D.gas) for (let s = 60; s < L - 30; s += rr(38, 60)) add({ s, kind: 'gas', th: rr(-.9, .9) });
  if (D.poop) for (let s = 120; s < end; s += rr(70, 100)) { add({ s, kind: 'poop', th: rr(-.5, .5) }); badN++; }
  if (D.jets) for (let s = 80; s < end; s += rr(70, 95)) add({ s, kind: 'jet', th: rr(.7, 1.3)*(rnd() < .5 ? -1 : 1) });
  if (D.webs !== false) for (let s = 140; s < end; s += rr(150, 220)) if (clear(s)) add({ s, kind: 'mucus', th: rr(-.6, .6) });
  if (D.rides) for (let s = 38; s < end - 30; s += rr(D.rides[0], D.rides[1])) if (clear(s)) add({ s, kind: 'ride', th: rr(-.6, .6) });      // bańki do jazdy (airway.js)
  // fałdy z dziurą: przed każdą łuk witaminek prowadzi do dziury; wokół fałdy pusto (nic nie utknie w błonie)
  const foldS = []; if (D.folds) for (let s = 75; s < end - 20; s += rr(D.folds[0], D.folds[1])) { if (!clear(s) || Math.abs(s - midS) < 45 || D.fork && Math.abs(s - D.fork.s) < 24) continue; foldS.push([s, 7]); const th = D.liquid && D.liquid.acid ? (rnd() < .5 ? -1 : 1)*rr(.6, .95) : rr(-.9, .9); add({ s, kind: 'fold', th, lead: 1 });       // żołądek: dziura na ścianie, nie w kwasie na dnie
    for (let i = 0; i < 4; i++) { add({ s: s - 11 + i*2.2, kind: 'vit', th: th*(.4 + i*.2), v: i, lead: 1 }); vitN++; } }
  if (D.lid) { add({ s: D.lid, kind: 'fold', shape: 'lid', th: 0, lead: 1 }); foldS.push([D.lid, 10]); }      // nagłośnia (obstacles.js)
  // małżowiny: na zmianę z lewej i z prawej (slalom); po wolnej stronie bąbelki pokazują drogę; wokół nic innego (stwory nie utkną w wałach)
  if (D.turbs) for (let s = D.turbs[0], k = 0; s < D.turbs[1]; s += rr(33, 40), k++) { if (Math.abs(s - midS) < 45) continue; const side = k % 2 ? 1 : -1;
    add({ s, kind: 'fold', shape: 'turb', side, half: 10, th: -side*.8, lead: 1 }); foldS.push([s, 16]); for (let i = 0; i < 4; i++) { add({ s: s - 8 + i*5, kind: 'vit', th: -side*.9, v: i, lead: 1 }); vitN++; } }
  if (D.fork) { const f = D.fork; for (let i = 0; i < 5; i++) { add({ s: f.s - 14 + i*2.4, kind: 'vit', th: f.th*(.2 + i*.2), v: i % 4, lead: 1 }); vitN++; } }       // łuk witaminek do złotych drzwi (wyrostek)
  for (let i = plan.length - 1; i >= 0; i--) { const o = plan[i]; if (o.lead || !(foldS.some(f => Math.abs(o.s - f[0]) < f[1]) || D.fork && Math.abs(o.s - D.fork.s) < 12)) continue; if (BAD[o.kind]) badN -= o.kind === 'staph' ? 7 : o.kind === 'strep' ? 6 : 1; if (o.kind === 'vit') vitN--; plan.splice(i, 1); }
  // złodziejki: wypływają zza łodzi (kolejka po pozycji łodzi)
  G.thiefQ = []; for (let i = 0; i < (D.thieves || 0); i++) { G.thiefQ.push(Math.round(L*(.15 + (i + .5)*.6/D.thieves) + rr(-15, 15))); badN++; }
  if (D.mini) add({ s: midS, kind: 'boss', boss: D.mini, mini: true, gas: D.miniGas });
  if (D.start === 'throat') add({ s: 7, kind: 'uvula', th: PI });
  if (D.boss && D.boss !== 'tapeworm') add({ s: L - 48, kind: 'boss', boss: D.boss });     // tasiemiec startuje z łodzią (pościg)
  plan.sort((a, b) => a.s - b.s);
  G.badTotal = badN + (D.boss ? 1 : 0) + (D.mini ? 1 : 0); G.vitTotal = vitN;
}
// ---------- tworzenie ----------
function spawnEnt(p) {
  const e = Object.assign({ hp: 1, d: 2, t: rnd()*10, vs: 0, solid: true, bad: false }, p); let M;
  const sk = (LV().skins || {})[p.kind], mk = def => sk ? SKIN_MK[sk]() : def(); if (sk) e.skin = sk;
  switch (p.kind) {
    case 'rod': M = mk(mkRod); Object.assign(e, { hp: BAD.rod, bad: true, d: rr(2, 3.6), vs: -rr(.5, 2) }); break;
    case 'staph': case 'staphMini': M = mkStaph(p.kind === 'staphMini'); Object.assign(e, { hp: BAD[p.kind], bad: true, d: p.d || rr(2.2, 3.4) }); break;
    case 'strep': M = mkStrep(!p.chainI); Object.assign(e, { hp: 1, bad: true, d: 2.6 }); break;
    case 'spiral': M = mkSpiral(); Object.assign(e, { hp: BAD.spiral, bad: true, d: 1.3 }); break;
    case 'virus': M = mk(mkVirus); Object.assign(e, { hp: BAD.virus, bad: true, d: rr(1.6, 3) }); break;
    case 'slime': M = mk(mkSlime); Object.assign(e, { hp: BAD.slime, bad: true, d: 1 }); break;
    case 'worm': M = mkWorm(); Object.assign(e, { hp: 1, bad: true, d: .8, ext: 0 }); break;
    case 'good': M = mkGood(p.pink); Object.assign(e, { good: true, d: rr(2.2, 3.4) }); break;
    case 'vit': M = PATH === 'pluca' ? mkO2(p.v || 0) : mkVit(p.v || 0);      // w płucach bąbelki tlenu
      Object.assign(e, { solid: false, d: 1.6, pick: true }); break;
    case 'star': M = mkStar(); Object.assign(e, { solid: false, d: 1.6, pick: true }); break;
    case 'power': M = mkPower(p.pu); Object.assign(e, { solid: false, d: 1.9, pick: true }); break;
    case 'ride': M = mkRide(); Object.assign(e, { solid: false, d: 1.6 }); break;      // bańka do jazdy (airway.js)
    case 'food': M = mkFood(p.food); Object.assign(e, { hp: 2, d: p.food === 'phlegm' ? 1.1 : rr(1.6, 3), vs: p.food === 'phlegm' ? (LV().phlegmV || -1)*rr(1.5, 2.5) : 0 }); break;      // flegma jedzie po rzęskach do gardła (phlegmV: -1 pod prąd łodzi, 1 z łodzią)
    case 'gas': { const sz = rr(.9, 1.4); M = mkGas(sz); Object.assign(e, { solid: false, d: sz + rr(.3, 2), pick: true }); break; }
    case 'poop': M = mkPoop(.75, rnd() < .5 ? 'happy' : 'angry'); Object.assign(e, { hp: 3, bad: true, d: 1.1, vs: -3 }); break;
    case 'drop': M = mkDrop(); Object.assign(e, { hp: 1, bad: true, d: .5, solid: true, drop: true }); break;
    case 'jet': { M = mkJet(); Object.assign(e, { solid: false, d: 0, on: 0, len: 8, jt: rnd()*4 }); break; }
    case 'mucus': { const c = gutAt(p.s, p.th, SUB_R + .5), an = [gutAt(p.s - .8, p.th + 1.3, -.3), gutAt(p.s + .8, p.th - 1.3, -.3), gutAt(p.s + 1.5, p.th + .35, -.3), gutAt(p.s - 1.2, p.th - .45, -.3)];
      M = mkMucus(c, an, gutFrame(p.s).u.clone().negate()); Object.assign(e, { solid: false, d: 0, fixed: true }); break; }
    case 'armor': M = mkArmor(1); Object.assign(e, { hp: BAD.armor + (G.adult ? 1 : 0), bad: true, d: rr(1.8, 3), shieldTh: p.th }); break;
    case 'dodger': M = mk(mkDodger); Object.assign(e, { hp: BAD.dodger + (G.adult ? 1 : 0), bad: true, d: rr(1.2, 2.6), dodges: G.adult ? 3 : 2, jump: 0 }); break;
    case 'thief': M = mkThief(); Object.assign(e, { hp: BAD.thief, bad: true, d: SUB_R + .3, loot: 0, phase: 'sneak' }); break;
    case 'spike': M = mkSpike(); Object.assign(e, { hp: 1, bad: true, d: SUB_R + .1, solid: false }); break;
    case 'bub': { const sz = rr(.55, .8); M = mkGas(sz); Object.assign(e, { hp: 1, bad: true, d: 2 }); break; }
    case 'puddle': M = mkPuddle(); Object.assign(e, { solid: false, d: 0, wallUp: true, life: 3.5 }); break;
    case 'fold': M = mkFold(e); Object.assign(e, { solid: false, d: 0, fixed: true, th0: p.th, q0: M.g.quaternion.clone() }); break;
    case 'uvula': { const g = new T.Group(), b = ell(1.2, 2.4, 1.2, gloss(0xf07a8a), 0, -1.6, 0, g); M = { g, anim(t) { g.rotation.z = Math.sin(t*2)*.15; } }; Object.assign(e, { solid: false, d: 0, wallUp: true }); break; }
    case 'boss': return spawnBoss(p);
  }
  if (BUG_SC[p.kind]) { M.g.scale.multiplyScalar(BUG_SC[p.kind]); M.r *= BUG_SC[p.kind]; }
  e.m = M; e.r = p.r || M.r; e.sc0 = M.g.scale.x; scene.add(M.g); if (!e.fixed) entPos(e); ents.push(e);
  if (e.wallUp) { if (e.kind === 'puddle') placeWallUp(M.g, e.s, e.th); else { const F = gutFrame(e.s); M.g.position.copy(gutAt(e.s, e.th, 0)); M.g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(F.r, F.u, F.t.clone().negate())); } }
  if (e.kind === 'fold' && !e.shape) e.m.g.rotateZ(e.th);      // nagłośnia i małżowina stoją (th to dla nich strona, którą się płynie)
  if (p.kind === 'strep' && !p.chainI) { e.chain = ++G.chainId; let prev = e; for (let i = 1; i < (p.n || 5); i++) { const f = spawnEnt({ kind: 'strep', s: p.s + i*1.05, th: p.th, chainI: i }); f.chain = e.chain; f.lead = prev; prev = f; } }
  const tip = e.skin ? SKIN_SAY[e.skin] : KIND_SAY[e.kind], tk = e.skin || e.kind; if (tip && e.kind !== 'vit' && !G.said[tk]) { G.said[tk] = 1; G.sayQ.push({ s: e.s - 30, txt: tip }); }
  return e;
}
function removeEnt(e) { e.dead = true; scene.remove(e.m.g); const i = ents.indexOf(e); if (i >= 0) ents.splice(i, 1); if (e.parts) e.parts.forEach(p => scene.remove(p)); if (e.holes) e.holes.forEach(h => scene.remove(h.g)); }

// ---------- zachowania ----------
function updateEnts(dt) {
  const sub = SUBS;
  // pojawianie z planu (70 jednostek przed łodzią), znikanie za łodzią
  if (!G.appx) {      // w wyrostku (osobna rura) plan poziomu czeka
  while (G.planI < plan.length && plan[G.planI].s < sub.s + 75) spawnEnt(plan[G.planI++]);
  while (G.sayQ.length && G.sayQ[0].s < sub.s) { const q = G.sayQ.shift(); say(q.txt); }
  while (G.thiefQ && G.thiefQ.length && G.thiefQ[0] < sub.s && !fightBoss()) { G.thiefQ.shift(); spawnEnt({ kind: 'thief', s: Math.max(-10, sub.s - 26), th: sub.th + rr(-.3, .3) }); } }
  for (const e of ents.slice()) {
    if (e.dead) continue; e.t += dt; const t = e.t;
    if (e.kind !== 'boss' && e.kind !== 'mucus' && e.kind !== 'uvula' && e.kind !== 'thief' && e.s < sub.s - 22 && !e.follow) { removeEnt(e); continue; }
    if (e.stun > 0) { e.stun -= dt; e.th += Math.sin(t*20)*dt; }
    else switch (e.kind) {
      case 'rod': e.s += e.vs*dt; e.th += Math.sin(t*1.7)*dt*.7; e.d += Math.cos(t*1.3)*dt*.8; if (e.s - sub.s < 25 && e.s > sub.s) e.th += clamp(angD(sub.th, e.th), -1, 1)*dt*.5; break;
      case 'staph': case 'staphMini': e.th += Math.sin(t*.9)*dt*.3; e.d += Math.sin(t*1.1)*dt*.4; if (e.kind === 'staphMini') { e.s += (e.vs || 0)*dt; if (e.homing) { e.th += clamp(angD(sub.th, e.th), -1, 1)*dt*.8; e.d += (SUB_R + .4 - e.d)*dt*.8; } else e.vs *= .97; } break;
      case 'armor': e.th += Math.sin(t*.6)*dt*.25; e.d += Math.cos(t*.8)*dt*.3; shieldFollow(e, dt); break;
      case 'dodger': e.jump = Math.max(0, e.jump - dt*3); e.th += Math.sin(t*1.9)*dt*.5; e.dodgeCd = (e.dodgeCd || 0) - dt; break;
      case 'thief': thiefUpdate(e, dt); if (e.dead) continue; break;
      case 'spike': e.s += e.vs*dt; if (e.s < sub.s - 6) { removeEnt(e); continue; } break;
      case 'bub': e.s += e.vs*dt; e.d += Math.sin(t*2)*dt*.4; if (e.s < sub.s - 6) { removeEnt(e); continue; } break;
      case 'puddle': if ((e.life -= dt) <= 0) { removeEnt(e); continue; } e.m.g.scale.setScalar(Math.min(1, e.life*1.5)); break;
      case 'fold': foldUpdate(e, dt); break;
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
      case 'food': e.th += Math.sin(t*.4)*dt*.2; e.s += e.vs*dt; break;
      case 'poop': e.s += e.vs*dt; e.m.g.rotation.x -= e.vs*dt*.6; if (e.fleeing) { e.th += Math.sin(t)*dt; if (GUT.gate && e.s > GUT.gate.s - 8) { removeEnt(e); continue; } } break;
      case 'drop': if (e.homing) { e.s += e.vs*dt; e.th += clamp(angD(sub.th, e.th), -1, 1)*dt*1.5; e.d += (SUB_R + .1 - e.d)*dt*1.2; if (e.t > 4) { removeEnt(e); continue; } }
        else { const down = Math.abs(e.th) < PI/2; e.dv = (e.dv || 0) + 18*dt; e.d += (down ? -1 : 1)*e.dv*dt; if (down && e.d < e.r + .3) { puff(entPos(e, _wq), .8, 0xb8ff3a, .6, 2); BZ.sizzle(); if (!folds().some(f => Math.abs(f.s - e.s) < 2.5)) spawnEnt({ kind: 'puddle', s: e.s, th: e.th }); removeEnt(e); continue; } } break;
      case 'gas': e.d += Math.sin(t)*dt*.3; break;
      case 'jet': { e.jt += dt; const ph = e.jt % 4.5; e.on = ph > 2.5 && ph < 4.3 ? Math.min(1, (ph - 2.5)*3, (4.3 - ph)*3) : 0; if (!e.on) e.hitSub = 0; e.len = gutR(e.s)*1.5;
        if (ph > 1.9 && ph < 2.5 && rnd() < .3) sparks(gutAt(e.s, e.th, .3), 1, [.9, .9, .2], .3); break; }      // przed wytryskiem bulgocze
      case 'boss': bossUpdate(e, dt); break;
    }
    if (e.kind === 'vit' && (e.home || G.pu.magnet > 0 && Math.abs(e.s - sub.s) < 14)) { e.s += (sub.s - e.s)*dt*4; e.th += angD(sub.th, e.th)*dt*4; e.d += (SUB_R + .1 - e.d)*dt*4; }      // magnes albo witaminki oddane przez złodziejkę: lecą do łodzi
    if (e.popT > 0 && (e.popT -= dt) <= 0) e.m.g.scale.setScalar(e.sc0);
    if (e.m.anim) e.m.anim(t, dt, e);
  }
  collideAll(dt);
  for (const e of ents) if (!e.fixed && !e.wallUp && !e.dead) placeEnt(e);
}
// ustawienie w świecie: pozycja z (s, th, d), przód (-z) w stronę łodzi, „góra” od ściany
const _m4 = new T.Matrix4(), _x = new T.Vector3(), _y = new T.Vector3(), _z = new T.Vector3();
function placeEnt(e) {
  const g = e.m.g; entPos(e);
  if (e.kind === 'worm' || e.boss === 'wormMom') { const F = gutFrame(e.s), inw = _y.copy(F.u).multiplyScalar(Math.cos(e.th)).addScaledVector(F.r, -Math.sin(e.th)); g.quaternion.setFromUnitVectors(_x.set(0, 1, 0), inw); g.position.copy(gutAt(e.s, e.th, 0)); if (e.m.E) lookEyes(e.m.E, SUBS.pos); return; }
  if (e.kind === 'jet') { const F = gutFrame(e.s), inw = _y.copy(F.u).multiplyScalar(Math.cos(e.th)).addScaledVector(F.r, -Math.sin(e.th)), up = _z.copy(F.u).addScaledVector(inw, -F.u.dot(inw)).normalize();      // +y od ściany, +z w stronę sufitu (krople opadają w -z)
    g.position.copy(gutAt(e.s, e.th, 0)); _m4.makeBasis(_x.crossVectors(inw, up), inw, up); g.quaternion.setFromRotationMatrix(_m4); return; }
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
function bubPop(e) { BZ.pop(.7); puff(entPos(e, _wq), .8, e.gas ? 0xc8ff5a : 0xd8f4ff, .8, 3); removeEnt(e); }
function collideAll(dt) {
  const L = ents.filter(e => e.solid && !e.dead && !(e.kind === 'worm' && e.ext < .3)); let pen = 0;
  // bańka wypluta przez bąbla pęka przy pierwszym dotknięciu czegokolwiek (jak pocisk — nie wciska się w stos jedzenia)
  for (const b of L) if (b.kind === 'bub' && !b.dead) { entPos(b, _pa); for (const o of L) if (o !== b && !o.dead && Math.abs(o.s - b.s) < o.r + b.r + 1 && entPos(o, _pb).distanceTo(_pa) < o.r + b.r) { bubPop(b); break; } }
  for (let it = 0; it < 3; it++) {
    for (const e of L) wallClamp(e);
    for (let i = 0; i < L.length; i++) { const a = L[i]; if (a.dead) continue; entPos(a, _pa);
      for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (b.dead || a.dead) continue; if (a.chain && a.chain === b.chain) continue; if (Math.abs(a.s - b.s) > a.r + b.r + 1) continue;
        if (foldFree(a) || foldFree(b)) { const c = foldFree(a) ? a : b, v = c === a ? b : a; if (entPos(v, _pb).distanceTo(entPos(c, _pa)) < a.r + b.r) { if (v.bad || v.kind === 'food') hitEnt(v, 99, true); else if (v.good) hideGood(v); else v.s = Math.max(v.s, c.s + c.r + v.r + .2); } if (a.dead) break; entPos(a, _pa); continue; }      // pościg zgniata wszystko po drodze; dobra bakteria chowa się w ścianę (nie wyskakuje przed szefa)
        entPos(b, _pb); _sep.subVectors(_pa, _pb); const dd = _sep.length(), need = a.r + b.r; if (dd >= need) continue;
        if (dd < 1e-4) _sep.set(rnd() - .5, rnd() - .5, rnd() - .5); _sep.normalize().multiplyScalar(need - dd + .02);
        const wa = b.heavy ? 1 : a.heavy ? 0 : .5; nudge(a, _sep, wa); nudge(b, _sep, -(1 - wa)); entPos(a, _pa); } }
  }
  for (const e of L) { wallClamp(e); foldPush(e); }
  // łódź: dotknięcie (zbieranie / uderzenie), potem obiekt odsunięty od łodzi
  const sp = SUBS.pos;
  for (const e of ents.slice()) { if (e.dead || e.kind === 'jet' || e.kind === 'uvula' || e.kind === 'mucus' || e.kind === 'fold' || e.kind === 'puddle') continue;
    if (e.kind === 'worm' && e.ext < .3) continue;
    entPos(e, _pa); _sep.subVectors(_pa, sp); const dd = _sep.length(), need = e.r + SUB_R; if (dd >= need) continue;
    if (e.pick) { collect(e); continue; }
    onTouch(e);
    if (e.dead) continue; if (dd < 1e-4) _sep.copy(gutFrame(e.s).t); _sep.normalize().multiplyScalar(need - dd + .05);
    if (e.heavy) { const dir = e.s > SUBS.s ? -1 : 1; if (dir < 0) SUBS.v = Math.min(SUBS.v, 0);       // ciężki (szef): odsuwa łódź wzdłuż jelita, aż się nie stykają
      for (let k = 0; k < 40 && entPos(e, _pa).distanceTo(gutAt(SUBS.s, SUBS.th, SUB_R + .1, SUBS.pos)) < need + .02; k++) SUBS.s += dir*.15; } else { nudge(e, _sep, 1); wallClamp(e); const sg = e.s >= SUBS.s ? 1 : -1; for (let k = 0; k < 60 && entPos(e, _pa).distanceTo(SUBS.pos) < need; k++) e.s += sg*.12;
      const f = foldPen(e); if (f) { if (e.good || e.kind === 'vit') { e.th = f.th; e.d = SUB_R + .1; } else { hitEnt(e, 99, true); if (!e.dead) removeEnt(e); continue; } } }       // przyciśnięty łodzią do fałdy: dobre przechodzą dziurą, reszta pęka
    wallClamp(e);
  }
  // ostatni krok: para, która dalej na siebie nachodzi (ściśnięta przy ścianie / w zwężeniu), rozsuwa się wzdłuż jelita (lżejszy obiekt)
  for (let i = 0; i < L.length; i++) { const a = L[i]; if (a.dead) continue; entPos(a, _pa);
    for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (b.dead || a.chain && a.chain === b.chain || Math.abs(a.s - b.s) > a.r + b.r + 1) continue; const dd = _pa.distanceTo(entPos(b, _pb)), need = a.r + b.r; if (dd >= need - .1) continue;
      if (a.kind === 'food' || b.kind === 'food') { hitEnt(b.kind === 'food' ? b : a, 99, true); if (a.dead) break; continue; }       // zaklinowane jedzenie (np. pizza w zwężeniu) — rozgniecione zamiast przepychania przez inne
      const m = b.heavy || b.kind === 'boss' ? a : b, o = m === a ? b : a, sg = m.s >= o.s ? 1 : -1; for (let k = 0; k < 90 && entPos(m, _pb).distanceTo(entPos(o, _pa)) < need; k++) m.s += sg*.12; entPos(a, _pa); } }
  for (const e of L) if (!e.dead && foldPush(e)) { entPos(e, _pa); for (const o of L) if (o !== e && !o.dead && (o.kind === 'food' || e.kind === 'food') && Math.abs(o.s - e.s) < o.r + e.r + 1 && entPos(o, _pb).distanceTo(_pa) < o.r + e.r - .1) { hitEnt(e.kind === 'food' ? e : o, 99, true); if (e.dead) break; } }       // fałda odsunęła obiekt na jedzenie → jedzenie rozgniecione
  for (const e of L) if (!e.dead && foldPush(e) && entPos(e, _pa).distanceTo(sp) < e.r + SUB_R) { if (e.good) { const f = foldPen(e) || folds().find(f => Math.abs(f.s - e.s) < 3); if (f) { e.th = f.th; e.d = SUB_R + .1; } } else hitEnt(e, 99, true); }
  // łódź ma pierwszeństwo: co po rozsuwaniu par znów na nią nachodzi, odsuwa się wzdłuż jelita (ta sama reguła co wyżej)
  for (const e of L) { if (e.dead || e.heavy || e.fixed || e.wallUp) continue; if (entPos(e, _pa).distanceTo(sp) >= e.r + SUB_R) continue; const sg = e.s >= SUBS.s ? 1 : -1;
    for (let k = 0; k < 60 && entPos(e, _pa).distanceTo(sp) < e.r + SUB_R; k++) e.s += sg*.12; }
  // odepchnięty przez łódź mógł wjechać na sąsiada: para jeszcze raz — rusza się lżejszy, wzdłuż jelita z dala od łodzi;
  // gdy tam stoi ciężki (szef) albo łódź, ściśnięty obiekt przesuwa się w bok rury (ta sama reguła dla wszystkich)
  for (let i = 0; i < L.length; i++) { const a = L[i]; if (a.dead) continue;
    for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (b.dead || a.chain && a.chain === b.chain || Math.abs(a.s - b.s) > a.r + b.r + 1) continue; const need = a.r + b.r; if (entPos(a, _pa).distanceTo(entPos(b, _pb)) >= need - .1) continue;
      const hv = e => e.heavy || e.kind === 'boss' || e.fixed || e.wallUp; if (hv(a) && hv(b)) continue;
      const m = hv(b) ? a : hv(a) ? b : Math.abs(a.s - SUBS.s) > Math.abs(b.s - SUBS.s) ? a : b, o = m === a ? b : a, s0 = m.s, th0 = m.th, sg = m.s >= o.s ? 1 : -1;
      const clear = () => { entPos(m, _pa); if (_pa.distanceTo(sp) < m.r + SUB_R) return false; for (const q of L) if (q !== m && !q.dead && !(m.chain && m.chain === q.chain) && Math.abs(q.s - m.s) < q.r + m.r + 1 && entPos(q, _pb).distanceTo(_pa) < q.r + m.r) return false; return true; };       // wolne od łodzi i od wszystkich sąsiadów
      for (let k = 0; k < 90 && !clear(); k++) m.s += sg*.12;
      if (!clear()) { m.s = s0; for (let k = 1; k <= 24 && !clear(); k++) { m.th = th0 + (k % 2 ? 1 : -1)*Math.ceil(k/2)*.09; } if (!clear()) m.th = th0; }
      if (!clear() && m.good) { hideGood(m); if (a.dead) break; continue; }       // dobra bakteria ściśnięta bez wyjścia: chowa się w ścianę, nie przeskakuje
      if (!clear()) { const d = m.s >= SUBS.s ? -1 : 1; m.s = SUBS.s + d*(SUB_R + m.r + .3); for (let k = 0; k < 90 && !clear(); k++) m.s += d*.12; } } }       // ostatecznie: przeciśnięty na drugą stronę łodzi
  // przenikania po rozsunięciu (TEST: ma być 0)
  for (let i = 0; i < L.length; i++) { const a = L[i]; if (a.dead) continue; entPos(a, _pa); if (_pa.distanceTo(sp) < a.r + SUB_R - .15) { pen++; if (G.penLog && G.penLog.length < 30) G.penLog.push('sub~' + a.kind + (a.boss || '') + (a.phase || '') + ' ' + (_pa.distanceTo(sp) - a.r - SUB_R).toFixed(2)); }
    for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (b.dead || (a.chain && a.chain === b.chain) || Math.abs(a.s - b.s) > a.r + b.r + 1) continue; if (_pa.distanceTo(entPos(b, _pb)) < a.r + b.r - .15) { pen++; if (G.penLog && G.penLog.length < 30) G.penLog.push(a.kind + (a.phase || '') + '~' + b.kind + ' ' + (_pa.distanceTo(_pb) - a.r - b.r).toFixed(2) + ' d' + a.d.toFixed(1) + '/' + b.d.toFixed(1)); } } }
  for (const e of L) if (!e.dead && foldPen(e)) { pen++; if (G.penLog && G.penLog.length < 30) G.penLog.push(e.kind + '~fold'); }
  G.pen += pen; G.penMax = Math.max(G.penMax, pen);
}
// dobra bakteria bez miejsca (goni ją szef, ściśnięta): znika w ścianie z obłoczkiem zamiast skakać
function hideGood(e) { puff(entPos(e, _wp), .8, 0xbfe8ff, 1, 4); removeEnt(e); }
function onTouch(e) {
  if (e.good) { if (!e.follow) { const n = ents.filter(o => o.follow).length; if (n < 3) { e.follow = true; e.slot = n; e.solid = false; BZ.ding(5); say('Dobra bakteria płynie z nami! Będzie zjadać złe.', true); } } return; }
  if (e.kind === 'food' && e.food === 'booger') { boogerHit(e); return; }
  if (e.kind === 'food') { hurtSub(.35, false); return; }
  if (e.kind === 'boss' && e.boss === 'chase') { hurtSub(1, true); SUBS.v = Math.max(SUBS.v, 14); return; }
  if (e.kind === 'thief') { if (G.pu.turbo > 0) { hitEnt(e, 99); return; } thiefSteal(e); return; }
  if (e.kind === 'slime' && G.cam === 0) splatGlass(e.skin === 'smoke' ? 'soot' : undefined);
  if (e.kind === 'drop') acidHit(true);
  if (e.kind === 'bub') { bubPop(e); hurtSub(.3, false); return; }
  if (e.bad) { if (G.pu.turbo > 0) { hitEnt(e, 99); return; } hurtSub(1, true); if (e.kind === 'drop' || e.kind === 'slime' || e.kind === 'spike') removeEnt(e); }
}
// glut: przykleja się do szyby (zielona plama) i na chwilę spowalnia — bez ran
function boogerHit(e) { BZ.slurp(); puff(entPos(e, _wp), .8, 0x9ad040, 1, 4); G.slowT = Math.max(G.slowT || 0, 1.2); SUBS.v *= .6; if (G.cam === 0) splatGlass('booger'); removeEnt(e);
  if (!G.said.booger) { G.said.booger = 1; say('Fuj, glut! Przykleił się. Stuknij szybę, żeby zetrzeć — albo strzelaj w gluty z daleka.'); } }
function collect(e) {
  if (e.kind === 'vit') { G.vits++; G.streak = G.vitT > 0 ? G.streak + 1 : 0; G.vitT = 1.2; if (!SONG.pick(G.streak)) BZ.ding(G.streak); sparks(entPos(e, _wp), 3, [1, .9, .4], .5); hudBump('vits'); }
  else if (e.kind === 'star') appxStar(e);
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
  G.hits++; SUBS.inv = 1.2; SUBS.v *= 1 - .6*k; G.shake = Math.max(G.shake, .5*k + .2); BZ.hit(); SONG.hit();
  if (loseVits && G.vits > 0) { const n = Math.min(3, G.vits); G.vits -= n; G.lost += n; for (let i = 0; i < n; i++) spawnEnt({ kind: 'vit', s: SUBS.s + rr(5, 10), th: SUBS.th + rr(-.6, .6), v: i }); hudBump('vits'); }
}
function hitEnt(e, dmg, byOther) {
  if (e.dead) return;
  if (e.good) { if (!e.follow) { e.stun = 1.5; G.goodHit++; BZ.ojej(); say('Ojej! To dobra bakteria! Nie strzelaj do niej.'); } return; }
  if (e.kind === 'boss') { if (e.phase !== 'fight' || e.boss === 'chase' || e.boss === 'wormMom' && e.ext < .5) { BZ.bump(); return; } e.hp -= dmg; e.m.g.scale.setScalar(e.sc0*1.07); e.popT = .12; BZ.splat(); hudBoss(e); if (e.hp <= 0) bossDown(e); return; }
  if (e.kind === 'vit' || e.kind === 'power' || e.kind === 'gas' || e.kind === 'jet' || e.kind === 'mucus' || e.kind === 'uvula' || e.kind === 'ride') return;
  e.hp -= dmg; const p = entPos(e, _wp.clone());
  if (e.hp > 0) { BZ.splat(); sparks(p, 3, [1, 1, .6], .4); e.m.g.scale.setScalar(e.sc0*1.15); e.popT = .12; return; }
  const col = { rod: [.4, 1, .3], staph: [1, .75, .2], staphMini: [1, .75, .2], strep: [.75, .4, 1], spiral: [1, .4, .2], virus: [1, .35, .7], slime: [.6, 1, .2], worm: [1, 1, .9], poop: [.5, .3, .15], drop: [.7, 1, .2], food: [1, .8, .4] }[e.kind] || [1, 1, 1];
  for (let i = 0; i < 14; i++) sparks(p, 5, col, .7); puff(p, .7, new T.Color(col[0], col[1], col[2]).getHex(), 1.4, 3);
  BZ.pop(e.kind === 'staphMini' ? 1.5 : e.kind === 'poop' ? .6 : 1); if (e.bad && !NOT_KILL[e.kind]) { if (byOther) G.helpKills++; else { G.kills++; hudBump('kills'); } }
  if (e.kind === 'thief' && e.loot) { for (let i = 0; i < e.loot; i++) { const v = spawnEnt({ kind: 'vit', s: e.s + rr(-.6, .6), th: e.th + rr(-.4, .4), v: i }); v.d = e.d; v.home = true; } say('Złodziejka oddaje witaminki!', false); }       // wysypują się z worka i lecą do łodzi
  if (e.kind === 'staph') for (let i = 0; i < 3; i++) { const m = spawnEnt({ kind: 'staphMini', s: e.s + rr(-.5, .5), th: e.th + (i - 1)*.5, d: e.d }); m.vs = rr(-2, 2); }
  if (e.kind === 'poop') for (let i = 0; i < 2; i++) { const q = spawnEnt({ kind: 'food', food: 'pea', s: e.s + rr(-1, 1), th: e.th + (i - .5) }); q.m.g.traverse(o => { if (o.isMesh) o.material = BUGM.poopD; }); q.hp = 1; }
  if (e.kind === 'food') { BZ.crack(); for (let i = 0; i < 6; i++) sparks(p, 4, [1, .85, .5], .8); }
  removeEnt(e);
}
// ---------- strzały ----------
const BUL_G = new T.SphereGeometry(.16, 10, 8), BUL_M = new T.MeshBasicMaterial({ color: new T.Color(.7, 2, 1.6) }), BUL_GOOD = new T.MeshBasicMaterial({ color: new T.Color(.9, 1.4, 2.2) });
// strzał wylatuje z działka łodzi (pomocnika — z niego samego) i leci prosto do celu: kąt i odległość od ściany zmieniają się proporcjonalnie do przebytej drogi,
// więc tor łączy wylot z celem w każdym widoku. Cel: bakteria, punkt { s, th, d } (stuknięcie w puste miejsce) albo nic — prosto przed dziób (potrójny: wachlarz ±thOff)
const _mz = new T.Vector3();
function shoot(from, target, helper, thOff) {
  const m = new T.Mesh(BUL_G, helper ? BUL_GOOD : BUL_M); m.scale.set(1, 1, 2.6); scene.add(m);
  const o = helper ? { s: from.s, th: from.th, d: from.d } : gutLocal(SUB.muzzle.getWorldPosition(_mz), SUBS.s);
  const R1 = gutR(o.s) - o.d, b = { m, s: o.s, s0: o.s, th: o.th, d: o.d, x1: Math.sin(o.th)*R1, y1: Math.cos(o.th)*R1, th0: from.th, life: 1.5, target: null, aim: null, v: (helper ? 4 : SUBS.v) + 38, helper };
  if (target && target.kind) b.target = target;
  b.aim = target ? { s: target.s, th: target.th, d: target.d } : { s: o.s + 28, th: from.th + (thOff || 0), d: SUB_R + .1 };
  gutAt(b.s, b.th, b.d, m.position); bullets.push(b); return b;
}
function updateBullets(dt) {
  for (const b of bullets.slice()) {
    b.life -= dt; const tg = b.target && !b.target.dead ? b.target : null, A = b.aim;
    if (tg) { A.s = tg.s; A.th = tg.th; A.d = tg.d; }      // FIRE celuje sam: pocisk śledzi cel
    const ps = b.s; b.s += b.v*dt; if (tg && b.s > tg.s + 1) b.s = tg.s + .5;
    const f = clamp((b.s - b.s0)/Math.max(.5, A.s - b.s0), 0, 1), Ra = gutR(A.s) - A.d, X = b.x1 + (Math.sin(A.th)*Ra - b.x1)*f, Y = b.y1 + (Math.cos(A.th)*Ra - b.y1)*f;      // prosto w przekroju rury (nie po łuku)
    b.th = Math.atan2(X, Y); b.d = gutR(b.s) - Math.hypot(X, Y);
    const R = gutR(b.s); b.d = clamp(b.d, .2, R); gutAt(b.s, b.th, b.d, b.m.position); const F = gutFrame(b.s); b.m.lookAt(_wq.copy(b.m.position).add(F.t));
    if (foldStopsBullet(b, ps)) { sparks(b.m.position, 2, [1, .7, .6], .3); scene.remove(b.m); bullets.splice(bullets.indexOf(b), 1); continue; }
    if (!b.helper) for (const e of ents) if (e.kind === 'dodger' && !e.dead && e.dodges > 0 && e.dodgeCd <= 0 && e.s > b.s && e.s - b.s < 6 && Math.abs(angD(e.th, b.th)) < .45) dodge(e);
    let hit = null; for (const e of ents) { if (e.dead || !(e.bad || e.good || e.kind === 'food' || e.kind === 'boss') || (e.good && b.target !== e) || (b.helper && e.kind === 'boss')) continue; if (Math.abs(e.s - b.s) > e.r + 2) continue;
      if (entPos(e, _pa).distanceTo(b.m.position) < e.r + .35) { hit = e; break; } }
    if (hit && shieldBlocks(hit, b)) { BZ.clank(); sparks(b.m.position, 4, [.6, .85, 1], .35); if (!G.said.shieldHit) { G.said.shieldHit = 1; say('Brzdęk! Tarcza! Płyń w bok i strzelaj z boku.'); } }
    else if (hit) { hitEnt(hit, 1, b.helper); sparks(b.m.position, 2, [.6, 1, .9], .3); }
    if (hit || b.life <= 0) { scene.remove(b.m); bullets.splice(bullets.indexOf(b), 1); }
  }
}
// cel dla FIRE: najbliższa zła bakteria przed łodzią, w kadrze
function autoTarget(maxS) {
  let best = null, bs = 1e9; for (const e of ents) { if (e.dead || !(e.bad || e.kind === 'food') || e.kind === 'drop' && !e.homing || e.kind === 'spike' || e.kind === 'thief' && e.s < SUBS.s) continue; if ((e.kind === 'worm' || e.boss === 'wormMom') && e.ext < .3) continue;
    const ds = e.s - SUBS.s; if (ds < 1 || ds > (maxS || 42)) continue; if (e.kind === 'boss' && e.phase !== 'fight') continue;
    const sc = ds + Math.abs(angD(e.th, SUBS.th))*gutR(e.s)*1.5 + (e.kind === 'food' ? 20 : 0); if (sc < bs) { bs = sc; best = e; } }
  return best;
}
function clearEnts() { for (const e of ents.slice()) removeEnt(e); for (const b of bullets) scene.remove(b.m); bullets.length = 0; G.boss = G.mini = null; }
// skoczek: odskok w bok przed pociskiem (pociski celujące w niego tracą cel)
function dodge(e) { const old = e.th; e.th = clamp(e.th + (e.th > 0 ? -1 : 1)*rr(.7, 1), -1.3, 1.3); e.dodges--; e.dodgeCd = .45; e.jump = 1; BZ.boing();
  for (const b of bullets) if (b.target === e) { b.target = null; b.aim = { s: e.s, th: old, d: e.d }; } }
// złodziejka: podpływa od tyłu do łodzi; dotyk = kradzież 3 witaminek i ucieczka do przodu (wtedy da się ją zestrzelić); łódź w bok — mija ją
function thiefUpdate(e, dt) { const sub = SUBS;
  if (e.phase === 'sneak') { e.s += Math.max(9, sub.v + 5)*dt; e.th += clamp(angD(sub.th, e.th), -1, 1)*dt*(G.adult ? 1.5 : 1.1); e.d = SUB_R + .3;
    if (e.s > sub.s + 1.5) { e.phase = 'ahead'; e.t0 = e.t; } }
  else if (e.phase === 'run') { e.s += (sub.v + (e.t - e.t0 < 2.5 ? 7 : -1.5))*dt; e.d += (2.6 - e.d)*dt; e.th += Math.sin(e.t*2)*dt*.6; if (e.t - e.t0 > 2.5) e.phase = 'ahead'; }
  else { e.s += (sub.v - 2.2)*dt; e.d += (2.4 - e.d)*dt; e.th += Math.sin(e.t*1.5)*dt*.5; if (e.s < sub.s - 8) removeEnt(e); } }
function thiefSteal(e) { if (e.phase !== 'sneak') return; const n = Math.min(3, G.vits); G.vits -= n; e.loot += n; hudBump('vits'); e.phase = 'run'; e.t0 = e.t; e.m.sack.visible = true; e.m.sack.scale.setScalar(.6 + e.loot*.15);
  BZ.slurp(); SUBS.inv = Math.max(SUBS.inv, .5); say(n ? 'Złodziejka ukradła witaminki! Zestrzel ją, to je odda!' : 'Złodziejka nic nie ukradła — nie masz witaminek!'); }
// shadery z góry: przy starcie poziomu jedna klatka z próbką każdego modelu, maleńką tuż przed kamerą (niewidoczną) — pierwsze pojawienie się
// bakterii / szefa nie przycina gry na telefonie (kompilacja shadera w trakcie jazdy trwa tam dziesiątki–setki ms)
function warmShaders() {
  const g = new T.Group(), F = [() => mkRod(), () => mkStaph(false), () => mkStaph(true), () => mkStrep(true), () => mkStrep(false), () => mkSpiral(), () => mkVirus(), () => mkSlime(), () => mkWorm(),
    () => mkGood(false), () => mkGood(true), () => mkVit(0), () => mkStar(), () => mkGas(1), () => mkPoop(.75, 'happy'), () => mkDrop(), () => mkJet(), () => mkArmor(1), () => mkDodger(), () => mkThief(), () => mkSpike(),
    () => mkPuddle(), () => mkQueen(), () => mkBubbleBoss(false), () => mkBubbleBoss(true), () => mkTapeHead(), () => ({ g: mkTapeSeg(0) }), () => ({ g: mkTapeSeg(1) }), () => mkWormMom(), () => ({ g: mkHole() }),
    ...Object.keys(PU).map(k => () => mkPower(k)), ...['pizza', 'broccoli', 'banana', 'pea', 'corn', 'dust', 'pollen', 'phlegm', 'booger'].map(k => () => mkFood(k)), () => mkO2(0), mkRide, ...Object.values(SKIN_MK), () => ({ g: new T.Mesh(BUL_G, BUL_M) }), () => ({ g: new T.Mesh(BUL_G, BUL_GOOD) })];
  for (const f of F) { try { const M = f(); if (M && M.g) g.add(M.g); } catch (e) {} }
  camera.updateMatrixWorld(); g.position.copy(camera.position).addScaledVector(camera.getWorldDirection(_wq), camera.near*4); g.scale.setScalar(.002); scene.add(g); draw();
  if (POST) { const H = innerHeight; renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1); renderer.setViewport(0, 0, 1, 1); renderer.render(scene, camera);       // też wprost na ekran — tak rysuje lusterko wsteczne (inne shadery niż przez efekty ekranowe)
    renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, H); }
  scene.remove(g);
}
