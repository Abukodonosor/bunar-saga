// Baba Roga: boss druge arene, vestica iz Mracne gore. Uzorak taktickog bosa (docs/BOSOVI.md): cetiri faze, i ni
// jedna se ne dobija stajanjem i udaranjem.
//   1. Metla: drekavci i kazani; metla doleti na junaka uz „POMERI SE!" (1,5 s).
//   2. Kotlovi (75%): neranjiva dok kotlovi kuvaju (broj raste sa igracima i tezinom); kletva: raširite se.
//   3. Plave oci (50%): plave kugle na podu; ko nema kuglu (ili ne stoji uz nekog ko je ima) pada.
//   4. Gnev (25%): otrov pada tamo gde stojis; kretanje je obavezno.
// Prvi smrtonosni udarac svake cake junak prezivi sa 1 zivota (lekcija).
export default {
  id: 'babaroga',
  name: 'Baba Roga',
  title: 'Veštica iz Mračne gore',
  model: 'babaroga',
  boss: true,
  desc: 'Veštica iz Mračne gore; priziva drekavce i kuva otrov.',
  hp: 85000,
  dmg: 220,
  armor: 9,
  speed: 2.6,
  range: 5,
  atkCd: 1.4,
  gold: 450,
  xp: 1600,
  tags: ['boss'],
  radius: 1.0,
  projectile: 'kletva',
  hint: 'Baba Roga: beži iz ljubičastih krugova, a kad zamahne metlom, POMERI SE!',
  abilities: [
    {
      id: 'babaroga-deca',
      cd: 12,
      target: 'self',
      range: 10,
      effects: [{ type: 'summon', monster: 'drekavac', count: 5 }],
    },
    {
      id: 'babaroga-kazan',
      cd: 8,
      target: 'point',
      range: 8,
      effects: [
        {
          type: 'delay',
          radius: 2.8,
          t: 0.9,
          effects: [
            {
              type: 'zone',
              radius: 2.8,
              dur: 4,
              tick: 0.5,
              model: 'kazan',
              effects: [
                { type: 'damage', atk: 0.35 },
                { type: 'status', status: 'slow', dur: 1 },
              ],
            },
          ],
        },
      ],
    },
    // metla: skok na junaka (upozorenje je mesto doskoka)
    {
      id: 'babaroga-metla',
      cd: 10,
      target: 'enemy',
      range: 12,
      effects: [
        { type: 'alert', text: 'move', t: 1.5 },
        {
          type: 'delay',
          radius: 3,
          t: 1.5,
          hold: true,
          effects: [
            {
              type: 'leap',
              dist: 12,
              radius: 3,
              effects: [
                { type: 'damage', atk: 1.5 },
                { type: 'knock', dist: 2 },
              ],
            },
          ],
        },
      ],
    },
    // gnev: kotlovi otrova padaju jedan za drugim
    {
      id: 'babaroga-kotao',
      cd: 7,
      target: 'point',
      range: 12,
      from: 3,
      effects: [
        {
          type: 'barrage',
          count: 3,
          interval: 0.4,
          spread: 3,
          effects: [
            {
              type: 'delay',
              shape: 'circle',
              radius: 2,
              t: 1.3,
              effects: [
                { type: 'damage', atk: 1.1 },
                { type: 'status', status: 'poison', dur: 3, value: 40 },
              ],
            },
          ],
        },
      ],
    },
    // kletva (od faze Kotlovi): marker na svakom junaku; zbijeni dele eksplozije
    {
      id: 'babaroga-kletva',
      cd: 16,
      target: 'self',
      range: 40,
      from: 1,
      effects: [
        {
          type: 'spread',
          radius: 3.5,
          t: 3,
          pct: 0.45,
          hint: 'Kletva: raširite se! Ko stoji uz druge, prima i njihove eksplozije.',
        },
      ],
    },
    // plave oci (od 50%): kugle na podu; manje kugli nego junaka na vecim tezinama, pa se staje uz drugog
    {
      id: 'babaroga-oci',
      cd: 22,
      target: 'self',
      range: 40,
      from: 2,
      effects: [
        {
          type: 'orbs',
          color: 'blue',
          t: 4,
          count: { perPlayer: 1, hard: [[5, -1]], min: 1 },
          share: 2.5,
          pct: 1.2,
          hint: 'Plave oči: uzmi plavu kuglu sa poda, ili stani uz onog ko je ima!',
        },
      ],
    },
    // gnev (od 25%): otrov pada pod junaka; ko stoji, pada
    {
      id: 'babaroga-trag',
      cd: 2.6,
      target: 'enemy',
      range: 30,
      from: 3,
      effects: [
        {
          type: 'delay',
          radius: 2.2,
          t: 1.4,
          effects: [
            { type: 'damage', atk: 1.6 },
            { type: 'status', status: 'poison', dur: 3, value: 60 },
          ],
        },
      ],
    },
  ],
  phases: [
    {
      below: 0.75,
      name: 'Kotlovi',
      title: 'Razbij kotlove!',
      spawn: [{ unit: 'kotao', count: { base: 1, perPlayer: 0.5, hard: [[4, 1]] }, r: 7 }],
      immuneWhile: 'kotao',
      hint: 'Dok kotlovi kuvaju, Baba Roga je neranjiva: razbij kotlove!',
    },
    {
      below: 0.5,
      name: 'Plave oči',
      title: 'Uzmi plavu kuglu',
      cast: 5,
    },
    {
      below: 0.25,
      name: 'Gnev Babe Roge',
      title: 'Ne stoj u mestu',
      mult: { atkCd: 0.7 },
      cast: [0, 3],
      hint: 'Gnev: otrov pada tamo gde stojiš. Kreći se!',
    },
  ],
  drops: ['metla-babe-roge'],
};
