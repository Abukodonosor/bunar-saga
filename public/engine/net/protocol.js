// Protokol telefon <-> domacin za hero siege (docs/ENGINE.md, odeljak 6; detalji u docs/KONTROLE.md). CISTO.
// Poruke su SPOLJNI podaci: parser uvek pravi NOV objekat samo sa poznatim poljima (nikad ne vraca ulaz), brojeve
// ogranicava, stringove skracuje, nizove secka; sve sto ne moze da se popravi je null.
import { ZOOM_MIN, ZOOM_MAX } from './snapshot.js';

export const STICK_STEP = 0.05; // palica se salje u koracima od 0,05: manje poruka, isti osecaj
export const QMAX = 255; // mini-mapa: svaka osa kvantizovana na 0..255 (bajt), dovoljno za 96 polja
export const LIMITS = Object.freeze({
  name: 24,
  text: 160,
  heroes: 24,
  abilities: 4,
  inv: 6,
  shop: 48,
  stats: 10,
  points: 600, // tacaka po vrsti na mini-mapi (npr. neprijatelji)
  opts: 4,
  msg: 60,
  shops: 6, // kula-prodavnica u dometu odjednom
  defenses: 24, // kapije i kule zamka
  recipe: 4,
  desc: 260, // opis magije na ekranu izbora junaka
  bosses: 4, // traka bosa na telefonu (dupli bosovi)
});
// izbor junaka (public/siege/pick-view.js): druzine i blizu/daleko
export const PICK_GROUPS = Object.freeze(['predanja', 'bogovi', 'vizionari', 'cudni']);
// ikonica magije na izboru junaka (pick-view.js je izvodi iz efekata i oznaka; telefon je crta, ability-icons.js)
export const ABILITY_ICONS = Object.freeze([
  'strike',
  'dash',
  'leap',
  'missile',
  'storm',
  'fire',
  'wind',
  'dark',
  'heal',
  'shield',
  'summon',
  'wall',
  'zone',
  'aura',
]);
// stihija magije: boja ikonice
export const ABILITY_ELEMENTS = Object.freeze([
  'lightning',
  'fire',
  'wind',
  'dark',
  'water',
  'nature',
  'earth',
  'light',
  'thread',
  'heavy',
]);
export const INV_SLOTS = 6;
export const VIEW_MODES = Object.freeze(['A', 'B']);
export const CAST_SLOTS = 4;

const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype', 'hasOwnProperty', 'toString', 'valueOf']);
const ID_RE = /^[A-Za-z0-9_.-]{1,32}$/;
const STAT_RE = /^[a-z][A-Za-z0-9]{0,15}$/;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;

const isObj = d => d !== null && typeof d === 'object' && !Array.isArray(d);
const isNum = v => typeof v === 'number' && Number.isFinite(v);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const intIn = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);
// broj u granicama; NaN/Infinity/string -> podrazumevano
const numIn = (v, lo, hi, dflt = lo) => (isNum(v) ? clamp(v, lo, hi) : dflt);
const round2 = v => Math.round(v * 100) / 100;

// id sadrzaja ili entiteta: kratak ASCII, nikad ime iz prototipa (domacin moze da trazi po objektu)
export const safeId = v => (typeof v === 'string' && ID_RE.test(v) && !BAD_KEYS.has(v) ? v : null);
// id entiteta (meta): ceo broj ili kratak string id
const entityId = v => (Number.isInteger(v) && v >= 0 && v <= 2 ** 31 ? v : safeId(v));

// tekst za prikaz: bez kontrolnih znakova, skracen; DOM ga ionako dobija kao textContent
export const safeText = (v, max = LIMITS.text) =>
  typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, max) : ''; // eslint-disable-line no-control-regex

// ime igraca: slova (i dijakritika), cifre, razmak, crtica
export const cleanName = v =>
  typeof v === 'string'
    ? v
        .replace(/[^\p{L}\p{N} -]/gu, '')
        .slice(0, 16)
        .trim()
    : '';

// ---- kvantizacija

export function q05(v) {
  if (!isNum(v)) return 0;
  const r = Math.round(clamp(v, -1, 1) / STICK_STEP) * STICK_STEP;
  return +r.toFixed(2) || 0; // `|| 0` brise -0
}

// vektor palice: duzina najvise 1, pa koraci od 0,05
export function quantStick(x, y) {
  if (!isNum(x) || !isNum(y)) return [0, 0];
  const m = Math.hypot(x, y);
  const s = m > 1 ? 1 / m : 1;
  return [q05(x * s), q05(y * s)];
}

// smer nisana: jedinicni vektor ili null (premali ili los = automatski napad)
export function quantAim(x, y) {
  if (!isNum(x) || !isNum(y)) return null;
  const m = Math.hypot(x, y);
  if (m < 0.1) return null;
  const [ax, ay] = [q05(x / m), q05(y / m)];
  return ax || ay ? [ax, ay] : null;
}

// svet -> 0..QMAX i nazad (mini-mapa). w, h = velicina mape u jedinicama sveta.
export const quantPoint = (x, z, w, h) => [
  Math.round(clamp(x / w, 0, 1) * QMAX),
  Math.round(clamp(z / h, 0, 1) * QMAX),
];
export const unquantPoint = (qx, qz, w, h) => [(qx / QMAX) * w, (qz / QMAX) * h];

// lista entiteta { x, z } -> ravan niz [qx, qz, qx, qz, ...] (domacin pakuje mini-mapu za view)
export function packPoints(list, w, h, cap = LIMITS.points) {
  const out = [];
  if (!Array.isArray(list)) return out;
  for (const p of list) {
    if (out.length >= cap * 2) break;
    if (!p || !isNum(p.x) || !isNum(p.z)) continue;
    out.push(...quantPoint(p.x, p.z, w, h));
  }
  return out;
}

// ---- telefon -> domacin

// redosled `in` poruka: novija je veca; veliki skok nazad znaci da je telefon ponovo poceo od 0 (osvezena stranica)
export const newerSeq = (seq, last) => last === null || last === undefined || seq > last || seq < last - 1000;

function parseIn(d) {
  if (!isNum(d.mx) || !isNum(d.my)) return null;
  const [mx, my] = quantStick(d.mx, d.my);
  const out = { k: 'in', mx, my, seq: intIn(d.seq, 0, 2 ** 31) ?? 0 };
  const aim = quantAim(d.ax, d.ay);
  if (aim) [out.ax, out.ay] = aim;
  return out;
}

function parseTarget(d, bounds) {
  if (d.id === null) return { k: 'target', id: null };
  if (d.id !== undefined) {
    const id = entityId(d.id);
    return id === null ? null : { k: 'target', id };
  }
  const tap = d.tap;
  if (!isObj(tap) || !isNum(tap.x) || !isNum(tap.z)) return null;
  const w = bounds?.w,
    h = bounds?.h;
  if (!isNum(w) || !isNum(h)) return null; // bez granica mape ne verujemo tacki
  if (tap.x < 0 || tap.z < 0 || tap.x > w || tap.z > h) return null;
  return { k: 'target', tap: { x: round2(tap.x), z: round2(tap.z) } };
}

// opts.bounds = { w, h } granice mape u jedinicama sveta (za `target.tap`)
export function parsePhoneMsg(d, opts = {}) {
  if (!isObj(d) || typeof d.k !== 'string') return null;
  switch (d.k) {
    case 'in':
      return parseIn(d);
    case 'target':
      return parseTarget(d, opts.bounds);
    case 'cast': {
      const slot = intIn(d.slot, 0, CAST_SLOTS - 1);
      if (slot === null) return null;
      const out = { k: 'cast', slot };
      const aim = quantAim(d.ax, d.ay); // opciono: smer bas za ovu magiju (mis na racunaru, desna palica)
      if (aim) [out.ax, out.ay] = aim;
      return out;
    }
    case 'item': {
      const slot = intIn(d.slot, 0, INV_SLOTS - 1);
      return slot !== null && (d.act === 'use' || d.act === 'sell') ? { k: 'item', slot, act: d.act } : null;
    }
    case 'buy': {
      const item = safeId(d.item);
      if (!item) return null;
      if (d.shop === undefined || d.shop === null) return { k: 'buy', item };
      const shop = safeId(d.shop); // kula-prodavnica (docs/ENGINE.md 7.1); los id = cela poruka odbijena
      return shop ? { k: 'buy', item, shop } : null;
    }
    case 'recall':
      return { k: 'recall' };
    case 'guard':
      // kontekstno dugme (parry, izmicanje, zavrsni): bez polja, domacin sam bira sta radi (docs/KOMBO.md)
      return { k: 'guard' };
    case 'choose': {
      const option = intIn(d.option, 0, LIMITS.opts - 1) ?? safeId(d.option);
      return option === null ? null : { k: 'choose', option };
    }
    case 'repair': {
      // tacno jedno: kapija ili kula zamka
      const gate = d.gate !== undefined ? safeId(d.gate) : null,
        tower = d.tower !== undefined ? safeId(d.tower) : null;
      if ((gate === null) === (tower === null)) return null;
      return gate ? { k: 'repair', gate } : { k: 'repair', tower };
    }
    case 'upgrade': {
      // kula zamka ili kula igraca (TD: id 'td-N')
      const tower = safeId(d.tower);
      if (!tower) return null;
      // TD: na nivou 3 se bira jedna od dve grane
      return d.branch === 0 || d.branch === 1 ? { k: 'upgrade', tower, branch: d.branch } : { k: 'upgrade', tower };
    }
    case 'tdPath':
      // TD: prikazi put cudovista kroz lavirint
      return typeof d.v === 'boolean' ? { k: 'tdPath', v: d.v } : null;
    case 'tdPick': {
      // TD: vrsta koju igrac drzi u ruci (krug dometa); null = nijedna
      if (d.type === null) return { k: 'tdPick', type: null };
      const type = safeId(d.type);
      return type ? { k: 'tdPick', type } : null;
    }
    case 'build': {
      // TD: vrsta kule; polje (gornji levi ugao) samo uz granice mape, bez njega domacin gradi ispred junaka
      const type = safeId(d.type);
      if (!type) return null;
      if (d.cx === undefined && d.cz === undefined) return { k: 'build', type };
      const w = opts.bounds?.w,
        h = opts.bounds?.h;
      if (!isNum(w) || !isNum(h)) return null;
      const cx = intIn(d.cx, 0, Math.ceil(w) - 1),
        cz = intIn(d.cz, 0, Math.ceil(h) - 1);
      return cx === null || cz === null ? null : { k: 'build', type, cx, cz };
    }
    case 'sell': {
      const tower = safeId(d.tower);
      return tower ? { k: 'sell', tower } : null;
    }
    case 'tdSel': {
      // TD: kula ili zid za panel uz nju; po id-u, po tacki na tlu (klik), ili null (zatvori)
      if (d.tower === null) return { k: 'tdSel', tower: null };
      if (d.tower !== undefined) {
        const tower = safeId(d.tower);
        return tower ? { k: 'tdSel', tower } : null;
      }
      const w = opts.bounds?.w,
        h = opts.bounds?.h;
      if (!isNum(w) || !isNum(h) || !isNum(d.x) || !isNum(d.z)) return null;
      if (d.x < 0 || d.z < 0 || d.x > w || d.z > h) return null;
      return { k: 'tdSel', x: Math.round(d.x * 10) / 10, z: Math.round(d.z * 10) / 10 };
    }
    case 'talent': {
      const node = safeId(d.node);
      return node ? { k: 'talent', node } : null;
    }
    case 'vote': {
      const option = intIn(d.option, 0, LIMITS.opts - 1) ?? safeId(d.option);
      return option === null ? null : { k: 'vote', option };
    }
    case 'pick': {
      const hero = safeId(d.hero);
      return hero ? { k: 'pick', hero } : null;
    }
    case 'ready':
      return { k: 'ready', v: d.v === true };
    case 'hello':
      return { k: 'hello', name: cleanName(d.name) };
    case 'mode':
      // prikaz telefona: A = kontroler, B = igra na telefonu (domacin mu salje i `snap`, engine/net/snapshot.js)
      return VIEW_MODES.includes(d.v) ? { k: 'mode', v: d.v } : null;
    case 'zoom': {
      // prikaz B: koliko siroko telefon gleda (domacin po tome siri snimke)
      const v = isNum(d.v) ? Math.round(d.v * 10) / 10 : null;
      return v !== null && v >= ZOOM_MIN && v <= ZOOM_MAX ? { k: 'zoom', v } : null;
    }
    case 'auto':
      // junak igra sam (domacin ga vodi) dok igrac ne dodirne palicu ili magiju; samo pravi boolean
      return typeof d.v === 'boolean' ? { k: 'auto', v: d.v } : null;
    default:
      return null;
  }
}

// ---- domacin -> telefon (`view`)

export const PHASES = Object.freeze(['wait', 'pick', 'play', 'won', 'lost']);

// statovi predmeta: { dmg: 10 } ili [{ k, v }] -> [{ k, v }] (niz, pa kljuc iz prototipa ne moze nista da pokvari)
function parseStats(s) {
  const out = [];
  const pairs = Array.isArray(s)
    ? s.filter(isObj).map(p => [p.k, p.v])
    : isObj(s)
      ? Object.keys(s).map(k => [k, s[k]])
      : [];
  for (const [k, v] of pairs) {
    if (out.length >= LIMITS.stats) break;
    if (typeof k !== 'string' || !STAT_RE.test(k) || BAD_KEYS.has(k) || !isNum(v)) continue;
    out.push({ k, v: round2(clamp(v, -1e6, 1e6)) });
  }
  return out;
}

function parseItem(it) {
  if (!isObj(it)) return null;
  const id = safeId(it.id);
  if (!id) return null;
  return {
    id,
    name: safeText(it.name, LIMITS.name) || id,
    desc: safeText(it.desc),
    stats: parseStats(it.stats),
    n: Math.round(numIn(it.n, 1, 999, 1)), // komada (napici se slazu)
    use: it.use === true, // ima aktivno dejstvo
    sell: Math.round(numIn(it.sell, 0, 1e7, 0)),
    cd: numIn(it.cd, 0, 999, 0), // hladjenje aktivnog dejstva (s)
  };
}

function parseShopItem(it) {
  const base = parseItem(it);
  if (!base) return null;
  return {
    id: base.id,
    name: base.name,
    desc: base.desc,
    stats: base.stats,
    cost: Math.round(numIn(it.cost, 0, 1e7, 0)),
    book: it.book === true, // trajna knjiga: ne zauzima mesto u inventaru
    can: typeof it.can === 'boolean' ? it.can : null, // domacin moze da kaze; inace telefon racuna sam
  };
}

function parsePoints(a, cap = LIMITS.points) {
  const out = [];
  if (!Array.isArray(a)) return out;
  const n = Math.min(a.length - (a.length % 2), cap * 2);
  for (let i = 0; i < n; i += 2) {
    if (!isNum(a[i]) || !isNum(a[i + 1])) continue;
    out.push(Math.round(clamp(a[i], 0, QMAX)), Math.round(clamp(a[i + 1], 0, QMAX)));
  }
  return out;
}
const parsePoint = a => {
  const p = parsePoints(a, 1);
  return p.length ? p : null;
};

// [x, z, v] trojke: x, z u 0..QMAX, v ceo broj 0..vmax
function parseTriples(a, cap, vmax) {
  const out = [];
  if (!Array.isArray(a)) return out;
  const n = Math.min(a.length - (a.length % 3), cap * 3);
  for (let i = 0; i < n; i += 3) {
    if (!isNum(a[i]) || !isNum(a[i + 1]) || !isNum(a[i + 2])) continue;
    out.push(
      Math.round(clamp(a[i], 0, QMAX)),
      Math.round(clamp(a[i + 1], 0, QMAX)),
      Math.round(clamp(a[i + 2], 0, vmax)),
    );
  }
  return out;
}
// pravougaonici kao [x0, z0, x1, z1] cetvorke (krnji ostatak se odbacuje)
const parseRects = (a, cap) => {
  const p = parsePoints(a, cap * 2);
  return p.slice(0, p.length - (p.length % 4));
};

const list = (a, cap, f) => (Array.isArray(a) ? a.slice(0, cap).map(f).filter(Boolean) : []);

function parseOffer(it) {
  const base = parseShopItem(it);
  if (!base) return null;
  return {
    ...base,
    owned: Math.round(numIn(it.owned, 0, 9999, 0)),
    from: list(it.from, LIMITS.recipe, p => {
      const id = isObj(p) ? safeId(p.id) : null;
      return id ? { id, name: safeText(p.name, LIMITS.name) || id, have: p.have === true } : null;
    }),
  };
}

function parseShops(a) {
  return list(a, LIMITS.shops, sh => {
    const id = isObj(sh) ? safeId(sh.id) : null;
    if (!id) return null;
    return {
      id,
      kind: safeId(sh.kind),
      name: safeText(sh.name, LIMITS.name),
      far: sh.far === true,
      items: list(sh.items, LIMITS.shop, parseOffer),
    };
  });
}

const RECALL = ['ready', 'channel', 'cooldown'];
function parseRecall(r) {
  if (!isObj(r)) return null;
  return {
    state: RECALL.includes(r.state) ? r.state : 'cooldown',
    t: numIn(r.t, 0, 999, 0),
    max: numIn(r.max, 0, 999, 0),
    pad: r.pad === true,
    can: r.can === true,
  };
}

// Kontekstno dugme (docs/KOMBO.md): sta bi sada uradilo, brojac, hladjenje, pretnja, vrsta zavrsnog i brojac uspeha
// (telefon vibrira kad `ok` poraste). null = domacin ga nema (stari domacin ili TD), pa dugmeta nema.
const KOMBO_MODES = ['parry', 'dodge', 'fin'];
const KOMBO_FIN = ['area', 'chain', 'aura'];
function parseKombo(k) {
  if (!isObj(k)) return null;
  const max = Math.round(numIn(k.max, 1, 50, 10)),
    cdMax = numIn(k.cdMax, 0, 99, 0);
  return {
    mode: KOMBO_MODES.includes(k.mode) ? k.mode : 'dodge',
    n: Math.round(numIn(k.n, 0, max, 0)),
    max,
    cd: numIn(k.cd, 0, cdMax || 99, 0),
    cdMax,
    threat: k.threat === true,
    fin: KOMBO_FIN.includes(k.fin) ? k.fin : 'area',
    ok: Math.round(numIn(k.ok, 0, 1e9, 0)),
    last: KOMBO_MODES.includes(k.last) ? k.last : '',
  };
}

const TREE_MAX = 60;
const ints = (a, hi) => (Array.isArray(a) ? a.slice(0, TREE_MAX).map(v => intIn(v, 0, hi) ?? 0) : []);
function parseTalents(t) {
  if (!isObj(t)) return null;
  return {
    p: Math.round(numIn(t.p, 0, 99, 0)),
    got: ints(t.got, 9),
    can: ints(t.can, TREE_MAX - 1),
    need: ints(t.need, 99),
    first: t.first === true,
    left: numIn(t.left, 0, 999, 0),
  };
}

function parseTree(t) {
  if (!Array.isArray(t) || !t.length) return null;
  // redni brojevi iz `tal` pokazuju na ovaj niz: los cvor se ne izbacuje, nego odbija celo stablo
  const out = t.slice(0, TREE_MAX).map(n => {
    const id = isObj(n) ? safeId(n.id) : null;
    if (!id) return null;
    return {
      id,
      branch: intIn(n.branch, 0, 4) ?? 4,
      type: safeId(n.type) ?? 'stats',
      slot: intIn(n.slot, 0, CAST_SLOTS - 1) ?? -1,
      max: intIn(n.max, 1, 9) ?? 1,
      name: safeText(n.name, LIMITS.name) || id,
      desc: safeText(n.desc, LIMITS.desc),
      icon: ABILITY_ICONS.includes(n.icon) ? n.icon : null,
      el: ABILITY_ELEMENTS.includes(n.el) ? n.el : null,
    };
  });
  return out.includes(null) ? null : out;
}

function parseChoice(c) {
  if (!isObj(c)) return null;
  const opts = list(c.opts, LIMITS.opts, o => {
    const id = isObj(o) ? safeId(o.id) : null;
    return id ? { id, name: safeText(o.name, LIMITS.name) || id, desc: safeText(o.desc) } : null;
  });
  if (!opts.length) return null;
  return {
    lvl: Math.round(numIn(c.lvl, 1, 999, 1)),
    left: numIn(c.left, 0, 999, 0),
    more: Math.round(numIn(c.more, 0, 99, 0)),
    opts,
  };
}

const nullableCost = v => (isNum(v) ? Math.round(clamp(v, 0, 1e7)) : null);
function parseDefense(d) {
  const id = isObj(d) ? safeId(d.id) : null;
  if (!id) return null;
  return {
    id,
    hp: numIn(d.hp, 0, 1, 0), // deo zivota 0..1
    broken: d.broken === true,
    lvl: Math.round(numIn(d.lvl, 0, 9, 0)),
    near: d.near === true,
    busy: d.busy === true,
    repair: nullableCost(d.repair), // null = nema sta da se popravi
    upgrade: nullableCost(d.upgrade), // null = najvisi nivo (ili kapija)
  };
}

// Uvek vraca pun oblik (sa podrazumevanim vrednostima), pa UI nikad ne puca kad domacin izostavi opciono polje.
export function parseView(d) {
  if (!isObj(d) || d.k !== 'view') return null;
  const h = isObj(d.hero) ? d.hero : {};
  const maxHp = numIn(h.maxHp, 1, 1e9, 1);
  const xpMax = numIn(h.xpMax, 1, 1e9, 1);
  const inv = Array.from({ length: INV_SLOTS }, (_, i) => (Array.isArray(d.inv) ? parseItem(d.inv[i]) : null));
  const potion = intIn(d.potion, 0, INV_SLOTS - 1);
  const m = isObj(d.map) ? d.map : {};
  const sh = isObj(d.shop) ? d.shop : {};
  const tg = isObj(d.target) ? d.target : null;
  const vt = isObj(d.vote) ? d.vote : null;
  const vopts = vt
    ? list(vt.opts, LIMITS.opts, o =>
        isObj(o) ? { id: safeId(o.id), name: safeText(o.name, LIMITS.name), desc: safeText(o.desc) } : null,
      )
    : [];
  return {
    k: 'view',
    phase: PHASES.includes(d.phase) ? d.phase : 'wait',
    slot: intIn(d.slot, 1, 8) ?? 0,
    color: typeof d.color === 'string' && COLOR_RE.test(d.color) ? d.color : '#ffd23f',
    heroes: list(d.heroes, LIMITS.heroes, x => {
      const id = isObj(x) ? safeId(x.id) : null;
      if (!id) return null;
      return {
        id,
        name: safeText(x.name, LIMITS.name) || id,
        role: safeText(x.role, LIMITS.name),
        color: typeof x.color === 'string' && COLOR_RE.test(x.color) ? x.color : null,
        // prosiren izbor (sve opciono; stari domacin ih ne salje)
        cls: x.cls === 'ranged' ? 'ranged' : x.cls === 'melee' ? 'melee' : null,
        group: PICK_GROUPS.includes(x.group) ? x.group : null,
        model: safeId(x.model),
        takenBy: intIn(x.takenBy, 1, 8),
        takenName: safeText(x.takenName, 12),
      };
    }),
    // tekstovi magija za ekran izbora: salju se jednom (ne svaki pogled); telefon ih pamti po id-u
    heroInfo: list(d.heroInfo, LIMITS.heroes, x => {
      const id = isObj(x) ? safeId(x.id) : null;
      if (!id) return null;
      const text = a =>
        isObj(a)
          ? {
              name: safeText(a.name, LIMITS.name),
              desc: safeText(a.desc, LIMITS.desc),
              icon: ABILITY_ICONS.includes(a.icon) ? a.icon : null,
              el: ABILITY_ELEMENTS.includes(a.el) ? a.el : null,
            }
          : null;
      const st = x.stats;
      return {
        id,
        abilities: list(x.abilities, LIMITS.abilities, a => (isObj(a) ? { ...text(a), ult: a.ult === true } : null)),
        passive: text(x.passive),
        // osnovne vrednosti za trake (telefon ih poredi medju junacima); stari domacin ih ne salje
        stats: isObj(st)
          ? {
              hp: Math.round(numIn(st.hp, 0, 9999)),
              dps: round2(numIn(st.dps, 0, 999)),
              range: round2(numIn(st.range, 0, 30)),
              speed: round2(numIn(st.speed, 0, 20)),
              diff: intIn(st.diff, 1, 3) ?? 2,
            }
          : null,
      };
    }),
    pick: safeId(d.pick),
    ready: d.ready === true,
    auto: d.auto === true, // junak igra sam (stari domacin ne salje: false)
    count: Math.round(numIn(d.count, 0, 8, 0)), // koliko igraca je spremno / ukupno (za ekran izbora)
    total: Math.round(numIn(d.total, 0, 8, 0)),
    hero: {
      id: safeId(h.id),
      name: safeText(h.name, LIMITS.name),
      lvl: Math.round(numIn(h.lvl, 1, 999, 1)),
      xp: numIn(h.xp, 0, xpMax, 0),
      xpMax,
      hp: numIn(h.hp, 0, maxHp, 0),
      maxHp,
      gold: Math.round(numIn(h.gold, 0, 1e9, 0)),
      dead: h.dead === true,
      respawn: numIn(h.respawn, 0, 999, 0),
      transformed: h.transformed === true,
    },
    abil: Array.from({ length: CAST_SLOTS }, (_, i) => {
      const a = Array.isArray(d.abil) && isObj(d.abil[i]) ? d.abil[i] : {};
      const cdMax = numIn(a.cdMax, 0, 999, 0);
      return {
        name: safeText(a.name, LIMITS.name),
        cd: numIn(a.cd, 0, cdMax || 999, 0), // preostalo hladjenje (s)
        cdMax,
        lvl: Math.round(numIn(a.lvl, 0, 99, 0)),
        on: a.on !== false, // false = jos nije nauceno ili blokirano
        lock: a.lock === true, // zakljucana u talent stablu
      };
    }),
    inv,
    potion: potion !== null && inv[potion] ? potion : null, // mesto za brzo dugme napitka
    shop: {
      near: sh.near === true,
      items: list(sh.items, LIMITS.shop, parseShopItem),
    },
    shops: parseShops(d.shops), // kule-prodavnice u dometu (dugme „Prodavnica")
    quick: Array.isArray(d.quick) // mesta u torbi za brza dugmad (potrosni predmeti)
      ? [...new Set(d.quick.slice(0, INV_SLOTS).map(q => intIn(q, 0, INV_SLOTS - 1)))].filter(q => q !== null && inv[q])
      : [],
    recall: parseRecall(d.recall),
    kombo: parseKombo(d.kombo),
    choice: parseChoice(d.choice),
    tal: parseTalents(d.tal),
    tree: parseTree(d.tree), // tekst stabla, samo u prvoj poruci partije (inace null)
    gates: list(d.gates, LIMITS.defenses, parseDefense),
    towers: list(d.towers, LIMITS.defenses, parseDefense),
    job: isObj(d.job) && safeId(d.job.id) ? { id: safeId(d.job.id), left: numIn(d.job.left, 0, 999, 0) } : null,
    map: {
      w: numIn(m.w, 1, 4096, 96),
      h: numIn(m.h, 1, 4096, 96),
      me: parsePoint(m.me),
      al: parsePoints(m.al, 16), // saveznici
      en: parsePoints(m.en), // neprijatelji
      bo: parsePoints(m.bo, 16), // bosovi i zgrade neprijatelja
      well: parsePoint(m.well),
      shop: parsePoint(m.shop),
      tg: parsePoint(m.tg), // zakljucana meta (opciono)
      // v2 mini-mapa (sve opciono; stari domacin ih ne salje, pa su prazni nizovi)
      ac: list(m.ac, 16, c => (typeof c === 'string' && COLOR_RE.test(c) ? c : '#e8eefc')), // boje za `al`
      mk: parsePoints(m.mk, 16), // junaci sa nepotrosenim poenom talenta
      bs: parsePoints(m.bs, 16), // bosovi
      br: parsePoints(m.br, 16), // kasarne
      ic: parsePoints(m.ic, 16), // ledene kule
      rn: parsePoints(m.rn, 32), // srusene kasarne i kule
      tw: parseTriples(m.tw, 32, 3), // nase kule [x, z, nivo 0..3]
      ga: parsePoints(m.ga, 16), // zive kapije
      gb: parsePoints(m.gb, 16), // srusene kapije
      sh: parsePoints(m.sh, 16), // kule-prodavnice
      op: parseTriples(m.op, 32, 1), // predstraze [x, z, ziva 0/1]
      vl: parseTriples(m.vl, 16, 2), // sela [x, z, 0 zivo / 1 gori / 2 spaljeno]
      cs: parsePoints(m.cs, 2).length === 4 ? parsePoints(m.cs, 2) : [], // zamak [x0, z0, x1, z1]
      rm: parseRects(m.rm, 32), // sobe dogadjaja
      ar: parseRects(m.ar, 8), // arene
      in: parseTriples(m.in, 16, 15), // ulazi cudovista [x, z, strana 0..7 + 8 ako se otvara sledeci]
    },
    target: tg
      ? {
          id: entityId(tg.id),
          name: safeText(tg.name, LIMITS.name),
          hp: numIn(tg.hp, 0, 1e9, 0),
          maxHp: numIn(tg.maxHp, 1, 1e9, 1),
        }
      : null,
    vote:
      vt && vopts.length
        ? {
            opts: vopts,
            left: numIn(vt.left, 0, 999, 0),
            mine: intIn(vt.mine, 0, vopts.length - 1),
            counts: vopts.map((_, i) => Math.round(numIn(Array.isArray(vt.counts) ? vt.counts[i] : 0, 0, 8, 0))),
            dur: numIn(vt.dur, 0, 999, 0),
            voted: Math.round(numIn(vt.voted, 0, 8, 0)),
            of: Math.round(numIn(vt.of, 0, 8, 0)),
            by: vopts.map((_, i) =>
              list(Array.isArray(vt.by) ? vt.by[i] : [], 8, n => safeText(n, LIMITS.name) || null),
            ),
          }
        : null,
    team: list(d.team, 16, t =>
      Array.isArray(t) && Number.isInteger(t[0])
        ? {
            id: t[0],
            name: cleanName(t[1]),
            color: typeof t[2] === 'string' && COLOR_RE.test(t[2]) ? t[2] : '#ffffff',
            level: Math.round(numIn(t[3], 1, 99, 1)),
            mark: Math.round(numIn(t[4], 0, 99, 0)),
          }
        : null,
    ),
    // izabrana zelja, kratko posle glasanja
    wish: isObj(d.wish) ? { name: safeText(d.wish.name, LIMITS.name), desc: safeText(d.wish.desc) } : null,
    well: { hp: numIn(d.well?.hp, 0, 1e9, 0), maxHp: numIn(d.well?.maxHp, 1, 1e9, 1) },
    // bosovi u oblasti (stari domacin ne salje: prazan niz): zivot je udeo 0..1, faza ph od `of`
    boss: list(d.boss, LIMITS.bosses, b => {
      if (!isObj(b)) return null;
      const of = Math.round(numIn(b.of, 1, 9, 1));
      return {
        id: entityId(b.id),
        name: safeText(b.name, LIMITS.name),
        hp: numIn(b.hp, 0, 1, 0),
        ph: Math.round(numIn(b.ph, 0, of - 1, 0)),
        of,
        pn: safeText(b.pn, LIMITS.name),
        im: b.im === true,
        al: safeId(b.al) ?? '', // najava mehanike: kljuc natpisa (logic/boss-alerts.js)
        at: numIn(b.at, 0, 30, 0),
        hi: safeText(b.hi, LIMITS.msg),
      };
    }),
    stage: safeText(d.stage, LIMITS.name),
    msg: safeText(d.msg, LIMITS.msg),
  };
}
