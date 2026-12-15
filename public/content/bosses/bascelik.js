// Bas Celik: finalni boss. Snaga mu je u ptici: dok je ptica ziva, gvozdeni oklop ga cini neranjivim
// (invulnerableWhile); ptica bezi po areni (perch), junaci je obore i tek onda mogu da ga rane. Uzorak taktickog bosa
// (docs/BOSOVI.md), cetiri faze:
//   1. Ptica: obori pticu, pa udaraj; lanci i udarac u kupi imaju upozorenje.
//   2. Gvozdeni gnev (70%): gvozdena kisa: stani u svetli krug; procep u liniji.
//   3. Lanac sudbine (45%): ptica se vraca (opet neranjiv); lanac na jednom junaku: skupite se uz njega.
//   4. Crvene oci (20%): crvene kugle na podu; ko nema kuglu (ili ne stoji uz nekog ko je ima) pada.
export default {
  id: 'bascelik',
  name: 'Baš Čelik',
  title: 'Gospodar Čelične tvrđave',
  model: 'bascelik',
  boss: true,
  desc: 'Gospodar Čelične tvrđave. Snaga mu je u ptici: dok je ptica živa, ne može se raniti.',
  hp: 120000,
  dmg: 320,
  armor: 14,
  speed: 3.0,
  range: 2.0,
  atkCd: 1.4,
  gold: 600,
  xp: 2000,
  tags: ['boss', 'final'],
  radius: 1.1,
  invulnerableWhile: { alive: 'ptica' },
  hint: 'Baš Čelik: dok ptica leti, neranjiv je. Obori pticu!',
  minions: [{ unit: 'ptica', count: 1, at: 'random' }],
  abilities: [
    {
      id: 'bascelik-lanci',
      cd: 10,
      target: 'self',
      range: 7,
      effects: [
        // lanci vuku sa 7 polja: junak uz bosa mora da stigne van kruga (1,6 s i „POMERI SE!"; docs/BOSOVI.md)
        { type: 'alert', text: 'move', t: 1.6 },
        {
          type: 'delay',
          at: 'self',
          radius: 7,
          t: 1.6,
          hold: true,
          effects: [
            { type: 'pull', dist: 4 },
            { type: 'damage', shape: 'circle', radius: 3, atk: 0.8 },
          ],
        },
      ],
    },
    {
      id: 'bascelik-udar',
      cd: 7,
      target: 'enemy',
      range: 3,
      effects: [
        // smrtonosan za junake sa malo zivota: najava 1,2 s i „POMERI SE!" (docs/BOSOVI.md, postenost)
        { type: 'alert', text: 'move', t: 1.2 },
        {
          type: 'delay',
          at: 'self',
          shape: 'cone',
          radius: 3.5,
          angle: 100,
          t: 1.2,
          hold: true,
          effects: [
            { type: 'damage', atk: 1.6 },
            { type: 'status', status: 'stun', dur: 0.8 },
          ],
        },
      ],
    },
    // gnev: gvozdeni procep kroz arenu
    {
      id: 'bascelik-procep',
      cd: 8,
      target: 'enemy',
      range: 10,
      from: 1,
      effects: [
        {
          type: 'delay',
          at: 'self',
          shape: 'line',
          length: 10,
          width: 2,
          t: 1,
          hold: true,
          effects: [
            { type: 'damage', atk: 1.4 },
            { type: 'knock', dist: 2 },
          ],
        },
      ],
    },
    // gvozdena kisa (od 70%): sigurni krugovi; ko nije u krugu, pada
    {
      id: 'bascelik-kisa',
      cd: 18,
      target: 'self',
      range: 40,
      from: 1,
      effects: [
        {
          type: 'safe',
          radius: 2.6,
          t: 3,
          count: { base: 1, perPlayer: 0.5, hard: [[6, -1]], min: 1 },
          pct: 1.2,
          hint: 'Gvozdena kiša: stani u svetli krug!',
        },
      ],
    },
    // lanac sudbine (od 45%): marker na najdaljem junaku; steta se deli na sve uz njega
    {
      id: 'bascelik-lanac',
      cd: 16,
      target: 'self',
      range: 40,
      from: 2,
      effects: [
        {
          type: 'stack',
          radius: 3,
          t: 3,
          pct: 0.5,
          hint: 'Lanac sudbine: skupite se uz označenog junaka, pa se šteta deli!',
        },
      ],
    },
    // crvene oci (od 20%)
    {
      id: 'bascelik-oci',
      cd: 20,
      target: 'self',
      range: 40,
      from: 3,
      effects: [
        {
          type: 'orbs',
          color: 'red',
          t: 4,
          count: { perPlayer: 1, hard: [[5, -1]], min: 1 },
          share: 2.5,
          pct: 1.2,
          hint: 'Crvene oči: uzmi crvenu kuglu sa poda, ili stani uz onog ko je ima!',
        },
      ],
    },
  ],
  phases: [
    { below: 0.7, name: 'Gvozdeni gnev', title: 'Stani u svetli krug', mult: { dmg: 1.15, speed: 1.1 }, cast: 3 },
    {
      below: 0.45,
      name: 'Lanac sudbine',
      title: 'Ptica se vratila',
      spawn: [{ unit: 'ptica', count: 1, r: 9 }],
      hint: 'Ptica se vratila: obori je opet! Lanac: skupite se uz označenog.',
      cast: 4,
    },
    { below: 0.2, name: 'Crvene oči', title: 'Uzmi crvenu kuglu', mult: { atkCd: 0.8 }, cast: 5 },
  ],
};
