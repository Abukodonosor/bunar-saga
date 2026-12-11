// Pravljenje talent stabla od podataka junaka (docs/TALENTI.md). Svaki rang magije je jedan cvor, a opis cvora se
// pise iz razlike brojki, pa uvek odgovara onome sto igra radi. Rezultat je ravan spisak cvorova; engine zna samo
// njihove tipove. Junakov fajl dodaje ono sto je njegovo: preporucenu prvu magiju, redosled i dva cvora statova.

export const HERO_BRANCH = 4;
const RANK_LEVELS = [3, 6, 10]; // nivo od kog moze I, II, III
const ROMAN = ['I', 'II', 'III'];

const STATUS = {
  stun: 'omama',
  slow: 'usporenje',
  root: 'vezivanje',
  chill: 'mraz',
  burning: 'gorenje',
  blind: 'zaslepljenje',
  marked: 'obeležje',
  charged: 'naelektrisanje',
  wet: 'kvašenje',
  silence: 'ućutkivanje',
  gathered: 'skupljanje',
};
const STAT = { dmg: 'napad', atkSpeed: 'brzina napada', speed: 'brzina', armor: 'oklop', power: 'Mudrost' };
const EFFECT = {
  damage: 'šteta',
  heal: 'lečenje',
  shield: 'štit',
  zone: 'polje',
  aura: 'aura',
  summon: 'prizvani',
  wall: 'zid',
  missile: 'projektil',
  chain: 'lanac',
  pull: 'privlačenje',
  knock: 'odbacivanje',
  dash: 'juriš',
  leap: 'skok',
  delay: 'novi udar',
  barrage: 'kiša udaraca',
  drain: 'žrtva života',
  revive: 'oživljavanje',
  execute: 'dokrajčenje',
  blink: 'skok kroz prostor',
};
// polje -> [naziv, jedinica]
const FIELD = {
  dist: ['daljina', ''],
  dur: ['trajanje', ' s'],
  value: ['jačina', '%'],
  pct: ['deo života', '%'],
  ratio: ['udeo', '%'],
  falloff: ['snaga posle skoka', '%'],
  count: ['broj', ''],
  range: ['domet', ''],
  pierce: ['probija meta', ''],
  jumps: ['skokova', ''],
  width: ['širina', ''],
  radius: ['krug', ''],
  interval: ['razmak udaraca', ' s'],
  speed: ['brzina', ''],
};

const n = v => String(Math.round(v * 100) / 100).replace('.', ',');
const isNum = v => typeof v === 'number';
const label = e =>
  (e?.type === 'status' && STATUS[e.status]) || (e?.type === 'buff' && STAT[e.stat]) || EFFECT[e?.type] || 'efekat';

function findKey(list, key) {
  if (/^\d+$/.test(key)) return list[+key] ?? null;
  for (const e of list ?? []) {
    if (e.key === key) return e;
    const sub = Array.isArray(e.effects) ? findKey(e.effects, key) : null;
    if (sub) return sub;
  }
  return null;
}

function change(name, unit, a, b) {
  const k = unit === '%' ? 100 : 1;
  return `${name} ${isNum(a) ? `${n(a * k)} → ` : ''}${n(b * k)}${unit}`;
}

// now = brojke magije pre ovog ranga (menja se usput, da sledeci rang pise tacnu razliku)
function describe(r, now) {
  const out = [];
  if (r.cd !== undefined) (out.push(change('hlađenje', ' s', now.cd, r.cd)), (now.cd = r.cd));
  if (r.every !== undefined) (out.push(change('na svakih', '', now.every, r.every)), (now.every = r.every));
  if (r.range !== undefined) (out.push(change('domet', '', now.range, r.range)), (now.range = r.range));
  if (r.mult !== undefined) out.push(`+${Math.round((r.mult - 1) * 100)}% jačine`);
  if (r.radius !== undefined) out.push(`+${Math.round((r.radius - 1) * 100)}% kruga`);
  for (const key in r.patch ?? {}) {
    const e = findKey(now.effects, key);
    for (const f in r.patch[key]) {
      const v = r.patch[key][f],
        id = `${key}.${f}`,
        from = now.seen[id] ?? e?.[f];
      if (FIELD[f] && isNum(v)) out.push(`${label(e)}: ${change(FIELD[f][0], FIELD[f][1], from, v)}`);
      else out.push(`${label(e)}: jače dejstvo`);
      now.seen[id] = v;
    }
  }
  for (const e of r.add ?? []) out.push(`dodaje: ${label(e)}${isNum(e.dur) ? ` ${n(e.dur)} s` : ''}`);
  const text = [...new Set(out)].join(', ');
  return text ? text[0].toUpperCase() + text.slice(1) + '.' : 'Jače dejstvo.';
}

// hero: podatak junaka. first: magija (0-2) koju dobija ko ne izabere; order: redosled kojim ih uzimaju botovi;
// stats: dva cvora [{ id, name, desc, stats, max }] koja su samo njegova.
export function stablo(hero, { first = 0, order = [0, 1, 2], stats = [] } = {}) {
  const nodes = [];
  hero.abilities.forEach((ab, slot) => {
    const open = `magija-${slot + 1}`;
    nodes.push({ id: open, branch: slot, type: 'unlock', slot, name: ab.name, desc: ab.desc });
    const now = { cd: ab.cd, range: ab.range, effects: ab.effects, seen: {} };
    let prev = open;
    (ab.ranks ?? []).forEach((r, i) => {
      const id = `${open}-rang-${i + 1}`;
      nodes.push({
        id,
        branch: slot,
        type: 'rank',
        slot,
        rank: i + 1,
        level: RANK_LEVELS[i] ?? r.level,
        needs: [prev],
        name: `${ab.name} ${ROMAN[i] ?? i + 1}`,
        desc: describe(r, now),
      });
      prev = id;
    });
    nodes.push({
      id: `${open}-moc`,
      branch: slot,
      type: 'power',
      slot,
      power: 1.08,
      cd: 0.96,
      max: 2,
      needs: [open],
      name: 'Moć',
      desc: `${ab.name}: +8% jačine i 4% kraće hlađenje.`,
    });
  });
  const P = hero.passive;
  (P?.ranks ?? []).forEach((r, i) =>
    nodes.push({
      id: `pasiva-${i + 1}`,
      branch: HERO_BRANCH,
      type: 'passive',
      rank: i + 1,
      level: r.level,
      ...(i ? { needs: [`pasiva-${i}`] } : {}),
      name: `${P.name} ${ROMAN[i + 1]}`,
      desc: describe(r, { cd: P.cd, every: P.every, range: P.range, effects: P.effects, seen: {} }),
    }),
  );
  for (const x of stats) nodes.push({ max: 3, ...x, branch: HERO_BRANCH, type: 'stats' });
  if (hero.transform)
    nodes.push({
      id: 'preobrazaj',
      branch: HERO_BRANCH,
      type: 'transform',
      level: hero.transform.level,
      name: hero.transform.name,
      desc: 'Preobražaj: novi lik, više života i jači napad do kraja partije.',
    });
  return { id: hero.id, first, order, unlock: { levels: [1, 2, 4], ult: 6 }, nodes };
}
