'use strict';
// Narty — drzewa: jedna scalona siatka z kolorami wierzchołków (pień, piętra igieł od ciemnych do jasnych, śnieg na gałęziach). Same funkcje.
// treeGeo('hi' | 'lo' | 'fat') → BufferGeometry (kolory wierzchołków; materiał: MeshLambert z vertexColors). hi — szczegółowe, dla drzew przy trasie;
// lo i fat — lżejsze, na zbocza. Pnie i gałęzie lekko krzywe (nierówny obrys), każde piętro obrócone.
// wymaga: lib/3d/three.js (T, PI, TAU)
function mergeTreeParts(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n*3), col = new Float32Array(n*3); let o = 0;
  for (const g of list) { pos.set(g.attributes.position.array, o*3); col.set(g.attributes.color.array, o*3); o += g.attributes.position.count; }
  const out = new T.BufferGeometry(); out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('color', new T.BufferAttribute(col, 3)); out.computeVertexNormals(); return out;
}
function treeCone(r, h, y, segs, rot, jit, ph, c0, c1) {   // stożek (podstawa na wysokości y), obrys zniekształcony, kolor od c0 (dół) do c1 (czubek)
  const g = new T.ConeGeometry(r, h, segs, 1).toNonIndexed(); g.rotateY(rot); g.translate(0, y + h/2, 0);
  const p = g.attributes.position, cols = [], a = new T.Color(c0), b = new T.Color(c1), t = new T.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), ang = Math.atan2(z, x), k = 1 + jit*Math.sin(ang*3 + ph) + jit*.6*Math.sin(ang*7 + ph*2.3); p.setX(i, x*k); p.setZ(i, z*k);
    t.copy(a).lerp(b, Math.min(1, Math.max(0, (p.getY(i) - y)/h))); cols.push(t.r, t.g, t.b); }
  g.setAttribute('color', new T.Float32BufferAttribute(cols, 3)); return g;
}
function treeGeo(kind) {
  const S = { hi: { n: 6, segs: 10, base: 1.1, step: .9, r0: 1.85, dr: .28, h0: 1.95, dh: .06, cap: .64 }, lo: { n: 3, segs: 7, base: 1.2, step: 1.35, r0: 1.8, dr: .45, h0: 2.5, dh: .12, cap: .62 },
    fat: { n: 4, segs: 8, base: .9, step: 1.0, r0: 2.15, dr: .45, h0: 2.0, dh: 0, cap: .8 } }[kind], parts = [];
  const tr = new T.CylinderGeometry(.2, .33, 1.6, 7).toNonIndexed(); tr.translate(0, .8, 0); { const c = []; for (let i = 0; i < tr.attributes.position.count; i++) { const k = .75 + tr.attributes.position.getY(i)*.12; c.push(.42*k, .29*k, .18*k); } tr.setAttribute('color', new T.Float32BufferAttribute(c, 3)); } parts.push(tr);
  for (let i = 0; i < S.n; i++) { const r = S.r0 - S.dr*i, h = S.h0 - S.dh*i, y = S.base + S.step*i, f = i/Math.max(1, S.n - 1), ph = i*1.7 + (kind === 'fat' ? 2 : 0);
    const dark = kind === 'fat' ? 0x1f5d54 : 0x1b5a3a, light = kind === 'fat' ? 0x3e8f7c : 0x3c8f4a;
    parts.push(treeCone(r, h, y, S.segs, i*.55, .1, ph, new T.Color(dark).lerp(new T.Color(light), f*.5), new T.Color(dark).lerp(new T.Color(light), .45 + f*.55)));
    const k = S.cap, sr = r*(1 - k)*1.1 + .02, sh = h*(1 - k) + .04;                 // czapa śniegu na górnej części piętra (lekko szersza niż igły)
    parts.push(treeCone(sr, sh, y + h*k - .02, S.segs, i*.55, .13, ph + 1, 0xdfeeff, 0xffffff)); }
  return mergeTreeParts(parts);
}
