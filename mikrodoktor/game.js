'use strict';
// Mikro-Doktor: Dentysta — zęby wielkie jak pagórki, z kostek cukru; bakterie-budowlańcy (kaski, kilofy, rusztowania, taczki, młot
// pneumatyczny, wywrotka) przychodzą zewsząd (z boków i zza zębów) i chcą je rozkopać i wywieźć w kawałkach. Gracz: palec (pstryk do śliny), szczoteczka
// (zmiata, czyści żółte plamki, rozkleja rusztowania), młotek (rusztowania, wywrotka, maszyny, łobuzy), wiertarka budowlana (brązowa próchnica),
// żywica (plomba jak beton) i lampa UV (utwardza plomby, oszałamia łobuzów; w poziomie nocnym jest latarką). Nowe łobuzy wykluwają się ze słodyczy. Lampa dentysty to słońce: wędruje po górze kadru przez cały poziom. Bez dymków — lektor i napisy.
// Bez przegranej: koniec zmiany („Fajrant!”) → gwiazdki za zdrowie zębów. Kawałek zęba na ziemi — stuknij, wróci na miejsce.
// ?test — bez pętli rAF (TEST.step(s), TEST.render()); ?lite / ?hq; ?q=1..3 — stała jakość grafiki (bez automatu); ?poziom=2; ?wszystkie — otwarte poziomy.
if (!window.THREE) { $('err').style.display = 'grid'; $('menu').hidden = true; throw new Error('brak three.js'); }
const Q = new URLSearchParams(window.GAME_Q || location.search), IS_TEST = Q.has('test');
const V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const pick = a => a[Math.floor(rnd()*a.length)];
seed = 77;

/* =====================================================================
   RENDERER, SCENA, ŚWIATŁO (lampa-słońce + wypełnienie od strony kamery)
   ===================================================================== */
const GL_NAME = (() => { try { const g = document.createElement('canvas').getContext('webgl'), e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; } catch (e) { return ''; } })();
const LITE = !Q.has('hq') && (Q.has('lite') || /swiftshader|llvmpipe|software/i.test(GL_NAME));
// JAKOŚĆ: 0 = słaba (testy bez GPU, ?lite), 1–3 = z efektami ekranowymi (lib/3d/post.js: MSAA, poświata), coraz więcej pikseli i ostrzejsze cienie.
// Gra startuje na najwyższej (?q=1..3 wymusza) i sama schodzi poziom niżej, gdy klatki trwają za długo (autoQuality w pętli).
const QUAL = [{ pr: IS_TEST ? 1 : .6, sh: 0 }, { pr: 1.4, sh: 1024 }, { pr: 2, sh: 2048 }, { pr: 3, sh: 4096 }];
let QT = LITE ? 0 : clamp(+Q.get('q') || 3, 1, 3);
const renderer = new T.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' });
const POST = LITE ? null : postInit(renderer, { bloom: .5, thresh: 2, tilt: .5, vig: .22 });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, QUAL[QT].pr));
renderer.shadowMap.enabled = !LITE; renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(30, 1, .5, 600); scene.add(camera);
const hemi = new T.HemisphereLight(0xfff4ec, 0xc86a78, .62); scene.add(hemi);
const sun = new T.DirectionalLight(0xfff6e0, .75); sun.castShadow = !LITE; sun.shadow.mapSize.set(QUAL[QT].sh || 512, QUAL[QT].sh || 512); sun.shadow.radius = 2;
Object.assign(sun.shadow.camera, { left: -30, right: 34, top: 24, bottom: -20, near: 1, far: 160 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .02;
sun.target.position.set(3, 0, 0); scene.add(sun, sun.target);
const fill = new T.DirectionalLight(0xe6f4ff, .38); fill.position.set(4, 18, 40); scene.add(fill);
const W = buildMouth(scene, LITE);
// NOC (poziom z night: true): ciemna buzia, granatowe tło, łobuzom świecą oczy i latarki na kaskach; światło daje narzędzie gracza (toolLight)
const toolLight = new T.PointLight(0xfff0d0, 0, 17, 1.4); toolLight.position.set(0, 6, 8); scene.add(toolLight);
const BG_DAY = scene.background, BG_NIGHT = tex(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0c1030'); gr.addColorStop(.5, '#1a1740'); gr.addColorStop(1, '#3a2148'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
for (const [m, k] of [[CREW.M.uv, 3], [CREW.M.uvCone, 2.2], [CREW.M.lamp, 2.6], [CREW.M.eyeR, 2.4], [CREW.M.acidS, 1.7], [CREW.M.headGlow, 1.6]]) m.color.multiplyScalar(k);   // jaśniejsze niż biel: świecą w poświacie
let NIGHT = false;
function setNight(on) { NIGHT = on;
  hemi.color.setHex(on ? 0x7f8fe8 : 0xfff4ec); hemi.groundColor.setHex(on ? 0x2a1c44 : 0xc86a78); hemi.intensity = on ? .36 : .62;
  sun.color.setHex(on ? 0x8fa4ff : 0xfff6e0); fill.intensity = on ? .1 : .38; scene.background = on ? BG_NIGHT : BG_DAY; scene.fog.color.setHex(on ? 0x1a1840 : 0xffe3d6);
  CREW.M.white.emissive.setHex(on ? 0xc8c890 : 0); CREW.M.hat.emissive.setHex(on ? 0x554400 : 0); CREW.M.headGlow.visible = on; W.glow.visible = !on;
  if (POST) { POST.bloom = on ? .9 : .45; POST.vig = on ? .4 : .22; } }

particlesInit(scene, LITE ? 400 : 1600);
// KŁĘBY: miękkie, rosnące obłoczki (dym z maszyn, piana, opary kwasu, błyski) — pula sprite'ów; cloud(x, y, z, vx, vy, vz, życie, rozmiar0, rozmiar1, kolor, alfa, addytywnie)
const CLOUD_N = LITE ? 40 : 140, clouds = [], cloudTex = tex(64, 64, g => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.5, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
for (let i = 0; i < CLOUD_N; i++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, opacity: 0 })); sp.visible = false; scene.add(sp); clouds.push({ s: sp, life: 0 }); }
let cloudI = 0;
function cloud(x, y, z, vx, vy, vz, life, s0, s1, color, alpha, add) { const p = clouds[cloudI]; cloudI = (cloudI + 1) % CLOUD_N; Object.assign(p, { vx, vy, vz, life, life0: life, s0, s1, a: alpha });
  p.s.position.set(x, y, z); p.s.material.color.setHex(color); p.s.material.blending = add ? T.AdditiveBlending : T.NormalBlending; p.s.visible = true; }
function updateClouds(dt) { for (const p of clouds) { if (p.life <= 0) continue; p.life -= dt; if (p.life <= 0) { p.s.visible = false; continue; } const k = 1 - p.life/p.life0, d = 1 - dt*1.2;
  p.s.position.x += p.vx*dt; p.s.position.y += p.vy*dt; p.s.position.z += p.vz*dt; p.vx *= d; p.vy *= d; p.vz *= d; p.s.scale.setScalar(lerp(p.s0, p.s1, Math.sqrt(k))); p.s.material.opacity = p.a*(1 - k)*Math.min(1, k*8); } }

/* =====================================================================
   ZĘBY (4 do gry), PACHOŁKI
   ===================================================================== */
const teeth = TOOTH_X.map((x, i) => { const t = makeTooth(i, x, true, LITE); scene.add(t.g); return t; });
for (const [x, z] of [[-19.6, 6.4], [-9.6, 6.6], [0, 6.9], [9.6, 6.7], [19.6, 6.4]]) CREW.cone(scene, x, z + SHORE + .5).position.y = gumY(x, z + SHORE + .5);
// wejścia bakterii: zza ekranu z boków i zza zębów (przez doliny dziąsła); wyjście — najbliższy bok
const EDGE_X = 27, ENTRY = [{ x: -EDGE_X, z: LANE_Z }, { x: EDGE_X, z: LANE_Z }, { x: -21, z: -10 }, { x: 21, z: -10 }];   // zza zębów tylko z boków (szczeliny między zębami są za wąskie)
const exitX = b => (b.x < 0 ? -1 : 1)*EDGE_X;

/* =====================================================================
   STAN GRY
   ===================================================================== */
const G = { said: {}, lv: Math.max(0, Math.min(LEVELS.length - 1, (+Q.get('poziom') || 1) - 1)), st: 0, clock: 0, run: false, paused: false, ended: false, ending: false, tool: 'finger', script: 0,
  wait: null, waitT: 0, lost: 0, later: [], stolen: 0, back: 0, flicks: 0, brushHits: 0, towersDown: 0, hint: null, muted: false, tutSay: '', tutT: 0 };
try { G.muted = localStorage.getItem('mikrodoktor-cisza') === '1'; G.adult = localStorage.getItem('mikrodoktor-dorosly') === '1'; } catch (e) {}
// TRYB: Dziecko (spokojnie) / Dorosły (szybciej) — tempo scenariusza i lampy, prędkość łobuzów, budowa rusztowań, słodycze
const MODE = () => G.adult ? { tempo: 1.45, spd: 1.35, build: 1.8, climb: 2.6 } : { tempo: 1, spd: 1, build: 3, climb: 1.9 };
AU.muted = () => G.muted;
const LV = () => LEVELS[G.lv];
LEVELS.forEach(l => l.script.sort((a, b) => a.t - b.t));
const bacts = [], chunks = [], towers = [], trucks = [], candies = [], debris = [];
const after = (s, fn) => G.later.push({ t: G.clock + s, fn });
function toScreen(x, y, z) { const v = V3(x, y, z).project(camera); return { X: (v.x + 1)/2*innerWidth, Y: (1 - v.y)/2*innerHeight, ok: v.z < 1 }; }
function banner(txt, cls) { const d = document.createElement('div'); d.className = 'banner ' + (cls || ''); d.textContent = txt; $('fx').append(d); setTimeout(() => d.remove(), 2600); }
let subT = 0;
function say(txt, voice = true, sec) { $('sub').textContent = txt; $('sub').hidden = false; subT = sec || Math.max(3.5, txt.length*.07); if (voice) lektor(txt, { pilne: 1 }); }
const tapR = () => Math.max(34, innerHeight*.09);

/* =====================================================================
   MIEJSCA PRACY: przy ścianie zęba (z ziemi albo z piętra rusztowania), linia „w głąb” na 2 kostki
   ===================================================================== */
// kolizje z zębem: obrys korony = prostokąt TWW×TDW z zaokrąglonymi rogami; pushOut(x, z, R) — punkt odsunięty od wszystkich zębów na R
const TOOTH_RC = 1.3;
function pushOut(x, z, R) {
  for (const t of teeth) { const px = x - t.cx, qx = Math.abs(px) - (TWW/2 - TOOTH_RC), qz = Math.abs(z) - (TDW/2 - TOOTH_RC);
    const ox = Math.max(qx, 0), oz = Math.max(qz, 0), d = Math.hypot(ox, oz) + Math.min(Math.max(qx, qz), 0) - TOOTH_RC;
    if (d >= R) continue; const k = R - d;
    if (ox > 0 && oz > 0) { const l = Math.hypot(ox, oz); x += Math.sign(px)*ox/l*k; z += Math.sign(z || 1)*oz/l*k; }
    else if (qx > qz) x += Math.sign(px || 1)*k; else z += Math.sign(z || 1)*k; }
  return { x, z };
}
const BACT_R = .75;
// miejsca pracy: tylko przed przednią ścianą (z boków i z tyłu kamera by tego nie pokazała), co 1,2 w poprzek zęba
teeth.forEach(t => t.spots = [-3, -1.8, -.6, .6, 1.8, 3].map(dx => { const p = pushOut(t.cx + dx, TDW/2, 1); return { t, x: p.x, z: p.z, front: true, who: null, tower: null }; }));
function columnTop(t, a, c) { for (let b = TH - 1; b >= 0; b--) if (cellAt(t, a, b, c)) return b; return -1; }
const surfY = (t, a, c) => TY + (columnTop(t, a, c) + 1)*CS;          // wierzch kolumny
// KOLIZJA NA CZUBKU: łobuz ma ~3 kostki szerokości, więc stoi na NAJWYŻSZEJ kolumnie pod całym ciałem (3×3 kostki), nie wpada w dziurę węższą od siebie
function footY(t, x, z) { const o = cellOf(t, x, TY, z); let m = -1;
  for (let a = o.a - 1; a <= o.a + 1; a++) for (let c = o.c - 1; c <= o.c + 1; c++) if (a >= 0 && a < TW && c >= 0 && c < TD) m = Math.max(m, columnTop(t, a, c));
  return m < 0 ? null : TY + (m + 1)*CS; }
const toothUnder = (x, z) => teeth.find(t => Math.abs(x - t.cx) < TWW/2 + .2 && Math.abs(z) < TDW/2 + .2);
function groundY(x, z) { const g = gumY(x, z), t = toothUnder(x, z), f = t && footY(t, x, z); return f != null && f > g ? f : g; }
// ROZBIÓRKA CZUBKA: wszyscy na zębie zdejmują razem najwyższą warstwę (od najwyższego punktu do połowy korony), każdy inną kostkę, z dala od kolegów
const TOP_MIN = 3;   // rozbiórka czubka aż nisko (nad korzeniem)
function topLayer(t) { let m = -1; for (let a = 0; a < TW; a++) for (let c = 0; c < TD; c++) m = Math.max(m, columnTop(t, a, c)); return m; }
function topTarget(b) {
  const t = b.top.t, L = topLayer(t); if (L < TOP_MIN) return null;
  const mates = bacts.filter(o => o !== b && o.top && o.top.t === t); let best = null, bs = 1e9;
  for (let a = 0; a < TW; a++) for (let c = 0; c < TD; c++) { const top = columnTop(t, a, c); if (top < L - 1 || top < TOP_MIN) continue;
    const m = t.mat[tIdx(a, top, c)]; if (m === MAT.SOFT || mates.some(o => o.tg && o.tg.a === a && o.tg.c === c)) continue;
    const p = cellPos(t, a, top, c); let sc = Math.hypot(p.x - b.x, p.z - b.z) + (L - top)*3;
    for (const o of mates) { const d = Math.hypot(p.x - o.x, p.z - o.z); if (d < 1.8) sc += (1.8 - d)*4; }
    if (sc < bs) { bs = sc; best = { a, b: top, c }; } }
  return best;
}
// uderzenie w rytm animacji: kilof trafia, gdy faza zamachu mija CREW.HIT (młot pneumatyczny — co `per` s)
function swingHit(b, dt, per) {
  if (b.kind === 'jack' || b.kind === 'sprayer') { if ((b.swingT += dt) < per) return false; b.swingT = 0; return true; }
  const k = ((G.clock + b.t0)*CREW.SWING) % 1, k0 = b.swK; b.swK = k;
  return k0 !== undefined && (k0 < CREW.HIT ? k >= CREW.HIT || k < k0 : k < k0 && k >= CREW.HIT);
}
// praca na czubku: podejdź do swojej kostki (po wierzchu, bez wchodzenia w ząb), kop; gdy nie ma czego — zejdź na przednią krawędź i zeskocz
function topWork(b, dt, per, base) {
  const t = b.top.t, fy = footY(t, b.x, b.z);
  if (fy === null) { const e = topEntry(t, b.x); if (e && Math.hypot(e.x - b.x, e.z - b.z) < 2.5) { b.x = e.x; b.z = e.z; b.y = e.y; return; }   /* obok jest kostka — przestępuje */
    releaseJob(b); setSt(b, 'dizzy'); b.dizzyT = .6; b.fall = true; b.vy = 0; return; }
  b.y = fy > b.y ? fy : b.y + (fy - b.y)*Math.min(1, dt*8);   // wchodzi od razu na wyższą kostkę, schodzi płynnie
  for (const o of bacts) if (o !== b && o.top && o.top.t === t) { const dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz); if (d < 1.4 && d > 1e-3) { b.x += dx/d*(1.4 - d)*dt*3; b.z += dz/d*(1.4 - d)*dt*3; } }
  b.x = clamp(b.x, t.cx - TWW/2 + .45, t.cx + TWW/2 - .45); b.z = clamp(b.z, -TDW/2 + .45, TDW/2 - .45);
  if (!b.leave) { const g = b.tg; if (!g || !t.mat[tIdx(g.a, g.b, g.c)] || columnTop(t, g.a, g.c) !== g.b) b.tg = topTarget(b); if (!b.tg) b.leave = true; }
  const goal = b.leave ? { x: b.x, z: TDW/2 - .45 } : cellPos(t, b.tg.a, b.tg.b, b.tg.c), dx = goal.x - b.x, dz = goal.z - b.z, d = Math.hypot(dx, dz), reach = b.leave ? .05 : .9;
  if (d > .05) b.ang = Math.atan2(dx, dz);
  b.walkT = b.walking ? (b.walkT || 0) + dt : 0;
  if (d > reach + .03 && !(b.walkT > 2.5 && d < 1.6)) { const s = Math.min(d - reach, b.spd*.6*dt); b.x += dx/d*s; b.z += dz/d*s; b.walking = true; return; }   /* utknął (kolega, krawędź) — sięga dalej */
  b.walking = false;
  if (b.leave) { const bonked = b.leave === 'bonk' || b.leave === 'home'; releaseJob(b); b.bonked = bonked; setSt(b, 'dizzy'); b.dizzyT = .3; b.fall = true; b.vy = 4; b.vz = 2.4; b.ang = 0; return; }
  if (!swingHit(b, dt, per)) return; hitCell(b, t, b.tg.a, b.tg.b, b.tg.c, base);
}
// CEL KOPANIA — „wszerz przy sobie”: najbliższa WIDOCZNA kostka w zasięgu rąk. Ubytek rośnie jak miska; gdy najbliższa kostka jest już
// za głęboko (dalej niż REACH), łobuz idzie w inne miejsce. Młot pneumatyczny — „w głąb”: woli kostki na wprost, sięga dalej.
const REACH = 3.8;
function digTarget(t, x, y, z, top, deep) {
  if (!t.idx) return null; let best = null, bs = 1e9; const hx = x, hy = top ? y - .2 : y + 1.1, hz = top ? z : z - .5;
  for (let n = 0; n < t.mesh.count; n++) { const k = t.idx[n], m = t.mat[k]; if (!m || m === MAT.SOFT || m === MAT.FILL && rnd() < .5) continue;
    const [a, b, c] = kIdx(k), p = cellPos(t, a, b, c), dx = p.x - hx, dy = p.y - hy, dz = p.z - hz;
    if (top) { if (Math.abs(dx) > 1.8 || Math.abs(dz) > 1.8 || dy > .3 || dy < -.85) continue; }      // na czubku: tylko wierzchnia warstwa (ubywa równo, nie wpadają w szyb)
    else { if (Math.abs(dx) > 1.6 || dy < -1.05 || dy > 1.25 || p.z > z) continue; }
    const d = deep ? Math.abs(dx)*2.5 + Math.abs(dy)*2.5 + Math.abs(dz)*.4 : Math.hypot(dx, dy, dz);
    if (d < bs) { bs = d; best = { a, b, c, d: Math.hypot(dx, dy, dz) }; } }
  return best && best.d <= (deep ? REACH*1.8 : REACH) ? best : null;
}
const levelY = k => k < 0 ? null : TY + 2*k + 2.07;
function workTarget(b) {
  if (b.top) return digTarget(b.top.t, b.x, b.y, b.z, true, b.kind === 'jack');
  const sp = b.tower ? b.tower.sp : b.spot; if (!sp) return null;
  return digTarget(sp.t, sp.x, b.lvl >= 0 ? levelY(b.lvl) : gumY(sp.x, sp.z), sp.z, false, b.kind === 'jack');
}

/* =====================================================================
   BAKTERIE
   ===================================================================== */
const SPD = { digger: 2.4, builder: 2.2, barrow: 2.1, jack: 1.9, climber: 2.3, painter: 2.3, sprayer: 2.1, bomber: 2.5, brute: 1.6 };
// pierwsze pojawienie się rodzaju w poziomie — lektor mówi, co on robi i jak się go pozbyć
const KIND_SAY = { painter: 'Maziaj! Smaruje zęby żółtym nalotem. Wyszoruj nalot szczoteczką, bo zrobi się z niego brązowa próchnica!', sprayer: 'Kwasik! Pryska kwasem i ząb robi się brązowy. Pstryknij go szybko!',
  bomber: 'Saper! Podkłada dynamit pod ząb.', brute: 'Osiłek z wielkim młotem! Jego trzeba pstryknąć dwa razy.' };   // ×MODE().spd
function spawnBact(kind, o = {}) {
  if (kind === 'truck') return spawnTruck();
  const e = o.from ? o.from : o.x === undefined ? pick(ENTRY) : o, m = CREW.bact(kind), b = { kind, m, x: e.x, y: 0, z: e.z, ang: 0, st: 'walk', path: [], spd: SPD[kind]*MODE().spd, swingT: rnd(), wet: 0,
    sugar: !!o.sugar, spot: null, tower: null, lvl: -1, carry: [], t0: rnd()*10, stT: 0 };
  b.y = gumY(b.x, b.z); scene.add(m.g); bacts.push(b);
  if (KIND_SAY[kind] && !G.said[kind]) { G.said[kind] = true; say(KIND_SAY[kind]); }
  if (o.sugar) b.spd *= 1.3;
  if (o.x === undefined && !o.from && rnd() < .5) after(2, () => { if (bacts.includes(b)) { DS.hey(); } });
  if (o.from) {      // wykluwa się ze słodyczy: wyskakuje z niej łukiem i rośnie; słodycz podskakuje, sypie się cukier
    const c = o.from, l = pushOut(c.x + rr(-2.5, 2.5), rr(4.9, 5.6), BACT_R); c.pulse = 1; b.y = c.y + 1.6*c.g.scale.y; b.grow = .2;
    b.hatch = { x0: b.x, y0: b.y, z0: b.z - .6, x1: l.x, z1: l.z, t: 0 }; setSt(b, 'hatch'); DS.glop();
    for (let i = 0; i < 12; i++) emit(c.x + rr(-.8, .8), b.y + rr(-.5, .5), c.z - .8, rr(-2.5, 2.5), rr(2, 5), rr(0, 2.5), .7, 1, rr(.5, .9), .85, 8);
    cloud(c.x, b.y, c.z - .9, 0, 1, -.4, .6, .8, 2.4, 0xffd0e6, .6);
    if (!G.hatchSaid) { G.hatchSaid = true; say('Patrz! Z cukru wyskakują nowe bakterie. Wyszoruj słodycz szczoteczką!'); }
    return b; }
  pickJob(b);
  return b;
}
function removeBact(b) { dropRope(b); releaseJob(b); dropLoad(b); scene.remove(b.m.g); const i = bacts.indexOf(b); if (i >= 0) bacts.splice(i, 1); }
function releaseJob(b) { if (b.spot && b.spot.who === b) b.spot.who = null; b.spot = null; if (b.tower) { const tw = b.tower; tw.slots = tw.slots.map(s => s === b ? null : s); if (tw.builder === b) tw.builder = null; } b.tower = null; b.lvl = -1; b.top = null; b.tg = null; b.leave = false; b.walking = false; }
function setSt(b, st) { b.st = st; b.stT = 0; }
function walkTo(b, pts, then) { b.path = pts; b.onArrive = then; setSt(b, b.carry.length ? 'carry' : 'walk'); }
const carrySpd = b => b.st === 'carry' ? .6 : 1;   // z kawałkiem idą wolniej (czas, żeby go odebrać)
function routeGround(b, x, z) { const pts = []; if (b.y > gumY(b.x, b.z) + 1) pts.push({ x: b.x, z: b.z });   /* z góry (rusztowanie) najpierw pionowo w dół */ if (b.z < 4.2 || b.y > 1.5) pts.push({ x: b.x, z: LANE_Z }); pts.push({ x, z: LANE_Z }); pts.push({ x, z }); return pts; }
function stepPath(b, dt) {
  const p = b.path[0]; if (!p) return true;
  const ty = p.y ?? gumY(p.x, p.z), dx = p.x - b.x, dy = ty - b.y, dz = p.z - b.z, d = Math.hypot(dx, dy, dz), s = b.spd*dt*(G.ending ? 1.5 : carrySpd(b));
  if (Math.hypot(dx, dz) > .05) b.ang = Math.atan2(dx, dz);
  if (d <= s) { b.x = p.x; b.y = ty; b.z = p.z; b.path.shift(); return !b.path.length; }
  b.x += dx/d*s; b.y += dy/d*s; b.z += dz/d*s; if (p.y === undefined && Math.abs(dy) < 1.2) b.y = gumY(b.x, b.z);
  return false;
}
function pickJob(b) {
  releaseJob(b); if (G.ending) return goHome(b);
  if (b.kind === 'barrow') return jobBarrow(b);
  if (b.kind === 'bomber') return jobBomb(b);
  if (b.kind === 'builder' && jobBuild(b)) return;
  if (b.kind === 'climber' && !b.top && jobClimb(b)) return;
  if (LV().carry && b.carry.length) return goPile(b);
  const ts = towers.filter(tw => !tw.dead && tw.levels > 0);
  if (ts.length && b.kind !== 'painter' && b.kind !== 'sprayer' && (b.kind === 'jack' || b.kind === 'builder' || rnd() < .5)) { if (jobTower(b, pick(ts))) return; }
  if (jobGround(b)) return;
  setSt(b, 'idle'); b.idleT = rr(1, 2.5);
}
// SAPER: podkłada pod ścianę zęba dynamit z lontem (najwyżej 2), potem wraca do bazy
function jobBomb(b) {
  if ((b.plants || 0) >= 2) return goHome(b);
  const cand = []; for (const t of teeth) for (const sp of t.spots) if (!sp.who && !sp.tower && !dyns.some(d => Math.abs(d.x - sp.x) < 1.5) && digTarget(t, sp.x, gumY(sp.x, sp.z), sp.z, false, false)) cand.push(sp);
  if (!cand.length) { setSt(b, 'idle'); b.idleT = 2; return; }
  const sp = pick(cand); b.spot = sp; sp.who = b; walkTo(b, routeGround(b, sp.x, sp.z), () => { setSt(b, 'plant'); b.ang = PI; });
}
const dyns = [], BOMB = { kind: 'bomb' };
function plantDyn(b) {
  const sp = b.spot, t = sp.t, tg = digTarget(t, sp.x, gumY(sp.x, sp.z), sp.z, false, false), q = tg ? cellPos(t, tg.a, Math.min(tg.b, 2), tg.c) : { x: sp.x, y: TY + .6, z: TDW/2 - .25 };
  const g = CREW.dynamite(), d = { g, t, x: q.x, y: Math.max(gumY(q.x, q.z + .6), q.y - .6), z: q.z + .55, fuse: 8, tick: 0 }; g.position.set(d.x, d.y, d.z); g.rotation.x = -.35; scene.add(g); dyns.push(d); DS.build();
  if (!G.said.dyn) { G.said.dyn = true; say('Dynamit! Stuknij go palcem, zanim wybuchnie!'); G.tut = 'dyn'; G.tutT = 0; }
}
function updateDyns(dt) {
  for (const d of dyns.slice()) { d.fuse -= dt*MODE().tempo; d.tick -= dt; const k = 1 - d.fuse/8, s = 1 + Math.sin(G.clock*(8 + k*30))*(.05 + k*.12); d.g.scale.set(s, s, s);
    if (rnd() < dt*30) emit(d.x - .08, d.y + 1.4, d.z + .1, rr(-1, 1), rr(.5, 2.5), rr(-1, 1), .3, 2.6, 1.8, .5, 3);
    if (d.tick <= 0) { d.tick = .25 + d.fuse*.1; DS.tink(); }
    if (G.ending) { scene.remove(d.g); dyns.splice(dyns.indexOf(d), 1); continue; }
    if (d.fuse <= 0) boom(d); }
}
function boom(d) {      // wybuch: wyrywa do 16 kostek ze ściany (kawałki lecą przed ząb — można je odesłać stuknięciem), łobuzy obok są oszołomione
  scene.remove(d.g); dyns.splice(dyns.indexOf(d), 1); const p = { x: d.x, y: d.y + .7, z: d.z - .5 }, cs = [];
  cellsNear(d.t, p, 1.8, (k, a, bb, c, q, dist) => { if (d.t.mat[k]) cs.push([a, bb, c, dist]); }); cs.sort((u, v) => u[3] - v[3]);
  for (const c of cs.slice(0, 16)) removeCell(d.t, c[0], c[1], c[2], BOMB);
  for (const b of bacts) if (Math.hypot(b.x - d.x, b.z - d.z) < 3.2 && b.y < 4) bonk(b);
  d.t.hurtT = 1.2; G.shake = 1; DS.collapse(); DS.candy();
  for (let i = 0; i < 40; i++) emit(d.x + rr(-.5, .5), d.y + rr(.2, 1.5), d.z + rr(-.3, .5), rr(-7, 7), rr(2, 9), rr(-2, 8), .8, 2.6, rr(1, 2), .4, 10);
  for (let i = 0; i < 8; i++) cloud(d.x + rr(-1, 1), d.y + rr(.5, 2.5), d.z + rr(0, 1), rr(-2, 2), rr(1, 3.5), rr(0, 2), rr(.7, 1.4), 1.2, 4.6, i % 2 ? 0x3a3a40 : 0xffa040, .8, i % 2 === 0);
}
function defuse(d) {      // dynamit pstryknięty do śliny — gaśnie
  dyns.splice(dyns.indexOf(d), 1); G.defused = (G.defused || 0) + 1; DS.flick(); after(.75, () => DS.splash());
  debris.push({ o: d.g, vx: rr(-2, 2), vy: 10, vz: 9, rx: rr(-8, 8), rz: rr(-8, 8), t: 0 });
  if (G.defused === 1) say('Brawo! Dynamit zgasł w ślinie.', false);
}
function nearDyn(sx, sy, r) { return dyns.find(d => { const s = toScreen(d.x, d.y + .6, d.z); return Math.hypot(s.X - sx, s.Y - sy) < r*1.2; }); }
// MAZIAJ i KWASIK: nie kują — psują kolor. Maziaj smaruje żółtym nalotem (hp do .58: szczoteczka czyści; nieczyszczony brązowieje — updateTeeth), kwasik pryska na brązowo (hp do .2: wiertarka + plomba)
function stainWork(b, dt) {
  const sp = b.spot; if (!sp) return pickJob(b); const t = sp.t, spr = b.kind === 'sprayer'; if (!swingHit(b, dt, .16)) return;
  const tg = digTarget(t, sp.x, gumY(sp.x, sp.z), sp.z, false, false); if (!tg) return pickJob(b);
  const q = cellPos(t, tg.a, tg.b, tg.c), p = { x: q.x + rr(-.9, .9), y: q.y + rr(-.6, 1), z: q.z }, lo = spr ? .2 : .58; let any = false;
  cellsNear(t, p, spr ? 1 : 1.4, k => { const m = t.mat[k]; if ((m === MAT.ENAMEL || m === MAT.DENTIN) && t.hp[k] > lo) { t.hp[k] = Math.max(lo, t.hp[k] - (spr ? .06 : .2)); any = true; } });
  if (any) { t.dirty = true; t.attackT = .5; b.dry = 0; } else if ((b.dry = (b.dry || 0) + 1) > (spr ? 14 : 4)) { b.dry = 0; return pickJob(b); }
  if (spr) { for (let i = 0; i < 3; i++) { const k = rnd(); emit(lerp(b.x, p.x, k), lerp(b.y + 1.2, p.y, k), lerp(b.z - .9, p.z + .4, k), rr(-.4, .4), rr(.2, 1), rr(-.4, .4), .25, 1.2, 2.2, .5, 4); } if (rnd() < .2) cloud(p.x, p.y, p.z + .5, 0, .8, .4, .7, .4, 1.5, 0xa8ff5a, .4); }
  else { for (let i = 0; i < 5; i++) emit(p.x + rr(-.5, .5), p.y + rr(-.4, .4), p.z + .5, rr(-1.5, 1.5), rr(.5, 2.5), rr(0, 1.5), .5, 1, .8, .25, 8); DS.glop(); }
}
const crowd = t => bacts.filter(o => (o.spot && o.spot.t === t) || (o.tower && o.tower.sp.t === t) || (o.top && o.top.t === t)).length;
function jobGround(b) {
  let best = null, bs = 1e9;
  for (const t of teeth) for (const sp of t.spots) { if (sp.who || sp.tower) continue; const tg = digTarget(t, sp.x, gumY(sp.x, sp.z), sp.z, false, b.kind === 'jack'); if (!tg) continue;
    const s = Math.abs(sp.x - b.x)*.3 + crowd(t)*4 + tg.d*2 + rnd()*10; if (s < bs) { bs = s; best = sp; } }
  if (!best) return false;
  b.spot = best; best.who = b; b.lvl = -1;
  walkTo(b, routeGround(b, best.x, best.z), () => { setSt(b, 'work'); b.ang = PI; });
  return true;
}
function jobTower(b, tw) {
  if (tw.levels >= 4 && rnd() < .75 && jobTop(b, tw)) return true;
  const free = []; for (let k = 0; k < tw.levels; k++) if (!tw.slots[k] && digTarget(tw.sp.t, tw.sp.x, levelY(k), tw.sp.z, false, false)) free.push(k);
  if (!free.length) return tw.levels >= 4 ? jobTop(b, tw) : false;
  const k = pick(free); tw.slots[k] = b; b.tower = tw; b.lvl = k;
  const { x, z } = tw.sp; walkTo(b, [...routeGround(b, x, z), { x, z, y: levelY(k) }], () => { setSt(b, 'work'); b.ang = PI; });
  return true;
}
// czubek zęba: kolumna wysoko (górna połowa korony), bliżej przodu (widać z kamery)
function topColumn(t, nearX) {
  if (bacts.filter(o => o.top && o.top.t === t).length >= 4) return null; const cols = []; for (let a = 1; a < TW - 1; a++) for (let c = 4; c < TD - 1; c++) { const top = columnTop(t, a, c); if (top < TOP_MIN + 2) continue;
    const p = cellPos(t, a, top, c); if (bacts.some(o => o.top && o.top.t === t && Math.hypot(o.x - p.x, o.z - p.z) < 1.8)) continue; cols.push({ a, c, top, s: top + rnd()*4 - Math.abs(p.x - nearX)*.3 }); }
  cols.sort((u, v) => v.s - u.s); return cols[0] || null;
}
// wejście z rusztowania na czubek: przednia kolumna z kostkami najbliżej rusztowania (rogi korony są zaokrąglone — tam nie ma na czym stanąć)
function topEntry(t, x) { let best = null, bd = 1e9;
  for (let a = 1; a < TW - 1; a++) for (let c = TD - 2; c >= 2; c--) { if (columnTop(t, a, c) < TOP_MIN) continue; const p = cellPos(t, a, 0, c), d = Math.abs(p.x - x) + (TD - 1 - c)*.6;
    if (d < bd) { const px = clamp(p.x, t.cx - TWW/2 + .45, t.cx + TWW/2 - .45), pz = Math.min(p.z, TDW/2 - .45), fy = footY(t, px, pz); if (fy !== null) { bd = d; best = { x: px, z: pz, y: fy }; } } break; }
  return best; }
function jobTop(b, tw) {
  const t = tw.sp.t, col = topColumn(t, tw.sp.x); if (!col) return false;
  b.tower = tw; b.top = { t };
  const up = Math.hypot(b.x - tw.sp.x, b.z - tw.sp.z) < 1 && b.y > TY + 5;   /* już na rusztowaniu (budowniczy) */
  const e = topEntry(t, tw.sp.x); if (!e) { releaseJob(b); return false; }
  walkTo(b, [...(up ? [] : routeGround(b, tw.sp.x, tw.sp.z)), { x: tw.sp.x, z: tw.sp.z, y: TOP_Y + .07 }, { x: e.x, z: e.z, y: Math.max(e.y, TOP_Y + .07) }, e], () => { setSt(b, 'work'); b.ang = PI; });
  return true;
}
// alpinista: rzut hakiem na czubek zęba, wspinaczka po linie (bez rusztowania); stuknięcie liny ją przecina
const towerNear = (t, x) => towers.some(tw => !tw.dead && tw.sp.t === t && Math.abs(tw.sp.x - x) < 2.6);
const climbing = (t, x) => bacts.some(o => o.climb && o.climb.sp.t === t && Math.abs(o.climb.sp.x - x) < 2.6);
// przednia ściana zęba na wysokości y w kolumnach a-1..a+1, na całej wysokości ciała: z najbardziej wysuniętej kostki (do niej przylega alpinista)
function wallZ(t, a, y) { const b0 = Math.floor((y - TY)/CS); let best = -9;
  for (let bb = Math.max(0, b0); bb <= Math.min(TH - 1, b0 + 5); bb++) for (let aa = a - 1; aa <= a + 1; aa++) for (let c = TD - 1; c >= 0; c--) if (cellAt(t, aa, bb, c) > 0) { best = Math.max(best, (c - (TD - 1)/2)*CS + CS/2); break; }
  return best; }
// alpinista: rzut hakiem na PRZEDNIĄ krawędź czubka nad sobą, wspinaczka po ścianie zęba (z dala od rusztowań); stuknięcie liny ją przecina
function jobClimb(b) {
  const cand = []; for (const t of teeth) { if (bacts.filter(o => o.top && o.top.t === t).length >= 4) continue;
    for (const sp of t.spots) { if (sp.who || sp.tower || towerNear(t, sp.x) || climbing(t, sp.x)) continue;
      const a = clamp(cellOf(t, sp.x, TY, 0).a, 1, TW - 2); let c = TD - 1; while (c >= 0 && columnTop(t, a, c) < TOP_MIN) c--; if (c < 0) continue;
      cand.push({ sp, a, c, top: columnTop(t, a, c) }); } }
  if (!cand.length) return false;
  const k = pick(cand); b.spot = k.sp; k.sp.who = b; b.climb = k; const x = cellPos(k.sp.t, k.a, 0, 0).x;
  walkTo(b, routeGround(b, x, k.sp.z), () => { setSt(b, 'throw'); if (G.ropeTut === 1) { G.ropeTut = 2; tut('rope'); } b.ang = PI; DS.flick(); });
  return true;
}
const ROPE_M = new T.MeshPhongMaterial({ color: 0xffa62a, shininess: 20 }), ROPE_G = new T.CylinderGeometry(.13, .13, 1, 6); ROPE_G.translate(0, .5, 0);
function ropeTop(b) { const k = b.climb, p = cellPos(k.sp.t, k.a, k.top, k.c); return V3(p.x, p.y + CS*.55, p.z + CS*.5); }   // hak na przedniej krawędzi czubka
function setRope(b, from, to) {
  if (!b.rope) { b.rope = new T.Group(); const r = new T.Mesh(ROPE_G, ROPE_M); r.castShadow = true; b.rope.add(r); b.rope.userData.line = r; const h = CREW.hook(); h.scale.setScalar(.8); b.rope.add(h); b.rope.userData.hook = h; scene.add(b.rope); }
  const r = b.rope.userData.line, d = to.clone().sub(from); r.position.copy(from); r.scale.set(1, d.length(), 1); r.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize());
  b.rope.userData.hook.position.copy(to); b.rope.userData.from = from.clone(); b.rope.userData.to = to.clone();
}
function dropRope(b) { if (b.rope) { scene.remove(b.rope); b.rope = null; } }
function cutRope(b) {
  if (!b.rope) return false; const mid = b.rope.userData.from.clone().lerp(b.rope.userData.to, .5); dropRope(b); DS.collapse(); G.ropes = (G.ropes || 0) + 1;
  
  if (b.st === 'climb' || b.st === 'throw') { releaseJob(b); b.climb = null; setSt(b, 'dizzy'); b.dizzyT = 2; b.fall = true; b.vy = 0; }
  return true;
}
function nearRope(sx, sy, r) { for (const b of bacts) { if (!b.rope) continue; const a = toScreen(b.rope.userData.from.x, b.rope.userData.from.y, b.rope.userData.from.z), c = toScreen(b.rope.userData.to.x, b.rope.userData.to.y, b.rope.userData.to.z);
  const t = clamp(((sx - a.X)*(c.X - a.X) + (sy - a.Y)*(c.Y - a.Y))/(((c.X - a.X)**2 + (c.Y - a.Y)**2) || 1), 0, 1); if (Math.hypot(a.X + (c.X - a.X)*t - sx, a.Y + (c.Y - a.Y)*t - sy) < r) return b; } return null; }
function jobBuild(b) {
  let tw = towers.find(tw => !tw.dead && tw.levels < 4 && !tw.builder);
  if (!tw) { if (towers.filter(tw => !tw.dead).length >= LV().towers) return false;
    const cand = []; for (const t of teeth) for (const sp of t.spots) if (!sp.who && !sp.tower && !t.spots.some(o => o.tower && Math.abs(o.x - sp.x) < 2) && !climbing(t, sp.x) && digTarget(t, sp.x, levelY(0), sp.z, false, false)) cand.push(sp);
    if (!cand.length) return false; const sp = pick(cand); tw = makeTower(sp); }
  tw.builder = b; b.tower = tw;
  walkTo(b, routeGround(b, tw.sp.x, tw.sp.z), () => { setSt(b, 'build'); b.ang = PI; });
  return true;
}
function jobBarrow(b) {
  let best = null, bd = 1e9; for (const ch of chunks) { if (ch.st !== 'ground' || ch.claim) continue; const d = Math.hypot(ch.x - b.x, ch.z - b.z); if (d < bd) { bd = d; best = ch; } }
  if (!best || b.carry.length >= 3) { if (b.carry.length) return goPile(b);
    if (Math.abs(b.x) < EDGE_X - .5) return walkTo(b, routeGround(b, exitX(b), LANE_Z), () => { setSt(b, 'idle'); b.idleT = 1; });   /* nie ma co wozić — czeka za ekranem */
    setSt(b, 'idle'); b.idleT = 1; return; }
  best.claim = b; b.target = best;
  walkTo(b, routeGround(b, best.x, Math.max(best.z, 4.3) + .9), () => { const ch = b.target; b.target = null;
    if (ch && ch.st === 'ground' && chunks.includes(ch)) { take(b, ch); DS.pick(); }
    jobBarrow(b); });
}
function goPile(b) { walkTo(b, routeGround(b, exitX(b), LANE_Z), () => { unload(b); pickJob(b); }); }     // urobek wynoszą za ekran
function goHome(b) { if (b.top && b.st === 'work') { b.leave = 'home'; return; }   /* z czubka: najpierw zejść na krawędź i zeskoczyć */
  releaseJob(b); walkTo(b, routeGround(b, exitX(b), LANE_Z), () => removeBact(b)); }
function take(b, ch) { ch.st = 'carried'; ch.claim = b; b.carry.push(ch); if (b.kind === 'barrow') { b.m.load.add(ch.mesh); ch.mesh.position.set((b.carry.length - 2)*.3, (b.carry.length - 1)*.15, 0); ch.mesh.scale.setScalar(1.1); }
  else { b.m.g.add(ch.mesh); ch.mesh.position.set(0, 1.85, 0); ch.mesh.scale.setScalar(1.3); } ch.mesh.rotation.set(0, 0, 0); }
function unload(b) { for (const ch of b.carry) { killChunk(ch); G.stolen++; } if (b.carry.length) { DS.drop(); $('stolen').classList.remove('bump'); void $('stolen').offsetWidth; $('stolen').classList.add('bump'); hudStolen(); } b.carry = []; }
function dropLoad(b) { for (const ch of b.carry) { const p = new T.Vector3(); ch.mesh.getWorldPosition(p); scene.add(ch.mesh); ch.mesh.scale.setScalar(1); Object.assign(ch, { st: 'fall', x: p.x, y: p.y, z: p.z, vx: rr(-2, 2), vy: rr(2, 4), vz: rr(-.5, 1.5), claim: null }); } b.carry = []; }

/* ---------- reakcje na gracza ---------- */
function flick(b, fromX, fromZ, power = 1) {
  if (['fly', 'swim', 'gone'].includes(b.st)) return false;
  if (b.kind === 'brute' && !b.noHat) {      // osiłek: pierwszy pstryk zrzuca mu kask i oszałamia, dopiero drugi wyrzuca do śliny
    b.noHat = true; for (const o of b.m.hatParts) o.visible = false; const h = CREW.helmet(); h.position.set(b.x, b.y + 2.6, b.z); scene.add(h); debris.push({ o: h, vx: rr(-3, 3), vy: 8, vz: rr(2, 5), rx: rr(-6, 6), rz: rr(-6, 6), t: 0, bounce: 2 });
    const high = b.y > .9; releaseJob(b); dropLoad(b); setSt(b, 'dizzy'); b.dizzyT = 1.3; b.squash = .45; b.fall = high; DS.bonk(); return true; }
  releaseJob(b); dropLoad(b); dropRope(b); b.climb = null;
  const L = landSpot(b);
  b.fly = { x0: b.x, y0: b.y, z0: b.z, x1: L.x, z1: L.z, t: 0, dur: .75 + .1*power, h: 4 + b.y*.3 };
  setSt(b, 'fly'); CREW.mood(b.m, 'scared'); DS.flick(); G.flicks++;
  return true;
}
// miejsce lądowania w ślinie: punkt jeziorka, który na ekranie jest w dolnym pasie (nie pod ekranem, nie pod narzędziami), blisko łobuza
function landSpot(b) {
  let best = null, bs = 1e9; const w = innerWidth, h = innerHeight, side = (Math.min(h*.155, 80) + 30);
  for (let i = 0; i < 40; i++) { const x = clamp(b.x + rr(-9, 9), LAKE.x0 + 1, LAKE.x1 - 1), z = rr(LAKE.z0 + .8, LAKE.z0 + 7), s = toScreen(x, LAKE.y, z);
    const off = Math.max(0, side - s.X) + Math.max(0, s.X - (w - side)) + Math.max(0, h*.89 - s.Y)*2 + Math.max(0, s.Y - h*.97)*3;
    const sc = off*10 + Math.abs(x - b.x)*.6 + rnd()*2 + (candies.some(c => Math.hypot(c.x - x, c.z - z) < 3) ? 50 : 0); if (sc < bs) { bs = sc; best = { x, z }; } }
  return best;
}
function bonk(b) {
  if (['fly', 'swim', 'gone', 'dizzy'].includes(b.st)) return false;
  releaseJob(b); dropLoad(b); dropRope(b); b.climb = null; setSt(b, 'dizzy'); b.dizzyT = 2.2; b.bonked = true; b.squash = 1; DS.bonk();
  b.fall = true; if (b.y <= .9) { b.vy = 4.5; b.vx = rr(-1, 1); b.vz = rr(0, .8); }   // podskok po uderzeniu młotkiem
  return true;
}
function scare(b) { if (['fly', 'swim', 'gone', 'dizzy', 'flee'].includes(b.st) || b.y > 1.2) return; releaseJob(b); dropLoad(b); CREW.mood(b.m, 'scared'); b.spd *= 1.6;
  walkTo(b, routeGround(b, exitX(b), LANE_Z), () => { const k = b.kind, s = b.sugar; removeBact(b); after(9, () => { if (!G.ending && G.run) spawnBact(k, { sugar: s }); }); }); setSt(b, 'flee'); }

function hitCell(b, t, a, bb, c, base) {
  const k = tIdx(a, bb, c), m = t.mat[k]; if (!m) return;
  const f = m === MAT.ENAMEL ? .8 : m === MAT.DENTIN ? 1.1 : m === MAT.PULP ? 1.3 : m === MAT.SOFT ? 3 : .42;
  t.crk[k] += base*f*(b.sugar ? 1.4 : 1)*(rr(.8, 1.2)); t.dirty = true; t.attackT = .6; t.shk[k] = 1; t.shaking = true;
  const p = cellPos(t, a, bb, c), q = V3(b.x - p.x, 0, b.z - p.z).normalize(), col = cellColor(t, k);
  for (let i = 0; i < 6; i++) emit(p.x + q.x*.5 + rr(-.3, .3), p.y + rr(-.2, .3), p.z + q.z*.5 + rr(-.3, .3), q.x*2 + rr(-1.5, 1.5), rr(1.5, 4), q.z*2 + rr(-1.5, 1.5), .7, col.r, col.g, col.b, 12);
  if (G.clock - (G.tinkT || 0) > .09) { G.tinkT = G.clock; DS.tink(); }
  if (t.crk[k] >= 1) return removeCell(t, a, bb, c, b);
}
function removeCell(t, a, bb, c, by) {
  const k = tIdx(a, bb, c); t.hp[k] = 1; const col = cellColor(t, k).getHex(); t.mat[k] = 0; t.hp[k] = 0; t.shk[k] = 0; t.crk[k] = 0; t.dirty = true; t.hurtT = .7; t.pulpChecked = false; if (by) G.lost++;
  const p = cellPos(t, a, bb, c);
  if (chunks.length > 160) { const old = chunks.find(c => c.st === 'ground' && !c.claim); if (old) { for (let i = 0; i < 5; i++) emit(old.x, old.y, old.z, rr(-1, 1), rr(1, 2), rr(-1, 1), .5, 1, .95, .85, 9); killChunk(old); } }   // najstarszy leżący kruszy się
  const ch = { mesh: CREW.chunk(col), color: col, t, k, x: p.x, y: p.y, z: p.z, st: 'toss', claim: null };
  scene.add(ch.mesh); chunks.push(ch); tossChunk(ch, p);
  if (by && LV().carry && by.kind === 'digger' && by.lvl < 0 && !by.top && (by.dug = (by.dug || 0) + 1) % 4 === 0) {   /* co 4. kostkę zabiera do wyniesienia, reszta leży */ take(by, ch); releaseJob(by); goPile(by); }
  return true;
}
// wyrzut kostki łukiem PRZED ząb (nigdy do środka): z czubka wyżej i dalej, ze ściany niżej
function tossChunk(ch, p) {
  const top = p.y > TOP_Y - 1.2, l = pushOut(p.x + rr(-1.6, 1.6), rr(TDW/2 + .9, ROAD_Z - 1.9), .35);      // przed ząb, ale nie na drogę pojazdów
  Object.assign(ch, { st: 'toss', x0: p.x, y0: p.y, z0: p.z, x1: l.x, z1: l.z, y1: gumY(l.x, l.z) + .24, tt: 0, td: top ? .8 : .55, th: top ? 2.2 : 1.1 });
}
function killChunk(ch) { if (ch.mesh.parent) ch.mesh.parent.remove(ch.mesh); const i = chunks.indexOf(ch); if (i >= 0) chunks.splice(i, 1); }
// kawałek wraca na swoje miejsce (albo na najbliższe puste miejsce w tym samym zębie)
function sendBack(ch) {
  if (!['ground', 'fall', 'toss'].includes(ch.st)) return false;
  const t = ch.t; let k = t.mat[ch.k] ? -1 : ch.k;
  if (k < 0) { let bd = 1e9; const [a0, b0, c0] = kIdx(ch.k);
    for (let kk = 0; kk < TN; kk++) if (t.orig[kk] && !t.mat[kk] && !chunks.some(o => o.st === 'back' && o.dest === kk && o.t === t)) { const a = kk % TW, bb = Math.floor(kk/(TW*TD)), c = Math.floor(kk/TW) % TD; const d = Math.abs(a - a0) + Math.abs(bb - b0)*1.2 + Math.abs(c - c0); if (d < bd) { bd = d; k = kk; } } }
  if (k < 0) { for (let i = 0; i < 12; i++) emit(ch.x, ch.y, ch.z, rr(-2, 2), rr(1, 4), rr(-2, 2), .6, 1, 1, .8, 4); killChunk(ch); return true; }
  const a = k % TW, bb = Math.floor(k/(TW*TD)), c = Math.floor(k/TW) % TD, p = cellPos(t, a, bb, c);
  Object.assign(ch, { st: 'back', dest: k, bt: 0, x0: ch.x, y0: ch.y, z0: ch.z, x1: p.x, y1: p.y, z1: p.z }); if (ch.claim) { const c2 = ch.claim; c2.target = null; } ch.claim = null;
  DS.chunkBack(); G.back++; 
  return true;
}

/* =====================================================================
   RUSZTOWANIA (4 piętra po 2 kostki), WYWROTKA, ŻELEK
   ===================================================================== */
function makeTower(sp) {
  const tw = { sp, levels: 0, prog: 0, hp: 2, g: new T.Group(), parts: [], slots: [null, null, null, null], builder: null, dead: false, wob: 0 };
  tw.g.position.set(sp.x, TY, sp.z); tw.g.rotation.y = 0; scene.add(tw.g); sp.tower = tw; towers.push(tw);
  const dy = TY - gumY(sp.x, sp.z); if (dy > .05) { const foot = CREW.level(-1); foot.scale.y = dy/2; tw.g.add(foot); tw.parts.push(foot); }   // nogi rusztowania do dziąsła
  return tw;
}
function addLevel(tw) {
  const k = tw.levels++, part = CREW.level(k); tw.g.add(part); tw.parts.push(part); part.scale.set(1, .01, 1); part.userData.grow = 0; DS.build();
  for (let i = 0; i < 10; i++) emit(tw.sp.x + rr(-1, 1), TY + 2*k + 2, tw.sp.z + rr(-1, 1), rr(-2, 2), rr(1, 3), rr(-2, 2), .5, 1, .85, .4, 6);
  if (tw.levels === 4) { const f = CREW.flag(); f.position.y = 8.1; tw.g.add(f); tw.parts.push(f); }
  if (k === 0 && LV().script.some(e => e.wait === 'tower') && !G.firstTower) { G.firstTower = true; tut('tower'); }
}
function hurtTower(tw, dmg, by) {
  if (tw.dead) return; tw.hp -= dmg; tw.wob = 1;
  for (let i = 0; i < 8; i++) emit(tw.sp.x + rr(-1, 1), rr(1, 2*tw.levels + 1), tw.sp.z + rr(-1, 1), rr(-2, 2), rr(1, 3), rr(-2, 2), .5, .9, .7, .4, 6);
  if (tw.hp <= 0) collapse(tw);
}
function collapse(tw) {
  tw.dead = true; tw.sp.tower = null; G.towersDown++; DS.collapse(); 
  for (const part of tw.parts) { const p = new T.Vector3(); part.getWorldPosition(p); const q = new T.Quaternion(); part.getWorldQuaternion(q); scene.add(part); part.position.copy(p); part.quaternion.copy(q);
    debris.push({ o: part, vx: rr(-3, 3), vy: rr(2, 6), vz: rr(1, 5), rx: rr(-3, 3), rz: rr(-3, 3), t: 0 }); }
  scene.remove(tw.g); for (const b of bacts) if (b.tower === tw) { if (b.top) { b.tower = null; continue; } const wasHigh = b.y > 1; releaseJob(b); dropLoad(b); if (wasHigh) { setSt(b, 'dizzy'); b.dizzyT = 2; b.fall = true; } else pickJob(b); }
  towers.splice(towers.indexOf(tw), 1);
}
function updateTowers(dt) {
  for (const tw of towers) {
    tw.wob = Math.max(0, tw.wob - dt*2.5); tw.g.rotation.z = Math.sin(G.clock*30)*tw.wob*.05;
    for (const part of tw.parts) if (part.userData.grow !== undefined && part.userData.grow < 1) { part.userData.grow = Math.min(1, part.userData.grow + dt*3); part.scale.y = part.userData.grow; }
    const b = tw.builder; if (b && b.st === 'build') { tw.prog += dt/MODE().build*(b.sugar ? 1.4 : 1);   /* piętro: 3 s (dziecko) / 1,8 s (dorosły) */ b.y = tw.levels ? TY + 2*tw.levels + .07 : gumY(tw.sp.x, tw.sp.z);
      if (G.clock - (b.bt || 0) > .45) { b.bt = G.clock; DS.build(); }
      if (tw.prog >= 1) { tw.prog = 0; addLevel(tw); if (tw.levels >= 4) { tw.builder = null; b.tower = null; releaseJob(b); if (!jobTop(b, tw)) pickJob(b); } } }   /* zbudował — wchodzi na czubek */
  }
  for (const d of debris.slice()) { d.t += dt; d.vy -= 18*dt; d.o.position.x += d.vx*dt; d.o.position.y += d.vy*dt; d.o.position.z += d.vz*dt; d.o.rotation.x += d.rx*dt; d.o.rotation.z += d.rz*dt;
    if (d.bounce > 0 && d.vy < 0) { const gy = gumY(d.o.position.x, d.o.position.z) + .3; if (d.o.position.y < gy) { d.o.position.y = gy; d.vy *= -.42; d.vx *= .6; d.vz *= .6; d.rx *= .5; d.rz *= .5; d.bounce--; if (d.vy > 2) DS.tink(); } }   // części maszyn odbijają się od dziąsła
    const life = d.bounce !== undefined ? 3.4 : 2.4;
    if (d.o.position.y < -2.5 || d.t > life - .6) { d.o.scale.multiplyScalar(.9); } if (d.t > life) { scene.remove(d.o); debris.splice(debris.indexOf(d), 1); } }
}
function spawnTruck(tries = 0) {      // wywrotka jeździ po tej samej drodze co maszyny: wjeżdża tylko wtedy, gdy ma wolny dojazd do kawałków
  const gc = chunks.filter(c => c.st === 'ground' && !c.claim && c.z > 2).map(c => clamp(c.x, -18, 18)); for (let i = 0; i < 4; i++) gc.push(rr(-14, 14));
  let sd = 0, goal = 0;
  out: for (const sx of rnd() < .5 ? [-1, 1] : [1, -1]) for (const x of gc) if (roadFree({ kind: 'truck', x: sx*(EDGE_X + 3) }, sx*(EDGE_X + 3), x)) { sd = sx; goal = x; break out; }
  if (!sd) { if (tries < 10) after(3, () => { if (!G.ending && G.run) spawnTruck(tries + 1); }); return null; }
  const m = CREW.truck(), tr = { kind: 'truck', m, x: sd*(EDGE_X + 3), z: ROAD_Z, st: 'out', hp: 3, load: [], goal, gx: goal, exit: null, t: 0, tip: 0 };
  m.g.position.set(tr.x, 0, tr.z); m.g.rotation.y = PI; scene.add(m.g); trucks.push(tr); return tr;
}
function updateTrucks(dt) {
  let eng = 0;
  for (const tr of trucks.slice()) {
    tr.t += dt; const g = tr.m.g;
    if (tr.st === 'out' || tr.st === 'home') {
      if (tr.st === 'home' && tr.exit == null) tr.exit = roadExit(tr);      // wyjazd zajęty — czeka z urobkiem (można ją walnąć młotkiem)
      const tx = tr.st === 'home' ? tr.exit : tr.goal;
      if (tx == null) eng = Math.max(eng, .3);
      else { const d = tx - tr.x, s = 3.2*dt; eng = Math.max(eng, .8); g.rotation.y = d < 0 ? PI : 0; tr.m.wheels.forEach(w => w.rotation.y += d*dt);
        if (Math.abs(d) <= s || Math.abs(tr.x) > EDGE_X + 3.5 && tr.st === 'home') { tr.x = tx; if (tr.st === 'home') { for (const ch of tr.load) { killChunk(ch); G.stolen++; } if (tr.load.length) { DS.drop(); hudStolen(); } tr.load = []; scene.remove(g); trucks.splice(trucks.indexOf(tr), 1); continue; } else { tr.st = 'load'; tr.t = 0; } }
        else tr.x += Math.sign(d)*s; }
    } else if (tr.st === 'load') { eng = .3;
      if (tr.t > .5) { tr.t = 0; const ch = chunks.find(c => c.st === 'ground' && !c.claim && Math.abs(c.x - tr.x) < 4 && c.z > 2);
        if (ch && tr.load.length < 8) { ch.claim = tr; ch.st = 'carried'; tr.m.load.add(ch.mesh); ch.mesh.position.set((tr.load.length % 3 - 1)*.7, Math.floor(tr.load.length/3)*.6 + .4, ((tr.load.length >> 1) % 2 - .5)*.8); ch.mesh.scale.setScalar(1.4); tr.load.push(ch); DS.pick(); }
        else if (tr.load.length >= 3 || !ch) { tr.loadTries = (tr.loadTries || 0) + 1; if (tr.loadTries > 3 || tr.load.length >= 8) { tr.st = 'home'; } } } }
    else if (tr.st === 'tipped') { tr.tip = Math.min(1, tr.tip + dt*3); tr.m.body.rotation.x = tr.tip*1.25; if (tr.t > 4) { tr.st = 'righting'; tr.t = 0; } }
    else if (tr.st === 'righting') { tr.tip = Math.max(0, tr.tip - dt*2); tr.m.body.rotation.x = tr.tip*1.25; if (!tr.tip) { tr.st = 'home'; tr.hp = 3; } }
    const yl = gumY(tr.x - 1.6, tr.z), yr = gumY(tr.x + 1.6, tr.z); g.position.set(tr.x, (yl + yr)/2, tr.z); g.rotation.z = Math.atan((yr - yl)/3.2)*(g.rotation.y ? -1 : 1); tr.m.body.position.y = tr.st === 'out' || tr.st === 'home' ? Math.abs(Math.sin(tr.t*14))*.05 : 0;
  }
  DS.truck(Math.max(trucks.length ? eng : 0, G.mEng || 0));
}
function hitTruck(tr) {
  if (tr.st === 'tipped' || tr.st === 'righting' || tr.st === 'dump') return; tr.hp--; DS.bonk(); 
  tr.m.body.rotation.x = -.12; after(.15, () => { if (tr.st !== 'tipped') tr.m.body.rotation.x = 0; });
  if (tr.hp <= 0) { tr.st = 'tipped'; tr.t = 0; DS.collapse(); 
    for (const ch of tr.load) { const p = new T.Vector3(); ch.mesh.getWorldPosition(p); scene.add(ch.mesh); ch.mesh.scale.setScalar(1); Object.assign(ch, { st: 'fall', claim: null, x: p.x, y: p.y, z: p.z, vx: rr(-3, 3), vy: rr(3, 6), vz: rr(-3, -1) }); }
    tr.load = []; say('Brawo! Kawałki wysypane. Stuknij je, wrócą do zęba!', false); }
}
// SŁODYCZE (cukrowa dostawa): spadają z góry, co `every` s wypuszczają słodkiego łobuza (`kind`); szczoteczka je ściera (hp)
const SWEETS = {
  mis:       { make: () => CREW.gummy(), hp: 10, kind: 'digger', every: 4 },
  misZ:      { make: () => CREW.gummy('gummyG'), hp: 10, kind: 'digger', every: 4 },
  misY:      { make: () => CREW.gummy('gummyY'), hp: 10, kind: 'digger', every: 4 },
  cukierek:  { make: () => CREW.bonbon(), hp: 6, kind: 'digger', every: 3.5 },
  lizak:     { make: () => CREW.lollipop(), hp: 9, kind: 'climber', every: 6.5 },
  czekolada: { make: () => CREW.chocolate(), hp: 14, kind: 'painter', every: 5 },
  paczek:    { make: () => CREW.donut(), hp: 12, kind: 'builder', every: 9 },
};
const SWEET_X = [-12, -6, 0, 6, 12], SWEET_Z = ROAD_Z + 3.1;      // słodycze lądują na brzegu śliny, za drogą pojazdów — nikt przez nie nie przechodzi
function dropCandy(kind) {
  kind = SWEETS[kind] ? kind : pick(Object.keys(SWEETS)); const S = SWEETS[kind];
  const free = SWEET_X.filter(x => !candies.some(c => Math.abs(c.x - x) < 4.5)), x = free.length ? pick(free) : pick(SWEET_X) + rr(-2, 2);
  const g = S.make(), c = { g, kind, S, x, z: SWEET_Z, y: 26, vy: 0, hp: S.hp, hp0: S.hp, spT: 2, landed: false };
  g.position.set(x, c.y, c.z); g.rotation.y = rr(-.5, .5); scene.add(g); candies.push(c); return c;
}
function updateCandies(dt) {
  for (const c of candies.slice()) {
    if (!c.landed) { c.vy -= 30*dt; c.y += c.vy*dt; const gy = gumY(c.x, c.z); if (c.y <= gy) { c.y = gy; c.landed = true; DS.candy(); 
      for (let i = 0; i < 30; i++) emit(c.x + rr(-2, 2), c.y + .5, c.z + rr(-2, 2), rr(-4, 4), rr(2, 6), rr(-4, 4), .8, 1, .4, .55, 9);
      for (const b of bacts) if (b.st !== 'fly' && b.st !== 'swim') { CREW.mood(b.m, 'angry'); } } }
    else { c.spT -= dt; if (c.spT <= 0 && !G.ending && bacts.length < 18) { c.spT = c.S.every/MODE().tempo; spawnBact(c.S.kind, { from: c, sugar: true }); } }
    c.pulse = Math.max(0, (c.pulse || 0) - dt*2.5); const s = .45 + .55*c.hp/c.hp0, pu = Math.sin(c.pulse*PI*3)*c.pulse*.14; c.g.scale.set(s*(1 + Math.sin(G.clock*8)*.02*(c.landed ? 1 : 0) + pu), s*(1 - pu), s*(1 + pu)); c.g.position.set(c.x, c.y, c.z);
    if (c.hp <= 0) { scene.remove(c.g); candies.splice(candies.indexOf(c), 1); DS.cure(); G.candyDone = (G.candyDone || 0) + 1; if (G.candyDone === 1) say('Brawo! Cukier zniknął — bakterie nie mają już skąd się brać.');
      for (let i = 0; i < 40; i++) emit(c.x + rr(-1.5, 1.5), rr(.5, 3), c.z + rr(-1, 1), rr(-3, 3), rr(1, 5), rr(-3, 3), 1, 1, .8, .9, 5); }
  }
}

/* =====================================================================
   AKTUALIZACJA BAKTERII
   ===================================================================== */
function updateBact(b, dt) {
  b.stT += dt; const m = b.m;
  if (b.stunT > 0) {      // oszołomiony lampą UV: stoi, drży i świeci fluorescencyjnie (łatwo go pstryknąć); nie dotyczy lecących, pływających, jadących
    if (['fly', 'swim', 'ride', 'dizzy', 'hatch'].includes(b.st)) b.stunT = 0;
    else { b.stunT -= dt; const k = Math.min(1, b.stunT*2); m.skin.emissive.setRGB(.15*k, .95*k, .6*k); m.g.position.set(b.x + Math.sin(G.clock*55)*.04, b.y, b.z); CREW.mood(m, 'scared');
      if (rnd() < dt*5) emit(b.x + rr(-.6, .6), b.y + rr(.4, 2), b.z + rr(-.4, .6), 0, rr(.5, 1.5), 0, .6, .5, 1, .8, -.5);
      if (b.stunT <= 0) m.skin.emissive.setRGB(0, 0, 0); return; } }
  switch (b.st) {
    case 'walk': case 'carry': case 'flee': if (stepPath(b, dt)) { const f = b.onArrive; b.onArrive = null; f && f(); } break;
    case 'idle': if ((b.idleT -= dt) <= 0) pickJob(b); break;
    case 'hatch': { const h = b.hatch; h.t += dt/.9; const k = Math.min(1, h.t); b.x = lerp(h.x0, h.x1, k); b.z = lerp(h.z0, h.z1, k); b.y = lerp(h.y0, gumY(h.x1, h.z1), k) + Math.sin(k*PI)*3.2; b.grow = .2 + .8*k; b.ang = Math.atan2(h.x1 - h.x0, h.z1 - h.z0);
      if (k >= 1) { b.grow = 1; b.hatch = null; b.squash = .35; pickJob(b); } break; }
    case 'throw': { const to = ropeTop(b), from = V3(b.x, b.y + 2.4, b.z), k = Math.min(1, b.stT/.8); m.hook && (m.hook.visible = k >= 1);
      setRope(b, V3(b.x, b.y + .2, b.z), from.clone().lerp(to, k).setY(lerp(from.y, to.y, k) + Math.sin(k*PI)*3));
      if (k >= 1) { DS.tink(); setSt(b, 'climb'); b.y0 = b.y; } break; }
    case 'climb': { const k = b.climb; if (!k || !k.sp.t.mat[tIdx(k.a, k.top, k.c)] || columnTop(k.sp.t, k.a, k.c) !== k.top) { cutRope(b); break; }
      const to = ropeTop(b), t = k.sp.t; b.y += dt*MODE().climb*(b.sugar ? 1.3 : 1); b.ang = PI; b.x += (to.x - b.x)*Math.min(1, dt*4);
      const wz = wallZ(t, k.a, b.y); b.z += ((wz > -9 ? wz + .62 : k.sp.z) - b.z)*Math.min(1, dt*8);      // przylega do ściany (brzuchem do zęba)
      setRope(b, V3(b.x, b.y0 + .1, b.z - .3), to);
      if (b.y >= to.y - .2) { dropRope(b); if (b.spot && b.spot.who === b) b.spot.who = null; b.spot = null; b.climb = null;
        b.top = { t }; b.x = clamp(to.x, t.cx - TWW/2 + .45, t.cx + TWW/2 - .45); b.z = Math.min(to.z - .45, TDW/2 - .45); b.y = footY(t, b.x, b.z) ?? to.y; setSt(b, 'work'); } break; }
    case 'build': if (!b.tower || b.tower.dead) pickJob(b); break;
    case 'plant': if (b.stT > 1.4) { plantDyn(b); b.plants = (b.plants || 0) + 1; releaseJob(b); setSt(b, 'idle'); b.idleT = 2.5; } break;
    case 'work': {
      const per = .1, base = b.kind === 'jack' ? .2 : b.kind === 'brute' ? 2.6 : 1.05;   // kilof: uderzenie w rytm animacji (2/s) — szkliwo zwykle 2 uderzenia, zębina 1
      if (b.tower && b.tower.dead && !b.top) { pickJob(b); break; }
      if (b.top) { topWork(b, dt, per, base); break; }
      if (b.kind === 'painter' || b.kind === 'sprayer') { stainWork(b, dt); break; }
      if (!swingHit(b, dt, per)) break;
      const tg = workTarget(b); if (!tg) { pickJob(b); break; }
      hitCell(b, (b.tower ? b.tower.sp : b.spot).t, tg.a, tg.b, tg.c, base);
      break; }
    case 'fly': { const f = b.fly; f.t += dt/f.dur; const k = Math.min(1, f.t);
      b.x = lerp(f.x0, f.x1, k); b.z = lerp(f.z0, f.z1, k); b.y = lerp(f.y0, LAKE.y - .3, k) + Math.sin(k*PI)*f.h; m.body.rotation.x += dt*14;
      if (k >= 1) { m.body.rotation.x = 0; setSt(b, 'swim'); b.wet++; DS.splash(); 
        cloud(b.x, LAKE.y + .4, b.z, 0, 1.6, 0, .5, .8, 3, 0xe8f8ff, .7);
        for (let i = 0; i < 26; i++) emit(b.x + rr(-.5, .5), LAKE.y + .2, b.z + rr(-.5, .5), rr(-3, 3), rr(3, 7), rr(-3, 3), .8, .75, .92, 1, 14);
        if (!b.ring) { b.ring = new T.Mesh(new T.TorusGeometry(.75, .25, 8, 18), CREW.M.cone); b.ring.rotation.x = PI/2; b.ring.position.y = .75; m.g.add(b.ring); }
        b.ring.visible = true; const gone = b.wet >= 2 || G.ending; if (gone) b.sink = true; b.path = gone ? [{ x: b.x, z: b.z + 1.2, y: LAKE.y - 2.2 }] : [{ x: clamp(b.x, -17, 17), z: LAKE.z0 - .6, y: LAKE.y - .4 }];
        b.spd = gone ? 2.2 : 1.6; }
      break; }
    case 'swim': { if (!b.sink) b.y = LAKE.y - .4 + Math.sin(G.clock*4 + b.t0)*.08; else if (rnd() < dt*20) emit(b.x + rr(-.4, .4), LAKE.y + .1, b.z + rr(-.4, .4), 0, rr(1, 2.5), 0, .5, .85, .95, 1, 2);   // drugi raz: tonie z bąbelkami
      if (stepPath(b, dt)) { if (b.wet >= 2 || G.ending) { DS.slurp(); for (let i = 0; i < 20; i++) emit(b.x, LAKE.y + .5, b.z, rr(-1, 1), rr(2, 6), rr(-1, 1), .6, .8, .95, 1, 6); removeBact(b); return; }
        b.ring.visible = false; b.spd = SPD[b.kind]*MODE().spd*(b.sugar ? 1.3 : 1); CREW.mood(b.m, 'angry'); b.y = gumY(b.x, b.z);
        walkTo(b, [{ x: b.x, z: LANE_Z }], () => pickJob(b)); }
      break; }
    case 'dizzy': {
      if (b.fall) { b.x += (b.vx || 0)*dt; b.z += (b.vz || 0)*dt; const gy = groundY(b.x, b.z); b.vy = (b.vy || 0) - 20*dt; b.y += b.vy*dt;
        if (b.y <= gy && b.vy <= 0 && b.vy < -3.5 && !b.bnc) { b.y = gy; b.vy *= -.4; b.vx = (b.vx || 0)*.5; b.vz = (b.vz || 0)*.5; b.bnc = 1; b.squash = .5; DS.thud(); }   /* jedno odbicie */
        else if (b.y <= gy && b.vy <= 0) { b.y = gy; b.vy = b.vx = b.vz = 0; b.fall = false; b.bnc = 0; b.onTooth = gy > gumY(b.x, b.z) + .5 ? toothUnder(b.x, b.z) : null; DS.thud(); } }
      b.dizzyT -= dt; b.squash = Math.max(0, (b.squash || 0) - dt*.8);
      if (!b.stars) { b.stars = new T.Group(); for (let i = 0; i < 3; i++) mesh(new T.OctahedronGeometry(.16), new T.MeshBasicMaterial({ color: 0xffe14a }), 0, 0, 0, b.stars); b.stars.position.y = 2.1; m.g.add(b.stars); }
      b.stars.visible = true; b.stars.children.forEach((s, i) => { const a = G.clock*5 + i*TAU/3; s.position.set(Math.cos(a)*.5, Math.sin(a*2)*.05, Math.sin(a)*.5); });
      if (b.dizzyT <= 0 && !b.fall) { b.stars.visible = false; if (b.onTooth) { b.top = { t: b.onTooth }; b.leave = b.bonked ? 'bonk' : false; b.bonked = false; b.onTooth = null; setSt(b, 'work'); } else if (b.bonked) { b.bonked = false; CREW.mood(b.m, 'scared'); goHome(b); } else pickJob(b); }
      break; }
  }
  if (b.st !== 'ride' && b.st !== 'hatch' && b.st !== 'fly' && b.st !== 'swim' && b.st !== 'climb' && !b.top && b.y < TOP_Y - .3 && !(b.y > TY + 1 && b.y >= groundY(b.x, b.z) - .3)) { const p = pushOut(b.x, b.z, BACT_R); if (p.x !== b.x || p.z !== b.z) { b.x = p.x; b.z = p.z; if (b.y < TY + .5 && !b.fall) b.y = gumY(b.x, b.z); } }
  if (b.st !== 'ride' && b.st !== 'hatch' && b.st !== 'fly' && b.y < 3) for (const c of candies) { if (!c.landed) continue; const r = 1.7*c.g.scale.y + BACT_R, dx = b.x - c.x, dz = b.z - c.z, d = Math.hypot(dx, dz); if (d < r && d > 1e-3) { b.x += dx/d*(r - d); b.z += dz/d*(r - d); } }   // słodycz to przeszkoda
  if (b.st !== 'ride' && b.st !== 'hatch' && b.st !== 'fly' && b.st !== 'swim' && b.st !== 'climb' && b.st !== 'dizzy' && !b.top && (machines.length || trucks.length)) pushMach(b, dt);
  m.g.position.set(b.x, b.y, b.z); m.g.rotation.y = b.ang;
  const sq = b.squash || 0; const S = CREW.BS*(b.kind === 'brute' ? 1.4 : 1), SW = S*.78; const gr = b.grow ?? 1; m.g.scale.set(SW*(1 + sq*.5)*gr, S*(1 - sq*.65)*gr, SW*(1 + sq*.5)*gr);   // trochę chudsze — widać, co kopią
  CREW.anim(m, G.clock + b.t0, b.st === 'work' && b.walking ? 'walk' : b.st === 'work' || b.st === 'build' || b.st === 'plant' ? 'work' : b.st, dt);
  if (m.hook) m.hook.visible = !b.rope && b.st !== 'work';
  if (b.sugar && rnd() < dt*6) emit(b.x + rr(-.5, .5), b.y + rr(.5, 1.8), b.z + rr(-.5, .5), 0, rr(.5, 1.5), 0, .6, 1, .55, .85, -1);
}

/* =====================================================================
   ZĘBY: miny, próchnica (poz. 3), utwardzanie
   ===================================================================== */
let spreadT = 0, rotT = 0;
function updateTeeth(dt) {
  if (LV().spread && !G.wait && !G.ending && (spreadT += dt) > 1.2) { spreadT = 0;
    for (const t of teeth) for (let k = 0; k < TN; k++) { const m = t.mat[k]; if (m < 1 || m > 3 || t.hp[k] >= .5 || rnd() > .35) continue;
      const a = k % TW, bb = Math.floor(k/(TW*TD)), c = Math.floor(k/TW) % TD, [dx, dy, dz] = pick(N6), m2 = cellAt(t, a + dx, bb + dy, c + dz);
      if (m2 >= 1 && m2 <= 3) { const k2 = tIdx(a + dx, bb + dy, c + dz); t.hp[k2] = Math.max(.05, t.hp[k2] - .07); t.dirty = true; } } }
  if (LV().tools.includes('drill') && G.run && !G.wait && !G.ending && (rotT += dt) > 1.5) { rotT = 0;      // nalot (żółty) zostawiony bez szczotkowania powoli brązowieje (~20 s) — tylko gdy jest już wiertarka
    for (const t of teeth) for (let n = 0; n < t.mesh.count; n++) { const k = t.idx[n], m = t.mat[k]; if ((m === MAT.ENAMEL || m === MAT.DENTIN) && t.hp[k] < .97 && t.hp[k] >= .5 && rnd() < .5) { t.hp[k] -= .012; t.dirty = true; } } }
  for (const t of teeth) {
    t.hurtT = Math.max(0, t.hurtT - dt); t.attackT = Math.max(0, (t.attackT || 0) - dt); t.shine = Math.max(0, t.shine - dt); t.blinkT -= dt;
    for (let k = 0; k < TN; k++) if (t.mat[k] === MAT.SOFT) { t.cure[k] = Math.min(1, t.cure[k] + dt*.012); if (t.cure[k] >= 1) curedCell(t, k); }
    if (t.shaking) { t.shaking = false; for (let k = 0; k < TN; k++) if (t.shk[k] > 0) { t.shk[k] = Math.max(0, t.shk[k] - dt*3.5); t.shaking = t.dirty = true; } }
    if (t.dirty) { toothRebuild(t); t.health = toothHealth(t);
      let miss = 0, n = 0; for (let a = 4; a <= 11; a++) for (let b = 6; b <= 11; b++) { const k = tIdx(a, b, TD - 1); if (t.orig[k]) { n++; if (!t.mat[k]) miss++; } }   // buzia znika, gdy pod nią wykopano
      t.face.material.opacity = clamp(1 - (miss/(n || 1))*4, 0, 1); t.face.visible = t.face.material.opacity > .05; }
    if (!t.pulpChecked) { t.pulpChecked = true; const o = pulpOpen(t); if (o && !t.pulp) { DS.ouch(); } t.pulp = o; }
    const mood = t.shine > 0 ? 'shine' : t.pulp ? 'cry' : t.hurtT > 0 ? 'ouch' : t.blinkT < 0 ? 'blink' : t.attackT > 0 || t.health < .8 ? 'worry' : 'happy';
    if (t.blinkT < -.14) t.blinkT = rr(2, 5);
    setMood(t, mood);
  }
}
function curedCell(t, k) { t.mat[k] = MAT.FILL; t.hp[k] = 1; t.cure[k] = 1; t.dirty = true; }

/* =====================================================================
   NARZĘDZIA GRACZA
   ===================================================================== */
const TOOLS = { finger: { name: 'Palec' }, brush: { name: 'Szczoteczka' }, hammer: { name: 'Młotek' }, drill: { name: 'Wiertarka' }, resin: { name: 'Żywica' }, lamp: { name: 'Lampa' } };
const TOOL3 = { finger: CREW.finger(), brush: CREW.brush(), hammer: CREW.hammer(), drill: (() => { const d = CREW.drill(); d.scale.setScalar(1.35); return d; })(), resin: CREW.syringe(), lamp: CREW.uvLamp() };
for (const k in TOOL3) { TOOL3[k].visible = false; scene.add(TOOL3[k]); }
// narzędzia przeciągane działają kawałek NAD palcem (palec dziecka nie zasłania), a korpus narzędzia idzie do kamery i w prawo-dół ekranu
const DRAG_TOOLS = ['brush', 'drill', 'resin', 'lamp'], toolOff = () => DRAG_TOOLS.includes(G.tool) ? Math.min(120, innerHeight*.24) : 0;      // końcówka narzędzia wyraźnie nad palcem (ok. 15 mm na telefonie), żeby palec jej nie zasłaniał
const _bx = V3(), _by = V3(), _bz = V3(), _bm = new T.Matrix4();
function poseTool(o, p) {
  if (o === TOOL3.hammer || o === TOOL3.finger) return;
  const toCam = camera.position.clone().sub(p).normalize(), right = V3(1, 0, 0).applyQuaternion(camera.quaternion), up = V3(0, 1, 0).applyQuaternion(camera.quaternion), fwd = V3(0, 0, -1).applyQuaternion(camera.quaternion);
  _by.copy(toCam).multiplyScalar(.6).addScaledVector(right, .75).addScaledVector(up, .3).normalize();      // trzonek w prawo i w górę — nie pod dłoń
  _bz.copy(fwd).addScaledVector(_by, -fwd.dot(_by)).normalize().negate(); _bx.crossVectors(_by, _bz);
  _bm.makeBasis(_bx, _by, _bz); o.quaternion.setFromRotationMatrix(_bm);
}
const ptr = { down: false, sx: 0, sy: 0, px: 0, py: 0, speed: 0, hit: null, t0: 0, moved: false, showT: 0 };
const ray = new T.Raycaster(), ndc = new T.Vector2();
function worldAt(sx, sy) {      // punkt na zębie (z komórką) albo na dziąśle
  ndc.set(sx/innerWidth*2 - 1, -(sy/innerHeight)*2 + 1); ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(teeth.map(t => t.mesh), false);
  if (hits.length) { const h = hits[0], t = h.object.userData.tooth, k = t.idx[h.instanceId], n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : V3(0, 1, 0);
    return { p: h.point.clone(), n, t, k }; }
  const o = ray.ray.origin, d = ray.ray.direction; let y = 0, s = 0;
  for (let i = 0; i < 3; i++) { s = (y - o.y)/d.y; y = gumY(o.x + d.x*s, o.z + d.z*s); }
  return { p: V3(o.x + d.x*s, y, o.z + d.z*s), n: V3(0, 1, 0), t: null };
}
function nearBact(sx, sy, r) { let best = null, bd = r; for (const b of bacts) { if (['fly', 'swim'].includes(b.st)) continue; const s = toScreen(b.x, b.y + 1.1, b.z), d = Math.hypot(s.X - sx, s.Y - sy); if (d < bd) { bd = d; best = b; } } return best; }
function nearChunk(sx, sy, r) { let best = null, bd = r; for (const c of chunks) { if (!['ground', 'fall'].includes(c.st)) continue; const s = toScreen(c.x, c.y, c.z), d = Math.hypot(s.X - sx, s.Y - sy); if (d < bd) { bd = d; best = c; } } return best; }
function nearTower(sx, sy, r) { for (const tw of towers) { if (tw.dead) continue; const a = toScreen(tw.sp.x, 0, tw.sp.z), b = toScreen(tw.sp.x, TY + 2*tw.levels + 1, tw.sp.z);
  const t = clamp(((sx - a.X)*(b.X - a.X) + (sy - a.Y)*(b.Y - a.Y))/(((b.X - a.X)**2 + (b.Y - a.Y)**2) || 1), 0, 1); if (Math.hypot(a.X + (b.X - a.X)*t - sx, a.Y + (b.Y - a.Y)*t - sy) < r) return tw; } return null; }
function nearTruck(sx, sy, r) { return trucks.find(tr => { const s = toScreen(tr.x, 1.5, tr.z); return Math.hypot(s.X - sx, s.Y - sy) < r*1.8; }); }
function nearCandy(sx, sy, r) { return candies.find(c => { const s = toScreen(c.x, 2.4*c.g.scale.y, c.z); return c.landed && Math.hypot(s.X - sx, s.Y - sy) < r*1.8; }); }

function onDown(sx, sy) {
  critAudioInit(); if (!G.run || G.paused || G.ended) return;
  Object.assign(ptr, { down: true, sx, sy, px: sx, py: sy, t0: G.clock, moved: false, speed: 0 }); ptr.hit = worldAt(sx, sy - toolOff());
  const R = tapR();
  if (G.tool === 'finger') {
    const rb = nearRope(sx, sy, R*.7); if (rb && !nearBact(sx, sy, R*.6)) { cutRope(rb); showTool(ptr.hit.p, .3); return; }
    const dy = nearDyn(sx, sy, R); if (dy) { defuse(dy); showTool(ptr.hit.p, .3); return; }
    const b = nearBact(sx, sy, R); if (b) { flick(b); showTool(ptr.hit.p, .3); return; }
    const ch = nearChunk(sx, sy, R*.9); if (ch) { sendBack(ch); return; }
    const tr = nearTruck(sx, sy, R); if (tr) { say(LV().tools.includes('hammer') ? 'Wywrotkę przewróci tylko młotek!' : 'Za ciężka!', false); return; }
    const mc = nearMachine(sx, sy, R); if (mc) { say('Za ciężka na palec! Weź młotek!', false); tut('machine'); return; }
    const tw = nearTower(sx, sy, R); if (tw) { hurtTower(tw, .3); DS.build(); return; }
    const c = nearCandy(sx, sy, R); if (c) { c.hp -= 1; DS.glop(); return; }
    if (ptr.hit.t) { }
    showTool(ptr.hit.p, .25);
  } else if (G.tool === 'hammer') { swingHammer(sx, sy); }
  else if (G.tool === 'brush') { brushAt(ptr.hit, .35); }
}
function onMove(sx, sy) {
  if (!ptr.down) return; const d = Math.hypot(sx - ptr.px, sy - ptr.py); ptr.speed = ptr.speed*.6 + d*.4; if (Math.hypot(sx - ptr.sx, sy - ptr.sy) > 12) ptr.moved = true;
  ptr.px = sx; ptr.py = sy; ptr.hit = worldAt(sx, sy - toolOff());
  if (G.tool === 'finger' && ptr.moved) { const dy = nearDyn(sx, sy, tapR()*.8); if (dy) defuse(dy); const b = nearBact(sx, sy, tapR()*.8); if (b) flick(b, 0, 0, 1.2); else { const rb = nearRope(sx, sy, tapR()*.6); if (rb) cutRope(rb); } }
  if (G.tool === 'brush') { const rb = nearRope(sx, sy - toolOff(), tapR()*.6); if (rb) cutRope(rb); }
}
function onUp() { ptr.down = false; }
function showTool(p, sec) { const o = TOOL3[G.tool]; o.visible = true; o.position.copy(p); poseTool(o, p); ptr.showT = sec; }
function swingHammer(sx, sy) {
  const o = TOOL3.hammer, p = ptr.hit.p; o.visible = true; o.position.copy(p); o.userData.swing = 0; ptr.showT = .5; DS.hammer();
  after(.12, () => {
    G.shake = Math.max(G.shake || 0, .22);
    for (let i = 0; i < 14; i++) emit(p.x + rr(-.5, .5), p.y + .3, p.z + rr(-.5, .5), rr(-3, 3), rr(2, 5), rr(-3, 3), .5, 1, .9, .6, 12);
    const R = tapR(); let did = false;
    const mc = nearMachine(sx, sy, R); if (mc) { hitMachine(mc); did = true; }
    const dy = !did && nearDyn(sx, sy, R); if (dy) { defuse(dy); did = true; }
    const tr = !did && nearTruck(sx, sy, R); if (tr) { hitTruck(tr); did = true; }
    const rb = !did && nearRope(sx, sy, R*.7); if (rb) { cutRope(rb); did = true; }
    const tw = !did && nearTower(sx, sy, R*1.1); if (tw) { hurtTower(tw, 1); DS.hammer(); did = true; }
    const c = !did && nearCandy(sx, sy, R); if (c) { c.hp -= 3; DS.glop(); did = true; }
    for (const b of bacts) { const s = toScreen(b.x, b.y + 1, b.z); if (Math.hypot(s.X - sx, s.Y - sy) < R*1.1) { bonk(b); did = true; } }
    if (!did && ptr.hit.t) { const t = ptr.hit.t; t.hurtT = .8; DS.ouch(); }
  });
}
function brushAt(hit, k) {
  const p = hit.p; G.brushOn = Math.max(G.brushOn || 0, k);
  for (let i = 0; i < 3; i++) emit(p.x + rr(-1.4, 1.4), p.y + rr(0, .6), p.z + rr(-.6, .6), rr(-1, 1), rr(.5, 2), rr(-1, 1), .9, 1, 1, 1, 1.5);
  if (rnd() < .5) cloud(p.x + rr(-1.2, 1.2), p.y + rr(-.2, .7), p.z + rr(0, .6), rr(-.4, .4), rr(.2, .9), rr(0, .5), rr(.5, .9), .5, 1.5, 0xffffff, .75);   // piana
  for (const b of bacts) { if (Math.hypot(b.x - p.x, b.z - p.z) < 2.4 && Math.abs(b.y + .8 - p.y) < 2.6) { if (flick(b, p.x, p.z, .8)) { G.brushHits++; } } }
  for (const d of dyns.slice()) if (Math.hypot(d.x - p.x, d.z - p.z) < 2.4 && Math.abs(d.y - p.y) < 2.6) defuse(d);
  for (const tw of towers) if (Math.hypot(tw.sp.x - p.x, tw.sp.z - p.z) < 2.6 && p.y < TY + 2*tw.levels + 1.5) hurtTower(tw, k*.45);
  for (const c of candies) if (c.landed && Math.hypot(c.x - p.x, c.z - p.z) < 3.2) { c.hp -= k*2.2; if (rnd() < k*2) emit(c.x + rr(-1, 1), rr(1, 3), c.z + rr(-1, 1), rr(-2, 2), rr(1, 3), rr(-2, 2), .7, 1, .4, .6, 6); }
  for (const t of teeth) { if (Math.abs(t.cx - p.x) > 6) continue; let any = false;
    for (let k2 = 0; k2 < TN; k2++) { const m = t.mat[k2]; if (m < 1 || m > 3 || t.hp[k2] >= 1 || t.hp[k2] < .5) continue; const a = k2 % TW, bb = Math.floor(k2/(TW*TD)), c = Math.floor(k2/TW) % TD, q = cellPos(t, a, bb, c);
      if (Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 2.1) { t.hp[k2] = Math.min(1, t.hp[k2] + k*.5); any = true; if (t.hp[k2] >= 1) emit(q.x, q.y + .4, q.z + .5, 0, 1.5, 0, .6, 1, 1, .7, 0); } }
    if (any) t.dirty = true; }
}
function updateTools(dt) {
  for (const k in TOOL3) if (k !== G.tool) TOOL3[k].visible = false;
  const o = TOOL3[G.tool], hit = ptr.hit; ptr.showT -= dt; let drillV = 0, load = 0, uv = 0; G.brushOn = Math.max(0, (G.brushOn || 0) - dt*3);
  if (G.tool === 'hammer') { if (o.visible) { o.userData.swing = (o.userData.swing || 0) + dt; const s = o.userData.swing; o.userData.arm.rotation.x = s < .12 ? -.9 + s/.12*1.1 : .2 - Math.min(1, (s - .12)/.3)*.6; if (ptr.showT <= 0 && !ptr.down) o.visible = false; } }
  else if (G.tool === 'finger') { o.visible = ptr.showT > 0; }
  else if (ptr.down && hit && G.run && !G.paused) {
    o.visible = true; o.position.lerp(hit.p, .6); poseTool(o, o.position);
    if (G.tool === 'brush') { o.position.x += Math.sin(G.clock*30)*.25; const k = clamp(ptr.speed/14, 0, 1); if (k > .05) brushAt(hit, k*dt*4); }
    if (G.tool === 'drill') { drillV = 1; o.userData.spin.rotation.y += dt*40; const r = drillAt(hit, dt); load = r ? 1 : .25; o.position.y += Math.sin(G.clock*60)*.04*load; }
    if (G.tool === 'resin') { resinAt(hit, dt); o.userData.goo.scale.y = o.userData.goo.userData.base*(.4 + .6*(.5 + .5*Math.sin(G.clock*2))); }
    if (G.tool === 'lamp') { uv = 1; lampAt(hit, dt); o.userData.cone.material.opacity = .22 + Math.sin(G.clock*20)*.05; }
  } else o.visible = false;
  DS.drill(drillV, load); DS.uv(uv); DS.brush(G.brushOn*6);
  // młot pneumatyczny słychać, gdy kuje
  DS.jack(bacts.filter(b => b.kind === 'jack' && b.st === 'work').length*.7 + (G.boreOn || 0)*1.2);
}
function cellsNear(t, p, r, fn) { for (let k = 0; k < TN; k++) { if (!t.orig[k]) continue; const a = k % TW, bb = Math.floor(k/(TW*TD)), c = Math.floor(k/TW) % TD, q = cellPos(t, a, bb, c), d = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z); if (d < r) fn(k, a, bb, c, q, d); } }
function toothNear(p) { return teeth.find(t => Math.abs(t.cx - p.x) < 5.2 && p.y < TOP_Y + 1.5 && Math.abs(p.z) < 5); }
let drillAcc = 0, resinAcc = 0;
function drillAt(hit, dt) {
  const t = hit.t || toothNear(hit.p); let did = false;
  for (const b of bacts) if (Math.hypot(b.x - hit.p.x, b.z - hit.p.z) < 3.5) scare(b);
  if (!t) return false; if ((drillAcc += dt) < .09) return G.drillBusy; drillAcc = 0;
  const p = hit.p.clone().addScaledVector(hit.n, -.3), cand = [];
  cellsNear(t, p, 3.6, (k, a, bb, c, q, d) => { const m = t.mat[k]; if ((m >= 1 && m <= 3 && t.hp[k] < .5) || m === MAT.SOFT) cand.push({ k, q, d }); });
  cand.sort((u, v) => u.d - v.d); const best = cand[0];
  for (const { k, q } of cand.slice(0, 3)) { const col = cellColor(t, k); t.mat[k] = 0; t.hp[k] = 0; t.dirty = true; t.pulpChecked = false; did = true;      // 3 małe kostki na raz
    for (let i = 0; i < 4; i++) emit(q.x, q.y + .2, q.z + .3, rr(-3, 3), rr(2, 6), rr(-1, 3), .5, col.r, col.g, col.b, 14);
    G.drilled = (G.drilled || 0) + 1; }
  if (did) cloud(p.x + rr(-.3, .3), p.y + rr(0, .4), p.z + .5, rr(-.5, .5), rr(.5, 1.2), rr(.3, 1), rr(.5, .9), .5, 1.9, 0xc9a274, .5);   // pył z wiercenia
  if (!best && rnd() < .25) emit(p.x, p.y + .3, p.z + .3, rr(-2, 2), rr(1, 3), rr(-1, 2), .3, 1, .9, .5, 6);
  if (best) G.drillIdle = 0; else G.drillIdle = (G.drillIdle || 0) + .09;
  if (!best && G.drillIdle > 1.2 && G.clock - (G.hardT || 0) > 3 && t) { G.hardT = G.clock; }
  G.drillBusy = did; return did;
}
function resinAt(hit, dt) {
  const t = hit.t || toothNear(hit.p); if (!t || (resinAcc += dt) < .11) return; resinAcc = 0;
  if (G.wait === 'drilled') { if (G.clock - (G.noResT || 0) > 3) { G.noResT = G.clock; say('Najpierw wywierć brązowe kostki wiertarką!', true); } return; }
  const cand = [];
  cellsNear(t, hit.p, 3.8, (k, a, bb, c, q, d) => { if (t.mat[k] || chunks.some(ch => ch.st === 'back' && ch.t === t && ch.dest === k)) return; if (bb > 0 && !cellAt(t, a, bb - 1, c) && t.orig[tIdx(a, bb - 1, c)]) return;
    cand.push({ k, q, s: bb*CS*2 + d }); });
  if (!cand.length) return; cand.sort((u, v) => u.s - v.s); DS.glop();
  for (const best of cand.slice(0, 6)) { const k = best.k; t.mat[k] = MAT.SOFT; t.hp[k] = 1; t.cure[k] = 0; t.dirty = true; t.pulpChecked = false;      // od dołu, 6 na raz
    for (let i = 0; i < 3; i++) emit(best.q.x, best.q.y + .3, best.q.z + .3, rr(-1, 1), rr(.5, 2), rr(-1, 1), .5, .45, .85, 1, 6); }
}
function lampAt(hit, dt) {
  for (const b of bacts) if (!['fly', 'swim', 'ride', 'dizzy', 'hatch'].includes(b.st) && Math.hypot(b.x - hit.p.x, b.z - hit.p.z) < 3.8 && Math.abs(b.y + 1 - hit.p.y) < 4.5) { if (!(b.stunT > 0)) { G.stunned = (G.stunned || 0) + 1; DS.tink(); } b.stunT = 2.6; }   // światło UV oszałamia łobuzów
  const t = hit.t || toothNear(hit.p); if (!t) return;
  cellsNear(t, hit.p, 3.4, (k, a, bb, c, q) => { if (t.mat[k] !== MAT.SOFT) return; t.cure[k] = Math.min(1, t.cure[k] + dt*1.1); t.dirty = true;
    if (t.cure[k] >= 1) { curedCell(t, k); t.shine = 2.5; if (G.clock - (G.cureT || 0) > .35) { G.cureT = G.clock; DS.cure(); } for (let i = 0; i < 8; i++) emit(q.x, q.y + .5, q.z + .5, rr(-2, 2), rr(1, 3), rr(-1, 2), .7, 2.2, 2.2, 1.4, 0); cloud(q.x, q.y, q.z + .6, 0, .3, .2, .45, .3, 1.8, 0xffffff, .9, true); } });
}

/* =====================================================================
   ODŁAMKI (kawałki zęba): spadanie, powrót
   ===================================================================== */
function updateChunks(dt) {
  for (const ch of chunks.slice()) {
    if (ch.st === 'toss') { ch.tt += dt/ch.td; const k = Math.min(1, ch.tt); ch.x = lerp(ch.x0, ch.x1, k); ch.z = lerp(ch.z0, ch.z1, k); ch.y = lerp(ch.y0, ch.y1, k) + Math.sin(k*PI)*ch.th;
      ch.mesh.rotation.x += dt*9; ch.mesh.rotation.z += dt*5; ch.mesh.position.set(ch.x, ch.y, ch.z);
      if (k >= 1) { ch.st = 'ground'; ch.mesh.rotation.set(0, rr(-.5, .5), 0); DS.tink(); for (let i = 0; i < 3; i++) emit(ch.x, ch.y, ch.z, rr(-1, 1), rr(.5, 1.5), rr(-1, 1), .4, 1, .85, .9, 6); } }
    else if (ch.st === 'fall') { ch.vy -= 22*dt; ch.x += ch.vx*dt; ch.y += ch.vy*dt; ch.z += ch.vz*dt; ch.mesh.rotation.x += dt*4;
      if (ch.z > LAKE.z0 - .4) { ch.z = LAKE.z0 - .4; ch.vz = -Math.abs(ch.vz)*.3; }
      const gy = gumY(ch.x, ch.z) + .24; if (ch.y <= gy && ch.vy < 0) { ch.y = gy; ch.st = 'ground'; ch.mesh.rotation.set(0, rr(-.4, .4), 0); ch.vx = ch.vz = 0; }
      // nie wpadaj w ząb: odsuń przed ścianę
      for (const t of teeth) if (Math.abs(ch.x - t.cx) < TWW/2 + .3 && Math.abs(ch.z) < TDW/2 + .4 && ch.y < TOP_Y) { ch.z = TDW/2 + .9; }
      ch.mesh.position.set(ch.x, ch.y, ch.z); }
    else if (ch.st === 'ground') { ch.mesh.position.set(ch.x, ch.y + Math.sin(G.clock*4 + ch.x)*.04, ch.z); }
    else if (ch.st === 'back') { ch.bt += dt/.55; const k = Math.min(1, ch.bt); ch.x = lerp(ch.x0, ch.x1, k); ch.y = lerp(ch.y0, ch.y1, k) + Math.sin(k*PI)*3; ch.z = lerp(ch.z0, ch.z1, k); ch.mesh.position.set(ch.x, ch.y, ch.z); ch.mesh.rotation.y += dt*10;
      if (k >= 1) { const t = ch.t, kk = ch.dest; if (!t.mat[kk]) { t.mat[kk] = t.orig[kk]; t.hp[kk] = 1; t.dirty = true; t.pulpChecked = false; }
        for (let i = 0; i < 10; i++) emit(ch.x, ch.y, ch.z + .5, rr(-2, 2), rr(1, 3), rr(-1, 2), .5, .7, 1, .9, 3); killChunk(ch); } }
  }
}

/* =====================================================================
   SCENARIUSZ, PODPOWIEDZI, KONIEC ZMIANY
   ===================================================================== */
const brownLeft = () => teeth.reduce((s, t) => { for (let k = 0; k < TN; k++) { const m = t.mat[k]; if (m >= 1 && m <= 3 && t.hp[k] < .5) s++; } return s; }, 0);
const holesLeft = () => teeth.reduce((s, t) => { for (let k = 0; k < TN; k++) if (t.orig[k] && !t.mat[k]) s++; return s; }, 0);
const softLeft = () => teeth.reduce((s, t) => { for (let k = 0; k < TN; k++) if (t.mat[k] === MAT.SOFT) s++; return s; }, 0);
// czekanie na łobuza: jeśli go nie ma (wypstrykany, uciekł), przychodzi nowy; po WAIT_MAX s scenariusz i tak rusza dalej
const busy = b => !['fly', 'swim', 'gone'].includes(b.st) && !(b.wet >= 2);
const WAIT_NEED = { dig: () => bacts.some(busy) || 'digger', flick: () => bacts.some(busy) || 'digger', brush: () => bacts.some(busy) || 'digger',
  tower: () => towers.some(tw => !tw.dead && tw.levels > 0) || bacts.some(b => b.kind === 'builder' && busy(b)) || 'builder',
  uv: () => bacts.some(busy) || 'digger', machine: () => true };
const WAIT_MAX = 25;
const WAITS = { uv: () => (G.stunned || 0) > 0, machine: () => (G.machDown || 0) > 0, dig: () => G.lost > 0, rope: () => (G.ropes || 0) > 0 || !bacts.some(b => b.kind === 'climber' && (b.st === 'climb' || b.st === 'throw' || b.st === 'walk')), flick: () => G.flicks > 0, brush: () => G.brushHits > 0, tower: () => G.towersDown > 0, drilled: () => brownLeft() === 0, filled: () => holesLeft() === 0, cured: () => softLeft() === 0 };
const TUT = {
  flick: { say: 'Stuknij łobuza palcem!', tool: 'finger', at: () => { const b = bacts.find(b => b.st === 'carry') || bacts.find(b => b.st === 'work' || b.st === 'walk'); return b && V3(b.x, b.y + 1.2, b.z); } },
  brush: { say: 'Dużo ich! Weź szczoteczkę i szoruj ząbki — w tę i we w tę!', tool: 'brush', drag: true, at: () => { const b = bacts.find(b => b.st === 'work'); return b && V3(b.x, b.y + 1, b.z); } },
  tower: { say: 'Rusztowanie! Weź młotek i rozwal je!', tool: 'hammer', at: () => { const tw = towers.find(t => !t.dead); return tw && V3(tw.sp.x, TY + 2*tw.levels, tw.sp.z); } },
  rope: { say: 'Alpinista wspina się po linie! Stuknij linę, to ją przetniesz!', tool: 'finger', at: () => { const b = bacts.find(b => b.rope); return b && b.rope.userData.from.clone().lerp(b.rope.userData.to, .45); } },
  drill: { say: 'Weź wiertarkę i wywierć brązowe kostki. Trzymaj palec na dziurze!', tool: 'drill', at: () => cavityAt() },
  resin: { say: 'Teraz żywica! Trzymaj palec na dziurze, aż się zapełni.', tool: 'resin', at: () => cavityAt() },
  lamp: { say: 'Lampa! Świeć na niebieską plombę, aż zrobi się biała.', tool: 'lamp', at: () => cavityAt() },
  uv: { say: 'Ciemno! Weź lampę i poświeć na łobuza. Zaświeci się i zamrze — wtedy go pstryknij!', tool: 'lamp', drag: true, at: () => { const b = bacts.find(b => b.st === 'work') || bacts.find(busy); return b && V3(b.x, b.y + 1, b.z); } },
  dyn: { say: 'Dynamit! Stuknij go palcem, zanim wybuchnie!', tool: 'finger', at: () => dyns[0] && V3(dyns[0].x, dyns[0].y + .7, dyns[0].z) },
  machine: { say: 'Maszynę zatrzyma tylko młotek! Walnij ją kilka razy!', tool: 'hammer', at: () => { const mc = machines.find(m => m.st !== 'out' && m.st !== 'broken'); return mc && V3(mc.x, mc.kind === 'borer' ? 3 : 2, mc.z); } },
};
function cavityAt() { const t = G.cavT || teeth[2]; let best = null; for (let k = 0; k < TN; k++) { const m = t.mat[k]; if ((m >= 1 && m <= 3 && t.hp[k] < .5) || m === MAT.SOFT || (t.orig[k] && !m)) { const q = cellPos(t, k % TW, Math.floor(k/(TW*TD)), Math.floor(k/TW) % TD); if (!best || q.z > best.z) best = q; } } return best && V3(best.x, best.y, best.z + .6); }
function tut(key) { const d = TUT[key]; if (!d) return; G.tut = key; G.tutT = 0; say(d.say); }
function runScript() {
  const S = LV().script;
  while (G.script < S.length && S[G.script].t <= G.st && !G.wait) {
    const e = S[G.script++];
    if (e.cavity !== undefined) makeCavity(G.cavT = teeth[e.cavity]);
    if (e.say) say(e.say);
    if (e.spawn) { const n = e.n || 1; for (let i = 0; i < n; i++) after((e.gap || 1)*i/MODE().tempo + .01, () => { if (G.ending) return; const cs = candies.filter(c => c.landed);      // gdy leżą słodycze, większość łobuzów wykluwa się z nich
      spawnBact(e.spawn, cs.length && e.spawn !== 'truck' && rnd() < .7 ? { from: pick(cs) } : {}); }); }
    if (e.machine) { [].concat(e.machine).forEach((k, i) => after(.3 + i*2.5/MODE().tempo, () => { if (!G.ending) spawnMachine(k); })); }
    if (e.candy) { [].concat(e.candy).forEach((k, i) => after(.5 + i*1.4/MODE().tempo, () => dropCandy(k))); }   // candy: 'lizak' | ['cukierek', 'czekolada'] | 1 (losowy)
    if (e.tut) { if (e.tut === 'flick' || e.tut === 'brush') after(e.tut === 'flick' ? .8 : 3, () => tut(e.tut)); else if (e.tut === 'rope') G.ropeTut = 1; else if (e.tut !== 'hammer') tut(e.tut); }
    if (e.wait) { G.wait = e.wait; G.waitT = 0; }
  }
}
function checkWait(dt) {
  if (G.wait && WAITS[G.wait]()) { G.wait = null; G.tut = null; G.hint = null; DS.cure(); }
  else if (G.wait && WAIT_NEED[G.wait]) { G.waitT += dt; const need = WAIT_NEED[G.wait]();
    if (need !== true && G.clock > (G.needT || 0)) { G.needT = G.clock + 4; after(1, () => { if (G.wait && WAIT_NEED[G.wait]() !== true) spawnBact(need); }); }
    if (G.waitT > WAIT_MAX) G.wait = null; }      // tutorial (palec-podpowiedź) zostaje, ale czas i łobuzy idą dalej
  if (G.tut) { const d = TUT[G.tut]; G.tutT += dt;
    if (G.tutT > 11) { G.tutT = 0; say(d.say); }
    if (!G.wait && G.tutT > 30) { G.tut = null; G.hint = null; return; }
    const at = d.at();
    G.hint = G.tool !== d.tool ? { el: 'tool-' + d.tool } : at ? { world: at, drag: d.drag } : null;
    if (!G.wait && G.tut !== 'flick' && G.tut !== 'brush') { /* czekamy na zdarzenie wieży */ }
    if (G.tut === 'rope' && WAITS.rope() || G.tut === 'flick' && G.flicks > 0 || G.tut === 'brush' && G.brushHits > 0 || G.tut === 'dyn' && !dyns.length) { G.tut = null; G.hint = null; } }
}
function makeCavity(t) {      // dziura z przodu, nisko z lewej (widać ją z kamery): 4×4×4 kostki, brązowe ścianki (z dala od miazgi)
  const pit = []; for (let a = 3; a <= 6; a++) for (let b = 2; b <= 5; b++) for (let c = 10; c <= 13; c++) { const k = tIdx(a, b, c); if (t.mat[k]) { t.mat[k] = 0; t.hp[k] = 0; pit.push([a, b, c]); } }
  for (const [a, b, c] of pit) for (const [dx, dy, dz] of N6) { const m = cellAt(t, a + dx, b + dy, c + dz); if ((m === MAT.ENAMEL || m === MAT.DENTIN) && !N6.some(([ex, ey, ez]) => cellAt(t, a + dx + ex, b + dy + ey, c + dz + ez) === MAT.PULP)) { const k = tIdx(a + dx, b + dy, c + dz); t.hp[k] = Math.min(t.hp[k], rr(.15, .4)); } }
  t.dirty = true; t.pulpChecked = false;
}
function startShiftEnd() {
  G.ending = true; G.endT = G.clock; G.tut = null; G.hint = null; G.wait = null; DS.whistle(); banner('FAJRANT!', 'mint'); say('Lampa gaśnie — koniec zmiany! Łobuzy wracają do bazy.');
  for (const b of bacts.slice()) { if (['walk', 'work', 'idle', 'build', 'carry'].includes(b.st)) { dropLoad(b); goHome(b); } }
  for (const tr of trucks) if (tr.st === 'out' || tr.st === 'load') tr.st = 'home';
}
function finish() {
  G.ended = true; G.run = false; G.finT = 0; DS.stop(); for (const t of teeth) { t.shine = 999; } if (NIGHT) setNight(false);      // finał: świt, kamera odjeżdża, konfetti
  const h = teeth.reduce((s, t) => s + toothHealth(t), 0)/teeth.length, stars = h >= LV().stars[1] ? 3 : h >= LV().stars[0] ? 2 : 1, last = G.lv === LEVELS.length - 1;
  PROG[G.lv] = Math.max(PROG[G.lv] || 0, stars); saveProg(); SFX.win && SFX.win();
  $('endStars').innerHTML = [0, 1, 2].map(i => SVG.star(i < stars).replace('<svg', `<svg class="${i < stars ? 'on' : ''}"`)).join('');
  $('endTeeth').innerHTML = teeth.map(() => `<img src="${faceURL('shine')}" alt="">`).join('');
  $('endTitle').textContent = last ? 'Super dentysta!' : stars === 3 ? 'Zęby uratowane!' : 'Koniec zmiany!';
  $('endInfo').textContent = `Zęby zdrowe w ${Math.round(h*100)}% · wróciło kawałków: ${G.back} · brakuje kostek: ${missing()}`;
  $('bNext').hidden = last;
  updateTeeth(0);
  setTimeout(() => { $('end').hidden = false; $('hud').hidden = true; $('sub').hidden = true;
    lektor(stars === 3 ? 'Brawo! Ząbki są całe i błyszczą. Jesteś super dentystą!' : stars === 2 ? 'Dobra robota! Ząbki są prawie całe.' : 'Koniec zmiany! Łobuzy trochę nakopały, ale ząbki dalej się uśmiechają. Spróbuj jeszcze raz!', { pilne: 1 }); }, IS_TEST ? 0 : 3000);
}

/* =====================================================================
   HUD: zdrowie zębów, lampa-słońce (czas), wyniesione kostki, narzędzia, podpowiedź-palec
   ===================================================================== */
const SVG = {
  finger: '<svg viewBox="0 0 64 64"><path d="M22 30V9a5 5 0 0 1 10 0v17l3-1a5 5 0 0 1 6 3l1 1a5 5 0 0 1 6 3l1 1a5 5 0 0 1 7 4v10c0 9-6 15-15 15h-6c-6 0-10-3-13-8L13 41a5 5 0 0 1 8-6z" fill="#fff" stroke="#16384a" stroke-width="3" stroke-linejoin="round"/></svg>',
  star: on => `<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.3l-5.9 3.1 1.3-6.5L2.5 9.3l6.6-.8z" fill="${on ? '#ffcf2a' : '#cfe3e0'}" stroke="#16384a" stroke-width="1.6" stroke-linejoin="round"/></svg>`,
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2" fill="#7a8a90" stroke="#16384a" stroke-width="1.6"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="#16384a" stroke-width="2"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="5" height="16" rx="1.5" fill="#fff" stroke="#16384a" stroke-width="1.6"/><rect x="14" y="4" width="5" height="16" rx="1.5" fill="#fff" stroke="#16384a" stroke-width="1.6"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z" fill="#fff" stroke="#0d5048" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  again: '<svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.1-5" fill="none" stroke="#16384a" stroke-width="2.6" stroke-linecap="round"/><path d="M18.5 3v5h-5" fill="none" stroke="#16384a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  lamp: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><g stroke="#ffcf2a" stroke-width="3" stroke-linecap="round">' + [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i*Math.PI/4; return `<line x1="${20 + Math.cos(a)*13}" y1="${20 + Math.sin(a)*13}" x2="${20 + Math.cos(a)*18}" y2="${20 + Math.sin(a)*18}"/>`; }).join('') + '</g><circle cx="20" cy="20" r="10" fill="#fffbe0" stroke="#9aa7ad" stroke-width="3"/></svg>'),
};
const FACE_URL = {};
const faceURL = m => FACE_URL[m] || (FACE_URL[m] = faceTex(m).image.toDataURL());
const ICON = {};
function buildIcons() {
  const t = CREW.chunk(0xfdfcf6); ICON.chunk = ikonaModelu(t, { rx: .5, ry: .6 });
  ICON.finger = ikonaModelu(CREW.finger(), { rx: .2, ry: .5 }); ICON.brush = ikonaModelu(CREW.brush(), { rx: .6, ry: .9 }); ICON.hammer = ikonaModelu(CREW.hammer(), { ry: 1.2 });
  ICON.drill = ikonaModelu(CREW.drill(), { ry: -.9, rz: -.3 }); ICON.resin = ikonaModelu(CREW.syringe(), { ry: .4, rz: -.6 }); ICON.lamp = ikonaModelu(CREW.uvLamp(), { ry: .4, rz: -.5 });
  ICON.sweets = ikonaModelu(CREW.lollipop(), { ry: .3 }); ICON.excavator = ikonaModelu(CREW.excavator().g, { ry: -.6, rx: .15 }); ICON.borer = ikonaModelu(CREW.borer().g, { ry: .7, rx: .15 }); ICON.acid = ikonaModelu(CREW.acid().g, { ry: -.6, rx: .15 });
  for (const k of ['digger', 'builder', 'barrow', 'jack']) { const b = CREW.bact(k); CREW.anim(b, .3, 'idle', 0); CREW.mood(b, 'angry'); ICON[k] = ikonaModelu(b.g, { ry: -.45, rx: .12 }); }
}
buildIcons();
$('stolenIco').src = ICON.chunk; $('lampIco').src = SVG.lamp;
const DENTAL = ['drill', 'resin', 'lamp'];
function buildTools() {
  const html = ks => ks.map(k => `<button class="tool${k === G.tool ? ' sel' : ''}${DENTAL.includes(k) ? ' dent' : ''}" id="tool-${k}" data-k="${k}" aria-label="${TOOLS[k].name}"><img src="${ICON[k]}" alt=""></button>`).join('');
  $('toolsL').innerHTML = html(LV().tools.filter(k => !DENTAL.includes(k))); $('toolsR').innerHTML = html(LV().tools.filter(k => DENTAL.includes(k)));
  document.querySelectorAll('.tool').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); critAudioInit(); setTool(b.dataset.k); }));
}
function setTool(k) { if (G.tool === k) return; G.tool = k; ptr.down = false; document.querySelectorAll('.tool').forEach(b => b.classList.toggle('sel', b.dataset.k === k)); DS.pick(); }
function buildTeethBar() { $('teethBar').innerHTML = teeth.map((t, i) => `<div class="tf" id="tf${i}"><img alt=""><i><b></b></i></div>`).join(''); }
let hudT = 0;
function hud(dt) {
  if ((hudT -= dt) > 0) return; hudT = .25;
  const k = clamp(G.st/LV().len, 0, 1); hudStolen(); $('lampFill').style.width = k*100 + '%'; $('lampIco').style.left = k*100 + '%';
  teeth.forEach((t, i) => { const el = $('tf' + i); if (!el) return; const img = el.firstChild, m = t.moodShown === 'blink' ? 'happy' : t.moodShown || 'happy', u = faceURL(m); if (img.dataset.m !== m) { img.src = u; img.dataset.m = m; }
    const h = t.health ?? 1, bar = el.querySelector('b'); bar.style.width = Math.round(h*100) + '%'; bar.style.background = h > .85 ? '#5fe06a' : h > .6 ? '#ffcf2a' : '#ff7a50'; });
}
// licznik: ile kostek brakuje w zębach (leżące na ziemi też się liczą — wrócą dopiero po stuknięciu)
const missing = () => teeth.reduce((s, t) => { for (let k = 0; k < TN; k++) if (t.orig[k] && !t.mat[k]) s++; return s; }, 0);
function hudStolen() { $('stolenN').textContent = missing(); }
function placeHint() {
  const el = $('finger'); if (!G.hint || G.paused || !G.run) { el.hidden = true; return; } const h = G.hint; let X, Y;
  if (h.el) { const e = $(h.el); if (!e) { el.hidden = true; return; } const r = e.getBoundingClientRect(); X = r.left + r.width*.62; Y = r.top + r.height*.55; e.classList.add('pulse'); }
  else { const s = toScreen(h.world.x, h.world.y, h.world.z); X = s.X; Y = s.Y + toolOff(); document.querySelectorAll('.tool.pulse').forEach(b => b.classList.remove('pulse')); }
  el.hidden = false; el.classList.toggle('drag', !!h.drag && !h.el); el.style.left = X + 'px'; el.style.top = Y + 'px';
}

/* =====================================================================
   KAMERA: zęby na środku między kolumnami narzędzi
   ===================================================================== */
const CAM = { el: +Q.get('el') || 40, az: +Q.get('az') || 10, fov: +Q.get('fov') || 30 };
const ROW = [-1, 1].flatMap(sx => [-3.5, 3.5].flatMap(z => [TY - .5, TOP_Y].map(y => V3(sx*(1.5*TOOTH_P + 4.2), y, z))));   // narożniki rzędu zębów
// kamera z prawej-przodu (az): rząd zębów biegnie lekko w prawo w dół jak łuk dolnych zębów, z góry (el) widać czubki
const CONFETTI = [[2.2, .5, .7], [2.2, 1.8, .4], [.5, 1.9, 1.3], [.6, 1.3, 2.4], [1.9, .8, 2.2]];
let CAMK = 0;      // finał poziomu: 0..1 — kamera odjeżdża i lekko obiega szczękę
function fitCamera(resize) {
  const w = innerWidth, h = innerHeight; if (resize !== false) { renderer.setSize(w, h, false); if (POST) postSize(POST); } camera.aspect = w/h; camera.fov = CAM.fov; camera.clearViewOffset();
  const el = (CAM.el - 9*CAMK)*PI/180, az = (CAM.az + 16*CAMK)*PI/180, tgt = V3(0, TY + 1.2, 1.6), col = (Math.min(h*.155, 80) + 14)/w*2, padL = col, padR = G.run && LV().tools.some(k => DENTAL.includes(k)) ? col : .03;
  const place = d => { camera.position.set(tgt.x + Math.sin(az)*Math.cos(el)*d, tgt.y + Math.sin(el)*d, tgt.z + Math.cos(az)*Math.cos(el)*d); camera.lookAt(tgt); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); };
  const span = () => { let l = 9, r = -9, t = -9; for (const p of ROW) { const v = p.clone().project(camera); l = Math.min(l, v.x); r = Math.max(r, v.x); t = Math.max(t, v.y); } return { l, r, t, lake: V3(0, LAKE.y, LAKE.z0).project(camera).y }; };
  const TOPY = .78, LAKEY = -.8;   // czubki pod paskiem lampy, brzeg śliny nad dolną krawędzią (tam lądują pstryknięci)
  const fits = d => { place(d); const s = span(); return s.r - s.l <= 2 - padL - padR - .02 && s.t - s.lake <= TOPY - LAKEY; };   // pionowo kadr się przesuwa — liczy się tylko rozpiętość
  let lo = 10, hi = 200; for (let i = 0; i < 30; i++) { const m = (lo + hi)/2; if (fits(m)) hi = m; else lo = m; }
  place(hi*(1 + .2*CAMK));
  // przesuń kadr w poziomie: zęby na środku wolnego miejsca między kolumnami narzędzi
  const s = span(), dx = (s.l + s.r)/2 - (padL - padR)/2;
  camera.setViewOffset(w, h, dx*w/2, (TOPY - s.t)*h/2, w, h); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
addEventListener('resize', () => fitCamera()); fitCamera();

/* =====================================================================
   PĘTLA
   ===================================================================== */
function update(dt) {
  if (G.run && !G.paused) {
    G.clock += dt;
    if (!G.wait && !G.ending) G.st += dt*MODE().tempo;
    runScript(); checkWait(dt);
    for (const l of G.later.slice()) if (l.t <= G.clock) { G.later.splice(G.later.indexOf(l), 1); l.fn(); }
    for (const b of bacts.slice()) updateBact(b, dt);
    updateTowers(dt); updateChunks(dt); updateTrucks(dt); updateCandies(dt); updateDyns(dt); updateMachines(dt); updateTools(dt); updateTeeth(dt);
    if (!G.ending && G.st >= LV().len) startShiftEnd();
    if (G.ending && !G.ended && (G.clock - G.endT > 7 || (!bacts.length && !trucks.length && !machines.length))) finish();
    if (subT > 0 && (subT -= dt) <= 0) $('sub').hidden = true;
  } else if (!G.run) { G.clock += dt; updateTeeth(dt);
    if (G.ended && G.finT < 6) { G.finT += dt; CAMK = sstep(0, 2.6, G.finT); if (G.finT < 2.8) fitCamera(false);
      if (G.finT < 3.2) for (let i = 0; i < 3; i++) { const c = pick(CONFETTI); emit(rr(-22, 22), rr(13, 19), rr(-3, 9), rr(-1.5, 1.5), rr(-3, -.5), rr(-1, 1), rr(2, 3.2), c[0], c[1], c[2], 2.5); } } }
  const k = G.run || G.ended ? clamp(G.st/LV().len, 0, 1) : .35;
  updateMouth(W, dt, G.clock, k, camera, sun, (!G.ending || G.ended) && !NIGHT); if (NIGHT) sun.intensity = .16;
  { const uvOn = G.tool === 'lamp' && ptr.down && G.run, h = ptr.hit;      // światło narzędzia: w nocy latarka przy palcu (lampa UV — mocne, fioletowe), w dzień tylko poświata lampy UV
    if (h) toolLight.position.set(h.p.x, h.p.y + 3.2, h.p.z + 2.6); toolLight.color.setHex(uvOn ? 0xa890ff : 0xfff0d0);
    const want = uvOn ? (NIGHT ? 2.6 : 1) : NIGHT && G.run ? 1.15 : 0; toolLight.intensity += (want - toolLight.intensity)*Math.min(1, dt*10); }
  updateParticles(dt); updateClouds(dt); hud(dt); placeHint();
}
const _cam0 = V3();
function draw() {      // drgnięcie kamery po mocnym uderzeniu (G.shake 0..1, gaśnie w ~¼ s)
  const k = G.shake || 0; if (k > 0) { _cam0.copy(camera.position); camera.position.x += (Math.random() - .5)*k*.5; camera.position.y += (Math.random() - .5)*k*.5; }
  if (POST) postRender(POST, scene, camera); else renderer.render(scene, camera); if (k > 0) camera.position.copy(_cam0);
}
function frame(dt) { update(dt); G.shake = Math.max(0, (G.shake || 0) - dt*4); draw(); }
function setQuality(q) { QT = clamp(q, LITE ? 0 : 1, 3); const d = QUAL[QT]; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, d.pr));
  if (d.sh) { sun.shadow.mapSize.set(d.sh, d.sh); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } fitCamera(); }
// automat jakości: średnia z 90 klatek gry powyżej 1/42 s (po 2,5 s rozgrzewki) → poziom niżej; jedna zmiana na raz, w dół — nigdy w górę w trakcie gry
let last = performance.now(), fpsN = 0, fpsS = 0, fpsWarm = 0;
function autoQuality(raw) {
  if (LITE || QT <= 1 || Q.has('q') || !G.run || G.paused || raw > .25) { fpsN = fpsS = 0; fpsWarm = 0; return; }
  if ((fpsWarm += raw) < 2.5) return; fpsS += raw; if (++fpsN < 90) return;
  if (fpsS/fpsN > 1/42) { setQuality(QT - 1); fpsWarm = 0; } fpsN = fpsS = 0;
}
function loop(now) { const raw = (now - last)/1000, dt = Math.min(.05, raw); last = now; autoQuality(raw); frame(G.paused ? 0 : dt); requestAnimationFrame(loop); }

const cv = $('c');
cv.addEventListener('pointerdown', e => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (_) {} onDown(e.clientX, e.clientY); });
cv.addEventListener('pointermove', e => { onMove(e.clientX, e.clientY); });
addEventListener('pointerup', onUp); addEventListener('pointercancel', onUp);

function clearLevel() {
  for (const b of bacts.slice()) removeBact(b); for (const ch of chunks.slice()) killChunk(ch); for (const tw of towers.slice()) { scene.remove(tw.g); tw.sp.tower = null; } towers.length = 0;
  for (const tr of trucks) scene.remove(tr.m.g); trucks.length = 0; for (const c of candies) scene.remove(c.g); candies.length = 0; for (const d of debris) scene.remove(d.o); debris.length = 0; for (const mc of machines.slice()) removeMachine(mc); for (const d of dyns) scene.remove(d.g); dyns.length = 0;
  for (const t of teeth) { for (let k = 0; k < TN; k++) { t.mat[k] = t.orig[k]; t.hp[k] = t.orig[k] ? 1 : 0; t.cure[k] = 0; t.crk[k] = 0; } t.dirty = true; t.pulpChecked = false; t.pulp = false; t.shine = 0; t.hurtT = 0; t.spots.forEach(s => { s.who = null; s.tower = null; }); }
  DS.stop();
}
function startGame(lv) {
  critAudioInit(); goFS(); if (typeof lv === 'number') G.lv = lv;
  clearLevel(); CAMK = 0;
  Object.assign(G, { said: {}, defused: 0, stunned: 0, machDown: 0, bossDown: false, shake: 0, mEng: 0, boreOn: 0, st: 0, run: true, paused: false, ended: false, ending: false, script: 0, wait: null, waitT: 0, lost: 0, later: [], stolen: 0, back: 0, flicks: 0, brushHits: 0, towersDown: 0, hint: null, tut: null, firstTower: false, ropeTut: 0, ropes: 0, needT: 0, drilled: 0, candyDone: 0, tool: 'finger' });
  $('menu').hidden = $('end').hidden = $('pause').hidden = true; $('hud').hidden = false; buildTools(); buildTeethBar(); hudStolen(); hudT = 0; fitCamera();
  setNight(!!LV().night); G.hatchSaid = false;
  banner(`${G.lv + 1}. ${LV().name}`);
  if (G.lv === 1) G.towerTut = true;
}
// w poziomie 2 pierwsze rusztowanie uruchamia samouczek młotka (addLevel → tut('tower'))
const PROG = (() => { try { return JSON.parse(localStorage.getItem('mikrodoktor-postep')) || []; } catch (e) { return []; } })();
if (Q.has('wszystkie')) LEVELS.forEach((d, i) => PROG[i] = PROG[i] || 1);
function saveProg() { try { localStorage.setItem('mikrodoktor-postep', JSON.stringify(PROG)); } catch (e) {} }
const lvOpen = i => i === 0 || (PROG[i - 1] || 0) > 0;
function showMenu() {
  clearLevel(); setNight(false); CAMK = 0; G.run = false; G.ended = false; G.paused = false; G.st = 0; fitCamera(); $('end').hidden = $('pause').hidden = $('hud').hidden = true; $('menu').hidden = false; $('sub').hidden = true;
  if (window.speechSynthesis) speechSynthesis.cancel();
  $('crew').innerHTML = ['digger', 'builder', 'jack', 'barrow'].map(k => `<img src="${ICON[k]}" alt="">`).join('');
  $('levels').innerHTML = LEVELS.map((d, i) => `<button class="lvl${lvOpen(i) ? '' : ' locked'}" data-i="${i}" aria-label="Poziom ${i + 1}: ${d.name}"><img src="${ICON[d.icon]}" alt=""><b>${i + 1}</b><em>${d.name}</em>` +
    `<span class="st">${[0, 1, 2].map(k => SVG.star(k < (PROG[i] || 0))).join('')}</span>${lvOpen(i) ? '' : `<span class="lk">${SVG.lock}</span>`}</button>`).join('');
  $('levels').querySelectorAll('.lvl').forEach(b => b.addEventListener('click', e => { e.preventDefault(); const i = +b.dataset.i; critAudioInit(); if (!lvOpen(i)) { DS.ouch(); return; } startGame(i); }));
}
showMenu();
tap('bPause', () => { G.paused = true; $('pause').hidden = false; DS.stop(); if (window.speechSynthesis) speechSynthesis.cancel(); });
tap('bResume', () => { G.paused = false; $('pause').hidden = true; });
tap('bAgain', () => startGame()); tap('bRestart', () => startGame()); tap('bNext', () => startGame(Math.min(LEVELS.length - 1, G.lv + 1)));
const sndIcons = () => { for (const id of ['bSnd', 'bSnd2']) $(id).innerHTML = G.muted ? SVG_IKONY.cisza : SVG_IKONY.glos; };
function modeBtn() { $('bMode').innerHTML = `<span class="${G.adult ? '' : 'on'}">Dziecko</span><span class="${G.adult ? 'on' : ''}">Dorosły</span>`; }
tap('bMode', () => { G.adult = !G.adult; try { localStorage.setItem('mikrodoktor-dorosly', G.adult ? '1' : '0'); } catch (e) {} modeBtn(); critAudioInit(); DS.tink(); });
modeBtn();
const toggleSnd = () => { G.muted = !G.muted; try { localStorage.setItem('mikrodoktor-cisza', G.muted ? '1' : '0'); } catch (e) {} lektorWl(!G.muted); if (AU.master) AU.master.gain.value = G.muted ? 0 : .8; sndIcons(); };
tap('bSnd', toggleSnd); tap('bSnd2', toggleSnd); lektorWl(!G.muted);
tap('bHome', showMenu); tap('bHome2', showMenu); tap('bGames', () => { location.href = '../'; }); tap('pathGut', () => { location.href = '../brzuszek/'; }); tap('pathLungs', () => { location.href = '../brzuszek/?trasa=pluca'; });
$('bGames').innerHTML = $('bHome').innerHTML = $('bHome2').innerHTML = SVG_IKONY.dom; $('bPause').innerHTML = SVG.pause; $('bResume').innerHTML = SVG.play;
$('bAgain').innerHTML = $('bRestart').innerHTML = SVG.again; $('bNext').innerHTML = SVG_IKONY.dalej; $('finger').innerHTML = SVG.finger; sndIcons();
if (Q.has('poziom') && !IS_TEST) startGame(G.lv);

if (IS_TEST) { window.TEST = { acidAt, machines, spawnMachine, hitMachine, tunnelCells, vehicles, roadFree, cloud, dyns, defuse, boom, dropCandy, G, TOOL3, poseTool, bacts, cutRope, nearRope, chunks, towers, trucks, candies, teeth, LEVELS, startGame, spawnBact, flick, bonk, sendBack, setTool, onDown, onMove, onUp, toScreen, worldAt, brushAt, hurtTower, collapse, hitTruck, dropCandy, makeCavity,
  brownLeft, holesLeft, softLeft, camera, scene, drillAt, resinAt, lampAt, toothHealth, cellPos, showMenu, finish, PROG,
  step(sec, dt = 1/30) { for (let t = 0; t < sec; t += dt) update(dt); hudT = 0; hud(1); },
  render() { draw(); }, setQuality, POST, QUAL }; draw(); }
else requestAnimationFrame(loop);
