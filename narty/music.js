'use strict';
// Narty — muzyczka: pogodna pętla 8 taktów (C – Am – F – G, dwa razy) — dzwoneczkowa melodia, bas „umc”, dzwonki sań, miękki pad;
// z prędkością dochodzi szybkie arpeggio. Syntezowana na AU (lib/audio/synth.js, AU.ctx / AU.master / AU.noiseBuf).
// musicStart() — po pierwszym dotknięciu (po audioInit); musicEnergy(0..1) — „napięcie” (prędkość); musicVol(0..1) — głośność (ściszanie w pauzie).
// wymaga: lib/audio/synth.js (AU)
const MUS = { on: false, t: 0, i: 0, g: null, en: 0, tgt: 0, timer: 0 }, M_STEP = .215;
const M_MEL = [[76, 0, 79, 76, 72, 0, 76, 79], [81, 0, 79, 76, 72, 0, 76, 0], [77, 0, 81, 77, 72, 0, 77, 81], [79, 0, 77, 74, 71, 0, 74, 79],
  [76, 79, 84, 79, 76, 79, 76, 72], [76, 81, 84, 81, 76, 81, 76, 72], [77, 81, 84, 81, 77, 72, 69, 72], [74, 79, 83, 79, 74, 71, 67, 0]];
const M_CH = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]], M_ROOT = [48, 45, 41, 43];
const mHz = m => 440*Math.pow(2, (m - 69)/12);
function mTone(f, t, dur, type, vol, atk = .008) {
  const c = AU.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g); g.connect(MUS.g); o.start(t); o.stop(t + dur + .05);
}
function mNoise(t, dur, vol, f, q, type) {
  const c = AU.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = AU.noiseBuf; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(fl); fl.connect(g); g.connect(MUS.g); s.start(t, Math.random()*1.5, dur + .05);
}
function musicStep(i, t) {
  const bar = (i >> 3)&7, st = i&7, ch = bar&3, m = M_MEL[bar][st], root = M_ROOT[ch];
  if (m) { mTone(mHz(m), t, .34, 'triangle', .13); mTone(mHz(m + 12), t, .2, 'sine', .045); if (bar >= 4 && (st&1)) mTone(mHz(m + 19), t + .02, .14, 'sine', .02); }
  if (st === 0 || st === 4) { mTone(mHz(root), t, .34, 'triangle', .26); const k = AU.ctx.createOscillator(), g = AU.ctx.createGain(); k.frequency.setValueAtTime(130, t); k.frequency.exponentialRampToValueAtTime(42, t + .16);
    g.gain.setValueAtTime(.3, t); g.gain.exponentialRampToValueAtTime(.001, t + .2); k.connect(g); g.connect(MUS.g); k.start(t); k.stop(t + .25); }
  if (st === 2 || st === 6) { mTone(mHz(root + 7), t, .2, 'triangle', .12); mNoise(t, .09, .1, 2400, 1.2, 'bandpass'); }
  if (st === 0) for (const n of M_CH[ch]) mTone(mHz(n), t, M_STEP*7.5, 'triangle', .03, .12);
  if (st&1) mNoise(t, .05, .045 + MUS.en*.03, 7500, 2, 'highpass');                               // dzwonki sań
  if (MUS.en > .45 && !(st&1)) mTone(mHz(M_CH[ch][(st >> 1)%3] + 24), t + M_STEP*.5, .12, 'sine', .035*MUS.en);   // arpeggio przy szybkiej jeździe
}
function musicTick() {
  const c = AU.ctx; if (!c) return; if (c.state !== 'running') { MUS.t = c.currentTime + .1; return; }
  if (MUS.t < c.currentTime - .3) MUS.t = c.currentTime + .05;
  while (MUS.t < c.currentTime + .25) { musicStep(MUS.i, MUS.t); MUS.t += M_STEP; MUS.i = (MUS.i + 1)%64; }
  MUS.en += (MUS.tgt - MUS.en)*.1;
}
function musicStart() { if (MUS.on || !AU.ctx || !AU.noiseBuf) return; MUS.on = true; MUS.g = AU.ctx.createGain(); MUS.g.gain.value = .5; MUS.g.connect(AU.master); MUS.t = AU.ctx.currentTime + .15; MUS.timer = setInterval(musicTick, 40); }
function musicEnergy(v) { MUS.tgt = v; }
function musicVol(v) { if (MUS.g) MUS.g.gain.setTargetAtTime(.5*v, AU.ctx.currentTime, .15); }
