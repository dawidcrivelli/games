// Bryły z kolorem w wierzchołkach, sklejane w jedną siatkę (jedno rysowanie na model): vcPart(geo, kolor, x, y, z, rodzic) — część,
// vcGeo(grupa) — sklejona geometria (normalne obrócone razem z częściami), vcGrad(geo, kolor0, kolor1, f(x, y, z)) — gradient w geometrii,
// vcTube(punkty, promień, kolor, rodzic) — rurka (łodyga, czułek, nóżka). Części z gradientem zachowują własne kolory.
// wymaga: lib/3d/three.js
'use strict';
function vcPart(geo, color, x = 0, y = 0, z = 0, parent) { const m = new T.Mesh(geo, { color: new T.Color(color), isMaterial: false }); m.position.set(x, y, z); if (parent) parent.add(m); return m; }
function vcGrad(geo, c0, c1, f) { const p = geo.attributes.position, a = new T.Color(c0), b = new T.Color(c1), c = new T.Color(), C = new Float32Array(p.count*3);
  for (let i = 0; i < p.count; i++) { c.copy(a).lerp(b, Math.max(0, Math.min(1, f(p.getX(i), p.getY(i), p.getZ(i))))); C[i*3] = c.r; C[i*3 + 1] = c.g; C[i*3 + 2] = c.b; }
  geo.setAttribute('color', new T.BufferAttribute(C, 3)); return geo; }
function vcTube(pts, r, color, parent, seg = 8) { const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2]))); return vcPart(new T.TubeGeometry(c, seg, r, 6, false), color, 0, 0, 0, parent); }
function vcGeo(src) {
  src.updateMatrixWorld(true); const P = [], N = [], C = [], n3 = new T.Matrix3(), inv = new T.Matrix4().copy(src.matrixWorld).invert(), m4 = new T.Matrix4(), v = new T.Vector3();
  src.traverse(o => { if (!o.isMesh) return; const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, p = g.attributes.position, n = g.attributes.normal, gc = g.attributes.color, col = o.material.color;
    m4.multiplyMatrices(inv, o.matrixWorld); n3.getNormalMatrix(m4);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m4); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(n3).normalize(); N.push(v.x, v.y, v.z);
      if (gc) C.push(gc.getX(i), gc.getY(i), gc.getZ(i)); else C.push(col.r, col.g, col.b); } });
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); G.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return G;
}
