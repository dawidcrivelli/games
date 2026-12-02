'use strict';
// Kuweta Augiasza — koty (charaktery) i poziomy. Czasy w sekundach gry.
// kind: normal · pee (Siuśka: sika często i płytko grzebie → kałuże na dnie) · dig (Kopek: wykopuje żwirek z kuwety)
// · spot (Plamka: sika zawsze w to samo miejsce → dołek do dna, kałuża) · roll (Tarzan: tarza się i rozgniata grudki) · miss (Pudło: tyłek za burtą → na podłogę) · fat (Bonifacy: mega kupa i pierd)
// · thief (Łapek: wytrąca łopatkę) · guard (Tygrysek: siedzi w kuwecie i syczy) · kitten (kocięta: małe kupki w kilku miejscach)
const CATDEF = {
  czoko:    { name: 'Czoko',    coat: 'tabby',      kind: 'normal', pee: .6,  dig: 1.4, need: [8, 12], pat: 22, size: 1,    voice: 1,
              about: 'Szef kuwety. Pręgowany dachowiec. Zawsze pierwszy w kolejce.' },
  siuska:   { name: 'Siuśka',   coat: 'tuxedo',     kind: 'pee',    pee: .95, dig: .5,  need: [4, 6],   pat: 16, size: .95,  voice: .85,
              about: 'Sika 5 razy częściej. Zawsze w świeży żwirek. I patrzy ci w oczy.' },
  kopek:    { name: 'Kopek',    coat: 'ginger',     kind: 'dig',    pee: .6,  dig: 3.4, need: [10, 15], pat: 20, size: 1.02, voice: 1.05,
              about: 'Koparka. Żwirek leci na całą łazienkę.' },
  plamka:   { name: 'Plamka',   coat: 'calico',     kind: 'spot',   pee: .9,  dig: 1.0, need: [8, 12],  pat: 20, size: .95,  voice: .9,
              about: 'Sika zawsze w to samo miejsce. Tam robi się dołek aż do dna — dosypuj tam żwirek!' },
  tarzan:   { name: 'Tarzan',   coat: 'grey',       kind: 'roll',   pee: .6,  dig: 1.2, need: [11, 16], pat: 20, size: 1,    voice: 1,
              about: 'Tarza się w żwirku akurat wtedy, kiedy sprzątasz. Rozgniata grudki.' },
  pudlo:    { name: 'Pudło',    coat: 'black',      kind: 'miss',   pee: .5,  dig: 1.2, need: [11, 16], pat: 20, size: 1,    voice: .95,
              about: 'Siedzi w kuwecie, ale tyłek wystaje za brzeg. Pudło!' },
  bonifacy: { name: 'Bonifacy', coat: 'cream',      kind: 'fat',    pee: .25, dig: .8,  need: [15, 20], pat: 26, size: 1.15, voice: 1.35, fat: 1,
              about: 'Gruby. Jedna kupa, ale GIGANTYCZNA. I pierdzi.' },
  lapek:    { name: 'Łapek',    coat: 'tabbyWhite', kind: 'thief',  pee: .6,  dig: 1.2, need: [11, 16], pat: 20, size: .97,  voice: .95,
              about: 'Poluje na łopatkę. Pac! I wszystko spada.' },
  tygrysek: { name: 'Tygrysek', coat: 'tiger',      kind: 'guard',  pee: .5,  dig: 1.2, need: [14, 19], pat: 24, size: .95,  voice: .9,
              about: 'Mały tygrys. Siedzi w kuwecie i syczy na łopatkę. Pogłaszcz go 3 razy, to wyjdzie.' },
  kitten:   { name: 'Kociak',   coat: 'calico',     kind: 'kitten', pee: .4,  dig: .8,  need: [8, 12],  pat: 14, size: .62,  voice: .6,  kid: 1,
              about: 'Małe, ale dużo. Malutkie kupki wszędzie.' },
};
const KITTEN_COATS = ['calico', 'ginger', 'black', 'tuxedo', 'grey', 'tabby'];
// box: [szerokość, głębokość] wnętrza kuwety; cap: ile kotów naraz; len: czas zmiany; lit: żwirek na start (0..1);
// wave: fale (wszystkie koty naraz) { first, every }; hoseN: ile razy wąż; deep: szansa głębokiego zakopania (Normalny)
// tools: łopatka (scoop), kubek (cup), laser, saszetka (food), wąż (hose); col: kolor kuwety; hero: kot na kafelku menu
const LEVELS = [
  { name: 'Czoko', hero: 'czoko', box: [2.88, 1.92], needK: .6, cap: 1, len: 60, lit: .8, col: 0x4fb0e8, tools: ['scoop'], cats: ['czoko'],
    intro: 'To jest Czoko. Czoko ma kuwetę. Sprzątaj łopatką i wrzucaj do kosza!' },
  { name: 'Siuśka', hero: 'siuska', box: [3.12, 2.04], cap: 1, len: 70, lit: .42, col: 0xff8ab8, tools: ['scoop', 'cup'], cats: ['czoko', 'siuska'],
    intro: 'Siuśka sika co chwilę! Mało żwirku? Dosyp kubkiem, bo zrobi się kałuża na dnie.' },
  { name: 'Kopek', hero: 'kopek', box: [3.6, 2.16], cap: 2, len: 80, lit: .6, col: 0x6fd36a, tools: ['scoop', 'cup', 'laser'], cats: ['czoko', 'siuska', 'kopek', 'plamka'],
    intro: 'Kopek kopie jak koparka, a Plamka sika ciągle w to samo miejsce! Gdy kolejka się złości, poświeć laserem.' },
  { name: 'Tarzan i kocięta', hero: 'tarzan', box: [4.08, 2.4], cap: 2, len: 90, lit: .65, col: 0xb68cf0, tools: ['scoop', 'cup', 'laser'], cats: ['czoko', 'tarzan', 'kitten', 'kitten', 'kitten'],
    intro: 'Tarzan tarza się w żwirku. A kocięta robią malutkie kupki wszędzie!' },
  { name: 'Bonifacy i Pudło', hero: 'bonifacy', box: [4.32, 2.52], cap: 2, len: 95, lit: .65, col: 0xffb02e, tools: ['scoop', 'cup', 'laser', 'food'], cats: ['czoko', 'bonifacy', 'pudlo', 'siuska', 'lapek'],
    intro: 'Bonifacy jest gruby, Pudło nie trafia, a Łapek wytrąca łopatkę. Saszetka zwabi wszystkich do miski!' },
  { name: 'Tygrysek', hero: 'tygrysek', box: [4.8, 2.76], cap: 3, len: 100, lit: .65, col: 0xff6a5a, tools: ['scoop', 'cup', 'laser', 'food'], cats: ['czoko', 'tygrysek', 'kopek', 'tarzan', 'pudlo', 'lapek', 'plamka', 'kitten'],
    intro: 'Tygrysek pilnuje kuwety i syczy. Pogłaszcz go trzy razy, to sobie pójdzie.' },
  { name: 'Stajnia Augiasza', hero: 'czoko', box: [6.72, 3.36], cap: 4, len: 115, lit: .7, col: 0xb07a3e, wood: 1, wave: { first: 26, every: 30 }, hoseN: 2, tools: ['scoop', 'cup', 'laser', 'food', 'hose'],
    cats: ['czoko', 'siuska', 'kopek', 'plamka', 'tarzan', 'pudlo', 'bonifacy', 'lapek', 'tygrysek', 'kitten', 'kitten', 'kitten'],
    intro: 'Kociarmageddon! Wielka stajnia Augiasza i wszystkie koty naraz. Uwaga na FALE kotów! Herkules miał rzekę, a ty masz węża strażackiego — starczy na dwa razy.' },
];
