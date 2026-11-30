/* Zestaw do modeli 3D Egzorcysty: styl „rysunek” jako komiks 3D — cieniowanie toon (3 tony) i czarny kontur odwróconą skorupą.
   Modele składa się z prostych brył w grupach-przegubach; X3.bake(korzeń) skleja bryły każdej grupy w JEDNĄ siatkę z kolorami
   wierzchołków (+ jedną siatkę konturu), więc postać to ~10–25 wywołań rysowania zamiast setek. Przeguby (grupy) zostają do animacji.
   Użycie:  const g=X3.G(rodzic,x,y,z);  X3.P(g, X3.sph(.2), 0xc8e0a0, 0,1,0, {s:[1,1.1,.9], r:[0,0,.2], ol:.02});  X3.bake(korzeń)
   Kolor liczba = toon z kolorów wierzchołków (sklejany); materiał = zostaje osobną siatką (napisy, świecące). ol: 0 = bez konturu.
   Rejestr: MODEL3D[klucz] = () => ({ root, pose(st, t) }) — patrz modele_*.js.   wymaga: THREE, lib/3d/comic.js (brExt, brChaikin) */
'use strict';
const MODEL3D = {};
const X3 = (() => {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const grad = (() => { const d = new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]);
    const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
  // styl: 'komiks' (toon + kontur) albo 'miekki' (matowe gładkie bryły jak słodziaki z Ogródka, bez konturu); ?styl=komiks|miekki
  const STYLE = /miekki/.test(new URLSearchParams(location.search).get('styl') || '') ? 'miekki' : 'komiks', SOFT = STYLE === 'miekki';
  const toonVC = SOFT ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: 0 }) : new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad });
  const lineM = new THREE.MeshBasicMaterial({ color: 0x150e09, side: THREE.BackSide });
  const cache = {};
  const toon = (c, o) => SOFT ? new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .7, metalness: 0 }, o || {})) : new THREE.MeshToonMaterial(Object.assign({ color: c, gradientMap: grad }, o || {}));
  const glow = (c, o) => cache['g' + c + JSON.stringify(o || '')] || (cache['g' + c + JSON.stringify(o || '')] = new THREE.MeshBasicMaterial(Object.assign({ color: c }, o || {})));
  // geometrie (współdzielone przez klucz, bo modeli jest dużo)
  const gk = (k, f) => cache[k] || (cache[k] = f());
  const sph = (r = 1, w = r < .015 ? 6 : r < .035 ? 10 : SOFT ? 22 : 14, h = r < .015 ? 5 : r < .035 ? 7 : SOFT ? 16 : 10) => gk('s' + r + ',' + w + ',' + h, () => new THREE.SphereGeometry(r, w, h));
  const box = (w, h, d) => gk('b' + w + ',' + h + ',' + d, () => new THREE.BoxGeometry(w, h, d));
  // pudełko z zaokrąglonymi krawędziami (r = promień zaokrąglenia)
  const rbox = (w, h, d, r = .04) => gk('rb' + [w, h, d, r], () => { r = Math.min(r, w / 2 - .001, h / 2 - .001);
    const x = w / 2, y = h / 2, s = new THREE.Shape(); s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r);
    s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
    const b = Math.min(r * .6, d / 2 - .001), g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.001, d - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b * .5, bevelSegments: 2, curveSegments: 3 });
    g.translate(0, 0, -(d - 2 * b) / 2); return g; });
  const cyl = (r0, r1, h, n = SOFT ? 18 : 12, axis = 'y') => gk('c' + [r0, r1, h, n, axis], () => { const g = new THREE.CylinderGeometry(r1, r0, h, n);   // r0 = dół, r1 = góra
    if (axis === 'z') g.rotateX(Math.PI / 2); else if (axis === 'x') g.rotateZ(-Math.PI / 2); return g; });
  const tor = (R, r, n = 8, m = 16, arc = Math.PI * 2) => gk('t' + [R, r, n, m, arc], () => new THREE.TorusGeometry(R, r, n, m, arc));
  const cone = (r, h, n = 10) => cyl(r, 0.0001, h, n);
  // kapsuła wzdłuż osi y (od 0 do h), promienie r0 (dół) i r1 (góra)
  const cap = (r0, r1, h, n = SOFT ? 14 : 9) => gk('cp' + [r0, r1, h, n], () => { const pts = []; const N = Math.max(r0, r1) < .015 ? 2 : Math.max(r0, r1) < .03 ? 3 : 5;   // drobne = mniej trójkątów
    for (let i = 0; i <= N; i++) { const a = -Math.PI / 2 + i / N * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r0, Math.sin(a) * r0)); }
    for (let i = 0; i <= N; i++) { const a = i / N * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r1 + 1e-4, h + Math.sin(a) * r1)); }
    return new THREE.LatheGeometry(pts, n); });
  const ext = (pts, depth, bev = .02, smooth = 0) => brExt(pts, depth, bev, smooth);      // obrys (x, y) wyciągnięty wzdłuż z
  const lathe = (pts, n = 14) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);
  // bryła odkształcona funkcją f(v) (v = THREE.Vector3 punktu, zmieniaj w miejscu) — czaszki, mięśnie, worki pod oczami
  const morph = (key, geo, f) => gk('m' + key, () => { const g = geo.clone(), p = g.attributes.position, v = V(0, 0, 0);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; });
  const plane = (w, h) => gk('p' + w + ',' + h, () => new THREE.PlaneGeometry(w, h));

  function G(par, x = 0, y = 0, z = 0, name) { const g = new THREE.Group(); g.position.set(x, y, z); if (name) g.name = name; if (par) par.add(g); return g; }
  // bryła: kolor liczba → sklejana; o.r obrót, o.s skala, o.ol grubość konturu (domyślnie .022, 0 = bez)
  function P(par, geo, col, x = 0, y = 0, z = 0, o = {}) {
    const m = new THREE.Mesh(geo, typeof col === 'number' ? toonVC : col);
    m.position.set(x, y, z); if (o.r) m.rotation.set(o.r[0], o.r[1], o.r[2]); if (o.s) m.scale.set(o.s[0], o.s[1], o.s[2]);
    m.userData.c = typeof col === 'number' ? col : null; m.userData.ol = SOFT ? 0 : (o.ol ?? .022); m.userData.olc = o.olc;
    par.add(m); return m;
  }
  // walec (kończyna, kij) od p0 do p1
  function L(par, p0, p1, r0, r1, col, o = {}) {
    const a = V(...p0), d = V(...p1).sub(a), len = d.length() || 1e-3;
    const m = P(par, o.capsule === false ? cyl(r0, r1, len, o.n || (r0 < .012 ? 5 : SOFT ? 14 : 9)) : cap(r0, r1, Math.max(1e-3, len), o.n || (r0 < .012 ? 5 : r0 < .025 ? 7 : SOFT ? 14 : 9)), col, a.x, a.y, a.z, o);
    if (o.capsule === false) m.position.add(d.clone().multiplyScalar(.5));
    m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m;
  }
  // napis / obrazek na płótnie jako materiał (toon z mapą albo świecący)
  function tex(w, h, draw, lit = true) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4;
    return lit ? toon(0xffffff, { map: t }) : new THREE.MeshBasicMaterial({ map: t, transparent: true });
  }
  function label(text, w, h, bg, fg, font, lit = true) {
    return tex(Math.round(w * 256), Math.round(h * 256), (g, W, H) => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); }
      g.fillStyle = fg || '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; const lines = String(text).split('\n');
      let fs = H / lines.length * .78; g.font = (font || '900 ') + fs + 'px Rubik, Arial, sans-serif';
      const mw = Math.max(...lines.map(l => g.measureText(l).width)); if (mw > W * .92) { fs *= W * .92 / mw; g.font = (font || '900 ') + fs + 'px Rubik, Arial, sans-serif'; }
      lines.forEach((l, i) => g.fillText(l, W / 2, H * (i + .5) / lines.length + fs * .04)); }, lit);
  }

  // sklejanie: każda grupa → jedna siatka toon (kolory wierzchołków) + jedna siatka konturu; materiały specjalne zostają
  const tmpC = new THREE.Color();
  function toNI(g) { return g.index ? g.toNonIndexed() : g.clone(); }
  // zbiera bryły grupy razem z bryłami jej NIENAZWANYCH podgrup (nie animują się) — macierz względem grupy; nazwane zostają przegubami
  function collect(grp, m0, out, top) {
    top = top || grp;
    for (const o of grp.children.slice()) {
      if (o.isMesh) { if (o.userData.baked) continue; o.updateMatrix(); out.push({ m: o, M: m0 ? m0.clone().multiply(o.matrix) : o.matrix.clone(), own: grp }); }
      else if (!o.name && o.isGroup) { o.updateMatrix(); collect(o, m0 ? m0.clone().multiply(o.matrix) : o.matrix.clone(), out, top); o.userData.flat = true; }
      else if (o.name && m0) {   // nazwany przegub wewnątrz spłaszczanej podgrupy: przenieś go do przegubu nadrzędnego z pełną macierzą
        o.updateMatrix(); const M = m0.clone().multiply(o.matrix); grp.remove(o); M.decompose(o.position, o.quaternion, o.scale); top.add(o);
      }
    }
    return out;
  }
  function bakeGroup(grp) {
    const items = collect(grp, null, []), body = [], line = [];
    for (const { m, M, own } of items) {
      if (m.userData.ol > 0) {
        const g = toNI(m.geometry); g.computeBoundingBox(); const c = g.boundingBox.getCenter(V()), s = g.boundingBox.getSize(V()), w = m.userData.ol;
        const ms = m.scale, sx = 1 + 2 * w / Math.max(s.x * Math.abs(ms.x), .02), sy = 1 + 2 * w / Math.max(s.y * Math.abs(ms.y), .02), sz = 1 + 2 * w / Math.max(s.z * Math.abs(ms.z), .02);
        g.applyMatrix4(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)).applyMatrix4(new THREE.Matrix4().makeScale(sx, sy, sz)).applyMatrix4(new THREE.Matrix4().makeTranslation(c.x, c.y, c.z));
        g.applyMatrix4(M); line.push(g);
      }
      if (m.userData.c != null) {
        const g = toNI(m.geometry); g.applyMatrix4(M); tmpC.setHex(m.userData.c);
        const n = g.attributes.position.count, col = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { col[i * 3] = tmpC.r; col[i * 3 + 1] = tmpC.g; col[i * 3 + 2] = tmpC.b; }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3)); body.push(g); own.remove(m);
      } else if (own !== grp) {   // materiał specjalny z podgrupy: przenieś do przegubu z pełną macierzą
        own.remove(m); M.decompose(m.position, m.quaternion, m.scale); grp.add(m); m.castShadow = !m.material.transparent; m.userData.baked = true;
      } else { m.castShadow = !m.material.transparent; m.receiveShadow = false; }
    }
    for (const o of grp.children.slice()) if (o.userData.flat) grp.remove(o);
    if (body.length) { const mm = new THREE.Mesh(merge(body, true), toonVC); mm.castShadow = true; mm.userData.baked = true; grp.add(mm); }
    if (line.length) { const ml = new THREE.Mesh(merge(line, false), lineM); ml.userData.baked = true; ml.userData.line = true; grp.add(ml); }
    for (const ch of grp.children.slice()) if (!ch.isMesh) bakeGroup(ch);
  }
  function merge(gs, withColor) {
    let n = 0; gs.forEach(g => n += g.attributes.position.count);
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = withColor ? new Float32Array(n * 3) : null; let o = 0;
    gs.forEach(g => { P.set(g.attributes.position.array, o * 3); if (g.attributes.normal) N.set(g.attributes.normal.array, o * 3);
      if (C) C.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; g.dispose(); });
    const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    if (C) out.setAttribute('color', new THREE.BufferAttribute(C, 3)); out.computeBoundingSphere(); return out;
  }
  function bake(root) { bakeGroup(root); return root; }
  // klon sklejonego modelu: geometrie wspólne, przeguby własne
  function clone(root) { return root.clone(true); }
  const ease = t => (t = Math.max(0, Math.min(1, t)), t * t * (3 - 2 * t));
  const OUT = { lineM, toonVC, STYLE, SOFT };   // widoczność konturów (tryb słabej grafiki)
  return { STYLE, SOFT, morph, V, G, P, L, sph, box, rbox, cyl, cone, cap, tor, ext, lathe, plane, tex, label, toon, glow, bake, clone, ease, grad, OUT };
})();
