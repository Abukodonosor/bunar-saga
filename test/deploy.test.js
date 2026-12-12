// Postavljanje na server: port 8845 i domen moraju da se slazu u slici, Quadlet-u, Caddy bloku, okruzenju i skripti.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('port 8845 je isti u celom toku postavljanja i vezan samo na localhost', () => {
  const image = read('Containerfile');
  assert.match(image, /PORT=8845/);
  assert.match(image, /EXPOSE 8845/);
  const unit = read('deploy/bunar-saga.container');
  assert.match(unit, /^PublishPort=127\.0\.0\.1:__PORT__:8845$/m);
  assert.match(unit, /^HealthCmd=.*127\.0\.0\.1:8845\/health$/m);
  assert.match(read('deploy/bunar-saga.env.example'), /^PORT=8845$/m);
  assert.match(read('deploy/server.sh'), /PORT=\$\{PORT:-8845\}/);
});

test('Caddy blok: jedan sajt, jedan reverse_proxy na 8845, bez zadrzavanja u baferu; isti domen kao u skripti', () => {
  const caddy = read('deploy/Caddyfile');
  assert.equal(caddy.match(/^\S.* \{$/gm).join(), 'bunar-saga.game.energma.co {');
  assert.equal(caddy.match(/reverse_proxy/g).length - 1, 1, 'jedan u bloku, jedan u komentaru');
  assert.match(caddy, /reverse_proxy 127\.0\.0\.1:8845 \{/);
  assert.match(caddy, /flush_interval -1/);
  assert.match(caddy, /X-Frame-Options SAMEORIGIN/, 'domacin na telefonu koristi okvir iste stranice');
  assert.match(read('deploy/server.sh'), /DOMAIN=\$\{DOMAIN:-bunar-saga\.game\.energma\.co\}/);
});
