'use strict';
// Poziom 1: taniec pszczół. Siostra pokazuje ruchy (strzałka + nuta), dziecko powtarza je strzałkami. Na koniec taniec zdradza kolor kwiatów.
LV.taniec = (() => {
  const TEACH = INSECTS.bee({ fur: LITE ? 4 : 13, hat: 1 }); UL.g.add(TEACH.g); TEACH.g.visible = false;
  const KR = { left: { n: 0, c: '#4ab0ff' }, up: { n: 2, c: '#ffd23f' }, right: { n: 4, c: '#ff6ab0' }, down: { n: 1, c: '#7ade5a' } }, DIR = ['left', 'up', 'right', 'down'], Y0 = .8, AT = [V3(-1.75, Y0, 1), V3(1.75, Y0, 1)];
  const dn = [{ b: TEACH, m: null }, { b: ME, m: null }]; let st = '', seq = [], i = 0, tm = 0, round = 0, rounds = 3, idle = 0, fails = 0, flower = null, fl = null, botT = 0;
  const glow = GLOW.sprite(0xffc040, 6, 0); UL.g.add(glow); const halo = [GLOW.sprite(0xffb030, 4.2, .28), GLOW.sprite(0xffb030, 4.2, .28)]; halo.forEach((h, k) => { h.position.set(AT[k].x, .5, AT[k].z - .6); h.visible = false; UL.g.add(h); });
  const beat = () => Math.max(.56, .86 - G.cyc*.05), len = () => Math.min(7, 2 + round + Math.min(3, Math.floor(G.cyc*.75)));
  function bubble(k, who) { const e = $('bubble'); if (!k) { e.hidden = true; return; } const p = toScreen(AT[who].clone().setY(3.05)); e.style.left = p.x + 'px'; e.style.top = p.y + 'px'; e.style.background = KR[k].c; e.innerHTML = ARROW[k]; e.hidden = true; void e.offsetWidth; e.hidden = false; }
  function flash(k, on) { const b = $({ left: 'pL', right: 'pR', up: 'pU', down: 'pD' }[k]); b.classList.toggle('hint', on); }
  const noHint = () => DIR.forEach(k => flash(k, false));
  function move(who, k) { dn[who].m = { k, t: 0 }; DZ.note(KR[k].n + (who ? 3 : 0)); floorWave(AT[who].x + (k === 'left' ? -1 : k === 'right' ? 1 : 0), AT[who].z, 2.6, 1); bubble(k, who); }
  function newRound() { seq = []; for (let n = 0; n < len(); n++) { let k; do k = DIR[Math.floor(Math.random()*(round === 0 && G.cyc === 0 ? 3 : 4))]; while (n > 0 && k === seq[n - 1] && Math.random() < .75); seq.push(k); } fails = 0; show(); }
  function show() { st = 'show'; i = 0; tm = .7; noHint(); say(round === 0 && !fails ? 'Patrz, jak tańczy siostra!' : 'Patrz uważnie!'); }
  function input() { st = 'input'; i = 0; idle = 0; bubble(null); say('Teraz ty! Powtórz taniec.'); halo[1].material.opacity = .8; }
  function press(k) {
    if (st !== 'input') return; idle = 0; noHint(); move(1, k);
    if (k === seq[i]) { spark(AT[1].clone().setY(1.6), 16, KR[k].c, 3, .8, 1); i++; if (i >= seq.length) { st = 'ok'; round++; goal(BEE(), round, rounds); later(.75, () => { brawo(); DZ.gong(); UL.cheer = 1; floorWave(0, 0, 9, 1.1); spark(V3(0, 2, 1), 50, '#ffc040', 5, 1.2, 1.5); }); later(2.1, () => { UL.cheer = 0; if (round >= rounds) reveal(); else newRound(); }); } }
    else { G.err++; fails++; st = 'bad'; DZ.no(); G.shake = .5; later(.5, () => { say('Bzz! Spróbujmy jeszcze raz.'); bubble(null); }); later(2, show); }
  }
  function reveal() {                            // taniec ósemka i kwiat w kolorze na dziś
    st = 'reveal'; tm = 0; bubble(null); pads(false); const K = KOL[G.color]; flower = new T.Group(); const m = new T.Mesh(FLOWERS.head(K.kind, K.hex, 1), FLOWERS.mat); m.rotation.x = 1.05; flower.add(m); flower.position.set(0, 2.6, .4); flower.scale.setScalar(.01); UL.g.add(flower); fl = m; glow.material.color.set(K.hex); DZ.win(); say(`Dziś lecimy szukać ${K.gen} kwiatów!`, { ms: 5 });
    later(5.2, () => finish(G.err <= 1 ? 3 : G.err <= 3 ? 2 : 1));
  }
  return {
    start() { wejdz('ul'); music('honey'); pads(true, false); round = 0; rounds = 3; st = 'wait'; dn[0].m = dn[1].m = null; BODIES.length = 0; TEACH.g.visible = true; halo.forEach(h => { h.visible = true; h.material.opacity = .28; }); ME.g.visible = true; ME.g.scale.setScalar(1.15); TEACH.g.scale.setScalar(1.15); INSECTS.trunk(ME, 0); ME.pollen.value = 0; TEACH.pollen.value = .35;
      CAM.fov = 42; camTo(V3(0, 3.1, 8.7), V3(0, 1.65, 0), 3); goal(BEE(), 0, rounds); body(TEACH.g.position, .85, { fix: 1 }); body(ME.g.position, .85); say('Siostra zna drogę do kwiatów. Pokaże ci ją tańcem!', { ms: 4 }); later(4.2, newRound); },
    stop() { TEACH.g.visible = false; halo.forEach(h => h.visible = false); glow.material.opacity = 0; bubble(null); noHint(); if (flower) { UL.g.remove(flower); fl.geometry.dispose(); flower = null; } },
    press,
    update(dt) {
      if (st === 'show') { tm -= dt; if (tm <= 0) { if (i < seq.length) { noHint(); move(0, seq[i]); flash(seq[i], true); i++; tm = beat(); } else { noHint(); input(); } } }
      if (st === 'input') { idle += dt; if (idle > (fails > 1 ? .9 : 5)) flash(seq[i], true); }
      halo[1].material.opacity += ((st === 'input' ? .7 : .25) - halo[1].material.opacity)*dt*4; halo[0].material.opacity += ((st === 'show' ? .7 : .25) - halo[0].material.opacity)*dt*4;
      dn.forEach((d, w) => { const g = d.b.g; let x = 0, y = 0, yaw = w ? -.16 : .16, roll = 0, wag = 0, fly = 0, nod = 0;
        if (d.m) { const M0 = d.m; M0.t += dt/.68; const q = Math.min(1, M0.t), s = Math.sin(q*PI); if (M0.k === 'left' || M0.k === 'right') { const e = M0.k === 'left' ? -1 : 1; x = e*.8*s; y = Math.abs(Math.sin(q*TAU))*.28; roll = -e*.38*s; yaw += e*.5*s; } else if (M0.k === 'up') { y = 1.25*s; yaw += TAU*(q*q*(3 - 2*q)); fly = s; } else { const k = Math.min(1, s*2.1); yaw += PI*k*.86; wag = Math.sin(q*34)*.75*k; nod = .1; } if (M0.t >= 1) d.m = null; }
        else { y = Math.abs(Math.sin(G.t*3.9 + w))*.07; roll = Math.sin(G.t*1.95 + w)*.05; }
        if (st === 'reveal') { const a = G.t*2.2 + w*PI; x = Math.sin(a)*.8*(w ? 1 : -1)*.5; y = .3 + Math.sin(a*2)*.25; wag = Math.sin(G.t*24)*.4; fly = .6; }
        g.position.set(AT[w].x + x*(w ? 1 : 1), Y0 + y, AT[w].z); g.rotation.set(0, yaw, roll); INSECTS.anim(d.b, G.t, dt, { fly, wag, nod }); });
      if (st === 'show' || st === 'input') separate();
      if (flower) { tm += dt; const k = Math.min(1, tm*1.1), e = 1 + 2.2*Math.pow(k - 1, 3) + 1.2*Math.pow(k - 1, 2); flower.scale.setScalar(Math.max(.01, 1.15*e)); flower.position.y = 3.25 + Math.sin(G.t*2)*.1; fl.rotation.y = 0; flower.rotation.z = G.t*.5; glow.position.copy(flower.position).z -= .6; glow.material.opacity = k*.75; if (Math.random() < dt*26) spark(flower.position, 1, KOL[G.color].hex, 2.2, 1.3, .6); UL.cheer = .7; }
      DZ.buzz(dn[1].m ? .6 : .12, dn[1].m ? 1.3 : 1);
    },
    bot(dt) { if (st !== 'input') { botT = .5; return; } if ((botT -= dt) <= 0) { botT = .5; press(seq[i]); } },
    get st() { return st; }, get next() { return seq[i]; }
  };
})();
