# Realistični stil: kako do junaka u stilu Heroes of Might and Magic

> **Odluka 2026-12-22:** realistični stil je uklonjen (3D modeli junaka, čudovišta i bosova, i prototip Peruna).
> Igra koristi WC3 modele. Ovaj dokument ostaje kao zapis poređenja puteva, ako se tema vrati; kod prototipa je u
> istoriji grane `feat/model-styles` (commit `1e07a98`). Okruženje i Three.js engine nisu dirani.

Stanje 2026-12-22. Korisnik: realistični stil izgleda vrlo loše. Cilj je izgled kao junaci iz HoMM: detaljni,
herojske proporcije, bogat oklop i lica, skoro fotorealistično. Ne koriste se asseti iz HoMM (autorsko pravo), ništa
se ne kupuje, ne otvara se nalog i ništa se ne šalje (upload) bez odluke korisnika.

## Šta sada imamo

`render/three/hero/generic.js` gradi lik iz kratkog opisa (`specs.js`): telo od Lathe valjaka, glava od nekoliko
spojenih kugli, jedna boja po materijalu i sitna normal mapa iz šuma. Zato su likovi lutke od cevi: bez lica, bez
oblika oklopa, sa tankim oružjem. Primer: `img/realisticni/perun-pre.png`.

## Četiri puta

Oznaka **(proc.)** znači procena, nije proverena u izvoru. Ostalo je iz izvora na dnu.

| Put                                     | Koliko blizu HoMM                                                                                        | Licenca                                                                                                                                                                                                                                                               | Cena                                                                                                                                        | Veličina po junaku                                                                  | Telefon (prikaz B, 30 fps)                                                                                         |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **1. Bolji proceduralni modeli u kodu** | Dobar stilizovan „herojski" izgled; fotorealizam ne (lice i nabori se ne mogu vajati kodom do tog nivoa) | naša, bez trećih strana                                                                                                                                                                                                                                               | samo rad: oko 1 dan po junaku (proc.), za 26 junaka + čudovišta + bosove nekoliko nedelja                                                   | ~20–40 KB JS; teksture se prave pri učitavanju (oko 0,1–0,3 s CPU po junaku, proc.) | 20–60 hiljada trouglova po junaku; 8 junaka u redu; horde ostaju instancirane                                      |
| **2. Gotovi rigovani GLB modeli**       | Blizu, ako se nađe paket u tom stilu; slovenskih junaka nema gotovih, stil se meša između paketa         | CC0 (Quaternius, Kenney): slobodno, ali low-poly stilizovano. Fab Standard: Epic kaže „u bilo kom engine-u"; za web igru (fajlovi idu do igrača) proveriti EULA. Mixamo: besplatno, royalty-free za igre, ali traži Adobe nalog i zabranjuje deljenje sirovih fajlova | CC0 besplatno; marketplace oko 20–150 USD po liku (proc.)                                                                                   | 2–15 MB sa 4K teksturama; 0,5–3 MB sa KTX2 + meshopt i 1–2K teksturama (proc.)      | 15–30 hiljada trouglova skinned: 8 junaka u redu; 300 čudovišta skinned ne ide bez pečenih animacija ili impostora |
| **3. Modeli iz AI generatora**          | Oblik i boje dobri sa slike; lica, šake i topologija slabi; treba čišćenje i rig                         | Meshy free: CC BY 4.0 (uz navođenje); Meshy plaćeno: vlasništvo korisnika. Tripo free: IP ostaje Tripu; plaćeno: komercijalno. TRELLIS.2 (lokalno): MIT, ali NVIDIA delovi su nekomercijalni. Hunyuan3D-2: licenca ne važi u EU, UK i Južnoj Koreji                   | Meshy Pro oko 20 USD mesečno; Tripo Pro oko 20 USD mesečno; lokalno besplatno uz GPU i rad                                                  | sirovo 20–100 hiljada trouglova; posle smanjivanja 10–30 hiljada i 1–3 MB (proc.)   | kao GLB posle smanjivanja; bez čišćenja preteško                                                                   |
| **4. Umetnik (3D modeler)**             | Najbliže: isti stil za sve, lica i oklop po želji, naši zglobovi                                         | ugovor o prenosu prava (sve naše)                                                                                                                                                                                                                                     | Fiverr ponude 100–1300+ USD po liku; realističan nivo verovatno 800–3000 USD po liku (proc.); 46 modela ukupno ≈ 15–100 hiljada USD (proc.) | kao GLB                                                                             | kao GLB; umetnik pravi i LOD                                                                                       |

### Šta važi za svaki put sa fajlovima (2, 3, 4)

- U `public/vendor/three` još nema `GLTFLoader`, KTX2 ni meshopt dekodera; dodaju se alatom `tools/vendor-three.mjs`.
- Animacije: naši likovi se pomeraju po imenima zglobova voxel modela (`hips`, `torso`, `armR`, `axe`...). Gotov model
  treba ili kostur sa tim imenima (umetnik), ili prevod (retarget) poza na njegov kostur.
- Igra je u browseru, pa svaki fajl modela stiže do igrača. Licence koje zabranjuju deljenje sirovih fajlova (Mixamo,
  možda Fab) treba proveriti baš za taj slučaj.
- Horde od 300: skinned modeli su preskupi; čudovišta ostaju instancirana (pečene poze kao sada) ili dobijaju impostor.

## Preporuka

1. **Sada, bez troška:** put 1 za jednog junaka (Perun), da se vidi koliko se dobija kodom. To je prototip ispod.
2. Ako to nije dovoljno blizu, kvalitet „skoro fotorealistično" realno daje **umetnik (4)** ili **AI + čišćenje (3)**.
   Oba traže tvoju odluku (novac, nalog, upload slika). Pre toga treba jedna proba: jedan GLB lik sa našim zglobovima
   u galeriji, da se izmeri veličina i fps na telefonu.

## Prototip: Perun (put 1, urađeno 2026-12-22)

Pogledaj: `/dev/models.html?id=perun&style=realistic` (lice izbliza: dodaj `&zoom=4.5&fy=0.9`). Ostali junaci, pa i
`perun-t`, nisu menjani.

| Pre                                   | Posle                                           | Lice                                          |
| ------------------------------------- | ----------------------------------------------- | --------------------------------------------- |
| ![pre](img/realisticni/perun-pre.png) | ![posle](img/realisticni/perun-posle-front.png) | ![lice](img/realisticni/perun-posle-face.png) |

Napad i hod: `img/realisticni/perun-posle-attack.png`, `img/realisticni/perun-posle-back.png`.

Šta je novo (`render/three/hero/perun.js`, `hero/sculpt.js`): vajana glava iz jedne guste kugle (obrve, duplje, nos,
jagodice, usne, četvrtasta vilica), oči sa irisom i kapcima, bakarna kosa i puna brada od pramenova sa pletenicama,
hrastov venac; grudni oklop sa mišićima i grebenom preko pancira, slojeviti naramenici sa zlatnim rubom, oklop ruku i
nogu, plavi vez sa zlatnim rubom i munjom, plašt sa krznom, dvostrana sekira sa zakošenim sečivima i runama koje
svetle. Nove teksture iz koda: pancir (prstenovi) i ploča sa urezima. Isti zglobovi, pa iste animacije.

**Iskrena ocena:** mnogo bolje od lutke od cevi i čitljivo kao herojski ratnik, ali to je stilizovana fantazija, ne
„skoro fotorealistično". Lice, kosa i nabori tkanine su granica koda: za izgled kao u HoMM trebaju vajani modeli i
oslikane teksture (put 3 ili 4).

**Cena:** 88,5 hiljada trouglova i 160 mreža (poziva crtanja) po liku, a stari Perun ima 21,7 hiljada i 63. Na
računaru je to u redu; za telefon sa 8 junaka treba spojiti mreže po materijalu (oko 20 poziva) i proređiti glavu i
kosu. To nije urađeno, jer čeka tvoju odluku o putu.

## Izvori

- Meshy: [cene i licenca](https://www.3daistudio.com/3d-generator-ai-comparison-alternatives-guide/is-meshy-ai-free),
  [Pro/Studio](https://aifordigitalmarketing.com/blog/meshy-ai-pricing)
- Tripo: [cene i krediti (zvanično)](https://www.tripo3d.ai/product-doc/getting-started/pricing-credits),
  [komercijalna upotreba](https://www.tripo3d.ai/help/privacy-policy/how-to-use-tripo-models-commercially)
- TRELLIS.2 i Hunyuan3D-2: [licenca Hunyuan3D-2](https://huggingface.co/tencent/Hunyuan3D-2/blob/main/LICENSE),
  [poređenje licenci](https://www.creativeainews.com/articles/best-open-source-ai-3d-models-2026/)
- Fab: [licence i cene](https://dev.epicgames.com/documentation/fab/licenses-and-pricing-in-fab),
  [najava Fab-a](https://www.unrealengine.com/blog/fab-epics-new-unified-content-marketplace-launches-today)
- Mixamo: [česta pitanja (Adobe)](https://helpx.adobe.com/ca/creative-cloud/faq/mixamo-faq.html),
  [licenca, forum](https://community.adobe.com/t5/mixamo-discussions/mixamo-faq-licensing-royalties-ownership-eula-and-tos/td-p/13234775)
- Umetnik: [Fiverr, game-ready lik](https://fiverr.com/maxym_fork/create-a-game-ready-character-3d-model),
  [Fiverr, lik u Blenderu](https://www.fiverr.com/luanmanz/create-stylized-game-ready-3d-characters-in-blender)
