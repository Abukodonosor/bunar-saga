// Telefon za hero siege: ulaz u sobu (QR link ili kod) i veza sa domacinom. Sav prikaz je u ui.js.
// Domacin salje { k: 'view', ... } (vidi docs/KONTROLE.md); sve sto telefon salje domacin proverava parsePhoneMsg-om.
import { joinRoom } from '../net/rooms.js';
import { parseRoomCode } from '../logic/net.js';
import { createPhoneUI } from './ui.js';
import { blockZoom } from './no-zoom.js';
import { loadNick } from '../net/nick.js';

blockZoom();

// racunar (mis kao glavni pokazivac) igra tastaturom i misem; ?desk=1 / ?desk=0 rucno bira
const forced = new URLSearchParams(location.search).get('desk');
const desk = forced ? forced === '1' : matchMedia('(hover: hover) and (pointer: fine)').matches;
// domacin na telefonu otvara ovaj ekran u svom prozoru (siege/main.js): njegov PIN se ne pita
const ownPin = () => {
  try {
    return window.parent !== window ? (window.parent.__siege?.roomPin ?? null) : null;
  } catch {
    return null; // tudja stranica oko nas: PIN se pita kao i inace
  }
};

let conn = null;
const ui = createPhoneUI(document.getElementById('app'), {
  desk,
  viewMode: new URLSearchParams(location.search).get('view') === 'B' ? 'B' : undefined,
  send: m => conn?.send(m),
  onJoin: room => connect(room),
  onPin: pin => (conn?.pin(pin), ui.showWait('wait.connecting')),
});

// posle (ponovnog) ulaska: javi se, posalji prikaz (A/B) i trenutno stanje palica, domacin odgovara view-om
const hello = () => {
  conn?.send({ k: 'hello', name: loadNick() });
  ui.resendMode();
  ui.resendPick();
  ui.resendInput();
};

function connect(room) {
  conn?.leave();
  history.replaceState(null, '', `/phone/?room=${room}`);
  ui.showWait('wait.connecting');
  conn = joinRoom(room, {
    onHello: hello,
    onResync: hello,
    // snimak sveta (prikaz B) ide u 3D; sve ostalo je pogled
    onData: d => (d?.k === 'snap' ? ui.setSnap(d, JSON.stringify(d).length) : ui.setView(d)),
    onPin: wrong => {
      const own = ownPin();
      if (own && !wrong) return conn.pin(own);
      ui.setCode(room);
      ui.showPin(wrong);
    },
    onWait: () => ui.showWait('wait.reconnecting'),
    onLost: () => ui.showWait('wait.lost'),
    onError: reason => {
      conn = null;
      ui.setCode(room);
      ui.showJoin(String(reason ?? '').slice(0, 80));
    },
  });
}

window.__ui = ui; // za proveru (tools/phone-b-check.cjs)

// prvi dodir: ceo ekran i (gde moze) landscape, jer se u igri drzi sa dva palca
addEventListener(
  'pointerdown',
  () =>
    !desk &&
    document.documentElement
      .requestFullscreen?.()
      .then(() => screen.orientation?.lock?.('landscape'))
      .catch(() => {}),
  { once: true },
);

const fromUrl = parseRoomCode(location.href);
// link ili QR kod bez nadimka: prvo se pita za nadimak, kod je vec upisan
if (fromUrl && loadNick()) connect(fromUrl);
else (ui.setCode(fromUrl), ui.showJoin());
