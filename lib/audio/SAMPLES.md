# Nagrane dźwięki zamiast syntezy

Synteza (`tone`, `burst`) brzmi jak piszczki, zwłaszcza głosy zwierząt. Lepiej sprawdzają się krótkie nagrania wbudowane w grę.

## Źródła

1. **Biblioteka dźwięków Scratcha**: najlepsza do kreskówkowych gagów i zwierząt (gong, boing, prąd, gwizd spadania, kogut, gęś, pies, kichnięcie).
   - Katalog: https://raw.githubusercontent.com/scratchfoundation/scratch-gui/develop/src/lib/libraries/sounds.json
     (353 wpisy: `name`, `md5ext`, `rate`, `sampleCount`, `tags`).
   - Plik: `https://assets.scratch.mit.edu/internalapi/asset/<md5ext>/get/` (WAV).
   - Licencja: CC BY-SA 2.0, podpis „Scratch Foundation and contributors, https://scratch.mit.edu/credits/”.
     Podpis trzeba zostawić w pliku danych.
2. **Wikimedia Commons**: nagrania terenowe, często w domenie publicznej. Na przykład kura gdacząca po zniesieniu jajka:
   https://commons.wikimedia.org/wiki/File:Hen_announcing_shes_lain_an_egg.ogg (alys / PDSounds, PD).
3. **Freesound, CC0**: podglądy HQ bez logowania, `https://cdn.freesound.org/previews/<id/1000>/<id>_<user>-hq.mp3`.
   Jakość bywa nierówna (szum, odległe nagrania). Wzór: `tools/catsamples.mjs` (koty w Kuwecie).

## Obróbka

- ffmpeg: mono, 22,05 kHz. Wycinek każdego zdarzenia, wyrównanie głośności, krótkie zaniki na brzegach.
- Kilka wariantów jednego dźwięku (`hen`, `hen2`) tworzy jeden bank. Gra losuje albo zmienia warianty i lekko zmienia wysokość.
- Zapis jako **PCM16 base64**. Bufor powstaje synchronicznie przy pierwszym użyciu, bez dekodowania i bez opóźnienia, również na iPhonie.
  Wychodzi około 3× więcej niż mp3, ale krótkie efekty (strzał 0,02 s) grają od razu.
  Format mp3 (`catsamples`) jest mniejszy, ale dekoduje się asynchronicznie i ma cichy wstęp kodeka.

## W kodzie

- `lib/audio/samples.js`: `sampleBank(DANE)`, z funkcjami `play(bank, { delay, vol, rate, loop })` i `throttled(bank, odstęp)`
  (zwierzę odzywa się najwyżej raz na podany odstęp).
- `lib/audio/cartoonsamples-data.js`: Scratch i Commons, 35 banków, 38 próbek. Kurnik buduje z niego cały obiekt `S`.
- `lib/audio/battlesamples-data.js` (`BATTLE_SAMPLES`): Scratch, 21 banków. Wybuchy, gwizd pocisku, grzmot, silnik,
  korba, brzęk, dzwony, fanfary. Buduje go `node tools/battlesamples.mjs` (pobiera, tnie wg `CUTS`, normalizuje szczyt).
- `lib/audio/gunsamples-data.js` (`GUN_SAMPLES`): 5 banków spoza Scratcha — `report` (strzał) i `propeller` z soundfontu
  TimGM6mb (**GPL-2.0**, tekst licencji na końcu pliku), `breech`/`latch`/`scrap` z sound-theme-freedesktop (CC BY-SA 3.0 / CC BY 3.0).
  Gotowe dane bez narzędzia do odtworzenia.
- `lib/audio/camelsamples-data.js` (`CAMEL_SAMPLES`): ryki (`camel`) i pomruki (`camelmoan`) wielbłądów, CC0 z Freesound. Buduje go `node tools/camelsamples.mjs`.
- `lib/audio/desertsamples-data.js` (`DESERT_SAMPLES`): wybór ze Scratcha na wyścigi (publiczność, fanfary, plucie, chrupanie, monety); te same nagrania co w bankach wyżej, zebrane w jeden mniejszy plik.
- `tools/extractsamples.mjs strona.html wyjście.js NAZWA`: wyciąga `const recordings = {…}` z gotowej strony do pliku danych.
