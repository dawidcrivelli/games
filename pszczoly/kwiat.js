'use strict';
// Poziom 3: zbieranie nektaru z wielkiego kwiatu. Palec prowadzi trąbkę (czubek nad palcem), przy kropli sama się przykleja i pije. Biedronka zasłania krople — bzyknij!
const WIELKI = { g: new T.Group(), c: V3(30, 0, 34), R: 5 }; WIELKI.c.y = 15; WIELKI.g.position.copy(WIELKI.c); WIELKI.g.visible = false; scene.add(WIELKI.g);
LV.kwiat = (() => {
  const W = WIELKI, bug = INSECTS.ladybug(), BG = { a: 0, d: 1, fly: 0, p: V3(), r: 2.55 }; bug.scale.setScalar(1.35); W.g.add(bug);
  const stem = new T.Mesh(new T.CylinderGeometry(.5, .6, 18, 14), new T.MeshLambertMaterial({ color: 0x5aa83a })); stem.position.y = -9.6; W.g.add(stem);
  const tip = V3(), aim = V3(), pl = new T.Plane(V3(0, 1, 0), 0), rc = new T.Raycaster(), _o = V3(), hs = new Float32Array(48); let head = null, wells = [], kw = 0, nK = 2, got = 0, total = 10, st = '', slT = 0, waitT = 0, said = false, lean = 0, tt = 0, botT = 0, idle = 0, hv = .5;
  const yAt = (x, z) => { rc.set(_o.set(W.c.x + x, W.c.y + 9, W.c.z + z), V3(0, -1, 0)); const h = rc.intersectObject(head, false)[0]; return h ? h.point.y - W.c.y : 0; };
  function bloom(c) {
    if (head) { W.g.remove(head); head.geometry.dispose(); } const K = KOL[c]; W.g.rotation.set(0, 0, 0); W.g.position.copy(W.c); head = new T.Mesh(FLOWERS.head(K.kind, K.hex, 1.5), FLOWERS.mat); head.scale.setScalar(W.R); head.castShadow = head.receiveShadow = true; W.g.add(head); W.g.updateMatrixWorld(true);
    wells.forEach(w => { W.g.remove(w.m, w.gl); w.m.geometry.dispose(); }); wells = []; const n = Math.min(8, 5 + Math.floor(G.cyc*.6)); for (let i = 0; i < n; i++) { const a = i/n*TAU + .5, r = i % 2 ? 2.15 : 3.05, x = Math.sin(a)*r*1.12, z = Math.cos(a)*r*.92, y = yAt(x, z); const m = COMB.drop(.42, 0xffae1c, .7); m.position.set(x, y + .34, z); m.castShadow = true; const gl = GLOW.sprite(0xffb030, 2.1, .5); gl.position.set(x, y + .45, z); W.g.add(m, gl); wells.push({ m, gl, v: 1, x, y: y + .1, z, i }); }
    for (let i = 0; i < 48; i++) hs[i] = yAt(Math.sin(i/48*TAU)*BG.r, Math.cos(i/48*TAU)*BG.r); BG.a = 1; BG.fly = 0; st = 'in'; tt = 0; }
  function start() {
    wejdz('kwiat'); music('blossom'); pads(false, true); nK = Math.min(4, 2 + Math.floor(G.cyc/2)); kw = 0; got = 0; total = nK*Math.min(8, 5 + Math.floor(G.cyc*.6)); ME.g.visible = true; ME.g.scale.setScalar(1.3); ME.pollen.value = .1; said = false; BODIES.length = 0; BG.b = body(BG.p, .72, { fix: 1 }); BG.me = body(ME.g.position, 1);
    LAKA.follow = W.c; CAM.fov = 40; bloom(G.color); tip.set(0, 2.4, -1); aim.copy(tip); camTo(W.c.clone().add(V3(0, 10.4, 11.6)), W.c.clone().add(V3(0, .9, -.35)), 3, true); CAM.p.add(V3(0, 7, 9)); goal(DROP(), 0, total); say('Pij słodki nektar! Przesuń pszczółkę palcem na świecącą kroplę.', { ms: 5 }); idle = 0;
  }
  const open = w => w.v > 0 && !(BG.fly <= 0 && Math.hypot(w.x - BG.p.x + W.c.x, w.z - BG.p.z + W.c.z) < 1.15);
  function shoo() { if (BG.fly > 0) return; BG.fly = 5.5; waitT = 0; DZ.whoosh(); say('Hi hi! Biedronka odleciała.'); }
  function point() {                               // gdzie ma być czubek trąbki
    const [kx, ky] = readInput(); if (kx || ky) { aim.x = clamp(aim.x + kx*.11, -4.6, 4.6); aim.z = clamp(aim.z - ky*.11, -4, 4); return; }
    if (!PT.on) return; let best = null, bd = Math.max(46, innerHeight*.13); for (const w of wells) if (w.v > 0) { const s = toScreen(_o.set(w.x, w.y + .4, w.z).add(W.g.position)); for (const q of [0, PT.lift]) { const d = Math.hypot(s.x - PT.x, s.y - (PT.y - q)); if (d < bd) { bd = d; best = w; } } }
    if (best) { aim.set(best.x, best.y, best.z); return; } pl.constant = -(W.c.y + .6); if (toPlane(PT.x, PT.y - PT.lift, pl, _o)) { _o.sub(W.c); const r = Math.hypot(_o.x, _o.z), k = r > 4.5 ? 4.5/r : 1; aim.set(_o.x*k, .8, _o.z*k); } }
  function update(dt) {
    tt += dt; if (st === 'in') { const k = Math.min(1, tt/1.1), e = 1 + 2.4*Math.pow(k - 1, 3) + 1.4*Math.pow(k - 1, 2); head.scale.setScalar(W.R*Math.max(.02, e)); wells.forEach(w => { w.m.scale.setScalar(Math.max(.01, e)); w.gl.material.opacity = .5*k; }); if (k >= 1) st = 'play'; }
    point(); const near = wells.find(w => w.v > 0 && Math.hypot(w.x - aim.x, w.z - aim.z) < .5); if (near && st === 'play') aim.set(near.x, near.y, near.z);
    tip.lerp(aim, 1 - Math.exp(-7*dt)); const hv0 = near ? open(near) ? 0 : 1.5 : .5; hv += (hv0 - hv)*Math.min(1, dt*6); lean += ((near ? 1 : .35) - lean)*Math.min(1, dt*6); INSECTS.trunk(ME, lean);
    const S = 1.3; ME.g.position.set(W.c.x + tip.x, W.c.y + tip.y + hv + .78*S, W.c.z + tip.z - .93*S); let sucking = false;
    // biedronka chodzi w kółko po płatkach
    if (BG.fly > 0) { BG.fly -= dt; const k = Math.sin(clamp((5.5 - BG.fly)/5.5, 0, 1)*PI); bug.position.y += (7*k + 1 - bug.position.y)*dt*2; bug.position.x = Math.sin(BG.a)*(BG.r + k*7); bug.position.z = Math.cos(BG.a)*(BG.r + k*7); BG.a += dt*.4; bug.rotation.y += dt*3; BG.b.off = true; }
    else { const mx = Math.sin(BG.a)*BG.r, mz = Math.cos(BG.a)*BG.r, close = Math.hypot(tip.x - mx, tip.z - 1.2 - mz) < 2.1; BG.a += dt*(close ? 0 : .2 + Math.min(.25, G.cyc*.04))*BG.d; const u = ((BG.a/TAU*48) % 48 + 48) % 48, i = Math.floor(u), y = lerp(hs[i], hs[(i + 1) % 48], u - i); bug.position.set(mx, lerp(bug.position.y, y + .02, Math.min(1, dt*6)), mz); bug.rotation.set(0, BG.a + PI/2*BG.d, 0); bug.position.y += Math.abs(Math.sin(G.t*9))*.02; BG.b.off = false; }
    BG.p.copy(bug.position).add(W.c); BG.p.y += .25;
    if (near && st === 'play' && Math.hypot(tip.x - near.x, tip.z - near.z) < .32) {
      if (!open(near)) { waitT += dt; if (!said || waitT > 3) { said = true; waitT = .01; say('Biedronka zasłania kroplę. Naciśnij bzzz!'); } if (waitT > 1.6 && G.cyc === 0) shoo(); }
      else { waitT = 0; sucking = true; idle = 0; near.v = Math.max(0, near.v - dt/1.05); near.m.scale.setScalar(Math.max(.01, Math.pow(near.v, .5))); near.gl.material.opacity = .5 + near.v*.3; slT -= dt; if (slT <= 0) { slT = .13; DZ.slurp(1 - near.v); } if (Math.random() < dt*34) { const p = _o.set(near.x, near.y + .3, near.z).add(W.c); emit(p.x + rr(-.3, .3), p.y, p.z + rr(-.3, .3), rr(-.4, .4), 2.4, -1.6, .5, 1.7, 1.15, .3, 0); }
        ME.pollen.value = Math.min(1, ME.pollen.value + dt*.09);
        if (near.v <= 0) { got++; near.m.visible = near.gl.visible = false; DZ.note(got % 9); DZ.pop(got); goal(DROP(), got, total); const p = V3(near.x, near.y + .5, near.z).add(W.c); spark(p, 36, '#ffc030', 3.6, .9, 3); ringFx(p, 0xffc040, 2.4); if (wells.every(w => w.v <= 0)) next(); } } }
    idle += dt; if (idle > 7 && st === 'play') { idle = 0; say('Przesuń pszczółkę na złotą kroplę!'); }
    for (const w of wells) if (w.v > 0 && w !== near) { w.gl.material.opacity = .5 + .2*Math.sin(G.t*3 + w.i); w.m.rotation.y = G.t; }
    const sw = Math.sin(G.t*.9)*.018; W.g.rotation.set(sw, 0, Math.sin(G.t*.7)*.02); if (st === 'out') { W.g.position.y = W.c.y - Math.pow(tt, 2)*9; if (tt > 1.15) { kw++; bloom(KOLEJ[(KOLEJ.indexOf(G.color) + kw) % 5]); } }
    separate(); ME.g.rotation.set(.1, Math.sin(G.t*.8)*.1, clamp((aim.x - tip.x)*.14, -.4, .4)); INSECTS.anim(ME, G.t, dt, { fly: 1, nod: near ? .25 : 0, wag: sucking ? Math.sin(G.t*18)*.16 : 0 }); ME.abd.scale.setScalar(1 + got/total*.16); DZ.buzz(.3, sucking ? .9 : 1.15);
    camTo(W.c.clone().add(V3(tip.x*.07, 10.4, 11.6)), W.c.clone().add(V3(0, .9, -.35)), 3);
  }
  function next() { brawo(); DZ.win(); spark(W.c.clone().add(V3(0, 1.5, 0)), 80, '#ffd040', 7, 1.4, 3); st = 'done'; if (kw + 1 >= nK) { say('Brzuszek pełen nektaru! Wracamy do ula.'); later(2.6, () => finish(3)); } else { say('Ten kwiat jest pusty. Lecimy na następny!'); later(1.3, () => { st = 'out'; tt = 0; }); } }
  return { start, update, honk() { ringFx(ME.g.position, 0xffd060, 5); if (BG.fly <= 0) shoo(); }, stop() { ME.abd.scale.setScalar(1); INSECTS.trunk(ME, 0); },
    bot(dt) { if (st !== 'play') return; if ((botT -= dt) > 0) return; botT = .2; const w = wells.find(open) || wells.find(q => q.v > 0); if (w) { const s = toScreen(V3(w.x, w.y + .4, w.z).add(W.g.position)); Object.assign(PT, { on: true, x: s.x, y: s.y, lift: 0 }); } if (waitT > .8) bzz(); },
    info: () => ({ got, total, kw }) };
})();
