import { radiusFor } from '../engine/input/sticks.js';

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

// Dugmad zuma pored mini-mape (prikaz B, phone.css .zoom-btns): pravougaonik { x, y, w, h } koji kontekstno dugme
// ne sme da dira. Brojke prate CSS (polozeno top 58 / left 100, uspravno top 108 / left 132; "−" 56 px, "+" 40 px).
export function zoomBox(w, h, { swap = false } = {}) {
  const port = h > w,
    left = port ? 132 : 100,
    top = port ? 108 : 58,
    bw = 56,
    bh = 56 + 8 + 40;
  return { x: swap ? w - left - bw : left, y: top, w: bw, h: bh };
}

// Kontekstno dugme (parry, izmicanje, zavrsni; docs/KOMBO.md): najblize slobodno mesto ultimate-u (desni palac) koje
// ne dira magije, torbu, obe nepokretne palice (i najvece), gornju traku ni dugmad zuma, na strani luka. Trazi se po
// krugovima oko ultimate-a, od blizeg ka daljem. Vraca { x, y, r } (centar i poluprecnik, px).
export function komboBtn(w, h, { swap = false, big = false } = {}) {
  const arc = abilityArc(w, h, { swap: false, big }),
    bag = inventoryGrid(w, h, { swap: false, big }),
    k = Math.min(1.25, Math.max(0.8, Math.min(w, h) / 390)) * (big ? 1.12 : 1),
    r = Math.round(30 * k),
    gap = 8,
    R = Math.round(radiusFor(w, h) * 1.25), // najveca palica (podesavanje "l")
    sticks = stickAnchors(w, h, R, { swap: false, big }),
    zoom = zoomBox(w, h),
    top = topBarH(w, h),
    ult = arc.btns[3];
  const circ = (x, y, c, cr) => Math.hypot(x - c.x, y - c.y) < r + cr + gap;
  const rect = (x, y, q) => {
    const nx = Math.max(q.x, Math.min(x, q.x + q.w)),
      ny = Math.max(q.y, Math.min(y, q.y + q.h));
    return Math.hypot(x - nx, y - ny) < r + gap;
  };
  const free = (x, y) =>
    x - r >= gap &&
    x + r <= w - gap &&
    y - r >= top + gap &&
    y + r <= h - gap &&
    x >= w / 2 &&
    !arc.btns.some(b => circ(x, y, b, b.r)) &&
    !bag.slots.some(q => rect(x, y, { x: q.x, y: q.y, w: q.s, h: q.s })) &&
    ![sticks.left, sticks.right].some(p => circ(x, y, { x: p[0], y: p[1] }, R)) &&
    !rect(x, y, zoom);
  let best = null;
  for (let d = ult.r + r + gap; d < Math.max(w, h) && !best; d += 4)
    for (let a = 180; a <= 270 && !best; a += 5) {
      const t = (a * Math.PI) / 180,
        x = Math.round(ult.x + Math.cos(t) * d),
        y = Math.round(ult.y + Math.sin(t) * d);
      if (free(x, y)) best = { x, y, r };
    }
  best ??= { x: Math.round(w / 2), y: top + gap + r, r }; // ne bi trebalo: test proverava sve velicine
  return swap ? { ...best, x: w - best.x } : best;
}
