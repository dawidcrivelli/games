// Brass & Steam Tactics — pixel-art render pipeline (three.js r128, no add-ons).
// The 3D scene is drawn into a small render target (1 texel = 1 art pixel), then post-processed:
//   • 1-pixel outlines from depth edges, coloured as a dark shade of the occluding object (same hue, not black),
//   • 1-pixel warm rim light on the top edges of metal parts,
//   • per-map tint (sunset / fog), then quantised to the fixed 48-colour palette below,
// and finally blown up to the screen by a whole number (NearestFilter, no AA, no mipmaps), shifted by whole device pixels.
// Materials are toon ramps of 4 palette colours (cool hue-shifted shadow → warm highlight), lit by one fixed key light
// from the top-left of the screen. Camera and objects are snapped to the art-pixel grid (see PIX.snap*).
//
// PIX.init(canvas) → renderer · PIX.resize() · PIX.render(scene, camera) · PIX.toon(ramp, flags) / PIX.dim / PIX.flash
// PIX.camera(cam, target) — sets an orthographic camera at 3/4 view, snapped to whole art pixels
// PIX.snap(obj, x, y, z) — places an object so its origin lands on a whole art pixel
// wymaga: lib/3d/three.js (T)
'use strict';
// ── Palette: 48 colours. Ramps go dark → light; shadows lean purple/blue, highlights lean yellow. ──
const PAL = {
  // soot & steam
  ink0: '#120e17', ink1: '#241c2c', ink2: '#3a2f40', gry3: '#575061', gry4: '#7a7483', gry5: '#a29dab', gry6: '#cbc7cf', wht: '#f3efe4',
  // brass / gold
  br0: '#3b2433', br1: '#6b4223', br2: '#a8692c', br3: '#d9a23c', br4: '#f7d66a', br5: '#fff4b8',
  // copper / rust
  cu0: '#4a1f2a', cu1: '#8a3b2c', cu2: '#c4683a',
  // Brass Dominion red
  rd0: '#2c0f26', rd1: '#5e1632', rd2: '#9c2236', rd3: '#d8413a', rd4: '#ff7f5c',
  // Iron Covenant blue
  bl0: '#0e1430', bl1: '#1b2c5e', bl2: '#2a52a0', bl3: '#4a88d8', bl4: '#8fc6f6',
  // steel / iron
  st0: '#1c2030', st1: '#343d52', st2: '#58667c', st3: '#8b9bb0', st4: '#c8d4e2',
  // greens
  gr0: '#12241e', gr1: '#1f3d27', gr2: '#34602c', gr3: '#5a8a32', gr4: '#93b847', gr5: '#cfe07a',
  // earth
  ea0: '#2e1f24', ea1: '#553a2c', ea2: '#85603c', ea3: '#b38c58', ea4: '#dcc188',
  // water
  wa0: '#0c1a33', wa1: '#15355a', wa2: '#1f6185', wa3: '#3a95ae', wa4: '#8fd5d2',
};
const PAL_KEYS = Object.keys(PAL);
const palRGB = k => { const h = PAL[k]; return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; };
const palVec = k => { const c = palRGB(k); return new T.Vector3(c[0] / 255, c[1] / 255, c[2] / 255); };

// Toon ramps: [shadow, base, light, highlight] — picked by hand so shadows shift cool and highlights warm.
const RAMPS = {
  brass:    ['br0', 'br2', 'br3', 'br5'],
  brassD:   ['br0', 'br1', 'br2', 'br3'],
  copper:   ['cu0', 'cu1', 'cu2', 'br3'],
  iron:     ['ink0', 'st1', 'st2', 'st3'],
  ironD:    ['ink0', 'ink1', 'st1', 'st2'],
  steel:    ['st1', 'st2', 'st3', 'st4'],
  silver:   ['st1', 'st3', 'st4', 'wht'],
  soot:     ['ink0', 'ink1', 'ink2', 'gry3'],
  rubber:   ['ink0', 'ink1', 'ink2', 'gry3'],
  red:      ['rd0', 'rd2', 'rd3', 'rd4'],
  redD:     ['rd0', 'rd1', 'rd2', 'rd3'],
  blue:     ['bl0', 'bl2', 'bl3', 'bl4'],
  blueD:    ['bl0', 'bl1', 'bl2', 'bl3'],
  grey:     ['ink2', 'gry4', 'gry5', 'gry6'],
  greyD:    ['ink1', 'gry3', 'gry4', 'gry5'],
  white:    ['gry4', 'gry6', 'wht', 'wht'],
  wood:     ['ea0', 'ea1', 'ea2', 'ea3'],
  woodL:    ['ea1', 'ea2', 'ea3', 'ea4'],
  khaki:    ['ea1', 'ea2', 'ea3', 'ea4'],
  canvas:   ['ea2', 'ea3', 'ea4', 'wht'],
  skin:     ['cu1', 'cu2', 'ea4', 'br5'],
  leather:  ['ea0', 'cu0', 'cu1', 'cu2'],
  glass:    ['wa1', 'wa3', 'wa4', 'wht'],
  leaf:     ['gr0', 'gr1', 'gr2', 'gr3'],
  leafL:    ['gr1', 'gr2', 'gr3', 'gr4'],
  grass:    ['gr1', 'gr2', 'gr3', 'gr4'],
  rock:     ['ink2', 'gry3', 'gry4', 'gry5'],
  rockW:    ['ea0', 'ea1', 'ea2', 'ea3'],
  snow:     ['gry4', 'gry6', 'wht', 'wht'],
  brick:    ['cu0', 'cu1', 'cu2', 'ea3'],
  slate:    ['ink1', 'st1', 'st2', 'st3'],
  fire:     ['cu2', 'br3', 'br4', 'br5'],
  glow:     ['bl3', 'bl4', 'wht', 'wht'],
  gold:     ['br1', 'br3', 'br4', 'br5'],
};
// Material flags written to the alpha channel and read by the post pass.
const F_OUT = 1, F_RIM = 2;

const PIX = (() => {
  const P = { ppu: 32, tilt: Math.asin(.75), scale: 3, auto: true, quant: true, outline: true, pixel: true, W: 2, H: 2, off: [0, 0],
    tint: new T.Vector3(1, 1, 1), fog: 0, fogCol: palVec('gry5') };
  P.sin = Math.sin(P.tilt); P.cos = Math.cos(P.tilt);
  const LIGHT = new T.Vector3(-.45, .5, .74).normalize();
  const mats = new Map();

  // ── toon material ──────────────────────────────────────────────────────────
  // zb: depth bias toward the camera (world units) — units use it to sit "on top" of their own tile like sprites
  const TOON_V = `uniform float zb; varying vec3 vN; varying vec3 vV;
    void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = mv.xyz; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * (mv + vec4(0., 0., zb, 0.)); }`;
  const TOON_F = `uniform vec3 c0, c1, c2, c3; uniform vec3 L; uniform float fl, mode, flt;
    varying vec3 vN; varying vec3 vV;
    void main(){
      vec3 n = flt > .5 ? normalize(cross(dFdx(vV), dFdy(vV))) : normalize(vN);
      float l = dot(n, L);
      vec3 c = l < .05 ? c0 : l < .5 ? c1 : l < .93 ? c2 : c3;
      if (mode > 1.5) c = vec3(1.0);                                   // hit flash
      else if (mode > .5) { c = l < .5 ? c0 : c1; c = mix(c, vec3(dot(c, vec3(.3, .5, .2))), .55) * .8; }   // acted (greyed)
      gl_FragColor = vec4(c, (fl + .5) / 8.0);
    }`;
  // ramp: RAMPS key or array of 4 palette keys. flags: F_OUT | F_RIM. opt.flat: faceted shading (rocks).
  function toon(ramp, flags = F_OUT, opt = {}) {
    const key = (Array.isArray(ramp) ? ramp.join() : ramp) + '|' + flags + '|' + (opt.flat ? 1 : 0) + '|' + (opt.mode || 0) + '|' + (opt.side || 0) + '|' + (opt.zb || 0);
    if (mats.has(key)) return mats.get(key);
    const r = Array.isArray(ramp) ? ramp : RAMPS[ramp];
    if (!r) throw new Error('no ramp ' + ramp);
    const m = new T.ShaderMaterial({ vertexShader: TOON_V, fragmentShader: TOON_F, extensions: { derivatives: true },
      uniforms: { c0: { value: palVec(r[0]) }, c1: { value: palVec(r[1]) }, c2: { value: palVec(r[2]) }, c3: { value: palVec(r[3]) },
        L: { value: LIGHT }, fl: { value: flags }, mode: { value: opt.mode || 0 }, flt: { value: opt.flat ? 1 : 0 }, zb: { value: opt.zb || 0 } }, side: opt.side || T.FrontSide });
    m.userData = { ramp, flags, opt };
    mats.set(key, m); return m;
  }
  const variant = (m, mode) => m.userData.ramp ? toon(m.userData.ramp, m.userData.flags, { ...m.userData.opt, mode }) : m;
  // Swap every toon material in a group to its greyed (mode 1), flash (2) or normal (0) twin.
  // Give every toon material in a group a depth bias (see TOON_V).
  function bias(obj, zb) { obj.traverse(o => { if (o.isMesh && o.material.userData && o.material.userData.ramp) o.material = toon(o.material.userData.ramp, o.material.userData.flags, { ...o.material.userData.opt, zb }); }); }
  function setMode(obj, mode) { obj.traverse(o => { if (o.isMesh && o.material.userData.ramp && !o.userData.keep) o.material = variant(o.material, mode); }); }

  // Flat colour from the palette, no lighting (ground decals, pixel sprites drawn from canvases).
  const FLAT_V = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  function texMat(tex, flags = 0, opt = {}) {
    return new T.ShaderMaterial({ vertexShader: FLAT_V, transparent: false, depthTest: opt.depthTest !== false, depthWrite: opt.depthWrite !== false,
      fragmentShader: `uniform sampler2D map; uniform float fl; varying vec2 vUv;
        void main(){ vec4 c = texture2D(map, vUv); if (c.a < .5) discard; gl_FragColor = vec4(c.rgb, (fl + .5) / 8.0); }`,
      uniforms: { map: { value: tex }, fl: { value: flags } } });
  }
  function pixTex(canvas) {
    const t = new T.CanvasTexture(canvas); t.magFilter = t.minFilter = T.NearestFilter; t.generateMipmaps = false; t.anisotropy = 1; return t;
  }
  // Soft-edged blob shadow that darkens what is under it without touching the flag channel (alpha).
  const shadowMat = new T.ShaderMaterial({ vertexShader: FLAT_V, transparent: true, depthWrite: false,
    blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.ZeroFactor, blendDst: T.OneMinusSrcAlphaFactor,
    blendEquationAlpha: T.AddEquation, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
    fragmentShader: `varying vec2 vUv; void main(){ vec2 d = vUv * 2.0 - 1.0; if (dot(d, d) > 1.0) discard; gl_FragColor = vec4(0.0, 0.0, 0.0, .42); }` });

  // ── chunky pixel particles (gl.POINTS, square, snapped, dithered fade) ─────
  const pointsMat = new T.ShaderMaterial({ transparent: false,
    vertexShader: `attribute vec3 color; attribute float size; attribute float fade; varying vec3 vC; varying float vF; varying float vS; uniform vec2 res;
      void main(){ vC = color; vF = fade; vS = size; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        vec2 px = floor((p.xy / p.w * .5 + .5) * res) + (mod(size, 2.0) > .5 ? .5 : 0.0);   // whole pixels
        p.xy = (px / res * 2.0 - 1.0) * p.w; gl_Position = p; gl_PointSize = size; }`,
    fragmentShader: `varying vec3 vC; varying float vF; varying float vS;
      float b2(vec2 a){ return mod(2.0 * a.x + 3.0 * a.y, 4.0); }
      float bayer(vec2 p){ p = floor(p); return (4.0 * b2(mod(p, 2.0)) + b2(mod(floor(p / 2.0), 2.0))) / 16.0; }
      void main(){ if (vF < 1.0 && bayer(gl_PointCoord * vS) >= vF) discard; gl_FragColor = vec4(vC, .5 / 8.0); }`,
    uniforms: { res: { value: new T.Vector2(2, 2) } } });

  // ── render targets & post ───────────────────────────────────────────────────
  let R, rtA, rtB, postScene, postCam, postMat, blitMat, blitScene;
  function init(canvas) {
    R = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    R.setPixelRatio(1); R.autoClear = true; R.sortObjects = true;
    rtA = new T.WebGLRenderTarget(2, 2, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false, format: T.RGBAFormat });
    rtA.depthTexture = new T.DepthTexture(2, 2); rtA.depthTexture.type = T.UnsignedIntType;
    rtB = new T.WebGLRenderTarget(2, 2, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false, format: T.RGBAFormat, depthBuffer: false });
    const pal = PAL_KEYS.map(palVec);
    postMat = new T.ShaderMaterial({ depthTest: false, depthWrite: false,
      vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform sampler2D tC, tD; uniform vec2 res; uniform vec3 pal[${pal.length}]; uniform float near, far, quant, outl, rim, fog;
        uniform vec3 tint, fogCol;
        vec4 C(vec2 p){ return texture2D(tC, p / res); }
        float Z(vec2 p){ return near + texture2D(tD, p / res).x * (far - near); }
        float fl(vec4 c){ return floor(c.a * 8.0 + .01); }
        bool bit(float f, float b){ return mod(floor(f / b), 2.0) > .5; }
        vec3 dark(vec3 c){ return vec3(c.r * .28 + .03, c.g * .22 + .02, c.b * .32 + .06); }
        void main(){
          vec2 p = gl_FragCoord.xy; vec4 c = C(p); float d = Z(p), f = fl(c); vec3 col = c.rgb; bool ol = false;
          if (outl > .5) {
            float best = d - .12; bool o = false; vec3 oc = col;
            for (int i = 0; i < 4; i++) {
              vec2 q = p + (i == 0 ? vec2(1., 0.) : i == 1 ? vec2(-1., 0.) : i == 2 ? vec2(0., 1.) : vec2(0., -1.));
              vec4 cn = C(q); float dn = Z(q);
              if (bit(fl(cn), 1.0) && dn < best) { best = dn; oc = cn.rgb; o = true; }
            }
            if (o) { col = dark(oc); ol = true; }
            else if (rim > .5 && bit(f, 2.0)) {
              vec4 cu = C(p + vec2(0., 1.)); float du = Z(p + vec2(0., 1.));
              if (du > d + .12 || fl(cu) < .5) col = min(vec3(1.), col * 1.3 + vec3(.16, .13, .02));
            }
          }
          col *= tint; col = mix(col, fogCol, fog);
          if (quant > .5) {
            float bd = 1e9; vec3 bc = col;
            for (int i = 0; i < ${pal.length}; i++) { vec3 e = (pal[i] - col) * vec3(.9, 1.2, .7); float dd = dot(e, e); if (dd < bd) { bd = dd; bc = pal[i]; } }
            col = bc;
          }
          gl_FragColor = vec4(col, (c.a > 0.0 || ol) ? 1.0 : 0.0);
        }`,
      uniforms: { tC: { value: rtA.texture }, tD: { value: rtA.depthTexture }, res: { value: new T.Vector2(2, 2) }, pal: { value: pal },
        near: { value: 1 }, far: { value: 100 }, quant: { value: 1 }, outl: { value: 1 }, rim: { value: 1 }, fog: { value: 0 },
        tint: { value: P.tint }, fogCol: { value: P.fogCol } } });
    blitMat = new T.ShaderMaterial({ depthTest: false, depthWrite: false,
      vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform sampler2D t; uniform vec2 res, off; uniform float sc;
        void main(){ vec2 p = floor((gl_FragCoord.xy + off) / sc); gl_FragColor = texture2D(t, (p + .5) / res); }`,
      uniforms: { t: { value: rtB.texture }, res: { value: new T.Vector2(2, 2) }, off: { value: new T.Vector2() }, sc: { value: 3 } } });
    const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    postScene = new T.Scene(); postScene.add(new T.Mesh(tri, postMat));
    blitScene = new T.Scene(); const bm = new T.Mesh(tri, blitMat); bm.frustumCulled = false; blitScene.add(bm);
    postScene.children[0].frustumCulled = false;
    postCam = new T.Camera();
    P.R = R; resize(); return R;
  }
  // Device-pixel size of the canvas; art buffer = whole-number fraction of it (+2 px margin for sub-pixel scrolling).
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3), dw = Math.round(innerWidth * dpr), dh = Math.round(innerHeight * dpr);
    if (P.auto) P.scale = Math.max(1, Math.round(Math.min(dh / 250, dw / 330)));
    const sc = P.pixel ? P.scale : 1;
    let W = Math.ceil(dw / sc) + 2, H = Math.ceil(dh / sc) + 2; W += W & 1; H += H & 1;
    P.W = W; P.H = H; P.dw = dw; P.dh = dh; P.dpr = dpr; P.sc = sc;
    R.setSize(dw, dh, false); R.domElement.style.width = innerWidth + 'px'; R.domElement.style.height = innerHeight + 'px';
    rtA.setSize(W, H); rtB.setSize(W, H);
    postMat.uniforms.res.value.set(W, H); blitMat.uniforms.res.value.set(W, H); blitMat.uniforms.sc.value = sc;
    pointsMat.uniforms.res.value.set(W, H);
  }
  // 3/4 orthographic view looking north (−z), pitched so a tile's depth is 3/4 of its width (32 × 24 art px).
  // (tx, tz): point on the ground at the centre of the view, in tiles. ppu: art pixels per world unit.
  function camera(cam, tx, tz, ppu = P.ppu, dist = 40) {
    cam.left = -P.W / 2 / ppu; cam.right = P.W / 2 / ppu; cam.top = P.H / 2 / ppu; cam.bottom = -P.H / 2 / ppu;
    cam.near = dist - 12; cam.far = dist + 30; cam.updateProjectionMatrix();
    // ideal position in the camera basis (right = +x, up = (0, cos, −sin)): ground point (tx,0,tz) at the centre
    const upC = -tz * P.sin, rC = tx;
    const sr = Math.round(rC * ppu) / ppu, su = Math.round(upC * ppu) / ppu;
    P.off = [(rC - sr) * ppu, (upC - su) * ppu];                               // leftover fraction of an art pixel
    // back to world: position = R*sr + U*su + F*(-dist), F = (0, −sin, −cos)
    const k = tz * P.cos + dist;
    cam.position.set(sr, su * P.cos + k * P.sin, -su * P.sin + k * P.cos);
    cam.rotation.set(-P.tilt, 0, 0);
    cam.updateMatrixWorld();
    postMat.uniforms.near.value = cam.near; postMat.uniforms.far.value = cam.far;
  }
  // Put obj at world (x,y,z) moved onto the art-pixel grid (camera basis), depth untouched.
  function snap(obj, x, y, z, ppu = P.ppu, tilt) {
    const sn = tilt == null ? P.sin : Math.sin(tilt), cs = tilt == null ? P.cos : Math.cos(tilt);
    const r = Math.round(x * ppu) / ppu;
    const u = y * cs - z * sn, f = -y * sn - z * cs;                           // components along camera up / forward
    const su = Math.round(u * ppu) / ppu;
    obj.position.set(r, su * cs - f * sn, -su * sn - f * cs);
  }
  // Side view for battle close-ups: looks along −z with a small downward tilt, centred on (cx, cy), snapped.
  function sideCamera(cam, cx, cy, ppu, tilt = .22, dist = 30) {
    cam.left = -P.W / 2 / ppu; cam.right = P.W / 2 / ppu; cam.top = P.H / 2 / ppu; cam.bottom = -P.H / 2 / ppu;
    cam.near = 1; cam.far = dist * 2; cam.updateProjectionMatrix();
    const sn = Math.sin(tilt), cs = Math.cos(tilt);
    const r = Math.round(cx * ppu) / ppu, u = Math.round(cy * cs * ppu) / ppu;
    cam.position.set(r, u * cs + dist * sn, -u * sn + dist * cs); cam.rotation.set(-tilt, 0, 0); cam.updateMatrixWorld();
    P.off = [0, 0];
    postMat.uniforms.near.value = cam.near; postMat.uniforms.far.value = cam.far;
  }
  function render(scene, cam, opt = {}) {
    R.setRenderTarget(rtA); R.setClearColor(opt.clear || 0x000000, 0); R.render(scene, cam);
    postMat.uniforms.quant.value = P.quant && P.pixel ? 1 : 0;
    postMat.uniforms.outl.value = P.outline ? 1 : 0; postMat.uniforms.rim.value = P.outline ? 1 : 0;
    postMat.uniforms.fog.value = P.fog;
    R.setRenderTarget(rtB); R.render(postScene, postCam);
    // fractional camera offset → whole device pixels (only meaningful when an art pixel spans several device pixels)
    const sc = P.sc, shake = opt.shake || [0, 0];
    blitMat.uniforms.off.value.set(Math.round(P.off[0] * sc) + sc + shake[0] * sc, Math.round(P.off[1] * sc) + sc + shake[1] * sc);
    R.setRenderTarget(null); R.render(blitScene, postCam);
  }
  // Screen (CSS px) → normalised device coords of the art buffer, matching the blit mapping exactly.
  function toNDC(cx, cy) {
    const sc = P.sc, off = blitMat.uniforms.off.value;
    const dx = cx * P.dpr, dy = P.dh - cy * P.dpr;                            // device px, origin bottom-left like gl_FragCoord
    const ax = (dx + off.x) / sc, ay = (dy + off.y) / sc;
    return new T.Vector2(ax / P.W * 2 - 1, ay / P.H * 2 - 1);
  }
  // Render a small standalone picture (build-menu icons): own targets, same post pass, transparent background.
  function snapshot(scene, w, h, ppu, cx, cy, cz) {
    const opt = { minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false, format: T.RGBAFormat };
    const a = new T.WebGLRenderTarget(w, h, opt); a.depthTexture = new T.DepthTexture(w, h); a.depthTexture.type = T.UnsignedIntType;
    const b = new T.WebGLRenderTarget(w, h, { ...opt, depthBuffer: false });
    const cam = new T.OrthographicCamera(-w / 2 / ppu, w / 2 / ppu, h / 2 / ppu, -h / 2 / ppu, 1, 60);
    cam.position.set(cx, cy + 30 * P.sin, cz + 30 * P.cos); cam.rotation.set(-P.tilt, 0, 0); cam.updateMatrixWorld();
    const u = postMat.uniforms, keep = { tC: u.tC.value, tD: u.tD.value, res: u.res.value.clone(), near: u.near.value, far: u.far.value, tint: u.tint.value, fog: u.fog.value };
    R.setRenderTarget(a); R.setClearColor(0, 0); R.render(scene, cam);
    u.tC.value = a.texture; u.tD.value = a.depthTexture; u.res.value.set(w, h); u.near.value = 1; u.far.value = 60; u.quant.value = 1; u.outl.value = 1; u.rim.value = 1; u.fog.value = 0;
    u.tint.value = new T.Vector3(1, 1, 1);
    R.setRenderTarget(b); R.render(postScene, postCam);
    const px = new Uint8Array(w * h * 4); R.readRenderTargetPixels(b, 0, 0, w, h, px);
    u.tC.value = keep.tC; u.tD.value = keep.tD; u.res.value.copy(keep.res); u.near.value = keep.near; u.far.value = keep.far; u.tint.value = keep.tint; u.fog.value = keep.fog;
    R.setRenderTarget(null); a.dispose(); a.depthTexture.dispose(); b.dispose();
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    g.putImageData(img, 0, 0); return cv;
  }
  function setTint(kind) {
    const t = { day: [1, 1, 1, 0], sunset: [1.1, .94, .82, 0], fog: [.96, .98, 1.02, .16], night: [.75, .8, 1.05, 0] }[kind] || [1, 1, 1, 0];
    P.tint.set(t[0], t[1], t[2]); P.fog = t[3];
  }
  return Object.assign(P, { init, resize, camera, sideCamera, snap, render, toon, variant, setMode, bias, texMat, pixTex, shadowMat, pointsMat, toNDC, setTint, snapshot, LIGHT });
})();
