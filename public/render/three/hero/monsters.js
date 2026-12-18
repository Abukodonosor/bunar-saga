// Opisi hyper cudovista (isti graditelj kao junaci, hero/generic.js), crtaju se instancirano (hero/instanced.js).
// Boje su iz palete voxel modela. Cudovista koja nisu covekolika (bauk, ala, mrav, kalem) ostaju glatki voxel.
export const MONSTER_SPECS = {
  // Drekavac: izmuceni povratnik u ritama, siva koza, dugi nokti, razjapljena vilica
  drekavac: {
    body: 'slim',
    skin: 'skin',
    top: 'rag',
    pants: 'rag',
    boots: 'bare',
    legs: 'bare',
    sleeves: 'short',
    hair: { style: 'bald' },
    iris: 'pupil',
    items: [
      { kind: 'skirt', on: 'hips', color: 'rag', len: 0.6, flare: 1.5 },
      { kind: 'jaw', part: 'jaw', teeth: 'tooth', rest: [0, 0.75, 0.2] },
    ],
  },
  // Vukodlak: vucja glava i rep, krzno, pocepane pantalone
  vukodlak: {
    body: 'heavy',
    head: 'wolf',
    skin: 'fur',
    top: 'fur',
    topKind: 'fur',
    bare: true,
    sleeves: 'none',
    pants: 'pants',
    boots: 'bare',
    nose: 'nose',
    muzzle: 'belly',
    eyeGlow: 'eye',
    items: [
      { kind: 'jaw', part: 'jaw', style: 'wolf', color: 'belly', teeth: 'tooth', rest: [0, 0.9, 0.5] },
      { kind: 'tail', part: 'tail', color: 'fur', thick: 0.07, thin: 0.03 },
    ],
  },
  // Vampir: crno odelo, ogrtac sa crvenom postavom, zalizana kosa, ocnjaci
  vampir: {
    body: 'slim',
    skin: 'skin',
    top: 'suit',
    vest: 'shirt',
    pants: 'suit',
    boot: 'shoe',
    hair: { style: 'short', color: 'hair' },
    iris: 'eye',
    trimChest: true,
    trim: 'gold',
    items: [
      { kind: 'cape', part: 'cape', color: 'cloak', len: 1.1, w: 0.62, collar: 'lining' },
      { kind: 'fangs', on: 'head', color: 'fang' },
    ],
  },
  // Psoglav: pasja glava, kozni oklop sa gvozdem, toljaga
  psoglav: {
    body: 'heavy',
    head: 'wolf',
    skin: 'fur',
    top: 'leather',
    topKind: 'leather',
    vest: 'iron',
    vestKind: 'metal',
    pants: 'leather',
    pantsKind: 'leather',
    boots: 'bare',
    nose: 'nose',
    muzzle: 'muzzle',
    eyeGlow: 'eye',
    items: [
      { kind: 'jaw', part: 'jaw', style: 'wolf', color: 'muzzle', teeth: 'nail', rest: [0, 0.9, 0.5] },
      { kind: 'club', part: 'club', color: 'wood' },
    ],
  },
  // Todorac: konjske noge sa kopitima, rep, rogovi, kozja bradica, ogrtac
  todorac: {
    body: 'human',
    skin: 'skin',
    top: 'cloak',
    pants: 'horse',
    pantsKind: 'fur',
    boot: 'hoof',
    hair: { style: 'short', color: 'tuft' },
    beard: { style: 'short', color: 'goatee' },
    iris: 'pupil',
    items: [
      { kind: 'cape', part: 'cloak', color: 'cloak', len: 1.0, collar: 'gold' },
      { kind: 'horns', on: 'head', color: 'horn', big: 0.6 },
      { kind: 'tail', part: 'tail', color: 'horse', tuft: 'tuft', thick: 0.03, thin: 0.02 },
    ],
  },
  // Oklopni div: ogroman, gvozdeni oklop sa zakivcima, kaciga, kljove, cekic
  div: {
    body: 'giant',
    skin: 'skin',
    top: 'cloth',
    vest: 'iron',
    vestKind: 'metal',
    pants: 'leather',
    pantsKind: 'leather',
    boot: 'iron',
    belt: 'leather',
    cuffs: true,
    trim: 'gold',
    hair: { style: 'bald' },
    iris: 'slit',
    items: [
      { kind: 'helm', on: 'head', color: 'iron', trim: 'gold' },
      { kind: 'tusks', on: 'head', color: 'tusk' },
      { kind: 'hammer', part: 'hammer', color: 'iron', handle: 'wood', trim: 'gold' },
    ],
  },
  // Rusalka: bleda vodena vila bez nogu, duga mokra kosa, haljina od vodene trave i lokvanj u kosi
  rusalka: {
    body: 'slim',
    female: true,
    legs: 'none',
    skin: 'skin',
    top: 'dress',
    lips: 'lips',
    iris: 'pupil',
    hair: { style: 'long', color: 'hair', len: 2.8 },
    items: [
      { kind: 'skirt', on: 'hips', color: 'dress', mat: 'velvet', len: 1.1, flare: 1.4, trim: 'weed' },
      { kind: 'wreath', on: 'head', color: 'weed', flower: 'lily', flower2: 'lilyC' },
    ],
  },
};
