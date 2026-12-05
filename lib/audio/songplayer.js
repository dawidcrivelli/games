// Odtwarzacz piosenek z warstwami (w stylu Rez): muzyka grana na żywo syntezą Web Audio, bez plików — miękkie instrumenty
// (fortepian, harfa, kalimba, dzwonki, elektryczne pianino, wiolonczela, smyczki, bas, bicie serca), pogłos i echo.
// Muzyka słucha gry: warstwy rosną z postępem, BOOST przyspiesza i rozjaśnia, potworek ciemni i dokłada pełzającą wiolonczelę,
// szef gra pełnym składem, uderzenie na chwilę tłumi; strzał i zebrana rzecz grają nuty w rytmie i w tonacji utworu.
// Użycie: SONG.init(ctx, wyjście, { muted: () => bool, vol }) — gdy gra ma już kontekst (po pierwszym dotknięciu); SONG.play(SONGS.pulse);
//   co klatkę SONG.set({ progress: 0..1, boost, monster, boss }) i SONG.tick() (planuje 0,2 s naprzód; bez tick muzyka sama cichnie);
//   SONG.shot() / SONG.pick(n) — nuta strzału / zebranej rzeczy (n: która z rzędu — drabinka w górę); zwracają false, gdy muzyka nie gra
//   (wtedy gra puszcza swój dźwięk) · SONG.hit() · SONG.pause(on) · SONG.stop(sekundy wyciszania) · SONG.playing() · SONG.ready().
// Instrumenty z próbkami liczą się z góry po SONG.play (po kilka ms na klatkę), a utwór startuje, gdy są gotowe — bez zacięć.
// Utwór (lib/audio/songs.js): { bpm, swing, bars, dly, lead, ch: [[bas, dźwięki…], …], L: [4 × (P, t, s, g, c) => …] } — s: szesnastka w takcie,
//   g: szesnastka od początku, c: bieżący akord; P: P.note(L, inst, t, m, v, czas) (inst: piano, harp, kal, bell, rhodes, flute), P.cello(L, t, m, v, czas),
//   P.pad(L, t, nuty, czas), P.bass(t, m, v, czas), P.heart(t, s, siła), P.shaker(L, t, v), P.s16() — długość szesnastki (s).
// wymaga: nic (kontekst Web Audio i węzeł wyjścia daje gra)
'use strict';
const SONG = (() => {
  const SR = 22050;                                                          // próbki instrumentów: połowa zwykłej częstotliwości (pamięć telefonu)
  const mtof = m => 440*Math.pow(2, (m - 69)/12);
  let ac = null, opt = { muted: () => false, vol: .55 }, bus, vol, lp, rev, dlyIn, fx, monCh, noise, CH = [];
  let song = null, started = false, nextT = 0, step = 0, tf = 1, grid = [], pend = [], shotI = 0, lastShot = -1, paused = false, lv = 1;
  const st = { progress: 0, boost: false, monster: false, boss: false }, cache = new Map();
  const s16 = () => 60/(song.bpm*tf)/4, tfTarget = () => (st.boost ? 1.12 : 1)*(st.boss ? 1.05 : 1);
  const monOn = () => st.monster || st.boss, lpBase = () => monOn() ? 2600 : st.boost ? 10000 : 7500;
  const chordAt = g => song.ch[Math.floor(g/16/song.bars) % song.ch.length];

  // ---------- tor: warstwy → pogłos / echo → filtr → głośność → kompresor → wyjście gry ----------
  function init(ctx, out, o) {
    if (ac) return; ac = ctx; Object.assign(opt, o); const sr = ac.sampleRate;
    vol = ac.createGain(); vol.gain.value = opt.vol; lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7500; lp.Q.value = .5;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; bus = ac.createGain(); bus.gain.value = 0;
    bus.connect(lp); lp.connect(vol); vol.connect(comp); comp.connect(out);
    const n = Math.floor(sr*2.6), ir = ac.createBuffer(2, n, sr);
    for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let y = 0; for (let i = 0; i < n; i++) { const a = .5 - .42*i/n; y += a*((Math.random()*2 - 1) - y); d[i] = y*Math.pow(1 - i/n, 3); } }
    rev = ac.createConvolver(); rev.buffer = ir; const rg = ac.createGain(); rg.gain.value = .9; rev.connect(rg); rg.connect(bus);
    dlyIn = ac.createGain(); const dl = ac.createDelay(2), fb = ac.createGain(), fl = ac.createBiquadFilter(), dg = ac.createGain();
    fl.type = 'lowpass'; fl.frequency.value = 2400; fb.gain.value = .36; dg.gain.value = .55; dlyIn.connect(dl); dl.connect(fl); fl.connect(fb); fb.connect(dl); fl.connect(dg); dg.connect(bus); dg.connect(rev); dlyIn.dl = dl;
    noise = ac.createBuffer(1, sr, sr); const nd = noise.getChannelData(0); for (let i = 0; i < sr; i++) nd[i] = Math.random()*2 - 1;
    const mk = (pan, r, d, g0 = 1) => { const g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(), a = ac.createGain(), b = ac.createGain();
      g.gain.value = g0; if (p.pan) p.pan.value = pan; g.connect(p); p.connect(bus); p.connect(a); p.connect(b); a.gain.value = r; b.gain.value = d; a.connect(rev); b.connect(dlyIn); return g; };
    CH = [mk(0, .15, 0), mk(-.25, .22, .28), mk(.2, .4, .1), mk(.3, .35, .3)]; fx = mk(0, .3, .35, .9); monCh = mk(0, .35, .15);
  }

  // ---------- próbki instrumentów (sumy gasnących sinusów, liczone obrotem wskazu) ----------
  function partials(d, n, P) { for (const [f, a, tau] of P) { if (f > SR*.45) continue; const w = 2*Math.PI*f/SR, c = Math.cos(w), s = Math.sin(w), k = Math.exp(-1/(tau*SR)); let re = a, im = 0;
    for (let i = 0; i < n; i++) { d[i] += im; const r = (re*c - im*s)*k; im = (re*s + im*c)*k; re = r; } } }
  function attack(d, ms) { const m = Math.floor(SR*ms/1000); for (let i = 0; i < m; i++) d[i] *= i/m; }
  const MAKE = {
    // fortepian: jasny „brzdęk” (wysokie alikwoty mocne i krótkie), potem długi ciepły dźwięk struny; dwie struny na nutę, stuk młoteczka
    piano: [m => m < 55 ? 3 : 2.5, (d, n, m) => { const f = mtof(m), P = [];
      for (let k = 1; k <= 12; k++) { const fk = f*k*Math.sqrt(1 + .0004*k*k), a = Math.pow(k, -1.15)*Math.exp(-fk/5500), tau = 2.2*Math.pow(262/f, .4)/(1 + .3*(k - 1));
        P.push([fk, a*.5, tau], [fk*1.0009, a*.3, tau*1.15]); if (k <= 8) P.push([fk, a*.9, tau*.12]); }
      partials(d, n, P); attack(d, 2); let y = 0, z = 0; for (let i = 0, h = SR*.012; i < h; i++) { y += .5*((Math.random()*2 - 1) - y); z += .3*(y - z); d[i] += (y - z)*.12*Math.exp(-i/(SR*.003)); } }],
    // harfa: struna szarpnięta w 28% długości — alikwoty słabną jak 1/k², wyższe gasną szybciej (miękko)
    harp: [() => 3, (d, n, m) => { const f = mtof(m), P = [];
      for (let k = 1; k <= 12; k++) P.push([f*k, Math.abs(Math.sin(k*Math.PI*.28))/(k*k)*Math.exp(-f*k/4500), 2.4*Math.pow(262/f, .3)/(1 + .55*(k - 1))]);
      partials(d, n, P); attack(d, 3); }],
    kal: [() => 1.4, (d, n, m) => { const f = mtof(m); partials(d, n, [[f, 1, .7*Math.pow(262/f, .3)], [f*5.6, .22, .08], [f*2.01, .06, .25]]); attack(d, 2); }],
    bell: [() => 2.2, (d, n, m) => { const f = mtof(m); partials(d, n, [[f, 1, 1.6], [f*2.76, .15, .5], [f*5.4, .05, .2], [f*8.93, .015, .1]]); attack(d, 3); }]
  };
  function buf(inst, m) { const key = inst + m; let b = cache.get(key); if (b) return b; const [dur, fn] = MAKE[inst], n = Math.floor(dur(m)*SR);
    b = ac.createBuffer(1, n, SR); const d = b.getChannelData(0); fn(d, n, m); let p = 0; for (let i = 0; i < n; i++) p = Math.max(p, Math.abs(d[i])); if (p) for (let i = 0; i < n; i++) d[i] *= .9/p;
    cache.set(key, b); return b; }

  // ---------- instrumenty ----------
  function note(L, inst, t, m, v, dur = 1.6, out) {
    const ch = out || CH[L];
    if (inst === 'rhodes') { const f = mtof(m), c = ac.createOscillator(), o = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain();       // FM: ciepłe elektryczne pianino
      c.frequency.value = f; o.frequency.value = f; mg.gain.setValueAtTime(f*2, t); mg.gain.exponentialRampToValueAtTime(f*.12, t + .4); o.connect(mg); mg.connect(c.frequency); c.connect(g); g.connect(ch);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v*.8, t + .006); g.gain.setTargetAtTime(0, t + .03, dur*.45); c.start(t); o.start(t); c.stop(t + dur*3); o.stop(t + dur*3); return; }
    if (inst === 'flute') { const f = mtof(m), o = ac.createOscillator(), o2 = ac.createOscillator(), g2 = ac.createGain(), vib = ac.createOscillator(), vg = ac.createGain(), lp = ac.createBiquadFilter(), g = ac.createGain();      // flet: sinus + cicha oktawa, vibrato po chwili, dmuchnięcie szumem na początku
      o.frequency.value = f; o2.type = 'triangle'; o2.frequency.value = f*2; g2.gain.value = .12; vib.frequency.value = 4.8; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f*.007, t + .35); vib.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency);
      lp.type = 'lowpass'; lp.frequency.value = Math.min(5000, f*4); o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(ch);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .08); g.gain.setValueAtTime(v*.85, t + Math.max(.1, dur - .1)); g.gain.linearRampToValueAtTime(0, t + dur + .25);
      for (const x of [o, o2, vib]) { x.start(t); x.stop(t + dur + .3); } nz(t, 'bandpass', Math.min(6000, f*1.5), 2, v*.6, .12, ch); return; }
    const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = buf(inst, m); g.gain.value = v*(inst === 'piano' ? 1.7 : 1); src.connect(g); g.connect(ch); src.start(t);
  }
  // wiolonczela: dwie piły smyczkiem (powolny atak), vibrato po chwili, ciemny filtr, „pudło” 420 Hz; slide — półtony w górę i z powrotem
  function cello(L, t, m, v, dur, slide = 0, out) {
    const f = mtof(m), f1 = ac.createBiquadFilter(), body = ac.createBiquadFilter(), g = ac.createGain(), vib = ac.createOscillator(), vg = ac.createGain(), os = [];
    f1.type = 'lowpass'; f1.frequency.value = Math.min(1700, f*5); f1.Q.value = .6; body.type = 'peaking'; body.frequency.value = 420; body.Q.value = 1.2; body.gain.value = 5;
    vib.frequency.value = 5.2; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f*.006, t + .4); vib.connect(vg);
    for (const det of [0, 7]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.detune.value = det; o.frequency.setValueAtTime(f, t);
      if (slide) { o.frequency.linearRampToValueAtTime(f*Math.pow(2, slide/12), t + dur*.5); o.frequency.linearRampToValueAtTime(f, t + dur*.95); }
      vg.connect(o.frequency); o.connect(f1); os.push(o); }
    f1.connect(body); body.connect(g); g.connect(out || CH[L]);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .14); g.gain.setValueAtTime(v, t + Math.max(.15, dur - .1)); g.gain.linearRampToValueAtTime(0, t + dur + .35);
    for (const o of [...os, vib]) { o.start(t); o.stop(t + dur + .4); }
  }
  function pad(L, t, ms, dur) { for (const m of ms) for (const det of [-6, 6]) { const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = mtof(m); o.detune.value = det;
    f.type = 'lowpass'; f.frequency.value = 900; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.035, t + .6); g.gain.setValueAtTime(.035, t + dur - .2); g.gain.linearRampToValueAtTime(0, t + dur + 1);
    o.connect(f); f.connect(g); g.connect(CH[L]); o.start(t); o.stop(t + dur + 1.1); } }
  // bas słyszalny też w małym głośniku: trójkąt + oktawa (dół) i miękki fortepian na tej samej nucie; ton 82–165 Hz
  const bassM = m => { while (m < 40) m += 12; while (m > 52) m -= 12; return m; };
  function bass(t, m, v, d) { m = bassM(m); const f = mtof(m), o = ac.createOscillator(), o2 = ac.createOscillator(), g2 = ac.createGain(), f1 = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.value = f; o2.frequency.value = f*2; g2.gain.value = .5; f1.type = 'lowpass'; f1.frequency.value = 1100; o.connect(f1); o2.connect(g2); g2.connect(f1); f1.connect(g); g.connect(CH[0]);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + d); o.start(t); o2.start(t); o.stop(t + d + .05); o2.stop(t + d + .05);
    const src = ac.createBufferSource(), pg = ac.createGain(); src.buffer = buf('piano', m); pg.gain.setValueAtTime(v*1.5, t); pg.gain.setTargetAtTime(0, t + d*.8, .15); src.connect(pg); pg.connect(CH[0]); src.start(t); src.stop(t + d + 1); }
  function nz(t, type, f, q, v, d, ch) { const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(fl); fl.connect(g); g.connect(ch); s.start(t, Math.random()*.5); s.stop(t + d + .02); }
  // uderzenie serca: głęboki sinus + ton 2,2× wyżej + stuk szumu („tok” słychać w małym głośniku)
  function thump(t, f0, f1, v) {
    for (const [k, w, ty, d] of [[1, 1, 'sine', .22], [2.2, .55, 'triangle', .13]]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = ty; o.frequency.setValueAtTime(f0*k, t); o.frequency.exponentialRampToValueAtTime(f1*k, t + .15);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v*w, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(CH[0]); o.start(t); o.stop(t + d + .05); }
    nz(t, 'bandpass', 260, 1.2, v*1.4, .08, CH[0]); nz(t, 'bandpass', 640, 1.6, v*1.1, .05, CH[0]); }
  // serce „lub-dub” co pół taktu
  function heart(t, s, k = 1) { if (s === 0 || s === 8) thump(t, 62, 40, .6*k); if (s === 2 || s === 10) thump(t, 55, 36, .36*k); }
  const shaker = (L, t, v) => nz(t, 'highpass', 6500, .7, v, .05, CH[L]);
  const P = { note, cello, pad, bass, heart, shaker, s16: () => s16() };
  // potworek: wiolonczela nisko pełznie o pół tonu, pod spodem cichy „bum” kalimby o pół tonu za wysoko
  function monster(t, s, c) { if (s === 0) cello(0, t, c[0] + 12, .1, 15*s16(), 1, monCh); if (s === 6 || s === 14) note(0, 'kal', t, c[0] + 13, .3, 1, monCh); }

  // ---------- przygotowanie: suchy przebieg utworu zbiera nuty z próbkami, liczone potem po kilka ms na klatkę ----------
  function plan(S) { const need = new Set(), add = (i, m) => { if (MAKE[i]) need.add(i + ':' + m); };
    const D = { note: (L, i, t, m) => add(i, m), cello() {}, pad() {}, bass: (t, m) => add('piano', bassM(m)), heart() {}, shaker() {}, s16: () => .1 };
    const cyc = S.ch.length*S.bars*16*4, keep = song; song = S;
    for (let g = 0; g < cyc; g++) { const c = chordAt(g); for (const f of S.L) f(D, 0, g % 16, g, c); if (g % 16 === 0) add('kal', c[0] + 13);
      for (const m of c.slice(1)) { add(S.lead, m + 12); add('bell', m + 24); add('bell', m + 12); } }
    song = keep; return [...need]; }

  // ---------- sekwencer ----------
  function stepAt(t, g) { const s = g % 16, c = chordAt(g), sw = s % 2 ? song.swing*s16() : 0; for (let L = 0; L < 4; L++) song.L[L](P, t + sw, s, g, c); if (monOn()) monster(t + sw, s, c); }
  function mix() { if (!ac) return; const n = ac.currentTime; lv = st.boss ? 4 : 1 + Math.min(3, Math.floor(st.progress*4));
    CH.forEach((g, i) => g.gain.setTargetAtTime(i < lv ? (i ? 1 : 1.8) : 0, n, .5)); lp.frequency.setTargetAtTime(lpBase(), n, .25); }
  function tick() {
    if (!ac || !song || paused) return; const now = ac.currentTime;
    if (pend.length) { const t0 = performance.now(); while (pend.length && performance.now() - t0 < 4) { const [i, m] = pend.pop().split(':'); buf(i, +m); } if (pend.length) return; }
    if (!started) { started = true; nextT = now + .1; step = 0; grid = []; bus.gain.cancelScheduledValues(now); bus.gain.setTargetAtTime(.8, now, .3); mix(); }
    if (opt.muted()) { nextT = now + .1; return; }
    if (nextT < now - .1) { const d = s16(), k = Math.ceil((now - nextT)/d); step += k; nextT += k*d; }        // po zacięciu / pauzie: dogoń bez grania zaległych nut
    while (nextT < now + .2) { tf += (tfTarget() - tf)*.12; stepAt(nextT, step); grid.push({ t: nextT, g: step }); if (grid.length > 24) grid.shift(); step++; nextT += s16(); }
    dlyIn.dl.delayTime.setTargetAtTime(Math.min(1.9, song.dly*s16()), now, .3);
  }
  function nextGrid(k) { const n = ac.currentTime + .01; for (const e of grid) if (e.t > n && e.g % k === 0) return e; let t = nextT, g = step; while (g % k) { t += s16(); g++; } return { t, g }; }
  const live = () => ac && song && started && !paused && !opt.muted();
  return {
    init, ready: () => !!ac, playing: () => !!(ac && song && !paused),
    play(S) { if (!ac) return; song = S; started = false; paused = false; tf = tfTarget(); const need = new Set(plan(S));
      for (const k of [...cache.keys()]) if (!need.has(k.replace(/^([a-z]+)/, '$1:'))) cache.delete(k);
      pend = [...need].filter(k => !cache.has(k.replace(':', ''))); },
    stop(fade = .5) { if (!ac) return; song = null; pend = []; const n = ac.currentTime; bus.gain.cancelScheduledValues(n); bus.gain.setTargetAtTime(0, n, fade/3); },
    pause(on) { if (!ac || !song) return; paused = on; const n = ac.currentTime; bus.gain.cancelScheduledValues(n); bus.gain.setTargetAtTime(on ? 0 : .8, n, .08); },
    set(o) { const was = lv, wasL = lpBase(); Object.assign(st, o); if (!ac) return; const l = st.boss ? 4 : 1 + Math.min(3, Math.floor(st.progress*4)); if (l !== was || lpBase() !== wasL) mix(); },
    tick,
    shot() { if (!live()) return false; const e = nextGrid(1); if (e.g === lastShot) return true; lastShot = e.g; const tones = chordAt(e.g).slice(1);
      note(0, song.lead, e.t, tones[shotI++ % tones.length] + 12, .4, 1, fx); return true; },
    pick(n = 0) { if (!live()) return false; const e = nextGrid(1), tones = chordAt(e.g).slice(1, 4), k = Math.min(n, 8); note(0, 'bell', e.t, tones[k % 3] + 12*(1 + (k/3 | 0) % 2), .22, 1, fx); return true; },
    hit() { if (!live()) return; const n = ac.currentTime; lp.frequency.cancelScheduledValues(n); lp.frequency.setValueAtTime(lp.frequency.value, n); lp.frequency.setTargetAtTime(380, n, .03); lp.frequency.setTargetAtTime(lpBase(), n + .3, .3); }
  };
})();
