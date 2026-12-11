// Paneli za igraca na racunaru (tastatura + mis): prodavnica, torba sa 6 mesta i brzim napicima, izbor poboljsanja
// na nivou. Crtaju se samo kad racunar igra; podaci dolaze iz viewFor(s, 'host'), a akcije idu istim porukama kao
// sa telefona (send -> parsePhoneMsg -> simulacija), pa domacin ostaje jedini autoritet.
// Ime, opis, retkost, ikonica i recept predmeta dolaze iz sadrzaja (pogled salje samo id, cenu i stanje).
// TD rezim: panel gradnje (H) sa vrstama kula; izabrana kula se gradi klikom na tlo ili ispred junaka, a kula u
// blizini se unapredjuje i prodaje (poruke build / upgrade / sell, iste kao sa telefona).
import { tx } from './lang.js';
import { el, esc, setHtml, setHidden, setClass } from './ui-dom.js';
import { shopsOf, quickSlots, compact } from './ui-format.js';
import { iconHtml } from '../engine/ui/icons.js';
import { itemCard, recipeTree, ownedCounts, usedIn } from '../engine/ui/items.js';
import { QUICK_LABELS } from '../engine/input/desktop.js';

// brza mesta (B/N) obradjuje desktop.js; ovde samo izbor poboljsanja
const CHOICE_KEYS = ['Digit7', 'Digit8', 'Digit9'];

// Stablo recepta kao ugnjezdena lista: deo koji junak ima je oznacen i ne siri se dalje.
function treeHtml(n) {
  const kids = n.parts.length ? `<ul>${n.parts.map(treeHtml).join('')}</ul>` : '';
  return (
    `<li class="${n.have ? 'have' : 'miss'}"><span class="part r-${esc(n.rarity)}">${iconHtml(n.icon, 32)}` +
    `<b>${esc(n.name)}</b>${n.have ? '<i class="ok">✓</i>' : ''}</span>${kids}</li>`
  );
}

// Kartica predmeta u ponudi (sadrzaj + stanje iz pogleda); bez sadrzaja ostaje ono sto je pogled poslao.
const offerCard = (content, it) => ({
  ...(itemCard(content, it.id) ?? {}),
  ...it,
  name: it.name ?? itemCard(content, it.id)?.name ?? it.id,
});

export function createHostPanels({ root, map = null, content = null, send = () => {} }) {
  const shopEl = el('div', 'hp-shop panel-box'),
    invEl = el('div', 'hp-inv panel-box'),
    choiceEl = el('div', 'hp-choice panel-box'),
    buildEl = el('div', 'hp-build panel-box');
  shopEl.hidden = invEl.hidden = choiceEl.hidden = buildEl.hidden = true;
  root.append(shopEl, invEl, choiceEl, buildEl);
  let buildOpen = false,
    pick = null; // izabrana vrsta kule za klik na tlo
  let view = null,
    shopOpen = false,
    shopId = undefined, // id kule koja je otvorena klikom ili karticom (undefined = prva u dometu)
    sel = null, // izabrani predmet u prodavnici (opis i recept desno)
    invOpen = false,
    wasNear = false; // junak je u proslom pogledu bio kod kule (zatvaranje tek kad se udalji)

  const buy = (item, shop) => send({ k: 'buy', item, ...(shop ? { shop } : {}) });
  const act = e => {
    const b = e.target.closest('[data-act]');
    if (!b || !view) return;
    e.stopPropagation();
    const a = b.dataset.act;
    if (a === 'buy' && !b.disabled) buy(b.dataset.item, b.dataset.shop);
    if (a === 'sel') sel = b.dataset.item;
    if (a === 'tab') ((shopId = b.dataset.shop), (sel = null));
    if (a === 'use' || a === 'sell') send({ k: 'item', slot: +b.dataset.slot, act: a });
    if (a === 'choose') send({ k: 'choose', option: b.dataset.option });
    if (a === 'close') shopOpen = false;
    if (a === 'tdPick') pick = pick === b.dataset.type ? null : b.dataset.type;
    if (a === 'tdHere' && !b.disabled && pick) send({ k: 'build', type: pick });
    if (a === 'tdUp' && !b.disabled) send({ k: 'upgrade', tower: b.dataset.tower });
    if (a === 'tdSell') send({ k: 'sell', tower: b.dataset.tower });
    if (a === 'tdClose') buildOpen = false;
    if (a === 'sel' || a === 'tab' || a === 'close' || a.startsWith('td')) api.update(view);
  };
  for (const e of [shopEl, invEl, choiceEl, buildEl]) e.addEventListener('click', act);
  // dvoklik na predmet = kupi; prelaz misem = pokazi opis (bez klika, citljivo sa kauca)
  shopEl.addEventListener('dblclick', e => {
    const b = e.target.closest('[data-act="sel"]');
    if (b && view && b.dataset.ok === '1') buy(b.dataset.item, b.dataset.shop);
  });
  shopEl.addEventListener('mouseover', e => {
    const b = e.target.closest('[data-act="sel"]');
    if (b && view && sel !== b.dataset.item) ((sel = b.dataset.item), drawShop());
  });

  // kula sa mape koja nije u dometu: ponuda iz sadrzaja samo za pregled (kupovina tek kad se pridje)
  function previewShop(id) {
    const m = (map?.shops ?? []).find(s => s.id === id),
      d = m && content?.shop?.(m.kind);
    if (!d) return null;
    return {
      id,
      kind: m.kind,
      name: d.name,
      near: false,
      items: d.items.map(i => ({ id: i, cost: content.item(i)?.cost ?? 0 })),
    };
  }

  function drawShop() {
    const shops = shopsOf(view);
    let shop = shopId !== undefined ? shops.find(s => s.id === shopId) : null;
    if (!shop && shopId !== undefined) shop = previewShop(shopId);
    shop ??= shops.find(s => s.near) ?? shops[0];
    setHidden(shopEl, !shopOpen || !shop);
    if (!shopOpen || !shop) return;
    const gold = view.hero?.gold ?? 0,
      near = shop.near,
      sid = shop.id ? ` data-shop="${esc(shop.id)}"` : '';
    const owned = ownedCounts(view.inventory);
    const cards = shop.items.map(it => {
      const c = offerCard(content, it);
      // stari oblik pogleda nema `ready`: recept je spreman kad su svi delovi u torbi
      if (c.recipe && c.ready === undefined)
        c.ready = !!recipeTree(content, c.id, new Map(owned))?.parts.every(x => x.have);
      return c;
    });
    const cur = cards.find(c => c.id === sel) ?? cards[0];
    const ok = c => near && c.canAfford !== false && gold >= (c.cost ?? 0) && (!c.recipe || c.ready !== false);
    const tiles = cards
      .map(c => {
        const extra = c.recipe ? `<i class="tag ${c.ready ? 'ready' : ''}">${c.ready ? '✓' : '⚒'}</i>` : '';
        const own = c.owned ? `<i class="tag own">${c.owned}</i>` : '';
        return (
          `<button class="shop-tile r-${esc(c.rarity ?? 'obican')} ${ok(c) ? 'ok' : 'no'} ${c.id === cur?.id ? 'sel' : ''}"` +
          ` data-act="sel" data-item="${esc(c.id)}"${sid} data-ok="${ok(c) ? 1 : 0}">` +
          `<span class="ic">${iconHtml(c.icon, 48)}${extra}${own}</span>` +
          `<b>${esc(c.name)}</b><span class="cost">${compact(c.cost)}</span></button>`
        );
      })
      .join('');
    const tabs =
      shops.length > 1
        ? `<div class="tabs">${shops
            .map(
              s =>
                `<button class="tab ${s.id === shop.id ? 'on' : ''}" data-act="tab" data-shop="${esc(s.id)}">${esc(s.name || tx('shop'))}</button>`,
            )
            .join('')}</div>`
        : '';
    setHtml(
      shopEl,
      `<div class="ph"><b>${esc(shop.name || tx('shop'))}</b><span class="gold-chip">${compact(gold)}</span>` +
        `<button class="x" data-act="close">✕</button></div>${tabs}` +
        (near ? '' : `<p class="far">${esc(tx('shopFar'))}</p>`) +
        `<div class="shop-grid" title="${esc(tx('shopKeys'))}">${tiles}</div>` +
        (cur ? detailHtml(cur, ok(cur), near, gold, sid) : ''),
    );
  }

  function detailHtml(c, can, near, gold, sid) {
    const rar = c.rarity ?? 'obican';
    let tree = '';
    if (c.recipe) {
      const t = recipeTree(content, c.id, ownedCounts(view.inventory));
      tree =
        `<div class="recipe"><small>${esc(tx('recipe'))}${c.cost ? ` · +${compact(c.cost)}` : ''}</small>` +
        `<ul class="tree">${(t?.parts ?? []).map(treeHtml).join('')}</ul></div>`;
    }
    const into = content
      ? usedIn(content, c.id)
          .map(id => itemCard(content, id))
          .filter(Boolean)
      : [];
    const partOf = into.length
      ? `<p class="part-of"><small>${esc(tx('partOf'))}:</small> ${into
          .map(x => `<span class="part r-${esc(x.rarity)}">${iconHtml(x.icon, 32)}<b>${esc(x.name)}</b></span>`)
          .join(' ')}</p>`
      : '';
    const why = !near
      ? tx('shopFar')
      : c.recipe && c.ready === false
        ? tx('missingParts')
        : gold < (c.cost ?? 0)
          ? tx('noGold')
          : '';
    const label = `${esc(c.recipe ? tx('combine') : tx('buy'))} · ${compact(c.cost)}`;
    return (
      `<div class="detail r-${esc(rar)}"><div class="d-head"><span class="ic big">${iconHtml(c.icon, 64)}</span>` +
      `<div class="d-title"><b class="nm">${esc(c.name)}</b><small class="rar">${esc(tx(`rarity.${rar}`))}` +
      `${c.book ? ` · ${esc(tx('bookTag'))}` : ''}${c.owned ? ` · ${esc(tx('owned'))} ${c.owned}` : ''}</small></div>` +
      `<button class="buy ${can ? 'ok' : 'no'}" data-act="buy" data-item="${esc(c.id)}"${sid}${can ? '' : ' disabled'}>` +
      `${can ? label : esc(why)}</button></div>` +
      `<p class="desc">${esc(c.desc ?? '')}</p>${tree}${partOf}</div>`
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
          key = q >= 0 && QUICK_LABELS[q] ? `<kbd>${QUICK_LABELS[q]}</kbd>` : '';
        if (!it) return `<div class="slot empty">${key}</div>`;
        const c = { ...(itemCard(content, it.id) ?? {}), ...it };
        const cd = it.cd > 0 ? `<i class="slot-cd">${Math.ceil(it.cd)}</i>` : '';
        const sell = invOpen ? `<button class="sell" data-act="sell" data-slot="${i}">${esc(tx('sell'))}</button>` : '';
        const icon = c.icon ? iconHtml(c.icon, 48) : `<b>${esc(c.name)}</b>`;
        return (
          `<div class="slot r-${esc(c.rarity ?? 'obican')} ${it.usable ? 'usable' : ''} kind-${esc(it.kind)}" data-act="${it.usable ? 'use' : ''}" data-slot="${i}" title="${esc(`${c.name}: ${c.desc ?? ''}`)}">` +
          `${icon}${it.n > 1 ? `<span class="n">${it.n}</span>` : ''}${cd}${key}${sell}</div>`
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

  // TD: vrste kula (izabrana svetli), mesto ispred junaka (ili zasto ne moze) i kula u blizini
  function drawBuild() {
    const td = view.td;
    setHidden(buildEl, !td || !buildOpen);
    if (!td || !buildOpen) return;
    if (pick && !td.types.some(t => t.id === pick)) pick = null;
    pick ??= td.types.find(t => t.can)?.id ?? td.types[0]?.id ?? null;
    const gold = view.hero.gold;
    const tiles = td.types
      .map(
        t =>
          `<button class="td-type ${t.id === pick ? 'on' : ''} ${t.can ? '' : 'no'}" data-act="tdPick" data-type="${esc(t.id)}">` +
          `<b>${esc(t.name)}</b><small>● ${compact(t.cost)}</small></button>`,
      )
      .join('');
    const cur = td.types.find(t => t.id === pick),
      sp = td.spot,
      why = !sp ? tx('why.far') : !sp.ok ? tx(`why.${sp.reason}`) : cur && gold < cur.cost ? tx('why.noGold') : '';
    const here = td.here;
    const hereHtml = here
      ? `<div class="td-here"><span>${esc(tx('towerHere', { name: here.name, lvl: here.level, max: here.max }))}</span>` +
        (here.up !== null
          ? `<button data-act="tdUp" data-tower="${esc(here.id)}"${gold < here.up ? ' disabled' : ''}>${esc(tx('upTower', { lvl: here.level + 1, cost: compact(here.up) }))}</button>`
          : `<small>${esc(tx('maxLevel'))}</small>`) +
        (here.sell !== null
          ? `<button class="sell" data-act="tdSell" data-tower="${esc(here.id)}">${esc(tx('sellTower', { gold: compact(here.sell) }))}</button>`
          : '') +
        `</div>`
      : '';
    setHtml(
      buildEl,
      `<div class="ph"><b>${esc(tx('build'))}</b><span class="keys">${esc(tx('buildKeys'))}</span>` +
        `<button class="x" data-act="tdClose">✕</button></div>` +
        `<div class="td-types">${tiles}</div>` +
        `<div class="td-row"><button class="buy ${why ? 'no' : 'ok'}" data-act="tdHere"${why ? ' disabled' : ''}>` +
        `${esc(why || tx('buildHere'))}</button>` +
        (cur ? `<small>${esc(tx('buildPick', { name: cur.name }))}</small>` : '') +
        `</div>${hereHtml}`,
    );
  }

  const api = {
    // v = viewFor(s, hostId) ili null (racunar ne igra / nema junaka)
    update(v) {
      view = v;
      if (!v) {
        for (const e of [shopEl, invEl, choiceEl, buildEl]) setHidden(e, true);
        return;
      }
      // prodavnica se zatvara sama kad se junak udalji (ENGINE.md 7.1), osim kad je otvorena klikom radi pregleda.
      // Samo na prelazu blizu -> daleko: B pritisnut pre nego sto stigne svez pogled ne zatvara je odmah.
      const near = shopsOf(v).some(s => s.near);
      if (shopOpen && shopId === undefined && wasNear && !near) shopOpen = false;
      wasNear = near;
      drawShop();
      drawInv();
      drawChoice();
      drawBuild();
    },
    // 'shop' | 'inv' | null (Esc) iz desktop.onPanel
    panel(name) {
      if (name === 'shop') ((shopOpen = !shopOpen), (shopId = undefined));
      else if (name === 'inv') invOpen = !invOpen;
      else if (name === 'build') buildOpen = !buildOpen;
      else shopOpen = invOpen = buildOpen = false;
      setClass(invEl, 'open', invOpen);
      if (view) api.update(view);
    },
    get shopOpen() {
      return shopOpen;
    },
    get buildOpen() {
      return buildOpen;
    },
    // klik na tlo { x, z }: TD panel gradnje otvoren = gradi izabranu kulu na tom mestu (klik je potrosen); inace
    // ako je kod kule prodavnice, otvori bas nju i vrati true
    groundClick(p) {
      if (buildOpen && view?.td && pick) {
        const n = view.td.size ?? 2;
        send({ k: 'build', type: pick, cx: Math.round(p.x - n / 2), cz: Math.round(p.z - n / 2) });
        return true;
      }
      const list = map?.shops ?? (map?.shop ? [{ id: null, ...map.shop }] : []);
      const hit = list.find(s => Math.hypot(s.x - p.x, s.z - p.z) <= Math.max(1.6, (s.r ?? 4) * 0.4));
      if (!hit) return false;
      shopOpen = true;
      shopId = hit.id ?? undefined;
      sel = null;
      if (view) api.update(view);
      return true;
    },
    // mesto i-tog brzog predmeta (desktop.quickSlot: B = 0, N = 1)
    quickSlot: i => quickSlots(view)[i] ?? null,
    // tasteri koje desktop ne koristi: 7/8/9 izbor poboljsanja; vraca true ako je obradjen
    key(code) {
      if (!view) return false;
      const c = CHOICE_KEYS.indexOf(code);
      if (c >= 0 && view.choice?.options?.[c]) {
        send({ k: 'choose', option: view.choice.options[c].id });
        return true;
      }
      return false;
    },
    reset() {
      shopOpen = invOpen = buildOpen = false;
      view = null;
      sel = null;
      pick = null;
      for (const e of [shopEl, invEl, choiceEl, buildEl]) setHidden(e, true);
    },
    // nova mapa (mod igre bira mapu): klik na kulu prodavnice gleda nju
    setMap(m) {
      map = m;
    },
    // posle promene jezika (tekstovi su u nizovima koji se porede, pa se sve prepise samo)
    relabel() {
      if (view) api.update(view);
    },
  };
  return api;
}
