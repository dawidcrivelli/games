// Efekty ekranowe (bez dodatków three.js): poświata jasnych miejsc (bloom), lekkie rozmycie góry i dołu kadru (wygląd miniatury), winieta.
// Scena rysowana do bufora HDR (połówkowe liczby zmiennoprzecinkowe, MSAA w WebGL2): świeci tylko to, co jaśniejsze niż `thresh`
// (odbłyski, materiały Basic z kolorem > 1, iskry) — białe powierzchnie nie rozlewają się w mgłę.
// postInit(renderer, { msaa, bloom, thresh, tilt, vig }) → P albo null (brak buforów HDR — rysuj zwykłym renderer.render);
// postSize(P) po zmianie rozmiaru lub pixelRatio · postRender(P, scene, camera) zamiast renderer.render · P.bloom / P.thresh / P.tilt / P.vig do zmiany w locie.
// Promienie słońca (opcja): P.rays > 0 i P.sun (Vector2: miejsce światła na ekranie, 0..1) — jasne miejsca rozciągnięte od światła,
// rzeczy przed słońcem rzucają w nich smugi cienia. Domyślnie 0 (bez dodatkowych przebiegów).
// Kolory liniowe (opcja { aces: ekspozycja }): scena w przestrzeni liniowej, na końcu krzywa filmowa ACES i zapis sRGB. Domyślnie bez zmian.
// wymaga: lib/3d/three.js
'use strict';
function postInit(renderer, o = {}) {
  const gl = renderer.getContext(), gl2 = renderer.capabilities.isWebGL2;
  if (!(gl2 ? gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float') : gl.getExtension('EXT_color_buffer_half_float') && gl.getExtension('OES_texture_half_float_linear'))) return null;
  const opt = { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, stencilBuffer: false };
  const P = { r: renderer, bloom: o.bloom ?? .7, thresh: o.thresh ?? 1, tilt: o.tilt ?? .6, vig: o.vig ?? .25, rays: o.rays ?? 0, sun: new T.Vector2(.5, .8),
    scene: new T.Scene(), cam: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), size: new T.Vector2() };
  P.rtS = gl2 && o.msaa !== false ? new T.WebGLMultisampleRenderTarget(4, 4, Object.assign({}, opt, { depthBuffer: true })) : new T.WebGLRenderTarget(4, 4, Object.assign({}, opt, { depthBuffer: true }));
  if (P.rtS.isWebGLMultisampleRenderTarget) P.rtS.samples = 4;
  P.rtC = new T.WebGLRenderTarget(4, 4, opt); P.rtA = new T.WebGLRenderTarget(4, 4, opt); P.rtB = new T.WebGLRenderTarget(4, 4, opt);
  const vs = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const mat = (fs, u) => new T.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 vUv; uniform sampler2D t; uniform vec2 px;\n' + fs, uniforms: Object.assign({ t: { value: null }, px: { value: new T.Vector2() } }, u), depthTest: false, depthWrite: false });
  // zmniejszenie 4× (4 próbki dwuliniowe = uśrednienie 4×4 pikseli; bez migotania drobnych odbłysków)
  P.mDown = mat('void main() { vec4 c = texture2D(t, vUv + px*vec2(-1., -1.)) + texture2D(t, vUv + px*vec2(1., -1.)) + texture2D(t, vUv + px*vec2(-1., 1.)) + texture2D(t, vUv + px*vec2(1., 1.)); gl_FragColor = min(c*.25, vec4(16.)); }');
  // (piksel bez wartości liczbowej nie może rozlać się na cały kadr)
  P.mBright = mat('uniform float th; void main() { vec3 c = texture2D(t, vUv).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = l >= 0. && l < 1e5 ? vec4(c*smoothstep(th, th + .35, l), 1.) : vec4(0., 0., 0., 1.); }', { th: { value: 1 } });
  P.mBlur = mat('uniform vec2 dir; void main() { vec2 d = dir*px; gl_FragColor = texture2D(t, vUv)*.227 + (texture2D(t, vUv + d*1.385) + texture2D(t, vUv - d*1.385))*.316 + (texture2D(t, vUv + d*3.231) + texture2D(t, vUv - d*3.231))*.0703; }', { dir: { value: new T.Vector2() } });
  P.mOut = mat('uniform sampler2D tb, tc; uniform float bloom, tilt, vig, expo;\n' +
    'void main() { vec3 c = texture2D(t, vUv).rgb; float k = smoothstep(.22, .5, abs(vUv.y - .5))*tilt; c = mix(c, texture2D(tc, vUv).rgb, k);\n' +
    '  c += texture2D(tb, vUv).rgb*bloom; vec2 q = vUv - .5; c *= 1. - vig*smoothstep(.25, .85, dot(q, q)*2.2); ' + (o.aces ? 'c *= expo; c = clamp(c*(2.51*c + .03)/(c*(2.43*c + .59) + .14), 0., 1.); c = mix(c*12.92, 1.055*pow(max(c, vec3(.0031308)), vec3(1./2.4)) - .055, step(.0031308, c)); ' : '') + 'gl_FragColor = vec4(c, 1.); }',
    { tb: { value: null }, tc: { value: null }, bloom: { value: 0 }, tilt: { value: 0 }, vig: { value: 0 }, expo: { value: o.aces || 1 } });
  P.mRays = mat('uniform vec2 sun; uniform float len, dec; void main() { vec2 d = (sun - vUv)*len/14.; vec2 q = vUv; vec3 c = vec3(0.); float w = 1., s = 0.; for (int i = 0; i < 14; i++) { c += min(texture2D(t, q).rgb, vec3(2.))*w; s += w; w *= dec; q += d; } gl_FragColor = vec4(c/s, 1.); }', { sun: { value: P.sun }, len: { value: .8 }, dec: { value: .97 } });
  P.mAdd = mat('uniform float k; void main() { gl_FragColor = vec4(texture2D(t, vUv).rgb*k, 1.); }', { k: { value: 1 } }); P.mAdd.blending = T.AdditiveBlending; P.mAdd.transparent = true;
  P.rtR = null;
  P.quad = new T.Mesh(new T.PlaneGeometry(2, 2), P.mDown); P.quad.frustumCulled = false; P.scene.add(P.quad);
  postSize(P);
  renderer.setRenderTarget(P.rtS); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; renderer.setRenderTarget(null);   // sterownik nie umie takiego bufora → bez efektów
  return ok ? P : null;
}
function postSize(P) {
  P.r.getDrawingBufferSize(P.size); const w = Math.max(4, P.size.x), h = Math.max(4, P.size.y), qw = Math.max(2, w >> 2), qh = Math.max(2, h >> 2);
  if (P.rtS.width === w && P.rtS.height === h) return;
  P.rtS.setSize(w, h); P.rtC.setSize(qw, qh); P.rtA.setSize(qw, qh); P.rtB.setSize(qw, qh); if (P.rtR) P.rtR.setSize(qw, qh);
}
function postRender(P, scene, camera) {
  const r = P.r, pass = (m, src, dst, pw, ph) => { m.uniforms.t.value = src.texture; m.uniforms.px.value.set(1/pw, 1/ph); P.quad.material = m; r.setRenderTarget(dst); r.render(P.scene, P.cam); };
  const w = P.rtS.width, h = P.rtS.height, qw = P.rtC.width, qh = P.rtC.height;
  r.setRenderTarget(P.rtS); r.render(scene, camera);
  pass(P.mDown, P.rtS, P.rtC, w, h);
  P.mBright.uniforms.th.value = P.thresh; pass(P.mBright, P.rtC, P.rtA, qw, qh);
  if (P.rays > 0) { if (!P.rtR) P.rtR = P.rtA.clone(); const l = P.mRays.uniforms.len; l.value = .75; pass(P.mRays, P.rtA, P.rtB, qw, qh); l.value = .75/14*1.6; pass(P.mRays, P.rtB, P.rtR, qw, qh); }      // dwa przebiegi po 14 próbek: gładkie smugi
  for (const s of [1, 2.2]) { P.mBlur.uniforms.dir.value.set(s, 0); pass(P.mBlur, P.rtA, P.rtB, qw, qh); P.mBlur.uniforms.dir.value.set(0, s); pass(P.mBlur, P.rtB, P.rtA, qw, qh); }
  if (P.rays > 0) { const ac = r.autoClear; r.autoClear = false; P.mAdd.uniforms.k.value = P.rays/Math.max(.05, P.bloom); pass(P.mAdd, P.rtR, P.rtA, qw, qh); r.autoClear = ac; }
  const u = P.mOut.uniforms; u.tb.value = P.rtA.texture; u.tc.value = P.rtC.texture; u.bloom.value = P.bloom; u.tilt.value = P.tilt; u.vig.value = P.vig;
  pass(P.mOut, P.rtS, null, w, h);
}
