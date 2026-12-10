// Poruka telefona (vec prosla parsePhoneMsg) -> sta domacin radi sa njom. CISTO.
// Vraca { input } (palice), { cmd } (komanda simulacije), { lobby } (izbor junaka, spremnost, ime) ili null.
// Ovo je jedino mesto gde se protokol telefona (k: ...) sreće sa komandama simulacije (kind: ...).
export function route(m) {
  if (!m) return null;
  switch (m.k) {
    case 'in':
      return { input: { mx: m.mx, my: m.my, ax: m.ax, ay: m.ay }, seq: m.seq };
    case 'cast':
      // magija sme da nosi sopstveni smer (mis / desna palica u trenutku pritiska)
      return { cmd: { kind: 'cast', slot: m.slot }, aim: m.ax !== undefined ? { ax: m.ax, ay: m.ay } : null };
    case 'target':
      if (m.tap) return { cmd: { kind: 'targetAt', x: m.tap.x, z: m.tap.z } };
      return { cmd: { kind: 'target', id: m.id ?? null } };
    case 'item':
      return { cmd: { kind: 'item', slot: m.slot, act: m.act } };
    case 'buy':
      return { cmd: { kind: 'buy', item: m.item } };
    case 'vote':
      return { cmd: { kind: 'vote', option: m.option } };
    case 'pick':
    case 'ready':
    case 'hello':
      return { lobby: m };
    default:
      return null;
  }
}
