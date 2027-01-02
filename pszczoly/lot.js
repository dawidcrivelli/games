'use strict';
// Poziom 2: lot nad łąką za siostrami, po świecącej smudze zapachu, do kwiatów w dzisiejszym kolorze. LOT — lotnik wspólny z poziomem 5.
const LOT = (() => {
  const P = { h: 0, v: 0, w: 0, roll: 0, pitch: 0, land: null, bump: 0, pos: ME.g.position, max: 10.2 };
  const dir = () => V3(Math.sin(P.h), 0, Math.cos(P.h)), ground = p => hgt(p.x, p.z) + LOT_H + .35;
  const _f = V3(), _l = V3();
  function reset(x, z, h) { P.pos.set(x, 0, z); P.pos.y = ground(P.pos); P.h = h; P.v = P.w = 0; P.roll = P.pitch = 0; P.land = null; apIdle = 0; apOff(); ME.g.scale.setScalar(.95); ME.g.visible = true; INSECTS.trunk(ME, 0); cam(true); }
  function bodies() { BODIES.length = 0; for (const o of LAKA.obst) body(V3(o.x, 0, o.z), o.r, { fix: 1, flat: 1, top: o.top }); for (const f of LAKA.flowers) f.body = body(V3(f.x, 0, f.z), 1.3, { fix: 1, flat: 1, top: f.y + 2, fl: f }); P.b = body(P.pos, .8, { me: 1 }); }
  function cam(snap) { _f.copy(dir()); const c = P.pos.clone().addScaledVector(_f, -6.6); c.y += 2.5; for (const o of LAKA.obst) { const d = Math.hypot(c.x - o.x, c.z - o.z); if (d < o.r + 1.4) c.y += (o.r + 1.4 - d)*1.5; } c.y = Math.max(c.y, hgt(c.x, c.z) + 3); _l.copy(P.pos).addScaledVector(_f, 4); _l.y += .55; camTo(c, _l, 5, snap); }
  // Lot: gałka = kierunek na ekranie (w bok — łagodny łuk, w dół — zawrotka, wychylenie = prędkość); bez gałki leci sam do dotkniętego miejsca (AP); klawiatura jak kombajn.
  const AP = { on: false, pts: null, i: 0, f: null, stop: true, t: 0, best: 1e9, goal: null }, pin = new T.Mesh(new T.TorusGeometry(1, .09, 8, 40), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, fog: false })); pin.rotation.x = -PI/2; pin.visible = false; scene.add(pin);
  let sgn = 1, apIdle = 0;
  function fly(dt) {
    const [kx, ky] = readInput(), s = stick(), m = Math.min(1, Math.hypot(s.x, s.y)); let thr = 0, w = 0; if (P.bump > 0) P.bump -= dt;
    if (m > .02) { if (AP.on) apOff(); [thr, w] = toward(Math.atan2(s.x, s.y), m); }
    else if (kx || ky) { if (AP.on) apOff(); thr = ky || .7; w = kx*(thr < 0 ? -1.2 : 1.85); }
    else if (AP.on) [thr, w] = auto(dt);
    apIdle = m > .02 || kx || ky || AP.on ? 0 : apIdle + dt; if (apIdle > 7 && sayT <= 0 && !P.land) { apIdle = -8; say('Rusz gałką albo dotknij kwiatka!'); }
    if (P.bump > 0) thr = 0; P.w += (w - P.w)*Math.min(1, dt*9); pinUp(dt);
    const tv = thr > 0 ? thr*P.max : thr*3.5; P.v += (tv - P.v)*Math.min(1, dt*(thr ? 2.4 : 3)); P.h = wrap(P.h - P.w*dt); P.roll += (clamp(P.w/1.85, -1, 1)*.42*clamp(P.v/6, .3, 1) - P.roll)*Math.min(1, dt*5); P.pitch += (P.v*.022 - P.pitch)*Math.min(1, dt*4);
    P.pos.x += Math.sin(P.h)*P.v*dt; P.pos.z += Math.cos(P.h)*P.v*dt; const d = Math.hypot(P.pos.x, P.pos.z); if (d > LAKA.R) { P.pos.x *= LAKA.R/d; P.pos.z *= LAKA.R/d; } P.pos.y += (ground(P.pos) - P.pos.y)*Math.min(1, dt*4);
  }
  // a — kąt celu względem przodu (w prawo dodatni), m — siła → [gaz, skręt]
  function toward(a, m) { if (Math.abs(a) < 2.5) sgn = a < 0 ? -1 : 1; const q = Math.max(0, Math.abs(a) - .06); return [m*Math.max(.35, .5 + .5*Math.cos(a)), sgn*Math.min(2.4, q*1.25)*(.45 + .55*m)]; }
  function apOff() { AP.on = false; AP.f = AP.goal = null; pin.visible = false; }
  // lot do celu: pts — trasa, f — kwiat (ląduje poziom), goal() — ruchomy cel { x, y, z } albo null = koniec
  function go(pts, y, f = null, goal = null) { Object.assign(AP, { on: true, pts, i: 0, f, goal, t: 0, best: 1e9 }); const q = pts[pts.length - 1]; pin.position.set(q.x, y, q.z); pin.visible = true; pin.userData.r = f || goal ? 1.9 : 1; }
  function auto(dt) {
    if (AP.goal) { const g = AP.goal(); if (!g) { apOff(); return [0, 0]; } if ((AP.re = (AP.re || 0) - dt) <= 0) { AP.re = .5; AP.pts = route(P.pos, g, null); AP.i = 0; AP.best = 1e9; AP.t = 0; } pin.position.set(g.x, g.y, g.z); }
    const e = AP.pts[AP.pts.length - 1], d = Math.hypot(e.x - P.pos.x, e.z - P.pos.z); AP.i = Math.max(AP.i, near(AP.pts, P.pos)[0]); if (d < AP.best - .3) { AP.best = d; AP.t = 0; } else AP.t += dt;
    if (d < (AP.f ? 2.2 : AP.goal ? 0 : .9) || AP.t > 5) { apOff(); return [0, 0]; }
    const q = AP.pts[Math.min(AP.pts.length - 1, AP.i + 3)], a = -wrap(Math.atan2(q.x - P.pos.x, q.z - P.pos.z) - P.h); return toward(a, AP.f || AP.goal ? 1 : clamp(d/4, .35, 1));
  }
  function pinUp() { if (pin.visible) { pin.scale.setScalar(pin.userData.r*(1 + .1*Math.sin(G.t*6))); pin.material.opacity = .75 + .2*Math.sin(G.t*6); } }
  // dotknięcie ekranu: cele punktowe (kwiaty…) → smugi → trawa. picks: [{ x, y, z, r, …}], trails: [trasa]
  function pick(x, y, picks, trails) {
    const at = (p, r) => { const a = toScreen(p), c = p.clone(); c.y += r; const b = toScreen(c); return a.ok ? [Math.hypot(a.x - x, a.y - y), Math.abs(a.y - b.y)] : [1e9, 0]; }; let b = null, bd = 1;
    for (const q of picks) { const [d, r] = at(V3(q.x, q.y, q.z), q.r || 1.6), k = d/Math.max(36, r); if (k < bd) { bd = k; b = q; } } if (b) return { hit: b };
    let tr = null; bd = 42; for (const pts of trails) for (let i = 1; i < pts.length; i++) { const [d] = at(pts[i], 0); if (d < bd) { bd = d; tr = { pts, i }; } } if (tr) return tr;
    ray.setFromCamera(_p2.set(x/innerWidth*2 - 1, 1 - y/innerHeight*2), camera); const o = ray.ray.origin, r = ray.ray.direction; for (let t = 2; t < 45; t += .4) { const q = V3(o.x + r.x*t, o.y + r.y*t, o.z + r.z*t); if (q.y < hgt(q.x, q.z)) return { ground: q }; }
    const q = V3(o.x + r.x*40, 0, o.z + r.z*40); return { ground: q };
  }
  function toPoint(q) { const d = Math.hypot(q.x, q.z); if (d > LAKA.R - 1) { q.x *= (LAKA.R - 1)/d; q.z *= (LAKA.R - 1)/d; } for (const o of LAKA.obst) push(q, o.x, o.z, o.r + 1.9); for (const f of LAKA.flowers) push(q, f.x, f.z, 3.6); if (Math.hypot(q.x - P.pos.x, q.z - P.pos.z) < 1) return; go(route(P.pos, q, null), hgt(q.x, q.z) + .5); tapFx(pin.position); }
  function toFlower(f) { if (Math.hypot(f.x - P.pos.x, f.z - P.pos.z) < .6) return; go(route(P.pos, f, f), f.y + .5, f); tapFx(pin.position); }
  function toTrail(pts, i) { const j = near(pts, P.pos)[0], q = pts[i], r = i > j + 1 && Math.hypot(pts[j].x - P.pos.x, pts[j].z - P.pos.z) < 4 ? pts.slice(j, i + 1) : route(P.pos, q, null); go(r, q.y); tapFx(pin.position); }
  function toMoving(goal) { const g = goal(); if (!g) return; AP.re = 0; go([P.pos.clone(), V3(g.x, 0, g.z)], g.y, null, goal); tapFx(pin.position); }
  const tapFx = p => { ringFx(p, 0xfff0b0, 3.2); DZ.note(4, .14); };
  function pose(dt) { ME.g.rotation.set(P.pitch, P.h, P.roll); INSECTS.anim(ME, G.t, dt, { fly: 1, look: -clamp(P.w/1.85, -1, 1)*.3 }); FLOWERS.U.pos.value.copy(P.pos); DZ.buzz(.35 + P.v*.05, 1 + P.v*.045 + Math.abs(P.roll)*.2); }
  // trasa z punktu do punktu: omija grzyby, kamienie, ul i obce kwiaty; co ok. 0,9 m
  function route(a, b, skip, bend = 0) { const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(4, Math.ceil(L/.9)), pt = [], nx = (b.z - a.z)/L, nz = -(b.x - a.x)/L; for (let i = 0; i <= n; i++) { const k = i/n, s = Math.sin(k*PI)*bend; pt.push(V3(a.x + (b.x - a.x)*k + nx*s, 0, a.z + (b.z - a.z)*k + nz*s)); }
    for (let it = 0; it < 26; it++) { for (let i = 1; i < n; i++) { const p = pt[i]; p.x += ((pt[i - 1].x + pt[i + 1].x)/2 - p.x)*.5; p.z += ((pt[i - 1].z + pt[i + 1].z)/2 - p.z)*.5; for (const o of LAKA.obst) push(p, o.x, o.z, o.r + 1.9); for (const f of LAKA.flowers) if (f !== skip) push(p, f.x, f.z, 3.6); } } for (const p of pt) p.y = ground(p) - .25; return pt; }
  function push(p, x, z, r) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < r) { const k = (r - d)/(d || 1); p.x += dx*k; p.z += dz*k; } }
  const near = (pt, p, i0 = 0) => { let b = i0, bd = 1e9; for (let i = 0; i < pt.length; i++) { const d = Math.hypot(pt[i].x - p.x, pt[i].z - p.z); if (d < bd) { bd = d; b = i; } } return [b, bd]; };
  function steer(x, z, stop = 0) { const a = wrap(Math.atan2(x - P.pos.x, z - P.pos.z) - P.h), d = Math.hypot(x - P.pos.x, z - P.pos.z); noKeys(); if (d > stop) { BOTJ.x = Math.sin(-a); BOTJ.y = Math.cos(a); } }   // bot trzyma gałkę w stronę celu
  function aside(dt) { for (const b of BODIES) { if (b === P.b || b.off || !b.flat) continue; const d = Math.hypot(b.p.x - P.pos.x, b.p.z - P.pos.z), R = b.r + P.b.r; if (d < R + .04 && P.pos.y < b.top) return b; } return null; }
  return { P, AP, apOff, pick, toPoint, toFlower, toTrail, toMoving, dir, ground, reset, bodies, cam, fly, pose, route, near, steer, touch: aside };
})();
LV.lot = (() => {
  const P = LOT.P, GUIDES = [0, 1, 2].map(i => { const b = INSECTS.bee({ fur: LITE ? 2 : 7, hat: [0, 2, 0][i] }); b.g.scale.setScalar(.72); scene.add(b.g); b.g.visible = false; return b; }), DEC = [0, 1].map(() => { const b = INSECTS.bee({ fur: LITE ? 2 : 6 }); b.g.scale.setScalar(.66); scene.add(b.g); b.g.visible = false; return b; });
  const TR = GLOW.trail(0xff4030, .62), TD = [GLOW.trail(0xffffff, .42), GLOW.trail(0xffffff, .42)]; for (const t of [TR, ...TD]) { t.mesh.visible = false; t.mat.blending = T.NormalBlending; scene.add(t.mesh); }
  const halo = GLOW.sprite(0xff5040, 6, 0), halo2 = GLOW.beam(.5, 1.9, 10, 0xffffff, .5); halo2.material.blending = T.NormalBlending; halo.material.blending = T.NormalBlending; scene.add(halo, halo2); halo.visible = halo2.visible = false;
  const ORB = [...Array(14)].map(() => { const s = GLOW.sprite(0xffc83a, .95, 1); s.visible = false; scene.add(s); return s; });
  let n = 0, max = 4, tgt = null, rt = [], pr = 0, orbs = 0, wrongT = 0, said = 0, dec = [], lostT = 0, minus = 0;
  function pickNext() { const c = LAKA.flowers.filter(f => f.c === G.color && !f.lit && f !== tgt); c.sort((a, b) => Math.abs(Math.hypot(a.x - P.pos.x, a.z - P.pos.z) - 27) - Math.abs(Math.hypot(b.x - P.pos.x, b.z - P.pos.z) - 27)); return c[0]; }
  function plan(first) {
    const bend = (n % 2 ? 1 : -1)*Math.min(9, 4 + G.cyc*1.2); rt = LOT.route(P.pos, tgt, tgt, bend); TR.set(rt); pr = 0; lostT = 0; TR.mat.uniforms.col.value.set(KOL[G.color].hex); TR.mesh.visible = true;
    ORB.forEach((o, i) => { const k = Math.round(6 + i*(rt.length - 9)/Math.max(6, Math.floor(rt.length/6))); o.visible = k < rt.length - 3; if (o.visible) o.position.copy(rt[k]).y += .25; });
    halo.visible = halo2.visible = true; halo.material.color.set(KOL[G.color].hex); halo2.material.uniforms.col.value.set(KOL[G.color].hex); halo.position.set(tgt.x, tgt.y + .3, tgt.z); halo2.position.set(tgt.x, tgt.y + 8.5, tgt.z);
    if (first) GUIDES.forEach((b, i) => b.g.position.copy(rt[Math.min(rt.length - 1, 6 + i*3)])); decoys();
  }
  function decoys() {                            // mylące siostry: smuga w innym kolorze do innego kwiatu
    const k = Math.min(2, G.cyc === 0 ? (n >= 2 ? 1 : 0) : 1 + (G.cyc > 1)); dec = []; for (let i = 0; i < 2; i++) { TD[i].mesh.visible = DEC[i].g.visible = false; if (i >= k) continue; const c = LAKA.flowers.filter(f => f.c !== G.color && Math.hypot(f.x - P.pos.x, f.z - P.pos.z) > 9 && !dec.some(d => d.f.c === f.c)).sort((a, b) => Math.hypot(a.x - P.pos.x, a.z - P.pos.z) - Math.hypot(b.x - P.pos.x, b.z - P.pos.z))[i*2]; if (!c) continue;
      const s = P.pos.clone().addScaledVector(LOT.dir(), 4), r = LOT.route(s, c, c, i ? 3 : -3); TD[i].set(r); TD[i].mat.uniforms.col.value.set(KOL[c.c].hex); TD[i].mat.uniforms.k.value = .6; TD[i].mesh.visible = DEC[i].g.visible = true; DEC[i].g.position.copy(r[Math.floor(r.length/2)]); dec.push({ f: c, r, b: DEC[i], u: r.length/2 }); DEC[i].b.off = false; } for (let i = 0; i < 6; i++) separate(); }      // nowa siostra nie pojawia się w innej
  function land(f) { P.land = { f, t: 0, from: P.pos.clone(), h: P.h }; P.b.skip = f.body; P.v = P.w = 0; noKeys(); LOT.apOff(); halo.visible = halo2.visible = false; }
  function landed(dt) {
    const L = P.land, f = L.f, top = V3(f.x, f.y + .82, f.z); L.t += dt; const t = L.t, e = k => k*k*(3 - 2*k);
    if (t < .6) { P.pos.lerpVectors(L.from, top, e(t/.6)); P.pos.y += Math.sin(t/.6*PI)*.6; }
    else if (t < 1.75) { P.pos.copy(top); P.pos.y += Math.abs(Math.sin((t - .6)*9))*.12; INSECTS.trunk(ME, Math.min(1, (t - .6)*4)); if (!L.got) { L.got = true; got(f); } if (Math.random() < dt*30) spark(V3(f.x, f.y + .3, f.z), 1, '#ffd23a', 1.6, .9, .5); }
    else { if (!L.out) { INSECTS.trunk(ME, 0); if (n >= max) { P.land.done = true; L.out = V3(f.x, 0, f.z).addScaledVector(LOT.dir(), 2.5); } else { const at = i => rt[Math.min(rt.length - 1, i)], q = at(3); const a = Math.atan2(q.x - f.x, q.z - f.z); L.out = V3(f.x + Math.sin(a)*2.5, 0, f.z + Math.cos(a)*2.5); L.h2 = Math.atan2(at(7).x - f.x, at(7).z - f.z); } L.out.y = LOT.ground(L.out); }
      const k = Math.min(1, (t - 1.75)/.6); P.pos.lerpVectors(top, L.out, e(k)); if (L.h2 != null) P.h = L.h + wrap(L.h2 - L.h)*e(k); if (k >= 1) { P.land = null; P.b.skip = null; } }
  }
  function got(f) { n++; f.lit = 1; ME.pollen.value = Math.min(1, n/max); DZ.note(2 + n); DZ.slurp(.5); goal(FL(KOL[G.color].css), n, max); spark(V3(f.x, f.y + .6, f.z), 60, KOL[G.color].hex, 5, 1.1, 2); ringFx(V3(f.x, f.y + .4, f.z), KOL[G.color].hex, 5); brawo();
    if (n >= max) { TR.mesh.visible = false; TD.forEach(t => t.mesh.visible = false); ORB.forEach(o => o.visible = false); say(`Brawo! Masz wszystkie ${KOL[G.color].nom} kwiaty!`); DZ.win(); later(2.9, () => finish(G.err <= 2 ? 3 : G.err <= 4 ? 2 : 1)); }
    else { say(n === max - 1 ? 'Jeszcze jeden kwiat!' : `${KOL[G.color].one[0].toUpperCase() + KOL[G.color].one.slice(1)}! Lecimy dalej!`); tgt = pickNext(); plan(); } }
  function guidesUp(dt) {
    const N = rt.length - 1; GUIDES.forEach((b, i) => { const want = pr + 10 + i*2.8 + Math.sin(G.t*1.1 + i*2)*1.2; let q; if (want >= N - 3) { const a = G.t*1.4 + i*TAU/3; q = V3(tgt.x + Math.sin(a)*3.1, tgt.y + 1.2 + Math.sin(G.t*2 + i)*.3, tgt.z + Math.cos(a)*3.1); } else { const k = Math.floor(want), p = rt[k], p2 = rt[Math.min(N, k + 1)]; q = p.clone().lerp(p2, want - k); q.y += .55 + Math.sin(G.t*2.3 + i*2)*.3; const sd = (i - 1)*.95; q.x += (p2.z - p.z)*sd; q.z -= (p2.x - p.x)*sd; } glide(b, q, dt, 3.4); });
    for (const d of dec) { d.u += dt*3.2; if (d.u > d.r.length - 4) d.u = 3; const q = d.r[Math.floor(d.u)].clone(); q.y += .5; glide(d.b, q, dt, 2.4); }
  }
  function start() {
    wejdz('laka'); music('blossom'); pads('joy', true); n = 0; orbs = 0; tgt = null; max = Math.min(LAKA.flowers.filter(f => f.c === G.color).length, 8, 5 + Math.floor(G.cyc*.7)); ME.pollen.value = 0; LAKA.flowers.forEach(f => { f.lit = 0; f.shake = 0; f.err = 0; }); LOT.reset(0, 8.5, 0); LOT.bodies(); tgt = pickNext(); const a = Math.atan2(tgt.x, tgt.z); LOT.reset(Math.sin(a)*8, Math.cos(a)*8, a); GUIDES.forEach((b, i) => { b.g.visible = true; b.b = body(b.g.position, .6, { w: 30 }); }); DEC.forEach(b => { b.b = body(b.g.position, .55, { w: 30 }); }); plan(true); CAM.fov = 56; goal(FL(KOL[G.color].css), 0, max); wrongT = 0; G.raySrc = null;
    say(`Leć za siostrami do kwiatów w kolorze: ${KOL[G.color].one}!`, { ms: 4.5 });
  }
  return { start,
    down(x, y) { if (P.land || n >= max) return; const q = LOT.pick(x, y, LAKA.flowers.filter(f => !f.lit), [rt, ...dec.map(d => d.r)]); if (q.hit) LOT.toFlower(q.hit); else if (q.pts) { if (q.pts === rt && q.i > rt.length - 4) LOT.toFlower(tgt); else LOT.toTrail(q.pts, q.i); } else LOT.toPoint(q.ground); },
    stop() { LOT.apOff(); for (const b of [...GUIDES, ...DEC]) b.g.visible = false; for (const t of [TR, ...TD]) t.mesh.visible = false; ORB.forEach(o => o.visible = false); halo.visible = halo2.visible = false; },
    honk() { ringFx(P.pos, KOL[G.color].hex, 7); TR.mat.uniforms.k.value = 2.6; GUIDES.forEach(b => later(.3 + Math.random()*.4, () => DZ.join(3))); },
    update(dt) {
      DEC.forEach(b => b.b.off = !b.g.visible); if (P.land) landed(dt); else LOT.fly(dt); if (tgt && rt.length) guidesUp(dt); separate(); if (!P.land) { const [i, d] = LOT.near(rt, P.pos); pr += (i - pr)*Math.min(1, dt*6); lostT = d > 11 ? lostT + dt : 0; if (lostT > 1.6 && n < max) { plan(); say('Tu jestem! Leć za smugą!'); } }
      TR.mat.uniforms.k.value += (1 - TR.mat.uniforms.k.value)*dt*.9; TR.mat.uniforms.from.value = Math.max(0, pr*.9 - 2.5); wrongT -= dt;
      if (!P.land && n < max) for (const f of LAKA.flowers) { const d = Math.hypot(f.x - P.pos.x, f.z - P.pos.z); if (d > 2.9) continue;
        if (f.c === G.color && !f.lit) { land(f); break; }
        if (f.c !== G.color && d < 2.25 && wrongT <= 0 && !(LOT.AP.on && LOT.AP.f !== f)) { wrongT = 2.5; if (!f.err) { f.err = 1; G.err++; } f.shake = 1; P.v *= -.45; P.bump = .35; LOT.apOff(); DZ.no(); say(`Bzz! To ${KOL[f.c].one}. Szukamy: ${KOL[G.color].one}!`); spark(V3(f.x, f.y + .5, f.z), 20, KOL[f.c].hex, 3, .8, 3); } }
      const o = LOT.touch(); if (o && !o.fl && P.v > 3) { P.v *= .3; G.shake = .3; DZ.pop(); }
      for (const s of ORB) if (s.visible) { s.scale.setScalar(.85 + .2*Math.sin(G.t*5 + s.position.x)); if (s.position.distanceTo(P.pos) < 1.7) { s.visible = false; orbs++; DZ.note(orbs % 8, .16); spark(s.position, 12, '#ffd040', 2.5, .6, 0); } }
      halo.material.opacity = .45 + .2*Math.sin(G.t*3.4); LOT.pose(dt); LOT.cam(false); for (const b of GUIDES) INSECTS.anim(b, G.t, dt); for (const b of DEC) if (b.g.visible) INSECTS.anim(b, G.t, dt);
    },
    bot() { if (P.land || n >= max) { noKeys(); return; } const [i] = LOT.near(rt, P.pos), q = rt[Math.min(rt.length - 1, i + 4)]; LOT.steer(q.x, q.z); },
    info: () => ({ n, max, orbs }) };
})();
function glide(b, q, dt, k) { const p = b.g.position, x = p.x, z = p.z; p.lerp(q, 1 - Math.exp(-k*dt)); const vx = (p.x - x)/dt, vz = (p.z - z)/dt; if (Math.hypot(vx, vz) > .7) { const a = wrap(Math.atan2(vx, vz) - b.g.rotation.y); b.g.rotation.y += a*Math.min(1, dt*6); b.g.rotation.z += (clamp(-a*.6, -.4, .4) - b.g.rotation.z)*Math.min(1, dt*5); } }
