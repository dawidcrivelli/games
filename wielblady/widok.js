// Obraz wyścigu: wielbłądy ze stanu gry (płynnie między taktami), kurz i efekty zdarzeń, podpisy nad głowami, reżyser kamery.
// VIEW.init(scene, kamera) · VIEW.push(S) — nowy stan (takt gospodarza albo migawka z sieci) · VIEW.frame(dt, S) co klatkę
// VIEW.follow(i | -1) — kogo śledzić (−1: reżyser) · VIEW.event(e) — efekt zdarzenia · VIEW.faces() → obrazki głów (data URL)
// wymaga: core.js (WC), camel.js (CAMEL), swiat.js (WORLD, trackAt), lib/common (math, angle, dom)
'use strict';
const VIEW = (() => {
  const LOOK = [['#c99258', 'fez', '#3a0d14'], ['#dcb888', 'bow', '#5a1238'], ['#ad7440', 'shades', '#0c1f4a'], ['#e9d6b0', 'crown', '#2c0f52'], ['#bd854a', 'straw', '#4a2c08'], ['#85552f', 'prop', '#0a3a22'], ['#f0e8da', 'goggles', '#2a1a10']];
  const V = { K: [], follow: -1, shot: null, cam: null, delay: .07, focus: new T.Vector3(), slow: 1 }; let scene, cam, buf = [], clk = 0, lab = [], el, drag = null, orb = null;
  const A = {}, v3 = new T.Vector3(), TMP = {};
  V.init = (s, c) => { scene = s; cam = V.cam = c; el = $('labels'); WC.CAMELS.forEach((q, i) => { const K = CAMEL.make({ col: q.col, fur: LOOK[i][0], hat: LOOK[i][1], dark: LOOK[i][2], num: i === WC.CRAZY ? '?' : i + 1 }); scene.add(K.g); Object.assign(K, { p: 0, lat: 0, y: 0, off: new T.Vector3(), ot: 9, oy: 0, on: -1, yaw: 0, turn: 0, foot: 0, hid: false }); V.K.push(K); const d = document.createElement('div'); d.className = 'lab'; d.style.setProperty('--c', q.col); d.innerHTML = `<b>${i === WC.CRAZY ? '↩' : i + 1}</b><i></i>`; d.onclick = () => UI.pickCamel(i); el.append(d); lab.push({ d, e: d.lastChild, t: 0, x: '' }); }); };
  // głowy do przycisków: mały osobny rysunek każdego wielbłąda
  V.faces = r => { const N = 144, rt = new T.WebGLRenderTarget(N, N), s = new T.Scene(), c = new T.PerspectiveCamera(24, 1, .1, 20), out = []; rt.texture.encoding = T.sRGBEncoding; const l = new T.DirectionalLight(0xfff0d8, 2.6); l.position.set(3, 4, 5); s.add(l, new T.HemisphereLight(0xdfeaff, 0xc79a62, .9)); const px = new Uint8Array(N*N*4), cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d');
    V.K.forEach((K, i) => { const par = K.g.parent; s.add(K.g); K.g.position.set(0, 0, 0); K.g.rotation.set(0, 0, 0); K.set({ s: i === 2 || i === 4 ? 'sprint' : 'rest', v: 0 }); for (let n = 0; n < 40; n++) K.update(.03); if (i === 2 || i === 4) { K.set({ s: 'rest' }); K.update(.05); } K.g.updateMatrixWorld(true); const h = K.head.getWorldPosition(new T.Vector3()); c.position.set(h.x + 1.25, h.y + .25, h.z + 1.75); c.lookAt(h.x + .17, h.y + .015, h.z); s.background = lin(WC.CAMELS[i].col).multiplyScalar(.55); r.setRenderTarget(rt); r.render(s, c); r.readRenderTargetPixels(rt, 0, 0, N, N, px); const im = g.createImageData(N, N); for (let y = 0; y < N; y++) im.data.set(px.subarray((N - 1 - y)*N*4, (N - y)*N*4), y*N*4); g.putImageData(im, 0, 0); out.push(cv.toDataURL('image/jpeg', .85)); par.add(K.g); }); r.setRenderTarget(null); rt.dispose(); return out; };

  V.reset = () => { buf = []; clk = 0; V.K.forEach(K => { K.fresh = 1; }); V.shot = null; };
  V.push = S => { const f = { c: S.clk, q: S.W.cam.map(c => [c.p, c.lat, c.v, c.s, c.on, c.d, c.gold > 0 ? 1 : 0, c.curse > 0 ? 1 : 0, c.t]), ph: S.ph, stage: S.W.stage }; const l = buf[buf.length - 1]; if (l && f.c <= l.c) { if (f.c < l.c - 1) V.reset(); else return; } buf.push(f); if (buf.length > 24) buf.shift(); };
  function state(dt) { if (!buf.length) return null; const last = buf[buf.length - 1].c, want = last - V.delay; if (Math.abs(clk - want) > 1.2) clk = want; else clk += dt + (want - clk)*Math.min(1, dt*2.5)*.6; let i = buf.length - 1; while (i > 0 && buf[i - 1].c > clk) i--; const b = buf[i], a = buf[Math.max(0, i - 1)], k = b.c > a.c ? clamp((clk - a.c)/(b.c - a.c), 0, 1.15) : 1; return [a, b, k]; }

  const puffAt = (K, dx, y, dz, vx, vy, vz, l, s, g, al, c, gr) => { v3.set(dx, y, dz).applyEuler(K.g.rotation).add(K.g.position); const u = new T.Vector3(vx, vy, vz).applyEuler(K.g.rotation); WORLD.puff(v3.x, v3.y, v3.z, u.x, u.y, u.z, l, s, g, al, c, gr); };
  const GREEN = lin('#8fbf3a'), WET = lin('#bfe6e6'), GOLD = new T.Color(2.4, 1.6, .5), PURP = lin('#a45cff'); const R = (a, b) => a + Math.random()*(b - a);
  V.frame = (dt, S) => {
    const q = state(dt*V.slow); if (!q) return; const [a, b, k] = q;
    V.K.forEach((K, i) => { const A0 = a.q[i], B0 = b.q[i], jump = Math.abs(B0[0] - A0[0]) > 5; K.p = jump ? B0[0] : lerp(A0[0], B0[0], k); K.lat = jump ? B0[1] : lerp(A0[1], B0[1], k); const v = lerp(A0[2], B0[2], k), s = B0[3], on = B0[4]; K.sv = v;
      const hid = WC.hidden(K.p) && S.ph !== 'pay' && S.ph !== 'intro'; let lv = 0, o = on; while (o >= 0 && lv < 5) { lv++; o = b.q[o][4]; } const t = trackAt(K.p, K.lat, TMP), ty = lv*1.05;
      if (K.fresh || K.stg !== b.stage) { K.fresh = 0; K.stg = b.stage; K.ot = 9; K.on = on; K.y = ty; K.turn = 0; }
      if (on !== K.on) { const pr = K.g.position; K.off.set(pr.x - t.x, pr.y - ty, pr.z - t.z); if (K.off.length() > 9) K.off.set(0, 0, 0); K.ot = 0; K.on = on; }
      K.ot += dt*V.slow; const u = clamp(K.ot/.62, 0, 1), e = u*u*(3 - 2*u), arc = Math.sin(u*PI)*(K.off.lengthSq() > .1 ? 1.25 : 0), cr = i === WC.CRAZY;
      if (K.ot < .9 && u >= 1 && !K.land) { K.land = 1; if (lv === 0) for (let n = 0; n < 12; n++) puffAt(K, R(-1, 1), .1, R(-.5, .5), R(-2, 2), R(.5, 1.6), R(-2, 2), 1.3, .8, 1.6, .45); } if (u < 1) K.land = 0;
      K.g.position.set(t.x + K.off.x*(1 - e), ty + K.off.y*(1 - e) + arc, t.z + K.off.z*(1 - e));
      const eat = (s === 'eat' || s === 'drink') && v < 1 && K.lat < -WC.HALF_W + 1.2 ? .95 : s === 'look' && K.d === 'selfie' ? -.5 : 0; K.turn += (eat - K.turn)*(1 - Math.exp(-dt*4)); const dl = clamp((B0[1] - A0[1])/Math.max(.02, b.c - a.c)/Math.max(3, Math.abs(v)), -.5, .5); K.yaw += (-dl - K.yaw)*(1 - Math.exp(-dt*6)); K.g.rotation.y = t.h + (cr ? PI : 0) + K.turn + K.yaw;
      if (lv) { K.g.rotation.z = Math.sin(clk*3.3 + lv)*.05*lv; K.g.rotation.x = Math.sin(clk*2.6 + lv*.8)*.045*lv; } else K.g.rotation.z = K.g.rotation.x = 0;
      K.g.visible = !hid; K.hid = hid; K.d = B0[5]; K.set({ s: cr ? 'run' : s, v: cr ? -v : on >= 0 ? 0 : v, d: B0[5], side: s === 'look' ? (B0[5] === 'selfie' ? -1 : 1) : 0 }); if (!hid) K.update(dt*V.slow);
      if (B0[6] !== K.au || B0[7] !== K.cu) { K.au = B0[6]; K.cu = B0[7]; if (K.au) K.tint(.55, .34, .04); else if (K.cu) K.tint(.16, .02, .3); else K.tint(0, 0, 0); }
      // kurz spod nóg
      if (!hid && !lv && Math.abs(v) > 1.5) { K.foot += dt*Math.abs(v)*(s === 'sprint' || s === 'fart' ? 3.2 : 1.35); while (K.foot > 1) { K.foot -= 1; const q2 = Math.abs(v)/9; puffAt(K, R(-.8, .5), .1, R(-.3, .3), -R(.3, 1.4)*q2*2, R(.3, 1.1)*q2*1.4, R(-.6, .6), R(.9, 1.9), R(.35, .7), R(.8, 1.7), .17 + .2*q2); } if (Math.random() < dt*Math.abs(v)*1.6) puffAt(K, -.6, .15, R(-.3, .3), -R(1, 3), R(1.5, 3.2), R(-.8, .8), .7, .09, 0, .9, null, 9); }
      if (!hid && s === 'fart' && Math.random() < dt*45) puffAt(K, -1.05, 1.55, R(-.1, .1), -R(2, 5), R(-.3, .9), R(-.6, .6), R(.9, 1.7), .28, 1.5, .5, GREEN); if (K.au && !hid && Math.random() < dt*14) puffAt(K, R(-1, 1.4), R(.6, 2.2), R(-.5, .5), 0, .5, 0, .8, .1, 0, 1, GOLD); if (K.cu && !hid && Math.random() < dt*8) puffAt(K, R(-1, 1), R(.5, 2), R(-.5, .5), 0, .7, 0, 1.2, .35, .5, .4, PURP);
      if (s === 'drink' && v < .5 && Math.random() < dt*12) { const m = K.mouth.getWorldPosition(v3); WORLD.puff(m.x, m.y, m.z, R(-1, 1), R(1, 2), R(-1, 1), .5, .07, 0, .8, WET, 9); }
    });
    for (let i = Q.length; i--;) if ((Q[i][0] -= dt) < 0) Q.splice(i, 1)[0][1]();
    V.ph = b.ph; camera(dt, S); labels(dt, S);
  };
  // ---------- zdarzenia
  const EMO = { sprint: '💨', eat: '🌿', drink: '💧', look: '', sit: '🪧', nap: '💤', love: '💕', dance: '🎵', spit: '💦', hit: '😵', trip: '💫', conf: '🌀', sneeze: '🤧', fart: '💨', ride: '🎫', hop: '🎫', worm: '😱' }, LK = { butterfly: '🦋', selfie: '🤳', pyramid: '😍', audience: '👋', bird: '🐦' };
  const Q = [], later = (t, f) => Q.push([t, f]);
  V.event = e => { const K = V.K[e.c]; if (e.k === 'spit' && K) later(.38, () => { K.head.updateMatrixWorld(); for (let n = 0; n < 16; n++) { const m = K.mouth.getWorldPosition(new T.Vector3()), d = new T.Vector3(1, 0, -.35).applyQuaternion(K.head.getWorldQuaternion(new T.Quaternion())); WORLD.puff(m.x, m.y, m.z, d.x*R(4, 7) + R(-.5, .5), R(.6, 1.8), d.z*R(4, 7) + R(-.5, .5), .8, R(.06, .14), 0, .95, WET, 9); } });
    if (e.k === 'trip' && K) for (let n = 0; n < 22; n++) puffAt(K, R(-1.2, 1.4), .15, R(-.7, .7), R(-1, 3), R(.6, 2), R(-2, 2), R(1.2, 2.2), 1, 1.8, .5);
    if (e.k === 'sneeze' && K) later(.5, () => { const m = K.mouth.getWorldPosition(new T.Vector3()); for (let n = 0; n < 14; n++) WORLD.puff(m.x, m.y, m.z, R(-3, 3), R(0, 2), R(-3, 3), .7, .1, .3, .7, WET, 4); });
    if (e.k === 'finish') for (let n = 0; n < 130; n++) { const p = trackAt(0, R(-9, 9), TMP); WORLD.puff(p.x + R(-3, 3), 9.5, p.z, R(-4, 4), R(0, 4), R(-3, 3), R(2, 3.6), R(.12, .24), 0, 1, CONF[n % 6], 2.2); }
    if (e.c >= 0 && ['sit', 'trip', 'hop', 'love', 'fart', 'dance', 'spit', 'look', 'reveal'].includes(e.k)) V.hot = { c: e.c, t: 2.6, k: e.k }; if (e.k === 'worm') V.hot = { worm: 1, t: 4 }; if (e.k === 'go') V.shot = null; };
  const CONF = ['#ff4f4f', '#ffc93c', '#35d6c5', '#ff7ac2', '#5aa2ff', '#fff3d9'].map(lin);
  function labels(dt, S) { const w = innerWidth, h = innerHeight, show = V.ph === 'race' || V.ph === 'finish' || V.ph === 'intro' || V.ph === 'pay'; V.K.forEach((K, i) => { const L = lab[i]; if (!show || K.hid || V.noLabels) { L.d.style.display = 'none'; return; } v3.set(.95, 2.75, 0).applyEuler(K.g.rotation).add(K.g.position); v3.project(cam); if (v3.z > 1 || Math.abs(v3.x) > 1.05 || Math.abs(v3.y) > 1.1) { L.d.style.display = 'none'; return; }
      const d = K.g.position.distanceTo(cam.position), s = clamp(15/d, .5, 1.05); L.d.style.display = ''; L.d.style.transform = `translate(${((v3.x + 1)*w/2).toFixed(1)}px,${((1 - v3.y)*h/2).toFixed(1)}px) translate(-50%,-100%) scale(${s.toFixed(2)})`; const x = V.ph === 'race' ? K.s === 'look' ? LK[K.d] || '👀' : EMO[K.s] || (K.au ? '✨' : K.cu ? '🧿' : '') : ''; if (x !== L.x) { L.x = x; L.e.textContent = x; } }); }

  // ---------- reżyser kamery
  const lim = p => { const L = WC.LAP, f = WC.mod(p, L), a = WC.HID[0]*L - 15, b = WC.HID[1]*L + 15; return f > a && f < b ? p - f + (f < (a + b)/2 ? a : b) : p; };
  const SH = {   // p, lat, wysokość kamery względem celu; cel: p, lat, wysokość; kąt
    side: [.5, 15.5, 2.7, -1.8, 0, 1.75, 38], low: [7.5, 8.3, 1.3, -.8, 0, 1.75, 42], high: [-4, 30, 13, 4, -8, 2, 42], front: [12.5, 7.7, 2.3, 0, -.5, 1.55, 30], back: [-9, 8.2, 3.1, 5, 0, 1.5, 44], wide: [5, 23, 4.2, 2, -12, 7.5, 50] };
  V.setFollow = i => { V.follow = i; V.shot = null; };
  function put(px, pl, ph, tx, tl, th, fov) { const q = trackAt(px, pl, TMP); A.x = q.x; A.y = Math.max(ph, groundY(q.x, q.z) + .9); A.z = q.z; const r = trackAt(tx, tl, TMP); A.tx = r.x; A.ty = th; A.tz = r.z; A.f = fov; }
  let sp = 0, sl = 0, ct = 0, look = new T.Vector3(), pos = new T.Vector3(), fv = 40;
  function camera(dt, S) {
    ct += dt; if (V.hot) { V.hot.t -= dt; if (V.hot.t < 0) V.hot = null; } const C = V.K.slice(0, WC.N), ph = V.ph, L = WC.LAP; let cut = false, lead = C.reduce((a, b) => b.p > a.p ? b : a);
    const vis = C.filter(k => !k.hid); let tg = V.follow >= 0 ? V.K[V.follow] : null, sh = V.shot;
    if (ph === 'race') {
      const end = S.W.end; if (!tg) { if (V.hot && V.hot.c >= 0 && !V.K[V.hot.c].hid && end - lead.p > 30) tg = V.K[V.hot.c]; else tg = lead.hid ? (vis.length ? vis.reduce((a, b) => b.p > a.p ? b : a) : null) : lead; }
      if (tg && tg.hid) tg = null; const exitNear = !tg || (lead.hid && WC.frac(lead.p) > WC.HID[1] - .075);
      let want = end - lead.p < 26 && !lead.hid ? 'finish' : V.follow < 0 && V.hot && V.hot.worm ? 'worm' : exitNear ? 'exit' : null;
      if (!sh || sh.ph !== ph || (want && sh.k !== want) || (!want && ['finish', 'exit', 'worm'].includes(sh.k)) || ct > sh.until || (!want && V.follow < 0 && V.hot && V.hot.c !== undefined && sh.c !== V.hot.c && ct > sh.t0 + 2.5)) { const o = V.follow >= 0 ? ['side', 'low', 'front', 'back'] : V.hot && V.hot.c >= 0 ? ['low', 'side', 'front'] : ['side', 'wide', 'front', 'high', 'low', 'side', 'back']; let k = want; if (!k) do k = o[Math.random()*o.length | 0]; while (sh && sh.k === k); V.shot = sh = { k, ph, t0: ct, until: ct + R(6, 9.5), c: tg ? tg.o.num - 1 : -1 }; cut = true; }
      if (sh.k === 'finish') put(end + 6.5, 11.5, 2.1, Math.max(lead.p, end - 8), 0, 1.9, 42); else if (sh.k === 'exit') put(WC.HID[1]*L + 25, 11, 3.2, WC.HID[1]*L + 2, -1.5, 4.2, 42); else if (sh.k === 'worm') { const w = S.W.wormP; put(lim(w + 2), 15, 3.5, w, -7, 4, 48); }
      else { if (sh.tg !== tg || cut) { if (!cut && sh.tg && Math.abs(sh.tg.p - tg.p) > 14) cut = true; sh.tg = tg; } const d = SH[sh.k]; if (cut) { sp = tg.p; sl = tg.lat; } sp += (tg.p - sp)*(1 - Math.exp(-dt*5)) ; sp += clamp(tg.sv || 0, -4, 14)*dt*.0; sl += (tg.lat - sl)*(1 - Math.exp(-dt*2)); const near = sh.k === 'low' || sh.k === 'front' || sh.k === 'back'; put(lim(sp + d[0] + Math.sin(ct*.3)*.8), d[1], d[2], sp + d[3], (near ? sl*.7 : sl*.25) + d[4], d[5], d[6]); }
    } else {
      if (!sh || sh.ph !== ph || sh.stg !== S.W.stage) { V.shot = sh = { k: ph, ph, t0: ct, stg: S.W.stage }; cut = true; } const u = ct - sh.t0, s0 = S.W.end - L, avg = C.reduce((a, b) => a + b.p, 0)/6;
      if (V.follow >= 0 && ph !== 'end') { const k = V.K[V.follow]; put(k.p + 4.5 + Math.sin(u*.3), clamp(k.lat + 4.5, 2, 11), 2.2, k.p + .9, k.lat, 1.85, 32); }
      else if (V.demo) { const a = u*.06; put(avg + 8.5 + Math.sin(a)*2, 7.5 + Math.cos(a), 2.1, avg + .5, -1.5, 2.7, 46); }
      else if (ph === 'intro') { if (u < 7.5) { const k = clamp(u/7.5, 0, 1), e = k*k*(3 - 2*k); put(s0 + lerp(-64, 10, e), lerp(66, 6, e), lerp(30, 2.3, e), s0 + lerp(0, -1, e), lerp(-50, 0, e), lerp(16, 1.9, e), lerp(54, 38, e)); } else { const i = Math.floor((u - 7.5)/2) % 6, k = C[i]; if (i !== sh.i) { sh.i = i; cut = true; } put(k.p + 5.2, k.lat + 2.7 + Math.sin(u)*.1, 1.9, k.p + .7, k.lat, 1.8, 26); } }
      else if (ph === 'finish') { const w = V.K[S.res ? S.res.order[0] : 0]; if (u > 1.1) { if (!sh.b) { sh.b = 1; cut = true; } put(w.p + 7 - u*.4, clamp(w.lat + 5, -2, 8.3), 1.7, w.p + .7, w.lat, 1.95, 30); } else put(S.W.end + 6.5, 11.5, 2.1, w.p, 0, 1.9, 42); }
      else if (ph === 'end') { const w = V.K[S.res.order[0]], a = u*.22; put(w.p + 2 + Math.cos(a)*5.5, clamp(w.lat + 4 + Math.sin(a)*3, -8, 9), 2 + Math.sin(a*.7)*.5, w.p + .6, w.lat, 1.9, 36); }
      else { const a = u*.1; put(avg + 8 + Math.sin(a)*4, 12, 2.6, avg, -1, 2, 42); } }
    // palec: obrót wokół celu
    if (orb) { if (!drag) orb.t -= dt; const dx = A.x - A.tx, dy = A.y - A.ty, dz = A.z - A.tz, l = Math.hypot(dx, dz); let r = Math.hypot(l, dy)*orb.z, yw = Math.atan2(dx, dz) + orb.a, pt = clamp(Math.atan2(dy, l) + orb.b, -.02, 1.3); A.x = A.tx + Math.sin(yw)*Math.cos(pt)*r; A.z = A.tz + Math.cos(yw)*Math.cos(pt)*r; A.y = Math.max(A.ty + Math.sin(pt)*r, groundY(A.x, A.z) + .6); if (orb.t <= 0) { const e = Math.exp(-dt*2.5); orb.a *= e; orb.b *= e; orb.z += (1 - orb.z)*(1 - e); if (Math.abs(orb.a) + Math.abs(orb.b) < .01) orb = null; } }
    const soft = cut ? 1 : 1 - Math.exp(-dt*(sh && SH[sh.k] && ph === 'race' ? 14 : 5)); pos.lerp(v3.set(A.x, A.y, A.z), soft); look.lerp(v3.set(A.tx, A.ty, A.tz), soft); fv += (A.f - fv)*soft;
    const sk = V.shake = Math.max(0, (V.shake || 0) - dt*1.4); cam.position.copy(pos); if (sk > 0) cam.position.add(v3.set(R(-1, 1), R(-1, 1), R(-1, 1)).multiplyScalar(sk*.16)); const as = innerWidth/innerHeight; cam.fov = as < 1 ? Math.min(74, fv*1.5) : fv; cam.aspect = as; cam.updateProjectionMatrix(); cam.lookAt(look);
    if (V.shift) { cam.setViewOffset(innerWidth, innerHeight, V.shift*innerWidth, 0, innerWidth, innerHeight); } else if (cam.view && cam.view.enabled) cam.clearViewOffset(); cam.updateMatrixWorld(); V.focus.set(look.x, 0, look.z);
  }
  V.input = c => { const P = new Map(); let pd = 0; c.addEventListener('pointerdown', e => { P.set(e.pointerId, [e.clientX, e.clientY, 0]); drag = 1; }); addEventListener('pointermove', e => { const q = P.get(e.pointerId); if (!q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; q[2] += Math.abs(dx) + Math.abs(dy); q[0] = e.clientX; q[1] = e.clientY; if (q[2] < 8) return; orb = orb || { a: 0, b: 0, z: 1, t: 4 }; orb.t = 4; if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd) orb.z = clamp(orb.z*pd/d, .4, 2.5); pd = d; } else { orb.a -= dx*.006; orb.b = clamp(orb.b + dy*.004, -1, 1.2); } }); const up = e => { const q = P.get(e.pointerId); if (!q) return; P.delete(e.pointerId); pd = 0; drag = P.size ? 1 : null; if (e.type === 'pointerup' && q[2] < 8) V.tap && V.tap(e.clientX, e.clientY); }; addEventListener('pointerup', up); addEventListener('pointercancel', up); c.addEventListener('wheel', e => { orb = orb || { a: 0, b: 0, z: 1, t: 4 }; orb.t = 4; orb.z = clamp(orb.z*(1 + Math.sign(e.deltaY)*.1), .4, 2.5); }, { passive: true }); };
  // trafiony palcem wielbłąd (najbliższy na ekranie)
  V.hitTest = (x, y) => { let b = -1, m = 62; V.K.forEach((K, i) => { if (K.hid || i === WC.CRAZY) return; v3.set(0, 1.5, 0).add(K.g.position).project(cam); if (v3.z > 1) return; const d = Math.hypot((v3.x + 1)*innerWidth/2 - x, (1 - v3.y)*innerHeight/2 - y); if (d < m) { m = d; b = i; } }); return b; };
  return V;
})();
