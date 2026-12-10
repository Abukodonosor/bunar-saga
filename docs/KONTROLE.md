# Kontrole i inventar (hero siege)

Status: v1 (2026-12-10). Dopuna za [ENGINE.md](ENGINE.md), odeljak 6, i [PLAN-HERO-SIEGE.md](PLAN-HERO-SIEGE.md),
odeljak 11. Kod: `public/engine/input/`, `public/engine/net/protocol.js`, `public/phone/`, `public/dev/pad.html`.

## 1. Telefon kao kontroler (glavni način)

Telefon se drži **položeno (landscape)**, sa dva palca. Uspravno takođe radi (traka gore, mapa, magije u redu, palice
dole), ali je položeno glavni raspored.

| Šta                | Kako                                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------------------ |
| Hodanje            | **leva palica**: palac spusti bilo gde na levoj polovini ekrana, tu je centar palice; vuci u smeru hoda      |
| Nišan              | **desna palica**: palac na desnoj polovini; junak puca u tom smeru dok držiš                                 |
| Automatski napad   | pusti desnu palicu: junak sam bira najbližeg neprijatelja (ili zaključanu metu)                              |
| Magije             | 4 dugmeta desno (u uspravnom: red iznad palica); ako desna palica nišani, magija ide u taj smer              |
| Napitak            | dugme ispod mini-mape (pokazuje koliko ih ima)                                                               |
| Zaključavanje mete | **dodir na mini-mapu**: domaćin zaključa najbližeg neprijatelja toj tački; meta je uokvirena žuto            |
| Otključavanje      | crveno ✕ u okviru „Meta"; meta se otključa i sama kad padne ili kad preuzmeš desnom palicom                  |
| Torba (6 mesta)    | dugme **Torba**: dodir na predmet otvara karticu (šta daje, čitljivim tekstom) sa **Upotrebi** i **Prodaj**  |
| Radnja             | dugme **Radnja** (žuto trepće kad si kod bunara); predmeti i knjige sa cenom, siva dugmad kažu zašto ne može |
| Želja tima         | preko celog ekrana: 3 želje, odbrojavanje, tvoj glas je uokviren                                             |
| Smrt               | natpis „Pao si! Ustaješ za N s"; torba i radnja i dalje rade                                                 |

Palice: mrtva zona 18% poluprečnika; centar „klizi" za palcem kad ode dalje od poluprečnika (palac nikad ne ispadne
iz palice); svaka palica ima svoj `pointerId`, pa obe rade istovremeno; treći prst na istoj polovini se ignoriše.
Telefon kratko vibrira na magiju, kupovinu, zaključavanje, glas, smrt i novi nivo (gde uređaj to podržava).

## 2. Računar (tastatura + miš)

| Taster                      | Radnja                                                                   |
| --------------------------- | ------------------------------------------------------------------------ |
| W A S D / strelice          | hodanje (dijagonala iste brzine kao prava linija)                        |
| desni taster miša (držanje) | nišan ka mišu; pušten = automatski napad (`aimMode: 'always'`: miš uvek) |
| levi klik na neprijatelja   | zaključava metu                                                          |
| Q E R F ili 1 2 3 4         | magije 1-4, uvek u smeru miša                                            |
| Space                       | napitak                                                                  |
| Tab ili I                   | torba                                                                    |
| B                           | radnja                                                                   |
| Esc                         | otključaj metu i zatvori panel                                           |

Računar šalje **iste poruke** kao telefon, pa domaćin ima jedan put za unos u svim načinima igre.

## 3. Samo telefon (plan, za integratora)

3D prikaz i dodirne kontrole na istom uređaju: iste dve palice (`bindSticks` preko platna igre), magije desno, a
**dodir na neprijatelja direktno u 3D prikazu** zaključava metu. Integrator to vezuje ovako:

1. `bindSticks(layer, { onInput: out => sim.input(me, out) })` preko celog platna (bez mreže, bez prigušivanja).
2. Kratak dodir (bez pomeranja, < 250 ms) koji ne postane palica: `pickGround(x, y)` iz `engine/render/camera.js`
   daje tačku na tlu, pa ista komanda kao `target { tap: { x, z } }` (domaćin bira najbližeg).
3. Torba, radnja i glasanje: isti paneli iz `public/phone/ui.js` preko 3D prikaza.

## 4. Poruke (tačni oblici)

Sve što stigne sa telefona prolazi `parsePhoneMsg(d, { bounds: { w, h } })`: vraća nov, očišćen objekat ili `null`.

| `k`      | Polja                                                                                                                     |
| -------- | ------------------------------------------------------------------------------------------------------------------------- |
| `in`     | `mx, my` ∈ [-1, 1] u koracima 0,05 (dužina ≤ 1; `y` raste nadole kao na ekranu), opciono `ax, ay` (jedinični smer), `seq` |
| `target` | `{ id }` (ceo broj ili kratak id), `{ id: null }` (otključaj) ili `{ tap: { x, z } }` u granicama mape                    |
| `cast`   | `slot` 0..3, opciono `ax, ay` (smer baš za tu magiju)                                                                     |
| `item`   | `slot` 0..5, `act: 'use' \| 'sell'`                                                                                       |
| `buy`    | `item` (id do 32 znaka `[A-Za-z0-9_.-]`, bez imena iz prototipa)                                                          |
| `vote`   | `option` (indeks 0..3 ili id)                                                                                             |
| `pick`   | `hero` (id junaka) — **novo**                                                                                             |
| `ready`  | `v: true \| false` — **novo**                                                                                             |
| `hello`  | `name` (očišćeno, do 12 znakova; može prazno)                                                                             |

`in` se šalje samo pri promeni posle kvantizacije, najviše 20×/s; `seq` raste. Domaćin odbacuje staro sa
`newerSeq(seq, last)` (veliki skok nazad = osvežen telefon, prihvata se). Posle `hello` telefon ponovo pošalje trenutni
`in`.

## 5. `view` (domaćin → telefon)

`parseView(d)` uvek vraća pun oblik (podrazumevane vrednosti), pa telefon ne puca kad polje nedostaje. Primer je
`public/dev/pad-mock.js`. Polja:

```js
{ k: 'view',
  phase: 'wait'|'pick'|'play'|'won'|'lost', slot: 1..8, color: '#rrggbb',
  heroes: [{ id, name, role, color }], pick: heroId|null, ready, count, total,   // ekran izbora
  hero: { id, name, lvl, xp, xpMax, hp, maxHp, gold, dead, respawn /* s */, transformed },
  abil: [{ name, cd /* preostalo s */, cdMax, lvl, on }] × 4,                      // slot 3 = ultimate
  inv: [null | { id, name, desc, stats: { dmg: 12, ... }, n, use, sell }] × 6,
  potion: indeks mesta u inv za brzo dugme | null,
  shop: { near, items: [{ id, name, desc, stats, cost, book, can? }] },
  map: { w, h, me: [qx, qz], al: [...], en: [...], bo: [...], well: [qx, qz], shop: [qx, qz], tg: [qx, qz] },
  target: null | { id, name, hp, maxHp },
  vote: null | { opts: [{ id, name, desc }] × 3, left /* s */, mine: indeks|null, counts: [n, n, n] },
  well: { hp, maxHp }, stage, msg }
```

Mini-mapa: tačke su **kvantizovane na 0..255 po osi** (`packPoints(list, w, h)`), ravan niz `[qx, qz, qx, qz, ...]`,
najviše 600 po vrsti. Tap na mini-mapi telefon vraća u jedinice sveta (`target.tap`). Statovi: ključevi
`hp dmg armor speed atkSpd range regen heal str vit wis agi crit steal cdr` imaju prevod; nepoznat ključ se prikaže
kakav jeste.

## 6. Moduli (kako domaćin vezuje unos)

- `engine/net/protocol.js`: `parsePhoneMsg`, `parseView`, `newerSeq`, `quantStick`, `quantAim`, `q05`, `packPoints`,
  `quantPoint`, `unquantPoint`, `safeId`, `LIMITS`.
- `engine/input/sticks.js`: `createSticks({ width, radius, dead })` (čisto: `down/move/up(id, x, y)`, `output()`,
  `aim()`, `snapshot()`) i `bindSticks(layer, { onInput })`.
- `engine/input/sender.js`: `createInputSender({ send })` (čisto, vreme spolja) i `timedSender(send)` (za browser).
- `engine/input/desktop.js`: `createDesktop({ send, heroScreen, pick, potionSlot, onPanel, aimMode })` i
  `bindDesktop(canvas, core)`. U režimu samo računar `send` ide direktno u simulaciju (iste poruke).
- `public/phone/`: stranica `/phone/?room=ABCD` (QR treba da vodi ovde: `joinUrl({ ..., path: '/phone/' })`).
- `public/dev/pad.html?s=play|pick|shop|full|vote|dead|won|empty|join&panel=inv|shop&item=1&lang=sr`: telefon sa
  lažnim view-om, bez domaćina.

Provera u pravom browseru (dva istovremena dodira preko CDP-a, screenshot-ovi u `docs/img/phone-*.png`):
`TDA_BROWSER=1 SHOTS=docs/img node --test test/input-browser.test.js`.
