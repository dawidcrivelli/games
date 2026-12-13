// Kurnik — dane: obrony (karty), lisy, noce. Bez DOM i sceny.
// DEFS[id]: { name, kind: 'up' (ulepszenie całego płotu/kurnika) | 'trap' (miejsce przy płocie) | 'tower' (miejsce na wieżę),
//   cost (jajka), crew (kury na służbie: nie znoszą jaj), say (lektor przy odblokowaniu) }.
// FOXES[typ]: { how: sposób wejścia, hp, sp: prędkość, say }. NIGHTS[i]: { name, eggs, hens, goal, len (s), unlock, waves: [[czas s, typ, bok?]] }.
'use strict';
const DEFS = {
  rubber:   { name: 'Gumowa kura', kind: 'trap', cost: 2, say: 'Gumowa kura! Lis się na nią rzuci, a w środku czeka rękawica na sprężynie.' },
  goose:    { name: 'Gęś', kind: 'tower', cost: 3, say: 'Gęś! Szczypie lisy w ogon.' },
  feed:     { name: 'Lepsze ziarno', kind: 'up', cost: 3, say: 'Lepsze ziarno: kury szybciej znoszą jajka.' },
  plates:   { name: 'Płyty w ziemi', kind: 'up', cost: 4, say: 'Płyty w ziemi: kopacze uderzą głową w beton.' },
  bomb:     { name: 'Jajko-bomba', kind: 'trap', cost: 2, say: 'Jajko-bomba! Lis myśli, że to zwykłe jajko.' },
  barbed:   { name: 'Drut kolczasty', kind: 'up', cost: 4, say: 'Drut kolczasty: wspinacze się kłują.' },
  vise:     { name: 'Imadło na balonie', kind: 'trap', cost: 3, say: 'Imadło na balonie spada na lisa z nieba.' },
  electric: { name: 'Pastuch', kind: 'up', cost: 6, say: 'Pastuch elektryczny! Lis, który dotknie płotu, dostanie prądem.' },
  sprinkler:{ name: 'Zraszacz', kind: 'trap', cost: 3, say: 'Zraszacz: mokry lis jest chudy jak patyk i ucieka.' },
  glue:     { name: 'Lep', kind: 'trap', cost: 2, say: 'Lep! Lis przykleja się łapami. Stukaj go!' },
  rooster:  { name: 'Kogut z reflektorem', kind: 'tower', cost: 4, crew: 1, say: 'Kogut z reflektorem widzi przebierańców.' },
  pepper:   { name: 'Działko z pieprzem', kind: 'tower', cost: 5, crew: 1, say: 'Działko z pieprzem: lis kicha i odlatuje.' },
  catapult: { name: 'Katapulta jaj', kind: 'tower', cost: 5, crew: 1, say: 'Katapulta strzela zgniłymi jajami, nawet w lotników.' },
  dog:      { name: 'Pies Burek', kind: 'tower', cost: 6, say: 'Pies Burek! Lisy uciekają, aż się kurzy.' },
  tesla:    { name: 'Wieża Tesli', kind: 'tower', cost: 9, crew: 2, say: 'Wieża Tesli razi kilka lisów naraz!' },
  gold:     { name: 'Złota grzęda', kind: 'up', cost: 5, say: 'Złota grzęda: częściej złote jajka!' },
};
// trwała rozbudowa gospodarstwa: płaci się jajkami ze spiżarni (niewydane o świcie), zostaje na wszystkie noce; need — co najpierw
const FARM_UP = [
  { id: 'nest', icon: '🪺', name: 'Gniazdo z pochylnią', cost: 8, info: 'Jedna kura znosi w gnieździe — jajka same toczą się do koszyka.' },
  { id: 'bell', icon: '🔔', name: 'Dzwonek przy płocie', cost: 10, info: 'Dzwoni, gdy lis podchodzi, i pokazuje z której strony.' },
  { id: 'incub', icon: '🐣', name: 'Kwoka-wylęgarka', cost: 12, info: 'Stuknij kwokę: za 1 jajko wysiedzi kurczątko.' },
  { id: 'nest2', icon: '🪺', name: 'Drugie gniazdo', cost: 15, need: 'nest', info: 'Druga kura znosi w gnieździe.' },
];
const FOXES = {
  rudy:     { name: 'Rudy', how: 'squeeze', hp: 2, sp: 3, say: 'Lis! Stuknij go, babcia przegoni go miotłą.' },
  kopacz:   { name: 'Kopacz', how: 'dig', hp: 2, sp: 3, say: 'Lis kopacz! Robi podkop pod płotem.' },
  wspinacz: { name: 'Wspinacz', how: 'climb', hp: 2, sp: 3.2, say: 'Lis wspinacz! Wdrapuje się po siatce.' },
  nozyce:   { name: 'Nożycowy', how: 'cut', hp: 2, sp: 3.2, say: 'Lis z nożycami! Przecina siatkę.' },
  przebieraniec: { name: 'Przebieraniec', how: 'squeeze', hp: 2, sp: 2.6, disguise: 1, say: 'Uwaga, ta kura to przebrany lis!' },
  lotnik:   { name: 'Lotnik', how: 'glide', hp: 1, sp: 4, say: 'Lis na lotni! Leci nad płotem.' },
  wynalazca:{ name: 'Wynalazca', how: 'spring', hp: 2, sp: 3, say: 'Lis wynalazca skacze na sprężynach!' },
  boss:     { name: 'Wielki Lis', how: 'boss', hp: 16, sp: 1.2, say: 'Wielki Lis w drewnianej maszynie! Wszyscy do obrony!' },
};
// fale: [sekunda, typ, bok (0 prawo, 2 lewo, 3 tył; brak = losowy; przodu nie ma — tam przyciski)]; noc zaczyna się w 55% długości
const W = (t0, dt, n, typ, bok) => Array.from({ length: n }, (_, i) => [t0 + i*dt, typ, bok]);
const NIGHTS = [
  { name: 'Pierwszy lis', eggs: 3, hens: 4, goal: 10, len: 150, unlock: ['rubber', 'goose', 'feed'], freeTrap: ['rubber', 1],   // darmowa gumowa kura na drodze pierwszego lisa
    waves: [[10, 'rudy', 0], [40, 'rudy', 0], [75, 'rudy', 2], ...W(95, 9, 4, 'rudy'), [130, 'rudy']] },
  { name: 'Kopacze', eggs: 4, hens: 4, goal: 12, len: 160, unlock: ['plates', 'bomb'],
    waves: [[35, 'kopacz', 0], [60, 'rudy'], ...W(90, 7, 3, 'kopacz'), ...W(100, 8, 4, 'rudy'), [140, 'kopacz']] },
  { name: 'Wspinacze', eggs: 4, hens: 5, goal: 14, len: 165, unlock: ['barbed', 'vise'],
    waves: [[35, 'wspinacz', 0], [60, 'kopacz'], ...W(90, 7, 4, 'wspinacz'), ...W(96, 9, 3, 'rudy'), ...W(120, 6, 3, 'kopacz')] },
  { name: 'Nożyce', eggs: 5, hens: 5, goal: 16, len: 170, unlock: ['electric', 'sprinkler'],
    waves: [[35, 'nozyce', 0], [55, 'wspinacz'], ...W(90, 6, 5, 'nozyce'), ...W(100, 8, 3, 'kopacz'), ...W(125, 6, 4, 'wspinacz')] },
  { name: 'Przebierańcy', eggs: 5, hens: 6, goal: 18, len: 175, unlock: ['rooster', 'pepper', 'glue'],
    waves: [[35, 'przebieraniec', 3], [60, 'nozyce'], ...W(92, 8, 4, 'przebieraniec'), ...W(98, 6, 5, 'rudy'), ...W(130, 7, 3, 'wspinacz')] },
  { name: 'Lotnicy i wynalazcy', eggs: 6, hens: 6, goal: 20, len: 180, unlock: ['catapult', 'dog'],
    waves: [[35, 'lotnik', 0], [55, 'wynalazca', 2], ...W(92, 7, 4, 'lotnik'), ...W(98, 7, 4, 'wynalazca'), ...W(120, 6, 4, 'nozyce'), ...W(140, 5, 3, 'kopacz')] },
  { name: 'Wielka noc', eggs: 7, hens: 7, goal: 22, len: 190, unlock: ['tesla', 'gold'],
    waves: [[30, 'rudy'], [50, 'przebieraniec'], ...W(95, 4, 6, 'rudy'), ...W(100, 5, 5, 'wspinacz'), ...W(110, 5, 5, 'kopacz'), ...W(125, 5, 4, 'nozyce'), ...W(135, 6, 4, 'lotnik'), ...W(145, 6, 3, 'wynalazca')] },
  { name: 'Wielki Lis', eggs: 9, hens: 8, goal: 22, len: 200, unlock: [],
    waves: [[30, 'wspinacz'], [45, 'kopacz'], ...W(95, 5, 5, 'rudy'), ...W(100, 6, 4, 'lotnik'), [115, 'boss', 0], ...W(125, 5, 5, 'nozyce'), ...W(140, 6, 4, 'przebieraniec')] },
];
