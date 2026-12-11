// Izbor junaka na telefonu: prosiren spisak junaka za `view` (domacin -> telefon). CISTO (testira se u node-u).
// Svaki pogled nosi lak spisak (ime, uloga, blizu/daleko, druzina, model, ko ga je uzeo); tekstovi magija idu samo
// kad je full (jednom po ekranu izbora i posle ponovnog ulaska telefona), jer domacin salje pogled 10x/s, a server
// prenosi najvise 64 KB po poruci. Telefon pamti tekstove po id-u junaka.
import { PICK_GROUPS, LIMITS } from '../engine/net/protocol.js';

const PICK_DESC = LIMITS.desc; // najduzi opis magije koji ide telefonu (znakova)

// boja kartice dok portret ne stigne: po druzini (junaci nemaju svoju boju)
const GROUP_COLOR = { predanja: '#b0603a', bogovi: '#d9a441', vizionari: '#4f86c6', cudni: '#8a5cd8' };

const cut = (s, n) => (typeof s === 'string' ? s.slice(0, n) : '');

// content: registar (content.heroes) ili niz junaka; players: Map id -> { hero, name? } (redosled = slot 1..);
// me: id igraca kome ide pogled. Vraca { heroes } ili, sa full, { heroes, heroInfo }.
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
  const text = a => ({ name: cut(a?.name, 24), desc: cut(a?.desc, PICK_DESC) });
  const heroInfo = all.map(h => ({
    id: h.id,
    // cetvrta magija je ultimate (isti raspored kao dugmad magija)
    abilities: (h.abilities ?? []).slice(0, 4).map((a, i) => ({ ...text(a), ult: i === 3 })),
    passive: h.passive ? text(h.passive) : null,
  }));
  return { heroes, heroInfo };
}
