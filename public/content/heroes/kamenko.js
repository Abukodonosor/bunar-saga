// Kamenko: melee kameni tenk. Kameni zid koji horda ne prelazi, potres sa upozorenjem koji vezuje (kombinacija sa
// teskim udarcima i Perunovim gromom), izazov koji vuce hordu na njega i ultimate kameni oblik: tvrdjava koja
// usporava i melje sve oko sebe dok kameni strazari mame hordu.
const strazar = dur => ({
  model: 'kamenko',
  hp: { base: 380, perLevel: 60 },
  dmg: { base: 18, perLevel: 4 },
  armor: 6,
  range: 1.4,
  atkCd: 1.2,
  speed: 3,
  dur,
  taunt: true,
  radius: 0.4,
});

export default {
  id: 'kamenko',
  name: 'Kamenko',
  group: 'predanja',
  class: 'melee',
  role: 'tenk',
  model: 'kamenko',
  desc: 'Kameni junak, tvrd kao stena. Diže zidove, trese zemlju i vuče hordu na sebe da bi ostali mogli da udaraju.',
  base: { hp: 800, dmg: 36, armor: 7, speed: 3.6, range: 1.6, atkCd: 1.2, regen: 2.2 },
  grow: { hp: 82, dmg: 4.4, armor: 0.5, regen: 0.3 },
  // kamene pesnice: srednji luk, puna sila i na ostale
  attack: { kind: 'melee', cleave: { arc: 120, r: 2.3, pct: 0.55 } },
  passive: {
    id: 'kamenko-stena',
    name: 'Tvrd kao stena',
    desc: 'Ko udari Kamenka, odbije se od kamena: 30 (+8 po nivou) štete i usporenje 1,5 s napadaču; jednom u 3 s (od 7. nivoa u 2 s).',
    on: 'damaged',
    cd: 3,
    tags: ['earth'],
    effects: [
      { type: 'damage', shape: 'target', amount: { base: 30, perLevel: 8 }, atk: 0.3 },
      { type: 'status', status: 'slow', shape: 'target', dur: 1.5 },
    ],
    ranks: [{ level: 7, cd: 2 }],
  },
  abilities: [
    {
      id: 'kamenko-zid',
      name: 'Kameni zid',
      desc: 'Podigne kameni zid od 7 m poprečno na nišan: horda ne prolazi 5 s, a ko ga dodirne biva usporen.',
      cd: 14,
      target: 'point',
      range: 7,
      aim: { shape: 'wall', length: 7, width: 1.1 },
      tags: ['earth'],
      effects: [
        {
          type: 'wall',
          key: 'zid',
          length: 7,
          width: 1.1,
          dur: 5,
          tick: 0.5,
          model: 'kameni-zid',
          effects: [{ type: 'status', status: 'slow', dur: 1, value: 0.45, scale: false }],
        },
      ],
      ranks: [
        { level: 4, patch: { zid: { dur: 6 } } },
        { level: 7, cd: 11, radius: 1.25 },
        // preobrazaj: zid je od siljatih stena
        {
          level: 10,
          patch: {
            zid: {
              dur: 7,
              effects: [
                { type: 'status', status: 'slow', dur: 1, value: 0.45, scale: false },
                { type: 'damage', amount: { base: 14, perLevel: 3 } },
              ],
            },
          },
        },
      ],
    },
    {
      id: 'kamenko-potres',
      name: 'Potres',
      desc: 'Udari o tlo: posle 0,9 s zemlja se otvori na izabranom mestu (krug 3 m), nanese štetu i veže neprijatelje 1,4 s.',
      cd: 10,
      target: 'point',
      range: 8,
      aim: { shape: 'circle', r: 3 },
      tags: ['earth', 'aoe'],
      effects: [
        {
          type: 'delay',
          key: 'potres',
          t: 0.9,
          radius: 3,
          model: 'potres',
          effects: [
            { type: 'damage', amount: { base: 85, perLevel: 20 }, atk: 0.6 },
            { type: 'status', key: 'vezan', status: 'root', dur: 1.4 },
          ],
        },
      ],
      ranks: [
        { level: 4, radius: 1.15 },
        { level: 7, cd: 8, patch: { vezan: { dur: 1.8 } } },
        // preobrazaj: tlo se otvori jos jednom
        {
          level: 10,
          add: [
            {
              type: 'delay',
              t: 1.8,
              radius: 2.2,
              model: 'potres',
              effects: [
                { type: 'damage', amount: { base: 50, perLevel: 10 } },
                { type: 'status', status: 'stun', dur: 0.6 },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'kamenko-izazov',
      name: 'Izazov kamena',
      desc: 'Kamenko udari pesnicom o grudi: neprijatelji u krugu od 5 m dovučeni su 2,5 m ka njemu i skupljeni, a on dobije štit i +6 oklopa na 4 s.',
      cd: 13,
      target: 'self',
      aim: { shape: 'self', r: 5 },
      tags: ['earth'],
      effects: [
        { type: 'pull', key: 'vuca', shape: 'circle', at: 'self', radius: 5, dist: 2.5, status: 'gathered', dur: 2 },
        { type: 'shield', shape: 'self', amount: { base: 120, perLevel: 25 }, dur: 4 },
        { type: 'buff', shape: 'self', key: 'oklop', stat: 'armor', value: 6, dur: 4 },
        { type: 'damage', shape: 'circle', at: 'self', radius: 2.5, amount: { base: 30, perLevel: 8 } },
      ],
      ranks: [
        { level: 4, radius: 1.15 },
        { level: 7, cd: 11, patch: { oklop: { value: 10 } } },
        // preobrazaj: izazov omamljuje dovucene
        { level: 10, add: [{ type: 'status', status: 'stun', shape: 'circle', at: 'self', radius: 3, dur: 0.6 }] },
      ],
    },
    {
      id: 'kamenko-oblik',
      name: 'Kameni oblik',
      desc: 'Kamenko postane planina na 8 s: +15 oklopa i veliki štit, oko njega (4 m) tlo melje i usporava neprijatelje, a dva kamena stražara izazivaju hordu.',
      cd: 70,
      target: 'self',
      aim: { shape: 'self', r: 4 },
      tags: ['earth', 'aoe'],
      effects: [
        { type: 'buff', shape: 'self', key: 'oklop', stat: 'armor', value: 15, dur: 8 },
        { type: 'shield', shape: 'self', key: 'stit', amount: { base: 300, perLevel: 50 }, dur: 8 },
        {
          type: 'aura',
          key: 'aura',
          radius: 4,
          dur: 8,
          tick: 0.5,
          model: 'kameni-oblik',
          effects: [
            { type: 'damage', amount: { base: 20, perLevel: 5 }, atk: 0.2 },
            { type: 'status', status: 'slow', dur: 0.7, value: 0.5, scale: false },
          ],
        },
        { type: 'summon', key: 'strazari', count: 2, unit: strazar(8) },
      ],
      ranks: [
        { level: 4, cd: 62 },
        { level: 7, patch: { aura: { dur: 10 }, oklop: { dur: 10 }, stit: { dur: 10 } } },
        { level: 10, patch: { strazari: { count: 3, unit: strazar(10) } } },
      ],
    },
  ],
  transform: {
    level: 10,
    name: 'Kamenko Planina',
    // nema posebnog modela preobrazaja: isti model, veci
    model: 'kamenko',
    scale: 1.25,
    mult: { hp: 1.35, dmg: 1.25, armor: 4 },
    upgrades: {
      'kamenko-zid': { cd: 0.8 },
    },
  },
};
