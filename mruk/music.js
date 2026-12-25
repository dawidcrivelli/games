// Muzyka świąteczna gry: własne melodie (dzwonki, pizzicato, bas, janczary). Im mniej świąt, tym bardziej fałszuje, zwalnia i gubi nuty.
// Mus.start(nr), Mus.stop(), Mus.mood = 1..0, Mus.tick() co klatkę. wymaga: AU (lib/audio/synth.js, ambience.js)
'use strict';
const Mus = (() => {
  // melodia: takty po 8 ósemek (albo 6 w walcu); cyfra = stopień gamy, '-' = trzymaj, '.' = pauza; litera a–g = stopień o oktawę wyżej
  const TUNES = [
    { root:62, bpm:104, n:8, ch:[0, 3, 4, 0, 5, 3, 4, 0], mel:['5.35a-5.', '6.46a---', '7.54272-', '3.13531.', 'a.65c-a.', 'b.a6464.', '5.67b.75', 'a---5.a.'] },
    { root:65, bpm:132, n:6, ch:[0, 5, 3, 4, 0, 2, 4, 0], mel:['3-5a-5', '6-a6-3', '4-6b-a', '7-5---', '5-ac-a', 'b-75-3', '4-27-5', 'a-----'] },
    { root:60, bpm:116, n:8, ch:[0, 0, 3, 4, 2, 5, 4, 0], mel:['1.3.5.31', '5.a.5.3.', '4.6.a.64', '5.4.2.7.', '7.5.3.57', 'a.6.3.6.', '7a75424.', '3.5.a---'] },
  ];
  const SC = [0, 2, 4, 5, 7, 9, 11]; let cur = null, next = 0, i = 0, bus = null, lull = false; const M = { mood:1, on:false, vol:.5 };
  const hz = (root, d) => 440*Math.pow(2, (root + SC[(d % 7 + 7) % 7] + 12*Math.floor(d/7) - 69)/12);
  function voice(f, t, len, vol, type, cents, ratio, idx) { const c = AU.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; o.detune.setValueAtTime(cents, t); if (M.mood < .6) o.detune.linearRampToValueAtTime(cents - (1 - M.mood)*70, t + len);
    if (ratio) { const m = c.createOscillator(), a = c.createGain(); m.frequency.value = f*ratio; a.gain.setValueAtTime(f*idx, t); a.gain.exponentialRampToValueAtTime(f*.02, t + len*.6); m.connect(a); a.connect(o.frequency); m.start(t); m.stop(t + len); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0006, t + len); o.connect(g); g.connect(bus); o.start(t); o.stop(t + len + .02); }
  function step(t, d) { const s = cur, bar = (i/s.n | 0) % s.ch.length, p = i % s.n, bad = 1 - M.mood, det = () => (Math.random() - .5)*bad*130, keep = () => Math.random() > bad*.5, c = s.ch[bar], ch = s.mel[bar][p];
    if (ch !== '.' && ch !== '-' && keep()) { const dg = ch >= 'a' ? ch.charCodeAt(0) - 97 + 7 : +ch - 1; voice(hz(s.root + 12, dg), t, lull ? 2.4 : 1.3, .17, 'sine', det(), 3.5, 1.1); if (!lull && M.mood > .5) voice(hz(s.root + 24, dg), t, .5, .035, 'sine', det(), 2.76, .8); }
    if (p === 0 && keep()) voice(hz(s.root - 24, c), t, .75, .28, 'triangle', det()); if (s.n === 8 && p === 4 && keep()) voice(hz(s.root - 24, c + 4), t, .6, .2, 'triangle', det());
    if (!lull && (s.n === 8 ? p % 2 === 1 : p === 2 || p === 4) && keep()) [0, 2, 4].forEach(q => voice(hz(s.root, c + q), t, .2, .05, 'triangle', det()));
    if (lull && p % 2 === 0) voice(hz(s.root - 12, c + [0, 4, 2, 4][p/2 | 0]), t, 1.2, .06, 'sine', 0);
    if (!lull && M.mood > .25 && AU.noiseBuf) burstTo(t, p % 2 ? .02 : .045); i++; }
  function burstTo(t, v) { const c = AU.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = AU.noiseBuf; f.type = 'bandpass'; f.frequency.value = 8200; f.Q.value = 2.5; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + .09); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()*1.5, .1); }
  M.start = (n, soft) => { if (!AU.ctx) return; if (!bus) { bus = AU.ctx.createGain(); bus.connect(AU.master); } bus.gain.setTargetAtTime(M.vol, AU.ctx.currentTime, .1); cur = TUNES[n % 3]; lull = !!soft; i = 0; next = AU.ctx.currentTime + .08; M.on = true; M.mood = 1; };
  M.stop = () => { M.on = false; if (bus) bus.gain.setTargetAtTime(0, AU.ctx.currentTime, .25); };
  M.tick = () => { if (!M.on || !AU.ctx || AU.ctx.state !== 'running') return; if (next < AU.ctx.currentTime - .5) next = AU.ctx.currentTime + .05; while (next < AU.ctx.currentTime + .14) { const d = 30/cur.bpm*(lull ? 1.7 : 1 + (1 - M.mood)*.35); if (M.mood > .02) step(next, d); next += d; } };
  return M;
})();
