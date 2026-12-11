// Vrteska izbora junaka na telefonu (public/phone/pick-carousel.js): krug indeksa, redosled po druzinama, odluka
// poteza (drugi junak ili okretanje), trake vrednosti 0..1 i pixel ikonice magija (ability-icons.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import index from '../public/content/index.js';
import { createRegistry } from '../public/engine/content/registry.js';
import { pickView } from '../public/siege/pick-view.js';
import { parseView, PICK_GROUPS, ABILITY_ICONS, ABILITY_ELEMENTS } from '../public/engine/net/protocol.js';
import {
  wrapIndex,
  orderHeroes,
  groupRuns,
  gestureAxis,
  swipeStep,
  statRanges,
  statFrac,
  statBars,
  STAT_BARS,
  SWIPE,
} from '../public/phone/pick-carousel.js';
import { abilityGlyph, ABILITY_ROWS, ELEMENT_COLORS } from '../public/phone/ability-icons.js';
import { normalizeIcon } from '../public/phone/icons.js';
import { tr, setLang } from '../public/phone/i18n.js';

const view = parseView({ k: 'view', phase: 'pick', ...pickView(createRegistry(index), new Map(), 1, { full: true }) });

test('krug: posle poslednjeg prvi, pre prvog poslednji; prazan spisak ne puca', () => {
  assert.equal(wrapIndex(20, 20), 0);
  assert.equal(wrapIndex(-1, 20), 19);
  assert.equal(wrapIndex(-21, 20), 19);
  assert.equal(wrapIndex(5, 20), 5);
  assert.equal(wrapIndex(3, 0), 0);
  assert.equal(wrapIndex(NaN, 4), 0);
});

test('redosled po druzinama (predanja, bogovi, vizionari, cudni), unutar druzine kako salje domacin', () => {
  const list = orderHeroes(view.heroes);
  assert.equal(list.length, 20);
  const runs = groupRuns(list);
  assert.deepEqual(
    runs.map(r => r.group),
    PICK_GROUPS,
    'svaka druzina jednom, redom',
  );
  assert.equal(
    runs.reduce((n, r) => n + r.n, 0),
    20,
  );
  for (const r of runs) assert.ok(list.slice(r.from, r.from + r.n).every(h => h.group === r.group));
  // stabilno: unutar druzine isti redosled kao u ulazu
  const pred = view.heroes.filter(h => h.group === 'predanja').map(h => h.id);
  assert.deepEqual(
    list.filter(h => h.group === 'predanja').map(h => h.id),
    pred,
  );
  // nepoznata druzina na kraj, ulaz se ne menja
  const mixed = [
    { id: 'x', group: null },
    { id: 'y', group: 'cudni' },
    { id: 'z', group: 'predanja' },
  ];
  assert.deepEqual(
    orderHeroes(mixed).map(h => h.id),
    ['z', 'y', 'x'],
  );
  assert.equal(mixed[0].id, 'x');
  assert.deepEqual(orderHeroes(null), []);
  assert.deepEqual(groupRuns([]), []);
});

test('potez: kratak dodir i sporo vucenje okrecu, dug ili brz vodoravni potez menja junaka', () => {
  assert.equal(gestureAxis(3, 4), null, 'u okviru dodira');
  assert.equal(gestureAxis(30, 8), 'x');
  assert.equal(gestureAxis(5, -30), 'y');
  const w = 360;
  assert.equal(swipeStep({ dx: 4, dy: 0, ms: 80, width: w }), 0, 'dodir');
  assert.equal(swipeStep({ dx: -80, dy: 5, ms: 900, width: w }), 0, 'sporo vucenje = okretanje');
  assert.equal(swipeStep({ dx: -80, dy: 5, ms: 120, width: w }), 1, 'brz potez ulevo = sledeci');
  assert.equal(swipeStep({ dx: 80, dy: 5, ms: 120, width: w }), -1, 'brz potez udesno = prethodni');
  assert.equal(swipeStep({ dx: -w * 0.5, dy: 10, ms: 2000, width: w }), 1, 'dug potez i kad je spor');
  assert.equal(swipeStep({ dx: -20, dy: 0, ms: 20, width: w }), 0, 'prekratak brz potez');
  assert.equal(swipeStep({ dx: -100, dy: 90, ms: 100, width: w }), 0, 'koso (skoro uspravno) nije promena');
  assert.equal(swipeStep({}), 0);
  assert.ok(SWIPE.far < 0.5 && SWIPE.flick > 0);
});

test('trake: svaka vrednost 0..1, najslabiji vidljiv, najjaci pun; tezina apsolutna', () => {
  const ranges = statRanges(view.heroInfo);
  for (const [k] of STAT_BARS) assert.ok(ranges[k][0] <= ranges[k][1], k);
  for (const i of view.heroInfo) {
    const bars = statBars(i.stats, ranges);
    assert.deepEqual(
      bars.map(b => b.key),
      STAT_BARS.map(([k]) => k),
    );
    for (const b of bars) assert.ok(b.frac > 0 && b.frac <= 1, `${i.id} ${b.key} ${b.frac}`);
  }
  // najizdrzljiviji junak ima punu traku zivota, najslabiji vidljivu ali kratku
  const byHp = [...view.heroInfo].sort((a, b) => a.stats.hp - b.stats.hp);
  assert.equal(statBars(byHp.at(-1).stats, ranges)[0].frac, 1);
  assert.equal(statBars(byHp[0].stats, ranges)[0].frac, 0.15);
  assert.equal(statFrac(5, [5, 5]), 0.5, 'svi isti');
  assert.equal(statFrac(NaN, [0, 1]), 0);
  assert.equal(statFrac(99, [0, 1]), 1);
  const d = statBars({ hp: 1, dps: 1, range: 1, speed: 1, diff: 3 }, {}).find(b => b.key === 'diff');
  assert.equal(d.frac, 1);
  assert.deepEqual(statBars(null, ranges), [], 'stari domacin: bez traka');
});

test('ikonice magija: svaka vrsta ima crtez 14x14, svaka stihija boju; prevodi traka postoje', () => {
  assert.deepEqual(Object.keys(ABILITY_ROWS).sort(), [...ABILITY_ICONS].sort());
  for (const el of ABILITY_ELEMENTS) assert.ok(ELEMENT_COLORS[el], el);
  for (const icon of ABILITY_ICONS) {
    const g = normalizeIcon(abilityGlyph(icon, 'fire'));
    assert.ok(g, icon);
    assert.deepEqual([g.w, g.h], [14, 14], icon);
    // svako slovo u crtezu ima boju u paleti (inace bi ostala rupa)
    const used = new Set(g.rows.join('').replace(/\./g, ''));
    for (const ch of used) assert.ok(g.palette[ch], `${icon}: ${ch}`);
  }
  // nepoznato: mac u bronzi
  assert.deepEqual(abilityGlyph('nema', 'nema').rows, ABILITY_ROWS.strike);
  for (const lang of ['sr', 'en']) {
    setLang(lang);
    for (const [, key] of STAT_BARS) assert.notEqual(tr(key), key, `${lang} ${key}`);
    for (const key of ['pick.swipe', 'pick.diff1', 'pick.diff3', 'pick.prev', 'pick.next'])
      assert.notEqual(tr(key), key, `${lang} ${key}`);
  }
  setLang('sr');
});
