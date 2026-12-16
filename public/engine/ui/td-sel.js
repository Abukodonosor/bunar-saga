// Panel izabrane kule ili zida (TD, docs/TD-REDIZAJN.md odeljak 7): otvara se klikom/tapom na izgradjenu kulu kad
// traka gradnje nije otvorena. Ime, nivo, zivot, snaga; velika dugmad PRODAJ (iznos povracaja, jedan klik; kula
// nivoa 4+ trazi brzu potvrdu) i UNAPREDI (cena i sta daje; na prelazu na granu dve grane), plus Popravi kad je
// ostecena. Zatvara se klikom van kule, dugmetom ✕ ili Esc; Delete/X prodaje, U unapredjuje.
// tdSelModel je CIST (testira se u node-u); createTdSel ga crta i salje { k: 'sell' | 'upgrade' | 'repair' | 'tdSel' }.
// Sve proverava domacin (domet, zlato, vlasnistvo); panel samo pokazuje razlog unapred.

const TEXT = {
  sr: {
    level: 'nivo {n}/{of}',
    hp: 'život',
    power: 'snaga {n}%',
    broken: 'SRUŠENA',
    wall: 'zid',
    sell: 'Prodaj +{n}',
    sure: 'Potvrdi: prodaj +{n}',
    up: 'Unapredi ● {n}',
    branch: '{name} ● {n}',
    repair: 'Popravi ● {n}',
    gainDmg: 'šteta +{n}',
    gainRange: 'domet +{n}',
    gainHp: 'život +{n}',
    'why.far': 'Priđi bliže (do {n} polja)',
    'why.noGold': 'Nema zlata',
    'why.maxLevel': 'Najviši nivo',
    'why.broken': 'Srušena: prvo popravi',
    'why.owner': 'Prodaje je samo graditelj',
    close: 'Zatvori',
  },
  en: {
    level: 'level {n}/{of}',
    hp: 'life',
    power: 'power {n}%',
    broken: 'DESTROYED',
    wall: 'wall',
    sell: 'Sell +{n}',
    sure: 'Confirm: sell +{n}',
    up: 'Upgrade ● {n}',
    branch: '{name} ● {n}',
    repair: 'Repair ● {n}',
    gainDmg: 'damage +{n}',
    gainRange: 'range +{n}',
    gainHp: 'life +{n}',
    'why.far': 'Come closer (within {n} tiles)',
    'why.noGold': 'Not enough gold',
    'why.maxLevel': 'Highest level',
    'why.broken': 'Destroyed: repair it first',
    'why.owner': 'Only the builder can sell it',
    close: 'Close',
  },
};
export const tdSelText = (lang, k, p = {}) =>
  (TEXT[lang]?.[k] ?? TEXT.sr[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => String(p[x] ?? ''));

export const SELL_KEYS = ['Delete', 'KeyX'];
export const UP_KEY = 'KeyU';
export const CONFIRM_MS = 2500; // koliko dugo vazi prvi klik na prodaju skupe kule

// sel = view.td.sel; armed = prvi klik na prodaju skupe kule je bio pre manje od CONFIRM_MS.
// Vraca { id, name, level, hp, power, broken, wall, gain: [tekst], sell, up, branches, repair } gde je svako dugme
// { label, off, why?, act, branch? } ili null.
export function tdSelModel(sel, gold, { lang = 'sr', armed = false } = {}) {
  if (!sel) return null;
  const t = (k, p) => tdSelText(lang, k, p);
  const num = v => (lang === 'sr' ? String(v).replace('.', ',') : String(v));
  const why = w => (w ? t(`why.${w}`, { n: num(sel.reach ?? 4.5) }) : null);
  const g = sel.gain;
  const gain = g
    ? [
        g.dmg > 0 ? t('gainDmg', { n: g.dmg }) : null,
        g.range > 0 ? t('gainRange', { n: num(g.range) }) : null,
        g.hp > 0 ? t('gainHp', { n: g.hp }) : null,
      ].filter(Boolean)
    : [];
  const sellWhy = sel.sellWhy ?? null;
  const upWhy = sel.upWhy ?? null;
  return {
    id: sel.id,
    name: sel.name,
    level: t('level', { n: sel.level, of: sel.max }),
    hp: sel.maxHp ? Math.max(0, Math.min(1, sel.hp / sel.maxHp)) : 0,
    hpText: `${sel.hp}/${sel.maxHp}`,
    power: sel.wall ? null : t('power', { n: sel.power ?? 100 }),
    broken: !!sel.broken,
    wall: !!sel.wall,
    gain,
    sell:
      sel.sell === null && sellWhy !== 'far'
        ? { act: 'sell', label: why(sellWhy ?? 'owner'), off: true }
        : {
            act: 'sell',
            label: sellWhy ? why(sellWhy) : t(sel.sellConfirm && armed ? 'sure' : 'sell', { n: sel.sell ?? 0 }),
            off: !!sellWhy,
            confirm: !!sel.sellConfirm,
            armed: !!sel.sellConfirm && armed,
          },
    up: sel.branches
      ? null
      : {
          act: 'up',
          label: upWhy && upWhy !== 'noGold' ? why(upWhy) : t('up', { n: sel.up ?? 0 }),
          why: upWhy === 'noGold' ? why(upWhy) : null,
          off: !!upWhy,
        },
    branches: sel.branches
      ? sel.branches.map((b, i) => ({
          act: 'branch',
          branch: i,
          label: t('branch', { name: b.name, n: b.cost }),
          desc: b.desc,
          off: !!upWhy || gold < b.cost,
          why: upWhy ? why(upWhy) : gold < b.cost ? why('noGold') : null,
        }))
      : null,
    repair:
      sel.repair !== null && sel.repair !== undefined
        ? { act: 'repair', label: t('repair', { n: sel.repair }), off: gold < sel.repair || !sel.near }
        : null,
  };
}

const esc = s =>
  String(s ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

// opts: { send, lang: () => 'sr'|'en', keys (prikazi tastere), place(sel, el) (postavi panel uz kulu), now }
export function createTdSel({
  send,
  lang = () => 'sr',
  keys = false,
  place = () => {},
  now = () => performance.now(),
}) {
  const el = document.createElement('div');
  el.className = `tds${keys ? ' keys' : ''}`;
  el.hidden = true;
  let sel = null,
    gold = 0,
    armedAt = -1e9,
    armedId = null,
    html = '';
  const armed = () => !!sel && armedId === sel.id && now() - armedAt < CONFIRM_MS;

  function draw() {
    const m = tdSelModel(sel, gold, { lang: lang(), armed: armed() });
    el.hidden = !m;
    if (!m) return void (html = '');
    const t = k => tdSelText(lang(), k);
    const btn = (b, cls, key = '') =>
      `<button type="button" class="${cls}${b.armed ? ' armed' : ''}" data-tds="${b.act}"${
        b.branch !== undefined ? ` data-b="${b.branch}"` : ''
      }${b.off ? ' disabled' : ''}>${keys && key ? `<kbd>${key}</kbd>` : ''}${esc(b.label)}${
        b.why ? `<small>${esc(b.why)}</small>` : ''
      }${b.desc ? `<small>${esc(b.desc)}</small>` : ''}</button>`;
    const next =
      `<div class="tds-head"><b>${esc(m.name)}</b><span>${esc(m.level)}</span>` +
      `<button type="button" class="tds-x" data-tds="close" aria-label="${esc(t('close'))}">✕</button></div>` +
      `<div class="tds-hp${m.broken ? ' broken' : ''}"><i style="width:${Math.round(m.hp * 100)}%"></i>` +
      `<span>${m.broken ? esc(t('broken')) : `${esc(t('hp'))} ${esc(m.hpText)}`}</span></div>` +
      (m.power || m.gain.length
        ? `<div class="tds-info">${m.power ? `<span>${esc(m.power)}</span>` : ''}${m.gain
            .map(x => `<span class="gain">${esc(x)}</span>`)
            .join('')}</div>`
        : '') +
      `<div class="tds-btns">` +
      btn(m.sell, 'sell', keys ? 'X' : '') +
      (m.up ? btn(m.up, 'up', keys ? 'U' : '') : '') +
      (m.branches ? m.branches.map(b => btn(b, 'up br')).join('') : '') +
      (m.repair ? btn(m.repair, 'fix') : '') +
      `</div>`;
    if (next !== html) el.innerHTML = html = next;
    place(sel, el);
  }

  function sell() {
    if (!sel || sel.sell === null || sel.sellWhy) return false;
    if (sel.sellConfirm && !armed()) {
      armedAt = now();
      armedId = sel.id;
      draw();
      setTimeout(draw, CONFIRM_MS + 50); // dugme se vraca na obicnu prodaju
      return true;
    }
    armedId = null;
    send({ k: 'sell', tower: sel.id });
    return true;
  }
  function act(a, b) {
    if (!sel) return;
    if (a === 'close') return api.close();
    if (a === 'sell') return void sell();
    if (a === 'up' && sel.up !== null && !sel.upWhy) send({ k: 'upgrade', tower: sel.id });
    if (a === 'branch' && !sel.upWhy) send({ k: 'upgrade', tower: sel.id, branch: b });
    if (a === 'repair') send({ k: 'repair', tower: sel.id });
  }

  // pointerdown: odmah i bez palice ispod (kao traka gradnje); klik se izvrsava na podizanje istog dugmeta
  let down = null;
  el.addEventListener('pointerdown', e => {
    e.stopPropagation();
    down = e.target.closest('button');
  });
  el.addEventListener('pointerup', e => {
    e.stopPropagation();
    const b = e.target.closest('button');
    if (b && b === down && !b.disabled) act(b.dataset.tds, Number(b.dataset.b));
    down = null;
  });
  el.addEventListener('click', e => e.stopPropagation());

  const api = {
    el,
    get open() {
      return !!sel;
    },
    get id() {
      return sel?.id ?? null;
    },
    update(nextSel, nextGold = 0) {
      if (sel?.id !== nextSel?.id) armedId = null;
      sel = nextSel ?? null;
      gold = nextGold;
      draw();
    },
    // pomeri panel (kamera se pomerila)
    place: () => sel && place(sel, el),
    close() {
      if (!sel) return;
      send({ k: 'tdSel', tower: null });
      sel = null;
      draw();
    },
    // klik/tap na kulu: { x, z } tacka na njenom otisku (domacin trazi kulu na tom polju)
    pickAt(p) {
      send({ k: 'tdSel', x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10 });
    },
    // Delete/X prodaje, U unapredjuje, Esc zatvara; true = taster je potrosen
    key(code) {
      if (!sel) return false;
      if (SELL_KEYS.includes(code)) return (sell(), true);
      if (code === UP_KEY) return (act('up'), true);
      if (code === 'Escape') return (api.close(), true);
      return false;
    },
    relabel() {
      html = '';
      draw();
    },
    reset() {
      sel = null;
      armedId = null;
      html = '';
      el.hidden = true;
    },
  };
  return api;
}
