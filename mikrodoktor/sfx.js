'use strict';
// Mikro-Doktor: dźwięki placu budowy i gabinetu, syntezowane na AU (lib/audio/synth.js; kontekst zakłada critAudioInit).
// Pętle (głośność 0..1 co klatkę): DS.drill(v, opór) wiertarka budowlana, DS.brush(v) szuranie szczoteczki, DS.uv(v) brzęczenie lampy,
// DS.jack(v) młot pneumatyczny, DS.truck(v) silnik wywrotki. Jednorazowe: hammer, tink, bonk, flick, splash, pick, chunkBack, collapse,
// glop, cure, squeak, hey, slurp, thud, build, drop, candy, whistle.
const DS = (() => {
  const ok = () => AU.ctx && AU.noiseBuf && !AU.muted();
  const now = d => AU.ctx.currentTime + (d || 0);
  const R = (a, b) => a + Math.random()*(b - a);
  let L = null;
  function loops() {
    if (L || !AU.ctx || !AU.noiseBuf) return L;
    const c = AU.ctx, out = g => { g.gain.value = 0; g.connect(AU.master); return g; };
    const noise = (type, f, q) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(); s.buffer = AU.noiseBuf; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q || 1; s.connect(fl); s.start(); return fl; };
    L = {};
    // wiertarka udarowa: niski silnik (piła 58 Hz + kwadrat kwintę wyżej + rozstrojona piła oktawę wyżej → dudnienie i alikwoty) przez filtr z rezonansem,
    // udar (głębokie „tu-tu-tu” ~21 Hz jak w młocie pneumatycznym) i szum kruszonego zęba pod obciążeniem
    { const g = out(c.createGain()), am = c.createGain(), o1 = c.createOscillator(), o2 = c.createOscillator(), o3 = c.createOscillator(), lp = c.createBiquadFilter(), lfo = c.createOscillator(), lg = c.createGain(), g2 = c.createGain(), g3 = c.createGain();
      o1.type = 'sawtooth'; o2.type = 'square'; o3.type = 'sawtooth'; o1.frequency.value = 58; o2.frequency.value = 87; o3.frequency.value = 117.5; g2.gain.value = .45; g3.gain.value = .5; lp.type = 'lowpass'; lp.frequency.value = 950; lp.Q.value = 4;
      lfo.type = 'square'; lfo.frequency.value = 21; lg.gain.value = .5; am.gain.value = .5; lfo.connect(lg); lg.connect(am.gain);
      o1.connect(lp); o2.connect(g2); g2.connect(lp); o3.connect(g3); g3.connect(lp); lp.connect(am); am.connect(g);
      const n = noise('bandpass', 1100, 1.4), ng = c.createGain(), nam = c.createGain(), nl = c.createGain(); ng.gain.value = 0; nam.gain.value = .5; nl.gain.value = .5; lfo.connect(nl); nl.connect(nam.gain); n.connect(nam); nam.connect(ng); ng.connect(g);
      [o1, o2, o3, lfo].forEach(o => o.start()); L.drill = { g, o1, o2, o3, lp, lfo, ng }; }
    { const g = out(c.createGain()); noise('bandpass', 3400, .9).connect(g); L.brush = { g }; }
    { const g = out(c.createGain()), o = c.createOscillator(), o2 = c.createOscillator(); o.type = 'sine'; o.frequency.value = 118; o2.type = 'triangle'; o2.frequency.value = 1760;
      const g2 = c.createGain(); g2.gain.value = .12; o.connect(g); o2.connect(g2); g2.connect(g); o.start(); o2.start(); L.uv = { g }; }
    { const g = out(c.createGain()), am = c.createGain(), lfo = c.createOscillator(), lg = c.createGain(); am.gain.value = .5; lfo.type = 'square'; lfo.frequency.value = 17; lg.gain.value = .5;
      lfo.connect(lg); lg.connect(am.gain); noise('bandpass', 900, .8).connect(am); am.connect(g); lfo.start(); L.jack = { g }; }
    { const g = out(c.createGain()), o = c.createOscillator(), lp = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 52; lp.type = 'lowpass'; lp.frequency.value = 380; o.connect(lp); lp.connect(g); o.start(); L.truck = { g, o }; }
    return L;
  }
  const level = (node, v, k) => { if (!AU.ctx) return; node.gain.setTargetAtTime(AU.muted() ? 0 : v, AU.ctx.currentTime, k || .05); };
  // dźwięk jednorazowy: tone/burst z lib/audio/synth.js
  const T1 = (...a) => { if (ok()) tone(...a); }, B1 = (...a) => { if (ok()) burst(...a); };
  return {
    drill(v, load) { const l = loops(); if (!l) return; const d = l.drill, t = AU.ctx.currentTime, f = 58 - load*12 + Math.random()*2; level(d.g, v*.5);      // pod obciążeniem silnik przysiada, udar zwalnia
      d.o1.frequency.setTargetAtTime(f, t, .08); d.o2.frequency.setTargetAtTime(f*1.5, t, .08); d.o3.frequency.setTargetAtTime(f*2.025, t, .08); d.lp.frequency.setTargetAtTime(950 + load*500, t, .1);
      d.lfo.frequency.setTargetAtTime(21 - load*5, t, .1); d.ng.gain.setTargetAtTime(load*.7, t, .05); },
    brush(v) { const l = loops(); if (l) level(l.brush.g, Math.min(1, v)*.22, .03); },
    uv(v) { const l = loops(); if (l) level(l.uv.g, v*.12); },
    jack(v) { const l = loops(); if (l) level(l.jack.g, Math.min(1, v)*.2); },
    truck(v) { const l = loops(); if (l) { level(l.truck.g, Math.min(1, v)*.16); l.truck.o.frequency.setTargetAtTime(48 + v*22, AU.ctx.currentTime, .2); } },
    hammer() { B1(180, .12, .5, 0, 2, 'lowpass'); T1(420, .09, 'square', .1, 160); B1(2400, .05, .25, 0, 3); },
    tink() { T1(R(1800, 2300), .12, 'triangle', .07, R(1500, 1700)); B1(5200, .03, .08, 0, 4); },          // kilof o szkliwo
    bonk() { T1(320, .22, 'sine', .32, 90); B1(300, .1, .3, 0, 1.5, 'lowpass'); T1(900, .06, 'square', .05, 1400, .05); },
    flick() { T1(R(500, 600), .16, 'sine', .14, R(1400, 1700)); B1(2000, .08, .12, 0, 1); },
    splash() { B1(900, .35, .28, 0, .7); B1(2200, .25, .16, .05, 1); T1(300, .2, 'sine', .08, 700, .03); },
    pick() { T1(700, .07, 'square', .05, 900); },
    chunkBack() { [0, .07, .14].forEach((d, i) => T1(880*[1, 1.26, 1.5][i], .14, 'triangle', .11, 0, d)); },
    collapse() { for (let i = 0; i < 7; i++) { B1(R(300, 900), .14, .22, i*.07 + R(0, .03), 2); T1(R(250, 500), .1, 'square', .05, R(120, 200), i*.07); } },
    glop() { T1(R(180, 230), .18, 'sine', .2, R(380, 460)); B1(500, .1, .1, .02, 2, 'lowpass'); },
    cure() { [0, .08, .16, .26].forEach((d, i) => T1(1046*[1, 1.25, 1.5, 2][i], .3, 'triangle', .1, 0, d)); },
    squeak(p) { const f = R(700, 1000)*(p || 1); T1(f, .08, 'square', .05, f*1.3); T1(f*1.2, .1, 'square', .05, f*.8, .09); },
    hey() { T1(660, .12, 'square', .05, 700); T1(880, .2, 'square', .05, 860, .15); },
    ouch() { T1(900, .25, 'sawtooth', .06, 400); },
    slurp() { T1(200, .5, 'sawtooth', .07, 1200); B1(1500, .45, .15, 0, 2); },
    thud() { B1(140, .2, .4, 0, 1, 'lowpass'); },
    build() { B1(1200, .05, .18, 0, 4); T1(600, .05, 'square', .04, 500); },
    drop() { B1(400, .12, .2, 0, 1.5); T1(220, .1, 'sine', .1, 120); },
    candy() { T1(150, .5, 'sine', .3, 60); B1(200, .3, .4, 0, 1, 'lowpass'); },
    whistle() { T1(2000, .25, 'sine', .14, 2100); T1(2100, .5, 'sine', .14, 1900, .3); },
    stop() { if (!L) return; for (const k of ['drill', 'brush', 'uv', 'jack', 'truck']) level(L[k].g, 0, .03); },
  };
})();
