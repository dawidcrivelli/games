// Silnik „Szybciej, wielbłądy!”: wyścig, zakłady, psikusy i boty. Czysta logika, bez DOM i bez three.js (działa też w node — core.test.mjs).
// Stan S to zwykły obiekt JSON: gospodarz gry liczy WC.tick(S, dt), goście dostają jego kopie przez net.js.
// S.W — sam wyścig (wielbłądy, burza, pułapki, statystyki); WC.step(W, dt, ev) liczy go także „na brudno” w próbnych przebiegach,
// z których biorą się kursy (WC.odds): kurs = ,97 / prawdopodobieństwo. Próbne przebiegi nie znają formy dnia — to przewaga gracza, który patrzy albo kupi szept.
// Polecenia graczy: WC.cmd(S, gracz, { c: 'bet' | 'sell' | 'prank' | 'tip' | 'ready' | 'emote', … }) → { ok } albo { err: 'tekst' }.
// wymaga: nic
'use strict';
const WC = (() => {
  const N = 6, CRAZY = 6, LAP = 720, STAGES = 3, HALF_W = 6.2, HID = [.35, .65], OASIS = .84, BUSH = [.1, .24], MAXP = 6;
  const V0 = 5.75, INTRO = 20, PAY = 18, FIN = 5, START = 100, POCKET = 20, TOKENS = 3, TIP = 8;
  const CAMELS = [
    { n: 'Zdzich', full: 'Garbaty Zdzich', acc: 'Zdzicha', dat: 'Zdzichowi', f: 0, col: '#e0322c', sp: 1, spr: 1, lazy: 1, jump: 1, d: 'Solidny jak piramida. I mniej więcej tak szybki.' },
    { n: 'Halina', full: 'Pani Halina', acc: 'Halinę', dat: 'Halinie', f: 1, col: '#f067ae', sp: 1.012, spr: .7, lazy: .75, jump: .7, d: 'Biegnie równo, bo zostawiła rosół na gazie.' },
    { n: 'Stefan', full: 'Turbo Stefan', acc: 'Stefana', dat: 'Stefanowi', f: 0, col: '#2f7df0', sp: .965, spr: 1.9, lazy: 1.25, jump: 1, d: 'Albo sprint, albo drzemka. Nic pomiędzy.' },
    { n: 'Fatima', full: 'Księżna Fatima', acc: 'Fatimę', dat: 'Fatimie', f: 1, col: '#9a4be0', sp: 1.005, spr: 1.15, lazy: 1.15, jump: .5, d: 'Nie ściga się. To inni próbują za nią nadążyć.' },
    { n: 'Janusz', full: 'Pustynny Janusz', acc: 'Janusza', dat: 'Januszowi', f: 0, col: '#f2b51d', sp: 1.008, spr: .9, lazy: 1, jump: 2.1, d: 'Po co biec, skoro można na gapę?' },
    { n: 'Błażej', full: 'Roztrzepany Błażej', acc: 'Błażeja', dat: 'Błażejowi', f: 0, col: '#1fae6a', sp: 1.022, spr: 1.2, lazy: 1.3, jump: 1.2, d: 'Najszybszy w stawce, dopóki nie zobaczy motylka.' },
    { n: 'Wstecznik', full: 'Zenek Wstecznik', acc: 'Zenka', dat: 'Zenkowi', f: 0, col: '#f4f0e6', sp: 1, spr: 0, lazy: 0, jump: 0, d: 'Biegnie w złą stronę. Od 1987 roku.' }];
  const ST = ['run', 'sprint', 'eat', 'drink', 'look', 'sit', 'spit', 'hit', 'trip', 'conf', 'love', 'dance', 'hop', 'ride', 'leap', 'nap', 'sneeze', 'fart', 'rest'];
  const SPD = { run: 1, sprint: 1.7, eat: 0, drink: 0, look: .1, sit: 0, spit: .8, hit: .2, trip: 0, conf: -.55, love: .9, dance: 0, hop: 1, ride: 0, leap: 1.75, nap: 0, sneeze: .5, fart: 1.9, rest: 0 };
  const STOP = new Set(['eat', 'drink', 'look', 'sit', 'dance', 'nap', 'trip']);
  const PRANKS = { date: { n: 'Daktyl', e: '🌴', d: 'Rzuć wielbłądowi: poczuje moc albo stanie i zje.' }, pepper: { n: 'Papryczka', e: '🌶️', d: 'Wielki sprint, a potem wielkie pragnienie.' },
    oasis: { n: 'Oaza', e: '💧', d: 'Połóż na torze: orzeźwia. Dostajesz 3 za każdego gościa.', pos: 1 }, mirage: { n: 'Fatamorgana', e: '🌀', d: 'Połóż na torze: zawraca w głowie i na torze. 3 za każdego.', pos: 1 } };
  // zakłady specjalne etapu: cam — wybór wielbłąda, inaczej tak / nie
  const PROPS = {
    out: { q: 'Kto pierwszy wyjdzie zza piramidy?', cam: 1, e: '🔺' }, sit: { q: 'Kto pierwszy klapnie i zastrajkuje?', cam: 1, e: '🪧' }, fart: { q: 'Kto pierwszy odpali turbo-pierda?', cam: 1, e: '💨' },
    spit: { q: 'Kto pierwszy plunie?', cam: 1, e: '💦' }, hop: { q: 'Kto pierwszy wskoczy na gapę?', cam: 1, e: '🐫' },
    storm: { q: 'Będzie burza piaskowa?', e: '🌪️' }, tower: { q: 'Powstanie wieża z 3 wielbłądów?', e: '🗼' }, half: { q: 'Lider z połowy toru wygra etap?', e: '🏁' },
    crazy: { q: 'Zenek kogoś porwie w złą stronę?', e: '🙃' }, hops: { q: 'Co najmniej 8 wskoków na gapę?', e: '🎫' }, gap: { q: 'Na mecie przewaga ponad 8 metrów?', e: '📏' } };
  const FLASH = { lead: { q: 'Kto będzie prowadził za 15 sekund?', cam: 1 }, sprint: { q: 'Kto następny ruszy sprintem?', cam: 1 }, change: { q: 'Lider się zmieni w 15 sekund?' }, stop: { q: 'Kto następny się zagapi lub stanie?', cam: 1 } };
  const BOTS = [['Szejk Abdul', '🧔'], ['Babcia Krysia', '👵'], ['Profesor Piach', '🧑‍🏫'], ['Kapitan Garb', '🏴‍☠️'], ['Ciotka Oaza', '💃'], ['Mumia Ryszard', '🧻'], ['Wujek Cheops', '🧙']];
  const LOOKS = ['butterfly', 'selfie', 'pyramid', 'audience', 'bird'];

  // ---------- losowość ze stanu
  const rnd = W => { W.r = W.r + 0x6D2B79F5 | 0; let t = Math.imul(W.r ^ W.r >>> 15, 1 | W.r); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0)/4294967296; };
  const rr = (W, a, b) => a + rnd(W)*(b - a), pick = (W, a) => a[rnd(W)*a.length | 0], cl = (v, a, b) => v < a ? a : v > b ? b : v;
  const mod = (a, b) => (a % b + b) % b, frac = p => mod(p, LAP)/LAP, hidden = p => { const f = frac(p); return f > HID[0] && f < HID[1]; };

  // ---------- wyścig
  const newCamel = (i, p, lat) => ({ i, p, lat, lt: lat, v: 0, s: 'rest', t: 0, d: '', on: -1, mood: 1, mt: 0, form: 1, gold: 0, curse: 0, spicy: 0, cd: 2, hc: 0, zo: 0, my: '', wt: -1 });
  function newRace(seed) {
    const W = { r: seed | 0, t: 0, stage: 0, end: LAP, cam: [], storm: 0, sc: 40, sl: 1, worm: 0, wormP: 0, wc: 60, traps: [], st: null, done: null, tid: 1 };
    for (let i = 0; i < N; i++) W.cam.push(newCamel(i, -1.2 - (i % 2)*.5, laneOf(i)));
    W.cam.push(newCamel(CRAZY, LAP*.5, 0)); stats(W); forms(W); return W;
  }
  const laneOf = i => (i - (N - 1)/2)*2.05;
  const stats = W => { W.st = { hops: 0, tower: 0, storm: 0, crazy: 0, half: -1, out: -1, sit: -1, fart: -1, spit: -1, hop: -1, gap: 0 }; };
  function forms(W) { const o = [1.045, 1.025, 1.005, .995, .975, .955]; for (let i = o.length - 1; i > 0; i--) { const j = rnd(W)*(i + 1) | 0; [o[i], o[j]] = [o[j], o[i]]; } for (let i = 0; i < N; i++) W.cam[i].form = o[i]; }
  function cloneRace(W) { const o = Object.assign({}, W); o.cam = W.cam.map(c => Object.assign({}, c)); o.traps = W.traps.map(c => Object.assign({}, c)); o.st = Object.assign({}, W.st); return o; }
  const order = W => W.cam.slice(0, N).sort((a, b) => b.p - a.p).map(c => c.i);
  const above = (W, i) => W.cam.find(c => c.on === i);
  const top = (W, c) => { let u; while ((u = above(W, c.i))) c = u; return c; };
  const level = (W, c) => { let n = 0; while (c.on >= 0) { c = W.cam[c.on]; n++; } return n; };
  const base = (W, c) => { while (c.on >= 0) c = W.cam[c.on]; return c; };
  const go = (c, s, t, d) => { c.s = s; c.t = t; c.d = d || ''; };
  // wielbłąd wiozący kogoś staje albo się potyka: pasażer zeskakuje do przodu
  function leapOff(W, c, ev) { if (c.on < 0) return; const b = base(W, c), back = b.i === CRAZY; c.on = -1; c.hc = 7; go(c, 'leap', back ? .5 : .75); c.v = back ? 2 : 11; c.lt = cl(c.lat + (rnd(W) - .5)*3, -HALF_W, HALF_W); ev && ev({ k: 'leap', c: c.i }); }
  function free(W, c, ev) { const u = above(W, c.i); if (u) leapOff(W, u, ev); }
  function act(W, c, s, t, d, ev) {
    if (STOP.has(s) || s === 'conf') free(W, c, ev);
    if (STOP.has(s) && !hidden(c.p) && s !== 'trip' && s !== 'look' && s !== 'dance') c.lt = s === 'drink' || s === 'eat' ? -HALF_W : c.lt;
    go(c, s, t, d); const q = W.st, set = (k) => { if (q[k] < 0) q[k] = c.i; };
    if (s === 'sit') set('sit'); if (s === 'fart') set('fart'); if (s === 'spit') set('spit');
    if (c.i < N) { if (s === 'sprint' || s === 'fart') W.ls = c.i; if (STOP.has(s)) W.lp = c.i; }
    ev && ev({ k: s, c: c.i, d: d || '' });
  }
  function step(W, dt, ev) {
    W.t += dt; const C = W.cam;
    let lead = -1e9; for (let i = 0; i < N; i++) if (C[i].p > lead) lead = C[i].p;
    const L0 = W.end - LAP, prog = lead - L0;
    // burza i czerw
    if (W.storm > 0) { W.storm -= dt; if (W.storm <= 0) ev && ev({ k: 'stormEnd' }); }
    else if ((W.sc -= dt) <= 0 && prog < LAP*.86) { W.sc = 3; if (rnd(W) < .038) { W.storm = rr(W, 11, 16); W.sc = 70; W.st.storm = 1; for (let i = 0; i < N; i++) C[i].sl = rr(W, .5, .85); ev && ev({ k: 'storm' }); } }
    if (W.worm > 0) W.worm -= dt;
    else if ((W.wc -= dt) <= 0) { W.wc = 4; const f = frac(lead + 14); if (rnd(W) < .05 && (f < HID[0] - .05 || f > HID[1] + .02) && f < .93 && f > .05) { W.worm = 5; W.wormP = lead + 14; W.wc = 90; ev && ev({ k: 'worm' });
      for (let i = 0; i < N; i++) { const c = C[i]; if (c.on < 0 && Math.abs(c.p - W.wormP) < 26 && !STOP.has(c.s)) { if (rnd(W) < .5) act(W, c, 'sprint', rr(W, 2, 3.5), 'worm', ev); else act(W, c, 'conf', rr(W, 1.2, 2.2), 'worm', ev); } } } }
    for (const c of C) {
      c.t -= dt; c.cd -= dt; c.hc -= dt; if (c.gold > 0) c.gold -= dt; if (c.curse > 0) c.curse -= dt; if (c.spicy > 0) { c.spicy -= dt; if (c.spicy <= 0) { c.cd = 2; act(W, c, 'drink', rr(W, 2.2, 3.6), 'spicy', ev); } }
      if (c.on >= 0) continue;
      const tr = CAMELS[c.i], hid = hidden(c.p);
      if (c.i === CRAZY) { c.v += cl(-3.6 - c.v, -4*dt, 4*dt); c.p += c.v*dt; c.s = 'run'; if (c.t <= 0) { c.t = rr(W, 3, 7); c.lt = rr(W, -4.5, 4.5); } continue; }
      // koniec czynności
      if (c.t <= 0 && c.s !== 'run') { if (c.s === 'hop') { c.s = 'run'; } else { if (c.s === 'eat' || c.s === 'drink') c.lt = rr(W, -5, 5); go(c, 'run', 0); c.cd = Math.max(c.cd, 1.6); } }
      // nastrój: wolno pływająca prędkość
      if ((c.mt -= dt) <= 0) { c.mt = rr(W, 3, 7); c.md = rr(W, .9, 1.1); if (rnd(W) < .5) c.lt = rr(W, -5.4, 5.4); }
      c.mood += ((c.md || 1) - c.mood)*Math.min(1, dt*.8);
      if (c.s === 'run' && c.cd <= 0) {
        const f = frac(c.p), q = rnd(W)/dt;       // suma częstości zdarzeń na sekundę
        let a = 0; const z = tr.lazy*(c.p === lead ? 1.5 : 1), bush = f > BUSH[0] && f < BUSH[1], oas = Math.abs(f - OASIS) < .035, fin = W.end - c.p < 45 ? .25 : 1;
        if (q < (a += .034*tr.spr*(W.end - c.p < 90 ? 1.9 : 1))) act(W, c, 'sprint', rr(W, 2.6, 5), '', ev);
        else if (q < (a += .0085)) act(W, c, 'fart', rr(W, 1.5, 2.4), '', ev);
        else if (q < (a += (bush ? .055 : .004)*z*fin)) act(W, c, 'eat', rr(W, 2.5, 5), '', ev);
        else if (q < (a += (oas ? .11 : .0)*z*fin)) act(W, c, 'drink', rr(W, 2.5, 4.5), '', ev);
        else if (q < (a += .017*z*fin)) act(W, c, 'look', rr(W, 1.6, 3.4), pick(W, LOOKS), ev);
        else if (q < (a += .0062*z*fin)) act(W, c, 'sit', rr(W, 3, 5.5), '', ev);
        else if (q < (a += .004*fin)) act(W, c, 'dance', rr(W, 2, 3.5), '', ev);
        else if (q < (a += .006)) act(W, c, 'sneeze', .9, '', ev);
        else if (q < (a += .0035*fin)) act(W, c, 'trip', 1.7, '', ev);
      }
      // prędkość
      let k = SPD[c.s]; if (c.s === 'run' || c.s === 'sprint' || c.s === 'fart' || c.s === 'love') {
        k *= tr.sp*c.form*c.mood*(1 + cl((lead - c.p)*.0075, 0, .3))*(c.gold > 0 ? 1.13 : 1)*(c.curse > 0 ? .84 : 1);
        for (let u = c; (u = above(W, u.i));) k *= .94;
        if (W.storm > 0 && !hid) k *= c.sl || .7; }
      const vt = V0*k; c.v += cl(vt - c.v, (vt < .2 ? -14 : -9)*dt, 7*dt); const p0 = c.p; c.p += c.v*dt;
      // pułapki graczy
      for (const tp of W.traps) { const a = mod(tp.p - p0, LAP); if (c.v > 0 && a <= c.p - p0 && a >= 0 && tp.u > 0) { tp.u--; ev && ev({ k: 'trap', c: c.i, d: tp.k, o: tp.o, x: tp.id }); if (tp.k === 'oasis') act(W, c, 'sprint', 2.6, 'oasis', ev); else { c.p -= .3; act(W, c, 'conf', 2.3, 'mirage', ev); } } }
      // za piramidą: tajemnica
      const h1 = hidden(c.p); if (h1 && !c.zo) { c.zo = 1; c.my = ''; const q = rnd(W);
        if (q < .1) { c.my = 'tunnel'; c.p += rr(W, 14, 26); } else if (q < .2) { c.my = 'mummy'; act(W, c, 'sprint', 4.5, 'mummy', ev); } else if (q < .3) { c.my = 'curse'; c.curse = 26; }
        else if (q < .4) { c.my = 'gold'; c.gold = 32; } else if (q < .5) { c.my = 'nap'; act(W, c, 'nap', rr(W, 3, 5), '', ev); } }
      if (!h1 && c.zo) { c.zo = 0; if (W.st.out < 0) { W.st.out = c.i; ev && ev({ k: 'firstOut', c: c.i }); } if (c.my) ev && ev({ k: 'reveal', c: c.i, d: c.my }); c.my = ''; }
    }
    // spotkania: plucie, wskok na gapę, Zenek, miłość
    for (let i = 0; i < N; i++) { const c = C[i]; if (c.on >= 0 || c.hc > 0 || above(W, i)) continue; const run = c.s === 'run' || c.s === 'sprint' || c.s === 'fart';
      if (!run) continue;
      const z = C[CRAZY], dz = Math.abs(mod(z.p - c.p + LAP/2, LAP) - LAP/2);
      if (dz < 3 && !above(W, CRAZY)) { c.hc = 6; if (rnd(W) < .08) { z.p += Math.round((c.p - z.p)/LAP)*LAP; hop(W, c, z, ev); W.st.crazy = 1; continue; } }
      for (let j = 0; j < N; j++) { if (j === i) continue; const b = C[j]; if (b.on >= 0) continue; const d = b.p - c.p; if (d < -3 || d > 4.2) continue;
        if (d > 1.2 && c.v > b.v + .15 && Math.abs(b.lat - c.lat) < 3 && !STOP.has(b.s)) { const q = rnd(W), t = top(W, b); if (q < dt*.55*CAMELS[i].jump && level(W, t) < 3) { hop(W, c, t, ev); break; } }
        if (c.s === 'run' && c.cd <= 0 && rnd(W) < dt*.022) { act(W, c, 'spit', .9, '', ev); c.wt = j; c.cd = 4; if (!STOP.has(b.s) && !above(W, j)) act(W, b, 'hit', 1.5, '' + i, ev); break; }
        if (c.s === 'run' && b.s === 'run' && rnd(W) < dt*.004) { const t = rr(W, 5, 8); act(W, c, 'love', t, '' + j, ev); act(W, b, 'love', t, '' + i, null); b.lt = c.lat > 0 ? c.lat - 1.7 : c.lat + 1.7; c.lt = c.lat; break; } } }
    // pasażerowie
    for (const c of C) if (c.on >= 0) { const b = C[c.on], l = level(W, c); const B = base(W, c); c.p = B.p + l*.03; c.lat = B.lat; c.lt = B.lt; c.v = B.v; c.zo = B.zo;
      if (c.s === 'hop' && c.t <= 0) go(c, 'ride', rr(W, 3, 8.5)); else if (c.s === 'ride' && c.t <= 0 && !above(W, c.i)) leapOff(W, c, ev); else if (c.s === 'ride' && l >= 2 && rnd(W) < dt*.05) { ev && ev({ k: 'topple', c: B.i }); topple(W, B, ev); break; } }
    separate(W, dt);
    if (W.st.half < 0 && lead > L0 + LAP*.5) W.st.half = order(W)[0];
    if (lead >= W.end && !W.done) { W.done = order(W); W.st.gap = C[W.done[0]].p - C[W.done[1]].p; }
  }
  function hop(W, c, b, ev) { c.on = b.i; go(c, 'hop', .65); W.st.hops++; if (W.st.hop < 0) W.st.hop = c.i; const l = level(W, c); if (l >= 2 && !W.st.tower) { W.st.tower = 1; ev && ev({ k: 'tower', c: c.i }); } ev && ev({ k: 'hop', c: c.i, o: b.i, x: l }); }
  function topple(W, B, ev) { const all = W.cam.filter(c => base(W, c) === B); all.forEach((c, n) => { c.on = -1; c.hc = 6; c.p = B.p + (B.i === CRAZY ? 0 : n*2.4); c.lt = cl(c.lat + (n % 2 ? 1 : -1)*1.6, -HALF_W, HALF_W); go(c, c.i === CRAZY ? 'run' : 'trip', c.i === CRAZY ? 3 : 1.7 + n*.3); c.v = 0; }); }
  // wspólna reguła kolizji: obrys wielbłąda 3,3 × 1,35 m; nachodzące rozsuwa w bok (a gdy brak miejsca — tylny zwalnia)
  const BL = 3.5, BW = 1.45;
  function separate(W, dt) {
    const C = W.cam; for (const c of C) if (c.on < 0) { c.lt = cl(c.lt, -HALF_W, HALF_W); const mv = (STOP.has(c.s) && c.s !== 'eat' && c.s !== 'drink' ? .0 : 2.4)*dt; c.lat += cl(c.lt - c.lat, -mv, mv); }
    for (let n = 0; n < 6; n++) for (let i = 0; i < C.length; i++) { const a = C[i]; if (a.on >= 0) continue;
      for (let j = i + 1; j < C.length; j++) { const b = C[j]; if (b.on >= 0) continue; let d = a.p - b.p; if (j === CRAZY) d = mod(d + LAP/2, LAP) - LAP/2; if (d > BL || d < -BL) continue;
        const x = a.lat - b.lat, o = BW - Math.abs(x); if (o <= 0) continue; const sg = x > 0 || (x === 0 && i < j) ? 1 : -1, h = o*.5 + .01;
        a.lat = cl(a.lat + sg*h, -HALF_W, HALF_W); b.lat = cl(b.lat - sg*h, -HALF_W, HALF_W);
        const r = BW - Math.abs(a.lat - b.lat); if (r > .02) { if (Math.abs(a.lat) >= HALF_W) b.lat = cl(a.lat - Math.sign(a.lat)*BW, -HALF_W, HALF_W); else a.lat = cl(b.lat - Math.sign(b.lat)*BW, -HALF_W, HALF_W); }
        if (sg*(a.lt - b.lt) < BW) { a.lt = a.lat; b.lt = b.lat; } } }
    // zostało nachodzenie (trzech obok siebie przy barierce): tylny odsuwa się do tyłu
    for (let i = 0; i < N; i++) { const a = C[i]; if (a.on >= 0) continue; for (let j = i + 1; j < N; j++) { const b = C[j]; if (b.on >= 0) continue; const d = a.p - b.p; if (d > BL || d < -BL || Math.abs(a.lat - b.lat) >= BW - .1) continue; const q = d > 0 ? b : a; q.p -= Math.min(BL - Math.abs(d), 9*dt); } }
    for (const c of C) if (c.on >= 0) { const B = base(W, c); c.lat = B.lat; c.p = B.p + level(W, c)*.03; }
  }
  // następny etap: stawka ściśnięta do 40% odstępów, ta sama kolejność
  function nextStage(W) {
    const o = W.done || order(W), p0 = W.cam[o[0]].p, e = W.end; W.stage++; W.end += LAP; W.done = null; let last = 0;
    o.forEach((i, n) => { const c = W.cam[i], g = Math.min(26, (p0 - c.p)*.4); last = n ? Math.max(last + .25, g) : 0; Object.assign(c, newCamel(i, e - 1 - last, laneOf(n % 2 ? N - 1 - (n >> 1) : n >> 1))); });
    const z = W.cam[CRAZY]; Object.assign(z, newCamel(CRAZY, e + LAP*.5, 0)); W.traps = []; W.storm = 0; W.sc = 25; W.wc = 30; W.worm = 0; stats(W); forms(W);
  }
  const startRun = W => { for (const c of W.cam) { go(c, 'run', 0); c.cd = 2 + rnd(W)*3; c.mt = 0; } };

  // ---------- kursy z próbnych przebiegów
  const DT = .2;
  function newOdds() { const a = () => new Array(N).fill(0); return { w: 0, wf: 0, win: a(), last: a(), pod: a(), fwin: a(), flast: a(), duel: [0, 0], prop: {} }; }
  const HL = 1 - 1/70, PR = 1.2;                       // pamięć ok. 70 przebiegów
  // generator: oddaje sterowanie co kilkadziesiąt kroków, żeby telefon nie gubił klatek (sampleFor)
  function* sampler(S) {
    const O = S.O, W = cloneRace(S.W); W.r = (Math.random()*4294967296) | 0; for (let i = 0; i < N; i++) W.cam[i].form = 1;
    if (S.ph === 'intro' || S.ph === 'pay') startRun(W);
    if (W.done) return; let n = 0; while (!W.done && n++ < 1600) { step(W, DT, null); if (n % 40 === 0) yield; } if (!W.done) W.done = order(W);
    if (S.O !== O || S.W.done) return;                    // w międzyczasie zaczął się nowy etap
    O.w = O.w*HL + 1; const o = W.done; for (const k of ['win', 'last', 'pod']) for (let i = 0; i < N; i++) O[k][i] *= HL;
    O.win[o[0]]++; O.last[o[N - 1]]++; for (let i = 0; i < 3; i++) O.pod[o[i]]++;
    S.duels.forEach((d, k) => { O.duel[k] = O.duel[k]*HL + (o.indexOf(d[0]) < o.indexOf(d[1]) ? 1 : 0); });
    for (const k of S.props) { const a = O.prop[k] || (O.prop[k] = PROPS[k].cam ? new Array(N).fill(0) : [0, 0]), r = propResult(W, k); for (let i = 0; i < a.length; i++) a[i] *= HL; if (r >= 0) a[r]++; }
    O.n = (O.n | 0) + 1; if (O.n % 2) return;
    while (W.stage < STAGES - 1) { nextStage(W); for (let i = 0; i < N; i++) W.cam[i].form = 1; startRun(W); n = 0; while (!W.done && n++ < 1600) { step(W, DT*1.5, null); if (n % 40 === 0) yield; } if (!W.done) W.done = order(W); }
    if (S.O !== O) return;
    O.wf = O.wf*HL + 1; for (let i = 0; i < N; i++) { O.fwin[i] *= HL; O.flast[i] *= HL; } O.fwin[W.done[0]]++; O.flast[W.done[N - 1]]++;
  }
  function sample(S) { for (const _ of sampler(S)); }
  let job = null, jobS = null;
  function sampleFor(S, ms) { const t = Date.now(); if (S.W.done || S.ph === 'end') return; do { if (!job || jobS !== S) { job = sampler(S); jobS = S; } if (job.next().done) job = null; } while (Date.now() - t < ms); }
  function propResult(W, k) { const q = W.st; if (PROPS[k].cam) return q[k]; const y = k === 'hops' ? q.hops >= 8 : k === 'gap' ? q.gap > 8 : k === 'half' ? q.half === W.done[0] : q[k] > 0; return y ? 0 : 1; }
  // wynik znany przed metą (zakład zamknięty)
  const propKnown = (W, k) => { const q = W.st; return PROPS[k].cam ? q[k] >= 0 : k === 'hops' ? q.hops >= 8 : k === 'gap' || k === 'half' ? false : q[k] > 0; };
  function prob(S, m, k, c) {
    const O = S.O; let w = O.w, x, n = N, top = 1;
    if (m === 'win' || m === 'last') x = O[m][c]; else if (m === 'pod') { x = O.pod[c]; top = 3; } else if (m === 'fwin' || m === 'flast') { x = O[m][c]; w = O.wf; }
    else if (m === 'duel') { x = c === 0 ? O.duel[k] : w - O.duel[k]; n = 2; } else if (m === 'prop') { const a = O.prop[k]; if (!a) return 0; x = a[c]; n = a.length; } else if (m === 'flash') return S.flash && S.flash.p ? S.flash.p[c] : 0;
    return (x + PR*top/n)/(w + PR);
  }
  const fmtOdds = p => { const o = .97/p; return o < 4 ? Math.round(o*10)/10 : o < 10 ? Math.round(o*2)/2 : Math.round(o); };
  // null = zakład zamknięty
  function odds(S, m, k, c) {
    if (S.ph === 'end' || S.ph === 'finish' || S.ph === 'wait') return null;
    if (m === 'flash') { const f = S.flash; if (!f || f.r !== undefined || S.W.t > f.close) return null; return Math.min(20, Math.max(1.1, fmtOdds(f.p[c]))); }
    if (S.O.w < 20 || ((m === 'fwin' || m === 'flast') && S.O.wf < 12)) return null;
    if (m === 'prop' && propKnown(S.W, k)) return null;
    const p = prob(S, m, k, c); if (p > .9) return null; return Math.min(25, Math.max(1.1, fmtOdds(p)));
  }

  // ---------- gra
  function newGame(o = {}) {
    const seed = o.seed ?? (Math.random()*1e9 | 0), S = { v: 1, seed, clk: 0, ph: 'intro', pt: o.intro ?? INTRO, W: newRace(seed), lvl: o.lvl ?? 1, players: [], bets: [], bid: 1, ev: [], en: 0, O: newOdds(), duels: [], props: [], flash: null, fc: 18, res: null, hist: [], rev: 0 };
    const B = BOTS.slice(); for (let i = B.length - 1; i > 0; i--) { const j = rnd(S.W)*(i + 1) | 0; [B[i], B[j]] = [B[j], B[i]]; }
    for (const p of o.players || [{ n: 'Ty', e: '😎' }]) S.players.push(player(p));
    while (S.players.length < (o.total ?? 4)) { const b = B.pop(); S.players.push(player({ n: b[0], e: b[1], ai: 1 })); }
    offers(S); return S;
  }
  const player = p => ({ n: p.n, e: p.e || '😎', ai: p.ai ? 1 : 0, id: p.id || '', coins: START, tok: TOKENS, tips: [], ready: 0, off: 0, th: 2 + Math.random()*4, best: 0, won: 0, lost: 0, hits: 0, gain: 0 });
  function offers(S) {
    const W = S.W, sh = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(W)*(i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const c = sh([0, 1, 2, 3, 4, 5]); S.duels = [[c[0], c[1]], [c[2], c[3]]];
    S.props = ['out', ...sh(['sit', 'fart', 'spit', 'hop']).slice(0, 1), ...sh(['storm', 'tower', 'half', 'crazy', 'hops', 'gap']).slice(0, 3)];
    S.O = newOdds(); S.flash = null; S.fc = 16 + rnd(W)*8;
  }
  const emit = S => e => { e.i = ++S.en; e.t = +S.W.t.toFixed(2); S.ev.push(e); if (S.ev.length > 60) S.ev.splice(0, 20);
    if (e.k === 'trap') { const p = S.players[e.o]; if (p) { p.coins += 3; S.rev++; } } };
  const allReady = S => { const h = S.players.filter(p => !p.ai && !p.off); return h.length && h.every(p => p.ready); };
  function tick(S, dt) {
    const E = emit(S); S.clk += dt;
    if (S.ph === 'intro' || S.ph === 'pay') { S.pt -= dt; if (allReady(S) && S.pt > 3.2) S.pt = 3.2;
      bots(S, dt);
      if (S.pt <= 0) { S.ph = 'race'; startRun(S.W); S.players.forEach(p => p.ready = 0); E({ k: 'go', x: S.W.stage }); S.rev++; } return; }
    if (S.ph === 'race') { step(S.W, dt, E); bots(S, dt); flash(S, dt, E); if (S.W.done) finish(S, E); return; }
    if (S.ph === 'finish') { S.pt -= dt;
      // po mecie jeszcze chwilę biegną (obraz), wynik już zapisany
      const d = S.W.done, e = S.W.end; S.W.done = 1; S.W.end = 1e9; step(S.W, dt*.5, null); S.W.done = d; S.W.end = e;
      if (S.pt <= 0) { if (S.W.stage >= STAGES - 1) { S.ph = 'end'; S.pt = 0; E({ k: 'end' }); } else { S.ph = 'pay'; S.pt = PAY; for (const i of d) S.W.cam[i].p = S.fp[i]; nextStage(S.W); offers(S); S.players.forEach((p, i) => { if (p.coins < POCKET || S.bets.some(b => b.pl === i && b.sg === S.W.stage - 1)) p.coins += POCKET;   // kieszonkowe dla tych, którzy obstawiali
        p.tok = TOKENS; p.tips = []; p.ready = 0; }); E({ k: 'pay' }); } S.rev++; } }
  }
  function flash(S, dt, E) {
    const f = S.flash, W = S.W;
    if (f) { if (f.r === undefined) { let r = -2; if (W.t < f.close) { W.ls = W.lp = -1; return; } if (f.k === 'sprint') { if (W.ls >= 0) r = W.ls; } else if (f.k === 'stop') { if (W.lp >= 0) r = W.lp; } if (W.t >= f.at) r = f.k === 'lead' ? order(W)[0] : f.k === 'change' ? (order(W)[0] === f.l ? 1 : 0) : -1;
        if (r !== -2) { f.r = r; f.until = W.t + 4; settle(S, b => b.m === 'flash' && b.k === f.id, b => r < 0 ? null : b.c === r); E({ k: 'flashEnd', c: PROPSCAM(f) ? r : -1, d: f.k, x: r }); S.rev++; } }
      else if (W.t > f.until) { S.flash = null; S.rev++; } return; }
    const prog = W.cam[order(W)[0]].p - (W.end - LAP);
    if ((S.fc -= dt) > 0 || prog > LAP*.72) return;
    S.fc = 14 + rnd(W)*10; const k = pick(W, Object.keys(FLASH)), n = FLASH[k].cam ? N : 2, cnt = new Array(n).fill(0), M = 90, l = order(W)[0];
    for (let q = 0; q < M; q++) { const w = cloneRace(W); w.r = Math.random()*4294967296 | 0; w.ls = w.lp = -1; for (let i = 0; i < N; i++) w.cam[i].form = 1; let t = 0, r = -1; while (t < 23 && !w.done) { step(w, .25, null); t += .25; if (t >= 8) { if (k === 'sprint' && w.ls >= 0) { r = w.ls; break; } if (k === 'stop' && w.lp >= 0) { r = w.lp; break; } } else w.ls = w.lp = -1; } if (k === 'lead') r = order(w)[0]; if (k === 'change') r = order(w)[0] === l ? 1 : 0; if (r >= 0) cnt[r]++; }
    const sum = cnt.reduce((a, b) => a + b, 0) || 1;
    S.flash = { id: 'f' + S.bid++, k, p: cnt.map(v => (v + .8)/(sum + .8*n)), close: W.t + 8, at: W.t + 23, l }; W.ls = W.lp = -1; S.flash.arm = 1; E({ k: 'flash', d: k }); S.rev++;
  }
  const PROPSCAM = f => FLASH[f.k].cam;
  function settle(S, sel, res) {
    for (const b of S.bets) { if (b.r !== undefined || !sel(b)) continue; const r = res(b), p = S.players[b.pl]; b.at = S.W.stage;
      if (r === null) { b.r = 0; b.pay = b.st; } else if (r) { b.r = 1; b.pay = Math.round(b.st*b.o); p.won += b.pay - b.st; p.hits++; p.best = Math.max(p.best, b.pay - b.st); } else { b.r = -1; b.pay = 0; p.lost += b.st; }
      p.coins += b.pay; p.gain += b.pay - b.st; }
  }
  function finish(S, E) {
    const W = S.W, o = W.done, fin = W.stage === STAGES - 1; S.players.forEach(p => p.c0 = p.coins); S.fp = {}; W.cam.forEach(c => S.fp[c.i] = c.p);
    if (S.flash && S.flash.r === undefined) { settle(S, b => b.m === 'flash', () => null); } S.flash = null;
    settle(S, b => b.m === 'win', b => b.c === o[0]); settle(S, b => b.m === 'last', b => b.c === o[N - 1]); settle(S, b => b.m === 'pod', b => o.indexOf(b.c) < 3);
    settle(S, b => b.m === 'duel', b => { const d = S.duels[b.k], a = o.indexOf(d[0]) < o.indexOf(d[1]); return b.c === 0 ? a : !a; });
    settle(S, b => b.m === 'prop', b => { const r = propResult(W, b.k); return r < 0 ? null : b.c === r; });
    if (fin) { settle(S, b => b.m === 'fwin', b => b.c === o[0]); settle(S, b => b.m === 'flast', b => b.c === o[N - 1]); }
    S.res = { stage: W.stage, order: o.slice(), gap: +W.st.gap.toFixed(1), fin, props: S.props.map(k => [k, propResult(W, k)]), duels: S.duels.map(d => o.indexOf(d[0]) < o.indexOf(d[1]) ? d[0] : d[1]) };
    S.hist.push(o.slice()); S.ph = 'finish'; S.pt = FIN; E({ k: 'finish', c: o[0], x: W.stage, d: S.res.gap < .6 ? 'photo' : '' }); S.rev++;
  }
  const open = (S, i) => S.bets.filter(b => b.pl === i && b.r === undefined);
  const secret = m => m === 'fwin' || m === 'flast';
  const value = (S, b) => { if (b.m === 'flash' || S.ph === 'finish' || S.ph === 'end') return 0; if (b.m === 'prop' && propKnown(S.W, b.k)) return 0; if (S.O.w < 20 || (secret(b.m) && S.O.wf < 12)) return 0; return Math.max(0, Math.floor(b.st*b.o*prob(S, b.m, b.k, b.c)*.88)); };
  function cmd(S, i, q) {
    const p = S.players[i]; if (!p || !q) return { err: 'Nie ma takiego gracza.' }; const W = S.W, E = emit(S), e = t => ({ err: t });
    const cam = v => Number.isInteger(v) && v >= 0 && v < N;
    if (q.c === 'bet') {
      const st = q.st | 0; if (st < 1) return e('Za mała stawka.'); if (st > p.coins) return e('Za mało monet!'); if (open(S, i).length >= 14) return e('Masz już 14 otwartych zakładów.');
      const two = q.m === 'duel' || (q.m === 'prop' && PROPS[q.k] && !PROPS[q.k].cam) || (q.m === 'flash' && S.flash && !FLASH[S.flash.k].cam);
      if (!(two ? q.s === 0 || q.s === 1 : cam(q.s))) return e('Nie ma takiego zakładu.');
      if (!['win', 'last', 'pod', 'fwin', 'flast', 'duel', 'prop', 'flash'].includes(q.m) || (q.m === 'duel' && !S.duels[q.k]) || (q.m === 'prop' && !S.props.includes(q.k)) || (q.m === 'flash' && (!S.flash || S.flash.id !== q.k))) return e('Ten zakład już nieaktualny.');
      const o = odds(S, q.m, q.k, q.s); if (!o) return e('Zakład zamknięty.');
      p.coins -= st; const b = { id: S.bid++, pl: i, m: q.m, k: q.k ?? 0, c: q.s, st, o, sg: W.stage }; if (q.m === 'duel') b.q = S.duels[q.k].slice(); S.bets.push(b); if (S.bets.length > 160) S.bets.splice(0, S.bets.length - 160); S.rev++; E({ k: 'bet', o: i, x: st, d: secret(q.m) ? '?' : q.m, c: secret(q.m) || two ? -1 : q.s }); return { ok: 1, b };
    }
    if (q.c === 'sell') { const b = S.bets.find(b => b.id === q.id && b.pl === i && b.r === undefined); if (!b) return e('Nie ma takiego zakładu.'); const v = value(S, b); if (v < 1) return e('Nikt tego teraz nie kupi.'); b.r = 2; b.pay = v; p.coins += v; p.gain += v - b.st; S.rev++; return { ok: 1, v }; }
    if (q.c === 'tip') { if (S.ph === 'finish' || S.ph === 'end') return e('Wielbłądy już dobiegły.'); if (p.coins < TIP) return e('Za mało monet!'); const a = [0, 1, 2, 3, 4, 5].filter(c => !p.tips.some(t => t[0] === c)); if (p.tips.length >= 3) return e('Poganiacz nic więcej nie powie.'); p.coins -= TIP; const c = pick(W, a); p.tips.push([c, W.cam[c].form > 1.01 ? 1 : W.cam[c].form < .99 ? -1 : 0]); S.rev++; return { ok: 1, t: p.tips[p.tips.length - 1] }; }
    if (q.c === 'prank') {
      const k = PRANKS[q.k]; if (!k) return e('Nie ma takiego psikusa.'); if (S.ph !== 'race' && !(k.pos && (S.ph === 'intro' || S.ph === 'pay'))) return e('Dopiero w czasie biegu!'); if (p.tok < 1) return e('Psikusy na ten etap zużyte.');
      if (k.pos) { const f = +q.a; if (!(f > .04 && f < .96)) return e('Za blisko mety.'); if (f > HID[0] && f < HID[1]) return e('Za piramidę nikt nie chodzi…'); if (W.traps.some(t => Math.abs(t.p/LAP - f) < .03 && t.u > 0)) return e('Tu już coś leży.'); W.traps = W.traps.filter(t => t.u > 0); W.traps.push({ id: W.tid++, k: q.k, p: f*LAP, o: i, u: 3 }); E({ k: 'place', o: i, d: q.k, x: f }); }
      else { if (!cam(q.a)) return e('Wybierz wielbłąda.'); const c = W.cam[q.a]; if (hidden(c.p)) return e('Nie widać go za piramidą!'); if (c.on >= 0 || STOP.has(c.s) || c.s === 'hop') return e('Teraz nie patrzy.');
        E({ k: 'throw', o: i, c: q.a, d: q.k }); if (q.k === 'pepper') { act(W, c, 'sprint', 4.2, 'pepper', E); c.spicy = 4.2; } else if (rnd(W) < .62) act(W, c, 'sprint', 3, 'date', E); else act(W, c, 'eat', 2.6, 'date', E); }
      p.tok--; S.rev++; return { ok: 1 };
    }
    if (q.c === 'ready') { p.ready = 1; S.rev++; return { ok: 1 }; }
    if (q.c === 'emote') { if (!(q.e >= 0 && q.e < 12)) return e('?'); E({ k: 'emote', o: i, x: q.e | 0 }); return { ok: 1 }; }
    return e('?');
  }

  // ---------- boty: liczą z kursów z szumem; trudniejsze znają formę
  function bots(S, dt) { S.players.forEach((p, i) => { if (!(p.ai || p.off) || (p.th -= dt) > 0) return; p.th = 3 + Math.random()*6; think(S, i, p); }); }
  function think(S, i, p) {
    const W = S.W, R = Math.random, mine = open(S, i);
    if (S.ph === 'race' && p.tok > 0 && R() < .14) { const w = mine.find(b => b.m === 'win' || b.m === 'fwin' || b.m === 'pod'), L = mine.find(b => b.m === 'last' || b.m === 'flast'), q = R();
      if (q < .35 && w) cmd(S, i, { c: 'prank', k: R() < .5 ? 'pepper' : 'date', a: w.c }); else { const f = frac(W.cam[order(W)[0]].p) + .04 + R()*.1; cmd(S, i, { c: 'prank', k: w && R() < .5 ? 'oasis' : L || R() < .5 ? 'mirage' : 'oasis', a: f }); } return; }
    if (R() < .05) cmd(S, i, { c: 'emote', e: R()*12 | 0 });
    if (mine.length >= 7 || p.coins < 5) return;
    const O = []; for (let n = 0; n < 8; n++) { const q = R(), c = R()*N | 0; let b;
      if (S.flash && S.flash.r === undefined && R() < .5) b = { m: 'flash', k: S.flash.id, s: FLASH[S.flash.k].cam ? c : c & 1 }; else if (q < .3) b = { m: 'win', s: c }; else if (q < .42) b = { m: 'last', s: c }; else if (q < .55) b = { m: 'pod', s: c }; else if (q < .68) b = { m: 'duel', k: c & 1, s: R()*2 | 0 }; else if (q < .84) { const k = S.props[R()*S.props.length | 0]; b = { m: 'prop', k, s: PROPS[k].cam ? c : c & 1 }; } else b = { m: R() < .6 ? 'fwin' : 'flast', s: c };
      const o = odds(S, b.m, b.k, b.s); if (!o || o > 14) continue; let e = o*prob(S, b.m, b.k, b.s)*(1 + (R() - .5)*[1.1, .6, .25][S.lvl]);
      const f = W.cam[b.s] && (b.m === 'win' || b.m === 'pod' || b.m === 'last') ? W.cam[b.s].form - 1 : 0; e *= 1 + f*(b.m === 'last' ? -1 : 1)*[0, 1.5, 6][S.lvl]; if (S.lvl === 2 && o < 1.25) e *= .8; O.push([e, b]); }
    O.sort((a, b) => b[0] - a[0]); if (!O.length || (O[0][0] < .98 && R() < .6)) return;
    const st = [5, 10, 20, 50].filter(v => v <= Math.max(5, p.coins*(.12 + R()*.22))).pop() || 5; cmd(S, i, Object.assign({ c: 'bet', st }, O[0][1]));
  }
  // ---------- sieć: migawki dla gościa i (pokój, w tym tajne zakłady zasłonięte; forma dnia nie wychodzi od gospodarza)
  const r2 = v => Math.round(v*100)/100;
  const packFast = S => ({ c: r2(S.clk), pt: r2(S.pt), t: r2(S.W.t), s: r2(S.W.storm), w: r2(S.W.worm), wp: r2(S.W.wormP), q: S.W.cam.map(c => [r2(c.p), r2(c.lat), r2(c.v), ST.indexOf(c.s), c.on, c.d, c.gold > 0 ? 1 : 0, c.curse > 0 ? 1 : 0, r2(c.t)]) });
  const packSlow = (S, i) => { const O = S.O, a = v => v.map(r2), pr = {}; for (const k in O.prop) pr[k] = a(O.prop[k]); const W = S.W;
    return { ph: S.ph, lvl: S.lvl, me: i, players: S.players.map((p, j) => ({ n: p.n, e: p.e, ai: p.ai, off: p.off, coins: p.coins, tok: p.tok, tips: i === j ? p.tips : [], ready: p.ready, best: p.best, hits: p.hits, c0: p.c0, won: p.won, lost: p.lost, gain: p.gain, id: '' })),
      bets: S.bets.filter(b => b.pl === i || b.r === undefined).slice(-90).map(b => b.pl !== i && secret(b.m) ? Object.assign({}, b, { c: -1 }) : b), O: { w: r2(O.w), wf: r2(O.wf), win: a(O.win), last: a(O.last), pod: a(O.pod), fwin: a(O.fwin), flast: a(O.flast), duel: a(O.duel), prop: pr }, duels: S.duels, props: S.props, flash: S.flash, res: S.res, hist: S.hist, bid: S.bid,
      W: { stage: W.stage, end: W.end, traps: W.traps, st: W.st, done: W.done, tid: W.tid } }; };
  function unpackFast(S, f) { S.clk = f.c; S.pt = f.pt; const W = S.W; W.t = f.t; W.storm = f.s; W.worm = f.w; W.wormP = f.wp; W.cam = f.q.map((q, i) => { const c = W.cam && W.cam[i] || newCamel(i, 0, 0); c.p = q[0]; c.lat = q[1]; c.v = q[2]; c.s = ST[q[3]]; c.on = q[4]; c.d = q[5]; c.gold = q[6]*5; c.curse = q[7]*5; c.t = q[8]; return c; }); }
  function unpackSlow(S, m) { const W = Object.assign(S.W || {}, m.W); Object.assign(S, m); S.W = W; S.ev = S.ev || []; }
  // gość przejmuje grę, gdy gospodarz zniknął: reszta graczy staje się botami
  function adopt(S, me) { const W = S.W; W.r = Math.random()*1e9 | 0; W.sc = 30; W.wc = 30; W.sl = 1; for (const c of W.cam) { c.zo = hidden(c.p) ? 1 : 0; c.lt = c.lat; } S.players.forEach((p, i) => { p.th = 3 + Math.random()*5; if (i !== me) { p.off = 0; p.ai = 1; } }); S.players[me].ai = 0; S.fc = 15; S.en = S.en || 1e6; S.rev = 0; S.O = newOdds(); S.fp = {}; W.cam.forEach(c => S.fp[c.i] = c.p); S.bets.forEach(b => { if (b.c === -1) b.c = rnd(W)*N | 0; }); return S; }
  const rank = S => S.players.map((p, i) => i).sort((a, b) => S.players[b].coins - S.players[a].coins);
  return { N, CRAZY, LAP, STAGES, HALF_W, HID, OASIS, BUSH, MAXP, START, TIP, TOKENS, POCKET, CAMELS, ST, SPD, STOP, PRANKS, PROPS, FLASH, BOTS, BL, BW, mod, frac, hidden, newRace, startRun, step, cloneRace, order, level, above, base, nextStage, sample, sampleFor, prob, odds, propKnown, newGame, player, tick, cmd, open, value, secret, rank, packFast, packSlow, unpackFast, unpackSlow, adopt };
})();
if (typeof module !== 'undefined') module.exports = WC;
