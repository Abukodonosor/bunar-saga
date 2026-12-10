// Paneli za igraca na racunaru (tastatura + mis): prodavnica, torba sa 6 mesta i brzim napicima, izbor poboljsanja
// na nivou. Crtaju se samo kad racunar igra; podaci dolaze iz viewFor(s, 'host'), a akcije idu istim porukama kao
// sa telefona (send -> parsePhoneMsg -> simulacija), pa domacin ostaje jedini autoritet.
import { tx } from './lang.js';
import { el, esc, setHtml, setHidden, setClass } from './ui-dom.js';
import { shopsOf, quickSlots, compact } from './ui-format.js';

const QUICK_KEYS = ['Digit5', 'Digit6'],
  CHOICE_KEYS = ['Digit7', 'Digit8', 'Digit9'];

export function createHostPanels({ root, map = null, send = () => {} }) {
  const shopEl = el('div', 'hp-shop panel-box'),
    invEl = el('div', 'hp-inv panel-box'),
    choiceEl = el('div', 'hp-choice panel-box');
  shopEl.hidden = invEl.hidden = choiceEl.hidden = true;
  root.append(shopEl, invEl, choiceEl);
  let view = null,
    shopOpen = false,
    shopId = undefined, // id kule koja je otvorena klikom (undefined = prva u dometu)
    invOpen = false;

  const act = e => {
    const b = e.target.closest('[data-act]');
    if (!b || !view) return;
    e.stopPropagation();
    const a = b.dataset.act;
    if (a === 'buy') send({ k: 'buy', item: b.dataset.item, ...(b.dataset.shop ? { shop: b.dataset.shop } : {}) });
    if (a === 'use' || a === 'sell') send({ k: 'item', slot: +b.dataset.slot, act: a });
    if (a === 'choose') send({ k: 'choose', option: b.dataset.option });
    if (a === 'close') shopOpen = false;
  };
  for (const e of [shopEl, invEl, choiceEl]) e.addEventListener('click', act);

  function drawShop() {
    const shops = shopsOf(view),
      shop = shops.find(s => s.id === shopId && shopId !== undefined) ?? shops.find(s => s.near) ?? shops[0];
    setHidden(shopEl, !shopOpen || !shop);
    if (!shopOpen || !shop) return;
    const gold = view.hero.gold,
      near = shop.near;
    const items = shop.items
      .map(
        it =>
          `<button class="shop-item ${it.canAfford && near ? 'ok' : 'no'}" data-act="buy" data-item="${esc(it.id)}"${shop.id ? ` data-shop="${esc(shop.id)}"` : ''}${near ? '' : ' disabled'}>` +
          `<b>${esc(it.name)}</b><span class="cost">${compact(it.cost)}</span>` +
          `<small>${esc(it.desc ?? '')}</small>${it.owned ? `<em>${esc(tx('owned'))} ${it.owned}</em>` : ''}</button>`,
      )
      .join('');
    setHtml(
      shopEl,
      `<div class="ph"><b>${esc(shop.name || tx('shop'))}</b><span class="gold-chip">${compact(gold)}</span>` +
        `<button class="x" data-act="close">✕</button></div>` +
        (near ? '' : `<p class="far">${esc(tx('shopFar'))}</p>`) +
        `<div class="shop-grid">${items}</div><p class="keys">${esc(tx('close'))}</p>`,
    );
  }

  function drawInv() {
    setHidden(invEl, false);
    const quick = quickSlots(view);
    const slots = (view.inventory ?? []).slice(0, 6);
    while (slots.length < 6) slots.push(null);
    const cells = slots
      .map((it, i) => {
        const q = quick.indexOf(i),
          key = q >= 0 ? `<kbd>${q + 5}</kbd>` : '';
        if (!it) return `<div class="slot empty">${key}</div>`;
        const cd = it.cd > 0 ? `<i class="slot-cd">${Math.ceil(it.cd)}</i>` : '';
        const sell = invOpen ? `<button class="sell" data-act="sell" data-slot="${i}">${esc(tx('sell'))}</button>` : '';
        return (
          `<div class="slot ${it.usable ? 'usable' : ''} kind-${esc(it.kind)}" data-act="${it.usable ? 'use' : ''}" data-slot="${i}" title="${esc(it.desc ?? '')}">` +
          `<b>${esc(it.name)}</b>${it.n > 1 ? `<span class="n">${it.n}</span>` : ''}${cd}${key}${sell}</div>`
        );
      })
      .join('');
    setHtml(
      invEl,
      `<div class="ph"><b>${esc(tx('inventory'))}</b><span class="keys">${esc(tx('panelKeys'))}</span></div>` +
        `<div class="slots">${cells}</div>`,
    );
  }

  function drawChoice() {
    const c = view.choice;
    setHidden(choiceEl, !c);
    if (!c) return;
    setHtml(
      choiceEl,
      `<div class="ph"><b>${esc(tx('choose'))}</b><span class="lvl-chip">${esc(tx('levelShort'))}${c.level ?? ''}</span></div>` +
        `<div class="choices">${(c.options ?? [])
          .slice(0, 3)
          .map(
            (o, i) =>
              `<button class="choice" data-act="choose" data-option="${esc(o.id)}"><kbd>${i + 7}</kbd><b>${esc(o.name)}</b><small>${esc(o.desc ?? '')}</small></button>`,
          )
          .join('')}</div><p class="keys">${esc(tx('chooseHint'))}</p>`,
    );
  }

  const api = {
    // v = viewFor(s, hostId) ili null (racunar ne igra / nema junaka)
    update(v) {
      view = v;
      if (!v) {
        for (const e of [shopEl, invEl, choiceEl]) setHidden(e, true);
        return;
      }
      // prodavnica se zatvara sama kad se junak udalji (ENGINE.md 7.1), osim kad je otvorena klikom radi pregleda
      if (shopOpen && shopId === undefined && !shopsOf(v).some(s => s.near)) shopOpen = false;
      drawShop();
      drawInv();
      drawChoice();
    },
    // 'shop' | 'inv' | null (Esc) iz desktop.onPanel
    panel(name) {
      if (name === 'shop') ((shopOpen = !shopOpen), (shopId = undefined));
      else if (name === 'inv') invOpen = !invOpen;
      else shopOpen = invOpen = false;
      setClass(invEl, 'open', invOpen);
      if (view) api.update(view);
    },
    get shopOpen() {
      return shopOpen;
    },
    // klik na tlo { x, z }: ako je kod kule prodavnice, otvori bas nju i vrati true (klik je potrosen)
    groundClick(p) {
      const list = map?.shops ?? (map?.shop ? [{ id: null, ...map.shop }] : []);
      const hit = list.find(s => Math.hypot(s.x - p.x, s.z - p.z) <= Math.max(1.6, (s.r ?? 4) * 0.4));
      if (!hit) return false;
      shopOpen = true;
      shopId = hit.id ?? undefined;
      if (view) api.update(view);
      return true;
    },
    // mesto napitka za Space (desktop.potionSlot)
    potionSlot: () => quickSlots(view)[0] ?? null,
    // tasteri koje desktop ne koristi: 5/6 brzi predmeti, 7/8/9 izbor poboljsanja; vraca true ako je obradjen
    key(code) {
      if (!view) return false;
      const q = QUICK_KEYS.indexOf(code);
      if (q >= 0) {
        const slot = quickSlots(view)[q];
        if (Number.isInteger(slot)) send({ k: 'item', slot, act: 'use' });
        return true;
      }
      const c = CHOICE_KEYS.indexOf(code);
      if (c >= 0 && view.choice?.options?.[c]) {
        send({ k: 'choose', option: view.choice.options[c].id });
        return true;
      }
      return false;
    },
    reset() {
      shopOpen = invOpen = false;
      view = null;
      for (const e of [shopEl, invEl, choiceEl]) setHidden(e, true);
    },
    // posle promene jezika (tekstovi su u nizovima koji se porede, pa se sve prepise samo)
    relabel() {
      if (view) api.update(view);
    },
  };
  return api;
}
