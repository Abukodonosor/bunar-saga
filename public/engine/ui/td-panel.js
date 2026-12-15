// Traka za gradnju kula (TD mod), ista na telefonu i na racunaru (docs/TD-REDIZAJN.md, odeljak 7): kategorije, kule
// izabrane kategorije, opis sa dometom i dugme, pa kula u blizini (unapredi ili izaberi granu, popravi, prodaj).
// Uska je i stoji gore, da palice i magije ostanu slobodne. Podaci: view.td (tdView) + `info(id)` = kula iz sadrzaja.
// tdModel je CIST (testira se u node-u); createTdPanel ga samo crta i salje poruke { k: 'build' | 'upgrade' | ... }.
export const TD_CATS = ['lavirint', 'napad', 'magija', 'podrska'];
// tasteri: 1-6 kula u otvorenoj kategoriji, 7 8 9 0 kategorija, Q put cudovista
export const TD_KEYS = ['1', '2', '3', '4', '5', '6'];
export const TD_CAT_KEYS = ['7', '8', '9', '0'];
export const PATH_KEY = 'KeyQ';

const TEXT = {
  sr: {
    title: 'Kule',
    'cat.napad': 'Napad',
    'cat.magija': 'Magija',
    'cat.podrska': 'Podrška',
    'cat.lavirint': 'Lavirint',
    walls: 'zidova',
    path: 'Put',
    shut: 'PUT ZATVOREN',
    target: 'napadaju: {name}',
    covers: 'pokriva {n} polja puta',
    grows: 'put +{n}',
    closes: 'Zatvara put! Čudovišta će rušiti ovu kulu.',
    build: 'Gradi',
    range: 'domet',
    up: 'Unapredi',
    repair: 'Popravi',
    sell: 'Prodaj',
    level: 'nivo',
    choose: 'Izaberi granu:',
    broken: 'SRUŠENA',
    power: 'snaga',
    'why.far': 'Predaleko od junaka (najviše {n} polja)',
    'why.well': 'Zabranjena zona oko Bunara',
    'why.gate': 'Ulaz čudovišta',
    'why.checkpoint': 'Kontrolna tačka',
    'why.terrain': 'Ne gradi se na vodi ni litici',
    'why.zone': 'Ovde se ne gradi',
    'why.occupied': 'Zauzeto',
    'why.mob': 'Čudovište je na mestu',
    'why.bounds': 'Van mape',
    'why.noGold': 'Nema zlata',
    'why.limit': 'Dostignut limit kula',
    'why.limitWall': 'Dostignut limit zidova',
    'why.limitType': 'Imaš najviše ovih kula',
    'why.heroLevel': 'Junak mora biti nivo {n}',
    'why.unsafe': 'Sačekaj: kulu upravo ruše',
  },
  en: {
    title: 'Towers',
    'cat.napad': 'Attack',
    'cat.magija': 'Magic',
    'cat.podrska': 'Support',
    'cat.lavirint': 'Maze',
    walls: 'walls',
    path: 'Path',
    shut: 'PATH CLOSED',
    target: 'they attack: {name}',
    covers: 'covers {n} path tiles',
    grows: 'path +{n}',
    closes: 'Closes the path! Monsters will break this tower.',
    build: 'Build',
    range: 'range',
    up: 'Upgrade',
    repair: 'Repair',
    sell: 'Sell',
    level: 'level',
    choose: 'Pick a branch:',
    broken: 'BROKEN',
    power: 'power',
    'why.far': 'Too far from your hero (max {n} tiles)',
    'why.well': 'No building next to the Well',
    'why.gate': 'Monster entrance',
    'why.checkpoint': 'Checkpoint',
    'why.terrain': 'Not on water or cliffs',
    'why.zone': 'No building here',
    'why.occupied': 'Taken',
    'why.mob': 'A monster is standing there',
    'why.bounds': 'Outside the map',
    'why.noGold': 'Not enough gold',
    'why.limit': 'Tower limit reached',
    'why.limitWall': 'Wall limit reached',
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
  const all = td.types.map(t => ({ ...t, def: info(t.id) }));
  const cats = TD_CATS.filter(c => all.some(t => t.cat === c));
  const cur = all.find(t => t.id === ui.pick) ?? null;
  const cat = cats.includes(ui.cat) ? ui.cat : (cur?.cat ?? cats[0]);
  // razlog zasto ne moze: vrsta (broj, nivo junaka), pa zlato, pa mesto ispred junaka
  const why = cur && (cur.why ?? (gold < cur.cost ? 'noGold' : !td.spot ? 'far' : td.spot.ok ? null : td.spot.reason));
  return {
    count: td.cap ? `${td.towers}/${td.cap}` : String(td.towers ?? ''),
    walls: td.wallCap ? `${td.walls}/${td.wallCap}` : '',
    // duzina najkraceg puta i koliko je lavirint produzio; zatvoren put ima prednost
    path: td.path && { ...td.path, target: td.path.lanes?.find(l => !l.open)?.target?.name ?? null },
    cats: cats.map((c, i) => ({ id: c, on: c === cat, key: TD_CAT_KEYS[i] })),
    list: all.filter(t => t.cat === cat).map((t, i) => ({ ...t, key: TD_KEYS[i] ?? '', on: t.id === cur?.id })),
    cur: cur && {
      id: cur.id,
      name: cur.name,
      cost: cur.cost,
      desc: cur.def?.desc ?? '',
      range: cur.def?.wall ? null : (cur.def?.levels?.[0]?.range ?? null),
      cover: td.spot?.ok ? td.spot.cover : 0,
      grow: td.spot?.ok ? td.spot.grow : 0,
      closes: !!td.spot?.ok && !cur.def?.trap && !!td.spot.closes,
      // broj u razlogu: nivo junaka, ili domet gradnje (3,5 polja) kad je mesto predaleko
      need: why === 'far' ? (td.reach ?? 3.5) : (cur.def?.heroLevel ?? null),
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
    const num = v => (typeof v === 'number' && lang() === 'sr' ? String(v).replace('.', ',') : v);
    const next =
      `<div class="tdp-top"><b>${esc(t('title'))} ${esc(m.count)}</b><small>${esc(t('walls'))} ${esc(m.walls)}</small>` +
      (m.path
        ? btn(
            'path',
            `${keys ? '<kbd>Q</kbd>' : ''}${
              m.path.closed
                ? `${esc(t('shut'))}${m.path.target ? `<small>${esc(t('target', { name: m.path.target }))}</small>` : ''}`
                : `${esc(t('path'))} ${m.path.len} (+${m.path.grow})`
            }`,
            { cls: `path ${m.path.on ? 'on' : ''} ${m.path.closed ? 'shut' : ''}` },
          )
        : '') +
      `</div><div class="tdp-cats">` +
      m.cats
        .map(x =>
          btn('cat', `${keys ? `<kbd>${x.key}</kbd>` : ''}${esc(t(`cat.${x.id}`))}`, {
            cls: x.on ? 'on' : '',
            data: `data-id="${x.id}"`,
          }),
        )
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
        ? `<div class="tdp-cur"><span><b>${esc(c.name)}</b>${c.range ? ` · ${esc(t('range'))} ${c.range}` : ''}${c.cover ? ` · ${esc(t('covers', { n: c.cover }))}` : ''}${c.grow > 0 ? ` · <i>${esc(t('grows', { n: c.grow }))}</i>` : ''}${
            c.closes ? `<small class="warn">${esc(t('closes'))}</small>` : `<small>${esc(c.desc)}</small>`
          }</span>` +
          btn('build', c.why ? esc(t(`why.${c.why}`, { n: num(c.need) })) : `${esc(t('build'))} ● ${c.cost}`, {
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
    // Q radi uvek (put cudovista); dok je traka otvorena brojevi biraju kulu i kategoriju (magije tada cekaju).
    // true = taster je potrosen
    key(code) {
      if (!td) return false;
      if (code === PATH_KEY) {
        send({ k: 'tdPath', v: !td.path?.on });
        return true;
      }
      if (!open || !/^Digit\d$/.test(code)) return false;
      const m = tdModel(td, gold, ui, info),
        d = code.slice(5),
        cat = TD_CAT_KEYS.indexOf(d);
      if (cat >= 0 && m.cats[cat]) {
        ui.cat = m.cats[cat].id;
        draw();
        return true;
      }
      const x = m.list[TD_KEYS.indexOf(d)];
      if (x) pick(x.id);
      return true;
    },
    // racunar: klik na tlo gradi izabranu vrstu tacno tu; dok traje talas traka se zatvara, da 1-4 opet budu magije
    groundClick(p) {
      if (!open || !td || !ui.pick) return false;
      const n = td.size ?? 2;
      send({ k: 'build', type: ui.pick, cx: Math.round(p.x - n / 2), cz: Math.round(p.z - n / 2) });
      if (td.state === 'wave' && !info(ui.pick)?.wall) api.toggle(false); // zidovi se redjaju vise odjednom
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
      case 'path':
        return send({ k: 'tdPath', v: !td.path?.on });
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
