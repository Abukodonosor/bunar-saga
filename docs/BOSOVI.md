# Bosovi: mehanike, čake i poštenost

Bosovi su jaki i imaju svoju **čaku**: mehaniku koju igrač mora da ispoštuje. Kazna za neispoštovanu čaku sme
da bude smrtonosna, ali samo uz jasno upozorenje i dostupan izlaz. Prvi smrtonosni udarac svake čake junak
preživi sa 1 života (**lekcija**). Junaci u areni oživljavaju kod ulaza, pa pad jednog nije kraj.

## Biblioteka mehanika (`engine/sim/boss-mech.js`)

Mehanike su efekti magije bosa u podacima (`content/bosses/*.js`) i kombinuju se po fazama. Svaka ima najavu
(natpis i zvuk na velikom ekranu, natpis i vibraciju na telefonu), marker koji se vidi i na telefonu, i bar
2 s do kazne (`MIN_T`).

| Efekat   | Šta traži                                                            | Kazna                                                    |
| -------- | -------------------------------------------------------------------- | -------------------------------------------------------- |
| `alert`  | „POMERI SE!“ pred jak udarac                                         | (sam udarac je `delay` sa upozorenjem na tlu)            |
| `spread` | marker na svakom junaku: raširite se                                 | svako ko je u krugu tuđeg markera prima još jedan udarac |
| `stack`  | marker na najdaljem junaku: skupite se uz njega                      | šteta se deli na sve uz njega; sam junak pada            |
| `orbs`   | boss sija bojom; uzmi kuglu iste boje (ili stani uz nekog ko je ima) | ko nije zaštićen pada                                    |
| `safe`   | stani u svetli krug                                                  | ko je van kruga pada                                     |

- Brojke su podaci: poluprečnik, vreme, kazna (`pct` = deo maksimalnog života, pa je kazna ista na svakom nivou),
  broj kugli i krugova (`{ base, perPlayer, hard: [[težina, dodatak]] }`, raste sa igračima i težinom).
- Faza bosa sme da pozove pratioce (`spawn`) i da bude neranjiv dok su živi (`immuneWhile`), npr. kotlovi.
- Svaka faza i magija sme da ima `hint`: kratko objašnjenje čake pri ulasku i prvoj upotrebi.
- Natpisi su u `logic/boss-alerts.js` (SR i EN). Oblik markera (pun ili isprekidan krug, svetla kugla sa stubom
  svetla) se vidi i bez boje.
- Botovi poštuju mehanike (`bossTactic`): idu po kuglu, u krug, uz označenog, dalje od suseda i van upozorenja.

## Uzorci

**Baba Roga** (4 faze):

1. **Metla**: drekavci i kazani. Metla doleće na junaka uz „POMERI SE!“ (1,5 s).
2. **Kotlovi** (75%): neranjiva dok kotlovi kuvaju. Kotlova ima 1 + pola broja junaka, a od težine 4 jedan više.
   Kletva: raširite se.
3. **Plave oči** (50%): plave kugle. Od težine 5 ih ima jedna manje nego junaka, pa se staje uz drugog.
4. **Gnev** (25%): otrov pada tamo gde junak stoji, pa je kretanje obavezno.

**Baš Čelik** (4 faze):

1. **Ptica**: neranjiv dok ptica leti. Udarac u kupi ima „POMERI SE!“ i 1,2 s.
2. **Gvozdeni gnev** (70%): gvozdena kiša, pa se staje u svetli krug; procep u liniji.
3. **Lanac sudbine** (45%): ptica se vraća (opet neranjiv); lanac na jednom junaku, pa se skupite uz njega.
4. **Crvene oči** (20%): crvene kugle.

## Provera (`test/boss-fair.test.js`, `test/boss-tactics.test.js`)

- **Poštenost**:
  - za svakog bosa, svaku magiju, težine 1-3, nivoe junaka 12/20/30 i sve junake računa se najjači
    pojedinačni udarac;
  - računa se uz silu bosa u areni (talas 40, kao kod botova) i najjaču fazu;
  - smrtonosan udarac mora imati upozorenje ≥ 1,2 s ili biti mehanika sa najavom ≥ 2 s;
  - običan napad ne ubija.
- **Taktika** (tim od 4, težina 2): tim koji poštuje mehanike pobeđuje, a tim koji stoji i udara gubi. Ishod je
  isti za isto seme.
- **Browser**: `node tools/boss-check.cjs` (`/siege/?boss=…`, čeka najavu mehanike).

## Izveštaj: ko ima smrtonosan udarac i šta je promenjeno

| Boss           | Čaka                                        | Smrtonosno                                            | Promena                                                                                                                                                                                                                                    |
| -------------- | ------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Musa Kesedžija | —                                           | ne (po podacima, i na talasu 40)                      | ništa                                                                                                                                                                                                                                      |
| Humbaba        | —                                           | ne                                                    | ništa                                                                                                                                                                                                                                      |
| Baba Roga      | kotlovi, raširivanje, plave kugle, kretanje | plave oči (najava 4 s)                                | uzorak: nove faze i mehanike; metla 1,1 s → 1,5 s uz „POMERI SE!“                                                                                                                                                                          |
| Morana         | —                                           | ne                                                    | ništa                                                                                                                                                                                                                                      |
| Troglavi zmaj  | —                                           | ne                                                    | ništa                                                                                                                                                                                                                                      |
| Ala oluje      | —                                           | ne                                                    | ništa                                                                                                                                                                                                                                      |
| Baš Čelik      | ptica, krugovi, lanac, crvene kugle         | udarac u kupi (bio 0,8 s), krugovi (3 s), kugle (4 s) | **nepošteni su bili udarac u kupi** (ubijao je junake sa malo života uz samo 0,8 s; sada 1,2 s) **i lanci** (vuku sa 7 polja, a upozorenje je bilo 1 s, pa junak uz bosa nije mogao da izađe; sada 1,6 s); oba uz „POMERI SE!“, šteta ista |

Ostali bosovi (Musa, Humbaba, Morana, zmaj, Ala) dobijaju mehanike tek posle probe uzoraka.
