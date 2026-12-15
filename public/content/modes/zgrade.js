// Zgrade uz staze (docs/MAPA.md odeljak 3a, docs/ENGINE.md 7.12): nase predstraze i kuce sela. Jedan sistem
// "zgrade-mete": svaka vrsta ima zivot, nagradu, model ruine i da li se rusi. Isti podatak cita generator mape
// (velicina i da li zatvara polja) i simulacija (zivot, steta, cena obnove), pa se brojke menjaju samo ovde.
// size = [sirina, dubina] u poljima (otisak), blocks = otisak je prepreka (inace se kroz zgradu prolazi).
export const BUILDING_KINDS = {
  // predstraza: drvena osmatracnica sa strelcima; gadja hordu uz stazu, cudovista je napadaju u prolazu
  predstraza: {
    model: 'predstraza',
    ruin: 'predstraza-rusevina',
    size: [2, 2],
    blocks: true,
    destructible: true,
    hp: 4000,
    armor: 8,
    dmg: 60,
    range: 7,
    atkCd: 1.2,
    repair: 90, // zlato za popravku ostecene
    rebuild: 220, // zlato za podizanje srusene
    reward: 0,
  },
  koliba: { model: 'kolibica', ruin: 'rusevina-mala', size: [2, 2], blocks: true, destructible: true, hp: 700 },
  'kuca-mala': { model: 'kuca-mala', ruin: 'rusevina-mala', size: [3, 3], blocks: true, destructible: true, hp: 1100 },
  kuca: { model: 'kuca', ruin: 'rusevina-velika', size: [4, 3], blocks: true, destructible: true, hp: 1500 },
  staja: { model: 'staja', ruin: 'rusevina-velika', size: [4, 3], blocks: true, destructible: true, hp: 1500 },
  kovacnica: { model: 'kovacnica', ruin: 'rusevina-velika', size: [3, 3], blocks: true, destructible: true, hp: 1700 },
  krcma: { model: 'krcma', ruin: 'rusevina-velika', size: [5, 4], blocks: true, destructible: true, hp: 2400 },
  zvonik: { model: 'zvonik', ruin: 'rusevina-velika', size: [3, 3], blocks: true, destructible: true, hp: 2400 },
  vetrenjaca: {
    model: 'vetrenjaca',
    ruin: 'rusevina-velika',
    size: [3, 3],
    blocks: true,
    destructible: true,
    hp: 2000,
  },
};

// Sitnice sela (props, ne ruse se): neke zatvaraju polje ispod sebe (bunar, tezga), kroz ostale se prolazi.
export const DECOR_KINDS = {
  bunarce: { size: [1, 1], blocks: true },
  tezga: { size: [2, 1], blocks: true },
  kola: { size: [1, 2], blocks: false },
  bure: { size: [1, 1], blocks: false },
  sanduci: { size: [1, 1], blocks: false },
  stog: { size: [1, 1], blocks: false },
  lomaca: { size: [1, 1], blocks: false },
};

// Selo: dok stoji (manje od polovine kuca srusenih i nista ne gori) daje zlato svakom junaku na pocetku talasa i
// jaca predstraze u blizini; spaljeno selo to gubi, ali nikad ne oduzima nista. Posle `rebuild.waves` talasa
// srusene kuce se podignu same za `rebuild.cost` zlata (deli ceo tim), ako u blizini nema neprijatelja.
export const VILLAGE = {
  gold: 6, // po junaku, na pocetku svakog talasa, dok selo zivi
  outpostDmg: 0.25, // +25% stete predstrazama na `near` polja od sela
  near: 22,
  burnT: 18, // s (vreme igre) koliko srusena kuca gori pre nego sto ostane pepeo
  lost: 0.5, // deo srusenih kuca od kog se selo racuna kao spaljeno
  rebuild: { waves: 3, cost: 60, safeR: 8 },
};

// Cudovista: koliko daleko od sebe (polja, do ivice zgrade) primete zgradu uz stazu; predstraze imaju prednost.
// leash = posle ovoliko sekundi bez udarca odustaju od zgrade (zaglavljeni iza drveta i sl.).
export const SEEK = { r: 6, leash: 6 };

// Ubistvo predstraze daleko od junaka: ovaj deo iskustva dobija svaki junak (vidi director.onKill).
export const OUTPOST_XP = 0.6;
