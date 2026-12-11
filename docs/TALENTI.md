# Talent stablo

Status: urađeno (2026-12-12). Zamenjuje automatske rangove magija na nivoima 4 / 7 / 10 i automatski preobražaj na 10.

## Problem i cilj

Junak je od prve sekunde imao sve 4 magije, a nivoi su ih jačali sami, pa igrač ništa nije birao. Cilj: napredak je niz
odluka (koju magiju prvu, koju jaču), vidljiv i brz za biranje, bez zaustavljanja igre, isti na telefonu i računaru.

Gotovo je kad: svaki od 20 junaka ima svoje stablo u `content/`, engine ne zna nijednog po imenu, botovi i Auto troše
poene, partija botova na težini 1 traje 20-30 pravih minuta, a testovi i dokumentacija to prate.

## Pravila

- Nivo = 1 poen talenta (nivo 1 takođe). Najviši nivo je 30, a stablo traži 32 poena, pa se na kraju ipak bira.
- **Prva magija**: na početku nijedna nije otključana. Prvi poen otključava jednu od tri obične, po izboru. Ko ne izabere
  za `first` sekundi dobija onu koju stablo preporučuje (da niko ne stoji bez magije).
- **Ostale redom**: druga obična od 2. nivoa, treća od 4, ultimate od 6. Redosled običnih bira igrač.
- **Grana magije**: otključaj → I (od 3. nivoa) → II (od 6) → III (od 10). To su postojeći rangovi magije
  (`ranks` u fajlu junaka): šteta, domet, hlađenje, efekat. Uz to „Moć“ (2 puta: +8% jačine, -4% hlađenja).
- **Grana junaka**: pasiva II (od 7), dva svoja čvora statova (po 3 puta) i **preobražaj** (od 10).
- Poeni se čuvaju dok ih igrač ne potroši; ništa se ne vraća.
- Izbor poboljšanja na nivou (`upgrades`) ostaje kakav jeste.

## Podaci

`content/talents/<junak>.js`, jedan fajl po junaku, svi iste šeme. `kit.js` od rangova junaka pravi ravan spisak čvorova
i opise („hlađenje 9 → 7,5 s“), pa opis uvek odgovara brojkama:

```js
{ id: 'marko', first: 0, order: [0, 1, 2], unlock: { levels: [1, 2, 4], ult: 6 },
  nodes: [{ id, branch: 0..4, type, name, desc, level?, needs?: [id], max?, ...polja tipa }] }
```

| `type`      | Polja                 | Dejstvo                                    |
| ----------- | --------------------- | ------------------------------------------ |
| `unlock`    | `slot`                | otključava magiju (nivo određuje `unlock`) |
| `rank`      | `slot`, `rank`        | magija dobija taj rang                     |
| `power`     | `slot`, `power`, `cd` | množioci te magije, po nivou čvora         |
| `passive`   | `rank`                | rang pasive                                |
| `stats`     | `stats`               | trajni statovi, kao predmet                |
| `transform` |                       | preobražaj                                 |

Grana 4 je junak, a 0-3 su magije. Mod uključuje stablo sa `talents: { first }`; bez toga sve radi po starom (nivoi).

## Engine

`sim/talents.js`: `initTalents`, `canTake` (razlog ili null), `take`, `tickTalents`, `autoTalents` (botovi), `talentsView`.
Komanda `{ kind: 'talent', node }`, događaj `{ e: 'talent', id, node, type, slot }`, odbijanja `locked`, `noPoints`,
`level`, `needs`, `max`. `cast` zaključane magije vraća `locked`.

## Mreža i ekran

- Tekst stabla (~5 KB) ide telefonu **jednom** po partiji (i posle ponovnog ulaska): `view.tree`. Svaki pogled nosi samo
  `view.tal: { p: poeni, got: [koliko puta po čvoru], can: [indeksi], first }`.
- Telefon → domaćin: `{ k: 'talent', node }`.
- Telefon: dugme sa brojem poena zasvetli; ekran sa 5 grana, dodir na čvor pokaže opis, „Uzmi“ ili dupli dodir potvrdi.
  Dok nema prve magije, iznad palica stoji mali izbor od tri magije. Igra teče sve vreme.
- Računar: taster **U** (T menja igranje i gledanje), klik i „Uzmi“ ili dupli klik; prva magija 7 / 8 / 9.
- Zaključana magija je siva sa katancem i nivoom od kog može.

## Balans

Rani junak je slabiji nego ranije, pozni jednak ili malo jači. Meri se `tools/bot-balance.mjs`; cilj na težini 1 je 20-30
pravih minuta za opsadu (izmereno 22,8 / 22,0 / 20,7 sa 1 / 4 / 8 botova). TD ostaje kraći (12-20), jer ga određuje broj talasa.
