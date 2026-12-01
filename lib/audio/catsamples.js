// Nagrane kocie odgłosy (CC0, Freesound) w miejsce syntezy: MIAUS ma API MIAU z lib/audio/cats.js, nagrania zamiast syntezy w:
// MIAUS.meow({ size, mood, delay }) — size < .8 = kociak (osobne nagrania); mood angry/yell/sad = dłuższe, happy/ask = krótsze
// MIAUS.purrMeow() mruczenie, potem losowe miauknięcie (chwile szczególne) · MIAUS.dig() kawałek drapania (głównie żwirek)
// MIAUS.pee(czas) strumień · MIAUS.fart() pierd. Reszta (hiss, purr, plop…) z MIAU. Nagrania dekodują się przy pierwszym dźwięku;
// do tego czasu (i bez Web Audio) gra syntezą.
// wymaga: lib/audio/synth.js (AU), lib/audio/cats.js (MIAU), lib/audio/critters.js (SFX), lib/audio/catsamples-data.js (CAT_SAMPLES_B64)
'use strict';
const MIAUS = (() => {
  const B = {}, R = (a, b) => a + Math.random()*(b - a), pick = l => l[Math.random()*l.length | 0];
  const SHORT = 1.05, KITTEN = .8, DIG = .35, MAIN_SCRATCH = .5;   // s granica krótkie/długie miau, rozmiar kociaka, s kawałka drapania, szansa głównego
  function init() {
    if (B.meow) return;
    for (const [k, list] of Object.entries(CAT_SAMPLES_B64)) { B[k] = [];
      list.forEach((s, i) => AU.ctx.decodeAudioData(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer).then(b => { B[k][i] = b; }, () => {})); }
  }
  // zdekodowane nagrania banku (puste = synteza)
  const bank = k => { if (!AU.ctx || AU.muted()) return []; init(); return B[k].filter(Boolean); };
  // bufor b od off przez dur s (czas nagrania), z zanikami na brzegach, żeby wycinki nie trzaskały
  function play(b, o) {
    const rate = o.rate || 1, off = o.off || 0, dur = o.dur || b.duration - off, fade = o.fade || .01, vol = o.vol || 1;
    const c = AU.ctx, t = c.currentTime + (o.delay || 0), d = dur/rate, s = c.createBufferSource(), g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + fade); g.gain.setValueAtTime(vol, t + d - fade); g.gain.linearRampToValueAtTime(0, t + d);
    s.buffer = b; s.playbackRate.value = rate; s.connect(g); g.connect(AU.master); s.start(t, off, dur);
  }
  function meow(o) {
    o = o || {}; const sz = o.size || 1, kit = sz < KITTEN, l = bank(kit ? 'kitten' : 'meow');
    if (!l.length) return MIAU.meow(o);
    const long = ['angry', 'yell', 'sad'].includes(o.mood), fit = l.filter(b => (b.duration > SHORT) === long);
    play(pick(fit.length ? fit : l), { rate: (kit ? 1 : Math.min(1.2, Math.max(.8, 1/sz)))*R(.96, 1.04), vol: .8, delay: o.delay });
  }
  // krótkie mruczenie, a pod jego koniec losowe zadowolone miauknięcie
  function purrMeow() { const l = bank('purr'), b = pick(l); if (!b) return MIAU.purr(2.5); play(b, { vol: .9, fade: .25 }); meow({ mood: 'happy', delay: b.duration - .4 }); }
  function dig() {
    const l = bank('scratch'); if (!l.length) return MIAU.dig();
    const b = B.scratch[0] && Math.random() < MAIN_SCRATCH ? B.scratch[0] : pick(l);
    play(b, { off: R(0, b.duration - DIG), dur: DIG, fade: .03, rate: R(.92, 1.08), vol: .7 });
  }
  function pee(len) {
    const l = bank('pee'), d = len || 1.8; if (!l.length) return MIAU.pee(len);
    const fit = l.filter(b => b.duration >= d), b = fit.length ? pick(fit) : l.reduce((a, x) => x.duration > a.duration ? x : a), dur = Math.min(d, b.duration);
    play(b, { off: R(0, b.duration - dur), dur, fade: .12, vol: .6 });
  }
  function fart() { const l = bank('fart'); if (!l.length) return SFX.fart(); play(pick(l), { rate: R(.9, 1.1), vol: .9 }); }
  return { ...MIAU, meow, purrMeow, dig, pee, fart };
})();
