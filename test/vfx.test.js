// VFX kao podatak: svaki zapis pokazuje na postojeceg junaka i magiju, koraci su poznatih vrsta, a opsti izgled
// postoji za SVAKU magiju (i nacrte i buduce vrste efekata: leap, wall, aura).
import test from 'node:test';
import assert from 'node:assert/strict';
import contentIndex from '../public/content/index.js';
import { createRegistry } from '../public/engine/content/registry.js';
import { HERO_VFX, STYLES, PROJECTILES, abilityGeom, genericSteps, zoneDefault } from '../public/content/vfx/index.js';
import { SFX } from '../public/audio/sfx.js';

const content = createRegistry(contentIndex);
const FX = [
  'bolt',
  'arc',
  'shock',
  'decal',
  'crack',
  'burst',
  'emit',
  'column',
  'halo',
  'spikes',
  'swirl',
  'beam',
  'slash',
  'dome',
  'lob',
  'light',
  'flash',
  'dim',
  'shake',
  'sfx',
];
const stepsOf = spec => (Array.isArray(spec) ? spec : spec.steps);
function checkSteps(steps, where) {
  assert.ok(Array.isArray(steps) && steps.length, `${where}: prazno`);
  for (const st of steps) {
    assert.ok(FX.includes(st.fx), `${where}: nepoznat korak ${st.fx}`);
    if (st.fx === 'sfx') assert.ok(SFX[st.name], `${where}: nema zvuka ${st.name}`);
    if (st.fx === 'flash') assert.ok(st.a > 0 && st.a <= 0.35, `${where}: bljesak preko granice`);
  }
}

test('vfx: zapisi junaka pokazuju na postojece magije, svi koraci su poznati', () => {
  for (const [id, v] of Object.entries(HERO_VFX)) {
    const hero = content.hero(id);
    assert.ok(hero, `nema junaka ${id}`);
    for (const [ab, spec] of Object.entries(v.abilities)) {
      assert.ok(
        hero.abilities.some(a => a.id === ab),
        `${id}: nema magije ${ab}`,
      );
      checkSteps(stepsOf(spec), ab);
    }
    for (const [k, steps] of Object.entries(v.booms ?? {})) checkSteps(steps, `${id}/boom ${k}`);
    if (v.transform) checkSteps(v.transform, `${id}/transform`);
    for (const z of Object.values(v.zones ?? {})) if (z.every) checkSteps(z.every.steps, `${id}/zona`);
  }
});

test('vfx: 6 zavrsenih junaka ima poseban izgled za sve 4 magije, ultimate ima trenutak (zatamnjenje/drmanje)', () => {
  for (const id of ['marko', 'biberce', 'perun', 'vesna', 'tesla', 'mravojed']) {
    const hero = content.hero(id);
    for (const ab of hero.abilities) assert.ok(HERO_VFX[id].abilities[ab.id], `${id}: ${ab.id} bez zapisa`);
    const ult = stepsOf(HERO_VFX[id].abilities[hero.abilities[3].id]);
    assert.ok(ult.some(s => s.fx === 'dim') && ult.some(s => s.fx === 'shake'), `${id}: ultimate bez trenutka`);
  }
});

test('vfx: opsti izgled postoji za svaku magiju svakog junaka i za nove vrste efekata', () => {
  for (const h of content.heroes)
    for (const [i, ab] of h.abilities.entries()) {
      const g = genericSteps(ab, i === 3);
      assert.ok(STYLES[g.style], `${ab.id}: stil`);
      checkSteps(g.steps, ab.id);
      const geom = abilityGeom(ab, 5, 1.2);
      assert.ok(
        ['circle', 'line', 'cone', 'point', 'self', 'wall'].includes(geom.shape),
        `${ab.id}: oblik ${geom.shape}`,
      );
      assert.ok(geom.r > 0 && Number.isFinite(geom.r), `${ab.id}: poluprecnik`);
    }
  for (const type of ['leap', 'wall', 'aura'])
    checkSteps(genericSteps({ id: 'x', tags: ['earth'], effects: [{ type }] }).steps, type);
  for (const style of Object.keys(STYLES)) assert.ok(zoneDefault(style).color);
});

test('vfx: indikator koristi `aim` iz podataka kad postoji, inace oblik iz efekata', () => {
  const line = abilityGeom({
    target: 'aim',
    range: 7,
    effects: [{ type: 'damage', shape: 'line', length: 7, width: 2 }],
  });
  assert.equal(line.shape, 'line');
  assert.equal(line.len, 7);
  const aimed = abilityGeom({ aim: { shape: 'cone', range: 5, r: 4, arc: 60 }, effects: [] });
  assert.equal(aimed.shape, 'cone');
  assert.equal(aimed.angle, 60);
  const self = abilityGeom({ target: 'self', effects: [{ type: 'damage', shape: 'circle', at: 'self', radius: 3 }] });
  assert.equal(self.at, 'self');
  assert.equal(self.r, 3);
});

test('vfx: projektili imaju izgled za sve vrste iz sadrzaja', () => {
  const kinds = new Set(['kugla', 'led', 'kap']);
  for (const h of content.heroes) if (h.attack?.projectile) kinds.add(h.attack.projectile);
  for (const k of kinds) assert.ok(PROJECTILES[k], `projektil ${k}`);
});
