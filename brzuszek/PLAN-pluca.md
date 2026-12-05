# Mikro-Doktor: Płuca — plan

Druga trasa łodzi podwodnej: drogi oddechowe. Ten sam silnik co Brzuszek (rura, łódź, bakterie, mapa, szefowie);
inna lista poziomów, inne kolory, inna muzyka i własne mechaniki oddechu. Bez porażki, tryby Dziecko / Dorosły jak w Brzuszku.

## Założenia (do potwierdzenia)

- **Menu: dwa rzędy ścieżek.** Rząd 1 „Trawienie”: 🦷 Ząbki · 🦠 Brzuszek. Rząd 2 „Oddychanie”: 🫁 Płuca
  (miejsce na 🫀 Serce później). W prośbie było „drugi rząd: jelita” — przyjmuję, że chodziło o oddychanie, bo jelita są w trawieniu.
- **Gdzie kod:** płuca to druga trasa w grze `brzuszek/` (przełączana w menu bez przeładowania strony, ten sam artefakt do testów),
  a nie osobna gra — inaczej trzeba by kopiować silnik albo przenosić go całego do `lib/`. Postęp (gwiazdki) zapisywany osobno.
- **Start nie jest połączony z „złą dziurką”** przy jedzeniu: wjeżdżamy z wdechem przez nos.
- **Zbierane:** w płucach zamiast witaminek bąbelki tlenu O₂ (niebieskie, świecące); na końcu oddajemy je krwinkom.

## Kolory — „powietrze”, nie różowe jelito

Chłodna paleta: perłowo-błękitna chrząstka (tchawica), lawendowe oskrzela, jasnobłękitne pęcherzyki z czerwoną siateczką naczyń.
Mgła granatowa / morska zamiast bordowej. Na dnie nie ma strumienia płynu — cienka warstwa przezroczystego śluzu.

## Poziomy

| # | Odcinek | Wygląd | Atrakcje | Koniec |
|---|---|---|---|---|
| 1 | **Nos i tchawica** | pierścienie chrząstki (podkowy — tył gładki), dywan rzęsek | wdech w plecy / wydech pod wiatr (rytm oddechu), grudki śluzu jadą „ruchomymi schodami” rzęsek w naszą stronę, kurz i pyłki, wirusy kataru | mini-szef w połowie, rozwidlenie tchawicy (ostroga) |
| 2 | **Oskrzela** | drzewo: co kawałek rozwidlenie, rura coraz węższa, boczne odgałęzienia | **jazda bąbelkami tlenu**: przy rozwidleniu czeka wielki bąbel O₂ — wjazd = łódź w bańce, wdech niesie ją szybko do następnego rozwidlenia (w środku bez obrażeń, można strzelać); dwoinki zapalenia płuc | szef: wielki wirus grypy |
| 3 | **Pęcherzyki płucne** | kiście „winogron”, cienkie ściany, za nimi płyną czerwone krwinki | oddaj tlen: bąbelek w krwinkę → krwinka robi się jaskrawoczerwona i odpływa | **„Apsik!”** — kichnięcie wyrzuca łódź nosem do chusteczki (jak finał w sedesie) |

## Oddech (wszystkie poziomy)

Cykl ok. 5 s: wdech = prąd powietrza do przodu (szybciej), wydech = pod prąd (wolniej). Mały wskaźnik w HUD (płuca się nadymają).
Muzyka oddycha razem z grą (narastanie przy wdechu).

## Muzyka (lib/audio/songs.js)

Bez bicia serca (to znak brzucha). Nowy instrument: flet (dmuchany, z szumem powietrza) i „oddech” — szum narastający i opadający w rytmie oddechu.
- `breeze` — tchawica: flet, harfa, 90 BPM, D-dur lidyjski (jasno, przestronnie)
- `bubbles` — oskrzela: kalimba + pizzicato, skocznie (runda 2)
- `alveoli` — pęcherzyki i finał: dzwonki, flet, chór-pad (runda 3)

## Rundy

1. Menu z dwoma rzędami (Brzuszek i Ząbki), przełączanie trasy, mapa płuc na sylwetce, poziom 1 (pierścienie, kolory, rytm oddechu, śluz na rzęskach), muzyka `breeze`.
2. Oskrzela: rozwidlenia, zwężanie, bąbelki-windy, bąbelki tlenu do zbierania, wirus grypy.
3. Pęcherzyki: kiście, krwinki, oddawanie tlenu, finał „Apsik!”.

Każda runda: test bota i bez gracza, zero przenikań, zrzuty, artefakt.
