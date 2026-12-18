'use strict';
if (!window.THREE) { $('err').style.display = 'flex'; $('menu').hidden = true; throw new Error('brak three.js'); }

/* =====================================================================
   USTAWIENIA I STAN
   ===================================================================== */
const S = { ctrl:'arrows', cam:0, veh:'car', muted:false, running:false, arcade:false, over:false, started:false, clock:0 };
let best = 0; const GAR = { bank:0, own:['p0', 'h0'], paint:'p0', horn:'h0', jump:0 };
try { const sv = JSON.parse(localStorage.getItem('taxiciuchciowo') || 'null'); if (sv) { S.muted = !!sv.muted; if (['arrows', 'joy', 'tilt'].includes(sv.ctrl)) S.ctrl = sv.ctrl; best = sv.best | 0; if (sv.gar && Array.isArray(sv.gar.own)) Object.assign(GAR, sv.gar); } } catch (e) {}
const save = () => { try { localStorage.setItem('taxiciuchciowo', JSON.stringify({ muted:S.muted, ctrl:S.ctrl, best, gar:GAR })); } catch (e) {} };
seed = (/^#s(\d+)$/.test(location.hash) ? +location.hash.slice(2) : Math.random()*2147483647) | 0;

let time = 0;
const tmpV = new T.Vector3();

/* =====================================================================
   RENDERER, SCENA, ŚWIATŁO, NARZĘDZIA (wspólne z Ciuchcią)
   ===================================================================== */
const renderer = new T.WebGLRenderer({ canvas:$('c'), antialias:true, powerPreference:'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene();
scene.fog = new T.Fog(0xcfe8f3, 110, 420);
const camera = new T.PerspectiveCamera(55, 1, 0.12, 1500);
const resize = fitView(renderer, camera);          // lib/3d/view.js
scene.add(camera);

const hemi = new T.HemisphereLight(0xdff1ff, 0x7d7040, 0.56); scene.add(hemi);
const sun = new T.DirectionalLight(0xfff1d0, 0.72);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const sc = sun.shadow.camera; sc.left = -19; sc.right = 19; sc.top = 19; sc.bottom = -19; sc.near = 1; sc.far = 160;
sun.shadow.bias = -0.0006;
scene.add(sun); scene.add(sun.target);
const SUN_DIR = new T.Vector3(26, 46, 20);

sc.left = -32; sc.right = 32; sc.top = 32; sc.bottom = -32; sc.updateProjectionMatrix();

const M = townPalette();                          // paleta, łąka, miasto, rekwizyty: models/town.js

/* ---------- pomocnicze budowanie brył ---------- */

/* skleja wiele małych brył w jedną siatkę na materiał (mniej draw calli na telefonie) */

   // elipsoida
                                  // stożek ścięty: r0 dół, r1 góra
const anims = [];                                  // drobne ruchy zwierząt

skyInit(scene, TOWN_WEATHERS[0]);          // niebo, słońce, księżyc, gwiazdy, deszcz, reflektor, envScene: lib/3d/sky.js

const { clouds, birds, turbines } = townScenery();
let makeCow = null;
{ // krowy na łące za planszą
  const cowTex = tex(128, 128, (g, w, h) => { g.fillStyle = '#f6f3ec'; g.fillRect(0, 0, w, h); g.fillStyle = '#262220'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(rnd()*w, rnd()*h, rr(10, 26), rr(8, 18), rnd()*3, 0, 7); g.fill(); } });
  const sk = lam(0xffffff, { map:cowTex }), wh = lam(0xf6f3ec), bk = lam(0x262220), pk = lam(0xeeb0a8), hn = lam(0xe9e2cf);
  const cow = makeCow = down => { const g = new T.Group(), hd = new T.Group();
    ell(.48, .5, .95, sk, 0, 1.15, 0, g); ell(.2, .14, .22, pk, 0, .72, -.4, g);
    const tl = cone(.02, .03, .75, wh, 0, 1.05, -.98, g, 5); tl.rotation.x = -.15; ell(.06, .1, .06, bk, 0, .66, -1.03, g);
    [-1, 1].forEach(s => [-.6, .6].forEach(z => { cone(.085, .11, .8, wh, s*.27, .42, z, g, 8); cone(.1, .09, .1, bk, s*.27, .05, z, g, 8); }));
    ell(.27, .3, .36, wh, 0, 0, .25, hd); ell(.2, .17, .2, pk, 0, -.12, .53, hd);
    [-1, 1].forEach(s => { ell(.06, .1, .14, bk, s*.3, .15, .15, hd); cone(.035, .01, .2, hn, s*.16, .33, .2, hd, 6); ell(.035, .035, .035, bk, s*.14, .07, .53, hd); ell(.03, .03, .02, bk, s*.08, -.14, .72, hd); });
    hd.position.set(0, 1.45, .8); hd.rotation.x = down ? .95 : .1; g.add(hd); return bake(g); };
}
particlesInit(scene, 320);          // cząsteczki: lib/3d/particles.js

smokeInit(scene, dotTex);           // dym: lib/3d/smoke.js

const WEATHER_WORLD = { scene, renderer, sun, hemi, sunDir:SUN_DIR, cloud:M.cloud, win:M.win };   // dla applyWeather: lib/3d/weather.js
AU.muted = () => S.muted;                         // stan dźwięku AU: lib/audio/synth.js

const sfx = {
  chuff:(strong, vol) => { burst(strong ? 560 : 430, .17, vol*(strong ? 1 : .75), 0, .8, 'lowpass'); burst(1700, .09, vol*.22, 0, .8); },
  clack:() => { burst(1900, .04, .3, 0, 2); tone(150, .05, 'sine', .22, 80); burst(1700, .04, .26, .11, 2); tone(140, .05, 'sine', .2, 75, .11); },
  star:() => [784, 1047, 1319].forEach((f, i) => tone(f, .22, 'triangle', .26, 0, i*.09)),
  moo:() => { tone(150, .75, 'sawtooth', .2, 98); tone(226, .6, 'square', .05, 150, .05); },
  thud:() => tone(130, .25, 'sine', .5, 45),
  pop:n => tone(380 + n*22, .14, 'triangle', .3, 760 + n*22),
  blip:f => tone(f, .12, 'square', .14, f*1.5),
  wipe:() => burst(900, .18, .35, 0, .8),
  no:() => { tone(190, .14, 'square', .14, 150); tone(150, .2, 'square', .14, 110, .13); },
  win:() => [523, 659, 784, 1047].forEach((f, i) => tone(f, .28, 'triangle', .26, 0, i*.13)),
};


// auta: kamera (AUTO_CAM), szyby, plastik, kierunkowskazy — models/cars.js

const ursus = buildTractor(); Object.assign(ursus, AUTO_CAM, { chase:[9.4, 4.8], lookY:1.6, lamp:new T.Vector3(0, 1.1, 1.9) }); ursus.g.visible = false; ursus.sw = ursus.P.sw;
const AUTOS = {
  taxi:{ car:buildTaxi(), vmax:24, acc:8, off:.5, turn:1, R:2, jobs:2, eng:[60, 5.5], hornF:[420, 524], ico:'🚕', name:'Taksówka', sub:'pasażerowie 🧍' },
  bus:{ car:buildBus(), vmax:17, acc:5, off:.45, turn:.72, R:3, jobs:5, eng:[45, 4.5], hornF:[220, 277], ico:'🚌', name:'Autobus', sub:'grupy 🧍🧍' },
  race:{ car:buildRacer(), vmax:38, acc:13, off:.3, turn:1.1, R:2, jobs:0, eng:[90, 8], hornF:[660, 830], ico:'🏎️', name:'Wyścigówka', sub:'gwiazdki ⭐' },
  ursus:{ car:ursus, vmax:10.5, acc:5, off:.95, turn:1.25, R:2.1, jobs:0, eng:[38, 5], hornF:[392, 494], ico:'🚜', name:'Ursus C-330', sub:'wszędzie 🌾' },
};

trainsInit();                                      // koła i tablice pociągów: models/trains.js

const steam = buildLoco(), tender = buildTender(), coaches = [buildCoach(), buildCoach(), buildCoach()], wagons = [buildWagon(), buildWagon(), buildWagon()], eu = buildEU07(), pend = [buildPend(1), buildPend(0), buildPend(-1)];
const LEADS = [steam, eu, pend[0]];
const TRAINS = {
  steamP:{ cars:[steam, tender, coaches[0], coaches[1]], kind:'steam', pass:true, vmax:17, acc:2.9, ico:'🚂', name:'Parowóz', sub:'osobowy 🧍' },
  steamF:{ cars:[steam, tender, wagons[0], wagons[1]], kind:'steam', pass:false, vmax:15, acc:2.6, ico:'🚂', name:'Parowóz', sub:'towarowy 📦' },
  euP:{ cars:[eu, coaches[0], coaches[1], coaches[2]], kind:'eu', pass:true, vmax:21, acc:3.6, ico:'🚆', name:'EU07', sub:'osobowy 🧍' },
  euF:{ cars:[eu, wagons[0], wagons[1], wagons[2]], kind:'eu', pass:false, vmax:18, acc:3.2, ico:'🚆', name:'EU07', sub:'towarowy 📦' },
  pend:{ cars:pend, kind:'pend', pass:true, vmax:28, acc:4.6, ico:'🚄', name:'Pendolino', sub:'osobowy 🧍' },
};
let TR = null, TRkey = '', cars = [], lead = steam, TRAIN_L = 27, VMAX = 13;
function setConsist(key) {
  cars.forEach(c => { c.g.visible = false; }); TRkey = key; TR = TRAINS[key]; cars = TR.cars; lead = cars[0]; VMAX = TR.vmax;
  let c = 0; cars.forEach(k => { k.off = c + k.fo; c += k.len + .35; k.g.visible = true; }); TRAIN_L = c;
}
const VREV = 6;

const starGeo = (() => { const s = new T.Shape(); for (let k = 0; k < 10; k++) { const a = k/10*6.283 + Math.PI/2, r = k % 2 ? .5 : 1.15; if (k) s.lineTo(Math.cos(a)*r, Math.sin(a)*r); else s.moveTo(Math.cos(a)*r, Math.sin(a)*r); }
  const g = new T.ExtrudeGeometry(s, { depth:.3, bevelEnabled:false }); g.translate(0, 0, -.15); return g; })();
const starMat = pho(0xffd21f, { metalness:.5, roughness:.25, emissive:0x8a5c00, emissiveIntensity:.9 });

const TOWN = townInit({ anims }), { sgn, RW, BL, PITCH, NX, NZ, RAILJ, stX, stZ, ZR, XMAX, ZMAX, HE, VE, polyRoads, onRoad, innerP, LAKE, BND, RAIL, railAt, railD, FAC, solids, circles, treesAt, propsAt, POIS, pedPaths, chickHomes, cowHomes, ramps, slowZones, mapIcons, blocks, PLOTS, lotW, HALTS, spinners, groundH, trafStart, trafNext } = TOWN;

const { PT, props } = townPropsInit(propsAt, onRoad), fountains = [];

/* =====================================================================
   LUDZIE I ZWIERZĘTA: przechodnie odskakują, kury uciekają, krowy się nie spieszą
   ===================================================================== */

const PEDC = [0xd8452f, 0x2f7fd8, 0xf2b632, 0x3f9a4a, 0x8e4fc2], PEDN = 35, peds = [];
{ const ims = PEDC.map(c => { const im = new T.InstancedMesh(bakeVC(pedGroup(K(c), K(0xf1c7a0), K(0x1f2c44), K([0x4a3524, 0x1c1c1e, 0xc9953c, 0x7a2f1c, 0x8a8a8a][PEDC.indexOf(c)])), 0), propMat, PEDN/5); im.castShadow = true; im.frustumCulled = false; scene.add(im); return im; });
  for (let k = 0; k < PEDN; k++) { const p = pedPaths[(rnd()*pedPaths.length) | 0]; peds.push({ im:ims[k % 5], i:(k/5) | 0, p, t:rnd(), dir:rnd() < .5 ? 1 : -1, sp:rr(1, 1.9), j:0, x:0, z:0, len:Math.hypot(p.bx - p.ax, p.bz - p.az) }); } }
for (let n = 0; n < 9; n++) { const p = pedPaths[(rnd()*pedPaths.length) | 0], t = rnd(); chickHomes.push({ x:p.ax + (p.bx - p.ax)*t, z:p.az + (p.bz - p.az)*t }); }       // kury spacerują też po mieście
const chicks = chickHomes.slice(0, 44).map(h => ({ hx:h.x, hz:h.z, x:h.x, z:h.z, y:0, vy:0, h:rnd()*6.28, tx:h.x, tz:h.z, st:0, t:rnd()*3, spin:0 }));
const chickIM = (() => { const g = new T.Group(), W = K(0xfaf8f0), R = K(0xd8301f), O = K(0xf29a1f); ell(.2, .2, .28, W, 0, .36, 0, g, 8); ell(.11, .12, .11, W, 0, .6, .2, g, 8); box(.04, .1, .12, R, 0, .73, .2, g);
  const b = cone(.04, .005, .12, O, 0, .6, .34, g, 5); b.rotation.x = Math.PI/2; const t = box(.05, .22, .16, W, 0, .5, -.27, g); t.rotation.x = -.5; [-.07, .07].forEach(x => cylY(.02, .2, O, x, .1, 0, g, 4));
  const im = new T.InstancedMesh(bakeVC(g, 0), propMat, Math.max(1, chicks.length)); im.castShadow = true; im.frustumCulled = false; scene.add(im); return im; })();
const cowTpl = [makeCow(0), makeCow(1)];
const cows = cowHomes.map((h, k) => { const g = cloneTpl(cowTpl[k % 2], true); g.scale.setScalar(1.25); scene.add(g); return { g, x:h.x, z:h.z, hx:h.x, hz:h.z, tx:h.x, tz:h.z, h:rnd()*6.28, hop:0, mooT:0, away:0 }; });

/* =====================================================================
   RUCH ULICZNY: auta, autobus, kombajn i traktor na prawym pasie
   ===================================================================== */

const traffic = [];
{ const cols = [0xd8452f, 0x2f7fd8, 0xf4f4f0, 0x3f9a4a, 0x8e4fc2, 0x20b2aa, 0xff8a3d, 0x9aa3ad, 0x2f7fd8, 0xf4f4f0, 0xd8452f, 0x25262b, 0xf5c41f];
  cols.forEach((c, n) => traffic.push({ g:vc(aiModel(c, n % 3)), R:1.8, vmax:rr(8, 12) })); traffic.push({ g:vc(aiModel(0xd8452f, 3)), R:3, vmax:8 }); traffic.push({ g:buildKombajn(), R:3.3, vmax:4.5, wide:1 });
  const tr = buildTractor(), trm = vc(tr.g); scene.remove(tr.g); traffic.push({ g:trm, R:2.1, vmax:6 });
  traffic.forEach(c => { scene.add(c.g); Object.assign(c, { v:0, x:0, z:0, h:0, hx:0, hz:1, lane:5.25, mode:0, a:null, b:null, fx:0, fz:1, turn:null, spin:0, honk:0 }); trafStart(c); }); }

/* =====================================================================
   POCIĄG: jeździ sam po pętli, a po przesiadce prowadzi go gracz
   ===================================================================== */
Object.assign(TRAINS.steamP, { vmax:22, acc:4.5 }); Object.assign(TRAINS.euP, { vmax:26, acc:5.2 }); Object.assign(TRAINS.pend, { vmax:34, acc:6.5 });
setConsist(['steamP', 'euP', 'pend'][(Math.random()*3) | 0]);
const TSTOPS = [{ name:'Ciuchciowo', ico:'🚉', d:railD(stX(1) + PITCH/2, ZR), wait:3 }, { name:'Bocianowo', ico:'🚉', d:railD(stX(4) + PITCH/2, ZR), wait:4 }, { name:'Zoo', ico:'🦒', d:railD(stX(3), RAIL.ZS), wait:2 }].concat(HALTS.map(h => ({ name:h.name, ico:h.ico, d:railD(h.x, h.z), wait:2 })));
let tPos = TSTOPS[0].d + 20, tV = 0, tOdo = 0, tHold = 6, tLeave = 0, tOnboard = 0, tSvc = 0, chuffAcc = 0, chuffN = 0, idleT = 0;
const sA = {}, sB = {};
function placeTrain() {
  for (let n = 0; n < cars.length; n++) { const c = cars[n]; railAt(tPos - c.off, sA); railAt(tPos - c.off - c.wb, sB);
    c.x = (sA.x + sB.x)/2; c.z = (sA.z + sB.z)/2; c.h = Math.atan2(sA.x - sB.x, sA.z - sB.z); c.g.position.set(c.x, 0, c.z); c.g.rotation.y = c.h; c.steer = wrap(Math.atan2(sA.tx, sA.tz) - c.h);
    for (let k = 0; k < c.wheels.length; k++) { const w = c.wheels[k]; w.w.rotation.x = tOdo/w.r + w.ph; }
    if (TR.kind === 'pend') { c.tilt += (-c.steer*.5*Math.min(1, Math.abs(tV)/8) - c.tilt)*.12; c.inner.rotation.z = c.tilt; } }
  if (TR.kind !== 'steam') return; const th = tOdo/R_DRV;
  steam.rods.forEach(o => { const a = th + o.ph, py = AXLE_Y + CRANK*Math.cos(a), pz = CRANK*Math.sin(a); o.cpl.position.y = py; o.cpl.position.z = .15 + pz;
    const zp = .15 + pz, dy = py - AXLE_Y, zc = zp + Math.sqrt(ROD_L*ROD_L - dy*dy); o.main.position.y = (py + AXLE_Y)/2; o.main.position.z = (zp + zc)/2; o.main.rotation.x = Math.asin(dy/ROD_L); o.head.position.z = zc; o.pist.position.z = zc + .5; });
}
const stopDist = s => (((s.d + TRAIN_L/2 - tPos) % RAIL.L) + RAIL.L) % RAIL.L;
let tNext = TSTOPS[0], tAt = null;
function trainStep(dt) {
  const mine = S.veh === 'train'; let nd = 1e9; tAt = null; TSTOPS.forEach(s => { const d = stopDist(s); if (d < nd) { nd = d; tNext = s; } if (d < 6 || d > RAIL.L - 6) tAt = s; });
  if (mine) { const want = keys.fwd ? 1 : keys.back ? -1 : 0, brk = a => { tV -= Math.sign(tV)*Math.min(Math.abs(tV), a*dt); };
    if (!want) { if (tV > 0 && nd < 90) { const vt = Math.sqrt(9*Math.max(0, nd - .5)); if (tV > vt) tV = Math.max(vt, tV - 14*dt); else brk(nd < 1.5 ? 13 : .8); } else brk(tAt ? 13 : 5.5); } else if (tV*want < -.05) brk(9); else tV = want > 0 ? Math.min(VMAX, tV + TR.acc*dt) : Math.max(-VREV, tV - 2.6*dt);
    if (!tAt) tSvc = 0; if (tAt && Math.abs(tV) < .4 && tSvc !== tAt) { tSvc = tAt; const out = tOnboard, inn = tAt.wait; tOnboard = inn; tAt.wait = 2 + ((Math.random()*4) | 0);
      if (out) { addScore(out); sfx.star(); bigText('+' + out + ' ⭐'); } sfx.pop(3); toast(tAt.ico + ' ' + tAt.name + ': wysiada ' + out + ', wsiada ' + inn + ' 🧍'); }
  } else { let tg = 14; tLeave -= dt; if (tHold > 0) { tHold -= dt; tg = 0; if (tHold <= 0) tLeave = 9; } else if (tLeave <= 0) { if (nd < 60) tg = Math.max(1.2, Math.min(14, nd*.25)); if (nd < 1.3) tHold = 5; }
    tV += clamp(tg - tV, -6*dt, 2.4*dt); }
  tPos += tV*dt; tOdo += tV*dt; placeTrain();
  const sp = Math.abs(tV), nearCam = Math.hypot(lead.x - camera.position.x, lead.z - camera.position.z) < 140;
  if (TR.kind === 'steam' && nearCam) { steam.g.updateMatrixWorld(); steam.inner.localToWorld(tmpV.copy(steam.chim));
    if (sp > .2) { chuffAcc += sp*dt; if (chuffAcc > 2*Math.PI*R_DRV/4) { chuffAcc = 0; chuffN++; puff(tmpV.x, tmpV.y, tmpV.z, rr(-.4, .4), 4.4, rr(-.4, .4), 2, 1.5, .88, mine && S.cam === 2 ? .3 : 1); if (mine) sfx.chuff(chuffN % 4 === 0, .4*(1 - sp/VMAX*.35)); } }
    else { idleT += dt; if (idleT > 1.3) { idleT = 0; puff(tmpV.x, tmpV.y, tmpV.z, rr(-.2, .2), 2.2, rr(-.2, .2), 2.2, .9, .95); } } }
}

/* ---------- przejazdy kolejowe: szlabany, światła, dzwonek ---------- */
const xings = [];
{ const st = new T.Group(), deckM = lam(0x4a4d52), redOn = new T.MeshBasicMaterial({ color:0xff2a1a }), wm = lam(0xf4f4f0), rm = lam(0xd8301f);
  for (let i = 0; i <= NX; i++) { const x = stX(i), o = { x, closed:false, k:1, arms:[], lights:[] }; box(14, .3, 3.4, deckM, x, .21, ZR, st);
    [[-1, -1], [1, 1]].forEach(q => { const px = x + q[0]*(RW + .7), pz = ZR + q[1]*5.2; box(.3, 1.3, .3, wm, px, .65, pz, st); cylY(.06, 3.4, M.steel, px, 1.7, pz + q[1]*.6, st, 6);
      [-.5, .5].forEach(a => { const b = box(1.5, .2, .06, wm, px, 3.1, pz + q[1]*.6, st); b.rotation.z = a; }); box(.9, .4, .1, M.dark, px, 2.3, pz + q[1]*.6, st);
      [-.25, .25].forEach((a, n) => { const l = mesh(new T.SphereGeometry(.15, 8, 6), redOn, px + a, 2.3, pz + q[1]*.6 - q[1]*.08, scene); l.visible = false; o.lights.push(l); });
      const piv = new T.Group(), ag = new T.Group(); piv.position.set(px, 1.15, pz); for (let n = 0; n < 5; n++) box(1.5, .14, .14, n % 2 ? wm : rm, -q[0]*(.75 + n*1.5), 0, 0, ag); piv.add(vc(ag)); scene.add(piv); o.arms.push({ piv, s:-q[0] }); });
    xings.push(o); }
  scene.add(bake(st)); }
let bellT = 0;
function crossingsStep(dt) {
  let mn = 1e9, mx = -1e9; cars.forEach(c => { if (Math.abs(c.z - ZR) < 3) { mn = Math.min(mn, c.x); mx = Math.max(mx, c.x); } });
  const P = S.veh === 'train' ? lead : pc; let ring = false;
  xings.forEach(o => { o.closed = o.x > mn - 42 && o.x < mx + 42; o.k += ((o.closed ? 0 : 1) - o.k)*Math.min(1, dt*2.2); o.arms.forEach(a => { a.piv.rotation.z = a.s*o.k*1.35; });
    const on = o.closed && (time*2.5 % 1) < .5; o.lights.forEach((l, n) => { l.visible = o.closed && (n % 2 ? on : !on); }); if (o.closed && Math.abs(P.x - o.x) + Math.abs(P.z - ZR) < 70) ring = true; });
  if (ring) { bellT -= dt; if (bellT <= 0) { bellT = .42; tone(880, .2, 'triangle', .12); tone(1320, .12, 'sine', .06); } }
}

/* =====================================================================
   STEROWANIE
   ===================================================================== */
const keys = { fwd:0, back:0, left:0, right:0 };

holdBtn('cGo', 'fwd', keys); holdBtn('cBk', 'back', keys); holdBtn('cL', 'left', keys); holdBtn('cR', 'right', keys);
const JOY = { on:false, id:-1, x:0, st:0, idle:0 };          // joystick tylko w bok: skręca (i trochę dodaje gazu); gaz i hamulec są przyciskami po prawej
{ const j = $('joy'), k = $('joyK'), ar = { l:j.querySelector('.l'), r:j.querySelector('.r') };
  const set = e => { const b = j.getBoundingClientRect(), R = b.width/2, x = clamp((e.clientX - b.left - R)/(R*.62), -1, 1);
    JOY.x = x; k.style.transform = `translate(${x*62}%, 0)`;
    JOY.st = -(Math.abs(x) < .15 ? 0 : (Math.abs(x) - .15)/.85*Math.sign(x));
    ar.l.classList.toggle('on', JOY.st > 0); ar.r.classList.toggle('on', JOY.st < 0); };
  const end = e => { if (e.pointerId !== JOY.id) return; JOY.on = false; JOY.id = -1; JOY.x = JOY.st = 0; JOY.idle = 0; k.style.transform = ''; Object.values(ar).forEach(a => a.classList.remove('on')); };
  j.addEventListener('pointerdown', e => { e.preventDefault(); try { j.setPointerCapture(e.pointerId); } catch (_) {} JOY.on = true; JOY.id = e.pointerId; j.classList.remove('hint'); initAudio(); set(e); });
  j.addEventListener('pointermove', e => { if (JOY.on && e.pointerId === JOY.id) set(e); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => j.addEventListener(ev, end)); }
/* sterowanie złożone z joysticka, przycisków i klawiatury. Sam skręt dodaje trochę gazu (STEER_GAS), żeby auto nie stało w miejscu i nie utykało
   przy ścianie: dziecko, które tylko skręca, i tak pojedzie. Przy pasażerze (nearStop) bez dodatkowego gazu, żeby dało się zatrzymać w kole. */
const STEER_GAS = .5, IN = { st:0, fwd:0, back:false, gas:0 };
/* przechylanie telefonu (lib/input/tilt.js, jak w Żniwach): w bok skręca, od siebie gaz, do siebie hamulec; włącza się tylko w menu.
   Krzywa: drobne drgania rąk nic nie robią, średni przechył to już pełny skręt (tilt.x = 1 przy 17°). */
const TILT_DEAD = .25, TILT_FULL = .8;
addEventListener('orientationchange', () => { tilt.cal = true; });
function readInput(dt) {
  let tx = 0, ty = 0; if (tilt.on) { tx = tiltCurve(tilt.x, TILT_DEAD, TILT_FULL); ty = tiltCurve(tilt.y, TILT_DEAD + .05, TILT_FULL); }      // ~4° nic, ~14° pełny skręt
  if (keys.fwd || keys.back) ty = 0;                 // przyciski gaz/hamulec mają pierwszeństwo przed przechyłem
  IN.st = clamp((keys.left ? 1 : 0) - (keys.right ? 1 : 0) + JOY.st - tx, -1, 1); IN.back = !!keys.back || ty < -.5; IN.fwd = Math.max(keys.fwd ? 1 : 0, ty);
  IN.gas = IN.back ? 0 : Math.max(IN.fwd, nearStop ? 0 : STEER_GAS*Math.abs(IN.st));
  if (JOY.on || IN.gas || IN.back || S.ctrl !== 'joy') JOY.idle = 0; else if ((JOY.idle += dt) > 7) $('joy').classList.add('hint');     // nikt nie steruje: kółko znów pokazuje, co robić
}
const KEYMAP = { ArrowUp:'fwd', w:'fwd', ArrowDown:'back', s:'back', ArrowLeft:'left', a:'left', ArrowRight:'right', d:'right' };
addEventListener('keydown', e => { const k = KEYMAP[e.key]; if (k) { keys[k] = 1; e.preventDefault(); }
  else if (S.running && !e.repeat) { if (e.key === ' ') { e.preventDefault(); hornOn(); } else if (e.key === 'c') nextCam(); else if (e.key === 'x' || e.key === 'Shift') turbo(); else if (e.key === 'v') togglePick(); else if (e.key === 'm') toggleMap(); } });
addEventListener('keyup', e => { const k = KEYMAP[e.key]; if (k) keys[k] = 0; else if (e.key === ' ') hornOff(); });
addEventListener('blur', () => { keys.fwd = keys.back = keys.left = keys.right = 0; });
document.addEventListener('touchmove', e => { if (S.running) e.preventDefault(); }, { passive:false });
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('gesturestart', e => e.preventDefault());

/* =====================================================================
   JAZDA: gaz, poślizg, skoki, turbo, zderzenia
   ===================================================================== */

AUTOS.police = { car:buildPolice(), vmax:30, acc:11, off:.7, turn:1, R:2, grip:9.5, jobs:1, ico:'🚓', name:'Radiowóz', sub:'łap poszukiwanych 🚨' };
AUTOS.plane = { car:buildPlane(), vmax:34, acc:9, off:1, turn:1, R:2.4, grip:9, jobs:1, ico:'🛩️', name:'Samolot', sub:'ląduje po pasażera' };
let sirenOn = false;
Object.assign(AUTOS.taxi, { vmax:27, acc:10, off:.72, grip:9 }); Object.assign(AUTOS.race, { vmax:40, acc:15, off:.55, grip:10, jobs:1, sub:'najszybsza ⚡' });
Object.assign(AUTOS.bus, { vmax:20, acc:6.5, off:.6, grip:10, sub:'3 pasażerów 🧍🧍🧍' }); Object.assign(AUTOS.ursus, { vmax:14, acc:7, off:1, grip:14, jobs:1, sub:'wszędzie 🌾' });
Object.keys(AUTOS).forEach(k => Object.assign(AUTOS[k].car, { vx:0, vz:0, y:0, vy:0, air:false, tilt:0, pitch:0 }));
let stuckT = 0, unstuckT = 0;
let AK = 'taxi', AV = AUTOS.taxi, pc = AV.car, offK = 0, bumpT = -9, turboT = 0, turboCD = 0, airT = 0, driftT = 0, shake = 0, hornT = 0, nearStop = false, splashT = 0, leafT = 0;
let score = 0, chaos = 0, chaosStar = 0;
function addScore(n) { score += n; $('score').textContent = score; if (n) { GAR.bank += n; save(); } }
function chaosAdd(n) { chaos += n; $('chaos').textContent = chaos; if (chaos - chaosStar >= 12) { chaosStar = chaos; addScore(1); toast(['Demolka! +1 ⭐', 'Łubudu! +1 ⭐', 'Ale bałagan! +1 ⭐', 'Totalna rozróba! +1 ⭐'][(Math.random()*4) | 0]); sfx.star(); } }
let bigT = 0;
function bigText(msg) { const b = $('big'); b.textContent = msg; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
sfx.crash = v => { burst(900, .22, .3*v, 0, .6); burst(240, .3, .4*v, 0, .8, 'lowpass'); tone(110, .22, 'sine', .35*v, 50); };
sfx.cluck = () => { [0, .09, .2].forEach((d, i) => tone(820 + i*140 + Math.random()*80, .07, 'square', .07, 500, d)); };
sfx.boing = () => tone(180, .35, 'sine', .3, 620);
sfx.cash = () => { [1319, 1568, 2093].forEach((f, i) => tone(f, .16, 'triangle', .2, 0, i*.07)); };
sfx.splash = () => burst(1200, .4, .3, 0, .5);
sfx.oj = () => tone(700 + Math.random()*200, .12, 'triangle', .12, 1100);
sfx.trumpet = () => { tone(330, .5, 'sawtooth', .16, 660); tone(660, .45, 'sawtooth', .12, 440, .45); tone(335, .5, 'square', .05, 665); };
sfx.roar = () => { tone(110, .9, 'sawtooth', .22, 55); burst(260, .9, .3, 0, .7, 'lowpass'); tone(73, .9, 'square', .08, 40); };
sfx.peep = () => { [0, .14, .28].forEach(d => tone(1100, .1, 'square', .07, 800, d)); };
sfx.hum = () => { tone(196, .5, 'sine', .25, 262); tone(294, .5, 'triangle', .1, 392, .1); };
/* ---------- silnik z biegami (lib/audio/engine.js) i klakson (lib/audio/horns.js) ---------- */
let EN = null, hornV = null, hornHeld = false, hornAt = 0, popFlash = 0, jx = 0, jz = 0, overTrain = false;
let DSL = null, dslRpm = 0;                        // Ursus: niski diesel z Żniw (lib/audio/diesel.js)
function initEngine() { if (!EN && AU.ctx) EN = engineCreate(); }
function engineSound(dt, vf, air, skid, tb) {
  if (!EN) return;
  if (AK === 'ursus') { if (!DSL) DSL = dieselCreate(dieselProfile('tractor')); engineMute(EN); const thr = IN.gas > .3 || tb ? 1 : 0;
    dslRpm += (.12 + .88*Math.max(thr, Math.min(1, Math.abs(vf)/AV.vmax)) - dslRpm)*Math.min(1, dt*4); dieselSet(DSL, dslRpm, true);
    AU.roll.gain.setTargetAtTime(air ? 0 : Math.min(.3, Math.abs(vf)/40*.3), AU.ctx.currentTime, .15); return; }
  if (DSL) dieselSet(DSL, 0, false); if (engineStep(EN, dt, { kind:AK, fr:Math.abs(vf)/(AV.vmax*(tb ? 1.5 : 1)), vf, thr:IN.gas > .3 || tb, air, skid, siren:sirenOn && AK === 'police' })) popFlash = .09;
  AU.roll.gain.setTargetAtTime(air ? 0 : Math.min(.3, Math.abs(vf)/40*.3), AU.ctx.currentTime, .15);
}
function engineOff() { engineMute(EN); dieselSet(DSL, 0, false); hornOff(); }
function hornOn() {
  initAudio(); initEngine(); hornStop(hornV); if (S.veh === 'train') { hornHeld = true; hornV = trainHornStart(TR.kind); return; }      // klaksony z biblioteki lib/audio/horns.js
  if (AK === 'police') { sirenOn = !sirenOn; toast(sirenOn ? '🚨 Syrena włączona: wszyscy z drogi!' : 'Syrena wyłączona'); return; }
  if (GAR.horn !== 'h0') { hornT = 1.2; if (performance.now() - hornAt > 900) { hornAt = performance.now(); melody(GAR.horn); } return; }
  hornHeld = true; hornAt = performance.now(); hornT = .7; hornV = hornStart(AK);
}
function hornOff() { if (!hornHeld) return; hornHeld = false; hornStop(hornV, S.veh === 'train' ? .5 : .26); hornV = null; }
function placePlayer() {
  const c = pc; for (let j = 1; j <= NZ; j++) for (let i = 2; i < NX; i++) if (HE[j][i] && !c.placed) { c.x = stX(i) + PITCH/2 - 14; c.z = stZ(j) + 3.5; c.h = Math.PI/2; c.placed = 1; }
  c.vx = c.vz = c.vy = 0; c.y = 0; c.air = false;
}
function collide(c) {
  let hit = 0; const r = 1.15, wall = (nx, nz) => { const vn = c.vx*nx + c.vz*nz; if (vn < 0) { c.vx -= vn*1.3*nx; c.vz -= vn*1.3*nz; hit = Math.max(hit, -vn); } };
  for (let n = 0; n < solids.length; n++) { const q = solids[n]; if (c.x > q.x0 - r && c.x < q.x1 + r && c.z > q.z0 - r && c.z < q.z1 + r && c.y < q.h - .8) {
    const a = c.x - q.x0 + r, b = q.x1 + r - c.x, e = c.z - q.z0 + r, f = q.z1 + r - c.z, m = Math.min(a, b, e, f);
    if (m === a) { c.x = q.x0 - r; wall(-1, 0); } else if (m === b) { c.x = q.x1 + r; wall(1, 0); } else if (m === e) { c.z = q.z0 - r; wall(0, -1); } else { c.z = q.z1 + r; wall(0, 1); } } }
  const push = (ox, oz, rad) => { const dx = c.x - ox, dz = c.z - oz; if (Math.abs(dx) > rad || Math.abs(dz) > rad) return false; const d = Math.hypot(dx, dz); if (d < rad && d > .001) { c.x = ox + dx/d*rad; c.z = oz + dz/d*rad; wall(dx/d, dz/d); return true; } return false; };
  if (c.y < 2.5) for (let n = 0; n < circles.length; n++) { const q = circles[n]; if (push(q.x, q.z, q.r + r) && q.tree && time - leafT > .3) { leafT = time; for (let i = 0; i < 10; i++) emit(q.x + rr(-1, 1), rr(3, 5), q.z + rr(-1, 1), rr(-2, 2), rr(0, 2), rr(-2, 2), 1.2, .3, .62, .22, 5); } }
  if (c.y < 3.4) for (let n = 0; n < cars.length; n++) { const k = cars[n], sx = Math.sin(k.h), cz = Math.cos(k.h), q = k.len*.27; push(k.x + sx*q, k.z + cz*q, 1.9 + AV.R*.6); push(k.x - sx*q, k.z - cz*q, 1.9 + AV.R*.6); }
  else if (c.air) for (let n = 0; n < cars.length; n++) if (Math.abs(cars[n].x - c.x) < 4.5 && Math.abs(cars[n].z - c.z) < 4.5) overTrain = true;
  if (c.y < 2) for (let n = 0; n < traffic.length; n++) { const q = traffic[n], sp = Math.hypot(c.vx, c.vz); if (q.off) continue; if (push(q.x, q.z, q.R + AV.R*.6)) { if (q.sus && !q.caught && q.spin <= 0 && sp > 4) { catchSus(); continue; } if (q.thief && !q.caught && sp > 4) { catchThief(); continue; } q.v = 0; if (sp > 9 && q.spin <= 0) { q.spin = 1.2; chaosAdd(2); } else if (time - q.honk > 1.5) { q.honk = time; tone(q.R > 2.5 ? 233 : 466, .35, 'square', .1); } } }
  if (c.y < 1.5) for (let n = 0; n < cows.length; n++) { const q = cows[n]; if (push(q.x, q.z, 1.5 + AV.R*.5)) { const s = Math.sign((q.x - c.x)*Math.cos(c.h) - (q.z - c.z)*Math.sin(c.h)) || 1; q.tx = q.x + Math.cos(c.h)*s*5; q.tz = q.z - Math.sin(c.h)*s*5; q.hop = .5; q.away = 12; if (time - q.mooT > 1) { q.mooT = time; sfx.moo(); chaosAdd(1); } } }
  if (c.x < BND.x0) { c.x = BND.x0; wall(1, 0); } else if (c.x > BND.x1) { c.x = BND.x1; wall(-1, 0); } if (c.z < BND.z0) { c.z = BND.z0; wall(0, 1); } else if (c.z > BND.z1) { c.z = BND.z1; wall(0, -1); }
  return hit;
}
function driveCar(dt) {
  const A = AV, c = pc, st = IN.st; turboT -= dt; turboCD -= dt; const tb = turboT > 0;
  offK += ((onRoad(c.x, c.z) ? 0 : 1) - offK)*Math.min(1, dt*3);
  let slow = 1; if (c.y < .4) for (let n = 0; n < slowZones.length; n++) { const q = slowZones[n], ax = (c.x - q.x)/(q.lake ? LAKE.rx/LAKE.rz : 1), az = c.z - q.z; if (ax*ax + az*az < q.r*q.r) { slow = .45;
    if (Math.hypot(c.vx, c.vz) > 3) { for (let i = 0; i < 3; i++) emit(c.x + rr(-1, 1), .3, c.z + rr(-1, 1), rr(-3, 3), rr(3, 8), rr(-3, 3), .7, .7, .88, 1, 14); if (time - splashT > .5) { splashT = time; sfx.splash(); if (airT > .3) chaosAdd(2); } } } }
  const vmax = A.vmax*(tb ? 1.5 : 1)*(1 - offK*(1 - A.off))*slow;
  const stW = unstuckT > 0 ? -st : st;             // cofanie spod ściany: trzymasz ◀, tył idzie w prawo (nos obraca się w lewo); bez strzałki prosto do tyłu
  if (!c.air) c.steer += (stW - c.steer)*Math.min(1, dt*(stW ? 5 : 9));
  let fx = Math.sin(c.h), fz = Math.cos(c.h), vf = c.vx*fx + c.vz*fz;
  c.h = wrap(c.h + c.steer*A.turn*vf*.2/(1 + Math.abs(vf)*.09)*dt*(c.air ? .35 : 1));
  fx = Math.sin(c.h); fz = Math.cos(c.h); vf = c.vx*fx + c.vz*fz; let vl = -c.vx*fz + c.vz*fx;
  if (!c.air) {
    if (unstuckT > 0) { unstuckT -= dt; vf = Math.max(-5, vf - 14*dt); }                                   // samo cofa spod ściany
    else if (IN.back) { if (vf > .3) vf = Math.max(0, vf - 26*dt); else vf = Math.max(-7, vf - 6*dt); }
    else if (IN.gas || tb) { const g = tb ? 1 : IN.gas; if (vf < -.3) vf = Math.min(0, vf + 26*dt); else vf += A.acc*(tb ? 2 : 1)*g*(1 - .6*Math.max(0, vf)/Math.max(4, vmax*(tb ? 1 : .55 + .45*g)))*dt; }
    else { const d = (nearStop ? 18 : 3 + Math.abs(vf)*.3)*dt; vf -= Math.sign(vf)*Math.min(Math.abs(vf), d); }
    if (vf > vmax) vf = Math.max(vmax, vf - 14*dt);
    vl *= Math.exp(-A.grip*(IN.back && Math.abs(vf) > 5 ? .3 : 1)*(WX.rain ? .7 : 1)*dt);
  }
  c.vx = fx*vf - fz*vl; c.vz = fz*vf + fx*vl; c.x += c.vx*dt; c.z += c.vz*dt;
  const hit = collide(c);
  if (!c.air && unstuckT <= 0 && (IN.gas > .3 || tb) && Math.abs(vf) < 1.2) { stuckT += dt; if (stuckT > 1.1) { stuckT = 0; unstuckT = 1.2; toast('🔙 Cofamy spod ściany!'); } } else stuckT = 0;
  if (hit > 4 && time - bumpT > .35) { bumpT = time; sfx.crash(Math.min(1, hit/16)); shake = Math.min(.6, hit*.03); for (let i = 0; i < 8; i++) emit(c.x + fx*2, .8, c.z + fz*2, rr(-4, 4), rr(2, 6), rr(-4, 4), .5, 1, .8, .3, 12); }
  // góra–dół: skocznie i lot
  const gy = groundH(c.x, c.z);
  if (c.air) { c.vy -= 24*dt; c.y += c.vy*dt; airT += dt; if (c.y <= gy) { c.y = gy; c.air = false; c.vy = 0;
      if (airT > .45) { const len = Math.round(Math.hypot(c.x - jx, c.z - jz)); chaosAdd(3); sfx.thud(); shake = .35; rideCheer();
        if (overTrain) { addScore(5); bigText('NAD POCIĄGIEM! +5 ⭐'); sfx.win(); } else if (len > GAR.jump) { GAR.jump = len; save(); addScore(1); bigText('REKORD SKOKU: ' + len + ' m!'); } else bigText((airT > 1.1 ? 'MEGA SKOK ' : 'SKOK ') + len + ' m'); for (let i = 0; i < 14; i++) emit(c.x + rr(-1.5, 1.5), .2, c.z + rr(-1.5, 1.5), rr(-4, 4), rr(1, 4), rr(-4, 4), .6, .75, .72, .62, 6); } } }
  else { const nv = (gy - c.y)/dt; if (nv < c.vy - 3 || gy < c.y - .3) { c.air = true; airT = 0; jx = c.x; jz = c.z; overTrain = false; if (c.vy > 3) sfx.boing(); c.vy -= 24*dt; c.y += c.vy*dt; } else { c.vy = clamp(nv, -20, 17); c.y = gy; } }
  // poślizg
  const skid = !c.air && Math.abs(vl) > 4 && Math.abs(vf) > 7;
  if (skid) { driftT += dt; if (Math.random() < .6) puff(c.x - fx*1.6 + rr(-.8, .8), .3, c.z - fz*1.6 + rr(-.8, .8), rr(-.5, .5), 1, rr(-.5, .5), .7, .8, .92, .5); }
  else { if (driftT > .8) { chaosAdd(2); bigText('DRIFT!'); rideCheer(); } driftT = 0; }
  if (tb && Math.random() < .9) emit(c.x - fx*2.2 + rr(-.4, .4), .5 + c.y, c.z - fz*2.2 + rr(-.4, .4), -fx*6 + rr(-1, 1), rr(0, 2), -fz*6 + rr(-1, 1), .35, 1, rr(.4, .8), .1, -2);
  for (let k = 0; k < c.wheels.length; k++) c.wheels[k].n.rotation.x += vf*dt/c.wheels[k].r;
  c.tilt += (c.steer*vf*.004 + vl*.01 - c.tilt)*Math.min(1, dt*6); c.pitch += ((c.air ? -clamp(c.vy*.035, -.45, .45) : -Math.atan2(c.vy, Math.max(6, Math.abs(vf)))) - c.pitch)*Math.min(1, dt*8);
  c.inner.rotation.z = c.tilt; c.inner.rotation.x = c.pitch; c.inner.position.y = offK*Math.min(1, Math.abs(vf)/6)*.05*Math.sin(time*33);
  if (offK > .5 && !c.air && Math.abs(vf) > 4 && Math.random() < .5) emit(c.x - fx*A.R*.8 + rr(-.7, .7), .3, c.z - fz*A.R*.8 + rr(-.7, .7), rr(-1, 1), rr(1, 3), rr(-1, 1), .5, .45, .62, .25, 6);
  if (c.P && c.P.fan) c.P.fan.rotation.z += dt*(18 + Math.abs(vf)*3);
  c.v = vf; syncAuto();
  engineSound(dt, vf, c.air, skid, tb); if (popFlash > 0) { popFlash -= dt; for (let i = 0; i < 3; i++) emit(c.x - fx*2.3 + rr(-.3, .3), .45 + c.y, c.z - fz*2.3 + rr(-.3, .3), -fx*5 + rr(-1, 1), rr(0, 1.5), -fz*5 + rr(-1, 1), .22, 1, rr(.5, .9), .15, -1); }
}
function flyPlane(dt) {                           // gaz: rozpędza się i wznosi; puszczony gaz: opada i ląduje (także na dachach)
  const A = AV, c = pc, st = IN.st, gas = IN.fwd > .2; turboT -= dt; turboCD -= dt; const tb = turboT > 0, vmax = A.vmax*(tb ? 1.4 : 1);
  let gy = groundH(c.x, c.z); for (let n = 0; n < solids.length; n++) { const q = solids[n]; if (c.x > q.x0 && c.x < q.x1 && c.z > q.z0 && c.z < q.z1 && c.y >= q.h - .8) gy = Math.max(gy, q.h + .4); }
  const grounded = c.y <= gy + .05; let v = c.v || 0;
  if (gas || tb) v = Math.min(vmax, v + A.acc*dt); else if (grounded && IN.gas) v = Math.min(vmax*.3, v + A.acc*.6*dt); else if (IN.back) v = grounded ? Math.max(-4, v - 16*dt) : Math.max(9, v - 12*dt); else v -= Math.sign(v)*Math.min(Math.abs(v), (grounded ? (nearStop ? 20 : 7) : nearStop ? 9 : 3)*dt);
  if (v > vmax) v = Math.max(vmax, v - 10*dt);
  c.steer += (st - c.steer)*Math.min(1, dt*4); c.h = wrap(c.h + c.steer*(grounded ? Math.min(1, Math.abs(v)/6)*Math.sign(v || 1) : 1)*1.05*dt);
  // z gazem wznosi się zawsze, także bez rozpędu (z ciasnego podwórka między blokami): wolno w miejscu, szybciej z prędkością
  const want = gas || tb ? (c.y < 46 ? 3.5 + 5.5*clamp(v/15, 0, 1) : 0) : grounded ? 0 : IN.back ? -13 : nearStop ? -11 : -5.5; c.vy += (want - c.vy)*Math.min(1, dt*2.2); if (c.y >= 46 && c.vy > 0) c.vy *= .9;
  const fx = Math.sin(c.h), fz = Math.cos(c.h); c.vx = fx*v; c.vz = fz*v; c.x += c.vx*dt; c.z += c.vz*dt; c.y += c.vy*dt;
  const hit = collide(c); if (hit > 3) { v = c.vx*fx + c.vz*fz; if (time - bumpT > .35) { bumpT = time; sfx.crash(Math.min(1, hit/16)); shake = Math.min(.5, hit*.03); } }
  if (c.y <= gy) { if (c.vy < -7 && time - bumpT > .4) { bumpT = time; sfx.thud(); shake = .3; } if (!grounded && c.vy < -1) for (let i = 0; i < 8; i++) emit(c.x + rr(-1, 1), gy + .2, c.z + rr(-1, 1), rr(-3, 3), rr(1, 3), rr(-3, 3), .5, .75, .72, .62, 6); c.y = gy; if (c.vy < 0) c.vy = 0; }
  c.air = c.y > gy + .25; c.v = v; if (c.air) airT += dt; else airT = 0;
  c.tilt += ((c.air ? -c.steer*.55 : 0) - c.tilt)*Math.min(1, dt*4); c.pitch += ((c.air || c.vy > 1 ? -clamp(c.vy*.035, -.4, .4) : 0) - c.pitch)*Math.min(1, dt*5); c.inner.rotation.z = c.tilt; c.inner.rotation.x = c.pitch; c.prop.rotation.z += dt*(12 + Math.abs(v)*2 + (gas ? 30 : 0));
  if (tb && Math.random() < .9) emit(c.x - fx*3.5, 1.3 + c.y, c.z - fz*3.5, -fx*6 + rr(-1, 1), rr(-1, 1), -fz*6 + rr(-1, 1), .35, 1, rr(.4, .8), .1, -1);
  c.g.position.set(c.x, c.y, c.z); c.g.rotation.y = c.h; engineSound(dt, v, false, false, tb);
}
function syncAuto() { const c = pc; c.g.position.set(c.x, c.y, c.z); c.g.rotation.y = c.h; for (let k = 0; k < c.steerNodes.length; k++) c.steerNodes[k].n.rotation.y = c.steer*.5*c.steerNodes[k].s; if (c.sw) c.sw.rotation.y = c.steer*1.7; }
function turbo() { if (S.veh !== 'car' || turboCD > 0 || !S.running) return; const lv = turboLv(); turboT = [2.2, 3, 4][lv]; turboCD = [7, 5.5, 4][lv]; $('cTurbo').classList.add('cd'); setTimeout(() => $('cTurbo').classList.remove('cd'), turboCD*1000); tone(120, .9, 'sawtooth', .2, 520); burst(700, .8, .25, 0, .5); bigText('TURBO!'); }
function horn() { hornOn(); setTimeout(hornOff, 320); }

/* ---------- rekwizyty w ruchu ---------- */
function hitProp(p, c, sp) {
  const d = p.d; p.st = 1; p.t = 0; p.vx = c.vx*rr(.9, 1.3) + rr(-3, 3); p.vz = c.vz*rr(.9, 1.3) + rr(-3, 3); p.vy = 4 + sp*rr(.2, .4); p.wx = rr(-9, 9); p.wy = rr(-5, 5); p.wz = rr(-9, 9);
  c.vx *= 1 - d.m; c.vz *= 1 - d.m; chaosAdd(1); sfx.crash(Math.min(1, .25 + d.m*6)); shake = Math.max(shake, d.m*2.5);
  const col = d.fx === 1 ? [.9, .75, .3] : d.fx === 2 ? [.9, .25, .15] : d.fx === 3 ? [.6, .8, 1] : [.8, .78, .7];
  for (let i = 0; i < 8; i++) emit(p.x, d.h*.5, p.z, c.vx*.3 + rr(-4, 4), rr(2, 7), c.vz*.3 + rr(-4, 4), .8, col[0], col[1], col[2], 12);
  if (d.fx === 3 && p.x === p.hx) fountains.push({ x:p.hx, z:p.hz, t:7 });
}
function propsStep(dt) {
  const c = pc, sp = Math.hypot(c.vx, c.vz), drive = S.veh === 'car' && sp > 2.5 && c.y < 1.3, cr = AV.R*.55, k = sp > .1 ? 1.4/sp : 0, fx = c.x + c.vx*k, fz = c.z + c.vz*k;
  for (let n = 0; n < props.length; n++) { const p = props[n];
    if (p.st !== 1) { if (drive) { const dx = p.x - fx, dz = p.z - fz; if (Math.abs(dx) < 4 && Math.abs(dz) < 4) { const rr2 = (p.d.r + cr)*(p.d.r + cr), ex = p.x - c.x, ez = p.z - c.z; if (dx*dx + dz*dz < rr2 || ex*ex + ez*ez < rr2) hitProp(p, c, sp); } }
      if (p.st === 2) { p.t += dt; if (p.t > 45 && Math.abs(p.x - c.x) + Math.abs(p.z - c.z) > 110) { p.st = 0; p.x = p.hx; p.z = p.hz; p.y = p.d.h/2; p.ex = p.ez = 0; p.ey = p.hr; setProp(p); } }
      continue; }
    p.vy -= 22*dt; p.x += p.vx*dt; p.y += p.vy*dt; p.z += p.vz*dt; p.ex += p.wx*dt; p.ey += p.wy*dt; p.ez += p.wz*dt; p.t += dt;
    if (p.y < p.d.lay) { p.y = p.d.lay; if (p.vy < -3) { p.vy = -p.vy*.38; p.vx *= .7; p.vz *= .7; p.wx *= .6; p.wz *= .6; } else { p.vy = 0; const f = 1 - Math.min(1, dt*4); p.vx *= f; p.vz *= f; p.wx *= f; p.wy *= f; p.wz *= f;
        if (Math.abs(p.vx) + Math.abs(p.vz) < .5 || p.t > 6) { p.st = 2; p.t = 0; if (p.d.name === 'pcar') { p.ex = p.ez = 0; } else if (p.d.name !== 'bale' && p.d.name !== 'pumpkin') { p.ex = Math.PI/2; p.ez = 0; } } } }
    setProp(p); }
  for (let n = fountains.length - 1; n >= 0; n--) { const f = fountains[n]; f.t -= dt; for (let i = 0; i < 2; i++) emit(f.x + rr(-.1, .1), .3, f.z + rr(-.1, .1), rr(-1.2, 1.2), rr(9, 13), rr(-1.2, 1.2), 1.4, .6, .82, 1, 14); if (f.t <= 0) fountains.splice(n, 1); }
}

/* ---------- przechodnie, kury, krowy ---------- */
let ojT = 0, cluckT = 0;
function actorsStep(dt) {
  const c = pc, drive = S.veh === 'car', sp = Math.hypot(c.vx, c.vz); hornT -= dt; if (hornHeld || (sirenOn && AK === 'police' && drive)) hornT = .3;
  if (AK === 'police') { const on = sirenOn && (time*4 % 1) < .5; pc.lights[0].visible = !sirenOn || on; pc.lights[1].visible = !sirenOn || !on; pc.lights.forEach(l => l.scale.setScalar(sirenOn ? 1.25 : 1)); }
  for (let n = 0; n < peds.length; n++) { const p = peds[n]; p.t += p.dir*p.sp*dt/p.len; if (p.t > 1) { p.t = 1; p.dir = -1; } else if (p.t < 0) { p.t = 0; p.dir = 1; }
    let x = p.p.ax + (p.p.bx - p.p.ax)*p.t, z = p.p.az + (p.p.bz - p.p.az)*p.t, y = 0; const d = Math.abs(x - c.x) + Math.abs(z - c.z);
    if (p.j <= 0 && drive && ((d < 7 && sp > 4) || (hornT > 0 && d < 16))) { p.j = .9; if (d < 4.5 && sp > 8) { chaosAdd(1); rideCheer(); } if (time - ojT > .25) { ojT = time; sfx.oj(); } }
    if (p.j > 0) { p.j -= dt; const q = Math.sin(Math.PI*clamp(1 - p.j/.9, 0, 1)); x += p.p.nx*3*q; z += p.p.nz*3*q; y = q*1.1; }
    pdum.position.set(x, y + Math.abs(Math.sin(time*7 + n))*.06, z); pdum.rotation.set(0, Math.atan2((p.p.bx - p.p.ax)*p.dir, (p.p.bz - p.p.az)*p.dir), 0); pdum.scale.setScalar(1.3); pdum.updateMatrix(); p.im.setMatrixAt(p.i, pdum.matrix); p.im.instanceMatrix.needsUpdate = true; }
  for (let n = 0; n < chicks.length; n++) { const q = chicks[n], dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz); q.t -= dt;
    if (q.st === 2) { q.vy -= 20*dt; q.y += q.vy*dt; q.x += q.vx*dt; q.z += q.vz*dt; q.spin += dt*14; if (q.y <= 0) { q.y = 0; q.st = 1; q.t = 1; q.spin = 0; } }
    else { if (drive && d < 1.9 && sp > 3 && c.y < 1) { q.st = 2; q.vy = 9 + sp*.25; q.vx = c.vx*.7 + rr(-2, 2); q.vz = c.vz*.7 + rr(-2, 2); chaosAdd(2); sfx.cluck(); bigText('🐔 Ko-ko-ko!'); for (let i = 0; i < 8; i++) emit(q.x, .5, q.z, rr(-3, 3), rr(2, 6), rr(-3, 3), 1.2, 1, 1, .95, 5); }
      else if (drive && ((d < 8 && sp > 2) || (hornT > 0 && d < 18))) { if (q.st !== 1 && time - cluckT > .3) { cluckT = time; sfx.cluck(); } q.st = 1; q.t = 1.1; q.h = Math.atan2(dx, dz) + rr(-.5, .5); }
      if (q.st === 1) { q.x += Math.sin(q.h)*7*dt; q.z += Math.cos(q.h)*7*dt; q.y = Math.abs(Math.sin(time*22 + n))*.3; if (q.t <= 0) { q.st = 0; q.y = 0; q.t = rr(1, 4); q.tx = q.x; q.tz = q.z; } }
      else { if (q.t <= 0) { q.t = rr(2, 5); const far = Math.hypot(q.x - q.hx, q.z - q.hz) > 14; q.tx = (far ? q.hx : q.x) + rr(-3, 3); q.tz = (far ? q.hz : q.z) + rr(-3, 3); }
        const ax = q.tx - q.x, az = q.tz - q.z, l = Math.hypot(ax, az); if (l > .3) { q.h = Math.atan2(ax, az); q.x += ax/l*1.1*dt; q.z += az/l*1.1*dt; } } }
    pdum.position.set(q.x, q.y, q.z); pdum.rotation.set(q.st === 0 ? Math.max(0, Math.sin(time*3 + n*2))*.7 : q.spin, q.h, 0); pdum.scale.setScalar(1.5); pdum.updateMatrix(); chickIM.setMatrixAt(n, pdum.matrix); }
  chickIM.instanceMatrix.needsUpdate = true; pdum.scale.setScalar(1);
  for (let n = 0; n < cows.length; n++) { const q = cows[n], d = Math.abs(q.x - c.x) + Math.abs(q.z - c.z);
    if (drive && hornT > 0 && d < 16 && q.away < 10) { q.away = 12; const a = Math.atan2(q.x - c.x, q.z - c.z); q.tx = q.x + Math.sin(a)*7; q.tz = q.z + Math.cos(a)*7; if (time - q.mooT > 1) { q.mooT = time; sfx.moo(); } }
    if (q.away > 0) { q.away -= dt; if (q.away <= 0) { q.tx = q.hx; q.tz = q.hz; } }
    const ax = q.tx - q.x, az = q.tz - q.z, l = Math.hypot(ax, az); if (l > .3) { const v = q.hop > 0 ? 7 : 2; q.h += wrap(Math.atan2(ax, az) - q.h)*Math.min(1, dt*4); q.x += ax/l*Math.min(l, v*dt); q.z += az/l*Math.min(l, v*dt); }
    q.hop -= dt; q.g.position.set(q.x, q.hop > 0 ? Math.sin(q.hop/.5*Math.PI)*.7 : 0, q.z); q.g.rotation.y = q.h; }
}
function trafStep(dt) {
  const P = S.veh === 'car' ? pc : null;
  for (let n = 0; n < traffic.length; n++) { const c = traffic[n]; if (c.off) continue;
    if (c.spin > 0) { c.spin -= dt; c.g.rotation.y = c.h + (1.2 - c.spin)*10.47; c.g.position.y = Math.sin((1.2 - c.spin)/1.2*Math.PI)*.8; if (c.spin <= 0) { c.g.rotation.y = c.h; c.g.position.y = 0; if (c.caught) { c.caught = false; c.off = true; c.g.visible = false; } } continue; }
    let want = c.vmax; const blk = (ox, oz, R) => { const ax = ox - c.x, az = oz - c.z, ah = ax*c.hx + az*c.hz; if (ah > 0 && ah < c.R + R + 6 && Math.abs(az*c.hx - ax*c.hz) < 2.6) want = 0; };
    if (!c.flee) { if (P) blk(P.x, P.z, 2); for (let m = 0; m < traffic.length; m++) if (m !== n && !traffic[m].off) blk(traffic[m].x, traffic[m].z, traffic[m].R); for (let m = 0; m < cows.length; m++) blk(cows[m].x, cows[m].z, 1.5); }
    const sirN = P && sirenOn && AK === 'police' && !c.flee && Math.abs(P.x - c.x) + Math.abs(P.z - c.z) < 45; if (sirN) want = 0; c.side = (c.side || 0) + ((sirN ? 1.6 : 0) - (c.side || 0))*Math.min(1, dt*3);
    if (c.mode === 0) { const ex = stX(c.b[0]) - c.fx*RW - c.fz*c.lane, ez = stZ(c.b[1]) - c.fz*RW + c.fx*c.lane, dist = (ex - c.x)*c.fx + (ez - c.z)*c.fz;
      if (c.b[1] === RAILJ && xings[c.b[0]].closed && dist < 6) want = 0; if (dist < 12) want = Math.min(want, 6);
      c.v += clamp(want - c.v, -16*dt, 5*dt); c.x += c.fx*c.v*dt; c.z += c.fz*c.v*dt; c.hx = c.fx; c.hz = c.fz; c.h = Math.atan2(c.fx, c.fz); if (dist <= c.v*dt + .05) trafNext(c, pc); }
    else { const tr = c.turn; c.v += clamp(Math.min(want, 6) - c.v, -16*dt, 5*dt); tr.t = Math.min(1, tr.t + c.v*dt/tr.len); const t = tr.t, u = 1 - t;
      c.x = u*u*tr.p0.x + 2*u*t*tr.q.x + t*t*tr.p2.x; c.z = u*u*tr.p0.z + 2*u*t*tr.q.z + t*t*tr.p2.z; const dx = u*(tr.q.x - tr.p0.x) + t*(tr.p2.x - tr.q.x), dz = u*(tr.q.z - tr.p0.z) + t*(tr.p2.z - tr.q.z), l = Math.hypot(dx, dz) || 1;
      c.hx = dx/l; c.hz = dz/l; c.h = Math.atan2(dx, dz); if (t >= 1) c.mode = 0; }
    c.g.position.set(c.x - c.hz*c.side, 0, c.z + c.hx*c.side); c.g.rotation.y = c.h; if (c.g.userData.reel) c.g.userData.reel.rotation.x += dt*3; if (c.wheels) c.wheels.forEach(w => { w.n.rotation.x += c.v*dt/w.r; }); }
}

/* =====================================================================
   KURSY: pasażerowie czekają w mieście, strzałka prowadzi do nich i do celu
   ===================================================================== */
const VALC = [0x35d04a, 0xf5d21f, 0xff8a1a, 0xf0413a], custs = [];

for (let k = 0; k < 4; k++) { const g = new T.Group(), body = pedMats(PEDC[k]); body.scale.setScalar(1.45); g.add(body);
  const mm = new T.MeshBasicMaterial({ color:0xffffff, fog:false }), bm = new T.MeshBasicMaterial({ color:0xffffff, transparent:true, opacity:.2, depthWrite:false, fog:false });
  const mk = mesh(new T.ConeGeometry(.9, 1.7, 4), mm, 0, 4.2, 0, g); mk.rotation.x = Math.PI;
  const zone = new T.Group(); const ring = mesh(new T.RingGeometry(3, 3.7, 28), mm, 0, .14, 0, zone); ring.rotation.x = -Math.PI/2; const beam = mesh(new T.CylinderGeometry(3.3, 3.3, 14, 18, 1, true), bm, 0, 7, 0, zone); beam.renderOrder = 3; g.add(zone);
  g.visible = false; scene.add(g); custs.push({ g, body, mk, zone, mm, bm, on:false, poi:null, dest:null, val:1, dist:0, hop:0 }); }
const beacon = new T.Group(), outP = pedMats(0xf08a2a), arrow = guideArrow(0x35e04a);   // lib/3d/guide-arrow.js
{ const mm = new T.MeshBasicMaterial({ color:0xffd21f, fog:false }), bm = new T.MeshBasicMaterial({ color:0xffd21f, transparent:true, opacity:.24, depthWrite:false, fog:false });
  const ring = mesh(new T.RingGeometry(3.4, 4.3, 30), mm, 0, .14, 0, beacon); ring.rotation.x = -Math.PI/2; const col = mesh(new T.CylinderGeometry(3.8, 3.8, 22, 20, 1, true), bm, 0, 11, 0, beacon); col.renderOrder = 3;
  const tip = mesh(new T.ConeGeometry(1.7, 3.2, 4), mm, 0, 16, 0, beacon); tip.rotation.x = Math.PI; beacon.userData.tip = tip; beacon.visible = false; scene.add(beacon);
  outP.scale.setScalar(1.45); outP.visible = false; scene.add(outP);
  scene.add(arrow); }
// zwierzęta z Pralni (models/animals.js), dopasowane wysokością; ruch przez anims
const zoo = (type, h) => { const { g, a } = ZOO.fit(type, h); let last = 0; anims.push(t => { ZOO.anim(a, Math.min(.1, t - last)); last = t; }); return g; };
const ZOOA = [{ name:'Żyrafa', ico:'🦒', g:zoo('giraffe', 6.2), s:.8, rs:.4, top:5.6, snd:'hum' }, { name:'Słoń', ico:'🐘', g:zoo('elephant', 3.15), s:.75, rs:.36, top:3.4, snd:'trumpet' }, { name:'Lew', ico:'🦁', g:zoo('lion', 1.4), s:1.15, rs:.62, top:2.2, snd:'roar' },
  { name:'Pingwin', ico:'🐧', g:zoo('penguin', .9), s:1.9, rs:1.1, top:2.4, snd:'peep' }, { name:'Krowa', ico:'🐄', g:cloneTpl(cowTpl[0], true), s:1.1, rs:.55, top:2.6, snd:'moo' }];
ZOOA.forEach(a => { a.g.visible = false; a.busy = false; scene.add(a.g); });
const ROOF = { taxi:[1.74, -.35], race:[1.2, -1.75], bus:[2.98, -.5], ursus:[1.22, .75], police:[1.74, -1.1], plane:[2.3, .6] };
function mountAnimal(a, i) { const r = ROOF[AK]; pc.inner.add(a.g); a.g.position.set(0, r[0], r[1] + (AK === 'bus' ? ((i || 0) - 1)*2.6 : 0)); a.g.rotation.set(0, 0, 0); a.g.scale.setScalar(a.rs/(AK === 'ursus' ? 1.35 : 1)); a.g.visible = true; }
function freeAnimal(a) { if (!a) return; scene.add(a.g); a.g.visible = false; a.busy = false; }
const rides = [], CAP = () => AK === 'bus' ? 3 : 1, outFxs = [];
let custT = .5, jobHold = 0, hudT = 0, cheerT = 0;
const CHEER = ['Juhuu!', 'Ale jazda!', 'Jeszcze raz!', 'Łaaał!', 'Szybciej!', 'Trzymam się!', 'Mamo, lecimy!'];
const KINDS = { granny:{ ico:'👵', say:'Tylko powolutku, kochanieńki!' }, stunt:{ ico:'🤸', say:'Płacę tylko za skoki i drifty!' }, rush:{ ico:'⏰', say:'Szybko, bo się spóźnię!' } }, KTEX = {};
Object.keys(KINDS).forEach(k => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); g.font = '50px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(KINDS[k].ico, 32, 36); KTEX[k] = new T.CanvasTexture(cv); });
custs.forEach(q => { q.tag = new T.Sprite(new T.SpriteMaterial({ transparent:true, fog:false, depthWrite:false })); q.tag.scale.set(2.4, 2.4, 1); q.tag.position.y = 6.3; q.tag.visible = false; q.g.add(q.tag); });
const beacons = [beacon, beacon.clone(), beacon.clone()], outPs = [outP, outP.clone(), outP.clone()]; beacons.slice(1).forEach(b => scene.add(b)); outPs.slice(1).forEach(p => { p.visible = false; scene.add(p); });
const rIco = r => r.an ? r.an.ico : r.kind ? KINDS[r.kind].ico : '🧍';
function rideCheer() { if (!rides.length || time - cheerT < 4) return; cheerT = time; toast(rides.some(r => r.kind === 'granny') ? '👵 „Ojej! Wolniej, wolniej!”' : '🧍 „' + CHEER[(Math.random()*CHEER.length) | 0] + '”'); }
function remount() { rides.forEach((r, i) => { if (r.an) mountAnimal(r.an, i); }); }
function endRides() { rides.forEach(r => freeAnimal(r.an)); rides.length = 0; beacons.forEach(b => { b.visible = false; }); hudT = 0; }
function spawnCust(q) {
  let bp = null, bs = 1e9; for (let t = 0; t < 10; t++) { const p = POIS[(Math.random()*POIS.length) | 0]; if (custs.some(o => o.on && o.poi === p) || rides.some(r => r.dest === p)) continue;
    const d = Math.hypot(p.x - pc.x, p.z - pc.z); if (d < 40) continue; const s = Math.abs(d - 120) + Math.random()*60; if (s < bs) { bs = s; bp = p; } }
  if (!bp) return; let dest = null, dd = 0; for (let t = 0; t < 14; t++) { const p = POIS[(Math.random()*POIS.length) | 0], d = Math.hypot(p.x - bp.x, p.z - bp.z); if (p !== bp && d > 85) { dest = p; dd = d; if (Math.random() < .5) break; } }
  if (!dest) return; const zoo = POIS.find(p => p.name === 'Zoo'), an = Math.random() < .4 ? ZOOA.filter(a => !a.busy)[(Math.random()*5) | 0] : null; q.an = an || null;
  if (an) { an.busy = true; if (zoo && bp !== zoo && Math.random() < .6) { dest = zoo; dd = Math.hypot(zoo.x - bp.x, zoo.z - bp.z); } scene.add(an.g); an.g.position.set(bp.px, 0, bp.pz); an.g.scale.setScalar(an.s); an.g.rotation.set(0, 0, 0); an.g.visible = true; }
  q.kind = !an && Math.random() < .38 ? ['granny', 'stunt', 'rush'][(Math.random()*3) | 0] : null; q.tag.visible = !!q.kind; if (q.kind) { q.tag.material.map = KTEX[q.kind]; q.tag.material.needsUpdate = true; }
  q.body.visible = !an; q.mkY = an ? an.top*an.s + 1.4 : 4.4;
  q.on = true; q.poi = bp; q.dest = dest; q.dist = dd; q.val = clamp(Math.round(dd/120), 1, 4); q.g.position.set(bp.px, 0, bp.pz); q.zone.position.set(bp.x - bp.px, 0, bp.z - bp.pz);
  q.mm.color.setHex(VALC[q.val - 1]); q.bm.color.setHex(VALC[q.val - 1]); q.body.position.set(0, 0, 0); q.zone.visible = q.mk.visible = true; q.g.visible = true;
}
function pickup(q) {
  const an = q.an, kind = q.kind, dn = q.dest.ico + ' ' + q.dest.name; let T0 = q.dist/(AV.vmax*.5) + 10; if (kind === 'granny') T0 *= 2; else if (kind === 'rush') T0 *= .7; if (AK === 'bus') T0 *= 1.7;
  rides.push({ dest:q.dest, val:q.val, T:T0, t:T0, c0:chaos, an, kind }); q.on = false; q.hop = an ? 0 : .5; q.zone.visible = q.mk.visible = q.tag.visible = false; jobHold = 0;
  if (an) { q.g.visible = false; q.an = null; mountAnimal(an, rides.length - 1); sfx[an.snd](); bigText(an.ico + ' na dachu!'); }
  sfx.pop(4); tone(660, .15, 'triangle', .2, 990, .1); toast(an ? an.ico + ' ' + an.name + ' jedzie do: ' + dn + '!' : kind ? KINDS[kind].ico + ' „' + KINDS[kind].say + '” → ' + dn : 'Kurs: ' + dn + '!');
  if (S.arcade) { S.clock += Math.round(T0*.75); if (!an) bigText('+' + Math.round(T0*.75) + ' s'); } hudT = 0;
}
function deliver(r) {
  const frac = r.t/r.T, dc = chaos - r.c0, c = pc; let n, msg;
  if (r.kind === 'granny') { n = r.val + (dc === 0 ? 3 : 0); msg = dc === 0 ? '👵 „Co za miły kierowca!” +3 ⭐' : '👵 „Ale mnie wytrzęsło…”'; }
  else if (r.kind === 'stunt') { n = clamp(Math.round(dc/3), 1, 9); msg = '🤸 Kaskader policzył triki: ' + n + ' ⭐'; }
  else if (r.kind === 'rush') { n = frac > 0 ? r.val*2 + 2 : 1; msg = frac > 0 ? '⏰ „Zdążyłem, dziękuję!” Podwójna zapłata' : '⏰ „No i się spóźniłem…”'; }
  else { const tip = Math.min(3, (dc/5) | 0), bonus = frac > .45 ? 2 : frac > 0 ? 1 : 0; n = r.val + bonus + tip; msg = (bonus === 2 ? 'Błyskawicznie! ' : bonus ? 'Na czas! ' : 'Dowiezione! ') + (tip ? 'Napiwek za szaloną jazdę +' + tip + ' ⭐' : r.dest.ico + ' ' + r.dest.name); }
  if (r.an) n++; if (rides.length > 1) { n++; msg += ' · autobus +1'; }
  addScore(n); sfx.cash(); sfx.win(); bigText('+' + n + ' ⭐'); toast(msg);
  for (let i = 0; i < 26; i++) { const k = i % 3; emit(c.x, 2.6, c.z, rr(-5, 5), rr(4, 9), rr(-5, 5), 1.2, k === 0 ? 1 : .3, k === 1 ? .85 : .5, k === 2 ? 1 : .2, 11); }
  if (S.arcade) S.clock += 3 + r.val*2; const o = r.an ? r.an.g : outPs.find(p => !p.visible) || outP; if (r.an) { scene.add(o); o.scale.setScalar(r.an.s); o.rotation.set(0, c.h, 0); sfx[r.an.snd](); }
  o.visible = true; outFxs.push({ t:0, x0:c.x, z0:c.z, x1:r.dest.px, z1:r.dest.pz, o, an:r.an }); rides.splice(rides.indexOf(r), 1); remount(); custT = .4; jobHold = 0; hudT = 0;
}
function jobsStep(dt) {
  if (AK === 'police' && S.veh === 'car') { policeStep(dt); return; }
  const c = pc, sp = Math.hypot(c.vx, c.vz), drive = S.veh === 'car', room = rides.length < CAP(); nearStop = false;
  custT -= dt; if (custT <= 0) { custT = 1.2; const f = custs.find(q => !q.on && q.hop <= 0); if (f && POIS.length > 2) spawnCust(f); }
  let near = null, nd = 1e9;
  custs.forEach((q, k) => { if (q.hop > 0) { q.hop -= dt; const u = 1 - q.hop/.5; q.body.position.set((c.x - q.g.position.x)*u, Math.sin(u*Math.PI)*1.6, (c.z - q.g.position.z)*u); if (q.hop <= 0) q.g.visible = false; return; }
    if (!q.on) return; q.zone.visible = room; q.body.position.y = Math.abs(Math.sin(time*5 + k))*.4; q.body.rotation.y = Math.atan2(c.x - q.poi.px, c.z - q.poi.pz); q.mk.position.y = q.mkY + Math.sin(time*4 + k)*.3; q.tag.position.y = q.mkY + 2 + Math.sin(time*4 + k)*.3;
    if (q.an) { q.an.g.position.y = Math.abs(Math.sin(time*4 + k))*.35; q.an.g.rotation.y += wrap(q.body.rotation.y - q.an.g.rotation.y)*Math.min(1, dt*3); } q.mk.rotation.y = time*2;
    const d = Math.hypot(c.x - q.poi.x, c.z - q.poi.z); if (d < nd) { nd = d; near = q; } });
  for (let n = outFxs.length - 1; n >= 0; n--) { const o = outFxs[n]; o.t += dt; const u = Math.min(1, o.t/.7); o.o.position.set(o.x0 + (o.x1 - o.x0)*u, u < 1 ? Math.sin(u*Math.PI)*1.5 : Math.abs(Math.sin(time*6))*.35, o.z0 + (o.z1 - o.z0)*u); if (o.t > 3.5) { outFxs.splice(n, 1); o.o.visible = false; if (o.an) o.an.busy = false; } }
  let rd = null, rdist = 1e9;
  if (drive) for (let n = rides.length - 1; n >= 0; n--) { const r = rides[n]; r.t -= dt; const d = Math.hypot(c.x - r.dest.x, c.z - r.dest.z); if (d < rdist) { rdist = d; rd = r; }
    if (r.t <= 0 && S.arcade) { toast('😠 Za wolno! ' + rIco(r) + ' wysiada.'); sfx.no(); freeAnimal(r.an); rides.splice(n, 1); remount(); hudT = 0; if (rd === r) { rd = null; rdist = 1e9; } } }
  beacons.forEach((b, i) => { const r = rides[i]; b.visible = !!r && drive; if (r) { b.position.set(r.dest.x, 0, r.dest.z); b.children[2].position.y = 16 + Math.sin(time*3 + i)*1.2; b.children[2].rotation.y = time*2; } });
  const toDest = !!rd && (!room || !near || rdist <= nd), tg = !drive ? null : toDest ? rd.dest : room && near ? near.poi : null, td = toDest ? rdist : nd;
  if (drive && rd && rdist < 13) nearStop = true; if (drive && room && near && nd < 13) nearStop = true;
  if (drive && rd && rdist < 9 && sp < 3 && !c.air && c.y < 1.5) { jobHold += dt; if (jobHold > .3) deliver(rd); }
  else if (drive && room && near && nd < 8.5 && sp < 3 && !c.air && c.y < 1.5) { jobHold += dt; if (jobHold > .3) pickup(near); } else jobHold = 0;
  arrow.visible = !!tg && td > 22 && drive && S.running;
  if (arrow.visible) { const pov = S.cam === 2, cy = pov ? c.h : camH, ax = c.x + Math.sin(c.h)*(pov ? 8 : 1.5), az = c.z + Math.cos(c.h)*(pov ? 8 : 1.5); arrow.position.set(ax, c.y + (pov ? c.eye.y*(c === ursus ? 1.35 : 1) + 1.6 : c.lookY + (S.cam ? 4.5 : 2.2)) + Math.sin(time*5)*.12, az);
    arrow.rotation.set(pov ? -1.25 : S.cam ? -.5 : -.95, cy, 0); arrow.userData.dial.rotation.y = wrap(Math.atan2(tg.x - ax, tg.z - az) - cy); arrow.userData.m.color.setHex(toDest ? 0xffd21f : 0x35e04a); arrow.scale.setScalar(pov ? .5 : S.cam ? 1.2 : .58); }
  hudT -= dt; if (hudT <= 0) { hudT = .2; const bar = $('jobBar'), on = rides.map(rIco).join('');
    if (!drive) { $('jobTxt').textContent = '🚂 → ' + tNext.ico + ' ' + tNext.name + ' · ' + Math.round(stopDist(tNext)) + ' m · 🧍 ' + tOnboard; bar.hidden = true; }
    else if (toDest) { $('jobTxt').textContent = on + ' → ' + tg.ico + ' ' + tg.name + ' · ' + Math.round(td) + ' m'; bar.hidden = false; const f = clamp(rd.t/rd.T, 0, 1), i = bar.firstElementChild; i.style.width = (f*100) + '%'; i.style.background = f > .45 ? '#3f9a4a' : f > .15 ? '#f2a81f' : '#d9432a'; }
    else { $('jobTxt').textContent = (on ? on + ' + ' : '') + (near ? (near.an ? near.an.ico : near.kind ? KINDS[near.kind].ico : '🙋') + ' ' + near.poi.ico + ' ' + near.poi.name + ' · ' + Math.round(nd) + ' m' : '🙋 Szukam pasażerów…'); bar.hidden = true; } }
}

/* ---------- gwiazdki: na ulicach i nad skoczniami ---------- */
const pstars = [];
for (let k = 0; k < 12 + ramps.length; k++) { const m = new T.Mesh(starGeo, starMat); m.castShadow = true; scene.add(m); const s = { m, x:0, y:2.2, z:0, on:true, t:0, ramp:k >= 12 ? ramps[k - 12] : null }; pstars.push(s); placeStar(s); }
function placeStar(s) {
  if (s.ramp) { s.x = s.ramp.x; s.z = s.ramp.z; s.y = 5.4; }
  else for (let t = 0; t < 30; t++) { const hz = Math.random() < .5, j = (Math.random()*(hz ? NZ + 1 : NZ)) | 0, i = (Math.random()*(hz ? NX : NX + 1)) | 0; if (!(hz ? HE[j][i] : VE[j][i])) continue;
    const u = RW + 4 + Math.random()*(BL - 8), o = [-5.25, -1.75, 1.75, 5.25][(Math.random()*4) | 0]; s.x = hz ? stX(i) + u : stX(i) + o; s.z = hz ? stZ(j) + o : stZ(j) + u; s.y = 2.2; break; }
  s.on = true; s.m.visible = true; s.m.position.set(s.x, s.y, s.z); s.m.scale.setScalar(.05);
}
function starsStep(dt) {
  const c = pc; for (let n = 0; n < pstars.length; n++) { const s = pstars[n]; if (!s.on) { s.t -= dt; if (s.t <= 0) placeStar(s); continue; }
    s.m.rotation.y = time*2.4 + n; s.m.position.y = s.y + Math.sin(time*3 + n)*.25; if (s.m.scale.x < 1) s.m.scale.setScalar(Math.min(1, s.m.scale.x + dt*3));
    if (S.veh === 'car' && Math.abs(c.x - s.x) < 3.2 && Math.abs(c.z - s.z) < 3.2 && Math.abs(c.y + 1 - s.y) < 3.4) { s.on = false; s.m.visible = false; s.t = s.ramp ? 14 : 3; addScore(s.ramp ? 2 : 1); tone(700, .18, 'triangle', .28, 1400);
      for (let i = 0; i < 12; i++) emit(s.x, s.y, s.z, rr(-4, 4), rr(2, 7), rr(-4, 4), .8, 1, .85, .2, 10); } }
}

/* =====================================================================
   KAMERA
   ===================================================================== */
const camPos = new T.Vector3(0, 40, 60), camLook = new T.Vector3(), wantPos = new T.Vector3(), wantLook = new T.Vector3();
let camH = Math.PI/2, camSnap = true, menuT = 0, camLift = 0;
function camBlocked(p, tx, ty, tz) {                // czy budynek zasłania auto widziane z punktu p
  const dx = tx - p.x, dy = ty - p.y, dz = tz - p.z, m = .8;
  for (let n = 0; n < solids.length; n++) { const q = solids[n]; let t0 = 0, t1 = .9, a, b;
    if (Math.abs(dx) < 1e-5) { if (p.x < q.x0 - m || p.x > q.x1 + m) continue; } else { a = (q.x0 - m - p.x)/dx; b = (q.x1 + m - p.x)/dx; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); if (t0 > t1) continue; }
    if (Math.abs(dz) < 1e-5) { if (p.z < q.z0 - m || p.z > q.z1 + m) continue; } else { a = (q.z0 - m - p.z)/dz; b = (q.z1 + m - p.z)/dz; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); if (t0 > t1) continue; }
    if (Math.abs(dy) < 1e-5) { if (p.y > q.h + 1) continue; } else { a = (-1 - p.y)/dy; b = (q.h + 1 - p.y)/dy; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); if (t0 > t1) continue; }
    return true; }
  return false;
}
function updateCamera(dt) {
  const w = innerWidth, h = innerHeight, portrait = h > w, A = S.veh === 'car' ? pc : lead, ay = A.y || 0; let fov = 55;
  if (!S.started) { menuT += dt*.12; wantPos.set(A.x + Math.sin(menuT)*26, 12, A.z + Math.cos(menuT)*26); wantLook.set(A.x, 2.5, A.z); camPos.copy(wantPos); camLook.copy(wantLook); fov = portrait ? 72 : 54; }
  else if (S.cam < 2) { camH += wrap(A.h - camH)*Math.min(1, dt*(A.followK || 2.6)); const k = (portrait ? 1.3 : 1)*(S.cam ? 2.3 : 1), ca = camH + (A.chaseYaw || 0), sp = S.veh === 'car' ? Math.abs(pc.v || 0)/AV.vmax : 0;
    const fl = A === AUTOS.plane.car; wantPos.set(A.x - Math.sin(ca)*A.chase[0]*k, ay*(fl ? 1 : .7) + A.chase[1]*k*(S.cam ? 2.1 : 1) + (fl ? Math.min(3, ay*.2) : 0), A.z - Math.cos(ca)*A.chase[0]*k); wantLook.set(A.x + Math.sin(A.h)*(fl ? 8 : 3), ay*(fl ? 1 : .8) + A.lookY - (fl ? Math.min(3, ay*.2) : 0), A.z + Math.cos(A.h)*(fl ? 8 : 3));
    let need = 0; const bx = wantPos.x, by = wantPos.y, bz = wantPos.z;          // budynek zasłania: kamera podjeżdża bliżej i wyżej, aż zobaczy auto
    for (let it = 0; it < 9; it++) { const u = Math.max(0, 1 - need*.11); wantPos.set(A.x + (bx - A.x)*u, by + need*(S.cam ? 5 : 2.2), A.z + (bz - A.z)*u); if (!camBlocked(wantPos, A.x, ay + 1.4, A.z)) break; need++; }
    camLift += (need - camLift)*Math.min(1, dt*(need > camLift ? 9 : 1.5)); const u = Math.max(0, 1 - camLift*.11); wantPos.set(A.x + (bx - A.x)*u, by + camLift*(S.cam ? 5 : 2.2), A.z + (bz - A.z)*u);
    fov = (portrait ? 68 : 56) + sp*9 + (turboT > 0 ? 9 : 0); }
  else { A.g.updateMatrixWorld(); A.inner.localToWorld(wantPos.copy(A.eye)); A.inner.localToWorld(wantLook.copy(A.look)); fov = portrait ? 88 : 72; camSnap = true; }
  if (camSnap) { camPos.copy(wantPos); camLook.copy(wantLook); camH = A.h; camSnap = false; } else { const k = 1 - Math.exp(-dt*7); camPos.lerp(wantPos, k); camLook.lerp(wantLook, k); }
  if (A.driver) A.driver.visible = A === steam || !(S.cam === 2 && S.started);
  sun.target.position.set(A.x, 0, A.z); sun.position.copy(sun.target.position).add(SUN_DIR);
  if (headLamp.intensity > 0) { A.inner.localToWorld(headLamp.position.copy(A.lamp)); A.inner.localToWorld(headLamp.target.position.set(0, .5, A.lamp.z + 18)); }
  if (Math.abs(camera.fov - fov) > .05) { camera.fov += (fov - camera.fov)*Math.min(1, dt*5); camera.updateProjectionMatrix(); }
  camera.position.copy(camPos); if (shake > .01) { camera.position.x += rr(-1, 1)*shake; camera.position.y += rr(-1, 1)*shake*.6; shake *= Math.exp(-dt*7); }
  if (camera.position.y < .6) camera.position.y = .6; camera.lookAt(camLook);
}

addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250)); resize();

/* =====================================================================
   MINIMAPA
   ===================================================================== */
const MM = { x0:BND.x0 - 12, z0:BND.z0 - 12, x1:BND.x1 + 12, z1:BND.z1 + 12, s:1.3 }, mapCv = document.createElement('canvas'), mctx = $('mini').getContext('2d'); let bigMap = false, mapN = 0;
{ mapCv.width = (MM.x1 - MM.x0)*MM.s; mapCv.height = (MM.z1 - MM.z0)*MM.s; const g = mapCv.getContext('2d'), s = MM.s, X = x => (x - MM.x0)*s, Z = z => (z - MM.z0)*s;
  g.fillStyle = '#84bd62'; g.fillRect(0, 0, mapCv.width, mapCv.height);
  g.fillStyle = '#e3bb4a'; for (let k = 0, P = innerP.wheat; k < P.length; k += 18) g.fillRect(X(P[k]), Z(P[k + 2]), (P[k + 6] - P[k])*s, (P[k + 5] - P[k + 2])*s);
  g.fillStyle = '#58a6d6'; g.beginPath(); g.ellipse(X(LAKE.x), Z(LAKE.z), LAKE.rx*s, LAKE.rz*s, 0, 0, 7); g.fill();
  const BC = { downtown:'#d9c9b0', bloki:'#c9cdd2', houses:'#a8d48a', villas:'#a8d48a', pond:'#8fcf73', forest:'#5da552', market:'#e9d7a8', farm:'#c9a86a', power:'#b9b4aa', mine:'#a39a8c', sawmill:'#b8a070', station:'#e0d4bc', town:'#e0d4bc' };
  blocks.forEach(B => { g.fillStyle = BC[B.type] || '#ccc'; g.fillRect(X(B.x0), Z(B.z0), BL*s, BL*s); });
  g.fillStyle = 'rgba(70,60,50,.55)'; solids.forEach(q => g.fillRect(X(q.x0), Z(q.z0), (q.x1 - q.x0)*s, (q.z1 - q.z0)*s));
  g.fillStyle = '#3f8a3a'; treesAt.forEach(t => { g.beginPath(); g.arc(X(t.x), Z(t.z), 2.2, 0, 7); g.fill(); });
  g.strokeStyle = '#5a5d63'; g.lineWidth = 14*s; g.lineCap = 'round'; g.lineJoin = 'round';
  for (let j = 0; j <= NZ; j++) for (let i = 0; i < NX; i++) if (HE[j][i]) { g.beginPath(); g.moveTo(X(stX(i)), Z(stZ(j))); g.lineTo(X(stX(i + 1)), Z(stZ(j))); g.stroke(); }
  for (let j = 0; j < NZ; j++) for (let i = 0; i <= NX; i++) if (VE[j][i]) { g.beginPath(); g.moveTo(X(stX(i)), Z(stZ(j))); g.lineTo(X(stX(i)), Z(stZ(j + 1))); g.stroke(); }
  polyRoads.forEach(p => { g.beginPath(); p.forEach((q, k) => { if (k) g.lineTo(X(q.x), Z(q.z)); else g.moveTo(X(q.x), Z(q.z)); }); g.stroke(); });
  g.fillStyle = '#f5c41f'; ramps.forEach(r => { g.beginPath(); g.arc(X(r.x), Z(r.z), 4, 0, 7); g.fill(); });
  const rail = (col, lw, dash) => { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'butt'; g.setLineDash(dash); g.beginPath(); RAIL.P.forEach((q, k) => { if (k) g.lineTo(X(q.x), Z(q.z)); else g.moveTo(X(q.x), Z(q.z)); }); g.closePath(); g.stroke(); };
  rail('#2b2b2e', 5, []); rail('#f4f1e6', 2.6, [7, 7]); g.setLineDash([]); }
function drawMini() {
  const g = mctx, W = 300, c = S.veh === 'car' ? pc : lead, pulse = .5 + .5*Math.sin(time*6); g.clearRect(0, 0, W, W); let P;
  if (bigMap) { const k = W/(MM.x1 - MM.x0)*1.02; g.fillStyle = '#84bd62'; g.fillRect(0, 0, W, W); const oy = (W - (MM.z1 - MM.z0)*k)/2; g.drawImage(mapCv, 0, oy, (MM.x1 - MM.x0)*k, (MM.z1 - MM.z0)*k); P = (x, z) => [(x - MM.x0)*k, oy + (z - MM.z0)*k, 1]; }
  else { const R = 120, k = 150/R, th = c.h - Math.PI, cs = Math.cos(th), sn = Math.sin(th); g.save(); g.beginPath(); g.arc(150, 150, 150, 0, 7); g.clip(); g.fillStyle = '#84bd62'; g.fillRect(0, 0, W, W);
    g.translate(150, 150); g.rotate(th); g.scale(k/MM.s, k/MM.s); g.drawImage(mapCv, -(c.x - MM.x0)*MM.s, -(c.z - MM.z0)*MM.s); g.restore();
    P = (x, z) => { const dx = x - c.x, dz = z - c.z; let mx = (dx*cs - dz*sn)*k, my = (dx*sn + dz*cs)*k; const l = Math.hypot(mx, my), inside = l < 134; if (!inside) { mx *= 134/l; my *= 134/l; } return [150 + mx, 150 + my, inside]; }; }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = (bigMap ? 15 : 22) + 'px sans-serif';
  mapIcons.forEach(q => { const p = P(q.x, q.z); if (p[2]) g.fillText(q.ico, p[0], p[1]); });
  const dot = (x, z, r, col, ring) => { const p = P(x, z); g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fillStyle = col; g.fill(); g.lineWidth = 3; g.strokeStyle = ring || '#fff'; g.stroke(); return p; };
  { const p = P(lead.x, lead.z); if (p[2]) { g.font = '22px sans-serif'; g.fillText('🚂', p[0], p[1]); } }
  if (S.veh === 'car') { custs.forEach(q => { if (q.on && rides.length < CAP()) { const p = dot(q.poi.x, q.poi.z, bigMap ? 7 : 10 + pulse*2, '#' + VALC[q.val - 1].toString(16).padStart(6, '0')); if (q.an) { g.font = (bigMap ? 13 : 19) + 'px sans-serif'; g.fillText(q.an.ico, p[0], p[1] - 1); } } });
    if (AK === 'police' && POL.on) { const p = dot(sus.x, sus.z, 11 + pulse*4, '#ff2a1a'); g.font = (bigMap ? 14 : 20) + 'px sans-serif'; g.fillText('🚨', p[0], p[1]); }
    rides.forEach(r => { const p = dot(r.dest.x, r.dest.z, (bigMap ? 8 : 12) + pulse*4, '#ffd21f', '#1c1c1e'); g.font = (bigMap ? 14 : 20) + 'px sans-serif'; g.fillText('🏁', p[0], p[1] - 1); });
    { g.font = (bigMap ? 15 : 22) + 'px sans-serif'; const p = P(plane.position.x, plane.position.z); if (p[2]) g.fillText('✈️', p[0], p[1]); if (GIFT.on) { const q = dot(GIFT.x, GIFT.z, 10 + pulse*3, '#fff'); g.fillText('🎁', q[0], q[1]); } }
    if (ev) { g.font = (bigMap ? 15 : 22) + 'px sans-serif'; if (ev.k === 'zoo') evPeng.forEach(q => { if (q.on) { const p = P(q.x, q.z); g.fillText('🐧', p[0], p[1]); } }); else if (ev.k === 'thief') { const p = dot(thief.x, thief.z, 11 + pulse*3, '#ff2a1a'); g.fillText('🍦', p[0], p[1]); } else { const p = dot(ev.x, ev.z, 10 + pulse*3, '#fff'); g.fillText('🌟', p[0], p[1]); } } }
  const p = bigMap ? P(c.x, c.z) : [150, 150]; g.save(); g.translate(p[0], p[1]); if (bigMap) g.rotate(Math.PI - c.h); g.beginPath(); g.moveTo(0, -15); g.lineTo(10, 11); g.lineTo(0, 5); g.lineTo(-10, 11); g.closePath(); g.fillStyle = '#f7c81a'; g.fill(); g.lineWidth = 3.5; g.strokeStyle = '#1c1c1e'; g.stroke(); g.restore();
}
function toggleMap() { bigMap = !bigMap; $('mini').classList.toggle('big', bigMap); }
$('mini').addEventListener('click', toggleMap);

/* =====================================================================
   HUD, MENU, POJAZDY
   ===================================================================== */
const press = (el, fn) => { el.addEventListener('pointerdown', e => { e.preventDefault(); fn(); }); };

/* =====================================================================
   OBRĘCZE NAD SKOCZNIAMI
   ===================================================================== */
const hoops = []; ramps.forEach(r => [-1, 1].forEach(s => hoops.push({ x:r.x + r.fx*9*s, z:r.z + r.fz*9*s, fx:r.fx, fz:r.fz, h:r.h, cd:0, pa:0, dim:false })));
const hoopIM = new T.InstancedMesh(new T.TorusGeometry(2.35, .2, 8, 26), new T.MeshBasicMaterial({ color:0xffffff }), Math.max(1, hoops.length)), HC = [new T.Color(0xff7a1a), new T.Color(0x8a8f96)];
hoops.forEach((h, i) => { pdum.position.set(h.x, 4.3, h.z); pdum.rotation.set(0, h.h, 0); pdum.scale.setScalar(1); pdum.updateMatrix(); hoopIM.setMatrixAt(i, pdum.matrix); hoopIM.setColorAt(i, HC[0]); }); hoopIM.frustumCulled = false; scene.add(hoopIM);
function hoopsStep(dt) {
  const c = pc; for (let i = 0; i < hoops.length; i++) { const h = hoops[i]; if (h.cd > 0) { h.cd -= dt; if (h.cd <= 0) { hoopIM.setColorAt(i, HC[0]); hoopIM.instanceColor.needsUpdate = true; } }
    const dx = c.x - h.x, dz = c.z - h.z; if (Math.abs(dx) > 14 || Math.abs(dz) > 14) { h.pa = 0; continue; } const al = dx*h.fx + dz*h.fz;
    if (h.pa*al < 0 && h.cd <= 0 && S.veh === 'car' && Math.abs(dz*h.fx - dx*h.fz) < 2.2 && Math.abs(c.y + .8 - 4.3) < 2.2) { h.cd = 8; hoopIM.setColorAt(i, HC[1]); hoopIM.instanceColor.needsUpdate = true; addScore(2); chaosAdd(1); bigText('OBRĘCZ! +2 ⭐'); sfx.star();
      for (let k = 0; k < 14; k++) emit(h.x, 4.3, h.z, rr(-5, 5), rr(-2, 5), rr(-5, 5), .8, 1, .6, .15, 8); }
    h.pa = al; }
}

/* =====================================================================
   WYDARZENIA W MIEŚCIE: ucieczka pingwinów, złodziej lodów, deszcz gwiazdek
   ===================================================================== */
const evPeng = [], evStars = [];
for (let k = 0; k < 6; k++) { const g = zoo('penguin', .9); g.scale.setScalar(2.1); g.visible = false; scene.add(g); evPeng.push({ g, on:false, x:0, z:0, h:0 }); }
for (let k = 0; k < 18; k++) { const m = new T.Mesh(starGeo, starMat); m.visible = false; scene.add(m); evStars.push({ m, on:false, x:0, z:0 }); }
const thief = { g:vc(aiModel(0x8e3fc2, 2)), R:2, vmax:13.5, thief:true, off:true };
{ const pk = new T.MeshBasicMaterial({ color:0xff8fc8 }), wf = new T.MeshBasicMaterial({ color:0xe0a85a }), rd = new T.MeshBasicMaterial({ color:0xff2a1a, fog:false });
  const cn = mesh(new T.ConeGeometry(.55, 1.4, 10), wf, 0, 2.7, -.6, thief.g); cn.rotation.x = Math.PI; mesh(new T.SphereGeometry(.62, 10, 8), pk, 0, 3.6, -.6, thief.g); const mk = mesh(new T.ConeGeometry(.9, 1.7, 4), rd, 0, 6.2, 0, thief.g); mk.rotation.x = Math.PI;
  scene.add(thief.g); thief.g.visible = false; Object.assign(thief, { v:0, x:0, z:-9999, h:0, hx:0, hz:1, lane:1.75, mode:0, a:null, b:null, fx:0, fz:1, turn:null, spin:0, honk:0 }); traffic.push(thief); }
let ev = null, evT = 40, evN = (Math.random()*3) | 0, evHud = 0, evD = 0;
const arrow2 = new T.Group();                      // druga, mniejsza strzałka: prowadzi do wydarzenia albo paczki z samolotu
{ const src = arrow.userData.dial.children, dial = new T.Group(), m = new T.MeshBasicMaterial({ color:0xff3b2a, fog:false, depthTest:false, transparent:true }), e = new T.Mesh(src[0].geometry, src[0].material), a = new T.Mesh(src[0].geometry, m);
  e.scale.set(1.2, 1, 1.12); e.position.y = -.14; e.renderOrder = 9; a.renderOrder = 10; dial.add(e); dial.add(a); arrow2.add(dial); arrow2.userData.dial = dial; arrow2.userData.m = m; arrow2.rotation.order = 'YXZ'; arrow2.visible = false; scene.add(arrow2); }
function evArrow() {
  const c = pc; let tx = 0, tz = 0, bd = 1e9, col = 0xff3b2a; const tryP = (x, z) => { const d = Math.hypot(x - c.x, z - c.z); if (d < bd) { bd = d; tx = x; tz = z; } };
  if (S.veh === 'car' && S.running) { if (ev) { if (ev.k === 'thief') tryP(thief.x, thief.z); else if (ev.k === 'zoo') evPeng.forEach(p => { if (p.on) tryP(p.x, p.z); }); else evStars.forEach(s => { if (s.on) tryP(s.x, s.z); }); } else if (GIFT.on) { tryP(GIFT.x, GIFT.z); col = 0x3fb6ff; } }
  evD = bd; arrow2.visible = bd < 1e8 && bd > 12; if (!arrow2.visible) return;
  const pov = S.cam === 2, cy = pov ? c.h : camH, ax = c.x + Math.sin(c.h)*(pov ? 8 : 1.5), az = c.z + Math.cos(c.h)*(pov ? 8 : 1.5);
  arrow2.position.set(ax, c.y + (pov ? c.eye.y*(c === ursus ? 1.35 : 1) + 2.5 : c.lookY + (S.cam ? 7.5 : 3.9)) + Math.sin(time*7)*.1, az); arrow2.rotation.set(pov ? -1.25 : S.cam ? -.5 : -.95, cy, 0);
  arrow2.userData.dial.rotation.y = wrap(Math.atan2(tx - ax, tz - az) - cy); arrow2.userData.m.color.setHex(col); arrow2.scale.setScalar((pov ? .3 : S.cam ? .75 : .36)*(1 + Math.sin(time*7)*.06));
}
function roadPt(minD, maxD) { for (let t = 0; t < 80; t++) { const hz = Math.random() < .5, j = (Math.random()*(hz ? NZ + 1 : NZ)) | 0, i = (Math.random()*(hz ? NX : NX + 1)) | 0; if (!(hz ? HE[j][i] : VE[j][i])) continue;
  const u = RW + 4 + Math.random()*(BL - 8), o = [-5.25, -1.75, 1.75, 5.25][(Math.random()*4) | 0], x = hz ? stX(i) + u : stX(i) + o, z = hz ? stZ(j) + o : stZ(j) + u, d = Math.hypot(x - pc.x, z - pc.z); if (d > minD && d < maxD) return { x, z, hz, i, j }; } return null; }
function startEvent() {
  const k = ['zoo', 'thief', 'rain'][evN++ % 3];
  if (k === 'zoo') { let n = 0; evPeng.forEach(p => { const q = roadPt(50, 230); p.on = !!q; p.g.visible = p.on; if (q) { p.x = q.x; p.z = q.z; p.h = Math.random()*6.28; n++; } }); if (!n) return;
    ev = { k, t:80, left:n, n, ico:'🐧' }; bigText('UCIECZKA Z ZOO!'); toast('🐧 Pingwiny uciekły! Podjedź do każdego, żeby go złapać.'); sfx.peep(); }
  else if (k === 'thief') { for (let t = 0; t < 14; t++) { trafStart(thief); if (Math.hypot(thief.x - pc.x, thief.z - pc.z) > 70) break; } thief.off = false; thief.caught = false; thief.spin = 0; thief.g.visible = true;
    ev = { k, t:100, ico:'🍦' }; bigText('ZŁODZIEJ LODÓW!'); toast('🍦 Czerwona strzałka prowadzi do złodzieja. Staranuj fioletową furgonetkę!'); sfx.no(); }
  else { const q = roadPt(40, 200); if (!q) return; evStars.forEach((s, n) => { const u = RW + 3 + (n >> 1)*(BL - 6)/8, o = n % 2 ? 1.75 : -1.75; s.x = q.hz ? stX(q.i) + u : stX(q.i) + o; s.z = q.hz ? stZ(q.j) + o : stZ(q.j) + u; s.on = true; s.m.visible = true; s.m.position.set(s.x, 2.2, s.z); });
    ev = { k, t:40, left:evStars.length, ico:'🌟', x:evStars[9].x, z:evStars[9].z }; bigText('DESZCZ GWIAZDEK!'); toast('🌟 Cała ulica gwiazdek! Zbierz je, zanim znikną.'); sfx.star(); }
}
function endEvent(quiet) {
  if (!ev) return; evPeng.forEach(p => { p.on = false; p.g.visible = false; }); evStars.forEach(s => { s.on = false; s.m.visible = false; }); if (!thief.caught) { thief.off = true; thief.g.visible = false; }
  if (!quiet) toast(ev.ico + ' Koniec wydarzenia.'); ev = null; evT = 50 + Math.random()*35; $('evBox').hidden = true;
}
function catchThief() { thief.caught = true; thief.spin = 1.2; addScore(6); chaosAdd(2); sfx.win(); bigText('ZŁAPANY! +6 ⭐'); toast('🍦 Lody wracają do lodziarni!'); endEvent(true); }
function eventStep(dt) {
  const c = pc; if (S.veh !== 'car') return; if (!ev) { evT -= dt; if (evT <= 0) { evT = 15; startEvent(); } return; }
  ev.t -= dt;
  if (ev.k === 'zoo') { evPeng.forEach((p, n) => { if (!p.on) return; p.h += Math.sin(time*.7 + n*2)*dt*1.5; p.x += Math.sin(p.h)*1.3*dt; p.z += Math.cos(p.h)*1.3*dt; p.g.position.set(p.x, Math.abs(Math.sin(time*6 + n))*.25, p.z); p.g.rotation.y = p.h;
      if (Math.abs(p.x - c.x) < 3.6 && Math.abs(p.z - c.z) < 3.6 && c.y < 2.5) { p.on = false; p.g.visible = false; ev.left--; addScore(2); sfx.peep(); bigText('🐧 +2 ⭐'); for (let i = 0; i < 10; i++) emit(p.x, 1, p.z, rr(-3, 3), rr(2, 6), rr(-3, 3), .8, 1, 1, 1, 8); } });
    if (ev.left <= 0) { addScore(5); bigText('WSZYSTKIE W ZOO! +5 ⭐'); sfx.win(); endEvent(true); return; } }
  else if (ev.k === 'rain') { evStars.forEach((s, n) => { if (!s.on) return; s.m.rotation.y = time*3 + n; s.m.position.y = 2.2 + Math.sin(time*4 + n)*.3;
      if (Math.abs(s.x - c.x) < 3.2 && Math.abs(s.z - c.z) < 3.2 && c.y < 3) { s.on = false; s.m.visible = false; ev.left--; addScore(1); tone(700 + (18 - ev.left)*40, .15, 'triangle', .25, 1400); } }); if (ev.left <= 0) { bigText('WSZYSTKIE! 🌟'); endEvent(true); return; } }
  if (ev.t <= 0) { endEvent(false); return; }
  evHud -= dt; if (evHud <= 0) { evHud = .25; const b = $('evBox'); b.hidden = false; b.textContent = ev.ico + ' ' + (ev.k === 'zoo' ? (ev.n - ev.left) + '/' + ev.n : ev.k === 'rain' ? 'zostało ' + ev.left : 'goń go!') + (evD < 1e8 ? ' · ' + Math.round(evD) + ' m' : '') + ' · ' + Math.ceil(ev.t) + ' s'; }
}

/* =====================================================================
   POLICJA POSZUKUJE: w radiowozie zamiast pasażerów są zgłoszenia o uciekinierach
   ===================================================================== */
const SUSC = [['czerwone', 0xd8301f], ['zielone', 0x2f9a4a], ['czarne', 0x25262b], ['pomarańczowe', 0xff8a1a], ['białe', 0xf4f4f0], ['niebieskie', 0x2f7fd8]];
const susG = SUSC.map((q, k) => { const m = vc(aiModel(q[1], k % 3)), mk = mesh(new T.ConeGeometry(.9, 1.7, 4), new T.MeshBasicMaterial({ color:0xff2a1a, fog:false }), 0, 5.4, 0, m); mk.rotation.x = Math.PI; m.visible = false; scene.add(m); return m; });
const sus = { g:susG[0], R:2, vmax:12, sus:true, flee:true, off:true }; Object.assign(sus, { v:0, x:0, z:-9999, h:0, hx:0, hz:1, lane:1.75, mode:0, a:null, b:null, fx:0, fz:1, turn:null, spin:0, honk:0 }); traffic.push(sus); thief.flee = true;
const POL = { L:1, on:false, wait:2, t:0, T:75, hp:1, col:'' };
function polReset(full) { sus.off = true; sus.caught = false; sus.spin = 0; sus.g.visible = false; POL.on = false; POL.wait = 2; if (full) POL.L = 1; }
function polCall() {
  const k = (POL.L - 1) % SUSC.length; sus.g.visible = false; sus.g = susG[k]; for (let t = 0; t < 16; t++) { trafStart(sus); const d = Math.hypot(sus.x - pc.x, sus.z - pc.z); if (d > 80 && d < 260) break; }
  sus.vmax = Math.min(25, 10.5 + POL.L*1.4); sus.v = sus.vmax; sus.smart = POL.L >= 3; sus.off = false; sus.caught = false; sus.spin = 0; sus.g.visible = true; POL.on = true; POL.t = POL.T = 80; POL.hp = POL.L >= 5 ? 2 : 1; POL.col = SUSC[k][0];
  let p = POIS[0], bd = 1e9; POIS.forEach(q => { const d = Math.hypot(q.x - sus.x, q.z - sus.z); if (d < bd) { bd = d; p = q; } });
  [0, .12, .24].forEach(d => tone(1250, .07, 'square', .08, 0, d)); burst(2400, .25, .08, .3, 2); bigText('POSZUKIWANY nr ' + POL.L + '!'); toast('📻 Ucieka ' + POL.col + ' auto, ostatnio widziane: ' + p.ico + ' ' + p.name + (sirenOn ? '' : '. Włącz syrenę 🚨') + (POL.hp > 1 ? ' · trzeba trafić 2 razy' : '')); hudT = 0;
}
function catchSus() {
  if (--POL.hp > 0) { sus.spin = .6; sus.vmax += 2; bigText('TRAFIONY! Jeszcze raz!'); sfx.crash(1); chaosAdd(1); return; }
  const n = 2 + Math.ceil(POL.L/2) + (sirenOn ? 1 : 0); sus.caught = true; sus.spin = 1.2; POL.on = false; POL.wait = 3.5; addScore(n); chaosAdd(2); sfx.win(); bigText('ZATRZYMANY! +' + n + ' ⭐'); toast('🚓 Poszukiwany nr ' + POL.L + ' złapany' + (sirenOn ? ' · na sygnale +1 ⭐' : '') + '!'); POL.L++; if (S.arcade) S.clock += 15; hudT = 0;
}
function policeStep(dt) {
  const c = pc, bar = $('jobBar'); nearStop = false; beacons.forEach(b => { b.visible = false; });
  if (!POL.on) { POL.wait -= dt; if (POL.wait <= 0) polCall(); arrow.visible = false; hudT -= dt; if (hudT <= 0) { hudT = .3; $('jobTxt').textContent = '📻 Czekam na zgłoszenie…'; bar.hidden = true; } return; }
  POL.t -= dt; if (POL.t <= 0) { toast('💨 Uciekł! Następnego złapiemy.'); sfx.no(); polReset(false); return; }
  const d = Math.hypot(sus.x - c.x, sus.z - c.z); arrow.visible = d > 12 && S.running;
  if (arrow.visible) { const pov = S.cam === 2, cy = pov ? c.h : camH, ax = c.x + Math.sin(c.h)*(pov ? 8 : 1.5), az = c.z + Math.cos(c.h)*(pov ? 8 : 1.5); arrow.position.set(ax, c.y + (pov ? c.eye.y + 1.6 : c.lookY + (S.cam ? 4.5 : 2.2)) + Math.sin(time*5)*.12, az);
    arrow.rotation.set(pov ? -1.25 : S.cam ? -.5 : -.95, cy, 0); arrow.userData.dial.rotation.y = wrap(Math.atan2(sus.x - ax, sus.z - az) - cy); arrow.userData.m.color.setHex(0xff3b2a); arrow.scale.setScalar(pov ? .5 : S.cam ? 1.2 : .58); }
  hudT -= dt; if (hudT <= 0) { hudT = .2; $('jobTxt').textContent = '🚨 Poszukiwany nr ' + POL.L + ' · ' + POL.col + ' · ' + Math.round(d) + ' m'; bar.hidden = false; const f = clamp(POL.t/POL.T, 0, 1), i = bar.firstElementChild; i.style.width = (f*100) + '%'; i.style.background = f > .45 ? '#3f9a4a' : f > .15 ? '#f2a81f' : '#d9432a'; }
}
function clearCusts() { custs.forEach(q => { q.on = false; q.g.visible = false; q.hop = 0; if (q.an) { freeAnimal(q.an); q.an = null; } }); endRides(); outFxs.forEach(o => { o.o.visible = false; if (o.an) o.an.busy = false; }); outFxs.length = 0; custT = .5; }

/* =====================================================================
   SAMOLOT: krąży nad miastem z banerem i czasem zrzuca paczkę na spadochronie
   ===================================================================== */
const plane = new T.Group(), gift = new T.Group(), GIFT = { on:false, y:0, x:0, z:0, t:25 };
{ const pb = planeBody(0xd8301f); pb.children[0].children.forEach(m => { m.castShadow = false; }); plane.add(pb); plane.userData.prop = pb.userData.prop;
  const bm = signMat('TAXI CIUCHCIOWO', '#f7c81a', '#1c1c1e'); box(.04, 1.7, 9.5, bm, 0, -.2, -12, plane); box(.03, .03, 5, M.dark, 0, -.2, -5.5, plane); plane.scale.setScalar(1.5); scene.add(plane);
  box(1.1, 1.1, 1.1, lam(0xd8301f), 0, .55, 0, gift); box(1.14, 1.14, .22, lam(0xf5c41f), 0, .55, 0, gift); box(.22, 1.14, 1.14, lam(0xf5c41f), 0, .55, 0, gift);
  const ch = mesh(new T.SphereGeometry(1.7, 12, 6, 0, 6.3, 0, 1.4), lam(0xffffff, { side:T.DoubleSide }), 0, 3.4, 0, gift); gift.userData.ch = ch; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(q => { const l = box(.03, 2.4, .03, M.dark, q[0]*.7, 2.2, q[1]*.7, gift); l.rotation.set(q[1]*.3, 0, -q[0]*.3); gift.userData['l' + q] = l; });
  gift.visible = false; scene.add(gift); }
function planeStep(dt) {
  const a = time*.15, px = Math.cos(a)*150, pz = Math.sin(a)*105 - 8, py = 58 + Math.sin(time*.3)*6, tx = -Math.sin(a)*150, tz = Math.cos(a)*105;
  plane.position.set(px, py, pz); plane.rotation.set(0, Math.atan2(tx, tz), 0); plane.rotateZ(.22); plane.userData.prop.rotation.z += dt*40;
  const c = pc; GIFT.t -= dt;
  if (!GIFT.on && GIFT.t <= 0 && S.running && S.veh === 'car' && onRoad(px, pz) && Math.abs(px) < XMAX && Math.abs(pz) < ZMAX && !solids.some(q => px > q.x0 - 2 && px < q.x1 + 2 && pz > q.z0 - 2 && pz < q.z1 + 2)) { GIFT.on = true; GIFT.x = px; GIFT.z = pz; GIFT.y = py - 3; GIFT.t = 60; gift.visible = true; gift.userData.ch.visible = true; toast('🎁 Samolot zrzucił paczkę! Szukaj jej na mapie.'); }
  if (GIFT.on) { if (GIFT.y > 0) { GIFT.y = Math.max(0, GIFT.y - 7*dt); if (GIFT.y === 0) { gift.userData.ch.visible = false; sfx.thud(); } } else if (GIFT.t <= 0) { GIFT.on = false; gift.visible = false; GIFT.t = 30; }
    gift.position.set(GIFT.x + (GIFT.y > 0 ? Math.sin(time*1.5)*1.2 : 0), GIFT.y, GIFT.z); gift.rotation.y = GIFT.y > 0 ? time : 0; Object.keys(gift.userData).forEach(k => { if (k[0] === 'l') gift.userData[k].visible = GIFT.y > 0; });
    if (S.veh === 'car' && Math.abs(c.x - GIFT.x) < 3.6 && Math.abs(c.z - GIFT.z) < 3.6 && Math.abs(c.y - GIFT.y) < 4) { GIFT.on = false; gift.visible = false; GIFT.t = 35; const air = GIFT.y > 0; addScore(air ? 6 : 3); sfx.win(); bigText(air ? 'PACZKA W LOCIE! +6 ⭐' : '🎁 +3 ⭐'); for (let i = 0; i < 18; i++) emit(GIFT.x, GIFT.y + 1, GIFT.z, rr(-5, 5), rr(3, 8), rr(-5, 5), 1, 1, rr(.3, .9), .2, 10); } }
}

/* =====================================================================
   GARAŻ: lakiery, klaksony i turbo za zebrane gwiazdki
   ===================================================================== */
const PAINTS = [['p0', 'Żółta', 0xf7c81a, 0], ['p1', 'Różowa', 0xff6fb5, 8], ['p2', 'Zielona', 0x35c26a, 8], ['p3', 'Czarna', 0x25262b, 8], ['p4', 'Tęczowa', -1, 20]];
const HORNS = [['h0', 'Zwykły', 0], ['h1', 'La Cucaracha', 10], ['h2', 'Muuu!', 10], ['h3', 'Kwa-kwa', 10], ['h4', 'Syrena', 10]], TURBOS = [['t1', 'Turbo+', 12], ['t2', 'Turbo MAX', 25]];
let taxiPaint = null; AUTOS.taxi.car.inner.traverse(m => { if (m.isMesh && m.material.isMeshStandardMaterial && m.material.color.getHex() === 0xf7c81a) taxiPaint = m.material; });
function applyPaint() { const p = PAINTS.find(q => q[0] === GAR.paint) || PAINTS[0]; if (taxiPaint && p[2] >= 0) taxiPaint.color.setHex(p[2]); }
const turboLv = () => GAR.own.includes('t2') ? 2 : GAR.own.includes('t1') ? 1 : 0;
function melody(id) {
  if (id === 'h1') [[392, 0], [392, .13], [392, .26], [523, .39], [659, .65], [392, .95], [392, 1.08], [392, 1.21], [523, 1.34], [659, 1.6]].forEach(q => { tone(q[0], .2, 'sawtooth', .11, 0, q[1]); tone(q[0]*2, .2, 'square', .03, 0, q[1]); });
  else if (id === 'h2') { sfx.moo(); tone(140, 1.1, 'sawtooth', .2, 95, .15); }
  else if (id === 'h3') [0, .22, .44].forEach(d => { tone(520, .14, 'square', .12, 300, d); burst(1200, .12, .15, d, 2); });
  else for (let k = 0; k < 2; k++) { tone(650, .35, 'sawtooth', .1, 950, k*.7); tone(950, .35, 'sawtooth', .1, 650, k*.7 + .35); }
}
function drawGarage() {
  const el = $('gList'); el.innerHTML = ''; $('gBank').textContent = GAR.bank; $('gJump').textContent = GAR.jump ? 'Rekord skoku: ' + GAR.jump + ' m' : '';
  const sec = (title, items, kind) => { const h = document.createElement('div'); h.className = 'gh'; h.textContent = title; el.appendChild(h); const row = document.createElement('div'); row.className = 'gr'; el.appendChild(row);
    items.forEach((it, n) => { const price = it[it.length - 1], own = GAR.own.includes(it[0]), sel = kind === 'p' ? GAR.paint === it[0] : kind === 'h' ? GAR.horn === it[0] : false, lock = kind === 't' && n === 1 && !GAR.own.includes('t1');
      const b = document.createElement('button'); b.className = 'btn'; b.setAttribute('aria-pressed', String(sel || (kind === 't' && own))); b.innerHTML = it[1] + '<small>' + (sel ? 'wybrane ✓' : own ? (kind === 't' ? 'masz ✓' : 'wybierz') : lock ? 'najpierw Turbo+' : price + ' ⭐') + '</small>';
      b.addEventListener('click', () => { initAudio(); if (!own) { if (lock || GAR.bank < price) { sfx.no(); return; } GAR.bank -= price; GAR.own.push(it[0]); sfx.cash(); }
        if (kind === 'p') { GAR.paint = it[0]; applyPaint(); } else if (kind === 'h') { GAR.horn = it[0]; if (it[0] !== 'h0') melody(it[0]); } save(); drawGarage(); }); row.appendChild(b); }); };
  sec('Lakier taksówki', PAINTS, 'p'); sec('Klakson', HORNS, 'h'); sec('Turbo', TURBOS, 't');
}
tap('bGar', () => { $('garage').hidden = false; drawGarage(); }); tap('gBack', () => { $('garage').hidden = true; $('bGarN').textContent = GAR.bank; });
applyPaint();

function nextCam() { S.cam = (S.cam + 1) % 3; camSnap = S.cam === 2; toast(['Kamera: za autem', 'Kamera: z góry', 'Kamera: zza kierownicy'][S.cam]); }
const PICKS = [['taxi', AUTOS.taxi], ['plane', AUTOS.plane], ['police', AUTOS.police], ['race', AUTOS.race], ['bus', AUTOS.bus], ['ursus', AUTOS.ursus]];
function togglePick() { const p = $('pick'); if (!p.hidden) { p.hidden = true; return; } p.innerHTML = '';
  PICKS.forEach(q => { const b = document.createElement('button'); b.className = 'btn'; b.setAttribute('aria-pressed', String(S.veh === 'car' ? q[0] === AK : q[0] === TRkey)); b.innerHTML = '<span class="em">' + q[1].ico + '</span>' + q[1].name + '<small>' + q[1].sub + '</small>';
    b.addEventListener('click', () => selectVeh(q[0])); p.appendChild(b); }); p.hidden = false; }
function selectVeh(key) {
  $('pick').hidden = true; camSnap = true;
  if (AUTOS[key]) { const o = pc, was = S.veh === 'car'; if (was && key === AK) return; sirenOn = false; if (key === 'police' || AK === 'police') { clearCusts(); polReset(false); } o.g.visible = false; AK = key; AV = AUTOS[key]; pc = AV.car;
    if (was) Object.assign(pc, { x:o.x, z:o.z, h:o.h, y:o.y, vx:0, vz:0, vy:0, air:false, v:0 });
    else { let b = POIS[0], bd = 1e9; POIS.forEach(p => { const d = Math.hypot(p.x - lead.x, p.z - lead.z); if (d < bd) { bd = d; b = p; } }); Object.assign(pc, { x:b.x, z:b.z, h:b.h, y:0, vx:0, vz:0, vy:0, air:false }); S.veh = 'car'; document.body.classList.remove('train'); tV = 0; }
    pc.g.visible = true; pc.steer = 0; offK = 0; syncAuto(); if (AU.ctx) AU.mot.gain.setTargetAtTime(0, AU.ctx.currentTime, .1); if (rides.length > CAP()) { rides.splice(CAP()).forEach(r => freeAnimal(r.an)); toast('Do tego auta mieści się tylko jeden pasażer 🙂'); } remount(); if (key === 'police') { sirenOn = true; toast('🚓 Zamiast pasażerów dostaniesz zgłoszenia. Czerwona strzałka prowadzi do uciekiniera. Trąbka wyłącza syrenę.'); } else horn(); if (key === 'plane') toast('🛩️ Trzymaj gaz, żeby lecieć. Puść, a samolot sam opadnie i wyląduje.'); }
  else { if (rides.length) { endRides(); toast('Pasażerowie poczekają na następną taksówkę 🙂'); } S.veh = 'train'; setConsist(key); document.body.classList.add('train'); pc.vx = pc.vz = 0; tHold = 0; arrow.visible = false; horn(); toast('Puść gaz przed stacją, a pociąg sam stanie przy peronie 🚉');
    engineOff(); if (AU.ctx) { const t = AU.ctx.currentTime; AU.mot.gain.setTargetAtTime(0, t, .1); AU.roll.gain.setTargetAtTime(0, t, .1); } }
  const ico = (PICKS.find(q => q[0] === key) || PICKS[0])[1].ico; $('spdIco').textContent = ico; $('swapIco').textContent = ico; hudT = 0;
}
{ const b = $('bHorn'); b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) {} hornOn(); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => b.addEventListener(ev, hornOff)); } press($('cTurbo'), turbo); tap('bCam', nextCam); tap('bSwap', togglePick);
$('c').addEventListener('pointerdown', () => { $('pick').hidden = true; if (bigMap) toggleMap(); });

tap('bSnd', () => { S.muted = !S.muted; initAudio(); if (AU.master) AU.master.gain.value = S.muted ? 0 : .7; syncSnd(S.muted); save(); });
function showMenu(kind) {
  S.running = false; arrow2.visible = false; $('menu').hidden = false; $('hud').hidden = !S.started; keys.fwd = keys.back = keys.left = keys.right = 0;
  $('bBack').hidden = !(S.started && !S.over); $('bGarN').textContent = GAR.bank; $('bestTxt').textContent = best ? 'rekord: ' + best + ' ⭐' : 'zdąż przed zegarem';
  if (kind === 'over') { $('mTitle').textContent = 'Koniec czasu!'; $('mSub').textContent = 'Wynik: ' + score + ' ⭐' + (score >= best && score > 0 ? ' · nowy rekord! 🏆' : best ? ' · rekord: ' + best : ''); }
  else { $('mTitle').textContent = 'Taxi Ciuchciowo!'; $('mSub').textContent = S.started ? 'Przerwa na lody 🍦' : 'Miasto, wieś, kury i pociągi'; }
  if (AU.ctx) { const t = AU.ctx.currentTime; [AU.mot, AU.hiss, AU.roll].forEach(n => n.gain.setTargetAtTime(0, t, .1)); } engineOff();
}
function syncTilt() { document.querySelectorAll('[data-ctrl]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ctrl === S.ctrl)); ['arrows', 'joy', 'tilt'].forEach(c => document.body.classList.toggle('c-' + c, S.ctrl === c)); }
document.querySelectorAll('[data-ctrl]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); S.ctrl = b.dataset.ctrl; syncTilt(); save(); }));      // przechylanie tylko z menu: w grze nie da się go włączyć przypadkiem
tap('bCal', () => { tilt.cal = true; toast('🎯 Środek ustawiony'); });
syncTilt();
async function useTilt() {                        // przed jazdą: włącz albo wyłącz żyroskop (iPhone pyta o zgodę przy dotknięciu)
  if (S.ctrl === 'tilt') { const ok = await enableTilt(17); tilt.on = ok; if (!ok) { S.ctrl = 'arrows'; syncTilt(); save(); setTimeout(() => toast('Przechylanie tu nie działa. Włączam strzałki.'), 300); } else setTimeout(() => toast('📱 Przechylaj telefon: w bok skręca, od siebie gaz. 🎯 ustawia środek.'), 2800); }
  else tilt.on = false;
}
function startGame(arcade) {
  initAudio(); initEngine(); useTilt(); const fresh = !S.started || S.over || arcade !== S.arcade; S.arcade = arcade; S.over = false; S.started = true; S.running = true; $('menu').hidden = true; $('hud').hidden = false; $('clockBox').hidden = !arcade; camSnap = true;
  if (fresh) { score = 0; chaos = 0; chaosStar = 0; addScore(0); chaosAdd(0); S.clock = 75; endRides(); outFxs.forEach(o => { o.o.visible = false; }); outFxs.length = 0; custs.forEach(q => { q.on = false; q.g.visible = false; q.hop = 0; q.an = null; }); ZOOA.forEach(freeAnimal); endEvent(true); evT = 40; polReset(true); custT = .3; hudT = 0;
    toast(arcade ? 'Zdąż z pasażerami, zanim skończy się czas!' : (S.ctrl === 'joy' ? 'Przesuń żółte kółko ◀ ▶, żeby skręcić.' : S.ctrl === 'arrows' ? 'Wciśnij ◀ albo ▶, żeby jechać.' : '') + ' Zielona strzałka: pasażer.'); }
}
tap('bGo', () => startGame(false)); tap('bArc', () => startGame(true)); tap('bBack', () => { initAudio(); initEngine(); useTilt(); S.running = true; $('menu').hidden = true; }); tap('bMenu', () => showMenu('pause'));
tap('bNew', () => { try { location.reload(); } catch (e) { toast('Odśwież stronę, żeby wylosować nowe miasto'); } });
syncSnd(S.muted);

/* =====================================================================
   START I PĘTLA
   ===================================================================== */
{ const pool = TOWN_WEATHERS.filter(w => w.id !== 'fog'), tot = pool.reduce((a, w) => a + w.p, 0); let r = Math.random()*tot, w = pool[0]; for (const q of pool) { r -= q.p; if (r <= 0) { w = q; break; } }
  applyWeather(w, WEATHER_WORLD); FAC.forEach(m => { m.emissive.setHex(w.lamp >= .5 ? 0xffffff : 0); m.emissiveIntensity = Math.min(1, w.lamp)*.85; }); }
placePlayer(); pc.g.visible = true; syncAuto(); placeTrain();
let plantT = 0;
function update(dt) {
  time += dt;
  readInput(dt); if (S.veh === 'car') { if (AK === 'plane') flyPlane(dt); else driveCar(dt); }
  trainStep(dt); crossingsStep(dt); trafStep(dt); actorsStep(dt); propsStep(dt); jobsStep(dt); starsStep(dt); hoopsStep(dt); eventStep(dt); evArrow();
  if (GAR.paint === 'p4' && taxiPaint) taxiPaint.color.setHSL(time*.3 % 1, .85, .55);
  plantT += dt; if (plantT > 1.2 && PLOTS.power) { plantT = 0; const a = lotW('power', 3.3, 1.2), b = lotW('power', 4.2, -4.4); puff(a.x, 8, a.z, rr(-.2, .2), 2.6, rr(-.2, .2), 3.6, 2.4, 1); puff(b.x, 14.4, b.z, rr(-.1, .1), 3, rr(-.1, .1), 3, 1.1, .6); }
  if (S.veh === 'train' && AU.ctx) { const t = AU.ctx.currentTime, sp = Math.abs(tV), st = TR.kind === 'steam', pd = TR.kind === 'pend'; AU.roll.gain.setTargetAtTime(sp/VMAX*.5, t, .15);
    AU.mot.gain.setTargetAtTime(!st ? .035 + sp/VMAX*.08 : 0, t, .12); const f = (pd ? 120 : 70) + sp*(pd ? 17 : 13); AU.motO[0].frequency.setTargetAtTime(f, t, .1); AU.motO[1].frequency.setTargetAtTime(f*2.01, t, .1); }
  if (AU.ctx) AU.rainG.gain.setTargetAtTime(WX.rain ? .11 : 0, AU.ctx.currentTime, .3);
  $('spd').textContent = Math.round(Math.abs(S.veh === 'car' ? pc.v || 0 : tV)*3.6);
  if (S.arcade) { S.clock -= dt; const s = Math.max(0, Math.ceil(S.clock)); $('clock').textContent = s; $('clockBox').classList.toggle('low', s <= 10);
    if (S.clock <= 0) { S.over = true; if (score > best) { best = score; save(); } sfx.no(); showMenu('over'); } }
  if (++mapN % 2 === 0) drawMini();
}
let last = performance.now(), lastRaw = last, qAcc = 0, qN = 0, qLevel = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last)/1000); last = now;
  updateBirds(now/1000, birds);
  if (S.running && now - lastRaw < 400) { qAcc += now - lastRaw; if (++qN >= 90) { const avg = qAcc/qN; qAcc = 0; qN = 0;
    if (avg > 38 && qLevel < 2) { qLevel++; if (qLevel === 1) { renderer.setPixelRatio(1); resize(); } else sun.castShadow = false; } } }
  lastRaw = now;
  updateRain(dt, camera); turbines.forEach(t => { t.rotation.z += dt*.9; });
  spinners.forEach(s => { s.m.rotation[s.ax] += dt*s.sp; }); for (let k = 0; k < anims.length; k++) anims[k](now/1000);
  clouds.forEach(c => { c.position.x += dt*1.6; if (c.position.x > 400) c.position.x = -400; });
  planeStep(dt);
  if (S.running) update(dt); else if (!S.started) { time += dt; trainStep(dt); crossingsStep(dt); trafStep(dt); actorsStep(dt); }
  updateParticles(dt); updatePuffs(dt); updateCamera(dt);
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
