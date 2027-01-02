// Teksty gry: komentator (SAY: zdarzenie → warianty; {n} imię, {a} biernik, {d} celownik, {b} druga postać), ciekawostki (FACTS), okrzyki (EMOTES).
// saySome(klucz, {…}) — losowy wariant bez powtórki, dopasowany do rodzaju (fragment „(ł|ła)”: męski | żeński).
// wymaga: core.js (WC)
'use strict';
const SAY = {
  go: ['RUSZYLI! Piasek w oczy, garby w górę!', 'Start! Nikt nie wie, dokąd biegną, a już na pewno nie wielbłądy!', 'Poszły! Szybciej, wielbłądy!'],
  sprint: ['{n} włącza turbo!', '{n} poczu(ł|ła) zapach kolacji! Co za sprint!', 'Język na wierzchu, {n} pędzi jak szalon(y|a)!', '{n} przypomnia(ł|ła) sobie o wyścigu!'],
  fart: ['{n} odpala napęd gazowy! Nie stójcie z tyłu!', 'Turbo-pierd! {n} leci jak rakieta!', 'Co tak zawiało? {n} przyspiesza… naturalnie.'],
  eat: ['{n} znalaz(ł|ła) krzaczek. Wyścig może poczekać.', 'Przerwa obiadowa: {n} zamawia kolczastą sałatkę.', '{n} przeżuwa. I przeżuwa. I przeżuwa…'],
  drink: ['{n} tankuje. Sto litrów poproszę!', '{n} pije. To może potrwać.', 'Przerwa na picie! {n} nie zna słowa „łyk”.'],
  spicy: ['Papryczka działa! {n} szuka wody!'], sit: ['{n} siada i ogłasza strajk!', '{n} klapn(ął|ęła). Żąda daktyli i emerytury.', 'Nie ma biegania. {n} ma przerwę.'],
  nap: ['Ktoś chrapie…'], dance: ['{n} tańczy! Kto puścił tę muzykę?!', '{n} pokazuje, jak się kręci garbem!'], sneeze: ['{n}: A-a-a-PSIK!', 'Kicha {n}! Trzy metry kwadratowe w plamach.'],
  trip: ['{n} leży! Cztery nogi to jednak dużo.', 'Gleba! {n} sprawdza twardość piasku.'], spit: ['{n} pluje! Kulturalnie, ale celnie.', 'Ptfu! {n} ma coś do powiedzenia.'],
  love: ['{n} i {b}… czy to miłość? Biegną garb w garb!'], hop: ['{n} wskakuje na gapę! {b} jeszcze nie wie.', '{n} znalaz(ł|ła) taksówkę: {b}!', 'Hop! {n} siedzi na garbie. Wiezie {b}!'],
  hopZ: ['O nie! {n} wsiad(ł|ła) na Zenka! Jadą w ZŁĄ STRONĘ!', 'Zły autobus! {n} jedzie na Zenku do tyłu!'], tower: ['WIEŻA Z WIELBŁĄDÓW! Nie oddychajcie!', 'Trzypiętrowy wielbłąd! Nauka tego nie wyjaśni!'], topple: ['Wieża się wali! Uwaga na garby!'],
  storm: ['BURZA PIASKOWA! Nic nie widać, obstawiajcie na czuja!', 'Nadciąga burza! Wielbłądy zamykają nosy. Naprawdę to potrafią!'], stormEnd: ['Burza minęła. Wszyscy mają piasek w zębach.'], worm: ['CZERW PUSTYNNY! Nie tupać!', 'Coś wyłazi z piasku! To nie jest wielbłąd!'],
  butterfly: ['{n} zobaczy(ł|ła) motylka. Wyścig? Jaki wyścig?'], selfie: ['{n} robi selfie. Jęzor obowiązkowy.'], pyramid: ['{n} podziwia piramidę. Pierwszy raz od wczoraj.'], audience: ['{n} macha do publiczności!'], bird: ['{n} gapi się na ptaszka.'],
  mirage: ['{n} widzi fatamorganę i zawraca!'], oasis: ['{n} przebiega przez oazę. Jaka świeżość!'], date: ['{n} dosta(ł|ła) daktyla!'], pepper: ['{n} zjad(ł|ła) papryczkę! OGIEŃ!'],
  zone: ['{n} znika za piramidą… Co tam się dzieje?'], firstOut: ['Pierwsz(y|a) zza piramidy: {n}!'], tunnel: ['{n} znalaz(ł|ła) tajny tunel! Podejrzanie szybko…'], mummy: ['{n} ucieka przed mumią! Ma papier toaletowy na nodze.'],
  curse: ['Klątwa faraona! {n} biegnie jakby w kisielu.'], gold: ['{n} wraca cał(y|a) ze złota! Błogosławieństwo piramidy!'], nap2: ['{n} uci(ął|ęła) sobie drzemkę w cieniu piramidy.'],
  finish: ['{n} wygrywa etap!', 'META! {n} pierwsz(y|a)!'], photo: ['FOTO-FINISZ! Wygrywa {n}, o włos z nosa!'], lead: ['{n} obejmuje prowadzenie!', 'Zmiana lidera! Teraz {n}!'], flash: ['Błyskawiczny zakład! Szybko, szybko!']
};
const FACTS = ['W garbie nie ma wody. Jest tam tłuszcz, nawet kilkadziesiąt kilogramów.', 'Spragniony wielbłąd potrafi wypić około 100 litrów wody w kwadrans.', 'Wielbłąd ma trzy powieki. Trzecia działa jak wycieraczka na piasek.', 'Wielbłądy potrafią zamknąć nozdrza, gdy wieje piach.',
  'Na krótkim dystansie wielbłąd biega nawet 65 km/h. To szybciej niż Usain Bolt.', 'Wielbłąd chodzi inochodem: obie nogi z jednej strony naraz. Dlatego tak buja.', 'Przodkowie wielbłądów pochodzą z Ameryki Północnej.', 'Wielbłąd nie pluje śliną, tylko ciepłą zawartością żołądka. Fuj.',
  'W krajach Zatoki Perskiej wielbłądy ścigają się z małymi robotami zamiast dżokejów.', 'Dromader ma jeden garb, baktrian dwa. Ten z trzema to już wieża.', 'Bobki wielbłąda są tak suche, że można nimi od razu palić w ognisku.', 'Największe stada dzikich dromaderów żyją dziś w… Australii.',
  'Czerwone krwinki wielbłąda są owalne. Dzięki temu płyną nawet w gęstej, odwodnionej krwi.', 'Wielbłąd może schudnąć z braku wody o jedną czwartą i nadal maszerować.', 'Wielka Piramida była najwyższą budowlą świata przez około 3800 lat.', 'W Wielkiej Piramidzie jest około 2,3 miliona kamiennych bloków.',
  'Warga wielbłąda jest rozcięta na pół. Każda połówka łapie gałązki osobno.', 'Wielbłąd zjada kolczaste gałęzie akacji i nawet się nie skrzywi.', 'Małe wielbłądy rodzą się bez garbu. Dopiero muszą go sobie wyjeść.', 'Lama i alpaka to kuzynki wielbłąda. Też plują.'];
const EMOTES = ['😂', '😱', '🐫', '🤑', '😭', '👏', '🙏', '😎', '💩', '🔥', '🤔', '🍀'];
const saySome = (() => { const last = {}; return (k, o = {}) => { const a = SAY[k]; if (!a) return ''; let i = Math.random()*a.length | 0; if (a.length > 1 && i === last[k]) i = (i + 1) % a.length; last[k] = i; const c = o.c >= 0 ? WC.CAMELS[o.c] : null, b = o.b >= 0 ? WC.CAMELS[o.b] : null; return a[i].replace(/\(([^|)]*)\|([^)]*)\)/g, (_, m, f) => c && c.f ? f : m).replace(/\{n\}/g, c ? c.n : '').replace(/\{b\}/g, b ? b.n : ''); }; })();
