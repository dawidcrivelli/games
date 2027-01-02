// Start, pętla gry i przełączanie: pokaz w menu (boty same), gra z botami, gospodarz online, gość online. ?test → TEST.step(s), TEST.render(), TEST.S …
// ?seed=, ?stage=0..2 (pora dnia w menu), ?q=0..2 (grafika), ?join=KOD. Zapis: localStorage 'wielblady-*'.
// wymaga: wszystkie poprzednie pliki gry
'use strict';
const GAME = (() => {
  const Q = new URLSearchParams(location.search), TESTM = Q.has('test'), G = { S: null, mode: 'demo', i: 0 }, FACES = ['😎', '🤠', '🧕', '👳', '🧔', '👵', '👸', '🤖', '🦊', '🐸', '👽', '🐫'];
  const get = (k, d) => { try { return localStorage.getItem('wielblady-' + k) ?? d; } catch (e) { return d; } }, set = (k, v) => { try { localStorage.setItem('wielblady-' + k, v); } catch (e) {} };
  let renderer, scene, cam, P = null, t = 0, acc = 0, evN = 0, syncT = 0, tod = -1, face = +get('face', 0), sw = false, jobT = 0;
  G.me = () => ({ n: ($('inName').value.trim() || 'Gracz').slice(0, 12), e: FACES[face] });
  const TICK = .05, prog = () => { const S = G.S; return S ? clamp((S.W.stage + clamp((S.W.cam[WC.order(S.W)[0]].p - S.W.end + WC.LAP)/WC.LAP, 0, 1))/WC.STAGES, .15, 1) : .3; };

  function init() {
    try { renderer = new T.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: TESTM }); } catch (e) { $('load').hidden = true; $('err').hidden = false; return; }
    const ext = renderer.getContext().getExtension('WEBGL_debug_renderer_info'); sw = /swiftshader|llvmpipe|software/i.test(ext ? renderer.getContext().getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''); const q = WORLD.q = Q.has('q') ? +Q.get('q') : sw ? 0 : 2;
    renderer.setPixelRatio(q ? Math.min(2, devicePixelRatio || 1) : .6); renderer.shadowMap.enabled = q > 0; renderer.shadowMap.type = T.PCFSoftShadowMap; scene = new T.Scene(); cam = new T.PerspectiveCamera(40, 2, .15, 1900);
    CAMEL.init(); WORLD.init(scene, renderer); VIEW.init(scene, cam); UI.faces = VIEW.faces(renderer); if (q) P = postInit(renderer, { bloom: .4, thresh: 1.05, tilt: 0, vig: .3, aces: 1 }); if (!P) { renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); }); }
    addEventListener('resize', size); size(); UI.init(); VIEW.input($('c')); VIEW.tap = (x, y) => { if (G.mode === 'demo') return; const i = VIEW.hitTest(x, y); if (i >= 0) UI.pickCamel(i); else if (UI.open) UI.show(false); };
    buttons(); demo(); $('load').hidden = true; addEventListener('pointerdown', () => SND.init(), { capture: true });
    if (TESTM) { document.body.classList.add('test'); window.TEST = { G, step, render, get S() { return G.S; }, solo, VIEW, WORLD, UI, WC, NET, renderer, shot(k, u = 1e9) { VIEW.shot = { k, ph: G.S.ph, t0: -99, until: u, c: -1, stg: G.S.W.stage }; for (let i = 0; i < 40; i++) VIEW.frame(.001, G.S); VIEW.frame(2, G.S); } }; } else requestAnimationFrame(loop);
    setInterval(() => { if (document.hidden && G.mode !== 'guest') logic(Math.min(1.5, (performance.now() - lastT)/1000)); }, 500);      // karta w tle: gospodarz liczy dalej, żeby goście nie stali
    if (Q.get('join') && /^[a-z]{5}$/i.test(Q.get('join'))) NET.open(Q.get('join').toLowerCase());
  }
  function size() { renderer.setSize(innerWidth, innerHeight, false); if (P) postSize(P); }
  function buttons() {
    $('inName').value = get('name', ''); $('inName').onchange = () => set('name', $('inName').value.trim()); $('bFace').textContent = FACES[face]; $('bFace').onclick = () => { face = (face + 1) % FACES.length; $('bFace').textContent = FACES[face]; set('face', face); SND.ui('tap'); };
    const seg = (id, k, d) => { const e = $(id), v = get(k, d), up = v => e.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v)); up(v); e.onclick = x => { const b = x.target.closest('button'); if (b) { set(k, b.dataset.v); up(b.dataset.v); SND.ui('tap'); } }; }; seg('lvl', 'lvl', '1'); seg('cnt', 'cnt', '4');
    tap('bSolo', () => solo()); tap('bNet', () => NET.open()); tap('bHow', UI.how); tap('bCast', UI.cast); SND.voice = get('voice', '0') === '1'; const mu = () => $('bMute').textContent = SND.muted() ? '🔇' : '🔊'; mu(); lektorWl(SND.voice && !SND.muted()); tap('bMute', () => { SND.mute(!SND.muted()); mu(); });
    tap('bPause', () => { G.paused = G.mode === 'solo'; const d = UI.dlg(`<h2>${G.paused ? 'Przerwa na daktyle' : 'Menu'}</h2><div class="bt"><button class="btn" data-x>${G.paused ? 'Gramy dalej' : 'Wróć'}</button><button class="btn dk" id="pVo">Komentator na głos: ${SND.voice ? 'tak' : 'nie'}</button><button class="btn dk" id="pHo">Jak grać?</button><button class="btn dk" id="pEx">Zakończ grę</button></div>`, 1); d.addEventListener('click', e => { if (e.target.closest('[data-x]')) G.paused = false; }); $('pVo').onclick = () => { SND.voice = !SND.voice; set('voice', SND.voice ? '1' : '0'); lektorWl(SND.voice && !SND.muted()); $('pVo').textContent = 'Komentator na głos: ' + (SND.voice ? 'tak' : 'nie'); if (SND.voice) lektor('Szybciej, wielbłądy!', { pilne: 1 }); }; $('pHo').onclick = UI.how; $('pEx').onclick = () => { UI.undlg(); G.exit(); }; });
  }
  // ---------- tryby
  function begin(S, mode, i) { G.S = S; G.mode = mode; G.i = i; G.paused = false; evN = S.en || 0; acc = 0; UI.hidePay = -1; UI.hideEnd = false; VIEW.reset(); VIEW.demo = mode === 'demo'; VIEW.follow = -1; VIEW.delay = mode === 'guest' ? .24 : .07; UI.reset(); $('title').hidden = mode !== 'demo'; $('hud').hidden = mode === 'demo'; VIEW.noLabels = mode === 'demo'; setTod(S.W.stage, true); return S; }
  function demo() { const S = WC.newGame({ total: 3, players: [], intro: 9, seed: Q.has('seed') ? +Q.get('seed') : undefined }); begin(S, 'demo', -1); if (Q.has('stage')) setTod(+Q.get('stage'), true); VIEW.demo = true; }
  function solo() { return begin(WC.newGame({ players: [G.me()], total: +get('cnt', 4), lvl: +get('lvl', 1), seed: Q.has('seed') ? +Q.get('seed') : undefined }), 'solo', 0); }
  G.startHost = pl => begin(WC.newGame({ players: pl, total: Math.max(pl.length, +get('cnt', 4)), lvl: +get('lvl', 1), intro: 26 }), 'host', 0);
  G.guestState = (f, m, fresh, ev) => { if (fresh) { const S = { ev: [], en: 0, W: {} }; WC.unpackSlow(S, m); WC.unpackFast(S, f); begin(S, 'guest', m.me); VIEW.push(S); return; } const S = G.S; if (!S || G.mode !== 'guest') return; if (m) { WC.unpackSlow(S, m); G.i = m.me; } if (f) { WC.unpackFast(S, f); VIEW.push(S); } if (ev) for (const e of ev) event(e); };
  G.adopt = () => { WC.adopt(G.S, G.i); G.mode = 'solo'; VIEW.delay = .07; evN = G.S.en; };
  G.exit = () => { if (NET.role) NET.leave(true); $('pay').hidden = true; if (Q.has('join')) history.replaceState(null, '', location.pathname); demo(); };
  G.canAgain = () => G.mode !== 'guest'; G.again = () => { if (G.mode === 'host') NET.start(); else solo(); };
  G.cmd = async q => G.mode === 'guest' ? NET.cmd(q) : G.S && G.i >= 0 ? WC.cmd(G.S, G.i, q) : { err: '?' };
  function setTod(i, now) { if (i === tod) return; tod = i; if (now || TESTM) { WORLD.time(i); return; } const f = $('fade'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); setTimeout(() => WORLD.time(tod), 420); }
  function event(e) { const K = VIEW.K[e.c], hid = K && WC.hidden(G.S.W.cam[e.c].p); if (!hid || ['finish', 'reveal', 'firstOut'].includes(e.k)) VIEW.event(e); if (G.mode === 'demo') return; const d = K && !hid ? K.g.position.distanceTo(cam.position) : 20; if (!hid || ['firstOut', 'reveal'].includes(e.k)) SND.ev(e, clamp(1.25 - d/48, .1, 1)); UI.event(e, hid); }
  // ---------- pętla
  let lastT = performance.now();
  function logic(dt) { const S = G.S; if (!S || G.paused || G.mode === 'guest') return; acc += Math.min(dt, 2); while (acc >= TICK) { acc -= TICK; WC.tick(S, TICK); VIEW.push(S); const ev = S.ev.filter(e => e.i > evN); evN = S.en; for (const e of ev) event(e); } lastT = performance.now();
    if (G.mode === 'demo' && S.ph === 'finish' && S.pt < .2) demo(); NET.push(S); }
  function view(dt) { const S = G.S; if (!S) return; t += dt; if (S.W.stage !== tod && G.mode !== 'demo') setTod(S.W.stage); const slow = S.ph === 'finish' ? .35 : 1; VIEW.slow = 1; UI.hudShift = 0; VIEW.shift = G.mode === 'demo' ? -.14 : UI.open ? .24 : 0; VIEW.frame(G.paused ? 0 : dt, S);
    WORLD.update(t, G.paused ? .0001 : dt, cam, { storm: S.W.storm > 0, worm: S.W.worm, wormP: S.W.wormP, traps: S.W.traps, focus: VIEW.focus, cheer: S.ph === 'finish' || S.ph === 'end' || (S.ph === 'race' && S.W.end - S.W.cam[WC.order(S.W)[0]].p < 60) }); if (G.mode !== 'demo') { UI.dots(); if ((syncT -= dt) < 0) { syncT = .2; UI.sync(S, G.i); if (S.ph === 'race') UI.leader(S); } }
    let sp = 0, n = 99; for (const K of VIEW.K) if (!K.hid) { const d = K.g.position.distanceTo(cam.position); if (d < n) { n = d; sp = Math.abs(K.sv || 0); } } SND.frame(dt, { storm: WORLD.storm, speed: G.mode === 'demo' ? 0 : sp, near: clamp(1.4 - n/24, 0, 1), race: G.mode === 'demo' ? .3 : prog() }); }
  function render() { scene.updateMatrixWorld(); const q = WORLD.TIMES[WORLD.tod]; if (P) { P.bloom = q.bloom; P.mOut.uniforms.expo.value = q.ex; postRender(P, scene, cam); } else { renderer.toneMappingExposure = q.ex; renderer.setRenderTarget(null); renderer.render(scene, cam); } }
  function loop(now) { requestAnimationFrame(loop); const dt = Math.min(.1, Math.max(.001, (now - (loop.l || now))/1000)); loop.l = now; logic(dt); if (G.mode !== 'guest' && !G.paused) WC.sampleFor(G.S, 2.5); view(dt); render(); }
  function step(s) { for (let n = Math.round(s/.05); n > 0; n--) { logic(.05001); if (G.mode !== 'guest' && n % 8 === 0) WC.sampleFor(G.S, 10); view(.05); } }
  G.init = init; return G;
})();
Promise.race([document.fonts ? Promise.all([document.fonts.load('800 40px Changa', 'Łą'), document.fonts.load('600 20px Changa', 'Łą')]) : 0, new Promise(r => setTimeout(r, 1500))]).catch(() => 0).then(() => setTimeout(GAME.init, 30));
