// Zajednicko telo i osnovne animacije druzine Bogovi i vile. Devet bogova deli isti kostur (kukovi, noge, trup,
// ruke, glava sa licem), pa svi imaju iste proporcije i isti "glas" pokreta; svaki model dodaje svoju odecu,
// kosu, predmet i napad/magiju. Kostur prati marko.js: koren su kukovi, lice gleda ka +z, stopala na y = 0.
//
// Paleta: porodice od tri tona (`x`, `xD` tamnija, `xL` svetlija) prave `fam`; telo ocekuje porodice
// skin, top (trup), sleeve (rukavi), pants, boot i trim (porub), plus eye, white, brow, blush, lip.
import { shade } from '../../../engine/voxel/builder.js';

// Svetliji ton: prvo pojaca boju (zadrzava zasicenost), pa tek malo ka beloj; cisto `shade` ka beloj ispire
// zasicene boje (bakarna kosa postaje boje koze).
export function light(hex, f = 1.22, w = 1.1) {
  const v = parseInt(hex.slice(1), 16),
    c = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map(x => Math.min(255, Math.round(x * f)));
  return shade('#' + c.map(x => x.toString(16).padStart(2, '0')).join(''), w);
}
export const fam = (name, hex, d = 0.72, l = 1.22) => ({
  [name]: hex,
  [`${name}D`]: shade(hex, d),
  [`${name}L`]: light(hex, l),
});

// Kutija u tri tona: dno i bocne ivice u senci, gornja ivica u svetlu (kao da sunce pada odozgo).
export function tbox(p, x0, y0, z0, x1, y1, z1, c) {
  p.box(x0, y0, z0, x1, y1, z1, c);
  p.paint(x0, y0, z0, x0, y1, z1, `${c}D`).paint(x1, y0, z0, x1, y1, z1, `${c}D`);
  p.paint(x0, y0, z0, x1, y0, z1, `${c}D`);
  p.paint(x0, y1, z0, x1, y1, z1, `${c}L`);
  return p;
}

// Cik-cak munja (zlatna/plava sara) na ravnoj povrsini z: od (x, y) nadole, `n` koraka.
export function bolt(p, x, y, z, n, c, cl = c) {
  let cx = x;
  for (let i = 0; i < n; i++) {
    const yy = y - i;
    p.set(cx, yy, z, i % 3 === 0 ? cl : c);
    cx += i % 4 < 2 ? 1 : -1;
  }
  return p;
}

// Zvono (suknja, haljina, ogrtac): preseci su pravougaonici sa odsecenim uglovima, od y0 (dole, polusirine
// rx0/rz0) do y1 (gore, rx1/rz1). Ravne strane daju cistu A-siluetu; elipse bi dale nazubljen "zbun".
export function bell(p, cx, cz, y0, y1, rx0, rz0, rx1, rz1, c) {
  const [w, , d] = p.size;
  for (let y = y0; y <= y1; y++) {
    const k = y1 === y0 ? 0 : (y - y0) / (y1 - y0),
      hw = rx0 + (rx1 - rx0) * k,
      hd = rz0 + (rz1 - rz0) * k;
    for (let z = 0; z < d; z++)
      for (let x = 0; x < w; x++) {
        const dx = Math.abs(x + 0.5 - cx),
          dz = Math.abs(z + 0.5 - cz);
        if (dx <= hw && dz <= hd && !(dx > hw - 1 && dz > hd - 1)) p.set(x, y, z, c);
      }
  }
  return p;
}

// Sare po spoljnoj kozi dela (cvetici, vez, mrlje krzna): fn(x, y, z, boja) vraca novu boju ili null.
export function surface(p, fn) {
  const [w, h, d] = p.size,
    hits = [];
  for (let z = 0; z < d; z++)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (!p.get(x, y, z)) continue;
        const open =
          !p.get(x + 1, y, z) ||
          !p.get(x - 1, y, z) ||
          !p.get(x, y + 1, z) ||
          !p.get(x, y - 1, z) ||
          !p.get(x, y, z + 1) ||
          !p.get(x, y, z - 1);
        if (open) hits.push([x, y, z]);
      }
  for (const [x, y, z] of hits) {
    const c = fn(x, y, z);
    if (c) p.set(x, y, z, c);
  }
  return p;
}

// Mali cvet (krst od pet voxela, srediste druge boje) okrenut ka +z, -z, +x ili -x.
export function flower(p, x, y, z, petal, heart, dir = 'z') {
  const offs = [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
  ];
  for (const [a, b] of offs)
    if (dir === 'z') p.set(x + a, y + b, z, petal);
    else p.set(x, y + b, z + a, petal);
  return p.set(x, y, z, heart);
}

// ---- kostur

// Dimenzije (u voxelima). Visina bez kose/krune: 9 (noge) + 2 + trup + 10 (glava) = ~31.5 za trup od 11.
export const BODY = { hipsY: 8.5, legH: 9 };

// Kukovi (koren) i noge sa cizmama. Vraca { hips, legL, legR }.
export function legs(m, { hipsW = 12, legW = 5, spread = 2.6, pants = 'pants', boot = 'boot', cuff = 'trim' } = {}) {
  const hips = m.part('hips', { size: [hipsW, 3, 7], pivot: [hipsW / 2, 0, 3.5], at: [0, BODY.hipsY, 0] });
  tbox(hips, 0, 0, 0, hipsW - 1, 2, 6, pants);
  const out = { hips };
  for (const side of [-1, 1]) {
    const leg = m.part(side < 0 ? 'legL' : 'legR', {
      parent: 'hips',
      size: [legW, 9, 7],
      pivot: [legW / 2, 9, 3],
      at: [hipsW / 2 + side * spread, 0.5, 3.5],
    });
    tbox(leg, 0, 3, 1, legW - 1, 8, 5, pants);
    // cizma: zaobljen vrh napred, svetla ivica gore, porub
    tbox(leg, 0, 0, 0, legW - 1, 3, 6, boot);
    leg
      .box(1, 0, 6, legW - 2, 1, 6, boot)
      .set(0, 3, 6, null)
      .set(legW - 1, 3, 6, null);
    leg.box(0, 3, 1, legW - 1, 3, 5, cuff);
    leg.paint(0, 0, 0, legW - 1, 0, 6, `${boot}D`);
    out[side < 0 ? 'legL' : 'legR'] = leg;
  }
  return out;
}

// Trup: osnovna kutija sa ramenima. Model posle dodaje oklop, pojas, vez...
export function torso(m, { w = 14, h = 11, d = 8, c = 'top', hipsW = 12 } = {}) {
  const t = m.part('torso', { parent: 'hips', size: [w, h, d], pivot: [w / 2, 0, d / 2], at: [hipsW / 2, 2, 3.5] });
  tbox(t, 1, 0, 0, w - 2, h - 1, d - 1, c);
  tbox(t, 0, h - 4, 1, w - 1, h - 1, d - 2, c); // ramena
  return t;
}

// Ruka: rukav, porub i saka. Pivot u ramenu; saka je dole (y 0-2), centar sake (w/2, 1, 2.5) drzi predmet.
export function arms(
  m,
  t,
  { w = 4, len = 10, sleeve = 'sleeve', cuff = 'trim', skin = 'skin', out = 1.2, drop = 1 } = {},
) {
  const [tw, th] = t.size,
    res = {};
  for (const side of [-1, 1]) {
    const name = side < 0 ? 'armL' : 'armR';
    const a = m.part(name, {
      parent: 'torso',
      size: [w, len, 5],
      pivot: [w / 2, len - 1, 2.5],
      at: [tw / 2 + side * (tw / 2 + out), th - drop, t.size[2] / 2],
    });
    tbox(a, 0, 3, 0, w - 1, len - 1, 4, sleeve);
    a.box(0, 3, 0, w - 1, 3, 4, cuff);
    tbox(a, 0, 0, 0, w - 1, 2, 4, skin);
    a.set(side < 0 ? w - 1 : 0, 1, 4, `${skin}D`); // palac
    res[name] = a;
  }
  return res;
}

// Glava 11x10x10 (lice), u delu 13x13x13 da kosa/kapa stanu oko nje: koza x 1-11, y 0-9, z 1-10, nos z 11.
export const HEAD = { cx: 6, fz: 10 };
export function head(m, t, { skin = 'skin', at = null } = {}) {
  const [tw, th, td] = t.size;
  const h = m.part('head', { parent: 'torso', size: [13, 13, 13], pivot: [6.5, 0, 6], at: at ?? [tw / 2, th, td / 2] });
  h.box(2, 0, 2, 10, 9, 10, skin).box(1, 1, 3, 11, 8, 9, skin).box(2, 1, 1, 10, 8, 1, skin);
  h.paint(1, 0, 1, 11, 0, 10, `${skin}D`).paint(1, 1, 1, 1, 8, 10, `${skin}D`).paint(11, 1, 1, 11, 8, 10, `${skin}D`);
  h.paint(2, 9, 2, 10, 9, 10, `${skin}L`);
  return h;
}

// Lice: krupne oci sa odsjajem, obrve (mood: 'kind' | 'stern' | 'calm'), rumenilo, nos, usta.
export function face(
  h,
  {
    y = 4,
    mood = 'kind',
    eye = 'eye',
    white = 'white',
    brow = 'brow',
    mouth = 'lip',
    blush = 'blush',
    nose = 'skinD',
    lashes = false,
    smile = true,
    bigNose = true,
  } = {},
) {
  const { cx, fz } = HEAD;
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? cx - 3 : cx + 2; // oko: 2 sirine
    h.box(x0, y, fz, x0 + 1, y + 1, fz, eye);
    h.set(s < 0 ? x0 : x0 + 1, y + 1, fz, white); // odsjaj spolja-gore
    // obrve: mrka spusta unutrasnji kraj, blaga podize spoljni
    const inner = s < 0 ? x0 + 1 : x0,
      outer = s < 0 ? x0 - 1 : x0 + 2;
    if (mood === 'stern')
      h.box(x0, y + 3, fz, x0 + 1, y + 3, fz, brow)
        .set(inner, y + 2, fz, brow)
        .set(outer, y + 3, fz, brow);
    else if (mood === 'calm') h.box(x0, y + 2, fz, x0 + 1, y + 2, fz, brow);
    else h.box(x0, y + 3, fz, x0 + 1, y + 3, fz, brow).set(outer, y + 2, fz, brow);
    if (lashes) h.set(outer, y + 1, fz, eye);
    if (blush) h.set(s < 0 ? x0 - 1 : x0 + 2, y - 1, fz, blush).set(s < 0 ? x0 : x0 + 1, y - 1, fz, blush);
  }
  // nos viri napred (krupan za bogove, jedan voxel za vile i boginje)
  h.box(cx, y - 1, fz + 1, cx, bigNose ? y : y - 1, fz + 1, nose);
  if (mouth) {
    h.box(cx - 1, y - 3, fz, cx + 1, y - 3, fz, mouth);
    if (smile) h.set(cx - 2, y - 2, fz, mouth).set(cx + 2, y - 2, fz, mouth);
  }
  return h;
}

// ---- animacije

// Spaja osnovne kljuceve sa kljucevima modela (deo iz `extra` zamenjuje osnovni).
const merge = (base, extra) => ({ ...base, ...extra });

// Mirovanje: disanje trupa (kukovi miruju, pa stopala ostaju na zemlji), glava se lagano osvrce.
export function idle(m, extra = {}, { dur = 1.8, armR = -10, armL = 0, armRz = 5 } = {}) {
  m.anim('idle', {
    dur,
    keys: merge(
      {
        torso: [
          [0, { rx: 0, y: 0 }],
          [0.5, { rx: 3, y: -0.35 }],
        ],
        head: [
          [0, { ry: -5, rx: 0 }],
          [0.5, { ry: 5, rx: -3 }],
        ],
        armL: [
          [0, { rx: armL, rz: -5 }],
          [0.5, { rx: armL - 6, rz: -9 }],
        ],
        armR: [
          [0, { rx: armR, rz: armRz }],
          [0.5, { rx: armR - 6, rz: armRz + 4 }],
        ],
      },
      extra,
    ),
  });
}

// Hod: dva odskoka po ciklusu (kukovi gore na 0.25 i 0.75), noge i ruke u suprotnoj fazi.
export function walk(m, extra = {}, { dur = 0.64, swing = 30, armR = -10, armSwing = 26, bob = 1.1, armRz = 5 } = {}) {
  m.anim('walk', {
    dur,
    keys: merge(
      {
        hips: [
          [0, { y: 0 }],
          [0.25, { y: bob }],
          [0.5, { y: 0 }],
          [0.75, { y: bob }],
        ],
        legL: [
          [0, { rx: swing }],
          [0.5, { rx: -swing }],
        ],
        legR: [
          [0, { rx: -swing }],
          [0.5, { rx: swing }],
        ],
        torso: [
          [0, { ry: 6, rx: 5 }],
          [0.25, { ry: 0, rx: 7 }],
          [0.5, { ry: -6, rx: 5 }],
          [0.75, { ry: 0, rx: 7 }],
        ],
        armL: [
          [0, { rx: -armSwing, rz: -5 }],
          [0.5, { rx: armSwing, rz: -5 }],
        ],
        armR: [
          [0, { rx: armR + armSwing * 0.6, rz: armRz }],
          [0.5, { rx: armR - armSwing * 0.6, rz: armRz }],
        ],
        head: [
          [0, { rx: -3 }],
          [0.25, { rx: -6 }],
          [0.5, { rx: -3 }],
          [0.75, { rx: -6 }],
        ],
      },
      extra,
    ),
  });
}

// Magija: zajednicki zamah (cucanj, skok sa rukama ka nebu, spustanje); model dodaje svoje delove.
export function cast(m, extra = {}, { dur = 0.9, hit = 0.5, armR = -10, armL = 0, armRz = 5 } = {}) {
  m.anim('cast', {
    dur,
    loop: false,
    hit,
    keys: merge(
      {
        hips: [
          [0, { y: 0 }],
          [0.2, { y: 0 }],
          [0.45, { y: 2.2 }],
          [0.62, { y: 0 }],
          [1, { y: 0 }],
        ],
        legL: [
          [0, { rx: 0 }],
          [0.2, { rx: -14 }],
          [0.45, { rx: 8 }],
          [0.62, { rx: -6 }],
          [1, { rx: 0 }],
        ],
        legR: [
          [0, { rx: 0 }],
          [0.2, { rx: -14 }],
          [0.45, { rx: 14 }],
          [0.62, { rx: -6 }],
          [1, { rx: 0 }],
        ],
        torso: [
          [0, { rx: 0, y: 0 }],
          [0.2, { rx: 12, y: -0.8 }],
          [0.45, { rx: -12, y: 0 }],
          [0.62, { rx: 6, y: -0.4 }],
          [1, { rx: 0, y: 0 }],
        ],
        head: [
          [0, { rx: 0 }],
          [0.2, { rx: 8 }],
          [0.45, { rx: -14 }],
          [1, { rx: 0 }],
        ],
        armL: [
          [0, { rx: armL, rz: -5 }],
          [0.2, { rx: 20, rz: -20 }],
          [0.45, { rx: -165, rz: -28 }],
          [0.62, { rx: -150, rz: -22 }],
          [1, { rx: armL, rz: -5 }],
        ],
        armR: [
          [0, { rx: armR, rz: armRz }],
          [0.2, { rx: 20, rz: 20 }],
          [0.45, { rx: -165, rz: 28 }],
          [0.62, { rx: -150, rz: 22 }],
          [1, { rx: armR, rz: armRz }],
        ],
      },
      extra,
    ),
  });
}
