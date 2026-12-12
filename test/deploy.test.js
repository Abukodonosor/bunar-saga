// Postavljanje na server (make server-up): port 8845 i domen moraju da se slazu u slici, podu, Caddy bloku, okruzenju i
// skripti; HTTPS drzi tudji proxy, pa skripta ne sme da trazi 80/443 ni da gasi tudje servise.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const DOMAIN = 'bunar-saga.game.energma.co';

test('port 8845 je isti u celom toku postavljanja', () => {
  const image = read('Containerfile');
  assert.match(image, /PORT=8845/);
  assert.match(image, /EXPOSE 8845/);
  assert.match(read('deploy/bunar-saga.env.example'), /^PORT=8845$/m);
  assert.match(read('deploy/server.sh'), /PORT=\$\{PORT:-8845\}/);
  assert.match(read('deploy/bunar-saga.yaml'), /127\.0\.0\.1:8845\/health/);
});

test('pod: igra na izabranoj adresi; Caddy samo uz bundled, sa sertifikatima u trajnom volumenu', () => {
  const pod = read('deploy/bunar-saga.yaml');
  assert.equal(pod.match(/^kind: Pod$/gm).length, 1);
  assert.match(pod, /containerPort: 8845, hostPort: __PORT__, hostIP: __BIND__ \}/);
  assert.match(pod, /claimName: __NAME__-caddy-data/);
  assert.equal(pod.match(/drop: \[ALL\]/g).length, 2);
  // external: sve izmedju oznaka se izostavlja, pa Caddy ne ostavlja nista van njih
  const external = pod.replace(/# caddy>[\s\S]*# <caddy/, '').replace(/^#.*$/gm, '');
  assert.ok(!/caddy/i.test(external), external);
});

test('Caddyfile: jedan sajt, jedan reverse_proxy na 8845, bez zadrzavanja u baferu', () => {
  const caddy = read('deploy/Caddyfile').replace(/^\s*#.*$/gm, '');
  assert.equal(caddy.match(/^\S.* \{$/gm).join(), `${DOMAIN} {`);
  assert.equal(caddy.match(/reverse_proxy/g).length, 1);
  assert.match(caddy, /reverse_proxy 127\.0\.0\.1:8845 \{\s*flush_interval -1/);
  assert.match(caddy, /X-Frame-Options SAMEORIGIN/, 'domacin na telefonu koristi okvir iste stranice');
  assert.ok(read('deploy/server.sh').includes(`DOMAIN=\${DOMAIN:-${DOMAIN}}`));
});

test('skripta: proxy je spoljni, root je obican korisnik, tudji servisi se nikad ne gase', () => {
  const sh = read('deploy/server.sh');
  assert.match(sh, /CADDY_MODE=\$\{CADDY_MODE:-external\}/);
  assert.match(sh, /BIND_ADDR=\$\{BIND_ADDR:-0\.0\.0\.0\}/);
  assert.match(sh, /sctl\(\) \{ systemctl --user "\$@"; \}/);
  assert.ok(!/\/etc\/containers\/systemd|ne pokreci kao root/.test(sh));
  const stops = sh
    .split('\n')
    .filter(l => /\bsctl (stop|restart)\b|systemctl (stop|disable|mask)|\bkill\b|pkill/.test(l));
  assert.ok(stops.length > 0);
  for (const l of stops) assert.match(l, /\$NAME\.service/, l);
});

// ispis skripte, bez podmana i bez menjanja icega
const block = env =>
  execFileSync('bash', ['deploy/server.sh', 'caddy'], {
    cwd: new URL('..', import.meta.url),
    encoding: 'utf8',
    env: { PATH: process.env.PATH, HOME: '/nonexistent', CONF_DIR: '/nonexistent', ...env },
  });

test('make server-caddy: blok gadja adresu i port igre, uz zadati domen', () => {
  const out = block({ BIND_ADDR: '10.1.2.3', PORT: '9001', DOMAIN: 'igra.primer.com' });
  assert.match(out, /Igra radi na http:\/\/10\.1\.2\.3:9001/);
  assert.match(out, /^igra\.primer\.com \{\n\treverse_proxy 10\.1\.2\.3:9001 \{/m);
  assert.ok(!out.includes(DOMAIN));
  assert.match(block({}), /reverse_proxy \d+\.\d+\.\d+\.\d+:8845 \{/);
  assert.throws(() => block({ BIND_ADDR: 'x; rm' }));
});
