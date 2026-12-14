# Mikro-Doktor: Płuca — plan

Druga trasa łodzi podwodnej: drogi oddechowe. Ten sam silnik co Brzuszek (rura, łódź, kolizje, mapa, szefowie);
własne poziomy (`lungs.js`), mechaniki (`airway.js`), wrogowie (skórki w `models.js`), kolory i muzyka. Bez porażki, tryby Dziecko / Dorosły.

## Ustalenia

- **Menu (Ząbki i Brzuszek):** dwa rzędy ścieżek — „Trawienie”: 🦷 Ząbki · 🦠 Brzuszek; „Oddychanie”: 🫁 Płuca (miejsce na 🫀 Serce).
- **Kod:** płuca to druga trasa w grze `brzuszek/` (`setPath`, `?trasa=pluca`), przełączana w menu bez przeładowania; postęp osobno.
- **Kierunek: od głębi do nosa.** Wpływamy z krwią do pęcherzyka; wydech, rzęski i kaszel pchają łódź do przodu (jak pierdy w jelicie grubym),
  wdech wieje pod prąd. Finał: „Apsik!” — kichnięcie wyrzuca łódź z nosa do chusteczki.
- **Zbierane:** bąbelki tlenu 🫧 zamiast witaminek.
- **Wrogowie tylko z płuc** (nowe modele na sprawdzonych zachowaniach): wirus kataru (kanciasty, guziczki), dwoinki zapalenia płuc (para w płaszczyku),
  roztocze kurzu (8 nóżek), chmurka dymu (brudzi szybę), Wirus Grypy (szef). Przeszkody: kurz, pyłki, flegma. Bez pajęczyn śluzu z jelit.
- **Kolory:** chłodne — pęcherzyki białobłękitne z czerwonymi naczyniami, tchawica perłowo-lawendowa, mgła granatowa.
- **Muzyka:** bez bicia serca; `breeze` (pęcherzyki: dzwoneczki jak na wietrze, flet, 72 BPM), `windpipe` (tchawica: flet staccato, dzwonki, 90 BPM), `sniffle` (nos: shuffle, kalimba, gwizdek fletu, 104 BPM);
  jeden oddech w grze = 2 takty utworu.

## Poziomy

| # | Odcinek | Wygląd | Atrakcje | Koniec |
|---|---|---|---|---|
| 1 | **Pęcherzyki** ✅ | kieszonki jak kiść winogron, naczynia, oskrzeliki zbiegają się (rura coraz szersza, wloty bocznych gałązek) | **jazda w bańkach**: wpływasz w bańkę, wydech niesie 60 jednostek, w środku nic nie rani, bańka taranuje małe bakterie; mini-szef Wirus Grypy | rura płynie dalej (duże oskrzele) |
| 2 | **Oskrzela i tchawica** ✅ | podkowy chrząstki, dywan rzęsek | **kaszel** co ~10 s: „Uwaga, kaszel!”, ściany się zaciskają, wystrzał do przodu; flegma jedzie z nami; chmurki dymu; mini-szef bąbel | **krtań** — dwie struny głosowe się rozchylają |
| 3 | **Gardło i nos** ✅ | nagłośnia, jama nosa z małżowinami, włoski przy dziurce, światło dnia na końcu | nagłośnia zamyka się przy przełykaniu („Glup!”) — trzeba poczekać; slalom między małżowinami (po kilku uderzeniach małżowina się obkurcza — bez utknięcia); włoski rozchylają się przed łodzią i stworami; gluty kleją się do szyby i spowalniają; mini-szef Król Kataru | **„A… a… Apsik!”** — łódź wylatuje z nosa do chusteczki, chusteczka ją otula |

## Rundy

1. ✅ Menu z rzędami, przełączanie trasy, mapa płuc, pierwsza tchawica (za bardzo jak przełyk — przerobiona w rundzie 2).
2. ✅ Odwrócony kierunek, pęcherzyki z bańkami, oskrzela i tchawica z kaszlem i krtanią, nowi wrogowie, nowa muzyka.
3. ✅ Gardło i nos: nagłośnia, małżowiny, włoski, gluty, finał „Apsik!” do chusteczki, muzyka `sniffle` (bas z kalimbą, gwizdek fletu, 104 BPM).

Każda runda: test bota i bez gracza, zero przenikań, zrzuty, artefakt.
