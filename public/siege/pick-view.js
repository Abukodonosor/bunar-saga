// Izbor junaka na telefonu: prosiren spisak junaka za `view` (domacin -> telefon). CISTO (testira se u node-u).
// Svaki pogled nosi lak spisak (ime, uloga, blizu/daleko, druzina, model, ko ga je uzeo); tekstovi magija idu samo
// kad je full (jednom po ekranu izbora i posle ponovnog ulaska telefona), jer domacin salje pogled 10x/s, a server
// prenosi najvise 64 KB po poruci. Telefon pamti tekstove po id-u junaka. Uz tekstove idu i osnovne vrednosti za
// trake (zivot, snaga, domet, brzina, tezina) i ikonica svake magije: sadrzaj nema slicice magija, pa se vrsta
// ikonice i boja (stihija) izvode iz efekata i oznaka magije.
import { PICK_GROUPS, LIMITS } from '../engine/net/protocol.js';

const PICK_DESC = LIMITS.desc; // najduzi opis magije koji ide telefonu (znakova)

// boja kartice dok portret ne stigne: po druzini (junaci nemaju svoju boju)
const GROUP_COLOR = { predanja: '#b0603a', bogovi: '#d9a441', vizionari: '#4f86c6', cudni: '#8a5cd8' };

const cut = (s, n) => (typeof s === 'string' ? s.slice(0, n) : '');
const r1 = v => Math.round(v * 10) / 10;
const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

// tezina igranja 1..3 kad je junak nema u sadrzaju: po ulozi (tenk i strelac prasta greske, lukavac i carobnjak
// traze nisan i vreme)
const ROLE_DIFF = { tenk: 1, strelac: 1, borac: 2, podrška: 2, čarobnjak: 3, lukavac: 3 };

// osnovne vrednosti junaka na 1. nivou; snaga = steta u sekundi osnovnog napada
export function heroStats(h) {
  const b = h?.base ?? {};
  const diff = Number.isInteger(h?.difficulty) ? h.difficulty : (ROLE_DIFF[h?.role] ?? 2);
  return {
    hp: Math.round(num(b.hp)),
    dps: r1(num(b.atkCd) > 0 ? num(b.dmg) / b.atkCd : num(b.dmg)),
    range: r1(num(b.range)),
    speed: r1(num(b.speed)),
    diff: Math.min(3, Math.max(1, diff)),
  };
}

// stihija po oznakama magije (prva koja se nadje u ovom redu)
const ELEMENT_TAGS = [
  ['lightning', ['lightning', 'thunder']],
  ['fire', ['fire', 'sun']],
  ['wind', ['wind']],
  ['dark', ['dark']],
  ['water', ['water']],
  ['nature', ['nature']],
  ['earth', ['earth']],
  ['light', ['light']],
  ['thread', ['thread']],
  ['heavy', ['heavy']],
];
// znak stihije za projektil te stihije i magiju bez jaceg obelezja
const ELEMENT_ICON = { lightning: 'storm', fire: 'fire', wind: 'wind', dark: 'dark' };
// ikonica magije po efektima na vrhu (ugnezdeni su posledica, npr. steta posle jurisa): kretanje, prizivanje, zid,
// projektil, lecenje, stit, polje, aura; stihija (grom, vatra, vetar, tama) boji ikonicu i daje znak projektilu i
// magiji bez drugog obelezja
export function abilityIcon(a) {
  const tags = new Set(Array.isArray(a?.tags) ? a.tags : []);
  const el = ELEMENT_TAGS.find(([, ts]) => ts.some(t => tags.has(t)))?.[0] ?? null;
  const fx = new Set(
    (Array.isArray(a?.effects) ? a.effects : []).map(e =>
      e?.type === 'buff' && e.stat === 'armor' ? 'armor' : e?.type,
    ),
  );
  const first = a?.effects?.[0]?.type;
  const has = (...ts) => ts.some(t => fx.has(t));
  const elIcon = ELEMENT_ICON[el];
  let icon;
  if (first === 'dash' || first === 'blink') icon = 'dash';
  else if (first === 'leap') icon = 'leap';
  else if (has('summon')) icon = 'summon';
  else if (has('wall')) icon = 'wall';
  else if (has('missile', 'chain')) icon = elIcon ?? 'missile';
  else if (has('heal', 'revive', 'drain')) icon = 'heal';
  else if (has('shield', 'armor')) icon = 'shield';
  else if (has('zone', 'delay', 'barrage')) icon = 'zone';
  else if (has('aura', 'buff')) icon = 'aura';
  else icon = elIcon ?? 'strike';
  return { icon, el };
}

export function pickView(content, players, me, { full = false } = {}) {
  const all = (Array.isArray(content) ? content : (content?.heroes ?? [])).filter(h => h && !h.draft);
  const taken = new Map(); // id junaka -> { slot, name } prvog drugog igraca koji ga je izabrao
  [...(players?.entries() ?? [])].forEach(([id, p], i) => {
    if (id !== me && p?.hero && !taken.has(p.hero)) taken.set(p.hero, { slot: i + 1, name: cut(p.name, 12) });
  });
  const group = h => (PICK_GROUPS.includes(h.group) ? h.group : 'cudni');
  const heroes = all.map(h => ({
    id: h.id,
    name: cut(h.name, 24) || h.id,
    role: cut(h.role, 24),
    cls: h.class === 'ranged' ? 'ranged' : 'melee',
    group: group(h),
    model: h.model ?? h.id,
    color: GROUP_COLOR[group(h)],
    takenBy: taken.get(h.id)?.slot ?? null,
    takenName: taken.get(h.id)?.name ?? '',
  }));
  if (!full) return { heroes };
  const text = a => ({ name: cut(a?.name, 24), desc: cut(a?.desc, PICK_DESC), ...abilityIcon(a) });
  const heroInfo = all.map(h => ({
    id: h.id,
    // cetvrta magija je ultimate (isti raspored kao dugmad magija)
    abilities: (h.abilities ?? []).slice(0, 4).map((a, i) => ({ ...text(a), ult: i === 3 })),
    passive: h.passive ? text(h.passive) : null,
    stats: heroStats(h),
  }));
  return { heroes, heroInfo };
}
