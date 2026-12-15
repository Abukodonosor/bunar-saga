// Modeli cudovista, prizvanih bica i struktura: grade se, imaju animacije i LOD za hordu, drze budzet lica
// (horda od 300+ mora da ostane jeftina) i stoje na tlu.
import kule from '../public/content/td/kule.js';
import { kip } from '../public/content/td/sinergije.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { modelHeight } from '../public/engine/voxel/builder.js';
import { meshPart } from '../public/engine/voxel/mesh.js';
import monsters from '../public/content/models/monsters/index.js';
import props from '../public/content/models/props/index.js';

const faces = md => md.parts.reduce((s, p) => s + meshPart(p, md.palette).faces, 0);
// Najniza tacka u mirovanju (u voxelima modela), isti racun pozicije delova kao modelHeight.
function minY(md) {
  const by = new Map(md.parts.map(p => [p.name, p]));
  const base = p => (p ? base(by.get(p.parent)) + p.at[1] - p.pivot[1] : 0);
  let lo = Infinity;
  for (const p of md.parts)
    for (let y = 0; y < p.size[1] && lo > base(p) + y; y++)
      for (let z = 0; z < p.size[2]; z++)
        for (let x = 0; x < p.size[0]; x++) if (p.get(x, y, z)) lo = Math.min(lo, base(p) + y);
  return lo;
}
const drawn = md => md.parts.filter(p => p.count() > 0).length;
const horde = monsters.filter(md => !md.meta.summon);
const summons = monsters.filter(md => md.meta.summon);

test('registri: svi modeli su tu, jedinstveni id-jevi, ime i grupa', () => {
  const ids = [...monsters, ...props].map(md => md.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ['drekavac', 'bauk', 'vukodlak', 'vampir', 'psoglav', 'todorac', 'ala', 'rusalka', 'div'])
    assert.ok(
      horde.some(md => md.id === id),
      id,
    );
  assert.deepEqual(summons.map(md => md.id).sort(), ['ant', 'coil', 'decoy']);
  assert.deepEqual(
    props.map(md => md.id).sort(),
    [
      ...['baklja', 'barjak', 'barracks', 'bor', 'bor-mali', 'breza', 'cvece', 'fenjer', 'grm', 'hrast', 'hrast-mali'],
      ...['icetower', 'jela', 'jela-mala', 'kamen', 'kamen-mahovina', 'kapija', 'kip', 'koliba', 'kosti', 'kuca'],
      ...['kuca-mala', 'kula-knjige', 'kula-napici', 'kula-odbrana-1', 'kula-odbrana-2', 'kula-odbrana-3'],
      ...['kula-oklop', 'kula-oruzje', 'kula-retko', 'kula-zamak', 'lokvanj', 'lomaca', 'luk', 'most', 'ograda'],
      ...['osmatracnica', 'palisada', 'panj', 'paprat', 'pecurke', 'portal', 'sator', 'shop', 'skrinja'],
      ...['stari-hrast', 'stog', 'stub', 'stub-arena', 'stub-srusen', 'suvo-drvo', 'teleport-kamen', 'trska'],
      ...['trupac', 'vetrenjaca', 'vocka', 'vrba', 'well', 'zar', 'zid-rusevina'],
      // selo i predstraze uz staze (selo.js)
      ...['baklja-stub', 'bunarce', 'bure', 'kola', 'kolibica', 'kovacnica', 'krcma', 'predstraza'],
      ...['predstraza-rusevina', 'rusevina-mala', 'rusevina-velika', 'sanduci', 'staja', 'tezga', 'vodopad'],
      ...['zastava', 'zvonik'],
      // TD kule (mod 'Odbrana kulama'): 13 vrsta x 3 modela, tacno one iz sadrzaja
      ...[...kule, kip].flatMap(k => [1, 2, 3].map(l => `${k.model}-${l}`)),
    ].sort(),
  );
  for (const md of monsters) assert.ok(md.meta.name && md.meta.group === 'monsters', md.id);
  for (const md of props) assert.ok(md.meta.name && md.meta.group === 'props', md.id);
  assert.equal(props.find(md => md.id === 'well').meta.name, 'Bunar dobrih želja');
});

test('cudovista: idle, walk i attack (bez petlje, sa udarcem) i LOD horde sa istim animacijama', () => {
  for (const md of horde) {
    for (const a of ['idle', 'walk', 'attack']) assert.ok(md.anims[a], `${md.id}.${a}`);
    assert.equal(md.anims.attack.loop, false, md.id);
    assert.ok(md.anims.attack.hit > 0 && md.anims.attack.hit < 1, `${md.id} hit`);
    const lod = md.lods.horde;
    assert.ok(lod, `${md.id} nema LOD horde`);
    assert.deepEqual(Object.keys(lod.anims).sort(), Object.keys(md.anims).sort(), md.id);
    assert.equal(lod.anims.attack.hit, md.anims.attack.hit, md.id);
    const ratio = lod.voxel / md.voxel;
    assert.ok(ratio >= 1.8 && ratio <= 2.5, `${md.id} LOD voxel ${ratio}x`);
    assert.ok(drawn(lod) >= 3 && drawn(lod) <= 6, `${md.id} LOD delova ${drawn(lod)}`);
    // ista velicina u svetu (+-25%), da se horda ne "skupi" kad se prebaci na LOD
    const hw = modelHeight(md) * md.voxel,
      lw = modelHeight(lod) * lod.voxel;
    assert.ok(Math.abs(lw / hw - 1) < 0.25, `${md.id} visina ${hw} / LOD ${lw}`);
  }
});

test('cudovista: visina 24-34 voxela (div ~40)', () => {
  for (const md of horde) {
    const h = modelHeight(md);
    if (md.meta.super) assert.ok(h >= 36 && h <= 46, `${md.id} ${h}`);
    else assert.ok(h >= 24 && h <= 34, `${md.id} ${h}`);
  }
});

test('budzet lica: puni < 3500, horda < 500 (div kao super-cudoviste < 7000 / < 1000), strukture < 12000', () => {
  for (const md of horde) {
    const f = faces(md),
      l = faces(md.lods.horde);
    if (md.meta.super) {
      assert.ok(f < 7000, `${md.id} ${f}`);
      assert.ok(l < 1000, `${md.id} LOD ${l}`);
    } else {
      assert.ok(f < 3500, `${md.id} ${f}`);
      assert.ok(l < 500, `${md.id} LOD ${l}`);
    }
  }
  for (const md of summons) assert.ok(faces(md) < 3500, `${md.id} ${faces(md)}`);
  for (const md of props) assert.ok(faces(md) < 12000, `${md.id} ${faces(md)}`);
});

test('stopala na tlu (y ~ 0); leteca cudovista lebde', () => {
  for (const md of [...monsters, ...props])
    for (const v of [md, ...Object.values(md.lods)]) {
      const y = minY(v);
      if (md.meta.flies) assert.ok(y >= 4, `${v.id} leti, a dno je na ${y}`);
      else assert.ok(y >= 0 && y <= 1, `${v.id} dno na ${y}`);
    }
});

test('prizvana bica i strukture: potrebne animacije', () => {
  for (const md of summons) {
    assert.ok(md.anims.idle && md.anims.attack, md.id);
    assert.equal(md.anims.attack.loop, false, md.id);
    assert.ok(md.anims.attack.hit > 0, md.id);
  }
  assert.ok(summons.find(md => md.id === 'ant').anims.walk);
  assert.ok(modelHeight(summons.find(md => md.id === 'ant')) <= 14);
  for (const md of props) assert.ok(md.anims.idle, md.id);
  const ice = props.find(md => md.id === 'icetower');
  assert.ok(ice.anims.attack && ice.anims.attack.loop === false && ice.anims.attack.hit > 0);
});
