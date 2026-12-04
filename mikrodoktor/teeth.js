'use strict';
// Mikro-Doktor: zęby z kostek cukru (woksele CS = 0,5). Ząb trzonowy TW×TD×TH kostek (8×7×8 w świecie): szkliwo (wierzch), zębina, miazga (różowy nerw w środku),
// plomba miękka (niebieska, przed lampą) i twarda (perłowa). hp komórki 0..1: <1 żółknie (płytka — szczoteczka czyści),
// <.5 brązowieje (próchnica — tylko wiertarka). Buzia zęba (canvas) z minami: happy, worry, ouch, cry, shine.
// makeTooth(i, cx, playable) · toothRebuild(t) · cellPos / cellAt / cellOf · toothHealth(t) · faceTex(mina) · kIdx(k) → [a, b, c]
// wymaga: T, tex (lib/3d/shapes.js), rnd
const CS = .5, TW = 16, TD = 14, TH = 16, TN = TW*TD*TH,       // kostka CS; korona 8 × 7 × 8 w świecie
  TWW = TW*CS, TDW = TD*CS, THW = TH*CS, TY = 1.9, TOP_Y = TY + THW,   // TY: spód korony; pod nią korzeń (nie do ruszenia), grzbiet dziąsła trochę niżej
  TOOTH_P = 9.6, TOOTH_X = [-1.5*TOOTH_P, -.5*TOOTH_P, .5*TOOTH_P, 1.5*TOOTH_P], ROOT_N = 4;
const MAT = { EMPTY: 0, ENAMEL: 1, DENTIN: 2, PULP: 3, SOFT: 4, FILL: 5 };
const tIdx = (a, b, c) => (b*TD + c)*TW + a, kIdx = k => [k % TW, Math.floor(k/(TW*TD)), Math.floor(k/TW) % TD];
function toothShape(a, b, c) {
  if (a < 0 || a >= TW || c < 0 || c >= TD || b >= TH) return false; if (b < 0) return true;
  const dx = (a - 7.5)/8.1, dz = (c - 6.5)/7.1, r2 = dx*dx + dz*dz;
  if (b <= 11) return r2 <= 1.06;
  if (b <= 13) return r2 <= .92 - (b - 12)*.05 && !(a >= 6 && a <= 9 && c >= 5 && c <= 8);
  return r2 <= .8 - (b - 14)*.1 && (a <= 5 || a >= 10) && (c <= 5 || c >= 8);       // 4 guzki na czubku
}
const N6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const sugarTex = tex(64, 64, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { const v = 215 + (rnd()*40 | 0); g.fillStyle = `rgba(${v},${v},${v + 6},${rr(.25, .7)})`; g.fillRect(rnd()*w, rnd()*h, rr(1, 4), rr(1, 4)); }
  for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(255,255,255,.95)'; g.fillRect(rnd()*w, rnd()*h, 2, 2); }
  g.strokeStyle = 'rgba(190,190,200,.6)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2); });
// kostka z fazowanymi krawędziami (mało trójkątów — kostek jest kilka tysięcy); w słabej grafice zwykłe pudełko
function cubeGeo(lite) {
  if (lite) return new T.BoxGeometry(.97, .97, .97);
  const h = .485, b = .1, s = new T.Shape([[-h + b, -h], [h - b, -h], [h, -h + b], [h, h - b], [h - b, h], [-h + b, h], [-h, h - b], [-h, -h + b]].map(([x, y]) => new T.Vector2(x, y)));
  const g = new T.ExtrudeGeometry(s, { depth: 2*h - 2*b, bevelEnabled: true, bevelThickness: b, bevelSize: 0, bevelSegments: 1 }); g.translate(0, 0, -(h - b)); g.computeVertexNormals();
  const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;           // UV „po pudełkowemu”: każda ścianka 0..1 (ramka tekstury na krawędziach)
  for (let i = 0; i < P.count; i++) { const nx = Math.abs(N.getX(i)), ny = Math.abs(N.getY(i)), nz = Math.abs(N.getZ(i)), x = P.getX(i) + .5, y = P.getY(i) + .5, z = P.getZ(i) + .5;
    if (nx >= ny && nx >= nz) U.setXY(i, z, y); else if (ny >= nz) U.setXY(i, x, z); else U.setXY(i, x, y); }
  return g;
}
const COL = { enamel: new T.Color(0xfdfcf6), dentin: new T.Color(0xf3dc9e), pulp: new T.Color(0xff6f92), soft: new T.Color(0x6fd2ff), fill: new T.Color(0xeef8ff),
  plaque: new T.Color(0xe6c34a), root: new T.Color(0xf4e2c4), rot: new T.Color(0x8a5326), rot2: new T.Color(0x4a2a14), gold: new T.Color(0xffd34a) };
let TOOTH_MAT = null;
function makeTooth(i, cx, playable, lite) {
  const t = { i, cx, playable, mat: new Uint8Array(TN), orig: new Uint8Array(TN), hp: new Float32Array(TN), cure: new Float32Array(TN), vr: new Float32Array(TN),
    work: new Uint8Array(TN), shk: new Float32Array(TN), map: new Int32Array(TN), dirty: true, mood: 'happy', moodT: 0, blinkT: rr(1, 4), hurtT: 0, n0: 0, g: new T.Group(), shine: 0 };
  for (let b = 0; b < TH; b++) for (let c = 0; c < TD; c++) for (let a = 0; a < TW; a++) {
    if (!toothShape(a, b, c)) continue; const k = tIdx(a, b, c);
    let outer = false; for (const [dx, dy, dz] of N6) if (!toothShape(a + dx, b + dy, c + dz)) outer = true;
    t.orig[k] = outer ? MAT.ENAMEL : (a >= 6 && a <= 9 && c >= 5 && c <= 8 && b >= 2 && b <= 7) ? MAT.PULP : MAT.DENTIN;
    t.mat[k] = t.orig[k]; t.hp[k] = 1; t.vr[k] = rr(-.035, .035); t.n0++;
  }
  // szkliwo: w pełnej grafice materiał fizyczny z odbiciem otoczenia — białe (zdrowe) kostki i plomby gładkie i lśniące, żółte, brązowe i zębina matowe
  if (!TOOTH_MAT) { TOOTH_MAT = lite ? new T.MeshPhongMaterial({ map: sugarTex, shininess: 70, specular: 0x8a8a8a }) : new T.MeshStandardMaterial({ map: sugarTex, roughness: .2, metalness: 0, envMapIntensity: 1 });
    if (!lite) TOOTH_MAT.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\n#ifdef USE_COLOR\n roughnessFactor = mix(.16, .9, clamp((1. - min(vColor.g, vColor.b)/max(vColor.r, .001))*3.5, 0., 1.));\n#endif'); }; }
  t.mesh = new T.InstancedMesh(cubeGeo(lite), TOOTH_MAT, t.n0); t.mesh.castShadow = !lite; t.mesh.receiveShadow = true; t.mesh.userData.tooth = t;
  t.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); t.mesh.setColorAt(0, COL.enamel); t.mesh.frustumCulled = false;
  t.g.position.set(cx, TY, 0); t.g.add(t.mesh);
  // korzeń: kostki pod koroną (coraz węższe), widać je w dolinach dziąsła
  const roots = []; for (let b = 1; b <= ROOT_N; b++) for (let c = 0; c < TD; c++) for (let a = 0; a < TW; a++) { const dx = (a - 7.5)/8.1, dz = (c - 6.5)/7.1; if (dx*dx + dz*dz <= 1.06 - .09*b && toothShape(a, 0, c)) roots.push([a, -b, c]); }
  const rm = new T.InstancedMesh(t.mesh.geometry, TOOTH_MAT, roots.length); rm.castShadow = !lite; rm.receiveShadow = true;
  roots.forEach(([a, b, c], n) => { _p.set((a - (TW - 1)/2)*CS, (b + .5)*CS, (c - (TD - 1)/2)*CS); _s.setScalar(CS); _m.compose(_p, _q, _s); rm.setMatrixAt(n, _m); rm.setColorAt(n, _c.copy(COL.root).multiplyScalar(1 + b*.04 + rr(-.03, .03))); });
  t.g.add(rm); t.roots = rm;
  // buzia na przedniej ściance
  t.face = new T.Mesh(new T.PlaneGeometry(3.9, 3.3), new T.MeshLambertMaterial({ map: faceTex('happy'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  t.face.position.set(0, 4.1, 3.52); t.face.renderOrder = 2; t.g.add(t.face);
  toothRebuild(t); return t;
}
const cellPos = (t, a, b, c) => ({ x: t.cx + (a - (TW - 1)/2)*CS, y: TY + (b + .5)*CS, z: (c - (TD - 1)/2)*CS });
const cellOf = (t, x, y, z) => ({ a: Math.round((x - t.cx)/CS + (TW - 1)/2), b: Math.floor((y - TY)/CS), c: Math.round(z/CS + (TD - 1)/2) });
function cellAt(t, a, b, c) { if (b < 0) return 9; if (a < 0 || a >= TW || c < 0 || c >= TD || b >= TH) return 0; return t.mat[tIdx(a, b, c)]; }
const _m = new T.Matrix4(), _c = new T.Color(), _s = new T.Vector3(), _q = new T.Quaternion(), _p = new T.Vector3();
function cellColor(t, k) {
  const m = t.mat[k], hp = t.hp[k];
  if (m === MAT.SOFT) _c.copy(COL.soft).lerp(COL.fill, t.cure[k]);
  else if (m === MAT.FILL) _c.copy(COL.fill).lerp(COL.gold, t.shine*.0);
  else { _c.copy(m === MAT.ENAMEL ? COL.enamel : m === MAT.DENTIN ? COL.dentin : COL.pulp);
    if (hp < 1) { if (hp >= .5) _c.lerp(COL.plaque, (1 - hp)*1.5); else _c.lerp(COL.plaque, .75).lerp(hp > .25 ? COL.rot : COL.rot2, hp > .25 ? (.5 - hp)*4 : 1); } }
  const v = 1 + t.vr[k]; _c.r = Math.min(1, _c.r*v); _c.g = Math.min(1, _c.g*v); _c.b = Math.min(1, _c.b*v); return _c;
}
function toothRebuild(t) {
  let n = 0; t.map.fill(-1); t.idx = t.idx || new Int32Array(TN);
  for (let b = 0; b < TH; b++) for (let c = 0; c < TD; c++) for (let a = 0; a < TW; a++) {
    const k = tIdx(a, b, c); if (!t.mat[k]) continue;
    let vis = false; for (const [dx, dy, dz] of N6) if (!cellAt(t, a + dx, b + dy, c + dz)) { vis = true; break; }
    if (!vis) continue;
    const hp = t.mat[k] >= MAT.SOFT ? 1 : t.hp[k], s = (.62 + .38*hp)*CS, j = t.shk[k]*.07;   // nadgryziona kostka maleje; uderzona drży i błyska
    _p.set((a - (TW - 1)/2)*CS + (j ? rr(-j, j) : 0), (b + .5)*CS + (j ? rr(-j, j) : 0), (c - (TD - 1)/2)*CS + (j ? rr(-j, j) : 0)); _s.set(s, s, s); _m.compose(_p, _q, _s);
    t.mesh.setMatrixAt(n, _m); cellColor(t, k); if (j) _c.lerp(COL.rot, t.shk[k]*.35); t.mesh.setColorAt(n, _c); t.idx[n] = k; t.map[k] = n; n++;
  }
  t.mesh.count = n; t.mesh.instanceMatrix.needsUpdate = true; if (t.mesh.instanceColor) t.mesh.instanceColor.needsUpdate = true; t.dirty = false;
}
// zdrowie zęba 0..1 — liczy się głównie to, co widać: szkliwo (zewnętrzna warstwa) waży 1, środek 0,35. Plomba twarda = zdrowa, miękka 80%;
// nadgryziona kostka: żółta (hp .5–1) 60–100%, brązowa (hp < .5) 0–30%; brak kostki = 0. Ubytek liczony ×3 (10% szkliwa mniej → 70%), żeby pasek mówił prawdę o tym, co widać
const HEALTH_K = 3;
function toothHealth(t) { let s = 0, n = 0; for (let k = 0; k < TN; k++) if (t.orig[k]) { const w = t.orig[k] === MAT.ENAMEL ? 1 : .35, m = t.mat[k], hp = t.hp[k];
  n += w; s += w*(m === MAT.FILL ? 1 : m === MAT.SOFT ? .8 : !m ? 0 : hp >= .5 ? .2 + .8*hp : .6*hp); } return Math.max(0, 1 - (1 - s/n)*HEALTH_K); }
function pulpOpen(t) { for (let b = 0; b < TH; b++) for (let c = 0; c < TD; c++) for (let a = 0; a < TW; a++) { const k = tIdx(a, b, c); if (t.mat[k] !== MAT.PULP) continue;
  for (const [dx, dy, dz] of N6) if (!cellAt(t, a + dx, b + dy, c + dz)) return true; } return false; }
// buzia zęba: oczy, brwi, usta, rumieńce; łzy przy „cry”, gwiazdki przy „shine”; „blink” — zamknięte oczy
const FACES = {};
function faceTex(mood) {
  if (FACES[mood]) return FACES[mood];
  const t = tex(256, 216, (g, w, h) => {
    g.lineCap = 'round'; g.lineJoin = 'round'; const ink = '#3a2418';
    g.fillStyle = 'rgba(255,130,150,.55)'; for (const x of [52, 204]) { g.beginPath(); g.ellipse(x, 128, 26, 15, 0, 0, TAU); g.fill(); }
    const eye = (x, closed) => {
      if (closed || mood === 'shine') { g.strokeStyle = ink; g.lineWidth = 10; g.beginPath(); g.arc(x, 88, 24, PI*1.15, PI*1.85); g.stroke(); return; }
      if (mood === 'ouch') { g.strokeStyle = ink; g.lineWidth = 10; g.beginPath(); const s = x < 128 ? 1 : -1; g.moveTo(x - 22*s, 66); g.lineTo(x + 16*s, 84); g.lineTo(x - 22*s, 102); g.stroke(); return; }
      g.fillStyle = '#fff'; g.strokeStyle = ink; g.lineWidth = 6; g.beginPath(); g.ellipse(x, 84, 27, 33, 0, 0, TAU); g.fill(); g.stroke();
      const py = mood === 'worry' || mood === 'cry' ? 92 : 88; g.fillStyle = '#2a1a10'; g.beginPath(); g.ellipse(x + (x < 128 ? 4 : -4), py, 15, 18, 0, 0, TAU); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x + (x < 128 ? -1 : -9), py - 8, 6, 0, TAU); g.fill();
    };
    eye(78, mood === 'blink'); eye(178, mood === 'blink');
    g.strokeStyle = ink; g.lineWidth = 8;
    if (mood === 'worry' || mood === 'cry') { g.beginPath(); g.moveTo(52, 44); g.lineTo(96, 36); g.moveTo(204, 44); g.lineTo(160, 36); g.stroke(); }
    if (mood === 'ouch') { g.beginPath(); g.moveTo(54, 34); g.lineTo(98, 48); g.moveTo(202, 34); g.lineTo(158, 48); g.stroke(); }
    g.lineWidth = 9;
    if (mood === 'happy' || mood === 'blink') { g.beginPath(); g.arc(128, 136, 40, PI*.15, PI*.85); g.stroke(); }
    else if (mood === 'shine') { g.fillStyle = '#7a2a2a'; g.beginPath(); g.arc(128, 132, 44, 0, PI); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#ff8a9a'; g.beginPath(); g.ellipse(128, 160, 20, 10, 0, 0, TAU); g.fill();
      g.fillStyle = '#ffe14a'; for (const [x, y, s] of [[22, 30, 16], [234, 40, 13], [232, 190, 10]]) { g.beginPath(); for (let k = 0; k < 8; k++) { const r = k % 2 ? s*.35 : s, a = k*PI/4; g.lineTo(x + Math.cos(a)*r, y + Math.sin(a)*r); } g.fill(); } }
    else if (mood === 'worry') { g.beginPath(); g.moveTo(96, 156); g.quadraticCurveTo(112, 144, 128, 156); g.quadraticCurveTo(144, 168, 160, 156); g.stroke(); }
    else if (mood === 'ouch') { g.fillStyle = '#7a2a2a'; g.beginPath(); g.ellipse(128, 160, 26, 22, 0, 0, TAU); g.fill(); g.stroke(); }
    else if (mood === 'cry') { g.beginPath(); g.arc(128, 186, 36, PI*1.2, PI*1.8); g.stroke(); g.fillStyle = 'rgba(90,190,255,.9)';
      for (const x of [70, 186]) { g.beginPath(); g.moveTo(x, 112); g.quadraticCurveTo(x - 12, 150, x, 168); g.quadraticCurveTo(x + 12, 150, x, 112); g.fill(); } }
  });
  t.wrapS = t.wrapT = T.ClampToEdgeWrapping; FACES[mood] = t; return t;
}
function setMood(t, mood) { if (t.moodShown === mood) return; t.moodShown = mood; t.face.material.map = faceTex(mood); t.face.material.needsUpdate = true; }
