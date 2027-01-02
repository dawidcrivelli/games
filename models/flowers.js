// Kwiaty i łąka z bliska (świat owadów): płatki przepuszczają światło, wszystko kołysze się na wietrze. Obiekt globalny FLOWERS.
// FLOWERS.head(rodzaj, kolor, gęstość) → geometria główki (promień ok. 1, środek w 0, +y w górę): 'poppy' mak, 'corn' chaber, 'cosmos' kosmos, 'sun' słoneczny żółty, 'daisy' stokrotka.
// FLOWERS.tall(rodzaj, kolor, wysokość) → { g, head } — wysoki kwiat na łodydze z liśćmi (head — Group do kiwania, na szczycie).
// FLOWERS.small(rodzaj, kolor) — drobny kwiatek z łodyżką, FLOWERS.grass(ziarno) — kępka trawy: geometrie do InstancedMesh z materiałem FLOWERS.wind().
// FLOWERS.mushroom(r, h), FLOWERS.rock(r) → Mesh. FLOWERS.mat — materiał płatków (wspólny). FLOWERS.U: t (czas), pos (kto nadlatuje — trawa się rozchyla), gust.
// wymaga: lib/3d/three.js, lib/3d/vertex-color.js, rnd/rr (lib/common/random.js — tylko w wywołaniach)
'use strict';
const FLOWERS = (() => {
  const U = { t: { value: 0 }, pos: { value: new T.Vector3(0, -99, 0) }, gust: { value: 1 } };
  // światło od tyłu prześwieca przez płatek / liść
  const thru = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_lambert_fragment_dummy>', '').replace('reflectedLight.directDiffuse = ( gl_FrontFacing ) ? vLightFront : vLightBack;', 'reflectedLight.directDiffuse = gl_FrontFacing ? vLightFront + vLightBack*.6 : vLightBack + vLightFront*.6;'); };
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); mat.onBeforeCompile = thru;
  let windM = null;
  function wind() { if (windM) return windM; windM = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    windM.onBeforeCompile = s => { thru(s); Object.assign(s.uniforms, { uT: U.t, uPos: U.pos, uG: U.gust }); s.vertexShader = 'uniform float uT, uG; uniform vec3 uPos;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position;
      #ifdef USE_INSTANCING
        vec3 ip = instanceMatrix[3].xyz; float k = position.y*position.y*.16; vec2 w = vec2(sin(uT*1.5 + ip.x*.22 + ip.z*.13) + .4*sin(uT*3.7 + ip.x*1.3), .6*cos(uT*1.2 + ip.z*.25 + ip.x*.1))*uG; vec2 dd = ip.xz - uPos.xz; float pl = exp(-dot(dd, dd)*.16)*1.9; w += normalize(dd + .001)*pl*(1. + .3*sin(uT*30.));
        vec3 wl = vec3(w.x, 0., w.y)*k; float sc = length(instanceMatrix[0].xyz); transformed += vec3(dot(instanceMatrix[0].xyz, wl), 0., dot(instanceMatrix[2].xyz, wl))/(sc*sc);
      #endif`); }; return windM; }
  // płatek: od środka (0,0,0) w stronę +z; len, w — wymiary, up — jak stromo wstaje, curl — wywinięcie końca, cup — miseczka w poprzek, tip — kształt końca
  function petal(len, w, o, c0, c1, c2) {
    const nx = o.nx || 6, ny = o.ny || 8, g = new T.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position, C = new Float32Array(p.count*3), a = new T.Color(c0), b = new T.Color(c1), d = new T.Color(c2 ?? c1), c = new T.Color();
    for (let i = 0; i < p.count; i++) { const u = p.getX(i)*2, v = p.getY(i) + .5, prof = Math.pow(Math.sin(Math.min(1, v*(o.k || .93) + .05)*PI), o.sh || .6)*(1 - .25*(1 - v)) ;
      const notch = o.notch ? o.notch*(1 - Math.pow(Math.abs(u), 1.2))*v*v : 0, x = u*w*.5*Math.max(.06, prof), l = len*(v - notch), ang = o.up*(1 - v*.0) - (o.curl || 0)*v*v; const r = Math.cos(ang)*l, y = Math.sin(ang)*l + (o.cup || 0)*u*u*w*prof + (o.wav || 0)*Math.sin(u*7 + v*4)*v*w;
      p.setXYZ(i, x, y, r); c.copy(a).lerp(b, Math.min(1, v*1.7)); if (v > .6) c.lerp(d, (v - .6)*2.2); const vein = 1 - .07*Math.abs(Math.sin(u*9)); C[i*3] = c.r*vein; C[i*3 + 1] = c.g*vein; C[i*3 + 2] = c.b*vein; }
    g.setAttribute('color', new T.BufferAttribute(C, 3)); g.computeVertexNormals(); return g; }
  const sh = (c, k) => new T.Color(c).lerp(new T.Color(k < 0 ? 0x200010 : 0xffffff), Math.abs(k));
  const ring = (g, n, r, y, geo, rot = 0, jit = 0) => { for (let i = 0; i < n; i++) { const a = i/n*TAU + rot, m = new T.Mesh(geo, { color: new T.Color(1, 1, 1) }); m.position.set(Math.sin(a)*r, y, Math.cos(a)*r); m.rotation.y = a; m.rotation.order = 'YXZ'; if (jit) { m.rotation.x = Math.sin(i*5.1)*jit; m.rotation.z = Math.cos(i*3.7)*jit; } g.add(m); } };
  function disc(g, r, h, n, c0, c1, q = 1) {      // środek z drobnych kwiatuszków ułożonych spiralą
    vcPart(vcGrad(new T.SphereGeometry(r, q < 0 ? 9 : 20, q < 0 ? 3 : 8, 0, TAU, 0, PI/2), c1, c0, (x, y) => y/r), c0, 0, 0, 0, g).scale.y = h/r; if (q < 0) return; for (let i = 0; i < n; i++) { const k = Math.sqrt((i + .5)/n), a = i*2.39996, rr0 = r*.95*k; const m = vcPart(new T.ConeGeometry(r*.075*q, r*.2*q, 5), new T.Color(c0).lerp(new T.Color(c1), k), Math.cos(a)*rr0, h*Math.sqrt(Math.max(0, 1 - k*k*.9)) + r*.03, Math.sin(a)*rr0, g); m.rotation.set(Math.sin(a)*k*.9, 0, -Math.cos(a)*k*.9); } }
  function stamens(g, n, r, h, c, tip, t = .016) { for (let i = 0; i < n; i++) { const a = i*2.4, k = .45 + .55*Math.sqrt((i + 1)/n), x = Math.cos(a)*r*k, z = Math.sin(a)*r*k; vcTube([[x*.4, 0, z*.4], [x*.75, h*.6, z*.75], [x, h, z]], t, c, g, 4); vcPart(new T.SphereGeometry(t*2.6, 7, 5), tip, x, h, z, g); } }
  function head(kind, color, q = 1) {
    const g = new T.Group(), D = Math.min(1, q), far = q < .6 ? -1 : 1, o = { nx: q > 1 ? 10 : q < .6 ? 2 : 5, ny: q > 1 ? 14 : q < .6 ? 3 : 7 }, n = k => Math.max(3, Math.round(k*D));
    if (kind === 'poppy') { ring(g, 4, .05, 0, petal(1.05, 1.5, { ...o, up: .42, curl: -.12, cup: .22, sh: .42, k: .8, wav: .03 }, sh(color, -.75), color, sh(color, .12)), .3); ring(g, 4, .04, .05, petal(.9, 1.25, { ...o, up: .72, curl: .1, cup: .2, sh: .42, k: .8, wav: .035 }, sh(color, -.8), color, sh(color, .1)), .3 + PI/4); vcPart(new T.SphereGeometry(.17, 7 + 7*D, 5 + 5*D), 0xa8c84a, 0, .14, 0, g); if (q > .5) stamens(g, n(26), .36, .3, 0x2a1020, 0x4a2a48); }
    else if (kind === 'corn') { const p = petal(.95, .46, { ...o, up: .38, curl: q > 1 ? .22 : .5, cup: .12, sh: .9, k: .62, notch: .12 }, sh(color, -.3), color, sh(color, .25)); ring(g, n(11), .1, .02, p, 0, .1); ring(g, n(8), .08, .1, petal(.66, .36, { ...o, up: .8, curl: .5, cup: .12, sh: .9, k: .62 }, sh(color, -.4), sh(color, .1), sh(color, .35)), .3, .12); if (q > .5) stamens(g, n(18), .24, .34, 0x6a3ac8, 0xf0b8ff, .02); vcPart(new T.SphereGeometry(.16, 6 + 6*D, 4 + 4*D), 0x4a2a9a, 0, .08, 0, g); }
    else if (kind === 'cosmos') { ring(g, 8, .12, 0, petal(.95, .74, { ...o, up: .2, curl: .16, cup: .08, sh: .5, k: .8, notch: .07 }, sh(color, -.35), color, sh(color, .45)), 0, .05); disc(g, .24, .14, n(46), 0xffd21e, 0xe88a10, far); }
    else if (kind === 'sun') { ring(g, n(17), .28, -.03, petal(.78, .34, { ...o, up: .1, curl: .1, cup: .15, sh: .7, k: .97 }, 0xff9410, color, sh(color, .2)), 0, .08); ring(g, n(17), .26, .04, petal(.66, .3, { ...o, up: .32, curl: .2, cup: .15, sh: .7, k: .97 }, 0xff8a10, color, sh(color, .3)), .18, .08); disc(g, .4, .17, n(90), 0xd88a1c, 0x5a2c0c, .9*far); }
    else { ring(g, n(18), .22, 0, petal(.82, .27, { ...o, up: .12, curl: .16, cup: .12, sh: .5, k: .84 }, sh(color, -.12), color), 0, .07); ring(g, n(14), .2, .05, petal(.7, .25, { ...o, up: .3, curl: .22, cup: .12, sh: .5, k: .84 }, sh(color, -.12), color), .2, .07); disc(g, .31, .19, n(70), 0xffd838, 0xe8930e, far); }
    return vcGeo(g);
  }
  const leaf = (l, w) => petal(l, w, { up: .7, curl: 1.15, cup: .2, sh: .9, k: .97, nx: 4, ny: 7 }, 0x2c7a24, 0x52b03a, 0x9ad85a);
  function tall(kind, color, h) {
    const g = new T.Group(), s = new T.Group(), b = rr(-.25, .25); vcTube([[0, -.6, 0], [b*.5, h*.35, .05], [b, h*.75, 0], [0, h, 0]], .085, 0x4a9a34, s, 12); for (let i = 0; i < 3; i++) { const m = new T.Mesh(leaf(rr(1.1, 1.6), rr(.4, .55)), { color: new T.Color(1, 1, 1) }); m.position.y = h*(.1 + i*.2); m.rotation.y = i*2.2 + rr(0, 1); s.add(m); }
    const st = new T.Mesh(vcGeo(s), mat); st.castShadow = st.receiveShadow = true; g.add(st); const hd = new T.Group(); hd.position.y = h; const c = new T.Group(); vcPart(new T.SphereGeometry(.24, 12, 8), 0x3c8a2c, 0, -.1, 0, c); hd.add(new T.Mesh(vcGeo(c), mat)); const m = new T.Mesh(head(kind, color, 1), mat); m.scale.setScalar(1.45); m.castShadow = true; hd.add(m); g.add(hd); return { g, head: hd, mesh: m };
  }
  function small(kind, color) { const g = new T.Group(); vcTube([[0, 0, 0], [.04, .5, .02], [0, 1, 0]], .022, 0x58a83c, g, 3); const m = new T.Mesh(head(kind, color, .5), { color: new T.Color(1, 1, 1) }); m.scale.setScalar(.34); m.position.y = 1; m.rotation.x = .25; g.add(m); return vcGeo(g); }
  function grass(n = 6) { const P = [], N = [], C = [], c0 = new T.Color(0x2c7420), c1 = new T.Color(0x6cc036), c2 = new T.Color(0xd8f470), c = new T.Color();
    for (let i = 0; i < n; i++) { const a = rnd()*TAU, r = rnd()*.42, x0 = Math.cos(a)*r, z0 = Math.sin(a)*r, h = rr(.65, 1.25), w = rr(.045, .075), f = rnd()*TAU, lean = rr(.1, .5), dx = Math.cos(f), dz = Math.sin(f), pt = v => [x0 + dx*lean*v*v*h, v*h, z0 + dz*lean*v*v*h], V = [0, .4, .75, 1], e = V.map(v => { const p = pt(v), k = w*(1 - v*v*.96); return [[p[0] - dz*k, p[1], p[2] + dx*k, v], [p[0] + dz*k, p[1], p[2] - dx*k, v]]; });
      const put = q => { P.push(q[0], q[1], q[2]); N.push(dx*.35, .92, dz*.35); c.copy(c0).lerp(c1, Math.min(1, q[3]*1.7)); if (q[3] > .55) c.lerp(c2, (q[3] - .55)*1.5); C.push(c.r, c.g, c.b); }; for (let k = 0; k < 3; k++) { const A = e[k], B = e[k + 1]; [A[0], A[1], B[0]].forEach(put); if (k < 2) [A[1], B[1], B[0]].forEach(put); } }
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); G.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return G; }
  function mushroom(r, h, color = 0xe8352a) { const s = new T.Group(); const st = new T.LatheGeometry([[.3, -.6], [.26, 0], [.2, h*.5], [.22, h]].map(p => new T.Vector2(p[0]*r, p[1])), 16); vcPart(vcGrad(st, 0xd8c8a0, 0xfff6e0, (x, y) => y/h), 0, 0, 0, 0, s); const cp = new T.SphereGeometry(r, 26, 12, 0, TAU, 0, PI/2); cp.scale(1, .72, 1); vcPart(vcGrad(cp, sh(color, -.25), sh(color, .08), (x, y) => y/r*1.5), 0, 0, h, 0, s); const un = new T.ConeGeometry(r*.98, r*.22, 26, 1, false); un.rotateX(PI); vcPart(vcGrad(un, 0xc8a878, 0xfff0d0, (x, y, z) => Math.hypot(x, z)/r), 0, 0, h - r*.1, 0, s);
    for (let i = 0; i < 11; i++) { const a = i*2.4, k = .25 + .62*Math.sqrt(i/11), y = Math.sqrt(1 - k*k); const d = vcPart(new T.SphereGeometry(r*rr(.08, .15), 10, 6), 0xfff8ec, Math.cos(a)*k*r, h + y*r*.72, Math.sin(a)*k*r, s); d.scale.y = .35; d.lookAt(d.position.x*2, h + (d.position.y - h)*2.6, d.position.z*2); d.scale.set(1, 1, .35); }
    const m = new T.Mesh(vcGeo(s), mat); m.castShadow = m.receiveShadow = true; return m; }
  function rock(r) { const g = new T.SphereGeometry(r, 28, 20), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .16*Math.sin(x*2.3/r + 1.2)*Math.cos(z*2.7/r) + .07*Math.sin(y*6/r + x*5/r); p.setXYZ(i, x*k*1.15, y*k*.72, z*k); } g.computeVertexNormals(); vcGrad(g, 0x8a8478, 0x8ab04a, (x, y) => y/r*2.6 - .9); const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; }
  return { U, mat, wind, petal, head, tall, small, grass, mushroom, rock, leaf };
})();
