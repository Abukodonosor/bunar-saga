// Poruke izmedju telefona i domacina (sadrzaj `data` u relej omotacu, vidi docs/PLAN.md, odeljak 4). CISTO.
// Poruke su SPOLJNI podaci: svaka prolazi kroz parser pre nego sto stigne do igre; nepoznato ili lose = null.
import { cleanName } from './names.js';
import { TOWER_IDS } from './towers.js';
import { CHARS } from './chars.js';
import { ZONES } from './zones.js';

// Kod sobe iz teksta: sam kod ("abcd") ili ceo link sa QR koda (".../pad/?room=ABCD"). Inace null.
export function parseRoomCode(text) {
  const s = String(text ?? '').trim();
  const fromLink = s.match(/[?&]room=([A-Za-z]{4})(?![A-Za-z])/);
  const raw = fromLink ? fromLink[1] : /^[A-Za-z]{4}$/.test(s) ? s : null;
  return raw ? raw.toUpperCase() : null;
}

const axis = v => Math.sign(Number(v) || 0);

// Telefon -> domacin.
export function parsePhoneMsg(d) {
  if (!d || typeof d !== 'object') return null;
  switch (d.k) {
    case 'name':
      return { k: 'name', v: cleanName(d.v) };
    case 'char':
      return Number.isInteger(d.i) && d.i >= 0 && d.i < CHARS.length ? { k: 'char', i: d.i } : null;
    case 'ready':
      return { k: 'ready', v: d.v === true };
    case 'move': {
      const dx = axis(d.dx),
        dy = dx ? 0 : axis(d.dy); // samo jedna osa
      return dx || dy ? { k: 'move', dx, dy } : null;
    }
    case 'build':
      return TOWER_IDS.includes(d.tower) ? { k: 'build', tower: d.tower } : null;
    case 'sell':
    case 'go':
    case 'power':
    case 'hello':
      return { k: d.k };
    default:
      return null;
  }
}

const int = (v, lo, hi, dflt = lo) => (Number.isInteger(v) && v >= lo && v <= hi ? v : dflt);
const PHASES = ['lobby', 'hub', 'build', 'wave', 'won', 'lost'];
const POWER_IDS = CHARS.map(c => c.id);

// Domacin -> telefon. Telefon veruje domacinu, ali i dalje ne pusta cudne vrednosti u DOM.
export function parseHostMsg(d) {
  if (!d || typeof d !== 'object') return null;
  if (d.k === 'slot') return { k: 'slot', n: int(d.n, 1, 8, 1), color: int(d.color, 0, 7) };
  if (d.k === 'lobby')
    return {
      k: 'lobby',
      ch: int(d.ch, 0, CHARS.length - 1),
      name: cleanName(d.name),
      ready: d.ready === true,
      count: int(d.count, 0, 8),
    };
  if (d.k === 'state') {
    const can = {};
    for (const id of TOWER_IDS) can[id] = d.can?.[id] === true;
    return {
      k: 'state',
      phase: PHASES.includes(d.phase) ? d.phase : 'lobby',
      wishes: int(d.wishes, 0, 1e6),
      clean: int(d.clean, 0, 100),
      wave: int(d.wave, 0, 99),
      waves: int(d.waves, 0, 99),
      timer: int(d.timer, 0, 999),
      can,
      sell: int(d.sell, 0, 1e4),
      tower: TOWER_IDS.includes(d.tower) ? d.tower : null,
      msg: typeof d.msg === 'string' ? d.msg.slice(0, 40) : '',
      ch: int(d.ch, 0, CHARS.length - 1),
      zone: ZONES[d.zone] ? d.zone : null,
      locked: d.locked === true,
      count: int(d.count, 0, 9),
      power: {
        id: POWER_IDS.includes(d.power?.id) ? d.power.id : null,
        ready: d.power?.ready === true,
        cd: int(d.power?.cd, 0, 999),
      },
    };
  }
  return null;
}
