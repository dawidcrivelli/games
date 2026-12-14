'use strict';
// Mikro-Doktor: Brzuszek — jelito jako rura 3D: krzywa trasy, ramki „bez skręcania” (góra = najbliżej pionu świata, podłoga jelita zawsze na dole),
// ściany z fałdami (przełyk / żołądek / jelito cienkie / grube), mokra tkanka z naczyniami, pulsowanie i fale perystaltyki w shaderze,
// strumień cieczy na dnie, kosmki (InstancedMesh na kawałek trasy), zwieracz-tęczówka na końcu.
// gutBuild(D, lite) → GUT (scene.add(GUT.g)); gutFrame(s) → { p, t, u, r } (środek, styczna, góra, prawo); gutAt(s, kąt, odWściany, out) → punkt;
// gutR(s) → promień do zabawy (z falami); gutUpdate(time, dt) — co klatkę; GUT.waves — położenia fal (s), GUT.gate.open 0..1.
// Kąt: 0 = dno, +π/2 = prawa ściana, π = sufit.
// wymaga: lib/3d/three.js, tex (lib/3d/shapes.js), rnd / rr / seed (lib/common/random.js), clamp (lib/common/math.js)

let GUT = null;
const GUT_DS = .6;          // co ile jednostek pierścień ściany

// ---------- tekstury tkanki (wspólne dla poziomów, barwione kolorem materiału i wierzchołków) ----------
function tissueTex(cols, size) {
  return tex(size, size, (g, w, h) => {
    g.fillStyle = cols[0]; g.fillRect(0, 0, w, h);
    const wrap = (fn) => { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) fn(dx, dy); };
    // plamy (miękkie, kafelkowane)
    for (let i = 0; i < 70; i++) { const x = rnd()*w, y = rnd()*h, r = rr(14, 60)*size/512, c = rnd() < .5 ? cols[1] : '#ffffff';
      wrap((dx, dy) => { const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); gr.addColorStop(0, c + (c === '#ffffff' ? '22' : '44')); gr.addColorStop(1, c + '00'); g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, 2*r, 2*r); }); }
    // naczynia krwionośne: rozgałęzione, coraz cieńsze
    const vessel = (x, y, a, wdt, len, depth) => {
      let px = x, py = y; g.lineCap = 'round';
      for (let k = 0; k < len; k++) { a += rr(-.35, .35); const nx = px + Math.cos(a)*6*size/512, ny = py + Math.sin(a)*6*size/512;
        g.strokeStyle = cols[2] + (depth ? 'a0' : 'd0'); g.lineWidth = wdt*(1 - k/len*.6);
        wrap((dx, dy) => { g.beginPath(); g.moveTo(px + dx, py + dy); g.lineTo(nx + dx, ny + dy); g.stroke(); });
        px = nx; py = ny; if (depth < 3 && rnd() < .07) vessel(px, py, a + rr(-1.2, 1.2), wdt*.62, len*.6 | 0, depth + 1); }
    };
    for (let i = 0; i < 7; i++) vessel(rnd()*w, rnd()*h, rnd()*TAU, rr(2.4, 4.2)*size/512, 40, 0);
    // drobne kropki (gruczoły)
    g.fillStyle = cols[1] + '55'; for (let i = 0; i < 500; i++) { g.beginPath(); g.arc(rnd()*w, rnd()*h, rr(.6, 1.8)*size/512, 0, TAU); g.fill(); }
  });
}
// mapa normalnych z pola wysokości (komórki i grudki) — kafelkowana
function bumpTex(size, cells) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), H = new Float32Array(size*size);
  const pts = []; for (let i = 0; i < cells; i++) pts.push([rnd()*size, rnd()*size, rr(.6, 1.2)]);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { let d1 = 1e9, d2 = 1e9;
    for (const p of pts) { let dx = Math.abs(x - p[0]), dy = Math.abs(y - p[1]); dx = Math.min(dx, size - dx); dy = Math.min(dy, size - dy); const d = (dx*dx + dy*dy)*p[2]; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    H[y*size + x] = Math.sqrt(d2) - Math.sqrt(d1) + Math.sin(x*.21)*Math.sin(y*.17)*.6; }
  const im = g.createImageData(size, size), k = 1.6;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const h = (xx, yy) => H[((yy + size) % size)*size + (xx + size) % size], nx = (h(x - 1, y) - h(x + 1, y))*k*.1, ny = (h(x, y - 1) - h(x, y + 1))*k*.1, l = Math.hypot(nx, ny, 1), o = (y*size + x)*4;
    im.data[o] = (nx/l*.5 + .5)*255; im.data[o + 1] = (ny/l*.5 + .5)*255; im.data[o + 2] = (1/l*.5 + .5)*255; im.data[o + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
function ripplesTex(size) {      // fale na cieczy (mapa normalnych)
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), im = g.createImageData(size, size);
  const f = (x, y) => Math.sin((x + Math.sin(y*TAU/size*2)*9)*TAU/size*3) + Math.sin((y*1.3 + x*.4)*TAU/size*2)*.8 + Math.sin((x - y)*TAU/size*5)*.35;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const nx = (f(x - 1, y) - f(x + 1, y))*1.4, ny = (f(x, y - 1) - f(x, y + 1))*1.4, l = Math.hypot(nx, ny, 1), o = (y*size + x)*4;
    im.data[o] = (nx/l*.5 + .5)*255; im.data[o + 1] = (ny/l*.5 + .5)*255; im.data[o + 2] = (1/l*.5 + .5)*255; im.data[o + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}

// ---------- kształt ----------
function gutPath(D, lv) {
  seed = 4100 + lv*977; const step = 26, n = Math.ceil(D.len/step) + 2, pts = [new T.Vector3()];
  let yaw = 0, pitch = D.slope, p = new T.Vector3(); const turns = (D.corners || []).map(f => Math.round(f*n));
  for (let i = 1; i < n; i++) {
    if (i > 2) yaw += rr(-1, 1)*D.wind*.55; if (turns.includes(i)) yaw += (rnd() < .5 ? -1 : 1)*1.2;
    pitch = clamp(D.slope + rr(-.18, .18)*(D.wind + .2), -.75, .45);
    const dir = new T.Vector3(Math.sin(yaw)*Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw)*Math.cos(pitch));
    p = p.clone().addScaledVector(dir, step); pts.push(p);
  }
  return new T.CatmullRomCurve3(pts, false, 'centripetal', .5);
}
const smooth = (a, b, x) => { const t = clamp((x - a)/(b - a), 0, 1); return t*t*(3 - 2*t); };
// promień bazowy (bez fałd): poszerzenie żołądka, zwężenie przy zwieraczu na końcu
function baseR(D, L, s) {
  let R = D.R + ((D.R1 || D.R) - D.R)*smooth(0, 1, s/L);      // R1: promień na końcu (oskrzeliki zbiegają się w coraz szersze rury)
  if (D.bulge) { const [a, b, Rm] = D.bulge, f = s/L; R += (Rm - D.R)*smooth(a - .1, a + .08, f)*(1 - smooth(b - .08, b + .1, f)); }
  const e = L - s, n0 = D.end === 'sneeze' ? .75 : .55; if (e < 30 && D.end !== 'open') R *= n0 + (1 - n0)*smooth(4, 30, e);      // nos: dziurka węższa, ale łódź się mieści
  return R;
}
// fałdy: mnożnik promienia i „jasność grzbietu” (do kolorów wierzchołków: doliny ciemniejsze)
function foldAt(D, s, th) {
  let k = 1, ridge = 0;
  if (D.fold === 'long') { ridge = Math.pow(.5 + .5*Math.cos(7*th + Math.sin(s*.05)*.6), 4); k -= .13*ridge; }
  else if (D.fold === 'rugae') { ridge = Math.pow(.5 + .5*Math.cos(10*th + Math.sin(s*.11)*1.4 + Math.sin(s*.037)*2), 5); k -= .08*ridge; }
  else if (D.fold === 'plicae') { ridge = Math.pow(.5 + .5*Math.cos(s*TAU/3.4 + Math.sin(th*2 + s*.02)*.9), 7); k -= .2*ridge; }
  else if (D.fold === 'haustra') { const ph = s*TAU/10, sac = .5 - .5*Math.cos(ph); ridge = Math.pow(1 - sac, 6); const tn = Math.pow(.5 + .5*Math.cos(3*th + .5), 14);
    k += .14*sac - .2*ridge - .07*tn; ridge = Math.max(ridge, tn); }
  else if (D.fold === 'sacs') { const n = Math.max(5, Math.round(TAU*D.R/4.2)), u = s/4.2 + Math.sin(th*3)*.3, v = th*n/TAU + Math.floor(u)*.5;      // pęcherzyki: kieszonki jak kiść winogron, cienkie przegrody
    const cell = Math.pow((.5 - .5*Math.cos(u*TAU))*(.5 - .5*Math.cos(v*TAU)), .45); ridge = Math.pow(1 - cell, 3); k += .17*cell - .03; }
  else if (D.fold === 'rings') { const back = smooth(.55, .95, Math.abs(Math.cos(th*.5)));      // tchawica: podkowy chrząstki co 3,6, z tyłu (u góry) przerwa — gładka błona
    ridge = Math.pow(.5 + .5*Math.cos(s*TAU/3.6 + Math.sin(th*1.5)*.25), 5)*(1 - back); k -= .1*ridge - .02*back; }
  else if (D.fold === 'nasal') { ridge = Math.pow(.5 + .5*Math.cos(5*th + Math.sin(s*.07)*1.2), 3)*.7 + Math.pow(.5 + .5*Math.sin(s*.9 + th*7)*Math.sin(s*.23 - th*3), 6)*.5; k -= .07*ridge; }      // nos: miękkie podłużne wały i grudki śluzówki
  k += .025*Math.sin(th*13 + s*.7)*Math.sin(s*.31 + th*5);
  return [k, ridge];
}

function gutBuild(D, lv, lite) {
  if (GUT) { GUT.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); GUT.g.parent && GUT.g.parent.remove(GUT.g); }
  const curve = gutPath(D, lv), L = curve.getLength(), N = Math.round(L/GUT_DS); curve.arcLengthDivisions = N*2;
  const P = curve.getSpacedPoints(N), Tn = [], U = [], Rt = [], RB = new Float32Array(N + 1), Y = new T.Vector3(0, 1, 0);
  for (let i = 0; i <= N; i++) { const t = P[Math.min(N, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(), u = Y.clone().addScaledVector(t, -t.dot(Y)).normalize();
    Tn.push(t); U.push(u); Rt.push(new T.Vector3().crossVectors(t, u)); RB[i] = baseR(D, L, i*GUT_DS); }
  const G = GUT = { D, L, N, P, Tn, U, Rt, RB, g: new T.Group(), waves: [-99, -99, -99, -99], time: 0, mats: [], gate: null };
  const SEG = lite ? 36 : 72, CH = Math.round(60/GUT_DS);
  seed = 777 + lv*31;
  // --- ściana: jedna wielka siatka (normalne liczone razem → bez szwów), potem kawałki co 60 jednostek (osobne obcinanie poza kadrem)
  const nv = (N + 1)*(SEG + 1), pos = new Float32Array(nv*3), uv = new Float32Array(nv*2), col = new Float32Array(nv*3), sr = new Float32Array(nv*2);
  const cA = new T.Color(D.wall[0]), cB = new T.Color(D.wall[1]), tmp = new T.Color();
  for (let i = 0; i <= N; i++) { const s = i*GUT_DS, c = P[i], u = U[i], r = Rt[i];
    for (let j = 0; j <= SEG; j++) { const th = j/SEG*TAU, [k, ridge] = foldAt(D, s, th), R = RB[i]*k, o = i*(SEG + 1) + j, cs = Math.cos(th), sn = Math.sin(th);
      pos[o*3] = c.x + (-u.x*cs + r.x*sn)*R; pos[o*3 + 1] = c.y + (-u.y*cs + r.y*sn)*R; pos[o*3 + 2] = c.z + (-u.z*cs + r.z*sn)*R;
      uv[o*2] = j/SEG*Math.max(3, Math.round(RB[i]*TAU/9)); uv[o*2 + 1] = s/9;
      tmp.copy(cB).lerp(cA, .35 + .65*ridge); const ao = .62 + .38*k*k; col[o*3] = tmp.r*ao; col[o*3 + 1] = tmp.g*ao; col[o*3 + 2] = tmp.b*ao;
      sr[o*2] = s; sr[o*2 + 1] = R; } }
  const idx = []; for (let i = 0; i < N; i++) for (let j = 0; j < SEG; j++) { const a = i*(SEG + 1) + j, b = a + SEG + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const full = new T.BufferGeometry(); full.setAttribute('position', new T.BufferAttribute(pos, 3)); full.setIndex(idx); full.computeVertexNormals();
  const nrm = full.attributes.normal.array;
  { const o = (5*(SEG + 1))*3, c = P[5]; if (nrm[o]*(c.x - pos[o]) + nrm[o + 1]*(c.y - pos[o + 1]) + nrm[o + 2]*(c.z - pos[o + 2]) < 0) { for (let i = 0; i < nrm.length; i++) nrm[i] = -nrm[i]; for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } } }
  full.dispose();
  const wallMat = lite ? new T.MeshLambertMaterial({ map: tissueTex(D.wall, 256), vertexColors: true })
    : new T.MeshPhysicalMaterial({ map: tissueTex(D.wall, 512), normalMap: bumpTex(128, 40), normalScale: new T.Vector2(.9, .9), roughness: D.rough, metalness: 0, clearcoat: .5, clearcoatRoughness: .35, vertexColors: true });
  wallShader(wallMat, D);
  for (let i0 = 0; i0 < N; i0 += CH) { const i1 = Math.min(N, i0 + CH), v0 = i0*(SEG + 1), v1 = (i1 + 1)*(SEG + 1), geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos.slice(v0*3, v1*3), 3)); geo.setAttribute('normal', new T.BufferAttribute(nrm.slice(v0*3, v1*3), 3));
    geo.setAttribute('uv', new T.BufferAttribute(uv.slice(v0*2, v1*2), 2)); geo.setAttribute('color', new T.BufferAttribute(col.slice(v0*3, v1*3), 3)); geo.setAttribute('aSR', new T.BufferAttribute(sr.slice(v0*2, v1*2), 2));
    geo.setIndex(idx.slice(i0*SEG*6, i1*SEG*6).map(v => v - v0)); geo.computeBoundingSphere(); geo.boundingSphere.radius += 3;
    const m = new T.Mesh(geo, wallMat); m.receiveShadow = !lite; G.g.add(m); }
  G.wallMat = wallMat;
  // --- strumień cieczy na dnie
  if (D.liquid) { const LC = 10, lv2 = (N + 1)*(LC + 1), lp = new Float32Array(lv2*3), lu = new Float32Array(lv2*2), le = new Float32Array(lv2), li = [];
    for (let i = 0; i <= N; i++) { const R = RB[i]*.93, Rl = Math.max(.5, RB[i]*(FOLD_MIN[D.fold] || .9) - (D.villi ? 1.15 : 0) - SUB_R - .1 + (D.liquid.acid ? .1 : .45)), h = R - Rl, w = Math.sqrt(Math.max(0, R*R - Rl*Rl)), c = P[i], u = U[i], r = Rt[i];
      for (let j = 0; j <= LC; j++) { const x = (j/LC*2 - 1)*w, o = i*(LC + 1) + j; lp[o*3] = c.x - u.x*(R - h) + r.x*x; lp[o*3 + 1] = c.y - u.y*(R - h) + r.y*x; lp[o*3 + 2] = c.z - u.z*(R - h) + r.z*x; lu[o*2] = x/4; lu[o*2 + 1] = i*GUT_DS/4; le[o] = 1 - Math.abs(j/LC*2 - 1); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < LC; j++) { const a = i*(LC + 1) + j, b = a + LC + 1; li.push(a, b, a + 1, b, b + 1, a + 1); }
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.BufferAttribute(lp, 3)); lg.setAttribute('uv', new T.BufferAttribute(lu, 2)); lg.setAttribute('aEdge', new T.BufferAttribute(le, 1)); lg.setIndex(li); lg.computeVertexNormals();
    { const n0 = lg.attributes.normal; if (n0.getX(LC*3)*U[3].x + n0.getY(LC*3)*U[3].y + n0.getZ(LC*3)*U[3].z < 0) { for (let i = 0; i < n0.array.length; i++) n0.array[i] = -n0.array[i]; } }
    const lc = new T.Color(D.liquid.c), rip = lite ? null : ripplesTex(128);
    const lm = new T.MeshPhysicalMaterial({ color: lc, emissive: lc.clone().multiplyScalar(Math.max(.22, D.liquid.glow)), roughness: .25, metalness: 0, clearcoat: 1, clearcoatRoughness: .05, transparent: true, opacity: D.liquid.a, normalMap: rip, normalScale: new T.Vector2(.6, .6), depthWrite: false, side: T.DoubleSide });
    // brzegi cieczy przezroczyste — miękkie przejście w fałdy ściany zamiast ostrej, płaskiej krawędzi
    lm.onBeforeCompile = sh => { sh.vertexShader = 'attribute float aEdge;\nvarying float vEdge;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge = aEdge;');
      sh.fragmentShader = 'varying float vEdge;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', 'gl_FragColor.a *= smoothstep(0.0, 0.55, vEdge);\n#include <dithering_fragment>'); };
    const liq = new T.Mesh(lg, lm); liq.renderOrder = 2; liq.frustumCulled = false; G.g.add(liq); G.liq = lm; G.rip = rip; }
  // --- kosmki (jelito cienkie): po jednej InstancedMesh na kawałek trasy
  if (D.villi) { const vg = villusGeo(lite), vm = new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .55, metalness: 0, emissive: 0x1a0404 }); villusShader(vm);
    const per = lite ? 170 : 870, m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(), up = new T.Vector3(0, 1, 0), pp = new T.Vector3(), dir = new T.Vector3();
    for (let i0 = 20; i0 < N - 40; i0 += CH) { const im = new T.InstancedMesh(vg, vm, per); let n = 0;
      for (let k = 0; k < per; k++) { const i = Math.min(N - 1, i0 + Math.floor(rnd()*CH)), th = rnd()*TAU, s = i*GUT_DS, [kf] = foldAt(D, s, th), R = RB[i]*kf;
        if (Math.abs(Math.cos(th)) > .93 && rnd() < .7) continue;          // dno pod cieczą — mniej
        dir.copy(U[i]).multiplyScalar(-Math.cos(th)).addScaledVector(Rt[i], Math.sin(th)); pp.copy(P[i]).addScaledVector(dir, R*.995);
        q.setFromUnitVectors(up, dir.clone().negate()); const z = rr(.7, 1.05); sc.set(z, z*rr(.7, 1.05), z);
        m4.compose(pp, q, sc); im.setMatrixAt(n++, m4); }
      im.count = n; im.instanceMatrix.needsUpdate = true; im.geometry.computeBoundingSphere();
      const c0 = P[Math.min(N, i0 + CH/2 | 0)]; im.frustumCulled = false; im.userData.c = c0; G.g.add(im); (G.villi = G.villi || []).push(im); } }
  // --- rzęski (drogi oddechowe): gęsty, niski dywan cienkich włosków; fala biegnie wzdłuż rury (ciliaShader)
  if (D.cilia) { const cg = ciliumGeo(D, lite), cm = new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .6, metalness: 0 }); ciliaShader(cm);
    const per = lite ? 900 : 4000, m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(), up = new T.Vector3(0, 1, 0), pp = new T.Vector3(), dir = new T.Vector3();
    for (let i0 = 10; i0 < N - 30; i0 += CH) { const im = new T.InstancedMesh(cg, cm, per); let n = 0;
      for (let k = 0; k < per; k++) { const i = Math.min(N - 1, i0 + Math.floor(rnd()*CH)), th = rnd()*TAU, s = i*GUT_DS, [kf] = foldAt(D, s, th), R = RB[i]*kf;
        dir.copy(U[i]).multiplyScalar(-Math.cos(th)).addScaledVector(Rt[i], Math.sin(th)); pp.copy(P[i]).addScaledVector(dir, R*.995);
        q.setFromUnitVectors(up, dir.clone().negate()); const z = rr(.75, 1.2); sc.set(z, z*rr(.8, 1.1), z); m4.compose(pp, q, sc); im.setMatrixAt(n++, m4); }
      im.count = n; im.instanceMatrix.needsUpdate = true; const c0 = P[Math.min(N, i0 + CH/2 | 0)]; im.frustumCulled = false; im.userData.c = c0; G.g.add(im); (G.villi = G.villi || []).push(im); } }
  // --- wloty bocznych oskrzelików (branches: co ile): ciemna dziura z wałem w kolorze ściany, płasko na ścianie — tylko wygląd, nic nie zagradza
  if (D.branches) { const hm = new T.MeshBasicMaterial({ color: new T.Color(D.fog).multiplyScalar(.6) }), rm = new T.MeshStandardMaterial({ color: new T.Color(D.wall[1]), roughness: .4 }), hg = new T.CircleGeometry(1, 24), rg = new T.TorusGeometry(1, .16, 8, 28), nz = new T.Vector3(0, 0, 1), dir = new T.Vector3();
    for (let s = 30; s < L - 30; s += D.branches*rr(.8, 1.2)) { const i = Math.round(s/GUT_DS), th = rr(.75, 2.4)*(rnd() < .5 ? -1 : 1), [kf] = foldAt(D, s, th), R = RB[i]*kf*.985, sz = rr(.9, 1.4)*RB[i]/5;
      dir.copy(U[i]).multiplyScalar(-Math.cos(th)).addScaledVector(Rt[i], Math.sin(th)); const grp = new T.Group(); grp.position.copy(P[i]).addScaledVector(dir, R); grp.quaternion.setFromUnitVectors(nz, dir.clone().negate());
      const h = new T.Mesh(hg, hm); h.scale.set(sz, sz*1.3, 1); grp.add(h); const r = new T.Mesh(rg, rm); r.scale.set(sz, sz*1.3, sz); grp.add(r); G.g.add(grp); } }
  // --- włoski w nosie (hairs: ostatnie jednostki): grube, ciemne; rozchylają się przed łodzią, kamerą i stworami (hairShader, pozycje w GUT.hairP)
  if (D.hairs) { const hg = hairGeo(lite), hm = new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .5, metalness: 0 }); hairShader(hm); G.hairMat = hm; G.hairP = []; for (let k = 0; k < 8; k++) G.hairP.push(new T.Vector4(0, -9999, 0, 0));
    const n = lite ? 450 : 1100, s0 = L - D.hairs, im = new T.InstancedMesh(hg, hm, n), m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(), up = new T.Vector3(0, 1, 0), pp = new T.Vector3(), dir = new T.Vector3();
    for (let k = 0; k < n; k++) { const s = s0 + Math.sqrt(rnd())*(D.hairs - 3), i = Math.min(N - 1, Math.round(s/GUT_DS)), th = rnd()*TAU, [kf] = foldAt(D, s, th), R = RB[i]*kf, f = smooth(s0, s0 + 40, s);      // gęściej i dłużej bliżej dziurki
      dir.copy(U[i]).multiplyScalar(-Math.cos(th)).addScaledVector(Rt[i], Math.sin(th)); pp.copy(P[i]).addScaledVector(dir, R*.99);
      q.setFromUnitVectors(up, dir.clone().negate().addScaledVector(Tn[i], .9).normalize()).multiply(new T.Quaternion().setFromAxisAngle(up, rnd()*TAU)); const len = rr(.7, 1.6)*(.45 + .55*f), w = rr(.8, 1.3); sc.set(w, len, w); m4.compose(pp, q, sc); im.setMatrixAt(k, m4); }      // pochylone w stronę wyjścia
    im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; G.g.add(im); }
  // --- światło dnia na końcu nosa (end: 'sneeze'): jasna dziurka
  if (D.end === 'sneeze') { const F = gutFrame(L - .4), R = baseR(D, L, L - .4), grp = new T.Group(), c = new T.Mesh(new T.CircleGeometry(R*1.05, 40), new T.MeshBasicMaterial({ color: 0xfff6e8, fog: false }));
    grp.add(c); const h = new T.Mesh(new T.CircleGeometry(R*1.6, 40), new T.MeshBasicMaterial({ color: 0xfff0d8, fog: false, transparent: true, opacity: .35, depthWrite: false })); h.position.z = .2; grp.add(h);
    grp.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(F.r, F.u, F.t.clone().negate())); grp.position.copy(F.p); G.g.add(grp); }
  // --- ostroga tchawicy na końcu: klin dzieli rurę na dwa oskrzela (ciemne wloty po bokach)
  if (D.end === 'carina') { const sC = L - 5, F = gutFrame(sC), R = baseR(D, L, sC), grp = new T.Group(), pm = new T.MeshPhysicalMaterial({ color: new T.Color(D.wall[0]), roughness: .35, clearcoat: .6, clearcoatRoughness: .3 });
    const w = new T.Mesh(new T.SphereGeometry(1, 24, 16), pm); w.scale.set(R*.3, R*1.05, 4.5); w.position.z = 2.5; grp.add(w);
    const hm = new T.MeshBasicMaterial({ color: new T.Color(D.fog).multiplyScalar(.5) }); for (const sx of [-1, 1]) { const h = new T.Mesh(new T.CircleGeometry(R*.5, 28), hm); h.scale.y = 1.25; h.position.set(sx*R*.52, 0, -1.5); h.rotation.y = 0; grp.add(h); }
    grp.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(F.r, F.u, F.t.clone().negate())); grp.position.copy(F.p); G.g.add(grp); G.carina = { s: sC }; }
  // --- zwieracz na końcu: tęczówka z mięsistych płatków
  if (D.end === 'gate' || D.end === 'out') { const sG = L - 13, F = gutFrame(sG), R = baseR(D, L, sG)*1.02, grp = new T.Group(), pm = new T.MeshPhysicalMaterial({ color: new T.Color(D.wall[1]).lerp(new T.Color(D.wall[0]), .4), roughness: .3, clearcoat: 1, clearcoatRoughness: .2 });
    const np = D.glottis ? 2 : 9, petals = []; for (let k = 0; k < np; k++) { const a = D.glottis ? PI/2 + k*PI : k/9*TAU, piv = new T.Group(); piv.rotation.z = a; const arm = new T.Group(); arm.position.y = R; piv.add(arm);      // glottis: krtań — dwie struny głosowe (fałdy z boków) zamiast tęczówki
      const pet = new T.Mesh(new T.SphereGeometry(1, 16, 12), pm); if (D.glottis) { pet.scale.set(R*1.05, R*.56, R*.3); pet.position.y = -R*.5; } else { pet.scale.set(R*.42, R*.62, R*.28); pet.position.y = -R*.55; } arm.add(pet); grp.add(piv); petals.push(arm); }
    const m = new T.Matrix4().makeBasis(F.r, F.u, F.t.clone().negate()); grp.quaternion.setFromRotationMatrix(m); grp.position.copy(F.p); G.g.add(grp);
    G.gate = { s: sG, g: grp, petals, open: 0, R }; }
  return G;
}
// kosmek: smukły, u nasady ciemniejszy, czubek jaśniejszy i lekko przezroczysty w kolorze (kolory wierzchołków) — razem aksamitny dywan, nie palce
function villusGeo(lite) {
  const seg = lite ? 5 : 6, c = new T.CylinderGeometry(.1, .2, 1.1, seg, 4, true); c.translate(0, .55, 0);
  const t = new T.SphereGeometry(.1, seg, 3, 0, TAU, 0, PI/2); t.scale(1, 1.6, 1); t.translate(0, 1.1, 0);
  const g = mergeGeos([c.toNonIndexed(), t.toNonIndexed()]), p = g.attributes.position, col = new Float32Array(p.count*3), a = new T.Color(0x9a3a40), b = new T.Color(0xffd8c0), k = new T.Color();
  for (let i = 0; i < p.count; i++) { k.copy(a).lerp(b, clamp(p.getY(i)/1.25, 0, 1)); col[i*3] = k.r; col[i*3 + 1] = k.g; col[i*3 + 2] = k.b; }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); return g;
}
// rzęska: cienki włosek (u nasady kolor ściany, czubek jasny); ciliaShader — fala metachroniczna: wszystkie bije w stronę gardła, faza biegnie wzdłuż rury
function ciliumGeo(D, lite) {
  const g = new T.CylinderGeometry(.02, .045, .32, lite ? 3 : 4, 3, true); g.translate(0, .16, 0); const p = g.attributes.position, col = new Float32Array(p.count*3), a = new T.Color(D.wall[1]), b = new T.Color(0xffffff), k = new T.Color();
  for (let i = 0; i < p.count; i++) { k.copy(a).lerp(b, clamp(p.getY(i)/.32, 0, 1)*.8); col[i*3] = k.r; col[i*3 + 1] = k.g; col[i*3 + 2] = k.b; }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); return g;
}
function ciliaShader(m) {
  m.onBeforeCompile = sh => { sh.uniforms.uTime = { value: 0 }; m.userData.sh = sh;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      float ph = dot(instanceMatrix[3].xyz, vec3(.9, .5, .7));
      #else
      float ph = 0.;
      #endif
      float bend = position.y*position.y*3.; transformed.z += sin(uTime*5. + ph)*bend; transformed.x += cos(uTime*3.1 + ph*.7)*bend*.25;`); };
}
// włosek w nosie: wysokość 1 (długość w skali instancji), u nasady kolor skóry, dalej ciemny, czubek jaśniejszy
function hairGeo(lite) {
  const g = new T.CylinderGeometry(.018, .05, 1, lite ? 4 : 6, 8, true); g.translate(0, .5, 0); const p = g.attributes.position, col = new Float32Array(p.count*3), a = new T.Color(0x5a4030), b = new T.Color(0xc8a078), k = new T.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + y*y*.28); k.copy(a).lerp(b, Math.pow(y, 1.5)); col[i*3] = k.r; col[i*3 + 1] = k.g; col[i*3 + 2] = k.b; }      // wygięty łuk, czubek jasny
  g.setAttribute('color', new T.BufferAttribute(col, 3)); return g;
}
// włoski kołyszą się i rozchylają: każdy punkt w promieniu uP[i].w od uP[i].xyz odsuwa się (bardziej przy czubku) — nic nie przenika przez łódź, kamerę ani stwory
function hairShader(m) {
  m.onBeforeCompile = sh => { sh.uniforms.uTime = { value: 0 }; sh.uniforms.uP = { value: GUT.hairP }; m.userData.sh = sh;
    sh.vertexShader = 'uniform float uTime; uniform vec4 uP[8];\n' + sh.vertexShader.replace('#include <project_vertex>', `
      vec4 wp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
      wp = instanceMatrix*wp;
      #endif
      wp = modelMatrix*wp; float hh = position.y*position.y;
      wp.x += sin(uTime*1.3 + wp.z*.4)*.12*hh; wp.y += cos(uTime*1.1 + wp.x*.3)*.08*hh;
      for (int i = 0; i < 8; i++) { vec3 dv = wp.xyz - uP[i].xyz; float dl = length(dv); if (dl < uP[i].w && dl > 1e-3) wp.xyz += dv/dl*(uP[i].w - dl)*smoothstep(0., .35, position.y); }
      vec4 mvPosition = viewMatrix*wp; gl_Position = projectionMatrix*mvPosition;`); };
}
function villusShader(m) {
  m.onBeforeCompile = sh => { sh.uniforms.uTime = { value: 0 }; m.userData.sh = sh;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      float ph = dot(instanceMatrix[3].xyz, vec3(.31, .17, .23));
      #else
      float ph = 0.;
      #endif
      float bend = position.y*position.y*.16; transformed.x += sin(uTime*2.1 + ph)*bend; transformed.z += cos(uTime*1.7 + ph*1.3)*bend*.7;`); };
}
// ściana: pulsowanie, fale perystaltyki (zaciśnięcie), poświata podpowierzchniowa na krawędziach (jak przez skórę)
function wallShader(m, D) {
  m.onBeforeCompile = sh => { sh.uniforms.uTime = { value: 0 }; sh.uniforms.uWaves = { value: new T.Vector4(-99, -99, -99, -99) }; sh.uniforms.uSss = { value: new T.Color(D.sss) }; sh.uniforms.uBreath = { value: 0 }; m.userData.sh = sh;
    sh.vertexShader = 'uniform float uTime; uniform float uBreath; uniform vec4 uWaves; attribute vec2 aSR;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 dw = (vec4(aSR.x) - uWaves)/5.5; vec4 ew = exp(-dw*dw); float sq = (ew.x + ew.y + ew.z + ew.w)*.42;
      float wob = sin(aSR.x*.33 - uTime*1.7)*.035 + sin(aSR.x*.9 + uTime*2.6 + position.y*.2)*.012;
      transformed += objectNormal*aSR.y*(sq + wob - uBreath);`);      // uBreath: drogi oddechowe poszerzają się przy wdechu
    sh.fragmentShader = 'uniform vec3 uSss;\n' + sh.fragmentShader.replace('#include <output_fragment>', `
      float fr = 1. - abs(dot(normalize(vViewPosition), normal)); outgoingLight += uSss*(pow(fr, 2.5)*.32 + .035);
      #include <output_fragment>`); };
}
// ramka w miejscu s (interpolacja między pierścieniami) — zwraca wspólny obiekt (kopiuj, jeśli trzeba trzymać)
const _F = { p: new T.Vector3(), t: new T.Vector3(), u: new T.Vector3(), r: new T.Vector3(), R: 1, s: 0 };
function gutFrame(s, out) {
  const G = GUT, o = out || _F, x = clamp(s/GUT_DS, 0, G.N - 1e-4), i = Math.floor(x), k = x - i;
  o.p.copy(G.P[i]).lerp(G.P[i + 1], k); o.t.copy(G.Tn[i]).lerp(G.Tn[i + 1], k).normalize(); o.u.copy(G.U[i]).lerp(G.U[i + 1], k).normalize(); o.r.crossVectors(o.t, o.u);
  o.R = G.RB[i] + (G.RB[i + 1] - G.RB[i])*k; o.s = s; return o;
}
// promień do zabawy: bazowy, ze średnim fałdem i z zaciśnięciem fal
function gutSqueeze(s) { let q = 0; for (const w of GUT.waves) { const d = (s - w)/5.5; q += Math.exp(-d*d); } return q*.42; }
// najbliższa możliwa ściana: najgłębszy fałd danego rodzaju (i kosmki) — nic nie wchodzi w ścianę
const FOLD_MIN = { long: .845, rugae: .895, plicae: .775, haustra: .705, rings: .875, sacs: .96, nasal: .9 };
function gutR(s) { const x = clamp(s/GUT_DS, 0, GUT.N), i = Math.min(GUT.N - 1, Math.floor(x)); const R = GUT.RB[i] + (GUT.RB[i + 1] - GUT.RB[i])*(x - i);
  return R*((FOLD_MIN[GUT.D.fold] || .9) - gutSqueeze(s)) - (GUT.D.villi ? 1.15 : 0); }
// punkt w rurze: s, kąt (0 = dno), odległość od ściany do środka (d) — out: Vector3
const _F2 = { p: new T.Vector3(), t: new T.Vector3(), u: new T.Vector3(), r: new T.Vector3(), R: 1, s: 0 };
function gutAt(s, th, d, out) { const F = gutFrame(s, _F2), R = Math.max(.3, gutR(s) - d); return (out || new T.Vector3()).copy(F.p).addScaledVector(F.u, -Math.cos(th)*R).addScaledVector(F.r, Math.sin(th)*R); }
// odwrotnie: punkt w świecie → { s, th, d } (s szukane od s0 kilkoma krokami wzdłuż osi) — wylot działka, cel stuknięcia w ekran
const _F3 = { p: new T.Vector3(), t: new T.Vector3(), u: new T.Vector3(), r: new T.Vector3(), R: 1, s: 0 }, _gq = new T.Vector3();
function gutLocal(p, s0, out) { const F = _F3; let s = s0; for (let i = 0; i < 4; i++) s = clamp(s + _gq.copy(p).sub(gutFrame(s, F).p).dot(F.t), 0, GUT.L);
  gutFrame(s, F); _gq.copy(p).sub(F.p); const x = _gq.dot(F.r), y = -_gq.dot(F.u), o = out || {}; o.s = s; o.th = Math.atan2(x, y); o.d = gutR(s) - Math.hypot(x, y); return o; }
function gutUpdate(time, dt) {
  const G = GUT; if (!G) return; G.time = time;
  const sh = G.wallMat.userData.sh; if (sh) { sh.uniforms.uTime.value = time; sh.uniforms.uWaves.value.set(G.waves[0], G.waves[1], G.waves[2], G.waves[3]); sh.uniforms.uBreath.value = G.breath || 0; }
  if (G.villi && G.villi[0].material.userData.sh) G.villi[0].material.userData.sh.uniforms.uTime.value = time;
  if (G.hairMat && G.hairMat.userData.sh) G.hairMat.userData.sh.uniforms.uTime.value = time;
  if (G.rip) { G.rip.offset.y -= dt*.35; G.rip.offset.x = Math.sin(time*.4)*.2; }
  if (G.gate) { const o = G.gate.open; for (const a of G.gate.petals) a.rotation.x = -o*1.45; G.gate.g.scale.setScalar(1 + Math.sin(time*3)*.02*(1 - o)); }
}
// kosmki: widoczne tylko kawałki blisko kamery (oszczędność)
function gutCull(camPos) { if (!GUT || !GUT.villi) return; for (const im of GUT.villi) im.visible = im.userData.c.distanceTo(camPos) < 95; }
