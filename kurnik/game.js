'use strict';
// Kurnik — przebieg gry: menu nocy (gwiazdki w localStorage), dzień → noc → świt, fale lisów z data.js, karty obrony za jajka,
// dotyk (miejsce na budowę, miotła na lisa, jajko do koszyka, podskok kury), lektor z napisem, HUD, pętla i ?test (window.TEST).
const SAVE_KEY = 'kurnik-postep', END_WAIT = 3, MUSIC_DT = .5;
const TIPS = {
  start: 'Dzień dobry w kurniku! Stuknij jajko, a trafi do koszyka.',
  egg: 'Brawo! Za jajka zbudujesz obronę. Stuknij kartę na dole.',
  hatch: 'Niezebrane jajko? Wykluło się kurczątko. Urośnie na kurę!',
  sack: 'Lis porwał kurę! Stuknij lisa, babcia przegoni go miotłą!',
  unmask: 'To był lis w przebraniu!',
  place: 'Stuknij żółte kółko, tam postawimy.',
  night: 'Zapada noc. Lisy wychodzą z lasu!',
};
const prog = (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || { stars: [] }; } catch (e) { return { stars: [] }; } })();
const saveProg = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(prog)); } catch (e) { /* tryb prywatny */ } };
const lastOpen = () => { let i = 0; while (i + 1 < NIGHTS.length && unlocked(i + 1)) i++; return i; };   // menu pokazuje gospodarstwo z ostatniej odblokowanej nocy
const unlocked = i => i === 0 || (prog.stars[i - 1] || 0) > 0 || Q.has('all');

/* ---------- lektor z napisem ---------- */
let subT = 0;
// lektor: 'auto' — mówi tylko w nocach jeszcze nie przejściu (powtórka po cichu), 'on', 'off'; Nocto zawsze bez głosu (sam napis)
const VOICE = { auto: '🗣️ Lektor: auto', on: '🗣️ Lektor: wł.', off: '🔇 Lektor: wył.' }, VOICE_NEXT = { auto: 'off', off: 'on', on: 'auto' };
const voiceOn = () => G.night >= 0 && (prog.voice === 'on' || (prog.voice || 'auto') === 'auto' && !(prog.stars[G.night] > 0));
function say(txt) { if (voiceOn()) lektor(txt, { pilne: true }); const s = $('sub'); s.textContent = txt; s.hidden = false; const my = ++subT; after(4.5, () => { if (my === subT) s.hidden = true; }); }
function tip(key) { if (G.seen[key]) return false; G.seen[key] = 1; if (TIPS[key]) say(TIPS[key]); return true; }

/* ---------- HUD ---------- */
const hudN = (id, n) => { const e = $(id); e.querySelector('b').textContent = n; e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); };
function hudEggs() { hudN('nEggs', G.eggs); if (G.N) { $('goalBar').style.width = Math.min(1, G.got/G.N.goal)*100 + '%'; $('nGoal').classList.toggle('full', G.got >= G.N.goal); } refreshCards(); }
function hudBirds() { hudN('nHens', birds.length); refreshCards(); }
function addEggs(n) {
  G.eggs += n; G.got += n; hudEggs();
  if (G.N && G.got >= G.N.goal && !G.goalSaid && G.mode === 'play') { G.goalSaid = true; MUS.sting('ok'); say('Koszyk pełny! Teraz obroń kury do świtu.'); }
}
function hudClock(k) { $('clockFill').style.width = k*100 + '%'; const i = $('clockIco'); i.style.left = k*100 + '%'; i.textContent = isNight(k) ? '🌙' : '☀️'; }

/* ---------- karty obrony ---------- */
const kindSlots = kind => SLOTS.filter(s => s.kind === kind && !s.def);
function buildCards(ids) {
  makeIcons(); const box = $('cards'); box.innerHTML = '';
  ids.forEach(id => { const d = DEFS[id], b = document.createElement('button'); b.className = 'card plank'; b.dataset.id = id;
    b.innerHTML = `<img alt="" src="${ICONS[id]}"><span class="cost">${d.cost}</span>${d.crew ? `<span class="crew">${'🐔'.repeat(d.crew)}</span>` : ''}`;
    b.title = d.name; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); cardTap(id); }); box.appendChild(b); });
  refreshCards();
}
function refreshCards() {
  for (const b of $('cards').children) { const d = DEFS[b.dataset.id];
    b.hidden = d.kind === 'up' && G.up[b.dataset.id];
    b.classList.toggle('off', G.eggs < d.cost || (d.crew && freeHens().length <= d.crew) || (d.kind !== 'up' && !kindSlots(d.kind).length));
    b.classList.toggle('sel', G.build === b.dataset.id); }
}
function cardTap(id) {
  sound(); if (G.mode !== 'play') return; const d = DEFS[id];
  if (G.build === id) return selectCard(null);
  if (G.eggs < d.cost) { S.bonk(); return say(`Za mało jajek. Potrzeba ${d.cost}.`); }
  if (d.crew && freeHens().length <= d.crew) { S.bonk(); return say(d.crew > 1 ? 'Ta wieża potrzebuje dwóch wolnych kur na służbę.' : 'Ta wieża potrzebuje wolnej kury na służbę.'); }
  if (d.kind === 'up') { G.eggs -= d.cost; G.spent += d.cost; buyUp(id); hudEggs(); return; }
  if (!kindSlots(d.kind).length) { S.bonk(); return say('Nie ma już wolnego miejsca.'); }
  selectCard(id); tip('place');
}
function selectCard(id) { G.build = id; const k = id && DEFS[id].kind; SLOTS.forEach(s => { s.mark.visible = !!id && s.kind === k && !s.def; }); showRanges(id); refreshCards(); }
// wybrana wieża: na ziemi krąg zasięgu wokół każdego wolnego miejsca — widać, co obejmie
const rangeRings = [], RANGE_M = new T.MeshBasicMaterial({ color: 0xfff4c0, transparent: true, opacity: .45, depthWrite: false });
function showRanges(id) {
  rangeRings.splice(0).forEach(r => scene.remove(r)); const r = id && TOWER[id] && TOWER[id].r; if (!r) return;
  SLOTS.filter(s => s.kind === 'tower' && !s.def).forEach(s => { const m = mesh(new T.RingGeometry(r - .12, r, 64), RANGE_M, s.x, .05, s.z, scene); m.rotation.x = -PI/2; rangeRings.push(m); });
}
function buyPlace(id, slot) {
  const d = DEFS[id]; if (G.eggs < d.cost) return selectCard(null);
  G.eggs -= d.cost; G.spent += d.cost; place(id, slot); hudEggs(); if (d.crew) say(d.crew > 1 ? 'Dwie kury idą na służbę.' : 'Kura idzie na służbę.'); selectCard(null);
}

/* ---------- przebieg nocy ---------- */
function clearNight() {
  foxes.slice().forEach(F => { F.loot.length = 0; endFox(F); }); birds.slice().forEach(removeBird); eggs.slice().forEach(dropEgg);
  clearDefenses(); later.length = 0; FX.forEach(e => e.o && scene.remove(e.o)); FX.length = 0; selectCard(null); G.shake = 0; $('boss').hidden = true;
}
function populate(hens) { for (let i = 0; i < hens; i++) { const [x, z] = pickSpot(); addBird('hen', x, z); } addBird('chick', 1, 3.5); const E = addEgg(2, .3, 1); E.st = 'lie'; E.t = 3; }
function startNight(i) {
  const N = G.N = NIGHTS[i]; clearNight();
  Object.assign(G, { night: i, mode: 'play', again: () => startNight(i), time: 0, eggs: N.eggs, spent: 0, got: 0, chased: 0, lost: { eggs: 0, hens: 0 }, up: {}, waveI: 0, goalSaid: false, nightSaid: false,
    waves: N.waves.slice().sort((a, b) => a[0] - b[0]) });
  populate(N.hens); setLook(i); farmLook(); if (N.freeTrap) place(N.freeTrap[0], SLOTS[N.freeTrap[1]]);
  buildCards(NIGHTS.slice(0, i + 1).flatMap(n => n.unlock));
  hudEggs(); hudBirds(); hudN('nFox', 0); $('nGoalN').textContent = N.goal; $('menu').hidden = $('wynik').hidden = true; $('hud').hidden = false;
  say(i ? `Noc ${i + 1}: ${N.name}.` : TIPS.start); G.seen.start = 1;
  N.unlock.forEach((id, j) => after(4 + j*6, () => G.mode === 'play' && say('Nowość! ' + DEFS[id].say)));
}
function endNight() {
  const N = G.N, st = 1 + (G.got >= N.goal) + (G.lost.hens === 0);
  G.mode = 'end'; fleeAll(); selectCard(null); say('Świt! Lisy uciekają do lasu.');
  prog.stars[G.night] = Math.max(prog.stars[G.night] || 0, st); prog.pantry = (prog.pantry || 0) + G.eggs; saveProg();   // niewydane → spiżarnia
  after(END_WAIT, () => showResult(st));
}
const gw = n => n === 1 ? 'gwiazdka' : 'gwiazdki';
function showResult(st) {
  G.mode = 'result'; const N = G.N, w = $('wynik');
  $('wStars').innerHTML = [0, 1, 2].map(i => `<span class="${i < st ? 'on' : ''}" style="animation-delay:${i*.35}s">★</span>`).join('');
  $('wEggsRow').hidden = !!N.flight; $('wEggs').textContent = `${G.got} / ${N.goal}`; $('wFox').textContent = G.chased; $('wHens').textContent = G.lost.hens;
  $('bNext').hidden = N.flight || G.night + 1 >= NIGHTS.length; w.hidden = false; $('hud').hidden = true;
  $('wPantry').hidden = $('bShop2').hidden = !!N.flight;   // rachunek: co poszło do spiżarni i ile tam jest (za to rozbudowa)
  $('wPantry').innerHTML = `Na start ${N.eggs} + zebrane ${G.got} − wydane ${G.spent} = <b>${G.eggs} 🥚</b> do spiżarni`; $('bShop2').textContent = `🏡 Rozbudowa · ${prog.pantry || 0} 🥚`;
  const can = !N.flight && FARM_UP.find(u => upState(u) === 'buy');
  MUS.sting('win'); say(`${st} ${gw(st)}! ` + (N.flight ? `Przegoniłeś ${G.chased} lisów z samolotu!` : G.lost.hens ? 'Lisy porwały kurę. Spróbuj obronić wszystkie!' : G.got < N.goal ? 'Zbierz więcej jajek, a dostaniesz więcej gwiazdek.' : 'Wspaniale! Wszystkie kury bezpieczne.') + (can ? ` W spiżarni masz ${prog.pantry} jajek. Zbuduj: ${can.name}!` : ''));
}
function showMenu() {
  if (fl.on) stopFlightLook(); clearNight(); G.mode = 'menu'; G.N = null; populate(5); setLook(lastOpen()); farmLook(); $('bShop').textContent = `🏡 Spiżarnia · ${prog.pantry || 0} 🥚`; setDayTime(.25); $('hud').hidden = true; $('wynik').hidden = true;
  const box = $('nights'); box.innerHTML = '';
  NIGHTS.forEach((N, i) => { const b = document.createElement('button'), s = prog.stars[i] || 0, ok = unlocked(i); b.className = 'night plank' + (ok ? '' : ' lock'); b.disabled = !ok;
    b.innerHTML = `<b>${i === NIGHTS.length - 1 ? '👑' : i + 1}</b><i>${N.name}</i><span>${'★'.repeat(s)}${'☆'.repeat(3 - s)}</span>`;
    b.addEventListener('click', () => { sound(); startNight(i); }); box.appendChild(b); });
  const lots = $('lots'); lots.querySelectorAll('button').forEach(b => b.remove());
  LOTS.forEach((L, i) => { const s = (prog.fly || [])[i] || 0, ok = i === 0 || ((prog.fly || [])[i - 1] || 0) > 0 || Q.has('all'), b = document.createElement('button'); b.className = 'plank' + (ok ? '' : ' lock'); b.disabled = !ok;
    b.innerHTML = `${i + 1}. ${L.name}<span>${'★'.repeat(s)}${'☆'.repeat(3 - s)}</span>`; b.addEventListener('click', () => { sound(); startFlight(i); }); lots.appendChild(b); });
  $('menu').hidden = false;
}
function updateNight(dt) {
  G.time += dt; const N = G.N, k = Math.min(1, G.time/N.len); setDayTime(k); hudClock(k);
  while (G.waveI < G.waves.length && G.waves[G.waveI][0] <= G.time && foxes.filter(F => !F.busy).length < FOX_MAX) { const [, type, side] = G.waves[G.waveI++]; spawnFox(type, side); }
  if (k > NIGHT.from && !G.nightSaid) { G.nightSaid = true; tip('night'); }
  if (k >= 1) endNight();
}
let musT = 0;
function pickMusic(dt) {
  if ((musT -= dt) > 0 || !G.snd) return; musT = MUSIC_DT;
  const act = foxes.filter(F => !F.busy), want = G.mode === 'fly' ? 'akcja' : G.mode !== 'play' ? 'sielanka' : act.some(F => F.boss) ? 'akcja' : act.length ? 'skradanie' : isNight(skyK) ? 'noc' : 'sielanka';
  if (MUS.theme !== want) MUS.play(want);
}

/* =====================================================================
   PĘTLA, DOTYK
   ===================================================================== */
function update(dt) {
  G.t += dt; G.broomCd -= dt;
  for (let i = later.length - 1; i >= 0; i--) if (later[i].t <= G.t) { const f = later[i].f; later.splice(i, 1); f(); }
  if (G.mode === 'play') updateNight(dt); else if (G.mode === 'end' || G.mode === 'result') setDayTime(1);
  if (fl.on) updateFlight(dt);                                     // przed lisami: trafienia i skóry noktowizji przed gagami
  birds.slice().forEach(B => updateBird(B, dt)); eggs.slice().forEach(E => updateEgg(E, dt)); foxes.slice().forEach(F => updateFox(F, dt));
  updateDefenses(dt); updateFx(dt); updateScenery(dt); updateFarm(dt);
  ZOO.anim(guard, dt); lampHead.rotation.y = Math.sin(G.t*.5)*.7 - 2.2; if (guard.head) guard.head.rotation.y = Math.sin(G.t*.5)*.6;
  if (isNight(skyK)) fireflies(dt);
  if (G.build) { const s = 1 + Math.sin(G.t*6)*.12; SLOTS.forEach(o => o.mark.scale.setScalar(s)); }
  updateParticles(dt); updatePuffs(dt); G.shake = Math.max(0, G.shake - dt*1.5); pickMusic(dt);
}
function render() {
  if (fl.on) flightCam(); else { camera.position.copy(camBase); camera.lookAt(look); }
  camera.position.add(shakeV.set(rr(-1, 1), rr(-1, 1), 0).multiplyScalar(G.shake*.5)); camera.updateMatrixWorld();
  renderer.render(scene, camera);
}
let last = performance.now();
// tempo dla dorosłych: kilka kroków na klatkę (nie dłuższy krok — fizyka i trafienia bez zmian); pauza zatrzymuje logikę i dźwięk
function loop(now) { const dt = Math.min(.05, (now - last)/1000); last = now; if (!G.paused) for (let k = 0; k < G.speed; k++) update(dt); render(); requestAnimationFrame(loop); }

// dotyk: miejsce budowy → lis (miotła) → jajko (koszyk) → kura (podskok)
function nearestOnScreen(list, pos, X, Y, r) { let best = null, bd = r; for (const o of list) { const [x, y, z] = pos(o); if (x === undefined) continue; const [sx, sy] = toScreen(x, y, z), d = Math.hypot(sx - X, sy - Y); if (d < bd) { bd = d; best = o; } } return best; }
function tapAt(X, Y) {
  if (G.mode !== 'play' && G.mode !== 'end') return;
  const R = Math.max(48, innerHeight*.09);
  if (G.build) { const s = nearestOnScreen(SLOTS.filter(s => s.mark.visible), s => [s.x, 0, s.z], X, Y, R*1.2); if (s) return buyPlace(G.build, s); selectCard(null); }
  if (latchTap(X, Y, R) || incubTap(X, Y)) return;
  const fp = F => [F.x, F.y + (F.boss ? 1.2 : .6)*F.k, F.z], ep = E => [E.x, E.y, E.z], dist = p => { const [sx, sy] = toScreen(...p); return Math.hypot(sx - X, sy - Y); };
  const F = nearestOnScreen(foxes.filter(F => !F.busy && F.a.root.visible), fp, X, Y, R*1.25), E = nearestOnScreen(eggs.filter(E => E.st === 'lie' || E.st === 'fly'), ep, X, Y, R);
  if (F && (!E || F.loot.length || dist(fp(F)) < dist(ep(E)))) return whack(F);   // jajko trafione palcem wygrywa z lisem obok, chyba że lis coś niesie
  if (E) return collectEgg(E);
  const B = nearestOnScreen(birds, B => [B.x, .5, B.z], X, Y, R*.8); if (B && !B.a.jumpT) { B.a.jumpT = 1; (B.kind === 'hen' ? S.hen : S.peep)(); }
}
$('c').addEventListener('pointerdown', e => { sound(); tapAt(e.clientX, e.clientY); });
function sound() { if (G.snd) return; critAudioInit(); if (!AU.ctx) return; G.snd = true; $('bSnd').classList.add('on'); pickMusic(1); }
tap('bSnd', () => { if (!G.snd) return sound(); G.muted = !G.muted; AU.master.gain.value = G.muted ? 0 : .8; lektorWl(!G.muted); $('bSnd').classList.toggle('on', !G.muted); });
const SPEEDS = [1, 2, 3], PLAYING = ['play', 'fly'];
G.speed = prog.speed || 1; G.paused = false;
const speedUi = () => { $('bSpeed').textContent = G.speed + '×'; $('bSpeed').classList.toggle('fast', G.speed > 1); }; speedUi();
tap('bSpeed', () => { G.speed = SPEEDS[(SPEEDS.indexOf(G.speed) + 1) % SPEEDS.length]; prog.speed = G.speed; saveProg(); speedUi(); });
function pause(on) {
  if (on && !PLAYING.includes(G.mode)) return; G.paused = on; $('pauza').hidden = !on;
  if (AU.ctx) on ? AU.ctx.suspend() : AU.ctx.resume(); if (on && window.speechSynthesis) speechSynthesis.cancel();
}
// sklep z rozbudową: stan karty — done (zbudowane), need (najpierw inne), buy (stać), poor (za mało w spiżarni)
const upState = u => farmHas(u.id) ? 'done' : u.need && !farmHas(u.need) ? 'need' : (prog.pantry || 0) >= u.cost ? 'buy' : 'poor';
function shopShow() {
  $('shop').hidden = false; $('shopPantry').textContent = `W spiżarni: ${prog.pantry || 0} 🥚`;
  $('shopList').innerHTML = FARM_UP.map(u => { const s = upState(u);
    return `<button class="plank up ${s}" data-id="${u.id}" ${s === 'buy' ? '' : 'disabled'}><b>${u.icon} ${u.name}</b><i>${u.info}</i><span>${s === 'done' ? '✓ zbudowane' : s === 'need' ? '🔒 najpierw: ' + FARM_UP.find(x => x.id === u.need).name : u.cost + ' 🥚'}</span></button>`; }).join('');
}
$('shopList').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const u = FARM_UP.find(u => u.id === b.dataset.id);
  prog.pantry -= u.cost; (prog.farm ||= {})[u.id] = 1; saveProg(); farmLook(); S.build(); say(`${u.name}! ${u.info}`); shopShow();
  $('bShop').textContent = `🏡 Spiżarnia · ${prog.pantry} 🥚`; $('bShop2').textContent = `🏡 Rozbudowa · ${prog.pantry} 🥚`; });
tap('bShop', () => { sound(); shopShow(); }); tap('bShop2', () => { sound(); shopShow(); }); tap('bShopBack', () => { $('shop').hidden = true; });
tap('bMenu', () => PLAYING.includes(G.mode) ? pause(true) : showMenu());
tap('bResume', () => pause(false)); tap('bRestart', () => { pause(false); G.again(); }); tap('bQuit', () => { pause(false); showMenu(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });   // telefon zgaszony / inna karta
const voiceUi = () => { $('bVoice').textContent = VOICE[prog.voice || 'auto']; };
tap('bVoice', () => { sound(); prog.voice = VOICE_NEXT[prog.voice || 'auto']; saveProg(); voiceUi(); if (prog.voice !== 'off') lektor('Lektor włączony.'); }); voiceUi();
// pełny ekran: tam, gdzie przeglądarka pozwala (Android, komputer); iPhone (Safari) nie ma tego dla stron — podpowiedź „Do ekranu początkowego”
const CAN_FS = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen), STANDALONE = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
$('bFull').hidden = STANDALONE;
addEventListener('fullscreenchange', () => { $('bFull').hidden = !!document.fullscreenElement; });
tap('bFull', () => { if (CAN_FS) goFS(); else { const h = $('iosHint'); h.hidden = !h.hidden; } }); tap('bMenu2', showMenu); tap('bAgain', () => G.again()); tap('bNext', () => startNight(G.night + 1));

showMenu();
if (IS_TEST) {
  const slotOf = (id, i = 0) => kindSlots(DEFS[id].kind)[i];
  window.TEST = { NESTS, shopShow, G, fl, raiders, flock, birds, eggs, foxes, defenses, SLOTS, startNight, startFlight, fire, aimAt, showMenu, spawnFox, buyUp, whack, collectEgg, defeat, toScreen, cardTap, tapAt, render,
    place: (id, i) => place(id, slotOf(id, i)), step(sec, dt = 1/30) { for (let t = 0; t < sec; t += dt) update(dt); } };
  render();
} else requestAnimationFrame(loop);
