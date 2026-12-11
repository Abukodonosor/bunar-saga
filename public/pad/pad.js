// Telefon kontroler: ulaz u sobu (QR ili kod), ime, cuvar, SPREMAN; u igri kursor, kule, prodaja, kreni.
// Sve sto stigne od domacina prolazi kroz parseHostMsg; sve sto saljemo domacin ionako proverava (logic/game.js).
import { joinRoom } from '../net/rooms.js';
import { parseRoomCode, parseHostMsg } from '../logic/net.js';
import { cleanName } from '../logic/names.js';
import { CHARS, PLAYER_COLORS, SPRITE_W, SPRITE_H, guardianPixels } from '../logic/chars.js';
import { TOWER_TYPES } from '../logic/towers.js';
import { t, applyDom, getLang, setLang, onLang } from '../logic/i18n.js';
import { paintPixels } from '../render/sprites.js';
import { blockZoom } from '../phone/no-zoom.js';

blockZoom();

const $ = id => document.getElementById(id);
const NAME_KEY = 'tda.name';
const SCREENS = ['s-join', 's-lobby', 's-game', 's-end', 's-wait'];
const show = id => SCREENS.forEach(s => ($(s).hidden = s !== id));

let conn = null,
  me = { ch: 0, ready: false, name: '' },
  state = null,
  screen = 's-join';
const go = id => show((screen = id));
const send = o => conn?.send(o);

// ---- jezik
const langBtn = () => ($('lang').textContent = getLang() === 'sr' ? 'EN' : 'SR');
$('lang').onclick = () => setLang(getLang() === 'sr' ? 'en' : 'sr');
onLang(() => (applyDom(), langBtn(), render()));
applyDom();
langBtn();

// ---- izbor cuvara (mali pixel crtezi)
CHARS.forEach((c, i) => {
  const b = document.createElement('button'),
    cv = document.createElement('canvas');
  cv.width = SPRITE_W;
  cv.height = SPRITE_H;
  paintPixels(cv.getContext('2d'), guardianPixels(c));
  const label = document.createElement('span');
  label.dataset.i18n = `char.${c.id}`;
  b.append(cv, label);
  b.onclick = () => {
    me.ch = i;
    me.ready = false;
    send({ k: 'char', i });
    render();
  };
  $('chars').append(b);
});
applyDom();

$('name').value = (() => {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
})();
$('name').oninput = () => {
  const v = cleanName($('name').value);
  try {
    localStorage.setItem(NAME_KEY, v);
  } catch {
    /* bez pamcenja */
  }
  send({ k: 'name', v });
};
$('ready').onclick = () => {
  me.ready = !me.ready;
  send({ k: 'ready', v: me.ready });
  render();
};
$('leave').onclick = () => {
  conn?.leave();
  conn = null;
  history.replaceState(null, '', '/pad/');
  go('s-join');
};

// ---- igra: smer sa ponavljanjem dok se drzi
document.querySelectorAll('.dir').forEach(b => {
  let rep = null;
  const step = () => send({ k: 'move', dx: +b.dataset.dx, dy: +b.dataset.dy });
  const stop = () => {
    clearTimeout(rep);
    clearInterval(rep);
    rep = null;
  };
  b.addEventListener('pointerdown', e => {
    e.preventDefault();
    stop();
    step();
    navigator.vibrate?.(8);
    rep = setTimeout(() => (rep = setInterval(step, 120)), 320);
  });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, stop);
});
Object.values(TOWER_TYPES).forEach(tw => {
  const b = document.createElement('button');
  b.id = `tw-${tw.id}`;
  b.onclick = () => (send({ k: 'build', tower: tw.id }), navigator.vibrate?.(15));
  $('towers').append(b);
});
$('sell').onclick = () => send({ k: 'sell' });
$('go').onclick = () => send({ k: 'go' });
$('power').onclick = () => (send({ k: 'power' }), navigator.vibrate?.(30));
$('back').onclick = () => send({ k: 'go' }); // posle kraja partije: nazad na livadu

function render() {
  for (const [i, b] of [...$('chars').children].entries()) b.classList.toggle('sel', i === me.ch);
  $('ready').textContent = me.ready ? `✓ ${t('pad.ready')}` : t('pad.ready');
  $('ready').classList.toggle('on', me.ready);
  if (!state) return;
  const inHub = state.phase === 'hub';
  $('s-game').classList.toggle('hub', inHub);
  if (inHub) {
    $('g-phase').textContent = state.zone
      ? state.locked
        ? t('hub.locked', { zone: t(`zone.${state.zone}`) })
        : state.count
          ? t('hub.count', { zone: t(`zone.${state.zone}`), n: state.count })
          : t(`zone.${state.zone}`)
      : t('pad.hub');
    $('g-msg').textContent = '';
    return;
  }
  const pw = state.power;
  $('power').textContent = pw.id ? `${t('pad.power')}: ${t(`power.${pw.id}`)}${pw.ready ? '' : ` (${pw.cd} s)`}` : '';
  $('power').disabled = !pw.ready;
  $('g-wave').textContent = t('hud.wave', { n: Math.max(1, state.wave), total: state.waves });
  $('g-wishes').textContent = `✦ ${state.wishes}`;
  $('g-clean').style.width = `${state.clean}%`;
  $('g-phase').textContent = state.phase === 'build' ? t('hud.build', { s: state.timer }) : t('hud.waveOn');
  $('g-msg').textContent = state.msg ? t(`reason.${state.msg}`) : '';
  for (const tw of Object.values(TOWER_TYPES)) {
    const b = $(`tw-${tw.id}`);
    b.innerHTML = '';
    const name = document.createElement('span'),
      cost = document.createElement('small');
    name.textContent = t(`tower.${tw.id}`);
    cost.textContent = `✦ ${tw.cost}`;
    b.append(name, cost);
    b.disabled = !state.can[tw.id];
  }
  $('sell').textContent = state.sell ? `${t('hud.sell')} +${state.sell}` : t('hud.sell');
  $('sell').disabled = !state.sell;
  $('go').textContent = t('hud.go');
  $('go').disabled = state.phase !== 'build';
  $('end-title').textContent = state.phase === 'won' ? t('pad.won') : t('pad.lostGame');
}

function onData(raw) {
  const m = parseHostMsg(raw);
  if (!m) return;
  if (m.k === 'slot') {
    $('slot').hidden = false;
    $('slot').textContent = t('pad.you', { n: m.n });
    $('slot').style.background = PLAYER_COLORS[m.color];
  } else if (m.k === 'lobby') {
    me = { ...me, ch: m.ch, ready: m.ready };
    if (screen !== 's-lobby') go('s-lobby');
  } else if (m.k === 'state') {
    state = m;
    me.ch = m.ch;
    if (m.phase === 'lobby') {
      if (screen !== 's-lobby') go('s-lobby');
    } else if (m.phase === 'won' || m.phase === 'lost') go('s-end');
    else if (screen !== 's-game') go('s-game');
  }
  render();
}

function introduce() {
  const name = cleanName($('name').value);
  if (name) send({ k: 'name', v: name });
  if (state || me.ch) send({ k: 'char', i: me.ch });
  if (me.ready) send({ k: 'ready', v: true });
  send({ k: 'hello' });
}

function connect(room) {
  conn?.leave();
  history.replaceState(null, '', `/pad/?room=${room}`);
  $('wait-text').textContent = t('lobby.connecting');
  go('s-wait');
  conn = joinRoom(room, {
    // posle (ponovnog) ulaska prvo javimo ime i cuvara, pa domacin odgovori stanjem (nista se ne gubi posle
    // osvezavanja stranice domacina)
    onHello: () => introduce(),
    onResync: () => introduce(),
    onData,
    onWait: () => {
      $('wait-text').textContent = t('lobby.reconnecting');
      go('s-wait');
    },
    onLost: () => {
      $('wait-text').textContent = t('pad.lost');
      go('s-wait');
    },
    onError: reason => {
      conn = null;
      $('join-err').textContent = reason;
      go('s-join');
    },
  });
}

$('join').onclick = () => {
  const room = parseRoomCode($('code').value);
  if (!room) return ($('join-err').textContent = t('pad.badCode'));
  $('join-err').textContent = '';
  connect(room);
};
$('code').onkeydown = e => e.key === 'Enter' && $('join').onclick();

const fromUrl = parseRoomCode(location.href);
if (fromUrl) connect(fromUrl);
else go('s-join');
