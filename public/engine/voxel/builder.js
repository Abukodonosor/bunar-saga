// Builder voxel modela. CISTO (bez DOM-a i GL-a): model je podatak (delovi sa mrezom voxela, paleta, animacije,
// LOD varijante), pa ga testovi u node-u proveravaju, a render ga samo pretvara u mreze trouglova.
//
// Model se sastoji od DELOVA (telo, glava, ruke, oruzje...). Svaki deo ima svoju mrezu voxela, tacku okretanja
// (pivot, u voxelima dela) i mesto gde je zakacen za roditelja (at, u voxelima roditelja). Animacije okrecu i
// pomeraju delove, pa udovi mogu glatko da se krecu (nema "pomeranja voxela" izmedju frejmova).
//
// Koordinate: x desno, y gore, z napred (lice gleda ka +z). Boja je kljuc palete ili '#rrggbb'.

const MAX_PART = 128; // gornja granica dimenzije dela (cuva memoriju i greske u sadrzaju)

const parseHex = h => {
  const m = /^#([0-9a-f]{6})$/i.exec(h);
  if (!m) throw new Error(`Losa boja: ${h}`);
  const v = parseInt(m[1], 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
};
// f < 1 tamnije, f > 1 svetlije (ka beloj): tonovi iste boje za senke i odsjaje.
export function shade(hex, f) {
  const c = parseHex(hex).map(v => (f < 1 ? v * f : v + (1 - v) * (f - 1)));
  return (
    '#' +
    c
      .map(v =>
        Math.round(Math.max(0, Math.min(1, v)) * 255)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}

function createPart(name, { size, pivot = [0, 0, 0], at = [0, 0, 0], parent = null }, colorIndex) {
  const [w, h, d] = size;
  for (const n of size)
    if (!Number.isInteger(n) || n < 1 || n > MAX_PART) throw new Error(`Deo ${name}: losa velicina ${size}`);
  const data = new Uint8Array(w * h * d);
  const inside = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < w && y < h && z < d;
  const p = {
    name,
    parent,
    size: [w, h, d],
    pivot: [...pivot],
    at: [...at],
    data,
    get(x, y, z) {
      return inside(x, y, z) ? data[x + w * (y + h * z)] : 0;
    },
    set(x, y, z, c) {
      if (inside(x, y, z)) data[x + w * (y + h * z)] = c === null ? 0 : colorIndex(c);
      return p;
    },
    // Puna kutija (ukljucivo oba kraja).
    box(x0, y0, z0, x1, y1, z1, c) {
      const ci = c === null ? 0 : colorIndex(c);
      for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++)
        for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
          for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++)
            if (inside(x, y, z)) data[x + w * (y + h * z)] = ci;
      return p;
    },
    // Elipsoid sa centrom (moze na pola voxela) i poluprecnicima.
    ellipsoid(cx, cy, cz, rx, ry, rz, c) {
      const ci = c === null ? 0 : colorIndex(c);
      for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++)
        for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
          for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
            const u = (x + 0.5 - cx) / rx,
              v = (y + 0.5 - cy) / ry,
              q = (z + 0.5 - cz) / rz;
            if (u * u + v * v + q * q <= 1 && inside(x, y, z)) data[x + w * (y + h * z)] = ci;
          }
      return p;
    },
    sphere(cx, cy, cz, r, c) {
      return p.ellipsoid(cx, cy, cz, r, r, r, c);
    },
    // Valjak duz ose ('x' | 'y' | 'z'): centar preseka (a, b) u druge dve ose, od `from` do `to` po osi.
    cylinder(axis, a, b, r, from, to, c) {
      const ci = c === null ? 0 : colorIndex(c);
      for (let t = Math.min(from, to); t <= Math.max(from, to); t++)
        for (let i = Math.floor(a - r); i <= Math.ceil(a + r); i++)
          for (let j = Math.floor(b - r); j <= Math.ceil(b + r); j++) {
            if ((i + 0.5 - a) ** 2 + (j + 0.5 - b) ** 2 > r * r) continue;
            const [x, y, z] = axis === 'x' ? [t, i, j] : axis === 'y' ? [i, t, j] : [i, j, t];
            if (inside(x, y, z)) data[x + w * (y + h * z)] = ci;
          }
      return p;
    },
    // Prebojava samo postojece voxele u kutiji (detalji: pojas, sare) bez menjanja oblika.
    paint(x0, y0, z0, x1, y1, z1, c, only = null) {
      const ci = colorIndex(c),
        oi = only === null ? null : colorIndex(only);
      for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++)
        for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
          for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
            if (!inside(x, y, z)) continue;
            const i = x + w * (y + h * z);
            if (data[i] && (oi === null || data[i] === oi)) data[i] = ci;
          }
      return p;
    },
    // Ogledalo leve polovine u desnu po x (simetricni delovi se crtaju jednom).
    mirrorX() {
      for (let z = 0; z < d; z++)
        for (let y = 0; y < h; y++)
          for (let x = 0; x < Math.floor(w / 2); x++) {
            const a = x + w * (y + h * z),
              b = w - 1 - x + w * (y + h * z);
            if (data[a] && !data[b]) data[b] = data[a];
            else if (data[b] && !data[a]) data[a] = data[b];
          }
      return p;
    },
    count() {
      let n = 0;
      for (const v of data) if (v) n++;
      return n;
    },
  };
  return p;
}

// Animacija: { dur (s), loop, keys: { deo: [[t (0-1), { rx, ry, rz (stepeni), x, y, z (voxeli) }], ...] }, hit? }
function checkAnim(name, a, parts) {
  if (!(a.dur > 0)) throw new Error(`Animacija ${name}: dur mora biti > 0`);
  for (const [part, keys] of Object.entries(a.keys ?? {})) {
    if (!parts.has(part)) throw new Error(`Animacija ${name}: nepoznat deo ${part}`);
    let prev = -1;
    for (const [t] of keys) {
      if (!(t >= 0 && t <= 1) || t < prev)
        throw new Error(`Animacija ${name}/${part}: kljucevi moraju biti 0-1, rastuci`);
      prev = t;
    }
  }
}

// model(id, { voxel, palette, glow?, meta? }, fn): fn(m) pravi delove i animacije. Vraca zamrznut opis modela.
// glow: kljucevi palete (ili '#rrggbb') koji sami svetle (iskre, zar, kugla svetlosti): bez senke i AO.
export function model(id, opts, fn) {
  const palette = [null], // indeks 0 = prazno
    index = new Map(),
    named = opts.palette ?? {};
  const colorIndex = c => {
    const hex = named[c] ?? c;
    if (typeof hex !== 'string') throw new Error(`Model ${id}: nepoznata boja ${c}`);
    if (!index.has(hex)) {
      parseHex(hex);
      if (palette.length > 255) throw new Error(`Model ${id}: previse boja`);
      index.set(hex, palette.length);
      palette.push(hex);
    }
    return index.get(hex);
  };
  const parts = new Map(),
    anims = {},
    lods = {};
  const m = {
    id,
    part(name, spec) {
      if (parts.has(name)) throw new Error(`Model ${id}: deo ${name} vec postoji`);
      if (spec.parent && !parts.has(spec.parent)) throw new Error(`Model ${id}: roditelj ${spec.parent} ne postoji`);
      const p = createPart(name, spec, colorIndex);
      parts.set(name, p);
      return p;
    },
    get: name => parts.get(name),
    anim(name, a) {
      anims[name] = { dur: a.dur, loop: a.loop !== false, hit: a.hit ?? null, keys: a.keys ?? {} };
    },
    // LOD varijanta (npr. 'horde'): poseban, jednostavniji model sa istim imenima animacija.
    lod(name, lodOpts, lodFn) {
      lods[name] = model(`${id}@${name}`, { voxel: opts.voxel, palette: named, glow: opts.glow, ...lodOpts }, lodFn);
    },
    shade,
  };
  fn(m);
  for (const [name, a] of Object.entries(anims)) checkAnim(`${id}.${name}`, a, parts);
  return Object.freeze({
    id,
    voxel: opts.voxel ?? 0.05,
    palette,
    // glow[i] = boja i svetli sama (indeks kao u paleti)
    glow: palette.map(h => !!h && (opts.glow ?? []).some(g => (named[g] ?? g) === h)),
    // names[i] = kljuc palete za boju i ('skin', 'ironL', ...): render bira materijal (koza, metal, krzno...)
    names: palette.map(h => (h ? (Object.keys(named).find(k => named[k] === h) ?? '') : '')),
    parts: [...parts.values()],
    anims,
    lods,
    meta: opts.meta ?? {},
  });
}

// Visina modela u voxelima (najvisa tacka u mirovanju), za proveru "junak ~32, boss vise".
export function modelHeight(md) {
  const byName = new Map(md.parts.map(p => [p.name, p]));
  const baseY = p => (p ? baseY(byName.get(p.parent)) + p.at[1] - p.pivot[1] : 0);
  let top = 0;
  for (const p of md.parts) {
    let maxY = -1;
    for (let y = p.size[1] - 1; y >= 0 && maxY < 0; y--)
      for (let z = 0; z < p.size[2] && maxY < 0; z++)
        for (let x = 0; x < p.size[0]; x++)
          if (p.get(x, y, z)) {
            maxY = y;
            break;
          }
    if (maxY >= 0) top = Math.max(top, baseY(p) + maxY + 1);
  }
  return top;
}
