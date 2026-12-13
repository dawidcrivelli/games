// Muzyka Kurnika: mały sekwencer na AU (lib/audio/synth.js). Motywy jako ciągi nut ósemkowych ("G2 . D3 ." — kropka = pauza).
// MUS.play('sielanka' | 'skradanie' | 'noc' | 'akcja') — przełącza motyw od następnego taktu; MUS.stop().
// MUS.sting('fail') — puzon „wah-wah-waaah”; 'win' — fanfara; inne — krótki tusz.
// Planowanie co 100 ms z wyprzedzeniem (czas audio, nie gry) — muzyka gra też podczas pauzy logiki.
// wymaga: lib/audio/synth.js (AU), AU.ctx założony przez critAudioInit (lib/audio/critters.js)
'use strict';
const MUS = (() => {
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const hz = n => { const m = /([A-G])(#|b)?(\d)/.exec(n); return 440*2**((NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12*(+m[3] + 1) - 69)/12); };
  const seq = s => s.split(/\s+/).filter(t => t !== '|').map(t => t === '.' ? 0 : hz(t));
  // sielanka: wiejska polka, gwizdana melodia; skradanie: pizzicato na palcach; noc: celesta, tajemniczo; akcja: dęte i galop basu
  const THEMES = {
    sielanka: { bpm: 116, voice: 'whistle',
      bass: seq('G2 . D3 . G2 . D3 . | C3 . G2 . C3 . G2 . | D3 . A2 . D3 . A2 . | G2 . D3 . G2 . B2 D3'),
      mel:  seq('B4 . D5 . B4 G4 A4 B4 | C5 . E5 . D5 C5 B4 . | A4 . F#4 . A4 B4 C5 A4 | G4 . . D5 B4 . G4 .') },
    skradanie: { bpm: 138, voice: 'pizz',
      bass: seq('E2 . . E2 G2 . . G2 | A2 . . A2 A#2 . B2 . | E2 . . E2 G2 . . G2 | C3 . B2 . A#2 . A2 . | E2 . . E2 G2 . . G2 | A2 . . A2 A#2 . B2 . | C3 . C3 . B2 . B2 . | A#2 . A2 . B2 . . .'),
      mel:  seq('. B4 . . . G4 . . | . A4 . A#4 B4 . . . | . E5 . . . D5 . B4 | . C5 . B4 . A#4 . A4 | . B4 . . . G4 . . | . A4 . A#4 B4 . . . | E5 F5 E5 F5 E5 F5 E5 . | D#5 . . . B4 . . .') },
    noc: { bpm: 92, voice: 'celesta',
      bass: seq('A2 . . . E3 . . . | F2 . . . C3 . . . | D2 . . . A2 . . . | E2 . . . G#2 . B2 .'),
      mel:  seq('E5 . C5 . A4 . . . | F5 . E5 . C5 . . . | D5 . F5 . A5 . G5 F5 | E5 . . . G#4 . B4 .') },
    akcja: { bpm: 168, voice: 'brass',
      bass: seq('D2 D3 D2 D3 D2 D3 C3 D3 | A#1 A#2 A#1 A#2 C2 C3 C2 C3 | D2 D3 D2 D3 D2 D3 F3 D3 | A1 A2 A1 A2 C#2 C#3 E2 A2'),
      mel:  seq('D4 . F4 . A4 . . G4 | F4 . E4 . D4 . A3 . | D4 . F4 . A4 . D5 . | C#5 . A4 . E4 . C#4 .') },
  };
  let cur = null, next = null, step = 0, tNext = 0, timer = 0, gain = null;
  const voice = (f, t, d, type, v, lp) => { const c = AU.ctx, o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
    o.type = type; o.frequency.setValueAtTime(f, t); fl.type = 'lowpass'; fl.frequency.value = lp; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008);
    g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(fl); fl.connect(g); g.connect(gain); o.start(t); o.stop(t + d + .05); return o; };
  const tick = (t, v, f) => { const c = AU.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = AU.noiseBuf; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = 6;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .05); s.connect(fl); fl.connect(g); g.connect(gain); s.start(t, Math.random(), .08); };
  // brzmienia: bas [długość, fala, głośność, filtr], perkusja (które ósemki, głośność, barwa), melodia
  const VOX = {
    whistle: { bass: [.3, 'triangle', .22, 1200], tick: i => i % 4 === 2, tv: .09, tf: 1400,
      mel: (m, t, e) => { const o = voice(m*2, t, e*1.8, 'sine', .07, 5000); o.frequency.setValueAtTime(m*2*.97, t); o.frequency.linearRampToValueAtTime(m*2, t + .05); } },
    pizz: { bass: [.22, 'sawtooth', .22, 500], tick: i => i % 2, tv: .06, tf: 2600,
      mel: (m, t) => { voice(m, t, .16, 'triangle', .14, 3000); voice(m*2, t, .08, 'sine', .04, 4000); },
      end: (i, t) => i % 16 === 15 && voice(hz('E4'), t, .5, 'sawtooth', .03, 900) },             // „klarnet” na koniec frazy
    celesta: { bass: [.9, 'sine', .2, 600], tick: i => i % 8 === 4, tv: .035, tf: 5000,
      mel: (m, t) => { voice(m*2, t, .9, 'sine', .07, 6000); voice(m*4, t, .35, 'sine', .022, 8000); } },
    brass: { bass: [.16, 'sawtooth', .2, 700], tick: () => 1, tv: .05, tf: 2200,
      mel: (m, t, e) => { voice(m, t, e*1.6, 'square', .05, 1600); voice(m*1.5, t, e*1.6, 'square', .025, 1600); },
      end: (i, t) => i % 4 === 0 && voice(55, t, .15, 'sine', .4, 200) },                          // stopa
  };
  function schedule() {
    const c = AU.ctx; if (!c || !cur) return;
    while (tNext < c.currentTime + .25) {
      const th = THEMES[cur], vx = VOX[th.voice], i = step % th.bass.length, e = 60/th.bpm/2, t = tNext, m = th.mel[i % th.mel.length];
      if (th.bass[i]) voice(th.bass[i], t, vx.bass[0], vx.bass[1], vx.bass[2], vx.bass[3]);
      if (m) vx.mel(m, t, e);
      if (vx.tick(i)) tick(t, vx.tv, vx.tf);
      if (vx.end) vx.end(i, t);
      tNext += e; step++;
      if (next && step % 8 === 0) { cur = next; next = null; step = 0; }
    }
  }
  return {
    play(id) { if (!AU.ctx) return; if (!gain) { gain = AU.ctx.createGain(); gain.gain.value = .55; gain.connect(AU.master); }
      if (!cur) { cur = id; step = 0; tNext = AU.ctx.currentTime + .05; } else if (id !== cur) next = id; else next = null;
      if (!timer) timer = setInterval(schedule, 100); },
    stop() { clearInterval(timer); timer = 0; cur = next = null; },
    get theme() { return next || cur; },
    sting(k) { const c = AU.ctx; if (!c || !gain) return; const t = c.currentTime + .02;
      if (k === 'fail') [[311, .3], [294, .3], [277, .3], [262, 1.1]].reduce((d, [f, l]) => { const o = voice(f, t + d, l, 'sawtooth', .16, 700);
        if (l > 1) { o.frequency.setValueAtTime(f, t + d); for (let k = 0; k < 8; k++) o.frequency.linearRampToValueAtTime(f*(k % 2 ? .97 : 1.01), t + d + .15 + k*.1); } return d + l*.95; }, 0);
      else if (k === 'win') [[523, .15], [523, .15], [523, .15], [659, .45], [587, .15], [659, .15], [784, .9]].reduce((d, [f, l]) => { voice(f, t + d, l*1.1, 'square', .08, 3000); voice(f/2, t + d, l, 'triangle', .1, 2000); return d + l; }, 0);
      else [523, 659, 784, 1046].forEach((f, i) => voice(f, t + i*.09, i === 3 ? .5 : .12, 'square', .07, 3000)); },
  };
})();
