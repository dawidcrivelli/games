'use strict';
// Kurnik — świat: renderer, paleta, kurnik z bali, płot „Alcatraz” (ulepszenia widoczne: drut kolczasty, pastuch, płyty),
// miejsca na pułapki i wieże, las, pora dnia (dzień → złote popołudnie → noc z księżycem i świetlikami → świt), kamera.
// ?lite — słaba grafika; ?hq — pełna także w teście.
if (!window.THREE) { $('err').hidden = false; throw new Error('brak three.js'); }

const Q = new URLSearchParams([location.search.slice(1), window.GAME_Q || ''].join('&')), IS_TEST = Q.has('test');
const FX0 = -8.5, FX1 = 6.5, FZ0 = -5.5, FZ1 = 5.5, FH = 2.4;           // płot: prostokąt i wysokość
const COOP = { x: -4.6, z: -2.9, w: 5, d: 3.4, h: 2.3, lift: .5 };     // kurnik na nóżkach, drzwiczki z pochylnią od frontu (+z)
const DOOR = { x: COOP.x + .1, z: COOP.z + COOP.d/2 + 1.5 };           // dół pochylni (tu wychodzą kury od babci)
const V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
seed = 7;

/* ---------- renderer, scena, światło (słaba grafika: SwiftShader / ?lite — bez cieni, mniej pikseli) ---------- */
const GL_NAME = (() => { try { const g = document.createElement('canvas').getContext('webgl'), e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; } catch (e) { return ''; } })();
const LITE = !Q.has('hq') && (Q.has('lite') || /swiftshader|llvmpipe|software/i.test(GL_NAME));
const renderer = new T.WebGLRenderer({ canvas: $('c'), antialias: !LITE });
renderer.setPixelRatio(LITE ? (IS_TEST ? 1 : .6) : Math.min(devicePixelRatio || 1, 1.75));
renderer.shadowMap.enabled = !LITE; renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(); scene.fog = new T.Fog(0xcfe8f3, 70, 260);
const camera = new T.PerspectiveCamera(34, 1, .5, 900); scene.add(camera);
const hemi = new T.HemisphereLight(0xdff1ff, 0x7d7040, .6), sun = new T.DirectionalLight(0xfff1d0, .8), SUN_DIR = V3(20, 46, 26);
sun.castShadow = !LITE; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006;
Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 16, bottom: -16, near: 1, far: 120 });
scene.add(hemi, sun, sun.target);
const coopLamp = new T.PointLight(0xffc870, 0, 14, 1.6); coopLamp.position.set(COOP.x + 1.2, 2.6, COOP.z + 2.6); scene.add(coopLamp);
ZOO.cfg.cast = !LITE;

/* ---------- paleta ---------- */
const grassTex = tex(256, 256, (g, w, h) => { g.fillStyle = '#6fae4c'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4200; i++) { g.strokeStyle = ['#5f9e42', '#7cbc58', '#548f3a', '#8bc864'][i & 3]; g.globalAlpha = .55; const x = rnd()*w, y = rnd()*h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rr(-2, 2), y - rr(2, 6)); g.stroke(); } }, 60, 60);
const yardTex = tex(256, 256, (g, w, h) => { g.fillStyle = '#b99a62'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1600; i++) { g.fillStyle = ['#a88a55', '#c9ab72', '#9b7d4a', '#7fae52', '#d8c080'][i % 5]; g.globalAlpha = .55; g.fillRect(rnd()*w, rnd()*h, rr(2, 6), rr(1, 3)); } }, 6, 4);
const logTex = tex(128, 128, (g, w, h) => { const n = 6, rh = h/n;            // bale ułożone poziomo, każda zaokrąglona światłem
  for (let i = 0; i < n; i++) { const gr = g.createLinearGradient(0, i*rh, 0, (i + 1)*rh); gr.addColorStop(0, '#7a4a22'); gr.addColorStop(.2, '#d9a466'); gr.addColorStop(.55, '#c08648'); gr.addColorStop(1, '#6a3d1a');
    g.fillStyle = gr; g.fillRect(0, i*rh, w, rh); g.strokeStyle = 'rgba(90,50,20,.35)'; for (let k = 0; k < 3; k++) { g.beginPath(); const y = i*rh + rr(4, rh - 4); g.moveTo(rnd()*w, y); g.lineTo(rnd()*w, y + rr(-1, 1)); g.stroke(); } } }, 2, 2);
const roofTex = tex(128, 128, (g, w, h) => { g.fillStyle = '#8e2a1c'; g.fillRect(0, 0, w, h);      // gonty: rzędy zaokrąglonych dachówek
  for (let r = 0; r < 8; r++) for (let c = 0; c < 9; c++) { const x = (c + (r % 2)*.5)*w/8 - 8, y = r*h/8; g.fillStyle = ['#c8402c', '#b8382a', '#d0503a'][(r + c) % 3];
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + w/8 - 2, y); g.lineTo(x + w/8 - 2, y + h/8 - 5); g.quadraticCurveTo(x + w/16, y + h/8 + 3, x, y + h/8 - 5); g.closePath(); g.fill(); } }, 3, 2);
const wireTex = tex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#d8dde0'; g.lineWidth = 3;   // siatka w romby (przezroczysta)
  g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke(); g.strokeStyle = '#7d868c'; g.lineWidth = 1; g.stroke(); });
const M = {
  grass: lam(0xffffff, { map: grassTex }), yard: lam(0xffffff, { map: yardTex }), log: lam(0xffffff, { map: logTex }), roof: lam(0xffffff, { map: roofTex }),
  wood: lam(0xa86b34), woodD: lam(0x6e4220), plank: lam(0xd9a466), white: lam(0xfff4df), straw: lam(0xe8c56a), red: lam(0xd8301f), leaf: lam(0x3f8f3a), leaf2: lam(0x5aa848), trunk: lam(0x6b4423),
  post: lam(0x8a6a4a), steel: pho(0x8f989f, { metalness: .7, roughness: .38 }), wire: lam(0xffffff, { map: wireTex, transparent: true, alphaTest: .4, side: T.DoubleSide }),
  ins: lam(0xffd23f), elec: new T.MeshBasicMaterial({ color: 0x6a5a40 }), win: pho(0x35506e, { roughness: .1, metalness: .4 }), hill: lam(0x7fb85a), hill2: lam(0x6aa64c),
  concrete: lam(0xb9b5ac), gold: pho(0xffc83a, { metalness: .8, roughness: .25, emissive: 0x4a3000 }),
  cloud: new T.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, opacity: .93 }),
  beam: new T.MeshBasicMaterial({ color: 0xfff6b0, transparent: true, opacity: .1, depthWrite: false, side: T.DoubleSide }),
  shadow: new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .35, depthWrite: false }),
  ring: new T.MeshBasicMaterial({ color: 0xfff36a, transparent: true, opacity: .75, depthWrite: false }),
  egg: lam(0xfff3dc), eggB: lam(0xe2b07a), bomb: lam(0x2b2b33), fuse: lam(0xc9b48a), star: new T.MeshBasicMaterial({ color: 0xffd23f }),
  soot: lam(0x2a2422), xray: new T.MeshBasicMaterial({ color: 0x9ff3ff }), xray2: new T.MeshBasicMaterial({ color: 0x1c2a40 }), rubber: pho(0xffe23a, { roughness: .3, metalness: 0 }),
  wet: lam(0x7a4a2a), green: new T.MeshBasicMaterial({ color: 0x9be05a, transparent: true, opacity: .5, depthWrite: false }),
  glove: pho(0xd8201a, { roughness: .4, metalness: 0 }), cuff: lam(0xfff4df), spring: pho(0xc7ced3, { metalness: .8, roughness: .3 }), flash: new T.MeshBasicMaterial({ color: 0xfff2a0, transparent: true, depthWrite: false }),
  sack: lam(0xb8935a), balloon: pho(0xe8433a, { roughness: .3, metalness: .05 }), iron: pho(0x4a6c8c, { metalness: .5, roughness: .45 }),
};
const WEATHER = { top: 0x4f9fe6, hor: 0xe2f3f8, fog: 0xcfe8f3, fn: 80, ff: 300, sun: 0xfff1d0, si: .8, sd: [20, 46, 26], hs: 0xdff1ff, hg: 0x7d7040, hi: .62, cloud: 0xffffff, co: .93, sunVis: 1, wind: .6, lamp: 0 };
skyInit(scene, WEATHER); applyWeather(WEATHER, { scene, renderer, sun, hemi, sunDir: SUN_DIR, cloud: M.cloud, win: M.win });
particlesInit(scene, 1200); smokeInit(scene, dotTex);
const shade = o => { o.traverse(m => { if (m.isMesh) { m.castShadow = !LITE && !m.material.transparent; m.receiveShadow = true; } }); return o; };

/* =====================================================================
   ŚWIAT: łąka, podwórko, kurnik z bali, płot, las
   ===================================================================== */
const ground = mesh(new T.PlaneGeometry(400, 400), M.grass, 0, 0, 0, scene); ground.rotation.x = -PI/2; ground.receiveShadow = true;
const yard = mesh(new T.PlaneGeometry(FX1 - FX0, FZ1 - FZ0), M.yard, 0, .01, 0, scene); yard.rotation.x = -PI/2; yard.receiveShadow = true;

function buildCoop() {
  const g = new T.Group(), { w, d, h, lift } = COOP, top = lift + h;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cylY(.12, lift + .1, M.woodD, sx*(w/2 - .3), (lift + .1)/2, sz*(d/2 - .3), g);
  box(w + .1, .14, d + .1, M.woodD, 0, lift, 0, g);
  box(w, h, d, M.log, 0, lift + h/2, 0, g);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cylY(.16, h + .1, M.plank, sx*w/2, lift + h/2, sz*d/2, g, 8);   // końce bali w narożnikach
  const gable = new T.Shape([new T.Vector2(-d/2 - .05, 0), new T.Vector2(d/2 + .05, 0), new T.Vector2(0, 1.4)]);
  for (const sx of [-1, 1]) mesh(new T.ExtrudeGeometry(gable, { depth: .2, bevelEnabled: false }), M.log, sx*w/2 - .1, top, 0, g).rotation.y = PI/2;
  const ang = Math.atan2(1.4, d/2), len = (d/2 + .45)/Math.cos(ang);                     // dach dwuspadowy, kalenica wzdłuż x
  for (const sz of [-1, 1]) box(w + .7, .16, len, M.roof, 0, top + 1.48 - len/2*Math.sin(ang), sz*len/2*Math.cos(ang), g).rotation.x = sz*ang;
  cylX(.12, w + .8, M.woodD, 0, top + 1.45, 0, g);                                       // kalenica
  const fz = d/2 + .02;                                                                    // front: drzwi, okno z kwiatami, tabliczka, pochylnia
  box(.95, 1.6, .06, M.woodD, -1.3, lift + .85, fz, g);
  for (const s of [1, -1]) box(.08, 1.7, .04, M.plank, -1.3, lift + .85, fz + .04, g).rotation.z = s*.53;
  box(.9, .7, .05, M.white, 1.2, lift + 1.4, fz, g); box(.74, .56, .06, M.win, 1.2, lift + 1.4, fz + .01, g);
  box(.06, .56, .08, M.white, 1.2, lift + 1.4, fz + .03, g); box(.74, .06, .08, M.white, 1.2, lift + 1.4, fz + .03, g);
  box(1, .22, .25, M.wood, 1.2, lift + .98, fz + .14, g);
  for (let i = 0; i < 5; i++) ell(.09, .09, .09, i % 2 ? M.red : lam(0xffd23f), .82 + i*.19, lift + 1.15, fz + .16, g);
  for (let i = 0; i < 5; i++) ell(.1, .06, .1, M.leaf, .78 + i*.2, lift + 1.1, fz + .2, g);
  box(1.6, .42, .06, signMat('KURNIK', '#7a4a22', '#ffe9b0'), -.05, top - .3, fz + .02, g);
  box(.55, .6, .05, lam(0x2a1a0c), .1, lift + .32, fz, g);                                   // otwór dla kur
  const ramp = box(.6, .06, 1.5, M.plank, .1, lift/2, fz + .66, g); ramp.rotation.x = Math.atan2(lift, 1.5);
  for (let i = 0; i < 5; i++) box(.6, .04, .05, M.woodD, .1, lift*(1 - (i + .5)/5) + .04, fz + .1 + (i + .5)*.27, g);
  box(.7, .8, d - .6, M.log, w/2 + .35, lift + .7, 0, g); box(.95, .08, d - .4, M.roof, w/2 + .4, lift + 1.2, 0, g).rotation.z = -.35;   // gniazda z boku
  cylY(.03, .9, M.steel, 0, top + 1.9, 0, g); box(.8, .05, .05, M.steel, 0, top + 2.1, 0, g).rotation.y = .6;
  const cock = new T.Shape([[0, 0], [.3, 0], [.38, .18], [.3, .34], [.36, .46], [.24, .5], [.18, .34], [.04, .32], [-.12, .5], [-.1, .2]].map(p => new T.Vector2(p[0], p[1])));
  mesh(new T.ExtrudeGeometry(cock, { depth: .03, bevelEnabled: false }), lam(0x2a2a2a), -.12, top + 2.15, 0, g);   // kogucik na dachu
  const out = bake(g); out.position.set(COOP.x, 0, COOP.z); scene.add(shade(out)); return out;
}
const FARM = { coop: buildCoop() };                // części gospodarstwa podmieniane w bonusie (scenery.js)

// Płot: słupki i siatka od początku; ulepszenia (drut kolczasty, pastuch, płyty) to osobne grupy, widoczne po zakupie
const WIRES = {};                                  // WIRES['nx,nz'] — siatka danego boku (trzęsie się przy wspinaczce)
const FENCE_UP = {};
function buildFence() {
  const base = new T.Group(), barbed = new T.Group(), electric = new T.Group(), plates = new T.Group();
  const ring = new T.TorusGeometry(.26, .016, 4, 10), sides = [[FX0, FZ0, FX1, FZ0], [FX1, FZ0, FX1, FZ1], [FX1, FZ1, FX0, FZ1], [FX0, FZ1, FX0, FZ0]];
  for (const [x0, z0, x1, z1] of sides) {
    const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0)/L, uz = (z1 - z0)/L, mx = (x0 + x1)/2, mz = (z0 + z1)/2, n = Math.round(L/2), rotY = -Math.atan2(uz, ux);
    let nx = -uz, nz = ux; if (nx*mx + nz*mz < 0) { nx = -nx; nz = -nz; }                // normalna na zewnątrz: tam pastuch
    for (let i = 0; i < n; i++) { const x = x0 + ux*i*L/n, z = z0 + uz*i*L/n; cylY(.1, FH + .5, M.post, x, (FH + .5)/2, z, base, 8);
      for (const y of [.55, 1.45]) box(.08, .08, .08, M.ins, x + nx*.12, y, z + nz*.12, electric); }
    for (let t = .2; t < L; t += .42) mesh(ring, M.steel, x0 + ux*t, FH + .55, z0 + uz*t, barbed).rotation.y = Math.atan2(ux, uz);   // drut kolczasty w zwojach
    for (const y of [.55, 1.45]) cylX(.015, L, M.elec, mx + nx*.15, y, mz + nz*.15, electric, 4).rotation.set(0, rotY, PI/2);
    for (const o of [-.7, .7]) box(L + 1.4, .08, 1.2, M.concrete, mx + nx*o, .03, mz + nz*o, plates).rotation.y = rotY;      // płyty po obu stronach
    const wv = WIRES[nx + ',' + nz] = mesh(new T.PlaneGeometry(L, FH), M.wire.clone(), mx, FH/2, mz, scene); wv.rotation.y = rotY; wv.userData = { x: mx, z: mz };
    wv.material.map = wireTex.clone(); wv.material.map.needsUpdate = true; wv.material.map.repeat.set(L/.5, FH/.5);
  }
  box(1.5, .7, .05, signMat('UWAGA! PRĄD', '#ffd23f', '#1a1a1a'), 3.4, 1.1, FZ1 + .16, electric);
  box(2.2, .6, .05, signMat('LISOM WSTĘP WZBRONIONY', '#f4f1e6', '#b0351f'), -4.6, 1.1, FZ1 + .16, base);
  scene.add(FARM.fence = shade(bake(base)));
  for (const [k, g] of Object.entries({ barbed, electric, plates })) { const b = shade(bake(g)); b.visible = false; scene.add(FENCE_UP[k] = b); }
  FENCE_UP.plates.traverse(m => { if (m.isMesh) m.castShadow = false; });
}
buildFence();
// karmnik (lepsze ziarno) i złota grzęda na dachu — też widoczne dopiero po zakupie
{ const g = new T.Group(); box(1.6, .3, .5, M.wood, 0, .3, 0, g); box(1.5, .12, .4, M.straw, 0, .44, 0, g); for (const s of [-1, 1]) box(.08, .5, .5, M.woodD, s*.8, .3, 0, g);
  g.position.set(COOP.x + 3.4, 0, COOP.z + 2.6); FENCE_UP.feed = shade(bake(g)); FENCE_UP.feed.position.copy(g.position); FENCE_UP.feed.visible = false; scene.add(FENCE_UP.feed);
  const r = new T.Group(); cylX(.07, 2.4, M.gold, 0, 0, 0, r); for (const s of [-1, 1]) cylY(.05, .5, M.gold, s*1.1, -.25, 0, r); ell(.15, .15, .15, M.gold, 0, .12, 0, r);
  r.position.set(COOP.x, COOP.lift + COOP.h + 1.9, COOP.z + .35); r.visible = false; scene.add(FENCE_UP.gold = r); }

// miejsca: pułapki przy płocie od środka, wieże w narożnikach i na środku; dla każdego miejsca znacznik (żółty krąg)
const TRAP_SLOTS = [[FX1 - 1.3, -2.2], [FX1 - 1.3, 0], [FX1 - 1.3, 2.2], [-5, FZ1 - 1.3], [-1.6, FZ1 - 1.3], [2, FZ1 - 1.3], [.4, FZ0 + 1.3], [3.2, FZ0 + 1.3], [FX0 + 1.3, 1.2], [FX0 + 1.3, 3.4]];
const TOWER_SLOTS = [[5.1, -4.1], [5.1, 4.1], [-7.1, 4.1], [-.9, -4.1], [1.4, .6]];
const SLOTS = [...TRAP_SLOTS.map(([x, z]) => ({ kind: 'trap', x, z })), ...TOWER_SLOTS.map(([x, z]) => ({ kind: 'tower', x, z }))];
const ringGeo = new T.RingGeometry(.55, .75, 28); ringGeo.rotateX(-PI/2);
SLOTS.forEach(s => { s.mark = mesh(ringGeo, M.ring, s.x, .05, s.z, scene); s.mark.visible = false; s.mark.renderOrder = 3; s.def = null; });

// las wokół, pagórki, chmury
{ const g = new T.Group();
  for (let i = 0; i < 70; i++) { const a = rr(0, TAU), r = rr(17, 34), x = Math.cos(a)*r*1.3, z = Math.sin(a)*r - 4; if (z > 9 && Math.abs(x) < 26) continue;
    const s = rr(.8, 1.5); cylY(.22*s, 1.4*s, M.trunk, x, .7*s, z, g, 6); cone(1.3*s, 0, 2.6*s, i % 2 ? M.leaf : M.leaf2, x, 2.4*s, z, g, 8); cone(1*s, 0, 2*s, i % 2 ? M.leaf2 : M.leaf, x, 3.4*s, z, g, 8); }
  scene.add(FARM.forest = shade(bake(g)));
  for (let i = 0; i < 6; i++) ell(rr(30, 55), rr(8, 16), rr(20, 30), i % 2 ? M.hill : M.hill2, rr(-120, 120), -2, rr(-110, -70), scene, 16).receiveShadow = true;
  for (let i = 0; i < 7; i++) { const c = new T.Group(); for (let k = 0; k < 5; k++) ell(rr(2.4, 3.6), rr(1.6, 2.4), rr(2, 3), M.cloud, k*2.2 - 4.4, Math.sin(k)*.8, rr(-1, 1), c, 10);
    c.position.set(rr(-90, 90), rr(28, 40), rr(-160, -90)); scene.add(c); } }

/* =====================================================================
   PORA DNIA: klucze (k = część dnia gry) → niebo, mgła, słońce/księżyc, światło nieba; noc: księżyc, gwiazdy, lampa w kurniku, świetliki
   ===================================================================== */
const SKY_KEYS = [
  { k: 0,   top: 0x6f9ee0, hor: 0xffd6b8, fog: 0xf0dccc, sun: 0xffe0c0, si: .7, sd: [-40, 22, 26], hs: 0xffe8dc, hg: 0x6f6a50, hi: .62 },
  { k: .2,  top: 0x4f9fe6, hor: 0xe2f3f8, fog: 0xcfe8f3, sun: 0xfff1d0, si: .82, sd: [10, 48, 24], hs: 0xdff1ff, hg: 0x7d7040, hi: .62 },
  { k: .42, top: 0x5a7cc0, hor: 0xffb85a, fog: 0xf2c588, sun: 0xffa050, si: .9, sd: [44, 18, 24], hs: 0xffd59a, hg: 0x7a5530, hi: .5 },
  { k: .55, top: 0x2a2f68, hor: 0xc8708a, fog: 0x6a5070, sun: 0xc07aa0, si: .45, sd: [50, 8, 18], hs: 0x9a88c0, hg: 0x3a3048, hi: .45 },
  { k: .62, top: 0x0b1432, hor: 0x24365e, fog: 0x1c2848, sun: 0x9fb4ff, si: .42, sd: [-24, 40, 18], hs: 0x5a6aa0, hg: 0x202030, hi: .48 },
  { k: .93, top: 0x0b1432, hor: 0x24365e, fog: 0x1c2848, sun: 0x9fb4ff, si: .42, sd: [-24, 40, 18], hs: 0x5a6aa0, hg: 0x202030, hi: .48 },
  { k: 1,   top: 0x7a9ad8, hor: 0xffc8b0, fog: 0xf4d6cc, sun: 0xffd0b0, si: .66, sd: [-46, 18, 26], hs: 0xffe0d8, hg: 0x6f6a50, hi: .62 },
];
const NIGHT = { from: .58, to: .95 };                     // noc w tym przedziale (lampy, świetliki, muzyka nocna)
const cA = new T.Color(), cB = new T.Color(), lerpHex = (a, b, t) => cA.setHex(a).lerp(cB.setHex(b), t).getHex();
let skyK = -1;
function setDayTime(k) {
  if (Math.abs(k - skyK) < .004) return; skyK = k;
  let i = 0; while (i < SKY_KEYS.length - 2 && SKY_KEYS[i + 1].k < k) i++;
  const A = SKY_KEYS[i], B = SKY_KEYS[i + 1], t = clamp((k - A.k)/(B.k - A.k), 0, 1);
  setSky(lerpHex(A.top, B.top, t), lerpHex(A.hor, B.hor, t)); scene.fog.color.setHex(lerpHex(A.fog, B.fog, t));
  sun.color.setHex(lerpHex(A.sun, B.sun, t)); sun.intensity = lerp(A.si, B.si, t); SUN_DIR.set(...A.sd.map((v, j) => lerp(v, B.sd[j], t))); sun.position.copy(SUN_DIR);
  hemi.color.setHex(lerpHex(A.hs, B.hs, t)); hemi.groundColor.setHex(lerpHex(A.hg, B.hg, t)); hemi.intensity = lerp(A.hi, B.hi, t);
  const night = k > NIGHT.from - .03 && k < NIGHT.to + .02;
  moon.visible = stars.visible = night; sunBall.visible = !night; sunBall.position.copy(SUN_DIR).normalize().multiplyScalar(600);
  coopLamp.intensity = night ? 1.3 : 0; M.win.emissive.setHex(night ? 0xffb84a : 0); M.beam.opacity = night ? .22 : .08;
  M.cloud.color.setHex(lerpHex(0xffffff, 0x3a4468, clamp((k - .5)*8, 0, 1)*clamp((.98 - k)*12, 0, 1)));
}
const isNight = k => k > NIGHT.from && k < NIGHT.to;
function fireflies(dt) { if (rnd() < dt*6) { const a = rr(0, TAU), r = rr(9, 14); emit(Math.cos(a)*r, rr(.3, 1.6), Math.sin(a)*r*.8, rr(-.3, .3), rr(-.1, .2), rr(-.3, .3), rr(1.5, 3), .8, 1, .4, 0); } }

/* ---------- kamera: cały płot i pas za nim w kadrze, niezależnie od proporcji ekranu ---------- */
const look = V3(1.6, .4, 1.5), camBase = V3(), shakeV = V3();
function fitCamera() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w/h;
  const k = Math.max(1, 1.95/camera.aspect)*(camera.aspect > 2.1 ? 1 : 1.04); camBase.set(1.6, 12*k, 14.8*k); camera.updateProjectionMatrix();
}
addEventListener('resize', fitCamera); fitCamera();
const VS = V3();
function toScreen(x, y, z) { VS.set(x, y, z).project(camera); return [(VS.x + 1)/2*innerWidth, (1 - VS.y)/2*innerHeight]; }

// wieża strażnicza w tylnym lewym rogu (dekoracja): kura w hełmie, reflektor omiata las — w nocy jasny snop
const watch = new T.Group(); watch.position.set(FX0 + 1.2, 0, FZ0 + 1.2); scene.add(watch);
{ const g = new T.Group();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cylY(.09, 4.2, M.woodD, sx*.7, 2.1, sz*.7, g, 6).rotation.set(sz*.05, 0, -sx*.05);
  box(1.9, .14, 1.9, M.plank, 0, 4.1, 0, g);
  for (const [x, z, r] of [[0, .9, 0], [0, -.9, 0], [.9, 0, PI/2], [-.9, 0, PI/2]]) box(1.9, .5, .06, M.wood, x, 4.42, z, g).rotation.y = r;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cylY(.05, 1.3, M.woodD, sx*.85, 4.8, sz*.85, g, 5);
  cone(1.55, 0, .8, M.roof, 0, 5.85, 0, g, 4).rotation.y = PI/4;
  watch.add(shade(bake(g))); }
const guard = ZOO.MK.chicken(); guard.root.scale.setScalar(.55); guard.root.position.set(-.1, 4.2, .1); watch.add(guard.root);
ell(.24, .14, .24, lam(0x4a5a3a), 0, .1, 0, guard.hat);                                  // hełm
const lampHead = new T.Group(); lampHead.position.set(.6, 4.75, .6); watch.add(lampHead);
cylZ(.2, .35, M.steel, 0, 0, .1, lampHead); mesh(new T.ConeGeometry(2.2, 14, 20, 1, true), M.beam, 0, 0, 7.2, lampHead).rotation.x = -PI/2;

/* =====================================================================
   WSPÓLNE: stan gry, kolejka opóźnień (czas gry), cząstki, podmiana skóry, efekty z czasem trwania, dźwięki
   ===================================================================== */
const G = { t: 0, mode: 'menu', night: 0, N: null, time: 0, eggs: 0, got: 0, chased: 0, lost: { eggs: 0, hens: 0 }, up: {}, build: null, waveI: 0,
  shake: 0, snd: false, muted: false, broomCd: 0, seen: {}, endT: 0 };
const later = [];                                                  // opóźnienia w czasie gry (TEST.step je obejmuje)
const after = (d, f) => later.push({ t: G.t + d, f });
function dust(x, y, z, n, col, sp = 3, grav = 9, life = .8) { for (let i = 0; i < n; i++) emit(x, y, z, rr(-sp, sp), rr(sp*.4, sp*1.4), rr(-sp, sp), life*rr(.6, 1.2), col[0], col[1], col[2], grav); }
const COL = { grain: [1, .85, .3], dirt: [.45, .3, .15], spark: [.7, .95, 1], fire: [1, .6, .15], feather: [1, .97, .9], rust: [.8, .4, .18], shell: [1, .96, .86],
  water: [.55, .8, 1], pepper: [.75, .25, .1], stink: [.6, .9, .3], wood: [.75, .5, .25], gold: [1, .85, .3] };
// ciało do podmiany skóry: zwęglony lis, błysk prądu, gumowa kura, mokry lis (oczy zostają)
function setSkin(a, mat) { a.root.traverse(o => { if (!o.isMesh || o.userData.nd) return; if (!o.userData.m0) o.userData.m0 = o.material; o.material = mat || o.userData.m0; }); }
// efekty z czasem trwania: f(k, dt) co klatkę, obiekt o usuwany na końcu
const FX = [];
function addFx(d, f, o) { if (o) scene.add(o); FX.push({ d, t: 0, f, o }); return o; }
function updateFx(dt) { for (let i = FX.length - 1; i >= 0; i--) { const e = FX[i]; e.t += dt; e.f(Math.min(1, e.t/e.d), dt); if (e.t >= e.d) { if (e.o) scene.remove(e.o); FX.splice(i, 1); } } }
const starGeo = new T.ExtrudeGeometry(new T.Shape([...Array(10)].map((_, i) => new T.Vector2(Math.cos(i*PI/5 + PI/2)*(i % 2 ? .07 : .16), Math.sin(i*PI/5 + PI/2)*(i % 2 ? .07 : .16)))), { depth: .04, bevelEnabled: false });
const smooth = k => k*k*(3 - 2*k);

/* ---------- dźwięki: nagrane próbki (lib/audio/samples.js, Scratch + Wikimedia Commons); zwierzęta nie częściej niż co chwilę ---------- */
const SND = sampleBank(CARTOON_SAMPLES), ANIMAL_GAP = { hen: .38, bark: .55, honk: .65, crow: 1.5, achoo: .18 }, TRIPLE = { build: [0, .14, .31], snip: [0, .29, .61] };
const S = Object.fromEntries(Object.keys(CARTOON_SAMPLES).map(k => [k, ANIMAL_GAP[k] ? SND.throttled(k, ANIMAL_GAP[k]) : TRIPLE[k] ? () => TRIPLE[k].forEach(delay => SND.play(k, { delay })) : () => SND.play(k)]));
S.squawk = S.hen;
