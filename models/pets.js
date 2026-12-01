// Koty domowe w stylu „słodziaków” (budulec z models/animals.js): dachowiec pręgowany, szary, rudy, czarno-biały, czarny,
// kremowy grubasek, trzykolorowy, pręgowany z białym i mały tygrysek. Kocięta i grubasy przez opcje.
// Użycie: const a = PETS.cat('tabby', { fat, kid, fur }); scene.add(a.root); PETS.anim(a, dt) co klatkę (zamiast ZOO.anim).
// Futro: miękki połysk na krawędziach (rim) + o.fur warstw „muszli” z włoskami na tułowiu i głowie (domyślnie 4; 0 = słaba grafika).
// a.tailUp 0..1 (ogon w górę: zadowolony/idzie), a.puff 0..1 (nastroszony przy syku).
// Pozy (ZOO.pose(a, PETS.POSES.squat)): squat (siusiu/kupka), dig (grzebanie), hiss, loaf (bochenek), sit, groom, beg.
// Głowa w +x, stopy na y = 0. ZOO.MK.cat = dachowiec pręgowany. Tekstury robione przy pierwszym kocie danej maści.
// wymaga: models/animals.js (ZOO: loft, legs, eye, base, finish, merge, M, …)
'use strict';
const PETS = (() => {
const { G, mesh, ball, grp, flat, loft, legs, eye, base, finish, merge, canvasTex, rnd } = ZOO;
const PI = Math.PI, T3 = THREE;

// ---------- maści: kolor grzbietu, brzucha, pręgi (kolor na białym tle tekstury, mnożony przez kolor futra), oczy, białe skarpetki / pyszczek
const COATS = {
  tabby:      { name: 'pręgowany', top: 0x9a7451, belly: 0xecdcc2, stripe: '#3a2617', sa: .85, spots: 1, eye: 0xb8d23c, nose: 0xc97c78 },
  grey:       { name: 'szary pręgowany', top: 0x8d9097, belly: 0xe6e6e8, stripe: '#2f3036', sa: .8, spots: 1, eye: 0xf0b83a, nose: 0xc98a8f },
  ginger:     { name: 'rudy', top: 0xf09440, belly: 0xffe8cc, stripe: '#9e4512', sa: .55, eye: 0xe8a426, nose: 0xe0907c },
  tuxedo:     { name: 'czarno-biały', top: 0x2a2a31, belly: 0xf7f6f2, eye: 0x9edb4a, nose: 0x2b2224, socks: 1, muzzle: 1, blaze: 1 },
  black:      { name: 'czarny', top: 0x24242b, belly: 0x2e2e37, eye: 0xf5d332, nose: 0x2b2224, gloss: 1 },
  cream:      { name: 'kremowy', top: 0xf2c88c, belly: 0xfff5e4, stripe: '#c2803a', sa: .35, eye: 0x6ab6ea, nose: 0xeb9c9a },
  tabbyWhite: { name: 'bury z białym', top: 0x8a6a48, belly: 0xfbf7ef, stripe: '#33231a', sa: .85, spots: 1, eye: 0x8ec84a, nose: 0xd98c8c, socks: 1, muzzle: 1 },
  calico:     { name: 'trzykolorowy', top: 0xffffff, belly: 0xfbf7ef, patches: 1, eye: 0xe2b23a, nose: 0xec9a9a },
  tiger:      { name: 'tygrysek', top: 0xf28a2a, belly: 0xfff3e2, stripe: '#17110d', sa: 1, eye: 0xf2c234, nose: 0xd9667c, tiger: 1 },
};
const texC = {}, matC = {};
// włoski: delikatne kreski wzdłuż ciała (każda tekstura futra) — bez nich futro wygląda jak plastik
function strands(g, w, h, a) { for (let i = 0; i < 1400; i++) { const x = rnd()*w, y = rnd()*h, l = 3 + rnd()*6; g.strokeStyle = rnd() < .5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a*.8})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd()*1.5 - .75, y + l); g.stroke(); } }
// pręgi: pierścienie wokół tułowia (v = wzdłuż ciała), znikają na brzuchu (u = .5); łaty trzykolorowych
function coatTex(c, plain) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    if (c.patches && !plain) {
      for (let i = 0; i < 16; i++) { const x = rnd(-.28, .28)*w, y = rnd(h), r = rnd(22, 48); g.fillStyle = i % 3 ? '#e98a35' : '#29262a';
        for (const off of [0, w]) { g.beginPath(); g.ellipse(x + off, y, r, r*rnd(.6, 1), rnd(3), 0, 7); g.fill(); } }
    } else if (c.stripe && !plain) {
      const n = c.tiger ? 11 : c.spots ? 9 : 13; g.fillStyle = c.stripe; g.globalAlpha = c.sa;
      for (let i = 0; i < n; i++) {
        if (c.spots && i % 3 === 1) continue;                            // dachowiec: część pręg zamienia się w kropki
        const y0 = (i + .5)*h/n + rnd(-3, 3), half = rnd(.24, .34)*w, th = c.tiger ? rnd(6, 10) : rnd(5, 8), bend = rnd(-6, 6);
        for (const off of [0, w]) {
          g.beginPath(); g.moveTo(off - half, y0 + bend); g.quadraticCurveTo(off, y0 - th*.4, off + half, y0 - bend);
          g.quadraticCurveTo(off, y0 + th*1.6, off - half, y0 + bend + th*.4); g.fill();
          if (!c.tiger && i % 2) { g.beginPath(); g.ellipse(off + rnd(-half, half), y0 + h/n/2, rnd(3, 6), rnd(2, 4), 0, 0, 7); g.fill(); }
        }
      }
      if (c.spots) for (let i = 0; i < 110; i++) {                        // kropki i rozerwane pręgi: mieszanka jak u dachowca
        const x = rnd(-.3, .3)*w*(1 - rnd()*.3), y = rnd(h), rx = rnd(2, 4.2), ry = rx*rnd(1.3, 2.4);
        for (const off of [0, w]) { g.beginPath(); g.ellipse(x + off, y, rx, ry, rnd(-.4, .4), 0, 7); g.fill(); } }
      g.globalAlpha = 1;
    }
    if (plain === 'legs' && (c.spots || (c.stripe && !c.tiger))) { g.fillStyle = c.stripe; g.globalAlpha = c.sa*.55;   // łapy: rzadkie pierścienie i cętki
      g.globalAlpha = c.sa*.35; for (let i = 0; i < 5; i++) { const y = (i + .3)*h/5; for (const [x0, x1] of [[0, w*.3], [w*.7, w]]) { g.beginPath(); g.moveTo(x0, y); for (let x = x0; x <= x1; x += 8) g.lineTo(x, y + Math.sin(x*.08 + i)*3); g.lineTo(x1, y + 4); g.lineTo(x0, y + 4); g.fill(); } }
      if (c.spots) for (let i = 0; i < 20; i++) { g.beginPath(); g.arc(rnd()*w, rnd()*h, rnd(2, 3.5), 0, 7); g.fill(); }
      g.globalAlpha = 1; }
    if (plain === true && c.spots) { g.fillStyle = c.stripe; g.globalAlpha = c.sa*.7;   // głowa dachowca: drobne cętki na czole i policzkach
      for (const u of [-.075, -.03, .03, .075]) for (const off of [0, w]) { g.fillRect(u*w + off - 2, h*.4, 4, h*.34); }      // pręgi na czole (od noska do karku)
      for (let i = 0; i < 26; i++) { const x = rnd(-.2, .2)*w, y = rnd(.05, .35)*h, r = rnd(1.5, 3); for (const off of [0, w]) { g.beginPath(); g.ellipse(x + off, y, r, r*1.5, 0, 0, 7); g.fill(); } }
      g.globalAlpha = 1; }
    if (!plain && c.stripe && !c.tiger) for (const off of [0, w]) { const gr = g.createLinearGradient(off - w*.09, 0, off + w*.09, 0); const k = c.sa*.45;   // ciemniejszy pas wzdłuż grzbietu
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.5, c.stripe + Math.round(k*255).toString(16).padStart(2, '0')); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(off - w*.09, 0, w*.18, h); }
    strands(g, w, h, c.gloss ? .05 : .09);
  }, { repeat: [1, 1] });
}
// szum włosków dla muszli (każdy piksel = włos)
const furNoise = canvasTex(64, 64, (g, w, h) => { const d = g.createImageData(w, h); for (let i = 0; i < w*h; i++) { const v = Math.floor(rnd()*255); d.data[i*4] = d.data[i*4 + 1] = d.data[i*4 + 2] = v; d.data[i*4 + 3] = 255; } g.putImageData(d, 0, 0); }, { repeat: [1, 1] });
if (furNoise) { furNoise.wrapS = furNoise.wrapT = T3.RepeatWrapping; }
// rim: krawędzie bryły rozjaśnione kolorem futra (miękki, „puszysty” obrys); shell: przesunięcie wzdłuż normalnej + wycinanie włosków
function furify(m, rim, shell) {
  m.onBeforeCompile = sh => {
    sh.uniforms.uRim = { value: rim };
    sh.fragmentShader = 'uniform float uRim;\n' + sh.fragmentShader.replace('#include <dithering_fragment>',
      'float frR = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));\n gl_FragColor.rgb += diffuseColor.rgb * pow(frR, 2.2) * uRim;\n#include <dithering_fragment>');
    if (shell) {
      Object.assign(sh.uniforms, { uShell: { value: shell.off }, uCut: { value: shell.cut }, uShade: { value: shell.shade }, furTex: { value: furNoise }, furRep: { value: new T3.Vector2(shell.rep[0], shell.rep[1]) } });
      sh.vertexShader = 'uniform float uShell;\n#ifdef FUR_MASK\nattribute float furLen;\n#endif\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef FUR_MASK\n transformed += objectNormal * uShell * furLen;\n#else\n transformed += objectNormal * uShell;\n#endif');
      sh.fragmentShader = 'uniform float uCut; uniform float uShade; uniform sampler2D furTex; uniform vec2 furRep;\n' + sh.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\n if (texture2D(furTex, vUv * furRep).r < uCut) discard;\n diffuseColor.rgb *= uShade;');
    }
  };
  m.customProgramCacheKey = () => shell ? (shell.mask ? 'petFurShellM' : 'petFurShell') : 'petFurRim';
  return m;
}
function coatMat(key, part, shell) {         // part: 'b' tułów (pręgi / łaty), 'h' głowa i łapy (same włoski)
  const k = key + part + (shell ? shell.i : ''); if (matC[k]) return matC[k]; const c = COATS[key];
  const tk = key + (part !== 'b' && !c.patches ? part : 'b'), t = texC[tk] || (texC[tk] = coatTex(c, part === 'l' ? 'legs' : part === 'h'));
  const m = new T3.MeshStandardMaterial({ color: 0xffffff, map: t, vertexColors: true, roughness: c.gloss ? .55 : .92, metalness: 0 }); if (shell && shell.mask) m.defines = { FUR_MASK: '' };
  return matC[k] = furify(m, c.gloss ? .5 : .38, shell);
}
const SHELLS = [{ off: .009, cut: .35, shade: .82 }, { off: .018, cut: .52, shade: .88 }, { off: .027, cut: .68, shade: .94 }, { off: .036, cut: .82, shade: 1 }];
// mask(x, y, z) → 0..1: długość futra w danym miejscu (krótkie przy oczach i nosku, żeby warstwy ich nie zasłaniały)
function addFur(meshObj, key, part, n, rep, k, mask) {
  let geo = meshObj.geometry;
  if (mask) { geo = geo.clone(); const p = geo.attributes.position, f = new Float32Array(p.count); for (let i = 0; i < p.count; i++) f[i] = mask(p.getX(i), p.getY(i), p.getZ(i)); geo.setAttribute('furLen', new T3.BufferAttribute(f, 1)); }
  for (let i = 0; i < n; i++) { const s = SHELLS[Math.round(i*(SHELLS.length - 1)/Math.max(1, n - 1))], sh = Object.assign({ i: i + '/' + n + rep.join('x') + (k || 1) + (mask ? 'm' : '') }, s, { off: s.off*(k || 1), rep, mask: !!mask });
    const m = new T3.Mesh(geo, coatMat(key, part, sh)); m.castShadow = false; m.userData.nd = 1; meshObj.add(m); }
}
// futro z warstw na bryle w jednym kolorze (pierś): mapa = biały szum włosków
function addFurSoft(meshObj, matBase, n) {
  for (let i = 0; i < n; i++) { const sh = Object.assign({}, SHELLS[Math.round(i*(SHELLS.length - 1)/Math.max(1, n - 1))], { rep: [40, 28] }); sh.off /= .15;
    const k = 'fs' + matBase.uuid + i + '/' + n; const m = matC[k] || (matC[k] = furify(new T3.MeshStandardMaterial({ color: matBase.color, roughness: .92, map: plainTex() }), .32, sh));
    const o = new T3.Mesh(meshObj.geometry, m); o.castShadow = false; o.userData.nd = 1; meshObj.add(o); }
}
let plainT = null; function plainTex() { return plainT || (plainT = coatTex({}, true)); }
// zwykły materiał (nie z wierzchołków) też z miękkim brzegiem
function soft(col, o) { const k = 'soft' + col + JSON.stringify(o || {}); return matC[k] || (matC[k] = furify(new T3.MeshStandardMaterial(Object.assign({ color: col, roughness: .9, metalness: 0 }, o || {})), .32)); }

// ---------- oko: wypukła tarcza z tęczówką (jaśniej przy źrenicy, ciemny brzeg, promienie), pionowa źrenica, dwa błyski
const eyeC = {};
function eyeTex(col) {
  if (eyeC[col]) return eyeC[col]; const c3 = new T3.Color(col), hex = k => '#' + c3.clone().multiplyScalar(k).getHexString(), lt = '#' + c3.clone().lerp(new T3.Color(0xffffff), .45).getHexString();
  return eyeC[col] = canvasTex(128, 128, (g, w) => {
    const m = w/2, rg = g.createRadialGradient(m, m, 6, m, m, 62); rg.addColorStop(0, lt); rg.addColorStop(.45, '#' + c3.getHexString()); rg.addColorStop(.85, hex(.62)); rg.addColorStop(1, hex(.3));
    g.fillStyle = rg; g.beginPath(); g.arc(m, m, 62, 0, 7); g.fill();
    g.strokeStyle = hex(.45); g.globalAlpha = .35; g.lineWidth = 1.5; for (let i = 0; i < 40; i++) { const an = i/40*6.283 + rnd()*.1; g.beginPath(); g.moveTo(m + Math.cos(an)*20, m + Math.sin(an)*20); g.lineTo(m + Math.cos(an)*58, m + Math.sin(an)*58); g.stroke(); }
    g.globalAlpha = 1; g.fillStyle = '#0b0a0c'; g.beginPath(); g.ellipse(m, m, 17, 40, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(m - 20, m - 24, 13, 0, 7); g.fill(); g.globalAlpha = .85; g.beginPath(); g.arc(m + 18, m + 22, 6, 0, 7); g.fill();
  });
}
let eyeDiscG = null;
function eyeDisc() {       // tarcza na powierzchni kuli o promieniu 1 (UV płaskie), patrzy w +z
  if (eyeDiscG) return eyeDiscG; const g = new T3.RingGeometry(.0001, .74, 28, 8), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.sqrt(Math.max(0, 1.012 - x*x - y*y))); }
  g.computeVertexNormals(); return eyeDiscG = g;
}
// ---------- ucho: miękki, spłaszczony stożek; w środku róż i białe kłaczki
let earG = null, tuftG = null, whG = null, mouthG = null, noseG = null;
function geos() {
  if (earG) return;
  earG = new T3.ConeGeometry(.135, .3, 16, 3); earG.translate(0, .15, 0); const p = earG.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = y/.3, bulge = 1 + .25*Math.sin(t*PI); p.setX(i, p.getX(i)*.42*bulge); p.setZ(i, p.getZ(i)*bulge); }   // płaskie z przodu, wybrzuszone
  earG.computeVertexNormals();
  noseG = flat('petNose', [[-.04, .022], [0, .03], [.04, .022], [.022, -.004], [0, -.024], [-.022, -.004]], .022, .012).clone(); noseG.rotateY(PI/2); noseG.scale(1, 1.1, 1.1);   // zaokrąglony trójkąt
  tuftG = new T3.LatheGeometry([[0, 0], [.03, .01], [.042, .04], [.036, .075], [.02, .11], [.006, .13], [0, .132]].map(q => new T3.Vector2(q[0], q[1])), 8);   // miękka kępka (kropla)
  const ws = []; for (const s of [1, -1]) for (let i = 0; i < 4; i++) ws.push({ g: new T3.CylinderGeometry(.0035, .0015, .46, 4), p: [.06, -i*.022 + .02, s*.23], s: 1, r: [s*(1.45 + (i - 1.5)*.13), 0, -.12 + i*.05] });
  whG = merge(ws);
  mouthG = merge([-1, 1].map(s => ({ g: new T3.TorusGeometry(.028, .006, 5, 10, PI), p: [0, 0, s*.028], s: 1, r: [0, PI/2, PI] })));
}

function cat(key, o) {
  o = o || {}; key = COATS[key] ? key : 'tabby'; geos();
  const c = COATS[key], fat = o.fat ? 1 : 0, kid = o.kid ? 1 : 0, nf = o.fur === undefined ? 4 : o.fur, a = base('cat'), b = a.body;
  const top = c.top, bel = c.belly, furB = coatMat(key, 'b'), furH = coatMat(key, 'h'), furS = soft(top), belS = soft(bel), white = soft(0xfbf8f1), pink = soft(0xf2a6b2, { roughness: .6 });
  const dark = soft(new T3.Color(top).multiplyScalar(.5).getHex());
  const fw = 1 + fat*.42, fb = 1 + fat*.62, legL = kid ? .64 : .75, bodyK = kid ? .84 : 1, headK = kid ? 1.36 : 1.1 + fat*.04;
  a.coat = key; a.kid = kid; a.fat = fat;
  // tułów: zad, łagodne wcięcie w talii, klatka piersiowa przechodzi w szyję
  const by = .95*legL + .03, X = x => x*bodyK;
  const body = mesh(loft(`petB${key}${kid}${fat}`, [[X(-.84), by + .03, .03, .03], [X(-.79), by + .04, .16*fw, .15*fw, .17*fb], [X(-.66), by + .04, .27*fw, .245*fw, .29*fb],
    [X(-.46), by + .03, .31*fw, .275*fw, .33*fb], [X(-.2), by, .27*fw, .25*fw, .31*fb], [X(.08), by, .265*fw, .245*fw, .31*fb], [X(.32), by + .03, .28*fw, .255*fw, .3*fb],
    [X(.52), by + .09, .26*fw, .235*fw, .27*fb], [X(.66), by + .17, .2*fw, .18*fw, .2*fb], [X(.73), by + .24, .04, .04]], top, bel, { uvs: [1, 1.5], sub: 5, seg: 22 }), furB, b);
  addFur(body, key, 'b', nf, [56, 48], 1.3);
  // szyja i kryza na piersi (kępki w kolorze brzucha)
  ball(furS, b, X(.6), by + .22, 0, .16*fw, .19, .165*fw);                                    // kark
  // pierś: jedna gładka, futrzasta „kryza” wtopiona w tułów (śliniak u czarno-białego)
  const ruff = c.blaze || c.muzzle || key === 'calico' ? white : belS;
  const chest = ball(ruff, b, X(.64), by + .04, 0, .12, .21*fb, .16*fw); chest.rotation.z = -.35;
  addFurSoft(chest, ruff, nf);
  // nogi: przednie proste z barkiem, tylne zgięte (kolano do przodu, pięta do tyłu); łapki z poduszeczkami palców
  const lgF = loft(`petLF${key}${kid}`, [[0, .2, .04, .04], [0, .1, .13, .12], [0, -.12, .11, .1], [0, -.38*legL, .082, .078], [.01, -.66*legL, .07, .07], [.02, -.82*legL, .078, .078], [.02, -.88*legL, .03, .03]], top, top, { uvs: [1, .8], seg: 14 });
  const lgB = loft(`petLB${key}${kid}`, [[0, .2, .04, .04], [-.02, .08, .17, .15], [.05, -.22*legL, .13, .11], [.02, -.42*legL, .085, .08], [-.06, -.6*legL, .07, .066], [-.01, -.8*legL, .076, .076], [.01, -.88*legL, .03, .03]], top, top, { uvs: [1, .8], seg: 14 });
  const paw = c.socks ? white : furS;
  legs(a, b, [[X(.44), .15*fw, 0], [X(.44), -.15*fw, PI], [X(-.52), .17*fw, PI], [X(-.52), -.17*fw, 0]], by - .05, (p, s, front) => {
    mesh(front ? lgF : lgB, coatMat(key, 'l'), p);
    if (front) ball(furS, p, -.01, .02, 0, .14, .22, .12*fw); else ball(furS, p, -.04, -.04, 0, .2, .27, .14*fw);   // bark / udo
    if (c.socks) ball(white, p, .02, -.74*legL, 0, .088, .15*legL, .088);
    const pw = grp(p, .05, -.875*legL, 0); ball(paw, pw, 0, 0, 0, .115, .062, .1);
    for (let i = -1; i <= 1; i++) ball(paw, pw, .085, -.005, i*.045, .038, .038, .036);      // paluszki
    const pad = soft(c.top === 0x24242b || key === 'tuxedo' ? 0x3a2a30 : 0xe98a9a, { roughness: .5 });
    ball(pad, pw, -.01, -.045, 0, .05, .018, .045).userData.nd = 1; for (let i = -1; i <= 1; i++) ball(pad, pw, .07, -.04, i*.042, .02, .012, .018).userData.nd = 1;   // poduszeczki
    a.paws = a.paws || []; if (front) a.paws.push(p);
  });
  // głowa: okrągła z szerszymi policzkami i kępkami futra po bokach, poduszeczki pyszczka, nosek, „w”, powieki, uszy z kłaczkami
  const h = a.head = grp(b, X(.7), by + .36 + kid*.04, 0); h.scale.setScalar(headK);
  const head = mesh(loft(`petH${key}`, [[-.27, .02, .04, .04], [-.2, .02, .24, .26, .22], [-.06, .02, .3, .32, .28], [.09, 0, .28, .31, .26], [.19, -.03, .22, .25, .2], [.27, -.06, .15, .17, .13], [.31, -.08, .04, .04]],
    top, c.muzzle ? 0xfbf8f1 : bel, { uvs: [1, .45], sub: 5, seg: 22 }), furH, h);
  addFur(head, key, 'h', nf, [55, 30], .7, (x, y, z) => { const d = Math.min(Math.hypot(x - .185, y - .07, z - .165), Math.hypot(x - .185, y - .07, z + .165)); return Math.min(Math.max(0, Math.min(1, (d - .1)/.07)), Math.max(0, Math.min(1, (.22 - x)/.08))); });
  const cheekC = c.muzzle ? white : furS;
  for (const s of [1, -1]) {
    ball(cheekC, h, .02, -.07, s*.19, .13, .115, .12);                                            // policzki
    for (let i = 0; i < 3; i++) { const t = mesh(tuftG, cheekC, h, .02 - i*.06, -.07 - i*.035, s*(.27 - i*.015)); t.rotation.set(s*(1.45 + i*.3), 0, -.35 - i*.1); t.scale.set(1.1, .9, 1.1); }   // kępki na policzkach
  }
  const muz = c.muzzle || key === 'tabby' || key === 'grey' || key === 'tabbyWhite' ? white : belS;
  for (const s of [1, -1]) ball(muz, h, .262, -.088, s*.052, .066, .056, .066);               // poduszeczki pod nosem (mniejsze)
  const nose = mesh(noseG, soft(c.nose, { roughness: .4 }), h, .312, -.035, 0);                // nosek: trójkąt czubkiem w dół
  for (const s of [1, -1]) { ball(soft(new T3.Color(c.nose).multiplyScalar(.45).getHex()), h, .324, -.038, s*.014, .006, .005, .008).userData.nd = 1;   // nozdrza
    for (let i = 0; i < 5; i++) ball(soft(new T3.Color(top).multiplyScalar(.45).getHex()), h, .31 - (i % 2)*.012, -.075 - Math.floor(i/2)*.016, s*(.07 + (i % 3)*.016), .006, .006, .006).userData.nd = 1; }   // kropki przy wąsach
  mesh(mouthG, soft(0x3a2224), h, .312, -.112, 0).userData.nd = 1;                               // pyszczek „w” pod noskiem
  mesh(new T3.CylinderGeometry(.004, .004, .045, 4), soft(0x3a2224), h, .318, -.075, 0).userData.nd = 1;   // kreska nosek–pyszczek
  ball(soft(0x5a2a30, { roughness: .6 }), h, .205, -.13, 0, .075, .038, .07).userData.nd = 1;  // wnętrze pyszczka (widać przy „miau”)
  ball(pink, h, .235, -.145, 0, .045, .015, .04).userData.nd = 1;
  const jaw = a.jaw = grp(h, .17, -.135, 0); ball(muz, jaw, .06, -.005, 0, .06, .03, .055);
  mesh(whG, soft(0xffffff, { roughness: .4 }), h, .26, -.085, 0).userData.nd = 1;
  const lidM = c.tiger ? soft(0xf28a2a) : furS;
  for (const s of [1, -1]) {
    const e = grp(h, -.03, .19, s*.15); e.rotation.x = s*.3; e.rotation.z = .1;
    mesh(earG, c.tiger ? soft(0x2a1d14) : furS, e);
    const ei = mesh(earG, c.tiger ? white : pink, e, .028, .015, 0); ei.scale.set(.75, .78, .72);
    for (let i = 0; i < 3; i++) { const t = mesh(tuftG, white, e, .035, .01 + i*.022, (i - 1)*.025); t.rotation.set((i - 1)*.35, 0, -.25); t.scale.setScalar(.55); }   // kłaczki w uchu
    if (c.tiger) ball(white, e, -.035, .12, 0, .02, .05, .05);
    a.ears.push({ p: e, base: 0, bx: s*.3, s, ax: 'x', fast: 6 });
    const r = kid ? .115 : .104, ey = eye(a, h, .185, .07, s*.165, r, { col: c.eye });
    ey.children[0].material = soft(new T3.Color(c.eye).multiplyScalar(.35).getHex(), { roughness: .3 }); ey.children[1].visible = ey.children[2].visible = false;
    const dir = new T3.Vector3(.74, .2, s*.64).normalize(), ed = new T3.Mesh(eyeDisc(), new T3.MeshBasicMaterial({ map: eyeTex(c.eye), transparent: true }));
    ed.scale.setScalar(r); ed.quaternion.setFromUnitVectors(new T3.Vector3(0, 0, 1), dir); ed.userData.nd = 1; ey.add(ed); a.eyeDiscs = (a.eyeDiscs || []).concat(ed);
    const cor = ball(new T3.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .07, roughness: .05, metalness: .1, depthWrite: false }), ey, 0, 0, 0, r*1.04); cor.userData.nd = 1;   // rogówka z połyskiem
    for (let i = 0; i < 2; i++) { const wb = mesh(new T3.CylinderGeometry(.003, .0012, .17, 4), soft(0xffffff), h, .17, .15 + i*.02, s*(.13 + i*.03)); wb.rotation.set(s*(.9 + i*.25), 0, -.5); wb.userData.nd = 1; }   // wąsy nad okiem
    const lid = mesh(new T3.TorusGeometry(1, .07, 6, 20, PI*.9), soft(new T3.Color(top).multiplyScalar(.4).getHex()), ey, 0, 0, 0); lid.scale.setScalar(r*1.0); lid.quaternion.setFromUnitVectors(new T3.Vector3(0, 0, 1), dir); lid.rotateZ(PI*.05); lid.userData.nd = 1;   // ciemna obwódka nad okiem
  }
  if (c.tiger) for (let i = -1; i <= 1; i++) ball(soft(0x000000, { transparent: true, opacity: c.tiger ? .7 : .3 }), h, .17, .2, i*.05, .04, .012, .014).rotation.z = 1.2;   // „M” na czole
  if (c.tiger) for (const s of [1, -1]) ball(white, h, .12, -.02, s*.22, .1, .09, .06);
  // ogon: 9 członów z wydłużonych kul (gładko się zachodzą), puszysty; koniec ciemniejszy u pręgowanych
  const tail = grp(b, X(-.8), by + .05, 0), segs = [], N = 9, len = kid ? .075 : .095, tr = .07*(1 + fat*.25);
  let par = tail;
  for (let i = 0; i < N; i++) {
    const r0 = tr*(1 - i*.045)*(i === N - 1 ? .85 : 1), sg = grp(par, i ? -len : 0, 0, 0), ring = (c.stripe && i % 2 && i > 1) || (c.tiger && i > 6);
    ball(ring ? (c.tiger ? soft(0x17110d) : dark) : furS, sg, -len/2, 0, 0, len*1.2, r0, r0);
    segs.push(sg); par = sg;
  }
  ball(c.tiger ? soft(0x17110d) : c.stripe ? dark : furS, par, -len*.9, 0, 0, tr*.75, tr*.65, tr*.65);
  a.tailSegs = segs; a.tailG = tail; a.tailUp = .6; a.puff = 0; a.tailSpd = 2 + rnd(1.5);
  a.hat = grp(h, 0, .3, 0); a.hatS = .45; a.gait = kid ? 13 : 10; a.swing = .5; a.hopH = .03; a.lookA = .18;
  return finish(a, 1);
}

function anim(a, dt) {
  ZOO.anim(a, dt);
  const up = a.tailUp, pf = a.puff, t = a.t, sp = a.tailSpd*(1 + pf*2);
  // nasada ogona: w dół (0) … pionowo w górę (1); czubek zawinięty jak znak zapytania
  a.tailG.rotation.z = (.85 - up*2.05);
  for (let i = 0; i < a.tailSegs.length; i++) {
    const s = a.tailSegs[i], k = i/(a.tailSegs.length - 1);
    if (i) s.rotation.z = up > .5 ? (k > .6 ? .3*up : -.03) : .12*(1 - up);
    s.rotation.y = Math.sin(t*sp - i*.55 + a.seed)*(.09 + .09*k)*(1 + (1 - up)*.6) + Math.sin(t*9)*pf*.05;
    const sc = 1 + pf*(.9 + .4*Math.sin(i)), m = s.children[0]; if (m) { const b0 = m.userData.s0 || (m.userData.s0 = m.scale.clone()); m.scale.set(b0.x, b0.y*sc, b0.z*sc); }   // puszy się każdy człon osobno (skala grupy mnożyłaby się wzdłuż ogona)
  }
  a.body.scale.y *= 1 + pf*.05;
  // patrzenie (a.lookYaw: obrót głowy w lewo / prawo), złość (uszy po sobie), radość (mrużenie oczu)
  a.lyaw = (a.lyaw || 0) + (((a.lookYaw === undefined ? 0 : Math.max(-.9, Math.min(.9, a.lookYaw)))) - (a.lyaw || 0))*Math.min(1, dt*5);
  if (a.lookYaw !== undefined) a.head.rotation.y = a.lyaw + Math.sin(t*.7 + a.seed)*.06;
  a.angK = (a.angK || 0) + (((a.mood === 'angry' || pf > .3) ? 1 : 0) - (a.angK || 0))*Math.min(1, dt*8);
  a.hapK = (a.hapK || 0) + ((a.mood === 'happy' || a.tickle > .2 ? 1 : 0) - (a.hapK || 0))*Math.min(1, dt*6);
  for (const e of a.ears) { e.p.rotation.x += e.s*a.angK*.9; e.p.rotation.z = .1 - a.angK*.7; }
  if (a.hapK > .05) for (const e of a.eyes) e.scale.y = Math.min(e.scale.y, 1 - a.hapK*.7);
}
// pozy dla ZOO.pose (pola jak w models/animals.js POSES)
const POSES = {
  squat: { rear: .3, legB: .95, legF: -.15, crouch: .1, tail: 0, head: .12, jaw: 0 },
  dig:   { rear: -.12, crouch: .06, legF: .25, legB: -.2, head: -.3 },
  hiss:  { rear: -.08, crouch: .02, head: .1, jaw: 1, stretch: .04, legF: -.1, legB: .1 },
  loaf:  { crouch: .55, legF: 1.5, legB: -1.45, head: -.05 },
  sit:   { rear: .55, legB: 1.25, legF: -.35, head: .1 },
  groom: { rear: .55, legB: 1.25, legF: -.2, paw: 1.4, head: -.35, turn: .4 },
  beg:   { rear: .5, legB: 1.2, legF: -.2, head: .35, jaw: .8 },
  pounce: ZOO.POSES.pounce, swipe: ZOO.POSES.swipe, hurt: ZOO.POSES.hurt, cheer: ZOO.POSES.cheer,
};
ZOO.MK.cat = () => cat('tabby');
return { COATS, cat, anim, POSES };
})();
