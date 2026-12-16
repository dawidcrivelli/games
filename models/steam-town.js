// Steampunk town buildings for a tile map (1 world unit = 1 tile): Victorian houses, factory, airship dock, HQ palace.
// buildProperty(kind, owner, r, tm) → THREE.Group at the tile centre (base y = 0, footprint ≤ ~0.9).
//   kind: 'city' | 'factory' | 'dock' | 'hq'; owner −1 = neutral; r: 0..1 variation; tm: team materials
//   { roof, roofD, flag, trim } (neutral team from the game too). Group userData: smoke: [Vector3 local chimney tops],
//   tick(t) — stepped animation (gears, clock hands, anemometer) the game calls every frame.
// Static parts are baked into one mesh per material (few draw calls); animated parts stay separate.
// gable(w, h, d, mat, x, y, z, parent) — triangular roof prism, ridge along x. gearWheel(r, depth, teeth, mat) — cog, axis z.
// wymaga: lib/3d/three.js, lib/3d/shapes.js (mesh, box, cylY, cylZ, cone, ell, bake), palette M (toon materials)
'use strict';
function gable(w, h, d, mat, x, y, z, p) {
  const g = new T.BufferGeometry(), hw = w / 2, hd = d / 2;
  const v = [[-hw, 0, -hd], [hw, 0, -hd], [hw, h, 0], [-hw, h, 0], [-hw, 0, hd], [hw, 0, hd]];
  const tri = (a, b, c) => [v[a], v[b], v[c]];
  const faces = [...tri(0, 3, 2), ...tri(0, 2, 1), ...tri(4, 5, 2), ...tri(4, 2, 3), ...tri(0, 4, 3), ...tri(1, 2, 5), ...tri(0, 1, 5), ...tri(0, 5, 4)];
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(faces.flat()), 3));
  g.setAttribute('uv', new T.BufferAttribute(new Float32Array(faces.length * 2), 2));
  g.computeVertexNormals();
  return mesh(g, mat, x, y, z, p);
}
function gearWheel(r, depth, teeth, mat) {
  const g = new T.Group();
  cylZ(r * .78, depth, mat, 0, 0, 0, g, 12);
  for (let i = 0; i < teeth; i++) { const a = i / teeth * Math.PI * 2, t = box(r * .3, r * .26, depth, mat, Math.cos(a) * r * .86, Math.sin(a) * r * .86, 0, g); t.rotation.z = a; }
  return g;
}
const _bakeNode = src => { const b = bake(src); b.position.copy(src.position); b.rotation.copy(src.rotation); b.scale.copy(src.scale); b.userData = src.userData; return b; };
function _window(p, x, y, z, w, h, lit, axis) {
  const fr = box(axis === 'x' ? .02 : w + .03, h + .03, axis === 'x' ? w + .03 : .02, M.woodL, x, y, z, p);
  box(axis === 'x' ? .025 : w, h, axis === 'x' ? w : .025, lit ? M.fire : M.glass, x + (axis === 'x' ? .006 : 0), y, z + (axis === 'x' ? 0 : .006), p);
  return fr;
}
function buildProperty(kind, owner, r, tm) {
  const out = new T.Group(), st = new T.Group(), smoke = [], anims = [];
  if (kind === 'city') {
    // two narrow Victorian town houses with tall chimneys
    const hs = [[-.2, .58 + r * .12, .36], [.22, .48, .38]];
    hs.forEach(([x, h, w], i) => {
      box(w, h, .5, M.brick, x, h / 2, -.05, st);
      box(w + .04, .05, .54, M.woodL, x, h, -.05, st);                         // cornice
      gable(w + .06, .22, .58, i ? tm.roof : tm.roofD, x, h + .02, -.05, st);
      for (let k = 0; k < 2; k++) _window(st, x - w * .22 + k * w * .44, h * .66, .205, .08, .12, (r * 7 + i + k) % 3 < 1);
      _window(st, x - w * .22, h * .3, .205, .08, .1, false); box(.1, .18, .03, M.wood, x + w * .2, .09, .21, st);  // door
      const cx = x + (i ? -.1 : .1);
      box(.08, .26, .08, M.brick, cx, h + .2, -.18, st); box(.1, .03, .1, M.soot, cx, h + .34, -.18, st);
      smoke.push(new T.Vector3(cx, h + .38, -.18));
    });
    box(.84, .04, .12, M.steel, 0, .02, .3, st);                                    // pavement edge
    const pole = cylY(.012, .5, M.iron, .4, .25, .28, st, 5); box(.03, .05, .03, M.fire, .4, .52, .28, st);  // gas lamp
    const fl = box(.14, .09, .01, tm.flag, -.34, .78 + r * .12, .04, st); cylY(.01, .3, M.iron, -.41, .68 + r * .12, .04, st, 4);
  } else if (kind === 'factory') {
    box(.86, .42, .62, M.brick, 0, .21, -.04, st);
    for (let i = 0; i < 3; i++) gable(.29, .18, .66, i === 1 ? tm.roof : tm.roofD, -.29 + i * .29, .42, -.04, st).rotation.y = 0;
    box(.9, .05, .66, M.steel, 0, .42, -.04, st);
    // big doors and windows
    box(.3, .26, .03, M.wood, -.18, .13, .275, st); box(.32, .03, .035, M.iron, -.18, .27, .28, st);
    for (let i = 0; i < 2; i++) _window(st, .14 + i * .16, .26, .275, .1, .12, i === 0);
    // two smokestacks with brass bands
    for (const [x, h] of [[.28, .62], [.08, .5]]) {
      cylY(.07, h, M.brick, x, .42 + h / 2, -.2, st, 8);
      cylY(.085, .04, M.brassR, x, .42 + h * .7, -.2, st, 8); cylY(.09, .05, M.soot, x, .42 + h, -.2, st, 8);
      smoke.push(new T.Vector3(x, .42 + h + .05, -.2));
    }
    // a big cog turning on the front wall
    const gear = gearWheel(.13, .05, 9, M.brassR); gear.position.set(-.18, .36, .3); anims.push({ o: gear, kind: 'gear', v: 1 });
    const small = gearWheel(.07, .05, 7, M.copperR); small.position.set(-.01, .32, .3); anims.push({ o: small, kind: 'gear', v: -1.8 });
    const fl = box(.18, .1, .01, tm.flag, -.36, .76, -.2, st); cylY(.012, .36, M.iron, -.45, .64, -.2, st, 4);
  } else if (kind === 'dock') {
    // landing ring and a lattice mooring mast
    cylY(.4, .04, M.steel, 0, .02, 0, st, 16); cylY(.32, .045, tm.roofD, 0, .025, 0, st, 16);
    const mast = new T.Group(); mast.position.set(-.16, 0, -.12); st.add(mast);
    for (const [dx, dz] of [[-.06, -.06], [.06, -.06], [-.06, .06], [.06, .06]]) box(.03, .9, .03, M.ironR, dx, .45, dz, mast);
    for (let k = 1; k < 6; k++) { box(.15, .02, .02, M.iron, 0, k * .15, .06, mast); box(.02, .02, .15, M.iron, .06, k * .15, 0, mast); }
    box(.24, .04, .24, M.brassR, 0, .92, 0, mast); cylY(.05, .08, tm.roof, 0, .98, 0, mast, 8);
    box(.2, .03, .03, M.brass, .18, .86, 0, mast);
    // spinning anemometer on top
    const an = new T.Group(); an.position.set(-.16, 1.06, -.12);
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; box(.12, .015, .015, M.iron, Math.cos(a) * .06, 0, Math.sin(a) * .06, an).rotation.y = -a; ell(.025, .025, .025, M.copper, Math.cos(a) * .12, 0, Math.sin(a) * .12, an, 6); }
    anims.push({ o: an, kind: 'spin', v: 2 });
    // fuel tanks and a windsock
    cylY(.08, .2, M.copperR, .26, .1, -.24, st, 8); cylY(.08, .2, M.copperR, .26, .1, -.04, st, 8);
    const ws = cone(.04, .015, .16, tm.flag, .3, .5, .24, st, 6); ws.rotation.z = -Math.PI / 2; cylY(.01, .5, M.iron, .22, .25, .24, st, 4);
  } else if (kind === 'hq') {
    // palace with columns and a clock tower crowned by a dome
    box(.88, .36, .56, M.white, 0, .18, -.06, st);
    box(.92, .05, .6, tm.trim, 0, .37, -.06, st);
    gable(.94, .14, .6, tm.roofD, 0, .39, -.06, st);
    for (let i = 0; i < 6; i++) cylY(.025, .3, M.grey, -.36 + i * .144, .16, .25, st, 6);
    box(.86, .04, .1, M.grey, 0, .02, .26, st);
    box(.22, .76, .22, M.white, 0, .38, -.12, st);
    box(.26, .05, .26, tm.trim, 0, .78, -.12, st);
    cylZ(.085, .02, M.white, 0, .64, -.005, st, 14); cylZ(.095, .015, tm.trim, 0, .64, -.012, st, 14);
    const dome = ell(.12, .14, .12, tm.roof, 0, .8, -.12, st, 10); dome.scale.y = .14;
    cylY(.01, .3, M.iron, 0, 1.02, -.12, st, 4);
    const fl = box(.2, .12, .012, tm.flag, .1, 1.1, -.12, st);
    // clock hands (stepped)
    const hand = new T.Group(); hand.position.set(0, .64, .01); box(.012, .07, .01, M.soot, 0, .03, 0, hand);
    anims.push({ o: hand, kind: 'clock', v: 1 });
    const hand2 = new T.Group(); hand2.position.set(0, .64, .012); box(.012, .05, .01, M.soot, 0, .022, 0, hand2);
    anims.push({ o: hand2, kind: 'clock', v: 1 / 12 });
    for (const x of [-.32, .32]) { box(.12, .14, .02, tm.flag, x, .24, .27, st); }   // banners
    smoke.push(new T.Vector3(.3, .56, -.24)); box(.06, .14, .06, M.brick, .3, .48, -.24, st);
  }
  out.add(bake(st));
  for (const a of anims) { const b = _bakeNode(a.o); out.add(b); a.o = b; }
  out.userData.smoke = smoke;
  out.userData.tick = t => {
    const s = Math.floor(t * 8);                                  // 8 fps stepped motion
    for (const a of anims) {
      if (a.kind === 'gear') a.o.rotation.z = -s * .25 * a.v;
      else if (a.kind === 'spin') a.o.rotation.y = s * .6 * a.v;
      else if (a.kind === 'clock') a.o.rotation.z = -Math.floor(t * a.v) * Math.PI / 6;
    }
  };
  return out;
}
