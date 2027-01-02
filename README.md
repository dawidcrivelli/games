# Gry

Gry dla dzieci (3D: three.js r128; 2D: canvas), wcześniej artefakty Claude — teraz wspólny kod.

**Launcher:** https://dawidcrivelli.github.io/games/ · gra bezpośrednio: `…/games/<id>/`, np. [ciuchcia](https://dawidcrivelli.github.io/games/ciuchcia/), [taxi](https://dawidcrivelli.github.io/games/taxi/), [potwor](https://dawidcrivelli.github.io/games/potwor/), [zniwa](https://dawidcrivelli.github.io/games/zniwa/), [pralnia](https://dawidcrivelli.github.io/games/pralnia/), [arka](https://dawidcrivelli.github.io/games/arka/), [rafa](https://dawidcrivelli.github.io/games/rafa/), [piraci](https://dawidcrivelli.github.io/games/piraci/), [zle-owoce](https://dawidcrivelli.github.io/games/zle-owoce/) (2D), [bryki](https://dawidcrivelli.github.io/games/bryki/), [klinika](https://dawidcrivelli.github.io/games/klinika/), [ogrodek](https://dawidcrivelli.github.io/games/ogrodek/), [narty](https://dawidcrivelli.github.io/games/narty/), [egzorcysta](https://dawidcrivelli.github.io/games/egzorcysta/), [kuweta](https://dawidcrivelli.github.io/games/kuweta/), [mikrodoktor](https://dawidcrivelli.github.io/games/mikrodoktor/), [brzuszek](https://dawidcrivelli.github.io/games/brzuszek/), [kosmopatologia](https://dawidcrivelli.github.io/games/kosmopatologia/) (2D), [zoopatologia](https://dawidcrivelli.github.io/games/zoopatologia/) (2D), [steam-tactics](https://dawidcrivelli.github.io/games/steam-tactics/) (taktyka, pixel-art).

**Galeria modeli 3D:** https://dawidcrivelli.github.io/games/galeria/ — wszystkie warianty zwierząt, pojazdów, pociągów obok siebie (obrót, zoom). Zakładka „dźwięki”: klaksony i silniki z `lib/` do odsłuchania. Lista w `galeria/modele.js`; model budowany w ukrytej ramce z jego grą.

## Struktura

```mermaid
flowchart LR
  T[three.js CDN] --> L[lib/&lt;obszar&gt;/&lt;nazwa&gt;.js<br>common, 3d, audio, input, ui]
  L --> M[models/&lt;kategoria&gt;.js<br>zwierzęta, auta, pociągi…]
  M --> G[&lt;gra&gt;/game.js<br>+ pliki tylko tej gry]
  G --> H[&lt;gra&gt;/index.html]
  H -. tools/build.mjs .-> D[dist/&lt;gra&gt;.html<br>jeden plik → artefakt]
```

- Zwykłe skrypty, wspólny zasięg globalny; kolejność `<script>` w `<gra>/index.html`: three.js → `lib/` → `models/` → pliki gry → `game.js` → `lib/common/screen.js`.
- **Biblioteki wg funkcji, nie wg gier.** `lib/<obszar>/<nazwa>.js` (`common` — DOM, liczby, losowanie, szum, ekran; `3d` — bryły, niebo, cząsteczki, widok; `audio`; `input`; `ui`), `models/<kategoria>.js`. Nazwy plików po angielsku i bez nazw gier: gra, która zaczyna używać pliku, dodaje tylko `<script>`. Kto używa czego — katalog niżej (`node tools/catalog.mjs`).
- Kod tylko jednej gry leży w jej katalogu (`bryki/tracks.js`, `klinika/patients.js`, `rafa/reef.js`, `potwor/game.js`…).
- Pliki wspólne nie biorą nic z gry poza **kontraktem 3D**: `scene` i paleta materiałów `M` (modele „miasta” są barwione paletą gry). Reszta przez parametry (`applyWeather(w, świat)`, `updateRain(dt, camera)`, `fitView(renderer, camera)`) albo stan w samym pliku (`skyInit`, `particlesInit`, `smokeInit`, `trainsInit`; `AU` w `lib/audio/synth.js`, `seed` w `lib/common/random.js`, `tilt` w `lib/input/tilt.js`). Sprawdza to `node tools/deps.mjs` (też klucze `M` i kolizje nazw).
- Nagłówek każdego pliku: co zawiera, sposób użycia, `wymaga:` (inne pliki, kontrakt).
- Dwa zestawy pomocników 3D z tymi samymi nazwami (`mesh`, `box`, `M`) — nie łączyć w jednej grze: `lib/3d/shapes.js` (Ciuchcia, Taxi, Żniwa; `M` = paleta) i `lib/3d/zoo-kit.js` (pomocniki `ZOO`: Pralnia, Arka, Piraci, Klinika; `M()` = materiał). Podobnie `tone` w `lib/audio/synth.js` i `lib/audio/music.js`, warianty `mkHat` (`models/hats.js`, `models/pirates.js`).
- Moduły samodzielne (własne helpery, jeden obiekt globalny): `models/animals.js` → `ZOO`, `models/sea.js` → `MORZE` (`MORZE_CFG={water:false}` nad wodą).
- `klinika/` — weterynarz dla 4–6 lat, tylko poziomo (`obrotInit()`): pacjent przychodzi ulicą do kliniki (3D, kamera idzie za nim), rentgen lupą (warstwa kamery 1 w kole lupy), zabiegi palcem w 2.5D — zwierzęta z boku (żyrafa, słoń, tygrys, lew), wyprostowani (Pan Doktor, pingwin) od przodu. Jak w „Operacji”, ale łagodnie: trasy od startu do celu z kilkoma losowymi zakrętami, bez pętli (połknięta rzecz przełykiem do buzi albo przez brzuch do pupy, organy po jednym na swoje miejsce, uciekła kość do łapy + gips), układanki kości z liczeniem (szyja i ogon żyrafy, ogony słonia, tygrysa i lwa, palce doktora, żebra pingwina). Bez rentgena (`klinika/zabiegi3d.js`): drzazga, stetoskop, termometr i syrop, pchły, bandaż z gazy owijany kręceniem palca (łapa, szyja żyrafy, cała mumia), mycie kłów / zębów / dzioba (każdy pacjent; zoom na pysk). Wizyta = 3 losowe zabiegi z rentgenem + 1 bez + plasterki; test konkretnych: `?zabiegi=organ,kosc,pchly`. Bez przegranej; lektor = polska synteza mowy przeglądarki.
- `ogrodek/` — Łakome Zwierzaki, dla 4–6 lat, tylko poziomo: obrona ogródka jak „rośliny kontra zombie” w scenerii Żniw (niebo, pogoda, traktor).
  5 dni do wyboru w menu (gwiazdki zapisane w przeglądarce, następny dzień po ukończeniu poprzedniego): Króliki, Sarenki i krowy, Bobry,
  Ucieczka z zoo (zebry, kangury, hipopotam, żyrafa je jabłonki, słoń boi się myszy), Wielka horda i finał „Ogródek uratowany!”.
  Karty u góry w trzech kolorowych grupach (fiolet — magiczna fasola daje fasolki, zieleń — marchewka / pszenica / jabłonka: plon do kosza i fasolki
  przy zbiorze, czerwień — obrona); rysunki z modeli 3D, koszt w kropkach-fasolkach: stuknij kartę, potem grządkę 9×5 (albo przeciągnij).
  Obrona z zasięgiem na ziemi, celowo nie za mocna: cebula ma 2 chmurki smrodu (nowa co 8 s, krowa / koza / bóbr / słoń ją zjadają),
  kolczasty krzak kłuje, ale się zużywa, strach na wróble co 5 s (kury uciekają od razu), lew ryczy na pas rzędu co 7 s, mysz płoszy słonie.
  Zwierzaki mają pasek odwagi; stuknięcie — ręka dziadka z widłami z chmury (−0,7 odwagi, odepchnięcie); dziadek sam goni (słabiej) i zbiera plony.
  Duże uparciuchy (krowa, słoń, hipopotam) na widły tylko „Hmpf!” i jedzą dalej — na nie obrona; zwierzak przegoniony przez obronę gubi fasolkę.
  Balans sprawdzany botem z 7 stylami gry (tylko sadzi / tylko stuka / ściana cebul / lwy / mieszany / twierdza / losowo jak dziecko).
  Rośliny brzydną gryzione, najedzone zwierzaki grubną i puszczają bąki. Bez przegranej: koniec dnia o zachodzie, 1–3 gwiazdki za kosz.
  Lektor + napis na dole. Dane dni: `ogrodek/day.js`. `?test` (szybkie testy, `tools/quick.mjs`), `?lite`, `?hq` (pełna grafika też w teście), `?el=45&fov=24&top=.22` (próby kamery), `?dzien=4`, `?wszystkie` (otwarte dni),
  `?zw=elephant,giraffe` — od razu te zwierzaki.
- `pszczoly/` — Pszczółki! Dzień w ulu, dla ok. 6 lat, tylko poziomo: życie pszczół w 5 poziomach, które powtarzają się jako kolejne „dni” (cykl), coraz trudniejsze.
  1. `taniec.js` — siostra tańczy, dziecko powtarza ruchy strzałkami (3 rundy, od 2 ruchów); taniec zdradza kolor kwiatów na dziś. 2. `lot.js` — gałka analogowa albo dotknięcie kwiatu / smugi / trawy (leci sam; `LOT.AP`),
  lot za siostrami po świecącej smudze do kwiatów w tym kolorze (każdy kolor = inny kształt; później mylące smugi). 3. `kwiat.js` — trąbka za palcem (czubek nad palcem) pije krople nektaru,
  biedronkę przegania „Bzzz!”. 4. `plaster.js` — obrazek z komórek: miód w kolorze obwódki, potem wosk (obrazki: `OBRAZKI`). 5. `obrona.js` — zbierz śpiące siostry w rój i otocz szerszenia gorącą kulą.
  Bez przegranej i bez limitu czasu; 1–3 gwiazdki. Po każdym dniu nowa czapka, inny kolor i inna pora dnia (`PORY` w `swiaty.js`; co czwarty dzień zmierzch ze świetlikami).
  `core.js` — stan, sterowanie, kamera, HUD, wspólne omijanie się (`BODIES`, `separate`); `main.js` — menu, przebieg, zapis (`pszczoly` w localStorage).
  `?test` (`TEST.run(poziom, bot)` — cały poziom botem: czas, gwiazdki, liczba nachodzeń), `?hq`, `?lite`, `?cykl=3`, `?wszystkie`.
- `kuweta/` — Kuweta Augiasza, dla 4–6 lat (i dorosłego obok), tylko poziomo: sprzątanie kuwety w czasie kociarmageddonu (pomysł dziecka).
  Kamera 3/4 nad kuwetą, kosz z lewej, kolejka kotów z prawej (przychodzą drzwiami). Łopatka za palcem zgarnia grudki i kupy (pojemność 3, łatwy 5)
  i trzeba je donieść do kosza; kubek dosypuje żwirek. Żwirek to siatka wysokości (`lfDig` / `lfAdd`): koty kopią dołki, wyrzucają żwirek na podłogę,
  siusiu w dołek do dna = kałuża, którą naprawia dopiero dosypanie żwirku (robi się wielka grudka). Kupy rysunkowe z oczkami, smród (zielone fale, muchy, mgła,
  więdnący kwiatek), smrodometr pełny przez 3 s = „Smrodmageddon” (przegrana; „Łatwy” w menu — smród rośnie ~2× wolniej, cierpliwsze koty).
  Koty (`models/pets.js`, 9 maści): Czoko (pręgowany dachowiec), Siuśka (sika co chwilę), Kopek (koparka), Plamka (sika zawsze w to samo miejsce → dołek do dna, kałuża), Tarzan (tarza się, rozgniata grudki), Pudło
  (tyłek za burtą), Bonifacy (gruby, mega kupa i pierd), Łapek (wytrąca łopatkę), Tygrysek (siedzi i syczy — 3 pogłaskania), kocięta (małe kupki).
  Kolejka: miauczenie coraz głośniej (`lib/audio/cats.js`), dymki tylko przy ważnych sytuacjach; nad czekającym kotem pasek „pęcherza” (pełny → siusiu
  na kapcie / doniczkę / dywanik). Za brudno (ważone: kupki kociąt i połówki grudek za pół, świeże siusiu 0; limit 8, łatwy 11) → kot nie wchodzi
  i sika obok; nad kuwetą ostrzeżenie „Prawie za brudno!” / „Za brudno!”. Koty sikają w losowych miejscach (Siuśka szuka świeżego żwirku),
  nowy kot przedstawia się przy 1. wejściu. Kałuża na dnie: błysk, kręgi, żółty żwirek wokół i dymek z kubkiem; naprawia ją tylko dosypany żwirek. Modele kotów: futro z warstw (maska przy oczach i nosku), oczy z tęczówką na wypukłej tarczy,
  patrzą na łopatkę, uszy po sobie przy złości, cień pod kotem. Stuknięcie kota: w kolejce
  głaskanie (+cierpliwość), w kuwecie przegonienie, przy „robieniu” syk. Laser i saszetka odciągają koty (odnawiają się), w finale wąż strażacki
  „Rzeka Herkulesa” zmywa wszystko (2 razy). 7 poziomów (`kuweta/levels.js`): kuweta rośnie, kotów przybywa, finał „Stajnia Augiasza” z falami
  (co ~30 s wszystkie koty naraz chcą do kuwety; na Łatwym połowa). Koty wskakują do kuwety z różnych stron (obchodzą ją dookoła, miejsce rezerwowane).
  Na Normalnym od poziomu 2 kot czasem zakopuje głęboko (`buryDeep`): rzeczy nie widać, zostaje brązowawa górka i słaby smród — trzeba pogrzebać łopatką w tym miejscu.
  Siuśka często wraca zaraz po wyrzuceniu do kosza („Posprzątane? To siku!”; Normalny 65%, Łatwy 30%).
  Koniec zmiany → „Ostatnie sprzątanie!” → „CZYSTO!”… i gag (`gagUpdate`): zwykle Czoko wskakuje sikać, czasem fałszywy alarm („…jednak nie”),
  cała ekipa naraz albo siusiu obok czyściutkiej kuwety („Szkoda brudzić!”); `TEST.G.gagMode` wymusza wariant. `?test` (`TEST.robot` — automatyczny sprzątacz do balansu: `lazy`, `skill`,
  `useSpec`), `?lite`, `?hq`, `?el=47`, `?poziom=3`, `?wszystkie`.
- `mikrodoktor/` — Mikro-Doktor: Dentysta, dla 4–6 lat, tylko poziomo, bez przegranej. 4 zęby trzonowe z kostek cukru (woksele 0,5: 16×14×16, korona 8×7×8 w świecie; szkliwo, zębina,
  miazga, pod spodem korzeń; `teeth.js`) stoją na falujących, aksamitnych pagórkach dziąseł (`mouth.js`: teren `gumY`, ślina na języku, warga, lampa dentysty jako słońce —
  wędruje po górze kadru przez cały poziom, razem ze światłem i cieniami). Kamera z prawej-przodu i z góry: rząd zębów skręca w prawo w dół jak łuk, widać czubki.
  Bakterie-budowlańcy w kaskach (`crew.js`): kopacz z kilofem, rusztowacz (4 piętra po 2 kostki, z góry kopią dziury w czubku), alpinista (hak na przednią krawędź czubka, wspina się po ścianie zęba z dala od rusztowań, potem rozbiera czubek),
  taczkarz, młot pneumatyczny, wywrotka; wchodzą z boków i zza zębów, kawałki zęba wynoszą za ekran albo wyrzucają łukiem przed ząb (licznik „brakuje kostek” w HUD liczy też te na ziemi). Kopią „wszerz przy sobie” (najbliższa widoczna kostka w zasięgu rąk, za głęboko → inne miejsce) z ziemi, z rusztowań (zasięg 3,2 — kopią kilka kostek, zanim zejdą) i z czubka — rozbiórka: wszyscy na zębie razem zdejmują najwyższą warstwę, każdy inną kostkę, od najwyższego punktu aż nisko nad korzeń (`topWork`); kolizja na czubku: łobuz (~3 kostki szerokości) stoi na najwyższej kolumnie pod całym ciałem (`footY`), nie wpada w dziurę; zbudowane rusztowanie → budowniczy wchodzi na czubek; z czubka schodzą skokiem z przedniej krawędzi; młot pneumatyczny — w głąb. Zdrowie zęba liczone głównie ze szkliwa, ubytek ×3. Kilof zdejmuje kostkę w chwili uderzenia w animacji (`CREW.SWING`, `CREW.HIT`). Taczkarz bez roboty czeka za ekranem. Pomost rusztowania z desek ze szparami (widać pracę pod spodem). Bez dymków z tekstem — mówi lektor (napisy na dole). Żelek (cukrowa dostawa) wypuszcza słodkie, szybsze bakterie.
  Narzędzia (przeciągane działają kawałek nad palcem, korpus odchylony w prawo, by nie zasłaniał): z lewej palec (pstryk do śliny; drugi raz — tonie z bąbelkami), szczoteczka (zmiata, czyści żółte plamki, rozkleja rusztowania i żelka), młotek
  (rusztowania, wywrotka, „BONK”), linę przecina stuknięcie; z prawej (poz. 3) wiertarka budowlana (tylko brązowa próchnica), żywica (plomba jak beton) i lampa UV (utwardza plomby; jej światło oszałamia łobuzów — stoją, drżą i świecą fluorescencyjnie; w poziomie nocnym jest latarką).
  Słodycze spadają z góry (`SWEETS` w `game.js`): miś żelek (3 kolory), cukierek w papierku, lizak, czekoladka, pączek — kurczą się od szczoteczki; cukier to źródło bakterii: póki słodycz leży, wykluwają się z niej słodkie łobuzy (wyskakują łukiem i rosną), a większość łobuzów ze scenariusza też wychodzi ze słodyczy zamiast zza ekranu.
  Maszyny złych bakterii (`machines.js`, modele w `crew.js`) jeżdżą razem z wywrotkami po jednej drodze przed zębami (`ROAD_Z`; pas łobuzów `LANE_Z` jest bliżej zębów) i nie przenikają się: każdy pojazd rezerwuje odcinek od miejsca postoju do celu (`roadFree`), a gdy droga jest zajęta, czeka albo wjeżdża później. Młotek: każde uderzenie zostawia wgniecenia i okopcenie, odpadają części, maszyna się przechyla i dymi; po ostatnim rozpada się w miejscu na części, a kierowca ucieka. Koparka (obraca samo nadwozie, ramię z IK gryzie ścianę zęba), dźwig (wysięgnik teleskopowy, gondola zabiera łobuza sprzed dźwigu i wysadza go na czubku, ~5 s na kurs), kwasiarka (cysterna z działkiem pryska zielonym kwasem → brązowe plamy próchnicy: wiercenie, plomba, lampa), boss Kombajn Próchnicy (tarcza jeździ w bok i frezuje cały dół przodu zęba na głębokość `BORE_D`, potem jedzie do następnego; co 4 uderzenia się cofa, po 14 rozpada).
  Bakterie-specjaliści (każda robi co innego): maziaj smaruje żółtym nalotem (szczoteczka; nieczyszczony brązowieje), kwasik pryska kwasem — kostki brązowieją bez kucia (wiertarka + plomba), saper podkłada dynamit z lontem (8 s; stuknięcie palcem,
  szczoteczką lub młotkiem wrzuca go do śliny, inaczej wyrywa do 16 kostek), osiłek z wielkim młotem (pierwszy pstryk zrzuca kask, drugi wyrzuca). Kucie nie zmienia koloru kostki: pęka (kurczy się, `t.crk`) i odpada; brąz robią tylko kwas i nalot.
  Narzędzia przeciągane (szczoteczka, wiertarka, żywica, lampa) działają `toolOff()` nad palcem (24% wysokości ekranu), żeby palec nie zasłaniał końcówki.
  Słodycze leżą na brzegu śliny za drogą (nie blokują pojazdów), bakterie je omijają. Noc: poziomy 5 i 7.
  Kawałek zęba na ziemi — stuknij, wraca na miejsce. Plomba (żywica + lampa) łata też dziury wykopane przez łobuzy — wypełnione kostki liczą się do zdrowia zęba (żywica 80%, utwardzona 100%). 7 poziomów (`levels.js`: Pierwsze łopaty, Rusztowania, Dziura w zębie!, Słodki napad, Nocna zmiana (ciemno, łobuzom świecą oczy i latarki, lampa UV oświetla i oszałamia), Dźwigi i koparki, Kombajn Próchnicy — 95–170 s; przełącznik w menu Dziecko / Dorosły (`MODE()`, zapis w `localStorage`): dorosły — szybszy scenariusz ×1,45, szybsze łobuzy, rusztowania i wspinaczka; z gotowego rusztowania budowniczy od razu wchodzi na czubek; czas = droga lampy, `wait` zatrzymuje scenariusz do wykonania samouczka; brakującego łobuza dosyła, po 25 s rusza dalej),
  gwiazdki za zdrowie zębów (progi na poziom; bez grania 1 gwiazdka); finał poziomu: kamera odjeżdża, zęby się śmieją, konfetti. Grafika: matowe materiały (bez mapy otoczenia i iskierek na zębach — nie było ich widać, a kosztowały), poświata, rozmycie brzegów kadru i winieta (`lib/3d/post.js`), kłęby dymu, piany i oparów (`cloud`), błyski na czystych zębach; jakość 1–3 (piksele, cienie) startuje od najwyższej i sama spada, gdy klatki trwają za długo (`autoQuality`). Dźwięki syntezowane (`sfx.js`), lektor. `?test` (`TEST.step/render`, `tools/quick.mjs`), `?lite`, `?hq`, `?q=1..3` (stała jakość),
  `?poziom=3`, `?wszystkie`, `?el=40&az=10&fov=30` (kamera).
- `brzuszek/` — Mikro-Doktor: Brzuszek, druga ścieżka Mikro-Doktora (w obu menu dwa rzędy ścieżek: Trawienie — Ząbki, Brzuszek; Oddychanie — Płuca), dla 4–6 lat, tylko poziomo, bez przegranej. Mikro-łódź podwodna płynie sama przez przewód pokarmowy człowieka
  Trasa **Płuca** w tym samym silniku (`lungs.js` — poziomy, `airway.js` — oddech, jazda w bańkach, kaszel; `?trasa=pluca`; plan: `brzuszek/PLAN-pluca.md`): od głębi do nosa — pęcherzyki (kieszonki, bańki do jazdy, Wirus Grypy), oskrzela i tchawica (podkowy chrząstki, rzęski, kaszel pcha do przodu, krtań ze strunami głosowymi), gardło i nos (nagłośnia zamyka drogę przy przełykaniu — trzeba poczekać, slalom między małżowinami, włoski w nosie rozchylają się przed łodzią, gluty kleją się do szyby, Król Kataru; finał: „A… a… Apsik!” — łódź wylatuje z nosa do chusteczki); wrogowie tylko z płuc jako skórki (`skins`) na zachowaniach z jelit; bąbelki tlenu zamiast witaminek; muzyka `breeze`, `windpipe` i `sniffle` (flet w `lib/audio/songplayer.js`); nagłośnia i małżowiny w `obstacles.js` (ta sama reguła kolizji co fałdy); `setPath` podmienia poziomy, mapę i postęp.
  (`route.js`: 4 poziomy w prawdziwej kolejności — przełyk, żołądek, jelito cienkie, jelito grube z odbytnicą (pościg kupy na końcówce) i finałem w sedesie; jelita skrócone), mapa ciała z trasą na żywo zawsze w rogu (`map.js`, jak w podręczniku: wypełnione narządy — żołądek J, wątroba z pęcherzykiem, trzustka, zwoje jelita cienkiego, jelito grube z hałstrami; w grze kadr tułowia bez rąk i duża pulsująca kropka; pozycja = postęp na trasie, nie geometria 1:1). Złodziejka po zestrzeleniu oddaje wszystkie witaminki — lecą do łodzi. Dobra bakteria doganiana przez szefa w pościgu chowa się w ścianę. Przy starcie poziomu `warmShaders()` kompiluje shadery wszystkich modeli (też dla lusterka), żeby gra nie przycinała się w trakcie.
  Sterowanie jak w Taxi: przechylanie telefonu (główne, nie rusza kamery) albo przyciski ◀ ▶ (z lewej) i zielony BOOST na skos w lewo w górę od FIRE (z prawej); w poprzek rury: przechył ustawia kąt bezwzględnie (ile przechylisz, tak wysoko na ścianie: 2° martwej strefy, 24° = najwyżej, `TILT_ABS`), przyciski / strzałki — kąt względny, łódź zostaje tam, gdzie ją puścisz; od siebie szybciej. Strzał: FIRE albo stuknięcie bakterii lub pustego miejsca — pocisk wylatuje z działka łodzi i leci prosto do celu (w każdym widoku); FIRE sam wybiera cel — najbliższą złą bakterię przed łodzią, w obu trybach. 3 widoki (📹 / C): z kabiny (rama szyby), za łodzią, z daleka — kamera bez przekrzywiania (góra obrazu = góra jelita; z kabiny kamera w łodzi, zza łodzi idzie za nią po obwodzie w połowie; patrzy wzdłuż jelita, obiekty tuż przy niej znikają); lusterko przy pościgu i złodziejce.
  Rura `gut.js` (jedna geometria, fałdy/kosmki (870 na odcinek — 3× rzadziej, płynność)/hałstry, fale perystaltyki w shaderze, płyn, kwas), modele `models.js` (łódź z doktorem, bakterie z oczami — nieregularne bryły `lumpGeo` z rzęskami `fuzzGeo`, matowe, cętkowane, kupy, pierdy, jedzenie, witaminki — kapsułki pół kolorowe, pół białe, w poprzek widoku, power-upy), dźwięki `sfx.js`.
  Szefowie (`bosses.js`): w połowie każdego poziomu mini-szef na arenie (bąbel powietrza / gazów, pancernik z tarczą (u dorosłego tarcza obraca się tylko do ±0,45 rad — z boku zawsze odsłonięty), wirus-jeżozwierz z pierścieniem kolców, mama owsik w dziurach), na końcu szef albo pościg: Helikobakter, tasiemiec, korek z kupy, królowa gronkowców, wielka kupa.
  Przeszkody do ominięcia sterowaniem (`obstacles.js`; fałdy z dziurą są w kodzie, ale wyłączone we wszystkich poziomach — za trudne żyroskopem): żółć (strumień spycha w bok, chlapie na szybę), śluz (klei się do szyby, spowalnia), kwas na dnie żołądka i kałuże po kroplach.
  Działko się nie przegrzewa (kod przegrzania wyłączony w `HEAT`). Sprytne bakterie: unikacz (uskakuje przed pociskiem), pancernik (tarcza — strzał z boku), złodziejka witaminek (podpływa z tyłu, widać ją w lusterku).
  Muzyka (`lib/audio/songplayer.js` + `lib/audio/songs.js`, utwór poziomu w `LEVELS[i].song`): harfa, elektryczne pianino, kalimba, fortepian w stylu Rez, finał z wiolonczelą; warstwy rosną z postępem trasy, BOOST przyspiesza, potworek (mini-szef, złodziejka tuż za łodzią) ciemni, szef = pełny skład, uderzenie tłumi; strzał i witaminka grają nuty w rytmie (bez muzyki — dawne dźwięki), serce bije w tempie utworu. Menu bez muzyki.
  Tryb Dziecko / Dorosły w menu (`?dorosly`): dorosły — szybciej, na zakrętach prąd znosi łódź na zewnętrzną ścianę (trzeba kontrować, inaczej ociera się i zwalnia), mocniejsi szefowie, ruchome fałdy, kwas zabiera witaminki, trudniejsze gwiazdki; nadal bez przegranej.
  Rozwidlenie (`appendix.js`): w jelicie grubym złote drzwi do wyrostka — osobna, ślepo zakończona rura z witaminkami i 5 złotymi gwiazdkami, potem powrót za drzwi; kto je minie, nic nie traci.
  Lektor (mowa przeglądarki) tylko w trybie Dziecko: krótsze wersje zdań (`VOICE` w `game.js`, napis zostaje pełny), każde raz na poziom, nie przerywa sam siebie.
  Jedna reguła kolizji `collideAll` w `ents.js` (test liczy przenikania: 0; zaklinowane jedzenie zostaje rozgniecione). Cały plan gry (zwierzęta, wyrostek, dwunastnica…) w `brzuszek/PLAN.md`.
  `?test` (`TEST.start(lv)`, `TEST.step(s, dt, bot)` — bot 0..1, `null` = nikt nie gra; `TEST.G.adult = true` przed startem, `TEST.skipFork = 1` — bot omija wyrostek), `?lite` / `?hq`, `?poziom=N`, `?wszystkie`, `?cam=0..2`, `?ctrl=buttons`, `?dorosly`.
- `narty/` — pingwin zjeżdża ze stoku na brzuchu i nartach (3D, tylko poziomo), **sterowanie żyroskopem** (`lib/input/tilt.js`: przechył w lewo / w prawo = skręt, do przodu = szybciej, do tyłu = wolniej; środek ustawia się przy starcie, guzik 🎯 ustawia go ponownie). Bez żyroskopu: guziki ◀ ▶ + 💨 albo strzałki / WASD. Trasa 1000 m z zakrętami, losowa przy każdym zjeździe (`narty/slope.js`: teren, przeszkody, rybki, skocznie; ziarno `?s=123`). Bez przegranej: drzewo / kamień przewraca pingwina i zwalnia, bałwan się rozpada, skocznia daje salto, rybki to wynik (1–3 gwiazdki, zapis w przeglądarce). Grafika (`narty/fx.js`): niebo ze słońcem i chmurami (shader), ciepłe niskie słońce z długimi cieniami (cienie tylko bez `?lite`), promienie i flary (nakładka CSS `#sunfx`), trasa to mieszanka ubitego śniegu i szklistego, półprzezroczystego lodu jak w Tux Racerze (`iceField` w `slope.js`: pasy i plamy, inne w każdym zjeździe; lód = mroźny spód z żyłkami + tafla z pęknięciami i połyskiem z mapy nieba, na lodzie szybciej i ślisko), ślady nart i wgniecenie od brzucha tylko na śniegu, kryształy i bloki lodu, turkusowe tafle „turbo” ze strzałkami, migoczący śnieg i puder; słońce za każdym razem w innym miejscu (`?sun=az,el` do testów), drzewa ze scalonej siatki z kolorami wierzchołków (`narty/trees.js`), muzyczka (`narty/music.js`, rośnie z prędkością). Żyroskop: pełny skręt już przy 15° / 10° / 7° przechyłu (czułość w menu, wygładzanie). Lektor + dźwięki syntezowane. `?test` (szybkie testy, `tools/quick.mjs`; `TEST.step(s, dt, bot)` z autopilotem), `?lite`, `?ctrl=buttons`.
- `egzorcysta/` — Egzorcysta vs Chołota w 3D (przeróbka gry 2D z repo `egzorcysta-vs-cholota`, tylko poziomo): obrona zagrody w rzędach 9×5.
  **Logika bez zmian** (`js/` skopiowane z gry 2D: dane, poziomy, stan, logika, obrażenia, tryb chołoty, UI, dźwięk), nowy silnik grafiki:
  `js/swiat3d.js` — kamera ortograficzna pochylona o 32° tak, że płaska plansza z logiki (PX, RY, FY) trafia w te same miejsca ekranu,
  więc dotyk, karty i efekty działają jak w 2D; plansza 3D (`#g`, WebGL) pod przezroczystą nakładką 2D (`#c`: pasek, karty, napisy, menu).
  Menu, almanach, karty i okienka dostają klatki wyrenderowane z modeli 3D (`js/ikony3d.js`: drawEnemyKey / drawDef jak w 2D), pokaz działania
  sprzętu to mały świat 3D (`W3.demoRender`). Modele w stylu „rysunek → komiks 3D” (toon + kontur, satyrycznie, szczegółowo): `js/kit3d.js`
  (X3: bryły sklejane w jedną siatkę z kolorami wierzchołków na przegub — ~20 wywołań rysowania na postać), `js/rig3d.js` (ludzik),
  `js/modele_*.js`; `?styl=miekki` — matowy styl jak słodziaki z Ogródka. `?day=14` (albo `#day=14`) — otwarte noce 1–14, `?play=5` — od razu noc 5
  (`&zly` — tryb chołoty), `?test` (szybkie testy: `TEST.start(li)`, `TEST.step(s)`, `TEST.render()`, `TEST.sheet('trup,dziad','walk')` — arkusz modeli,
  `TEST.board('trup,milicjant','gumofilce,szafa',9)` — plansza), `?lite`, `?hq`, `?el=32` (kąt kamery). Zapis wspólny z grą 2D (`evc_save_v1`).
  Jeden plik do artefaktu: `node tools/build.mjs egzorcysta --offline --q "day=16"` → `dist/egzorcysta.html` (three.js w środku, wszystkie noce otwarte).
- `zle-owoce/` — gra 2D (canvas, bez three.js): `kreska.js` (silnik ręcznej kreski), `postacie.js` (owoce, części, przeciwnicy, tła), `game.js` (zapis, dźwięk, kreator, walka); z `lib/` tylko `common/dom.js`.
- `kosmopatologia/`, `zoopatologia/` — gry 2D (canvas, pikselowa grafika) przeniesione z osobnych repo (stan z 2026-11-08: kosmopatologia `c5066df`, zoopatologia `7a5440b`; historia zostaje tam). `index.html`, `css/app.css`, `js/*.js` w kolejności z `index.html`; PWA: `manifest.json` + `sw.js` (offline). Nowy plik w `js/` → dopisz do `CORE` w `sw.js` i zmień `VERSION`.
- `steam-tactics/` — Brass & Steam Tactics: turowa taktyka na siatce (steampunk, pixel-art z modeli 3D: render w niskiej rozdzielczości, paleta, kontury — `pixel.js`). Zasady deterministyczne (`core.js`, testy `node --test steam-tactics/*.test.mjs`), AI w Web Workerze (`ai.js`), online P2P przez PeerJS (`net.js`, tylko na GitHub Pages — w artefakcie nie działa). Modele `models/steam-army.js`, `models/steam-town.js`; dźwięki `lib/audio/battlesamples-data.js` + `lib/audio/gunsamples-data.js` (GPL-2.0, patrz `steam-tactics/CREDITS.md`). Teksty i dokumentacja gry po angielsku (`README.md`, `DECISIONS.md`, `CREDITS.md`). `?test` → `window.TEST`.
- `wielblady/` — Szybciej, wielbłądy!: wyścig sześciu wielbłądów wokół piramidy na żywo i zakłady (3 etapy: rano, zachód, noc), z botami albo online do 6 osób.
  `core.js` — silnik bez DOM: wyścig, kursy z symulacji Monte Carlo (`sampleFor`, po kawałku w klatce), zakłady, psikusy, boty, migawki sieciowe (testy: `node wielblady/core.test.mjs`);
  `sdf.js` + `camel.js` — model wielbłąda (siatka z pola odległości, chód z IK, garb/ogon/język na sprężynach); `swiat.js` — tor, piramida, pory dnia, burza, kurz; `widok.js` — płynny ruch i reżyser kamery;
  `ui.js`, `teksty.js`, `dzwieki.js`; `net.js` — WebRTC przez PeerJS jak w steam-tactics (gospodarz liczy, goście dostają migawki; tylko na GitHub Pages — w artefakcie nie działa); `main.js` — menu, pętla, `?test` → `window.TEST`.
  Dźwięki: `desertsamples-data.js` (Scratch, CC BY-SA 2.0), `camelsamples-data.js` (Freesound, CC0). Czcionka Changa (OFL) w `font.css`.
- `orig/` — oryginalne artefakty (tylko do odczytu); `tools/split.mjs` zrobił z nich pierwszy podział (jednorazowo).

## Katalog

<!-- KATALOG: node tools/catalog.mjs -->
| plik | linie | gry | co zawiera |
|---|---|---|---|
| `lib/3d/comic.js` | 64 | bryki klinika egzorcysta | Styl „komiks”: kreskówkowe cieniowanie (toon) + czarny kontur odwróconą skorupą, bryły wyciągane z obrysu 2D. |
| `lib/3d/glow.js` | 59 | pszczoly wielblady | Świetlne dodatki (addytywne, bez cieni): GLOW.sprite(kolor, rozmiar) — miękka poświata; GLOW.beam(promień0, promień1, wysokość, kolor, siła) — snop |
| `lib/3d/guide-arrow.js` | 16 | taxi piraci | Strzałka „jak w Crazy Taxi” (Taxi, Piraci): płaska, z ciemnym obrysem, zawsze na wierzchu (bez testu głębi), nad pojazdem. |
| `lib/3d/icons.js` | 27 | klinika ogrodek kurnik kuweta mikrodoktor brzuszek | Ikony z prawdziwych modeli 3D (zamiast emoji): osobny mały renderer z przezroczystym tłem, kamera dopasowana do bryły. |
| `lib/3d/particles.js` | 28 | ciuchcia taxi potwor zniwa ogrodek pszczoly kurnik narty kuweta mikrodoktor | Cząsteczki (iskry, kurz, krople, plewy): jedna chmura punktów w scenie, bufor cykliczny. |
| `lib/3d/post.js` | 55 | pszczoly mikrodoktor brzuszek wielblady | Efekty ekranowe (bez dodatków three.js): poświata jasnych miejsc (bloom), lekkie rozmycie góry i dołu kadru (wygląd miniatury), winieta. |
| `lib/3d/shapes.js` | 69 | ciuchcia taxi potwor zniwa ogrodek pszczoly kurnik narty kuweta mikrodoktor brzuszek steam-tactics wielblady | Bryły „miasta” (Ciuchcia, Taxi, Żniwa): tex(w, h, rysuj) — tekstura z płótna, lam/pho — materiały, mesh/box/cylX/Y/Z/rbox/ell/cone |
| `lib/3d/sky.js` | 39 | ciuchcia taxi potwor zniwa ogrodek kurnik | Niebo i pogoda dla gier „z miastem” (Ciuchcia, Taxi, Żniwa): kopuła z gradientem, słońce, księżyc, gwiazdy, |
| `lib/3d/smoke.js` | 20 | ciuchcia taxi potwor kurnik | Dym i para (kłęby z komina, rury wydechowej): 48 duszków, rosną i bledną, znosi je wiatr z pogody (WX.wind). |
| `lib/3d/three.js` | 4 | ciuchcia taxi potwor zniwa pralnia arka rafa piraci bryki klinika ogrodek pszczoly kurnik narty kuweta mikrodoktor brzuszek steam-tactics wielblady | Skróty three.js wspólne dla gier 3D i plików lib/3d, models/: T = THREE, PI, TAU = 2π. |
| `lib/3d/vertex-color.js` | 18 | pszczoly wielblady | Bryły z kolorem w wierzchołkach, sklejane w jedną siatkę (jedno rysowanie na model): vcPart(geo, kolor, x, y, z, rodzic) — część, |
| `lib/3d/view.js` | 6 | ciuchcia taxi potwor zniwa ogrodek pszczoly kurnik narty | Dopasowanie widoku do okna: const resize = fitView(renderer, camera); addEventListener('resize', resize) |
| `lib/3d/weather.js` | 18 | ciuchcia taxi potwor zniwa ogrodek kurnik | Pogoda „miasta” (Ciuchcia, Taxi, Żniwa): applyWeather(w, świat) ustawia niebo, mgłę, słońce, światło nieba, chmury, okna nocą, |
| `lib/3d/zoo-kit.js` | 6 | pralnia arka piraci klinika | Pomocniki 3D z modułu ZOO (models/animals.js) jako nazwy globalne — styl „słodziaków”: Pralnia, Arka, Piraci, Klinika. |
| `lib/audio/ambience.js` | 19 | ciuchcia taxi potwor | Dźwięk gier z pojazdami (Ciuchcia, Taxi): initAudio() zakłada AU (kontekst, kompresor, bufor szumu) i stałe pętle: |
| `lib/audio/aud.js` | 43 | bryki klinika | Dźwięki syntezowane w Web Audio (bez plików) — klocki z własnym stanem AUD (styl Dzikich Bryk). |
| `lib/audio/battlesamples-data.js` | 150 | steam-tactics | Wygenerowane przez tools/battlesamples.mjs — nie edytować. Próbki [głośność, PCM16 22,05 kHz mono base64] dla lib/audio/samples.js. |
| `lib/audio/camelsamples-data.js` | 3 | wielblady | Nagrania wielbłądów — [głośność, PCM16 22,05 kHz mono base64] dla lib/audio/samples.js. Buduje: node tools/camelsamples.mjs |
| `lib/audio/cartoonsamples-data.js` | 230 | kurnik | Wygenerowane przez tools/extractsamples.mjs — nie edytować. Próbki [głośność, PCM16 22,05 kHz mono base64] dla lib/audio/samples.js. |
| `lib/audio/cats.js` | 57 | kuweta | Odgłosy kotów (syntezowane, bez plików) na wspólnym stanie AU z lib/audio/synth.js: |
| `lib/audio/catsamples-data.js` | 94 | kuweta | Wygenerowane przez tools/catsamples.mjs — nie edytować. Kocie nagrania (mp3 base64) dla lib/audio/catsamples.js. |
| `lib/audio/catsamples.js` | 45 | kuweta | Nagrane kocie odgłosy (CC0, Freesound) w miejsce syntezy: MIAUS ma API MIAU z lib/audio/cats.js, nagrania zamiast syntezy w: |
| `lib/audio/critters.js` | 115 | ogrodek pszczoly kurnik narty kuweta mikrodoktor brzuszek | Odgłosy zwierzaków i ogródka (syntezowane, bez plików) na wspólnym stanie AU z lib/audio/synth.js. |
| `lib/audio/desertsamples-data.js` | 187 | wielblady | Próbki na wyścigi na pustyni — [głośność, PCM16 22,05 kHz mono base64] dla lib/audio/samples.js. |
| `lib/audio/diesel.js` | 29 | taxi zniwa egzorcysta | Niski, klekoczący silnik diesla (traktor, kombajn): dieselProfile, dieselCreate, dieselSet(obroty, gaz). |
| `lib/audio/engine.js` | 50 | taxi | Silnik spalinowy z biegami: stałe generatory sterowane obrotami, strzały z wydechu, pisk opon, syrena. |
| `lib/audio/gunsamples-data.js` | 368 | steam-tactics | Próbki [głośność, PCM16 22,05 kHz mono base64] dla lib/audio/samples.js: strzał, śmigło, zamek, zatrzask, złom. |
| `lib/audio/horns.js` | 31 | ciuchcia taxi | Klaksony i gwizdki pojazdów: hornKind, hornStart (trzymany klakson), whistleStart, trainHornStart, hornStop, hornTap. |
| `lib/audio/monstersamples-data.js` | 209 | potwor | Wygenerowane przez tools/battlesamples.mjs — nie edytować. Próbki [głośność, PCM16 22,05 kHz mono base64] dla lib/audio/samples.js. |
| `lib/audio/music.js` | 32 | pralnia arka piraci | Dźwięk w stylu Pralni / Arki / Piratów: musicInit zakłada AC (AudioContext), master, sfx i mus (efekty, muzyka), nbuf (szum). |
| `lib/audio/samples.js` | 31 | potwor kurnik steam-tactics wielblady | Nagrane próbki zamiast syntezy: sampleBank(DANE) — DANE z pliku *-data.js ({ bank: [[głośność, PCM16 22,05 kHz mono base64], …] }). |
| `lib/audio/songplayer.js` | 148 | pszczoly brzuszek wielblady | Odtwarzacz piosenek z warstwami (w stylu Rez): muzyka grana na żywo syntezą Web Audio, bez plików — miękkie instrumenty |
| `lib/audio/songs.js` | 97 | pszczoly brzuszek wielblady | Melodie do lib/audio/songplayer.js — SONG.play(SONGS.nazwa). Każdy utwór ma 4 warstwy: 1 serce i bas, 2 główny puls, 3 tło, 4 melodia na górze. |
| `lib/audio/speech.js` | 15 | ogrodek pszczoly kurnik narty kuweta mikrodoktor brzuszek wielblady | Lektor: krótkie polskie zdania mową syntetyczną przeglądarki (dla dzieci, które jeszcze nie czytają). |
| `lib/audio/synth.js` | 15 | ciuchcia taxi potwor zniwa ogrodek pszczoly kurnik narty kuweta mikrodoktor brzuszek steam-tactics wielblady | Syntezator na wspólnym stanie AU (Web Audio): tone(częstotliwość, czas, fala, głośność, f2, opóźnienie) — ton ze zjazdem, |
| `lib/common/angle.js` | 3 | ciuchcia taxi potwor zniwa pszczoly kurnik wielblady | Kąty: wrap(a) → a w przedziale [-π, π] (różnica kierunków, skręcanie najkrótszą drogą). |
| `lib/common/dom.js` | 4 | ciuchcia taxi potwor zniwa pralnia arka rafa piraci bryki klinika ogrodek pszczoly kurnik narty zle-owoce kuweta mikrodoktor brzuszek steam-tactics wielblady | DOM: $(id) → element; tap(id, fn) — kliknięcie / dotknięcie przycisku (bez domyślnej akcji). |
| `lib/common/math.js` | 4 | ciuchcia taxi potwor zniwa pralnia arka rafa piraci ogrodek pszczoly kurnik narty kuweta mikrodoktor brzuszek wielblady | Liczby: clamp(v, a, b) — przytnij do [a, b]; lerp(a, b, t) — interpolacja liniowa. |
| `lib/common/noise.js` | 5 | ciuchcia taxi potwor zniwa arka rafa pszczoly wielblady | Szum wartości 2D: hash2(x, y) → [0, 1), vnoise(x, y) — gładki szum (plamy na łące, piasek, fale). |
| `lib/common/random.js` | 6 | ciuchcia taxi potwor zniwa rafa ogrodek pszczoly kurnik narty kuweta mikrodoktor brzuszek wielblady | Losowanie z ziarnem (ten sam świat dla tego samego seed): rnd() → [0, 1), rr(a, b) → [a, b). |
| `lib/common/screen.js` | 52 | ciuchcia taxi potwor zniwa pralnia arka rafa piraci bryki klinika ogrodek pszczoly kurnik narty kuweta mikrodoktor brzuszek wielblady | Ekran telefonu: goFS() — pełny ekran; obrotInit({ pion }) — plansza „Obróć telefon poziomo/pionowo” + pełny ekran |
| `lib/input/joystick.js` | 18 | pszczoly | Gałka analogowa na ekranie (jeden palec, płynnie): const J = joystick(el) → { x, y, on, reset() } — x w prawo, y do przodu (w górę ekranu), razem od 0 do 1. |
| `lib/input/tilt.js` | 31 | taxi zniwa rafa narty brzuszek | Przechylanie telefonu (żyroskop) jako sterowanie: stan tilt = {on, x, y, …} (x w prawo, y od siebie, od -1 do 1). |
| `lib/ui/comic.css` | 26 | potwor bryki klinika ogrodek kurnik kuweta | Styl „komiks”: tabliczki-przyciski, okienka, komiksowe napisy w gwieździe, konfetti — Dzikie Bryki, Klinika Zoo. |
| `lib/ui/comic.js` | 8 | potwor bryki klinika ogrodek kuweta | Komiksowy napis w gwieździe (CSS .bub z lib/ui/comic.css) w punkcie ekranu X, Y; znika sam |
| `lib/ui/controls.js` | 8 | ciuchcia taxi potwor pszczoly narty | Przyciski sterowania: holdBtn(id, klucz, keys) — trzymany przycisk ustawia keys[klucz] = 1 (klasa .on); |
| `lib/ui/toast.js` | 6 | ciuchcia taxi potwor zniwa rafa narty wielblady | Krótki komunikat: toast(tekst, ms = 3200) — wstawia tekst do #toast i dodaje klasę .show na ms milisekund |
| `models/anatomy.js` | 358 | klinika | Klinika Zoo — wnętrze pacjenta w rentgenie: kości (świecące, z niebieską poświatą), organy (kreskówkowe, kolorowe), |
| `models/animal-rides.js` | 33 | zniwa | Zwierzęta jako pojazdy (Żniwa): saddle (siodło), rideAnimal (zwierzak z ZOO + siedzisko i kierowca), buildGiraffe, buildElephant. |
| `models/animals.js` | 232 | taxi zniwa pralnia arka piraci klinika ogrodek kurnik narty kuweta | Zwierzęta „słodziaki” (z Pralni Zoo) — samodzielny moduł z własnymi helperami, działa w każdej grze z three.js. |
| `models/buildings.js` | 19 | ciuchcia taxi potwor zniwa ogrodek | Budynki: gableHouse (dom z dwuspadowym dachem), groundPad (płyta), ramp (peron/rampa), nameBoard (tablica z nazwą na słupkach). |
| `models/cab.js` | 39 | ciuchcia taxi potwor | Taksówka i radiowóz: carFace (światła, zderzaki, atrapa, tablice), buildTaxi, buildPolice. |
| `models/cars.js` | 89 | ciuchcia taxi potwor | Auta: mkAuto (podwozie, koła, kierownica, kamera), nadwozie z bocznego zarysu (profGeo), szyby, autobus, wyścigówka, auta AI. |
| `models/farm-animals.js` | 227 | ogrodek kurnik | Zwierzęta z gospodarstwa w stylu „słodziaków” (dopisane do ZOO.MK): królik, kura, krowa, koza, mysz, kurczątko, kura nioska (hen, odmiany), kogut, gęś, pies. |
| `models/farm.js` | 287 | zniwa | Maszyny rolnicze (Żniwa): makeScrew (ślimak), buildCombine (kombajn z hederem zbożowym / do kukurydzy), buildPlough, buildSeeder, |
| `models/farmer.js` | 93 | ogrodek | Rolnik-dziadek w stylu „słodziaków” (dopisany do ZOO.MK.farmer): słomkowy kapelusz, siwe wąsy, okrągłe okulary, |
| `models/flowers.js` | 56 | pszczoly | Kwiaty i łąka z bliska (świat owadów): płatki przepuszczają światło, wszystko kołysze się na wietrze. Obiekt globalny FLOWERS. |
| `models/forest-animals.js` | 99 | ogrodek kurnik | Zwierzęta z lasu i łąki w stylu „słodziaków” (dopisane do ZOO.MK): sarenka, kret, bóbr, lis. |
| `models/grass.js` | 48 | zniwa ogrodek | Kępki trawy i zboża: tuftGeo(rodzaj) → geometria do InstancedMesh (pszenica, kukurydza, trawa…). |
| `models/hats.js` | 10 | pralnia | Czapki dla zwierzaków (Pralnia): mkHat(rodzaj) → Group. Wariant mkHat w models/pirates.js — nie ładować obu. |
| `models/honeycomb.js` | 53 | pszczoly | Plaster miodu: sześciokątne komórki z wosku i świecący miód (własny shader: prześwietlenie, fale, odbłyski). Obiekt globalny COMB. |
| `models/insects.js` | 95 | pszczoly | Owady-słodziaki (łąka, ul): pszczoła z puchatym futerkiem, szerszeń, biedronka, motyl. Obiekt globalny INSECTS. Przód +z, środek w tułowiu. |
| `models/landmarks.js` | 210 | ciuchcia taxi potwor | Budynki Ciuchciowa: dworce (CIUCHCIOWO, BOCIANOWO), domki, kopalnia, tartak, las, zoo, staw z przystankiem, elektrownia. |
| `models/monsters.js` | 183 | potwor | Wielkie stwory do gier o potworach: jaszczur-kaiju na dwóch nogach z płytami na grzbiecie, tyranozaur, triceratops. |
| `models/nature.js` | 7 | pralnia klinika | Przyroda w stylu „słodziaków”: duck (kaczka), tree (drzewo), palm (palma) — (rodzic, x, y, z, skala). |
| `models/people.js` | 19 | ciuchcia taxi potwor zniwa ogrodek | Ludzie: makeFarmer(ręka w górze) — rolnik/kierowca w kapeluszu; pedGroup, pedMats — piesi na chodniku. |
| `models/pets.js` | 259 | kuweta | Koty domowe w stylu „słodziaków” (budulec z models/animals.js): dachowiec pręgowany, szary, rudy, czarno-biały, czarny, |
| `models/pirates.js` | 91 | piraci klinika | Piraci: ludziki (mkHuman), czapki, opaski, wojownicy (mkFighter: zwierzak z ZOO lub ludzik + broń). |
| `models/plane.js` | 13 | taxi potwor | Samolot (Taxi): planeBody(kolor) — kadłub ze skrzydłami i śmigłem, buildPlane — samolot jako pojazd (mkAuto). |
| `models/plants.js` | 161 | ogrodek | Rośliny ogródka w stylu „słodziaków”: rosną, więdną gryzione, trzęsą się ze strachu. Obiekt globalny PLANTS. |
| `models/sea.js` | 354 | arka rafa piraci | Zwierzęta morskie (z Rafy koralowej) — samodzielny moduł: geometria, materiał z animacją wierzchołków. |
| `models/ships.js` | 141 | piraci | Okręty: kadłub (hullGeo, wymiary SH), deski, działa (mkCannon), żagle, flagi, buildShip(opcje) — maszty, wanty, załoga. |
| `models/steam-army.js` | 242 | steam-tactics | Steampunk army units for a tile map (1 world unit = 1 tile), chunky toy-like proportions that stay readable as pixel art: |
| `models/steam-town.js` | 115 | steam-tactics | Steampunk town buildings for a tile map (1 world unit = 1 tile): Victorian houses, factory, airship dock, HQ palace. |
| `models/town.js` | 520 | taxi potwor | Miasto z siatki ulic (Taxi i inne gry w tym samym mieście): losowe kwartały, kamienice, bloki, domki, targ, gospodarstwo, |
| `models/toy-army.js` | 43 | potwor | Zabawkowe wojsko do gier o potworach (bez strzelania na serio): czołg z armatą na poduszki, superbohater w pelerynie, spadochron, poduszka. |
| `models/tractor.js` | 90 | ciuchcia taxi zniwa ogrodek | Ursus C-330: kabina, maska, koła z bieżnikiem, światła, kierowca, tablica rejestracyjna (M.uPlate). |
| `models/trains.js` | 166 | ciuchcia taxi potwor | Pociągi: parowóz z tendrem, wagony osobowe i towarowe, EU07, Pendolino; koła szynowe, sprzęgi, zderzaki. |
| `models/vehicle-parts.js` | 27 | ciuchcia taxi potwor zniwa ogrodek | Części pojazdów: makeWheel (koło z felgą i bieżnikiem), makeSteeringWheel (kierownica), gaugeNeedle (wskazówka zegara). |
| `models/weapons.js` | 39 | piraci | Broń biała i pociski (Piraci): bladeGeo, mkWeapon(rodzaj) — szabla, miecz, rapier, katana, topór, łuk, kotwica, trójząb…, |
| `models/wild-cars.js` | 636 | bryki | Bryki — groźne pojazdy inspirowane zwierzętami, „zespawane” z blach, z nitami i spawami. Bez zwierząt w środku. |
<!-- /KATALOG -->

## Narzędzia

- `npm i` (puppeteer-core, acorn; Chrome z /Applications).
- `tools/chrome.mjs` — wspólny Chrome dla narzędzi: macOS/Linux (`CHROME=` ścieżka), proxy, three.js z `node_modules` gdy CDN niedostępny.
- `node tools/play.mjs [id…]` — każda gra: start, kilka sekund jazdy, błędy JS, zrzut `shots/<id>.jpg` (kafelki launchera). `--orig` / `--dist` testuje `orig/` / `dist/`.
- `node tools/galeria.mjs [kategoria…]` — galeria: błędy budowania modeli, zrzuty `tmp/galeria-*.png`.
- `node tools/build.mjs [gra…] [--offline] [--q "day=16"]` — `dist/<gra>.html`, jeden plik (artefakt Claude): wkleja lokalne skrypty i CSS, usuwa PWA;
  `--offline` wkleja też three.js (z `node_modules`) i pomija Google Fonts, `--q` wbudowuje parametry adresu (`window.GAME_Q`).
- `node tools/deps.mjs [fragment]` — pliki `lib/`, `models/`: które gry je ładują, co biorą z innych plików, kontrakt gry (`scene`, klucze `M`), ukryte zależności i kolizje nazw (kod wyjścia 1, gdy coś jest nie tak).
- `node tools/catalog.mjs` — katalog plików wspólnych w README (linie, gry, opis z nagłówka).
- `node tools/dups.mjs [--all]` — funkcje o tej samej nazwie w kilku plikach, pogrupowane w identyczne warianty (kandydaci do deduplikacji).
- `node tools/fnsnap.mjs > a.json`, potem `--diff a.json` — które funkcje zmieniły treść (przeniesienie między plikami to nie zmiana).
- `node tools/modelhash.mjs [--root DIR] > a.json`, `--diff a.json b.json` — odcisk każdego modelu galerii (geometria, materiały); dowód, że przebudowa lub scalenie wariantów nic nie zmieniło (`DIR`: np. `git worktree` starszego commitu).
- Lokalnie: `python3 -m http.server` → http://localhost:8000/.

Nowa gra: katalog `<id>/` z `index.html` + `game.js`, wpis w `gry.json` (+ `START` w `tools/play.mjs`); potrzebne pliki z `lib/`, `models/` dołącz tagami `<script>` (nagłówek pliku mówi, czego wymaga); `node tools/deps.mjs`, `node tools/play.mjs <id>`, `node tools/catalog.mjs`.
