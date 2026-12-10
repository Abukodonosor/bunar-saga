// Dev stranica telefona: isti UI kao /phone/, ali bez domacina - lazni view (pad-mock.js) i send koji samo belezi.
// Adresa: /dev/pad.html?s=play|pick|shop|full|vote|dead|won|empty|join  &panel=inv|shop  &item=0..5  &bare=1  &lang=sr|en
import { createPhoneUI } from '../phone/ui.js';
import { mockView, MOCK_STATES } from './pad-mock.js';
import { parsePhoneMsg } from '../engine/net/protocol.js';
import { setLang } from '../logic/i18n.js';

const q = new URLSearchParams(location.search);
if (q.get('lang')) setLang(q.getAll('lang').at(-1)); // poslednji pobedjuje (test dodaje svoj)
const sent = (window.__sent = []);
const log = document.getElementById('log');
const ui = createPhoneUI(document.getElementById('app'), {
  send: m => {
    // isti parser kao domacin: ono sto telefon salje mora da prodje
    const ok = parsePhoneMsg(m, { bounds: { w: 96, h: 96 } });
    sent.push(m);
    log.textContent = [`${ok ? 'OK ' : 'ODBIJENO '}${JSON.stringify(m)}`, ...log.textContent.split('\n')]
      .slice(0, 12)
      .join('\n');
  },
  onJoin: room => (ui.showWait('wait.connecting'), console.log('join', room)),
});
window.__ui = ui;

function go(state) {
  if (state === 'join') ui.showJoin();
  else ui.setView(mockView(state));
  for (const b of document.querySelectorAll('#dev button')) b.classList.toggle('sel', b.dataset.s === state);
}

const dev = document.getElementById('dev');
for (const s of ['join', ...MOCK_STATES]) {
  const b = document.createElement('button');
  b.textContent = s;
  b.dataset.s = s;
  b.onclick = () => go(s);
  dev.append(b);
}
for (const [label, p] of [
  ['torba', 'inv'],
  ['radnja', 'shop'],
]) {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = () => ui.openPanel(p);
  dev.append(b);
}
if (q.get('bare')) dev.hidden = log.hidden = true;

go(q.get('s') ?? 'play');
if (q.get('panel')) ui.openPanel(q.get('panel'));
if (q.get('item')) ui.selectItem(Number(q.get('item')));
