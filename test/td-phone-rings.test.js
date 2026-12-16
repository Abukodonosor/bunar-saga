// Krugovi pri gradnji (domet junaka, zona oko Bunara) moraju da stignu do telefona: phone-view.js prosledjuje samo
// pobrojana polja, pa ih je ranije gubio i prikaz B ih nikad nije crtao.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTd, content } from './helpers/td.js';
import { viewFor } from '../public/engine/sim/siege.js';
import { toPhoneView } from '../public/siege/phone-view.js';
import { parseViewExt } from '../public/phone/view-ext.js';

test('domet gradnje i krug oko Bunara stizu do telefona', () => {
  const s = makeTd({ n: 1 });
  const e = parseViewExt(toPhoneView(viewFor(s, 'p1'), { content, mapW: s.w, mapH: s.h }));
  assert.equal(e.td.reach, 3.5);
  assert.deepEqual(e.td.keep, { x: s.td.grid.well.x, z: s.td.grid.well.z, r: 3.5 });
});
