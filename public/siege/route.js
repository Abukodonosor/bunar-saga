// Poruka telefona (vec prosla parsePhoneMsg) -> sta domacin radi sa njom. CISTO.
// Vraca { input } (palice), { cmd } (komanda simulacije), { lobby } (izbor junaka, spremnost, ime), { auto } (bot
// preuzima junaka igraca dok igrac ne dodirne kontrole) ili null.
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
      // `shop` samo kad ga telefon posalje (kula-prodavnica); bez njega domacin bira kulu u dometu
      return { cmd: m.shop ? { kind: 'buy', item: m.item, shop: m.shop } : { kind: 'buy', item: m.item } };
    case 'recall':
      return { cmd: { kind: 'recall' } };
    case 'guard':
      return { cmd: { kind: 'guard' } };
    case 'choose':
      return { cmd: { kind: 'choose', option: m.option } };
    case 'repair':
      return { cmd: m.gate ? { kind: 'repair', gate: m.gate } : { kind: 'repair', tower: m.tower } };
    case 'upgrade':
      return {
        cmd: { kind: 'upgrade', tower: m.tower, ...(m.branch === undefined ? {} : { branch: m.branch }) },
      };
    case 'tdPath':
      return { cmd: { kind: 'path', on: m.v } };
    case 'tdPick':
      return { cmd: { kind: 'pick', type: m.type } };
    case 'tdSel':
      return { cmd: m.tower === undefined ? { kind: 'select', x: m.x, z: m.z } : { kind: 'select', tower: m.tower } };
    case 'build':
      // TD: bez polja simulacija gradi ispred junaka
      return {
        cmd: m.cx === undefined ? { kind: 'build', type: m.type } : { kind: 'build', type: m.type, cx: m.cx, cz: m.cz },
      };
    case 'sell':
      return { cmd: { kind: 'sell', tower: m.tower } };
    case 'talent':
      return { cmd: { kind: 'talent', node: m.node } };
    case 'vote':
      return { cmd: { kind: 'vote', option: m.option } };
    case 'pick':
    case 'ready':
    case 'hello':
      return { lobby: m };
    case 'auto':
      return { auto: m.v === true };
    default:
      return null;
  }
}

// Da li poruka znaci "igrac je preuzeo kontrolu" (Auto se gasi): palica pomerena ili nisan, ili bilo koja komanda
// junaku (magija, kupovina, predmet, meta, povratak...). Glas za zelju tima i izbor poboljsanja nisu upravljanje
// junakom, pa Auto ostaje. Nulti `in` (pusten palac, ponovno slanje posle hello) takodje ne gasi Auto.
export function takesControl(rt) {
  if (!rt) return false;
  if (rt.input) {
    const i = rt.input;
    return !!(i.mx || i.my || Number.isFinite(i.ax) || Number.isFinite(i.ay));
  }
  if (rt.cmd) return !['vote', 'choose', 'talent', 'pick', 'path', 'select'].includes(rt.cmd.kind);
  return false;
}
