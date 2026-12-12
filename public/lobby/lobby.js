// Pocetna strana: nadimak, „Svet lobi" (lista javnih igara ovog servera), pravljenje igre i ulazak kodom. Igru vodi
// browser domacina (/siege/), a ostali ulaze na /phone/ (telefon dodirom, racunar tastaturom i misem).
// Sve sto dodje sa servera prolazi kroz parseRooms i ide u DOM kao tekst.
import { h } from '../phone/dom.js';
import { tl } from './lang.js';
import { logoSvg } from './logo.js';
import { mountTitle } from './title.js';
import { getLang, setLang, onLang, LANGS } from '../logic/i18n.js';
import { parseRoomCode } from '../logic/net.js';
import { cleanRoomName, cleanPin, NAME_MAX, ROOM_NAME_MAX } from '../logic/names.js';
import { loadNick, saveNick } from '../net/nick.js';
import { putNewGame, parseRooms } from '../net/room-setup.js';
import { createProgress } from '../siege/progress.js';
import modes from '../content/modes/index.js';
import levels from '../content/levels/index.js';

// srpski je podrazumevan kao na velikom ekranu; izbor jezika se pamti za celu igru
try {
  if (!localStorage.getItem('tda.lang')) setLang('sr');
} catch {
  // bez pamcenja: jezik browsera
}
const REFRESH_MS = 3000;
// junaci na naslovnoj, redom kao na slici /lobby/img/junaci.webp (pravi je tools/title-shots.cjs)
const HEROES = ['Perun', 'Marko', 'Vesna', 'Veles', 'Tesla', 'Biberče', 'Mravojed', 'Svetovid'];
const app = document.getElementById('app');
const progress = createProgress({ max: levels.length });
const touch = () => matchMedia('(pointer: coarse)').matches;

let view = { '#svet': 'world', '#nova': 'create', '#kod': 'code' }[location.hash] ?? 'home',
  rooms = null, // null = jos nije stigla; false = server se ne javlja
  nick = loadNick(),
  err = '';
const form = { name: '', mode: modes[0].id, level: 1, public: true, pin: '', max: 8 };

const nickIn = h('input', { id: 'nick', maxlength: String(NAME_MAX), autocomplete: 'off', spellcheck: 'false' });
nickIn.value = nick;
nickIn.addEventListener('change', () => ((nick = saveNick(nickIn.value)), (nickIn.value = nick || nickIn.value)));

// bez nadimka se nikud ne ulazi
function withNick(f) {
  nick = saveNick(nickIn.value);
  if (!nick) {
    err = tl('nickBad');
    draw();
    nickIn.focus();
    return;
  }
  err = '';
  f();
}
const enter = code => withNick(() => (location.href = `/phone/?room=${encodeURIComponent(code)}`));
const go = v => {
  err = '';
  view = v;
  history.replaceState(null, '', { world: '#svet', create: '#nova', code: '#kod' }[v] ?? location.pathname);
  draw();
  if (v === 'world') refresh();
};

async function refresh() {
  if (view !== 'world' || document.hidden) return;
  let next = false;
  try {
    const res = await fetch('/rooms');
    if (res.status === 429) return; // prebrzo osvezavanje: zadrzi sto je prikazano
    if (res.ok) next = parseRooms(await res.json());
  } catch {
    // server se ne javlja; sledeci pokusaj za par sekundi
  }
  if (JSON.stringify(next) === JSON.stringify(rooms)) return;
  rooms = next;
  if (view === 'world') draw();
}
setInterval(refresh, REFRESH_MS);
document.addEventListener('visibilitychange', refresh);

const btn = (cls, text, f, attrs = {}) => h('button', { class: cls, type: 'button', onclick: f, ...attrs }, text);
const tile = (v, f) =>
  h(
    'button',
    { class: `tile t-${v}`, type: 'button', onclick: f },
    h('b', { text: tl(v) }),
    h('small', { text: tl(`${v}Sub`) }),
  );
const head = key =>
  h(
    'div',
    { class: 'bar' },
    btn('back', `‹ ${tl('back')}`, () => go('home')),
    h('h2', { text: tl(key) }),
  );
const modeName = id => (id ? tl(`mode.${id}`) : '');

const VIEWS = {
  home: () => [
    h(
      'div',
      { class: 'tiles' },
      tile('world', () => withNick(() => go('world'))),
      tile('create', () => withNick(() => go('create'))),
      tile('code', () => withNick(() => go('code'))),
      tile('screen', () => (location.href = '/siege/')),
    ),
    h(
      'div',
      { class: 'heroes' },
      h('h2', { text: tl('heroes') }),
      h(
        'ul',
        {},
        ...HEROES.map((n, i) =>
          h(
            'li',
            {},
            h('i', { style: `background-position:${(i / (HEROES.length - 1)) * 100}% 0` }),
            h('span', { text: n }),
          ),
        ),
      ),
    ),
    h(
      'div',
      { class: 'modes' },
      h('h2', { text: tl('modes') }),
      ...modes.map(m =>
        h('p', { class: `m-${m.id}` }, h('b', { text: modeName(m.id) }), h('span', { text: tl(`about.${m.id}`) })),
      ),
    ),
  ],
  world: () => [
    head('world'),
    h(
      'div',
      { class: 'rooms' },
      ...(rooms?.length
        ? rooms.map(r =>
            h(
              'div',
              { class: `room${r.playing ? ' playing' : ''}`, 'data-code': r.code },
              h(
                'div',
                { class: 'r-main' },
                h('b', { text: r.name }),
                h('small', { text: [modeName(r.mode), tl('level', { n: r.level })].filter(Boolean).join(' · ') }),
              ),
              h('span', { class: 'r-state', text: tl(r.playing ? 'playing' : 'waiting') }),
              h('span', { class: 'r-n', text: tl('players', { n: r.players, max: r.max }) }),
              btn('go', tl('enter'), () => enter(r.code)),
            ),
          )
        : [h('p', { class: 'note', text: rooms === false ? tl('offline') : rooms ? tl('empty') : '…' })]),
    ),
    h('p', { class: 'note', text: tl('only') }),
    btn('wide', tl('create'), () => go('create')),
  ],
  create: () => {
    const top = progress.top(form.mode);
    form.level = Math.min(form.level, top);
    const pick = (cls, on, f, ...kids) =>
      h('button', { class: `opt ${cls}${on ? ' on' : ''}`, type: 'button', onclick: f }, ...kids);
    const set = (k, v) => () => ((form[k] = v), draw());
    const name = h('input', { id: 'room-name', maxlength: String(ROOM_NAME_MAX), placeholder: tl('namePh') });
    name.value = form.name;
    name.addEventListener('input', () => (form.name = name.value));
    const pin = h('input', { id: 'room-pin', maxlength: '8', inputmode: 'numeric', autocomplete: 'off' });
    pin.value = form.pin;
    pin.addEventListener('input', () => (form.pin = pin.value = pin.value.replace(/\D/g, '')));
    return [
      head('create'),
      h('label', { for: 'room-name', text: tl('name') }),
      name,
      h('label', { text: tl('who') }),
      h(
        'div',
        { class: 'row' },
        pick(
          'pub',
          form.public,
          set('public', true),
          h('b', { text: tl('public') }),
          h('small', { text: tl('publicSub') }),
        ),
        pick(
          'priv',
          !form.public,
          set('public', false),
          h('b', { text: `🔒 ${tl('private')}` }),
          h('small', { text: tl('privateSub') }),
        ),
      ),
      ...(form.public
        ? []
        : [h('label', { for: 'room-pin', text: tl('pin') }), pin, h('p', { class: 'note', text: tl('pinHint') })]),
      h('label', { text: tl('mode') }),
      h(
        'div',
        { class: 'row' },
        ...modes.map(m => pick('mode', form.mode === m.id, set('mode', m.id), h('b', { text: modeName(m.id) }))),
      ),
      h('label', { text: `${tl('difficulty')}: ${form.level} · ${levels[form.level - 1].name}` }),
      h(
        'div',
        { class: 'nums' },
        ...levels.map(l =>
          h('button', {
            class: `opt lv${l.n === form.level ? ' on' : ''}`,
            type: 'button',
            text: String(l.n),
            onclick: set('level', l.n),
            ...(l.n > top ? { disabled: '', title: tl('locked') } : {}),
          }),
        ),
      ),
      h('label', { text: tl('max') }),
      h(
        'div',
        { class: 'nums' },
        ...[2, 3, 4, 5, 6, 7, 8].map(n => pick('max', form.max === n, set('max', n), h('b', { text: String(n) }))),
      ),
      h('p', { class: 'note', text: tl('hostNote') }),
      btn('wide go', tl('go'), create),
    ];
  },
  code: () => {
    const inp = h('input', { id: 'code', maxlength: '4', autocapitalize: 'characters', autocomplete: 'off' });
    const ok = () => {
      const code = parseRoomCode(inp.value);
      if (code) return enter(code);
      err = tl('codeBad');
      msg.textContent = err;
    };
    inp.addEventListener('keydown', e => e.key === 'Enter' && ok());
    return [head('code'), h('label', { for: 'code', text: tl('roomCode') }), inp, btn('wide go', tl('enter'), ok)];
  },
};

function create() {
  const pin = form.public ? null : cleanPin(form.pin);
  if (!form.public && form.pin && !pin) {
    err = tl('pinBad');
    return draw();
  }
  withNick(() => {
    putNewGame({ ...form, name: cleanRoomName(form.name) || cleanRoomName(nick), pin, pad: touch() });
    location.href = '/siege/';
  });
}

// naslov: jedan red na sirokom ekranu, dva na telefonu (CSS bira); citac ekrana cita tekst
const title = h('h1', { class: 'logo' });
title.innerHTML = `<span class="sr">Bunar Saga</span><span class="one">${logoSvg(['BUNAR SAGA'], 'l1')}</span><span class="two">${logoSvg(['BUNAR', 'SAGA'], 'l2')}</span>`;
const msg = h('p', { class: 'err', role: 'alert' });
function draw() {
  document.documentElement.lang = getLang();
  document.title = tl('title');
  document.body.dataset.view = view;
  nickIn.placeholder = tl('nick');
  nickIn.title = tl('nickHint');
  msg.textContent = err;
  app.replaceChildren(
    h('header', {}, title, h('p', { text: tl('sub') })),
    h(
      'section',
      { class: 'nick' },
      h('label', { for: 'nick', text: tl('nick') }),
      nickIn,
      btn('lang', getLang().toUpperCase(), () => setLang(LANGS[(LANGS.indexOf(getLang()) + 1) % LANGS.length])),
    ),
    msg,
    h('section', { class: `view v-${view}` }, ...VIEWS[view]()),
  );
}
onLang(draw);
draw();
if (view === 'world') refresh();
mountTitle();
