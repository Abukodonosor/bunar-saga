// Telefon kontroler za hero siege: svi ekrani (ulaz, cekanje, izbor junaka, igra, kraj) i paneli (torba, radnja,
// glasanje, smrt). Ne zna za mrezu: dobija send(msg) i view sa domacina (ili lazni view u public/dev/pad.html).
// Sve sto se prikazuje prolazi kroz parseView i ide u DOM kao textContent.
import { parseView, QMAX } from '../engine/net/protocol.js';
import { bindSticks } from '../engine/input/sticks.js';
import { timedSender } from '../engine/input/sender.js';
import { parseRoomCode } from '../logic/net.js';
import { tr, toggleLang, onLang } from './i18n.js';
import { statLines, shopBlock, cdFrac, fmtSec, mapRect, qToPx, tapToWorld, nearestIndex } from './logic.js';

const SCREENS = ['join', 'wait', 'pick', 'play', 'end'];

function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v);
  }
  e.append(...kids.filter(x => x !== null && x !== undefined));
  return e;
}
// dugme koje reaguje na pointerdown (bez kasnjenja klika), ali ne pokrece palicu ispod
function press(el, f) {
  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    if (!el.disabled) f(e);
  });
  return el;
}

export function createPhoneUI(root, opts = {}) {
  const send = opts.send ?? (() => {});
  const buzz = p => {
    try {
      navigator.vibrate?.(p);
    } catch {
      /* bez vibracije */
    }
  };
  let view = parseView({ k: 'view' }),
    screen = null,
    panel = null, // 'inv' | 'shop' | null
    invSel = null,
    myVote = null,
    tapMark = null, // { qx, qz, t } trenutni odziv na tap mini-mape
    lastLvl = 0,
    wasDead = false,
    toastTimer = null;

  // ---------------- kostur
  const scr = Object.fromEntries(SCREENS.map(s => [s, h('section', { class: `scr scr-${s}`, hidden: '' })]));
  const langBtn = () => press(h('button', { class: 'lang small', text: tr('lang') }), () => toggleLang());
  const toast = h('div', { class: 'toast', hidden: '' });
  root.classList.add('phone');
  root.append(...Object.values(scr), toast);

  // ulaz
  const codeIn = h('input', {
    class: 'code',
    maxlength: '4',
    autocomplete: 'off',
    autocapitalize: 'characters',
    spellcheck: 'false',
    inputmode: 'text',
  });
  const joinErr = h('p', { class: 'err' });
  const doJoin = () => {
    const room = parseRoomCode(codeIn.value);
    if (!room) return (joinErr.textContent = tr('join.bad'));
    joinErr.textContent = '';
    opts.onJoin?.(room);
  };
  codeIn.addEventListener('keydown', e => e.key === 'Enter' && doJoin());
  scr.join.append(
    h(
      'div',
      { class: 'card join' },
      h('h1', { class: 'logo', 'data-t': 'join.title' }),
      h('label', { 'data-t': 'join.code' }),
      codeIn,
      h('button', { class: 'big go', 'data-t': 'join.btn', onclick: doJoin }),
      joinErr,
      langBtn(),
    ),
  );

  // cekanje
  const waitText = h('p', { class: 'wait-text' });
  scr.wait.append(h('div', { class: 'card' }, h('div', { class: 'spinner' }), waitText));

  // izbor junaka
  const heroGrid = h('div', { class: 'heroes' });
  const readyBtn = press(h('button', { class: 'big ready' }), () => {
    if (!view.pick) return showToast(tr('pick.none'));
    send({ k: 'ready', v: !view.ready });
    buzz(15);
  });
  const pickCount = h('p', { class: 'dim' });
  scr.pick.append(
    h('div', { class: 'pick-top' }, h('h1', { class: 'logo', 'data-t': 'pick.title' }), langBtn()),
    heroGrid,
    h('div', { class: 'pick-bottom' }, pickCount, readyBtn),
  );

  // ---------------- igra
  const layer = h('div', { class: 'sticks' });
  const hint = (cls, key) => h('div', { class: `hint ${cls}` }, h('b', { 'data-t': key }));
  const hintL = hint('hint-l', 'hud.move');
  const hintR = hint('hint-r', 'hud.aim');
  hintR.append(h('small', { 'data-t': 'hud.auto' }));
  layer.append(hintL, hintR);

  const slotChip = h('span', { class: 'chip slot' });
  const heroName = h('span', { class: 'hname' });
  const transChip = h('span', { class: 'chip trans', 'data-t': 'hud.transformed', hidden: '' });
  const bar = cls => {
    const fill = h('i');
    const label = h('span');
    return { el: h('div', { class: `bar ${cls}` }, fill, label), fill, label };
  };
  const hpBar = bar('hp');
  const xpBar = bar('xp');
  const goldEl = h('span', { class: 'gold' });
  const invBtn = press(h('button', { class: 'tb inv-btn', 'data-t': 'hud.inv' }), () => openPanel('inv'));
  const shopBtn = press(h('button', { class: 'tb shop-btn', 'data-t': 'hud.shop' }), () => openPanel('shop'));
  const top = h(
    'div',
    { class: 'top' },
    h('div', { class: 'who' }, slotChip, heroName, transChip),
    h('div', { class: 'bars' }, hpBar.el, xpBar.el),
    goldEl,
    invBtn,
    shopBtn,
    langBtn(),
  );

  // zakljucana meta
  const tgName = h('span', { class: 'tg-name' });
  const tgBar = bar('tg-hp');
  const tgOff = press(h('button', { class: 'tg-off', 'aria-label': 'unlock', text: '✕' }), () => {
    send({ k: 'target', id: null });
    tapMark = null;
    buzz(10);
  });
  const tgBox = h('div', { class: 'tgt' }, h('span', { class: 'tg-label' }), tgName, tgBar.el, tgOff);

  // mini-mapa
  const mapCv = h('canvas', { class: 'minimap' });
  const mapHint = h('div', { class: 'map-hint', 'data-t': 'hud.map' });
  const wellBar = bar('well');
  mapCv.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    const b = mapCv.getBoundingClientRect();
    const r = mapRect(b.width, b.height, view.map.w, view.map.h);
    const p = tapToWorld(e.clientX - b.left, e.clientY - b.top, r, view.map.w, view.map.h);
    if (!p) return;
    send({ k: 'target', tap: p });
    const qx = (p.x / view.map.w) * QMAX,
      qz = (p.z / view.map.h) * QMAX;
    const i = nearestIndex([...view.map.en, ...view.map.bo], qx, qz, 40);
    const pts = [...view.map.en, ...view.map.bo];
    tapMark = i >= 0 ? { qx: pts[2 * i], qz: pts[2 * i + 1], t: performance.now() } : null;
    buzz(10);
    drawMap();
  });
  const potionBtn = press(h('button', { class: 'potion' }), () => {
    if (view.potion === null) return;
    send({ k: 'item', slot: view.potion, act: 'use' });
    buzz(20);
  });
  const mid = h('div', { class: 'mid' }, tgBox, h('div', { class: 'map-wrap' }, mapCv, mapHint), wellBar.el, potionBtn);

  // magije
  const abilBtns = [0, 1, 2, 3].map(i => {
    const name = h('span', { class: 'aname' });
    const cd = h('span', { class: 'acd' });
    const lvl = h('span', { class: 'badge lvl' });
    const star = h('span', { class: 'badge star', text: '★', hidden: '' });
    const b = h(
      'button',
      { class: `abil a${i}${i === 3 ? ' ult' : ''}` },
      h('i', { class: 'sweep' }),
      name,
      cd,
      lvl,
      star,
    );
    press(b, () => {
      const msg = { k: 'cast', slot: i };
      const aim = sticksApi?.sticks.aim();
      if (aim) Object.assign(msg, aim); // magija ide tamo gde desna palica nisani
      send(msg);
      buzz(i === 3 ? [20, 30, 40] : 15);
      b.classList.add('flash');
      setTimeout(() => b.classList.remove('flash'), 150);
    });
    return { b, name, cd, lvl, star };
  });
  const abil = h('div', { class: 'abils' }, ...abilBtns.map(a => a.b));

  const hud = h('div', { class: 'hud' }, top, mid, abil);

  // torba
  const invGrid = h('div', { class: 'inv-grid' });
  const invCard = h('div', { class: 'item-card' });
  const invPanel = h(
    'div',
    { class: 'panel inv', hidden: '' },
    h('div', { class: 'ph' }, h('h2', { 'data-t': 'inv.title' }), h('span', { class: 'gold pgold' }), closeBtn()),
    h('div', { class: 'pbody' }, invGrid, invCard),
  );
  // radnja
  const shopFar = h('p', { class: 'far', 'data-t': 'shop.far' });
  const shopList = h('div', { class: 'shop-list' });
  const shopPanel = h(
    'div',
    { class: 'panel shop', hidden: '' },
    h('div', { class: 'ph' }, h('h2', { 'data-t': 'shop.title' }), h('span', { class: 'gold pgold' }), closeBtn()),
    shopFar,
    shopList,
  );
  // glasanje
  const voteLeft = h('span', { class: 'vote-left' });
  const voteOpts = h('div', { class: 'vote-opts' });
  const voteOv = h(
    'div',
    { class: 'ov vote', hidden: '' },
    h('div', { class: 'vh' }, h('h2', { 'data-t': 'vote.title' }), voteLeft),
    voteOpts,
  );
  // smrt
  const deadText = h('p');
  const deadOv = h('div', { class: 'ov dead', hidden: '' }, h('h2', { 'data-t': 'dead.title' }), deadText);

  scr.play.append(layer, hud, deadOv, invPanel, shopPanel, voteOv);

  // kraj
  const endTitle = h('h1', { class: 'logo' });
  scr.end.append(h('div', { class: 'card' }, endTitle, h('p', { class: 'dim', 'data-t': 'end.wait' })));

  function closeBtn() {
    return press(h('button', { class: 'close', text: '✕', 'aria-label': 'close' }), () => openPanel(null));
  }

  // ---------------- palice
  const input = timedSender(m => send(m));
  let sticksApi = null;
  const ensureSticks = () => {
    if (sticksApi || scr.play.hidden) return;
    sticksApi = bindSticks(layer, {
      onInput: out => {
        input.update(out);
        const s = sticksApi?.sticks.snapshot();
        hintL.hidden = !!s?.left.on;
        hintR.hidden = !!s?.right.on;
      },
    });
  };

  // ---------------- prikaz
  function show(s) {
    if (screen === s) return;
    screen = s;
    for (const [k, el] of Object.entries(scr)) el.hidden = k !== s;
    if (s === 'play') requestAnimationFrame(() => (ensureSticks(), drawMap()));
    else if (sticksApi) {
      sticksApi.sticks.cancelAll();
      input.update({ mx: 0, my: 0 });
    }
  }
  function applyText() {
    root.querySelectorAll('[data-t]').forEach(el => (el.textContent = tr(el.dataset.t)));
    root.querySelectorAll('.lang').forEach(el => (el.textContent = tr('lang')));
  }
  function showToast(text) {
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast.hidden = true), 2200);
  }
  const setBar = (b, v, max, text) => {
    b.fill.style.width = `${Math.round((100 * v) / max)}%`;
    b.label.textContent = text;
  };

  function openPanel(p) {
    panel = panel === p ? null : p;
    if (panel !== 'inv') invSel = null;
    render();
  }

  function renderPick() {
    heroGrid.replaceChildren(
      ...view.heroes.map(hr =>
        press(
          h(
            'button',
            { class: `hero${view.pick === hr.id ? ' sel' : ''}`, style: `--hc:${hr.color ?? '#3a6fd8'}` },
            h('i', { class: 'hero-dot' }),
            h('b', { text: hr.name }),
            h('small', { text: hr.role }),
          ),
          () => {
            send({ k: 'pick', hero: hr.id });
            buzz(10);
          },
        ),
      ),
    );
    readyBtn.textContent = view.ready ? `✓ ${tr('pick.ready')}` : tr('pick.notReady');
    readyBtn.classList.toggle('on', view.ready);
    pickCount.textContent = view.total ? tr('pick.count', { n: view.count, total: view.total }) : '';
  }

  function renderHud() {
    const hr = view.hero;
    slotChip.textContent = view.slot ? `P${view.slot}` : '';
    slotChip.hidden = !view.slot;
    slotChip.style.background = view.color;
    heroName.textContent = hr.name;
    transChip.hidden = !hr.transformed;
    setBar(hpBar, hr.hp, hr.maxHp, `${Math.ceil(hr.hp)}/${Math.ceil(hr.maxHp)}`);
    hpBar.el.classList.toggle('low', hr.hp / hr.maxHp < 0.3);
    setBar(xpBar, hr.xp, hr.xpMax, tr('hud.lv', { n: hr.lvl }));
    root.querySelectorAll('.gold').forEach(g => (g.textContent = `● ${hr.gold}`));
    shopBtn.classList.toggle('near', view.shop.near);
    // meta
    const tg = view.target;
    tgBox.classList.toggle('locked', !!tg);
    tgBox.querySelector('.tg-label').textContent = tg ? tr('target.title') : tr('target.auto');
    tgName.textContent = tg ? tg.name : tapMark ? tr('target.sent') : '';
    tgBar.el.hidden = !tg;
    tgOff.hidden = !tg;
    if (tg) setBar(tgBar, tg.hp, tg.maxHp, '');
    if (tg) tapMark = null;
    setBar(
      wellBar,
      view.well.hp,
      view.well.maxHp,
      `${tr('hud.well')} ${Math.round((100 * view.well.hp) / view.well.maxHp)}%`,
    );
    // napitak
    const pot = view.potion === null ? null : view.inv[view.potion];
    potionBtn.disabled = !pot;
    potionBtn.textContent = pot ? `${tr('hud.potion')} ${tr('inv.count', { n: pot.n })}` : tr('hud.potion');
    // magije
    view.abil.forEach((a, i) => {
      const u = abilBtns[i];
      const f = cdFrac(a);
      u.b.style.setProperty('--p', f);
      u.b.classList.toggle('cooling', f > 0);
      u.b.disabled = !a.on;
      u.name.textContent = a.name || (i === 3 ? tr('abil.ult') : `${i + 1}`);
      u.cd.textContent = a.cd > 0 ? fmtSec(a.cd) : '';
      u.lvl.textContent = a.lvl ? String(a.lvl) : '';
      u.lvl.hidden = !a.lvl;
      u.star.hidden = !hr.transformed;
    });
    // smrt
    deadOv.hidden = !hr.dead;
    scr.play.classList.toggle('is-dead', hr.dead);
    deadText.textContent = tr('dead.respawn', { s: Math.ceil(hr.respawn) });
    if (hr.dead && !wasDead) buzz([80, 40, 80]);
    wasDead = hr.dead;
    if (lastLvl && hr.lvl > lastLvl) buzz([30, 30, 30]);
    lastLvl = hr.lvl;
  }

  function itemCard(it, slot) {
    if (!it) return [h('p', { class: 'dim', 'data-t': 'inv.empty', text: tr('inv.empty') })];
    const lines = statLines(it.stats, tr);
    const parts = [
      h('h3', { text: it.n > 1 ? `${it.name} ${tr('inv.count', { n: it.n })}` : it.name }),
      it.desc ? h('p', { class: 'desc', text: it.desc }) : null,
      lines.length ? h('p', { class: 'gives', text: tr('inv.gives') }) : null,
      lines.length ? h('ul', {}, ...lines.map(l => h('li', { text: l }))) : null,
      it.use ? h('p', { class: 'dim', text: tr('inv.active') }) : null,
      h(
        'div',
        { class: 'row' },
        it.use
          ? press(h('button', { class: 'go', text: tr('inv.use') }), () => {
              send({ k: 'item', slot, act: 'use' });
              buzz(20);
            })
          : null,
        press(h('button', { class: 'sell', text: tr('inv.sell', { gold: it.sell }) }), () => {
          send({ k: 'item', slot, act: 'sell' });
          invSel = null;
          buzz(20);
        }),
      ),
    ];
    return parts.filter(Boolean);
  }

  function renderInv() {
    invGrid.replaceChildren(
      ...view.inv.map((it, i) =>
        press(
          h(
            'button',
            { class: `slot-btn${it ? '' : ' empty'}${invSel === i ? ' sel' : ''}` },
            h('b', { text: it ? it.name : '·' }),
            it && it.n > 1 ? h('small', { text: tr('inv.count', { n: it.n }) }) : null,
          ),
          () => ((invSel = i), render()),
        ),
      ),
    );
    if (invSel !== null && !view.inv[invSel]) invSel = null;
    invCard.replaceChildren(
      ...(invSel === null
        ? [h('p', { class: 'dim', text: tr('inv.title') + ': ' + view.inv.filter(Boolean).length + '/6' })]
        : itemCard(view.inv[invSel], invSel)),
    );
  }

  function renderShop() {
    shopFar.hidden = view.shop.near;
    const row = it => {
      const block = shopBlock(it, view);
      const why = block && block !== 'far' ? tr(`shop.${block}`) : '';
      return h(
        'div',
        { class: `shop-row${block ? ' off' : ''}${it.book ? ' book' : ''}` },
        h(
          'div',
          { class: 'si' },
          h('b', { text: it.name }),
          h('span', { class: 'st', text: statLines(it.stats, tr).join(', ') }),
          it.desc ? h('small', { text: it.desc }) : null,
          why ? h('em', { text: why }) : null,
        ),
        press(h('button', { class: 'buy', text: `● ${it.cost}`, ...(block ? { disabled: '' } : {}) }), () => {
          send({ k: 'buy', item: it.id });
          buzz(20);
        }),
      );
    };
    // dve kolone (predmeti | knjige): i sa punom torbom knjige se vide bez skrolovanja
    const col = (key, list) =>
      list.length ? h('div', { class: 'shop-col' }, h('h3', { text: tr(key) }), ...list.map(row)) : null;
    shopList.replaceChildren(
      ...[
        col(
          'shop.items',
          view.shop.items.filter(i => !i.book),
        ),
        col(
          'shop.books',
          view.shop.items.filter(i => i.book),
        ),
      ].filter(Boolean),
    );
  }

  function renderVote() {
    const v = view.vote;
    voteOv.hidden = !v;
    if (!v) return (myVote = null);
    const mine = v.mine ?? myVote;
    voteLeft.textContent = tr('vote.left', { s: Math.ceil(v.left) });
    voteOpts.replaceChildren(
      ...v.opts.map((o, i) =>
        press(
          h(
            'button',
            { class: `vote-opt${mine === i ? ' mine' : ''}` },
            h('b', { text: o.name }),
            h('span', { text: o.desc }),
            h('small', { text: tr('vote.votes', { n: v.counts[i] }) }),
            mine === i ? h('em', { text: tr('vote.mine') }) : null,
          ),
          () => {
            myVote = i;
            send({ k: 'vote', option: i });
            buzz(10);
            renderVote();
          },
        ),
      ),
    );
  }

  // mini-mapa: pikseli kao kockice, tamne konture (stil Adventure Pack-a)
  function drawMap() {
    if (screen !== 'play') return;
    const b = mapCv.getBoundingClientRect();
    if (!b.width) return;
    const dpr = Math.min(3, devicePixelRatio || 1);
    const cw = Math.round(b.width * dpr),
      ch = Math.round(b.height * dpr);
    if (mapCv.width !== cw || mapCv.height !== ch) [mapCv.width, mapCv.height] = [cw, ch];
    const g = mapCv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, b.width, b.height);
    const m = view.map;
    const r = mapRect(b.width, b.height, m.w, m.h);
    g.fillStyle = '#2f5d3a';
    g.fillRect(r.x0, r.y0, r.dw, r.dh);
    g.strokeStyle = '#ffffff14';
    g.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
      const x = Math.round(r.x0 + (r.dw * i) / 8) + 0.5,
        y = Math.round(r.y0 + (r.dh * i) / 8) + 0.5;
      g.beginPath();
      g.moveTo(x, r.y0);
      g.lineTo(x, r.y0 + r.dh);
      g.moveTo(r.x0, y);
      g.lineTo(r.x0 + r.dw, y);
      g.stroke();
    }
    const u = Math.max(3, Math.round(Math.min(r.dw, r.dh) / 60)); // velicina "piksela" mape
    const P = (pts, i) => qToPx(pts[i], pts[i + 1], r);
    const INK = '#0b0e1c';
    const dot = (p, i, size, fill) => {
      const [x, y] = P(p, i);
      g.fillStyle = INK;
      g.fillRect(Math.round(x - size / 2) - 1, Math.round(y - size / 2) - 1, size + 2, size + 2);
      g.fillStyle = fill;
      g.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size);
    };
    const all = (pts, size, fill) => {
      for (let i = 0; i + 1 < pts.length; i += 2) dot(pts, i, size, fill);
    };
    // oblici: svaka vrsta ima svoj oblik, ne samo boju (citljivo i za daltoniste i na suncu)
    const shape = (x, y, size, fill, path) => {
      g.beginPath();
      path(x, y, size / 2);
      g.lineWidth = 2;
      g.strokeStyle = INK;
      g.fillStyle = fill;
      g.fill();
      g.stroke();
    };
    const circle = (x, y, h) => g.arc(x, y, h, 0, Math.PI * 2);
    const diamond = (x, y, h) => (g.moveTo(x, y - h), g.lineTo(x + h, y), g.lineTo(x, y + h), g.lineTo(x - h, y));
    const tri = (x, y, h) => (g.moveTo(x, y - h), g.lineTo(x + h, y + h * 0.8), g.lineTo(x - h, y + h * 0.8));
    const each = (pts, f, step = 2) => {
      for (let i = 0; i + step - 1 < pts.length; i += step) f(...P(pts, i), i);
    };
    const rects = (pts, stroke, fill, lw) => {
      for (let i = 0; i + 3 < pts.length; i += 4) {
        const [x0, y0] = P(pts, i),
          [x1, y1] = P(pts, i + 2);
        if (fill) ((g.fillStyle = fill), g.fillRect(x0, y0, x1 - x0, y1 - y0));
        g.strokeStyle = stroke;
        g.lineWidth = lw;
        g.strokeRect(x0, y0, x1 - x0, y1 - y0);
      }
    };
    const v2 = m.ac.length || m.br.length || m.bs.length || m.ga.length || m.gb.length || m.cs.length;
    // staze: od svake kasarne (zive ili srusene) ka bunaru, da se vidi odakle horda dolazi
    if (m.well) {
      const [wx, wy] = P(m.well, 0);
      g.strokeStyle = '#f0d79a40';
      g.lineWidth = Math.max(2, u);
      g.lineCap = 'round';
      g.beginPath();
      each([...m.br, ...m.rn], (x, y) => (g.moveTo(x, y), g.lineTo(wx, wy)));
      g.stroke();
    }
    rects(m.ar, '#c08cf088', '#c08cf01a', 2); // arene
    rects(m.rm, '#ffffff55', '#ffffff0d', 1); // sobe dogadjaja
    rects(m.cs, '#e6dcc4', '#e6dcc422', 3); // zamak
    // kapije: zelena ziva, crvena srusena (kvadrat na zidini)
    all(m.ga, u * 2, '#4ee06a');
    all(m.gb, u * 2, '#ff3b30');
    if (m.well) {
      const [x, y] = P(m.well, 0);
      shape(x, y, u * 3.2, '#5ac8ff', circle);
    }
    if (m.shop && !m.sh.length) dot(m.shop, 0, u * 2, '#ffd23f');
    each(m.sh, (x, y) => shape(x, y, u * 2.2, '#ffd23f', circle));
    // nase kule: plavi kvadrat sa nivoom (tackice), srusena siva
    each(
      m.tw,
      (x, y, i) => {
        const lv = m.tw[i + 2];
        g.fillStyle = INK;
        g.fillRect(x - u - 1, y - u - 1, u * 2 + 2, u * 2 + 2);
        g.fillStyle = lv ? '#3a8dff' : '#5d6270';
        g.fillRect(x - u, y - u, u * 2, u * 2);
        g.fillStyle = '#ffffff';
        for (let k = 0; k < lv; k++) g.fillRect(x - u + 1 + k * Math.max(2, (u * 2) / 3), y - u - 3, 2, 2);
      },
      3,
    );
    // neprijateljske zgrade: kasarna = tamnocrven kvadrat, ledena kula = cijan trougao, srusene = sivi X
    all(m.br, u * 2 + 1, '#a02035');
    each(m.ic, (x, y) => shape(x, y, u * 2.6, '#8ff0ff', tri));
    g.strokeStyle = '#8a8f98';
    g.lineWidth = 2;
    each(m.rn, (x, y) => {
      g.beginPath();
      g.moveTo(x - u, y - u);
      g.lineTo(x + u, y + u);
      g.moveTo(x + u, y - u);
      g.lineTo(x - u, y + u);
      g.stroke();
    });
    all(m.en, u, '#ff5a4e'); // horda
    if (v2) each(m.bs, (x, y) => shape(x, y, u * 3.4, '#c040ff', diamond));
    else all(m.bo, u * 2, '#c08cf0');
    // saveznici u svojim bojama, ja najveci sa belim prstenom
    each(m.al, (x, y, i) => shape(x, y, u * 2, m.ac[i / 2] ?? '#e8eefc', circle));
    if (m.me) {
      const [x, y] = P(m.me, 0);
      g.beginPath();
      g.arc(x, y, u * 2.2, 0, Math.PI * 2);
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2;
      g.stroke();
      shape(x, y, u * 2.6, view.color, circle);
    }
    const ring = (qx, qz, color) => {
      const [x, y] = qToPx(qx, qz, r);
      g.strokeStyle = '#0b0e1c';
      g.lineWidth = 4;
      g.strokeRect(x - u * 2.5, y - u * 2.5, u * 5, u * 5);
      g.strokeStyle = color;
      g.lineWidth = 2;
      g.strokeRect(x - u * 2.5, y - u * 2.5, u * 5, u * 5);
    };
    if (m.tg) ring(m.tg[0], m.tg[1], '#ffd23f');
    else if (tapMark && performance.now() - tapMark.t < 1500) ring(tapMark.qx, tapMark.qz, '#ffffff');
    g.strokeStyle = '#0b0e1c';
    g.lineWidth = 3;
    g.strokeRect(r.x0 + 1.5, r.y0 + 1.5, r.dw - 3, r.dh - 3);
  }

  function render() {
    applyText();
    if (screen === 'pick') renderPick();
    if (screen !== 'play') return;
    renderHud();
    invPanel.hidden = panel !== 'inv';
    shopPanel.hidden = panel !== 'shop';
    if (panel === 'inv') renderInv();
    if (panel === 'shop') renderShop();
    renderVote();
    drawMap();
  }

  function setView(raw) {
    const v = parseView(raw);
    if (!v) return false;
    const prevMsg = view.msg;
    view = v;
    if (v.msg && v.msg !== prevMsg) showToast(v.msg);
    show(
      v.phase === 'pick'
        ? 'pick'
        : v.phase === 'play'
          ? 'play'
          : v.phase === 'won' || v.phase === 'lost'
            ? 'end'
            : 'wait',
    );
    if (screen === 'wait') waitText.textContent = tr('wait.host');
    if (screen === 'end') endTitle.textContent = tr(v.phase === 'won' ? 'end.won' : 'end.lost');
    render();
    return true;
  }

  onLang(() => {
    render();
    if (screen === 'end') endTitle.textContent = tr(view.phase === 'won' ? 'end.won' : 'end.lost');
  });
  addEventListener('resize', () => drawMap());
  applyText();

  return {
    setView,
    showJoin(err = '') {
      joinErr.textContent = err;
      show('join');
    },
    showWait(key) {
      waitText.textContent = tr(key);
      show('wait');
    },
    setCode(code) {
      codeIn.value = code ?? '';
    },
    openPanel: p => ((panel = null), openPanel(p)),
    selectItem: i => ((invSel = i), render()),
    resendInput: () => input.resend(),
    get view() {
      return view;
    },
    // za testove u browseru: pomeraj palica bez DOM-a
    get sticks() {
      return sticksApi?.sticks ?? null;
    },
  };
}
