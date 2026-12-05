# Mikro-Doktor: Brzuszek — plan całej gry

Druga ścieżka poziomów Mikro-Doktora (pierwsza: „Ząbki”, `mikrodoktor/`). Mikro-łódź podwodna płynie przez cały
przewód pokarmowy człowieka: od przełyku do odbytu, przez jelita skrócone. Gracz strzela do złych bakterii, zbiera witaminki i power-upy,
a dobre bakterie oszczędza. Klimat: obrzydliwie śmieszny, śluzowaty i kolorowy, jak poziomy „w środku” w kreskówkowych grach z lat 90.
Wzorem jest tylko nastrój, bez kopiowania postaci i poziomów.

## Ustalenia z rozmów (2026-12-04)

- Wiek 4–6 lat, bez przegranej (jak Ząbki): uderzenie = wstrząs, spowolnienie i zgubione witaminki; na końcu 1–3 gwiazdki.
- Jazda (1a): łódź płynie wzdłuż jelita, nie da się zgubić ani utknąć. Sterowanie jak w Taxi:
  - **żyroskop (główny):** przechył w lewo / w prawo przesuwa łódź w poprzek jelita (wjeżdża na ściany jak w rynnie), od siebie = gaz, do siebie = hamulec;
  - **4 przyciski ▲ ▼ ◀ ▶** (i strzałki / WASD);
  - przechył **nie obraca kamery**; kamera zawsze stoi „podłogą jelita w dół”.
- Strzelanie: przycisk **FIRE** (strzał prosto, lekko samonaprowadzany na najbliższą bakterię w stożku przed łodzią)
  **i stuknięcie** bakterii palcem (strzał w to miejsce).
- **3 widoki jak w Taxi** (przycisk 📹 / klawisz C): z kabiny (POV, krawędzie wielkiej przedniej szyby łodzi podwodnej, bez dzioba),
  zza łodzi i z daleka.
- **Mapa na żywo**: cały czas w rogu sylwetka człowieka z narządami, trasa, przebyta część i kropka łodzi. Później zwierzęta (inne sylwetki i trasy).
- Trasa w prawdziwej kolejności i z prawdziwymi proporcjami (skróconymi); zwoje jelita cienkiego tylko na wzór prawdziwych.
- Grafika ma być mocna (telefon da radę): mokre, połyskliwe ściany z naczyniami, światło reflektorów łodzi, mgła, poświata, kosmki, fałdy, śluz, cząsteczki.
- Na razie człowiek (Pan Doktor połknął Mikro-Doktora w kapsułce). Zwierzęta później.

## Trasa (człowiek) — poziomy

Prawdziwe długości: przełyk ~25 cm, żołądek, dwunastnica ~25 cm, jelito czcze ~2,5 m, kręte ~3,5 m, kątnica + wyrostek, okrężnica ~1,5 m,
esica, odbytnica ~15 cm, odbyt. W grze jelito cienkie skrócone ok. 5×, reszta mniej.

| # | Poziom | Wygląd | Zabawa / przeszkody | Szef / finał |
|---|---|---|---|---|
| 1 | **Przełyk** | różowy, podłużne fałdy, zjazd w dół | fale perystaltyki (pierścień zaciska się i jedzie: z tyłu = turbo, z przodu = zwalnia), kęsy jedzenia (pizza, brokuł) | zwieracz wpustu otwiera się → plusk do żołądka |
| 2 | **Żołądek** | wielka komora, fałdy (rugi), jezioro kwasu (świeci, bąble) | krople kwasu z sufitu, pływające jedzenie, bąbelki gazu | **Helikobakter** — wielka spirala wierci wrzód; odźwiernik otwiera się rytmicznie |
| 3 | **Dwunastnica** | żółtawa, okrągłe fałdy | strumienie żółci i soku trzustkowego z boku (brodawka) — omijać | — |
| 4 | **Jelito cienkie** | las kosmków, które się kołyszą, okrągłe fałdy | dużo witaminek (wchłanianie), paciorkowce-węże, gronkowce, które się dzielą | **Tasiemiec** goni łódź, na końcu zagradza drogę |
| 5 | **Kątnica i wyrostek** | rozwidlenie (jedyne prawdziwe) | boczny tunel do wyrostka = pokój bonusowy z gwiazdkami | — |
| 6 | **Jelito grube** | brązowawe, garby (haustra), ciemniej | **bańki gazu = pierd-turbo**, kupy-głazy toczą się z naprzeciwka, owsiki, tłumy dobrych bakterii (nie strzelać!) | wielki korek-kupa do rozstrzelania |
| 7 | **Odbytnica — finał** | coraz ciaśniej | **wielka kupa goni od tyłu** („Uciekaj!”), pierd-turbo | zwieracz się otwiera → wystrzał, plusk w sedesie, spuszczanie wody, „Hurra!” |

Gra łączy niektóre odcinki (dwunastnica z jelitem cienkim, kątnica z grubym, odbytnica z grubym — pościg kupy na ostatnich ~40% poziomu jelita grubego). Wyrostek jest: złote drzwi w ścianie jelita grubego tuż za startem
→ boczny, ślepo zakończony tunel z 5 złotymi gwiazdkami (pokój bonusowy, `appendix.js`), potem powrót za drzwi.

## Bakterie i stwory (bogato!)

Złe (do strzelania), każda z oczami, brwiami i własnym ruchem:
- **Pałeczka** (zielona, rzęski-wici, pływa wężykiem przed łodzią),
- **Gronkowiec** (kiść kulek; trafiony rozpada się na 3 małe),
- **Paciorkowiec** (łańcuch kulek pływający jak wąż; każda kulka osobno),
- **Spirala / Helikobakter** (korkociąg, wierci się w ścianie; szef w żołądku),
- **Wirus-jeżyk** (kolczasta kula, pływa jak mina, pulsuje),
- **Glut** (zielony śluz, przykleja się do szyby w widoku z kabiny → wycieraczka: stuknij szybę),
- **Owsiki** (jelito grube, chowają się w fałdach),
- **Tasiemiec** (szef, goni i zagradza drogę).

Dobre: **probiotyki** (niebieskie i różowe, uśmiech, serduszko); po kontakcie płyną za łodzią i zjadają złe bakterie;
strzał w dobrą = „Ojej! To dobra bakteria!” i mniej gwiazdek.

## Power-upy (pigułki-kapsułki)

- **Potrójny strzał** · **Laser** (ciągły promień) · **Tarcza ze śluzu** · **Magnes** na witaminki
- **Pierd w puszce** (turbo) · **Probiotyki-pomocnicy** (2 drony krążące i strzelające)
- **Antybiotyk** (bomba na cały ekran — ale zabija też dobre bakterie; lektor to tłumaczy)

## Zbieranie

Witaminki A / B / C / D (kolorowe kapsułki) → wynik i ulepszenia łodzi między poziomami (później: sklepik z kolorem łodzi, naklejki).

## Humor

Pierdy (turbo + zielona chmura + dźwięk), bąble, beknięcia na wejściu do żołądka, kupy z oczkami, „burczenie w brzuchu” jako dźwięk tła,
Pan Doktor komentuje z zewnątrz („Ojej, ale mnie łaskocze!”), finał w sedesie.

## Później

- Zwierzęta z Kliniki: żyrafa (2-metrowy przełyk = zjeżdżalnia), słoń (wielka okrężnica), krowa (4 komory żołądka!), pingwin (ryby w żołądku).
- Ciekawostki dla rodzica na mapie („jedzenie jedzie tędy 1–3 dni”).
- Wspólne menu z Ząbkami (dziś: przełącznik ścieżek prowadzi do drugiej strony).

## Technika

- Katalog `brzuszek/` (osobna strona; menu Mikro-Doktora i Brzuszka mają przełącznik ścieżek), wpis w `gry.json`.
- Jelito = krzywa (Catmull-Rom) → własna rura z ramkami bez skręcania („góra” blisko pionu świata), współrzędne (s, kąt);
  ściany: MeshStandardMaterial + `onBeforeCompile` (pulsowanie, fałdy), tekstury z płótna (naczynia, wilgoć, mapa normalnych).
- Mapa: nakładka 2D (płótno), sylwetka + narządy; pozycja na mapie = postęp na trasie.
- `?test` (TEST.step / TEST.render, `tools/quick.mjs brzuszek`), `?lite`, `?hq`, `?poziom=N`, `?wszystkie`, `?ctrl=buttons`.
