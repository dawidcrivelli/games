// Odgłosy kotów (syntezowane, bez plików) na wspólnym stanie AU z lib/audio/synth.js:
// MIAU.meow({ size, mood, len }) — miauczenie: size 1 = dorosły, .6 = kociak (wyżej), 1.3 = grubas (niżej);
//   mood: 'ask' (pytające „miau?”), 'angry' (długie „MIAAAU!”), 'happy' (krótkie „mrrau”), 'sad' (płaczliwe), 'yell' (wrzask w kolejce)
// MIAU.hiss() syk · MIAU.growl() warczenie · MIAU.purr(czas) mruczenie · MIAU.trill() „mrrr?” · MIAU.pee(czas) „psssss”
// MIAU.plop(duża) plum kupki · MIAU.dig() grzebanie w żwirku · MIAU.chatter() „kekeke” na widok lasera.
// Samogłoski jak w lib/audio/critters.js: piła przez filtry formantów, które przesuwają się m → i → a → u („mi-a-u”).
// wymaga: lib/audio/synth.js (AU: ctx, master, noiseBuf — zakłada je np. critAudioInit z lib/audio/critters.js)
'use strict';
const MIAU = (() => {
  const ok = () => AU.ctx && AU.noiseBuf && !AU.muted(), C = () => AU.ctx, now = d => AU.ctx.currentTime + (d || 0);
  const R = (a, b) => a + Math.random()*(b - a);
  function env(t, pts) { const g = C().createGain(); g.gain.setValueAtTime(0, t); for (const [dt, v] of pts) g.gain.linearRampToValueAtTime(v, t + dt); return g; }
  function bp(f, q) { const x = C().createBiquadFilter(); x.type = 'bandpass'; x.frequency.value = f; x.Q.value = q; return x; }
  function noise(t, dur) { const s = C().createBufferSource(); s.buffer = AU.noiseBuf; s.loop = true; s.start(t, Math.random()*1.5); s.stop(t + dur + .05); return s; }
  // formanty (F1, F2) samogłosek: m (zamknięte), i, a, u
  const VOW = { m: [300, 900], i: [380, 2300], e: [520, 1900], a: [850, 1350], u: [420, 850] };
  function vowelVoice(t, dur, f0pts, vows, vol, rough) {
    const o = C().createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0pts[0][1], t); for (const [k, f] of f0pts.slice(1)) o.frequency.linearRampToValueAtTime(f, t + k*dur);
    const vib = C().createOscillator(), vg = C().createGain(); vib.frequency.value = R(5, 7); vg.gain.value = f0pts[0][1]*.025; vib.connect(vg); vg.connect(o.frequency); vib.start(t); vib.stop(t + dur + .05);
    const out = env(t, [[.04, vol], [dur*.75, vol*.85], [dur, 0]]), sum = C().createGain(); sum.gain.value = 1;
    for (let k = 0; k < 2; k++) { const f = bp(VOW[vows[0][1]][k], k ? 9 : 5), g = C().createGain(); g.gain.value = k ? .7 : 1.3;
      f.frequency.setValueAtTime(VOW[vows[0][1]][k], t); for (const [at, v] of vows.slice(1)) f.frequency.linearRampToValueAtTime(VOW[v][k], t + at*dur);
      o.connect(f); f.connect(g); g.connect(sum); }
    if (rough) { const am = C().createOscillator(), ag = C().createGain(); am.frequency.value = rough; ag.gain.value = .5; am.connect(ag); ag.connect(sum.gain); am.start(t); am.stop(t + dur + .05); }
    sum.connect(out); out.connect(AU.master); o.start(t); o.stop(t + dur + .05);
  }
  function meow(o) {
    if (!ok()) return; o = o || {}; const sz = o.size || 1, md = o.mood || 'ask', t = now(o.delay), p = 1/sz*R(.92, 1.08);
    const base = 560*p;
    if (md === 'happy') return vowelVoice(t, .32*(o.len || 1), [[0, base*.9], [.4, base*1.25], [1, base*1.05]], [[0, 'm'], [.3, 'a'], [1, 'u']], .32);
    if (md === 'angry' || md === 'yell') { const d = (md === 'yell' ? 1.1 : .8)*(o.len || 1);
      return vowelVoice(t, d, [[0, base*.85], [.25, base*1.45], [.7, base*1.3], [1, base*.8]], [[0, 'm'], [.12, 'i'], [.35, 'a'], [.8, 'a'], [1, 'u']], .42, md === 'yell' ? 0 : 32); }
    if (md === 'sad') { const d = .9*(o.len || 1); return vowelVoice(t, d, [[0, base*1.15], [.3, base*1.35], [1, base*.75]], [[0, 'm'], [.2, 'e'], [.6, 'a'], [1, 'u']], .3); }
    const d = .5*(o.len || 1);                                            // „mi-a-u?” z pytającym podbiciem
    vowelVoice(t, d, [[0, base*.9], [.35, base*1.3], [.75, base*1.1], [1, base*1.35]], [[0, 'm'], [.15, 'i'], [.45, 'a'], [1, 'u']], .34);
  }
  function hiss(len) { if (!ok()) return; const t = now(), d = len || .7, s = noise(t, d), hp = C().createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2600;
    const b = bp(5200, 1.2), g = env(t, [[.03, .55], [d*.7, .45], [d, 0]]); s.connect(hp); hp.connect(b); b.connect(g); g.connect(AU.master);
    const s2 = noise(t, .12), g2 = env(t, [[.005, .6], [.1, 0]]), b2 = bp(3000, 2); s2.connect(b2); b2.connect(g2); g2.connect(AU.master); }   // „pff!” na początku
  function growl(len) { if (!ok()) return; const t = now(), d = len || .9, o = C().createOscillator(), lp = C().createBiquadFilter(), am = C().createOscillator(), ag = C().createGain(), g = env(t, [[.08, .35], [d*.8, .3], [d, 0]]);
    o.type = 'sawtooth'; o.frequency.setValueAtTime(115, t); o.frequency.linearRampToValueAtTime(95, t + d); lp.type = 'lowpass'; lp.frequency.value = 650; lp.Q.value = 3;
    am.frequency.value = 23; ag.gain.value = .6; am.connect(ag); ag.connect(g.gain); o.connect(lp); lp.connect(g); g.connect(AU.master); o.start(t); o.stop(t + d + .05); am.start(t); am.stop(t + d + .05); }
  function purr(len) { if (!ok()) return; const t = now(), d = len || 1.6, s = noise(t, d), lp = C().createBiquadFilter(), am = C().createOscillator(), ag = C().createGain(), g = env(t, [[.2, .5], [d*.8, .45], [d, 0]]);
    lp.type = 'lowpass'; lp.frequency.value = 260; lp.Q.value = 4; am.type = 'square'; am.frequency.value = 26; ag.gain.value = .45; am.connect(ag); ag.connect(g.gain);
    s.connect(lp); lp.connect(g); g.connect(AU.master); am.start(t); am.stop(t + d + .05); }
  function trill() { if (!ok()) return; const t = now(); vowelVoice(t, .28, [[0, 620], [.5, 760], [1, 900]], [[0, 'm'], [.5, 'u'], [1, 'e']], .25, 38); }
  function pee(len) { if (!ok()) return; const t = now(), d = len || 1.8, s = noise(t, d), b = bp(2900, 1.6), g = env(t, [[.08, .32], [d*.85, .28], [d, 0]]), w = C().createOscillator(), wg = C().createGain();
    w.frequency.value = 7; wg.gain.value = 900; w.connect(wg); wg.connect(b.frequency); s.connect(b); b.connect(g); g.connect(AU.master); w.start(t); w.stop(t + d + .05);
    const s2 = noise(t, d), b2 = bp(1100, 3), g2 = env(t, [[.3, .1], [d*.9, .12], [d, 0]]); s2.connect(b2); b2.connect(g2); g2.connect(AU.master); }   // bulgotanie w żwirku
  function plop(big) { if (!ok()) return; const t = now(), o = C().createOscillator(), g = env(t, [[.008, big ? .6 : .45], [big ? .3 : .18, 0]]);
    o.frequency.setValueAtTime(big ? 300 : 460, t); o.frequency.exponentialRampToValueAtTime(big ? 70 : 120, t + (big ? .28 : .16)); o.connect(g); g.connect(AU.master); o.start(t); o.stop(t + .4);
    const s = noise(t, .1), lp = C().createBiquadFilter(), g2 = env(t, [[.004, .5], [.09, 0]]); lp.type = 'lowpass'; lp.frequency.value = 500; s.connect(lp); lp.connect(g2); g2.connect(AU.master); }
  function dig() { if (!ok()) return; const t = now(); for (let i = 0; i < 4; i++) { const tt = t + i*.07 + Math.random()*.03, s = noise(tt, .08), b = bp(R(2200, 4200), 1.2), g = env(tt, [[.004, .28], [.07, 0]]); s.connect(b); b.connect(g); g.connect(AU.master); } }
  function chatter() { if (!ok()) return; for (let i = 0; i < 5; i++) vowelVoice(now(i*.085), .07, [[0, 900], [1, 1000]], [[0, 'e'], [1, 'a']], .16); }
  return { meow, hiss, growl, purr, trill, pee, plop, dig, chatter };
})();
