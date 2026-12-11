// Jednostavan raspored igre na telefonu (oba prikaza, uspravno i polozeno): dve palice, cetiri magije u luku oko
// desnog palca, torba tik iznad njih i jedan red malih ikonica gore. CISTO (testira se u node-u): ui.js odavde uzima mesta dugmadi magija
// i centre nepokretnih palica, pa se palica za nisan i luk magija nikad ne preklapaju.

// visina trake gore (status + ikonice): polozeno jedan red, uspravno dva
export const topBarH = (w, h) => (h > w ? 104 : 52);

// Luk magija u donjem desnom uglu (levak: levom). Ultimate je u samom uglu, tri obicne na cetvrtini kruga oko nje.
// big = veca dugmad (prikaz A nema 3D iza, pa ima mesta). Vraca [{ x, y, r }] centre (px od gornjeg levog ugla) za
// magije 0..3 i ivice luka (left, top) radi rasporeda ostalog.
export function abilityArc(w, h, { swap = false, big = false } = {}) {
  const k = Math.min(1.25, Math.max(0.8, Math.min(w, h) / 390)) * (big ? 1.12 : 1);
  const ur = Math.round(42 * k),
    sr = Math.round(32 * k),
    pad = Math.round(10 * k),
    d = Math.round(110 * k);
  const ux = w - pad - ur,
    uy = h - pad - ur;
  // levo, gore-levo, gore (uglovi od ultimate-a)
  const small = [180, 225, 270].map(a => {
    const t = (a * Math.PI) / 180;
    return { x: Math.round(ux + Math.cos(t) * d), y: Math.round(uy + Math.sin(t) * d), r: sr };
  });
  let btns = [...small, { x: ux, y: uy, r: ur }];
  if (swap) btns = btns.map(b => ({ ...b, x: w - b.x }));
  const xs = btns.map(b => [b.x - b.r, b.x + b.r]).flat();
  return {
    btns,
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...btns.map(b => b.y - b.r)),
  };
}

// Torba (6 mesta) tik iznad luka magija, uz istu ivicu: polozeno 2 reda po 3, uspravno jedan red. Vraca mesta
// [{ x, y, s }] (gornji levi ugao i stranica kvadrata) i gornju ivicu.
export function inventoryGrid(w, h, { swap = false, big = false } = {}) {
  const gap = 4,
    pad = 8,
    cols = h > w ? 6 : 3,
    rows = 6 / cols;
  const bottom = abilityArc(w, h, { big }).top - 8,
    room = bottom - topBarH(w, h) - 4;
  const s = Math.floor(
    Math.min(46, (room - gap * (rows - 1)) / rows, (w - 2 * pad - gap * (cols - 1)) / cols), // prst: 36-46 px
  );
  const top = bottom - rows * s - gap * (rows - 1),
    left = w - pad - cols * s - gap * (cols - 1);
  const slots = Array.from({ length: 6 }, (_, i) => {
    const x = left + (i % cols) * (s + gap);
    return { x: swap ? w - x - s : x, y: top + Math.floor(i / cols) * (s + gap), s };
  });
  return { slots, top, left: swap ? pad : left, right: swap ? w - left : w - pad };
}

// Centri nepokretnih palica: hodanje dole kod svoje ivice, nisan levo od luka magija (polozeno) ili iznad njega
// i torbe (uspravno, kad levo nema mesta). R = poluprecnik palice. { left: [x, y], right: [x, y] } kao defaultAnchors.
export function stickAnchors(w, h, R, { swap = false, big = false } = {}) {
  const gap = 14;
  const arc = abilityArc(w, h, { swap: false, big }); // racuna se za desnjaka, pa se ogleda
  const pad = Math.round(R * 1.5 + 12);
  const move = [pad, h - pad];
  const room = arc.left - gap - R; // centar nisana tik levo od luka
  let aim;
  if (room - R - gap >= move[0] + R + gap) aim = [room, Math.max(topBarH(w, h) + R + gap, h - pad)];
  else {
    // uspravno: iznad torbe, poravnato sa desnom ivicom luka
    const x = Math.min(w - R - gap, Math.round((arc.left + arc.right) / 2));
    aim = [x, inventoryGrid(w, h, { big }).top - gap - R];
  }
  const mirror = p => [w - p[0], p[1]];
  return swap ? { left: mirror(move), right: mirror(aim) } : { left: move, right: aim };
}
