// Ala oluje: demon grada i oluje (u predanju ala tera oblake na useve). Cuvar drugog retkog predmeta. Leti; munja u
// liniji i grad na tacku od pocetka, vihor koji vuce junake u drugoj fazi, a u Crnom oblaku oluja po celoj sobi.
// Svaki udarac ima svoje upozorenje na tlu. Obicna ala (content/monsters/ala.js) je i dalje letac u talasima.
export default {
  id: 'ala-oluja',
  name: 'Ala oluje',
  title: 'Gospodarica grada i crnih oblaka',
  model: 'ala-oluja',
  boss: true,
  desc: 'Demon oluje koji tera grad na polja. Munja ide pravo, grad pada svuda.',
  hp: 38000, // botovi je skidaju sporije nego zmaja (izmereno), pa ima manje zivota: partija traje kao ranije
  dmg: 240,
  armor: 10,
  speed: 3.0,
  range: 3, // prilazi blizu (munjom iz ruke): izdaleka bi je skidali samo junaci na daljinu
  atkCd: 1.5,
  gold: 400,
  xp: 1400,
  tags: ['boss', 'flyer', 'storm'],
  fly: true,
  radius: 1.2,
  projectile: 'munja',
  abilities: [
    {
      id: 'ala-munja',
      cd: 7,
      target: 'enemy',
      range: 11,
      effects: [
        {
          type: 'delay',
          at: 'self',
          shape: 'line',
          length: 11,
          width: 1.6,
          t: 1,
          hold: true,
          effects: [
            { type: 'damage', atk: 1.4 },
            { type: 'status', status: 'stun', dur: 0.6 },
          ],
        },
      ],
    },
    {
      id: 'ala-grad',
      cd: 9,
      target: 'point',
      range: 10,
      effects: [
        {
          type: 'barrage',
          count: 7,
          interval: 0.3,
          spread: 4,
          effects: [
            {
              type: 'delay',
              shape: 'circle',
              radius: 1.5,
              t: 0.9,
              effects: [
                { type: 'damage', atk: 0.7 },
                { type: 'status', status: 'slow', dur: 1.5 },
              ],
            },
          ],
        },
      ],
    },
    // vihor: vuce junake u sredinu kovitlaca
    {
      id: 'ala-vihor',
      cd: 12,
      target: 'enemy',
      range: 9,
      from: 1,
      effects: [
        {
          type: 'delay',
          radius: 3.5,
          t: 1,
          effects: [
            { type: 'pull', dist: 3 },
            { type: 'damage', atk: 0.9 },
          ],
        },
      ],
    },
    // crni oblak: oluja po celoj sobi, svaka kap sa svojim upozorenjem; pogodjeni ostaju mokri
    {
      id: 'ala-oblak',
      cd: 16,
      target: 'self',
      range: 12,
      from: 2,
      effects: [
        {
          type: 'barrage',
          at: 'self',
          count: 12,
          interval: 0.25,
          spread: 8,
          effects: [
            {
              type: 'delay',
              shape: 'circle',
              radius: 1.6,
              t: 1,
              effects: [
                { type: 'damage', atk: 0.8 },
                { type: 'status', status: 'wet', dur: 4 },
              ],
            },
          ],
        },
      ],
    },
  ],
  phases: [
    { below: 0.6, name: 'Vihor', title: 'Ala vuče junake u oluju', cast: 2 },
    { below: 0.3, name: 'Crni oblak', title: 'Grad pada svuda', mult: { dmg: 1.15, atkCd: 0.8 }, cast: 3 },
  ],
};
