// Napredak kampanje: koje zone su ociscene. CISTO. Domacin ga cuva u localStorage, pa je zapis SPOLJNI podatak:
// uvek prolazi kroz parseProgress (nepoznato ili pokvareno = prazan napredak).
import { CAMPAIGN, ZONES } from './zones.js';

export const PROGRESS_KEY = 'tda.progress';
export const emptyProgress = () => ({ cleared: [] });

export function parseProgress(raw) {
  let o = raw;
  if (typeof raw === 'string')
    try {
      o = JSON.parse(raw);
    } catch {
      return emptyProgress();
    }
  const cleared = Array.isArray(o?.cleared) ? o.cleared.filter(id => typeof id === 'string' && ZONES[id]) : [];
  return { cleared: [...new Set(cleared)] };
}

// Dolina i prva zona kampanje su uvek otvorene; ostale kad je prethodna ociscena.
export function isUnlocked(progress, id) {
  if (!ZONES[id]) return false;
  const i = CAMPAIGN.indexOf(id);
  return i <= 0 || progress.cleared.includes(CAMPAIGN[i - 1]);
}

export const markCleared = (progress, id) =>
  ZONES[id] && !progress.cleared.includes(id) ? { cleared: [...progress.cleared, id] } : progress;
