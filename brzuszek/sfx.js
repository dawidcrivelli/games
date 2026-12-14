'use strict';
// Mikro-Doktor: Brzuszek — dźwięki (syntezowane na AU z lib/audio/synth.js; kontekst zakłada critAudioInit z lib/audio/critters.js).
// BZ.engine(v) — szum śruby łodzi (0..1, co klatkę) · BZ.ambient(on, brzuch) — bicie serca (gdy nie gra muzyka — wtedy serce bije w niej) i burczenie w brzuchu w tle.
// Jednorazowe: shot, laser, hit, pop(wysokość), splat, ding(seria), power, bump, gulp, squish, roar, splash, flush, win, ojej, slurp, sizzle, crack,
// breath(wdech?), cough, sneeze (płuca), click (puste działko), steam (przegrzanie), clank (strzał w tarczę), boing (unik skoczka).
// Pierdy i beknięcia: SFX.fart / SFX.burp (lib/audio/critters.js).
const BZ = (() => {
  const ok = () => AU.ctx && AU.noiseBuf && !AU.muted(), now = d => AU.ctx.currentTime + (d || 0), R = (a, b) => a + Math.random()*(b - a);
  let L = null, amb = false, gurOn = true, beatT = 0, gurT = 2;
  function loops() {
    if (L || !AU.ctx || !AU.noiseBuf) return L; const c = AU.ctx; L = {};
    const g = c.createGain(); g.gain.value = 0; g.connect(AU.master); const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = AU.noiseBuf; s.loop = true; f.type = 'lowpass'; f.frequency.value = 300; f.Q.value = 3;
    const o = c.createOscillator(), og = c.createGain(); o.type = 'triangle'; o.frequency.value = 60; og.gain.value = .25; o.connect(og); og.connect(g); s.connect(f); f.connect(g); s.start(); o.start(); L.eng = { g, f, o };
    return L;
  }
  function env(o, g, t, a, d, v) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.001, t + a + d); o.start(t); o.stop(t + a + d + .05); }
  function noise(dur, type, f, q, vol, f2, delay) { if (!ok()) return; const c = AU.ctx, t = now(delay), s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = AU.noiseBuf;
    fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = q; s.connect(fl); fl.connect(g); g.connect(AU.master); env(s, g, t, .01, dur, vol); }
  return {
    engine(v) { const l = loops(); if (!l) return; const t = now(); l.eng.g.gain.setTargetAtTime(ok() ? .05 + v*.1 : 0, t, .15); l.eng.f.frequency.setTargetAtTime(220 + v*520, t, .2); l.eng.o.frequency.setTargetAtTime(50 + v*40, t, .2); },
    stop() { if (L) L.eng.g.gain.setTargetAtTime(0, now(), .05); amb = false; },
    ambient(on, gut = true) { amb = on; gurOn = gut; },      // gut: burczenie w brzuchu (nie w płucach)
    tick(dt) {       // tło: serce i burczenie
      if (!amb || !ok()) return; beatT -= dt; gurT -= dt;
      if (beatT <= 0 && !SONG.playing()) { beatT = .95; tone(58, .16, 'sine', .14, 40); tone(52, .14, 'sine', .1, 36, .2); }
      if (gurT <= 0 && gurOn) { gurT = R(4, 9); const d = R(.6, 1.3); noise(d, 'lowpass', R(160, 260), 8, .14, R(60, 110)); tone(R(70, 110), d, 'sawtooth', .025, R(40, 60)); }
    },
    shot() { if (!ok()) return; tone(1300, .12, 'square', .06, 380); tone(2400, .06, 'sine', .05, 900); },
    laser() { if (!ok()) return; tone(1800, .05, 'sawtooth', .03, 1500); },
    hit() { noise(.25, 'lowpass', 900, 1, .4, 150); if (ok()) tone(140, .25, 'sine', .3, 60); },
    pop(p = 1) { if (!ok()) return; tone(420*p, .14, 'sine', .22, 1100*p); noise(.12, 'bandpass', 1600*p, 2, .2); },
    splat() { noise(.3, 'lowpass', 1400, 2, .3, 200); if (ok()) tone(220, .18, 'triangle', .1, 90); },
    ding(n = 0) { if (!ok()) return; const f = 880*Math.pow(2, Math.min(n, 12)/12); tone(f, .18, 'triangle', .13); tone(f*2, .12, 'sine', .05, 0, .04); },
    power() { if (!ok()) return; [523, 659, 784, 1046].forEach((f, i) => tone(f, .2, 'triangle', .14, 0, i*.07)); },
    bump() { noise(.18, 'lowpass', 500, 2, .3, 120); if (ok()) tone(110, .15, 'sine', .25, 70); },
    gulp() { if (!ok()) return; tone(300, .25, 'sine', .25, 90); noise(.3, 'lowpass', 600, 6, .2, 150, .05); },
    // oddech (płuca): szum powietrza narasta i gaśnie; wdech — filtr w górę, wydech — w dół i ciszej
    breath(inh) { if (!ok()) return; const c = AU.ctx, t = now(), d = inh ? 2.2 : 2.4, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = AU.noiseBuf; s.loop = true;
      fl.type = 'bandpass'; fl.Q.value = 1.4; fl.frequency.setValueAtTime(inh ? 500 : 1300, t); fl.frequency.exponentialRampToValueAtTime(inh ? 1400 : 450, t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(inh ? .14 : .09, t + d*.55); g.gain.linearRampToValueAtTime(0, t + d); s.connect(fl); fl.connect(g); g.connect(AU.master); s.start(t); s.stop(t + d + .05); },
    // kaszel: dwa ostre „khe” (szum z rezonansem krtani) i niski bas
    cough() { if (!ok()) return; for (const [d, f] of [[0, 900], [.28, 760]]) { noise(.22, 'bandpass', f, 2.5, .5, f*.6, d); tone(150, .18, 'sawtooth', .07, 90, d); } },
    // kichnięcie: ostre „psi” (szum wysoko) i „uu” w dół
    sneeze() { if (!ok()) return; noise(.14, 'highpass', 3200, 1, .45); noise(.6, 'bandpass', 2400, 1.1, .6, 420, .1); tone(330, .32, 'sawtooth', .07, 140, .1); },
    squish() { noise(.5, 'bandpass', 700, 3, .3, 200); if (ok()) tone(160, .4, 'sine', .15, 80); },
    roar() { if (!ok()) return; tone(90, .9, 'sawtooth', .2, 50); noise(.9, 'lowpass', 400, 2, .3, 120); tone(140, .7, 'square', .06, 70); },
    splash() { noise(.7, 'lowpass', 3000, 1, .45, 400); },
    flush() { noise(2.6, 'bandpass', 900, 1.2, .4, 200); if (ok()) tone(200, 2.4, 'sine', .08, 70); },
    win() { if (!ok()) return; [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, .26, 'triangle', .16, 0, i*.12)); },
    ojej() { if (!ok()) return; tone(700, .15, 'triangle', .12, 500); tone(600, .25, 'triangle', .12, 380, .16); },
    slurp() { if (!ok()) return; tone(500, .3, 'sine', .1, 1500); noise(.25, 'bandpass', 1200, 4, .12, 3000); },
    sizzle() { noise(.4, 'highpass', 3000, 1, .1); },
    crack() { noise(.15, 'bandpass', 1800, 1.5, .35); if (ok()) tone(200, .12, 'square', .06, 90); },
    click() { noise(.04, 'highpass', 2500, 1, .2); },
    steam() { noise(1.1, 'highpass', 2000, .7, .25, 5000); if (ok()) tone(900, .3, 'square', .04, 300); },
    clank() { if (!ok()) return; tone(1500, .18, 'triangle', .14, 1100); tone(2300, .12, 'sine', .08, 1800); noise(.06, 'bandpass', 4000, 3, .15); },
    boing() { if (!ok()) return; tone(220, .3, 'sine', .18, 700); },
  };
})();
