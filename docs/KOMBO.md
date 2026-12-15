# Parry, izmicanje i kombo

Status: prototip (2026-12-15), grana `feat/kombo-parry`. **Podrazumevano isključeno.** Domaćin ga uključuje u lobiju
velikog ekrana: Podešavanja → „Parry i kombo (eksperimentalno)“ (pamti se u pregledaču, `localStorage` `tda.kombo`) i
važi za celu partiju. Brojke su u Hero Siege modu (`content/modes/opsada.js`); Odbrana kulama ga nema ni uključenog.

## Prekidač

- Jedno polje pravila partije: `createSiege({ kombo: true })`. Čita se na jednom mestu (`siege.js` → `komboCfg` →
  `s.kombo`); sve ostalo pita samo `s.kombo` / `h.kombo`.
- Isključeno je igra kakva je bila: nema dugmeta, brojača, završnog udarca, bonusa magijama, botovi ga ne koriste,
  nema teškog udarca elitnih, u pogledu nema polja `kombo`. Test `test/kombo-off.test.js` pušta istu partiju sa
  botovima isključeno i sa modom bez `kombo` podataka i poredi stanje i događaje.
- Menja se samo u lobiju; telefoni i računari koji su ušli u tuđu igru ga ne biraju, nego ga vide kroz pogled (dugme
  postoji samo kad partija ima kombo). Provera u pregledaču: `node tools/kombo-lobby-check.cjs`.

## Problem i cilj

Borba je do sada bila „stoj i udaraj, baci magiju kad je spremna“. Najavljeni udarci (upozorenje na tlu) se izbegavaju
samo hodanjem. Cilj: jedno dugme koje nagrađuje dobar trenutak, brojač koji raste dok igrač dobro igra i završni udarac
koji se oseća kao nagrada, sve isto na telefonu i računaru, bez lomljenja balansa.

Gotovo je kad: dugme radi na telefonu i računaru, botovi ga koriste, prozor trpi kašnjenje mreže, testovi pokrivaju
pravila ispod, a partija botova na težini 1 i dalje traje 20-30 pravih minuta.

## Pravila

Jedno **kontekstno dugme** (telefon: uz desni palac; računar: **Space**). Šta radi bira domaćin u trenutku pritiska:

| Stanje                                                         | Radnja        | Efekat                                                                       |
| -------------------------------------------------------------- | ------------- | ---------------------------------------------------------------------------- |
| Melee junak, napadač najavljenog udarca je blizu (≤ 2,5 polja) | **Parry**     | Prozor blokira udarac, napadač je omamljen, junak odmah uzvraća (kontra)     |
| Ranged junak, ili melee kome je napadač daleko                 | **Izmicanje** | Kratak skok (2,5 polja) u smeru hodanja (ili od udarca) i kratka neranjivost |
| Brojač pun i nijedan udarac ne preti                           | **Završni**   | Završni udarac po vrsti junaka; brojač se prazni                             |

- **Samo najavljeni udarci**: efekat `delay` neprijatelja (upozorenje na tlu, događaj `telegraph`). To su magije bosova
  i novi **teški udarac elitnih čudovišta i super-creep-a** (svaki 6. napad elitnog čudovišta na junaka: zamah `holdT` 0,8 s, krug
  upozorenja oko mete, 1,3× šteta; skromno, jer je solo na težini 3 osetljiv: sa svakim 4. i 1,6× bot test je pao). Obični udarci se ne blokiraju ni parry-jem ni izmicanjem.
- **Prozor**: 0,45 s igre (≈ 0,36 pravih s) posle pritiska. **Tolerancija za kašnjenje mreže**: pritisak koji stigne do
  0,15 s igre (≈ 0,12 s) _posle_ udarca i dalje važi: šteta tog udarca se vraća i računa se kao uspeh. Telefon šalje
  preko WebSocket-a, ~100 ms kašnjenja je normalno.
- **Uspeh** (jednom po pritisku): +3 na brojač, hlađenje se skraćuje na 1 s igre. Parry: omama 1,5 s (bos 30%, kao i
  inače), kontra = 2,5× šteta napada junaka. Izmicanje: neranjivost na najavljene udarce 0,5 s.
- **Promašaj**: puno hlađenje 3,75 s igre (3 prave s). Skok izmicanja se desi i bez pretnje.
- Junak koji je pao od udarca ne dobija štetu nazad (tolerancija važi samo za žive). Kasni pritisak vraća samo štetu,
  ne i omamu ili guranje tog udarca.

## Kombo brojač

- 0 do **10**. Osnovni napad koji pogodi: +1 (melee zamah i projektil). Uspešan parry ili izmicanje: +3.
- **Opadanje**: 5 s igre bez novog poena, pa -1 svakih 1,25 s. Smrt brojač prazni.
- **Magije su jače**: snaga magije × (1 + 0,015 × brojač), najviše +15%.
- **Završni udarac** (pun brojač, dugme pokazuje „Završni“), po ulozi junaka (`role`), ili `kombo` u fajlu junaka:

| Vrsta   | Uloge              | Efekat (podaci u `opsada.js`)                                       |
| ------- | ------------------ | ------------------------------------------------------------------- |
| `area`  | borac, lukavac     | Udar oko junaka (r 3): šteta 60 + 15/nivo + 1,5× napad, omama 0,6 s |
| `chain` | strelac, čarobnjak | Lanac na 5 meta: 50 + 14/nivo + 1,2× napad, pada 15% po skoku       |
| `aura`  | tenk, podrška      | Saveznici u krugu 7: leči 12% života, +20% štete 5 s                |

## Podaci

Sve brojke su u `content/modes/opsada.js` pod `kombo` (engine ne zna nijednog junaka po imenu):
`window, late, cd, cdOk, max, decayAfter, decayEvery, hitGain, guardGain, powerPerStack, parry { range, stun,
counter }, dodge { dist, iframes }, heavy { every, t, mult, radius }, roles { uloga: vrsta }, finishers { vrsta:
[efekti] }`. Mod bez `kombo` = nema ga ni kad ga domaćin uključi.

## Engine

- `engine/sim/kombo.js`: stanje `h.kombo`, komanda `guard`, prozor, tolerancija, brojač, završni udarac, teški udarac
  elitnih. `effects.js` obeležava najavljen udarac dok on pada (`s.tele`), `units.damage` pita kuku `s.hooks.tele`.
- Komanda simulacije `{ kind: 'guard' }` (`siegeCommand`), poruka telefona `{ k: 'guard' }` (`parsePhoneMsg`, bez
  polja), `siege/route.js` ih spaja.
- Pogled: `view.hero` dobija `kombo: { mode, n, max, cd, cdMax, threat, fin, ok, last }`; telefon ga čita kroz
  `parseView` (`kombo` je null kod starog domaćina, pa nema dugmeta).
- Događaji: `guard` (`ok`, `mode`, `late`), `finisher` (`kind`). Veliki ekran: krug i zvezde na junaku, zvuk
  `parry`/`dodge`/`finisher`; kartica igrača pokazuje brojač.

## Izgled (telefon)

- Okruglo dugme uz desni palac (`layout.js`, `komboBtn`): najbliže slobodno mesto luku magija koje ne dira magije,
  torbu, nepokretne palice (i najveće), gornju traku ni dugmad zuma kod mini-mape. Proverava se na 10 veličina ekrana.
- Natpis: „Parry“ / „Izmakni“ / „Završni“; zlatni prsten oko dugmeta i broj gore = brojač; hlađenje kao kod magija.
- Pretnja (najavljen udarac pada na junaka): dugme svetli crveno. Uspeh: zeleni bljesak i vibracija `[30, 20, 60]`;
  završni: `[40, 30, 80]`; pritisak: kratka 15 ms.
- Računar: na dugmetu piše `Space`.

## Botovi

Bot (`bot.js`) svakih 0,2 s igre: ako najavljen udarac koji ga pogađa pada za manje od prozora, pritisne dugme; ako je
brojač pun i neprijatelj blizu, pritisne za završni.

## Testovi (`test/kombo.test.js` i postojeći)

Prozor i tolerancija (rano, tačno, kasno u toleranciji, prekasno), parry omamljuje i uzvraća, izmicanje daje
neranjivost i pomera junaka, samo najavljeni udarci, hlađenje (promašaj i uspeh), punjenje i opadanje brojača, jače
magije, završni po vrsti (area / chain / aura), teški udarac elitnih, determinizam, `parsePhoneMsg` i `route`,
taster Space, raspored dugmeta, botovi ga koriste. Slike dugmeta: `tools/kombo-shots.cjs` (844x390).

## Van ovog prototipa

Posebna animacija junaka za parry/izmicanje, zvuk na telefonu, podešavanje „isključi kombo“ u lobiju, kombo u Odbrani
kulama.
