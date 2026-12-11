// Zajednicka pravila za modove: statusi i kombinacije magija medju junacima. Mod ih uvozi i moze da menja.
// Status je skup opstih zastavica (stun, root, slow, dot, miss, vuln, armor, silence) koje engine razume.
export const statuses = [
  { id: 'stun', name: 'Omamljen', stun: true },
  { id: 'root', name: 'Vezan korenjem', root: true },
  { id: 'slow', name: 'Usporen', slow: 0.35 },
  { id: 'chill', name: 'Promrzao', slow: 0.3 },
  { id: 'charged', name: 'Naelektrisan', vuln: 0.05 },
  { id: 'wet', name: 'Mokar' },
  { id: 'burning', name: 'Gori', dot: true },
  { id: 'poison', name: 'Otrovan', dot: true }, // otrovna glava zmaja, kotao Babe Roge
  { id: 'blind', name: 'Zaslepljen', miss: 0.5 },
  { id: 'marked', name: 'Obelezen', vuln: 0.25 },
  { id: 'gathered', name: 'Skupljen' },
  { id: 'silence', name: 'Bez glasa', silence: true },
];

// Kombinacija: kad magija sa oznakom `tag` pogodi metu sa statusom `status`, dobija bonus.
export const combos = [
  // Teslina ili Perunova munja na naelektrisanom: jace, skace dalje i vise puta
  { status: 'charged', tag: 'lightning', bonus: { mult: 1.5, jumps: 2, range: 1.3 } },
  // munja na mokrom (Vesnino prolece kvasi neprijatelje)
  { status: 'wet', tag: 'lightning', bonus: { mult: 1.4, jumps: 1 } },
  // Vesnino korenje + Perunov grom: dupli pogodak i kratka omama
  {
    status: 'root',
    tag: 'thunder',
    bonus: { mult: 1.6, effect: { type: 'status', status: 'stun', dur: 0.8, shape: 'target' } },
  },
  // vezan neprijatelj ne moze da izbegne tezak udarac (Markov zamah, Herkulov tresak)
  { status: 'root', tag: 'heavy', bonus: { mult: 1.5 } },
  // mravojedov jezik skupi gomilu: svaka magija po povrsini je jaca
  { status: 'gathered', tag: 'aoe', bonus: { mult: 1.4 } },
  // zaslepljen neprijatelj ne vidi Biberceta: lukavi udarci su jaci
  { status: 'blind', tag: 'trick', bonus: { mult: 1.5 } },
  // vatra na promrzlom (Dazbog posle Morane) gori jace
  { status: 'chill', tag: 'fire', bonus: { mult: 1.3, consume: true } },

  // --- JUNACI-2: Dazbog, Ravijojla, Russell, Svetovid, Stribog, Mokos, Jarilo ---
  // Stribogov vetar raspiruje vatru (Dazbogova zega, Jarilova baklja): jace i plamen prelazi na okolne
  {
    status: 'burning',
    tag: 'wind',
    bonus: {
      mult: 1.3,
      effect: { type: 'status', status: 'burning', shape: 'circle', radius: 2.5, dur: 2, value: 15 },
    },
  },
  // vetar na mokrom (Vesnina livada) ledi: meta promrzne (a vatra na promrzlom gori jace)
  {
    status: 'wet',
    tag: 'wind',
    bonus: { mult: 1.2, effect: { type: 'status', status: 'chill', shape: 'target', dur: 2 } },
  },
  // Russellova svetlost na zaslepljenom (Dazbogov blesak, Bibercetov biber): jaca
  { status: 'blind', tag: 'light', bonus: { mult: 1.35 } },
  // Mokosina sudbina se ispuni teskim udarcem (Svetovid, Marko): +40% stete, obelezje se trosi
  { status: 'marked', tag: 'heavy', bonus: { mult: 1.4, consume: true } },
  // --- JUNACI-1: Gilgames, Herkules, Kamenko, Kiklop, Patuljak, Azazel, Veles ---
  // Velesova mocvara/stap kvase, a Kamenkov potres ili Patuljkov tunel/okno (zemlja) pretvore vodu u blato:
  // jaci udarac i mete zaglavljene u blatu (vezane)
  {
    status: 'wet',
    tag: 'earth',
    bonus: { mult: 1.3, effect: { type: 'status', status: 'root', dur: 1, shape: 'target' } },
  },
  // Azazelov mrak nalazi obelezenu metu (Gilgamesov mac, Biberceva meta, Kiklopovo oko); samo oznaka `dark`, da se
  // ne menja balans postojecih teskih udaraca
  { status: 'marked', tag: 'dark', bonus: { mult: 1.3 } },
  // --- kraj JUNACI-1 ---
];
