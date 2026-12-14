'use strict';
// Mikro-Doktor: Brzuszek — dane trasy: poziomy (odcinki przewodu pokarmowego) i mapa ciała (2D, do nakładki z kropką łodzi).
// LEVELS[i]: wygląd rury (promień, fałdy, kolory, ciecz), długość, co się pojawia (bakterie, przeszkody, witaminki), szef.
// BODY: sylwetka człowieka i narządy w układzie 100 × 170 (patrzymy na pacjenta z przodu: jego prawa strona = nasza lewa);
// ROUTE: linia trasy na mapie (usta → odbyt), routeAt(i, f) — punkt trasy poziomu i; PATHS — trasy do wyboru w menu (brzuch, pluca w lungs.js).
// wymaga: nic

// fold: 'long' (podłużne fałdy przełyku), 'rugae' (pomarszczony żołądek), 'plicae' (okrągłe fałdy jelita cienkiego), 'haustra' (garby jelita grubego)
// liquid: kolor i świecenie strumienia na dnie; fog: kolor mgły / tła; wall: kolory tkanki (jasny, ciemny, naczynia)
// mix: wagi rodzajów bakterii; every: co ile jednostek trasy następna grupa; good: udział dobrych bakterii
// chase: wielka kupa goni od tyłu (chaseAt — od jakiej części trasy, wtedy chaseSay i utwór chaseSong); song: utwór z lib/audio/songs.js (SONGS[song], muzyka poziomu); fork: złote drzwi do wyrostka (pokój bonusowy, appendix.js) — s, kąt; folds: [min, max] odstęp fałd z dziurą (obstacles.js; teraz w żadnym poziomie — nie do przejścia żyroskopem); thieves: ile złodziejek witaminek; mini: mini-szef w połowie (miniGas: bąbel gazów); boss: szef na końcu
const LEVELS = [
  { id: 'przelyk', song: 'harp', name: 'Przełyk', len: 560, R: 5.4, fold: 'long', slope: -.3, wind: .25,
    wall: ['#f4a3a8', '#c8566a', '#9a2a52'], sss: 0xff6a80, fog: 0x3a0c1c, liquid: { c: 0xd8f0ff, a: .35, glow: .2 }, rough: .32,
    mix: { rod: 3, virus: 2, slime: 1, staph: 1, dodger: 1 }, every: 46, good: .12, food: ['pizza', 'broccoli', 'pea'], waves: true, start: 'throat', end: 'gate',
    thieves: 1, mini: 'bubble', boss: 'queen',
    say: 'Połknięci! Płyniemy przełykiem w dół. Strzelaj do złych bakterii, zbieraj witaminki!' },
  { id: 'zoladek', song: 'deep', name: 'Żołądek', len: 520, R: 6, fold: 'rugae', slope: -.05, wind: .55, bulge: [.12, .82, 15],
    wall: ['#f08a8e', '#b2405a', '#7a1c44'], sss: 0xff5a70, fog: 0x2c0a18, liquid: { c: 0xb8ff3a, a: .8, glow: .9, acid: true }, rough: .26,
    mix: { rod: 2, staph: 2, spiral: 3, virus: 1, armor: 2, dodger: 1 }, every: 40, good: .1, food: ['pizza', 'broccoli', 'banana', 'pea'], acidDrops: true, boss: 'helico', end: 'gate',
    thieves: 2, mini: 'armor',
    say: 'Żołądek! Na dole jest kwas — świeci na zielono. Uważaj na krople z sufitu!' },
  { id: 'cienkie', song: 'drops', name: 'Jelito cienkie', len: 1050, R: 6.2, fold: 'plicae', slope: 0, wind: .9, villi: true,
    wall: ['#f6b39a', '#d0706a', '#a83a4e'], sss: 0xff8a70, fog: 0x34120e, liquid: { c: 0xffd24a, a: .7, glow: .3 }, rough: .38,
    mix: { rod: 2, staph: 2, strep: 3, virus: 1, slime: 1, dodger: 2, armor: 1 }, every: 38, good: .18, food: ['pea', 'corn'], jets: true, vitaminsX: 1.6, boss: 'tapeworm', end: 'gate',
    thieves: 3, mini: 'virusKing',
    say: 'Jelito cienkie: las kosmków! Tutaj ciało łapie witaminki — zbierz jak najwięcej.' },
  { id: 'grube', song: 'pulse', name: 'Jelito grube', len: 820, R: 6.6, fold: 'haustra', slope: -.03, wind: .45, corners: [.12, .5],
    wall: ['#d9a07a', '#a8604a', '#6e3a2a'], sss: 0xd07a50, fog: 0x22120a, liquid: { c: 0x8a5a26, a: .9, glow: 0 }, rough: .42,
    mix: { rod: 2, staph: 1, strep: 1, worm: 3, slime: 2, armor: 1, dodger: 1, virus: 1 }, every: 40, good: .35, food: [], gas: true, poop: true, end: 'out',
    thieves: 2, mini: 'wormMom', fork: { s: 60, th: 1 }, chase: 'poop', chaseAt: .62, chaseSong: 'finale',
    chaseSay: 'Odbytnica! Coś wielkiego toczy się za nami… Szybko, do wyjścia!',
    say: 'Jelito grube! Tu mieszka mnóstwo dobrych bakterii — tych niebieskich i różowych nie strzelaj. Bańki gazu dają turbo!' },
];

// ---------- mapa: sylwetka i narządy (układ 100 × 170) ----------
const BODY = {
  // proporcje dorosłego z przodu, kadr do połowy ud: głowa ~1/7 wysokości, barki 2 głowy szerokości, talia węższa niż biodra
  head: { x: 50, y: 16, rx: 9.2, ry: 11.5 },
  torso: [[45.5, 25], [45, 31], [38, 34], [31.5, 37], [28.5, 42], [29.5, 50], [30.5, 58], [30.5, 70], [31, 84], [30.5, 98], [29.5, 112], [29, 124], [30, 136], [31.5, 150], [33, 172],
    [47, 172], [48.6, 157], [50, 150], [51.4, 157], [53, 172], [67, 172], [68.5, 150], [70, 136], [71, 124], [70.5, 112], [69.5, 98], [69, 84], [69.5, 70], [69.5, 58], [70.5, 50], [71.5, 42], [68.5, 37], [62, 34], [55, 31], [54.5, 25]],
  armL: [[31.5, 37], [26, 39.5], [22.5, 46], [21, 60], [20, 76], [19, 92], [18, 108], [17, 124], [16, 134], [16.4, 142], [19.5, 146.5], [22.6, 143], [23, 134], [23.6, 124], [25, 108], [26.6, 92], [27.6, 76], [28.6, 60], [29.4, 48]],
  // narządy jak w podręczniku: wątroba duża, po prawej stronie ciała (na mapie z lewej), nachodzi na żołądek; pęcherzyk pod nią; trzustka za żołądkiem;
  // żołądek w kształcie J (dno u góry z prawej, odźwiernik z lewej u dołu)
  liver: [[29.5, 63], [40, 60], [52, 60.5], [60, 62], [57, 66], [50, 70], [42, 76], [34, 81], [30.5, 78]],
  gall: { x: 43.5, y: 77, rx: 2.2, ry: 3.1 },
  pancreas: [[46, 87], [54, 84], [63, 82], [67.5, 83.5], [63.5, 86.5], [54, 88.5]],
  stomach: [[54, 64], [58, 60], [64, 59.5], [69, 63], [71, 71], [69.5, 80], [65, 88], [58, 92], [50, 91.5], [47, 88.5], [50, 85.5], [56, 84], [60.5, 79], [61, 71], [57.5, 67]],
  gut: [[38, 97], [50, 95], [62, 97], [63.5, 110], [63, 124], [57, 132], [43, 132], [37, 125], [36.5, 110]],
  lungL: [[33, 40], [46.5, 38], [47.5, 62], [40, 65], [32, 64], [31.5, 52]],
  lungR: [[53.5, 38], [67, 40], [68.5, 52], [68, 62], [60, 63], [52.5, 61]],
  heart: [[48, 50], [56, 49], [59, 56], [53, 63], [47, 57]],
};
BODY.armR = BODY.armL.map(([x, y]) => [100 - x, y]);
// trasa: punkty kontrolne odcinków (wygładzane Catmull-Romem); jelito cienkie — zwoje generowane
const ROUTE_PARTS = (() => {
  const coils = [], rows = 7, y0 = 104, y1 = 126;
  for (let r = 0; r < rows; r++) { const y = y0 + (y1 - y0)*r/(rows - 1), lr = r % 2 === 0; coils.push(lr ? [59, y] : [41, y], lr ? [41, y + 1.2] : [59, y + 1.2]); }
  return [
    { lv: 0, pts: [[50, 22.6], [50, 30], [50.5, 42], [52, 55], [55, 65]] },                                        // przełyk
    { lv: 1, pts: [[55, 65], [60, 63], [65.5, 66.5], [66.5, 76], [62.5, 84.5], [56, 88], [51, 88]] },                     // żołądek
    { lv: 2, pts: [[51, 88], [45.5, 88.5], [43, 94], [45.5, 99.5], [52.5, 100], [57, 98], [60, 100.5]].concat(coils, [[39, 129], [37, 130.5]]) },   // dwunastnica + zwoje
    { lv: 3, pts: [[37, 130.5], [35, 124], [34.5, 110], [35, 97], [39, 91.5], [50, 96], [61, 92], [65.5, 92.5], [66, 104], [65.5, 119], [63.5, 127.5], [58, 132], [54, 130.5], [51, 134], [50, 141], [50, 149]] },   // okrężnica + esica + odbytnica → odbyt
  ];
})();
function catmull2(pts, per) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < per; k++) { const t = k/per, t2 = t*t, t3 = t2*t;
      out.push([0, 1].map(j => .5*((2*p1[j]) + (-p0[j] + p2[j])*t + (2*p0[j] - 5*p1[j] + 4*p2[j] - p3[j])*t2 + (-p0[j] + 3*p1[j] - 3*p2[j] + p3[j])*t3))); } }
  out.push(pts[pts.length - 1]); return out;
}
// ROUTE: [{ pts: [[x, y]…], len: [narastająca długość] }] dla każdego poziomu
const routeBuild = parts => parts.map(p => { const pts = catmull2(p.pts, 8), len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, len }; });
const ROUTE = routeBuild(ROUTE_PARTS);
// trasy w menu (ścieżki): LEVELS, ROUTE i MAP_COL są podmieniane w miejscu przez setPath (game.js); PATH — bieżąca. Kolejne trasy dopisują się (lungs.js).
// col: kolory odcinków na mapie i kartach poziomów; save: klucz postępu w localStorage; map: rysowanie narządów trasy na mapie (null = przewód pokarmowy, map.js)
let PATH = 'brzuch';
const PATHS = { brzuch: { levels: LEVELS.slice(), route: ROUTE.slice(), col: ['#ff8fa8', '#ff7a9a', '#ffc04a', '#c88a52'], save: 'brzuszek-postep', title: 'Brzuszek', map: null } };
// punkt na mapie dla poziomu lv i postępu f (0..1)
function routeAt(lv, f) {
  const r = ROUTE[lv], L = r.len[r.len.length - 1]*clamp(f, 0, 1); let i = 1; while (i < r.len.length - 1 && r.len[i] < L) i++;
  const a = r.pts[i - 1], b = r.pts[i], k = (L - r.len[i - 1])/Math.max(1e-6, r.len[i] - r.len[i - 1]);
  return [a[0] + (b[0] - a[0])*k, a[1] + (b[1] - a[1])*k];
}
