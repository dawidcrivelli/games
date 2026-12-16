// Brass & Steam Tactics — sound effects synthesised with WebAudio (no samples): cannon thumps, rifle cracks, steam hiss,
// clanks, Tesla zaps, menu blips, a little fanfare. SFX.init() on the first tap · SFX.play(name) · SFX.mute(bool)
// wymaga: lib/audio/synth.js (AU, tone, burst)
'use strict';
const SFX = (() => {
  let muted = false;
  function init() {
    if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const ctx = AU.ctx = new C();
    AU.master = ctx.createGain(); AU.master.gain.value = muted ? 0 : .55;
    const comp = ctx.createDynamicsCompressor(); AU.master.connect(comp); comp.connect(ctx.destination);
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    AU.noiseBuf = nb;
  }
  const P = {
    blip: () => tone(880, .05, 'square', .08),
    select: () => { tone(660, .05, 'square', .08); tone(990, .06, 'square', .07, 0, .05); },
    cancel: () => tone(330, .08, 'square', .07, 220),
    move: () => burst(300, .18, .12, 0, 1, 'lowpass'),
    step: () => burst(900, .03, .05, 0, 3),
    rifle: () => { burst(2400, .08, .35, 0, .8); burst(700, .12, .25, .01, 1); },
    gatling: () => { for (let i = 0; i < 6; i++) burst(1800, .05, .2, i * .05, 1); },
    cannon: () => { burst(120, .5, .6, 0, .7, 'lowpass'); tone(90, .35, 'sine', .4, 40); burst(1500, .1, .2, 0, 1); },
    mortar: () => { burst(200, .3, .4, 0, 1, 'lowpass'); tone(500, .6, 'triangle', .06, 140, .1); },
    zap: () => { tone(1400, .25, 'sawtooth', .12, 200); burst(5000, .3, .2, 0, 2); },
    flak: () => { for (let i = 0; i < 4; i++) { burst(600, .12, .3, i * .09, 1); } },
    bomb: () => { tone(900, .4, 'sine', .08, 200); burst(100, .6, .6, .35, .6, 'lowpass'); },
    boom: () => { burst(80, .8, .7, 0, .5, 'lowpass'); burst(400, .4, .3, 0, 1); },
    hit: () => burst(1200, .08, .25, 0, 2),
    clank: () => { tone(1300, .06, 'square', .06); tone(1700, .05, 'square', .05, 0, .04); },
    capture: () => { [523, 659, 784].forEach((f, i) => tone(f, .1, 'square', .07, 0, i * .08)); },
    captured: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, .14, 'square', .08, 0, i * .1)); },
    build: () => { burst(500, .2, .15, 0, 2); tone(220, .15, 'square', .06, 330, .05); },
    hiss: () => burst(5000, .5, .12, 0, .6, 'highpass'),
    turn: () => { [392, 523, 659].forEach((f, i) => tone(f, .16, 'triangle', .1, 0, i * .12)); },
    power: () => { [262, 330, 392, 523, 659, 784].forEach((f, i) => tone(f, .18, 'sawtooth', .07, 0, i * .07)); burst(3000, .8, .2, .3, .5, 'highpass'); },
    win: () => { [523, 523, 659, 784, 659, 784, 1046].forEach((f, i) => tone(f, .22, 'square', .08, 0, i * .16)); },
    lose: () => { [392, 349, 311, 262].forEach((f, i) => tone(f, .3, 'triangle', .1, 0, i * .25)); },
    crash: () => { tone(600, .8, 'sawtooth', .08, 60); burst(90, .8, .6, .7, .5, 'lowpass'); },
  };
  const play = n => { if (!muted && AU.ctx && P[n]) try { P[n](); } catch (e) {} };
  const mute = m => { muted = m; if (AU.master) AU.master.gain.value = m ? 0 : .55; };
  return { init, play, mute, get muted() { return muted; } };
})();
