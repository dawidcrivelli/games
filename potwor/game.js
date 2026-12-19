'use strict';
if (!window.THREE) { $('err').style.display = 'flex'; $('menu').hidden = true; throw new Error('brak three.js'); }

/* =====================================================================
   POTWÓR W MIEŚCIE: wielki stwór burzy miasto z Taxi (models/town.js), wojsko usypia go poduszkami.
   ?test — bez pętli rAF (tools/quick.mjs), ?lite / ?hq — słaba / pełna grafika, ?poziom=3, ?potwor=rex, ?wszystkie — bez kłódek.
   ===================================================================== */
const Q = new URLSearchParams([location.search.slice(1), window.GAME_Q || ''].join('&')), IS_TEST = Q.has('test');
const S = { cam:0, muted:false, running:false, started:false, ended:false, lvl:0, mon:'lizard' };
const SAVE = { stars:[0, 0, 0, 0, 0], mon:'lizard', muted:false };
try { Object.assign(SAVE, JSON.parse(localStorage.getItem('potwor') || '{}')); } catch (e) {}
const save = () => { try { localStorage.setItem('potwor', JSON.stringify(SAVE)); } catch (e) {} };
S.muted = !!SAVE.muted;
seed = (/^#s(\d+)$/.test(location.hash) ? +location.hash.slice(2) : IS_TEST ? 4242 : Math.random()*2147483647) | 0;
let time = 0, shake = 0;
const tmpV = new T.Vector3();

/* ---------- renderer, scena, światło ---------- */
const renderer = new T.WebGLRenderer({ canvas:$('c'), antialias:true, powerPreference:'high-performance' });
const GLX = renderer.getContext(), GLD_INFO = GLX.getExtension('WEBGL_debug_renderer_info'), GL_NAME = GLD_INFO ? GLX.getParameter(GLD_INFO.UNMASKED_RENDERER_WEBGL) : '';
const LITE = !Q.has('hq') && (Q.has('lite') || /swiftshader|llvmpipe|software/i.test(GL_NAME));     // bez GPU: bez cieni, mniej pikseli
renderer.setPixelRatio(+Q.get('q') || (LITE ? 1 : Math.min(window.devicePixelRatio || 1, 2)));
renderer.shadowMap.enabled = !LITE; renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(); scene.fog = new T.Fog(0xcfe8f3, 110, 420);
const camera = new T.PerspectiveCamera(58, 1, .3, 1500), resize = fitView(renderer, camera);
scene.add(camera);
const hemi = new T.HemisphereLight(0xdff1ff, 0x7d7040, .56), sun = new T.DirectionalLight(0xfff1d0, .72), SUN_DIR = new T.Vector3(26, 46, 20);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0008;
{ const sc = sun.shadow.camera; sc.left = -50; sc.right = 50; sc.top = 50; sc.bottom = -50; sc.near = 1; sc.far = 220; sc.updateProjectionMatrix(); }
scene.add(hemi); scene.add(sun); scene.add(sun.target);

/* ---------- miasto (models/town.js): każdy budynek osobno, bez skoczni ---------- */
const M = townPalette(), anims = [];
skyInit(scene, TOWN_WEATHERS[0]);
const { clouds, birds, turbines } = townScenery();
particlesInit(scene, LITE ? 400 : 900); scene.children[scene.children.length - 1].material.size = 1.5;      // widok z daleka: większe drobinki
smokeInit(scene, dotTex);
const WORLD = { scene, renderer, sun, hemi, sunDir:SUN_DIR, cloud:M.cloud, win:M.win };
AU.muted = () => S.muted;
const TOWN = townInit({ anims, ramps:false, split:true }),
  { PITCH, NX, NZ, stX, stZ, HE, BND, FLOOR, FACS, FAC, solids, lots, landmarks, PLOTS, treesAt, treeIM, propsAt, pedPaths, onRoad, trafStart, trafMove } = TOWN;
const { props } = townPropsInit(propsAt, onRoad), { peds, ims:pedIMs } = townPedsInit(pedPaths, 35);
const SB = sampleBank(MONSTER_SAMPLES), snd = (k, o) => SB.play(k, o);
const sndStep = SB.throttled('thud', .22), sndScream = SB.throttled('scream', 2.4), sndSing = SB.throttled('sing', 2.8), sndKick = SB.throttled('boing', .35), sndCrunch = SB.throttled('crunch', .18), sndBlock = SB.throttled('thud', .12);

/* =====================================================================
   CELE DO BURZENIA: kamienice i bloki (piętro po piętrze), domki i stodoły (na placek), duże budynki z działek
   ===================================================================== */
const BLD = [], PETS = ['zoo', 'forest', 'pond'];     // PETS: tam mieszkają zwierzaki, potwór ich nie rusza
// tnie siatkę poziomo co FLOOR i układa trójkąty piętrami od dołu: piętra zdejmuje się potem samym zakresem rysowania (bez nowych siatek)
function sliceBands(geo, nb) {
  const names = ['position', 'normal', 'uv', 'color'].filter(n => geo.attributes[n]), bands = []; for (let b = 0; b <= nb; b++) bands.push([]);
  const vert = i => { const v = []; names.forEach(n => { const a = geo.attributes[n]; for (let k = 0; k < a.itemSize; k++) v.push(a.array[i*a.itemSize + k]); }); return v; };
  const clip = (poly, y, above) => { const out = []; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], ia = above ? a[1] >= y : a[1] <= y, ib = above ? b[1] >= y : b[1] <= y;
    if (ia) out.push(a); if (ia !== ib) { const t = (y - a[1])/(b[1] - a[1]); out.push(a.map((q, k) => q + (b[k] - q)*t)); } }); return out; };
  for (let i = 0; i < geo.attributes.position.count; i += 3) { const tri = [vert(i), vert(i + 1), vert(i + 2)], lo = Math.min(tri[0][1], tri[1][1], tri[2][1]), hi = Math.max(tri[0][1], tri[1][1], tri[2][1]);
    const b0 = clamp(Math.floor((lo + .01)/FLOOR), 0, nb), b1 = clamp(Math.floor((hi - .01)/FLOOR), b0, nb);
    for (let b = b0; b <= b1; b++) { let poly = tri; if (b > b0) poly = clip(poly, b*FLOOR, true); if (b < b1) poly = clip(poly, (b + 1)*FLOOR, false); for (let k = 1; k < poly.length - 1; k++) bands[b].push(poly[0], poly[k], poly[k + 1]); } }
  const G = new T.BufferGeometry(), offs = [0]; bands.forEach(b => offs.push(offs[offs.length - 1] + b.length)); let o = 0;
  names.forEach(n => { const sz = geo.attributes[n].itemSize, arr = new Float32Array(offs[nb + 1]*sz); let w = 0; bands.forEach(b => b.forEach(v => { for (let k = 0; k < sz; k++) arr[w++] = v[o + k]; })); o += sz; G.setAttribute(n, new T.BufferAttribute(arr, sz)); });
  G.userData.offs = offs; return G;
}
function bakeLot(l) {                              // grupa budynku → mało siatek, środek w (x, z); kamienice pocięte na piętra
  const out = new T.Group(), plain = new T.Group(); out.position.set(l.x, 0, l.z);
  bake(l.g).children.slice().forEach(m => { if (m.material.map || m.material.side === T.DoubleSide || m.material.transparent) { m.geometry.translate(-l.x, 0, -l.z); out.add(m); } else plain.add(m); });
  if (plain.children.length) { const g = bakeVC(plain, 0); g.translate(-l.x, 0, -l.z); const m = new T.Mesh(g, propMat); m.castShadow = m.receiveShadow = true; out.add(m); }
  if (l.kind === 'bldg') out.children.forEach(m => { m.geometry = sliceBands(m.geometry, l.fl); });
  scene.add(out); return out;
}
// każdy budynek wali się po swojemu: klocki z góry, piętra spadające jedno na drugie, przewrotka (domino), start rakiety, uciekający balonik, wybuch klocków, wyrzut w powietrze; domki także na placek
const MODES = { bldg:['blocks', 'boom', 'pancake', 'toss', 'topple', 'rocket', 'boom', 'balloon', 'pancake', 'toss', 'topple'], house:['flat', 'boom', 'blocks', 'toss', 'rocket', 'balloon'], barn:['flat', 'blocks'], land:['blocks'], zoo:['blocks'] };
const BANDED = { blocks:1, pancake:1 }, FRESH = { dead:false, wob:0, off:0, drop:0, vy:0, cut:0, lean:0, sq:1, sqT:1, hopT:0, ani:null, busy:false };
function addTarget(o) { const list = MODES[o.kind], mode = list[(BLD.length*7 + 3) % list.length], n0 = o.kind !== 'bldg' ? 1 : BANDED[mode] ? o.fl0 : Math.ceil(o.fl0/2);      // n0: ile uderzeń (pięter) do końca
  BLD.push(Object.assign({ mode, n0, cap:null, fl:n0, hp:o.hp0, cx:(o.x0 + o.x1)/2, cz:(o.z0 + o.z1)/2, px:o.objs[0] ? o.objs[0].position.x : 0, pz:o.objs[0] ? o.objs[0].position.z : 0 }, FRESH, o)); }
lots.forEach(l => { const s = l.solid, g = bakeLot(l);
  if (l.kind === 'bldg') addTarget({ kind:'bldg', objs:[g], x0:s.x0, x1:s.x1, z0:s.z0, z1:s.z1, h0:l.h, fl0:l.fl, hp0:1, col:new T.Color(FACS[l.st][0]), glass:true });
  else addTarget({ kind:l.kind, small:true, objs:[g], x0:s.x0, x1:s.x1, z0:s.z0, z1:s.z1, h0:l.h, fl0:1, hp0:1, col:new T.Color(l.kind === 'barn' ? 0x9b6a3c : 0xf0d9b0) }); });
Object.keys(PLOTS).forEach(key => { const p = PLOTS[key], s = solids.find(q => q.key === key), objs = landmarks.filter(o => Math.hypot(o.position.x - p[0], o.position.z - p[1]) < .5);
  const box = s || { x0:p[0] - 6.5, x1:p[0] + 6.5, z0:p[1] - 6.5, z1:p[1] + 6.5 };
  addTarget({ kind:PETS.includes(key) ? 'zoo' : 'land', objs, x0:box.x0, x1:box.x1, z0:box.z0, z1:box.z1, h0:9, fl0:1, hp0:3, col:new T.Color(0xc9b99a) }); });
const curH = B => B.kind !== 'bldg' || !BANDED[B.mode] ? B.h0 + 1 : B.fl*FLOOR + (B.mode === 'pancake' || B.fl === B.fl0 ? 1.5 : 0);
const boxDist = (B, x, z) => Math.hypot(Math.max(B.x0 - x, 0, x - B.x1), Math.max(B.z0 - z, 0, z - B.z1));
// promień o + t·d kontra pudło budynku do wysokości h: t wejścia albo −1
function rayBox(ox, oy, oz, dx, dy, dz, B, h) {
  let t0 = 0, t1 = 1e9; const sl = (o, d, a, b) => { if (Math.abs(d) < 1e-6) return o >= a && o <= b; const p = (a - o)/d, q = (b - o)/d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); return t0 <= t1; };
  return sl(ox, dx, B.x0, B.x1) && sl(oz, dz, B.z0, B.z1) && sl(oy, dy, 0, h) ? t0 : -1;
}

// test przenikania: ile (co 5.) wierzchołków potwora siedzi w stojącym budynku głębiej niż tol
function monsterPen(tol = .4) {
  const near = BLD.filter(B => !B.dead && boxDist(B, P.x, P.z) < 40); let n = 0; mon.g.updateMatrixWorld(true);
  mon.g.traverse(o => { if (!o.isMesh || !o.visible) return; const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 5) { tmpV.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      if (near.some(B => tmpV.x > B.x0 + tol && tmpV.x < B.x1 - tol && tmpV.z > B.z0 + tol && tmpV.z < B.z1 - tol && tmpV.y < curH(B) - tol)) n++; } });
  return n;
}

/* ---------- gruz: latające kostki w kolorze ściany ---------- */
const DEB_N = LITE ? 140 : 320, debIM = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), lam(0xffffff), DEB_N), deb = [], dum = new T.Object3D(), tmpC = new T.Color();
for (let i = 0; i < DEB_N; i++) { deb.push({ on:false }); dum.scale.setScalar(0); dum.updateMatrix(); debIM.setMatrixAt(i, dum.matrix); debIM.setColorAt(i, tmpC.setHex(0xffffff)); }
debIM.castShadow = true; debIM.frustumCulled = false; scene.add(debIM); let debNext = 0;
function chunk(x, y, z, vx, vy, vz, s, col, life) {
  const i = debNext; debNext = (debNext + 1) % DEB_N; Object.assign(deb[i], { on:true, x, y, z, vx, vy, vz, s, life, rx:rr(0, 6), ry:rr(0, 6), wx:rr(-7, 7), wy:rr(-7, 7) });
  debIM.setColorAt(i, col); debIM.instanceColor.needsUpdate = true;
}
function debrisStep(dt) {
  for (let i = 0; i < DEB_N; i++) { const d = deb[i]; if (!d.on) continue;
    d.life -= dt; d.vy -= 30*dt; d.x += d.vx*dt; d.y += d.vy*dt; d.z += d.vz*dt; d.rx += d.wx*dt; d.ry += d.wy*dt;
    if (d.y < d.s*.4) { d.y = d.s*.4; if (d.vy < -4) { d.vy *= -.35; d.vx *= .6; d.vz *= .6; d.wx *= .5; d.wy *= .5; } else { d.vy = 0; d.vx *= 1 - Math.min(1, dt*6); d.vz *= 1 - Math.min(1, dt*6); d.wx = d.wy = 0; } }
    if (d.life <= 0) d.on = false;
    dum.position.set(d.x, d.y, d.z); dum.rotation.set(d.rx, d.ry, 0); dum.scale.setScalar(d.on ? d.s*Math.min(1, d.life*2) : 0); dum.updateMatrix(); debIM.setMatrixAt(i, dum.matrix); }
  debIM.instanceMatrix.needsUpdate = true;
}
/* ---------- klocki: wielkie kawałki budynku z wypustkami, turlają się i odbijają ---------- */
const BLK_N = 80, blockGeo = (() => { const g = new T.Group(); box(1, 1, 1, M.grass, 0, 0, 0, g); [-.25, .25].forEach(x => [-.25, .25].forEach(z => cylY(.14, .16, M.grass, x, .58, z, g, 10))); return bake(g).children[0].geometry; })();
const blkIM = new T.InstancedMesh(blockGeo, lam(0xffffff), BLK_N), blks = []; blkIM.castShadow = blkIM.receiveShadow = true; blkIM.frustumCulled = false; scene.add(blkIM); let blkNext = 0;
for (let i = 0; i < BLK_N; i++) { blks.push({ on:false }); dum.scale.setScalar(0); dum.updateMatrix(); blkIM.setMatrixAt(i, dum.matrix); blkIM.setColorAt(i, tmpC.setHex(0xffffff)); }
let blkUp = 1;                                    // mnożnik wyrzutu klocków w górę (wybuch)
function block(x, y, z, sx, sy, sz, col, px, pz) {         // klocek leci od środka budynku (px, pz) i od potwora
  const i = blkNext; blkNext = (blkNext + 1) % BLK_N; const md = Math.hypot(px - P.x, pz - P.z) || 1, ax = (x - px)*.5 + (px - P.x)/md*9, az = (z - pz)*.5 + (pz - P.z)/md*9, l = Math.hypot(ax, az) || 1, v = rr(6, 13);
  Object.assign(blks[i], { on:true, x, y, z, sx, sy, sz, vx:ax/l*v*(blkUp > 1 ? 1.4 : 1), vy:rr(5, 12)*blkUp, vz:az/l*v*(blkUp > 1 ? 1.4 : 1), rx:0, ry:0, rz:0, wx:rr(-3, 3), wy:rr(-2, 2), wz:rr(-3, 3), life:rr(5, 7), hit:false });
  blkIM.setColorAt(i, tmpC.copy(col).offsetHSL(0, 0, rr(-.05, .08))); blkIM.instanceColor.needsUpdate = true;
}
// piętro albo cały dom jako klocki: pudło x0…x1 × y0…y1 × z0…z1 pocięte na 2–3 w każdą stronę
function blocksFrom(B, y0, y1, col) {
  const nx = clamp(Math.round((B.x1 - B.x0)/8), 2, 3), nz = clamp(Math.round((B.z1 - B.z0)/8), 2, 3), sx = (B.x1 - B.x0)/nx, sz = (B.z1 - B.z0)/nz;
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) block(B.x0 + (i + .5)*sx, (y0 + y1)/2, B.z0 + (k + .5)*sz, sx*.96, (y1 - y0)*.96, sz*.96, col, B.cx, B.cz);
}
function blocksStep(dt) {
  for (let i = 0; i < BLK_N; i++) { const b = blks[i]; if (!b.on) continue; const h = b.sy/2;
    b.life -= dt; b.vy -= 32*dt; b.x += b.vx*dt; b.y += b.vy*dt; b.z += b.vz*dt; b.rx += b.wx*dt; b.ry += b.wy*dt; b.rz += b.wz*dt;
    if (b.y < h) { b.y = h; const k = Math.min(1, dt*10);
      if (b.vy < -5) { b.vy *= -.38; b.vx *= .65; b.vz *= .65; b.wx *= .5; b.wz *= .5; sndBlock(); shake = Math.max(shake, .18); if (!b.hit) { b.hit = true; puff(b.x, 1, b.z, rr(-1, 1), 2, rr(-1, 1), 1.2, rr(4, 6), .85, .8); } }
      else { b.vy = 0; b.vx *= 1 - k*.6; b.vz *= 1 - k*.6; b.wx = b.wz = 0; b.wy *= 1 - k; b.rx += (Math.round(b.rx/(Math.PI/2))*Math.PI/2 - b.rx)*k; b.rz += (Math.round(b.rz/(Math.PI/2))*Math.PI/2 - b.rz)*k; } }
    const d = Math.hypot(b.x - P.x, b.z - P.z); if (b.vy === 0 && Math.abs(P.v) > 2 && d < mon.R + Math.max(b.sx, b.sz)*.5) { const v = rr(10, 16); b.vx = (b.x - P.x)/(d || 1)*v; b.vz = (b.z - P.z)/(d || 1)*v; b.vy = rr(7, 11); b.wx = rr(-4, 4); b.wz = rr(-4, 4); sndKick(); }
    if (b.life <= 0) b.on = false; const s = b.on ? Math.min(1, b.life*2) : 0;
    dum.position.set(b.x, b.y, b.z); dum.rotation.set(b.rx, b.ry, b.rz); dum.scale.set(b.sx*s, b.sy*s, b.sz*s); dum.updateMatrix(); blkIM.setMatrixAt(i, dum.matrix); }
  blkIM.instanceMatrix.needsUpdate = true;
}
const ROOF = new T.Color(0xb5482f), GRAY = new T.Color(0x9a958c), GLASS = new T.Color(0xa9d4ea);
// wyrzut gruzu i kurzu ze ściany najbliżej punktu (nx, nz)
function rubble(B, nx, nz, n) {
  const h = Math.min(curH(B), 8);
  for (let i = 0; i < n; i++) { const x = clamp(nx + rr(-6, 6), B.x0, B.x1), z = clamp(nz + rr(-6, 6), B.z0, B.z1), ax = x - B.cx, az = z - B.cz, l = Math.hypot(ax, az) || 1, v = rr(4, 13), k = Math.random();
    chunk(x, rr(.5, h), z, ax/l*v + rr(-3, 3), rr(5, 14), az/l*v + rr(-3, 3), rr(.5, 1.5), k < .55 ? B.col : k < .8 || !B.glass ? GRAY : GLASS, rr(2.5, 5)); }
  for (let i = 0; i < 3; i++) puff(clamp(nx + rr(-5, 5), B.x0 - 1, B.x1 + 1), rr(1, 3), clamp(nz + rr(-5, 5), B.z0 - 1, B.z1 + 1), rr(-1, 1), rr(1, 3), rr(-1, 1), rr(1.1, 1.8), rr(4, 7), .82, .9);
  for (let i = 0; i < 12; i++) emit(nx + rr(-3, 3), rr(1, h), nz + rr(-3, 3), rr(-6, 6), rr(2, 9), rr(-6, 6), rr(.6, 1.2), .82, .78, .7, 9);
}

/* =====================================================================
   POTWORY (models/monsters.js) I STAN GRY
   ===================================================================== */
const MONS = {
  lizard:{ name:'Gadzior', ico:'🦎', sub:'łapy jak młoty', v:9.5, turn:1.9, pow:1, act:'punch', need:0 },
  rex:{ name:'Rex', ico:'🦖', sub:'gryzie po 2 piętra', v:11.5, turn:1.8, pow:2, act:'bite', need:2 },
  tri:{ name:'Trójróg', ico:'🦏', sub:'taran: 3 piętra', v:8.5, turn:1.6, pow:3, act:'ram', need:4 },
};
const COMBO_MEGA = 6, MEGA_SEC = 9, MEGA_GROW = 1.35, FIRE_SEC = 12, FLOAT_SEC = 7, FLOAT_Y = 20, SPIT_NEAR = 40, SPIT_FAR = 140, EAT_FAR = 45, BOSS_HP = 16, PIL_TANK = 11, PIL_PLANE = 10, PIL_ROBOT = 17, SING = 3.2, SPIT_B_CD = 1.2;
const LEVELS = [
  { name:'Śniadanie', goal:8, tanks:0, planes:0, heroes:0, wx:'sun', tip:'Stuknij dom, a potwór go zburzy!' },
  { name:'Czołgi', goal:13, tanks:4, planes:0, heroes:0, wx:'gold', tip:'Czołgi strzelają poduszkami. Stuknij czołg, żeby go opluć!' },
  { name:'Samoloty', goal:17, tanks:3, planes:2, heroes:0, wx:'cloud', tip:'Samoloty zrzucają poduszki. Stuknij samolot!' },
  { name:'Bohaterowie', goal:21, tanks:3, planes:2, heroes:2, wx:'night', tip:'Bohaterowie śpiewają kołysanki. Stuknij ich albo zarycz!' },
  { name:'Wielki finał', goal:26, tanks:4, planes:3, heroes:3, wx:'sun', tip:'Wszyscy naraz! Rycz, pluj i burz!' },
  { name:'Robot', goal:BOSS_HP, tanks:1, planes:1, heroes:0, wx:'gold', boss:true, tip:'Wielki robot rzuca poduchami! Stuknij go, żeby pluć, albo kopnij z bliska.' },
];
const OPEN_ALL = Q.has('wszystkie'), lvlOpen = n => OPEN_ALL || n === 0 || SAVE.stars[n - 1] > 0, monOpen = k => OPEN_ALL || MONS[k].need === 0 || SAVE.stars[MONS[k].need - 1] > 0;
const monsters = {}, P = { x:0, y:0, z:0, h:Math.PI/2, v:0 };
let mon = null, G = null;
function setMonster(k) {
  if (!monOpen(k)) k = 'lizard'; if (mon) mon.g.visible = false;
  mon = monsters[k] || (monsters[k] = buildMonster(k)); if (!mon.g.parent) scene.add(mon.g);
  mon.g.visible = true; mon.def = MONS[k]; mon.a.sleep = false; mon.a.act = null; S.mon = SAVE.mon = k;
}
const newG = () => ({ score:0, done:0, sleep:0, sleepMax:0, asleep:false, won:false, atkCD:0, spitCD:0, roarCD:0, fartCD:0, boost:0, hitT:0, hitB:null, goto:null, gotoT:0, q:[], army:false, armyT:3,
  spawnT:{ tank:0, plane:1.5, hero:3 }, gruntT:5, powT:-9, zooT:-9, snoreT:0, hintT:0,
  hitAct:null, combo:0, comboT:-9, mega:0, grow:1, fireT:0, floatT:0, wasUp:false, pickT:4, bossT:4 });
const later = (sec, fn) => { G.q.push({ t:time + sec, fn }); G.q.sort((a, b) => a.t - b.t); };
const REACH = () => mon.R + 5;
// seria szybkich uderzeń: po COMBO_MEGA z rzędu potwór rośnie na chwilę i burzy o piętro więcej
function comboHit() {
  G.combo = time - G.comboT < 3 ? G.combo + 1 : 1; G.comboT = time; $('combo').textContent = G.combo > 1 ? '×' + G.combo : '';
  if (G.combo >= COMBO_MEGA && G.mega <= 0) { G.mega = MEGA_SEC; G.combo = 0; bigText('MEGA POTWÓR!'); snd('growl', { rate:.45, vol:1 }); toast('Seria! Potwór rośnie! 💪'); }
}
const FIRE_POW = 2;
const power = () => mon.def.pow + (G.mega > 0 ? 1 : 0);
function addScore(n) { G.score += n; $('score').textContent = G.score; }
function bigText(msg) { const b = $('big'); b.textContent = msg; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
function toScreen(x, y, z) { tmpV.set(x, y, z).project(camera); return { X:(tmpV.x*.5 + .5)*innerWidth, Y:(-tmpV.y*.5 + .5)*innerHeight, ok:tmpV.z < 1 }; }
// komiksowy napis nad miejscem zdarzenia; rzadko (najwyżej co 1,5 s), żeby nie zasłaniał gry
function pow(list, x, y, z, cls) { if (time - G.powT < 1.5) return; const s = toScreen(x, y, z); if (!s.ok) return; G.powT = time; komiksDymek($('bubs'), list[(Math.random()*list.length) | 0], clamp(s.X, 130, innerWidth - 130), clamp(s.Y, 80, innerHeight - 80), cls || ''); }

/* ---------- burzenie ---------- */
const marker = mesh(new T.ConeGeometry(1.6, 3, 4), new T.MeshBasicMaterial({ color:0xffd21f, fog:false }), 0, 0, 0, scene); marker.rotation.x = Math.PI; marker.visible = false;
// płyta z wypustkami na wierzchu nadgryzionego budynku (zasłania pustą skorupę); po zburzeniu leży jako fundament
function setCap(B) {
  if (!B.cap) { B.cap = new T.Mesh(blockGeo, lam(B.col.clone().multiplyScalar(.82))); B.cap.castShadow = B.cap.receiveShadow = true; B.cap.scale.set(B.x1 - B.x0 - .3, .5, B.z1 - B.z0 - .3); scene.add(B.cap); }
  B.cap.visible = true; B.cap.position.set(B.cx, B.mode === 'blocks' && B.kind === 'bldg' && B.fl ? B.fl*FLOOR - .2 : .25, B.cz);
}
const confetti = (x, y, z, n) => { for (let i = 0; i < n; i++) { tmpC.setHSL(Math.random(), .9, .6); emit(x + rr(-3, 3), y + rr(-3, 3), z + rr(-3, 3), rr(-14, 14), rr(-2, 16), rr(-14, 14), rr(1.2, 2.6), tmpC.r, tmpC.g, tmpC.b, 9); } };
function hitTarget(B, power) {
  if (B.dead) return;
  if (B.kind === 'zoo') { if (time - G.zooT > 3) { G.zooT = time; toast('Tam mieszkają zwierzaki. Tego nie burzymy! 🦒'); snd('oops'); } if (G.goto === B) G.goto = null; return; }
  const nx = clamp(P.x, B.x0, B.x1), nz = clamp(P.z, B.z0, B.z1), n = B.kind === 'bldg' ? Math.min(B.fl, power) : 1, o = B.objs[0]; B.wob = 1; B.busy = true;
  if (B.kind !== 'bldg') { B.hp -= B.small ? B.hp : 1; if (B.hp > 0) blocksFrom({ x0:nx - 3, x1:nx + 3, z0:nz - 3, z1:nz + 3, cx:B.cx, cz:B.cz }, 2, 5, B.col); }
  else if (B.mode === 'blocks') {                   // klocki lecą od góry: najpierw dach, potem piętro po piętrze
    for (let k = 0; k < n; k++) { B.fl--; blocksFrom(B, B.fl*FLOOR, (B.fl + 1)*FLOOR + (B.fl === B.fl0 - 1 ? 1 : 0), B.col); }
    o.children.forEach(m => m.geometry.setDrawRange(0, m.geometry.userData.offs[B.fl])); setCap(B); }
  else if (B.mode === 'pancake') {                  // wybity parter: reszta spada o piętro niżej
    B.fl -= n; B.cut += n; B.drop = B.cut*FLOOR; o.children.forEach(m => m.geometry.setDrawRange(m.geometry.userData.offs[B.cut], Infinity)); rubble(B, nx, nz, 10); }
  else { B.fl -= n; const u = 1 - B.fl/B.n0;       // przewrotka: coraz bardziej krzywo; rakieta: podskakuje i dymi; balonik: puchnie
    if (B.mode === 'topple') { if (!B.lean) { const dx = B.cx - P.x, dz = B.cz - P.z, ax = Math.abs(dx) > Math.abs(dz); B.dx = ax ? Math.sign(dx) : 0; B.dz = ax ? 0 : Math.sign(dz); B.hw = (ax ? B.x1 - B.x0 : B.z1 - B.z0)/2; } B.lean = .3*u; }
    else if (B.mode === 'rocket' || B.mode === 'toss') { B.hopT = .45; snd('boing', { rate:.8 }); } else { B.sqT = 1 + .3*u; snd('wobble'); } }
  addScore(10*n); rubble(B, nx, nz, 4 + 2*n); snd('crunch', { vol:.9, rate:rr(.5, .7) }); snd('thud', { vol:.9, rate:rr(.45, .6) }); comboHit();
  shake = Math.max(shake, .45); G.sleep = Math.max(0, G.sleep - 1.5);
  if ((B.kind === 'bldg' ? B.fl : B.hp) <= 0) collapse(B);
}
function collapse(B) {
  const o = B.objs[0]; B.dead = true; if (!LEVELS[S.lvl].boss) { G.done++; $('done').textContent = G.done; } addScore(40 + 10*B.fl0); if (G.goto === B) G.goto = null;
  if (B.mode === 'flat') { B.sqT = .05; snd('boing', { rate:.6 }); }
  else if (B.mode === 'topple') B.ani = { type:'topple', t:0, th:B.lean, w:.25 };
  else if (B.mode === 'rocket') { B.ani = { type:'rocket', t:0, y:0, vy:0, spin:0 }; snd('whoosh', { rate:.5, vol:1 }); snd('fall', { rate:1.6, vol:.5, delay:.4 }); }
  else if (B.mode === 'boom') { B.ani = { type:'boom', t:0 }; snd('wobble', { rate:1.6 }); }
  else if (B.mode === 'toss') { const dx = B.cx - P.x, dz = B.cz - P.z, d = Math.hypot(dx, dz) || 1, v = rr(13, 19); B.ani = { type:'toss', t:0, x:0, y:0, z:0, vx:dx/d*v, vy:rr(34, 42), vz:dz/d*v }; snd('whoosh', { rate:.6, vol:1 }); snd('fall', { vol:.6, delay:.9 }); }
  else if (B.mode === 'balloon') { B.ani = { type:'balloon', t:0, a:Math.atan2(B.cx - P.x, B.cz - P.z) }; snd('fart', { rate:1.9, vol:.9 }); snd('fart', { rate:2.4, vol:.7, delay:.7 }); }
  else if (B.mode === 'pancake') { B.drop += 2; }  // dach siada na ziemi; klocki po lądowaniu
  else if (B.kind !== 'bldg') { B.objs.forEach(q => { q.visible = false; }); const h = Math.min(B.h0, 8); blocksFrom(B, 0, h/2, B.col); blocksFrom(B, h/2, h, B.small ? ROOF : B.col); setCap(B); }
  rubble(B, B.cx, B.cz, 10); snd('thud', { vol:1, rate:.4 }); snd('crunch', { vol:1, rate:.45, delay:.1 }); shake = Math.max(shake, .9); pow(POWS[B.mode], B.cx, Math.min(B.h0, 14), B.cz, 'big');
  for (let i = 0; i < (B.small ? 1 : 3); i++) runner(rr(B.x0, B.x1), rr(B.z0, B.z1), i % 3); sndScream();
  if (!S.ended && !LEVELS[S.lvl].boss && G.done >= LEVELS[S.lvl].goal) winLevel();
}
const POWS = { blocks:['BUM!', 'ŁUP!', 'TRACH!'], pancake:['PLASK!', 'BĘC!'], topple:['ŁUBUDU!', 'DOMINO!'], rocket:['ZIUUUU!', '3, 2, 1…'], balloon:['PFFFFT!', 'PRRRT!'], boom:['BA-BACH!', 'BUUUM!'], toss:['HOP!', 'ZIUUUU!'], flat:['PLASK!', 'NALEŚNIK!'] };
// koniec lotu rakiety albo balonika: konfetti i fundament
function popAway(B, x, y, z) { B.ani = null; B.objs[0].visible = false; confetti(x, y, z, 70); snd('pop', { vol:1, rate:.7 }); snd('star', { delay:.1 }); setCap(B); }
// wieża leży: rozsypuje się w klocki wzdłuż upadku i przewraca to, na co spadła
function toppleCrash(B) {
  B.ani = null; B.objs[0].visible = false; setCap(B); shake = Math.max(shake, 1); snd('thud', { vol:1, rate:.35 }); snd('crunch', { vol:1, rate:.4 });
  const L = B.h0, w = B.hw, n = clamp(Math.round(L/6), 2, 5), side = { x0:-w, x1:w, z0:-w, z1:w };
  for (let k = 0; k < n; k++) { const d = w + (k + .5)*L/n, x = B.cx + B.dx*d, z = B.cz + B.dz*d; blocksFrom({ x0:x - w*.9, x1:x + w*.9, z0:z - w*.9, z1:z + w*.9, cx:B.cx - B.dx*20, cz:B.cz - B.dz*20 }, .5, Math.min(2*w, 7), B.col); puff(x, 2, z, rr(-2, 2), 3, rr(-2, 2), 1.6, 9, .85, .85);
    const hit = BLD.find(Q => !Q.dead && Q !== B && x > Q.x0 && x < Q.x1 && z > Q.z0 && z < Q.z1); if (hit) hitTarget(hit, 2); }
}
function buildingsStep(dt) {
  for (let n = 0; n < BLD.length; n++) { const B = BLD[n]; if (!B.busy) continue; const o = B.objs[0], A = B.ani; let busy = !!A, w = 0;
    if (B.wob) { B.wob *= Math.exp(-dt*5); if (B.wob < .01) B.wob = 0; else busy = true; w = Math.sin(time*45)*B.wob*.012; }
    if (B.kind === 'land' || B.kind === 'zoo') { B.busy = busy; continue; }
    if (B.off < B.drop) { busy = true; B.vy += 60*dt; B.off = Math.min(B.drop, B.off + B.vy*dt);
      if (B.off === B.drop) { B.vy = 0; shake = Math.max(shake, .5); snd('thud', { vol:1, rate:.5 }); for (let i = 0; i < 6; i++) puff(rr(B.x0, B.x1), 1, rr(B.z0, B.z1), rr(-3, 3), rr(1, 3), rr(-3, 3), 1.4, rr(5, 8), .8, .85);
        if (B.dead) { o.visible = false; blocksFrom(B, 0, 3, ROOF); setCap(B); } } }
    if (B.sq !== B.sqT) { busy = true; B.sq += (B.sqT - B.sq)*Math.min(1, dt*14); if (Math.abs(B.sq - B.sqT) < .004) B.sq = B.sqT; }
    let x = B.px, y = -B.off, z = B.pz, sy = 1, sxz = 1, th = B.lean, spin = 0, tum = 0;
    if (B.mode === 'flat') sy = B.sq; else { sxz = B.sq; sy = 1 - (B.sq - 1)*.3; }
    if (B.hopT > 0) { busy = true; B.hopT -= dt; const u = clamp(1 - B.hopT/.45, 0, 1); y += Math.sin(Math.PI*u)*3; sy *= 1 + .12*Math.sin(Math.PI*2*u); if (Math.random() < .5) puff(rr(B.x0, B.x1), 1, rr(B.z0, B.z1), 0, 2, 0, 1, 5, .9, .7); }
    if (A) { A.t += dt;
      if (A.type === 'topple') { A.w += (.6 + 5*A.th)*dt; A.th = th = Math.min(Math.PI/2, A.th + A.w*dt); if (th >= Math.PI/2) { toppleCrash(B); continue; } }
      else if (A.type === 'rocket') { puff(B.cx + rr(-3, 3), Math.max(1, A.y - 2), B.cz + rr(-3, 3), rr(-3, 3), -4, rr(-3, 3), 1.3, rr(5, 9), .95, .8); emit(B.cx + rr(-2, 2), A.y, B.cz + rr(-2, 2), rr(-3, 3), -12, rr(-3, 3), .6, 1, .7, .2, 0);
        if (A.t < .6) { x += rr(-.35, .35); z += rr(-.35, .35); } else { A.vy += 55*dt; A.y += A.vy*dt; A.spin += dt*2.5; } y += A.y; spin = A.spin; if (A.y > 95) { popAway(B, B.cx, A.y + B.h0/2, B.cz); continue; } }
      else if (A.type === 'boom') { const u = A.t/.4; sxz *= 1 + .3*u*u; sy *= 1 + .12*u*u; x += rr(-.4, .4)*u; z += rr(-.4, .4)*u;      // puchnie i pęka: klocki na wszystkie strony
        if (u >= 1) { B.ani = null; o.visible = false; setCap(B); blkUp = 2.4; const nf = Math.min(4, Math.ceil(B.h0/FLOOR)); for (let k = 0; k < nf; k++) blocksFrom(Object.assign({}, B, { cx:B.cx + rr(-6, 6) + (B.cx - P.x)*.4, cz:B.cz + rr(-6, 6) + (B.cz - P.z)*.4 }), k*B.h0/nf, (k + 1)*B.h0/nf, k === nf - 1 ? ROOF : B.col); blkUp = 1;
          confetti(B.cx, B.h0/2, B.cz, 50); for (let i = 0; i < 8; i++) puff(rr(B.x0, B.x1), rr(1, B.h0), rr(B.z0, B.z1), rr(-6, 6), rr(2, 6), rr(-6, 6), 1.5, rr(7, 11), .9, .85); shake = 1.2; snd('thud', { rate:.3, vol:1 }); snd('pop', { rate:.5, vol:1 }); continue; } }
      else if (A.type === 'toss') { A.vy -= 26*dt; A.x += A.vx*dt; A.y += A.vy*dt; A.z += A.vz*dt; x += A.x; y += A.y; z += A.z; spin = A.t*2.2; tum = A.t*2.6;      // leci łukiem i rozbija się tam, gdzie spadnie
        if (A.y < 0 && A.vy < 0) { B.ani = null; o.visible = false; setCap(B); const hw = Math.min((B.x1 - B.x0)/2, 7); blocksFrom({ x0:x - hw, x1:x + hw, z0:z - hw, z1:z + hw, cx:B.cx, cz:B.cz }, 0, 4, B.col); blocksFrom({ x0:x - hw, x1:x + hw, z0:z - hw, z1:z + hw, cx:x, cz:z }, 4, 8, ROOF);
          for (let i = 0; i < 6; i++) puff(x + rr(-5, 5), 1.5, z + rr(-5, 5), rr(-4, 4), 3, rr(-4, 4), 1.5, 9, .85, .85); shake = Math.max(shake, 1); snd('thud', { rate:.35, vol:1 }); snd('crunch', { rate:.4, vol:1 });
          const hit = BLD.find(Q => !Q.dead && Q !== B && Q.kind !== 'zoo' && x > Q.x0 && x < Q.x1 && z > Q.z0 && z < Q.z1); if (hit) hitTarget(hit, 2); continue; } }
      else { const u = A.t/2.6, r = 16*Math.sqrt(u), a = A.a + A.t*6; x += Math.sin(a)*r + Math.sin(A.a)*18*u; z += Math.cos(a)*r + Math.cos(A.a)*18*u; y += 4 + 22*u + Math.sin(A.t*14)*2.5; sxz *= 1 - u; sy *= 1 - u; spin = A.t*9; tum = Math.sin(A.t*11)*.6;
        puff(x, y + 2, z, 0, 0, 0, .7, 4*(1 - u) + 1, .95, .7); if (u >= 1) { popAway(B, x, y, z); continue; } } }
    o.scale.set(sxz, sy, sxz);
    if (th) { tmpV.set(B.dz, 0, -B.dx); o.quaternion.setFromAxisAngle(tmpV, th); x += B.dx*B.hw*(1 - Math.cos(th)); z += B.dz*B.hw*(1 - Math.cos(th)); y += B.hw*Math.sin(th); } else o.rotation.set(w + tum, spin, w);
    o.position.set(x, y, z); B.busy = busy; }
}
function resetWorld() {
  BLD.forEach(B => { Object.assign(B, FRESH, { fl:B.n0, hp:B.hp0 }); if (B.cap) B.cap.visible = false; B.objs.forEach(o => { o.visible = true; if (B.kind !== 'land' && B.kind !== 'zoo') { o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.position.set(B.px, 0, B.pz); } });
    if (B.kind === 'bldg') B.objs[0].children.forEach(m => m.geometry.setDrawRange(0, Infinity)); });
  blks.forEach(b => { if (b.on) b.life = 0; });
  deb.forEach(d => { if (d.on) d.life = 0; });
  [treeIM.trunks, treeIM.crowns, treeIM.firs].forEach((im, k) => { im.instanceMatrix.array.set(TREE0[k]); im.instanceMatrix.needsUpdate = true; }); treesAt.forEach(t => { t.flat = false; });
  props.forEach(p => { if (p.st) { p.st = 0; p.x = p.hx; p.z = p.hz; p.y = p.d.h/2; p.ex = p.ez = 0; p.ey = p.hr; setProp(p); } });
  cars.forEach(carSpawn); foes.forEach(e => { e.st = 'off'; e.g.visible = false; }); PICKS.forEach(q => { q.on = false; q.sp.visible = false; }); P.y = 0; balloon.visible = false;
  if (TRAIN.st !== 'run') { TRAIN.st = 'run'; TRAIN.cars.forEach(c => { c.y = 0; c.g.scale.setScalar(1); }); } pillows.forEach(p => { p.on = false; }); slimes.forEach(s => { s.on = false; s.m.visible = false; });
  runners.forEach(r => { r.on = false; }); chutes.forEach(c => { c.on = false; c.g.visible = false; });
}

/* ---------- drzewa i rekwizyty pod stopami ---------- */
const TREE0 = [treeIM.trunks, treeIM.crowns, treeIM.firs].map(im => im.instanceMatrix.array.slice());
function treesStep() {
  if (P.y > 4) return; const r = mon.R + .8;
  for (let n = 0; n < treesAt.length; n++) { const t = treesAt[n]; if (t.flat || Math.abs(t.x - P.x) > r || Math.abs(t.z - P.z) > r) continue;
    t.flat = true; const im = t.fir ? treeIM.firs : treeIM.crowns;
    dum.rotation.set(0, 0, 0); dum.position.set(t.x, .12, t.z); dum.scale.set(t.s*1.6, .06, t.s*1.6); dum.updateMatrix(); treeIM.trunks.setMatrixAt(n, dum.matrix); treeIM.trunks.instanceMatrix.needsUpdate = true;
    dum.position.set(t.x, .3, t.z); dum.scale.set(t.s*1.5, .12, t.s*1.5); dum.updateMatrix(); im.setMatrixAt(t.i0, dum.matrix); dum.scale.setScalar(0); dum.updateMatrix(); im.setMatrixAt(t.i0 + 1, dum.matrix); im.setMatrixAt(t.i0 + 2, dum.matrix); im.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 12; i++) emit(t.x + rr(-2, 2), rr(1, 5), t.z + rr(-2, 2), rr(-5, 5), rr(2, 8), rr(-5, 5), 1.1, .3, .62, .22, 8);
    sndCrunch(); addScore(1); }
}
function propsStep(dt) {
  const r = mon.R, sp = Math.abs(P.v), fx = Math.sin(P.h), fz = Math.cos(P.h);
  for (let n = 0; n < props.length; n++) { const p = props[n];
    if (p.st === 1) { propFly(p, dt); continue; }
    if (sp < 1 || P.y > 4 || Math.abs(p.x - P.x) > r + 2 || Math.abs(p.z - P.z) > r + 2) continue; const dx = p.x - P.x, dz = p.z - P.z, d = Math.hypot(dx, dz) || 1; if (d > r + p.d.r) continue;
    if (!p.st) addScore(p.d.name === 'pcar' ? 3 : 1); p.st = 1; p.t = 0; const v = rr(9, 17);
    p.vx = dx/d*v + fx*sp*.6; p.vz = dz/d*v + fz*sp*.6; p.vy = rr(7, 13); p.wx = rr(-9, 9); p.wy = rr(-5, 5); p.wz = rr(-9, 9); if (p.d.name === 'pcar' || p.d.m > .05) sndKick(); else sndCrunch(); }
}

/* =====================================================================
   LUDZIE I AUTA: wszyscy uciekają, nikomu nic się nie dzieje
   ===================================================================== */
function pedsStep(dt) {
  for (let n = 0; n < peds.length; n++) { const p = peds[n], ax = p.p.bx - p.p.ax, az = p.p.bz - p.p.az; let x = p.p.ax + ax*p.t, z = p.p.az + az*p.t;
    const far = Math.abs(x - P.x) + Math.abs(z - P.z), scared = far < 50; if (scared) p.dir = ax*(x - P.x) + az*(z - P.z) >= 0 ? 1 : -1;
    p.t = clamp(p.t + p.dir*p.sp*(scared ? 3.4 : 1)*dt/p.len, 0, 1); if (!scared && (p.t === 0 || p.t === 1)) p.dir = -p.dir; x = p.p.ax + ax*p.t; z = p.p.az + az*p.t;
    dum.position.set(x, Math.abs(Math.sin(time*(scared ? 15 : 7) + n))*(scared ? .5 : .06), z); dum.rotation.set(0, Math.atan2(ax*p.dir, az*p.dir), 0); dum.scale.setScalar(1.5); dum.updateMatrix(); p.im.setMatrixAt(p.i, dum.matrix); p.im.instanceMatrix.needsUpdate = true; }
}
// uciekinierzy: mieszkańcy z burzonego domu (kolory 0–2), załogi czołgów i piloci (3, zielony mundur)
const RUN_N = 8, runIMs = [0, 1, 2].map(k => pedIMs[k].geometry).concat([bakeVC(pedGroup(K(0x5d8f4a), K(0xf1c7a0), K(0x3d5a2a), K(0x4d7a3a)), 0)]).map(g => { const im = new T.InstancedMesh(g, propMat, RUN_N); im.castShadow = true; im.frustumCulled = false; scene.add(im); return im; });
const runners = []; runIMs.forEach((im, k) => { for (let i = 0; i < RUN_N; i++) runners.push({ on:false, im, i, k, x:0, z:0, h:0, t:0 }); });
function runner(x, z, k) { const r = runners.find(q => !q.on && q.k === k); if (!r) return; r.on = true; r.x = x; r.z = z; r.t = 6; r.h = Math.atan2(x - P.x, z - P.z) + rr(-.6, .6); }
function runnersStep(dt) {
  for (let n = 0; n < runners.length; n++) { const r = runners[n]; if (r.on) { r.t -= dt; r.x += Math.sin(r.h)*8*dt; r.z += Math.cos(r.h)*8*dt; if (r.t <= 0) r.on = false; }
    dum.position.set(r.x, Math.abs(Math.sin(time*15 + n))*.6, r.z); dum.rotation.set(0, r.h, 0); dum.scale.setScalar(r.on ? 1.6*Math.min(1, r.t*2) : 0); dum.updateMatrix(); r.im.setMatrixAt(r.i, dum.matrix); r.im.instanceMatrix.needsUpdate = true; }
}
const lane0 = () => ({ v:0, x:0, y:0, z:0, h:0, hx:0, hz:1, lane:5.25, mode:0, a:null, b:null, fx:0, fz:1, turn:null });
// czy coś stoi tuż przed pojazdem c na jego pasie (inne auto albo czołg)
function blockedAhead(c) {
  const chk = o => { if (o === c || o.st !== 'drive') return false; const ax = o.x - c.x, az = o.z - c.z, ah = ax*c.hx + az*c.hz; return ah > 0 && ah < c.R + o.R + 5 && Math.abs(az*c.hx - ax*c.hz) < 2.8; };
  return cars.some(chk) || tanks.some(chk);
}
const cars = [0xd8452f, 0x2f7fd8, 0xf4f4f0, 0x3f9a4a, 0x8e4fc2, 0x20b2aa, 0xff8a3d, 0x9aa3ad, 0xf5c41f].map((c, n) => { const g = vc(aiModel(c, n % 3)); scene.add(g); return Object.assign(lane0(), { g, R:1.9, vmax:rr(8, 12), st:'drive', t:0, vx:0, vy:0, vz:0, sx:0, sy:0 }); });
function carSpawn(c) { for (let t = 0; t < 12; t++) { trafStart(c); if (Math.hypot(c.x - P.x, c.z - P.z) > 60) break; } c.st = 'drive'; c.y = 0; c.smart = false; c.g.rotation.set(0, c.h, 0); c.g.scale.set(1, 1, 1); c.g.visible = true; }
function kickCar(c) { const d = Math.hypot(c.x - P.x, c.z - P.z) || 1, v = rr(12, 18); c.st = 'fly'; c.vx = (c.x - P.x)/d*v; c.vz = (c.z - P.z)/d*v; c.vy = rr(10, 15); c.sx = rr(-6, 6); c.sy = rr(-4, 4); addScore(5); sndKick(); }
// stuknięte auto w pobliżu: potwór wciąga je do pyska
function eatCar(c) {
  if (G.asleep || S.ended || mon.a.act === 'eat') return; c.st = 'eat'; c.t = 0; c.ex = c.x; c.ey = c.y; c.ez = c.z; monsterAct(mon, 'eat'); mon.a.look = wrap(Math.atan2(c.x - P.x, c.z - P.z) - P.h); snd('whoosh', { rate:1.4, vol:.6 });
}
function carsStep(dt) {
  for (let n = 0; n < cars.length; n++) { const c = cars[n], d = Math.hypot(c.x - P.x, c.z - P.z);
    if (c.st === 'fly') { c.vy -= 26*dt; c.x += c.vx*dt; c.y += c.vy*dt; c.z += c.vz*dt; c.g.rotation.x += c.sx*dt; c.g.rotation.y += c.sy*dt;
      if (c.y <= 0) { c.y = 0; if (c.vy < -6) { c.vy *= -.4; c.vx *= .6; c.vz *= .6; sndKick(); } else { c.st = 'rest'; c.t = 6; c.g.rotation.x = Math.PI; c.y = 1.5; } } }
    else if (c.st === 'rest') { c.t -= dt; if (c.t <= 0 && d > 70) carSpawn(c); }
    else if (c.st === 'eat') { c.t = Math.min(1, c.t + dt*2.4); mon.P.head.localToWorld(tmpV.copy(mon.mouth)); const u = c.t*c.t; c.x = c.ex + (tmpV.x - c.ex)*u; c.y = c.ey + (tmpV.y - c.ey)*u; c.z = c.ez + (tmpV.z - c.ez)*u; c.g.scale.setScalar(1 - .75*u); c.g.rotation.x += dt*9;
      if (c.t >= 1) { c.st = 'rest'; c.t = 6; c.g.visible = false; addScore(15); G.sleep = Math.max(0, G.sleep - 8); snd('bite'); snd('crunch', { delay:.25, rate:1.2 }); later(.9, () => snd('fart', { rate:1.7, vol:.5 })); pow(['MNIAM!', 'CHRUP!', 'PYCHA!'], c.x, c.y + 3, c.z); } }
    else { c.smart = d < 55;
      if (d < mon.R*G.grow + c.R && P.y < 4) { const stomp = Math.random() < .5; if (!mon.a.act) monsterAct(mon, stomp ? 'stomp' : 'kick');
        if (stomp) { c.st = 'rest'; c.t = 6; c.g.scale.y = .12; addScore(5); snd('boing', { rate:1.4 }); sndCrunch(); pow(['PLASK!', 'NALEŚNIK!'], c.x, 4, c.z, 'small'); } else { kickCar(c); pow(['KOP!', 'ZIUUU!'], c.x, 4, c.z, 'small'); } }
      else trafMove(c, blockedAhead(c) ? 0 : c.vmax*(c.smart ? 1.5 : 1), dt, P); }
    c.g.position.set(c.x, c.y, c.z); if (c.st === 'drive') c.g.rotation.set(0, c.h, 0); }
}

/* =====================================================================
   POCIĄG: jeździ po pętli; potwór może go wykoleić
   ===================================================================== */
trainsInit();
const TRAIN = { cars:[buildEU07(), buildCoach(), buildCoach()], pos:0, st:'run', t:0 }, railA = {}, railB = {};
{ let o = 0; TRAIN.cars.forEach(c => { c.off = o + c.fo; o += c.len + .7; c.g.visible = true; c.y = 0; }); }
function trainStep(dt) {
  const tr = TRAIN;
  if (tr.st === 'run') { tr.pos += 11*dt;
    tr.cars.forEach(c => { TOWN.railAt(tr.pos - c.off, railA); TOWN.railAt(tr.pos - c.off - c.wb, railB); c.x = (railA.x + railB.x)/2; c.z = (railA.z + railB.z)/2; c.h = Math.atan2(railA.x - railB.x, railA.z - railB.z);
      c.g.position.set(c.x, 0, c.z); c.g.rotation.set(0, c.h, 0); c.wheels.forEach(w => { w.w.rotation.x = tr.pos/w.r + w.ph; }); });
    if (S.running && !S.ended && P.y < 4 && tr.cars.some(c => Math.hypot(c.x - P.x, c.z - P.z) < mon.R + 3.5)) { tr.st = 'off'; tr.t = 16; addScore(60); if (!mon.a.act) monsterAct(mon, 'kick'); snd('boing', { rate:.6 }); snd('thud', { rate:.5 }); shake = Math.max(shake, .8); pow(['CIUCH-BUM!', 'BUM!'], P.x, 8, P.z, 'big');
      tr.cars.forEach(c => { const d = Math.hypot(c.x - P.x, c.z - P.z) || 1, v = rr(7, 13); c.air = true; c.vx = (c.x - P.x)/d*v; c.vz = (c.z - P.z)/d*v; c.vy = rr(9, 15); c.sz = rr(2, 4)*(Math.random() < .5 ? -1 : 1); c.sy = rr(-1.5, 1.5); }); runner(P.x + 4, P.z, 3); }
    return; }
  tr.t -= dt; if (tr.t <= 0) { tr.st = 'run'; tr.pos += TOWN.RAIL.L/2; tr.cars.forEach(c => { c.y = 0; }); return; }
  tr.cars.forEach(c => { if (c.air) { c.vy -= 26*dt; c.x += c.vx*dt; c.y += c.vy*dt; c.z += c.vz*dt; c.g.rotation.z += c.sz*dt; c.g.rotation.y += c.sy*dt;
      if (c.y <= 0) { c.y = 0; if (c.vy < -6) { c.vy *= -.35; c.vx *= .6; c.vz *= .6; sndKick(); shake = Math.max(shake, .3); } else { c.air = false; c.g.rotation.z = Math.PI/2*Math.sign(c.sz); puff(c.x, 1, c.z, 0, 2, 0, 1.4, 7, .85, .8); } } }
    c.g.position.set(c.x, c.y + (c.air ? 1 : 1.5), c.z); c.g.scale.setScalar(Math.min(1, tr.t*2)); });
}

/* =====================================================================
   ZNAJDŹKI: ostra papryczka (zianie ogniem) i balon (lot nad miastem)
   ===================================================================== */
const PICKS = [{ k:'pepper', ico:'🌶️' }, { k:'balloon', ico:'🎈' }].map(d => { const sp = new T.Sprite(new T.SpriteMaterial({ map:tex(128, 128, c => { c.font = '96px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(d.ico, 64, 70); }), transparent:true, fog:false }));
  sp.scale.set(8, 8, 1); sp.visible = false; scene.add(sp); return Object.assign(d, { sp, on:false, x:0, z:0 }); });
const pickLane = lane0(), balloon = mesh(new T.SphereGeometry(1, 16, 12), lam(0xe8402f), 0, 0, 0, scene); balloon.scale.set(4.2, 5, 4.2); balloon.visible = false;
function picksStep(dt) {
  if (!S.ended && (G.pickT -= dt) <= 0) { G.pickT = 14; const k = PICKS.filter(q => !q.on), q = k[(Math.random()*k.length) | 0];
    if (q) { for (let t = 0; t < 40; t++) { trafStart(pickLane); const d = Math.hypot(pickLane.x - P.x, pickLane.z - P.z); if (d > 25 && d < 70) break; } q.on = true; q.x = pickLane.x; q.z = pickLane.z; q.tgt = { pt:q, kind:'pt', h0:8, dead:false, x0:q.x - .5, x1:q.x + .5, z0:q.z - .5, z1:q.z + .5, cx:q.x, cz:q.z }; if (!G.pickTip) { G.pickTip = true; toast('Coś leży na ulicy! Stuknij to albo wejdź w to ' + q.ico); } q.sp.visible = true; } }
  PICKS.forEach((q, i) => { if (!q.on) return; q.sp.position.set(q.x, 8 + Math.sin(time*3 + i)*1.2, q.z); const s = 11 + Math.sin(time*6 + i)*1.2; q.sp.scale.set(s, s, 1);
    if (S.ended || Math.hypot(q.x - P.x, q.z - P.z) > mon.R + 3.5) return; q.on = false; q.sp.visible = false; snd('star'); confetti(q.x, 6, q.z, 20);
    if (q.k === 'pepper') { G.fireT = FIRE_SEC; snd('ya'); bigText('OSTRE! 🔥'); toast('Ostra papryczka! Teraz ziejesz ogniem!'); }
    else { G.floatT = FLOAT_SEC; snd('boing', { rate:.7 }); bigText('LECIMY! 🎈'); toast('Balon! Leć nad domami i wyląduj z hukiem!'); } });
  // lot na balonie i lądowanie: tupnięcie burzy wszystko dookoła
  const up = G.floatT > 0 && !S.ended; P.y += ((up ? FLOAT_Y : 0) - P.y)*Math.min(1, dt*(up ? 2 : 3.5)); if (P.y < .15) P.y = 0; balloon.visible = P.y > .5; balloon.position.set(P.x, P.y + mon.H*G.grow + 5, P.z);
  if (up) G.wasUp = true; else if (G.wasUp && P.y === 0) { G.wasUp = false; monsterAct(mon, 'stomp'); shake = 1; snd('thud', { rate:.4, vol:1 }); pow(['ŁUP!', 'BĘC!'], P.x, 6, P.z, 'big');
    for (let i = 0; i < 18; i++) { const a = i/18*6.28; puff(P.x + Math.sin(a)*5, 1, P.z + Math.cos(a)*5, Math.sin(a)*7, 1.5, Math.cos(a)*7, 1.3, 6, .85, .8); }
    BLD.forEach(B => { if (!B.dead && B.kind !== 'zoo' && boxDist(B, P.x, P.z) < mon.R + 7) hitTarget(B, power() + 1); }); }
}

/* =====================================================================
   WOJSKO: czołgi i samoloty z poduszkami, bohaterowie z kołysanką (models/toy-army.js)
   ===================================================================== */
const pillows = [], PIL_N = 16, pilIM = new T.InstancedMesh(pillowGeo(), propMat, PIL_N); pilIM.castShadow = true; pilIM.frustumCulled = false; scene.add(pilIM);
for (let i = 0; i < PIL_N; i++) pillows.push({ on:false, x:0, y:0, z:0, vx:0, vy:0, vz:0, val:0, r:0 });
const feathers = (x, y, z, n) => { for (let i = 0; i < n; i++) emit(x + rr(-1, 1), y + rr(-1, 1), z + rr(-1, 1), rr(-5, 5), rr(1, 7), rr(-5, 5), rr(.9, 1.8), 1, 1, .97, 3); };
function pillow(x, y, z, vx, vy, vz, val, s) { const p = pillows.find(q => !q.on); if (!p) return; Object.assign(p, { on:true, x, y, z, vx, vy, vz, val, s:s || 1.5, r:rr(0, 6) }); }
// poduszka z (x, y, z) łukiem w pierś potwora
function lob(x, y, z, val, s) { const tx = P.x + Math.sin(P.h)*P.v*.6, tz = P.z + Math.cos(P.h)*P.v*.6, ty = mon.H*.55, d = Math.hypot(tx - x, tz - z), tt = clamp(d/28, .9, 2.3); pillow(x, y, z, (tx - x)/tt, (ty - y + 10*tt*tt)/tt, (tz - z)/tt, val, s); snd('pop', { rate:.7, vol:.7 }); }
function pillowsStep(dt) {
  for (let n = 0; n < PIL_N; n++) { const p = pillows[n];
    if (p.on) { p.vy -= 20*dt; p.x += p.vx*dt; p.y += p.vy*dt; p.z += p.vz*dt; p.r += dt*4;
      if (!G.asleep && Math.hypot(p.x - P.x, p.z - P.z) < mon.R + 1.6 && p.y < P.y + mon.H && p.y > P.y + 1) { p.on = false; feathers(p.x, p.y, p.z, 14); snd('pop', { vol:.8 }); sleepy(p.val); }
      else if (p.y < .5) { p.on = false; feathers(p.x, 1, p.z, 8); } }
    dum.position.set(p.x, p.y, p.z); dum.rotation.set(p.r, p.r*.7, 0); dum.scale.setScalar(p.on ? p.s : 0); dum.updateMatrix(); pilIM.setMatrixAt(n, dum.matrix); }
  pilIM.instanceMatrix.needsUpdate = true;
}
function sleepy(v) {
  if (G.asleep || S.ended) return; G.sleep = Math.min(100, G.sleep + v); G.sleepMax = Math.max(G.sleepMax, G.sleep);
  if (!mon.a.act) monsterAct(mon, 'flinch');
  if (G.sleep >= 100) fallAsleep(); else if (G.sleep > 70 && time - G.hintT > 9) { G.hintT = time; toast('Potwór ziewa… Zarycz 🦖, żeby się obudzić!'); }
}
const PLANE_Y = 21;                                // samoloty krążą nisko, tuż nad głową potwora
const foes = [], tanks = [], planes = [], heroes = [], alive = e => e.st === 'drive' || e.st === 'fly' || e.st === 'in';
for (let i = 0; i < 4; i++) { const m = buildPillowTank(); m.g.scale.setScalar(1.25); m.g.visible = false; scene.add(m.g); const t = Object.assign(lane0(), { type:'tank', g:m.g, m, R:4, r:4.5, vmax:8, st:'off', cd:0, stun:0, t:0, vx:0, vy:0, vz:0, pts:20 }); tanks.push(t); foes.push(t); }
[0xd8301f, 0x2f7fd8, 0xf5c41f].forEach(col => { const g = planeBody(col); g.scale.setScalar(1.8); g.visible = false; scene.add(g); const p = { type:'plane', g, x:0, y:0, z:0, h:0, r:7, st:'off', run:true, t:0, bank:0, pts:30 }; planes.push(p); foes.push(p); });
[[0xd8301f, 0x2f5fd8], [0x2f9a4a, 0xf5c41f], [0x8e4fc2, 0xff8fc8]].forEach((c, k) => { const m = buildHero(c[0], c[1]); m.g.visible = false; scene.add(m.g); const h = { type:'hero', g:m.g, m, k, x:0, y:0, z:0, a:k*2.1, r:4, st:'off', hp:1, t:0, vx:0, vy:0, vz:0, pts:40 }; heroes.push(h); foes.push(h); });
const robot = (() => { const m = buildPillowRobot(); m.g.visible = false; scene.add(m.g); return Object.assign(lane0(), { type:'robot', g:m.g, m, R:5, r:9, vmax:5, st:'off', cd:0, stun:0, hp:0, t:0, y:6.5, wob:0, thr:0, hurt:0, pts:200 }); })(); foes.push(robot);
function robotStep(dt) {
  const e = robot, L = LEVELS[S.lvl]; if (e.st === 'off') { if (L.boss && !S.ended && (G.bossT -= dt) <= 0) { G.bossT = 1e9; spawnFoe(e); bigText('ROBOT! 🤖'); snd('scream'); } return; }
  const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz), go = e.stun > 0 || d < 36 ? 0 : d > 70 ? 14 : 7; e.stun -= dt; e.hurt -= dt; e.wob *= Math.exp(-dt*3); e.thr = Math.max(0, e.thr - dt/.7);
  trafMove(e, go, dt, P); const face = go ? e.h : Math.atan2(dx, dz); e.g.rotation.set(0, e.g.rotation.y + wrap(face - e.g.rotation.y)*Math.min(1, dt*3), Math.sin(time*14)*.12*e.wob); e.g.position.set(e.x, Math.abs(Math.sin(time*5))*(go ? .35 : 0), e.z);
  e.m.legs.forEach((l, i) => { l.rotation.x = go ? Math.sin(time*5 + i*Math.PI)*.4 : 0; }); e.m.arms.forEach((a, i) => { a.rotation.x = -2.7*Math.sin(Math.PI*e.thr)*(i ? 1 : .3) + (go ? Math.sin(time*5 + (1 - i)*Math.PI)*.3 : 0); }); e.m.head.rotation.y = Math.sin(time*1.3)*.3;
  if (!go && e.stun <= 0 && !S.ended && d < 70 && (e.cd -= dt) <= 0) { e.cd = 2.8; e.thr = 1; lob(e.x + Math.sin(e.g.rotation.y)*3, 13, e.z + Math.cos(e.g.rotation.y)*3, PIL_ROBOT, 2.8); }
  if (d < mon.R*G.grow + 5.5 && e.hurt <= 0 && P.y < 4 && !G.asleep) { if (!mon.a.act) monsterAct(mon, 'kick'); hitFoe(e, true); }
}
function robotHit(e, melee) {
  if (e.hurt > 0) return; e.hurt = melee ? .9 : .6; e.hp -= melee ? 2 : 1; e.wob = 1; e.stun = 1.3; addScore(20); snd('boing', { rate:.5, vol:1 }); pow(['BONG!', 'DZYŃ!', 'AUĆ!'], e.x, 12, e.z); G.done = clamp(BOSS_HP - e.hp, 0, BOSS_HP); $('done').textContent = G.done;
  if (e.hp > 0) return; e.st = 'off'; e.g.visible = false; addScore(e.pts); const bx = { x0:e.x - 3, x1:e.x + 3, z0:e.z - 3, z1:e.z + 3, cx:e.x, cz:e.z }; blocksFrom(bx, 0, 6, GRAY); blocksFrom(bx, 6, 12, ROOF); confetti(e.x, 9, e.z, 60); snd('thud', { rate:.4, vol:1 });
  const c = chutes.find(q => !q.on); if (c) { c.on = true; c.x = e.x; c.y = 12; c.z = e.z; c.g.visible = true; } if (!S.ended) winLevel();
}
const chutes = [0, 1, 2].map(() => { const g = buildChute(0xff8a3d), p = new T.Mesh(runIMs[3].geometry, propMat); p.scale.setScalar(1.6); g.add(p); g.visible = false; scene.add(g); return { on:false, g, x:0, y:0, z:0 }; });
function spawnFoe(e) {
  const a = Math.random()*6.28; e.t = 0; e.g.rotation.set(0, 0, 0); e.g.visible = true;
  if (e.type === 'robot') { e.lane = 1.75; for (let t = 0; t < 80; t++) { trafStart(e); const d = Math.hypot(e.x - P.x, e.z - P.z); if (d > 60 && d < 110) break; } e.st = 'drive'; e.hp = BOSS_HP; e.cd = 3; e.stun = 0; e.hunt = true; e.smart = false; e.g.rotation.y = e.h; }
  else if (e.type === 'tank') { e.lane = Math.random() < .5 ? 5.25 : 1.75; for (let t = 0; t < 80; t++) { trafStart(e); const d = Math.hypot(e.x - P.x, e.z - P.z); if (d > 60 && d < 140) break; } e.y = 0; e.flat = false; e.g.scale.setScalar(1.25); e.st = 'drive'; e.cd = rr(2, 4); e.stun = 0; e.hunt = true; e.smart = false; }
  else if (e.type === 'plane') { e.x = P.x + Math.sin(a)*170; e.z = P.z + Math.cos(a)*170; e.y = PLANE_Y; e.h = a + Math.PI; e.st = 'fly'; e.run = true; e.bank = 0; }
  else { e.x = P.x + Math.sin(a)*200; e.z = P.z + Math.cos(a)*200; e.y = 60; e.st = 'in'; e.hp = S.lvl >= 4 ? 2 : 1; e.t = 0; }
}
// trafiony glutem albo kopnięty: nikt nie cierpi, sprzęt fika koziołka
function hitFoe(e, melee) {
  if (!alive(e)) return; const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz) || 1;
  snd('splat'); for (let i = 0; i < 10; i++) emit(e.x, e.y + 2, e.z, rr(-6, 6), rr(1, 8), rr(-6, 6), .8, .55, .9, .25, 12);
  if (e.type === 'robot') { robotHit(e, melee); return; }
  if (e.type === 'hero' && --e.hp > 0) { e.st = 'dizzy'; e.t = 3.5; e.vx = dx/d*40; e.vz = dz/d*40; e.vy = 8; snd('wobble'); pow(['PAC!'], e.x, e.y, e.z, 'small'); return; }
  addScore(e.pts);
  if (e.type === 'tank' && melee === 'flat') { e.st = 'dead'; e.flat = true; e.t = 3.2; e.g.scale.y = .3; snd('boing', { rate:1.3 }); sndCrunch(); runner(e.x + 2, e.z, 3); runner(e.x - 2, e.z, 3); pow(['PLASK!', 'NALEŚNIK!'], e.x, 5, e.z); }
  else if (e.type === 'tank') { e.st = 'flip'; const v = melee ? 13 : 7; e.vx = dx/d*v; e.vz = dz/d*v; e.vy = melee ? 17 : 13; e.t = 0; snd('boing', { vol:.9 }); pow(['FIK!', 'HOP!', 'PLASK!'], e.x, 6, e.z); }
  else if (e.type === 'plane') { e.st = 'down'; snd('fall', { vol:.8 }); pow(['PLASK!', 'GLUT!'], e.x, e.y, e.z); const c = chutes.find(q => !q.on); if (c) { c.on = true; c.x = e.x; c.y = e.y - 3; c.z = e.z; c.g.visible = true; } }
  else { e.st = 'away'; e.t = 2.2; e.vx = dx/d*55; e.vz = dz/d*55; e.vy = 30; snd('ya'); pow(['PAC!', 'ZIUUU!'], e.x, e.y, e.z); }
}
function stunFoes(range, sec, behind) {            // ryk albo bąk: wojsko w zasięgu ucieka
  foes.forEach(e => { if (!alive(e)) return; const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz); if (d > range || (behind && dx*Math.sin(P.h) + dz*Math.cos(P.h) > 4)) return;
    if (e.type === 'tank' || e.type === 'robot') e.stun = sec; else if (e.type === 'plane') { e.run = false; e.t = sec; } else { e.st = 'dizzy'; e.t = sec*.7; e.vx = dx/(d || 1)*35; e.vz = dz/(d || 1)*35; e.vy = 6; } });
}
function foesStep(dt) {
  const L = LEVELS[S.lvl];
  if (!S.ended && (G.army || (G.armyT -= dt) <= 0)) { G.army = true; [['tank', tanks, L.tanks, 5], ['plane', planes, L.planes, 7], ['hero', heroes, L.heroes, 9]].forEach(q => {
    if ((G.spawnT[q[0]] -= dt) > 0 || q[1].filter(e => e.st !== 'off').length >= q[2]) return; G.spawnT[q[0]] = q[3]; const e = q[1].find(o => o.st === 'off'); if (e) spawnFoe(e); }); }
  for (let n = 0; n < tanks.length; n++) { const e = tanks[n]; if (e.st === 'off') continue; const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz); if (e.st === 'dead' && e.flat) e.g.rotation.z = 0;
    if (e.st === 'drive') { e.stun -= dt; const run = e.stun > 0; e.hunt = !run; e.smart = run;
      if (d < mon.R*G.grow + 3.2 && !G.asleep && P.y < 4) { const stomp = Math.random() < .5; if (!mon.a.act) monsterAct(mon, stomp ? 'stomp' : 'kick'); hitFoe(e, stomp ? 'flat' : true); continue; }
      trafMove(e, blockedAhead(e) ? 0 : run ? 11 : d < 42 ? 0 : d > 90 ? 15 : 8, dt, P); e.g.rotation.set(0, e.h, 0);
      e.m.turret.rotation.y += wrap(Math.atan2(dx, dz) - e.h - e.m.turret.rotation.y)*Math.min(1, dt*3);
      if (!run && !S.ended && d < 75 && (e.cd -= dt) <= 0) { e.cd = rr(3, 4.4); e.m.turret.localToWorld(tmpV.copy(e.m.muzzle)); lob(tmpV.x, tmpV.y, tmpV.z, PIL_TANK); feathers(tmpV.x, tmpV.y, tmpV.z, 4); } }
    else if (e.st === 'flip') { e.vy -= 26*dt;  e.x += e.vx*dt; e.y += e.vy*dt; e.z += e.vz*dt; e.g.rotation.z += dt*7;
      if (e.y <= 0 && e.vy < 0) { e.y = 0; e.st = 'dead'; e.t = 3.2; e.flat = false; e.g.rotation.z = Math.PI; snd('thud', { rate:.8 }); shake = Math.max(shake, .25); runner(e.x + 2, e.z, 3); runner(e.x - 2, e.z, 3); for (let i = 0; i < 3; i++) puff(e.x + rr(-2, 2), 1, e.z + rr(-2, 2), rr(-1, 1), 2, rr(-1, 1), 1.2, 4, .85, .8); } }
    else if (e.st === 'dead') { e.t -= dt; e.g.rotation.y = e.h + Math.sin(time*9)*.05*e.t; if (e.t <= 0) { e.st = 'off'; e.g.visible = false; feathers(e.x, 2, e.z, 20); snd('pop'); } }
    e.g.position.set(e.x, e.st === 'dead' ? (e.flat ? 0 : 3.6) : e.y + (e.st === 'flip' ? 1.5 : 0), e.z); }
  robotStep(dt);
  for (let n = 0; n < planes.length; n++) { const e = planes[n]; if (e.st === 'off') continue; const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz); let turn = 0;
    if (e.st === 'fly') { if (e.run) { turn = clamp(wrap(Math.atan2(dx, dz) - e.h)*2, -1, 1); if (d < 10 && !S.ended) { e.run = false; e.t = 2.6; pillow(e.x, e.y - 2, e.z, Math.sin(e.h)*8, 0, Math.cos(e.h)*8, PIL_PLANE); snd('whoosh', { vol:.6 }); } } else if ((e.t -= dt) <= 0) e.run = true;
      e.h = wrap(e.h + turn*1.2*dt); e.x += Math.sin(e.h)*26*dt; e.z += Math.cos(e.h)*26*dt; e.y += (PLANE_Y + Math.sin(time*.7 + n*2)*2 - e.y)*Math.min(1, dt); e.bank += (-turn*.6 - e.bank)*Math.min(1, dt*3); e.g.rotation.set(0, e.h, e.bank); }
    else { e.h += dt*3; e.y -= 11*dt; e.x += Math.sin(e.h)*14*dt; e.z += Math.cos(e.h)*14*dt; e.g.rotation.set(.5, e.h, time*6); if (Math.random() < .5) emit(e.x, e.y, e.z, rr(-2, 2), rr(0, 3), rr(-2, 2), 1, 1, 1, 1, 2);
      if (e.y < 2.5) { e.st = 'off'; e.g.visible = false; feathers(e.x, 2, e.z, 30); snd('boing'); for (let i = 0; i < 3; i++) puff(e.x + rr(-2, 2), 1.5, e.z + rr(-2, 2), rr(-1, 1), 2, rr(-1, 1), 1.3, 5, .95, .8); } }
    e.g.userData.prop.rotation.z += dt*40; e.g.position.set(e.x, e.y, e.z); }
  for (let n = 0; n < heroes.length; n++) { const e = heroes[n]; if (e.st === 'off') continue; let fx = e.vx, fz = e.vz;
    if (e.st === 'in') { e.a += dt*1.5*(e.k % 2 ? 1 : -1); const tx = P.x + Math.sin(e.a)*(mon.R + 7), tz = P.z + Math.cos(e.a)*(mon.R + 7), ty = mon.H*.8 + Math.sin(time*2 + e.k*2)*1.6, dx = tx - e.x, dy = ty - e.y, dz = tz - e.z, d = Math.hypot(dx, dy, dz) || 1, v = Math.min(45, d*3);
      e.x += dx/d*v*dt; e.y += dy/d*v*dt; e.z += dz/d*v*dt; fx = d > 6 ? dx : Math.cos(e.a)*(e.k % 2 ? 1 : -1); fz = d > 6 ? dz : -Math.sin(e.a)*(e.k % 2 ? 1 : -1); e.g.rotation.set(0, Math.atan2(fx, fz), 0);
      if (d < 9 && !S.ended) { sleepSing(dt*SING); sndSing(); if (Math.random() < dt*5) emit(e.x, e.y + 1, e.z, rr(-1, 1), rr(2, 4), rr(-1, 1), 1.6, 1, .85, .3, -1); } }
    else { e.t -= dt; e.vy -= (e.st === 'dizzy' ? 6 : 0)*dt; e.x += e.vx*dt; e.y = Math.max(4, e.y + e.vy*dt); e.z += e.vz*dt; e.g.rotation.set(time*9, Math.atan2(fx, fz), time*7); const k = Math.exp(-dt*(e.st === 'dizzy' ? 1.6 : 0)); e.vx *= k; e.vz *= k;
      if (e.st === 'away' && Math.random() < .6) emit(e.x, e.y, e.z, rr(-2, 2), rr(-2, 2), rr(-2, 2), .9, 1, .9, .3, 0);
      if (e.t <= 0) { if (e.st === 'dizzy') e.st = 'in'; else { e.st = 'off'; e.g.visible = false; snd('star'); } } }
    e.m.cape.rotation.x = -.2 + Math.sin(time*11 + e.k)*.22; e.g.position.set(e.x, e.y, e.z); }
  for (let n = 0; n < chutes.length; n++) { const c = chutes[n]; if (!c.on) continue; c.y -= 7*dt; c.g.position.set(c.x + Math.sin(time*1.5 + n)*1.2, c.y, c.z); c.g.rotation.z = Math.sin(time*2 + n)*.15; if (c.y <= 0) { c.on = false; c.g.visible = false; runner(c.x, c.z, 3); } }
}
function sleepSing(v) { if (G.asleep) return; G.sleep = Math.min(100, G.sleep + v); G.sleepMax = Math.max(G.sleepMax, G.sleep); if (G.sleep >= 100) fallAsleep(); }

/* ---------- glut: plujemy w to, co stuknięte ---------- */
const slimes = [0, 1, 2, 3, 4, 5].map(() => { const m = mesh(new T.SphereGeometry(1.1, 10, 8), new T.MeshBasicMaterial({ color:0x8ee04a }), 0, 0, 0, scene); m.visible = false; return { on:false, m, e:null, x:0, y:0, z:0 }; });
const tgtAlive = e => e.B ? !e.B.dead : alive(e);
function spit(e) {                                 // e: wojsko albo { B, x, y, z } — budynek z daleka
  if (G.spitCD > 0 || G.asleep || S.ended || !tgtAlive(e)) return; G.spitCD = e.B ? SPIT_B_CD : .38; if (!mon.a.act || mon.a.act === 'flinch') monsterAct(mon, 'spit');
  mon.a.look = wrap(Math.atan2(e.x - P.x, e.z - P.z) - P.h); snd('spit');
  const s = slimes.find(q => !q.on); if (!s) return; mon.g.updateMatrixWorld(true); mon.P.head.localToWorld(tmpV.copy(mon.mouth)); Object.assign(s, { on:true, e, x:tmpV.x, y:tmpV.y, z:tmpV.z }); s.m.visible = true;
}
function slimeStep(dt) {
  for (let n = 0; n < slimes.length; n++) { const s = slimes[n]; if (!s.on) continue; const e = s.e, dx = e.x - s.x, dy = e.y + 1.5 - s.y, dz = e.z - s.z, d = Math.hypot(dx, dy, dz), v = 110*dt;
    if (!tgtAlive(e)) { s.on = false; s.m.visible = false; continue; }
    if (d <= v + 2) { s.on = false; s.m.visible = false; if (e.B) { snd('splat'); for (let i = 0; i < 14; i++) emit(e.x, e.y, e.z, rr(-7, 7), rr(1, 9), rr(-7, 7), .9, .55, .9, .25, 12); hitTarget(e.B, 1); } else hitFoe(e, false); continue; }
    s.x += dx/d*v; s.y += dy/d*v; s.z += dz/d*v; s.m.position.set(s.x, s.y, s.z); s.m.scale.set(1, 1 + Math.sin(time*30)*.2, 1); if (Math.random() < .5) emit(s.x, s.y, s.z, rr(-1, 1), rr(-1, 1), rr(-1, 1), .4, .55, .9, .25, 6); }
}

/* =====================================================================
   RUCH POTWORA, ŁUP, RYK, BĄK
   ===================================================================== */
const keys = { fwd:0, back:0, left:0, right:0, hit:0 };
holdBtn('cU', 'fwd', keys); holdBtn('cD', 'back', keys); holdBtn('cL', 'left', keys); holdBtn('cR', 'right', keys); holdBtn('bHit', 'hit', keys);
function placePlayer() {
  for (const j of [2, 1, 4, 5]) for (const i of [3, 4, 2, 5, 1]) if (HE[j][i]) { P.x = stX(i) + PITCH/2; P.z = stZ(j); P.h = Math.PI/2; P.v = 0; return; }
}
function collidePlayer() {
  const R = mon.R;
  for (let n = 0; n < BLD.length; n++) { const B = BLD[n]; if (B.dead || P.x < B.x0 - R || P.x > B.x1 + R || P.z < B.z0 - R || P.z > B.z1 + R) continue;
    const nx = clamp(P.x, B.x0, B.x1), nz = clamp(P.z, B.z0, B.z1), dx = P.x - nx, dz = P.z - nz, d = Math.hypot(dx, dz); if (d >= R) continue;
    if (B.small) { monsterAct(mon, 'stomp'); hitTarget(B, 9); continue; }          // domki i stodoły: po prostu tupnięcie
    if (d > .001) { P.x = nx + dx/d*R; P.z = nz + dz/d*R; }
    else { const a = P.x - B.x0, b = B.x1 - P.x, e = P.z - B.z0, f = B.z1 - P.z, m = Math.min(a, b, e, f); if (m === a) P.x = B.x0 - R; else if (m === b) P.x = B.x1 + R; else if (m === e) P.z = B.z0 - R; else P.z = B.z1 + R; } }
  P.x = clamp(P.x, BND.x0, BND.x1); P.z = clamp(P.z, BND.z0, BND.z1);
}
// najbliższy cel przed pyskiem, w zasięgu łapy
function frontTarget() {
  let best = null, bd = 1e9; const fx = Math.sin(P.h), fz = Math.cos(P.h), R = REACH();
  for (let n = 0; n < BLD.length; n++) { const B = BLD[n]; if (B.dead) continue; const d = boxDist(B, P.x, P.z); if (d > R || d >= bd) continue;
    const nx = clamp(P.x, B.x0, B.x1) - P.x, nz = clamp(P.z, B.z0, B.z1) - P.z, l = Math.hypot(nx, nz) || 1; if ((nx*fx + nz*fz)/l < .25) continue; bd = d; best = B; }
  return best;
}
// łup: za każdym razem trochę inaczej — cios potwora, kopniak, obrót ogonem (bije wszystko dookoła), czasem ogień
function attack(B, how) {
  if (G.atkCD > 0 || G.asleep || S.ended || P.y > 3) return; B = B || frontTarget(); const r = Math.random();
  const act = how || (G.fireT > 0 ? 'fire' : r < .45 ? mon.def.act : r < .68 ? 'kick' : r < .88 ? 'spin' : 'fire');
  G.hitT = monsterAct(mon, act); G.hitAct = act; G.atkCD = MON_ACTS[act][0] + .06; G.hitB = B; snd('whoosh', { vol:.5 }); if (act === 'fire') snd('growl', { rate:1.4, vol:.6 });
}
function impact() {
  const B = G.hitB, act = G.hitAct, pw = power() + (act === 'fire' ? FIRE_POW : 0), R = REACH() + .5; G.hitB = null; let any = false;
  const fx = P.x + Math.sin(P.h)*(mon.R + 2), fz = P.z + Math.cos(P.h)*(mon.R + 2);
  if (act === 'spin') { BLD.forEach(Q => { if (!Q.dead && Q.kind !== 'zoo' && boxDist(Q, P.x, P.z) <= R + 1.5) { hitTarget(Q, pw); any = true; } });
    foes.forEach(e => { if ((e.type === 'tank' || e.type === 'robot') && alive(e) && Math.hypot(e.x - P.x, e.z - P.z) < R + 5) { hitFoe(e, true); any = true; } });
    cars.forEach(c => { if (c.st === 'drive' && Math.hypot(c.x - P.x, c.z - P.z) < R + 4) { kickCar(c); any = true; } }); }
  else { if (B && !B.dead && boxDist(B, P.x, P.z) <= R) { hitTarget(B, pw); any = true; }
    const t = foes.find(e => (e.type === 'tank' || e.type === 'robot') && alive(e) && Math.hypot(e.x - fx, e.z - fz) < 8 + (e.type === 'robot' ? 4 : 0)); if (t) { hitFoe(t, true); any = true; } }
  if (!any) { snd('thud', { vol:.5 }); for (let i = 0; i < 6; i++) emit(fx + rr(-2, 2), .5, fz + rr(-2, 2), rr(-4, 4), rr(2, 6), rr(-4, 4), .6, .75, .72, .62, 8); }
}
function coolBtn(id, sec) { const b = $(id); b.classList.add('cd'); later(sec, () => b.classList.remove('cd')); }
function roar() {
  if (G.roarCD > 0 || G.asleep || S.ended) return; G.roarCD = 8; coolBtn('bRoar', 8); monsterAct(mon, 'roar'); G.atkCD = Math.max(G.atkCD, 1);
  snd('growl', { rate:.55, vol:1 }); snd('growl', { rate:.8, vol:.6, delay:.15 }); shake = Math.max(shake, .8); G.sleep = Math.max(0, G.sleep - 35); stunFoes(80, 5, false); sndScream();
  for (let i = 0; i < 16; i++) { const a = i/16*6.28; emit(P.x + Math.sin(a)*4, 1, P.z + Math.cos(a)*4, Math.sin(a)*16, 2, Math.cos(a)*16, .9, .9, .88, .8, 2); }
}
function fart() {
  if (G.fartCD > 0 || G.asleep || S.ended) return; G.fartCD = 6; coolBtn('bFart', 6); monsterAct(mon, 'fart'); G.boost = 1.8;
  snd('fart', { rate:rr(.5, .75), vol:1 }); snd('fart', { rate:rr(.8, 1), vol:.6, delay:.3 }); stunFoes(40, 6, true);
  const bx = P.x - Math.sin(P.h)*(mon.R + 2), bz = P.z - Math.cos(P.h)*(mon.R + 2);
  for (let i = 0; i < 8; i++) { puff(bx + rr(-2, 2), rr(2, 5), bz + rr(-2, 2), -Math.sin(P.h)*rr(2, 6), rr(.5, 2), -Math.cos(P.h)*rr(2, 6), rr(1.6, 2.6), rr(4, 7), 1, .85); puffs[(puffNext + puffs.length - 1) % puffs.length].s.material.color.setRGB(.62, .86, .3); }
  pow(['PRRRT!', 'PIERD!'], bx, 5, bz); if (foes.some(e => e.type === 'tank' && e.stun > 5)) toast('Fuuuj! Czołgi uciekają! 🤢');
}
function movePlayer(dt) {
  let turn = (keys.left ? 1 : 0) - (keys.right ? 1 : 0), go = (keys.fwd ? 1 : 0) - (keys.back ? .6 : 0);
  if (turn || go) G.goto = null;
  if (G.goto) { const B = G.goto, d = boxDist(B, P.x, P.z), da = wrap(Math.atan2(clamp(P.x, B.x0, B.x1) - P.x, clamp(P.z, B.z0, B.z1) - P.z) - P.h); G.gotoT += dt;
    if (B.dead || G.gotoT > 14 || (B.pt && !B.pt.on)) G.goto = null; else { turn = clamp(da*3, -1, 1); if (B.pt || d > REACH() - 1.5) go = Math.abs(da) < .9 ? 1 : .15; else if (Math.abs(da) < .6) attack(B); } }
  if (mon.a.act === 'spin' || mon.a.act === 'fire') go *= .2;
  if (mon.a.act === 'roar' || mon.a.act === 'fart' && G.boost <= 0) go = 0;
  P.h = wrap(P.h + turn*mon.def.turn*dt); P.v += (go*mon.def.v*(G.boost > 0 ? 1.8 : 1)*(G.mega > 0 ? 1.15 : 1)*(P.y > 3 ? 1.3 : 1) - P.v)*Math.min(1, dt*5); if (Math.abs(P.v) < .05) P.v = 0;
  P.x += Math.sin(P.h)*P.v*dt; P.z += Math.cos(P.h)*P.v*dt; if (P.y < 3) collidePlayer(); else { P.x = clamp(P.x, BND.x0, BND.x1); P.z = clamp(P.z, BND.z0, BND.z1); }
  if (keys.hit) attack();
}
// stuknięcie w ekran: najpierw wojsko (duży margines na mały palec), potem budynek pod palcem, na końcu łup przed siebie
function pick(cx, cy) {
  if (!S.running || S.ended || G.asleep) return; let best = null, bd = 1e9; const f = innerHeight/2/Math.tan(camera.fov*Math.PI/360);
  foes.forEach(e => { if (!alive(e)) return; const s = toScreen(e.x, e.y + 1.5, e.z); if (!s.ok) return; const d = Math.hypot(s.X - cx, s.Y - cy) - (44 + e.r*f/camera.position.distanceTo(tmpV.set(e.x, e.y, e.z))); if (d < 0 && d < bd) { bd = d; best = e; } });
  if (best) { spit(best); return; }
  cars.forEach(c => { if (c.st !== 'drive' || Math.hypot(c.x - P.x, c.z - P.z) > EAT_FAR) return; const s = toScreen(c.x, c.y + 1, c.z); if (!s.ok) return; const d = Math.hypot(s.X - cx, s.Y - cy) - 38; if (d < 0 && d < bd) { bd = d; best = c; } });
  if (best) { eatCar(best); return; }
  const pk = PICKS.find(q => { if (!q.on) return false; const s = toScreen(q.x, 8, q.z); return s.ok && Math.hypot(s.X - cx, s.Y - cy) < 60; }); if (pk) { G.goto = pk.tgt; G.gotoT = 0; return; }
  tmpV.set(cx/innerWidth*2 - 1, -(cy/innerHeight*2 - 1), .5).unproject(camera).sub(camera.position).normalize(); const o = camera.position; let hit = null, ht = 1e9;
  BLD.forEach(B => { if (B.dead) return; const t = rayBox(o.x, o.y, o.z, tmpV.x, tmpV.y, tmpV.z, B, curH(B)); if (t >= 0 && t < ht) { ht = t; hit = B; } });
  const hd = hit ? boxDist(hit, P.x, P.z) : 0;
  if (hit && hd > SPIT_NEAR && hd < SPIT_FAR && hit.kind !== 'zoo') spit({ B:hit, x:clamp(P.x, hit.x0, hit.x1), y:Math.min(curH(hit)*.6, 12), z:clamp(P.z, hit.z0, hit.z1) });
  else if (hit) { G.goto = hit; G.gotoT = 0; } else attack();
}
$('c').addEventListener('pointerdown', e => { initAudio(); pick(e.clientX, e.clientY); });
const KEYMAP = { ArrowUp:'fwd', w:'fwd', ArrowDown:'back', s:'back', ArrowLeft:'left', a:'left', ArrowRight:'right', d:'right', ' ':'hit' };
addEventListener('keydown', e => { const k = KEYMAP[e.key]; if (k) { keys[k] = 1; e.preventDefault(); } else if (S.running && !e.repeat) { if (e.key === 'c') nextCam(); else if (e.key === 'r') roar(); else if (e.key === 'f') fart(); } });
addEventListener('keyup', e => { const k = KEYMAP[e.key]; if (k) keys[k] = 0; });
addEventListener('blur', () => { Object.keys(keys).forEach(k => { keys[k] = 0; }); });
document.addEventListener('touchmove', e => { if (S.running) e.preventDefault(); }, { passive:false });
document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());
tap('bRoar', () => { initAudio(); roar(); }); tap('bFart', () => { initAudio(); fart(); }); tap('bCam', nextCam);

/* =====================================================================
   KAMERA: zza pleców, z góry, z oczu potwora
   ===================================================================== */
const camPos = new T.Vector3(0, 40, 60), camLook = new T.Vector3(), wantPos = new T.Vector3(), wantLook = new T.Vector3();
let camH = Math.PI/2, camSnap = true, orbitT = 0, camLift = 0;
function nextCam() { S.cam = (S.cam + 1) % 2; camSnap = true; toast(['Kamera: zza pleców', 'Kamera: z góry'][S.cam]); }
function camBlocked(p) { const ox = P.x, oy = mon.H*.7, oz = P.z, dx = p.x - ox, dy = p.y - oy, dz = p.z - oz; for (let n = 0; n < BLD.length; n++) { const B = BLD[n]; if (B.dead) continue; const t = rayBox(ox, oy, oz, dx, dy, dz, B, curH(B)); if (t >= 0 && t < 1) return true; } return false; }
function updateCamera(dt) {
  const portrait = innerHeight > innerWidth, fx = Math.sin(P.h), fz = Math.cos(P.h), H = mon.H; const fov = portrait ? 74 : 58;
  if (!S.running || S.ended) { orbitT += dt*.18; const r = S.started ? 34 : 40; wantPos.set(P.x + Math.sin(orbitT)*r, S.started ? 16 : 20, P.z + Math.cos(orbitT)*r); wantLook.set(P.x, H*.5, P.z); if (!S.started) camSnap = true; }
  else { camH += wrap(P.h - camH)*Math.min(1, dt*2.4); const top = S.cam === 1, back = top ? 20 : 27, up = top ? 50 : 17, bx = P.x - Math.sin(camH)*back, bz = P.z - Math.cos(camH)*back; let need = 0;
    for (; need < 9; need++) { const u = 1 - need*.08; wantPos.set(P.x + (bx - P.x)*u, up + need*4.5, P.z + (bz - P.z)*u); if (top || !camBlocked(wantPos)) break; }
    camLift += (need - camLift)*Math.min(1, dt*(need > camLift ? 8 : 1.4)); const u = 1 - camLift*.08; wantPos.set(P.x + (bx - P.x)*u, up + camLift*4.5, P.z + (bz - P.z)*u);
    wantLook.set(P.x + fx*(top ? 5 : 9), (top ? 0 : H*.55) + P.y, P.z + fz*(top ? 5 : 9)); wantPos.y += P.y*.8; }
  if (camSnap) { camPos.copy(wantPos); camLook.copy(wantLook); camH = P.h; camSnap = false; } else { const k = 1 - Math.exp(-dt*6); camPos.lerp(wantPos, k); camLook.lerp(wantLook, k); }
  sun.target.position.set(P.x, 0, P.z); sun.position.copy(sun.target.position).add(SUN_DIR);
  if (Math.abs(camera.fov - fov) > .05) { camera.fov += (fov - camera.fov)*Math.min(1, dt*5); camera.updateProjectionMatrix(); }
  camera.position.copy(camPos); if (shake > .01) { camera.position.x += rr(-1, 1)*shake; camera.position.y += rr(-1, 1)*shake*.6; shake *= Math.exp(-dt*6); }
  if (camera.position.y < 1) camera.position.y = 1; camera.lookAt(camLook);
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250)); resize();

/* =====================================================================
   POZIOMY, MENU, KONIEC
   ===================================================================== */
function setWeather(id) { const w = TOWN_WEATHERS.find(q => q.id === id) || TOWN_WEATHERS[0]; applyWeather(w, WORLD); FAC.forEach(m => { m.emissive.setHex(w.lamp >= .5 ? 0xffffff : 0); m.emissiveIntensity = Math.min(1, w.lamp)*.85; }); }
function startLevel(n) {
  initAudio(); S.lvl = n; G = newG(); setMonster(S.mon); mon.g.scale.setScalar(mon.S); placePlayer(); resetWorld(); setWeather(LEVELS[n].wx);
  S.started = S.running = true; S.ended = false; camSnap = true; $('menu').hidden = true; $('hud').hidden = false;
  $('goal').textContent = LEVELS[n].goal; $('done').textContent = 0; $('combo').textContent = ''; addScore(0); ['bRoar', 'bFart'].forEach(id => $(id).classList.remove('cd'));
  bigText('Poziom ' + (n + 1) + ': ' + LEVELS[n].name); toast(LEVELS[n].tip, 5000); later(.6, () => { snd('growl', { rate:.7 }); monsterAct(mon, 'roar'); });
}
function winLevel() {
  S.ended = true; G.won = true; G.goto = null; const st = G.sleepMax < 40 ? 3 : G.sleepMax < 75 ? 2 : 1; SAVE.stars[S.lvl] = Math.max(SAVE.stars[S.lvl] || 0, st); save();
  later(.9, () => { monsterAct(mon, 'cheer'); snd('tada'); snd('cheer', { delay:.3 }); bigText(LEVELS[S.lvl].boss ? 'ROBOT POKONANY!' : 'MIASTO ROZWALONE!'); for (let i = 0; i < 40; i++) emit(P.x + rr(-8, 8), mon.H + rr(0, 6), P.z + rr(-8, 8), rr(-6, 6), rr(2, 10), rr(-6, 6), 2.2, Math.random(), Math.random(), Math.random(), 6); });
  later(3.6, () => showMenu('win', st));
}
function fallAsleep() {
  G.asleep = true; S.ended = true; G.goto = null; mon.a.sleep = true; mon.a.act = null; P.v = 0; snd('lose'); bigText('Chrrr… 😴'); later(3.4, () => showMenu('sleep'));
}
function showMenu(kind, st) {
  if (kind === 'pause') S.running = false; $('menu').hidden = false; Object.keys(keys).forEach(k => { keys[k] = 0; });
  $('bBack').hidden = kind !== 'pause'; $('bNext').hidden = !(kind === 'win' && S.lvl < LEVELS.length - 1);
  $('mTitle').textContent = kind === 'win' ? 'Brawo! ' + '⭐'.repeat(st) : kind === 'sleep' ? 'Potwór zasnął 😴' : 'Potwór w mieście!';
  $('mSub').textContent = kind === 'win' ? (S.lvl < LEVELS.length - 1 ? 'Zburzone: ' + G.done + ' · punkty: ' + G.score : 'Całe miasto w gruzach! Punkty: ' + G.score) : kind === 'sleep' ? 'Poduszki wygrały. Spróbuj jeszcze raz i rycz częściej!' : S.started ? 'Przerwa na drzemkę' : 'Burz domy, kop auta, nie daj się uśpić';
  drawMenu();
}
function drawMenu() {
  const L = $('lvls'), Mo = $('mons'); L.innerHTML = ''; Mo.innerHTML = '';
  LEVELS.forEach((l, n) => { const b = document.createElement('button'), open = lvlOpen(n), s = SAVE.stars[n] || 0; b.className = 'btn' + (open ? '' : ' lock');
    b.innerHTML = '<span class="ico">' + (open ? n + 1 : '🔒') + '</span>' + l.name + '<small>' + (open ? '⭐'.repeat(s) + '☆'.repeat(3 - s) : 'najpierw poziom ' + n) + '</small>';
    b.addEventListener('click', () => { if (open) startLevel(n); else snd('oops'); }); L.appendChild(b); });
  Object.keys(MONS).forEach(k => { const m = MONS[k], b = document.createElement('button'), open = monOpen(k); b.className = 'btn' + (open ? '' : ' lock'); b.setAttribute('aria-pressed', String(S.mon === k));
    b.innerHTML = '<span class="ico">' + (open ? m.ico : '🔒') + '</span>' + m.name + '<small>' + (open ? m.sub : 'po poziomie ' + m.need) + '</small>';
    b.addEventListener('click', () => { initAudio(); if (!open) { snd('oops'); return; } setMonster(k); save(); snd('grunt'); if (S.started && !S.ended) { mon.g.position.set(P.x, 0, P.z); } drawMenu(); }); Mo.appendChild(b); });
}
tap('bBack', () => { initAudio(); S.running = true; $('menu').hidden = true; }); tap('bNext', () => startLevel(S.lvl + 1)); tap('bMenu', () => showMenu('pause'));
tap('bSnd', () => { S.muted = SAVE.muted = !S.muted; initAudio(); if (AU.master) AU.master.gain.value = S.muted ? 0 : .7; syncSnd(S.muted); save(); });
syncSnd(S.muted);

/* =====================================================================
   PĘTLA
   ===================================================================== */
let hudT = 0;
function placeMonster(dt) {
  monsterAnim(mon, dt, S.ended ? 0 : P.v/mon.def.v);
  const a = mon.a, su = a.act === 'spin' ? a.at/a.dur : 0; mon.g.position.set(P.x, P.y, P.z); mon.g.rotation.set(0, P.h + Math.PI*2*su*su*(3 - 2*su), 0);
  if (G) { G.grow += ((G.mega > 0 ? MEGA_GROW : 1) - G.grow)*Math.min(1, dt*4); mon.g.scale.setScalar(mon.S*G.grow); }
  if (a.act === 'fire' && a.at/a.dur > .12 && a.at/a.dur < .85) { mon.g.updateMatrixWorld(true); mon.P.head.localToWorld(tmpV.copy(mon.mouth)); const fx = Math.sin(P.h), fz = Math.cos(P.h);
    const B = G.hitB, ty = B && !B.dead ? Math.min(curH(B)*.5, tmpV.y) : tmpV.y - 3, L = REACH() + 3, dy = (ty - tmpV.y)/L;
    for (let i = 0; i < 1; i++) { const u = Math.random(), k = rr(.5, 1); puff(tmpV.x + fx*L*u*.3, tmpV.y + dy*L*u*.3, tmpV.z + fz*L*u*.3, fx*L*2.2*k + rr(-7, 7), dy*L*2.2*k + rr(-1, 5), fz*L*2.2*k + rr(-7, 7), rr(.4, .7), rr(4, 8), 1, 1); puffs[(puffNext + puffs.length - 1) % puffs.length].s.material.color.setRGB(1, rr(.35, .85), .08); }
    for (let i = 0; i < 10; i++) { const v = rr(18, 32); emit(tmpV.x, tmpV.y, tmpV.z, fx*v + rr(-5, 5), dy*v + rr(-4, 4), fz*v + rr(-5, 5), rr(.3, .6), 1, rr(.35, .85), .1, -4); }
    if (B && !B.dead) { const h = Math.min(curH(B), 22), flame = (x, y, z, sz) => { puff(x, y, z, rr(-1, 1), rr(5, 10), rr(-1, 1), rr(.45, .8), sz, 1, 1); puffs[(puffNext + puffs.length - 1) % puffs.length].s.material.color.setRGB(1, rr(.4, .85), .08); };
      // płomienie na ścianie od strony potwora i na dachu (w środku bryły nie byłoby ich widać)
      flame(P.x < B.x0 ? B.x0 - 1 : P.x > B.x1 ? B.x1 + 1 : rr(B.x0, B.x1), rr(1, h), P.z < B.z0 ? B.z0 - 1 : P.z > B.z1 ? B.z1 + 1 : rr(B.z0, B.z1), rr(4, 7)); flame(rr(B.x0, B.x1), h + rr(0, 2), rr(B.z0, B.z1), rr(5, 9));
      for (let i = 0; i < 6; i++) emit(rr(B.x0 - 1, B.x1 + 1), h + rr(0, 3), rr(B.z0 - 1, B.z1 + 1), rr(-2, 2), rr(4, 10), rr(-2, 2), rr(.4, .8), 1, rr(.4, .8), .1, -3); } }
  if (mon.a.step && Math.abs(P.v) > 1) { sndStep(); shake = Math.max(shake, .1); for (let i = 0; i < 4; i++) emit(P.x + rr(-2, 2), .4, P.z + rr(-2, 2), rr(-3, 3), rr(1, 4), rr(-3, 3), .7, .75, .72, .62, 6); }
  if (G && G.asleep) { if ((G.snoreT -= dt) <= 0) { G.snoreT = 2.5; snd('snore', { vol:.8 }); } if (Math.random() < dt*3) emit(P.x + rr(-2, 2), mon.R*1.5, P.z + rr(-2, 2), rr(-.5, .5), rr(2, 4), rr(-.5, .5), 2.2, .8, .85, 1, -1); }
}
function update(dt) {
  time += dt; while (G.q.length && G.q[0].t <= time) G.q.shift().fn();
  G.atkCD -= dt; G.spitCD -= dt; G.roarCD -= dt; G.fartCD -= dt; G.boost -= dt; G.mega -= dt; G.fireT -= dt; G.floatT -= dt;
  if (!S.ended) { movePlayer(dt); G.sleep = Math.max(0, G.sleep - 1.3*dt); if (G.hitT > 0 && (G.hitT -= dt) <= 0) impact();
    if ((G.gruntT -= dt) <= 0) { G.gruntT = rr(6, 11); if (!mon.a.act) snd('grunt', { vol:.6, rate:rr(.7, .9) }); } if (!G.goto) mon.a.look *= 1 - Math.min(1, dt*2); }
  else P.v = 0;
  placeMonster(dt); buildingsStep(dt); treesStep(); propsStep(dt); pedsStep(dt); runnersStep(dt); carsStep(dt); trainStep(dt); picksStep(dt); foesStep(dt); pillowsStep(dt); slimeStep(dt); debrisStep(dt); blocksStep(dt);
  marker.visible = !!G.goto; if (G.goto) { marker.position.set(G.goto.cx, curH(G.goto) + 5 + Math.sin(time*5)*.8, G.goto.cz); marker.rotation.y = time*3; }
  if ((hudT -= dt) <= 0) { hudT = .15; const s = G.sleep, i = $('sleepBar').firstElementChild; i.style.width = s + '%'; i.style.background = s < 40 ? '#3fa64a' : s < 75 ? '#f2a81f' : '#8e4fc2';
    $('sleepIco').textContent = s < 40 ? '😀' : s < 75 ? '🥱' : '😪'; $('sleepBox').classList.toggle('low', s >= 75); if (time - G.comboT > 3 && G.combo) { G.combo = 0; $('combo').textContent = ''; }
    const bf = (G.fireT > 0 ? '🔥' + Math.ceil(G.fireT) : '') + (G.floatT > 0 ? ' 🎈' + Math.ceil(G.floatT) : '') + (G.mega > 0 ? ' 💪' + Math.ceil(G.mega) : ''); $('buff').textContent = bf; $('buff').hidden = !bf; }
}
function ambient(dt, now) {
  updateBirds(now, birds); turbines.forEach(t => { t.rotation.z += dt*.9; }); TOWN.spinners.forEach(s => { s.m.rotation[s.ax] += dt*s.sp; }); for (let k = 0; k < anims.length; k++) anims[k](now);
  clouds.forEach(c => { c.position.x += dt*1.6; if (c.position.x > 400) c.position.x = -400; });
}
function tick(dt, now) {
  ambient(dt, now);
  if (S.running) update(dt); else { time += dt; placeMonster(dt); pedsStep(dt); if (!S.started) carsStep(dt); }
  updateParticles(dt); updatePuffs(dt); updateRain(dt, camera); updateCamera(dt);
}
G = newG(); setMonster(MONS[Q.get('potwor')] ? Q.get('potwor') : SAVE.mon); placePlayer(); cars.forEach(carSpawn); setWeather('sun'); drawMenu();
let last = performance.now();
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(.05, (now - last)/1000); last = now; tick(dt, now/1000); renderer.render(scene, camera); }
if (Q.has('poziom')) startLevel(clamp((+Q.get('poziom') || 1) - 1, 0, LEVELS.length - 1));
if (IS_TEST) {
  // bot: pluje w najbliższe wojsko i burzy najbliższy budynek; liczy przenikania (potwór w ścianie) i zacięcia
  const bot = (sec, dt = 1/30) => { const st = { pen:0, penMax:0, stuck:0 }; let still = 0, t = 0;
    for (; t < sec && !(S.ended && !G.q.length); t += dt) {
      if (!S.ended) { const f = foes.filter(alive).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0]; if (f && Math.hypot(f.x - P.x, f.z - P.z) < 160) spit(f); if (G.sleep > 60) roar();
        if (!G.goto) { const c = BLD.filter(B => !B.dead && B.kind !== 'zoo').sort((a, b) => boxDist(a, P.x, P.z) - boxDist(b, P.x, P.z)); G.goto = c[still > 3 ? 1 + ((Math.random()*4) | 0) : 0]; G.gotoT = 0; still = 0; }
        const x = P.x, z = P.z; update(dt); tickFx(dt); if (Math.hypot(P.x - x, P.z - z) < .01 && G.goto && boxDist(G.goto, P.x, P.z) > REACH()) { still += dt; if (still > 3) { st.stuck++; G.goto = null; } }
        const pn = monsterPen(); if (pn) { st.pen++; st.penMax = Math.max(st.penMax, pn); } }
      else { update(dt); tickFx(dt); } }
    return Object.assign(st, { t:Math.round(t), done:G.done, goal:LEVELS[S.lvl].goal, score:G.score, sleepMax:Math.round(G.sleepMax), won:G.won, asleep:G.asleep }); };
  // test „niezdara": gracz pcha się w ściany i kręci w miejscu przy budynkach; zwraca liczbę klatek z przenikaniem
  const clumsy = (sec, dt = 1/30) => { const st = { pen:0, penMax:0 }; G.armyT = 1e9;
    for (let t = 0; t < sec; t += dt) { const k = Math.floor(t/2.5) % 4; keys.fwd = k !== 1 ? 1 : 0; keys.left = k === 1 || k === 3 ? 1 : 0; keys.right = 0; keys.hit = k === 2 ? 1 : 0;
      update(dt); const pn = monsterPen(); if (pn) { st.pen++; st.penMax = Math.max(st.penMax, pn); } }
    Object.keys(keys).forEach(q => { keys[q] = 0; }); return Object.assign(st, { done:G.done, x:Math.round(P.x), z:Math.round(P.z) }); };
  const tickFx = dt => { updateParticles(dt); updatePuffs(dt); };
  // do zrzutów: staje przy najbliższym budynku danego rodzaju i wali, aż runie; zwraca budynek
  const demo = mode => { const B = BLD.filter(q => q.mode === mode && q.kind === 'bldg' && !q.dead).sort((a, b) => boxDist(a, P.x, P.z) - boxDist(b, P.x, P.z))[0]; P.x = B.x0 - mon.R - 2; P.z = B.cz; P.h = Math.PI/2; camSnap = true; return B; };
  window.TEST = { demo, robot, TRAIN, PICKS, eatCar, S, P, BLD, foes, cars, LEVELS, SAVE, get G() { return G; }, get mon() { return mon; }, startLevel, setMonster, pick, attack, roar, fart, spit, hitTarget, hitFoe, spawnFoe, showMenu, toScreen, bot, clumsy, monsterPen,
    view(az, el, d, y) { const m = mon; camera.position.set(P.x + Math.sin(az)*Math.cos(el)*d, y + Math.sin(el)*d, P.z + Math.cos(az)*Math.cos(el)*d); camera.lookAt(P.x, y, P.z); renderer.render(scene, camera); },
    step(sec, dt = 1/30) { for (let t = 0; t < sec; t += dt) tick(dt, time); }, render() { updateCamera(.016); renderer.render(scene, camera); } };
  tick(.016, 0); renderer.render(scene, camera);
} else requestAnimationFrame(frame);
