// Miasto z siatki ulic (Taxi i inne gry w tym samym mieście): losowe kwartały, kamienice, bloki, domki, targ, gospodarstwo,
// tory w pętli, droga za miastem, jezioro, drzewa, rekwizyty do przewracania. Zużywa rnd()/rr(): ten sam świat z ziarna.
// const M = townPalette()            — paleta materiałów miasta, pojazdów i pociągów (kontrakt M)
// const { clouds, birds, turbines } = townScenery()   — łąka, chmury, ptaki, wiatraki
// const TOWN = townInit({ anims })   — buduje miasto w scenie; zwraca stałe siatki (RW, BL, PITCH, stX, stZ…), listy (solids, circles,
//   blocks, POIS, treesAt, propsAt, ramps…), funkcje (onRoad, groundH, railAt, trafStart, trafNext…). Opcje: anims — tablica gry
//   na ruchy zwierząt; ramps:false — bez skoczni; split:true — każdy budynek osobną grupą w TOWN.lots (do burzenia), nie w jednej siatce.
// const { PT, props } = townPropsInit(propsAt, onRoad) — rekwizyty jako InstancedMesh; setProp(p) przepisuje macierz po ruchu.
// propFly(p, dt) — lot kopniętego rekwizytu. const { peds } = townPedsInit(pedPaths, n) — przechodnie (PEDC: kolory).
// TOWN.trafStart / trafMove(c, want, dt, P) / trafDist — auto po prawym pasie i przez skrzyżowania (c.smart ucieka od P, c.hunt jedzie do P).
// TOWN_WEATHERS — pogody dnia dla applyWeather. bakeVC, K, propMat, vc, pdum — siatka z kolorami w wierzchołkach.
// wymaga: lib/3d/three.js, lib/3d/shapes.js, lib/common/random.js, lib/common/noise.js, models/buildings.js, models/landmarks.js,
//         models/trains.js (GAUGE, RAIL_TOP), models/cars.js (GLD, aiModel); od gry: scene, paleta M (z townPalette)
'use strict';
const TOWN_WEATHERS = [
  { id:'sun',   p:.28, ico:'☀️', top:0x4f9fe6, hor:0xe2f3f8, fog:0xcfe8f3, fn:110, ff:420, sun:0xfff1d0, si:.74, sd:[26, 46, 20],  hs:0xdff1ff, hg:0x7d7040, hi:.56, cloud:0xffffff, co:.93, sunVis:1, wind:1,   lamp:0 },
  { id:'gold',  p:.2,  ico:'🌅', top:0x5d86c4, hor:0xffc98a, fog:0xf1cc9c, fn:90,  ff:380, sun:0xffab5e, si:.88, sd:[-50, 16, 24], hs:0xffe0bd, hg:0x7a5a38, hi:.42, cloud:0xffd2ae, co:.9,  sunVis:1, sunCol:0xffb04a, wind:.8, lamp:.5 },
  { id:'cloud', p:.15, ico:'☁️', top:0x8e9aa6, hor:0xd5dadd, fog:0xc9d0d4, fn:80,  ff:330, sun:0xffffff, si:.26, sd:[20, 50, 10],  hs:0xe6ecf0, hg:0x777060, hi:.84, cloud:0xb4bac0, co:.97, sunVis:0, wind:1.5, lamp:0 },
  { id:'rain',  p:.12, ico:'🌧️', top:0x5f6b78, hor:0xa9b2b8, fog:0x9aa5ab, fn:45,  ff:210, sun:0xdfe8f0, si:.16, sd:[20, 50, 10],  hs:0xcfd8de, hg:0x60605a, hi:.74, cloud:0x79828a, co:.97, sunVis:0, wind:2,   lamp:.9, rain:1 },
  { id:'fog',   p:.1,  ico:'🌫️', top:0xbfd0da, hor:0xe6ecef, fog:0xe1e8eb, fn:12,  ff:92,  sun:0xfff4dc, si:.4,  sd:[40, 30, 20],  hs:0xf0f4f6, hg:0x8a8670, hi:.7,  cloud:0xffffff, co:.4,  sunVis:0, wind:.4,  lamp:.8 },
  { id:'night', p:.15, ico:'🌙', top:0x0a1430, hor:0x25355a, fog:0x1b2843, fn:60,  ff:300, sun:0x9db8ff, si:.34, sd:[-20, 45, -25], hs:0x5b70aa, hg:0x1c2230, hi:.44, cloud:0x36435f, co:.7,  sunVis:0, moon:1, wind:.6, lamp:2 },
];
function townPalette() {
  const grassTex = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#69a84a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) { g.strokeStyle = ['#5c9a40','#78b656','#4f8c38','#86c060'][i&3]; g.globalAlpha = .55;
      const x = rnd()*w, y = rnd()*h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rr(-2,2), y - rr(2,6)); g.stroke(); }
  }, 190, 190);
  const woodTex = tex(128, 128, (g, w, h) => {
    g.fillStyle = '#9b6a3c'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) { g.fillStyle = ['#8c5e33','#a87646','#93633a','#a06e40'][(x/16)&3]; g.fillRect(x + 1, 0, 14, h); g.fillStyle = '#5e3d20'; g.fillRect(x, 0, 1.5, h); }
    for (let i = 0; i < 300; i++) { g.fillStyle = 'rgba(70,40,15,.25)'; g.fillRect(rnd()*w, rnd()*h, 1, rr(4,18)); }
  }, 5, 1);

  const ballastTex = tex(128, 128, (g, w, h) => {
    g.fillStyle = '#9a9388'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = ['#b3ada2','#7f796f','#a59f93','#8c867b','#c2bcb0'][i%5]; g.globalAlpha = .8; g.beginPath(); g.arc(rnd()*w, rnd()*h, rr(.8, 2.4), 0, 7); g.fill(); }
  });

  /* ---------- materiały ---------- */

     // lakier odbijający niebo

  const M = {
    dark:lam(0x2e3034), matte:lam(0x232527), steel:pho(0x8f989f, { metalness:.7, roughness:.38 }), steelL:pho(0xc7ced3, { metalness:.7, roughness:.3 }), chrome:pho(0xe6eaee, { metalness:.95, roughness:.12, envMapIntensity:1.2 }),
    white:pho(0xf5f1e6), cream:pho(0xeee2c4),
    lBlack:pho(0x17191c, { roughness:.26, metalness:.45, envMapIntensity:1.1 }), lRed:pho(0xcf2a1f), brass:pho(0xdba63f, { metalness:.9, roughness:.22, envMapIntensity:1.2 }),
    cGreen:pho(0x2f6a43), cGreenD:pho(0x24543a), euG:pho(0x1d6f4a), euY:pho(0xf2c21f), pW:pho(0xf4f6f8, { roughness:.2 }), pN:pho(0x1b2f55), pGlass:pho(0x0c1622, { roughness:.05, metalness:.6, envMapIntensity:1.6 }),
    screen:new T.MeshBasicMaterial({ color:0x58d8c4 }), wagonWood:lam(0xffffff, { map:woodTex, color:0xb9794a }), log:lam(0x8a5a33), cut:lam(0xdcbc8c), cRoof:pho(0xb9bdbf, { metalness:.5, roughness:.4 }), coal:lam(0x1b1b1e),
    glass:new T.MeshStandardMaterial({ color:0xbfe6f5, transparent:true, opacity:.26, roughness:.04, metalness:.2, envMapIntensity:1.7, depthWrite:false }),
    skin:lam(0xf1c7a0), hat:lam(0x1c2f52), shirt:lam(0x27457a), pants:lam(0x1f2c44), hair:lam(0x4a3524), boot:lam(0x2a221c), seat:lam(0x23201e),
    wood:lam(0xffffff, { map:woodTex }), woodL:lam(0xc79a63), woodD:lam(0x7d5a36), roof:lam(0xb23a2c), inside:lam(0x1d140d),
    lamp:new T.MeshBasicMaterial({ color:0xfff3b0 }), red:new T.MeshBasicMaterial({ color:0xd81f1f }), fire:new T.MeshBasicMaterial({ color:0xff7a1a }),
    gaugeW:new T.MeshBasicMaterial({ color:0xf6f2e2 }), gaugeR:new T.MeshBasicMaterial({ color:0xe23b2b }),
    win:pho(0x35506e, { roughness:.1, metalness:.4, emissive:0x000000 }), cloud:new T.MeshBasicMaterial({ color:0xffffff, fog:false, transparent:true, opacity:.93 }),
    flagW:lam(0xffffff, { emissive:0x555555 }), flagR:lam(0xdc143c),
    ballast:lam(0xffffff, { map:ballastTex, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 }),
    sleeper:lam(0x5b4330), rail:pho(0xa3abb1, { metalness:.85, roughness:.28 }),
    concrete:lam(0xb9b4aa), pad:lam(0x8f8a80, { polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1 }), brick:lam(0xa5513c), stone:lam(0x8d8a84),
    plate:lam(0xffffff, { map:tex(192, 64, (g, w, h) => { g.fillStyle = '#b3241b'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8c15a'; g.lineWidth = 5; g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = '#f2d277'; g.font = 'bold 36px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Ol49-7', w/2, h/2 + 2); }) }),
  };
  Object.assign(M, {
    tire:pho(0x1f1d1c, { roughness:.93, metalness:0, envMapIntensity:.25 }), cRed:pho(0xd8301f), cYel:pho(0xf5c41f), uRed:pho(0xdc452a), uGray:pho(0x5f6367), uCream:pho(0xeee2c4), uRedD:pho(0xb0351f), uGrayD:pho(0x3d4144),
    gaugeG:new T.MeshBasicMaterial({ color:0x49c24f }), amber:new T.MeshBasicMaterial({ color:0xff9a1a }), seatB:lam(0x2f5f9a),
    uPlate:lam(0xffffff, { map:tex(192, 64, (g, w, h) => { g.fillStyle = '#f7f7f2'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d3f9c'; g.fillRect(0, 0, 22, h); g.strokeStyle = '#111'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
      g.fillStyle = '#111'; g.font = 'bold 40px Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText('CIU 330C', 30, h/2 + 2); }) }),
    badge:lam(0xffffff, { map:tex(160, 48, (g, w, h) => { g.fillStyle = '#eee2c4'; g.fillRect(0, 0, w, h); g.fillStyle = '#b0351f'; g.fillRect(4, 4, w - 8, h - 8);
      g.fillStyle = '#eee2c4'; g.font = 'bold 32px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('C-330', w/2, h/2 + 2); }) }),
  });
  M.grass = lam(0xffffff, { map:grassTex, vertexColors:true }); return M;
}
function townScenery() {
  { // łąka z plamami koloru
    const g = new T.PlaneGeometry(1900, 1900, 90, 90); g.rotateX(-Math.PI/2);
    const p = g.attributes.position, col = [];
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), n = vnoise(x/38 + 9, z/38 + 4)*.6 + vnoise(x/11, z/11)*.4, k = .8 + n*.36;
      col.push(k*(.96 + n*.1), k, k*(.86 + n*.1)); }
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    const ground = new T.Mesh(g, M.grass); ground.receiveShadow = true; scene.add(ground);
  }

  const clouds = [];
  { const cm = M.cloud;
    for (let i = 0; i < 10; i++) { const g = new T.Group();
      for (let k = 0; k < 6; k++) { const m = mesh(new T.SphereGeometry(rr(7, 13), 9, 7), cm, k*8 - 20 + rr(-3, 3), rr(-2, 3), rr(-5, 5), g); m.scale.y = .5; }
      const b = bake(g); b.children.forEach(m => { m.castShadow = false; m.receiveShadow = false; });
      b.position.set(rr(-380, 380), rr(95, 150), rr(-380, 80)); scene.add(b); clouds.push(b); } }
  const birds = [];
  { const bm = new T.MeshBasicMaterial({ color:0x2a2a2e, side:T.DoubleSide }), wg = new T.PlaneGeometry(1.1, .4); wg.translate(.55, 0, 0); wg.rotateX(-Math.PI/2);
    for (let i = 0; i < 6; i++) { const g = new T.Group(), L = new T.Mesh(wg, bm), R = new T.Mesh(wg, bm); R.scale.x = -1;
      g.add(L); g.add(R); box(.14, .1, .6, bm, 0, 0, 0, g); scene.add(g);
      birds.push({ g, L, R, r:rr(28, 70), y:rr(16, 34), sp:rr(.12, .22)*(i%2 ? 1 : -1), ph:rnd()*6.28, cx:rr(-25, 25), cz:rr(-20, 20) }); } }

  const turbines = [];
  { const wm = lam(0xf2f2ee);
    [[-260, -270, 1.3], [-150, -310, 1.5], [290, -260, 1.2], [360, -210, 1.4]].forEach(t => { const g = new T.Group(), s = t[2];
      mesh(new T.CylinderGeometry(.8, 1.5, 44, 10), wm, 0, 22, 0, g); box(2, 2, 5, wm, 0, 44.5, .5, g);
      const rot = new T.Group(); rot.position.set(0, 44.5, 3.2); mesh(new T.SphereGeometry(1.1, 10, 8), wm, 0, 0, 0, rot);
      for (let i = 0; i < 3; i++) { const b = new T.Group(); b.rotation.z = i*2.094; const bl = box(1.5, 19, .3, wm, 0, 10, 0, b); bl.rotation.y = .25; rot.add(b); }
      g.add(rot); g.position.set(t[0], 0, t[1]); g.scale.setScalar(s); g.rotation.y = .5; scene.add(g); turbines.push(rot); }); }
  return { clouds, birds, turbines };
}
function townInit(opt = {}) {
  const RW = 7, BL = 46, PITCH = BL + 2*RW, NX = 8, NZ = 7, RAILJ = 3, FLOOR = 3.1, BAY = 3.2;     // ulica ma 14 m: cztery pasy
  const X0 = -NX*PITCH/2, Z0 = -NZ*PITCH/2, stX = i => X0 + i*PITCH, stZ = j => Z0 + j*PITCH, ZR = stZ(RAILJ), XMAX = -X0, ZMAX = -Z0;
  const HE = [], VE = [];                            // odcinki ulic: poziome HE[j][i], pionowe VE[j][i]
  for (let j = 0; j <= NZ; j++) HE.push(new Array(NX).fill(j !== RAILJ));
  for (let j = 0; j < NZ; j++) VE.push(new Array(NX + 1).fill(true));
  const nbrs = (i, j) => { const o = []; if (i < NX && HE[j][i]) o.push([i + 1, j]); if (i > 0 && HE[j][i - 1]) o.push([i - 1, j]); if (j < NZ && VE[j][i]) o.push([i, j + 1]); if (j > 0 && VE[j - 1][i]) o.push([i, j - 1]); return o; };
  function connected() {
    const seen = new Set(['0,0']), q = [[0, 0]];
    while (q.length) { const n = q.pop(); nbrs(n[0], n[1]).forEach(m => { const k = m[0] + ',' + m[1]; if (!seen.has(k)) { seen.add(k); q.push(m); } }); }
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) if (!seen.has(i + ',' + j)) return false; return true;
  }
  const removed = [];                                // kilka ulic znika: powstają większe kwartały i skrzyżowania w T
  { const cand = [];
    for (let j = 1; j < NZ; j++) if (j !== RAILJ) for (let i = 0; i < NX; i++) cand.push(['H', i, j]);
    for (let j = 0; j < NZ; j++) if (j !== RAILJ - 1 && j !== RAILJ) for (let i = 1; i < NX; i++) cand.push(['V', i, j]);
    for (let k = cand.length - 1; k > 0; k--) { const m = (rnd()*(k + 1)) | 0, t = cand[k]; cand[k] = cand[m]; cand[m] = t; }
    for (let k = 0; k < cand.length && removed.length < 9; k++) { const c = cand[k], A = c[0] === 'H' ? HE : VE; A[c[2]][c[1]] = false;
      const e2 = c[0] === 'H' ? [c[1] + 1, c[2]] : [c[1], c[2] + 1];
      if (nbrs(c[1], c[2]).length < 2 || nbrs(e2[0], e2[1]).length < 2 || !connected()) A[c[2]][c[1]] = true; else removed.push(c); } }

  const polyRoads = [];                              // drogi poza siatką: próbki osi co 2,5 m
  function onRoad(x, z) {
    const W = RW + .6;
    if (x > X0 - W && x < XMAX + W && z > Z0 - W && z < ZMAX + W) {
      const i = Math.round((x - X0)/PITCH), j = Math.round((z - Z0)/PITCH), dx = Math.abs(x - stX(i)), dz = Math.abs(z - stZ(j));
      if (dx < W && dz < W) return true;
      if (dx < W) { const jj = Math.floor((z - Z0)/PITCH); if (jj >= 0 && jj < NZ && VE[jj][i]) return true; }
      if (dz < W) { const ii = Math.floor((x - X0)/PITCH); if (ii >= 0 && ii < NX && HE[j][ii]) return true; }
    }
    for (let n = 0; n < polyRoads.length; n++) { const p = polyRoads[n]; for (let k = 0; k < p.length; k++) { const q = p[k], ax = x - q.x, az = z - q.z; if (ax*ax + az*az < W*W) return true; } }
    return false;
  }

  /* ---------- płaskie siatki: asfalt, linie, chodniki ---------- */
  const PO = n => ({ polygonOffset:true, polygonOffsetFactor:-n, polygonOffsetUnits:-n });
  const roadMat = lam(0xffffff, Object.assign({ map:tex(128, 128, (g, w, h) => { g.fillStyle = '#4d5055'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) { g.fillStyle = ['#585b60', '#44474b', '#52555a', '#3e4145'][i & 3]; g.fillRect(rnd()*w, rnd()*h, rr(1, 2.5), rr(1, 2.5)); } }) }, PO(1)));
  const lineMat = lam(0xf2efe2, PO(3));
  const walkMat = lam(0xffffff, Object.assign({ map:tex(64, 64, (g, w, h) => { g.fillStyle = '#cdc7b8'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(90,80,60,.35)'; g.lineWidth = 1;
    for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(k*16, 0); g.lineTo(k*16, h); g.moveTo(0, k*16); g.lineTo(w, k*16); g.stroke(); } }) }, PO(1)));
  const INNER = { pave:lam(0xb4aea2, PO(2)), dirt:lam(0xb89c6c, PO(2)), wheat:lam(0xe0b23a, PO(2)), grass:lam(0x74b257, PO(2)), water:pho(0x4f8fb5, Object.assign({ metalness:.55, roughness:.06, envMapIntensity:1.5 }, PO(2))), sand:lam(0xe2cf98, PO(1)), top:lam(0xe8d49a, PO(3)) };
  const innerP = { pave:[], dirt:[], wheat:[], grass:[], water:[], sand:[], top:[] };
  function quad(P, x0, z0, x1, z1) { P.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x0, 0, z0, x1, 0, z1, x1, 0, z0); }
  function triUp(P, a, b, c) { if ((b.z - a.z)*(c.x - a.x) - (b.x - a.x)*(c.z - a.z) < 0) { const t = b; b = c; c = t; } P.push(a.x, 0, a.z, b.x, 0, b.z, c.x, 0, c.z); }
  function flatMesh(P, mat, y) {
    if (!P.length) return null; const g = new T.BufferGeometry(), n = P.length/3, N = new Float32Array(n*3), U = new Float32Array(n*2);
    for (let i = 0; i < n; i++) { N[i*3 + 1] = 1; U[i*2] = P[i*3]/6; U[i*2 + 1] = P[i*3 + 2]/6; }
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2));
    const m = new T.Mesh(g, mat); m.position.y = y; m.receiveShadow = true; scene.add(m); return m;
  }
  const roadP = [], lineP = [], walkP = [], curbP = [], manP = [];
  const arrowXZ = (x, z, fx, fz) => { const px = -fz, pz = fx, P = (a, b) => ({ x:x + fx*a + px*b, z:z + fz*a + pz*b }); triUp(lineP, P(0, -.16), P(0, .16), P(2.2, .16)); triUp(lineP, P(0, -.16), P(2.2, .16), P(2.2, -.16)); triUp(lineP, P(2.2, -.6), P(2.2, .6), P(3.7, 0)); };
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) if (nbrs(i, j).length) quad(roadP, stX(i) - RW, stZ(j) - RW, stX(i) + RW, stZ(j) + RW);
  for (let j = 0; j <= NZ; j++) for (let i = 0; i < NX; i++) if (HE[j][i]) { const x0 = stX(i) + RW, x1 = stX(i + 1) - RW, z = stZ(j);
    quad(roadP, x0, z - RW, x1, z + RW); quad(lineP, x0 + 4.2, z - .26, x1 - 4.2, z - .1); quad(lineP, x0 + 4.2, z + .1, x1 - 4.2, z + .26);
    for (let x = x0 + 5; x < x1 - 7; x += 7) [-3.5, 3.5].forEach(o => quad(lineP, x, z + o - .08, x + 3, z + o + .08));
    for (let o = -RW + .7; o < RW - .5; o += 1.3) { quad(lineP, x0 + .7, z + o, x0 + 3.3, z + o + .65); quad(lineP, x1 - 3.3, z + o, x1 - .7, z + o + .65); }
    [1.75, 5.25].forEach(o => { arrowXZ(x1 - 12, z + o, 1, 0); arrowXZ(x0 + 12, z - o, -1, 0); }); const mx = rr(x0 + 8, x1 - 8), mz = z + rr(-5, 5); quad(manP, mx - .45, mz - .45, mx + .45, mz + .45); }
  for (let j = 0; j < NZ; j++) for (let i = 0; i <= NX; i++) if (VE[j][i]) { const z0 = stZ(j) + RW, z1 = stZ(j + 1) - RW, x = stX(i), a = j === RAILJ, b = j + 1 === RAILJ;
    quad(roadP, x - RW, z0, x + RW, z1); quad(lineP, x - .26, z0 + 4.2, x - .1, z1 - 4.2); quad(lineP, x + .1, z0 + 4.2, x + .26, z1 - 4.2);
    for (let z = z0 + 5; z < z1 - 7; z += 7) [-3.5, 3.5].forEach(o => quad(lineP, x + o - .08, z, x + o + .08, z + 3));
    for (let o = -RW + .7; o < RW - .5; o += 1.3) { if (!a) quad(lineP, x + o, z0 + .7, x + o + .65, z0 + 3.3); if (!b) quad(lineP, x + o, z1 - 3.3, x + o + .65, z1 - .7); }
    if (a) quad(lineP, x + .5, z0 + 1.2, x + RW - .4, z0 + 1.8); if (b) quad(lineP, x - RW + .4, z1 - 1.8, x - .5, z1 - 1.2);
    [1.75, 5.25].forEach(o => { if (!b) arrowXZ(x - o, z1 - 12, 0, 1); if (!a) arrowXZ(x + o, z0 + 12, 0, -1); }); const mx = x + rr(-5, 5), mz = rr(z0 + 8, z1 - 8); quad(manP, mx - .45, mz - .45, mx + .45, mz + .45); }     // linia zatrzymania przed torami
  function polyRoad(pts) {                           // kręta droga z punktów [x, z]
    const curve = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], 0, p[1]))), sp = curve.getSpacedPoints(Math.ceil(curve.getLength()/2.5)), S2 = sp.map(p => ({ x:p.x, z:p.z }));
    S2.forEach((p, k) => { const a = S2[Math.max(0, k - 1)], b = S2[Math.min(S2.length - 1, k + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; p.tx = (b.x - a.x)/l; p.tz = (b.z - a.z)/l; });
    const off = (p, o) => ({ x:p.x - p.tz*o, z:p.z + p.tx*o }), strip = (P, a, b, o0, o1) => { const A = off(a, o0), B = off(a, o1), C = off(b, o1), D = off(b, o0); triUp(P, A, B, C); triUp(P, A, C, D); };
    for (let k = 0; k < S2.length - 1; k++) { const a = S2[k], b = S2[k + 1]; strip(roadP, a, b, -RW, RW); strip(lineP, a, b, -RW + .35, -RW + .5); strip(lineP, a, b, RW - .5, RW - .35);
      if (k % 4 < 2) strip(lineP, a, b, -.1, .1); }
    polyRoads.push(S2); return S2;
  }
  const COUNTRY = polyRoad([[XMAX + RW - 1, stZ(1)], [XMAX + 48, stZ(1) - 4], [XMAX + 108 + rr(-10, 10), stZ(1) - 42], [XMAX + 132, Z0 - 28 + rr(-10, 10)], [XMAX + 96 + rr(-8, 8), Z0 - 96],
    [XMAX - 22, Z0 - 122 + rr(-8, 8)], [XMAX - 112, Z0 - 102], [stX(3) + 32, Z0 - 60 + rr(-6, 6)], [stX(3) + 3, Z0 - 28], [stX(3), Z0 - RW + 1]]);
  const SPUR = polyRoad([[stX(3), ZMAX + RW - 1], [stX(3), ZMAX + 28], [stX(3), ZMAX + 54]]);
  const LAKE = { x:XMAX, z:Z0 - 70, rx:34, rz:24 };
  const BND = { x0:X0 - 150, x1:XMAX + 165, z0:Z0 - 150, z1:ZMAX + 95 };      // granica świata: za nią szpaler drzew, dalej nie da się jechać

  /* ---------- tory: pętla przez środek miasta i dookoła od południa ---------- */
  const RAIL = (() => { const XR = XMAX + 52, ZS = ZMAX + 62, R = 30, P = [];
    const line = (x0, z0, x1, z1) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0)); for (let k = 0; k < n; k++) P.push({ x:x0 + (x1 - x0)*k/n, z:z0 + (z1 - z0)*k/n }); };
    const arc = (cx, cz, a0, a1) => { const n = Math.round(Math.abs(a1 - a0)*R); for (let k = 0; k < n; k++) { const a = a0 + (a1 - a0)*k/n; P.push({ x:cx + Math.cos(a)*R, z:cz + Math.sin(a)*R }); } };
    line(-XR + R, ZR, XR - R, ZR); arc(XR - R, ZR + R, -Math.PI/2, 0); line(XR, ZR + R, XR, ZS - R); arc(XR - R, ZS - R, 0, Math.PI/2);
    line(XR - R, ZS, -XR + R, ZS); arc(-XR + R, ZS - R, Math.PI/2, Math.PI); line(-XR, ZS - R, -XR, ZR + R); arc(-XR + R, ZR + R, Math.PI, Math.PI*1.5);
    let acc = 0; P.forEach((p, k) => { const q = P[(k + 1) % P.length]; p.d = acc; p.l = Math.hypot(q.x - p.x, q.z - p.z); acc += p.l; });
    return { P, L:acc, XR, ZS }; })();
  function railAt(d, o) {
    const P = RAIL.P, n = P.length; d = ((d % RAIL.L) + RAIL.L) % RAIL.L; let k = Math.min(n - 1, (d/RAIL.L*n) | 0);
    while (k > 0 && P[k].d > d) k--; while (k < n - 1 && P[k].d + P[k].l < d) k++;
    const p = P[k], q = P[(k + 1) % n], t = (d - p.d)/p.l; o.x = p.x + (q.x - p.x)*t; o.z = p.z + (q.z - p.z)*t; o.tx = (q.x - p.x)/p.l; o.tz = (q.z - p.z)/p.l; return o;
  }
  const railD = (x, z) => { let b = 0, bd = 1e9; RAIL.P.forEach(p => { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; b = p.d; } }); return b; };
  const nearRail = (x, z, m) => { for (let k = 0; k < RAIL.P.length; k += 3) { const p = RAIL.P[k]; if (Math.abs(p.x - x) < m && Math.abs(p.z - z) < m) return true; } return false; };
  { // podsypka, szyny, podkłady
    const P = RAIL.P, n = P.length, bal = [], rl = [], T3 = (arr, a, b, c) => arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    const at = (k, o, y) => { const p = P[k % n], q = P[(k + 1) % n], tx = (q.x - p.x)/p.l, tz = (q.z - p.z)/p.l; return [p.x - tz*o, y, p.z + tx*o]; };
    const Q = (arr, k, o0, y0, o1, y1) => { const A = at(k, o0, y0), B = at(k, o1, y1), C = at(k + 1, o1, y1), D = at(k + 1, o0, y0); T3(arr, A, B, C); T3(arr, A, C, D); T3(arr, A, C, B); T3(arr, A, D, C); };
    for (let k = 0; k < n; k++) { Q(bal, k, -1.65, .07, 1.65, .07); [-1, 1].forEach(s => { const c = s*GAUGE/2; Q(rl, k, c - .065, RAIL_TOP, c + .065, RAIL_TOP); Q(rl, k, c - .065, .2, c - .065, RAIL_TOP); Q(rl, k, c + .065, .2, c + .065, RAIL_TOP); }); }
    const mk = (arr, mat, uv) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); g.computeVertexNormals();
      if (uv) { const U = new Float32Array(arr.length/3*2); for (let i = 0; i < arr.length/3; i++) { U[i*2] = arr[i*3]/3.5; U[i*2 + 1] = arr[i*3 + 2]/3.5; } g.setAttribute('uv', new T.BufferAttribute(U, 2)); }
      const m = new T.Mesh(g, mat); m.receiveShadow = true; scene.add(m); };
    mk(bal, lam(0xffffff, Object.assign({ map:M.ballast.map, side:T.DoubleSide }, PO(2))), true); mk(rl, pho(0xa3abb1, { metalness:.85, roughness:.28, side:T.DoubleSide }));
    const ns = Math.floor(RAIL.L/.8), sl = new T.InstancedMesh(new T.BoxGeometry(2.5, .14, .3), M.sleeper, ns), d = new T.Object3D(), o = {};
    for (let k = 0; k < ns; k++) { railAt(k*.8, o); d.position.set(o.x, .13, o.z); d.rotation.y = Math.atan2(o.tx, o.tz); d.updateMatrix(); sl.setMatrixAt(k, d.matrix); }
    sl.frustumCulled = false; sl.receiveShadow = true; scene.add(sl);
  }

  /* ---------- fasady, szyldy, markizy ---------- */
  const FACS = [['#eadfc6', '#8fb3cc'], ['#e7b9a6', '#9cc0d6'], ['#b9c6cf', '#7fa6c0'], ['#f0d27a', '#86aecb'], ['#b5654a', '#a9cbe0'], ['#cfd2d0', '#8db1c9', 'p'], ['#d9cdb8', '#8db1c9', 'p']];      // elewacje: [ściana, szyba, p = panele]
  const FAC = FACS.map((s, n) => {
    const map = tex(256, 256, (g, w, h) => { g.fillStyle = s[0]; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 1100; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.05)'; g.fillRect(rnd()*w, rnd()*h, rr(2, 10), rr(1, 3)); }
      if (n === 4) { g.strokeStyle = 'rgba(60,20,10,.4)'; g.lineWidth = 1; for (let y = 4; y < h; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = (y/8 % 2)*8; x < w; x += 16) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 8); g.stroke(); } } }
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const x = a*128, y = b*128, v = (a + b*2 + n) % 4;
        if (s[2]) { g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 3; g.strokeRect(x + 1.5, y + 1.5, 125, 125); }
        else { g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(x + 30, y + 12, 68, 7); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x + 30, y + 10, 68, 2); }
        g.fillStyle = '#f7f3e8'; g.fillRect(x + 34, y + 20, 60, 70); const gr = g.createLinearGradient(x, y + 25, x, y + 85); gr.addColorStop(0, s[1]); gr.addColorStop(1, '#5d7f99'); g.fillStyle = gr; g.fillRect(x + 39, y + 25, 50, 60);
        g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.moveTo(x + 39, y + 25); g.lineTo(x + 66, y + 25); g.lineTo(x + 39, y + 58); g.fill();
        if (v % 2) { g.fillStyle = ['rgba(255,255,255,.75)', 'rgba(255,214,170,.8)'][v >> 1]; g.fillRect(x + 39, y + 25, 13, 60); g.fillRect(x + 76, y + 25, 13, 60); }
        g.fillStyle = '#f7f3e8'; g.fillRect(x + 62, y + 25, 4, 60); g.fillRect(x + 39, y + 46, 50, 3);
        g.fillStyle = '#fbf8ef'; g.fillRect(x + 30, y + 90, 68, 6); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 30, y + 96, 68, 3);
        if (!s[2] && v === 2) { g.fillStyle = '#7a4a2a'; g.fillRect(x + 36, y + 84, 56, 8); ['#e5332a', '#f5c41f', '#e86aa8', '#e5332a', '#fff'].forEach((c, k) => { g.fillStyle = c; g.beginPath(); g.arc(x + 42 + k*11, y + 82, 4.5, 0, 7); g.fill(); }); }
        if (s[2]) { g.fillStyle = ['#e0703a', '#3f8fd0', '#e8c23a', '#5fae5a'][v]; g.fillRect(x + 20, y + 82, 88, 32); g.fillStyle = 'rgba(0,0,0,.28)'; for (let k = 0; k < 12; k++) g.fillRect(x + 22 + k*7.6, y + 84, 1.5, 28); g.fillRect(x + 20, y + 80, 88, 3); g.fillRect(x + 20, y + 113, 88, 4); }
        g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(x, y + 124, 128, 4); } });
    const em = tex(128, 128, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); [[0, 0], [1, 1], [1, 0], [0, 1]].forEach((q, k) => { if ((k + n) % 3) { g.fillStyle = k % 2 ? '#ffd98a' : '#ffe9b8'; g.fillRect(q[0]*64 + 19.5, q[1]*64 + 12.5, 25, 30); } }); });
    return lam(0xffffff, { map, emissiveMap:em, emissive:0x000000 }); });
  const EMO = {}, emo = i => EMO[i] || (EMO[i] = lam(0xffffff, { map:tex(64, 64, (g, w, h) => { g.fillStyle = '#fff7e0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3b2a17'; g.lineWidth = 5; g.strokeRect(3, 3, w - 6, h - 6); g.font = '38px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i, w/2, h/2 + 3); }) }));
  const ROOF2 = lam(0x5a626b), DISP = [0xe5332a, 0xf5c41f, 0x3d63d8, 0x3f9a4a, 0xf08a2a].map(c => lam(c)), BILL = ['CIUCHCIOWO WITA!', 'LODY U ZDZICHA', 'KOLEJ NA KOLEJ', 'MLEKO PROSTO OD KROWY', 'TAXI 9-1-9', 'BIZON: KOSI WSZYSTKO'];

  const SG = {}, sgn = (t, bg, fg) => SG[t + bg] || (SG[t + bg] = signMat(t, bg, fg));
  const AWN = [['#d8452f', '#fff7e6'], ['#2f7fd8', '#fff7e6'], ['#3f9a4a', '#fff7e6'], ['#f2a81f', '#fff7e6']].map(c => lam(0xffffff, { map:tex(64, 16, (g, w, h) => { for (let k = 0; k < 8; k++) { g.fillStyle = c[k % 2]; g.fillRect(k*8, 0, 8, h); } }) }));
  const ROTK = [Math.PI, Math.PI/2, 0, -Math.PI/2], SNX = [0, 1, 0, -1], SNZ = [-1, 0, 1, 0];       // strony kwartału: 0 północ, 1 wschód, 2 południe, 3 zachód
  const sidePt = (B, k, u, v) => ({ x:B.cx + SNX[k]*(BL/2 - v) - SNZ[k]*u, z:B.cz + SNZ[k]*(BL/2 - v) + SNX[k]*u });

  const solids = [], circles = [], treesAt = [], propsAt = [], POIS = [], pedPaths = [], chickHomes = [], cowHomes = [], ramps = [], slowZones = [], mapIcons = [], blocks = [], PLOTS = {};
  const cityG = []; for (let k = 0; k < 6; k++) cityG.push(new T.Group());
  const outG = new T.Group();
  const addProp = (type, x, z, ry) => propsAt.push({ type, x, z, ry:ry === undefined ? rnd()*6.28 : ry });
  const addTree = (x, z, s, fir) => { treesAt.push({ x, z, s:s || rr(.8, 1.4), fir:!!fir }); circles.push({ x, z, r:.6, tree:1 }); };
  const lots = [];                                   // opt.split: budynki osobno { g, kind:'bldg'|'house'|'barn', x, z, w, d, h, fl, solid }
  const lot = (g, kind, x, z, w, d, h, fl) => { if (!opt.split) return g; const n = new T.Group(); lots.push({ g:n, kind, x, z, w, d, h, fl:fl || 1, si:solids.length }); return n; };
  const lotG = g => opt.split ? lots[lots.length - 1].g : g;       // grupa ostatniego budynku (szyld, balkony)
  const addSolid = (x0, z0, x1, z1, h) => solids.push({ x0:Math.min(x0, x1), x1:Math.max(x0, x1), z0:Math.min(z0, z1), z1:Math.max(z0, z1), h:h || 9 });

  function addPOI(B, k, u, name, ico) {
    if (!B.st[k]) { k = [0, 1, 2, 3].find(q => B.st[q]); if (k === undefined) return null; u = 0; }
    const a = sidePt(B, k, u, -3.6), b = sidePt(B, k, u, 1.3), p = { name, ico, x:a.x, z:a.z, px:b.x, pz:b.z, h:Math.atan2(-SNZ[k], SNX[k]) }; POIS.push(p); mapIcons.push({ x:b.x + SNX[k]*-6, z:b.z + SNZ[k]*-6, ico }); return p;
  }
  function freePOI(x, z, px, pz, h, name, ico) { POIS.push({ name, ico, x, z, px, pz, h }); mapIcons.push({ x:px, z:pz, ico }); }
  function lotAt(key, x, z, s, bx) {                 // działka budynku z Ciuchci; bx: [x0, x1, z0, z1] bryły w układzie działki
    PLOTS[key] = [x, z, s]; if (!bx) return; const a = ROTK[s], c = Math.cos(a), n = Math.sin(a), W = (lx, lz) => [x + lx*c + lz*n, z - lx*n + lz*c], p = W(bx[0], bx[2]), q = W(bx[1], bx[3]); addSolid(p[0], p[1], q[0], q[1], 11); solids[solids.length - 1].key = key;
  }
  const lotW = (key, lx, lz) => { const p = PLOTS[key], a = ROTK[p[2]], c = Math.cos(a), n = Math.sin(a); return { x:p[0] + lx*c + lz*n, z:p[1] - lx*n + lz*c }; };
  function addRamp(x, z, h) { if (opt.ramps === false) return; ramps.push({ x, z, h, fx:Math.sin(h), fz:Math.cos(h), L:7, H:2.3, w:4.6 }); }

  const HMAT = [[0xf6d9a8, 0x9a4a36], [0xd9e8c8, 0x5a6f7a], [0xf2c9c0, 0x7a4a36], [0xe6e0f2, 0xa6432f], [0xfff1c9, 0x3f6f9a]].map(c => [lam(c[0]), lam(c[1]), lam(c[0], { side:T.DoubleSide })]);

  const SHOPS = [['PIEKARNIA', '🥐'], ['LODY', '🍦'], ['WARZYWA', '🥕'], ['KWIATY', '🌷'], ['ZABAWKI', '🧸'], ['PIZZA', '🍕'], ['APTEKA', '💊'], ['FRYZJER', '💈'], ['KSIĘGARNIA', '📚'], ['CUKIERNIA', '🍰'], ['ROWERY', '🚲'], ['PĄCZKI', '🍩'],
    ['BAR MLECZNY', '🥛'], ['KINO', '🎬'], ['POCZTA', '📮'], ['SZKOŁA', '🏫'], ['STRAŻ', '🚒'], ['BASEN', '🏊'], ['PRZEDSZKOLE', '🎈'], ['MUZEUM', '🦕']];
  for (let k = SHOPS.length - 1; k > 0; k--) { const m = (rnd()*(k + 1)) | 0, t = SHOPS[k]; SHOPS[k] = SHOPS[m]; SHOPS[m] = t; }
  const nice = s => s.charAt(0) + s.slice(1).toLowerCase();
  function rowAlong(B, g, k, from, to, depth, maxFl) {
    let u = from; while (u < to - 6) { let w = rr(9, 15); if (to - (u + w) < 7) w = to - u; const st = (rnd()*5) | 0, fl = 2 + ((rnd()*rnd()*(maxFl || 6)) | 0), p = sidePt(B, k, u + w/2, 2.6 + depth/2), hz = k % 2 === 0;
      bldg(g, p.x, p.z, hz ? w : depth, hz ? depth : w, fl, st);
      if (B.st[k] && rnd() < .8) { const f = sidePt(B, k, u + w/2, 2.6), sh = SHOPS.length && rnd() < .6 ? SHOPS.pop() : null; shop(g, f.x, f.z, w - 1.6, k, sh && sh[0], sh && sh[1]);
        if (sh) { addPOI(B, k, u + w/2, nice(sh[0]), sh[1]); if (sh[0] === 'WARZYWA') [-1.5, 0, 1.5].forEach(o => { const q = sidePt(B, k, u + w/2 + o, 1.7); addProp('crate', q.x, q.z); }); } }
      u += w + (rnd() < .3 ? rr(1.5, 3.5) : 0); }
  }
  function furniture(B) {                            // latarnie, kosze, znaki, hydranty na chodniku; trasy przechodniów
    for (let k = 0; k < 4; k++) { if (!B.st[k]) continue;
      [-17, 17].forEach(u => { const p = sidePt(B, k, u, .8); addProp('lamp', p.x, p.z, ROTK[k]); });
      if (rnd() < .5) { const p = sidePt(B, k, rr(-12, 12), .9); addProp('bin', p.x, p.z); }
      if (rnd() < .35) { const p = sidePt(B, k, rr(-12, 12), .9); addProp('hydrant', p.x, p.z); }
      if (rnd() < .55) { const p = sidePt(B, k, rr(-14, 14), .7); addProp(rnd() < .5 ? 'sign' : 'signT', p.x, p.z, ROTK[k] + Math.PI/2); }
      if (rnd() < .3) { const p = sidePt(B, k, rr(-10, 10), 1.6); addProp('bench', p.x, p.z, ROTK[k]); }
      if (rnd() < .45) { const p = sidePt(B, k, rr(-15, 15), 1.9); addProp('planter', p.x, p.z, ROTK[k]); }
      if (rnd() < .2) { const p = sidePt(B, k, rr(-15, 15), 1.0); addProp('mailbox', p.x, p.z, ROTK[k]); }
      if (rnd() < .22) { const u = rr(-12, 12); for (let n = 0; n < 4; n++) { const p = sidePt(B, k, u + n*1.6, -1.6 - (n % 2)*.5); addProp('cone', p.x, p.z); } }       // roboty drogowe
      const a = sidePt(B, k, -21, 1.5), b = sidePt(B, k, 21, 1.5); pedPaths.push({ ax:a.x, az:a.z, bx:b.x, bz:b.z, nx:-SNX[k], nz:-SNZ[k] }); }
  }
  const inner = (B, kind, m) => quad(innerP[kind], B.x0 + (m || 2.4), B.z0 + (m || 2.4), B.x1 - (m || 2.4), B.z1 - (m || 2.4));
  const TENT = k => rr(-1, 1) > 0 ? ROTK[k] : ROTK[k] + Math.PI;
  const BUILD = {
    downtown(B, g) { inner(B, 'pave'); rowAlong(B, g, 0, -20.4, 20.4, 11); rowAlong(B, g, 2, -20.4, 20.4, 11); rowAlong(B, g, 1, -8, 8, 11); rowAlong(B, g, 3, -8, 8, 11);
      addTree(B.cx + rr(-4, 4), B.cz + rr(-4, 4)); addProp('trzepak', B.cx + rr(-5, 5), B.cz + 5); if (rnd() < .7) addProp('pcar' + ((rnd()*3) | 0), B.cx + rr(-5, 5), B.cz - 4, rr(0, 6)); },
    bloki(B, g) { inner(B, 'grass'); const hz = rnd() < .5, st = 5 + ((rnd()*2) | 0);
      [-12.5, 12.5].forEach(o => { const fl = 7 + ((rnd()*5) | 0), bx = hz ? B.cx : B.cx + o, bz = hz ? B.cz + o : B.cz; bldg(g, bx, bz, hz ? 34 : 10.5, hz ? 10.5 : 34, fl, st, M.concrete);
        for (let f = 1; f < fl; f++) [-1, 1].forEach(sd => { box(hz ? 31 : 1.2, .14, hz ? 1.2 : 31, M.concrete, bx + (hz ? 0 : sd*5.8), f*FLOOR + .25, bz + (hz ? sd*5.8 : 0), lotG(g)); box(hz ? 31 : .07, .9, hz ? .07 : 31, DISP[(f + (sd > 0 ? 2 : 0)) % 5], bx + (hz ? 0 : sd*6.35), f*FLOOR + .75, bz + (hz ? sd*6.35 : 0), lotG(g)); });
        [-9, 9].forEach(e => box(hz ? 3 : 2, .2, hz ? 2 : 3, M.dark, bx + (hz ? e : -Math.sign(o)*6.2), 2.7, bz + (hz ? -Math.sign(o)*6.2 : e), lotG(g))); });
      addProp('pcar' + ((rnd()*3) | 0), B.cx + (hz ? 9 : -2), B.cz + (hz ? -2 : 9), hz ? Math.PI/2 : 0); addProp('pcar' + ((rnd()*3) | 0), B.cx + (hz ? 14 : 2), B.cz + (hz ? 2 : 14), hz ? Math.PI/2 : 0);
      addProp('trzepak', B.cx - 4, B.cz); addProp('bench', B.cx + 4, B.cz + 1); addProp('bin', B.cx + 6, B.cz - 1); quad(innerP.top, B.cx - 1.5, B.cz - 2, B.cx + 2, B.cz + 2);
      [[-17, 0], [17, 0], [0, 0]].forEach(q => addTree(B.cx + (hz ? q[0] : q[1]) + rr(-1, 1), B.cz + (hz ? q[1] : q[0]) + rr(-1, 1)));
      addPOI(B, hz ? 0 : 3, 0, 'Bloki', '🏢'); },
    houses(B, g) { inner(B, 'grass'); [-14, 0, 14].forEach(x => { house(g, B.cx + x, B.cz - 12.5, 0); house(g, B.cx + x, B.cz + 12.5, 2); addTree(B.cx + x + 7, B.cz + rr(-3, 3)); });
      for (let u = -19; u <= 19; u += 2) if (Math.abs(u % 14) > 2.5) { addProp('fence', B.cx + u, B.z0 + 3.2, 0); addProp('fence', B.cx + u, B.z1 - 3.2, 0); }
      for (let n = 0; n < 3; n++) chickHomes.push({ x:B.cx + rr(-15, 15), z:B.cz + rr(-3, 3) });
      addProp('pcar' + ((rnd()*3) | 0), B.cx + 7, B.cz + rr(-2, 2), Math.PI/2); addPOI(B, 0, 7, 'Osiedle', '🏡'); },
    villas(B, g) { inner(B, 'grass'); lotAt('housesA', B.cx - 9.5, B.cz, 2); lotAt('housesB', B.cx + 9.5, B.cz, 2);
      ['housesA', 'housesB'].forEach((key, n) => [[-3.2, -2.5], [3, -3], [n ? -2.6 : 2.6, 3.2]].forEach(q => { const p = lotW(key, q[0], q[1]); circles.push({ x:p.x, z:p.z, r:3.3 }); }));
      [[-17, -17], [17, -17], [-17, 17], [17, 17], [0, 17], [0, -17]].forEach(q => addTree(B.cx + q[0] + rr(-2, 2), B.cz + q[1] + rr(-2, 2)));
      addPOI(B, 2, 0, 'Bocianie Gniazdo', '🪺'); },
    pond(B, g) { inner(B, 'grass'); const k = [0, 1, 2, 3].find(q => B.st[q]) || 0, c = sidePt(B, k, 0, 13); lotAt('pond', c.x, c.z, k); slowZones.push({ x:c.x, z:c.z, r:5.4 });
      for (let n = 0; n < 9; n++) { const x = B.cx + rr(-19, 19), z = B.cz + rr(-19, 19); if (Math.hypot(x - c.x, z - c.z) > 9) addTree(x, z); }
      addRamp(c.x - SNZ[k]*-15, c.z + SNX[k]*-15, Math.atan2(-SNZ[k], SNX[k])); addProp('bench', B.cx - SNX[k]*6, B.cz - SNZ[k]*6); addPOI(B, k, 12, 'Staw', '🦆'); },
    forest(B, g) { inner(B, 'grass'); lotAt('forest', B.cx, B.cz, 0, [-5.3, 5.3, -5.3, 5.3]);
      for (let n = 0; n < 12; n++) { const x = B.cx + rr(-19, 19), z = B.cz + rr(-19, 19); if (Math.max(Math.abs(x - B.cx), Math.abs(z - B.cz)) > 8.5) addTree(x, z, 0, rnd() < .5); }
      addRamp(B.cx + 14, B.cz - 13, rnd() < .5 ? 0 : Math.PI/2); addProp('bench', B.cx - 12, B.cz + 14); addProp('bin', B.cx - 10, B.cz + 14); addPOI(B, 2, -6, 'Park', '🌳'); },
    market(B, g) { inner(B, 'pave'); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const x = B.cx + a*11, z = B.cz + b*11; addProp('stall', x, z, (a + b) % 2 ? 0 : Math.PI/2);
        addProp(rnd() < .5 ? 'crate' : 'pumpkin', x + 2.2, z + rr(-1, 1)); if (rnd() < .5) addProp('barrel', x - 2.2, z + rr(-1, 1)); }
      cylY(2.6, .7, M.stone, B.cx, .35, B.cz, g, 18); cylY(2.2, .1, INNER.water, B.cx, .72, B.cz, g, 18); cylY(.3, 1.8, M.stone, B.cx, 1.2, B.cz, g, 10); circles.push({ x:B.cx, z:B.cz, r:2.9 });
      addPOI(B, 1, 0, 'Targ', '🧺'); },
    farm(B, g) { inner(B, 'dirt'); barn(g, B.cx - 11, B.cz - 9, 2); quad(innerP.wheat, B.cx + 1, B.cz - 19, B.cx + 20, B.cz - 2); addProp('scarecrow', B.cx + 10, B.cz - 10, 0);
      for (let n = 0; n < 7; n++) addProp('bale', B.cx + rr(-18, 18), B.cz + rr(4, 19)); for (let n = 0; n < 4; n++) addProp('pumpkin', B.cx + rr(-18, -3), B.cz + rr(2, 8));
      for (let u = -19; u <= 19; u += 2) addProp('fence', B.cx + u, B.z1 - 3, 0);
      for (let n = 0; n < 6; n++) chickHomes.push({ x:B.cx + rr(-16, 16), z:B.cz + rr(0, 14) }); cowHomes.push({ x:B.cx + rr(4, 16), z:B.cz + rr(6, 16) }); cowHomes.push({ x:B.cx - 14, z:B.cz + 12 });
      addRamp(B.cx + 6, B.cz + 10, Math.PI/2); addPOI(B, 3, -6, 'Stodoła', '🐄'); },
    land(B, g, key, bx, name, ico, extra) { inner(B, key === 'mine' ? 'dirt' : 'grass'); const k = [0, 1, 2, 3].find(q => B.st[q]) || 0, c = sidePt(B, k, 0, 13); lotAt(key, c.x, c.z, k, bx);
      for (let n = 0; n < 7; n++) { const x = B.cx + rr(-19, 19), z = B.cz + rr(-19, 19); if (Math.max(Math.abs(x - c.x), Math.abs(z - c.z)) > 11) { if (extra && n < 4) addProp(extra, x, z); else addTree(x, z); } }
      addPOI(B, k, 13, name, ico); },
    power(B, g) { BUILD.land(B, g, 'power', [-6.6, 5.4, -6.4, 3], 'Elektrownia', '⚡', 'barrel'); },
    mine(B, g) { BUILD.land(B, g, 'mine', [-6.6, 4.3, -4.3, 1.3], 'Kopalnia', '⛏️', 'barrel'); },
    sawmill(B, g) { BUILD.land(B, g, 'sawmill', [-4.9, 4.9, -5, 1], 'Tartak', '🌲', 'crate'); },
    station(B, g, key) { inner(B, 'pave'); lotAt(key, B.cx, ZR - 14, 2, [-5.7, 5.7, -1.8, 4.6]); rowAlong(B, g, 0, -20.4, -3, 10, 3); [[-16, 4], [16, 4], [-16, 12], [16, 12]].forEach(q => addTree(B.cx + q[0], B.cz + q[1]));
      addProp('bench', B.cx + 9, B.cz - 5); addProp('bin', B.cx + 11, B.cz - 5); addProp('pcar' + ((rnd()*3) | 0), B.cx + 8, B.cz - 14, 0); addProp('pcar' + ((rnd()*3) | 0), B.cx + 13, B.cz - 14, 0); addProp('pcar' + ((rnd()*3) | 0), B.cx + 18, B.cz - 14, 0);
      addPOI(B, 0, 10, key === 'station' ? 'Dworzec Ciuchciowo' : 'Dworzec Bocianowo', '🚉'); },
  };
  { // przydział kwartałów
    const all = []; for (let bj = 0; bj < NZ; bj++) for (let bi = 0; bi < NX; bi++) { const B = { bi, bj, cx:stX(bi) + PITCH/2, cz:stZ(bj) + PITCH/2, type:'downtown' };
      B.x0 = B.cx - BL/2; B.x1 = B.cx + BL/2; B.z0 = B.cz - BL/2; B.z1 = B.cz + BL/2; B.st = [HE[bj][bi], VE[bj][bi + 1], HE[bj + 1][bi], VE[bj][bi]]; blocks.push(B); all.push(B); }
    const at = (bi, bj) => blocks[bj*NX + bi]; at(1, RAILJ - 1).type = 'station'; at(4, RAILJ - 1).type = 'town';
    const free = all.filter(B => B.type === 'downtown'); for (let k = free.length - 1; k > 0; k--) { const m = (rnd()*(k + 1)) | 0, t = free[k]; free[k] = free[m]; free[m] = t; }
    ['power', 'mine', 'sawmill', 'pond', 'forest', 'villas', 'market', 'market', 'farm', 'farm', 'bloki', 'bloki', 'bloki', 'bloki', 'houses', 'houses', 'houses', 'houses'].forEach((t, k) => { free[k].type = t; });
    blocks.forEach(B => { quad(walkP, B.x0, B.z0, B.x1, B.z1); quad(curbP, B.x0, B.z0, B.x1, B.z0 + .38); quad(curbP, B.x0, B.z1 - .38, B.x1, B.z1); quad(curbP, B.x0, B.z0, B.x0 + .38, B.z1); quad(curbP, B.x1 - .38, B.z0, B.x1, B.z1); const g = cityG[Math.min(2, (B.bi*3/NX) | 0) + (B.bj < NZ/2 ? 0 : 3)];
      if (B.type === 'station' || B.type === 'town') BUILD.station(B, g, B.type); else BUILD[B.type](B, g); furniture(B); });
    removed.forEach(c => {                           // w miejscu usuniętej ulicy: zielony skrót ze skocznią albo belami siana
      const hz = c[0] === 'H', x = hz ? stX(c[1]) + PITCH/2 : stX(c[1]), z = hz ? stZ(c[2]) : stZ(c[2]) + PITCH/2, h = hz ? Math.PI/2 : 0;
      if (rnd() < .6) addRamp(x, z, h); else for (let n = 0; n < 6; n++) addProp('bale', x + (hz ? rr(-14, 14) : rr(-5, 5)), z + (hz ? rr(-5, 5) : rr(-14, 14)));
      [-17, 17].forEach(o => { addTree(x + (hz ? o : -5), z + (hz ? -5 : o)); addTree(x + (hz ? o*.6 : 5), z + (hz ? 5 : o*.6)); });
      for (let n = 0; n < 3; n++) chickHomes.push({ x:x + rr(-4, 4), z:z + rr(-4, 4) }); });
  }
  { // skocznie na ulicach: środkiem jezdni, jedna tuż przed torami
    let n = 0; for (let t = 0; t < 80 && n < 8; t++) { const j = (rnd()*(NZ + 1)) | 0, i = (rnd()*NX) | 0; if (!HE[j][i]) continue; const x = stX(i) + PITCH/2 + rr(-6, 6), z = stZ(j);
      if (ramps.some(r => Math.hypot(r.x - x, r.z - z) < 70)) continue; addRamp(x, z, Math.PI/2); n++; }
    const i = 1 + ((rnd()*(NX - 1)) | 0); addRamp(stX(i), ZR - 17, 0); addRamp(stX(i === 3 ? 4 : 3), ZR + 17, 0);
    cowHomes.push({ x:stX(2) + 3, z:stZ(1) + 2 }); cowHomes.push({ x:stX(4) - 2, z:stZ(4) - 3 });                           // krowy na skrzyżowaniach
  }
  for (let j = 0; j <= NZ; j++) if (j !== RAILJ) for (let i = 0; i <= NX; i++) if (nbrs(i, j).length > 2) { addProp('tlight', stX(i) - RW - .9, stZ(j) - RW - .9, 0); addProp('tlight', stX(i) + RW + .9, stZ(j) + RW + .9, Math.PI); }      // sygnalizatory
  const HALTS = [];                                  // przystanki kolejowe poza dworcami: pociąg ma blisko od stacji do stacji
  function halt(x, z, nx, nz, name, ico) {
    const b = new T.Group(); box(12, .55, 3, M.concrete, 0, .275, 0, b); box(12, .03, .28, M.flagW, 0, .56, 1.3, b); [-3, 3].forEach(px => cylY(.08, 2.5, M.steel, px, 1.8, -.9, b, 8));
    const rf = box(7.4, .12, 2.2, lam(0x2f7fd8), 0, 3.1, -.5, b); rf.rotation.x = .12; box(6, 1.5, .08, M.glass, 0, 1.6, -1.1, b); box(2.4, .1, .5, M.woodL, 0, 1.05, -.6, b);
    [-1.9, 1.9].forEach(o => cylY(.07, 2.6, M.steel, o, 2.6, -1.25, b, 8)); box(4.3, 1.05, .1, sgn(name, '#1f4e8c', '#fff'), 0, 3.9, -1.25, b);
    b.position.set(x + nx*3.5, 0, z + nz*3.5); b.rotation.y = Math.atan2(-nx, -nz); outG.add(b); HALTS.push({ name, ico, x, z }); mapIcons.push({ x:x + nx*9, z:z + nz*9, ico:'🚏' });
  }
  halt(RAIL.XR, (ZR + RAIL.ZS)/2, 1, 0, 'Łąki', '🌼'); halt(118, RAIL.ZS, 0, -1, 'Sad', '🍎'); halt(-118, RAIL.ZS, 0, -1, 'Pastwisko', '🐄'); halt(-RAIL.XR, (ZR + RAIL.ZS)/2, -1, 0, 'Młyn', '🌾');
  /* ---------- za miastem: zoo, jezioro, gospodarstwo, pola ---------- */
  lotAt('zoo', stX(3), RAIL.ZS + 14, 0, [-6.8, 6.8, -6.7, 5.8]);
  freePOI(stX(3) - 3.5, ZMAX + 46, stX(3) - 9, ZMAX + 46, 0, 'Zoo', '🦒'); mapIcons.push({ x:stX(3), z:RAIL.ZS + 14, ico:'🦁' });
  { const P = innerP.water, n = 28; for (let k = 0; k < n; k++) { const a = k/n*6.283, b = (k + 1)/n*6.283; triUp(P, { x:LAKE.x, z:LAKE.z }, { x:LAKE.x + Math.cos(a)*LAKE.rx, z:LAKE.z + Math.sin(a)*LAKE.rz }, { x:LAKE.x + Math.cos(b)*LAKE.rx, z:LAKE.z + Math.sin(b)*LAKE.rz });
      const o = 1.1; triUp(innerP.sand, { x:LAKE.x, z:LAKE.z }, { x:LAKE.x + Math.cos(a)*LAKE.rx*o, z:LAKE.z + Math.sin(a)*LAKE.rz*o }, { x:LAKE.x + Math.cos(b)*LAKE.rx*o, z:LAKE.z + Math.sin(b)*LAKE.rz*o }); }
    const near = (x, z) => { let b = COUNTRY[0], bd = 1e9; COUNTRY.forEach(p => { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; b = p; } }); return b; };
    let p = near(LAKE.x, LAKE.z - 50); freePOI(p.x + p.tz*3.5, p.z - p.tx*3.5, p.x + p.tz*9, p.z - p.tx*9, Math.atan2(-p.tx, -p.tz), 'Jezioro', '🏖️'); addProp('bench', p.x + p.tz*11, p.z - p.tx*11); addRamp(LAKE.x, LAKE.z - LAKE.rz - 9, 0);
    const FX = XMAX + 78, FZ = Z0 - 22; barn(outG, FX, FZ, 3); quad(innerP.wheat, FX - 26, FZ + 12, FX + 14, FZ + 40); quad(innerP.dirt, FX - 12, FZ - 12, FX + 14, FZ + 10); addProp('scarecrow', FX - 6, FZ + 26, 0);
    for (let n = 0; n < 12; n++) addProp('bale', FX + rr(-40, 10), FZ + rr(-34, -12)); for (let n = 0; n < 6; n++) addProp('pumpkin', FX + rr(-10, 12), FZ + rr(-10, 8)); for (let u = -10; u <= 12; u += 2) addProp('fence', FX + u, FZ + 11, 0);
    for (let n = 0; n < 7; n++) chickHomes.push({ x:FX + rr(-10, 12), z:FZ + rr(-9, 8) }); for (let n = 0; n < 3; n++) cowHomes.push({ x:FX + rr(-36, -12), z:FZ + rr(-30, -6) });
    p = near(FX + 30, FZ); freePOI(p.x + p.tz*3.5, p.z - p.tx*3.5, p.x + p.tz*9, p.z - p.tx*9, Math.atan2(-p.tx, -p.tz), 'Gospodarstwo', '🌾'); mapIcons.push({ x:FX, z:FZ, ico:'🚜' });
    [[-XMAX - 130, -90, -XMAX - 75, -20], [-XMAX - 130, 80, -XMAX - 75, 150], [XMAX + 90, 80, XMAX + 160, 160], [-90, Z0 - 110, -10, Z0 - 50]].forEach(q => quad(innerP.wheat, q[0], q[1], q[2], q[3]));
    for (let n = 0; n < 10; n++) addProp('bale', rr(-88, -12), Z0 - rr(52, 108));
    COUNTRY.forEach((q, k) => { if (k % 28 === 14) addRamp(q.x, q.z, Math.atan2(q.tx, q.tz)); if (k % 16 === 5) { addProp('lamp', q.x - q.tz*8, q.z + q.tx*8, Math.atan2(q.tx, q.tz) - Math.PI/2); } });
    for (let x = BND.x0 - 4; x <= BND.x1 + 4; x += rr(6, 9)) [BND.z0 - 4, BND.z1 + 4].forEach(z => addTree(x, z + rr(-2, 2), rr(1.3, 1.9), rnd() < .5));     // szpaler na granicy
    for (let z = BND.z0 - 4; z <= BND.z1 + 4; z += rr(6, 9)) [BND.x0 - 4, BND.x1 + 4].forEach(x => addTree(x + rr(-2, 2), z, rr(1.3, 1.9), rnd() < .5));
    let nt = 0, guard = 0; while (nt < 140 && guard++ < 6000) { const x = rr(BND.x0 + 6, BND.x1 - 6), z = rr(BND.z0 + 6, BND.z1 - 6);
      if ((x > X0 - 16 && x < XMAX + 16 && z > Z0 - 16 && z < ZMAX + 16) || onRoad(x, z) || nearRail(x, z, 7) || Math.hypot((x - LAKE.x)/(LAKE.rx + 6), (z - LAKE.z)/(LAKE.rz + 6)) < 1) continue;
      if (Math.abs(x - stX(3)) < 16 && z > ZMAX) continue; if (COUNTRY.some(q => Math.abs(q.x - x) < 11 && Math.abs(q.z - z) < 11) || solids.some(s => x > s.x0 - 4 && x < s.x1 + 4 && z > s.z0 - 4 && z < s.z1 + 4)) continue;
      if (innerInWheat(x, z)) continue; addTree(x, z, rr(.9, 1.8), rnd() < .3); nt++; }
  }
  function innerInWheat(x, z) { const P = innerP.wheat; for (let k = 0; k < P.length; k += 18) if (x > P[k] - 3 && x < P[k + 6] + 3 && z > P[k + 2] - 3 && z < P[k + 5] + 3) return true; return false; }
  slowZones.push({ x:LAKE.x, z:LAKE.z, r:LAKE.rz - 1, lake:1 });

  flatMesh(roadP, roadMat, .03); flatMesh(walkP, walkMat, .04); flatMesh(lineP, lineMat, .055); flatMesh(curbP, lam(0xf0ebdd, PO(2)), .05); flatMesh(manP, lam(0x2f3236, PO(3)), .056); Object.keys(innerP).forEach(k => flatMesh(innerP[k], INNER[k], k === 'sand' ? .045 : k === 'top' ? .085 : .065));
  { // łan zboża: niska złota bryła nad polem
    const g = new T.Group(), P = innerP.wheat; for (let k = 0; k < P.length; k += 18) box(P[k + 6] - P[k], .55, P[k + 5] - P[k + 2], INNER.wheat, (P[k] + P[k + 6])/2, .3, (P[k + 2] + P[k + 5])/2, g); const b = bake(g); b.children.forEach(m => { m.castShadow = false; }); scene.add(b); }
  const nLand = scene.children.length, spinners = buildLandmarks(PLOTS, opt.anims), landmarks = scene.children.slice(nLand);     // obiekty budynków z działek (PLOTS)
  lots.forEach(l => { l.solid = solids[l.si]; });
  cityG.forEach(g => scene.add(bake(g))); scene.add(bake(outG));

  { // kwiaty na trawnikach
    const pts = []; blocks.forEach(B => { if (['houses', 'villas', 'pond', 'forest', 'bloki'].includes(B.type)) for (let n = 0; n < 38; n++) pts.push([B.cx + rr(-20, 20), B.cz + rr(-20, 20)]); });
    for (let n = 0; n < 260; n++) pts.push([rr(X0 - 60, XMAX + 60), rr(Z0 - 60, ZMAX + 50)]);
    const ok = pts.filter(p => !onRoad(p[0], p[1]) && (p[0] < X0 - 8 || p[0] > XMAX + 8 || p[1] < Z0 - 8 || p[1] > ZMAX + 8 || blocks.some(B => p[0] > B.x0 + 3 && p[0] < B.x1 - 3 && p[1] > B.z0 + 3 && p[1] < B.z1 - 3)));
    const fl = new T.InstancedMesh(new T.SphereGeometry(.11, 6, 4), lam(0xffffff), Math.max(1, ok.length)), d = new T.Object3D(), c = new T.Color();
    ok.forEach((p, i) => { d.position.set(p[0], rr(.14, .3), p[1]); d.scale.set(1, .6, 1); d.updateMatrix(); fl.setMatrixAt(i, d.matrix); const k = rnd(); c.setHex(k < .4 ? 0xe5332a : k < .65 ? 0x3d63d8 : k < .85 ? 0xf6f1e3 : 0xf5c41f); fl.setColorAt(i, c); }); fl.frustumCulled = false; scene.add(fl); }
  /* ---------- skocznie ---------- */
  { const s = new T.Shape(); s.moveTo(-7, 0); s.lineTo(7, 0); s.lineTo(0, 2.3); s.lineTo(-7, 0);
    const geo = new T.ExtrudeGeometry(s, { depth:4.6, bevelEnabled:false }); geo.translate(0, 0, -2.3); geo.rotateY(Math.PI/2);
    const mat = lam(0xffffff, { map:tex(64, 64, (g, w, h) => { g.fillStyle = '#f5c41f'; g.fillRect(0, 0, w, h); g.fillStyle = '#1c1c1e'; for (let k = -2; k < 6; k++) { g.beginPath(); g.moveTo(k*16, 0); g.lineTo(k*16 + 8, 0); g.lineTo(k*16 + 40, h); g.lineTo(k*16 + 32, h); g.fill(); } }, .25, .25) });
    const im = new T.InstancedMesh(geo, mat, ramps.length), d = new T.Object3D(); ramps.forEach((r, k) => { d.position.set(r.x, .02, r.z); d.rotation.y = r.h; d.updateMatrix(); im.setMatrixAt(k, d.matrix); });
    im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im); }
  function groundH(x, z) {
    let h = 0; for (let k = 0; k < ramps.length; k++) { const r = ramps[k], dx = x - r.x, dz = z - r.z; if (Math.abs(dx) > 8 || Math.abs(dz) > 8) continue;
      const al = dx*r.fx + dz*r.fz, la = Math.abs(dz*r.fx - dx*r.fz); if (la < r.w/2 && Math.abs(al) < r.L) h = Math.max(h, r.H*(1 - Math.abs(al)/r.L)); } return h;
  }

  /* ---------- drzewa ---------- */
  let treeIM = null;                                 // drzewo n: pień n, korony albo świerki od t.i0 (3 sztuki)
  { const N = treesAt.length, trunks = new T.InstancedMesh(new T.CylinderGeometry(.26, .42, 3, 6), lam(0x6d4b2c), N), crowns = new T.InstancedMesh(new T.IcosahedronGeometry(2, 1), lam(0xffffff), N*3),
      firs = new T.InstancedMesh(new T.ConeGeometry(2, 3, 7), lam(0xffffff), N*3), d = new T.Object3D(), c = new T.Color(); let nc = 0, nf = 0;
    treesAt.forEach((t, n) => { const x = t.x, z = t.z, s = t.s, fir = t.fir; t.i0 = fir ? nf : nc;
      d.rotation.set(0, 0, 0); d.position.set(x, 1.5*s, z); d.scale.set(s*(fir ? .7 : 1), s, s*(fir ? .7 : 1)); d.updateMatrix(); trunks.setMatrixAt(n, d.matrix);
      if (fir) for (let k = 0; k < 3; k++) { d.position.set(x, (2.6 + k*1.7)*s, z); const q = s*(1.15 - k*.3); d.scale.set(q, s*1.05, q); d.rotation.set(0, rnd()*6, 0); d.updateMatrix(); firs.setMatrixAt(nf, d.matrix); c.setHSL(rr(.36, .4), rr(.4, .5), rr(.17, .24)); firs.setColorAt(nf++, c); }
      else { const hue = rr(.25, .34), lt = rr(.24, .33); for (let k = 0; k < 3; k++) { const a = k*2.1 + rnd(), o = k ? 1.05*s : 0;
        d.position.set(x + Math.sin(a)*o, (4.3 + (k ? rr(-.5, .5) : .9))*s, z + Math.cos(a)*o); d.scale.set(s*rr(.8, 1.05), s*rr(.75, 1), s*rr(.8, 1.05)); d.rotation.set(rnd(), rnd()*6, 0); d.updateMatrix();
        crowns.setMatrixAt(nc, d.matrix); c.setHSL(hue + rr(-.015, .015), rr(.45, .6), lt + rr(-.03, .03)); crowns.setColorAt(nc++, c); } } });
    crowns.count = nc; firs.count = nf; treeIM = { trunks, crowns, firs }; [trunks, crowns, firs].forEach(m => { m.castShadow = true; m.frustumCulled = false; scene.add(m); }); }
  function trafStart(c) {
    for (;;) { const i = (Math.random()*(NX + 1)) | 0, j = (Math.random()*(NZ + 1)) | 0, nb = nbrs(i, j); if (!nb.length) continue; c.a = [i, j]; c.b = nb[(Math.random()*nb.length) | 0]; break; }
    c.fx = c.b[0] - c.a[0]; c.fz = c.b[1] - c.a[1]; c.hx = c.fx; c.hz = c.fz; c.h = Math.atan2(c.fx, c.fz); const t = RW + (PITCH - 2*RW)*(.2 + Math.random()*.6);
    c.x = stX(c.a[0]) + c.fx*t - c.fz*c.lane; c.z = stZ(c.a[1]) + c.fz*t + c.fx*c.lane; c.mode = 0; c.v = c.vmax;
  }
  const trafDist = c => (stX(c.b[0]) - c.fx*RW - c.fz*c.lane - c.x)*c.fx + (stZ(c.b[1]) - c.fz*RW + c.fx*c.lane - c.z)*c.fz;      // do wjazdu na skrzyżowanie
  function trafMove(c, want, dt, P) {                // krok po pasie (mode 0) albo po łuku skrętu (mode 1); P: gracz (dla c.smart / c.hunt)
    if (c.mode === 0) { const dist = trafDist(c); if (dist < 12) want = Math.min(want, 6);
      c.v += clamp(want - c.v, -16*dt, 5*dt); c.x += c.fx*c.v*dt; c.z += c.fz*c.v*dt; c.hx = c.fx; c.hz = c.fz; c.h = Math.atan2(c.fx, c.fz); if (dist <= c.v*dt + .05) trafNext(c, P); }
    else { const tr = c.turn; c.v += clamp(Math.min(want, 6) - c.v, -16*dt, 5*dt); tr.t = Math.min(1, tr.t + c.v*dt/tr.len); const t = tr.t, u = 1 - t;
      c.x = u*u*tr.p0.x + 2*u*t*tr.q.x + t*t*tr.p2.x; c.z = u*u*tr.p0.z + 2*u*t*tr.q.z + t*t*tr.p2.z; const dx = u*(tr.q.x - tr.p0.x) + t*(tr.p2.x - tr.q.x), dz = u*(tr.q.z - tr.p0.z) + t*(tr.p2.z - tr.q.z), l = Math.hypot(dx, dz) || 1;
      c.hx = dx/l; c.hz = dz/l; c.h = Math.atan2(dx, dz); if (t >= 1) c.mode = 0; }
  }
  function trafNext(c, P) {
    const B = c.b, opts = nbrs(B[0], B[1]).filter(n => n[0] !== c.a[0] || n[1] !== c.a[1]); let nx = opts.length ? opts[(Math.random()*opts.length) | 0] : c.a;
    const st = opts.find(n => n[0] - B[0] === c.fx && n[1] - B[1] === c.fz); if (st && Math.random() < .5) nx = st;
    if ((c.smart || c.hunt) && opts.length > 1) { let bd = -1e9; opts.forEach(o => { const d = (c.hunt ? -1 : 1)*Math.hypot(stX(o[0]) - P.x, stZ(o[1]) - P.z); if (d > bd) { bd = d; nx = o; } }); }      // sprytny uciekinier skręca tam, gdzie dalej od gracza
    const f2x = nx[0] - B[0], f2z = nx[1] - B[1], bx = stX(B[0]), bz = stZ(B[1]), L = c.lane, p0 = { x:c.x, z:c.z }, p2 = { x:bx + f2x*RW - f2z*L, z:bz + f2z*RW + f2x*L };
    const q = (f2x === c.fx && f2z === c.fz) ? { x:(p0.x + p2.x)/2, z:(p0.z + p2.z)/2 } : (f2x === -c.fx && f2z === -c.fz) ? { x:bx + c.fx*RW, z:bz + c.fz*RW } : { x:bx - c.fz*L - f2z*L, z:bz + c.fx*L + f2x*L };
    c.turn = { p0, q, p2, t:0, len:Math.hypot(q.x - p0.x, q.z - p0.z) + Math.hypot(p2.x - q.x, p2.z - q.z) }; c.a = B; c.b = nx; c.fx = f2x; c.fz = f2z; c.mode = 1;
  }
  function roofPrism(g, x, y, z, w, d, rise, mat) { const along = w >= d, a = along ? d : w, L = along ? w : d, sh = new T.Shape(); sh.moveTo(-a/2 - .35, 0); sh.lineTo(a/2 + .35, 0); sh.lineTo(0, rise); sh.lineTo(-a/2 - .35, 0);
    const geo = new T.ExtrudeGeometry(sh, { depth:L + .7, bevelEnabled:false }); geo.translate(0, 0, -(L + .7)/2); if (along) geo.rotateY(Math.PI/2); mesh(geo, mat, x, y, z, g); }
  function bldg(g, x, z, w, d, fl, st, roof) {
    g = lot(g, 'bldg', x, z, w, d, fl*FLOOR, fl); if (opt.split) lots[lots.length - 1].st = st; const h = fl*FLOOR, geo = new T.BoxGeometry(w, h, d), uv = geo.attributes.uv, ru = Math.max(1, Math.round(w/BAY))/2, rd = Math.max(1, Math.round(d/BAY))/2;
    for (let i = 0; i < 24; i++) { const f = i >> 2; if (f === 2 || f === 3) uv.setXY(i, .02, .02); else uv.setXY(i, uv.getX(i)*(f < 2 ? rd : ru), uv.getY(i)*fl/2); }
    mesh(geo, FAC[st], x, h/2, z, g); box(w + .25, .55, d + .25, M.stone, x, .27, z, g);
    if (!roof && fl <= 3 && rnd() < .6) { box(w + .6, .25, d + .6, M.cream, x, h + .12, z, g); roofPrism(g, x, h + .24, z, w, d, Math.min(w, d)*.32, rnd() < .6 ? M.roof : ROOF2); if (rnd() < .7) box(.7, 1.5, .7, M.brick, x + rr(-w/4, w/4), h + Math.min(w, d)*.2 + .7, z + rr(-1, 1), g); }
    else { box(w + .5, .35, d + .5, roof || M.dark, x, h + .17, z, g); box(w + .7, .22, d + .7, M.cream, x, h - .35, z, g);
      if (rnd() < .6) box(2.2, 1.4, 2.2, M.concrete, x + rr(-w/4, w/4), h + 1, z + rr(-d/4, d/4), g);
      if (rnd() < .55) { const ax = x + rr(-w/3, w/3), az = z + rr(-d/3, d/3); cylY(.04, 3.2, M.steel, ax, h + 1.9, az, g, 5); box(1.3, .05, .05, M.steel, ax, h + 3.2, az, g); box(.8, .05, .05, M.steel, ax, h + 2.7, az, g); }
      if (rnd() < .5) for (let k = 0; k < 2; k++) box(.9, .6, .6, M.steelL, x + rr(-w/3, w/3), h + .65, z + rr(-d/3, d/3), g);
      if (fl > 6) cylY(1.1, 1.6, M.cRoof, x + w/4, h + 1.15, z, g, 12);
      if (fl > 3 && BILL.length && rnd() < .3) { const hz = w >= d, t = BILL.pop(), bb = box(hz ? 7.5 : .2, 1.9, hz ? .2 : 7.5, M.dark, x, h + 2.6, z, g), sg = box(7.3, 1.7, .08, sgn(t, ['#b3241b', '#1f4e8c', '#2f6a43'][BILL.length % 3], '#fff'), x + (hz ? 0 : .15), h + 2.6, z + (hz ? .15 : 0), g); if (!hz) sg.rotation.y = Math.PI/2;
        [-2.5, 2.5].forEach(o => cylY(.08, 1.7, M.steel, x + (hz ? o : 0), h + .95, z + (hz ? 0 : o), g, 6)); } }
    addSolid(x - w/2, z - d/2, x + w/2, z + d/2, h); return h;
  }
  function shop(g, x, z, w, k, name, ico) {
    const s = new T.Group(), a = (rnd()*4) | 0; s.position.set(x, 0, z); s.rotation.y = ROTK[k];
    box(w, 2.3, .14, GLD, 0, 1.3, .05, s); box(1.1, 2.2, .18, M.woodD, w*.28, 1.1, .06, s);
    if (name) box(Math.min(w, 7.5), .85, .18, sgn(name, ['#1f4e8c', '#8c2f1f', '#2f6a43', '#5a3a7a'][a], '#fff'), 0, 3.1, .12, s);
    for (let i = -1; i <= 1; i++) box(w*.16, rr(.4, .95), .22, DISP[(rnd()*5) | 0], i*w*.22 - w*.08, .75, .2, s);
    if (ico) { box(.12, 1, 1, emo(ico), -w/2 + .25, 3.45, .75, s); box(.06, .06, .8, M.dark, -w/2 + .25, 4, .4, s); }
    const aw = box(w + .3, .1, 1.6, AWN[a], 0, 2.5, .85, s); aw.rotation.x = .3; lotG(g).add(s);
  }
  function barn(g, x, z, k) {
    const b = new T.Group(); gableHouse(b, 11, 5, 15, M.wood, M.roof, .62, lam(0x9b6a3c, { side:T.DoubleSide })); box(4.2, 4, .2, M.inside, 0, 2, 7.55, b); box(4.6, .3, .25, M.white, 0, 4.1, 7.6, b);
    [-1, 1].forEach(s => { const d = box(.25, 4.7, .12, M.white, s*1.05, 2, 7.62, b); d.rotation.z = s*.45; });
    b.position.set(x, 0, z); b.rotation.y = ROTK[k]; lot(g, 'barn', x, z, k % 2 ? 15 : 11, k % 2 ? 11 : 15, 9).add(b); if (k % 2) addSolid(x - 7.5, z - 5.5, x + 7.5, z + 5.5); else addSolid(x - 5.5, z - 7.5, x + 5.5, z + 7.5);
  }
  function house(g, x, z, k) {
    const h = new T.Group(), c = HMAT[(rnd()*HMAT.length) | 0]; gableHouse(h, 6.4, 3.1, 8, c[0], c[1], .72, c[2]); box(1, 1.9, .1, M.woodL, 0, .95, 4.03, h); [-1.9, 1.9].forEach(xx => box(1, 1, .1, M.win, xx, 1.8, 4.03, h)); box(.6, 1.2, .6, M.brick, 1.4, 4.9, -1.5, h);
    h.position.set(x, 0, z); h.rotation.y = ROTK[k]; lot(g, 'house', x, z, k % 2 ? 8 : 6.4, k % 2 ? 6.4 : 8, 5.5).add(h); if (k % 2) addSolid(x - 4, z - 3.2, x + 4, z + 3.2); else addSolid(x - 3.2, z - 4, x + 3.2, z + 4);
  }

  return { lots, landmarks, treeIM, FACS, trafDist, trafMove, RW, BL, PITCH, NX, NZ, RAILJ, FLOOR, BAY, X0, Z0, stX, stZ, ZR, XMAX, ZMAX, HE, VE, nbrs, connected, removed, polyRoads, onRoad, PO, roadMat, lineMat, walkMat, INNER, innerP, quad, triUp, flatMesh, roadP, lineP, walkP, curbP, manP, arrowXZ, polyRoad, COUNTRY, SPUR, LAKE, BND, RAIL, railAt, railD, nearRail, FAC, EMO, emo, ROOF2, DISP, BILL, SG, sgn, AWN, ROTK, SNX, SNZ, sidePt, solids, circles, treesAt, propsAt, POIS, pedPaths, chickHomes, cowHomes, ramps, slowZones, mapIcons, blocks, PLOTS, cityG, outG, addProp, addTree, addSolid, addPOI, freePOI, lotAt, lotW, addRamp, HMAT, SHOPS, nice, rowAlong, furniture, inner, TENT, BUILD, HALTS, halt, innerInWheat, spinners, groundH, trafStart, trafNext, roofPrism, bldg, shop, barn, house };
}
function bakeVC(src, cy) {                         // jedna siatka z kolorami w wierzchołkach (do InstancedMesh)
  src.updateMatrixWorld(true); const P = [], N = [], C = [], n3 = new T.Matrix3(), v = new T.Vector3();
  src.traverse(o => { if (!o.isMesh) return; const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, p = g.attributes.position, nn = g.attributes.normal, col = o.material.color; n3.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); P.push(v.x, v.y - cy, v.z); v.fromBufferAttribute(nn, i).applyMatrix3(n3).normalize(); N.push(v.x, v.y, v.z); C.push(col.r, col.g, col.b); } });
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); G.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return G;
}
const K = c => ({ color:new T.Color(c) }), propMat = lam(0xffffff, { vertexColors:true }), pdum = new T.Object3D();
const vc = g => { const m = new T.Mesh(bakeVC(g, 0), propMat); m.castShadow = true; return m; };       // cała bryła jako jedna siatka: mniej rysowań
function setProp(p) { pdum.position.set(p.x, p.y, p.z); pdum.rotation.set(p.ex, p.ey, p.ez); pdum.updateMatrix(); p.d.im.setMatrixAt(p.i, pdum.matrix); p.d.im.instanceMatrix.needsUpdate = true; }
function propFly(p, dt) {                           // rekwizyt w locie (p.st 1): grawitacja, odbicie, leży (p.st 2)
    p.vy -= 22*dt; p.x += p.vx*dt; p.y += p.vy*dt; p.z += p.vz*dt; p.ex += p.wx*dt; p.ey += p.wy*dt; p.ez += p.wz*dt; p.t += dt;
    if (p.y < p.d.lay) { p.y = p.d.lay; if (p.vy < -3) { p.vy = -p.vy*.38; p.vx *= .7; p.vz *= .7; p.wx *= .6; p.wz *= .6; } else { p.vy = 0; const f = 1 - Math.min(1, dt*4); p.vx *= f; p.vz *= f; p.wx *= f; p.wy *= f; p.wz *= f;
        if (Math.abs(p.vx) + Math.abs(p.vz) < .5 || p.t > 6) { p.st = 2; p.t = 0; if (p.d.name === 'pcar') { p.ex = p.ez = 0; } else if (p.d.name !== 'bale' && p.d.name !== 'pumpkin') { p.ex = Math.PI/2; p.ez = 0; } } } }
  setProp(p);
}
const PEDC = [0xd8452f, 0x2f7fd8, 0xf2b632, 0x3f9a4a, 0x8e4fc2];
function townPedsInit(pedPaths, PEDN) {            // przechodnie na chodnikach: 5 kolorów po PEDN/5 sztuk; zwraca { peds, ims }
  const peds = [];
  const ims = PEDC.map(c => { const im = new T.InstancedMesh(bakeVC(pedGroup(K(c), K(0xf1c7a0), K(0x1f2c44), K([0x4a3524, 0x1c1c1e, 0xc9953c, 0x7a2f1c, 0x8a8a8a][PEDC.indexOf(c)])), 0), propMat, PEDN/5); im.castShadow = true; im.frustumCulled = false; scene.add(im); return im; });
    for (let k = 0; k < PEDN; k++) { const p = pedPaths[(rnd()*pedPaths.length) | 0]; peds.push({ im:ims[k % 5], i:(k/5) | 0, p, t:rnd(), dir:rnd() < .5 ? 1 : -1, sp:rr(1, 1.9), j:0, x:0, z:0, len:Math.hypot(p.bx - p.ax, p.bz - p.az) }); }
  return { peds, ims };
}
function townPropsInit(propsAt, onRoad) {
  const PT = {}, props = [];
  function defProp(name, h, r, m, lay, fx, build) { const g = new T.Group(); build(g); PT[name] = { name, geo:bakeVC(g, h/2), h, r, m, lay, fx, list:[] }; }
  { const OR = K(0xf2701f), WH = K(0xf7f4ea), DK = K(0x2e3034), ST = K(0x8f989f), WD = K(0xa9763f), WDD = K(0x7d5a36), RD = K(0xd8301f), GR = K(0x2f7a45), BLU = K(0x2f6fd0), YL = K(0xf5c41f), STR = K(0xe0b84a), STRD = K(0xb58a2a);
    defProp('cone', .75, .45, .01, .2, 0, g => { cone(.26, .04, .7, OR, 0, .4, 0, g, 10); box(.6, .06, .6, OR, 0, .03, 0, g); cone(.185, .14, .14, WH, 0, .43, 0, g, 10); });
    defProp('bin', 1, .5, .03, .3, 0, g => { cylY(.3, .9, GR, 0, .5, 0, g, 10); cylY(.33, .08, DK, 0, .98, 0, g, 10); });
    defProp('sign', 2.9, .4, .03, .1, 0, g => { cylY(.05, 2.4, ST, 0, 1.2, 0, g, 6); cylZ(.42, .06, BLU, 0, 2.5, 0, g, 16); box(.12, .5, .08, WH, 0, 2.5, 0, g); box(.36, .12, .08, WH, 0, 2.62, 0, g); });
    defProp('signT', 2.9, .4, .03, .1, 0, g => { cylY(.05, 2.4, ST, 0, 1.2, 0, g, 6); const t = cylZ(.5, .06, RD, 0, 2.45, 0, g, 3); t.rotation.z = Math.PI/2; const u = cylZ(.3, .08, YL, 0, 2.45, 0, g, 3); u.rotation.z = Math.PI/2; });
    defProp('lamp', 5.3, .45, .09, .12, 0, g => { cone(.11, .07, 5.2, DK, 0, 2.6, 0, g, 8); box(.08, .08, 1.7, DK, 0, 5.15, .8, g); box(.32, .12, .62, K(0xfff3b0), 0, 5.06, 1.4, g); cylY(.16, .3, DK, 0, .15, 0, g, 8); });
    defProp('bale', 1.6, 1.0, .07, .8, 1, g => { cylX(.8, 1.2, STR, 0, .8, 0, g, 14); [-.35, .35].forEach(x => cylX(.81, .07, STRD, x, .8, 0, g, 14)); });
    defProp('crate', .55, .55, .02, .2, 2, g => { box(.72, .4, .5, WD, 0, .2, 0, g); for (let i = 0; i < 6; i++) ell(.1, .1, .1, i % 3 ? RD : K(0x8fc23a), -.24 + (i % 3)*.24, .44, -.1 + ((i/3) | 0)*.22, g, 6); });
    defProp('stall', 2.3, 1.5, .1, .5, 2, g => { [[-1.1, -.8], [1.1, -.8], [-1.1, .8], [1.1, .8]].forEach(q => cylY(.04, 2.1, WDD, q[0], 1.05, q[1], g, 5)); box(2.3, .1, 1.5, WD, 0, .9, 0, g);
      for (let i = 0; i < 6; i++) box(.44, .1, 2, i % 2 ? WH : RD, -1.1 + i*.44, 2.15, 0, g); for (let i = 0; i < 8; i++) ell(.16, .16, .16, [RD, YL, OR, K(0x8fc23a)][i % 4], -.8 + (i % 4)*.5, 1.08, -.3 + ((i/4) | 0)*.6, g, 6); });
    defProp('bench', 1, .9, .04, .25, 0, g => { box(1.8, .08, .5, WD, 0, .5, 0, g); box(1.8, .45, .07, WD, 0, .82, -.22, g); [-.75, .75].forEach(x => box(.08, .5, .45, DK, x, .25, 0, g)); });
    defProp('hydrant', .75, .4, .03, .15, 3, g => { cylY(.14, .6, RD, 0, .3, 0, g, 10); ell(.15, .12, .15, RD, 0, .62, 0, g, 8); cylX(.07, .44, RD, 0, .4, 0, g, 8); cylY(.19, .06, RD, 0, .03, 0, g, 10); });
    defProp('fence', 1, 1.0, .015, .1, 0, g => { [.35, .75].forEach(y => box(1.95, .09, .05, WH, 0, y, 0, g)); for (let i = 0; i < 6; i++) box(.13, .95, .04, WH, -.8 + i*.32, .5, .04, g); });
    defProp('scarecrow', 2.3, .6, .03, .2, 1, g => { cylY(.05, 2.2, WDD, 0, 1.1, 0, g, 6); box(1.7, .08, .08, WDD, 0, 1.55, 0, g); box(.62, .7, .3, K(0xc8382c), 0, 1.3, 0, g); ell(.22, .22, .22, STR, 0, 1.92, 0, g, 8); cone(.36, .05, .3, DK, 0, 2.2, 0, g, 10); cylY(.36, .03, DK, 0, 2.06, 0, g, 10); });
    defProp('barrel', 1, .5, .05, .36, 0, g => { cylY(.36, 1, BLU, 0, .5, 0, g, 12); [.2, .8].forEach(y => cylY(.375, .06, DK, 0, y, 0, g, 12)); });
    defProp('pumpkin', .6, .45, .01, .28, 0, g => { ell(.36, .28, .36, OR, 0, .28, 0, g, 10); cylY(.04, .14, GR, 0, .58, 0, g, 5); });
    defProp('tlight', 3.9, .45, .06, .14, 0, g => { cylY(.07, 3.2, DK, 0, 1.6, 0, g, 6); box(.36, .95, .3, DK, 0, 3.4, 0, g); [[RD, 3.7], [YL, 3.4], [K(0x35d04a), 3.1]].forEach(q => ell(.11, .11, .06, q[0], 0, q[1], .16, g, 8)); box(.44, .06, .4, DK, 0, 3.9, 0, g); });
    defProp('planter', .9, .7, .03, .25, 2, g => { box(1.3, .45, .6, WDD, 0, .22, 0, g); ell(.6, .28, .28, GR, 0, .55, 0, g, 8); [RD, YL, K(0xe86aa8), WH, RD].forEach((c, i) => ell(.09, .09, .09, c, -.44 + i*.22, .78, (i % 2)*.14 - .07, g, 6)); });
    defProp('mailbox', 1.3, .4, .02, .2, 0, g => { cylY(.05, .8, DK, 0, .4, 0, g, 6); box(.42, .5, .34, RD, 0, 1.03, 0, g); box(.3, .05, .02, YL, 0, 1.12, .18, g); });
    [0xd8452f, 0x2f7fd8, 0x9aa3ad].forEach((c, k) => { const g = aiModel(c, k); PT['pcar' + k] = { name:'pcar', geo:bakeVC(g, .75), h:1.5, r:1.9, m:.2, lay:.75, fx:0, list:[] }; });
    defProp('trzepak', 2, 1.1, .05, .1, 0, g => { [-1.1, 1.1].forEach(x => cylY(.045, 2, ST, x, 1, 0, g, 6)); [2, 1.2].forEach(y => cylX(.045, 2.2, ST, 0, y, 0, g, 6)); });
  }
  propsAt.forEach(q => { if (!onRoad(q.x, q.z) || q.type === 'cone') PT[q.type].list.push(q); });
  Object.keys(PT).forEach(name => { const d = PT[name]; if (!d.list.length) return; d.im = new T.InstancedMesh(d.geo, propMat, d.list.length); d.im.castShadow = true; d.im.frustumCulled = false; scene.add(d.im);
    d.list.forEach((q, i) => { const p = { d, i, hx:q.x, hz:q.z, hr:q.ry, x:q.x, y:d.h/2, z:q.z, ex:0, ey:q.ry, ez:0, vx:0, vy:0, vz:0, wx:0, wy:0, wz:0, st:0, t:0 }; props.push(p); setProp(p); }); });
  return { PT, props };
}
