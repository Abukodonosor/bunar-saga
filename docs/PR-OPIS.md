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
  - test poštenosti nad svim bosovima: Baš Čelikov udarac u kupi (0,8 s → 1,2 s) i lanci (1 s → 1,6 s) bili su nepošteni, šteta ista.
- **Parry, izmicanje i kombo (Hero Siege, prototip; `docs/KOMBO.md`)**
  - Jedno kontekstno dugme uz desni palac (računar: **Space**). Melee junak blizu napadača pare: udarac je blokiran,
    napadač omamljen, junak uzvraća. Ranged junak (ili melee daleko od napadača) izmiče: kratak skok i kratka
    neranjivost.
  - Važi samo za najavljene udarce (krug na tlu): magije bosova i novi teški udarac elitnih čudovišta i super-creep-a
    (svaki 6. napad na junaka, zamah 0,8 s, 1,3× šteta).
  - Prozor 0,36 pravih s, plus 0,12 s tolerancije za kašnjenje mreže (šteta se vraća). Hlađenje 3 s, posle uspeha
    0,8 s.
  - Kombo brojač (0-10): osnovni napadi +1, uspeh +3, opada bez borbe. Magije su do 15% jače. Pun brojač daje završni
    udarac po ulozi: udar oko sebe, lanac munje ili aura (lečenje i šteta savezniku).
  - Znak (varnice, krug), zvuk na velikom ekranu, vibracija telefona, traka brojača na kartici igrača. Botovi ga
    koriste. Sve brojke su u `content/modes/opsada.js`.
  - **Podrazumevano isključeno.** Domaćin ga uključuje u lobiju: „Parry i kombo (eksperimentalno)“ pored efekata i
    moda; pamti se u pregledaču domaćina i važi za celu partiju (menja se samo pre početka). Isključeno je igra ista
    kao pre: isto stanje i isti događaji u istoj partiji sa botovima, bez polja u pogledu.
- **Hero Siege: nova mapa `dolina-osam` v4 (grana `feat/hs-mapa`)**
  - Staze krivudaju (serpentine kroz močvaru i planinu), prelaze reku mostom, dve se račvaju (oko sela Brezje na
    ostrvu i oko brda sa osmatračnicom) i spajaju se po dve tek pred zamkom. Zamak ima 4 kapije (dve severne, zapadna,
    istočna). Krajnje staze su duže (~40% duže od prave linije), unutrašnje kraće (~15–25%).
  - Oblasti sa svojim svetlom: močvara, planina sa vodopadom, reka, šuma, ruševine, brda, zgarište pred zamkom.
    Put sa ivicom od kaldrme, baklje na stubu, naše zastave, ograde i fenjeri u selima.
  - 8 sela (kolibe, kuće, štala, kovačnica, krčma, zvonik, vetrenjača, bunar, tezge, kola, burad) i 22 naše
    predstraže (2–4 po stazi). Novi voxel modeli u stilu igre, sa svetlim prozorima i dimom.
  - **Zgrade-mete**: predstraže gađaju hordu; čudovišta ruše predstraže i kuće pored svoje staze (bez dugih
    skretanja). Srušena zgrada gori, pa ostaje pepeo. Poruke „Selo … gori“, „Predstraža … pada“. Živo selo daje
    zlato svakog talasa i jača predstraže u blizini; spaljeno to gubi, ali nikad ništa ne oduzima. Junak podiže
    zgradu zlatom (čekić na telefonu, G na računaru), ili se sama podigne posle 3 talasa za zlato tima.
  - Mini-mapa: predstraža plavi kvadrat (srušena crvena), selo kućica zelena / narandžasta / siva; putevi staza.
  - Editor mape crta predstraže, sela i otiske kuća. Alat `tools/hs-map-shots.cjs` za slike pre/posle.
- Ranije na `hero-siege`: naslovna strana, nadimak bez automatskog popunjavanja, pozadina na telefonu.
- Alat `tools/quick-check.mjs`: botovi ~5 minuta na svakoj mapi iz lobija, sa izveštajem.

### Šta je provereno

- Hero Siege mapa v4 (`feat/hs-mapa`): `make check` 710 testova (709 prošlo, 1 preskočen), 9/9 merenja brzine, lint
  i format. Novi testovi: staze nisu prave (put ≥ 12% duži od prave linije, bočni otklon ≥ 8 polja, račve), staze se
  ne dodiruju osim pred kapijom, svaka staza ulazi kroz svoju kapiju, zgrade ne zatvaraju put, mapa odgovara
  generatoru; predstraža gađa i pada, čudovište bira zgradu uz svoju stazu, vatra → pepeo, podizanje zlatom, stanje i
  efekat sela, obnova posle talasa, mini-mapa telefona, determinizam.
- Brzi auto-test (5 min, 1 i 4 igrača): `dolina-osam` bez grešaka, mapa validna, 0 zaglavljenih, Bunar 100%, najgori
  korak 3,4 ms.
- Balans botovima (seme 7), minuti partije, pre → posle: težina 1: 22,8 → 22,8 / 22,0 → 22,4 / 20,7 → 22,3 (1/4/8
  igrača); težina 3: 24,8 → 23,9 / 22,3 → 23,7 / 30,3 → 24,1; težina 5: sam gubi i pre i posle, 30,1 → 23,9 /
  28,4 → 26,9. Tempo i čekanje opsade nisu menjani.
- Slike pre/posle 1920×891 u headless Chrome-u: `docs/img/hs-map-before-*.png`, `docs/img/hs-map-after-*.png`.

- `make check`: 697 testova (696 prošlo, 1 preskočen), 9/9 merenja brzine, lint i format.
- Brzi auto-test (5 min simulacije, 1 i 4 igrača): `dolina-osam` i `td-centar` bez grešaka, mape validne, bez
  zaglavljenih čudovišta. Bunar 100% (TD sa 4 igrača 82%). Najgori korak je 8,5 ms (opsada) i 7,3 ms (TD).
- U headless Chrome-u: zum, panel kule (1920x891), kolona akcija, kapije, TD traka, slike telefona 844x390.
- Balans TD botovima: težina 1 pobeda (1 i 4 igrača), težina 5 sam gubi, a sa 4 igrača pobeđuje.
- Parry/kombo (`feat/kombo-parry`): `make check` 717 testova (716 prošlo, 1 preskočen), 9/9 merenja brzine (na
  opterećenoj mašini jedno merenje je jednom palo sa 8,2 ms i prošlo pri ponovnom puštanju; isti broj kao pre izmene).
  `test/kombo.test.js` (prozor, tolerancija, omama i kontra, izmicanje, samo najavljeni udarci, hlađenje, brojač,
  završni po vrsti, teški udarac elitnih, determinizam, protokol, botovi) i raspored dugmeta na 10 veličina ekrana.
  Botovi sa kombom: težina 1 pobeda za 21,5 / 23,0 / 20,8 min (1/4/8 igrača), težina 3 sam 20,9 min.
  `node tools/kombo-shots.cjs`: dugme na 844x390 u prikazima A i B, bez preklapanja, šalje `{ k: 'guard' }`.
  Brzi auto-test bez grešaka. Prekidač (podrazumevano isključen): `test/kombo-off.test.js` (isključeno = isto stanje i
  događaji kao bez kombo podataka; uključeno menja partiju) i `node tools/kombo-lobby-check.cjs` (lobi, pamćenje,
  partija prati izbor). Bot testovi balansa sada idu sa isključenim kombom (kao pre); brojke iznad su sa uključenim.

### Šta nije provereno

- Pravi telefoni i prava soba preko mreže; igranje ljudi.
- Parry/kombo: pravo kašnjenje telefona preko WebSocket-a, osećaj prozora za ljude, vibracija na pravom telefonu,
  izgled znaka i zvuka na velikom ekranu (samo kod, bez slike), uspravni telefon (dugme je na sredini ekrana).
- Nova mapa na pravom GPU-u (slike su iz softverskog renderera) i stanja zgrada u prikazu B na pravom telefonu.

### Poznati problemi i rizici

- Zgrade ne postaju providne kad je junak iza njih; visoke zgrade su zato samo u selima, ≥ 6 polja od puta.
- Predstraže na velikom ekranu nemaju animaciju pucanja (strela leti, model miruje).
- U jednom merenju balansa (težina 5, 8 igrača) zabeležen je jedan korak od 5,6 s dok je mašina bila preopterećena
  (load ~76); ponovljeno merenje iste partije: najgori korak 43 ms.
- TD: najgori korak simulacije sa 4 igrača i mnogo rušenja je do ~28 ms (preračunavanje puteva).
- Otvorena TD traka na telefonu prekriva dugmad zuma.
- Kontrolne tačke se ne vide na mini-mapi telefona.
- Bosovi: mehanike imaju samo uzorci. Kugle i krugovi se ne vide na mini-mapi. Na velikom ekranu nema strelice
  ka kugli (na telefonu se vidi stub svetla nad kuglom).
- U uspravnom položaju najavu kapije kratko prekriva poruka „Put zatvoren“.
- Parry/kombo je prototip: solo na težini 3 je osetljiv (sa jačim teškim udarcem elitnih bot je gubio), pa su
  brojke skromne. Kasni pritisak vraća samo štetu, ne i omamu tog udarca. Nema posebne animacije junaka. Natpis
  tastera „Space parry“ u lobiju stoji i kad je kombo isključen (tada `Space` ne radi ništa).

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
  - a fairness test over all bosses: Baš Čelik's cone strike (0.8 s → 1.2 s) and chains (1 s → 1.6 s) were unfair, same damage.
- **Parry, dodge and combo (Hero Siege, prototype; `docs/KOMBO.md`)**
  - One context button next to the right thumb (computer: **Space**). A melee hero close to the attacker parries:
    the hit is blocked, the attacker is stunned and the hero counter-attacks. A ranged hero (or a melee hero far
    from the attacker) dodges: a short dash with brief invulnerability.
  - Only telegraphed hits count (ground warning): boss spells and a new heavy strike of elite monsters and super
    creeps (every 6th attack on a hero, 0.8 s wind-up, 1.3× damage).
  - Window 0.36 real s, plus 0.12 s tolerance for network lag (the damage is given back). Cooldown 3 s, 0.8 s after a
    success.
  - Combo counter (0-10): basic attacks +1, success +3, decays out of combat. Spells up to 15% stronger. A full
    counter gives a finisher by role: area slam, chain lightning or an aura (heal and damage for allies).
  - Sign (sparks, ring), sound on the big screen, phone vibration, counter bar on the player card. Bots use it.
    All numbers are in `content/modes/opsada.js`.
  - **Off by default.** The host turns it on in the lobby: "Parry and combo (experimental)" next to effects and
    mode; remembered in the host browser and applied to the whole match (changeable only before it starts). Off is
    the game as before: same state and events in the same bot match, no field in the views.
- **Hero Siege: new `dolina-osam` v4 map (branch `feat/hs-mapa`)**
  - Lanes snake through swamp and mountains, cross a river on bridges, two of them fork (around the island village
    Brezje and around a watchtower hill) and they only merge pairwise in front of the castle, which now has 4 gates
    (two north, west, east). Outer lanes are longer (~40% over the straight line), inner ones shorter (~15–25%).
  - Regions with their own light: swamp, mountain with a waterfall, river, forest, ruins, hills, burnt land before
    the castle. Roads with cobbled edges, torches on posts, our banners, fences and lanterns in villages.
  - 8 villages (huts, houses, barn, smithy, inn, bell tower, windmill, well, stalls, carts, barrels) and 22 of our
    outposts (2–4 per lane). New voxel models in the game's style, with lit windows and chimney smoke.
  - **Building targets**: outposts shoot the horde; monsters break outposts and houses beside their own lane (no long
    detours). A broken building burns and leaves ash. Messages "Selo … gori", "Predstraža … pada". A living village
    pays gold every wave and boosts nearby outposts; a burnt one loses that but never takes anything away. Heroes
    rebuild for gold (phone hammer, G on the computer), or the team pays automatically after 3 waves.
  - Minimap: outpost blue square (red when destroyed), village hut green / orange / grey; lane paths.
  - The map editor draws outposts, villages and house footprints. `tools/hs-map-shots.cjs` takes before/after shots.
- Earlier on `hero-siege`: title screen, no auto-filled nickname, phone backdrop.
- `tools/quick-check.mjs`: bots play ~5 minutes on every lobby map, with a report.

### What was checked

- Hero Siege map v4 (`feat/hs-mapa`): `make check` 710 tests (709 passed, 1 skipped), 9/9 performance checks, lint
  and format. New tests: lanes are not straight (path ≥ 12% longer than the straight line, side offset ≥ 8 cells,
  forks), lanes never touch except in front of their gate, each lane enters through its own gate, buildings never
  close a lane, the map matches its generator; outposts shoot and fall, monsters pick buildings beside their own
  lane, fire → ash, rebuilding for gold, village state and effect, rebuild after waves, phone minimap, determinism.
- Quick auto-test (5 min, 1 and 4 players): `dolina-osam` with no errors, valid map, 0 stuck, Well 100%, worst step
  3.4 ms.
- Bot balance (seed 7), match minutes before → after: difficulty 1: 22.8 → 22.8 / 22.0 → 22.4 / 20.7 → 22.3 (1/4/8
  players); difficulty 3: 24.8 → 23.9 / 22.3 → 23.7 / 30.3 → 24.1; difficulty 5: solo loses before and after,
  30.1 → 23.9 / 28.4 → 26.9. Hero Siege tempo and waiting were not changed.
- Before/after screenshots at 1920×891 in headless Chrome: `docs/img/hs-map-before-*.png`, `docs/img/hs-map-after-*.png`.

- `make check`: 697 tests (696 passed, 1 skipped), 9/9 performance checks, lint and format.
- Quick auto-test (5 simulated minutes, 1 and 4 players): `dolina-osam` and `td-centar` with no errors, valid
  maps and no stuck monsters. Well at 100% (TD with 4 players 82%). Worst step 8.5 ms (Hero Siege) and 7.3 ms (TD).
- Headless Chrome: zoom, tower panel (1920x891), action column, gates, TD bar, 844x390 phone screenshots.
- TD bot balance: difficulty 1 wins (1 and 4 players); at difficulty 5 a solo player loses, 4 players win.
- Parry/combo (`feat/kombo-parry`): `make check` 717 tests (716 passed, 1 skipped), 9/9 performance checks (on a
  loaded machine one check failed once at 8.2 ms and passed on rerun; same number as before the change).
  `test/kombo.test.js` (window, tolerance, stun and counter, dodge, telegraphed-only, cooldown, counter, finisher per
  type, elite heavy strike, determinism, protocol, bots) and the button layout on 10 screen sizes. Bots with combo:
  difficulty 1 wins in 21.5 / 23.0 / 20.8 min (1/4/8 players), difficulty 3 solo 20.9 min.
  `node tools/kombo-shots.cjs`: the button at 844x390 in views A and B, no overlaps, sends `{ k: 'guard' }`.
  Quick auto-test without errors. The flag (off by default): `test/kombo-off.test.js` (off = same state and events as
  without combo data; on changes the match) and `node tools/kombo-lobby-check.cjs` (lobby, remembered, match follows
  the choice). Bot balance tests now run with combo off (as before); the numbers above are with it on.

### Not checked

- Real phones and a real room over the network; human play.
- Parry/combo: real phone lag over WebSocket, how the window feels to people, vibration on a real phone, the
  big-screen sign and sound (code only, no screenshot), portrait phones (the button sits mid-screen).
- The new map on a real GPU (shots use the software renderer) and building states in view B on a real phone.

### Known issues and risks

- Buildings do not turn see-through when a hero is behind them; tall buildings are therefore only in villages,
  ≥ 6 cells from the road.
- Outposts have no shooting animation on the big screen (the arrow flies, the model stays idle).
- One balance run (difficulty 5, 8 players) logged a single 5.6 s step while the machine was overloaded (load ~76);
  re-running the same match gave a worst step of 43 ms.
- TD: the worst simulation step with 4 players and many breaks is up to ~28 ms (path recalculation).
- The open TD bar on the phone covers the zoom buttons.
- Checkpoints are not shown on the phone minimap.
- Bosses: only the samples have mechanics. Orbs and circles are not on the minimap. The big screen has no arrow
  to the orb (the phone shows a light pillar over it).
- In portrait, the "Path closed" toast briefly covers the gate announcement.
- Parry/combo is a prototype: solo difficulty 3 is sensitive (a stronger elite heavy strike made the bot lose), so
  the numbers are modest. A late press refunds only the damage, not that strike's stun. No dedicated hero animation.
  The "Space parry" key hint in the lobby shows even when combo is off (Space then does nothing).
