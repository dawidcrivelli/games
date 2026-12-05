'use strict';
// Mikro-Doktor: trasa „Płuca” — drogi oddechowe: poziomy, linia trasy na mapie, rysunek płuc z drzewem oskrzeli. Dopisuje się do PATHS (route.js).
// Wygląd: chłodne kolory powietrza (perłowo-błękitna chrząstka, lawenda, granatowa mgła) — żeby od razu było widać, że to nie jelito.
// breath: rytm oddechu (wdech pcha do przodu, wydech hamuje, ściany się poszerzają); cilia: dywan rzęsek; end: 'carina' — ostroga tchawicy (koniec bez zwieracza).
// wymaga: PATHS, routeBuild, BODY, catmull2 (brzuszek/route.js)

PATHS.pluca = {
  title: 'Płuca', save: 'pluca-postep', col: ['#7ac8ff', '#9a8aff', '#ff8aa0'],
  levels: [
    { id: 'tchawica', song: 'breeze', name: 'Tchawica', len: 640, R: 5.6, fold: 'rings', slope: -.32, wind: .22,
      wall: ['#e4ecf8', '#8e9ed4', '#7a62b8'], sss: 0x78b4ff, fog: 0x0a1834, liquid: { c: 0xe6f2c8, a: .22, glow: .08 }, rough: .3,
      mix: { virus: 3, rod: 1, staph: 1, dodger: 1, slime: 1 }, every: 44, good: .1, food: ['dust', 'pollen', 'phlegm', 'phlegm'], breath: true, cilia: true, end: 'carina',
      thieves: 1, mini: 'bubble', mapLab: [.85, 9],
      say: 'Wdech! Wlecieliśmy nosem do tchawicy. Wdech pcha nas do przodu, wydech wieje pod prąd. Uważaj na flegmę — rzęski wiozą ją w naszą stronę!' },
  ],
  parts: [
    { lv: 0, pts: [[50, 18.6], [50, 21.5], [50.4, 25.5], [50, 30], [50, 35.5], [50, 41]] },          // nos → gardło → tchawica → ostroga
  ],
  // mapa: płuca duże i jasne, tchawica, drzewo oskrzeli (rozgałęzia się po 2), serce między płucami; brzuch tylko blado
  map({ g, k, X, Y, sm, tube, lw }) {
    g.globalAlpha = .22; g.fillStyle = '#c86a5a'; sm(BODY.liver); g.fill(); g.fillStyle = '#ff9ab0'; sm(BODY.stomach); g.fill(); g.fillStyle = '#e8b0a0'; sm(BODY.gut); g.fill(); g.globalAlpha = 1;
    g.lineWidth = lw; g.fillStyle = '#cfe8ff'; g.strokeStyle = '#4a6aa8'; sm(BODY.lungL); g.fill(); g.stroke(); sm(BODY.lungR); g.fill(); g.stroke();
    g.fillStyle = '#e0505a'; g.strokeStyle = '#8a2030'; sm(BODY.heart); g.fill(); g.stroke();
    tube(this.parts[0].pts.slice(1), 2.6, '#e8f0ff', '#5a6aa8');
    for (let i = 2; i < 5; i++) { const y = 26 + i*3.2; g.strokeStyle = '#8a9ad0'; g.lineWidth = Math.max(1, k*.5); g.beginPath(); g.moveTo(X(48.8), Y(y)); g.lineTo(X(51.2), Y(y)); g.stroke(); }      // chrząstki
    g.lineCap = 'round'; g.strokeStyle = '#6a7ac8';
    const br = (x, y, a, len, w, n) => { const x1 = x + Math.sin(a)*len, y1 = y + Math.cos(a)*len; g.lineWidth = w*k; g.beginPath(); g.moveTo(X(x), Y(y)); g.lineTo(X(x1), Y(y1)); g.stroke();
      if (n > 0) { br(x1, y1, a - .45, len*.72, w*.68, n - 1); br(x1, y1, a + .45, len*.72, w*.68, n - 1); } };
    br(50, 41, -.95, 6, 1.5, 3); br(50, 41, .8, 6.5, 1.5, 3);
  },
};
PATHS.pluca.route = routeBuild(PATHS.pluca.parts);
