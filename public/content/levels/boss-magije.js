// Dodatne magije koje SVI bosovi dobijaju na visim tezinama (levels/index.js, boss.abilities). Ista pravila kao za
// magije bosa: svaki udarac ima upozorenje na tlu (`delay`, najmanje 0,8 s), brojke rastu preko `atk`.

// od tezine 3: zove copor
export const poziv = {
  id: 'tezina-poziv',
  name: 'Poziv čopora',
  cd: 18,
  target: 'self',
  range: 12,
  effects: [{ type: 'summon', monster: 'vukodlak', count: 3 }],
};

// od tezine 5: senka pada pod noge najblizem junaku
export const senka = {
  id: 'tezina-senka',
  name: 'Senka',
  cd: 12,
  target: 'enemy',
  range: 11,
  effects: [
    {
      type: 'delay',
      radius: 2.4,
      t: 1.1,
      effects: [
        { type: 'damage', atk: 1 },
        { type: 'status', status: 'slow', dur: 2 },
      ],
    },
  ],
};

// od tezine 7: prsten gneva oko bosa (melee junaci moraju da se odmaknu)
export const prsten = {
  id: 'tezina-prsten',
  name: 'Prsten gneva',
  cd: 16,
  target: 'self',
  range: 6,
  effects: [
    {
      type: 'delay',
      at: 'self',
      radius: 4.5,
      t: 1.2,
      hold: true,
      effects: [
        { type: 'damage', atk: 1.3 },
        { type: 'knock', dist: 3 },
      ],
    },
  ],
};

// od tezine 9: velika senka koja omami
export const kisa = {
  id: 'tezina-kisa',
  name: 'Crno sunce',
  cd: 20,
  target: 'enemy',
  range: 12,
  effects: [
    {
      type: 'delay',
      radius: 4,
      t: 1.5,
      effects: [
        { type: 'damage', atk: 1.6 },
        { type: 'status', status: 'stun', dur: 0.8 },
      ],
    },
  ],
};
