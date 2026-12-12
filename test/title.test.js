// Naslovna strana: kada se crta ziva scena, kada se odustaje od nje, naslov bez fontova i budzet slika.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { wantsLive, createPace } from '../public/lobby/title.js';
import { logoSvg } from '../public/lobby/logo.js';
import { TEXT } from '../public/lobby/lang.js';
import heroes from '../public/content/heroes/index.js';
import modes from '../public/content/modes/index.js';

const url = f => new URL(`../public/lobby/${f}`, import.meta.url);

test('ziva scena samo na racunaru koji to moze; telefon, slab i stedljiv uredjaj imaju sliku', () => {
  const pc = { width: 1280, height: 720, coarse: false, reduced: false, saveData: false, cores: 8, memory: 8 };
  assert.equal(wantsLive(pc), true);
  assert.equal(wantsLive({ ...pc, memory: undefined, cores: undefined }), true, 'Firefox ne javlja memoriju');
  for (const bad of [
    { coarse: true },
    { reduced: true },
    { saveData: true },
    { cores: 2 },
    { memory: 2 },
    { width: 360, height: 780 },
  ])
    assert.equal(wantsLive({ ...pc, ...bad }), false, JSON.stringify(bad));
  assert.equal(wantsLive({ ...pc, want: 'slika' }), false);
});

test('presporo crtanje vraca sliku; pocetno ucitavanje i pauza se ne broje', () => {
  const run = (pace, from, ms, step) => {
    let slow = false;
    for (let t = from; t <= from + ms; t += step) slow = pace(t) || slow;
    return slow;
  };
  assert.equal(run(createPace(), 0, 6000, 33), false, '30 fps je u redu');
  assert.equal(run(createPace(), 0, 6000, 90), true, '11 fps nije');
  const p = createPace();
  run(p, 0, 3000, 33);
  p.reset();
  assert.equal(run(p, 60000, 5000, 33), false, 'povratak u tab nije sporost');
});

test('naslov: sva slova su nacrtana, bez fonta i bez spoljnih adresa', () => {
  for (const rows of [['BUNAR SAGA'], ['BUNAR', 'SAGA']]) {
    const svg = logoSvg(rows, 'x');
    assert.ok(!/NaN|undefined|<text|https?:/.test(svg));
    assert.equal(svg.match(/fill-rule="evenodd"/g).length, 2, 'dve reci');
  }
});

test('slike naslovne postoje i staju u 300 KB; nista ne dolazi sa drugog sajta', () => {
  const files = readdirSync(url('img/'));
  const total = files.reduce((s, f) => s + statSync(url(`img/${f}`)).size, 0);
  assert.ok(total > 0 && total < 300 * 1024, `${Math.round(total / 1024)} KB`);
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8'),
    css = readFileSync(url('lobby.css'), 'utf8');
  for (const [, f] of `${html}${css}`.matchAll(/\/lobby\/(img\/[\w-]+\.webp)/g)) assert.ok(existsSync(url(f)), f);
  assert.ok(!/https?:\/\//.test(html + css));
});

test('tekstovi: sr i en imaju iste kljuceve, broj junaka je tacan, svaki mod ima opis', () => {
  assert.deepEqual(Object.keys(TEXT.en).sort(), Object.keys(TEXT.sr).sort());
  for (const d of Object.values(TEXT)) {
    assert.ok(d.heroes.startsWith(`${heroes.length} `), d.heroes);
    for (const m of modes) assert.ok(d[`about.${m.id}`], m.id);
  }
});
