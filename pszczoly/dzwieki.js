'use strict';
// Dźwięki Pszczółek (syntezowane): DZ.init() po pierwszym dotknięciu; DZ.buzz(głośność, wysokość) — ciągłe bzyczenie co klatkę;
// DZ.note(i) — dzwoneczek z gamy (taniec, zbieranie), DZ.no() — wesołe „bzz-bzz” przy pomyłce, slurp, pop, pour, honk, win, auu, gong.
// Muzyka: SONG (lib/audio/songplayer.js) — łąka: SONGS.blossom, ul: SONGS.honey.
const GAMA = [67, 69, 71, 74, 76, 79, 81, 83, 86, 88, 91];
const DZ = (() => {
  let bz = null; const f = m => 440*Math.pow(2, (m - 69)/12), ok = () => AU.ctx && !G.muted;
  function init() { critAudioInit(); if (!AU.ctx || bz) return; const c = AU.ctx, g = c.createGain(), lp = c.createBiquadFilter(), am = c.createGain(), lfo = c.createOscillator(), lg = c.createGain(); g.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 2; am.gain.value = .7; lfo.frequency.value = 23; lg.gain.value = .3; lfo.connect(lg); lg.connect(am.gain); lfo.start();
    const os = [0, 9, -7].map((d, i) => { const o = c.createOscillator(); o.type = i ? 'sawtooth' : 'triangle'; o.frequency.value = 170; o.detune.value = d*3; o.connect(lp); o.start(); return o; }); lp.connect(am); am.connect(g); g.connect(AU.master); bz = { g, lp, os };
    SONG.init(AU.ctx, AU.master, { muted: AU.muted, vol: .5 }); }
  function buzz(v, k = 1) { if (!bz) return; const n = AU.ctx.currentTime; bz.g.gain.setTargetAtTime(v*.055, n, .08); for (const o of bz.os) o.frequency.setTargetAtTime(165*k, n, .07); bz.lp.frequency.setTargetAtTime(700 + 700*k*v, n, .1); }
  function note(i, v = .28) { if (!ok()) return; const m = GAMA[clamp(i, 0, GAMA.length - 1)]; tone(f(m), .9, 'sine', v); tone(f(m)*2.76, .25, 'sine', v*.18); tone(f(m)*2, .5, 'triangle', v*.2, null, .01); }
  function buz(f0, f1, d, v, del = 0) { tone(f0, d, 'sawtooth', v, f1, del); tone(f0*1.02, d, 'square', v*.35, f1, del); }
  return { init, buzz, note,
    no() { buz(150, 120, .16, .11); buz(140, 95, .24, .11, .2); }, honk() { buz(190, 300, .18, .12); buz(260, 210, .3, .12, .17); },
    slurp(k) { tone(240 + k*420, .13, 'sine', .12, 420 + k*520); if (AU.noiseBuf) burst(900 + k*900, .1, .05, 0, 5); }, pop(i = 0) { tone(320 + i*26, .11, 'sine', .26, 760 + i*40); if (AU.noiseBuf) burst(2400, .03, .07); },
    pour(k) { tone(190 + k*240, .12, 'sine', .1, 260 + k*300); }, join(i) { note(Math.min(9, i)); buz(220 + i*12, 330 + i*14, .16, .05); },
    gong() { [55, 62, 67].forEach((m, i) => tone(f(m), 1.2, 'triangle', .14, null, i*.05)); }, bad() { [57, 56, 54].forEach((m, i) => tone(f(m), .5, 'triangle', .2, null, i*.2)); buz(88, 70, .8, .1); }, auu() { tone(620, .5, 'triangle', .22, 980); tone(980, .7, 'triangle', .18, 260, .45); buz(150, 420, 1.1, .08, .2); },
    whoosh() { if (AU.noiseBuf) burst(700, .5, .2, 0, .8); tone(260, .45, 'sine', .1, 700); }, win() { [0, 2, 4, 5, 7].forEach((n, i) => { if (!ok()) return; const m = GAMA[n + 2]; tone(f(m), .8, 'triangle', .2, null, i*.11); tone(f(m + 12), .8, 'sine', .1, null, i*.11 + .02); }); } };
})();
function music(n) { if (IS_TEST || !AU.ctx) return; if (music.cur === n && SONG.playing()) return; music.cur = n; SONG.set({ progress: .3, boost: false, monster: false, boss: false }); SONG.play(SONGS[n]); }
