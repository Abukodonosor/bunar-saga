// Ciste pomocne funkcije telefona (bez DOM-a, testiraju se u node-u): tekst statova, da li moze da se kupi,
// mini-mapa (raspored, tap -> svet, najbliza tacka).
import { QMAX } from '../engine/net/protocol.js';
import { FLAG } from '../engine/net/snapshot.js';

// "+12 napad"; nepoznat stat ostaje sa svojim kljucem (sadrzaj moze da doda nov stat pre prevoda)
export function statLines(stats, t) {
  return (stats ?? []).map(({ k, v }) => {
    const key = `stat.${k}`;
    const label = t(key);
    return `${v > 0 ? '+' : ''}${v} ${label === key ? k : label}`;
  });
}

export const invFull = inv => (inv ?? []).every(Boolean);

// razlog zasto se ne moze kupiti: 'far' | 'poor' | 'full' | null (moze)
export function shopBlock(item, view) {
  if (!view?.shop?.near) return 'far';
  if (item.can === true) return null;
  if ((view.hero?.gold ?? 0) < item.cost) return 'poor';
  const stacks = (view.inv ?? []).some(x => x && x.id === item.id && x.use); // napici se slazu u isto mesto
  if (!item.book && !stacks && invFull(view.inv)) return 'full';
  if (item.can === false) return 'poor';
  return null;
}

export const cdFrac = a => (a && a.cdMax > 0 ? Math.min(1, Math.max(0, a.cd / a.cdMax)) : 0);
export const fmtSec = s => (s >= 10 ? String(Math.ceil(s)) : (Math.ceil(s * 10) / 10).toFixed(1));

// pravougaonik mape unutar platna (cw x ch), cuva odnos stranica mape
export function mapRect(cw, ch, w, h) {
  const s = Math.min(cw / w, ch / h);
  const dw = w * s,
    dh = h * s;
  return { x0: (cw - dw) / 2, y0: (ch - dh) / 2, dw, dh };
}
export const qToPx = (qx, qz, r) => [r.x0 + (qx / QMAX) * r.dw, r.y0 + (qz / QMAX) * r.dh];

// tap na platnu -> tacka u svetu (jedinice mape) ili null van mape
export function tapToWorld(px, py, r, w, h) {
  const u = (px - r.x0) / r.dw,
    v = (py - r.y0) / r.dh;
  if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1)) return null;
  return { x: Math.round(u * w * 100) / 100, z: Math.round(v * h * 100) / 100 };
}

// Prikaz B, dodir na 3D svet: najblizi ziv neprijatelj (ili neprijateljska zgrada) tacki na tlu (x, z), u krugu
// maxR polja (+ njegov poluprecnik). ents su entiteti snimka (engine/net/snapshot.js). null = nikog blizu.
export function nearestFoe(ents, x, z, maxR = 2.2) {
  let best = null,
    bd = Infinity;
  for (const e of ents ?? []) {
    if (!(e.flags & FLAG.foe) || e.flags & FLAG.dead || e.type === 'projectile' || e.type === 'zone') continue;
    const rr = maxR + (e.r ?? 0.4),
      d = (e.x - x) ** 2 + (e.z - z) ** 2;
    if (d <= rr * rr && d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}

// indeks najblize tacke u ravnom nizu [qx, qz, ...] (za trenutni odziv na telefonu pre odgovora domacina)
export function nearestIndex(points, qx, qz, maxD = Infinity) {
  let best = -1,
    bd = maxD * maxD;
  for (let i = 0; i + 1 < points.length; i += 2) {
    const d = (points[i] - qx) ** 2 + (points[i + 1] - qz) ** 2;
    if (d < bd) {
      bd = d;
      best = i / 2;
    }
  }
  return best;
}
