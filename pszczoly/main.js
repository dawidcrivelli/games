'use strict';
// Przebieg gry: menu, poziomy po kolei (cykl), ekran końca, pauza, pętla. Zapis: pszczoly (localStorage).
const FAKT = [
  'Pszczoły naprawdę tańczą! Tak pokazują siostrom, gdzie rosną kwiaty.',
  'Pszczoła leci tak szybko jak rower: około dwadzieścia pięć kilometrów na godzinę.',
  'Żeby powstała jedna łyżeczka miodu, dwanaście pszczół pracuje przez całe życie.',
  'Komórki plastra mają sześć boków. Dlatego pasują do siebie bez żadnej dziury.',
  'Pszczoły z Japonii bronią ula gorącą kulą. Szerszeniowi robi się wtedy za ciepło!',
];
const ICO = [
  s => BEE(s), s => FL(KOL[G.color].css, s), s => DROP('#ffc21e', s),
  s => `<svg viewBox="-17 -17 34 34" width="${s}" height="${s}">${[[0, -9.4, '#ffb21e'], [-8.2, 4.8, '#ff6a3c'], [8.2, 4.8, '#9ade3a']].map(([x, y, c]) => `<path transform="translate(${x} ${y})" d="M0-8.800 7.600-4.400V4.400L0 8.800-7.600 4.400V-4.400Z" fill="${c}" stroke="#5a2f0c" stroke-width="1.6"/>`).join('')}</svg>`,
  s => `<svg viewBox="-17 -16 34 32" width="${s}" height="${s}"><ellipse cx="0" cy="2" rx="13" ry="11" fill="#ff8a1a" stroke="#5a2f0c" stroke-width="1.8"/><path d="M-9 10q9 5 18 0M-12.300 5q12 6 24.600 0" stroke="#5a2f0c" stroke-width="3" fill="none"/><circle cx="-5" cy="-1" r="3.400" fill="#fff"/><circle cx="5" cy="-1" r="3.400" fill="#fff"/><circle cx="-4.200" cy="-.5" r="1.600" fill="#2a1408"/><circle cx="4.200" cy="-.5" r="1.600" fill="#2a1408"/><path d="M-10-7-2-4M10-7 2-4" stroke="#5a2f0c" stroke-width="2.600" stroke-linecap="round"/></svg>`,
];
function stopLv() { const L = LV[LEVELS[G.lv]]; if (L && L.stop) L.stop(); G.queue.length = 0; BODIES.length = 0; PT.on = false; noKeys(); DZ.buzz(0); $('goal').innerHTML = ''; }
function play(i) {
  DZ.init(); stopLv(); G.color = KOLEJ[G.cyc % 5]; Object.assign(G, { lv: i, lt: 0, run: true, paused: false, err: 0, shake: 0 }); for (const e of ['menu', 'end', 'pause']) $(e).hidden = true; $('hud').hidden = false; $('fade').classList.remove('on'); void $('fade').offsetWidth; $('fade').classList.add('on'); $('say').classList.toggle('top', i === 3); LV[LEVELS[i]].start(); CAM.p.copy(i === 2 ? CAM.p : CAM.tp); CAM.l.copy(CAM.tl); ban(NAZWY[i]);
}
function finish(st) {
  if (!G.run) return; G.run = false; const i = G.lv, last = i === 4; DZ.buzz(0); SAVE.st[i] = Math.max(SAVE.st[i], st); let gift = 0;
  if (last) { SAVE.cyc = G.cyc + 1; SAVE.open = 0; SAVE.done = true; SAVE.st = [0, 0, 0, 0, 0]; gift = hatOf(SAVE.cyc); } else if (!SAVE.done) SAVE.open = Math.max(SAVE.open, i + 1); save(); G.last = { lv: i, st };
  $('stars').innerHTML = [0, 1, 2].map(k => STAR(k < st)).join(''); $('fact').textContent = FAKT[i]; $('endT').textContent = last ? 'Cały dzień za tobą!' : ['Brawo!', 'Super!', 'Mniam!', 'Pięknie!'][i]; $('gift').hidden = !last; $('end').hidden = false; pads(false); DZ.win();
  if (last) { $('gift').textContent = 'Pszczółka dostaje nową czapkę!'; INSECTS.setHat(ME, gift); } lektor((last ? 'Brawo! Pszczółka dostaje nową czapkę. Jutro nowy dzień! ' : 'Brawo! ') + FAKT[i], { pilne: true });
}
function next() { if (G.lv === 4) { G.cyc = SAVE.cyc; play(0); } else play(G.lv + 1); }
function menu() {
  stopLv(); G.run = false; G.paused = false; G.lv = -1; G.cyc = SAVE.cyc; G.color = KOLEJ[G.cyc % 5]; INSECTS.setHat(ME, hatOf(G.cyc)); for (const e of ['end', 'pause', 'hud']) $(e).hidden = true; $('menu').hidden = false; wejdz('ul'); ME.g.visible = true; ME.g.scale.setScalar(1.5); ME.pollen.value = .3; INSECTS.trunk(ME, 0); CAM.fov = 42; camTo(V3(.6, 2.9, 8.2), V3(.6, 2, 0), 3, true); if (window.speechSynthesis) speechSynthesis.cancel(); music('honey');
  const open = i => SAVE.done || i <= SAVE.open; $('levels').innerHTML = LEVELS.map((_, i) => `<button class="hex${open(i) ? '' : ' lock'}${!SAVE.done && i === SAVE.open || SAVE.done && i === SAVE.open ? ' cur' : ''}" data-i="${i}" aria-label="${NAZWY[i]}"><span>${ICO[i](46)}</span><em>${[0, 1, 2].map(k => STAR(k < SAVE.st[i])).join('')}</em></button>`).join('');
  $('levels').querySelectorAll('.hex').forEach(b => b.addEventListener('click', e => { e.preventDefault(); const i = +b.dataset.i; if (!open(i)) { DZ.init(); DZ.no(); b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); return; } play(i); })); $('dayN').textContent = `Dzień ${G.cyc + 1}`;
}
function menuUpdate(dt) { const t = G.t; ME.g.position.set(-2.55 + Math.sin(t*.9)*.16, 1.95 + Math.sin(t*1.7)*.16, 1.4); ME.g.rotation.set(.05, .42 + Math.sin(t*.6)*.2, Math.sin(t*1.1)*.07); INSECTS.anim(ME, t, dt, { fly: 1 }); if (Math.random() < dt*1.2) { const f = UL.fl[Math.floor(Math.random()*UL.fl.length)]; floorWave(f.x, f.z, 2.6, .8); } }

tap('bGo', () => play(SAVE.open)); tap('bNext', next); tap('bAgain', () => { if (G.lv === 4) { INSECTS.setHat(ME, hatOf(G.cyc)); } play(G.lv); }); tap('bHome', menu); tap('bHome2', menu); tap('bGames', () => { location.href = '../'; });
tap('bPause', () => { if (!G.run) return; G.paused = true; $('pause').hidden = false; noKeys(); JOY.reset(); PT.on = false; DZ.buzz(0); SONG.pause(true); if (window.speechSynthesis) speechSynthesis.cancel(); });
tap('bResume', () => { G.paused = false; $('pause').hidden = true; SONG.pause(false); });
const sndIcon = () => { for (const id of ['bSnd', 'bSnd2']) $(id).innerHTML = G.muted ? SVG_MUTE : SVG_SND; };
const toggleSnd = () => { G.muted = !G.muted; try { localStorage.setItem('pszczoly-cisza', G.muted ? '1' : '0'); } catch (e) {} lektorWl(!G.muted); DZ.init(); if (AU.master) AU.master.gain.value = G.muted ? 0 : .8; sndIcon(); }; tap('bSnd', toggleSnd); tap('bSnd2', toggleSnd); lektorWl(!G.muted); sndIcon();
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.run && !G.paused) $('bPause').click(); if (AU.ctx) AU.ctx.suspend(); } else if (AU.ctx) AU.ctx.resume(); });

function update(dt) {
  G.t += dt; G.lt += dt; for (let i = 0; i < G.queue.length; i++) if (G.queue[i].t <= G.t) { const q = G.queue.splice(i--, 1)[0]; q.fn(); }
  if (sayT > 0 && (sayT -= dt) <= 0) $('say').classList.remove('on');
  const L = LV[LEVELS[G.lv]]; if (L && G.lv >= 0) { if (G.bot && G.run) L.bot(dt); L.update(dt); } else menuUpdate(dt); worldUpdate(dt); fxUpdate(dt); camUpdate(dt);
}
let last = performance.now(), slow = 0, pr = renderer.getPixelRatio();
function loop(now) {
  const raw = (now - last)/1000, dt = Math.min(.05, raw); last = now; if (!G.paused && !obrotZly()) update(dt); SONG.tick(); draw();
  // gdy telefon nie wyrabia 40 klatek przez 2 s — mniej pikseli (światło i efekty zostają)
  slow = raw > .027 && raw < .3 ? slow + raw : Math.max(0, slow - raw*2); if (slow > 2 && pr > 1.1) { pr = Math.max(1.1, pr - .3); renderer.setPixelRatio(pr); resize(); slow = 0; } requestAnimationFrame(loop);
}
menu(); $('load').hidden = true;
if (IS_TEST) window.TEST = { G, SAVE, LV, P: LOT.P, BODIES, play, menu, step(s, dt = 1/30) { let o = 0; for (let t = 0; t < s; t += dt) { update(dt); if (G.run) o = Math.max(o, overlaps()); } TEST.over = Math.max(TEST.over || 0, o); return o; }, render() { draw(); },
  // gra do końca poziomu: bot = true → wynik { t, gwiazdki, nachodzenia }
  run(i, bot = true, max = 400) { play(i); G.bot = bot; let o = 0, n = 0, t = 0; while (G.run && t < max) { update(1/30); t += 1/30; const k = overlaps(); if (k) { o = Math.max(o, k); n++; } } G.bot = false; return { lv: LEVELS[i], t: Math.round(t), done: !G.run, st: G.last && G.last.lv === i ? G.last.st : 0, err: G.err, overMax: o, overFrames: n, info: LV[LEVELS[i]].info ? LV[LEVELS[i]].info() : '' }; } };
else requestAnimationFrame(loop);
