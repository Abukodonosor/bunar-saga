// Veze junaka i kula u modu 'td' (docs/TD-REDIZAJN.md, odeljci 2 i 4). Samo podaci.

// Dve omiljene vrste po junaku: kule koje on sagradi su jace i jeftinije (koliko: `bonds.fav` u content/modes/td.js).
// Junak kog ovde nema igra bez omiljenih vrsta.
export const favorites = {
  marko: ['lubarda', 'barjak'],
  gilgames: ['zid', 'barjak'],
  herkul: ['kamenomet', 'lubarda'],
  kamenko: ['kamenomet', 'svetogorov-kamen'],
  kiklop: ['kamenomet', 'strelara'],
  patuljak: ['lubarda', 'rudnik-zelja'],
  biberce: ['zmijsko-gnezdo', 'siljci'],
  perun: ['perunov-hrast', 'lubarda'],
  dazbog: ['svarogova-vatra', 'vidarica'],
  vesna: ['vidarica', 'vilinsko-kolo'],
  ravijojla: ['vilinsko-kolo', 'strelara'],
  veles: ['zmijsko-gnezdo', 'velesovo-blato'],
  svetovid: ['barjak', 'strelara'],
  stribog: ['moranin-kamen', 'svetogorov-kamen'],
  mokos: ['vidarica', 'moranin-kamen'],
  jarilo: ['svarogova-vatra', 'siljci'],
  tesla: ['perunov-hrast', 'rudnik-zelja'],
  russell: ['barjak', 'perunov-hrast'],
  azazel: ['zmijsko-gnezdo', 'svarogova-vatra'],
  mravojed: ['siljci', 'velesovo-blato'],
};

// Junakov kip: jedan po igracu, otvara se na nivou junaka `heroLevel`. Ponasanje bira KLASA junaka (`roles`), a uz
// `dmg` iz tabele dodaje se `heroShare` trenutne stete junaka koji ga je podigao.
export const kip = {
  id: 'junakov-kip',
  name: 'Junakov kip',
  cat: 'podrska',
  desc: 'Samo jedan po igraču. Bori se kao tvoj junak i jača sa njim.',
  model: 'td-junakov-kip',
  projectile: 'kugla',
  air: true,
  hp: 900,
  limit: 1,
  heroLevel: 6,
  heroShare: 1.2,
  charge: ['*'], // pune ga sve magije svog junaka
  effect: { type: 'single', target: 'strong' },
  roles: {
    tenk: { effect: { type: 'splash', status: 'stun' }, add: { radius: 2.2, dur: 0.5 } },
    borac: { effect: { type: 'splash' }, add: { radius: 2.4 } },
    strelac: { effect: { type: 'single', target: 'strong' }, add: { range: 10 } },
    čarobnjak: { effect: { type: 'chain', tags: ['lightning'], reach: 4, falloff: 0.85 }, add: { jumps: 4 } },
    lukavac: { effect: { type: 'single', status: 'poison', target: 'fresh' }, add: { dur: 5, dot: 60 } },
    podrška: { effect: { type: 'heal' }, add: { heal: 40, well: 5 } },
  },
  levels: [
    { cost: 250, dmg: 60, range: 7, atkCd: 1.4 },
    { cost: 325, dmg: 100, range: 7.3, atkCd: 1.35 },
    { cost: 600, dmg: 170, range: 7.6, atkCd: 1.3 },
    { cost: 1000, dmg: 280, range: 8, atkCd: 1.25 },
    { cost: 1500, dmg: 440, range: 8.5, atkCd: 1.2 },
  ],
};
