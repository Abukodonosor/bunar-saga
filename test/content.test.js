// Ceo sadrzaj prolazi validaciju; validator hvata tipicne greske u podacima. Engine ne pominje sadrzaj po imenu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import index from '../public/content/index.js';
import { createRegistry } from '../public/engine/content/registry.js';
import { validate } from '../public/engine/content/schema.js';

const reg = createRegistry(index);

test('ceo sadrzaj je validan', () => {
  assert.deepEqual(validate(reg), []);
});

test('sadrzaj: prvih 6 junaka je gotovo (4 magije, preobrazaj), ostali su nacrti sa modelom', () => {
  const full = ['marko', 'biberce', 'perun', 'vesna', 'tesla', 'mravojed'];
  for (const id of full) {
    const h = reg.hero(id);
    assert.ok(h && !h.draft, id);
    assert.equal(h.abilities.length, 4);
    assert.equal(h.transform.level, 10);
    assert.equal(h.model, id);
  }
  // ostali su nacrti ili su vec zavrseni (junaci se zavrsavaju redom); i jedni i drugi imaju svoj model
  const rest = ['gilgames', 'herkul', 'kamenko', 'kiklop', 'patuljak', 'dazbog', 'ravijojla', 'russell', 'azazel'];
  for (const id of [...rest, 'veles', 'svetovid', 'stribog', 'mokos', 'jarilo']) {
    const h = reg.hero(id);
    assert.ok(h && h.model === id, id);
    if (!h.draft) assert.ok(h.abilities.length === 4 && h.transform?.level === 10, id);
  }
  // predanja: Azazel trosi sopstveni zivot, Dazbog je sunce (vatra), Russell talasi svetlosti
  assert.ok(reg.hero('azazel').abilities.some(a => a.effects.some(e => e.type === 'drain')));
  assert.ok(reg.hero('dazbog').abilities.every(a => a.tags?.includes('fire')));
  assert.ok(reg.hero('russell').abilities.every(a => a.tags?.includes('light')));
});

test('sadrzaj: horde, bosovi, ptica, predmeti sa opisom', () => {
  for (const id of ['drekavac', 'bauk', 'vukodlak', 'vampir', 'psoglav', 'todorac', 'ala', 'rusalka', 'oklopni-div'])
    assert.ok(reg.monster(id), id);
  for (const id of ['musa', 'humbaba', 'babaroga', 'morana', 'zmaj', 'bascelik', 'ala-oluja'])
    assert.ok(reg.boss(id)?.boss, id);
  assert.equal(reg.boss('bascelik').invulnerableWhile.alive, 'ptica');
  assert.equal(reg.unit('ptica').behavior, 'flee');
  assert.ok(reg.unit('ala').fly);
  for (const it of reg.items) assert.ok(it.desc.length > 10, it.id);
  assert.equal(reg.items.filter(i => i.kind === 'book').length, 4);
});

test('validator hvata greske: duplikat, losa referenca, nepoznat efekat, broj van granica, 3 magije', () => {
  const marko = reg.hero('marko');
  const bad = {
    ...index,
    heroes: [
      ...index.heroes,
      { ...marko }, // duplikat id-a
      { ...marko, id: 'tri-magije', abilities: marko.abilities.slice(0, 3) },
      {
        ...marko,
        id: 'los-efekat',
        abilities: [
          { ...marko.abilities[0], effects: [{ type: 'teleportuj-sve' }] },
          { ...marko.abilities[1], effects: [{ type: 'status', status: 'nepoznat', shape: 'krug' }] },
          { ...marko.abilities[2], cd: -1 },
          marko.abilities[3],
        ],
      },
      { ...marko, id: 'brz', base: { ...marko.base, speed: 500 } },
    ],
    monsters: [...index.monsters, { ...reg.monster('bauk'), id: 'bez-modela', model: undefined }],
    bosses: [...index.bosses, { ...reg.boss('bascelik'), id: 'los-boss', invulnerableWhile: { alive: 'nema-ptice' } }],
    items: [...index.items, { id: 'bez-opisa', name: 'X', kind: 'item', cost: 10 }],
  };
  const errs = validate(bad).join('\n');
  for (const want of [
    'heroes/marko: id nije jedinstven',
    'heroes/tri-magije: junak mora imati 4 magije',
    'nepoznat tip efekta "teleportuj-sve"',
    'nepoznat status "nepoznat"',
    'nepoznat oblik "krug"',
    'cd mora biti broj',
    'heroes/brz: base.speed',
    'monsters/bez-modela: nema model',
    'invulnerableWhile.alive ne postoji: nema-ptice',
    'items/bez-opisa: predmet treba name i desc',
  ])
    assert.ok(errs.includes(want), `nedostaje greska: ${want}\n${errs}`);
});

test('pravilo broj jedan: engine ne pominje nijedan id sadrzaja', () => {
  const ids = new Set();
  for (const k of ['heroes', 'monsters', 'bosses', 'items', 'modes']) for (const x of reg[k]) ids.add(x.id);
  for (const h of reg.heroes) for (const a of h.abilities) ids.add(a.id);
  const files = [];
  for (const dir of ['public/engine/sim', 'public/engine/content'])
    for (const f of readdirSync(dir)) if (f.endsWith('.js')) files.push(`${dir}/${f}`);
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    for (const id of ids) {
      // id kao string u kodu ('marko', "musa") — reci u komentarima ne racunamo
      const re = new RegExp(`['"\`]${id.replace(/-/g, '\\-')}['"\`]`);
      assert.ok(!re.test(src), `${f} pominje '${id}'`);
    }
  }
});
