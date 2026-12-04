# Agents

- Klasyczne skrypty, wspólny zasięg globalny; kolejność `<script>` w `<gra>/index.html` ma znaczenie. Pliki `lib/`, `models/` zawierają deklaracje (funkcje, stałe, materiały) — bez DOM, `scene.add` ani `rnd()` przy ładowaniu; to robią funkcje `*Init()` wołane przez grę.
- Biblioteki wg funkcji, nie wg gier: `lib/<area>/<name>.js` (`common`, `3d`, `audio`, `input`, `ui`), `models/<category>.js` — po angielsku, **bez nazw gier**. Gra, która zaczyna używać pliku, dodaje tylko `<script>`; nazwy pliku się nie zmienia. Kod tylko jednej gry → `<gra>/`.
- Plik wspólny nie bierze nic z gry poza kontraktem 3D (`scene`, paleta `M`); resztę przez parametry albo stan w samym pliku. Nagłówek pliku: co zawiera, użycie, `wymaga:`.
- Wariant dla jednej gry: parametr / opcja albo druga funkcja obok (inna nazwa); nie kopiuj funkcji do gry. Nie zmieniaj istniejących modeli i dźwięków przy okazji; scalenie wariantów sprawdź `node tools/modelhash.mjs` (przed/po).
- Po zmianie plików wspólnych lub listy `<script>`: `node tools/deps.mjs` (0 ukrytych zależności, kluczy `M`, kolizji), `node tools/catalog.mjs` (katalog w README). Duplikaty: `node tools/dups.mjs`.
- Test: `node tools/play.mjs <gra>` (zero błędów JS), zrzut w `shots/` — tylko zmieniana gra; po zmianie pliku w `lib/` lub `models/` dodatkowo 1–2 inne gry, które go używają (lista z `tools/deps.mjs`). Wszystkie gry tylko na wyraźną prośbę — to strata czasu.
- Szybkie testy (headless Chrome bez GPU = SwiftShader, ~1 s na klatkę): gra obsługuje `?test` — bez pętli rAF, `window.TEST = { step(s), render(), … }`
  (logika liczona bez rysowania, obraz tylko na zrzut), a przy SwiftShader sama włącza słabą grafikę (bez cieni, mniej pikseli). Wtedy:
  `node tools/quick.mjs <gra> "<js>" [zrzut.png] [szer wys]` (kilka naraz: różne `PORT=88xx`) — cały scenariusz w kilka sekund (wzór: `ogrodek/game.js`, koniec pliku).
  Opóźnienia w grze przez czas gry (kolejka), nie `setTimeout`, żeby `TEST.step` je obejmował. Telefon poziomo do sprawdzenia: 986×388 i 844×390.
- Dokładnie oglądaj zrzuty przed oddaniem — na nich widać błędy: pełna grafika (`--q "hq&q=2"`, 986×388), a na zrzucie szukaj przenikających się obiektów, części modeli w powietrzu lub uciętych, rzeczy poza kadrem, zmiany jasności względem poprzedniej wersji. „Zero błędów JS” to nie jest test wyglądu ani grywalności.
- Twórz Artifact jako test: po każdej rundzie zmian `node tools/build.mjs <gra> --offline` i publikacja `dist/<gra>.html` jako artefakt (ten sam przy kolejnych rundach) — użytkownik sprawdza grę na telefonie.
- Kolizje od początku: każdy nowy obiekt w scenie (postać, pojazd, przedmiot) dostaje obrys i trafia do wspólnego sprawdzania; jedna reguła dla wszystkich zamiast łatania pojedynczych przypadków. Test bota liczy przenikania — ma być zero.
- Poziom przed oddaniem: przebieg bez gracza (szkody wyraźne, poziom się kończy) i przebieg bota (da się wygrać); podaj oba wyniki.
- Dotyk: narzędzie przeciągane działa nad palcem, nie pod nim — końcówka ma być widoczna obok palca na telefonie (licz w milimetrach ekranu, nie w pikselach).
- Tylko to, o co poproszono: nie zmieniaj balansu, tempa, długości ani wyglądu rzeczy, o których użytkownik nie pisał, zwłaszcza tych, które pochwalił; własny pomysł obok — zapytaj. Przed oddaniem wypisz wszystkie punkty prośby (także liczby, np. „7 poziomów”) i odhacz każdy.
- Wydajność: telefon docelowy to nowy, mocny model — nie tnij grafiki na zapas. Efekt, którego nie widać na zrzucie przed/po, usuń.
- Git: z sesji w chmurze nie da się usuwać zdalnych gałęzi — powiedz to od razu.
- `orig/` tylko do odczytu; `tools/split.mjs` nie uruchamiać ponownie (nadpisałby zmiany).
- `tmp/`, `dist/`: wyniki, poza repo.
