'use strict';
// Kuweta Augiasza — sprzątanie kuwety w czasie kociarmageddonu. Łopatką zgarniasz grudki i kupy do kosza, kubkiem dosypujesz żwirek,
// laser i saszetka odciągają koty. Koty stoją w kolejce i miauczą, sikają obok, gdy czekają za długo albo gdy w kuwecie jest brudno.
// Smrodometr pełny → przegrana (poziom „Łatwy” w menu: smród rośnie wolniej). Na koniec: „CZYSTO!”… i Czoko wskakuje sikać.
// ?test — bez pętli rAF (TEST.step(s), TEST.render(), TEST.robot — automatyczne sprzątanie); ?lite — słaba grafika; ?poziom=3; ?wszystkie
if (!window.THREE) { $('err').style.display = 'grid'; $('menu').hidden = true; throw new Error('brak three.js'); }

const Q = new URLSearchParams(location.search), IS_TEST = Q.has('test');
const V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const pick = a => a[Math.floor(rnd()*a.length)];
seed = 909;

/* =====================================================================
   RENDERER, SCENA, ŚWIATŁO
   ===================================================================== */
const GL_NAME = (() => { try { const g = document.createElement('canvas').getContext('webgl'), e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; } catch (e) { return ''; } })();
const LITE = !Q.has('hq') && (Q.has('lite') || /swiftshader|llvmpipe|software/i.test(GL_NAME));
const renderer = new T.WebGLRenderer({ canvas: $('c'), antialias: !LITE, powerPreference: 'high-performance' });
renderer.setPixelRatio(LITE ? (IS_TEST ? 1 : .6) : Math.min(devicePixelRatio || 1, 1.75));
renderer.shadowMap.enabled = !LITE; renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(); scene.background = new T.Color(0xf3e3c8);
const camera = new T.PerspectiveCamera(30, 1, .3, 200); scene.add(camera);
const hemi = new T.HemisphereLight(0xfff6e8, 0x8a6a48, .62); scene.add(hemi);
const sun = new T.DirectionalLight(0xfff0d6, .72); sun.position.set(-5, 11, 6); sun.castShadow = !LITE; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7, near: 1, far: 40 }); sun.shadow.bias = -.0008; scene.add(sun, sun.target);
const fillL = new T.DirectionalLight(0xd8e8ff, .25); fillL.position.set(6, 5, 3); scene.add(fillL);
ZOO.cfg.cast = !LITE;
particlesInit(scene, LITE ? 500 : 1100);

/* =====================================================================
   POKÓJ: podłoga z desek, ściana z tapetą w łapki, okno, drzwi do przedpokoju (stąd przychodzą koty)
   ===================================================================== */
const M = {
  floor: lam(0xffffff, { map: tex(256, 256, (g, w, h) => { for (let r = 0; r < 8; r++) { g.fillStyle = ['#d9a868', '#cf9c5c', '#e0b274', '#c9955a'][r % 4]; g.fillRect(0, r*32, w, 32);
      g.fillStyle = 'rgba(90,55,20,.5)'; g.fillRect(0, r*32, w, 2); const off = (r*97) % w; g.fillRect(off, r*32, 2, 32); g.fillRect((off + 140) % w, r*32, 2, 32);
      for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(120,75,30,.18)'; g.fillRect(Math.random()*w, r*32 + 4 + Math.random()*24, 30 + Math.random()*60, 1.5); } } }, 6, 6) }),
  wall: lam(0xffffff, { map: tex(256, 256, (g, w, h) => { g.fillStyle = '#bfe3d6'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x, 0, 12, h); }
      g.fillStyle = 'rgba(70,130,110,.35)'; for (let i = 0; i < 8; i++) { const x = (i % 4)*64 + 32 + (i > 3 ? 32 : 0), y = i > 3 ? 190 : 70; g.beginPath(); g.ellipse(x, y, 9, 11, 0, 0, 7); g.fill(); for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x - 11 + k*7.3, y - 14 - (k % 3 ? 3 : 0), 4.5, 0, 7); g.fill(); } } }, 6, 1.4) }),
  base: lam(0xfff6e6), frame: lam(0xfffaf0), door: lam(0xc98a4a), hall: lam(0x6a5440), glass: new T.MeshBasicMaterial({ color: 0x9fd6f2 }), sky2: new T.MeshBasicMaterial({ color: 0xcfeefc }),
  cloud: new T.MeshBasicMaterial({ color: 0xffffff }), curtain: lam(0xff9a8a), stink: null,
};
const room = new T.Group(); scene.add(room);
const WALL_Z = -4.1;
{
  const fl = mesh(new T.PlaneGeometry(40, 20), M.floor, 0, 0, 2, room); fl.rotation.x = -PI/2; fl.receiveShadow = true;
  const wl = mesh(new T.PlaneGeometry(40, 7), M.wall, 0, 3.5, WALL_Z, room); wl.receiveShadow = true;
  box(40, .22, .06, M.base, 0, .11, WALL_Z + .03, room);
}
let doorX = 4;
const winG = new T.Group(); room.add(winG);
function buildWindowDoor(W) {
  winG.clear(); doorX = W/2 + 2.4;
  // okno (z lewej): rama, niebo, chmurka, firanki
  const wx = -W/2 - .2, wy = 2.2;
  box(2.1, 1.6, .05, M.sky2, wx, wy, WALL_Z + .02, winG); ell(.35, .16, .02, M.cloud, wx - .3, wy + .3, WALL_Z + .05, winG); ell(.25, .12, .02, M.cloud, wx + .05, wy + .35, WALL_Z + .05, winG);
  for (const [w, h, x, y] of [[2.3, .12, 0, .86], [2.3, .16, 0, -.86], [.12, 1.7, -1.1, 0], [.12, 1.7, 1.1, 0], [.06, 1.6, 0, 0], [2.1, .06, 0, 0]]) box(w, h, .1, M.frame, wx + x, wy + y, WALL_Z + .05, winG);
  for (const s of [-1, 1]) { const c = box(.4, 1.9, .06, M.curtain, wx + s*1.25, wy, WALL_Z + .12, winG); c.castShadow = false; }
  // drzwi (z prawej): ciemny przedpokój, uchylone skrzydło
  box(1.3, 2.3, .03, M.hall, doorX, 1.15, WALL_Z + .01, winG);
  for (const [w, h, x, y] of [[.12, 2.42, -.71, 1.21], [.12, 2.42, .71, 1.21], [1.54, .12, 0, 2.42]]) box(w, h, .12, M.frame, doorX + x, y, WALL_Z + .05, winG);
  const dr = new T.Group(); dr.position.set(doorX + .65, 0, WALL_Z + .05); dr.rotation.y = -1.25; winG.add(dr); box(1.28, 2.28, .06, M.door, -.64, 1.14, 0, dr); ell(.05, .05, .05, P3.M.brass, -1.15, 1.05, .06, dr);
  winG.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
}

/* =====================================================================
   POZIOM: kuweta, żwirek (siatka wysokości), kosz, miski, drapak, doniczka, kapcie, dywanik, rozsypany żwirek na podłodze
   ===================================================================== */
const lvG = new T.Group(); scene.add(lvG);
const BF = .065, LD = .27;               // dno wnętrza kuwety i grubość warstwy żwirku przy poziomie 1
const LF = { nx: 0, nz: 0, W: 2, D: 2, h: null, mesh: null, dirty: false };
const SPOT = {};                          // miejsca: kosz, miski, kapcie, doniczka, dywanik, wejście
let floorDots = null;                     // { cv, g, tex, x0, z0, w, d }
let binG = null, plantG = null, boxG = null;

function buildLevel(L) {
  lvG.clear(); const [W, D] = L.box; LF.W = W; LF.D = D; buildWindowDoor(W);
  boxG = P3.litterBox(W, D, L.col, L.wood); lvG.add(boxG);
  LF.nx = Math.round(W*11) + 1; LF.nz = Math.round(D*11) + 1; LF.h = new Float32Array(LF.nx*LF.nz).fill(L.lit);
  for (let i = 0; i < LF.h.length; i++) LF.h[i] += (rnd() - .5)*.06;
  LF.mesh = P3.litterMesh(W, D, LF.nx, LF.nz); lvG.add(LF.mesh); LF.noise = new Float32Array(LF.h.length).map(() => .93 + rnd()*.1); LF.dirty = true; lfApply();
  SPOT.bin = { x: -W/2 - 1.15, z: .35 }; SPOT.entry = { x: W/2 + .6, z: .2 };
  SPOT.bowl = { x: -W/2 + .2, z: -D/2 - 1.25 }; SPOT.water = { x: -W/2 - .55, z: -D/2 - 1.35 };
  SPOT.slip = { x: -W/2 - .55, z: D/2 + .75 }; SPOT.plant = { x: W/2 + 1.25, z: -D/2 - 1.2 }; SPOT.rug = { x: .3, z: D/2 + .95 };
  binG = P3.bin(); binG.position.set(SPOT.bin.x, 0, SPOT.bin.z); binG.rotation.y = .3; binG.scale.setScalar(.8); lvG.add(binG);
  const sk = P3.sack(); sk.position.set(-W/2 - 1.35, 0, -D/2 - .55); sk.rotation.y = .5; lvG.add(sk);
  const b1 = P3.bowl(true); b1.position.set(SPOT.bowl.x, 0, SPOT.bowl.z); lvG.add(b1); const b2 = P3.bowl(false); b2.position.set(SPOT.water.x, 0, SPOT.water.z); lvG.add(b2);
  const ct = P3.catTree(); ct.position.set(-W/2 - 2.6, 0, -D/2 - 1.1); ct.rotation.y = .4; lvG.add(ct);
  plantG = P3.plant(); plantG.position.set(SPOT.plant.x + .35, 0, SPOT.plant.z - .3); lvG.add(plantG);
  const sl = P3.slippers(); sl.position.set(SPOT.slip.x - .2, 0, SPOT.slip.z + .1); sl.rotation.y = -.4; lvG.add(sl);
  lvG.add(Object.assign(P3.rug(2.6, 1.1), {}).translateX(SPOT.rug.x).translateY(-SPOT.rug.z));   // dywanik obrócony (rotation.x) — y planszy to −z świata
  // rozsypany żwirek na podłodze: przezroczyste płótno nad deskami
  const fw = W + 7, fd = D + 4.6, cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512*fd/fw);
  const tx = new T.CanvasTexture(cv), pl = new T.Mesh(new T.PlaneGeometry(fw, fd), new T.MeshLambertMaterial({ map: tx, transparent: true, depthWrite: false }));
  pl.rotation.x = -PI/2; pl.position.set(0, .006, 0); pl.renderOrder = 1; pl.receiveShadow = true; lvG.add(pl);
  floorDots = { cv, g: cv.getContext('2d'), tex: tx, w: fw, d: fd, dirty: false, n: 0 };
  lvG.traverse(o => { if (o.isMesh && !o.material.transparent && o !== pl) { o.castShadow = !LITE; o.receiveShadow = true; } });
  // kolejka: miejsca od kuwety w stronę drzwi; miejsca odpoczynku
  QSPOTS.length = 0; [[.95, .4], [1.8, -.15], [2.45, -.95], [2.95, -1.85], [3.65, -.35], [3.65, .7], [3.9, -1.4], [3.55, -2.7], [4.45, .1], [4.6, -1], [4.7, -2.1], [5.2, .9], [5.4, -.2]].forEach(([x, z]) => QSPOTS.push({ x: W/2 + x, z }));
  LOUNGE.length = 0; [[-W/2 - .7, -D/2 - .8, 'loaf'], [-.5, -D/2 - .85, 'sleep'], [.6, -D/2 - .8, 'groom'], [W/2 - .3, -D/2 - .9, 'sit'], [-1.5, -D/2 - 1.5, 'loaf'], [.1, -D/2 - 1.55, 'sleep'],
    [W/2 + .5, -D/2 - .5, 'loaf'], [-W/2 - 1.9, -D/2 - .3, 'sleep'], [W/2 + 1.5, -D/2 - 1.6, 'sit'], [1.3, -D/2 - 1.6, 'groom'], [-W/2 - .2, -D/2 - 1.6, 'sit'], [-W/2 - 1.6, D/2 + .2, 'groom']]
    .forEach(([x, z, p]) => LOUNGE.push({ x, z, pose: p, who: null }));
  SLOTS.length = 0; for (let i = 0; i < L.cap; i++) SLOTS.push({ x: -W/2 + (i + .5)*W/L.cap, z: (i % 2 ? -.12 : .12)*D, who: null });
}
const QSPOTS = [], LOUNGE = [], SLOTS = [];

// ---------- żwirek: siatka wysokości (0 = dno, 1 = pełno); lfApply przenosi ją na wierzchołki
function lfI(i, j) { return j*LF.nx + i; }
function lfAt(x, z) { const fx = clamp((x + LF.W/2)/LF.W*(LF.nx - 1), 0, LF.nx - 1.001), fz = clamp((z + LF.D/2)/LF.D*(LF.nz - 1), 0, LF.nz - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, h = LF.h;
  return (h[lfI(i, j)]*(1 - u) + h[lfI(i + 1, j)]*u)*(1 - v) + (h[lfI(i, j + 1)]*(1 - u) + h[lfI(i + 1, j + 1)]*u)*v; }
const lfY = l => l < .025 ? .045 : BF + l*LD;
const surfY = (x, z) => lfY(lfAt(x, z));
const inBoxXZ = (x, z, m = 0) => Math.abs(x) < LF.W/2 - m && Math.abs(z) < LF.D/2 - m;
function lfEach(x, z, r, fn) { const sx = (LF.nx - 1)/LF.W, sz = (LF.nz - 1)/LF.D, ci = (x + LF.W/2)*sx, cj = (z + LF.D/2)*sz, ri = Math.ceil(r*sx), rj = Math.ceil(r*sz);
  for (let j = Math.max(0, Math.floor(cj - rj)); j <= Math.min(LF.nz - 1, Math.ceil(cj + rj)); j++) for (let i = Math.max(0, Math.floor(ci - ri)); i <= Math.min(LF.nx - 1, Math.ceil(ci + ri)); i++) {
    const d = Math.hypot((i - ci)/sx, (j - cj)/sz); if (d < r) fn(lfI(i, j), 1 - d/r, i, j); } }
function lfAdd(x, z, r, amt) { lfEach(x, z, r, (k, f) => { LF.h[k] = Math.min(1.12, LF.h[k] + amt*(.4 + .6*f)); }); LF.dirty = true; }
// grzebanie: dołek w (x, z), żwirek ląduje w wale za kotem (kierunek ang) i częściowo wylatuje z kuwety (kick 0..1) → zwraca ilość wyrzuconą
function lfDig(x, z, r, amt, ang, kick) {
  let took = 0; lfEach(x, z, r, (k, f) => { const d = Math.min(LF.h[k], amt*f); LF.h[k] -= d; took += d; });
  const kx = x + Math.cos(ang)*r*1.5, kz = z + Math.sin(ang)*r*1.5, back = took*(1 - kick), n = []; lfEach(kx, kz, r*.9, (k, f) => n.push([k, f]));
  const sum = n.reduce((s, q) => s + q[1], 0) || 1; for (const [k, f] of n) LF.h[k] = Math.min(1.15, LF.h[k] + back*f/sum);
  LF.dirty = true; return took*kick;
}
function lfSmooth(x, z, r, k) { const avg = []; lfEach(x, z, r, (q) => avg.push(LF.h[q])); const m = avg.reduce((a, b) => a + b, 0)/(avg.length || 1); lfEach(x, z, r, (q, f) => { LF.h[q] += (m - LF.h[q])*k*f; }); LF.dirty = true; }
function lfMean() { let s = 0; for (const v of LF.h) s += v; return s/LF.h.length; }
function lfApply() {
  if (!LF.dirty) return; LF.dirty = false; const geo = LF.mesh.geometry, p = geo.attributes.position, c = geo.attributes.color;
  const wets = items.filter(i => i.inBox && !i.carried && (i.k === 'pud' || i.k === 'wet')).map(i => [i.x, i.z, i.k === 'pud' ? .62 : .22, i.k === 'pud' ? 1 : .4]);
  const deeps = items.filter(i => i.deep > 0 && !i.carried).map(i => [i.x, i.z, .3]);   // nad zakopanym: ciemniejsza, brązowawa górka
  for (let k = 0; k < LF.h.length; k++) { const l = LF.h[k]; p.setY(k, lfY(l)); let sh = (l < .025 ? .8 : .62 + .38*Math.min(1, l/.4))*LF.noise[k], wy = 0;   // dołki wyraźnie ciemniejsze
    if (wets.length) { const x = -LF.W/2 + (k % LF.nx)/(LF.nx - 1)*LF.W, z = -LF.D/2 + Math.floor(k/LF.nx)/(LF.nz - 1)*LF.D; for (const [wx, wz, r, a] of wets) { const d = Math.hypot(x - wx, z - wz); if (d < r) wy = Math.max(wy, a*(1 - d/r)); } }
    let dp = 0; if (deeps.length) { const x = -LF.W/2 + (k % LF.nx)/(LF.nx - 1)*LF.W, z = -LF.D/2 + Math.floor(k/LF.nx)/(LF.nz - 1)*LF.D; for (const [dx, dz, r] of deeps) { const d = Math.hypot(x - dx, z - dz); if (d < r) dp = Math.max(dp, 1 - d/r); } }
    dp = Math.min(1, dp*1.6)*.5; c.setXYZ(k, sh*(1 - wy*.04)*(1 - dp*.35), sh*(1 - wy*.22)*(1 - dp*.45), sh*(1 - wy*.85)*(1 - dp*.6)); }   // zmoczony żwirek wokół siusiu i kałuży: żółty
  p.needsUpdate = true; c.needsUpdate = true; geo.computeVertexNormals();
}
// rozsypany żwirek na podłodze (kropki na płótnie)
function spill(x, z, n) {
  if (!floorDots) return; const F = floorDots, g = F.g, sx = F.cv.width/F.w, sz = F.cv.height/F.d;
  for (let i = 0; i < n; i++) { const a = rnd()*6.283, r = Math.sqrt(rnd())*.7, px = (x + Math.cos(a)*r + F.w/2)*sx, pz = (z + Math.sin(a)*r*.7 + F.d/2)*sz; g.fillStyle = ['#ddd4bd', '#cbbf9f', '#ece5d3', '#bfb291'][i % 4]; g.beginPath(); g.arc(px, pz, rr(.8, 1.7), 0, 7); g.fill(); }
  F.dirty = true; F.n += n; G.mess += n;
}

/* =====================================================================
   STAN GRY
   ===================================================================== */
const G = { lv: 0, t: 0, clock: 0, run: false, paused: false, phase: 'menu', easy: false, tool: 'scoop', smell: 0, smAcc: 0, smT: 0, overT: 0, cleaned: 0, mess: 0, cd: {}, hoseN: 0,
  laser: null, food: null, hose: null, muted: false, firsts: new Set(), later: [], hint: null, stars: 0, endT: 0 };
try { G.muted = localStorage.getItem('kuweta-cisza') === '1'; G.easy = localStorage.getItem('kuweta-latwy') !== '0'; } catch (e) {}
AU.muted = () => G.muted;
const LV = () => LEVELS[G.lv];
const cats = [], items = [];
function after(s, fn) { G.later.push({ t: G.clock + s, fn }); }
const DIFF = () => G.easy ? { smellK: 4.6, patK: 1.6, needK: 1.25, cap: 5, pick: .36, overHold: 5, laser: 8, food: 9, guard: 6 } : { smellK: 7.5, patK: 1, needK: .9, cap: 3, pick: .29, overHold: 3, laser: 6, food: 7, guard: 9 };

/* =====================================================================
   EKRAN: dymki, napisy, baner, palec-podpowiedź
   ===================================================================== */
function toScreen(x, y, z) { const v = V3(x, y, z).project(camera); return { X: (v.x + 1)/2*innerWidth, Y: (1 - v.y)/2*innerHeight, ok: v.z < 1 }; }
const bubTimes = [];
function bubble(txt, x, y, z, cls, col, low) { const now = G.clock; while (bubTimes.length && now - bubTimes[0] > 1.1) bubTimes.shift(); if (low && bubTimes.length >= 2) return; bubTimes.push(now); const s = toScreen(x, y, z); s.X = clamp(s.X, 70, innerWidth - 70); s.Y = clamp(s.Y, 60, innerHeight - 40); komiksDymek($('fx'), txt, s.X, s.Y, cls || '', col); }
function banner(txt, cls) { const d = document.createElement('div'); d.className = 'banner ' + (cls || ''); d.textContent = txt; $('fx').append(d); setTimeout(() => d.remove(), 2600); }
let subT = 0;
function say(txt, sec, voice) { $('sub').textContent = txt; $('sub').hidden = false; subT = sec || 4; if (voice) lektor(txt); }
function hint(target, tag) { G.hint = target ? { target, tag } : null; }
const SVG = {
  finger: '<svg viewBox="0 0 64 64"><path d="M22 30V9a5 5 0 0 1 10 0v17l3-1a5 5 0 0 1 6 3l1 1a5 5 0 0 1 6 3l1 1a5 5 0 0 1 7 4v10c0 9-6 15-15 15h-6c-6 0-10-3-13-8L13 41a5 5 0 0 1 8-6z" fill="#fff" stroke="#3b2a17" stroke-width="3" stroke-linejoin="round"/></svg>',
  star: on => `<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.3l-5.9 3.1 1.3-6.5L2.5 9.3l6.6-.8z" fill="${on ? '#ffd23f' : '#d8c8a8'}" stroke="#3b2a17" stroke-width="1.6" stroke-linejoin="round"/></svg>`,
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2" fill="#8a7a6a" stroke="#3b2a17" stroke-width="1.6"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="#3b2a17" stroke-width="2"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="5" height="16" rx="1.5" fill="#fff" stroke="#3b2a17" stroke-width="1.6"/><rect x="14" y="4" width="5" height="16" rx="1.5" fill="#fff" stroke="#3b2a17" stroke-width="1.6"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z" fill="#fff" stroke="#7a1e10" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  again: '<svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.1-5" fill="none" stroke="#3b2a17" stroke-width="2.6" stroke-linecap="round"/><path d="M18.5 3v5h-5" fill="none" stroke="#3b2a17" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
function placeHint() {
  const el = $('finger'); if (!G.hint || G.paused) { el.hidden = true; return; } const t = G.hint.target; let X, Y;
  if (t.el) { const r = $(t.el).getBoundingClientRect(); X = r.left + r.width/2; Y = r.top + r.height*.55; } else { const s = toScreen(t.x, t.y || .3, t.z); X = s.X; Y = s.Y; }
  el.hidden = false; el.style.left = X + 'px'; el.style.top = Y + 'px';
}

/* =====================================================================
   NIECZYSTOŚCI: mokra plama → grudka, kałuża na dnie, kupki, siusiu na podłodze
   ===================================================================== */
const SMELL = { wet: .6, clump: .4, bigclump: .75, pud: 1.7, poo: 1.3, logs: .55, mega: 2.4, fpee: 2.2 };
const WEIGHT = { clump: 1, bigclump: 2, poo: 1, logs: 1, mega: 2, fpee: 2 };
let stinkTex = null;
function stinkSprite() {
  stinkTex = stinkTex || tex(64, 96, (g, w, h) => { g.strokeStyle = 'rgba(110,190,40,.95)'; g.lineWidth = 6; g.lineCap = 'round'; for (const x of [14, 32, 50]) { g.beginPath(); for (let y = 90; y > 6; y -= 4) g.lineTo(x + Math.sin(y/9 + x)*7, y); g.stroke(); } });
  const s = new T.Sprite(new T.SpriteMaterial({ map: stinkTex, transparent: true, depthWrite: false, opacity: .7 })); s.scale.set(.32, .48, 1); s.renderOrder = 6; return s;
}
function addItem(k, x, z, o) {
  o = o || {}; const inBox = o.inBox !== undefined ? o.inBox : inBoxXZ(x, z, .03);
  if (inBox) { x = clamp(x, -LF.W/2 + .12, LF.W/2 - .12); z = clamp(z, -LF.D/2 + .12, LF.D/2 - .12); }
  let g;
  if (k === 'wet') g = P3.wetSpot(.17); else if (k === 'pud') g = P3.puddle(.36); else if (k === 'fpee') g = P3.puddle(.34);
  else if (k === 'clump' || k === 'bigclump') g = P3.clump(k === 'bigclump'); else g = P3.poop(k === 'mega' ? 'mega' : k === 'logs' ? 'logs' : 'swirl', k !== 'logs');
  g.rotation.y = rnd()*6.28; if (k === 'wet') g.rotation.set(-PI/2, 0, 0);
  const it = { k, x, z, g, inBox, t: 0, cov: 0, carried: false, smell: SMELL[k], st: null, from: o.from };
  if (k === 'poo' || k === 'mega' || k === 'fpee' || k === 'pud') { it.st = stinkSprite(); scene.add(it.st); }
  if (k === 'pud') {          // kałuża na dnie: rozchodzące się kręgi i ikonka kubka (czym to naprawić)
    it.rip = new T.Mesh(new T.RingGeometry(.8, 1, 32), new T.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, depthWrite: false })); it.rip.rotation.x = -PI/2; it.rip.renderOrder = 4; scene.add(it.rip);
    it.cupS = new T.Sprite(new T.SpriteMaterial({ map: cupTex(), depthTest: false })); it.cupS.scale.set(.42, .42, 1); it.cupS.renderOrder = 30; scene.add(it.cupS); }
  if (k === 'pud' || k === 'wet') LF.dirty = true;
  scene.add(g); items.push(it); placeItem(it); return it;
}
let cupT = null;
function cupTex() {          // dymek-podpowiedź nad kałużą: niebieski kubek sypiący żwirek (rysowany od razu, bez wczytywania)
  return cupT || (cupT = tex(128, 128, g => { g.fillStyle = '#fff'; g.strokeStyle = '#3b2a17'; g.lineWidth = 6; g.beginPath(); g.arc(64, 58, 50, 0, 7); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(52, 104); g.lineTo(64, 122); g.lineTo(74, 104); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.fillRect(50, 96, 26, 10);
    g.save(); g.translate(58, 52); g.rotate(-.7); g.fillStyle = '#46b4ff'; g.beginPath(); g.moveTo(-22, -26); g.lineTo(22, -26); g.lineTo(18, 24); g.lineTo(-18, 24); g.closePath(); g.fill(); g.lineWidth = 4; g.stroke();
    g.fillStyle = '#e9e2d0'; g.fillRect(-20, -26, 40, 9); g.restore();
    g.fillStyle = '#d6ccb2'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(80 + (i % 3)*5 + i, 62 + i*4, 3.2, 0, 7); g.fill(); } }));
}
// głęboko zakopane (Normalny): nie widać, zostaje górka, słaby smród i muchy — trzeba pogrzebać łopatką w tym miejscu
function buryDeep(it) { it.deep = 1; G.deepN = (G.deepN || 0) + 1; lfAdd(it.x, it.z, .3, .22); LF.dirty = true; if (!it.st) { it.st = stinkSprite(); scene.add(it.st); }
  if (!G.firsts.has('deep')) { G.firsts.add('deep'); after(1, () => { say('Zakopane głęboko! Pogrzeb łopatką tam, gdzie górka i smród.', 5, true); hint({ x: it.x, y: .6, z: it.z }, 'deep'); }); } }
function placeItem(it) { const y = it.inBox ? (it.k === 'pud' ? Math.max(.055, surfY(it.x, it.z) - .01) : surfY(it.x, it.z)) : 0; it.g.position.set(it.x, y - it.cov*.12 - (it.deep || 0)*.24 + (it.k === 'wet' ? .008 : 0), it.z); it.g.visible = !(it.deep > .7); if (it.st) it.st.position.set(it.x, y + .55, it.z); }
function removeItem(it) { const i = items.indexOf(it); if (i >= 0) items.splice(i, 1); if (it.g.parent) it.g.parent.remove(it.g); if (it.st) scene.remove(it.st); if (it.rip) scene.remove(it.rip, it.cupS); if (it.k === 'pud' || it.k === 'wet') LF.dirty = true; }
const smellOf = it => it.carried ? 0 : it.smell*(it.inBox || it.k === 'fpee' ? 1 : 1.5)*(1 - it.cov*.5);
function updateItems(dt) {
  for (const it of items.slice()) {
    if (it.carried) continue; it.t += dt;
    if (it.k === 'wet' && it.t > 1.6) { removeItem(it); const c = addItem('clump', it.x, it.z, { inBox: true }); c.g.scale.setScalar(.2); c.grow = 0; continue; }
    if (it.k === 'pud' && it.poured > .5 && lfAt(it.x, it.z) > .3) { removeItem(it); addItem('bigclump', it.x, it.z, { inBox: true }); if (!G.firsts.has('fixpud')) { G.firsts.add('fixpud'); bubble('Grudka!', it.x, .5, it.z, 'small'); } continue; }
    if (it.grow !== undefined && it.grow < 1) { it.grow = Math.min(1, it.grow + dt*4); it.g.scale.setScalar(.2 + .8*it.grow); }
    placeItem(it);
    if (it.rip) { const ph = (G.clock*.8 + it.x) % 1; it.rip.position.set(it.x, it.g.position.y + .02, it.z); it.rip.scale.setScalar(.12 + ph*.42); it.rip.material.opacity = (1 - ph)*.8;
      it.cupS.position.set(it.x, .75 + Math.sin(G.clock*4 + it.z)*.06, it.z); it.cupS.visible = LV().tools.includes('cup') && G.tool !== 'cup'; it.cupS.material.rotation = Math.sin(G.clock*3)*.25; }
    if (it.st) { it.st.material.opacity = (.35 + .3*Math.sin(G.clock*3 + it.x*5))*(1 - it.cov*.6); it.st.position.y += Math.sin(G.clock*2 + it.z)*.04; }
    if (it.inBox && it.k !== 'pud' && it.k !== 'wet' && lfAt(it.x, it.z) < .02 && it.k === 'clump') it.k = 'clump';
  }
}

/* =====================================================================
   KOTY
   ===================================================================== */
const BUB = {
  ask: ['Miau?', 'Miau!', 'Mrau?', 'Kolejka!', 'Długo jeszcze?'], angry: ['MIAU!', 'MIAU!!', 'Szybciej!', 'Ja pierwszy!', 'Muszę!'], yell: ['MIAAAAU!!!', 'NIE WYTRZYMAM!', 'MIAAAU!!', 'SIKU!!!'],
  happy: ['Mrrr', 'Mrau!', 'Mruu…'], sad: ['Miaaaau…', 'Fuj!'],
};
let catId = 0; const meowTimes = [];
function makeCat(key) {
  const d = CATDEF[key], coat = key === 'kitten' ? KITTEN_COATS[catId % KITTEN_COATS.length] : d.coat, a = PETS.cat(coat, { fat: d.fat, kid: d.kid, fur: LITE ? 0 : LV().cats.length > 8 ? 2 : 4 });
  const w = new T.Group(), roll = new T.Group(); roll.add(a.root); a.root.position.x = -a.cx; w.add(roll);
  const k = 1.05*d.size/a.dims.h*(d.kid ? 1.25 : 1); w.scale.setScalar(k);
  const c = { id: catId++, key, d, a, w, roll, x: doorX, z: WALL_Z + .3, y: 0, ang: -PI/2, st: 'away', stT: 0, need: 0, pat: 1, slot: null, path: [], spd: 1.3, meowT: rr(1, 3), taps: 0, swipeCD: 0, hissCD: 0,
    name: d.name + (key === 'kitten' ? '' : ''), len: k*a.dims.len, visits: 0, lounge: null, hop: null, act: null, bubbleCD: 0 };
  a.hit.forEach(m => m.userData.cat = c);
  c.shadow = new T.Mesh(SHADOW_G, SHADOW_M); c.shadow.rotation.x = -PI/2; c.shadow.scale.set(c.len*.75, c.len*.42, 1); c.shadow.renderOrder = 1; scene.add(c.shadow);
  c.bar = makeBladder(); scene.add(c.bar);
  w.position.set(c.x, 0, c.z); scene.add(w); cats.push(c); return c;
}
function removeCat(c) { scene.remove(c.w, c.shadow, c.bar); const i = cats.indexOf(c); if (i >= 0) cats.splice(i, 1); }
function setState(c, st, t) { c.st = st; c.stT = t || 0; c.act = null; }
// trasa po podłodze dookoła kuwety (prostokąt z marginesem)
function segHits(x1, z1, x2, z2) { const RX = LF.W/2 + .5, RZ = LF.D/2 + .5; for (let i = 1; i < 12; i++) { const t = i/12, x = x1 + (x2 - x1)*t, z = z1 + (z2 - z1)*t; if (Math.abs(x) < RX && Math.abs(z) < RZ) return true; } return false; }
function route(c, x, z) {
  if (!segHits(c.x, c.z, x, z)) return [{ x, z }];
  const RX = LF.W/2 + .62, RZ = LF.D/2 + .62, cs = [[RX, RZ], [-RX, RZ], [RX, -RZ], [-RX, -RZ]].map(([a, b]) => ({ x: a, z: b }));
  let best = null, bl = 1e9;
  for (const p of cs) if (!segHits(c.x, c.z, p.x, p.z) && !segHits(p.x, p.z, x, z)) { const l = dist2(c.x, c.z, p.x, p.z) + dist2(p.x, p.z, x, z); if (l < bl) { bl = l; best = [p, { x, z }]; } }
  if (best) return best;
  for (const p of cs) for (const q of cs) if (p !== q && !segHits(c.x, c.z, p.x, p.z) && !segHits(p.x, p.z, q.x, q.z) && !segHits(q.x, q.z, x, z)) { const l = dist2(c.x, c.z, p.x, p.z) + dist2(p.x, p.z, q.x, q.z) + dist2(q.x, q.z, x, z); if (l < bl) { bl = l; best = [p, q, { x, z }]; } }
  return best || [{ x, z }];
}
function goTo(c, x, z, spd) { c.path = route(c, x, z); c.spd = spd || 1.3; c.dest = { x, z }; }
function walk(c, dt) {           // → true, gdy doszedł
  if (!c.path.length) { c.a.moving = false; return true; }
  const p = c.path[0], dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), s = c.spd*dt;
  if (d <= s + .01) { c.x = p.x; c.z = p.z; c.path.shift(); } else { c.x += dx/d*s; c.z += dz/d*s; turnTo(c, Math.atan2(dz, dx), dt*8); }
  c.a.moving = true; c.a.gait = (c.d.kid ? 13 : 10)*(c.spd > 2 ? 1.7 : 1); c.a.tailUp = c.spd > 2 ? .4 : .85;
  if (!c.path.length) { c.a.moving = false; return true; } return false;
}
function turnTo(c, ang, k) { let d = ang - c.ang; while (d > PI) d -= 2*PI; while (d < -PI) d += 2*PI; c.ang += d*Math.min(1, k); }
function meow(c, mood, txt) {
  if (c.bubbleCD > 0 && mood !== 'yell') return; c.bubbleCD = 1.2;
  const now = G.clock; while (meowTimes.length && now - meowTimes[0] > 1) meowTimes.shift();
  if (meowTimes.length < 3 || mood === 'yell' || txt) { meowTimes.push(now); MIAUS.meow({ size: c.d.voice, mood: mood === 'yell' ? 'yell' : mood, len: mood === 'yell' ? 1.2 : 1 }); }
  if (!txt && mood !== 'yell') return;   // poczekalnia: samo miauczenie, dymek tylko gdy ważne (wrzask przed wpadką, tekst sytuacji)
  const h = .95*c.d.size + (c.inBox ? .3 : 0); bubble(txt || pick(BUB[mood] || BUB.ask), c.x, h, c.z, mood === 'yell' ? '' : 'small', mood === 'yell' ? '#ff4d3a' : mood === 'happy' ? '#7dff6a' : undefined);
}
const busy = c => ['hopIn', 'hopOut', 'do', 'gagDo'].includes(c.st);
const inBoxSt = c => ['sniff', 'dig', 'turn', 'do', 'bury', 'roll', 'guard', 'hopIn', 'gagIn', 'gagDo', 'gagFake', 'hiss'].includes(c.st);
const queue = () => cats.filter(c => c.st === 'queue' || c.st === 'toQueue').sort((a, b) => a.qn - b.qn);
let qCounter = 0;
function joinQueue(c) { c.qn = qCounter++; setState(c, 'toQueue'); c.pat = 1; freeLounge(c); }
function freeLounge(c) { if (c.lounge) { c.lounge.who = null; c.lounge = null; } }
function freeSlot(c) { if (c.slot) { c.slot.who = null; c.slot = null; } }
function goLounge(c) {
  freeLounge(c); if (!c.inBox) freeSlot(c); const free = LOUNGE.filter(s => !s.who); const n = c.d.need, D = DIFF();
  c.need = rr(n[0], n[1])*D.needK*(LV().needK || 1)*(G.phase === 'play' ? 1 : 99);
  if (!free.length) { setState(c, 'exit'); goTo(c, doorX, WALL_Z + .35, 1.4); return; }
  free.sort((a, b) => dist2(a.x, a.z, c.x, c.z) - dist2(b.x, b.z, c.x, c.z)); const s = free[Math.floor(rnd()*Math.min(3, free.length))];
  s.who = c; c.lounge = s; setState(c, 'toLounge'); goTo(c, s.x, s.z, 1.3);
}
function enterBox(c, slot) {
  slot.who = c; c.slot = slot; freeLounge(c); c.inBox = true;
  const sp = boxSpot(c, slot), from = { x: c.x, z: c.z, y: 0 }, to = { x: sp.x, z: sp.z, y: surfY(sp.x, sp.z) - .02 };
  c.hop = { from, to, t: 0, dur: .55 }; setState(c, 'hopIn'); turnTo(c, Math.atan2(to.z - from.z, to.x - from.x), 1); c.a.moving = false;
  ZOO.pose(c.a, 'pounce', 10);
}
// miejsce w kuwecie: losowe w części kuwety tego kota, z dala od nieczystości; Siuśka szuka najświeższego żwirku
// pierwsze wejście nowego kota w tym poziomie: imię w dymku i jedno zdanie, co wyprawia
function introCat(c) {
  const L = LV(), prev = G.lv ? LEVELS[G.lv - 1].cats : [];
  if (G.introduced.has(c.key) || (prev.includes(c.key) && G.lv)) return; G.introduced.add(c.key);
  bubble(c.key === 'kitten' ? 'KOCIĘTA!' : c.d.name.toUpperCase() + '!', c.x, 1.4, c.z, 'big', '#3ad1ff'); say(c.d.name + ': ' + c.d.about, 5, true);
}
function boxSpot(c, slot) {
  if (c.d.kind === 'spot') {   // Plamka: zawsze tam, gdzie już sikała (albo gdzie najmniej żwirku) — dołek do dna, kałuża
    let T0 = c.lastPee; if (!T0) { let mi = 0; LF.h.forEach((v, i) => { if (v < LF.h[mi]) mi = i; }); T0 = { x: -LF.W/2 + (mi % LF.nx)/(LF.nx - 1)*LF.W, z: -LF.D/2 + Math.floor(mi/LF.nx)/(LF.nz - 1)*LF.D }; }
    const tx = clamp(T0.x, -LF.W/2 + .3, LF.W/2 - .3), tz = clamp(T0.z, -LF.D/2 + .3, LF.D/2 - .3), d = .26*c.d.size;
    for (let i = 0; i < 12; i++) { const an = rnd()*2*PI, x = tx - Math.cos(an)*d, z = tz - Math.sin(an)*d; if (inBoxXZ(x, z, .25)) { c.spotAng = an; return { x, z }; } }
    c.spotAng = Math.atan2(tz, tx) + PI; return { x: tx - Math.cos(c.spotAng)*d, z: tz - Math.sin(c.spotAng)*d };
  }
  const n = SLOTS.length, sw = LF.W/n, x0 = slot.x - sw/2 + .38, x1 = slot.x + sw/2 - .38, zm = LF.D/2 - .38; let best = null, bs = -1e9;
  for (let i = 0; i < 14; i++) { const x = x1 > x0 ? rr(x0, x1) : slot.x, z = rr(-zm, zm);
    let near = 9; for (const it of items) if (it.inBox && !it.carried) near = Math.min(near, dist2(it.x, it.z, x, z));
    const sc = Math.min(near, 1)*(c.d.kind === 'pee' ? .5 : 1) + (c.d.kind === 'pee' ? lfAt(x, z)*3 : 0) + rnd()*.6;
    if (sc > bs) { bs = sc; best = { x, z }; } }
  return best;
}
function exitBox(c, then) {
  const W = LF.W, D = LF.D, outs = [{ x: W/2 + .55, z: clamp(c.z, -D/2 + .2, D/2 - .2) }, { x: clamp(c.x, -W/2 + .3, W/2 - .3), z: D/2 + .55 }, { x: clamp(c.x, -W/2 + .3, W/2 - .3), z: -D/2 - .55 }, { x: -W/2 - .55, z: clamp(c.z, -D/2 + .2, D/2 - .2) }];
  outs.sort((a, b) => dist2(a.x, a.z, c.x, c.z) - dist2(b.x, b.z, c.x, c.z)); const to = outs[0];
  c.hop = { from: { x: c.x, z: c.z, y: c.y }, to: { x: to.x, z: to.z, y: 0 }, t: 0, dur: .5, then }; freeSlot(c); setState(c, 'hopOut'); c.roll.rotation.x = 0; c.a.lie = 0;
  turnTo(c, Math.atan2(to.z - c.z, to.x - c.x), 1); ZOO.pose(c.a, 'pounce', 10);
}
// skąd kot wskakuje: z boku kolejki najczęściej, ale też z przodu, z tyłu i od strony kosza (obchodzi kuwetę dookoła)
function entryPt(p, side) {
  const W = LF.W, D = LF.D, r = rnd(); side = side || (r < .34 ? 'r' : r < .6 ? 'f' : r < .86 ? 'b' : 'l');
  const px = clamp(p.x + rr(-.3, .3), -W/2 + .35, W/2 - .35), pz = clamp(p.z, -D/2 + .3, D/2 - .3);
  return side === 'r' ? { x: W/2 + .6, z: pz } : side === 'l' ? { x: -W/2 - .6, z: clamp(pz, -D/2 + .3, -.1) } : side === 'f' ? { x: px, z: D/2 + .6 } : { x: px, z: -D/2 - .6 };
}
function rearPt(c, d) { return { x: c.x - Math.cos(c.ang)*d, z: c.z - Math.sin(c.ang)*d }; }
function frontPt(c, d) { return { x: c.x + Math.cos(c.ang)*d, z: c.z + Math.sin(c.ang)*d }; }
// brud w kuwecie (koty nie wchodzą powyżej limitu): małe kupki kociąt i połówki grudek za pół, świeże siusiu się nie liczy
const DIRT_W = { pud: 2, mega: 2, bigclump: 1.5, poo: 1, logs: .5, clump: 1 };
const dirtyCount = () => items.filter(i => i.inBox && !i.carried && i.k !== 'wet').reduce((s, i) => s + (i.half ? .5 : DIRT_W[i.k] || 1), 0);
const dirtyLimit = () => G.easy ? 11 : 8;

function doBusiness(c) {           // siusiu albo kupka w punkcie za kotem
  const d = c.d, rp = rearPt(c, .26*c.d.size), miss = d.kind === 'miss';
  let P = rp; if (miss) { P = { x: c.x, z: LF.D/2 + .3 }; }
  const pee = rnd() < d.pee; if (pee && !miss) c.lastPee = { x: P.x, z: P.z };
  if (d.kind === 'spot' && c.lastPee && c.visits && !G.firsts.has('spotTip')) { G.firsts.add('spotTip'); bubble('Znowu tu!', c.x, 1.2, c.z, '', '#ff7ae0'); }
  if (pee) {
    MIAUS.pee(1.6); c.act = { pee: 1 };
    if (d.kind === 'pee') after(1.1, () => { if (c.st !== 'do') return; const q = { x: P.x + rr(-.3, .3), z: P.z + rr(-.25, .25) }; addItem(lfAt(q.x, q.z) < .2 && LV().tools.includes('cup') ? 'pud' : 'wet', q.x, q.z, { inBox: true }); MIAUS.pee(1.2); });
    if (miss) { addItem('fpee', P.x, P.z, { inBox: false, from: c }); bubble('PUDŁO!', P.x, .5, P.z, '', '#ff7ae0'); }
    else if (lfAt(P.x, P.z) < .2 && LV().tools.includes('cup')) { addItem('pud', P.x, P.z, { inBox: true, from: c }); if (!G.firsts.has('pud')) { G.firsts.add('pud'); tipPud(P); } }
    else addItem('wet', P.x, P.z, { inBox: true, from: c });
    for (let i = 0; i < 16; i++) emit(P.x, .15, P.z, rr(-.3, .3), rr(.2, .8), rr(-.3, .3), .5, .95, .82, .25, 4);
  } else {
    const k = d.kind === 'kitten' ? 'logs' : d.fat ? 'mega' : 'poo';
    if (k === 'logs') { for (let i = 0; i < 2; i++) { const q = { x: P.x + rr(-.35, .35), z: P.z + rr(-.3, .3) }; addItem('logs', q.x, q.z, { from: c }); } }
    else addItem(k, P.x, P.z, { inBox: miss ? false : undefined, from: c });
    MIAUS.plop(k === 'mega'); if (d.fat) { after(.4, () => MIAUS.fart()); bubble('PRRRT!', c.x, 1, c.z, 'big', '#7dff6a'); }
    if (miss) bubble('PUDŁO!', P.x, .5, P.z, '', '#ff7ae0');
    if (!G.firsts.has('poo') && G.lv === 0) { G.firsts.add('poo'); after(1.5, () => say('Kupa! Ją też łopatką do kosza.', 4, true)); }
  }
  if (pee && !miss && d.kind !== 'pee' && rnd() < .3) after(.9, () => { if (c.st !== 'do') return; const q = rearPt(c, .3*d.size); addItem(d.kind === 'kitten' ? 'logs' : d.fat ? 'mega' : 'poo', q.x + rr(-.1, .1), q.z + rr(-.1, .1)); MIAUS.plop(); bubble('Plum!', c.x, .9, c.z, 'small'); });
  c.visits++;
}
function tipPud(P) { say('Kałuża na dnie! Za mało żwirku. Dosyp kubkiem, zrobi się grudka.', 5, true); if (LV().tools.includes('cup')) hint({ el: 'tool-cup' }, 'cup'); }

function updateCat(c, dt) {
  const a = c.a, D = DIFF(); c.stT += dt; c.bubbleCD -= dt; c.swipeCD -= dt; c.hissCD -= dt;
  a.puff = Math.max(0, a.puff - dt*.8);
  switch (c.st) {
    case 'away': if (c.stT > c.wait) { c.x = doorX; c.z = WALL_Z + .3; joinQueue(c); if (G.lv === 0 && !c.visits) after(.3, () => meow(c, 'ask', 'Miau!')); } break;
    case 'toQueue': case 'queue': {
      const q = queue(), i = q.indexOf(c), sp = QSPOTS[Math.min(i, QSPOTS.length - 1)];
      if (c.st === 'toQueue' || dist2(c.dest ? c.dest.x : 0, c.dest ? c.dest.z : 0, sp.x, sp.z) > .05) { if (!c.dest || dist2(c.dest.x, c.dest.z, sp.x, sp.z) > .05) goTo(c, sp.x + (i >= QSPOTS.length ? rr(-.3, .3) : 0), sp.z, 1.4); c.st = 'queue'; }
      const there = walk(c, dt);
      if (there) { turnTo(c, Math.atan2(-sp.z + .2, -LF.W/2 - sp.x + 1), dt*3); ZOO.pose(a, c.pat < .35 ? 'beg' && PETS.POSES.beg : PETS.POSES.sit, 6); a.tailUp = .3 + c.pat*.5; }
      else ZOO.pose(a, null);
      if (G.phase !== 'play') { if (there) ZOO.pose(a, PETS.POSES.loaf, 4); break; }
      // cierpliwość: czoło kolejki traci szybciej
      c.pat -= dt/(c.d.pat*D.patK)*(i === 0 ? 1 : .55)*(G.food ? 0 : 1);
      if ((c.meowT -= dt) <= 0) { const m = c.pat > .6 ? 'ask' : c.pat > .3 ? 'angry' : 'yell'; c.meowT = m === 'ask' ? rr(4, 7) : m === 'angry' ? rr(2.5, 4) : rr(1.4, 2.2); meow(c, m); if (m === 'yell') { a.jumpT = .6; } }
      if (c.pat <= 0) { accident(c); break; }
      if (i === 0 && there) { const slot = SLOTS.find(s => !s.who); if (slot) {
        if (dirtyCount() >= dirtyLimit()) { if (c.stT > 1.5) { meow(c, 'sad', pick(['Fuj! Brudno!', 'Tu? NIGDY!', 'Bleee!'])); SFX.yuck(); accident(c); } }
        else { const e = entryPt(slot); setState(c, 'toEntry'); goTo(c, e.x, e.z, 1.5); c.want = slot; slot.who = c; c.slot = slot; } } }
      break; }
    case 'toEntry': if (walk(c, dt)) { if (c.want.who && c.want.who !== c) { joinQueueFront(c); } else enterBox(c, c.want); } break;
    case 'hopIn': case 'hopOut': case 'gagIn': {
      const h = c.hop; h.t += dt/h.dur; const t = Math.min(1, h.t);
      c.x = lerp(h.from.x, h.to.x, t); c.z = lerp(h.from.z, h.to.z, t); c.y = lerp(h.from.y, h.to.y, t) + Math.sin(t*PI)*.62;
      if (t >= 1) { c.y = h.to.y; ZOO.pose(a, null);
        if (c.st === 'hopOut') { c.inBox = false; c.y = 0; if (h.then) h.then(); else goLounge(c); }
        else if (c.st === 'gagIn' && c.gag === 'fake') { setState(c, 'gagFake'); c.ang = rr(-PI, PI); meow(c, 'ask'); }
        else if (c.st === 'gagIn') { setState(c, 'gagDo'); c.ang = c.gag === 'crew' ? rr(-PI, PI) : PI/2 + .3; ZOO.pose(a, PETS.POSES.squat, 6); const poo = c.gag === 'crew' && rnd() < .5;
          if (!poo) MIAUS.pee(c.gag === 'crew' ? 1.2 : 2.4);
          after(.4, () => { const P = rearPt(c, .25*c.d.size); if (poo) { addItem(c.d.kid ? 'logs' : 'poo', P.x, P.z, { inBox: true }); MIAUS.plop(); } else addItem('wet', P.x, P.z, { inBox: true });
            if (c.gag !== 'crew' || !G.gagDone) bubble(c.gag === 'crew' ? 'KOCIARMAGEDDON!' : 'Psssssss…', c.gag === 'crew' ? 0 : c.x, 1.2, c.gag === 'crew' ? 0 : c.z, 'big', '#ffd23f');
            gagPunch(c.gag === 'crew' ? '…wszyscy naraz?!' : '…no nie!', 'red'); }); }
        else { c.ang = c.d.kind === 'spot' && c.spotAng !== undefined ? c.spotAng : rr(-PI, PI); for (let i = 0; i < 10; i++) emit(c.x, .3, c.z, rr(-1, 1), rr(.5, 1.5), rr(-1, 1), .5, .9, .88, .8, 6); MIAUS.dig(); introCat(c);
          if (c.d.kind === 'guard') { setState(c, 'guard'); c.taps = 0; ZOO.pose(a, PETS.POSES.sit, 6); meow(c, 'angry', 'Moja kuweta!'); }
          else setState(c, 'sniff'); } }
      break; }
    case 'sniff': c.y = surfY(c.x, c.z) - .02; ZOO.pose(a, { head: -.5, crouch: .05 }, 5); turnTo(c, c.ang + Math.sin(c.stT*3)*.4, dt*2);
      if (c.stT > .8) { setState(c, 'dig'); c.digA = c.ang; } break;
    case 'dig': {
      c.y = surfY(c.x, c.z) - .02; const f = frontPt(c, .24*c.d.size), sp = Math.sin(c.stT*14);
      ZOO.pose(a, Object.assign({}, PETS.POSES.dig, { paw: sp > 0 ? 1.3 : 0, legF: .3 + sp*.35 }), 14);
      if (((c.stT*7) | 0) !== c.digK) { c.digK = (c.stT*7) | 0;
        const kick = c.d.kind === 'dig' ? .5 : .08, amt = c.d.kind === 'pee' ? .02 : c.d.kind === 'dig' ? .06 : c.d.kind === 'spot' ? .045 : .03, back = c.ang + PI;
        const out = lfDig(f.x, f.z, .2*c.d.size, amt, back, kick);
        if (c.stT % .5 < .15) MIAUS.dig();
        for (let i = 0; i < (kick > .3 ? 6 : 2); i++) emit(c.x, .35, c.z, Math.cos(back)*rr(1, 3) + rr(-.6, .6), rr(1.2, 2.6), Math.sin(back)*rr(1, 3) + rr(-.6, .6), .8, .9, .87, .78, 9);
        if (out > .001) { const n = Math.round(out*160), dx = Math.cos(back), dz = Math.sin(back), ex = LF.W/2 + .1, ez = LF.D/2 + .1;
          const tx = Math.abs(dx)/ex > Math.abs(dz)/ez ? ex/Math.abs(dx) : ez/Math.abs(dz), lx0 = c.x + dx*tx, lz0 = c.z + dz*tx, o = rr(.2, .9);
          const lx = Math.abs(lx0) >= ex - .01 ? Math.sign(lx0)*(ex + o) : lx0 + rr(-.6, .6), lz = Math.abs(lx0) >= ex - .01 ? lz0 + rr(-.6, .6) : Math.sign(lz0)*(ez + o*.8);
          spill(lx, lz, n); if (c.d.kind === 'dig' && !G.firsts.has('kopek')) { G.firsts.add('kopek'); bubble('KOPU KOPU!', c.x, 1.1, c.z, '', '#ffd23f'); } } }
      if (c.stT > c.d.dig) { setState(c, 'turn'); c.digPt = f; c.turnFrom = c.ang;
        if (c.d.kind === 'miss') { c.toX = clamp(c.x, -LF.W/2 + .3, LF.W/2 - .3); c.toZ = LF.D/2 - .12; c.turnTo = -PI/2; } else c.turnTo = c.ang + PI; }
      break; }
    case 'turn': { const t = Math.min(1, c.stT/.45); c.ang = lerp(c.turnFrom, c.turnTo, t); a.moving = t < 1; ZOO.pose(a, null);
      if (c.toX !== undefined) { c.x = lerp(c.x, c.toX, t*.3); c.z = lerp(c.z, c.toZ, t*.3); }
      c.y = surfY(c.x, c.z) - .02;
      if (t >= 1) { a.moving = false; if (c.toX !== undefined) { c.x = c.toX; c.z = c.toZ; c.toX = undefined; } setState(c, 'do'); ZOO.pose(a, PETS.POSES.squat, 6); a.tailUp = 1; } break; }
    case 'do': c.y = surfY(c.x, c.z) - .02 - .03; a.tailUp = 1;
      if (!c.act && c.stT > .35) doBusiness(c);
      if (c.d.kind === 'pee' && c.stT > 1.3) { turnTo(c, PI/2, dt*5); if (!c.stared) { c.stared = 1; bubble(pick(['Co się patrzysz?', 'Gapisz się?', 'No co?!']), c.x, 1.3, c.z, 'small', '#ff7ae0'); } }   // Siuśka patrzy ci w oczy
      if (c.stT > (c.d.kind === 'pee' ? 2.9 : 2.1)) { c.stared = 0; setState(c, 'bury'); c.ang += PI; ZOO.pose(a, null); } break;
    case 'bury': { c.y = surfY(c.x, c.z) - .02; if (!c.act) c.act = 1, c.deepB = !G.easy && G.lv > 0 && G.phase === 'play' && rnd() < (LV().deep || .35); const sp = Math.sin(c.stT*12); ZOO.pose(a, Object.assign({}, PETS.POSES.dig, { paw: sp > 0 ? 1.4 : 0 }), 14);
      if (c.stT < .1 && c.d.kind === 'fat') { setState(c, 'leave'); break; }
      if (((c.stT*5) | 0) !== c.digK) { c.digK = (c.stT*5) | 0; MIAUS.dig();
        if (c.d.kind !== 'miss') { const f = frontPt(c, .3*c.d.size); lfDig(c.x + Math.cos(c.ang)*.05, c.z + Math.sin(c.ang)*.05, .18, .03, c.ang, 0);
          for (const it of items) if (it.inBox && !it.carried && (it.k === 'poo' || it.k === 'logs' || it.k === 'mega' || (c.deepB && (it.k === 'clump' || it.k === 'bigclump'))) && dist2(it.x, it.z, f.x, f.z) < .4) {
            it.cov = Math.min(1, it.cov + .25); if (c.deepB && it.cov >= 1 && !it.deep && !it.half) buryDeep(it); } }
        else if (!c.airDone) { c.airDone = 1; bubble('zakopuję… powietrze', c.x, 1.1, c.z, 'small'); } }
      if (c.stT > 1.5) setState(c, c.d.kind === 'roll' ? 'roll' : 'leave'); break; }
    case 'roll': { c.y = surfY(c.x, c.z) - .1; const ph = c.stT*4.5; c.roll.rotation.x = Math.sin(ph)*1.6; a.moving = true; a.gait = 6; a.tailUp = .5;
      if (c.stT < .05) { meow(c, 'happy', 'Tarzanko!'); after(.6, MIAUS.purrMeow); }
      c.x = clamp(c.x + Math.cos(ph*.5)*dt*.3, -LF.W/2 + .3, LF.W/2 - .3);
      if (((c.stT*3) | 0) !== c.digK) { c.digK = (c.stT*3) | 0; lfSmooth(c.x, c.z, .45, .5); for (let i = 0; i < 4; i++) emit(c.x, .35, c.z, rr(-1, 1), rr(.5, 1.2), rr(-1, 1), .6, .9, .88, .8, 6);
        for (const it of items.slice()) if (it.inBox && !it.carried && (it.k === 'clump' || it.k === 'bigclump') && !it.half && dist2(it.x, it.z, c.x, c.z) < .55) {   // rozgniata grudki na pół
          removeItem(it); for (const s of [-1, 1]) { const h = addItem('clump', it.x + s*rr(.12, .22), it.z + rr(-.15, .15), { inBox: true }); h.half = 1; h.g.scale.setScalar(.7); h.smell = .3; }
          if (!G.firsts.has('roll')) { G.firsts.add('roll'); bubble('CHRUP!', it.x, .6, it.z, '', '#ff7ae0'); } } }
      if (c.stT > 3) { c.roll.rotation.x = 0; a.moving = false; setState(c, 'leave'); } break; }
    case 'guard': c.y = surfY(c.x, c.z) - .02; ZOO.pose(a, c.hissT > 0 ? PETS.POSES.hiss : PETS.POSES.sit, 8); c.hissT = (c.hissT || 0) - dt;
      turnTo(c, Math.atan2(scoop.position.z - c.z, scoop.position.x - c.x), dt*3);
      if (scoopNear(c, 1.05) && c.hissCD <= 0) hiss(c);
      if (c.stT > D.guard) setState(c, 'dig'); break;
    case 'leave': exitBox(c); break;
    case 'toLounge': if (walk(c, dt)) { setState(c, 'lounge'); c.ang = rr(-PI, PI); } break;
    case 'lounge': { const p = c.lounge ? c.lounge.pose : 'sit'; ZOO.pose(a, p === 'sleep' ? PETS.POSES.loaf : PETS.POSES[p], 4); a.tailUp = .2;
      if (G.phase === 'play' && (c.need -= dt) <= 0) { ZOO.pose(a, null); joinQueue(c); meow(c, 'ask'); }
      if (G.phase !== 'play' && G.phase !== 'gag') break;
      if (rnd() < dt*.04) meow(c, 'happy'); break; }
    case 'exit': if (walk(c, dt)) { setState(c, 'away'); c.wait = c.need; c.x = c.z = 99; } break;
    case 'accident': if (walk(c, dt)) { setState(c, 'accDo'); ZOO.pose(a, PETS.POSES.squat, 6); a.tailUp = 1; c.ang = c.accA; } break;
    case 'accDo': if (!c.act && c.stT > .4) { c.act = 1; const P = rearPt(c, .3); addItem('fpee', P.x, P.z, { inBox: false }); MIAUS.pee(1.8);
        bubble(pick(['Nie zdążyłem!', 'Ups…', 'No trudno!', 'Sorki!']), c.x, 1.1, c.z, '', '#ff4d3a'); G.accidents = (G.accidents || 0) + 1;
        if (!G.firsts.has('acc')) { G.firsts.add('acc'); after(1.2, () => say(c.accWhy === 'dirty' ? 'Za brudno w kuwecie, więc kot nasiusiał obok! Sprzątaj szybciej.' : 'Kot czekał za długo w kolejce i nasiusiał obok! Łopatką też to zbierzesz.', 5, true)); } }
      if (c.stT > 2.2) { ZOO.pose(a, null); goLounge(c); } break;
    case 'chase': { const L = G.laser; if (!L) { ZOO.pose(a, null); afterDistract(c); break; }
      const dx = L.x - c.x, dz = L.z - c.z, d = Math.hypot(dx, dz);
      if (d > .35) { c.x += dx/d*Math.min(d, 2.8*dt); c.z += dz/d*Math.min(d, 2.8*dt); turnTo(c, Math.atan2(dz, dx), dt*10); a.moving = true; a.gait = 17; ZOO.pose(a, null); }
      else { a.moving = false; ZOO.pose(a, PETS.POSES.pounce, 12); if (rnd() < dt*1.5) MIAUS.chatter(); }
      a.tailUp = .45; break; }
    case 'toFood': if (walk(c, dt)) { setState(c, 'eat'); } break;
    case 'eat': ZOO.pose(a, { head: -.55, crouch: .12, legF: .2 }, 6); turnTo(c, Math.atan2(SPOT.bowl.z - c.z, SPOT.bowl.x - c.x), dt*4); a.tailUp = .9;
      if (rnd() < dt*.6) SFX.chomp();
      if (!G.food) { ZOO.pose(a, null); c.need = rr(.5, 3); goLounge(c); c.need = rr(.5, 3); } break;
    case 'gagRun': case 'gagLook': case 'gagWalk': case 'gagFake': case 'gagDo': gagUpdate(c, dt); break;
    case 'gagOut': break;
  }
  // nieprzeszkadzanie sobie na podłodze
  if (!c.inBox) c.y = 0;
}
function joinQueueFront(c) { c.qn = -1 - qCounter++; setState(c, 'toQueue'); }
function accident(c) {
  if (c.inBox) return; freeSlot(c); const W = LF.W, D = LF.D; c.accWhy = c.pat > 0 ? 'dirty' : 'wait';
  const tg = pick([SPOT.slip, SPOT.plant, SPOT.rug, { x: W/2 + rr(.8, 2), z: D/2 + rr(.3, .9) }]);
  setState(c, 'accident'); c.accA = rr(-PI, PI); goTo(c, tg.x + rr(-.25, .25), tg.z + rr(-.2, .2), 2); c.pat = 1; meow(c, 'yell', pick(['NIE WYTRZYMAM!', 'Idę tam!', 'Trudno!']));
}
function afterDistract(c) { if (G.phase !== 'play') { goLounge(c); return; } c.need = 0; joinQueue(c); }
function scoopNear(c, r) { return scoop.visible && dist2(scoop.position.x, scoop.position.z, c.x, c.z) < r; }
function hiss(c) { c.hissCD = 1.6; c.hissT = .9; c.a.puff = 1; MIAUS.hiss(); bubble(pick(['SSSYK!', 'PSSST!', 'SYK!']), c.x, 1.1, c.z, '', '#ff4d3a');
  if (G.carry.length && c.d.kind === 'guard') dropLoad(c); scoopKick = .4; }

// cień pod kotem (miękka plama) i pasek „pęcherza” nad kotem w kolejce (pełny = zaraz nasika obok)
const SHADOW_G = new T.PlaneGeometry(1, 1), SHADOW_M = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: .3,
  map: tex(64, 64, g => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(40,25,10,1)'); r.addColorStop(.6, 'rgba(40,25,10,.55)'); r.addColorStop(1, 'rgba(40,25,10,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }) });
const BAR_G = new T.PlaneGeometry(1, 1), BAR_BG = new T.MeshBasicMaterial({ color: 0x3a2414, depthTest: false, transparent: true, opacity: .85 }), BAR_FR = new T.MeshBasicMaterial({ color: 0xfffaf0, depthTest: false, transparent: true });
const DROP_M = new T.SpriteMaterial({ depthTest: false, map: tex(64, 64, g => { g.fillStyle = '#ffd23f'; g.strokeStyle = '#3b2a17'; g.lineWidth = 5; g.beginPath(); g.moveTo(32, 5); g.bezierCurveTo(44, 24, 54, 34, 54, 42); g.arc(32, 42, 22, 0, PI); g.bezierCurveTo(10, 34, 20, 24, 32, 5); g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(24, 40, 5, 8, -.3, 0, 7); g.fill(); }) });
function makeBladder() { const g = new T.Group(), fr = new T.Mesh(BAR_G, BAR_FR), bg = new T.Mesh(BAR_G, BAR_BG), fg = new T.Mesh(BAR_G, new T.MeshBasicMaterial({ color: 0xffd23f, depthTest: false, transparent: true })), d = new T.Sprite(DROP_M);
  g.scale.setScalar(1.5); fr.scale.set(.62, .15, 1); bg.scale.set(.56, .09, 1); fg.scale.set(.54, .07, 1); bg.position.z = .001; fg.position.z = .002; d.scale.set(.2, .2, 1); d.position.set(-.38, .01, .003);
  [fr, bg, fg, d].forEach((m, i) => m.renderOrder = 20 + i); g.add(fr, bg, fg, d); g.userData.fg = fg; g.visible = false; return g; }
const angDiff = a => { while (a > PI) a -= 2*PI; while (a < -PI) a += 2*PI; return a; };
function placeCat(c, dt) {
  c.w.position.set(c.x, c.y, c.z); c.w.rotation.y = -c.ang;
  // patrzy na łopatkę (kiedy blisko) albo na kuwetę z kolejki; złość: długie czekanie, syk; radość: głaskanie, jedzenie
  const a = c.a, sx = scoop.position.x, sz = scoop.position.z, ds = dist2(sx, sz, c.x, c.z);
  if (scoop.visible && ds < 3.2 && !['do', 'hopIn', 'hopOut', 'roll', 'eat', 'chase'].includes(c.st)) a.lookYaw = angDiff(c.ang - Math.atan2(sz - c.z, sx - c.x));
  else if (c.st === 'queue') a.lookYaw = angDiff(c.ang - Math.atan2(-c.z, -c.x)); else a.lookYaw = undefined;
  a.mood = (c.st === 'queue' && c.pat < .35) || c.st === 'accident' || c.hissT > 0 || (c.st === 'guard') ? 'angry' : (c.st === 'eat' || c.st === 'gagDo') ? 'happy' : null;
  PETS.anim(a, dt);
  const fy = c.inBox ? Math.max(c.y + .02, surfY(c.x, c.z) + .004) : .012; c.shadow.position.set(c.x, fy, c.z); c.shadow.rotation.z = c.ang; c.shadow.material.opacity = .3;
  const B = c.bar, show = G.phase === 'play' && (c.st === 'queue' || c.st === 'toEntry') && c.pat < .75; B.visible = show;
  if (show) { const k = clamp(1 - c.pat, 0, 1), fg = B.userData.fg; fg.scale.x = Math.max(.001, .54*k); fg.position.x = -.27*(1 - k); fg.material.color.setHSL(.15 - k*.15, 1, .5);
    B.position.set(c.x, c.y + 1.05*c.d.size*(c.d.kid ? .8 : 1) + (k > .8 ? Math.sin(G.clock*30)*.02 : 0), c.z); B.quaternion.copy(camera.quaternion); }
  if (c.st === 'lounge' && c.lounge && c.lounge.pose === 'sleep') for (const e of c.a.eyes) e.scale.y = .1;
}
function separate(dt) {
  const fl = cats.filter(c => !c.inBox && c.st !== 'away' && !c.hop?.t);
  for (let i = 0; i < fl.length; i++) for (let j = i + 1; j < fl.length; j++) { const a = fl[i], b = fl[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), m = .32*(a.d.size + b.d.size);
    if (d < m && d > .001) { const p = (m - d)*.5*Math.min(1, dt*6); a.x -= dx/d*p; a.z -= dz/d*p; b.x += dx/d*p; b.z += dz/d*p; } }
}

/* =====================================================================
   NARZĘDZIA: łopatka (zgarnianie, kosz), kubek (żwirek), laser, saszetka, wąż
   ===================================================================== */
const scoop = P3.scoop(), cupG = P3.cup(), laserG = P3.laserDot(), nozzleG = P3.nozzle();
scoop.scale.setScalar(1.25); scoop.rotation.y = 2.1; scene.add(scoop, cupG, laserG, nozzleG); cupG.visible = laserG.visible = nozzleG.visible = false;
G.carry = []; let scoopKick = 0;
const ptr = { down: false, x: 0, z: 0, sx: 0, sy: 0, t0: 0, cat: null, moved: false, has: false };
function scoopUpdate(dt) {
  if (G.tool !== 'scoop') { scoop.visible = false; return; } scoop.visible = G.phase !== 'menu';
  const tx = ptr.has ? ptr.x : SPOT.bin.x + 1.2, tz = ptr.has ? ptr.z : SPOT.bin.z, over = inBoxXZ(tx, tz, -.05);
  const ty = (over ? surfY(clamp(tx, -LF.W/2, LF.W/2), clamp(tz, -LF.D/2, LF.D/2)) : .05) + (ptr.down ? .03 : .22);
  scoop.position.x += (tx - scoop.position.x)*Math.min(1, dt*18); scoop.position.z += (tz - scoop.position.z)*Math.min(1, dt*18); scoop.position.y += (ty - scoop.position.y)*Math.min(1, dt*14);
  scoopKick = Math.max(0, scoopKick - dt); scoop.rotation.z = ptr.down ? -.12 : .1; scoop.rotation.x = Math.sin(scoopKick*40)*scoopKick*.8;
  const nb = dist2(scoop.position.x, scoop.position.z, SPOT.bin.x, SPOT.bin.z);
  binG.userData.lid.rotation.z += ((nb < 1.4 ? -1.3 : 0) - binG.userData.lid.rotation.z)*Math.min(1, dt*8);
  if (!G.run || G.phase === 'over') return;
  if (nb < .75 && G.carry.length) { dumpLoad(); return; }
  if (!ptr.down) return;
  const D = DIFF(), sx = scoop.position.x, sz = scoop.position.z, load = G.carry.reduce((s, i) => s + WEIGHT[i.k], 0);
  const guard = cats.find(c => c.st === 'guard' && dist2(c.x, c.z, sx, sz) < 1.05);
  for (const it of items) if (it.deep > 0 && !it.carried && dist2(it.x, it.z, sx, sz) < D.pick*1.6) {   // grzebanie: wolniej niż zwykłe podniesienie
    it.deep -= dt*1.5; lfDig(it.x, it.z, .16, dt*.25, rnd()*6.28, .2); emit(sx, .3, sz, rr(-1, 1), rr(1, 2.2), rr(-1, 1), .5, .9, .87, .78, 6);
    if ((G.digSnd = (G.digSnd || 0) - dt) <= 0) { G.digSnd = .22; MIAUS.dig(); }
    if (it.deep <= 0) { it.deep = 0; it.cov = .4; LF.dirty = true; G.found = (G.found || 0) + 1; bubble(pick(['Jest!', 'Mam cię!', 'Znalezione!']), it.x, .8, it.z, 'small', '#7dff6a'); tone(880, .1, 'triangle', .12, 1320);
      if (G.hint && G.hint.tag === 'deep') hint(null); } }
  for (const it of items) {
    if (it.carried || it.deep > 0 || dist2(it.x, it.z, sx, sz) > D.pick*(it.k === 'fpee' || it.k === 'mega' ? 1.5 : 1)) continue;
    if (it.k === 'wet') { onceTip('wet', 'Poczekaj chwilkę, aż siusiu zrobi się grudką.', it); continue; }
    if (it.k === 'pud') { onceTip('pud2', 'Kałuża na dnie! Najpierw dosyp żwirku kubkiem.', it); continue; }
    if (guard) { if (guard.hissCD <= 0) hiss(guard); continue; }
    if (load + WEIGHT[it.k] > D.cap) { if (!G.fullT || G.clock - G.fullT > 3) { G.fullT = G.clock; bubble('Pełna! Do kosza!', sx, .9, sz, '', '#ffd23f'); hint({ x: SPOT.bin.x, y: 1.2, z: SPOT.bin.z }, 'bin'); } continue; }
    take(it); return;
  }
}
function onceTip(k, txt, it) { if (G['tip_' + k] && G.clock - G['tip_' + k] < 6) return; G['tip_' + k] = G.clock; bubble(k === 'wet' ? 'Jeszcze mokre!' : 'Dosyp żwirku!', it.x, .8, it.z, 'small'); say(txt, 3.5); }
function take(it) {
  it.carried = true; if (it.st) { scene.remove(it.st); it.st = null; }
  const ld = scoop.userData.load, n = G.carry.length; ld.add(it.g); it.g.position.set(rr(-.06, .06) + (n % 2 ? .07 : -.05), .02 + n*.05, (n - 1)*.07); it.g.rotation.set(0, rnd()*6, 0);
  it.g.scale.multiplyScalar(it.k === 'fpee' ? .5 : it.k === 'mega' ? .55 : .85); G.carry.push(it);
  if (it.inBox) lfDig(it.x, it.z, .16, it.k === 'bigclump' ? .16 : .08, 0, 1); else if (it.k === 'fpee') spill(it.x, it.z, 0);
  burst(2600, .12, .25, 0, 1.2); burst(900, .08, .2, .03, 1.5); for (let i = 0; i < 8; i++) emit(it.x, .25, it.z, rr(-.6, .6), rr(.5, 1.2), rr(-.6, .6), .5, .9, .87, .78, 7);
  if (G.lv === 0 && !G.firsts.has('take')) { G.firsts.add('take'); say('Super! Teraz zanieś do kosza.', 4, true); hint({ x: SPOT.bin.x, y: 1.2, z: SPOT.bin.z }, 'bin'); }
  else if (G.hint && G.hint.tag === 'item') hint(null);
}
function dumpLoad() {
  const n = G.carry.length; let k = 0;
  for (const it of G.carry) { const wp = it.g.getWorldPosition(V3()); it.g.parent.remove(it.g); scene.add(it.g); it.g.position.copy(wp); flying.push({ it, from: wp, t: -k*.07, to: V3(SPOT.bin.x, .7, SPOT.bin.z) }); k++; removeFromItems(it); }
  G.carry = []; G.cleaned += n; hudScore(true); bubble('+' + n, SPOT.bin.x, 1.5, SPOT.bin.z, 'big', '#7dff6a');
  tone(180, .25, 'sine', .3, 70); burst(300, .2, .4, .05, 1, 'lowpass'); [659, 880].forEach((f, i) => tone(f, .14, 'triangle', .12, 0, .12 + i*.08));
  if (G.hint && G.hint.tag === 'bin') hint(null);
  // Siuśka: ledwo posprzątane — już wraca na świeży żwirek (Normalny częściej)
  const siu = cats.find(c => c.d.kind === 'pee' && (c.st === 'lounge' || c.st === 'toLounge' || c.st === 'away'));
  if (siu && G.phase === 'play' && G.clock > (G.siuT || 0) && rnd() < (G.easy ? .3 : .65)) { G.siuT = G.clock + (G.easy ? 16 : 9);
    if (siu.st === 'away') siu.wait = siu.stT + rr(.5, 1.5); else siu.need = Math.min(siu.need, rr(.3, 1.2));
    after(.8, () => meow(siu, 'happy', pick(['Posprzątane? To siku!', 'Świeży żwirek!', 'Moja kolej!']))); }
  if (G.lv === 0 && !G.firsts.has('dump')) { G.firsts.add('dump'); say('Brawo! Tak trzymaj, Czoko zaraz wróci…', 3.5, true); }
}
function removeFromItems(it) { const i = items.indexOf(it); if (i >= 0) items.splice(i, 1); }
function dropLoad(c) {
  if (!G.carry.length) return; bubble('PAC!', scoop.position.x, .9, scoop.position.z, 'big', '#ff7ae0'); SFX.slap(); scoopKick = .5;
  for (const it of G.carry) { it.carried = false; const wp = it.g.getWorldPosition(V3()); it.g.parent.remove(it.g); scene.add(it.g);
    it.x = wp.x + rr(-.35, .35); it.z = wp.z + rr(-.35, .35); it.inBox = inBoxXZ(it.x, it.z, .05); it.g.scale.setScalar(it.k === 'bigclump' ? 1 : it.k === 'mega' ? 1 : 1); it.g.rotation.set(it.k === 'wet' ? -PI/2 : 0, rnd()*6, 0);
    if (it.k === 'poo' || it.k === 'mega' || it.k === 'fpee') { it.st = stinkSprite(); scene.add(it.st); } it.cov = 0; it.deep = 0; }
  G.carry = []; if (c) { G.stolen = (G.stolen || 0) + 1; if (!G.firsts.has('thief')) { G.firsts.add('thief'); say(c.d.kind === 'guard' ? 'Tygrysek nie lubi łopatki! Pogłaszcz go 3 razy.' : 'Łapek wytrącił łopatkę! Omijaj go z daleka.', 4, true); } }
}
const flying = [];
function updateFlying(dt) { for (const f of flying.slice()) { f.t += dt/.45; if (f.t < 0) continue; const t = Math.min(1, f.t); f.it.g.position.lerpVectors(f.from, f.to, t); f.it.g.position.y += Math.sin(t*PI)*.8; f.it.g.rotation.x += dt*10;
  if (t >= 1) { scene.remove(f.it.g); flying.splice(flying.indexOf(f), 1); for (let i = 0; i < 6; i++) emit(f.to.x, .9, f.to.z, rr(-.5, .5), rr(.5, 1.5), rr(-.5, .5), .4, .6, 1, .4, 5); } } }

let pourT = 0;
function cupUpdate(dt) {
  if (G.tool !== 'cup') { cupG.visible = false; return; } cupG.visible = G.phase !== 'menu';
  const tx = ptr.has ? ptr.x : 0, tz = ptr.has ? ptr.z : 0, pouring = ptr.down && G.run && inBoxXZ(tx, tz, -.1) && G.phase !== 'over';
  const ty = pouring ? .95 : .75;
  cupG.position.x += (tx - .28 - cupG.position.x)*Math.min(1, dt*15); cupG.position.z += (tz - cupG.position.z)*Math.min(1, dt*15); cupG.position.y += (ty - cupG.position.y)*Math.min(1, dt*10);
  cupG.rotation.z += ((pouring ? -2.1 : 0) - cupG.rotation.z)*Math.min(1, dt*10);
  if (!pouring) return;
  const x = clamp(tx, -LF.W/2 + .05, LF.W/2 - .05), z = clamp(tz, -LF.D/2 + .05, LF.D/2 - .05);
  lfAdd(x, z, .36, dt*.85);
  for (let i = 0; i < 3; i++) emit(cupG.position.x + .3 + rr(-.04, .04), cupG.position.y - .05, cupG.position.z + rr(-.05, .05), rr(-.2, .2), rr(-2.5, -1), rr(-.2, .2), .35, .95, .93, .86, 4);
  if ((pourT -= dt) <= 0) { pourT = .07; burst(rr(2500, 5000), .09, .12, 0, .8); }
  for (const it of items) if (it.inBox && !it.carried && (it.k === 'poo' || it.k === 'logs') && dist2(it.x, it.z, x, z) < .4) it.cov = Math.min(1, it.cov + dt*.8);
  for (const it of items) if (it.k === 'pud' && dist2(it.x, it.z, x, z) < .45) it.poured = (it.poured || 0) + dt;   // kałużę naprawia tylko dosypany żwirek
  if (G.hint && G.hint.tag === 'cup' && !G.firsts.has('poured')) { G.firsts.add('poured'); hint(null); }
}
// laser: kropka biega po podłodze, koty gonią (poza tymi, co właśnie robią swoje)
function useLaser() {
  if (G.laser || (G.cd.laser || 0) > 0) return; const D = DIFF(); G.cd.laser = 22; G.cdMax = G.cdMax || {}; G.cdMax.laser = 22;
  G.laser = { x: LF.W/2 + 1.2, z: LF.D/2 + .6, t: D.laser, tx: 0, tz: 0, wt: 0 }; laserG.visible = true; tone(1800, .12, 'square', .08, 2400); pickLaserTarget();
  for (const c of cats) if (['queue', 'toQueue', 'lounge', 'toLounge', 'guard', 'sniff', 'dig', 'turn', 'bury', 'roll'].includes(c.st)) {
    if (c.inBox) { exitBox(c, () => { setState(c, 'chase'); }); } else { freeLounge(c); setState(c, 'chase'); } }
  bubble('Laser!', G.laser.x, .6, G.laser.z, 'big', '#ff4d3a'); after(.4, () => cats.forEach((c, i) => { if (c.st === 'chase' && i < 1) after(i*.2, () => meow(c, 'happy', pick(['!!!', 'Kropka!', 'Łap!']))); }));
}
function pickLaserTarget() { const L = G.laser, W = LF.W, D = LF.D; let x, z; do { x = rr(-W/2 - 1.6, W/2 + 2.2); z = rr(-D/2 - 1.3, D/2 + 1.2); } while (Math.abs(x) < W/2 + .4 && Math.abs(z) < D/2 + .4); L.tx = x; L.tz = z; L.wt = rr(.2, .7); }
function laserUpdate(dt) {
  const L = G.laser; if (!L) { laserG.visible = false; return; } L.t -= dt;
  const dx = L.tx - L.x, dz = L.tz - L.z, d = Math.hypot(dx, dz);
  if (d > .05) { const s = Math.min(d, 3.4*dt); L.x += dx/d*s; L.z += dz/d*s; } else if ((L.wt -= dt) <= 0) pickLaserTarget();
  laserG.position.set(L.x, 0, L.z); laserG.scale.setScalar(1 + .2*Math.sin(G.clock*20));
  if (L.t <= 0) { G.laser = null; laserG.visible = false; }
}
function useFood() {
  if (G.food || (G.cd.food || 0) > 0) return; const D = DIFF(); G.cd.food = 34; G.cdMax = G.cdMax || {}; G.cdMax.food = 34;
  G.food = { t: D.food }; for (let i = 0; i < 6; i++) burst(rr(3000, 6000), .06, .2, i*.06, .7); bubble('Szelest saszetki!', SPOT.bowl.x, 1, SPOT.bowl.z, 'big', '#ff7ae0');
  let k = 0; for (const c of cats) if (['queue', 'toQueue', 'lounge', 'toLounge', 'guard', 'sniff', 'dig', 'turn', 'bury', 'roll', 'chase'].includes(c.st)) {
    const a = k*2.4 + .3, r = .55 + Math.floor(k/6)*.4, x = SPOT.bowl.x + Math.cos(a)*r, z = SPOT.bowl.z + Math.abs(Math.sin(a))*r*.8 + .1; k++;
    const lead = k === 1, go = () => { freeLounge(c); setState(c, 'toFood'); goTo(c, x, z, 2.6); if (lead) meow(c, 'happy', pick(['MNIAM?!', 'Jedzonko!', 'Saszetka!'])); else meow(c, 'happy'); };
    if (c.inBox) exitBox(c, go); else go(); }
  say('Wszyscy biegną jeść! …ale po jedzeniu zaraz wrócą do kuwety.', 4);
}
function foodUpdate(dt) { if (G.food && (G.food.t -= dt) <= 0) G.food = null; }
// wąż strażacki (Stajnia Augiasza): jak rzeka Herkulesa — zmywa wszystko
function useHose() {
  if (G.hose || G.hoseN <= 0) return; G.hoseN--; G.hose = { t: 0 }; nozzleG.visible = true; banner('RZEKA HERKULESA!'); SFX.whoosh();
  for (const c of cats) if (c.inBox && !busy(c)) { exitBox(c, () => { c.a.blowT = 1.5; meow(c, 'angry', 'Mokry kot!!!'); goLounge(c); }); }
}
function hoseUpdate(dt) {
  const H = G.hose; if (!H) { nozzleG.visible = false; return; } H.t += dt; const W = LF.W, D = LF.D, k = Math.min(1, H.t/2.4), x = -W/2 - .5 + k*(W + 1);
  nozzleG.position.set(x - .6, 1.3, D/2 + 1.2); nozzleG.rotation.set(0, -1.3, -.6);
  for (let i = 0; i < 10; i++) emit(x - .3, 1.1, D/2 + .9, rr(-.3, .3) + .5, rr(-2.5, -1), rr(-2.8, -2.2), .6, .6, .85, 1, 5);
  for (let i = 0; i < 6; i++) emit(x + rr(-.2, .2), .3, rr(-D/2, D/2), rr(-1, 1), rr(1, 3), rr(-1, 1), .5, .7, .9, 1, 9);
  if ((H.snd = (H.snd || 0) - dt) <= 0) { H.snd = .08; burst(rr(1500, 3500), .12, .25, 0, .6); }
  for (const it of items.slice()) if (!it.carried && it.x < x + .2 && (it.inBox || dist2(it.x, it.z, 0, 0) < W)) { removeItem(it); G.cleaned++; hudScore(true); }
  lfEach(Math.min(x, W/2), 0, D, (q, f) => { if (LF.h[q] < .65) LF.h[q] += (.7 - LF.h[q])*Math.min(1, dt*6); }); LF.dirty = true;
  if (floorDots && floorDots.n) { floorDots.g.clearRect(0, 0, floorDots.cv.width*k, floorDots.cv.height); floorDots.dirty = true; }
  if (H.t > 2.6) { G.hose = null; nozzleG.visible = false; bubble('Czyściutko!', 0, 1, 0, 'big', '#3ad1ff'); }
}

/* =====================================================================
   SMRÓD: smrodometr, muchy, zielona mgła, więdnący kwiatek
   ===================================================================== */
const flies = [];
for (let i = 0; i < 5; i++) { const f = P3.fly(); f.visible = false; scene.add(f); flies.push({ g: f, ph: i*1.3, r: rr(.2, .35) }); }
function smellUpdate(dt) {
  const D = DIFF(); let sum = 0, top = null, tv = 0; for (const it of items) { const s = smellOf(it); sum += s; if (s > tv) { tv = s; top = it; } }
  const target = sum*D.smellK; G.smell += (target - G.smell)*Math.min(1, dt*(target > G.smell ? .45 : 1.1)); G.smell = clamp(G.smell, 0, 115);
  if (G.phase === 'play' || G.phase === 'final') { G.smAcc += G.smell*dt; G.smT += dt; G.smMax = Math.max(G.smMax || 0, G.smell); }
  if (G.phase === 'play' || G.phase === 'final') {
    if (G.smell >= 100) { G.overT += dt; if (G.overT > D.overHold) lose(); } else G.overT = Math.max(0, G.overT - dt*.5);
    if (G.smell > 70 && !G.firsts.has('stink')) { G.firsts.add('stink'); say('Ale śmierdzi! Szybko sprzątaj, bo będzie SMRODMAGEDDON!', 4, true); }
  }
  // muchy nad najbardziej śmierdzącą rzeczą
  const nf = G.smell > 35 ? Math.min(5, Math.floor((G.smell - 20)/16)) : 0;
  flies.forEach((f, i) => { f.g.visible = !!top && i < nf; if (!f.g.visible) return; f.ph += dt*(5 + i);
    f.g.position.set(top.x + Math.cos(f.ph)*f.r, .35 + .15*Math.sin(f.ph*1.7 + i) + (top.inBox ? surfY(top.x, top.z) : 0), top.z + Math.sin(f.ph*1.3)*f.r); f.g.rotation.y = -f.ph - PI/2;
    f.g.userData.w1.rotation.z = Math.sin(G.clock*60)*.6; f.g.userData['w-1'].rotation.z = -Math.sin(G.clock*60)*.6; });
  if (plantG) plantG.userData.leaves.rotation.z = Math.min(.9, Math.max(0, G.smell - 30)/80);
  $('fog').style.opacity = clamp((G.smell - 45)/60, 0, .75).toFixed(2);
  const fl = $('smFill'); fl.style.width = Math.min(100, G.smell).toFixed(1) + '%'; $('smell').classList.toggle('alarm', G.smell > 80);
}

/* =====================================================================
   PRZEBIEG POZIOMU: przyjścia kotów, koniec zmiany, „CZYSTO!”, gag, smrodmageddon
   ===================================================================== */
function startLevel(lv) {
  critAudioInit(); goFS(); if (typeof lv === 'number') G.lv = lv; const L = LV(), D = DIFF();
  cats.slice().forEach(removeCat); items.slice().forEach(removeItem); flying.forEach(f => scene.remove(f.it.g)); flying.length = 0; G.carry.forEach(it => it.g.parent && it.g.parent.remove(it.g)); G.carry = [];
  seed = 900 + G.lv*17; catId = 0; buildLevel(L); fitCamera();
  Object.assign(G, { t: 0, run: true, paused: false, phase: 'play', smell: 0, smAcc: 0, smT: 0, smMax: 0, overT: 0, cleaned: 0, mess: 0, cd: {}, cdMax: {}, laser: null, food: null, hose: null, hoseN: L.tools.includes('hose') ? (L.hoseN || 1) : 0, gagDone: 0, deepN: 0, found: 0, nextWave: L.wave ? L.wave.first : 1e9,
    later: [], hint: null, firsts: new Set(G.lv ? ['take', 'dump', 'poo'] : []), accidents: 0, stolen: 0, stars: 0, endT: 0, introduced: new Set() });
  G.tool = 'scoop'; qCounter = 0;
  L.cats.forEach((k, i) => { const c = makeCat(k); c.st = 'away'; c.wait = 1 + i*(G.lv === 6 ? 2.5 : 4.5); c.x = c.z = 99; c.w.position.set(99, 0, 99); });
  $('menu').hidden = $('end').hidden = $('pause').hidden = true; $('hud').hidden = false; buildTools(); hudScore(); hint(null);
  banner(`Poziom ${G.lv + 1}: ${L.name}`); after(1.2, () => say(L.intro, 6, true)); ptr.has = false;
  if (G.lv === 0) after(5, () => { if (!G.firsts.has('take')) G.tutorial = 1; });
}
function hudScore(bump) { $('scoreN').textContent = G.cleaned; if (bump) { const s = $('score'); s.classList.remove('bump'); void s.offsetWidth; s.classList.add('bump'); } }
function levelUpdate(dt) {
  const L = LV();
  if (G.phase === 'play') {
    G.t += dt;
    if (G.t >= L.len) { G.phase = 'final'; G.finalT = 0; banner('Ostatnie sprzątanie!'); say('Koty idą spać. Wysprzątaj wszystko do czysta!', 5, true);
      for (const c of cats) { if (c.st === 'queue' || c.st === 'toQueue' || c.st === 'toEntry') goLounge(c); else if (c.st === 'away') c.wait = 1e9; c.need = 1e9; } }
    // fale kociarmageddonu (Stajnia): wszystkie koty naraz chcą do kuwety — tu przydaje się wąż, laser i saszetka
    if (G.t >= G.nextWave && G.t < L.len - 12) { G.nextWave += L.wave.every; banner('FALA KOTÓW!', 'red'); SFX.whoosh(); let k = 0;
      for (const c of cats) if ((c.st === 'lounge' || c.st === 'toLounge' || c.st === 'away') && (!G.easy || k++ % 2 === 0)) { if (c.st === 'away') c.wait = c.stT + rr(0, 2); else c.need = rr(0, 1.5); }
      after(.6, () => { const c = cats.find(c => c.st === 'toQueue' || c.st === 'queue'); if (c) meow(c, 'yell', 'WSZYSCY DO KUWETY!'); });
      if (G.hoseN && !G.firsts.has('wave')) { G.firsts.add('wave'); hint({ el: 'tool-hose' }, 'hose'); after(5, () => { if (G.hint && G.hint.tag === 'hose') hint(null); }); } }
    // podpowiedź: palec nad pierwszą grudką (poziom 1)
    if (G.lv === 0 && !G.firsts.has('take')) { const it = items.find(i => !i.carried && WEIGHT[i.k]); if (it && (!G.hint || G.hint.tag !== 'item')) { hint({ x: it.x, y: .5, z: it.z }, 'item'); say('Przeciągnij łopatką po grudce!', 5, true); } }
  } else if (G.phase === 'final') {
    G.finalT += dt; const left = items.filter(i => !i.carried).length + G.carry.length, inbox = cats.some(c => c.inBox);
    if (!left && !inbox && !flying.length) cleanWin();
    else if (G.finalT > (G.easy ? 40 : 28)) endLevel(false);
  }
  for (const k in G.cd) G.cd[k] = Math.max(0, G.cd[k] - dt);
}
function starsNow() { const avg = G.smAcc/Math.max(1, G.smT); return avg < 22 ? 3 : avg < 42 ? 2 : 1; }
function cleanWin() {
  G.phase = 'gag'; G.stars = starsNow(); banner('CZYSTO!', 'gold'); SFX.win(); for (let i = 0; i < 60; i++) emit(rr(-LF.W/2, LF.W/2), .5, rr(-LF.D/2, LF.D/2), rr(-1, 1), rr(2, 4), rr(-1, 1), 1.2, 1, .95, .4, 3);
  lektor('Czysto! Brawo!'); hint(null); after(1, MIAUS.purrMeow);   // chwila szczególna: zadowolone mruczenie
  // gag na koniec: zwykle Czoko sika w czystą kuwetę, ale czasem fałszywy alarm, cała ekipa naraz albo siusiu obok
  const czoko = cats.find(c => c.key === 'czoko') || cats[0], modes = ['classic', 'classic', 'fake', 'crew', 'beside'].filter(m => m !== G.lastGag || m === 'classic');
  const mode = G.gagMode || modes[Math.floor(Math.random()*modes.length)]; G.lastGag = mode;
  after(1.5, () => { if (!czoko) return;
    const runIn = (c, k, spd) => { freeLounge(c); freeSlot(c); if (c.st === 'away') { c.x = doorX; c.z = WALL_Z + .3; } c.inBox = false; c.gag = k;
      c.gagTo = k === 'crew' ? { x: rr(-LF.W/2 + .45, LF.W/2 - .45), z: rr(-LF.D/2 + .35, LF.D/2 - .35) } : { x: SLOTS[0].x, z: SLOTS[0].z };
      const e = k === 'beside' ? { x: LF.W/2 + .75, z: .1 } : entryPt(c.gagTo, c === czoko ? 'r' : null); setState(c, 'gagRun'); goTo(c, e.x, e.z, spd); };
    runIn(czoko, mode, 3); meow(czoko, 'angry', 'MUSZĘ!!!');
    if (mode === 'crew') cats.filter(c => c !== czoko).forEach((c, i) => after(.25 + i*.18, () => { runIn(c, 'crew', 3.4); if (i < 3) meow(c, 'yell', pick(['JA TEŻ!', 'I JA!', 'CZEKAJ!'])); }));
  });
  after(12, () => endLevel(true));   // bezpiecznik
}
function gagPunch(txt, col) { if (G.gagDone) return; G.gagDone = 1; after(.6, () => { banner(txt, col); if (col === 'red') tone(520, .5, 'sawtooth', .12, 130); else MIAUS.purrMeow(); }); after(3, () => endLevel(true)); }
function gagUpdate(c, dt) {      // stany gagu (po „CZYSTO!”)
  const a = c.a;
  switch (c.st) {
    case 'gagRun': if (walk(c, dt)) {
      if (c.gag === 'beside') { setState(c, 'gagLook'); a.moving = false; break; }
      const p = c.gagTo; c.hop = { from: { x: c.x, z: c.z, y: 0 }, to: { x: p.x, z: p.z, y: surfY(p.x, p.z) - .02 }, t: 0, dur: .6 }; setState(c, 'gagIn'); c.inBox = true; } break;
    case 'gagLook': turnTo(c, PI, dt*6); ZOO.pose(a, PETS.POSES.sit, 6); a.tailUp = .8;
      if (!c.act && c.stT > .4) { c.act = 1; bubble('Taka czyściutka…', c.x, 1.2, c.z, '', '#7dff6a'); }
      if (c.act === 1 && c.stT > 1.6) { c.act = 2; bubble('Szkoda brudzić!', c.x, 1.2, c.z, '', '#ffd23f'); }
      if (c.stT > 2.6) { setState(c, 'gagWalk'); goTo(c, LF.W/2 + 1.1, LF.D/2 + .75, 1.6); } break;
    case 'gagWalk': if (walk(c, dt)) { setState(c, 'gagDo'); c.ang = -PI/2 + .4; ZOO.pose(a, PETS.POSES.squat, 6); MIAUS.pee(2.4);
      after(.4, () => { const P = rearPt(c, .3); addItem('fpee', P.x, P.z, { inBox: false }); bubble('Psssssss…', c.x, 1.2, c.z, 'big', '#ffd23f'); gagPunch('…obok?!', 'red'); }); } break;
    case 'gagFake': { c.y = surfY(c.x, c.z) - .02; const sp = Math.sin(c.stT*12); ZOO.pose(a, Object.assign({}, PETS.POSES.dig, { paw: sp > 0 ? 1.4 : 0 }), 14);
      if (((c.stT*6) | 0) !== c.digK && c.stT < 1.8) { c.digK = (c.stT*6) | 0; MIAUS.dig(); lfDig(c.x, c.z, .2, .03, c.ang + PI, .3); for (let i = 0; i < 5; i++) emit(c.x, .35, c.z, rr(-2, 2), rr(1.2, 2.6), rr(-2, 2), .8, .9, .87, .78, 9); }
      if (c.stT > 2 && !c.act) { c.act = 1; ZOO.pose(a, PETS.POSES.sit, 6); bubble('…jednak nie.', c.x, 1.2, c.z, '', '#7dff6a'); }
      if (c.stT > 3) { setState(c, 'gagOut'); exitBox(c, () => { setState(c, 'lounge'); gagPunch('…uff!', 'gold'); }); } break; }
    case 'gagDo': c.y = c.inBox ? surfY(c.x, c.z) - .05 : 0; a.tailUp = 1; break;
  }
}

function lose() {
  if (G.phase === 'over') return; G.phase = 'over'; G.stars = 0; banner('SMRODMAGEDDON!', 'green'); SFX.yuck(); after(.4, () => MIAUS.fart());
  for (const c of cats) if (!c.inBox && c.st !== 'away') { ZOO.pose(c.a, 'hurt'); c.a.puff = 1; }
  lektor('Smrodmageddon! Spróbuj jeszcze raz!'); after(3, () => endLevel(false, true));
}
function endLevel(win, lost) {
  if (G.phase === 'end') return; const stars = lost ? 0 : win ? G.stars : Math.max(1, starsNow() - 1); G.phase = 'end'; G.run = false; hint(null);
  PROG[G.lv] = Math.max(PROG[G.lv] || 0, stars); saveProg(); const last = G.lv === LEVELS.length - 1;
  $('endStars').innerHTML = [0, 1, 2].map(i => SVG.star(i < stars).replace('<svg', `<svg class="${i < stars ? 'on' : ''}"`)).join('');
  $('endTitle').textContent = lost ? 'Smrodmageddon!' : last && stars ? 'Stajnia czysta! Jesteś Herkulesem!' : stars >= 3 ? 'Mistrz kuwety!' : 'Koniec zmiany!';
  $('endN').textContent = G.cleaned; $('endInfo').textContent = lost ? (G.easy ? 'Za dużo smrodu. Sprzątaj szybciej!' : 'Za dużo smrodu. Spróbuj poziomu „Łatwy” w menu!')
    : `Wpadki obok kuwety: ${G.accidents || 0} · Najgorszy smród: ${Math.round(G.smMax || 0)}%`;
  $('bEasy').hidden = !(lost && !G.easy); $('bNext').hidden = lost || last || !stars; $('parade').hidden = !(last && stars);
  if (last && stars) $('parade').innerHTML = Object.keys(CATDEF).map((k, i) => `<img src="${ICON['cat_' + k]}" alt="" style="animation-delay:${(i*.12).toFixed(2)}s">`).join('');
  $('end').classList.toggle('lost', !!lost); $('end').hidden = false; $('hud').hidden = true; $('sub').hidden = true;
}

/* =====================================================================
   HUD: narzędzia, menu, ikony z modeli 3D
   ===================================================================== */
const ICON = {};
function makeIcons() {
  ICON.scoop = ikonaModelu(P3.scoop(), { rx: .9, ry: .6 }); ICON.cup = ikonaModelu(P3.cup(), { rx: .3, ry: .4 }); ICON.laser = ikonaModelu(P3.laserPen(), { rx: .4, ry: -.6 });
  ICON.food = ikonaModelu(P3.pouch(), { ry: -.25 }); ICON.hose = ikonaModelu(P3.nozzle(), { rx: .3, ry: -.8 }); ICON.poo = ikonaModelu(P3.poop('swirl', true), { rx: .25 });
  for (const k in CATDEF) { const d = CATDEF[k], a = PETS.cat(d.coat, { fat: d.fat, kid: d.kid }); PETS.anim(a, .01); ICON['cat_' + k] = ikonaModelu(a.root, { ry: -.75, rx: .15 }); }
}
const TOOLS = { scoop: 'Łopatka', cup: 'Kubek', laser: 'Laser', food: 'Saszetka', hose: 'Wąż' };
const TOOL_NEW = { cup: 'Nowe: kubek! Dotknij go i przeciągnij palcem nad kuwetą — dosypiesz żwirku. Potem wróć do łopatki.',
  laser: 'Nowe: laser! Dotknij, a wszystkie koty pobiegną za czerwoną kropką. Masz chwilę spokoju na sprzątanie!',
  food: 'Nowe: saszetka! Koty biegną do miski i zapominają o kolejce… ale po jedzeniu zaraz wrócą.',
  hose: 'Nowe: wąż strażacki! Raz na poziom zmyje całą kuwetę — jak rzeka, którą Herkules wyczyścił stajnię.' };
function buildTools() {
  const L = LV(), l = $('toolsL'), r = $('toolsR'); l.innerHTML = r.innerHTML = '';
  for (const k of L.tools) { const b = document.createElement('button'); b.className = 'tool ' + (k === 'scoop' || k === 'cup' ? 'pick' : 'spec'); b.id = 'tool-' + k; b.setAttribute('aria-label', TOOLS[k]);
    b.innerHTML = `<img src="${ICON[k]}" alt=""><span>${TOOLS[k]}</span><i class="cd"></i>`;
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); toolPress(k); });
    (k === 'scoop' || k === 'cup' ? l : r).append(b);
    if (G.lv > 0 && LEVELS[G.lv - 1].tools.indexOf(k) < 0) { b.classList.add('new'); after(7.5, () => { say(TOOL_NEW[k], 6, true); hint({ el: 'tool-' + k }, 'new'); after(5, () => { if (G.hint && G.hint.tag === 'new') hint(null); }); }); } }
  hudTools();
}
function toolPress(k) {
  if (!G.run || G.paused) return; critAudioInit();
  if (k === 'scoop' || k === 'cup') { G.tool = k; if (k === 'cup' && G.hint && G.hint.tag === 'cup') hint({ x: 0, y: .4, z: 0 }, 'cup2'); }
  else if (k === 'laser') useLaser(); else if (k === 'food') useFood(); else if (k === 'hose') useHose();
  const b = $('tool-' + k); if (b) b.classList.remove('new'); hudTools();
}
function hudTools() {
  for (const b of document.querySelectorAll('.tool')) { const k = b.id.slice(5); b.classList.toggle('sel', G.tool === k);
    const cd = G.cd[k] || 0, mx = (G.cdMax || {})[k] || 1; b.querySelector('.cd').style.height = (k === 'hose' ? (G.hoseN ? 0 : 100) : cd/mx*100).toFixed(0) + '%'; b.classList.toggle('off', k === 'hose' ? !G.hoseN : cd > 0); }
  const low = G.run && LV().tools.includes('cup') && lfMean() < .3; const cb = $('tool-cup'); if (cb) cb.classList.toggle('pulse', low && G.tool !== 'cup');
  const t = G.phase === 'play' ? 1 - G.t/LV().len : 0; $('timeFill').style.width = (t*100).toFixed(1) + '%';
  const dr = G.run && G.phase === 'play' ? dirtyCount()/dirtyLimit() : 0, de = $('dirt');   // ostrzeżenie nad kuwetą
  de.hidden = dr < .7; if (!de.hidden) { const p = toScreen(0, .55, -LF.D/2); de.style.left = p.X + 'px'; de.style.top = Math.max(70, p.Y) + 'px';
    de.className = dr >= 1 ? 'bad' : ''; de.textContent = dr >= 1 ? 'Za brudno! Koty nie wejdą!' : 'Prawie za brudno!';
    if (dr >= 1 && !G.firsts.has('dirtTip')) { G.firsts.add('dirtTip'); say('Za brudno w kuwecie! Koty nie wejdą i nasikają obok. Szybko sprzątaj!', 4.5, true); } }
}
// menu
const PROG = (() => { try { return JSON.parse(localStorage.getItem('kuweta-postep')) || []; } catch (e) { return []; } })();
if (Q.has('wszystkie')) LEVELS.forEach((d, i) => PROG[i] = PROG[i] || 1);
function saveProg() { try { localStorage.setItem('kuweta-postep', JSON.stringify(PROG)); } catch (e) {} }
const lvOpen = i => i === 0 || (PROG[i - 1] || 0) > 0;
function showMenu() {
  if (G.phase !== 'menu' || !cats.length) menuScene();
  G.run = false; G.phase = 'menu'; G.paused = false; $('end').hidden = $('pause').hidden = $('hud').hidden = true; $('menu').hidden = false; $('sub').hidden = true; hint(null);
  if (window.speechSynthesis) speechSynthesis.cancel();
  $('levels').innerHTML = LEVELS.map((d, i) => `<button class="lvl${lvOpen(i) ? '' : ' locked'}${i === LEVELS.length - 1 ? ' boss' : ''}" data-i="${i}" aria-label="Poziom ${i + 1}: ${d.name}"><img src="${ICON['cat_' + d.hero]}" alt=""><b>${i + 1}</b><em>${d.name}</em>` +
    `<span class="st">${[0, 1, 2].map(k => SVG.star(k < (PROG[i] || 0))).join('')}</span>${lvOpen(i) ? '' : `<span class="lk">${SVG.lock}</span>`}</button>`).join('');
  $('levels').querySelectorAll('.lvl').forEach(b => b.addEventListener('click', e => { e.preventDefault(); const i = +b.dataset.i; if (!lvOpen(i)) { critAudioInit(); MIAUS.hiss(.3); return; } startLevel(i); }));
  diffBtn();
}
function diffBtn() { $('bDiff').innerHTML = `<span class="${G.easy ? 'on' : ''}">Łatwy</span><span class="${G.easy ? '' : 'on'}">Normalny</span>`; }
tap('bDiff', () => { G.easy = !G.easy; try { localStorage.setItem('kuweta-latwy', G.easy ? '1' : '0'); } catch (e) {} diffBtn(); critAudioInit(); MIAUS.meow({ mood: G.easy ? 'happy' : 'angry' }); });
tap('bAgain', () => startLevel()); tap('bEasy', () => { G.easy = true; try { localStorage.setItem('kuweta-latwy', '1'); } catch (e) {} startLevel(); }); tap('bRestart', () => startLevel()); tap('bNext', () => startLevel(Math.min(LEVELS.length - 1, G.lv + 1)));
document.addEventListener('visibilitychange', () => { if (document.hidden && G.run && !G.paused && G.phase !== 'end') { G.paused = true; $('pause').hidden = false; } });
tap('bPause', () => { G.paused = true; $('pause').hidden = false; if (window.speechSynthesis) speechSynthesis.cancel(); });
tap('bResume', () => { G.paused = false; $('pause').hidden = true; });
const sndIcons = () => { for (const id of ['bSnd', 'bSnd2']) $(id).innerHTML = G.muted ? SVG_IKONY.cisza : SVG_IKONY.glos; };
const toggleSnd = () => { G.muted = !G.muted; try { localStorage.setItem('kuweta-cisza', G.muted ? '1' : '0'); } catch (e) {} lektorWl(!G.muted); if (AU.master) AU.master.gain.value = G.muted ? 0 : .8; sndIcons(); };
tap('bSnd', toggleSnd); tap('bSnd2', toggleSnd); lektorWl(!G.muted);
tap('bHome', showMenu); tap('bHome2', showMenu); tap('bGames', () => { location.href = '../'; });
$('bGames').innerHTML = SVG_IKONY.dom; $('bHome').innerHTML = $('bHome2').innerHTML = SVG_IKONY.dom; $('bPause').innerHTML = SVG.pause; $('bResume').innerHTML = SVG.play;
$('bAgain').innerHTML = $('bRestart').innerHTML = SVG.again; $('bNext').innerHTML = SVG_IKONY.dalej; $('finger').innerHTML = SVG.finger; sndIcons();

/* =====================================================================
   DOTYK: łopatka / kubek za palcem; stuknięcie kota = pogłaskanie albo przegonienie
   ===================================================================== */
const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), -.2), ndc = new T.Vector2();
function worldAt(X, Y) { ndc.set(X/innerWidth*2 - 1, -(Y/innerHeight)*2 + 1); ray.setFromCamera(ndc, camera); const p = V3(); return ray.ray.intersectPlane(plane, p) ? p : null; }
function catAt(X, Y) { ndc.set(X/innerWidth*2 - 1, -(Y/innerHeight)*2 + 1); ray.setFromCamera(ndc, camera); const hs = ray.intersectObjects(cats.flatMap(c => c.st === 'away' ? [] : c.a.hit), false); return hs.length ? hs[0].object.userData.cat : null; }
const cv = $('c');
cv.addEventListener('pointerdown', e => { if (!G.run || G.paused) return; critAudioInit(); e.preventDefault();
  if (ptr.id !== undefined && ptr.down) return; ptr.id = e.pointerId; try { cv.setPointerCapture(e.pointerId); } catch (er) {}
  ptr.down = true; ptr.sx = e.clientX; ptr.sy = e.clientY; ptr.t0 = G.clock; ptr.moved = false; ptr.cat = catAt(e.clientX, e.clientY); setPtr(e.clientX, e.clientY, true);
  if (ptr.cat) ptr.down = false; });
cv.addEventListener('pointermove', e => { if (ptr.id !== undefined && e.pointerId !== ptr.id && ptr.down) return; if (!G.run) return;
  if (Math.hypot(e.clientX - ptr.sx, e.clientY - ptr.sy) > 14 && ptr.cat) { ptr.cat = null; ptr.down = true; }
  setPtr(e.clientX, e.clientY, e.pointerType === 'mouse' || ptr.down); });
const ptrUp = e => { if (e.pointerId !== ptr.id) return; if (ptr.cat && G.clock - ptr.t0 < .6) tapCat(ptr.cat); ptr.down = false; ptr.cat = null; ptr.id = undefined; };
cv.addEventListener('pointerup', ptrUp); cv.addEventListener('pointercancel', ptrUp);
function setPtr(X, Y, upd) { if (!upd) return; const p = worldAt(X, Y); if (!p) return; ptr.x = p.x; ptr.z = p.z; ptr.has = true; }
function tapCat(c) {
  if (G.phase !== 'play' && G.phase !== 'final') return;
  if (c.st === 'guard') { c.taps++; MIAUS.purr(.8); if (c.taps >= 3) { meow(c, 'sad', 'No dobra…'); setState(c, 'leave'); } else bubble(['Mrr…', 'Mrrrr…'][c.taps - 1] + ' (' + c.taps + '/3)', c.x, 1.1, c.z, 'small', '#7dff6a'); return; }
  if (c.st === 'do' || c.st === 'accDo') { hiss(c); bubble('Nie przeszkadzaj!', c.x, 1.3, c.z, 'small'); return; }
  if (c.inBox && ['sniff', 'dig', 'turn', 'bury', 'roll'].includes(c.st)) { meow(c, 'angry', pick(['Pfff!', 'Obrażam się!', 'Hmpf!'])); exitBox(c, () => { joinQueue(c); c.pat = .7; }); return; }
  if (c.st === 'queue' || c.st === 'lounge' || c.st === 'toQueue') { c.pat = Math.min(1, c.pat + .25); c.a.tickle = 1; MIAUS.purr(1.2); bubble(pick(['Mrrr…', 'Mruu', 'Mrrau!']), c.x, 1, c.z, 'small', '#7dff6a'); c.a.jumpT = .4; }
}

/* =====================================================================
   KAMERA: kuweta duża na środku, kosz z lewej, kolejka z prawej
   ===================================================================== */
const CAM = { el: +Q.get('el') || 47 };
function fitCamera() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w/h; camera.clearViewOffset(); camera.fov = h/w > .6 ? 40 : 30;
  const W = LF.W, D = LF.D, el = CAM.el*PI/180, xl = -W/2 - 1.62, xr = W/2 + 1.45, zb = -D/2 - .45, zf = D/2 + .4, tgt = V3((xl + xr)/2, 0, (zb + zf)/2);
  const pts = [[xl, 0, zb], [xr, 0, zb], [xl, 0, zf], [xr, 0, zf], [xl, .6, zb], [xr, .6, zb]].map(p => V3(...p));
  const lim = { l: -1 + 2*Math.min(90, w*.1)/w, r: 1 - 2*Math.min(90, w*.1)/w, t: 1 - 2*Math.min(54, h*.13)/h, b: -1 + 2*18/h };
  const place = d => { camera.position.set(tgt.x, Math.sin(el)*d, tgt.z + Math.cos(el)*d); camera.lookAt(tgt); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); };
  const ext = () => { let a = 9, b = -9, c = 9, e = -9; for (const p of pts) { const v = p.clone().project(camera); a = Math.min(a, v.x); b = Math.max(b, v.x); c = Math.min(c, v.y); e = Math.max(e, v.y); } return { x0: a, x1: b, y0: c, y1: e }; };
  let lo = 3, hi = 80; for (let i = 0; i < 30; i++) { const m = (lo + hi)/2; place(m); const E = ext(); if (E.x1 - E.x0 <= lim.r - lim.l && E.y1 - E.y0 <= lim.t - lim.b) hi = m; else lo = m; }
  place(hi); const E = ext(), dx = ((lim.l + lim.r) - (E.x0 + E.x1))/2, dy = ((lim.t + lim.b) - (E.y0 + E.y1))/2;
  camera.setViewOffset(w, h, -dx*w/2, dy*h/2, w, h); camera.updateProjectionMatrix();
}
addEventListener('resize', () => { fitCamera(); });

/* =====================================================================
   PĘTLA
   ===================================================================== */
function update(dt) {
  G.clock += dt;
  for (const q of G.later.slice()) if (q.t <= G.clock) { G.later.splice(G.later.indexOf(q), 1); q.fn(); }
  if (G.run && !G.paused) {
    levelUpdate(dt);
    for (const c of cats.slice()) updateCat(c, dt); separate(dt);
    for (const c of cats) if (c.d.kind === 'thief' && G.carry.length && c.swipeCD <= 0 && !busy(c) && c.st !== 'away' && c.st !== 'chase' && scoopNear(c, .8)) {
      c.swipeCD = 7; ZOO.pose(c.a, PETS.POSES.swipe, 14); after(.5, () => ZOO.pose(c.a, null)); dropLoad(c); meow(c, 'happy', 'Pac! Pac!'); }
    updateItems(dt); scoopUpdate(dt); cupUpdate(dt); laserUpdate(dt); foodUpdate(dt); hoseUpdate(dt); updateFlying(dt);
    if (G.phase !== 'end' && G.phase !== 'menu') smellUpdate(dt);
  }
  for (const c of cats) if (c.st !== 'away') placeCat(c, G.paused ? 0 : dt);
  lfApply(); updateParticles(dt);
  if (floorDots && floorDots.dirty) { floorDots.tex.needsUpdate = true; floorDots.dirty = false; }
  if (subT > 0 && (subT -= dt) <= 0) $('sub').hidden = true;
}
let hudT = 0;
function frame(dt) { update(dt); if ((hudT -= dt) <= 0) { hudT = .25; if (G.run) hudTools(); } placeHint(); renderer.render(scene, camera); }
let last = performance.now();
function loop(now) { const dt = Math.min(.05, (now - last)/1000); last = now; frame(G.paused ? 0 : dt); requestAnimationFrame(loop); }

// start: ikony, menu; tło menu = kuweta z poziomu 1 i Czoko
makeIcons(); $('scoreIco').src = $('endIco').src = ICON.poo;
function menuScene() { cats.slice().forEach(removeCat); items.slice().forEach(removeItem); seed = 900; catId = 0; buildLevel(LEVELS[0]); fitCamera();
  const c = makeCat('czoko'); c.x = .2; c.z = .1; c.inBox = true; c.y = surfY(.2, .1) - .02; c.st = 'menuCat'; c.ang = -.5; ZOO.pose(c.a, PETS.POSES.sit, 6); c.a.tailUp = .9; }
menuScene();
$('crew').innerHTML = ['czoko', 'siuska', 'kopek', 'plamka', 'tarzan', 'pudlo', 'bonifacy', 'lapek', 'tygrysek', 'kitten'].map((k, i) => `<img src="${ICON['cat_' + k]}" alt="" title="${CATDEF[k].name}" style="animation-delay:${(i*.11).toFixed(2)}s">`).join('');
showMenu();
const QL = +Q.get('poziom'); if (QL >= 1 && QL <= LEVELS.length && !IS_TEST) startLevel(QL - 1);

/* =====================================================================
   TESTY (?test): robot sprząta jak gracz — jedzie łopatką do najbliższej rzeczy, potem do kosza; dosypuje żwirek
   ===================================================================== */
const robot = { on: false, tgt: null, skill: 1 };
function robotStep(dt) {
  if (!robot.on || !G.run) return; const R = robot; if (R.lazy && (G.clock % 10) > 10*R.lazy) { ptr.down = false; return; }
  const pud = items.find(i => i.k === 'pud' && !i.carried);
  if (pud && LV().tools.includes('cup')) { G.tool = 'cup'; ptr.has = true; ptr.down = true; ptr.x = pud.x; ptr.z = pud.z; return; }
  if (LV().tools.includes('cup') && lfMean() < .28) { G.tool = 'cup'; ptr.has = true; ptr.down = true; let mi = 0; LF.h.forEach((v, i) => { if (v < LF.h[mi]) mi = i; }); ptr.x = -LF.W/2 + (mi % LF.nx)/(LF.nx - 1)*LF.W; ptr.z = -LF.D/2 + Math.floor(mi/LF.nx)/(LF.nz - 1)*LF.D; return; }
  if (R.useSpec && queue().length >= 3) { if (LV().tools.includes('laser') && !G.cd.laser) useLaser(); else if (LV().tools.includes('food') && !G.cd.food) useFood(); }
  if (G.hoseN && G.smell > 70) useHose();
  G.tool = 'scoop'; const load = G.carry.reduce((s, i) => s + WEIGHT[i.k], 0), D = DIFF();
  const avail = items.filter(i => !i.carried && WEIGHT[i.k] && load + WEIGHT[i.k] <= D.cap);
  const tg = (!avail.length && load) || load >= D.cap ? SPOT.bin : avail.sort((a, b) => dist2(a.x, a.z, scoop.position.x, scoop.position.z) - dist2(b.x, b.z, scoop.position.x, scoop.position.z))[0];
  if (!tg) { ptr.down = false; return; }
  const sp = 3.2*R.skill*dt, dx = tg.x - ptr.x, dz = tg.z - ptr.z, d = Math.hypot(dx, dz); ptr.has = true; ptr.down = true;
  if (d > sp) { ptr.x += dx/d*sp; ptr.z += dz/d*sp; } else { ptr.x = tg.x; ptr.z = tg.z; }
}
if (IS_TEST) { window.TEST = { G, cats, items, LF, startLevel, showMenu, tapCat, useLaser, useFood, useHose, toScreen, robot, PROG, scoop, SLOTS,
  step(sec, dt = 1/30) { for (let t = 0; t < sec; t += dt) { robotStep(dt); update(dt); } hudTools(); }, render() { placeHint(); renderer.render(scene, camera); },
  info() { return { phase: G.phase, t: +G.t.toFixed(1), smell: +G.smell.toFixed(1), cleaned: G.cleaned, items: items.length, cats: cats.map(c => c.name + ':' + c.st), acc: G.accidents, lit: +lfMean().toFixed(2), stars: G.stars }; } };
  renderer.render(scene, camera); }
else requestAnimationFrame(loop);
