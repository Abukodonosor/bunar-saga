// Props modeli nivoa: svi su u registru, grade se, imaju idle, drze budzet lica (suma ima stotine stabala),
// stoje na tlu i imaju visinu koju teren i generator mape ocekuju (+-30%).
import test from 'node:test';
import assert from 'node:assert/strict';
import { modelHeight } from '../public/engine/voxel/builder.js';
import { meshPart } from '../public/engine/voxel/mesh.js';
import props from '../public/content/models/props/index.js';

const faces = md => md.parts.reduce((s, p) => s + meshPart(p, md.palette).faces, 0);
const byId = new Map(props.map(md => [md.id, md]));

// id: [visina u svetu, najvise lica]
const TREE = 2000,
  SMALL_TREE = 1200,
  DECOR = 1100,
  BUILDING = 7500,
  LANDMARK = 10000;
const SPEC = {
  hrast: [3.0, TREE],
  'hrast-mali': [1.9, SMALL_TREE],
  breza: [2.7, TREE],
  bor: [3.2, TREE],
  'bor-mali': [1.9, SMALL_TREE],
  jela: [3.0, TREE],
  'jela-mala': [1.8, SMALL_TREE],
  vrba: [2.4, TREE],
  'suvo-drvo': [2.2, SMALL_TREE],
  vocka: [2.0, SMALL_TREE],
  'stari-hrast': [5.0, LANDMARK],
  grm: [0.6, DECOR],
  paprat: [0.45, DECOR],
  pecurke: [0.35, DECOR],
  panj: [0.4, DECOR],
  trupac: [0.45, DECOR],
  kamen: [0.5, DECOR],
  'kamen-mahovina': [0.6, DECOR],
  trska: [0.9, DECOR],
  lokvanj: [0.15, DECOR],
  cvece: [0.25, DECOR],
  kosti: [0.3, DECOR],
  ograda: [0.6, DECOR],
  stog: [0.8, DECOR],
  skrinja: [0.6, 1200],
  kuca: [2.4, BUILDING],
  'kuca-mala': [2.1, BUILDING],
  koliba: [2.6, BUILDING],
  vetrenjaca: [4.2, LANDMARK],
  osmatracnica: [4.4, LANDMARK],
  'zid-rusevina': [1.3, 2500],
  stub: [2.4, 2500],
  'stub-srusen': [1.1, 2500],
  luk: [3.0, BUILDING],
  kip: [3.6, LANDMARK],
  'stub-arena': [3.0, LANDMARK],
  sator: [1.6, BUILDING],
  lomaca: [0.6, DECOR],
  zar: [1.2, DECOR],
  barjak: [2.6, 1500],
  palisada: [1.5, 1500],
  baklja: [0.9, DECOR],
  kapija: [1.5, BUILDING],
  'kula-odbrana-1': [1.8, BUILDING],
  'kula-odbrana-2': [2.2, BUILDING],
  'kula-odbrana-3': [2.6, BUILDING],
  'kula-zamak': [2.6, BUILDING],
  'kula-oruzje': [3.0, BUILDING],
  'kula-oklop': [3.0, BUILDING],
  'kula-knjige': [3.0, BUILDING],
  'kula-napici': [3.0, BUILDING],
  'kula-retko': [3.6, LANDMARK],
  most: [1.5, BUILDING],
  'teleport-kamen': [0.7, 4000],
  well: [1.4, BUILDING],
  // selo i predstraze (selo.js): krcma je najveca zgrada sela, pa ima budzet orijentira
  kolibica: [2.1, BUILDING],
  staja: [2.9, BUILDING],
  kovacnica: [2.6, BUILDING],
  krcma: [3.4, LANDMARK],
  zvonik: [5.0, BUILDING],
  predstraza: [3.4, BUILDING],
  'predstraza-rusevina': [1.2, 2500],
  'rusevina-mala': [1.0, 2500],
  'rusevina-velika': [1.2, 4000],
  tezga: [1.6, 1500],
  bunarce: [1.8, 1200],
  kola: [1.3, 1500],
  bure: [0.8, DECOR],
  sanduci: [1.0, DECOR],
  'baklja-stub': [1.7, DECOR],
  zastava: [2.4, DECOR],
  vodopad: [2.6, 2500],
};

test('props nivoa: svi su u registru, imaju ime, grupu i idle', () => {
  for (const id of Object.keys(SPEC)) {
    const md = byId.get(id);
    assert.ok(md, `nema modela ${id}`);
    assert.ok(md.meta.name && md.meta.group === 'props', id);
    assert.ok(md.anims.idle, `${id} nema idle`);
  }
  assert.equal(byId.get('well').meta.name, 'Bunar dobrih želja');
});

test('props nivoa: budzet lica i visina (+-30%)', () => {
  for (const [id, [hgt, budget]] of Object.entries(SPEC)) {
    const md = byId.get(id),
      f = faces(md),
      h = modelHeight(md) * md.voxel;
    assert.ok(f < budget, `${id}: ${f} lica (najvise ${budget})`);
    assert.ok(
      Math.abs(h / hgt - 1) <= 0.3 || (hgt < 0.3 && h < 0.4),
      `${id}: visina ${h.toFixed(2)} (ocekuje se ~${hgt})`,
    );
  }
});

test('drvece: stablo i krosnja koja se njise; animirani delovi su posebni', () => {
  for (const id of [
    'hrast',
    'hrast-mali',
    'breza',
    'bor',
    'bor-mali',
    'jela',
    'jela-mala',
    'vrba',
    'suvo-drvo',
    'vocka',
  ]) {
    const md = byId.get(id);
    assert.deepEqual(
      md.parts.map(p => p.name),
      ['trunk', 'crown'],
      id,
    );
    assert.ok(md.anims.idle.keys.crown, `${id}: krosnja se ne njise`);
  }
  assert.ok(byId.get('vetrenjaca').anims.idle.keys.blades, 'krila vetrenjace');
  for (const id of ['lomaca', 'zar', 'baklja']) assert.ok(byId.get(id).anims.idle.keys.flame, `${id}: plamen`);
});

test('kapija: krila, stanja idle/open/hit/broken; kule odbrane 1-3 imaju napad', () => {
  const g = byId.get('kapija');
  for (const p of ['doorL', 'doorR', 'debris'])
    assert.ok(
      g.parts.some(q => q.name === p),
      p,
    );
  for (const a of ['idle', 'open', 'hit', 'broken']) assert.ok(g.anims[a], a);
  for (const a of ['open', 'hit', 'broken']) assert.equal(g.anims[a].loop, false, a);
  // 6 x 2 polja
  assert.equal(g.parts[0].size[0] * g.voxel, 6);
  assert.equal(g.parts[0].size[2] * g.voxel, 2);
  for (const l of [1, 2, 3]) {
    const t = byId.get(`kula-odbrana-${l}`);
    assert.ok(t.anims.attack && t.anims.attack.loop === false && t.anims.attack.hit > 0, `nivo ${l}`);
    assert.ok(t.parts.some(p => p.name === 'top'));
  }
  const hs = [1, 2, 3].map(l => modelHeight(byId.get(`kula-odbrana-${l}`)));
  assert.ok(hs[0] < hs[1] && hs[1] < hs[2], 'svaki nivo je visi');
});

test('bunar je otvoren i nizak (ne zaklanja junake); most zna gde mu je pod', () => {
  const w = byId.get('well');
  assert.ok(modelHeight(w) * w.voxel <= 1.45, 'bunar visi od 1.4');
  assert.ok(w.parts[0].size[0] * w.voxel === 4, 'bunar je 4 polja');
  const most = byId.get('most');
  assert.ok(most.meta.deck > 0.5 && most.meta.deck < 1.2);
  assert.equal(most.parts[0].size[0] * most.voxel, 8);
  assert.equal(most.parts[0].size[2] * most.voxel, 10);
});
