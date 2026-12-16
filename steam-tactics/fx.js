// Brass & Steam Tactics — pixel effects: chunky particles (steam, smoke, dust, sparks, debris), procedural explosion
// flipbooks, muzzle flashes and whole-pixel screen shake. Everything steps through palette colours at a low frame rate.
// FX.init(scene) · FX.update(dt) · FX.puff / dust / sparks / debris / flash(x,y,z) · FX.boom(x,y,z,size) · FX.shake(amp, t) · FX.shakeOff()
// wymaga: lib/3d/three.js, pixel.js (PIX, PAL, palRGB), world.js (WORLD.hash)
'use strict';
const FX = (() => {
  const N = 900;
  const F = { list: [], booms: [], shakeT: 0, shakeA: 0, off: [0, 0] };
  let geo, pts, pos, col, size, fade, scene;
  const C = {}; for (const k of Object.keys(PAL)) { const c = palRGB(k); C[k] = [c[0] / 255, c[1] / 255, c[2] / 255]; }
  // particle kinds: colour steps over life, size steps, gravity, bounce, fade-out start (life fraction)
  const KIND = {
    steam:  { cols: ['wht', 'gry6', 'gry6', 'gry5'], sizes: [2, 3, 4, 4], grav: -.05, drag: 1.6, fadeAt: .45 },
    smoke:  { cols: ['gry5', 'gry4', 'gry3', 'ink2'], sizes: [2, 3, 4, 5], grav: -.08, drag: 1.4, fadeAt: .4 },
    soot:   { cols: ['gry3', 'ink2', 'ink2', 'ink1'], sizes: [3, 4, 5, 6], grav: -.12, drag: 1.2, fadeAt: .35 },
    dust:   { cols: ['ea4', 'ea3', 'ea3', 'ea2'], sizes: [2, 2, 3, 3], grav: -.02, drag: 3, fadeAt: .3 },
    spark:  { cols: ['wht', 'br5', 'br4', 'cu2'], sizes: [2, 1, 1, 1], grav: 3.2, drag: .3, bounce: .4, fadeAt: .8 },
    ember:  { cols: ['br5', 'br4', 'cu2', 'rd2'], sizes: [2, 2, 1, 1], grav: -.4, drag: 1, fadeAt: .6 },
    debris: { cols: ['ink2', 'ink2', 'ink1', 'ink1'], sizes: [2, 2, 2, 2], grav: 4, drag: .2, bounce: .35, fadeAt: .85 },
    flash:  { cols: ['wht', 'br5', 'br4', 'cu2'], sizes: [5, 4, 3, 2], grav: 0, drag: 0, fadeAt: 1 },
    bolt:   { cols: ['wht', 'bl4', 'bl3', 'bl2'], sizes: [2, 2, 1, 1], grav: 0, drag: 0, fadeAt: .7 },
  };
  function init(sc) {
    if (pts) { F.clear(); if (pts.parent) pts.parent.remove(pts); geo.dispose(); }
    scene = sc;
    geo = new T.BufferGeometry();
    pos = new Float32Array(N * 3); col = new Float32Array(N * 3); size = new Float32Array(N); fade = new Float32Array(N);
    geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3));
    geo.setAttribute('size', new T.BufferAttribute(size, 1)); geo.setAttribute('fade', new T.BufferAttribute(fade, 1));
    pts = new T.Points(geo, PIX.pointsMat); pts.frustumCulled = false; pts.renderOrder = 5;
    scene.add(pts);
    F.list.length = 0; F.booms.forEach(b => scene.remove(b.m)); F.booms.length = 0;
  }
  F.attach = sc => { if (pts && pts.parent) pts.parent.remove(pts); sc.add(pts); scene = sc; };
  function emit(kind, x, y, z, vx, vy, vz, life, k2) {
    if (F.list.length >= N) F.list.shift();
    F.list.push({ k: KIND[kind], x, y, z, vx, vy, vz, life, max: life, s: k2 || 1 });
  }
  const R = Math.random;
  F.emit = emit;
  F.puff = (x, y, z, kind = 'steam', n = 1) => { for (let i = 0; i < n; i++) emit(kind, x + (R() - .5) * .04, y, z + (R() - .5) * .04, (R() - .5) * .15 + .12, .45 + R() * .2, (R() - .5) * .1, 1.2 + R() * .5); };
  F.dust = (x, z, n = 3) => { for (let i = 0; i < n; i++) emit('dust', x + (R() - .5) * .3, .03, z + (R() - .5) * .2, (R() - .5) * .5, .15 + R() * .2, (R() - .5) * .3, .45 + R() * .25); };
  F.sparks = (x, y, z, n = 8, kind = 'spark') => { for (let i = 0; i < n; i++) { const a = R() * Math.PI * 2; emit(kind, x, y, z, Math.cos(a) * (.6 + R()), 1 + R() * 1.6, Math.sin(a) * .6, .5 + R() * .4); } };
  F.debris = (x, y, z, n = 6) => { for (let i = 0; i < n; i++) { const a = R() * Math.PI * 2; emit('debris', x, y, z, Math.cos(a) * (.5 + R() * .8), 1.4 + R() * 1.4, Math.sin(a) * .5, 1.6 + R() * .8); } };
  F.flash = (x, y, z) => { emit('flash', x, y, z, 0, 0, 0, .12); for (let i = 0; i < 4; i++) emit('ember', x, y, z, (R() - .2) * 1.4, R() * .8, (R() - .5) * .4, .25); };
  F.bolt = (a, b, n = 14) => { for (let i = 0; i <= n; i++) { const t = i / n, j = (R() - .5) * .25 * Math.sin(t * Math.PI); emit('bolt', a.x + (b.x - a.x) * t + j, a.y + (b.y - a.y) * t + j, a.z + (b.z - a.z) * t, 0, 0, 0, .18 + R() * .12); } };

  // ── explosion flipbook: 8 frames of 48×48 art px, painted with palette colours ──
  const FR = 8, FS = 48;
  let boomTex = null;
  function paintBoom() {
    const cv = document.createElement('canvas'); cv.width = FS * FR; cv.height = FS; const g = cv.getContext('2d');
    const hash = WORLD.hash;
    for (let f = 0; f < FR; f++) for (let y = 0; y < FS; y++) for (let x = 0; x < FS; x++) {
      const dx = x - FS / 2 + .5, dy = y - FS / 2 - 4 + f * 1.4, n = hash(x >> 1, y >> 1, f) * 4;  // rises as it ages
      const r = Math.sqrt(dx * dx + dy * dy * 1.1) + n - 2;
      let c = null;
      if (f === 0) { if (r < 7) c = 'wht'; else if (r < 10) c = 'br5'; }
      else if (f < 4) {
        const R0 = [0, 11, 15, 17][f];
        if (r < R0 * .35) c = 'wht'; else if (r < R0 * .55) c = 'br5'; else if (r < R0 * .75) c = 'br4'; else if (r < R0 * .9) c = 'cu2'; else if (r < R0) c = 'rd2';
      } else {
        // lingering smoke: grey clumps, holes grow (ordered dither) as it fades
        const R0 = 17 + (f - 4) * 1.5, lum = f - 4;
        const bl = hash(x >> 2, y >> 2, 77 + f) * 6;
        if (r + bl * .6 < R0) {
          const thr = WORLD.bayer(x, y);
          if (thr < 1 - lum * .22) c = dy < -2 ? (f < 6 ? 'gry4' : 'gry3') : (f < 6 ? 'gry3' : 'ink2');
          if (f === 4 && r < 6) c = 'cu2';
        }
      }
      if (c) { g.fillStyle = PAL[c]; g.fillRect(f * FS + x, y, 1, 1); }
    }
    boomTex = PIX.pixTex(cv);
  }
  const boomMat = () => new T.ShaderMaterial({ depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform float fr; varying vec2 vUv;
      void main(){ vec4 c = texture2D(map, vec2((vUv.x + fr) / ${FR}.0, vUv.y)); if (c.a < .5) discard; gl_FragColor = vec4(c.rgb, .5 / 8.0); }`,
    uniforms: { map: { value: boomTex }, fr: { value: 0 } } });
  // size: art-pixel scale multiplier (1 = 48 px); ppu of the camera that will draw it
  F.boom = (x, y, z, s = 1, ppu = PIX.ppu, cam, tilt) => {
    if (!boomTex) paintBoom();
    const m = new T.Mesh(new T.PlaneGeometry(FS * s / ppu, FS * s / ppu), boomMat());
    m.renderOrder = 6; scene.add(m);
    F.booms.push({ m, t: 0, x, y, z, ppu, cam, tilt });
    F.sparks(x, y + .1, z, 10); F.debris(x, y + .1, z, 5);
    for (let i = 0; i < 5; i++) emit('soot', x + (R() - .5) * .3, y + .2, z + (R() - .5) * .2, (R() - .5) * .3, .5 + R() * .3, 0, 1.4 + R() * .6);
    F.shake(2, .35);
  };
  F.shake = (a, t) => { F.shakeA = Math.max(F.shakeA, a); F.shakeT = Math.max(F.shakeT, t); };
  let shStep = -1;
  function update(dt, cam) {
    // particles: physics continuous, look stepped (colour/size by life quarter, fade by Bayer level)
    let n = 0;
    for (let i = F.list.length - 1; i >= 0; i--) {
      const p = F.list[i]; p.life -= dt;
      if (p.life <= 0) { F.list.splice(i, 1); continue; }
      const k = p.k; p.vy -= k.grav * dt; const dr = Math.max(0, 1 - k.drag * dt);
      p.vx *= dr; p.vz *= dr; if (k.grav < 0) p.vy *= dr;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (k.bounce && p.y < 0) { p.y = 0; p.vy = -p.vy * k.bounce; p.vx *= .6; p.vz *= .6; if (Math.abs(p.vy) < .3) p.vy = 0; }
    }
    for (const p of F.list) {
      if (n >= N) break;
      const age = 1 - p.life / p.max, q = Math.min(3, Math.floor(age * 4));
      const c = C[p.k.cols[q]];
      pos[n * 3] = p.x; pos[n * 3 + 1] = p.y; pos[n * 3 + 2] = p.z;
      col[n * 3] = c[0]; col[n * 3 + 1] = c[1]; col[n * 3 + 2] = c[2];
      size[n] = Math.round(p.k.sizes[q] * p.s);
      fade[n] = age < p.k.fadeAt ? 1 : Math.ceil((1 - (age - p.k.fadeAt) / (1 - p.k.fadeAt)) * 4) / 4;
      n++;
    }
    for (let i = n; i < N; i++) { size[i] = 0; pos[i * 3 + 1] = -99; }
    geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = geo.attributes.size.needsUpdate = geo.attributes.fade.needsUpdate = true;
    geo.setDrawRange(0, n);
    // flipbooks at 12 fps, facing the camera, snapped
    for (let i = F.booms.length - 1; i >= 0; i--) {
      const b = F.booms[i]; b.t += dt; const f = Math.floor(b.t * 12);
      if (f >= FR) { scene.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); F.booms.splice(i, 1); continue; }
      b.m.material.uniforms.fr.value = f;
      const c = b.cam || cam; if (c) b.m.quaternion.copy(c.quaternion);
      PIX.snap(b.m, b.x, b.y, b.z, b.ppu, b.tilt);
    }
    // shake in whole art pixels, new offset 30 times a second
    if (F.shakeT > 0) {
      F.shakeT -= dt; const s = Math.floor(F.shakeT * 30);
      if (s !== shStep) { shStep = s; const a = Math.ceil(F.shakeA * Math.min(1, F.shakeT * 4)); F.off = [Math.round((R() * 2 - 1) * a), Math.round((R() * 2 - 1) * a)]; }
      if (F.shakeT <= 0) { F.off = [0, 0]; F.shakeA = 0; }
    }
  }
  F.clear = () => { F.list.length = 0; F.booms.forEach(b => { if (b.m.parent) b.m.parent.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); }); F.booms.length = 0; F.off = [0, 0]; F.shakeT = 0; };
  return Object.assign(F, { init, update });
})();
