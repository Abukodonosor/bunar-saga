# Bunar Saga 0.2: realistična fantazija na Three.js

Grana `feat/three-realistic` (od `origin/main` 2e978cd, PR #1 sa obe igre). PR ide u `main`.

## Stanje (2026-12-20): samo Three engine

Grana `feat/new-engine-only` (od `feat/three-realistic`). Stari WebGL2 renderer je uklonjen i nema više izbora
engine-a: nema `?r=`, nema `localStorage 'tda.renderer'`, nema kvačice „Nova grafika". Svi ekrani crtaju Three-om:
veliki ekran (`/siege/`), naslovna scena (`lobby/scene.js`), telefon i PC prikaz B (`phone/game3d.js`), portreti
junaka (`phone/portrait.js`), stari TD ekran `/host/` i dev alati (modeli, horda, editor mapa).

Obrisano: `render/gl.js`, `render/post.js` (kontura, SSAO, bloom starog renderera), `render/shaders.js`,
`engine/voxel/render.js` (WebGL2 voxel prolaz) i `render/backend.js` (izbor engine-a). Ono što Three koristi iz njih
je premešteno bez izmena: izgled, raspoloženja, `MAT`, `hex` i nivoi u `render/common.js`; GLSL za tlo, sprite-ove,
šum i pogađanje materijala u `render/three/glsl.js`; matrice delova modela u `engine/voxel/pose.js`.

> Od 2026-12-22 odeljak Grafika je sakriven igračima i sve opcije su uvek uključene (`render/choices.js`); kod
> ostaje.

**Odeljak Grafika** u podešavanjima lobija (velikog ekrana): kvačice koje se pamte na uređaju i važe odmah.

| Kvačica       | Šta gasi                                    | Pamti se                        |
| ------------- | ------------------------------------------- | ------------------------------- |
| Stil modela   | Pixel ili WC3 (V, F4); realistični uklonjen | `tda.models` (ENGINE.md 2.1)    |
| Senke         | senka meseca                                | `tda.gfxOpts` (JSON, `shadows`) |
| Sjaj (bloom)  | razlivanje svetla magije i baklji           | `tda.gfxOpts` `bloom`           |
| Obrada boja   | grading (zasićenje, hladne senke, kontrast) | `tda.gfxOpts` `grade`           |
| Glatke ivice  | MSAA                                        | `tda.gfxOpts` `aa`              |
| Trava         | trava na vetru oko Bunara                   | `tda.gfxOpts` `grass`           |
| Svici i iskre | svici i iskre iz Bunara                     | `tda.gfxOpts` `motes`           |
| Magla pri tlu | niska magla na livadi                       | `tda.gfxOpts` `mist`            |
| Sneg          | pahulje u noćnom raspoloženju               | `tda.gfxOpts` `snow`            |

Kvačica samo gasi deo koji nivo grafike ima (`render/three/look.js` `applyOptions`); automatski kvalitet i dalje
spušta nivo kad uređaj ne stiže, pa uključena kvačica na slabom uređaju ne vraća senke. Podešavanje je po uređaju i
važi na svim ekranima tog uređaja. „Efekti" (bljesak, drmanje, broj čestica, taster F) ostaju gde su bili.

## Problem i cilj (plan, pre faze 6)

Ceo izgled igre crta vlastiti WebGL2 renderer (`public/render/gl.js` + `engine/voxel/render.js`): low-poly oblici i
voxeli, blob senke, kontura, pixel sprite-ovi. Cilj je da se **cela igra** (Hero Siege, Odbrana kulama, sve mape,
lobi, junaci, neprijatelji, bosovi, kule, efekti) crta Three.js-om u stilu **realistične fantazije**: verodostojni
materijali, svetlo i senke, a preko toga čarobna atmosfera. Grafika je prioritet; logika, mreža i telefon kao
kontroler se ne menjaju.

### Art direkcija (zamenjuje ENGINE 7.11 kad je uključen Three)

- **Svetlo:** sumrak i „plavi čas“: nisko toplo sunce ili mesec sa dugim mekim senkama, hladno nebo kao ambijent
  (IBL iz proceduralnog neba), topla tačkasta svetla (baklje, fenjeri, Bunar, magije) koja zaista osvetljavaju okolinu.
- **Materijali (PBR):** kamen, zemlja, trava, drvo, metal, voda, led i sneg imaju hrapavost, metalnost i reljef iz
  proceduralnih tekstura u svetu (isti `MAT` brojevi kao sada, ugovor ostaje). Metal i led odbijaju nebo.
- **Čarolija:** sve što je magično svetli (emisija + bloom): Bunar, rune, kristali, oči čudovišta, magije. Svici i
  čarobne čestice lebde, niska magla leži u udubljenjima i oko vode, zraci svetla kroz maglu na visokom nivou.
- **Čitljivost pre svega:** junaci imaju rim light i krug u boji igrača, neprijatelji tamniju siluetu, opasne zone
  jasne boje i oblike. Ništa od atmosfere ne sme da sakrije opasnost ili HUD.
- **Paleta:** prigušene prirodne boje sveta, zasićene boje samo za magiju, igrače i opasnost. ACES/AgX tone mapping,
  blagi grading (hladne senke, topla svetla), vinjeta.

## Osnova: izbor backenda, isti ugovor

Sve postojeće crtanje ide kroz dva API-ja i oni ostaju jedini ugovor:

1. `createRenderer(canvas)` (`render/gl.js`): `begin`, `setLook`, `setMood`, `shape`, `glow`, `decal`, `blob`, `ring`,
   `sprite`, `overlaySprite`, `setAtlas`, `setLights`, `setScreen`, `staticLayer`, `setPost`, `setGfx`/`setGfxPref`,
   `draw(cam)`, `resize`, polja `gl`, `frame`, `gfx`, `mood`, `look`, `cam`, `mapRect`.
2. `createVoxelRenderer(r)` (`engine/voxel/render.js`): `add`, `warm`, `setMeshBudget`, `pending`, `stats`. Jedini
   je koji danas koristi sirov GL (`addPass`/`addShadowPass`/`sceneUniforms`).

Three backend daje iste funkcije sa istim argumentima: `render/three/renderer.js` i `render/three/voxel.js`. Izbor je u
jednoj funkciji (`render/backend.js`: `?r=three|gl`, pa `localStorage 'tda.renderer'`, inače podrazumevani). Pozivaoci
(`siege/main.js`, kasnije lobi, telefon i alati) samo uvoze `createRenderer`/`createVoxelRenderer` preko nje. Stari
renderer ostaje podrazumevan dok faza 6 ne prebaci podrazumevanu vrednost, pa je igra posle svake faze igriva na oba.

Preslikavanje u Three-u:

| Stari API                       | Three                                                                                                                                                                                                                                                      |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `shape`/`glow`/`staticLayer`    | `InstancedMesh` po obliku i prolazu (puni, providni, aditivni); matrica instance = isti redosled kao `LIT_VS` (T·Ry·Rx·Rz·S); boja, providnost, sjaj i `mat` kao atributi instance; `MeshStandardMaterial` + proceduralni PBR po `mat` (`onBeforeCompile`) |
| `decal`/`blob`/`ring`/`sprite`  | instancirani `RawShaderMaterial` sa postojećim GLSL oblicima (prevedeno u linearni prostor boja)                                                                                                                                                           |
| `overlaySprite`                 | posebna scena posle obrade slike, bez dubine                                                                                                                                                                                                               |
| `setLights`                     | stalan bazen `PointLight`-ova po nivou (broj se ne menja, da se shaderi ne prevode ponovo; višak ima jačinu 0)                                                                                                                                             |
| `setLook`/`setMood`             | sunce/mesec (`DirectionalLight` sa senkom oko kamere), `HemisphereLight`, nebo i IBL (`PMREMGenerator`), magla                                                                                                                                             |
| `setScreen`/`setPost`/grading   | `EffectComposer`: scena → bloom → grading (ekspozicija, zasićenje, kontrast, tonovi, vinjeta, bljesak) → `OutputPass`                                                                                                                                      |
| kamera `{ vp, eye, right, up }` | `Camera` sa `matrixWorldInverse` iz eye/right/up i projekcijom `vp · view⁻¹` (radi za svaku postojeću kameru)                                                                                                                                              |
| voxel `add`                     | jedna `BufferGeometry` po delu modela (isti `meshPart`), `InstancedMesh` po delu; matrica dela ide pravo u `instanceMatrix`; senke i svetla iz Three-a                                                                                                     |
| `addPass`/`addShadowPass`       | nema ih u Three backendu (jedini korisnik je stari voxel renderer); poziv ispisuje upozorenje jednom                                                                                                                                                       |

Dodatak ugovoru (opciono, stari renderer ga nema): `r.dress?.(kind, opts)` za ukrase koji postoje samo u Three-u
(trava, magla, svici, čarobna voda). Pozivalac ga zove uslovno, pa stari put ostaje isti.

## Asset-i

Samo proceduralno, bez preuzimanja (odluka korisnika). Teksture iz šuma u shaderu ili jednom u `OffscreenCanvas`
(normal/roughness), geometrija iz koda, modeli iz postojećih voxel podataka sadržaja. Three.js r187 (MIT) je
vendor-ovan u `public/vendor/three/` (minifikovan core + modul + samo potrebni addon-i), sa `LICENSE` i `VERSION`;
alat `tools/vendor-three.mjs` ga pravi ponovo iz npm paketa i prepisuje `from 'three'` u relativnu putanju, pa ne
treba import map, a čisti delovi se testiraju i u node-u. Bez CDN-a.

## Budžet performansi (1080p)

|                 | high (RTX 2060)                            | medium                   | low (Intel UHD)                            |
| --------------- | ------------------------------------------ | ------------------------ | ------------------------------------------ |
| cilj            | stabilnih 60 fps                           | 60 fps na srednjem GPU-u | igrivo, ≥ 30 fps u lobiju i ranim talasima |
| senke           | 2048², PCF (mekan u r187), samo oko kamere | 1024²                    | blob senke                                 |
| tačkasta svetla | 12                                         | 6                        | 2                                          |
| post            | bloom pola rezolucije, grading, AgX/ACES   | bloom četvrtina, grading | samo tone mapping + vinjeta                |
| ukrasi          | trava ~40k vlati, magla, svici             | trava ~12k, magla        | bez trave i magle                          |
| DPR             | min(dpr, 1.5)                              | 1.0                      | 0.75                                       |
| draw call-ovi   | ≤ 300                                      | ≤ 250                    | ≤ 200                                      |

Autoquality (`engine/render/autoquality.js`) radi nepromenjeno: spušta i diže nivo preko `setGfx`.
Merenje: `tools/perf-check.cjs` dobija `--renderer=three`; meri se samo kad mašina miruje, sa `nice`, jedan headless
Chrome sa `--mute-audio`, ugašen na kraju; bez drugog servera igre (`tools/fake-relay.js`). `high` na RTX 2060
(`TDA_GPU=1 TDA_GPU_ANGLE=vulkan`), `low` na Intel UHD.

## Faze (svaka ostavlja igru igrivom i `make check` zelenim)

| Faza                                  | Šta                                                                                                                                                                                                                                                                                                                                 | Gotovo kada                                                                                                                                                                        |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Temelj + livada**                | Three vendor; izbor backenda; Three `createRenderer` i voxel renderer za `/siege/`; svetlo, nebo, IBL, senke, PBR materijali po `mat`, bloom i grading; **livada** = lobi velikog ekrana (trg oko Bunara na `dolina-osam`): trava sa vetrom, niska magla, svici, čarobni sjaj Bunara; nivoi grafike; slike pre/posle; verzija 0.2.0 | `/siege/?r=three` igriv od lobija do kraja partije u oba moda; lobi izgleda kao nova art direkcija; 60 fps high u lobiju na RTX 2060; low radi na Intel UHD; testovi čistih delova |
| 2. Svet i mape                        | sve teme oblasti (dolina, močvara, šuma, planina, sneg, zamak) i TD mape: voda sa odsjajem i penom, PBR teren sa prelazima, vegetacija (trava, žbunje, fantazijsko drveće umesto voxel drveća), zgrade i zidine, vatra i dim sela, LOD po komadima                                                                                  | svaka mapa ima novi izgled i budžet; slike pre/posle po oblasti                                                                                                                    |
| 3. Junaci, neprijatelji, bosovi, kule | zaglađeni mesher voxel modela (surface nets) uz PBR klasifikaciju palete (metal, koža, tkanina, kristal, emisija), rune i oči koje svetle, rim light, LOD horde kao sada; kule po nivou                                                                                                                                             | `public/dev/models.html` poredi stari i novi izgled; horda 300+ u budžetu                                                                                                          |
| 4. Efekti                             | magije, projektili, čestice (meke aditivne sa teksturom iz koda), svetla magija, decal-i na tlu, bljesak, brojevi štete                                                                                                                                                                                                             | `fx.js` vizuelno kompletan na Three; budžet sa hordom                                                                                                                              |
| 5. Ostali ekrani                      | naslovna scena (`lobby/scene.js`), telefon prikaz B (`phone/game3d.js`, portreti) sa svojim budžetom (30 fps), dev alati (modeli, horda, editor mapa)                                                                                                                                                                               | sve stranice rade sa `?r=three`                                                                                                                                                    |
| 6. Prebacivanje (urađeno 2026-12-20)  | Three je jedini engine; stari renderer i izbor engine-a su uklonjeni (vidi Stanje na vrhu)                                                                                                                                                                                                                                          | podrazumevano Three; rezerva radi                                                                                                                                                  |

Faze 2–6 idu tek posle pregleda faze 1 (ovaj PR).

## Faza 1, commit-i

1. `docs`: ovaj plan.
2. `chore(vendor)`: Three.js r187 + licenca + alat za vendor; eslint/prettier preskaču `public/vendor`.
3. `feat(render)`: izbor backenda (`render/backend.js`) + test.
4. `feat(render)`: Three `createRenderer` (oblici, statični slojevi, decal/blob/ring/sprite, svetla, senke, kamera) +
   testovi čistih delova (matrica instance, kamera).
5. `feat(render)`: Three voxel renderer.
6. `feat(siege)`: `/siege/` bira backend; igra radi sa `?r=three`.
7. `feat(render)`: fantazijsko svetlo, nebo, IBL, PBR materijali, bloom i grading.
8. `feat(render)`: livada: trava, magla, svici, sjaj Bunara (`r.dress`).
9. `perf`/`test`: nivoi i merenje; `chore`: verzija 0.2.0; `docs`: slike pre/posle u `docs/img/three/`, STATUS.

## Rizici i otvorena pitanja

- Voxel modeli ostaju kockasti do faze 3; u fazi 1 dobijaju samo novo svetlo, senke i materijale.
- Three po frejmu računa matrice instanci u JS-u; horda 300+ se meri u fazi 1 (ako treba: matrice direktno u
  `Float32Array`, bez `Object3D`).
- Stari ekran `/host/` (prva TD verzija sa hubom) više nije deo glavne igre (koristi ga samo `tools/smoke.cjs`).
  Predlog: ne prebacivati ga; pitanje za korisnika pre faze 6.
- Veličina: Three (minifikovan) ~ 0,7 MB; učitava se samo sa Three backendom.

## Stanje (2026-12-18, posle faze 1 i prvog junaka)

Radi sa `/siege/?r=three` (podrazumevano je i dalje stari renderer, izbor se pamti):

- ceo veliki ekran (lobi, Hero Siege, Odbrana kulama) crta Three: PBR materijali po `mat`, meka senka meseca, IBL,
  bloom i grading, prava svetla fenjera, baklji i Bunara;
- livada oko Bunara: kameni trg od ploca, trava na vetru, cvece, svici, iskre iz Bunara, niska magla;
- Marko Kraljevic je gladak 3D lik (PBR koza, vuna, somot, krzno, zlato, gvozdje, drvo), iste animacije;
- gradnja kula: polja u dometu svetle po tlu (zeleno slobodno, crveno zauzeto), providna kula na izabranom mestu u
  boji ishoda; krug dometa kao ranije;
- provere u browseru na Three (`TDA_RENDERER=three`): `tools/td-check.cjs` (gradnja, lavirint, grane, partija
  botova), `tools/td-sel-check.cjs` (klik na kulu), `tools/pc-check.cjs` (izbor junaka sa drugog racunara, partija).

Merenja (RTX 2060, 1080p, masina deljena sa drugim poslom, pojedinacna merenja su bucna):

|                     | lobi    | partija, pocetak | partija, horda 300          |
| ------------------- | ------- | ---------------- | --------------------------- |
| Three high          | 60 fps  | 60 fps           | 48-60 fps (GPU; CPU 6,7 ms) |
| Three medium / low  | 60 / 60 | 60 / 60          | ~59 / 60                    |
| stari renderer high | 60      | 60               | 48-53 fps                   |

Cilj „stabilnih 60 fps na high sa hordom" NIJE dostignut (ni stari renderer ga ne drzi); u lobiju i ranoj partiji jeste.

Nije gotovo: ostali junaci, cudovista, bosovi, kule i props su jos voxel (gladak mesher `render/three/smooth.js` je
napisan i testiran, ali iskljucen); teren van livade je i dalje kockast; efekti magija su stari oblici; telefon i PC
prikaz (B) jos koriste stari renderer; Three nije podrazumevan. Preuzimanje CC0 asset-a ceka odluku korisnika.
