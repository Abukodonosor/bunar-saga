// Dev stranica telefona: isti UI kao /phone/, ali bez domacina - lazni view (pad-mock.js) i send koji samo belezi.
// Adresa: /dev/pad.html?s=play|pick|picked|shop|full|vote|dead|won|empty|tower|choice|join|wait|td|tdGrana  &panel=inv|shop  &item=0..5
//   &bare=1  &hero=id (junak na pozornici izbora)  &abil=p|0..3 (otvoren opis magije)  &lang=sr|en
//   &map=td (mapa Odbrane kulama: dalji zum)
//   &view=A|B (B = 3D iz laznih snimaka, palica pomera junaka)  &set=1 (otvori podesavanja)
import { createPhoneUI } from '../phone/ui.js';
import { mockView, mockWorld, MOCK_STATES } from './pad-mock.js';
import { parsePhoneMsg } from '../engine/net/protocol.js';
import { setLang } from '../logic/i18n.js';
import { blockZoom } from '../phone/no-zoom.js';

blockZoom();

const q = new URLSearchParams(location.search);
if (q.get('lang')) setLang(q.getAll('lang').at(-1)); // poslednji pobedjuje (test dodaje svoj)
const sent = (window.__sent = []);
const log = document.getElementById('log');
const world = mockWorld({
  foes: Math.min(400, Math.max(0, +q.get('foes') || 40)),
  ...(q.get('map') === 'td' ? { map: 'td-hodnici', x: 16, z: 126 } : {}),
});
const ui = createPhoneUI(document.getElementById('app'), {
  desk: q.get('desk') === '1',
  viewMode: q.get('view') === 'B' ? 'B' : q.get('view') === 'A' ? 'A' : undefined,
  send: m => {
    // isti parser kao domacin: ono sto telefon salje mora da prodje (recall/choose/repair dodaje GAMEPLAY)
    const ok = parsePhoneMsg(m, { bounds: { w: 96, h: 96 } });
    sent.push(m);
    if (m.k === 'in') world.input(m);
    if (m.k === 'target') world.target(m.id ?? null);
    if (m.k === 'mode') world.reset();
    log.textContent = [`${ok ? 'OK ' : 'ODBIJENO '}${JSON.stringify(m)}`, ...log.textContent.split('\n')]
      .slice(0, 12)
      .join('\n');
  },
  onJoin: room => (ui.showWait('wait.connecting'), console.log('join', room)),
});
window.__ui = ui;
// lazni domacin za prikaz B: snimak 12 puta u sekundi
setInterval(() => {
  if (ui.mode === 'B') {
    const m = world.snap(performance.now());
    ui.setSnap(m, JSON.stringify(m).length);
  }
}, 1000 / 12);

function go(state) {
  if (state === 'join') ui.showJoin();
  else if (state === 'wait') ui.showWait('wait.connecting');
  else ui.setView(mockView(state));
  for (const b of document.querySelectorAll('#dev button')) b.classList.toggle('sel', b.dataset.s === state);
}

const dev = document.getElementById('dev');
for (const s of ['join', 'wait', ...MOCK_STATES]) {
  const b = document.createElement('button');
  b.textContent = s;
  b.dataset.s = s;
  b.onclick = () => go(s);
  dev.append(b);
}
for (const [label, f] of [
  ['torba', () => (ui.selectItem(1), ui.openPanel('inv'))],
  ['radnja', () => ui.openPanel('shop')],
  ['A/B', () => ui.setMode(ui.mode === 'B' ? 'A' : 'B')],
  ['⚙', () => ui.toggleSettings()],
]) {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = f;
  dev.append(b);
}
if (q.get('bare')) dev.hidden = log.hidden = true;

go(q.get('s') ?? 'play');
if (q.get('view') === 'B') ui.setMode('B', { tell: false });
if (q.get('panel')) ui.openPanel(q.get('panel'));
if (q.get('td')) ui.openTowers(q.get('td'));
if (q.get('node')) ui.selectTalent(Number(q.get('node')));
if (q.get('item')) ui.selectItem(Number(q.get('item')));
if (q.get('set')) ui.toggleSettings(true);
if (q.get('hero')) ui.openHero(q.get('hero')); // izbor junaka: ovaj junak na pozornici
if (q.get('abil')) ui.openAbil(q.get('abil') === 'p' ? 'p' : Number(q.get('abil'))); // opis magije
