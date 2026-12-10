// Teme zona: sve zone imaju sve boje (0-1) i izgled za renderer; dekor prstena je poznat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { THEMES, THEME_IDS, themeOf } from '../public/render/themes.js';

const isColor = c => Array.isArray(c) && c.length === 3 && c.every(v => v >= 0 && v <= 1);
const KEYS = [
  'grassA',
  'grassB',
  'path',
  'soil',
  'soilDark',
  'outer',
  'water',
  'waterDeep',
  'foam',
  'rock',
  'rockDark',
];
const MORE = ['cliff', 'trunk', 'leaf', 'leaf2', 'tuft', 'gate', 'gateTop', 'portal', 'roof', 'stone'];
const LOOK = ['sky', 'fog', 'sun', 'ambSky', 'ambGround', 'vignetteColor'];
const RING = ['pine', 'round', 'willow', 'dead', 'bush', 'boulder', 'peak', 'reed', 'pool', 'mushroom', 'flowers'];

test('teme: dolina, mocvara, suma, planina i hub su potpune', () => {
  assert.deepEqual([...THEME_IDS].sort(), ['dolina', 'hub', 'mocvara', 'planina', 'suma']);
  for (const id of THEME_IDS) {
    const th = THEMES[id];
    assert.equal(th.id, id);
    for (const k of [...KEYS, ...MORE]) assert.ok(isColor(th[k]), `${id}.${k}`);
    for (const k of ['moss', 'snow']) assert.ok(th[k] === null || isColor(th[k]), `${id}.${k}`);
    assert.ok(th.flowers.length > 0 && th.flowers.every(isColor), `${id}.flowers`);
    for (const k of LOOK) assert.ok(isColor(th.look[k]), `${id}.look.${k}`);
    assert.equal(th.look.light.length, 3);
    assert.ok(th.look.light[1] < 0, 'svetlo pada odozgo');
    assert.ok(th.look.fogFar > th.look.fogNear);
    assert.ok(th.ring.count > 0 && th.ring.kinds.every(k => RING.includes(k)), `${id}.ring`);
  }
  assert.ok(THEMES.planina.snow && THEMES.mocvara.lily && THEMES.suma.mushrooms);
  assert.equal(themeOf('nema'), THEMES.dolina);
});
