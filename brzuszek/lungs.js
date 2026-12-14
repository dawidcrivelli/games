'use strict';
// Mikro-Doktor: trasa „Płuca” — drogi oddechowe: poziomy, linia trasy na mapie, rysunek płuc z drzewem oskrzeli. Dopisuje się do PATHS (route.js).
// Wygląd: chłodne kolory powietrza (perłowo-błękitna chrząstka, lawenda, granatowa mgła) — żeby od razu było widać, że to nie jelito.
// breath: rytm oddechu ('out' — pcha wydech), rides: bańki do jazdy [odstęp od, do], cough: kaszel, skins: modele wrogów (models.js), branches: wloty oskrzelików co ile,
// R1: promień na końcu, cilia: dywan rzęsek, glottis: krtań zamiast zwieracza, end: 'open' — koniec bez bramy, 'carina' — ostroga, 'sneeze' — kichnięcie (out: scena finału);
// lid: nagłośnia (s), turbs: małżowiny [od, do], hairs: włoski w nosie (ostatnie jednostki); mechaniki w airway.js i obstacles.js.
// wymaga: PATHS, routeBuild, BODY, catmull2 (brzuszek/route.js)

PATHS.pluca = {
  title: 'Płuca', save: 'pluca-postep-2', col: ['#7ac8ff', '#9a8aff', '#ff8aa0'], menuLv: 1,
  // trasa od głębi do nosa: wpływamy z krwią do pęcherzyka, wydech niesie łódź w stronę gardła (breath: 'out'), finał „Apsik!” z nosa (runda 3)
  levels: [
    { id: 'pecherzyki', song: 'breeze', name: 'Pęcherzyki', len: 820, R: 4.6, R1: 5.4, fold: 'sacs', slope: .16, wind: .5,
      wall: ['#e8f4ff', '#a6c4ea', '#e0505a'], sss: 0x9acfff, fog: 0x10284a, liquid: { c: 0xf0f8ff, a: .14, glow: .1 }, rough: .28,
      mix: { virus: 3, dodger: 2, rod: 2 }, skins: { virus: 'cold', dodger: 'pneumo', rod: 'mite', virusKing: 'flu' }, every: 46, good: .12, food: ['dust', 'pollen'],
      breath: 'out', rides: [70, 100], branches: 24, end: 'open', webs: false, thieves: 0, mini: 'virusKing', names: { virusKing: 'Wirus Grypy' }, mapLab: [.72, -7],
      endSay: 'Oskrzeliki zbiegły się w duże oskrzele. Płyniemy dalej, w stronę gardła!',
      say: 'Jesteśmy w pęcherzykach płucnych — tu tlen przechodzi do krwi. Wydech niesie nas w stronę nosa. Wskakuj do baniek powietrza!' },
    { id: 'tchawica', song: 'windpipe', name: 'Oskrzela i tchawica', len: 860, R: 4.8, R1: 6, fold: 'rings', slope: .3, wind: .25,
      wall: ['#e4ecf8', '#8e9ed4', '#7a62b8'], sss: 0x78b4ff, fog: 0x0a1834, liquid: { c: 0xe6f2c8, a: .22, glow: .08 }, rough: .3,
      mix: { virus: 2, slime: 2, dodger: 1, rod: 2 }, skins: { virus: 'cold', slime: 'smoke', dodger: 'pneumo', rod: 'mite' }, every: 44, good: .1, food: ['dust', 'pollen', 'phlegm', 'phlegm'], phlegmV: 1,
      breath: 'out', cilia: true, cough: true, webs: false, end: 'gate', glottis: true, thieves: 1, mini: 'bubble', mapLab: [.55, 7],
      gateSay: 'Krtań! Struny głosowe się rozchylają — przepływamy między nimi!',
      say: 'Oskrzela i tchawica! Rzęski wiozą flegmę do gardła — razem z nami. A kaszel wystrzeli nas do przodu!' },
    // gardło i nos: nagłośnia (lid) zamyka drogę przy przełykaniu, małżowiny (turbs: od, do) — slalom, włoski w nosie (hairs: ostatnie jednostki), gluty; koniec: kichnięcie do chusteczki
    { id: 'nos', song: 'sniffle', name: 'Gardło i nos', len: 860, R: 5.6, R1: 4.6, fold: 'nasal', slope: .34, wind: .4,
      wall: ['#fff0e8', '#e6b2a6', '#c8566e'], sss: 0xffb8a4, fog: 0x0a2a32, liquid: { c: 0xeaf6dc, a: .16, glow: .08 }, rough: .3,
      mix: { virus: 3, rod: 2, dodger: 1 }, skins: { virus: 'cold', rod: 'mite', dodger: 'pneumo', virusKing: 'cold' }, every: 46, good: .12, food: ['pollen', 'dust', 'booger', 'booger', 'booger'],
      breath: 'out', webs: false, thieves: 1, lid: 40, turbs: [480, 720], hairs: 150, end: 'sneeze', out: 'tissue', mini: 'virusKing', names: { virusKing: 'Król Kataru' }, mapLab: [.5, -8],
      say: 'Gardło! Nagłośnia pilnuje, żeby jedzenie nie wpadło do tchawicy. Potem nos: małżowiny, włoski i gluty. A na końcu… apsik!' },
  ],
  parts: [
    { lv: 0, pts: [[36, 59.5], [38, 56], [40.5, 52], [43, 48.5], [46, 45.5]] },                              // pęcherzyki → oskrzeliki → oskrzele (prawe płuco)
    { lv: 1, pts: [[46, 45.5], [48.4, 43.2], [50, 41], [50, 35.5], [50, 30.5], [50.2, 27]] },               // oskrzele → tchawica → krtań
    { lv: 2, pts: [[50.2, 27], [50.3, 24.5], [51.4, 22.6], [51.6, 20.8], [50.8, 19.4], [49.7, 19.2]] },     // krtań → gardło → jama nosa → dziurka w nosie
  ],
  // mapa: płuca duże i jasne, tchawica, drzewo oskrzeli (rozgałęzia się po 2), serce między płucami; brzuch tylko blado
  map({ g, k, X, Y, sm, tube, lw }) {
    g.globalAlpha = .22; g.fillStyle = '#c86a5a'; sm(BODY.liver); g.fill(); g.fillStyle = '#ff9ab0'; sm(BODY.stomach); g.fill(); g.fillStyle = '#e8b0a0'; sm(BODY.gut); g.fill(); g.globalAlpha = 1;
    g.lineWidth = lw; g.fillStyle = '#cfe8ff'; g.strokeStyle = '#4a6aa8'; sm(BODY.lungL); g.fill(); g.stroke(); sm(BODY.lungR); g.fill(); g.stroke();
    g.fillStyle = '#e0505a'; g.strokeStyle = '#8a2030'; sm(BODY.heart); g.fill(); g.stroke();
    tube([[50, 22], [50.2, 27], [50, 33], [50, 41]], 2.6, '#e8f0ff', '#5a6aa8');      // gardło, krtań, tchawica
    tube([[50.3, 24.5], [51.4, 22.6], [51.6, 20.8], [50.8, 19.4], [49.7, 19.2]], 1.6, '#ffe4dc', '#a86a78');      // gardło → jama nosa
    for (let i = 2; i < 5; i++) { const y = 26 + i*3.2; g.strokeStyle = '#8a9ad0'; g.lineWidth = Math.max(1, k*.5); g.beginPath(); g.moveTo(X(48.8), Y(y)); g.lineTo(X(51.2), Y(y)); g.stroke(); }      // chrząstki
    g.lineCap = 'round'; g.strokeStyle = '#6a7ac8';
    const br = (x, y, a, len, w, n) => { const x1 = x + Math.sin(a)*len, y1 = y + Math.cos(a)*len; g.lineWidth = w*k; g.beginPath(); g.moveTo(X(x), Y(y)); g.lineTo(X(x1), Y(y1)); g.stroke();
      if (n > 0) { br(x1, y1, a - .45, len*.72, w*.68, n - 1); br(x1, y1, a + .45, len*.72, w*.68, n - 1); } };
    br(50, 41, -.95, 6, 1.5, 3); br(50, 41, .8, 6.5, 1.5, 3);
  },
};
PATHS.pluca.route = routeBuild(PATHS.pluca.parts);
