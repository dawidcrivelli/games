// Brass & Steam Tactics — battle close-up: side view, both units larger, facing each other on backdrops that match
// their terrain, firing, explosions, HP counting down. ~1.6–2.4 s, skippable (tap / key), optional in settings.
// BATTLE.play(ev, info) → Promise (ev = core 'fire' event, info: { aO, dO, aT, dT } owners and terrain ids)
// BATTLE.active · BATTLE.update(dt) · BATTLE.render() · BATTLE.skip()
// wymaga: lib/3d/three.js, lib/3d/shapes.js, pixel.js, mats.js, models/steam-army.js, models/steam-town.js, fx.js, sfx.js
'use strict';
function weaponKind(k, slot) {
  if (slot === 'S') return k === 'sapper' || k === 'rifle' ? 'rifle' : 'gatling';
  return { sapper: 'bomb', tank: 'cannon', dread: 'cannon', mortar: 'mortar', tesla: 'zap',
    flak: 'flak', gunship: 'bomb', ornith: 'rocket' }[k] || 'rifle';
}
const BATTLE = (() => {
  const B = { active: false };
  const TILT = .2;
  let scene, cam, hud, done, tl, t, ppu;
  const SKY = new T.ShaderMaterial({ depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    // vertical sky gradient in 4 palette bands, ordered-dithered between bands (the one place dithering belongs)
    fragmentShader: `uniform vec3 a, b, c, d; varying vec2 vUv;
      float b2(vec2 p){ return mod(2.0 * p.x + 3.0 * p.y, 4.0); }
      float bayer(vec2 p){ p = floor(p); return (4.0 * b2(mod(p, 2.0)) + b2(mod(floor(p / 2.0), 2.0))) / 16.0; }
      void main(){ float y = clamp(vUv.y, 0.0, .999) * 3.0; float i = floor(y), f = y - i;
        float k = i + (bayer(gl_FragCoord.xy) < f ? 1.0 : 0.0);
        vec3 col = k < .5 ? d : k < 1.5 ? c : k < 2.5 ? b : a; gl_FragColor = vec4(col, .5 / 8.0); }`,
    uniforms: { a: { value: palVec('bl3') }, b: { value: palVec('wa3') }, c: { value: palVec('wa4') }, d: { value: palVec('wht') } } });
  const groundRamp = { plains: 'grass', forest: 'leaf', hills: 'grass', mountain: 'rock', road: 'grey', bridge: 'woodL', river: 'glass', sea: 'glass',
    city: 'grey', factory: 'grey', dock: 'steel', hq: 'grey' };
  function backdrop(par, side, terr, owner) {
    const g = new T.Group(); g.position.x = side * 3.1; par.add(g);
    const water = terr === 'river' || terr === 'sea';
    box(6.2, 1, 3, PIX.toon(groundRamp[terr] || 'grass', 0), 0, -.5, 0, g);
    box(6.2, .06, 3.02, PIX.toon(water ? 'glass' : terr === 'road' || terr === 'bridge' ? 'woodL' : 'leafL', 0), 0, -.02, .0, g);
    // far hills
    for (let i = 0; i < 4; i++) { const h = ell(1.2 + i * .2, .8 + (i % 2) * .4, .4, PIX.toon('leaf', 0), -2.4 + i * 1.6, 0, -1.4, g, 10); }
    const r = (i) => (Math.sin(i * 12.9898 + side * 78.233) * 43758.5453) % 1;
    if (terr === 'forest' || terr === 'plains' || terr === 'hills') {
      const n = terr === 'forest' ? 7 : 2;
      for (let i = 0; i < n; i++) { const tr = new T.Group(); tr.position.set(-2.8 + i * (5.6 / Math.max(1, n - 1)) + r(i) * .2, 0, -.9 - Math.abs(r(i + 3)) * .3); tr.scale.setScalar(1.6); g.add(tr);
        cylY(.05, .3, PIX.toon('wood'), 0, .15, 0, tr, 5); cone(.3, 0, .4, PIX.toon('leaf'), 0, .36, 0, tr, 7); cone(.22, 0, .34, PIX.toon('leafL'), 0, .56, 0, tr, 7); }
      if (terr === 'hills') ell(2, .9, .6, PIX.toon('grass'), 0, 0, -.8, g, 12);
    } else if (terr === 'mountain') {
      for (let i = 0; i < 3; i++) cone(.9, 0, 2.2, PIX.toon('rock', F_OUT, { flat: true }), -2 + i * 2, 1.1, -1.1, g, 5).rotation.y = i;
    } else if (['city', 'factory', 'dock', 'hq'].includes(terr)) {
      const b = buildProperty(terr, owner, .4, TOWN(owner)); b.scale.setScalar(2.2); b.position.set(-1.2 * side, 0, -1.1); g.add(b);
      const c2 = buildProperty('city', -1, .8, TOWN(-1)); c2.scale.setScalar(2); c2.position.set(1.6 * side, 0, -1.3); g.add(c2);
    } else if (water) {
      for (let i = 0; i < 6; i++) box(.3, .02, .02, PIX.toon('white', 0), -2.6 + i * 1.1, .02, .6 - (i % 2) * .5, g);
    }
    return g;
  }
  function squad(par, k, o, hp, side) {
    const D = CORE.D.UNITS[k], inf = D.cls === 'inf', air = D.cls === 'air';
    const n = inf ? Math.max(1, Math.ceil(hp / 3.4)) : 1, out = [];
    for (let i = 0; i < n; i++) {
      const m = buildSteamUnit(k, TEAMS[o]); const s = inf ? 1.4 : 1.9; m.scale.setScalar(s);
      const x = side * (inf ? 1.0 + i * .82 : 2.0), z = inf ? (i % 2 ? -.4 : .2) : 0;
      m.position.set(x, air ? 1.1 : 0, z); m.rotation.y = side < 0 ? 0 : Math.PI; par.add(m);
      const sh = new T.Mesh(new T.PlaneGeometry(1.3 * s * (inf ? .3 : .7), .5 * s * (inf ? .3 : .6)), PIX.shadowMat); sh.rotation.x = -Math.PI / 2; sh.position.set(x, .01, z); par.add(sh);
      out.push({ m, sh, base: m.position.clone() });
    }
    return out;
  }
  function hudBox(side, name, hp, o) {
    const el = document.createElement('div'); el.className = 'bhp ' + (side < 0 ? 'l' : 'r') + ' t' + o;
    el.innerHTML = `<span>${name}</span><b>${hp}</b>`; hud.appendChild(el); return el;
  }
  // Fire from squad A at squad Bq: projectile visuals per weapon, then impact.
  function shoot(A, Bq, w, side, at, impactCb) {
    A.forEach((u, i) => {
      const mz = u.m.userData.muzzle.clone(); u.m.localToWorld(mz);
      tl.push({ at: at + i * .06, f: () => { if (u.dead) return; FX.flash(mz.x, mz.y, mz.z + .2); u.m.position.x = u.base.x - side * .06; SFX.play(w); } });
      tl.push({ at: at + i * .06 + .1, f: () => { u.m.position.x = u.base.x; } });
      const tgt = Bq[i % Bq.length].m.position.clone().add(new T.Vector3(0, .4, .2));
      if (w === 'zap') tl.push({ at: at + .1, f: () => { if (!u.dead) FX.bolt(mz, tgt, 22); } });
      else {
        const shells = w === 'gatling' || w === 'rifle' || w === 'flak' ? 3 : 1;
        for (let sI = 0; sI < shells; sI++) tl.push({ at: at + .05 + sI * .07 + i * .06, f: () => {
          if (u.dead) return;
          const arc = w === 'mortar' || w === 'bomb', dur = arc ? .4 : .22;
          B.shots.push({ a: mz.clone(), b: tgt.clone().add(new T.Vector3((Math.random() - .5) * .3, (Math.random() - .5) * .2, 0)), t: 0, dur, arc, kind: w });
        } });
      }
    });
    tl.push({ at: at + (w === 'mortar' || w === 'bomb' ? .45 : .38), f: impactCb });
  }
  function impact(Bq, hpAfter, el, hpBefore, side) {
    const kill = hpAfter <= 0;
    Bq.forEach((u, i) => { const p = u.m.position; FX.boom(p.x + (Math.random() - .5) * .3, p.y + .45, p.z + .3, kill ? 1.5 : .9, ppu, cam, TILT); FX.sparks(p.x, p.y + .5, p.z + .3, 6); });
    SFX.play(kill ? 'boom' : 'hit'); FX.shake(kill ? 3 : 2, .3);
    Bq.forEach(u => PIX.setMode(u.m, 2)); tl.push({ at: t + .12, f: () => Bq.forEach(u => PIX.setMode(u.m, 0)) });
    // count the HP down in steps
    const from = Math.ceil(hpBefore / 10), to = Math.max(0, Math.ceil(hpAfter / 10));
    for (let h = from - 1, i = 1; h >= to; h--, i++) tl.push({ at: t + i * .08, f: () => { el.querySelector('b').textContent = h; el.classList.add('hit'); } });
    tl.push({ at: t + .5, f: () => el.classList.remove('hit') });
    // infantry squads lose figures, vehicles go up in flames
    const keep = kill ? 0 : Bq.length > 1 ? Math.max(1, Math.ceil(to / 3.4)) : 1;
    Bq.forEach((u, i) => { if (i >= keep) tl.push({ at: t + .2 + i * .05, f: () => { u.dead = true; } }); });
  }
  let boardScene;
  B.play = (ev, info, returnScene) => new Promise(res => {
    boardScene = returnScene; done = res; B.active = true; t = 0; tl = []; B.shots = [];
    scene = new T.Scene(); cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 60);
    ppu = Math.max(40, Math.min(96, Math.floor(PIX.W / 11.5)));
    const sky = new T.Mesh(new T.PlaneGeometry(40, 14), SKY); sky.position.set(0, 4, -4); scene.add(sky);
    backdrop(scene, -1, info.aT, info.aO); backdrop(scene, 1, info.dT, info.dO);
    box(.08, 20, 4, PIX.toon('soot', 0), 0, 4, 0, scene);                          // divider
    const hpA0 = ev.counter ? ev.counter.hp + ev.counter.dmg : info.aHp, hpD0 = ev.hp + ev.dmg;
    const A = squad(scene, ev.k, info.aO, Math.ceil(hpA0 / 10), -1), Dq = squad(scene, ev.tk, info.dO, Math.ceil(hpD0 / 10), 1);
    B.squads = [A, Dq];
    hud = document.getElementById('battle'); hud.innerHTML = ''; hud.hidden = false;
    const U = CORE.D.UNITS, eA = hudBox(-1, U[ev.k].name, Math.ceil(hpA0 / 10), info.aO), eD = hudBox(1, U[ev.tk].name, Math.ceil(hpD0 / 10), info.dO);
    FX.clear(); FX.attach(scene);
    shoot(A, Dq, weaponKind(ev.k, ev.w), -1, .35, () => impact(Dq, ev.hp, eD, hpD0, 1));
    let end = 1.5;
    if (ev.counter) { shoot(Dq, A, weaponKind(ev.tk, ev.counter.w), 1, 1.25, () => impact(A, ev.counter.hp, eA, hpA0, -1)); end = 2.4; }
    tl.push({ at: end, f: () => B.skip() });
    tl.sort((a, b) => a.at - b.at);
  });
  B.skip = () => {
    if (!B.active) return; B.active = false;
    document.getElementById('battle').hidden = true; FX.clear(); FX.attach(boardScene);
    scene.traverse(obj => { if (obj.geometry) obj.geometry.dispose(); });
    const d = done; done = null; d && d();
  };
  B.update = dt => {
    if (!B.active) return;
    t += dt;
    while (tl.length && tl[0].at <= t) { tl.shift().f(); if (!B.active) return; tl.sort((a, b) => a.at - b.at); }
    for (let i = B.shots.length - 1; i >= 0; i--) {
      const s = B.shots[i]; s.t += dt; const k = Math.min(1, s.t / s.dur);
      const x = s.a.x + (s.b.x - s.a.x) * k, y = s.a.y + (s.b.y - s.a.y) * k + (s.arc ? Math.sin(k * Math.PI) * 1.6 : 0), z = s.a.z + (s.b.z - s.a.z) * k;
      FX.emit(s.kind === 'rifle' || s.kind === 'gatling' ? 'spark' : 'ember', x, y, z, 0, 0, 0, .06);
      if (s.kind === 'cannon' || s.kind === 'mortar' || s.kind === 'bomb') FX.emit('smoke', x, y, z, 0, .1, 0, .4);
      if (k >= 1) B.shots.splice(i, 1);
    }
    for (const q of B.squads) for (const u of q) {
      u.m.userData.anim(t, false);
      if (u.dead) { u.m.position.y -= dt * .9; u.m.rotation.z += dt * (u.m.rotation.y ? 1 : -1) * .6; if (u.m.position.y < -1.2) u.m.visible = u.sh.visible = false; }
    }
    FX.update(dt, cam);
  };
  B.render = () => { PIX.sideCamera(cam, 0, 1.2, ppu, TILT); PIX.render(scene, cam, { shake: FX.off }); };
  return B;
})();
