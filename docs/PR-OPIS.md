# PR: `test/nova-verzija` → `main`

Jedan PR sa svim novim radom. Grane se spajaju u `test/nova-verzija` čim su zelene (`make check`) i prođu brzi
auto-test (`node tools/quick-check.mjs`). Ovaj opis se dopunjuje posle svakog spajanja. Ručna proba:
`docs/PROBA.md`.

## Srpski

### Šta je novo

- **Telefon, prikaz B (3D)**
  - Zum: podrazumevani pogled je širi (1,3× u opsadi, 1,6× u TD-u) i ide do 2,2×. Veliko dugme „−“, zum sa dva
    prsta van palica, zum se pamti. Domaćin šalje šire snimke.
  - Kamera drži junaka u kadru svuda, i u arenama i sobama. Dok je otvoren panel glasanja ili izbora, junak je niže.
- **Odbrana kulama (TD)**
  - Zajednička mapa `td-centar` sa Bunarom u sredini. Gradi se bilo gde na prohodnom tlu, a crveno polje kaže
    razlog. Vide se krug dometa i krug oko Bunara.
  - Lavirint: zatvoren put znači da čudovišta ruše najslabiju i najbližu kulu.
  - Kontrolne tačke i koridori (čudovišta ne zaobilaze lavirint drugim prstenom), histereza puta i lutalice
    samo u gužvi.
  - Panel kule na klik ili tap: Prodaj (70%), Unapredi ili grana, Popravi; tasteri X/Delete i U.
  - Kolona akcija na računaru (T G E F R) i brojač kula na čekiću na telefonu.
  - Najava sledeće kapije: traka, mini-mapa, strelica na ivici ekrana, bljesak i rog.
  - Opcione početne tačke junaka (`heroStarts`), bez ikakve veze igrač ↔ deo mape za gradnju.
- **Bosovi (uzorak: Baba Roga i Baš Čelik)**, `docs/BOSOVI.md`:
  - biblioteka mehanika: „POMERI SE!“, raširite se, skupite se, kugle u boji, sigurni krugovi, totemi;
  - četiri faze i taktika: stajanje i udaranje ne pobeđuje;
  - najava i objašnjenje čake na velikom ekranu i telefonu, lekcija (prvi smrtonosni udarac se preživi);
  - prečica za probu `/siege/?boss=…`;
  - test poštenosti nad svim bosovima: Baš Čelikov udarac u kupi je bio nepošten (0,8 s), sada ima 1,2 s.
- Ranije na `hero-siege`: naslovna strana, nadimak bez automatskog popunjavanja, pozadina na telefonu.
- Alat `tools/quick-check.mjs`: botovi ~5 minuta na svakoj mapi iz lobija, sa izveštajem.

### Šta je provereno

- `make check`: 697 testova (696 prošlo, 1 preskočen), 9/9 merenja brzine, lint i format.
- Brzi auto-test (5 min simulacije, 1 i 4 igrača): `dolina-osam` i `td-centar` bez grešaka, mape validne, bez
  zaglavljenih čudovišta. Bunar 100% (TD sa 4 igrača 82%). Najgori korak je 8,5 ms (opsada) i 7,3 ms (TD).
- U headless Chrome-u: zum, panel kule (1920x891), kolona akcija, kapije, TD traka, slike telefona 844x390.
- Balans TD botovima: težina 1 pobeda (1 i 4 igrača), težina 5 sam gubi, a sa 4 igrača pobeđuje.

### Šta nije provereno

- Pravi telefoni i prava soba preko mreže; igranje ljudi.

### Poznati problemi i rizici

- TD: najgori korak simulacije sa 4 igrača i mnogo rušenja je do ~28 ms (preračunavanje puteva).
- Otvorena TD traka na telefonu prekriva dugmad zuma.
- Kontrolne tačke se ne vide na mini-mapi telefona.
- Bosovi: mehanike imaju samo uzorci. Kugle i krugovi se ne vide na mini-mapi. Na velikom ekranu nema strelice
  ka kugli (na telefonu se vidi stub svetla nad kuglom).
- U uspravnom položaju najavu kapije kratko prekriva poruka „Put zatvoren“.

## English

### What is new

- **Phone, view B (3D)**
  - Zoom: a wider default view (1.3× in Hero Siege, 1.6× in TD), up to 2.2×. A large "−" button, two-finger
    pinch outside the sticks, remembered per device. The host sends wider snapshots.
  - The camera keeps the hero in frame everywhere, including arenas and rooms. While the vote or upgrade panel is
    open, the hero is shown lower.
- **Tower Defense**
  - Shared `td-centar` map with the Well in the centre. Build anywhere on open ground; a red spot says why not.
    The reach circle and the Well ring are shown.
  - Maze: a closed path makes monsters break the weakest, nearest tower.
  - Checkpoints and corridors (monsters cannot bypass the maze via another ring), path hysteresis, and strays only
    when the corridor is crowded.
  - Tower panel on click or tap: Sell (70%), Upgrade or branch, Repair; X/Delete and U keys.
  - Action column for the computer player (T G E F R); the phone hammer shows the tower count.
  - Next gate announcement: top bar, minimap, screen-edge arrow, flash and horn.
  - Optional hero start points (`heroStarts`), with no player-to-map link for building.
- **Bosses (sample: Baba Roga and Baš Čelik)**, `docs/BOSOVI.md`:
  - a mechanics library: "MOVE!", spread, stack, coloured orbs, safe circles, totems;
  - four phases and tactics: standing and hitting does not win;
  - announcements and mechanic hints on the big screen and phone; a lesson (the first lethal hit is survived);
  - a shortcut `/siege/?boss=…`;
  - a fairness test over all bosses: Baš Čelik's cone strike was unfair (0.8 s), now 1.2 s.
- Earlier on `hero-siege`: title screen, no auto-filled nickname, phone backdrop.
- `tools/quick-check.mjs`: bots play ~5 minutes on every lobby map, with a report.

### What was checked

- `make check`: 697 tests (696 passed, 1 skipped), 9/9 performance checks, lint and format.
- Quick auto-test (5 simulated minutes, 1 and 4 players): `dolina-osam` and `td-centar` with no errors, valid
  maps and no stuck monsters. Well at 100% (TD with 4 players 82%). Worst step 8.5 ms (Hero Siege) and 7.3 ms (TD).
- Headless Chrome: zoom, tower panel (1920x891), action column, gates, TD bar, 844x390 phone screenshots.
- TD bot balance: difficulty 1 wins (1 and 4 players); at difficulty 5 a solo player loses, 4 players win.

### Not checked

- Real phones and a real room over the network; human play.

### Known issues and risks

- TD: the worst simulation step with 4 players and many breaks is up to ~28 ms (path recalculation).
- The open TD bar on the phone covers the zoom buttons.
- Checkpoints are not shown on the phone minimap.
- Bosses: only the samples have mechanics. Orbs and circles are not on the minimap. The big screen has no arrow
  to the orb (the phone shows a light pillar over it).
- In portrait, the "Path closed" toast briefly covers the gate announcement.
