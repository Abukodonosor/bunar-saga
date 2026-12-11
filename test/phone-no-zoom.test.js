// Telefon ne sme da zumira (pinch, dupli tap), da selektuje tekst ni da povuce stranicu za osvezavanje,
// a liste junaka i prodavnice i dalje skroluju. iOS Safari ignorise user-scalable=no, pa blockZoom radi i u JS-u.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { blockZoom, DOUBLE_TAP_MS } from '../public/phone/no-zoom.js';

const read = p => readFileSync(new URL(`../public/${p}`, import.meta.url), 'utf8');
const PAGES = [
  ['phone/index.html', 'phone/phone.js'],
  ['pad/index.html', 'pad/pad.js'],
  ['dev/pad.html', 'dev/pad.js'],
];

test('svaka telefonska strana: viewport bez zuma i blockZoom pri ucitavanju', () => {
  for (const [html, js] of PAGES) {
    const meta = read(html).match(/name="viewport"\s+content="([^"]+)"/)?.[1] ?? '';
    for (const part of ['width=device-width', 'maximum-scale=1', 'user-scalable=no'])
      assert.ok(meta.includes(part), `${html}: viewport bez ${part}`);
    assert.match(read(js), /import \{ blockZoom \} from '[./]+(phone\/)?no-zoom\.js';[\s\S]*\nblockZoom\(\);/, js);
  }
});

const rule = (css, sel) => css.match(new RegExp(`(?:^|\\n)${sel}\\s*\\{([^}]*)\\}`))?.[1] ?? '';

test('CSS: stranica bez zuma, selekcije i pull-to-refresh; liste skroluju', () => {
  const phone = read('phone/phone.css');
  const body = rule(phone, 'html,\\s*body');
  for (const d of ['touch-action: none', 'user-select: none', '-webkit-user-select: none', 'overscroll-behavior: none'])
    assert.ok(body.includes(d), `phone.css html/body bez ${d}`);
  // traka portreta (izbor junaka): skrol prstom levo-desno; ostale liste gore-dole; nijedna ne povlaci stranicu
  const strip = rule(phone, '\\.pk-strip');
  assert.ok(strip.includes('touch-action: pan-x') && strip.includes('overflow-x: auto'), '.pk-strip mora da skroluje');
  // svaka lista koja se skroluje prstom (overflow auto + touch-action pan) ima overscroll contain
  const lists = [...phone.matchAll(/\n([^{}\n]+)\{([^}]*)\}/g)].filter(
    ([, , b]) => /overflow(-[xy])?: auto/.test(b) && /touch-action: pan-[xy]/.test(b),
  );
  assert.ok(lists.length >= 3);
  for (const [, sel, b] of lists)
    assert.ok(b.includes('overscroll-behavior: contain'), `${sel.trim()}: skrol lista bez overscroll contain`);
  const pad = rule(read('pad/pad.css'), 'html,\\s*body');
  for (const d of ['touch-action: manipulation', 'user-select: none', 'overscroll-behavior: none'])
    assert.ok(pad.includes(d), `pad.css html/body bez ${d}`);
});

// lazni document: belezi slusace, pa ih test poziva kao browser
function fakeDoc() {
  const ls = new Map();
  return {
    ls,
    addEventListener: (t, f, o) => ls.set(t, { f, o }),
    removeEventListener: t => ls.delete(t),
    fire(t, ev = {}) {
      const e = {
        defaultPrevented: false,
        preventDefault() {
          this.defaultPrevented = true;
        },
        ...ev,
      };
      ls.get(t)?.f(e);
      return e;
    },
  };
}

test('blockZoom: iOS gesture (pinch) i ctrl+tocak se ponistavaju, obican tocak ne', () => {
  const d = fakeDoc();
  blockZoom(d);
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) {
    assert.equal(d.ls.get(t).o.passive, false, `${t} mora biti passive:false da preventDefault radi`);
    assert.ok(d.fire(t).defaultPrevented, t);
  }
  assert.ok(d.fire('wheel', { ctrlKey: true }).defaultPrevented);
  assert.ok(!d.fire('wheel', { ctrlKey: false }).defaultPrevented, 'skrol tockom ostaje');
  assert.ok(d.fire('dblclick').defaultPrevented);
});

test('blockZoom: dupli tap se ponistava, dugme ipak dobije klik; dve palice i spori tapovi prolaze', () => {
  let t = 1000;
  const d = fakeDoc();
  blockZoom(d, { now: () => t });
  let clicks = 0;
  const btn = { closest: () => ({ click: () => clicks++ }) };
  const tap = (ms, ev = {}) => (
    (t += ms),
    d.fire('touchend', { touches: [], changedTouches: [{}], target: btn, ...ev })
  );
  assert.ok(!tap(0).defaultPrevented, 'prvi tap prolazi');
  assert.ok(tap(DOUBLE_TAP_MS - 50).defaultPrevented, 'drugi brzi tap = zum, ponisti');
  assert.equal(clicks, 1, 'ali dugme dobije svoj klik');
  assert.ok(!tap(50).defaultPrevented, 'treci tap pocinje novi par');
  assert.ok(!tap(DOUBLE_TAP_MS + 10).defaultPrevented, 'spori tapovi prolaze');
  // dve palice: jedan prst se podigne dok drugi drzi palicu - nikad se ne ponistava
  assert.ok(!tap(10, { touches: [{}] }).defaultPrevented);
  assert.ok(!tap(10, { touches: [{}] }).defaultPrevented);
  assert.ok(!tap(10, { changedTouches: [{}, {}] }).defaultPrevented, 'dva prsta odjednom');
});

test('blockZoom: bez selekcije i menija dugog pritiska, osim u polju za unos; skida se', () => {
  const d = fakeDoc();
  const off = blockZoom(d);
  assert.ok(d.fire('contextmenu').defaultPrevented);
  assert.ok(d.fire('selectstart', { target: { closest: () => null } }).defaultPrevented);
  assert.ok(!d.fire('selectstart', { target: { closest: () => ({}) } }).defaultPrevented, 'kod sobe se kuca');
  off();
  assert.equal(d.ls.size, 0);
  assert.doesNotThrow(() => blockZoom(null)());
});
