// Metal pratnja jednog takta (4/4, 16 koraka): ritam gitara, bas gitara i bubnjevi po stilu sekcije. CISTO.
// Ritam gitare (sec.riff): hold (drzani kvintni akordi), chug (prigusene sesnaestine, "palm mute", sa otvorenim
// akordom na naglascima), open (refren: otvoreni akordi koji zvone), gallop (x.xx kas za solo), arp (cista gitara
// u arpedju za predvorje). Bubnjevi (sec.drums): build, drive, double, half, solo, soft, none.
// Dupli pedal (sesnaestine na velikom bubnju) svira samo iznad svog praga jacine (minI), a mirna tema ga nema.

// 'O' = otvoren kvintni akord, 'x' = prigusen ton, '.' = nista; malo slovo 'm' = prigusen samo pri jacoj borbi
const CHUG = ['O.xmx.xmO.xmx.xm', 'O..xx.xmO..xx.xm', 'O.x.xmxxO.x.xmxx', 'Ox.xxmx.Ox.xxmxx'];
const GALLOP = ['Ox.xxmxxOx.xxmxx', 'O.xxO.xxO.xxOmxx'];
const ARP = [
  [0, 4, 7, 9, 11, 9, 7, 4],
  [0, 2, 4, 7, 9, 7, 4, 2],
  [0, 4, 9, 7, 11, 7, 9, 4],
];

function riffFrom(pat, { chord, midi, oct }) {
  const out = [];
  for (let i = 0; i < pat.length; i++) {
    const c = pat[i];
    if (c === '.') continue;
    let dur = 1;
    while (i + dur < pat.length && pat[i + dur] === '.') dur++;
    const open = c === 'O';
    out.push({
      voice: 'riff',
      step: i,
      dur: open ? dur : 1,
      midi: midi(chord, oct),
      kind: open ? 'open' : 'mute',
      vel: open ? 1 : i % 4 === 0 ? 0.9 : 0.75,
      ...(c === 'm' ? { minI: 0.5 } : {}),
    });
  }
  return out;
}

export function metalBar({ def, sec, b, bars, chord, nextChord, r, midi, spb }) {
  const ev = [],
    oct = def.oct?.riff ?? 0,
    calm = def.metal === 'calm',
    last = b === bars - 1;
  const push = (voice, step, extra) => ev.push({ voice, step, dur: 1, vel: 1, ...extra });

  // ---- ritam gitara
  const style = sec.riff || 'chug';
  if (style === 'hold') {
    push('riff', 0, { dur: spb, midi: midi(chord, oct), kind: 'open', vel: 0.9 });
  } else if (style === 'open') {
    push('riff', 0, { dur: 8, midi: midi(chord, oct), kind: 'open' });
    push('riff', 8, { dur: 6, midi: midi(chord, oct), kind: 'open', vel: 0.85 });
    for (const st of [6, 7, 14, 15]) push('riff', st, { midi: midi(chord, oct), kind: 'mute', vel: 0.7, minI: 0.6 });
  } else if (style === 'chug' || style === 'gallop') {
    const set = style === 'chug' ? CHUG : GALLOP;
    ev.push(...riffFrom(set[(b >> 1) % set.length], { chord, midi, oct }));
  } else if (style === 'arp') {
    const pat = ARP[r.int(0, ARP.length - 1)];
    for (let k = 0; k < 8; k++)
      push('riff', k * 2, { dur: 4, midi: midi(chord + pat[k], oct), kind: 'clean', vel: k % 2 ? 0.65 : 0.85 });
  }

  // ---- bas gitara: prati ritam gitaru (osmine kad gitara "secka", inace drzi)
  if (style === 'chug' || style === 'gallop') {
    for (let st = 0; st < spb; st += 2)
      push('bass', st, { dur: 2, midi: midi(chord, -12), vel: st % 8 === 0 ? 1 : 0.8, minI: st % 8 === 0 ? 0 : 0.2 });
  } else if (style === 'open') {
    push('bass', 0, { dur: 8, midi: midi(chord, -12) });
    push('bass', 8, { dur: 6, midi: midi(chord, -12), vel: 0.9 });
    if (nextChord !== chord) push('bass', 14, { dur: 2, midi: midi(nextChord + 1, -12), vel: 0.7, minI: 0.4 });
  } else push('bass', 0, { dur: spb, midi: midi(chord, -12), vel: calm ? 0.8 : 1 });

  // ---- bubnjevi
  const drums = sec.drums || 'drive',
    dbl = !calm && def.doubleKick !== false,
    kit = (step, kind, vel = 1, minI) => push('perc', step, { kind, vel, ...(minI ? { minI } : {}) });
  const fill = last && !['soft', 'none', 'build'].includes(drums);
  const top = fill ? 8 : spb; // u poslednjem taktu sekcije druga polovina je prelaz
  if (b === 0 && drums !== 'none' && drums !== 'soft') kit(0, 'crash', 1);
  if (drums === 'drive' || drums === 'solo' || drums === 'double') {
    for (let st = 0; st < top; st += 2)
      if (st % 8 !== 0 || b !== 0) kit(st, drums === 'double' ? 'ride' : 'hat', st % 4 ? 0.5 : 0.75);
    for (const st of [0, 8]) if (st < top) kit(st, 'kick', 1);
    for (const st of [3, 6, 11, 14]) if (st < top && r.chance(0.5)) kit(st, 'kick', 0.8, 0.3);
    for (const st of [4, 12]) if (st < top) kit(st, 'snare', 1);
    // dupli pedal: sesnaestine; u refrenu i solu ranije nego u strofi
    if (dbl) {
      const th = drums === 'drive' ? 0.6 : 0.45;
      for (let st = 0; st < top; st++) if (st % 8) kit(st, 'kick', 0.65, th);
    }
    if (drums === 'double' && b % 4 === 0 && b > 0) kit(0, 'crash', 0.85, 0.5);
  } else if (drums === 'half') {
    kit(0, 'kick', 1);
    kit(10, 'kick', 0.85);
    if (top > 8) kit(8, 'snare', 1);
    for (let st = 0; st < top; st += 2) kit(st, 'ride', st % 4 ? 0.45 : 0.65);
  } else if (drums === 'build') {
    // uvod: tomovi na cetvrtinama sve jace, virbl na kraju uvoda
    for (const st of [0, 4, 8, 12]) kit(st, 'tomL', 0.5 + (0.5 * b) / bars);
    if (last) for (let st = 8; st < 16; st++) kit(st, 'snare', 0.4 + (st - 8) * 0.08, 0);
  } else if (drums === 'soft') {
    kit(0, 'kick', 0.6);
    kit(10, 'kick', 0.45, 0.4);
    kit(8, 'rim', 0.5, 0.25);
    for (let st = 0; st < spb; st += 2) kit(st, 'hat', st % 4 ? 0.25 : 0.35, 0.35);
  }
  if (fill) {
    const toms = ['snare', 'snare', 'tomH', 'tomH', 'tomM', 'tomM', 'tomL', 'tomL'];
    for (let k = 0; k < 8; k++) kit(8 + k, toms[k], 0.7 + k * 0.04, k % 2 ? 0.35 : 0);
    kit(8, 'kick', 1);
  }
  return ev;
}
