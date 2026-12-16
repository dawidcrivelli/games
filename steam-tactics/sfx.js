// Brass & Steam Tactics — sound effects from recorded samples (Scratch sound library, lib/audio/battlesamples-data.js):
// drum cracks for gunfire, explosions, mortar whistle, Tesla thunder, engine, crank, clang, bells, fanfares.
// SFX.init() on the first tap · SFX.play(name, kind?) (kind: unit kind for 'move') · SFX.mute(bool)
// wymaga: lib/audio/synth.js (AU), lib/audio/samples.js (sampleBank), lib/audio/battlesamples-data.js (BATTLE_SAMPLES)
'use strict';
const SFX = (() => {
  let muted = false, SB = null;
  AU.muted = () => muted;
  function init() {
    if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const ctx = AU.ctx = new C();
    AU.master = ctx.createGain(); AU.master.gain.value = .8;
    const comp = ctx.createDynamicsCompressor(); AU.master.connect(comp); comp.connect(ctx.destination);
    SB = sampleBank(BATTLE_SAMPLES);
  }
  const p = (k, o) => SB.play(k, o);
  const rep = (k, n, gap, o = {}) => { for (let i = 0; i < n; i++) p(k, { ...o, delay: (o.delay || 0) + i * gap, vol: (o.vol || 1) * (1 - i * .04) }); };
  const P = {
    blip: () => p('tap'),
    select: () => p('snap'),
    cancel: () => p('tick', { rate: .8 }),
    move: k => {
      const cls = k && CORE.D.UNITS[k] ? CORE.D.UNITS[k].cls : 'veh';
      if (cls === 'inf') p('march', { vol: .8 });
      else p('engine', { rate: cls === 'air' ? 1.5 : 1, vol: cls === 'air' ? .6 : .8 });
    },
    step: () => p('tick', { vol: .4 }),
    rifle: () => { p('crack'); if (Math.random() < .3) p('ricochet', { delay: .08, vol: .5 }); },
    gatling: () => rep('rattat', 7, .055),
    cannon: () => { p('thump'); p('boom', { vol: .55, rate: 1.25 }); p('crack', { vol: .5, rate: .7 }); },
    mortar: () => { p('thump', { vol: .8 }); p('shell', { delay: .15 }); },
    zap: () => { p('laser', { vol: .7 }); p('thunder', { delay: .03 }); },
    flak: () => { for (let i = 0; i < 4; i++) { p('thump', { delay: i * .1, vol: .6, rate: 1.3 }); p('crack', { delay: i * .1 + .02, vol: .5 }); } },
    bomb: () => { p('whoosh', { i: 0 }); p('boom', { delay: .3 }); },
    boom: () => { p('boom'); p('thump', { vol: .9 }); },
    hit: () => p('crunch'),
    clank: () => p('clang'),
    capture: () => p('rattle'),
    captured: () => p('bell'),
    build: () => { p('crank'); p('machine', { delay: .45 }); },
    hiss: () => p('whoosh', { i: 1, rate: .7 }),
    turn: () => p('fanfare'),
    power: () => { p('roll'); p('cymbal', { delay: 1.5 }); },
    win: () => p('triumph'),
    lose: () => p('lose'),
    crash: () => { p('whoosh', { i: 0, rate: .7 }); p('boom', { delay: .5 }); },
  };
  const play = (n, k) => { if (!muted && SB && AU.ctx && P[n]) try { P[n](k); } catch (e) { console.error('sfx', n, e); } };
  const mute = m => { muted = m; };
  return { init, play, mute, get muted() { return muted; } };
})();
