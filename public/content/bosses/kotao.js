// Kotao Babe Roge: pratilac faze „Kotlovi". Stoji i kuva (behavior: still); dok i jedan kotao kuva, Baba Roga je
// neranjiva (faza `immuneWhile`). Broj kotlova raste sa brojem junaka i tezinom. Nagrada ide celom timu.
export default {
  id: 'kotao',
  name: 'Kotao Babe Roge',
  model: 'zar',
  boss: false,
  elite: true,
  desc: 'Dok kuva, Baba Roga je neranjiva. Razbij ga.',
  hp: 9000,
  dmg: 0,
  armor: 3,
  speed: 0,
  range: 0.5,
  atkCd: 1,
  gold: 120,
  xp: 300,
  share: 'team',
  tags: ['key'],
  behavior: 'still',
  radius: 0.8,
};
