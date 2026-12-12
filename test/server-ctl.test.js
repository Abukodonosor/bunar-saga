// `make stop` sme da ugasi samo server ove igre: tacno `node server.cjs` iz ovog foldera, i nista drugo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { isGame } = createRequire(import.meta.url)('../tools/server-ctl.cjs');
const root = '/home/x/igra';

test('make stop prepoznaje samo server ove igre', () => {
  assert.ok(isGame(['node', 'server.cjs'], root, root));
  assert.ok(isGame(['/usr/bin/node', '--trace-warnings', `${root}/server.cjs`], '/tmp', root));
  assert.ok(!isGame(['node', 'server.cjs'], '/home/x/druga-igra', root), 'isti fajl iz drugog foldera');
  assert.ok(!isGame(['node', 'app.js'], root, root));
  assert.ok(!isGame(['python3', 'server.cjs'], root, root));
  assert.ok(!isGame(['node'], root, root));
  assert.ok(!isGame([], root, root));
});
