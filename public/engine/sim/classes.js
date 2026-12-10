// Klase junaka: melee (blizina, zamah pogadja vise njih u luku) i ranged (daljina, projektili).
// Ovde su samo opsta pravila i podrazumevane vrednosti; brojke junaka su u sadrzaju.
export const CLASSES = ['melee', 'ranged'];

// Granice koje validator proverava za junake sa klasom (melee drzi liniju, ranged je krhak i gadja izdaleka).
export const CLASS_RULES = {
  melee: { hp: [550, 1e5], armor: [3, 200], range: [0.5, 2.6] },
  ranged: { hp: [1, 560], armor: [-20, 3], range: [4.5, 20] },
};

// Podrazumevano: zamah u luku od 120 stepeni, domet malo veci od dometa napada, ostali dobijaju 60% stete.
export const CLEAVE_DEFAULT = { arc: 120, pct: 0.6 };
export const PROJECTILE_DEFAULT = { speed: 16, kind: 'strela' };

// Klasa iz podataka: `class`, inace iz vrste napada (stari nacrti).
export const classOf = def => def.class || (def.attack?.kind === 'ranged' ? 'ranged' : 'melee');

// Zamah melee junaka: { arc (stepeni), r, pct } ili null. Stari zapis `cleave: 1.2` (krug oko mete) vraca { legacy }.
export function cleaveOf(def, range) {
  const c = def.attack?.cleave;
  if (typeof c === 'number') return c > 0 ? { legacy: c, pct: 0.5 } : null;
  // podrazumevani zamah dobija samo junak sa izricitom klasom (nacrti i test junaci ostaju kakvi su)
  if (!def.class || def.attack?.kind !== 'melee' || c === false) return null;
  const o = c && typeof c === 'object' ? c : {};
  return {
    arc: o.arc ?? CLEAVE_DEFAULT.arc,
    r: o.r ?? range + 0.8,
    pct: o.pct ?? CLEAVE_DEFAULT.pct,
  };
}
