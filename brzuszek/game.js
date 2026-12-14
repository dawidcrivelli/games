'use strict';
// Mikro-Doktor: Brzuszek — mikro-łódź podwodna płynie przez cały przewód pokarmowy (przełyk → żołądek → jelito cienkie → grube → odbytnica → sedes).
// Łódź płynie sama wzdłuż jelita; sterowanie jak w Taxi: żyroskop (przechył lewo/prawo = w poprzek jelita, od siebie = gaz, do siebie = hamulec)
// albo przyciski ◀ ▶ + BOOST (szybciej) / strzałki. Strzał: FIRE (samonaprowadzany na najbliższą złą bakterię) albo stuknięcie w bakterię. 3 widoki (📹 / C):
// z kabiny (krawędzie przedniej szyby), zza łodzi, z daleka. Mapa ciała z kropką łodzi cały czas w rogu. Bez przegranej: uderzenie = wstrząs,
// spowolnienie, zgubione witaminki; na końcu 1–3 gwiazdki. Lektor + napisy. Działko się nie przegrzewa (kod przegrzania wyłączony w HEAT).
// Tryb Dziecko / Dorosły (menu): dorosły — szybciej, gęściej, mocniejsi szefowie, trudniejsze gwiazdki.
// ?test — bez pętli rAF (TEST.start(lv), TEST.step(s, dt, bot), TEST.render()); ?lite / ?hq; ?q=1..3; ?poziom=N; ?wszystkie; ?ctrl=buttons; ?cam=0..2.
if (!window.THREE) { $('err').style.display = 'grid'; $('menu').hidden = true; throw new Error('brak three.js'); }
const Q = new URLSearchParams(window.GAME_Q || location.search), IS_TEST = Q.has('test');
const GL_NAME = (() => { try { const g = document.createElement('canvas').getContext('webgl'), e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; } catch (e) { return ''; } })();
const LITE = !Q.has('hq') && (Q.has('lite') || /swiftshader|llvmpipe|software/i.test(GL_NAME));
const QUAL = [{ pr: IS_TEST ? 1 : .6, sh: 0 }, { pr: 1.4, sh: 1024 }, { pr: 2, sh: 1024 }, { pr: 3, sh: 2048 }];
let QT = LITE ? 0 : clamp(+Q.get('q') || 3, 1, 3);

const renderer = new T.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' });
renderer.outputEncoding = T.sRGBEncoding; renderer.shadowMap.enabled = !LITE; renderer.shadowMap.type = T.PCFSoftShadowMap;
const POST = LITE ? null : postInit(renderer, { bloom: .3, thresh: 1.8, tilt: 0, vig: .42 });
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(70, 1, .05, 170); scene.add(camera);
const hemi = new T.HemisphereLight(0xffd0d8, 0x401020, .55); scene.add(hemi);
// światła łodzi: reflektor (z cieniem) + ciepła lampka wokół + lampka przy kamerze (LIGHT — natężenia, też po powrocie z sedesu)
const LIGHT = { spot: 1.45, glow: .8, cam: .4 };
const spot = new T.SpotLight(0xfff2e0, LIGHT.spot, 75, .7, .6, 1.3); spot.castShadow = !LITE; spot.shadow.mapSize.set(QUAL[QT].sh || 512, QUAL[QT].sh || 512); spot.shadow.camera.near = .5; spot.shadow.bias = -.002;
scene.add(spot, spot.target);
const glow = new T.PointLight(0xffd8b0, LIGHT.glow, 16, 1.6); scene.add(glow);
const camLight = new T.PointLight(0xffe0e8, LIGHT.cam, 30, 1.5); camera.add(camLight);

// ---------- efekty: iskry (punkty), kłęby (sprite'y), drobinki w płynie ----------
const SPN = LITE ? 300 : 900, spPos = new Float32Array(SPN*3), spCol = new Float32Array(SPN*3), spVel = new Float32Array(SPN*3), spLife = new Float32Array(SPN); let spI = 0;
const spGeo = new T.BufferGeometry(); spGeo.setAttribute('position', new T.BufferAttribute(spPos, 3)); spGeo.setAttribute('color', new T.BufferAttribute(spCol, 3));
const spPts = new T.Points(spGeo, new T.PointsMaterial({ size: .32, map: GLOW_TEX(), vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); spPts.frustumCulled = false; scene.add(spPts);
function sparks(p, sp, col, life) { const i = spI; spI = (spI + 1) % SPN; spPos[i*3] = p.x; spPos[i*3 + 1] = p.y; spPos[i*3 + 2] = p.z;
  const a = Math.random()*TAU, b = Math.acos(Math.random()*2 - 1), v = sp*(.4 + Math.random()*.6); spVel[i*3] = Math.sin(b)*Math.cos(a)*v; spVel[i*3 + 1] = Math.cos(b)*v; spVel[i*3 + 2] = Math.sin(b)*Math.sin(a)*v;
  spCol[i*3] = col[0]*1.6; spCol[i*3 + 1] = col[1]*1.6; spCol[i*3 + 2] = col[2]*1.6; spLife[i] = life*(.6 + Math.random()*.6); }
function updateSparks(dt) { for (let i = 0; i < SPN; i++) { if (spLife[i] <= 0) continue; spLife[i] -= dt; const k = Math.max(0, 1 - dt*2.5);
    spVel[i*3] *= k; spVel[i*3 + 1] *= k; spVel[i*3 + 2] *= k; spPos[i*3] += spVel[i*3]*dt; spPos[i*3 + 1] += spVel[i*3 + 1]*dt; spPos[i*3 + 2] += spVel[i*3 + 2]*dt;
    if (spLife[i] <= 0) { spCol[i*3] = spCol[i*3 + 1] = spCol[i*3 + 2] = 0; } else if (spLife[i] < .25) { const f = spLife[i]/.25; spCol[i*3] *= .9 + f*.1; spCol[i*3 + 1] *= .9 + f*.1; spCol[i*3 + 2] *= .9 + f*.1; } }
  spGeo.attributes.position.needsUpdate = true; spGeo.attributes.color.needsUpdate = true; }
const PUFFN = 70, puffs = []; let puffI = 0;
for (let i = 0; i < PUFFN; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: GLOW_TEX(), transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; scene.add(s); puffs.push({ s, life: 0, v: new T.Vector3() }); }
function puff(p, size, col, life, n) { for (let k = 0; k < (n || 1); k++) { const q = puffs[puffI]; puffI = (puffI + 1) % PUFFN; q.s.position.copy(p); q.v.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).multiplyScalar(size);
    q.s.material.color.setHex(col); q.life = q.life0 = life*rr(.7, 1.2); q.size = size*rr(1.2, 2.2); q.s.visible = true; } }
function updatePuffs(dt) { for (const q of puffs) { if (q.life <= 0) continue; q.life -= dt; if (q.life <= 0) { q.s.visible = false; continue; } const k = 1 - q.life/q.life0;
    q.s.position.addScaledVector(q.v, dt); q.s.scale.setScalar(q.size*(.5 + k*1.2)); q.s.material.opacity = .55*(1 - k); } }
const MOTN = LITE ? 150 : 500, motPos = new Float32Array(MOTN*3), motGeo = new T.BufferGeometry(); motGeo.setAttribute('position', new T.BufferAttribute(motPos, 3));
const motes = new T.Points(motGeo, new T.PointsMaterial({ size: .09, color: 0xffe8d0, transparent: true, opacity: .5, depthWrite: false })); motes.frustumCulled = false; scene.add(motes);
for (let i = 0; i < MOTN*3; i++) motPos[i] = (Math.random() - .5)*24;
function updateMotes() { const c = camera.position; for (let i = 0; i < MOTN; i++) for (let k = 0; k < 3; k++) { const o = i*3 + k, cc = k === 0 ? c.x : k === 1 ? c.y : c.z; let v = motPos[o]; if (v - cc > 12) v -= 24; else if (cc - v > 12) v += 24; motPos[o] = v; } motGeo.attributes.position.needsUpdate = true; }

// ---------- stan ----------
const G = { lv: clamp((+Q.get('poziom') || 1) - 1, 0, LEVELS.length - 1), run: false, paused: false, ended: false, t: 0, cam: clamp(+Q.get('cam') || 0, 0, 2), muted: false, adult: Q.has('dorosly'),
  ctrl: Q.get('ctrl') === 'buttons' ? 'buttons' : 'tilt', said: {}, sayQ: [], pu: {}, shake: 0 };
try { const sv = JSON.parse(localStorage.getItem('brzuszek') || 'null'); if (sv) { if (!Q.has('ctrl') && sv.ctrl) G.ctrl = sv.ctrl; G.muted = !!sv.muted; if (!Q.has('cam') && sv.cam >= 0) G.cam = sv.cam; if (!Q.has('dorosly') && !IS_TEST) G.adult = !!sv.adult; } } catch (e) {}
const saveSet = () => { try { localStorage.setItem('brzuszek', JSON.stringify({ ctrl: G.ctrl, muted: G.muted, cam: G.cam, adult: G.adult })); } catch (e) {} };
AU.muted = () => G.muted;
const SUB = mkSub(); scene.add(SUB.g);
const SUBS = { s: 3, th: 0, thV: 0, v: 5, inv: 0, pos: SUB.g.position, fireT: 0, lift: 0 };
const IN = { st: 0, fwd: 0, back: false, fire: false, tilt: false, thT: 0 }, keys = {};
const LV = () => LEVELS[G.lv];
const angD = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// ---------- napisy, lektor, baner ----------
let subT = 0;
// w płucach zamiast witaminek zbieramy bąbelki tlenu — wspólne komunikaty (złodziejka, koniec) mówią o nich
const PATH_TXT = { 'Połknięty bąbel powietrza!': 'Wielki bąbel powietrza zatkał drogę!', 'Wirus-Jeżozwierz strzela kolcami!': 'Wirus Grypy strzela kolcami!' };
const pathTxt = t => PATH !== 'pluca' ? t : Object.keys(PATH_TXT).reduce((a, k) => a.split(k).join(PATH_TXT[k]), t).replace(/witaminek/g, 'bąbelków tlenu').replace(/witaminki/g, 'bąbelki tlenu');
function say(txt, voice = true, pilne = false) { $('sub').textContent = pathTxt(txt); $('sub').hidden = false; subT = Math.max(3.5, txt.length*.075); if (voice) speak(txt, pilne); }
// lektor: tylko w trybie Dziecko (dorosły czyta napisy); krótsza wersja zdania (napis zostaje pełny); każde zdanie raz na poziom;
// nie przerywa sam siebie — zwykły komunikat w trakcie mówienia zostaje tylko napisem; pilne (wstęp poziomu, szef, koniec) przerywa
const VOICE = {
  'Połknięci! Płyniemy przełykiem w dół. Strzelaj do złych bakterii, zbieraj witaminki!': 'Połknięci! Strzelaj do złych bakterii, zbieraj witaminki!',
  'Żołądek! Na dole jest kwas — świeci na zielono. Uważaj na krople z sufitu!': 'Żołądek! Na dole jest kwas. Płyń wyżej.',
  'Jelito cienkie: las kosmków! Tutaj ciało łapie witaminki — zbierz jak najwięcej.': 'Jelito cienkie! Zbieraj witaminki.',
  'Jelito grube! Tu mieszka mnóstwo dobrych bakterii — tych niebieskich i różowych nie strzelaj. Bańki gazu dają turbo!': 'Jelito grube! Niebieskich i różowych bakterii nie strzelaj.',
  'Ostatni odcinek! Coś wielkiego toczy się za nami… Szybko, do wyjścia!': 'Ostatni odcinek! Szybko, do wyjścia!',
  'Gronkowiec! Trafiony rozpada się na małe kulki.': 'Gronkowiec! Strzelaj!', 'Paciorkowiec — długi łańcuszek. Strzelaj po kolei!': 'Paciorkowiec! Strzelaj po kolei.',
  'Spiralka wierci się w ścianie. Trzy strzały!': 'Spiralka! Trzy strzały.', 'Wirus-jeżyk! Kłuje — omiń go albo zestrzel.': 'Wirus-jeżyk! Omiń albo zestrzel.',
  'Glut! Spada z sufitu i klei się do szyby.': 'Glut! Klei się do szyby.',
  'To dobra bakteria — niebieska albo różowa, z aureolką. Nie strzelaj! Dotknij jej, to będzie ci pomagać.': 'Dobra bakteria! Nie strzelaj. Dotknij jej.',
  'Kawałek jedzenia! Omiń go albo rozstrzel.': 'Jedzenie! Omiń albo rozstrzel.', 'Bańka gazu! Wpłyń w nią — pierd-turbo!': 'Bańka gazu! Wpłyń w nią.',
  'Kupa się toczy! Omiń ją albo rozstrzel.': 'Kupa! Omiń albo rozstrzel.', 'Żółć tryska ze ściany! Płyń drugą stroną albo poczekaj, aż przestanie.': 'Żółć! Płyń drugą stroną.',
  'Kapsułka z niespodzianką! Wpłyń w nią.': 'Kapsułka! Wpłyń w nią.', 'Nitki śluzu! Omiń je bokiem — kleją się.': 'Śluz! Omiń bokiem.',
  'Fałda z dziurą! Płyń do świecącej dziury.': 'Płyń do świecącej dziury!', 'Pancernik ma tarczę! Płyń w bok i strzelaj z boku.': 'Pancernik! Strzelaj z boku.',
  'Skoczek robi uniki! Strzelaj kilka razy.': 'Skoczek! Strzelaj kilka razy.',
  'Uwaga, z tyłu płynie złodziejka witaminek! Uciekaj w bok. Zestrzel ją, to odda witaminki.': 'Złodziejka z tyłu! Uciekaj w bok.',
  'Królowa Gronkowców! Wypuszcza małe gronkowce. Strzelaj w królową!': 'Królowa Gronkowców! Strzelaj w królową!',
  'Pancernik ma tarczę! Płyń w bok i strzelaj z boku, kiedy tarcza nie patrzy!': 'Pancernik! Strzelaj z boku.',
  'Wirus-Jeżozwierz strzela kolcami! Wpłyń w dziurę między kolcami!': 'Wpłyń w dziurę między kolcami!',
  'Mama Owsik chowa się w dziurach! Strzelaj, kiedy wyjdzie!': 'Mama Owsik! Strzelaj, kiedy wyjdzie.',
  'Bąbel gazów! Przebij go — będzie wielki pierd!': 'Bąbel gazów! Przebij go!',
  'Fuj, śluz! Klei się i spowalnia. Stuknij szybę, żeby zetrzeć.': 'Fuj, śluz! Stuknij szybę.', 'Bum! Fałda jest zamknięta. Płyń do świecącej dziury!': 'Bum! Płyń do świecącej dziury.',
  'Au! Kwas na dnie szczypie! Płyń wyżej po ścianie.': 'Au, kwas! Płyń wyżej.', 'Dobra bakteria płynie z nami! Będzie zjadać złe.': 'Dobra bakteria płynie z nami!',
  'Złodziejka ukradła witaminki! Zestrzel ją, to je odda!': 'Złodziejka! Zestrzel ją.', 'Krople kwasu kapią z sufitu! Omiń je albo zestrzel.': 'Krople kwasu! Omiń je.',
  'Fala! Ściana się zaciska i pcha nas do przodu.': 'Fala! Pcha nas do przodu.', 'Ojej! To dobra bakteria! Nie strzelaj do niej.': 'Ojej! To dobra bakteria!',
  'Złote drzwi! Tam jest wyrostek — boczny tunel ze skarbami. Chcesz zajrzeć? Płyń do drzwi!': 'Złote drzwi! Chcesz zajrzeć? Płyń do nich.',
  'Wpływamy do wyrostka! Zbieraj złote gwiazdki.': 'Wyrostek! Zbieraj gwiazdki.', 'Ślepy zaułek — wracamy do jelita grubego!': 'Ślepy zaułek! Wracamy.',
  'Antybiotyk zabił złe bakterie… ale dobre też się przestraszyły! Dlatego antybiotyk bierzemy tylko, kiedy trzeba.': 'Antybiotyk! Dobre bakterie też się przestraszyły.',
};
function speak(txt, pilne) { if (G.adult || IS_TEST || !window.speechSynthesis) return; const v = pathTxt(VOICE[txt] || txt); if (G.spoken && G.spoken.has(v)) return;
  if (!pilne && (speechSynthesis.speaking || speechSynthesis.pending)) return;
  if (G.spoken) G.spoken.add(v); lektor(v, { pilne: 1 }); }
function banner(txt, cls) { const d = document.createElement('div'); d.className = 'banner ' + (cls || ''); d.textContent = txt; $('fx').append(d); G.later.push({ t: G.t + 2.6, fn: () => d.remove() }); }
function flash(col) { const f = $('flash'); f.style.background = col; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
function hudBump(id) { const el = $(id + 'N'); el.textContent = G[id]; el.parentNode.classList.remove('bump'); void el.offsetWidth; el.parentNode.classList.add('bump'); }
function hudPower() { const a = Object.keys(G.pu).filter(k => G.pu[k] > 0); $('pu').innerHTML = a.map(k => `<span>${PU[k].ico}<i style="width:${Math.min(100, G.pu[k]*10)}%"></i></span>`).join('');
  $('bBomb').hidden = !G.bombs; $('bBomb').dataset.n = G.bombs; }
function hudBoss(e) { $('bossName').textContent = e.name; $('bossFill').style.width = Math.max(0, e.hp/e.hp0*100) + '%'; }
function splatGlass(kind) { if ($('glass').children.length > 6) return; const d = document.createElement('div'); d.className = 'splat' + (kind ? ' ' + kind : ''); d.style.left = rr(15, 70) + '%'; d.style.top = rr(15, 55) + '%'; d.style.setProperty('--s', rr(.8, 1.4));
  d.addEventListener('pointerdown', e => { e.stopPropagation(); d.classList.add('wipe'); BZ.slurp(); }); $('glass').append(d); BZ.splat(); G.later.push({ t: G.t + 4, fn: () => d.classList.add('wipe') }, { t: G.t + 4.6, fn: () => d.remove() }); }

// ---------- sterowanie ----------
const TILT_BASE = 30, TILT_ABS = { dead: 2, full: 24 };      // przechył ustawia miejsce na obwodzie wprost: 2° martwej strefy, 24° = najwyżej na ścianie (±1,3 rad)
function readInput() {
  let st = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + (PAD.right ? 1 : 0) - (PAD.left ? 1 : 0), fwd = keys.fwd || PAD.fwd ? 1 : 0, back = !!(keys.back || PAD.back);
  IN.tilt = tilt.on && G.ctrl === 'tilt';
  if (IN.tilt) { const deg = tilt.x*TILT_BASE, ty = tiltCurve(tilt.y*TILT_BASE/14, .2, .95); IN.thT = Math.sign(deg)*clamp((Math.abs(deg) - TILT_ABS.dead)/(TILT_ABS.full - TILT_ABS.dead), 0, 1)*1.3; if (!fwd && !back) { if (ty > 0) fwd = ty; else if (ty < -.45) back = true; } }
  IN.st = clamp(st, -1, 1); IN.fwd = fwd; IN.back = back; IN.fire = !!(keys.fire || PAD.fire);
}
const KEYMAP = { ArrowUp: 'fwd', w: 'fwd', ArrowDown: 'back', s: 'back', ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ' ': 'fire' };
addEventListener('keydown', e => { const k = KEYMAP[e.key]; if (k) { keys[k] = 1; e.preventDefault(); } else if (G.run && !e.repeat) { if (e.key === 'c') nextCam(); else if (e.key === 'b') useBomb(); } });
addEventListener('keyup', e => { const k = KEYMAP[e.key]; if (k) keys[k] = 0; });
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; for (const k in PAD) PAD[k] = 0; });
const PAD = {};
document.querySelectorAll('[data-pad]').forEach(b => { const k = b.dataset.pad, on = e => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch (_) {} PAD[k] = 1; b.classList.add('on'); critAudioInit(); },
  off = () => { PAD[k] = 0; b.classList.remove('on'); }; b.addEventListener('pointerdown', on); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => b.addEventListener(ev, off)); });
function nextCam() { G.cam = (G.cam + 1) % 3; saveSet(); camSnap = true; setCamUI(); BZ.ding(0); }
function setCamUI() { camLight.position.set(0, G.cam === 0 ? 1.5 : 0, G.cam === 0 ? 1.5 : 0); $('cockpit').hidden = !(G.cam === 0 && G.run); document.body.classList.toggle('pov', G.cam === 0 && G.run); camera.fov = [72, 62, 58][G.cam]; camera.updateProjectionMatrix(); SUB.g.visible = G.cam !== 0 || G.out; }

// ---------- strzały gracza ----------
const HEAT = () => ({ add: 0, cool: .55, lock: 1.3 });       // działko się nie przegrzewa (żaden tryb); kod przegrzania zostaje na wypadek powrotu
function fireOnce(target, aim) {
  if (SUBS.fireT > 0) return; if (G.hot > 0) { if ((G.clickT = (G.clickT || 0) - 1) <= 0) { G.clickT = 6; BZ.click(); } SUBS.fireT = .2; return; }
  SUBS.fireT = G.pu.triple > 0 ? .26 : .2; const from = { s: SUBS.s, th: SUBS.th };
  if (G.pu.laser > 0) return; const tg = target || (aim ? null : autoTarget()); const b = shoot(from, tg || aim || null);
  G.heat += HEAT().add; G.firedT = .25; if (G.heat >= 1) overheat();
  if (G.pu.triple > 0) { shoot(from, null, false, -.4); shoot(from, null, false, .4); }
  SUB.muzzle.material.opacity = 1; if (!SONG.shot()) BZ.shot(); G.shots++;       // przy muzyce strzał gra nutę w rytmie
}
const LASER = new T.Mesh(new T.CylinderGeometry(.05, .05, 1, 8, 1, true), new T.MeshBasicMaterial({ color: new T.Color(1.7, 1.5, .4), transparent: true, opacity: .7, depthWrite: false, blending: T.AdditiveBlending }));
LASER.geometry.translate(0, .5, 0); LASER.geometry.rotateX(PI/2); LASER.visible = false; scene.add(LASER); let laserT = 0;
function overheat() { const H = HEAT(); G.heat = 1; G.hot = H.lock; G.overheats++; BZ.steam(); puff(SUB.muzzle.getWorldPosition(new T.Vector3()), .7, 0xffffff, 1.2, 5); $('fire').classList.add('hot'); $('fireL').classList.add('hot');
  if (!G.said.hot) { G.said.hot = 1; say('Działko się przegrzało! Strzelaj krótkimi seriami.'); } }
function heatUpdate(dt) { const H = HEAT(); G.firedT -= dt;
  if (G.hot > 0) { G.hot -= dt; G.heat = Math.max(0, G.hot/H.lock); if (rnd() < dt*8) puff(SUB.muzzle.getWorldPosition(_a), .35, 0xffffff, .8, 1); if (G.hot <= 0) { G.heat = 0; $('fire').classList.remove('hot'); $('fireL').classList.remove('hot'); } }
  else if (G.firedT <= 0) G.heat = Math.max(0, G.heat - H.cool*dt);
  const v = (G.heat*100).toFixed(0) + '%'; if (v !== G.heatCss) { G.heatCss = v; $('fire').style.setProperty('--heat', v); $('fireL').style.setProperty('--heat', v); } }
function updateLaser(dt, on) {
  LASER.visible = on; if (!on) return; const tg = autoTarget(40), a = SUB.muzzle.getWorldPosition(new T.Vector3()), b = tg ? entPos(tg, new T.Vector3()) : gutAt(SUBS.s + 30, SUBS.th, SUB_R + .1);
  LASER.position.copy(a); LASER.lookAt(b); LASER.scale.set(1 + Math.sin(G.t*40)*.3, 1 + Math.sin(G.t*40)*.3, a.distanceTo(b)); LASER.updateMatrix();
  if ((laserT -= dt) <= 0) { laserT = .16; BZ.laser(); if (tg) { hitEnt(tg, 1); for (let i = 0; i < 4; i++) sparks(b, 4, [1, .9, .3], .3); } }
}
// stuknięcie w ekran: najbliższa bakteria pod palcem albo strzał w tę stronę
const _sv = new T.Vector3();
function toScreen(p) { _sv.copy(p).project(camera); return { X: (_sv.x + 1)/2*innerWidth, Y: (1 - _sv.y)/2*innerHeight, ok: _sv.z < 1 }; }
function tapAt(x, y) {
  if (!G.run || G.paused || G.ending) return; critAudioInit();
  let best = null, bd = Math.max(46, innerHeight*.13); for (const e of ents) { if (e.dead || !(e.bad || e.good || e.kind === 'food' || e.kind === 'boss')) continue; if (e.s < SUBS.s + 1 || e.s > SUBS.s + 60) continue;
    const p = toScreen(entPos(e, new T.Vector3())); if (!p.ok) continue; const d = Math.hypot(p.X - x, p.Y - y) - (e.kind === 'boss' ? 40 : 0); if (d < bd) { bd = d; best = e; } }
  SUBS.fireT = 0; if (best) fireOnce(best); else fireOnce(null, tapAim(x, y));
}
// puste miejsce: promień z kamery przez palec, do ściany albo 30 przed łodzią — strzał leci tam, gdzie stuknięto (w każdym widoku)
const _ray = new T.Raycaster(), _rv = new T.Vector2(), _rp = new T.Vector3();
function tapAim(x, y) { _ray.setFromCamera(_rv.set(x/innerWidth*2 - 1, 1 - y/innerHeight*2), camera); let q = null, s = SUBS.s;
  for (let t = 2; t < 80; t += 1) { q = gutLocal(_ray.ray.at(t, _rp), s); s = q.s; if (q.d < .4 || q.s > SUBS.s + 30) break; }
  q.s = Math.max(q.s, SUBS.s + 4); q.d = Math.max(q.d, .4); return q;
}
$('c').addEventListener('pointerdown', e => { e.preventDefault(); tapAt(e.clientX, e.clientY); });

// ---------- jazda łodzi ----------
const _F0 = { p: new T.Vector3(), t: new T.Vector3(), u: new T.Vector3(), r: new T.Vector3(), R: 1, s: 0 };
const _qm = new T.Matrix4(), _a = new T.Vector3(), _b = new T.Vector3(), _c = new T.Vector3();
// dorosły: na zakręcie prąd znosi łódź do zewnętrznej ściany (siła odśrodkowa v²·krzywizna, rzut na kierunek „w bok” w rurze) — trzeba kontrować skrętem
const _ka = { p: new T.Vector3(), t: new T.Vector3(), u: new T.Vector3(), r: new T.Vector3(), R: 1, s: 0 }, _kb = { p: new T.Vector3(), t: new T.Vector3(), u: new T.Vector3(), r: new T.Vector3(), R: 1, s: 0 }, _kv = new T.Vector3(), _kl = new T.Vector3();
const CURVE_K = 3.5;
function curveDrift() { if (!G.adult || G.ending) return (SUBS.drift = 0);
  const S = SUBS, F = gutFrame(S.s, _F0); _kv.subVectors(gutFrame(S.s + 1.5, _kb).t, gutFrame(Math.max(0, S.s - 1.5), _ka).t).divideScalar(3);       // krzywizna (wektor do środka łuku)
  _kl.copy(F.u).multiplyScalar(Math.sin(S.th)).addScaledVector(F.r, Math.cos(S.th));       // kierunek rosnącego th na ścianie
  const rho = Math.max(1.5, gutR(S.s) - SUB_R - .1); return (S.drift = -S.v*Math.abs(S.v)*_kv.dot(_kl)/rho*CURVE_K); }
// dociśnięta do ściany przez zakręt: ociera się i zwalnia (bez przegranej)
function curveScrape(dt) { const S = SUBS; if (!S.drift || Math.abs(S.th) < 1.29 || Math.sign(S.drift) !== Math.sign(S.th) || Math.abs(S.drift) < 2.2) return;
  S.v = Math.max(3, S.v - 14*dt); G.scrapeT = (G.scrapeT || 0) + dt; G.shake = Math.max(G.shake, .12);
  if ((G.scrapeFx = (G.scrapeFx || 0) - dt) <= 0) { G.scrapeFx = .25; sparks(S.pos, 3, [1, .7, .5], .4); BZ.squish(); }
  if (!G.said.curve) { G.said.curve = 1; say('Zakręt! Prąd znosi nas na ścianę — skręcaj w drugą stronę.'); } }
function driveSub(dt) {
  const S = SUBS, D = LV(); readInput();
  // w poprzek: przechył ustawia kąt bezwzględnie (ile przechylisz, tak wysoko na ścianie); przyciski / strzałki — kąt względny, łódź zostaje tam,
  // gdzie ją puścisz (inaczej nie dałoby się zatrzymać w połowie ściany: przycisk to tylko „pełny skręt” albo „nic”)
  if (IN.tilt) S.thV += ((IN.thT - S.th)*28 - S.thV*10.6 + curveDrift())*dt;      // przechył = kąt bezwzględny (sprężyna do celu, bez przestrzału)
  else S.thV += (IN.st*6 - (IN.st ? 0 : S.thV*9) - S.thV*3.2 + curveDrift())*dt;      // przyciski / strzałki = kąt względny: łódź zostaje, gdzie ją puścisz
  S.th += S.thV*dt; if (Math.abs(S.th) > 1.3) { S.th = Math.sign(S.th)*1.3; S.thV *= -.2; }
  curveScrape(dt);
  // wzdłuż: płynie sama (perystaltyka), gaz / hamulec, turbo, fala z tyłu pcha
  let want = IN.back ? 1.6 : (G.adult ? 6.5 : 5) + IN.fwd*(G.adult ? 8.5 : 8); if (G.slowT > 0) want = Math.min(want, 2.8); if (G.pu.turbo > 0) want = 23;
  for (const w of GUT.waves) if (w < S.s && S.s - w < 8) want = Math.max(want, 14);
  want = airWant(want, dt);      // drogi oddechowe: oddech, bańka, kaszel (airway.js)
  if (G.ending) want = 9;
  const prevS = S.s; S.v += clamp(want - S.v, -9*dt, (G.pu.turbo > 0 ? 14 : 5)*dt); S.s += S.v*dt;
  // granice: szef zagradza drogę, zamknięty zwieracz
  const fb = fightBoss(); if (fb && fb.arena) S.s = Math.min(S.s, fb.s - fb.r - SUB_R - 9);       // arena: szef ~10 przed łodzią
  foldSub(dt, prevS); forkUpdate(dt, prevS);
  if (GUT.gate && GUT.gate.open < .85) S.s = Math.min(S.s, GUT.gate.s - 3.5);
  if (GUT.carina) S.s = Math.min(S.s, GUT.carina.s - 8);       // ostroga tchawicy: łódź staje przed klinem
  if (D.end === 'open' || D.end === 'sneeze') S.s = Math.min(S.s, GUT.L - 4);
  S.s = Math.max(1, S.s); S.inv = Math.max(0, S.inv - dt); S.fireT -= dt;
  // świat: łódź tuż nad ścianą pod kątem th, dziób wzdłuż jelita, dno łodzi do ściany (jak w rynnie)
  const F = gutFrame(S.s, _F0), rad = Math.max(0, gutR(S.s) - SUB_R - .1); gutAt(S.s, S.th, SUB_R + .1 + S.lift, S.pos);
  const inw = _a.copy(F.u).multiplyScalar(Math.cos(S.th)).addScaledVector(F.r, -Math.sin(S.th)), fwd = _b.copy(F.t), right = _c.crossVectors(fwd, inw).normalize();
  _qm.makeBasis(right, inw, fwd.clone().negate()); SUB.g.quaternion.setFromRotationMatrix(_qm); SUB.g.rotateY(-S.thV*.12); SUB.g.rotateZ(-S.thV*.08);
  SUB.g.position.addScaledVector(inw, Math.sin(G.t*2.2)*.06); SUB.g.visible = (G.cam !== 0 || G.out) && !(S.inv > 0 && !G.ride && G.cough.ph !== 2 && Math.sin(G.t*30) > .6 && G.cam !== 0);      // mruga tylko po trafieniu (nie w bańce ani w kaszlu)
  SUB.anim(G.t, dt, S.v);
  // światła
  spot.position.copy(S.pos).addScaledVector(inw, .4).addScaledVector(F.t, .6); spot.target.position.copy(gutAt(S.s + 18, S.th*.5, rad*.7)); glow.position.copy(S.pos).addScaledVector(inw, G.cam === 0 ? 2.5 : 1.2); if (G.cam === 0) glow.position.addScaledVector(F.t, 4);       // z kabiny lampka przed łodzią — mokre ściany błyszczą też w tym widoku (światło przy oku nie daje odblasków)
  // fale perystaltyki (przełyk): nowa co 8 s za łodzią, jadą do przodu
  if (D.waves) { G.waveT -= dt; if (G.waveT <= 0) { G.waveT = 8; const i = GUT.waves.findIndex(w => w < S.s - 30 || w > GUT.L); GUT.waves[i < 0 ? 0 : i] = S.s - 22; if (!G.said.wave) { G.said.wave = 1; say('Fala! Ściana się zaciska i pcha nas do przodu.'); } }
    for (let i = 0; i < 4; i++) if (GUT.waves[i] > -50) GUT.waves[i] += 7.5*dt; }
  // kwas kapie z sufitu (żołądek)
  if (D.acidDrops && !G.ending && (G.dropT -= dt) <= 0) { G.dropT = rr(1.3, 2.6)/(G.adult ? 1.5 : 1); spawnEnt({ kind: 'drop', s: S.s + rr(14, 26), th: PI + rr(-.5, .5) }); if (!G.said.drop) { G.said.drop = 1; say('Krople kwasu kapią z sufitu! Omiń je albo zestrzel.'); } }
  fluidsUpdate(dt);      // żółć, śluz, kwas (obstacles.js)
}
// ---------- kamera ----------
const _F1 = { p: new T.Vector3(), t: new T.Vector3(), u: new T.Vector3(), r: new T.Vector3(), R: 1, s: 0 };
const CAMK = { pov: 1, third: .45 };       // ile kamera idzie za łodzią po obwodzie rury (1 = cała droga); z kabiny cała droga — kamera jest w łodzi (widać to, co łódź zbierze), obraz i tak się nie przekrzywia (góra kamery = góra jelita)
let camSnap = true; const _cu = new T.Vector3(0, 1, 0), _cl = new T.Vector3(), _cp = new T.Vector3();
function updateCamera(dt) {
  if (G.out) return outCamera(dt);
  const S = SUBS, R = gutR(S.s);
  if (G.cam === 0) { const a = S.th*CAMK.pov, d = SUB_R + .1 + S.lift + (1 - CAMK.pov)*Math.max(0, R - SUB_R)*.35;       // z kabiny: kamera stabilizowana — idzie za łodzią po obwodzie tylko częściowo, patrzy wzdłuż jelita (obraz się nie przekrzywia)
    _cp.copy(gutAt(Math.max(0, S.s - .2), a, d)).addScaledVector(gutFrame(S.s, _F0).u, .35); _cl.copy(gutAt(S.s + 14, a, d + Math.min(1.2, R*.25))).addScaledVector(gutFrame(S.s + 14, _F1).u, .35); }
  else { const back = G.cam === 1 ? 6 : 12, up = G.cam === 1 ? .62 : .8, cb = G.boss && G.boss.phase === 'chase' ? G.boss.s + G.boss.r + 1.5 : -99, sb = Math.max(.5, cb, S.s - back); _cp.copy(gutAt(sb, S.th*CAMK.third, SUB_R + .1 + Math.max(0, gutR(sb) - SUB_R - .1)*up)); _cl.copy(gutAt(S.s + (G.cam === 1 ? 9 : 12), S.th*CAMK.third*.75, SUB_R + .1 + Math.max(0, gutR(S.s) - SUB_R)*.3)); }
  if (G.cam) turbCam(_cp);      // kamera za łodzią nie wchodzi w małżowinę
  const F = gutFrame(Math.max(0, S.s - (G.cam ? 4 : 0)), _F0), a = camSnap ? 1 : 1 - Math.exp(-dt*(G.cam === 0 ? 22 : 7));
  camera.position.lerp(_cp, a); _cu.lerp(F.u, camSnap ? 1 : 1 - Math.exp(-dt*4)).normalize(); camera.up.copy(_cu); camera.lookAt(_cl); camSnap = false;
  if (G.shake > 0) { camera.position.x += (Math.random() - .5)*G.shake*.4; camera.position.y += (Math.random() - .5)*G.shake*.4; }
  gutCull(camera.position);
}

// ---------- poziom ----------
function startLevel(lv) {
  critAudioInit(); if (!IS_TEST) goFS(); G.lv = clamp(lv, 0, LEVELS.length - 1); const D = LV();
  appxAbort(); clearEnts(); outClear(); const g = gutBuild(D, G.lv, LITE); g.path = PATH; scene.add(g.g); for (const k in g) if (k === 'waves') g.waves.fill(-99);
  scene.fog = new T.FogExp2(D.fog, .022); scene.background = new T.Color(D.fog); hemi.color.set(D.sss).lerp(new T.Color(0xffffff), .5); hemi.groundColor.set(D.fog);
  Object.assign(G, { run: true, paused: false, ended: false, ending: false, out: false, t: 0, later: [], said: {}, sayQ: [], pu: {}, bombs: 0, kills: 0, vits: 0, streak: 0, vitT: 0, hits: 0, lost: 0, goodHit: 0, farts: 0, helpKills: 0,
    shots: 0, pen: 0, penMax: 0, shake: 0, chainId: 0, planI: 0, boss: null, mini: null, bossOn: false, waveT: 3, dropT: 2, bossS: GUT.L - 48, endT: 0, outT: 0,
    heat: 0, hot: 0, firedT: 0, scrapeT: 0, scrapeFx: 0, spoken: new Set(), appx: null, appxStars: 0, overheats: 0, slowT: 0, acidT: 0, acidTime: 0, bumps: 0, helpArmy: 0 }); airReset();
  $('fire').classList.remove('hot'); $('fireL').classList.remove('hot');
  Object.assign(SUBS, { s: 3, th: 0, thV: 0, v: 5, inv: 0, fireT: 0, lift: 0 });
  planLevel(G.lv); forkInit(D); if (D.boss === 'tapeworm') spawnBoss({ boss: 'tapeworm', s: 0 }); if (D.chase && !D.chaseAt) spawnBoss({ boss: 'chase', s: -30 }); G.chased = false;
  $('menu').hidden = $('end').hidden = $('pause').hidden = true; $('hud').hidden = false; $('bossBar').hidden = true; $('breathP').hidden = !D.breath; $('vitIco').textContent = PATH === 'pluca' ? '🫧' : '💊'; if (!D.breath) GUT.breath = 0; $('glass').innerHTML = ''; ctrlUI(); setCamUI(); hudPower(); hudBump('vits'); hudBump('kills');
  camSnap = true; driveSub(0); updateCamera(0); warmShaders(); BZ.ambient(true, !D.breath); musicStart(D); banner(`${G.lv + 1}. ${D.name}`); if (D.breath) BZ.breath(true); else BZ.gulp(); if (D.id === 'zoladek') G.later.push({ t: G.t + 1.2, fn: () => SFX.burp() });
  G.later.push({ t: G.t + 1.6, fn: () => say(D.say, true, true) });
  if (G.ctrl === 'tilt' && !IS_TEST) { tilt.cal = true; enableTilt(TILT_BASE).then(ok => { tilt.on = ok; if (!ok) { G.ctrl = 'buttons'; ctrlUI(); say('Przechylanie nie działa na tym urządzeniu. Włączam przyciski.'); } }); }
}
// muzyka (lib/audio/songplayer.js): utwór poziomu (LEVELS[i].song), warstwy z postępem trasy, BOOST / turbo = szybciej,
// potworek = mini-szef albo złodziejka / goniąca kupa tuż za łodzią, szef = walka z szefem. W ?test bez muzyki.
function musicStart(D) { if (IS_TEST || !AU.ctx || !AU.master) return; SONG.init(AU.ctx, AU.master, { muted: AU.muted, vol: .55 }); SONG.set({ progress: 0, boost: false, monster: false, boss: false }); SONG.play(SONGS[D.song]); }
function musicUpdate() { if (!SONG.playing()) return; const fb = fightBoss(), th = behind(), A = G.appx, end = GUT.gate ? GUT.gate.s : GUT.L;
  SONG.set({ progress: G.out ? 1 : A && A.prog != null ? A.prog : clamp(SUBS.s/end, 0, 1), boost: IN.fwd > .5 || G.pu.turbo > 0, boss: !!(fb && !fb.mini), monster: !!(fb && fb.mini) || !!(th && SUBS.s - th.s < 18) });
  SONG.tick(); }
function update(dt) {
  if (!G.run || G.paused) return; G.t += dt; musicUpdate();
  for (let i = G.later.length - 1; i >= 0; i--) if (G.later[i].t <= G.t) { const f = G.later[i].fn; G.later.splice(i, 1); f(); }
  if (G.out) { outUpdate(dt); return; }
  driveSub(dt); updateEnts(dt); updateBullets(dt);
  if (IN.fire && !G.ending) fireOnce(); updateLaser(dt, IN.fire && G.pu.laser > 0 && !G.ending); heatUpdate(dt);
  for (const k in G.pu) if (G.pu[k] > 0) { G.pu[k] -= dt; if (G.pu[k] <= 0) { G.pu[k] = 0; hudPower(); } } if ((G.hudT = (G.hudT || 0) - dt) <= 0) { G.hudT = .5; hudPower(); }
  G.vitT -= dt; G.shake = Math.max(0, G.shake - dt*2.5);
  const fb = fightBoss(); if (fb && fb.arena) { G.bossT += dt; const lim = fb.mini ? (G.adult ? 60 : 40) : 75; if (G.bossT > lim && !G.helpArmy) { G.helpArmy = 1; say('Dobre bakterie przypłynęły na pomoc!'); for (let i = 0; i < 8; i++) G.later.push({ t: G.t + i*.6, fn: () => { const b = fightBoss(); if (b) hitEnt(b, Math.ceil(b.hp0/5), true); } }); } }
  const D0 = LV(); if (D0.chaseAt && !G.chased && !G.appx && SUBS.s > GUT.L*D0.chaseAt) { G.chased = true; spawnBoss({ boss: 'chase', s: SUBS.s - 40 }); if (D0.chaseSong && SONG.playing()) SONG.play(SONGS[D0.chaseSong]); }      // pościg dopiero w odbytnicy (końcówka poziomu)
  // koniec: zwieracz otwiera się, gdy łódź blisko i nie ma szefa
  if (GUT.carina && !G.ending && SUBS.s > GUT.carina.s - 20 && !G.boss) { G.ending = true; G.endT = 0; say('Rozwidlenie! Tu tchawica dzieli się na dwa oskrzela — do prawego i lewego płuca.'); }
  if (D0.end === 'open' && !G.ending && SUBS.s > GUT.L - 26 && !G.boss) { G.ending = true; G.endT = 0; if (D0.endSay) say(D0.endSay, true); }      // koniec bez bramy: rura płynie dalej (następny poziom)
  airwayUpdate(dt);
  const gate = GUT.gate; if (gate) { const near = SUBS.s > gate.s - 26 && !(G.boss && G.boss.boss !== 'chase'); if (near && gate.open === 0) { BZ.squish(); say(LV().gateSay || (LV().end === 'out' ? 'Wyjście! Trzymaj się!' : 'Zwieracz się otwiera — płyniemy dalej!')); }
    gate.open = clamp(gate.open + (near ? dt*.8 : -dt*.5), 0, 1); if (SUBS.s > gate.s + 2 && !G.ending) { G.ending = true; G.endT = 0; } }
  if (G.ending) { G.endT += dt; const E = LV().end; if ((E === 'out' && G.endT > .6 || E === 'sneeze' && G.endT > 2.8) && !G.out) outStart(); else if (E !== 'out' && E !== 'sneeze' && G.endT > 1.2) finish(); }      // sneeze: najpierw „A… a… a…” (airway.js)
  BZ.engine(clamp(SUBS.v/20, 0, 1)); BZ.tick(dt);
  if ((subT -= dt) <= 0) $('sub').hidden = true;
}
// ---------- finał: wystrzał do sedesu (trasa Płuca: z nosa do chusteczki — LV().out 'tissue', airway.js) ----------
let OUT = null;
function outBuild() {
  const g = new T.Group(), por = new T.MeshPhysicalMaterial({ color: 0xc8d4de, roughness: .3, clearcoat: 1, clearcoatRoughness: .1 });
  const prof = []; for (let i = 0; i <= 24; i++) { const t = i/24; prof.push(new T.Vector2(3 + Math.pow(t, 1.6)*9, -6 + t*10)); }
  const bowl = new T.Mesh(new T.LatheGeometry(prof, 64), por); bowl.material.side = T.DoubleSide; g.add(bowl); bowl.receiveShadow = true;
  const rim = mesh(new T.TorusGeometry(12.2, .8, 16, 64), por, 0, 4, 0, g); rim.rotation.x = PI/2;
  const seat = mesh(new T.TorusGeometry(12.6, 1.2, 16, 64), gloss(0x8ae0d0), 0, 5.2, 0, g); seat.rotation.x = PI/2; seat.scale.z = .5;
  const wtex = tex(256, 256, (c, w, h) => { const gr = c.createRadialGradient(w/2, h/2, 10, w/2, h/2, w/2); gr.addColorStop(0, '#1a6ab8'); gr.addColorStop(1, '#6ac0f0'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 5; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(w/2, h/2, 20 + i*13, i*.7, i*.7 + 2.2); c.stroke(); } });
  const water = new T.Mesh(new T.CircleGeometry(6.95, 48), new T.MeshPhysicalMaterial({ map: wtex, transparent: true, opacity: .85, roughness: .05, clearcoat: 1 })); water.rotation.x = -PI/2; water.position.y = 0; g.add(water);
  const wall = new T.Mesh(new T.PlaneGeometry(80, 50), new T.MeshStandardMaterial({ map: tex(256, 256, (c, w, h) => { c.fillStyle = '#d8f4ee'; c.fillRect(0, 0, w, h); c.strokeStyle = '#a8d8cc'; c.lineWidth = 4; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i*32, 0); c.lineTo(i*32, h); c.moveTo(0, i*32); c.lineTo(w, i*32); c.stroke(); } }, 4, 3), roughness: .4 }));
  wall.position.set(0, 10, -22); g.add(wall);
  const sun = new T.DirectionalLight(0xffffff, .9); sun.position.set(-14, 16, 4); g.add(sun); g.add(new T.HemisphereLight(0xffffff, 0x8ab8d0, .45));
  OUT = { g, water, wtex, bg: 0x9ad0c8 }; return OUT;
}
function outStart() {
  const tis = G.outTis = LV().out === 'tissue', O = tis ? TIS || tissueBuild() : OUT || outBuild(); G.out = true; G.outT = 0; scene.add(O.g); O.g.position.set(0, 500, 0); O.g.updateMatrixWorld(true); GUT.g.visible = false; clearEnts();
  scene.fog = null; scene.background = new T.Color(O.bg); $('hud').hidden = true; spot.intensity = 0; glow.intensity = 0; camLight.intensity = 0; $('cockpit').hidden = true; SUB.g.visible = true; flash('#ffffff'); if (!tis) { BZ.squish(); SFX.fart(1); }
  SUB.g.position.set(0, 520, 0); SUB.g.rotation.set(0, 0, 0); SUB.g.quaternion.identity(); SUB.g.scale.setScalar(1.8); BZ.ambient(false); if (tis) tissueStart();
}
function outUpdate(dt) {
  if (G.outTis) { tissueUpdate(dt, G.outT += dt); SUB.anim(G.t, dt, 3); if (G.outT > 7 && !G.ended) finish(); return; }
  const t = (G.outT += dt), o = OUT.g.position, w = OUT.water;
  if (t < 1.4) { const k = t/1.4; SUB.g.position.set(o.x - 8 + k*8, o.y + 14 - k*k*13.6 + Math.sin(k*PI)*4, o.z + 2); SUB.g.rotation.set(-.6 + k*1.2, 0, k*4); }
  else { if (!G.splashed) { G.splashed = 1; BZ.splash(); for (let i = 0; i < 60; i++) sparks(_a.set(o.x, o.y + .4, o.z + 2), 9, [.6, .85, 1], 1); puff(_a, 3, 0xffffff, 1, 6); say('Plusk! Jesteśmy w sedesie! Cała trasa przepłynięta!'); }
    const f = Math.max(0, t - 3.2); if (f > 0 && !G.flushed) { G.flushed = 1; BZ.flush(); }
    const ang = f*f*1.2, rr2 = Math.max(0, 3 - f*.9); SUB.g.position.set(o.x + Math.cos(ang)*rr2, o.y + .4 + Math.sin(t*3)*.12 - Math.max(0, f - 2)*2, o.z + 2 + Math.sin(ang)*rr2); SUB.g.rotation.set(0, -ang - PI/2, Math.sin(t*2)*.15);
    w.rotation.z = -f*f*.6; OUT.wtex.rotation = -f*f; OUT.wtex.center.set(.5, .5); }
  SUB.anim(G.t, dt, 3);
  if (t > 7 && !G.ended) finish();
}
function outCamera() { if (G.outTis) return tissueCamera(); const o = OUT.g.position; camera.position.set(o.x, o.y + 15, o.z + 17); camera.up.set(0, 1, 0); camera.lookAt(o.x, o.y, o.z); camera.fov = 50; camera.updateProjectionMatrix(); }
function outClear() { SUB.g.scale.setScalar(1); if (OUT) scene.remove(OUT.g); if (TIS) scene.remove(TIS.g); G.outTis = false; G.out = false; G.splashed = G.flushed = 0; G.helpArmy = 0; spot.intensity = LIGHT.spot; glow.intensity = LIGHT.glow; camLight.intensity = LIGHT.cam; }

// ---------- gwiazdki i ekrany ----------
const progLoad = () => { try { return JSON.parse(localStorage.getItem(PATHS[PATH].save)) || []; } catch (e) { return []; } };
const PROG = progLoad();
if (Q.has('wszystkie')) LEVELS.forEach((d, i) => PROG[i] = PROG[i] || 1);
// trasa (ścieżka w menu): podmienia w miejscu poziomy, linię na mapie, kolory i postęp — reszta gry czyta je jak zawsze
function setPath(id) { if (!PATHS[id]) return; PATH = id; const P = PATHS[id], sw = (a, b) => a.splice(0, a.length, ...b);
  sw(LEVELS, P.levels); sw(ROUTE, P.route); sw(MAP_COL, P.col); sw(PROG, progLoad()); if (Q.has('wszystkie')) LEVELS.forEach((d, i) => PROG[i] = PROG[i] || 1);
  G.lv = clamp(G.lv, 0, LEVELS.length - 1); document.body.dataset.path = id; $('pathName').textContent = P.title.toUpperCase();
  document.querySelectorAll('[data-path]').forEach(b => b.setAttribute('aria-pressed', b.dataset.path === id)); }
const lvOpen = i => i === 0 || (PROG[i - 1] || 0) > 0;
function stars() { const kr = G.kills/Math.max(1, G.badTotal), vr = (G.vits + G.lost*.5)/Math.max(1, G.vitTotal), A = G.adult; return 1 + (kr >= (A ? .65 : .45) ? 1 : 0) + (vr >= (A ? .6 : .45) && G.goodHit <= (A ? 1 : 2) && (!A || G.hits <= 8) ? 1 : 0); }
function finish() {
  if (G.ended) return; G.ended = true; G.run = false; BZ.stop(); SONG.stop(1.5); BZ.win(); const st = stars(); PROG[G.lv] = Math.max(PROG[G.lv] || 0, st); try { localStorage.setItem(PATHS[PATH].save, JSON.stringify(PROG)); } catch (e) {}
  $('hud').hidden = true; $('cockpit').hidden = true; $('end').hidden = false; LASER.visible = false;
  $('endTitle').textContent = G.lv === LEVELS.length - 1 ? 'Hurra! Cała trasa!' : `${LV().name} — zaliczone!`;
  $('endStars').innerHTML = [0, 1, 2].map(k => SVG.star(k < st, k < st ? 'on' : '')).join('');
  $('endInfo').innerHTML = `🦠 ${G.kills} złych bakterii${G.helpKills ? ` (+${G.helpKills} zjadły pomocniki)` : ''} &nbsp; ${PATH === 'pluca' ? `🫧 ${G.vits} bąbelków tlenu` : `💊 ${G.vits} witaminek &nbsp; 💨 ${G.farts} pierdów`}${G.goodHit ? ` &nbsp; 😢 ${G.goodHit}× dobra bakteria` : ''}`;
  $('bNext').hidden = G.lv >= LEVELS.length - 1; drawEndMap();
  speak(st === 3 ? 'Trzy gwiazdki! Super doktor!' : st === 2 ? 'Dwie gwiazdki! Brawo!' : pathTxt('Udało się! Spróbuj zebrać więcej witaminek.'), true);
}
function drawEndMap() { const c = $('endMap'), h = Math.round(Math.min(innerHeight*.62, 260)), w = Math.round(h*100/170); c.width = w*2; c.height = h*2; c.style.width = w + 'px'; c.style.height = h + 'px';
  mapDraw(c.getContext('2d'), w*2, h*2, Math.min(G.lv + 1, LEVELS.length - 1), G.lv + 1 >= LEVELS.length ? 1 : 0, { t: G.t }); }
const SVG = {
  star: (on, cls) => `<svg viewBox="0 0 24 24" class="${cls || ''}"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.2l7.1-.6z" fill="${on ? '#ffd23a' : '#7a5a6a'}" stroke="#3a1428" stroke-width="1.6" stroke-linejoin="round"/></svg>`,
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2" fill="#5a3a4a"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="#5a3a4a" stroke-width="2.6"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1.5" fill="#3a1428"/><rect x="14" y="5" width="4" height="14" rx="1.5" fill="#3a1428"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z" fill="#fff"/></svg>',
  again: '<svg viewBox="0 0 24 24"><path d="M5 12a7 7 0 1 0 2-5" fill="none" stroke="#3a1428" stroke-width="2.6" stroke-linecap="round"/><path d="M4 3v5h5" fill="none" stroke="#3a1428" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
function showMenu() {
  appxAbort(); clearEnts(); outClear(); G.run = false; G.ended = false; BZ.stop(); SONG.stop(.4); $('end').hidden = $('pause').hidden = $('hud').hidden = true; $('cockpit').hidden = true; $('menu').hidden = false; $('sub').hidden = true;
  if (window.speechSynthesis) speechSynthesis.cancel();
  $('levels').innerHTML = LEVELS.map((d, i) => `<button class="lvl${lvOpen(i) ? '' : ' locked'}" data-i="${i}" style="--c:${MAP_COL[i]}"><b>${i + 1}</b><em>${d.name}</em>` +
    `<span class="st">${[0, 1, 2].map(k => SVG.star(k < (PROG[i] || 0))).join('')}</span>${lvOpen(i) ? '' : `<span class="lk">${SVG.lock}</span>`}</button>`).join('');
  $('levels').querySelectorAll('.lvl').forEach(b => b.addEventListener('click', e => { e.preventDefault(); const i = +b.dataset.i; critAudioInit(); if (!lvOpen(i)) { BZ.bump(); return; } startLevel(i); }));
  ctrlUI(); drawMenuMap(); menuBg(); menuStill = false;
}
function drawMenuMap() { const c = $('menuMap'), h = Math.round(innerHeight*.86), w = Math.round(h*100/170); c.width = w*2; c.height = h*2; c.style.width = w + 'px'; c.style.height = h + 'px';
  const last = Math.max(0, LEVELS.findIndex((d, i) => !lvOpen(i + 1))); mapDraw(c.getContext('2d'), w*2, h*2, last < 0 ? LEVELS.length - 1 : last, 0, { big: true, t: performance.now()/1000 }); }
function menuBg() { const i = PATHS[PATH].menuLv ?? Math.min(2, LEVELS.length - 1), D = LEVELS[i]; if (!GUT || GUT.path !== PATH) { const g = gutBuild(D, i, LITE); g.path = PATH; scene.add(g.g); scene.fog = new T.FogExp2(D.fog, .03); scene.background = new T.Color(D.fog); } SUBS.s = 30; SUBS.th = 0; }      // menuLv: poziom w tle menu (płuca: tchawica, jak przed nosem)
function ctrlUI() {
  document.querySelectorAll('[data-ctrl]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ctrl === G.ctrl)); document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.mode === 'adult') === G.adult));
  document.body.classList.toggle('adult', G.adult);       // pierścień przegrzania tylko u dorosłego
  $('pad').hidden = $('boost').hidden = G.ctrl !== 'buttons'; $('fireL').hidden = G.ctrl !== 'tilt'; $('bCal').hidden = G.ctrl !== 'tilt';
  $('mFoot').textContent = G.ctrl === 'tilt' ? 'Przechylaj telefon: w lewo i w prawo — tak wysoko na ścianie, jak mocno przechylisz, od siebie — szybciej, do siebie — wolniej. Strzał: FIRE albo stuknij bakterię.' : 'Przyciski ◀ ▶ — w poprzek jelita, BOOST — szybciej (klawiatura: strzałki). Strzał: FIRE (spacja) albo stuknij bakterię.';
}
document.querySelectorAll('[data-ctrl]').forEach(b => b.addEventListener('click', () => { G.ctrl = b.dataset.ctrl; saveSet(); ctrlUI(); critAudioInit(); }));
document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { G.adult = b.dataset.mode === 'adult'; saveSet(); ctrlUI(); critAudioInit(); BZ.ding(G.adult ? 4 : 0); }));
// ---------- przyciski ----------
{ const f = ['fire', 'fireL'].map($); f.forEach(b => { b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch (_) {} PAD.fire = 1; b.classList.add('on'); critAudioInit(); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => b.addEventListener(ev, () => { PAD.fire = 0; b.classList.remove('on'); })); }); }
tap('bCam', nextCam); tap('bCal', () => { tilt.cal = true; say('Środek ustawiony.', false); }); tap('bBomb', useBomb);
tap('bPause', () => { G.paused = true; $('pause').hidden = false; BZ.stop(); SONG.pause(true); if (window.speechSynthesis) speechSynthesis.cancel(); });
tap('bResume', () => { G.paused = false; $('pause').hidden = true; BZ.ambient(true, !LV().breath); SONG.pause(false); });
tap('bRestart', () => startLevel(G.lv)); tap('bAgain', () => startLevel(G.lv)); tap('bNext', () => startLevel(G.lv + 1));
tap('bHome', showMenu); tap('bHome2', showMenu); tap('bGames', () => { location.href = '../'; }); tap('pathTeeth', () => { location.href = '../mikrodoktor/'; }); document.querySelectorAll('[data-path]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); critAudioInit(); if (PATH !== b.dataset.path) { BZ.ding(0); setPath(b.dataset.path); showMenu(); } }));
const sndIcons = () => { for (const id of ['bSnd', 'bSnd2']) $(id).innerHTML = G.muted ? SVG_IKONY.cisza : SVG_IKONY.glos; };
const toggleSnd = () => { G.muted = !G.muted; saveSet(); lektorWl(!G.muted); if (AU.master) AU.master.gain.value = G.muted ? 0 : .8; sndIcons(); };
tap('bSnd', toggleSnd); tap('bSnd2', toggleSnd); lektorWl(!G.muted);
$('bGames').innerHTML = $('bHome').innerHTML = $('bHome2').innerHTML = SVG_IKONY.dom; $('bPause').innerHTML = SVG.pause; $('bResume').innerHTML = SVG.play; $('bAgain').innerHTML = $('bRestart').innerHTML = SVG.again; $('bNext').innerHTML = SVG_IKONY.dalej; sndIcons();
// mapa w rogu (co 2. klatkę)
let mapN = 0; const MAPC = $('map'), MAPX = MAPC.getContext('2d');
function drawMiniMap() { const h = Math.round(Math.min(innerHeight*.46, 190)), w = Math.round(h*MAP_VIEW.crop.w/MAP_VIEW.crop.h), dpr = Math.min(2, devicePixelRatio || 1);
  if (MAPC.width !== w*dpr) { MAPC.width = w*dpr; MAPC.height = h*dpr; MAPC.style.width = w + 'px'; MAPC.style.height = h + 'px'; }
  const A = G.appx && G.appx.phase === 'in' ? G.appx : null;
  mapDraw(MAPX, MAPC.width, MAPC.height, G.lv, A ? A.prog : clamp(SUBS.s/(GUT.gate ? GUT.gate.s + 2 : GUT.L), 0, 1), { t: G.t, crop: true, appx: A ? clamp(SUBS.s/GUT.L, 0, 1) : null }); $('mapName').textContent = A ? APPX.name : LV().name; }
// prędkościomierz w kabinie
function cockpitUI() { if (G.cam !== 0) return; $('needle').setAttribute('transform', `rotate(${-120 + clamp(SUBS.v/24, 0, 1)*240} 0 0)`); }

// ---------- ekran, pętla ----------
function fit() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, QUAL[QT].pr)); renderer.setSize(w, h, false); camera.aspect = w/h; camera.updateProjectionMatrix(); if (POST) postSize(POST); if (!$('menu').hidden) drawMenuMap(); menuStill = false; }
addEventListener('resize', fit);
// lusterko wsteczne (pościg tasiemca / wielkiej kupy): druga, mała kamera patrzy do tyłu; obraz w ramce u góry ekranu
const rearCam = new T.PerspectiveCamera(55, 2.4, .1, 90); scene.add(rearCam);
function behind() { let best = null; for (const e of ents) if (!e.dead && (e.kind === 'thief' && e.phase === 'sneak' || e.kind === 'boss' && e.phase === 'chase') && e.s < SUBS.s && e.s > SUBS.s - 45 && (!best || e.s > best.s)) best = e; return best; }
function mirrorOn() { return G.run && !G.out && !!behind(); }
function drawMirror() {
  const on = mirrorOn(); $('mirror').hidden = !on; if (!on) return;
  const r = $('mirror').getBoundingClientRect(), F = gutFrame(SUBS.s, _F0); rearCam.position.copy(SUBS.pos).addScaledVector(F.u, 1.1).addScaledVector(F.t, .3); rearCam.up.copy(F.u);
  rearCam.lookAt(gutAt(SUBS.s - 14, SUBS.th*.5, gutR(SUBS.s)*.6)); rearCam.aspect = r.width/r.height; rearCam.updateProjectionMatrix();
  const H = innerHeight; SUB.g.visible = false; renderer.setScissorTest(true); renderer.setScissor(r.left, H - r.bottom, r.width, r.height); renderer.setViewport(r.left, H - r.bottom, r.width, r.height);
  renderer.render(scene, rearCam); renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, H); SUB.g.visible = G.cam !== 0;
  const bh = behind(), d = SUBS.s - bh.s - bh.r; $('mirror').classList.toggle('near', d < 6);
}
// kamera nie wjeżdża w obiekty: to, co jest tuż przy niej albo zasłania łódź od tyłu (złodziejka, łańcuszek), na czas głównego obrazu znika
const _hid = [], _seg = new T.Line3(), _cq = new T.Vector3(), _cr = new T.Vector3();
function hideNearCam() { _hid.length = 0; if (!G.run || G.out) return; _seg.set(camera.position, SUBS.pos);
  for (const e of ents) { const g = e.m && e.m.g; if (!g || !g.visible || e.kind === 'fold' || e.kind === 'jet' || G.ride && G.ride.e === e) continue; entPos(e, _cq); const r = e.r;      // bańka z łodzią w środku zostaje (kamera bywa w niej)
    const near = _cq.distanceTo(camera.position) < r + (G.cam === 0 ? .4 : 1.2) || G.cam !== 0 && e.s < SUBS.s + 1 && _seg.closestPointToPoint(_cq, true, _cr).distanceTo(_cq) < r + .3;
    if (near) { g.visible = false; _hid.push(g); } } }
function draw() { hideNearCam(); if (POST) postRender(POST, scene, camera); else renderer.render(scene, camera); for (const g of _hid) g.visible = true; drawMirror(); }
// menu: tło rysowane raz (bez animacji — płynność przeglądarki w menu); menuStill = false → narysuj ponownie (pokazanie menu, zmiana rozmiaru)
let menuStill = false;
function frame(dt) {
  if (!G.run && !G.out && !$('menu').hidden) { if (menuStill || !GUT) return; menuStill = true; driveSubIdle(0); menuCamera(); gutUpdate(G.t, 0); draw(); return; }
  menuStill = false;
  update(dt);
  if (G.run || G.out) updateCamera(dt); else menuCamera(); gutUpdate(G.t, dt); updateSparks(dt); updatePuffs(dt); updateMotes(); cockpitUI();
  if (G.run && ++mapN % 2 === 0) drawMiniMap(); draw();
}
function menuCamera() { if (!GUT) return; const F = gutFrame(SUBS.s, _F0); camera.position.copy(gutAt(Math.max(1, SUBS.s - 9), 0, gutR(SUBS.s)*.55)); camera.up.copy(F.u); camera.lookAt(gutAt(SUBS.s + 6, 0, gutR(SUBS.s)*.4)); SUB.g.visible = true; }
function driveSubIdle(dt) { const F = gutFrame(SUBS.s, _F0); gutAt(SUBS.s, Math.sin(G.t*.5)*.5, SUB_R + .1, SUBS.pos); SUBS.th = Math.sin(G.t*.5)*.5;
  const inw = _a.copy(F.u).multiplyScalar(Math.cos(SUBS.th)).addScaledVector(F.r, -Math.sin(SUBS.th)), right = _c.crossVectors(F.t, inw).normalize(); _qm.makeBasis(right, inw, F.t.clone().negate()); SUB.g.quaternion.setFromRotationMatrix(_qm);
  spot.position.copy(SUBS.pos); spot.target.position.copy(gutAt(SUBS.s + 18, 0, gutR(SUBS.s)*.5)); glow.position.copy(SUBS.pos); SUB.anim(G.t, dt, 5); G.cam = G.cam; }
let last = performance.now(), fpsN = 0, fpsS = 0, fpsW = 0;
function autoQuality(raw) { if (LITE || QT <= 1 || Q.has('q') || !G.run || raw > .25) { fpsN = fpsS = fpsW = 0; return; } if ((fpsW += raw) < 3) return; fpsS += raw; if (++fpsN < 90) return;
  if (fpsS/fpsN > 1/40) { QT--; fit(); fpsW = 0; } fpsN = fpsS = 0; }
function loop(now) { const raw = (now - last)/1000, dt = Math.min(.05, raw); last = now; autoQuality(raw); frame(G.paused ? 0 : dt); requestAnimationFrame(loop); }
if (PATHS[Q.get('trasa')]) setPath(Q.get('trasa'));
fit(); showMenu();
if (Q.has('poziom') && !IS_TEST) startLevel(G.lv);

// ---------- ?test ----------
// bot: płynie po witaminki i kapsułki, strzela do najbliższej złej bakterii, omija dobre i wirusy; bot=null — nikt nie gra (łódź płynie sama)
function botInput(skill = 1) {
  const S = SUBS; let goal = null, gs = 1e9; for (const e of ents) { if (e.dead || e.s < S.s + 2 || e.s > S.s + 30) continue; if (e.kind === 'ride' && !G.ride) { goal = e; break; } if (e.kind === 'vit' || e.kind === 'star' || e.kind === 'power' || e.kind === 'gas' || e.good && !e.follow) { const sc = e.s - S.s; if (sc < gs) { gs = sc; goal = e; } } }
  let avoid = null; for (const e of ents) if (!e.dead && (e.bad && e.kind !== 'thief' || e.kind === 'food' || e.kind === 'puddle' || e.kind === 'mucus') && e.s > S.s && e.s < S.s + 9 && Math.abs(angD(e.th, S.th)) < (e.kind === 'mucus' ? 1.1 : .7) && (e.d > gutR(e.s)*.4 || e.d < 1.6)) avoid = e;
  let want = goal ? clamp(angD(goal.th, 0), -1.25, 1.25) : 0; if (avoid) want = clamp(S.th + (angD(S.th, avoid.th) > 0 ? 1 : -1)*.9, -1.25, 1.25);
  const D = LV(); if (D.liquid && D.liquid.acid && Math.abs(want) < .6) want = (S.th >= 0 ? 1 : -1)*.7;        // żołądek: z dala od kwasu na dnie
  for (const e of ents) if (e.kind === 'jet' && !e.dead && e.s > S.s - 1 && e.s < S.s + 10) want = -Math.sign(e.th)*.9;       // żółć: drugą stroną
  const th = behind(); if (th && th.kind === 'thief' && S.s - th.s < 10) want = clamp(th.th + (angD(S.th, th.th) >= 0 ? 1.1 : -1.1), -1.25, 1.25);     // złodziejka: w bok
  const ar = fightBoss(); if (ar && ar.boss === 'armor') want = clamp(ar.shieldTh + (angD(S.th, ar.shieldTh) >= 0 ? 1 : -1)*1.1, -1.25, 1.25);       // pancernik: z boku tarczy
  if (ar && ar.boss === 'virusKing') { const sp = ents.find(e => e.kind === 'spike' && e.s > S.s && e.s - S.s < 16); if (sp && ar.gapTh !== undefined) want = ar.gapTh; }
  for (const e of ents) if (e.kind === 'armor' && !e.dead && e.s > S.s && e.s - S.s < 25) want = clamp(e.shieldTh + (angD(S.th, e.shieldTh) >= 0 ? 1 : -1)*1, -1.25, 1.25);
  const fk = G.fork; if (fk && !fk.done && !G.appx && fk.s > S.s && fk.s - S.s < 22) want = window.TEST && TEST.skipFork ? -Math.sign(fk.th)*.4 : fk.th;       // drzwi do wyrostka (test: TEST.skipFork — omija)
  const f = folds().find(f => f.s > S.s && f.s - S.s < 26); if (f && f.shape !== 'lid') want = f.th;                                         // fałda: do dziury; małżowina: wolną stroną
  PAD.left = PAD.right = 0; const err = want - S.th; keys.right = err > .1 ? 1 : 0; keys.left = err < -.1 ? 1 : 0;
  keys.fwd = G.boss && G.boss.boss === 'tapeworm' || G.boss && G.boss.boss === 'chase' || skill > .5 ? 1 : 0; if (f && f.s - S.s < 8 && (f.shape === 'lid' ? f.shut > .2 : Math.abs(angD(f.th, S.th)) > .3)) keys.fwd = 0, keys.back = 1; else keys.back = 0;      // nagłośnia zamknięta: czeka
  const tg = autoTarget(); keys.fire = tg && Math.random() < skill && !(skill > .5 && G.heat > .8 && !G.hot) ? 1 : 0;
  if (G.bombs && ents.filter(e => e.bad && e.s > SUBS.s && e.s < SUBS.s + 40).length > 5) useBomb();
}
if (IS_TEST) { G.later = []; window.TEST = { G, SUBS, ents, plan, LEVELS, folds, fightBoss, start: startLevel, startLevel, showMenu, hitEnt, spawnEnt, useBomb, nextCam, setCam(k) { G.cam = k; setCamUI(); camSnap = true; }, tapAt, autoTarget,
  step(sec, dt = 1/30, bot) { for (let t = 0; t < sec && G.run; t += dt) { if (bot !== undefined && bot !== null) botInput(bot); else if (bot === null) { for (const k in keys) keys[k] = 0; } frame0(dt); } if (G.run) { camSnap = true; updateCamera(0); drawMiniMap(); } return this.stats(); },
  stats() { return { lv: G.lv, s: +SUBS.s.toFixed(1), L: GUT && +GUT.L.toFixed(0), t: +G.t.toFixed(1), run: G.run, ended: G.ended, kills: G.kills, bad: G.badTotal, vits: G.vits, vitTotal: G.vitTotal, hits: G.hits, goodHit: G.goodHit, pen: G.pen, penMax: G.penMax, boss: G.boss && G.boss.boss, bossHp: G.boss && G.boss.hp, mini: G.mini && G.mini.boss, ents: ents.length, stars: G.ended ? stars() : null,
    bumps: G.bumps, appx: G.appxStars + (G.appx ? '*' : ''), scrape: +(G.scrapeT || 0).toFixed(1), overheats: G.overheats, acid: +G.acidTime.toFixed(1), farts: G.farts }; },
  render() { draw(); }, frame, camera, scene }; draw(); }
else requestAnimationFrame(loop);
function frame0(dt) { update(dt); updateCamera(dt); gutUpdate(G.t, dt); updateSparks(dt); updatePuffs(dt); }
