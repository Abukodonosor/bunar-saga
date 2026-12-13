// Traka za gradnju kula (TD mod), ista na telefonu i na racunaru (docs/TD-REDIZAJN.md, odeljak 7): kategorije, kule
// izabrane kategorije, opis sa dometom i dugme, pa kula u blizini (unapredi ili izaberi granu, popravi, prodaj).
// Uska je i stoji gore, da palice i magije ostanu slobodne. Podaci: view.td (tdView) + `info(id)` = kula iz sadrzaja.
// tdModel je CIST (testira se u node-u); createTdPanel ga samo crta i salje poruke { k: 'build' | 'upgrade' | ... }.
export const TD_CATS = ['napad', 'magija', 'podrska', 'posebno'];
// taster za i-tu vrstu redom iz sadrzaja; kip (poslednji) ima svoj
export const TD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'K'];
const CODES = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'];
const TD_CODES = [...CODES, 'Minus', 'Equal', 'KeyK'];

const TEXT = {
  sr: {
    title: 'Kule',
    'cat.napad': 'Napad',
    'cat.magija': 'Magija',
    'cat.podrska': 'Podrška',
    'cat.posebno': 'Posebno',
    build: 'Gradi',
    range: 'domet',
    up: 'Unapredi',
    repair: 'Popravi',
    sell: 'Prodaj',
    level: 'nivo',
    choose: 'Izaberi granu:',
    broken: 'SRUŠENA',
    power: 'snaga',
    'why.far': 'Priđi bliže',
    'why.zone': 'Gradi uz put',
    'why.path': 'Na putu samo šiljci',
    'why.offPath': 'Šiljci idu na sam put',
    'why.owner': 'Tuđa soba',
    'why.occupied': 'Mesto je zauzeto',
    'why.blocks': 'Zatvorilo bi put do Bunara',
    'why.mob': 'Čudovište je na mestu',
    'why.bounds': 'Van mape',
    'why.noGold': 'Nema dovoljno zlata',
    'why.limit': 'Tim ima najviše kula',
    'why.limitType': 'Imaš najviše ovih kula',
    'why.heroLevel': 'Junak mora biti nivo {n}',
    'why.unsafe': 'Sačekaj: kulu upravo ruše',
  },
  en: {
    title: 'Towers',
    'cat.napad': 'Attack',
    'cat.magija': 'Magic',
    'cat.podrska': 'Support',
    'cat.posebno': 'Special',
    build: 'Build',
    range: 'range',
    up: 'Upgrade',
    repair: 'Repair',
    sell: 'Sell',
    level: 'level',
    choose: 'Pick a branch:',
    broken: 'BROKEN',
    power: 'power',
    'why.far': 'Come closer',
    'why.zone': 'Build next to a road',
    'why.path': 'Only spikes go on the road',
    'why.offPath': 'Spikes go on the road itself',
    'why.owner': "Another player's room",
    'why.occupied': 'The spot is taken',
    'why.blocks': 'Would close the path to the Well',
    'why.mob': 'A monster is standing there',
    'why.bounds': 'Outside the map',
    'why.noGold': 'Not enough gold',
    'why.limit': 'The team has the most towers',
    'why.limitType': 'You have the most of these',
    'why.heroLevel': 'Your hero must be level {n}',
    'why.unsafe': 'Wait: the tower is under attack',
  },
};
export const TD_TEXT = TEXT;
export const tdText = (lang, k, p = {}) =>
  (TEXT[lang]?.[k] ?? TEXT.sr[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => String(p[x] ?? ''));

// Sta se prikazuje: { head, cats, list, cur, here }. ui: { cat, pick }.
export function tdModel(td, gold, ui, info = () => null) {
  const all = td.types.map((t, i) => ({ ...t, key: TD_KEYS[i] ?? '', def: info(t.id) }));
  const cats = TD_CATS.filter(c => all.some(t => t.cat === c));
  const cur = all.find(t => t.id === ui.pick) ?? null;
  const cat = cats.includes(ui.cat) ? ui.cat : (cur?.cat ?? cats[0]);
  // razlog zasto ne moze: vrsta (broj, nivo junaka), pa zlato, pa mesto ispred junaka
  const why = cur && (cur.why ?? (gold < cur.cost ? 'noGold' : !td.spot ? 'far' : td.spot.ok ? null : td.spot.reason));
  return {
    count: td.cap ? `${td.towers}/${td.cap}` : String(td.towers ?? ''),
    cats: cats.map(c => ({ id: c, on: c === cat })),
    list: all.filter(t => t.cat === cat).map(t => ({ ...t, on: t.id === cur?.id })),
    cur: cur && {
      id: cur.id,
      name: cur.name,
      cost: cur.cost,
      desc: cur.def?.desc ?? '',
      range: cur.def?.levels?.[0]?.range ?? null,
      need: cur.def?.heroLevel ?? null,
      why,
    },
    here: td.here,
  };
}

const esc = s =>
  String(s ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

// opts: { send, info, lang: () => 'sr'|'en', keys (prikazi tastere), front (dugme „Gradi" ispred junaka), onClose }
export function createTdPanel({ send, info, lang = () => 'sr', keys = false, onClose = () => {} }) {
  const el = document.createElement('div');
  el.className = `tdp${keys ? ' keys' : ''}`;
  el.hidden = true;
  const ui = { cat: null, pick: null };
  let td = null,
    gold = 0,
    html = '',
    open = false;
  const t = (k, p) => tdText(lang(), k, p);

  function draw() {
    el.hidden = !open || !td;
    if (el.hidden) return;
    const m = tdModel(td, gold, ui, info),
      c = m.cur,
      h = m.here;
    const btn = (act, label, { off = false, cls = '', data = '' } = {}) =>
      `<button type="button" class="${cls}" data-td="${act}" ${data}${off ? ' disabled' : ''}>${label}</button>`;
    const next =
      `<div class="tdp-cats"><b><span>${esc(t('title'))} </span>${esc(m.count)}</b>` +
      m.cats
        .map(x => btn('cat', esc(t(`cat.${x.id}`)), { cls: x.on ? 'on' : '', data: `data-id="${x.id}"` }))
        .join('') +
      btn('close', '✕', { cls: 'x' }) +
      `</div><div class="tdp-list">` +
      m.list
        .map(x =>
          btn('pick', `${keys ? `<kbd>${esc(x.key)}</kbd>` : ''}<b>${esc(x.name)}</b><small>● ${x.cost}</small>`, {
            cls: `${x.on ? 'on' : ''} ${x.can ? '' : 'no'}`,
            data: `data-id="${esc(x.id)}"`,
          }),
        )
        .join('') +
      `</div>` +
      (c
        ? `<div class="tdp-cur"><span><b>${esc(c.name)}</b>${c.range ? ` · ${esc(t('range'))} ${c.range}` : ''}<small>${esc(c.desc)}</small></span>` +
          btn('build', c.why ? esc(t(`why.${c.why}`, { n: c.need })) : `${esc(t('build'))} ● ${c.cost}`, {
            off: !!c.why,
            cls: 'go',
          }) +
          `</div>`
        : '') +
      (h
        ? `<div class="tdp-here"><span><b>${esc(h.name)}</b> ${esc(t('level'))} ${h.level}/${h.max}` +
          `${h.broken ? ` · <i>${esc(t('broken'))}</i>` : ` · ${esc(t('power'))} ${h.power ?? 100}%`}</span>` +
          (h.repair !== null && h.repair !== undefined
            ? btn('repair', `${esc(t('repair'))} ● ${h.repair}`, { off: gold < h.repair, cls: 'fix' })
            : '') +
          (h.up !== null ? btn('up', `${esc(t('up'))} ● ${h.up}`, { off: gold < h.up, cls: 'go' }) : '') +
          (h.sell !== null ? btn('sell', `${esc(t('sell'))} +${h.sell}`, { cls: 'sell' }) : '') +
          (h.branches
            ? `<div class="tdp-br"><small>${esc(t('choose'))}</small>` +
              h.branches
                .map((b, i) =>
                  btn('branch', `<b>${esc(b.name)}</b> ● ${b.cost}<small>${esc(b.desc)}</small>`, {
                    off: gold < b.cost,
                    data: `data-id="${i}"`,
                  }),
                )
                .join('') +
              `</div>`
            : '') +
          `</div>`
        : '');
    if (next === html) return;
    // skrol trake ostaje gde je (novi pogled stize 10x u sekundi)
    const x = el.querySelector('.tdp-list')?.scrollLeft ?? 0;
    el.innerHTML = html = next;
    const list = el.querySelector('.tdp-list');
    if (list) list.scrollLeft = x;
  }

  function pick(id) {
    ui.pick = id;
    if (id) ui.cat = td?.types.find(x => x.id === id)?.cat ?? ui.cat;
    send({ k: 'tdPick', type: id });
    draw();
  }
  const api = {
    el,
    get open() {
      return open;
    },
    get pick() {
      return open ? ui.pick : null;
    },
    toggle(v = !open) {
      if (v === open) return;
      open = v;
      if (open) pick(ui.pick ?? td?.types.find(x => x.can)?.id ?? td?.types[0]?.id ?? null);
      else {
        send({ k: 'tdPick', type: null });
        onClose();
      }
      draw();
    },
    update(nextTd, nextGold = 0) {
      td = nextTd;
      gold = nextGold;
      if (!td && open) ((open = false), onClose());
      draw();
    },
    choose: pick,
    relabel() {
      html = '';
      draw();
    },
    // taster dok je traka otvorena: izbor vrste; true = potrosen (magije tada cekaju)
    key(code) {
      if (!open || !td) return false;
      const i = TD_CODES.indexOf(code);
      if (i < 0 || !td.types[i]) return false;
      pick(td.types[i].id);
      return true;
    },
    // racunar: klik na tlo gradi izabranu vrstu tacno tu; dok traje talas traka se zatvara, da 1-4 opet budu magije
    groundClick(p) {
      if (!open || !td || !ui.pick) return false;
      const n = td.size ?? 2;
      send({ k: 'build', type: ui.pick, cx: Math.round(p.x - n / 2), cz: Math.round(p.z - n / 2) });
      if (td.state === 'wave') api.toggle(false);
      return true;
    },
    reset() {
      open = false;
      td = null;
      html = '';
      Object.assign(ui, { cat: null, pick: null });
      el.hidden = true;
    },
  };
  // pointerdown: odmah, i ne pokrece palicu ispod; trake se i dalje skroluju prstom (izbor tek na podizanje)
  let from = null;
  el.addEventListener('pointerdown', e => {
    e.stopPropagation();
    from = { x: e.clientX, y: e.clientY };
  });
  el.addEventListener('click', e => {
    e.stopPropagation();
    if (from && e.clientX && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 14) return; // bilo je prevlacenje
    const b = e.target.closest('[data-td]');
    if (!b || b.disabled || !td) return;
    const id = b.dataset.id,
      h = td.here;
    switch (b.dataset.td) {
      case 'cat':
        ui.cat = id;
        return draw();
      case 'pick':
        return pick(id);
      case 'close':
        return api.toggle(false);
      case 'build':
        return send({ k: 'build', type: ui.pick });
      case 'up':
        return h && send({ k: 'upgrade', tower: h.id });
      case 'branch':
        return h && send({ k: 'upgrade', tower: h.id, branch: Number(id) });
      case 'repair':
        return h && send({ k: 'repair', tower: h.id });
      case 'sell':
        return h && send({ k: 'sell', tower: h.id });
    }
  });
  return api;
}
