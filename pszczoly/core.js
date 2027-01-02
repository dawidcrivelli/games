'use strict';
// Pszczółki — rdzeń: renderer, światło, stan gry, sterowanie (gałka w locie, strzałki w tańcu, palec), kamera, HUD, napisy i lektor.
// Poziomy: LV.taniec / lot / kwiat / plaster / obrona (osobne pliki), każdy { start(), update(dt), stop(), down/move/up(x, y), bot(dt) }.
// ?test — bez pętli rAF (TEST.step, TEST.render) · ?hq — pełna grafika także w teście · ?lite — słaba · ?cykl=2 · ?wszystkie — otwarte poziomy.
if (!window.THREE) { $('err').style.display = 'grid'; $('menu').hidden = true; throw new Error('brak three.js'); }
const Q = new URLSearchParams(location.search), IS_TEST = Q.has('test'), V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
seed = 77; if (IS_TEST) document.body.classList.add('test');
const GL_NAME = (() => { try { const g = document.createElement('canvas').getContext('webgl'), e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; } catch (e) { return ''; } })();
const LITE = !Q.has('hq') && (Q.has('lite') || /swiftshader|llvmpipe|software/i.test(GL_NAME));
const renderer = new T.WebGLRenderer({ canvas: $('c'), antialias: !LITE, powerPreference: 'high-performance' });
renderer.setPixelRatio(LITE ? (IS_TEST ? 1 : .6) : Math.min(devicePixelRatio || 1, 2)); renderer.shadowMap.enabled = !LITE; renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(); scene.fog = new T.Fog(0xd8ecd0, 30, 140);
const camera = new T.PerspectiveCamera(50, 1, .1, 700); scene.add(camera);
const POST = LITE ? null : postInit(renderer, { bloom: .5, thresh: 1, tilt: .5, vig: .22 });
const hemi = new T.HemisphereLight(0xffffff, 0x557030, .6), sun = new T.DirectionalLight(0xfff0d0, .8); sun.castShadow = !LITE; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 120 }); scene.add(hemi, sun, sun.target);
const SUN_DIR = V3(0, .6, 1).normalize(), sunAt = V3();
const sky = GLOW.sky(420); scene.add(sky);
particlesInit(scene, 1200);

/* ---------- kolory kwiatów (każdy kolor = inny kształt) i miodu ---------- */
const KOL = {
  red:    { hex: 0xff3a2c, css: '#ff3a2c', kind: 'poppy',  nom: 'czerwone', gen: 'czerwonych', one: 'czerwony' },
  blue:   { hex: 0x3f74ff, css: '#3f74ff', kind: 'corn',   nom: 'niebieskie', gen: 'niebieskich', one: 'niebieski' },
  pink:   { hex: 0xff58b0, css: '#ff58b0', kind: 'cosmos', nom: 'różowe', gen: 'różowych', one: 'różowy' },
  yellow: { hex: 0xffcf1e, css: '#ffc81e', kind: 'sun',    nom: 'żółte', gen: 'żółtych', one: 'żółty' },
  white:  { hex: 0xffffff, css: '#ffffff', kind: 'daisy',  nom: 'białe', gen: 'białych', one: 'biały' },
};
const KOLEJ = ['red', 'blue', 'pink', 'yellow', 'white'];

/* ---------- stan ---------- */
const LEVELS = ['taniec', 'lot', 'kwiat', 'plaster', 'obrona'], NAZWY = ['Taniec pszczół', 'Lot nad łąką', 'Słodki nektar', 'Układanie miodu', 'Szerszeń!'];
const G = { cyc: 0, lv: -1, t: 0, lt: 0, run: false, paused: false, queue: [], err: 0, hints: 0, color: 'red', muted: false, bot: false, shake: 0, stats: {} };
const LV = {};
const SAVE = { cyc: 0, open: 0, st: [0, 0, 0, 0, 0], done: false };
try { const s = JSON.parse(localStorage.getItem('pszczoly') || 'null'); if (s) { SAVE.cyc = Math.max(0, s.cyc | 0); SAVE.open = clamp(s.open | 0, 0, 4); if (Array.isArray(s.st)) SAVE.st = [0, 1, 2, 3, 4].map(i => clamp(s.st[i] | 0, 0, 3)); SAVE.done = !!s.done; } G.muted = localStorage.getItem('pszczoly-cisza') === '1'; } catch (e) {}
if (Q.has('cykl')) SAVE.cyc = Math.max(0, +Q.get('cykl') - 1 || 0); if (Q.has('wszystkie')) { SAVE.open = 4; SAVE.done = true; }
const save = () => { try { localStorage.setItem('pszczoly', JSON.stringify(SAVE)); } catch (e) {} };
G.cyc = SAVE.cyc; G.color = KOLEJ[G.cyc % 5]; AU.muted = () => G.muted;
const later = (s, fn) => G.queue.push({ t: G.t + s, fn });         // opóźnienia w czasie gry (TEST.step je liczy)
const pal = c => new T.Color(c);

/* ---------- bohaterka ---------- */
const hatOf = c => c <= 0 ? 0 : (c - 1) % INSECTS.HATS + 1;
const ME = INSECTS.bee({ fur: LITE ? 4 : 13, hat: hatOf(G.cyc) }); scene.add(ME.g);

/* ---------- sterowanie: gałka w locie (JOY), strzałki w tańcu i na klawiaturze, palec na ekranie ---------- */
const keys = { up: 0, down: 0, left: 0, right: 0 }, PRESS = [];
for (const [id, k] of [['pU', 'up'], ['pD', 'down'], ['pL', 'left'], ['pR', 'right']]) { holdBtn(id, k, keys); $(id).addEventListener('pointerdown', () => press(k)); }
const JOY = joystick($('joy')), BOTJ = { x: 0, y: 0 }, stick = () => JOY.on ? JOY : BOTJ;      // BOTJ — gałka bota
const KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
addEventListener('keydown', e => { const k = KEYMAP[e.code]; if (k) { e.preventDefault(); if (!keys[k]) press(k); keys[k] = 1; } else if (e.code === 'Space' && G.run) { e.preventDefault(); bzz(); } });
addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) keys[k] = 0; });
const noKeys = () => { keys.up = keys.down = keys.left = keys.right = BOTJ.x = BOTJ.y = 0; }; addEventListener('blur', noKeys);
function press(k) { const L = LV[LEVELS[G.lv]]; if (G.run && !G.paused && L && L.press) L.press(k); }
const readInput = () => [clamp(keys.right - keys.left, -1, 1), clamp(keys.up - keys.down, -1, 1)];
function bzz() { const L = LV[LEVELS[G.lv]]; if (!G.run || G.paused) return; DZ.honk(); if (L && L.honk) L.honk(); }
$('bBzz').addEventListener('pointerdown', e => { e.preventDefault(); bzz(); });
// narzędzie nad palcem: 12 mm ekranu (CSS: 96 px = cal, telefon ok. 160 px/cal); przy samym dotknięciu punkt pod palcem, przy przeciąganiu odsuwa się w górę
const LIFT = 12/25.4*150, PT = { on: false, x: 0, y: 0, x0: 0, y0: 0, lift: 0, id: -1 };
$('c').addEventListener('pointerdown', e => { if (!G.run || G.paused || PT.on) return; Object.assign(PT, { on: true, id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, lift: 0 }); try { $('c').setPointerCapture(e.pointerId); } catch (_) {} ptr('down'); });
addEventListener('pointermove', e => { if (!PT.on || e.pointerId !== PT.id) return; PT.x = e.clientX; PT.y = e.clientY; PT.lift = Math.max(PT.lift, clamp(Math.hypot(PT.x - PT.x0, PT.y - PT.y0)*1.1, 0, LIFT)); ptr('move'); });
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, e => { if (PT.on && e.pointerId === PT.id) { PT.on = false; ptr('up'); } });
function ptr(k) { const L = LV[LEVELS[G.lv]]; if (L && L[k]) L[k](PT.x, PT.y); }
document.addEventListener('touchmove', e => { if (G.run) e.preventDefault(); }, { passive: false }); document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());
const ray = new T.Raycaster(), _p2 = new T.Vector2();
function toPlane(x, y, plane, out) { ray.setFromCamera(_p2.set(x/innerWidth*2 - 1, 1 - y/innerHeight*2), camera); return ray.ray.intersectPlane(plane, out); }
function toScreen(p) { const v = p.clone().project(camera); return { x: (v.x + 1)/2*innerWidth, y: (1 - v.y)/2*innerHeight, ok: v.z < 1 }; }

/* ---------- kamera ---------- */
const CAM = { p: V3(0, 3, 8), l: V3(), tp: V3(0, 3, 8), tl: V3(), k: 4, fov: 50 };
function camTo(p, l, k = 4, snap = false) { CAM.tp.copy(p); CAM.tl.copy(l); CAM.k = k; if (snap) { CAM.p.copy(p); CAM.l.copy(l); } }
function camUpdate(dt) { const k = 1 - Math.exp(-CAM.k*dt); CAM.p.lerp(CAM.tp, k); CAM.l.lerp(CAM.tl, k); camera.position.copy(CAM.p); if (G.shake > 0) { G.shake = Math.max(0, G.shake - dt*1.6); camera.position.x += Math.sin(G.t*71)*G.shake*.12; camera.position.y += Math.cos(G.t*83)*G.shake*.1; } camera.lookAt(CAM.l); if (Math.abs(camera.fov - CAM.fov) > .01) { camera.fov += (CAM.fov - camera.fov)*k; camera.updateProjectionMatrix(); } }

/* ---------- światło sceny ---------- */
let world = '';
function setLight(w) {
  scene.fog.color.set(w.fog); scene.fog.near = w.fn; scene.fog.far = w.ff; scene.background = pal(w.fog); SUN_DIR.set(...w.sd).normalize(); sun.color.set(w.sc); sun.intensity = w.si; hemi.color.set(w.hs); hemi.groundColor.set(w.hg); hemi.intensity = w.hi;
  INSECTS.light(SUN_DIR, pal(w.sc).multiplyScalar(w.si), pal(w.hs).multiplyScalar(w.hi), pal(w.hg).multiplyScalar(w.hi)); COMB.U.sun.value.copy(SUN_DIR);
  const u = sky.material.uniforms; sky.visible = !!w.top; if (w.top) { u.top.value.set(w.top); u.hor.value.set(w.hor); u.sunCol.value.set(w.sunc || w.sc); u.sunDir.value.copy(SUN_DIR); u.cloud.value.set(w.cloud || 0xffffff); u.cov.value = w.cov ?? .5; u.stars.value = w.stars || 0; }
  if (POST) { POST.bloom = w.bloom ?? .5; POST.thresh = w.thresh ?? 1; POST.tilt = w.tilt ?? .4; POST.rays = w.rays || 0; POST.vig = w.vig ?? .22; } G.rays = w.rays || 0;
}
function sunFollow(p, d = 50) { sun.target.position.copy(p); sun.position.copy(p).addScaledVector(SUN_DIR, d); }
const _sv = V3(), _cd = V3();
function raysUpdate() { if (!POST || !G.rays) return; if (G.raySrc) _sv.copy(G.raySrc); else _sv.copy(camera.position).addScaledVector(SUN_DIR, 300); camera.getWorldDirection(_cd); const f = _cd.dot(_sv.clone().sub(camera.position).normalize()); _sv.project(camera); const off = Math.max(Math.abs(_sv.x), Math.abs(_sv.y));
  POST.sun.set(_sv.x*.5 + .5, _sv.y*.5 + .5); POST.rays = f > .15 ? G.rays*clamp(2.6 - off, 0, 1)*clamp((f - .15)*3, 0, 1) : 0; }
const resize = () => { fitView(renderer, camera)(); if (POST) postSize(POST); }; addEventListener('resize', resize); resize();
function draw() { raysUpdate(); if (POST) postRender(POST, scene, camera); else renderer.render(scene, camera); }

/* ---------- iskry ---------- */
const _c = new T.Color();
function spark(p, n, color, v = 2, life = .8, grav = 2) { _c.set(color); for (let i = 0; i < n; i++) { const a = Math.random()*TAU, e = Math.acos(Math.random()*2 - 1), s = v*(.4 + Math.random()*.8), b = 1 + Math.random()*.9; emit(p.x, p.y, p.z, Math.cos(a)*Math.sin(e)*s, Math.cos(e)*s, Math.sin(a)*Math.sin(e)*s, life*(.5 + Math.random()*.7), _c.r*b, _c.g*b, _c.b*b, grav); } }
const RINGS = [...Array(6)].map(() => { const m = new T.Mesh(new T.RingGeometry(.82, 1, 48), new T.MeshBasicMaterial({ color: 0xffd060, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); m.visible = false; m.userData.t = 0; scene.add(m); return m; });
function ringFx(p, color, r = 4, flat = true) { const m = RINGS.find(q => !q.visible) || RINGS[0]; m.visible = true; m.position.copy(p); m.userData.t = 0; m.userData.r = r; m.material.color.set(color); if (flat) m.rotation.set(-PI/2, 0, 0); else m.quaternion.copy(camera.quaternion); }
function fxUpdate(dt) { updateParticles(dt); for (const m of RINGS) if (m.visible) { m.userData.t += dt*1.6; const t = m.userData.t; if (t >= 1) { m.visible = false; continue; } m.scale.setScalar(.2 + m.userData.r*(1 - (1 - t)*(1 - t))); m.material.opacity = (1 - t)*.9; } }

/* ---------- HUD ---------- */
const FL = (c, s = 30) => `<svg viewBox="-16 -16 32 32" width="${s}" height="${s}">${[0, 1, 2, 3, 4, 5].map(i => `<ellipse cx="0" cy="-8.6" rx="5.3" ry="6.6" fill="${c}" stroke="#5a2f0c" stroke-width="1.6" transform="rotate(${i*60})"/>`).join('')}<circle r="5" fill="#ffc81e" stroke="#5a2f0c" stroke-width="1.6"/></svg>`;
const DROP = (c = '#ffae1a', s = 30) => `<svg viewBox="-12 -15 24 30" width="${s*.8}" height="${s}"><path d="M0-13C5-5 9 0 9 5A9 9 0 0 1-9 5C-9 0-5-5 0-13Z" fill="${c}" stroke="#5a2f0c" stroke-width="1.8"/><path d="M-4.5 5a4.5 4.5 0 0 0 3 4.4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".85"/></svg>`;
const BEE = (s = 30) => `<svg viewBox="-16 -14 32 28" width="${s*1.1}" height="${s}"><ellipse cx="-4" cy="-8" rx="6" ry="5" fill="#e4f6ff" stroke="#5a2f0c" stroke-width="1.4" transform="rotate(-20 -4 -8)"/><ellipse cx="4" cy="-8.6" rx="5" ry="4.6" fill="#e4f6ff" stroke="#5a2f0c" stroke-width="1.4" transform="rotate(24 4 -8)"/><ellipse cx="0" cy="2" rx="12" ry="8.6" fill="#ffc22e" stroke="#5a2f0c" stroke-width="1.6"/><path d="M-5-5.6v15.4M0-6.4v17" stroke="#5a2f0c" stroke-width="3"/><circle cx="7.4" cy="0" r="1.9" fill="#2a1408"/><path d="M5.6 4.6q2 1.8 4 .2" fill="none" stroke="#2a1408" stroke-width="1.3" stroke-linecap="round"/></svg>`;
const STAR = on => `<svg viewBox="0 0 24 24"><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.2L12 18l-6.4 3.5L7 14.300l-5.300-5 7.200-.9z" fill="${on ? '#ffc81e' : 'rgba(90,47,12,.22)'}" stroke="${on ? '#7a3d08' : 'rgba(90,47,12,.35)'}" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
function goal(icon, n, max) { $('goal').innerHTML = max > 10 ? `${icon}<div class="bar"><i style="width:${(n/max*100).toFixed(0)}%"></i></div>` : [...Array(max)].map((_, i) => `<span class="${i < n ? 'on' : ''}">${icon}</span>`).join(''); }
let sayT = 0, lastSay = '';
function say(txt, o = {}) { if (txt === lastSay && sayT > 0 && !o.again) return; lastSay = txt; $('say').textContent = txt; $('say').classList.add('on'); sayT = o.ms || clamp(txt.length*.085, 2, 5); lektor(txt, { pilne: o.now !== false }); }
function ban(txt, c = '#ffd23f') { const d = document.createElement('div'); d.className = 'ban'; d.style.color = c; d.textContent = txt; $('hud').append(d); setTimeout(() => d.remove(), 1500); }
const BRAWO = ['Super!', 'Brawo!', 'Świetnie!', 'Ekstra!', 'Mniam!']; let brawoI = 0; const brawo = () => ban(BRAWO[brawoI++ % BRAWO.length]);
function pads(on, bz) { $('pad').hidden = on !== true; $('joy').hidden = on !== 'joy'; $('bBzz').hidden = !bz; if (on !== 'joy') JOY.reset(); if (!on) noKeys(); }      // on: true = strzałki, 'joy' = gałka

/* ---------- wspólne omijanie się: wszystko, co lata, ma promień; nic w nic nie wchodzi ---------- */
const BODIES = [];                                 // { p: Vector3, r, fix, tag } — latające i duże rzeczy bieżącego poziomu
function separate() { for (let n = 0; n < 5; n++) for (let i = 0; i < BODIES.length; i++) for (let j = i + 1; j < BODIES.length; j++) { const a = BODIES[i], b = BODIES[j]; if ((a.fix && b.fix) || a.off || b.off || a.skip === b || b.skip === a) continue; const dx = b.p.x - a.p.x, dy = (b.p.y - a.p.y)*(a.flat || b.flat ? 0 : 1), dz = b.p.z - a.p.z, R = a.r + b.r, d2 = dx*dx + dy*dy + dz*dz; if (!(d2 < R*R)) continue;
  if ((a.flat && b.p.y > a.top) || (b.flat && a.p.y > b.top)) continue; const d = Math.sqrt(d2) || .001, k = (R - d)/d, ux = d2 ? dx*k : R, uz = dz*k, uy = dy*k, wa = a.fix ? 0 : b.fix ? 1 : a.w/(a.w + b.w), wb = b.fix ? 0 : 1 - wa; a.p.x -= ux*wa; a.p.y -= uy*wa; a.p.z -= uz*wa; b.p.x += ux*wb; b.p.y += uy*wb; b.p.z += uz*wb; } }
function overlaps(tol = .12) { let n = 0; for (let i = 0; i < BODIES.length; i++) for (let j = i + 1; j < BODIES.length; j++) { const a = BODIES[i], b = BODIES[j]; if ((a.fix && b.fix) || a.off || b.off || a.skip === b || b.skip === a) continue; if ((a.flat && b.p.y > a.top) || (b.flat && a.p.y > b.top)) continue; const fl = a.flat || b.flat, d = Math.hypot(b.p.x - a.p.x, fl ? 0 : b.p.y - a.p.y, b.p.z - a.p.z); if (d < a.r + b.r - tol) n++; } return n; }
const body = (p, r, o = {}) => { const b = Object.assign({ p, r, w: 1/(r*r) }, o); BODIES.push(b); return b; };
