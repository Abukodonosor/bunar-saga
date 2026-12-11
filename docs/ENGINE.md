# Engine i sadržaj — ugovori (grana `hero-siege`)

Status: v1 (2026-12-10). Ovo je zajednički ugovor za sve delove koji se rade paralelno. Ko menja ugovor, menja ovaj
fajl u istom commitu i to jasno napiše u poruci commita.

## 1. Pravilo broj jedan: engine ne zna za sadržaj

- `public/engine/` je kod: simulacija, navigacija, voxel render, unos, mreža. **Nijedan fajl u engine-u ne pominje
  konkretnog junaka, čudovište, mapu, predmet ili mod po imenu.**
- `public/content/` su podaci: junaci, čudovišta, bosovi, predmeti, mape, modovi (cilj partije, faze, talasi,
  događaji), voxel modeli. Novi sadržaj = novi fajl + jedan red u registru, bez izmene engine-a.
- Svaka vrsta sadržaja ima **šemu** u `public/engine/content/schema.js` i validator; `test/content.test.js` validira
  CEO sadržaj (svaki id jedinstven, svaka referenca postoji, brojke u granicama, svaki junak ima model i 4 magije...).
- Kad podacima nešto ne može da se izrazi, engine dobija novi **opšti** mehanizam (npr. novi tip efekta magije), nikad
  poseban slučaj za jedan sadržaj.

```
public/engine/
  content/   schema.js (šeme + validate), registry.js (createRegistry(contentIndex) -> lookup po id-u)
  sim/       čista simulacija hero siege-a (fiksni korak 1/30 s igre, seed RNG, bez DOM-a)
  world/     format mape, teren sa visinama, kolizije, pathfinding / flow field, kamera
  voxel/     builder (pravljenje modela od voxela), mesher (lica + AO + tonovi), anim (poze), render
  render/    crtanje sveta (teren, entiteti, efekti, HUD na platnu) — samo čita stanje
  input/     dve palice (multi-touch), tastatura + miš, mini-mapa
  net/       protokol (parse/validate poruka), klijenti soba
public/content/
  index.js   registar: uvozi sve ispod i izvozi { heroes, monsters, bosses, items, maps, modes, models }
  heroes/<id>.js  monsters/<id>.js  bosses/<id>.js  items/<id>.js  maps/<id>.js  modes/<id>.js
  models/heroes/<id>.js  models/monsters/<id>.js  models/bosses/<id>.js  models/props/<id>.js
```

Stari kod tower defense-a (`public/logic`, `public/render`, `public/host`, `public/pad`) ostaje dok ga novi ne
zameni; server, sobe, QR i zvuk se ponovo koriste.

## 2. Voxel modeli (`engine/voxel`, `content/models`)

Model je JS modul koji izvozi podatke napravljene builder-om (`engine/voxel/builder.js`):

```js
import { model } from '../../../engine/voxel/builder.js';
export default model('marko', { voxel: 0.05 /* svet po voxelu */, palette: { ... } }, m => {
  const torso = m.part('torso', { size: [12, 12, 8], pivot: [6, 0, 4], at: [0, 14, 0] });
  torso.box(0, 0, 0, 11, 11, 7, 'tunic');   // koordinate u voxelima dela, boja = ključ palete ili '#rrggbb'
  const armR = m.part('armR', { parent: 'torso', size: [4, 11, 4], pivot: [2, 10, 2], at: [-2, 11, 4] });
  ...
  m.anim('idle',   { dur: 1.2, loop: true,  keys: { torso: [[0, { y: 0 }], [0.5, { y: 0.6 }]], ... } });
  m.anim('walk',   { dur: 0.6, loop: true,  keys: { ... } });
  m.anim('attack', { dur: 0.5, loop: false, keys: { ... }, hit: 0.3 /* trenutak udarca */ });
  m.lod('horde', ...)  // jednostavnija varijanta za horde (obavezna za čudovišta)
});
```

- Junaci ~32 voxela visine, bosovi 48-80, čudovišta 24-32 (LOD „horde" 12-16).
- Svaki model: animacije `idle`, `walk`, `attack` (junaci i `cast`), prepoznatljiva silueta i oružje.
- Ključ animacije: `{ rx, ry, rz }` u stepenima, `{ x, y, z }` pomeraj u voxelima i `{ sx, sy, sz }` razmera dela
  oko pivota (podrazumevano 1; 0 sakriva deo, npr. munja ili jezik koji izbija); interpolacija glatka.
- `glow: ['kljuc', ...]` u opcijama modela: boje koje same svetle (iskre, žar, kugla svetlosti), bez senke i AO.

## 3. Mapa (`content/maps/<id>.js`) i navigacija (`engine/world`)

Mapa je podatak:

```js
export default {
  id: 'dolina-osam', name: 'Dolina osam staza', size: [96, 96], // polja (1 polje = 1 jedinica sveta)
  regions: [{ id: 'suma', theme: 'suma', rect: [x, z, w, h] }, ...],        // 4 tematske oblasti
  terrain: { ... },   // visine, voda, staze, prepreke (format definiše world/, validira schema)
  well: { x, z },  shop: { x, z, r },
  lanes: [{ id, spawn: { x, z }, barracks: { x, z }, iceTower: { x, z }, order }],   // 8 staza; `order` = redosled otvaranja
  arenas: [{ id, rect: [x, z, w, h], entry: { x, z }, bossSpawn: { x, z } }],
  props: [{ model: 'kuca', x, z, rot }],
};
```

`engine/world/nav.js` (čisto) izvozi `createNav(map)` sa:

| Funkcija                                  | Značenje                                         |
| ----------------------------------------- | ------------------------------------------------ |
| `walkable(x, z)`                          | da li se tu hoda (zemlja)                        |
| `height(x, z)`                            | visina terena (za crtanje i domet)               |
| `move(x, z, dx, dz, radius)`              | pomeraj sa kolizijom, vraća `{ x, z }`           |
| `flowToWell()` / `dirToWell(field, x, z)` | flow field ka bunaru i jedinični smer iz tačke   |
| `flowTo(x, z)`                            | flow field ka proizvoljnoj tački (arene, bosovi) |
| `regionAt(x, z)`                          | id oblasti (tema)                                |

Simulacija koristi samo ovaj API; za testove sme da ima jednostavnu verziju istog API-ja nad starim mrežama.

Dopune v1.1 (iz izrade mape, tačan opis u `docs/MAPA.md`): mapa ima opcioni `play` (pravougaonik bojišta) i
`arenas[].theme`; `terrain` je `{ ground, height }` (redovi znakova i cifara 0-4, korak visine 0,5); nav dodatno ima
`dirTo`, `distTo`, `themeAt` i opcioni `out` u `dirToWell`. Renderer ima `r.staticLayer(shape)` za nepomične slojeve
(teren), crta se u prolazu punih oblika pre dodatnih prolaza.

## 4. Sadržaj za simulaciju (šeme, sažeto)

- **Junak:** `{ id, name, group, role, model, base: { hp, dmg, armor, speed, range, atkCd }, grow: {...},
attack: { kind: 'melee'|'ranged', projectile? }, abilities: [Q, W, E, R], transform: { level: 10, name, model,
mult: {...}, upgrades: {...} } }`.
- **Magija:** `{ id, name, cd, target: 'self'|'aim'|'point'|'enemy', range?, effects: [ ... ] }`; efekti su opšti
  tipovi: `damage`, `status`, `heal`, `shield`, `buff`, `dash`, `blink`, `pull`, `knock`, `chain`, `summon`, `zone`,
  `barrage`, `execute`, `drain`(troši život za štetu). Oblik: `circle | line | cone | self | allies`. Brojke kao
  `{ base, perLevel }`, skaliraju se sa Mudrošću.
- **Statusi i kombinacije:** statusi (`stun`, `slow`, `root`, `charged`, `wet`, `burning`, `marked`...) su podaci;
  kombinacija je pravilo `{ status, tag, bonus: { mult?, effect? } }` (npr. munja na `wet` = lanac + 50%).
- **Čudovište/boss:** `{ id, name, model, hp, dmg, armor, speed, range, atkCd, gold, xp, fly?, tags, abilities? }`;
  boss dodatno faze i posebna pravila kao podaci (npr. `invulnerableWhile: { alive: 'ptica' }` za Baš Čelika).
- **Predmet:** `{ id, name, cost?, stats: {...}, use?: effect, stack?, rare?, desc }`; knjige su predmeti sa
  `permanent: true`.
- **Mod:** `{ id, name, objective, phases: [...], waves: {...}, events: [...], wishes: [...], surge: {...} }`.
- **Težina** (`content/levels`): `{ n, name, mods, surge, boss, loot }`; `createSiege({ difficulty: n })`, stanje drži
  `s.level` i `s.difficulty`. Težina 1 nema ništa i daje tačno brojke moda (isti redosled slučajnih brojeva).

## 5. Stanje koje render čita (sim -> render)

- Junak: `{ id, heroId, x, z, face, anim, animT, transformed, hp, maxHp, color, dead, target }`.
- Neprijatelj: `{ id, kind, x, z, face, anim, animT, hp, maxHp, boss, elite, fly, statuses }`.
- Zgrada: `{ id, kind: 'barracks'|'iceTower', x, z, hp, maxHp }`; prizvani saveznici i projektili sa `{ x, z, kind }`.
- Događaji (`takeEvents`): `{ e: 'hit'|'kill'|'cast'|'boom'|'pulse'|'chain'|'heal'|'levelup'|'transform'|'drop'|
'wave'|'phase'|'event'|'teleport'|'won'|'lost'|'boss', ... }` (`boss` je opisan u odeljku 9).

**Tempo:** `engine/sim/tempo.js` (`TEMPO = 1.25`) je jedino mesto za brzinu igre. `siegeTick(s, dt)` prima pravo vreme i
pušta `TEMPO` puta više koraka; korak `DT` i sva vremena u sadržaju, `s.t` i događajima su **sekunde igre**. Ono što
igrač čita kao vreme (pogled, HUD) prolazi kroz `realSec()`. Jedan korak u testu: `siegeTick(s, STEP)`.

**Talenti:** `content/talents` + `sim/talents.js`, sve u [TALENTI.md](TALENTI.md). `h.tal` postoji samo kad mod ima
`talents`; bez njega rangovi i preobražaj dolaze sa nivoom (`createSiege({ talents: false })` u testovima magija).

**Glasanje za želju:** nikad ne zaustavlja simulaciju. `s.vote = { options, votes, skip, t, dur }`; zatvara se kad glasaju
svi koji se čekaju (`voters`: svi junaci osim onih koje vodi bot) ili istekom vremena (najviše glasova, inače nasumično).
Pogled: `vote: { t, dur, options, mine, voted, of }`, posle toga `wish: { id, name, desc, votes, tied }` 8 s igre.
Telefon dobija `vote.dur/voted/of` i `wish { name, desc }`; označavanje je samo lokalno, `{ k: 'vote' }` je potvrda.

`anim` je ime animacije modela, `animT` sekunde od njenog početka; render ne izmišlja stanje.

## 6. Protokol telefon ↔ domaćin (`engine/net/protocol.js`)

| Smer              | `k`      | Polja                                                                                                 |
| ----------------- | -------- | ----------------------------------------------------------------------------------------------------- |
| telefon → domaćin | `in`     | `mx, my` (leva palica), `ax, ay` (desna; izostavljeno = auto napad), `seq`; ≤ 20×/s, samo pri promeni |
| telefon → domaćin | `target` | `id` ili `null` (otključaj); `tap: { x, z }` sa mini-mape → domaćin bira najbliže                     |
| telefon → domaćin | `cast`   | `slot` 0..3                                                                                           |
| telefon → domaćin | `item`   | `slot` 0..5, `act: 'use'                                                                              | 'sell'` |
| telefon → domaćin | `buy`    | `item`                                                                                                |
| telefon → domaćin | `vote`   | `option`                                                                                              |
| domaćin → telefon | `view`   | junak, inventar (6), prodavnica, mini-mapa (kvantizovano), meta, glasanje, faza, bunar                |

Sve poruke prolaze kroz parser koji vraća bezbedan oblik ili `null` (`parsePhoneMsg` u `engine/net/protocol.js`).

Dopune v1.1 (iz izrade kontrola):

- `pick { hero }` i `ready { v }` za izbor junaka; `hello { name }` posle (ponovnog) ulaska.
- `cast` sme da ima `ax, ay`: magija ide ka mišu ili desnoj palici i kad se ne nišani stalno.
- Napitak je obična upotreba predmeta: `item { slot, act: 'use' }`, a `view.potion` kaže koje je mesto.
- `view` je tačno opisan u `docs/KONTROLE.md` (odeljak 5): `phase` je `wait | pick | play | won | lost`, mini-mapa je
  kvantizovana na 0-255 (`map.me/al/en/bo/well/shop/tg`), `tg` je zaključana meta. Ključevi statistika koje telefon
  prevodi: `hp dmg armor speed atkSpd range regen heal str vit wis agi crit steal cdr`.

## 7. Dopune v2 (talas rada: kamera, nivo, efekti, HUD, gameplay, telefon)

Ovo su dogovori između delova koji se rade paralelno. Imena su konačna; ko ih menja, menja i ovaj odeljak.

### 7.1 Prodavnice su kule na mapi

- Mapa: `shops: [{ id, kind, x, z, r }]` (r = domet u kom se pojavljuje dugme „Prodavnica").
- Sadržaj: `content/shops/<kind>.js` = `{ id: kind, name, model, items: [itemId...], far?: true }`.
  Vrste: `oruzje`, `oklop`, `knjige`, `napici`, `retko` (retko je daleko od bunara). Modeli kula:
  `kula-oruzje`, `kula-oklop`, `kula-knjige`, `kula-napici`, `kula-retko` (props).
- Prodavnica se NE otvara sama: kad je junak u dometu, telefon/računar pokaže dugme „Prodavnica" (može i tap/klik na
  kulu); zatvara se ručno ili kad se junak udalji. Otvaranje je samo stvar prikaza (bez poruke domaćinu).
- Kupovina: telefon `{ k: 'buy', item, shop }` → simulacija `{ kind: 'buy', item, shop }`; domaćin proverava domet te
  kule, da je predmet u njenoj ponudi i zlato.
- Pogled (`viewFor`): `shops: [{ id, kind, name, near, items: [{ id, name, desc, stats, cost, canAfford, book }] }]`
  samo za kule u dometu; mini-mapa dobija sve kule.

### 7.2 Napici i brza upotreba

- Napici: `napitak` (život), `eliksir-oporavka` (skraćuje hlađenja magija), `napitak-snage` (privremena šteta).
- Pogled: `quick: [slot, ...]` mesta u torbi sa potrošnim predmetima za brza dugmad; upotreba je obična
  `{ k: 'item', slot, act: 'use' }`.

### 7.3 Povratak do bunara

- Telefon `{ k: 'recall' }` → `{ kind: 'recall' }`: kanalisanje 3 s (prekida ga šteta ili kretanje), pa teleport kod
  bunara; hlađenje 30 s. Događaji: `{ e: 'recall', id, phase: 'start' | 'done' | 'cancel', x, z }`.
- Mapa može imati `teleports: [{ id, x, z }]` (kamene ploče): stajanje na ploči + povratak = odmah, bez kanalisanja.

### 7.4 Izbor poboljšanja na nivou

- Na određenim nivoima simulacija ponudi 3 poboljšanja (`content/upgrades/*.js`, opšti tipovi: stat, magija,
  pasiv). Pogled: `choice: { level, options: [{ id, name, desc }] } | null`; telefon `{ k: 'choose', option }` →
  `{ kind: 'choose', option }`. Bez izbora 20 s = prvo poboljšanje.

### 7.5 Kombinovanje predmeta

- Predmet može imati `recipe: [itemId, itemId, ...]` (+ opciono `cost` za doplatu): kad su delovi u torbi i
  junak kupi recept (ili su delovi skupljeni), delovi se spajaju u taj predmet. Pogled ga prikazuje kao „iz: ...".

### 7.6 Farme i događaji na mapi

- Mapa: `farms: [{ id, x, z, r, tier }]` (logori neutralnih čudovišta koji se obnavljaju) i `landmarks: [...]` (samo
  za crtanje i orijentaciju). Simulacija ih koristi; render ih crta.

### 7.7 Događaji za efekte

- Magija emituje `{ e: 'cast', id, hero, ability, slot, ult, x, z, tx, tz, dx, dz, r }` (polja koja postoje za taj
  oblik). Efekti su podatak: `content/vfx/<heroId>.js` po magiji; bez zapisa se koristi opšti izgled po oznaci
  (munja, priroda, vatra, fizički, mrak, svetlo, led).
- Kamera: `director.shake(amp, dur)`; efekti traže drmanje preko `fx.takeShake()`, koje main.js prosleđuje kameri.
  „Manje efekata" (`localStorage 'tda.fx' = 'low'`) gasi bljeskove i drmanje i smanjuje čestice.

### 7.8 Telefon: dva prikaza

- A = kontroler (sadašnji). B = igra na telefonu (položeno, 3D, kamera prati junaka). Telefon javlja
  `{ k: 'mode', v: 'A' | 'B' }`. U B domaćin šalje i `{ k: 'snap', ... }` (samo okolina junaka, ~12 puta u sekundi,
  ograničena veličina); format i interpolacija u `engine/net/snapshot.js`.

### 7.9 Melee i range, bogatije magije

- Junak: `class: 'melee' | 'ranged'`. Melee: više života i oklopa, zamah pogađa više njih (`attack.cleave: { arc, r }`);
  range: manje života, brži, projektili (`attack.projectile`). Oznaka se prikazuje na izboru junaka.
  Melee: Marko, Gilgameš, Herkules, Kamenko, Patuljak, Biberče, Azazel, Čovek mravojed, Veles, Svetovid.
  Range: Perun, Tesla, Kiklop, Dažbog, Vila Ravijojla, Walter Russell, Vesna, Stribog, Mokoš, Jarilo.
- Magija: `aim: { shape: 'circle' | 'line' | 'cone' | 'point' | 'self' | 'wall', r?, width?, length?, arc? }` opisuje
  indikator (desna palica / miš nišani, indikator se vidi na tlu); `range` indikatora je `range` magije. `ranks:
[{ level, ...izmene }]` = unapređenja po nivoima junaka (npr. 4, 7, 10: `cd`, `range`, `mult`, `radius`,
  `patch: { kljucEfekta: {...} }`, `add: [...]`). Tačno značenje polja je u `docs/KAKO-DODATI.md`.
- Ciljanje: sa nišanom smer je nišan, a magija na tačku se lepi za najgušću gomilu u kupi ±25° (inače pun domet);
  bez nišana zaključana meta, pa najgušća gomila u dometu (tačka) ili najbliži (smer). Render crta indikator iz
  `aimPreview(s, hero, slot)` (`engine/sim/heroes.js`), iste logike kao bacanje.
- Novi opšti efekti: `leap` (skok u luku na tačku, udar pri doskoku), `wall` (privremeni zid koji protivnička strana
  ne može da pređe; `s.walls`), `aura` (krug oko junaka koji ga prati i deluje na saveznike ili neprijatelje svaki
  tik), `missile` (skillshot projektil magije, `pierce`), `delay` (udar posle upozorenja), `revive` (vraća pale junake);
  `dash` dobija `effects` za pogotke na pređenom putu. Pasiva: `passive: { id, name, desc, on: 'hit' | 'kill' |
'tick' | 'damaged', effects }` na junaku (peti, nevidljivi slot). Postojeći: `pull`, `summon`, `knock`, `chain`,
  `zone`, `barrage`, `drain`...
- Događaji: `cast` dobija `hero, slot, ult, rank, shape, r`; novi `swing` (melee zamah), `leap` (start/land/cancel),
  `wall` (up/down), `aura` (start/pulse/end), `missile` (fire/hit/end), `telegraph`, `passive`; `respawn` sa
  `revive: true`. Polja su u `docs/KAKO-DODATI.md` (Događaji za efekte).
- Svaki junak meša vrste (ne samo „šteta u krugu"); ultimate menja tok borbe.

### 7.10 Zamak oko bunara

- Bunar je u dvorištu ZAMKA u sredini (još veća mapa). Mapa: `castle: { rect: [x, z, w, h], gates: [{ id, x, z, w,
rot, lane? }] }`; zidine i kule su teren/props (ne prolazi se), kapije su otvori u zidinama okrenuti ka stazama.
- Navigacija: dinamičke prepreke `nav.setBlock(id, cells, mask)` / `nav.clearBlock(id)`; `nav.move(x, z, dx, dz, r,
mask)` — maska strane (neprijatelji ne prolaze kroz živu kapiju, junaci prolaze). Flow field ka bunaru vodi KROZ
  kapije, pa neprijatelji stanu pred zatvorenu kapiju i napadaju je.
- Simulacija: kapija je zgrada `{ kind: 'gate', id, hp, maxHp, x, z }`; neprijatelji koji ne mogu dalje napadaju
  najbližu kapiju; srušena kapija se otvara (blok se skida). Popravka: junak u blizini kapije `{ kind: 'repair', gate }`
  (telefon `{ k: 'repair', gate }`, dugme „Popravi" kad si blizu oštećene kapije), troši zlato, vraća život postepeno;
  srušena kapija se može podići ponovo kad u blizini nema neprijatelja. Događaji `{ e: 'gate', id, phase: 'hit' |
'broken' | 'repaired' }`.
- Zidovi i krovovi ne smeju zaklanjati junake: niži ili providni prema kameri (render).
- Mini-mapa crta obrise zamka i kapije (žive / srušene).

### 7.11 Dark fantasy art direkcija (zamenjuje vedru paletu)

- Sumrak/noć, sneg i tamni kamen, prigušena paleta, mat materijali, magla; čitljivost junaka i neprijatelja preko rim
  light-a i kruga ispod. Bez biblioteka; `localStorage 'tda.gfx' = 'low' | 'high'` (nizak kvalitet: bez senki i
  blooma, manja rezolucija).
- **Vlasnik shadera** (gl.js, voxel render): senke (shadow map iz jednog usmerenog svetla), SSAO ili jeftin AO, tačkasta
  svetla (baklje, bunar, magije), bloom, color grading (LUT ili krive), vinjeta, magla; proceduralne teksture tla u
  shaderu po MATERIJALU.
- **Materijal po instanci**: opcioni broj `mat` (poslednji argument `r.shape(...)` i polje u podacima statičkog sloja):
  0 = ravna boja (kao sada), 1 zemlja, 2 kamen, 3 sneg, 4 blato, 5 trava, 6 kaldrma/staza, 7 drvo, 8 voda, 9 led,
  10 metal. Teren (vlasnik: nivo) postavlja materijale i meke prelaze; shader crta teksturu iz pozicije u svetu.
- **Svetla iz sadržaja**: props mogu imati `light: { color, r, flicker }` (baklje, fenjeri, bunar); render ih skuplja.
- **Predmeti**: `rarity: 'obican' | 'redak' | 'epski' | 'legendarni'`, `icon` = id ikonice iz `content/icons/<id>.js`
  (pixel ikonica kao niz redova + paleta, ista na telefonu i velikom ekranu), `desc`, `recipe`. Najmanje 25 predmeta.

## 8. TD rezim („Odbrana kulama", mod `td`, mapa `td-hodnici`)

Drugi mod igre (lobi: dugme **Mod**, taster **Y**, pamti se u `localStorage 'tda.mode'`). Mod je sadržaj
(`content/modes/td.js` + kule u `content/modes/td-kule.js`); engine dobija opštu fazu `maze` (`engine/sim/td.js`) i
opšte mehanizme. Pravila mape i gradnje (graf puteva, `canBuild`) su u `engine/world/td.js` i `docs/MAPA.md` (10).

### 8.1 Podaci moda

```js
{ id: 'td', map: 'td-hodnici',                     // mod bira mapu (main.js pravi svet te mape)
  castle: { gates: false, towers: false },          // kapije i kule zamka ne postoje (odbrana su kule igraca)
  phases: [{ id, kind: 'maze', text, objective }],
  td: {
    build: { size: 2, reach: 3.5, refund: 0.7 },    // kula size x size polja; gradi se do reach od junaka
    lanes: { min: 2, max: 8 },
    leak: { dmg, elite, boss },                     // steta bunaru kad cudoviste stigne (puta elite / boss)
    waves: { count, first, pause, gap, every, gold, growth: {...}, bonus: { gold, perWave },
             tiers: [{ from, units: [[id, n]] }], bossEvery, bosses: [{ unit, hp }] },
    towers: [{ id, name, desc, model, projectile, air, effect: { type, ... }, levels: [{ cost, dmg, range, atkCd, ...}] }],
  } }
```

- Vrste efekata kula (`TD_EFFECTS`): `single`, `slow` (status pri pogotku, `levels[].slow`), `burn` (gorenje
  `levels[].dps` + mali rasprsak), `chain` (munja, `levels[].jumps`, `effect.falloff/reach`), `splash` (udar u krugu
  `levels[].radius`; `air: false` = ne gađa leteće). Validator (`schema.js`) proverava vrste, nivoe, statuse i
  jedinice talasa. Model nivoa L je `${model}-${L}` (`content/models/props/td-kule.js`).
- Novi tip efekta kule = jedan `case` u `sim/td.js` (`shoot`) + ime u `TD_EFFECTS`; nova kula = zapis u
  `td-kule.js` + tri modela.

### 8.2 Simulacija

- **Staze:** igrač donosi `slot` (mesto boje u sobi, `PLAYER_COLORS`); staza čiji je `owner` taj slot je njegova
  (`h.tdLane`). Junak bez svoje staze dobija sledeću po `order`. Dok je aktivnih staza manje od `lanes.min`, dodaju
  se staze bez vlasnika: **zajedničke** (svako sme da gradi i prodaje na njima). Junak kreće iz `map.starts` svog
  slota. Junak koji uđe usred partije (`joinMidMatch`) dobija svoju stazu samo ako je zajednička staza baš njegovog
  slota, inače pomaže na zajedničkim.
- **Talasi:** `build` (odbrojavanje `first`, posle očišćenog talasa `pause`) → `wave` (iz svake aktivne staze izlazi
  po jedno čudovište na `every` s, sastav iz `tiers` po rastu `growth`; svaki `bossEvery`-ti talas boss sa `hp` delom
  života i pola pratnje) → sledeći talas kad je sve očišćeno, ili najkasnije `gap` s posle izlaska (talasi se tada
  preklapaju). Talas n je očišćen kad nijedno njegovo čudovište ne čeka i nije živo: nagrada `bonus` svakom junaku.
  Pobeda kad je poslednji talas očišćen; poraz kad bunar padne (kao u opsadi).
- **Rute:** čudovište k-to na stazi dobija `routeFor(map, lane, k)` (grane `even`/`weights`). Kretanje ide kroz kuku
  `s.hooks.steer` (ai.js je zove za jedinice sa `e.td` umesto flow field-a bunara): polje puta njegove rute
  (`routeField` nad TD mrežom; polja zone koja pripadaju drugim granama su zabranjena, `laneDeny`). Kad kule zatvore
  rutu (sa spawn-a se ne stiže), čudovište prelazi na sledeću otvorenu granu (`{ e: 'maze', kind: 'reroute' }`); van
  svoje rute ili kad su sve zatvorene ide najkraćim putem (pravilo gradnje garantuje da postoji). Letači prate tačke
  rute pravo (preko kula). Polja se računaju ponovo samo za stazu u kojoj se gradilo (~2-10 ms po polju).
- **Gradnja:** komanda `{ kind: 'build', type, cx?, cz? }` (bez polja: mesto ispred junaka, `frontSpot`). Razlozi
  odbijanja: `far`, `bounds`, `zone` (van zone ili zona neaktivne staze), `owner` (tuđa staza), `occupied`, `mob`
  (čudovište na mestu), `blocks` (zatvorilo bi sve puteve nekog spawn-a ili čudovišta), `noGold`, `unknownTower`.
  Kula je dinamička prepreka (`nav.setBlock`, maska neprijatelja; `s.enemyMask` uključuje masku u `nav.move` samo u
  ovom modu), junaci prolaze kroz kule. `{ kind: 'upgrade', tower }` (svako, uz zlato) i `{ kind: 'sell', tower }`
  (samo graditelj; zajednička staza: svako) traže junaka u dometu kule; prodaja vraća `refund` uloženog.
- **Kule** gađaju najbliže živo čudovište u dometu; zlato i ubistvo idu graditelju (`tower.owner`).
- **Curenje:** čudovište talasa koje stigne do bunara udari ga jednom (`leak`) i nestaje bez zlata.

### 8.3 Pogled i događaji

- `viewFor(...).td`: `{ state: 'build' | 'wave' | 'done', size, t, wave, of, boss, lane: { id, color }, towers,
spot: { cx, cz, ok, reason }, types: [{ id, name, cost, can }], here: { id, type, name, level, max, up, sell, mine } }`
  (`spot` je mesto ispred junaka, keš po polju i verziji mreže; `here` je kula u dometu). U opsadi `td: null`.
- Mini-mape: `mapMarkers(s).td` (velika: kvadrat u boji vlasnika), `minimap.tdTowers` u pogledu. Mod bez kapija/kula
  zamka ih nema ni na mini-mapi. Prikaz B dobija kule kao `structure` (id `tower.uid`).
- Događaji: `{ e: 'wave', n, of, td: true, boss, lanes }` na početku talasa; `{ e: 'maze', kind: 'build' | 'upgrade' |
'sell' | 'leak' | 'cleared' | 'reroute', ... }` (`x, z` gde ima mesta; `cleared` nosi `gold`). HUD daje natpise,
  `fx.js` stub svetla/prašinu/udar u bunar, zvuk ide na postojeće `build`, `sell`, `leak`, `cleared`.
- Botovi (`bot.js`): grade redom vrste duž puteva svoje staze (`tdCandidates`), posle ih unapređuju, brane sobu; sa
  puno zlata idu da grade i kroz borbu. Partija botova (Auto play) ide do kraja.

## 9. Bosovi (`engine/sim/bosses.js`, `content/bosses`)

Opšti mehanizam, sve iz podataka bosa (polja u `docs/KAKO-DODATI.md`, odeljak Boss).

- **Faze:** `phases[]` sa `below` (udeo života) ili `after` (s od pojave); `e.rage` = broj pređenih faza. Magija sa
  `from`/`until` radi samo u svojim fazama (cd čeka dok je magija van faze; magija koja tek počinje kreće za ≤1,5 s).
- **Upozorenje pre udarca:** `delay` ima `shape` (`circle | cone | line`, `TELEGRAPH_SHAPES` u `effects.js`) i
  `hold` (čudovište stoji i ne baca drugo dok udar ne padne: `e.holdT`). Zona odloženog udara nosi `zn.tg = { shape,
dx, dz, angle?, len?, w? }`; veliki ekran (`fx.js drawTelegraph`) i telefon u prikazu B je crtaju istim oblikom.
- **Oklop:** `invulnerableWhile: { alive }` važi od pojave (ne tek od prvog tika bosa); promena javlja događaj.
- **Događaji** `{ e: 'boss', kind, id, boss /* vrsta */, x, z, ... }`:
  `enter` (`name, title, of` = broj faza) pri pojavi; `phase` (`n, of, name, title`); `armor` (`on`, `key` = vrsta
  pratioca: ptica); `down` (`name, gold, xp` po junaku, `item` predmet, `to` ko ga je dobio, `by` ko je dokrajčio).
  `telegraph` nosi i `src` (bacač), `boss: true` za bosa i oblik (`shape, dx, dz, angle | len, w`).
- **Pogled:** `viewFor(...).bosses = [{ id, kind, name, title, hp, maxHp, phase, of, phaseName, immune, key }]` (živi
  bosovi u oblasti, najviše 4). Telefon dobija `view.boss = [{ id, name, hp /* udeo 0..1 */, ph, of, pn, im }]`
  (`parseView`: najviše `LIMITS.bosses` = 4, brojevi ograničeni), traka je u HUD-u telefona u oba prikaza.
- **Prikaz B (snimak):** zona upozorenja ima model `tg-c` (krug), `tg-k-<ugao>` (kupa) ili `tg-l-<širina·10>` (linija),
  smer u polju smera, a dužina linije u poluprečniku zone.
- Bosovi u igri: Musa Kesedžija (finalni talas: tri srca), Humbaba, Baba Roga i Baš Čelik sa pticom (arene), Morana
  (preživljavanje, faze po vremenu), Troglavi zmaj (prvi čuvar: glave se odsecaju) i Ala oluje (drugi čuvar).
