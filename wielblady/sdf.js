// Rzeźbienie brył z kapsuł i elipsoid: gładkie zlewanie kształtów (pole odległości) → jedna siatka bez szwów, z wagami kości do SkinnedMesh.
// SDF.cap([x,y,z], [x,y,z], r0, r1, kość, k) · SDF.ell([środek], [promienie], kość, k, obrótZ) — części (k: miękkość zlania; cut: true — wycięcie)
// SDF.mesh(części, { min, max, h, warp }) → BufferGeometry (position, normal, skinIndex, skinWeight); SDF.dist(części, x, y, z) — odległość;
// SDF.weights(części, x, y, z) → [[kość, waga] × 4] (np. do derki ułożonej na grzbiecie).
// wymaga: lib/3d/three.js
'use strict';
const SDF = (() => {
  const cap = (a, b, r0, r1, bone = 0, k = .06, o) => Object.assign({ t: 0, a, b, r0, r1, bone, k, d: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L: 1/Math.max(1e-9, (b[0] - a[0])**2 + (b[1] - a[1])**2 + (b[2] - a[2])**2) }, o);
  const ell = (c, r, bone = 0, k = .06, rot = 0, o) => Object.assign({ t: 1, c, r, bone, k, cs: Math.cos(rot), sn: Math.sin(rot), m: Math.min(...r) }, o);
  function one(p, x, y, z) {
    if (p.t === 0) { const px = x - p.a[0], py = y - p.a[1], pz = z - p.a[2]; let h = (px*p.d[0] + py*p.d[1] + pz*p.d[2])*p.L; h = h < 0 ? 0 : h > 1 ? 1 : h;
      const qx = px - p.d[0]*h, qy = py - p.d[1]*h, qz = pz - p.d[2]*h; return Math.sqrt(qx*qx + qy*qy + qz*qz) - (p.r0 + (p.r1 - p.r0)*h); }
    const X = x - p.c[0], Y = y - p.c[1], Z = (z - p.c[2])/p.r[2], a = (X*p.cs + Y*p.sn)/p.r[0], b = (-X*p.sn + Y*p.cs)/p.r[1], k0 = Math.sqrt(a*a + b*b + Z*Z), a1 = a/p.r[0], b1 = b/p.r[1], z1 = Z/p.r[2], k1 = Math.sqrt(a1*a1 + b1*b1 + z1*z1);
    return k1 < 1e-6 ? -p.m : k0*(k0 - 1)/k1;
  }
  function dist(P, x, y, z) {
    let d = 1e3; for (const p of P) { const e = one(p, x, y, z), k = p.k;
      if (p.cut) { const h = Math.max(k - Math.abs(d + e), 0)/k; d = Math.max(d, -e) + h*h*k*.25; } else { const h = Math.max(k - Math.abs(d - e), 0)/k; d = Math.min(d, e) - h*h*k*.25; } }
    return d;
  }
  function weights(P, x, y, z, s = .045) {
    const W = new Map(); let m = 1e9; for (const p of P) if (!p.cut) m = Math.min(m, one(p, x, y, z));
    for (const p of P) { if (p.cut) continue; const w = Math.exp(-(one(p, x, y, z) - m)/s); W.set(p.bone, Math.max(W.get(p.bone) || 0, w)); }
    const a = [...W].sort((u, v) => v[1] - u[1]).slice(0, 4); while (a.length < 4) a.push([0, 0]); const t = a.reduce((q, v) => q + v[1], 0); return a.map(v => [v[0], v[1]/t]);
  }
  // siatka „surface nets”: wierzchołek w każdej komórce przeciętej powierzchnią, dociśnięty do powierzchni
  function mesh(P, { min, max, h, warp, skin = true }) {
    const nx = Math.ceil((max[0] - min[0])/h) + 1, ny = Math.ceil((max[1] - min[1])/h) + 1, nz = Math.ceil((max[2] - min[2])/h) + 1, f = warp ? (x, y, z) => dist(P, x, y, z) + warp(x, y, z) : (x, y, z) => dist(P, x, y, z);
    const V = new Float32Array(nx*ny*nz), id = new Int32Array(nx*ny*nz).fill(-1), at = (i, j, k) => i + nx*(j + ny*k);
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[at(i, j, k)] = f(min[0] + i*h, min[1] + j*h, min[2] + k*h);
    const pos = [], nor = [], idx = [], e = h*.35;
    const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let s = 0; const v = C.map(c => V[at(i + c[0], j + c[1], k + c[2])]); for (const q of v) if (q < 0) s++; if (s === 0 || s === 8) continue;
      let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of E) { if (v[a] < 0 === v[b] < 0) continue; const t = v[a]/(v[a] - v[b]); x += C[a][0] + (C[b][0] - C[a][0])*t; y += C[a][1] + (C[b][1] - C[a][1])*t; z += C[a][2] + (C[b][2] - C[a][2])*t; n++; }
      x = min[0] + (i + x/n)*h; y = min[1] + (j + y/n)*h; z = min[2] + (k + z/n)*h; let gx, gy, gz;
      for (let q = 0; q < 2; q++) { gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e); const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; const d = Math.max(-h*.5, Math.min(h*.5, f(x, y, z))); x -= gx*d; y -= gy*d; z -= gz*d; }
      id[at(i, j, k)] = pos.length/3; pos.push(x, y, z); nor.push(gx, gy, gz); }
    const quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (fl) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const v = V[at(i, j, k)] < 0;
      if (v !== V[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !v);
      if (v !== V[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !v);
      if (v !== V[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !v); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
    if (skin) skinTo(g, P); return g;
  }
  function skinTo(g, P) { const p = g.attributes.position, I = new Uint16Array(p.count*4), W = new Float32Array(p.count*4);
    for (let i = 0; i < p.count; i++) weights(P, p.getX(i), p.getY(i), p.getZ(i)).forEach((w, n) => { I[i*4 + n] = w[0]; W[i*4 + n] = w[1]; });
    g.setAttribute('skinIndex', new T.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W, 4)); return g; }
  return { cap, ell, dist, weights, mesh, skinTo };
})();
