# Tiketi

Mali tiketi, svaki = jedan ili par commita. Format: **Problem**, **Gotovo kada**, **Koraci**, **Zavisi od**.
Status: `[x]` urađeno, `[ ]` otvoreno. Dizajn i arhitektura: [PLAN.md](PLAN.md).

## Graf zavisnosti i paralelizam

```
T01 ─┬─ T02 ─────────────────────────────┐
     │                                   ├─ T09 ── T10 ─┐
     ├─ T03 ─┬─ T05 ─┐                   │              │
     │       └─ T06 ─┼─ T08 ─────────────┘              ├─ T15 ── T16
     ├─ T04 ─────────┤                                  │
     │               └─ T07                             │
     ├─ T11 ── T12 ─────────────────────────────────────┤
     └─ T13 ── T14 ─────────────────────────────────────┘
```

Paralelno mogu: {T02, T03, T04, T11, T13} posle T01; {T05, T06} posle T03; render (T09) i mreža/lobby (T11-T14) su
potpuno nezavisni do T15.

---

## Faza 0 — temelj

### [x] T01 Mreža i flow field (`logic/grid.js`)

- **Problem:** svaka dalja logika (kretanje, gradnja) zavisi od mreže i puta do bunara.
- **Gotovo kada:** ASCII mapa -> mreža; BFS od bunara daje udaljenost i sledeće polje; `canPlace` odbija polje
  van mape, zauzeto, bunar, kapiju, polje sa čudovištem i polje koje zatvara put bilo koje kapije/čudovišta; testovi
  prolaze.
- **Koraci:** tipovi polja, `fromAscii`, `flowField`, `canPlace`/`place`/`remove`, `pathFrom`, `validateGrid`,
  testovi.
- **Zavisi od:** —

### [x] T02 Minimalna WebGL scena

- **Problem:** treba dokaz da vlastiti engine radi bez biblioteka: teren, mreža, bunar.
- **Gotovo kada:** `npm start` i `/host/` pokazuju mapu pod uglom sa svetlom, poljima, bunarom i kapijama; bez
  grešaka u konzoli; `mat4` i `meshes` imaju testove.
- **Koraci:** `render/mat4.js`, `render/meshes.js`, `render/gl.js` (instancing), `render/scene.js`, statički
  `server.cjs`, `host/index.html`.
- **Zavisi od:** T01

## Faza 1 — igra na jednom ekranu

### [x] T03 Mapa „Dolina bunara" i seed RNG

- **Problem:** igra treba prvu pravu mapu (bunar 3×3 u sredini, 4 kapije) i deterministički slučaj.
- **Gotovo kada:** `logic/maps.js` vraća validnu mapu (svaka kapija ima put); `logic/rng.js` daje isti niz za isti
  seed; testovi.
- **Zavisi od:** T01

### [x] T04 Čudovišta i kretanje (`logic/mobs.js`)

- **Problem:** zemaljska čudovišta prate flow field polje po polje; leteća idu pravo.
- **Gotovo kada:** 4 tipa; zemaljsko stiže do bunara po najkraćem putu; posle postavljanja kule bira novi put;
  usporavanje radi; leteće ignoriše kule; testovi.
- **Zavisi od:** T01

### [x] T05 Kule i projektili (`logic/towers.js`)

- **Problem:** 3 kule koje same gađaju.
- **Gotovo kada:** Praćka (jedna meta, zemlja+vazduh), Kamenomet (splash, samo zemlja), Ledeni izvor (puls +
  usporavanje); ciljanje „najbliže bunaru"; testovi za domet, cooldown, splash, usporavanje.
- **Zavisi od:** T03, T04

### [x] T06 Talasi (`logic/waves.js`)

- **Problem:** raspored izlazaka po kapijama, rast težine.
- **Gotovo kada:** najmanje 8 talasa; raspored je deterministički; život raste sa talasom i brojem igrača; testovi.
- **Zavisi od:** T03

### [x] T07 Partija (`logic/game.js`)

- **Problem:** spaja sve: faze, želje, čistoća, komande igrača, pobeda/poraz, događaji za render.
- **Gotovo kada:** komande `move/build/sell/go` proveravaju fazu, želje i pravilo puta; tick vodi talase; pobeda
  posle poslednjeg talasa, poraz na čistoći 0; test: cela partija sa „bot" kulama do kraja bez izuzetaka.
- **Zavisi od:** T04, T05, T06

### [x] T08 Render igre

- **Problem:** prikaz kula, čudovišta, projektila, kursora, putanje, traka života, blob senki, sprite-ova čuvara.
- **Gotovo kada:** sve iz stanja partije se vidi i animira glatko; pixel atlas čuvara; bez grešaka.
- **Zavisi od:** T02, T07

### [x] T09 HUD i tastatura domaćina

- **Problem:** igra mora da se igra i bez telefona (razvoj, solo).
- **Gotovo kada:** strelice/1/2/3/X/Enter rade; HUD: želje, čistoća, talas, odbrojavanje, poruke; ekran pobede/poraza
  i ponovni početak.
- **Zavisi od:** T08

### [x] T10 i18n (sr/en)

- **Problem:** sav tekst na ekranu i telefonu na dva jezika.
- **Gotovo kada:** `t()` sa sr/en rečnikom; svi ključevi postoje u oba jezika (test).
- **Zavisi od:** T09 (može ranije, paralelno)

## Faza 2 — više igrača

### [x] T11 Server i sobe (`server.cjs`, `rooms.cjs`)

- **Problem:** relej između domaćina i telefona, preuzet iz Adventure Pack-a.
- **Gotovo kada:** sobe sa tokenima, povratak posle prekida, izbacivanje, istek, rate limit, `/qr`, `/info`,
  `/health`; testovi soba i dim-test servera (ws).
- **Zavisi od:** T01 (samo repo)

### [x] T12 Klijent mreže i validacija (`logic/net.js`)

- **Problem:** domaćin mora da validira svaku poruku telefona; host/pad treba ponovno povezivanje.
- **Gotovo kada:** `parsePhoneMsg`/`parseHostMsg` sa testovima; `hostRoom`, `joinRoom` (sesija, povratak).
- **Zavisi od:** T11

### [x] T13 Lobby logika (`logic/lobby.js`, `logic/names.js`)

- **Problem:** ko je u sobi, ime, čuvar, boja, spremnost, kad može start.
- **Gotovo kada:** jedinstvena imena, slobodan čuvar, `allReady`, slot brojevi; testovi.
- **Zavisi od:** T01

### [x] T14 Telefon kontroler (`pad/`)

- **Problem:** telefon ulazi u sobu i upravlja kursorom i gradnjom.
- **Gotovo kada:** ulaz preko QR/koda, ime, izbor čuvara, SPREMAN; u igri strelice (sa ponavljanjem), 3 kule, prodaj,
  kreni; prikaz želja/čistoće/talasa; povratak posle zaključanog ekrana.
- **Zavisi od:** T12, T13

### [x] T15 Lobby na velikom ekranu + spajanje

- **Problem:** domaćin prikazuje QR, igrače i čuvare oko bunara, pokreće partiju sa svima.
- **Gotovo kada:** QR vodi na `/pad/?room=KOD`; telefoni se vide u lobiju; start pravi partiju sa svim igračima;
  stanje ide telefonima; kraj partije vraća u lobby.
- **Zavisi od:** T09, T10, T12, T13, T14

### [x] T16 Provera prve igrive verzije

- **Problem:** dokaz da sve radi zajedno.
- **Gotovo kada:** `npm run check` prolazi; headless Chrome otvori host bez grešaka; simulirani telefon (ws) uđe,
  bude spreman i sagradi kulu; README ažuriran.
- **Zavisi od:** T15

## Faza 2 — hub, zone, bosovi, moći, grafika, zvuk (vidi PLAN.md, odeljak 10)

```
T17 (zone+mape) ─┬─ T18 (bosovi) ──┐
                 ├─ T20 (kampanja) ─┼─ T21 (hub logika) ── T22 (hub ekran + telefon) ── T27 (provera)
T19 (moći) ──────┘                 │
T23 (zvuk)      ── paralelno ──────┤   (subagent, worktree)
T24 (grafika)   ── paralelno ──────┤   (subagent, worktree)
T25 (review)    ── paralelno ──────┘   (subagent, samo čita)
T26 (balans) posle T17-T19
```

### [x] T17 Zone i njihove mape

- **Problem:** tri nove mape (Močvara, Šuma, Planina) sa 2-4 kapije i svojim talasima.
- **Gotovo kada:** `logic/zones.js` opisuje zone (mapa, talasi, boss, tema); mape prolaze `validateGrid`; `~ t ^`
  su stena u logici; testovi.
- **Zavisi od:** T07

### [x] T18 Bosovi

- **Problem:** svaka zona se završava bosom sa sposobnošću.
- **Gotovo kada:** Kraljica rađa blatnjake, Panj ukorenjuje kule, Gromoorao ima oluju (bez štete); testovi za svaku
  sposobnost; boss se vidi kao događaj (`boss`, `bossSkill`).
- **Zavisi od:** T17

### [x] T19 Moći čuvara

- **Problem:** svaki čuvar ima aktivnu moć sa hlađenjem.
- **Gotovo kada:** 4 moći rade kroz `command(.., {k:'power'})`; hlađenje; telefon dobija stanje moći; testovi.
- **Zavisi od:** T07

### [x] T20 Kampanja i napredak

- **Problem:** zone se otključavaju redom, napredak se pamti.
- **Gotovo kada:** `logic/campaign.js`: otključano/očišćeno, čisti zapis za `localStorage` (validiran); testovi.
- **Zavisi od:** T17

### [x] T21 Hub logika

- **Problem:** šetnja po livadi, postolja čuvara, kapije zona, odbrojavanje kad su svi na istoj kapiji.
- **Gotovo kada:** `logic/hub.js` (čisto) sa testovima: kretanje, prepreke, promena čuvara, start samo za otključanu
  zonu i kad su svi na kapiji, prekid odbrojavanja.
- **Zavisi od:** T20

### [x] T22 Hub na velikom ekranu i telefonu

- **Problem:** prikaz huba (3D), prelazi lobby → hub → zona → hub, telefon u režimu huba.
- **Gotovo kada:** smoke test prolazi lobby → hub → zona → kraj → hub; telefon pokazuje strelice i moć.
- **Zavisi od:** T21, T19

### [x] T23 Zvuk (subagent)

- **Problem:** igra je nema.
- **Gotovo kada:** `public/audio/` sa efektima i muzikom po zoni (WebAudio sinteza); čisti delovi (note, raspored)
  testirani; domaćin ih pušta iz događaja; `M` isključuje.
- **Zavisi od:** T16

### [ ] T24 Grafika i efekti (subagent)

- **Problem:** scena je ravna i prazna.
- **Gotovo kada:** teme zona, čestice, bolji modeli kula/čudovišta, modeli bosova, animirana voda; bez pada FPS-a;
  smoke test bez grešaka.
- **Zavisi od:** T16

### [x] T25 Review koda (subagent)

- **Problem:** nezavisan pogled na prvu verziju pre nadogradnje.
- **Gotovo kada:** spisak nalaza; potvrđeni ispravljeni uz regresioni test.
- **Zavisi od:** T16

### [ ] T26 Balans zona

- **Problem:** svaka zona mora biti pobediva, ali ne trivijalna.
- **Gotovo kada:** test-bot pobeđuje svaku zonu sa 1, 2 i 4 igrača; bez kula se gubi; brojke u PLAN.md.
- **Zavisi od:** T17, T18, T19

### [ ] T27 Provera faze 2

- **Problem:** dokaz da sve radi zajedno.
- **Gotovo kada:** `npm run check` i `npm run smoke` prolaze; README ažuriran.
- **Zavisi od:** T22-T26

## Kasnije (backlog)

- B1 Nadogradnje kula (2 nivoa).
- B2 Javna lista soba, PIN, podešavanja sobe (preuzeti `meta` iz `rooms.cjs`).
- B3 PWA, kontejner i deploy (iz Adventure Pack-a `deploy/`).
- B4 Tap-na-mapu ili džojstik umesto strelica na telefonu.
- B5 Igra na jednom telefonu (bez velikog ekrana).
