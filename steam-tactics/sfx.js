// Brass & Steam Tactics — sound effects from recorded samples. Gunfire and movement use separate layers
// (report + breech, engine + latch), so each vehicle reuses the mechanical sounds at a different speed.
// SFX.init() on the first tap · SFX.play(name, kind?, duration?) (kind: unit kind for 'move', duration: move time in s)
// SFX.mute(bool, volume?)
// wymaga: lib/audio/synth.js (AU), lib/audio/samples.js (sampleBank),
//         lib/audio/battlesamples-data.js (BATTLE_SAMPLES), lib/audio/gunsamples-data.js (GUN_SAMPLES)
'use strict';
const SFX = (() => {
  let muted = false, level = .78, SB = null;
  AU.muted = () => muted;
  function init() {
    if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const ctx = AU.ctx = new C();
    AU.master = ctx.createGain(); AU.master.gain.value = muted ? 0 : level;
    const comp = ctx.createDynamicsCompressor(); AU.master.connect(comp); comp.connect(ctx.destination);
    SB = sampleBank({ ...BATTLE_SAMPLES, ...GUN_SAMPLES });
  }
  const p = (k, o) => SB.play(k, o);
  const rep = (k, n, gap, o = {}) => { for (let i = 0; i < n; i++) p(k, { ...o, delay: (o.delay || 0) + i * gap, vol: (o.vol || 1) * (1 - i * .04) }); };
  const P = {
    blip: () => p('latch', { rate: 1.18, vol: .58 }),
    select: () => p('latch', { rate: .94 }),
    cancel: () => p('tick', { rate: .8 }),
    move: (k, duration = .74) => {
      const travel = (key, options = {}) => {
        if ((options.delay || 0) < duration) p(key, { ...options, span: duration - (options.delay || 0) });
      };
      const cls = k && CORE.D.UNITS[k] ? CORE.D.UNITS[k].cls : 'veh';
      if (cls === 'inf') travel('march', { vol: .7 });
      else if (cls === 'air') {
        travel('propeller', { rate: k === 'ornith' ? 1.3 : .73 });
        travel('whoosh', { i: 1, vol: .28 });
      } else if (k === 'scout' || k === 'tesla') {
        travel('crank', { rate: 1.26, vol: .62 }); travel('engine', { vol: .32 });
      } else {
        travel('engine', { rate: k === 'dread' ? .69 : .86, vol: .72 });
        for (let i = 0; i < 3; i++) travel('latch', { delay: i * .11, rate: .66, vol: .61 });
      }
    },
    step: () => p('tick', { vol: .4 }),
    rifle: () => { p('report', { rate: 1.13, vol: .83 }); p('breech', { delay: .20, rate: 1.24, vol: .43 }); },
    gatling: () => { rep('report', 4, .073, { rate: 1.46, vol: .60 }); p('rattle', { vol: .34 }); },
    cannon: () => { p('report', { rate: .73 }); p('boom', { delay: .026, rate: .83, vol: .76 }); p('breech', { delay: .36, rate: .75, vol: .68 }); },
    mortar: () => { p('report', { rate: .62, vol: .56 }); p('thump', { vol: .61 }); p('shell', { delay: .10, rate: 1.25, vol: .68 }); },
    zap: () => { p('laser', { rate: 1.55, vol: .6 }); p('thunder', { delay: .05, rate: 1.35, vol: .76 }); },
    flak: () => { rep('report', 3, .12, { rate: .87, vol: .77 }); rep('latch', 3, .12, { delay: .04, vol: .65 }); },
    bomb: () => p('whoosh', { i: 0, rate: .79 }),
    rocket: () => { p('whoosh', { i: 1, rate: 1.24 }); p('report', { vol: .33, rate: .67 }); },
    boom: () => { p('boom', { rate: .84 }); p('scrap', { delay: .12, rate: 1.24, vol: .61 }); },
    hit: () => { p('crunch', { vol: .67 }); p('scrap', { rate: 1.72, vol: .42 }); },
    clank: () => { p('clang', { vol: .66 }); p('breech', { delay: .08, vol: .52 }); },
    capture: () => p('rattle'),
    captured: () => p('bell'),
    build: () => { p('crank', { rate: .9 }); p('breech', { delay: .20 }); p('machine', { delay: .35, vol: .62 }); },
    hiss: () => p('whoosh', { i: 1, rate: .7 }),
    turn: () => p('fanfare'),
    power: () => { p('roll'); p('cymbal', { delay: 1.5 }); },
    win: () => p('triumph'),
    lose: () => p('lose'),
    crash: () => { p('whoosh', { i: 0, rate: .7 }); p('boom', { delay: .5 }); },
  };
  const play = (n, k, duration) => { if (!muted && SB && AU.ctx && P[n]) try { P[n](k, duration); } catch (e) { console.error('sfx', n, e); } };
  const mute = (m, volume = level) => {
    muted = m; level = volume;
    if (AU.master) AU.master.gain.setTargetAtTime(muted ? 0 : level, AU.ctx.currentTime, .008);
  };
  return { init, play, mute, get muted() { return muted; } };
})();
