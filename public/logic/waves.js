// Talasi: ko, koliko, kroz koju kapiju i kada. CISTO.
// Grupa: { type, count, gap (s izmedju dva), delay (s od pocetka talasa), gate: broj | 'all' }.
// gate je redni broj kapije po modulu broja kapija na mapi (pa isti talasi rade i na mapi sa 2 kapije);
// 'all' = svaka kapija dobija `count` cudovista.
export const WAVES = [
  [{ type: 'mud', count: 4, gap: 1.6, delay: 0, gate: 'all' }],
  [
    { type: 'mud', count: 6, gap: 1.2, delay: 0, gate: 'all' },
    { type: 'quick', count: 3, gap: 1.0, delay: 6, gate: 0 },
  ],
  [
    { type: 'quick', count: 6, gap: 0.8, delay: 0, gate: 'all' },
    { type: 'mud', count: 4, gap: 1.2, delay: 5, gate: 'all' },
  ],
  [
    { type: 'soot', count: 5, gap: 1.2, delay: 0, gate: 'all' },
    { type: 'mud', count: 5, gap: 1.0, delay: 4, gate: 'all' },
  ],
  [
    { type: 'armor', count: 2, gap: 3, delay: 0, gate: 'all' },
    { type: 'mud', count: 6, gap: 0.9, delay: 2, gate: 'all' },
  ],
  [
    { type: 'quick', count: 10, gap: 0.5, delay: 0, gate: 'all' },
    { type: 'soot', count: 4, gap: 1.0, delay: 6, gate: 'all' },
  ],
  [
    { type: 'armor', count: 3, gap: 2.5, delay: 0, gate: 'all' },
    { type: 'soot', count: 6, gap: 0.9, delay: 3, gate: 'all' },
    { type: 'quick', count: 6, gap: 0.6, delay: 8, gate: 'all' },
  ],
  [
    { type: 'mud', count: 10, gap: 0.6, delay: 0, gate: 'all' },
    { type: 'armor', count: 4, gap: 2.0, delay: 4, gate: 'all' },
    { type: 'soot', count: 6, gap: 0.8, delay: 8, gate: 'all' },
  ],
  [
    { type: 'quick', count: 12, gap: 0.4, delay: 0, gate: 'all' },
    { type: 'armor', count: 4, gap: 1.8, delay: 3, gate: 'all' },
    { type: 'soot', count: 8, gap: 0.7, delay: 6, gate: 'all' },
  ],
  [
    { type: 'armor', count: 6, gap: 1.6, delay: 0, gate: 'all' },
    { type: 'mud', count: 12, gap: 0.5, delay: 2, gate: 'all' },
    { type: 'soot', count: 10, gap: 0.6, delay: 6, gate: 'all' },
    { type: 'quick', count: 10, gap: 0.4, delay: 10, gate: 'all' },
  ],
];

// Raspored talasa: [{ time, type, gate (redni broj kapije) }] sortiran po vremenu (pa po kapiji, stabilno).
export function waveSchedule(wave, gateCount) {
  const out = [];
  for (const grp of wave) {
    const gates = grp.gate === 'all' ? [...Array(gateCount).keys()] : [grp.gate % gateCount];
    for (const gate of gates)
      for (let k = 0; k < grp.count; k++) out.push({ time: grp.delay + k * grp.gap, type: grp.type, gate });
  }
  return out.sort((a, b) => a.time - b.time || a.gate - b.gate);
}

// Zivot cudovista raste sa talasom (0 = prvi) i brojem igraca. Zelje su zajednicke i rastu sa brojem igraca
// (game.js), pa je rast po igracu blag: vise igraca = vise ruku i malo jaca cudovista.
export const hpMultiplier = (wave, players) => (1 + 0.16 * wave) * (1 + 0.15 * (Math.max(1, players) - 1));
// Bonus zelja posle preziveljenog talasa.
export const waveBonus = wave => 8 + 2 * wave;
