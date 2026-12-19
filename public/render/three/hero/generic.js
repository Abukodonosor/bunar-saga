// Opsti graditelj glatkih 3D junaka (hyper modeli) iz kratkog opisa (hero/specs.js). Boje dolaze iz palete
// originalnog voxel modela, pa svaki junak ostaje prepoznatljiv; zglobovi i dodaci nose ISTA imena kao delovi voxel
// modela (sword, beard, wingL, skirt...), pa postojece animacije pomeraju i nove modele.
//
// Oruzje i predmeti u ruci se grade duz +Y pa se okrenu duz najduze ose voxel dela (od pivota ka dalekom kraju), sa
// drskom na istom mestu: zamah u animaciji izgleda isto kao kod voxel modela.
import { createMaterials, humanoid, add, lathe, taperedTube, merge, joint } from './kit.js';
import { modelHeight } from '../../../engine/voxel/builder.js';

// predmeti koji se grade od temena (kao delovi voxel modela na glavi)
const HEADGEAR = new Set(['crown', 'helm', 'wreath', 'horns', 'cap', 'hood', 'tophat', 'lionHood']);

const BODY = {
  human: { height: 1.84, legRatio: 0.5, shoulders: 0.22, hips: 0.095, girth: 1.2, head: 1 },
  heavy: { height: 1.9, legRatio: 0.5, shoulders: 0.25, hips: 0.105, girth: 1.4, head: 1 },
  slim: { height: 1.76, legRatio: 0.51, shoulders: 0.19, hips: 0.09, girth: 1.05, head: 0.97 },
  dwarf: { height: 1.3, legRatio: 0.36, shoulders: 0.22, hips: 0.1, girth: 1.45, head: 1.12 },
  child: { height: 1.25, legRatio: 0.45, shoulders: 0.15, hips: 0.075, girth: 1.05, head: 1.2 },
  giant: { height: 2.35, legRatio: 0.48, shoulders: 0.3, hips: 0.13, girth: 1.55, head: 1.25 },
  golem: { height: 2.1, legRatio: 0.45, shoulders: 0.3, hips: 0.13, girth: 1.6, head: 1.05 },
};

// kljuc palete -> boja (spec moze dati '#hex' ili ime boje iz palete voxel modela)
const colorOf = (md, c, fallback = '#888888') => {
  if (!c) return fallback;
  if (c.startsWith('#')) return c;
  const i = md.names.indexOf(c);
  return i > 0 ? md.palette[i] : fallback;
};

export function buildGeneric(THREE, shared, md, spec, opts = {}) {
  const T = THREE,
    { mat, uniforms } = createMaterials(T, shared, opts),
    C = c => colorOf(md, c),
    B = { ...BODY[spec.body ?? 'human'], ...(spec.dims ?? {}) },
    J = humanoid(T, { height: B.height, shoulders: B.shoulders, hips: B.hips, legRatio: B.legRatio }),
    { hipY, torsoH, armLen } = J.dims,
    // fit: ceo lik se kasnije uveca, pa duzina oruzja (iz voxela) mora biti pre uvecanja
    fitK = spec.fit ? (modelHeight(md) * md.voxel) / B.height : 1,
    vs = spec.fit ? md.voxel / fitK : md.voxel * (B.height / 1.75);
  const golem = spec.body === 'golem';
  const M = {
    skin: golem ? mat('stone', C(spec.skin ?? 'stone')) : mat('skin', C(spec.skin ?? 'skin')),
    top: mat(spec.topKind ?? 'cloth', C(spec.top)),
    pants: mat(spec.pantsKind ?? 'cloth', C(spec.pants ?? spec.top)),
    boot: mat('leather', C(spec.boot ?? 'boot')),
    trim: mat('gold', C(spec.trim ?? 'gold')),
    hair: mat('hair', C(spec.hair?.color ?? 'hair')),
    eyeW: mat('eye', '#eee9e0'),
    iris: mat('eye', C(spec.iris ?? 'eye')),
  };
  const byName = new Map(md.parts.map(p => [p.name, p]));

  // ---------------- noge
  const legBare = spec.legs === 'bare';
  for (const leg of spec.legs === 'none' ? [] : [J.legL, J.legR]) {
    const L = hipY,
      w = 0.07 * B.girth * 0.85;
    add(
      T,
      leg,
      lathe(T, [
        [0, -L * 0.6],
        [w * 0.82, -L * 0.6],
        [w * 0.9, -L * 0.42],
        [w * 1.05, -L * 0.15],
        [w * 1.12, -0.03],
        [0, 0.03],
      ]),
      legBare ? M.skin : M.pants,
    );
    if (golem) {
      // kamena potkolenica do stopala (bez nje trup lebdi iznad stopala)
      const shin = new T.DodecahedronGeometry(w * 1.25, 1);
      shin.scale(1, 2.4, 1);
      add(T, leg, shin, M.skin, [0, -L * 0.72, 0]);
      const foot = new T.DodecahedronGeometry(w * 1.6, 1);
      foot.scale(1, 0.7, 1.3);
      add(T, leg, foot, M.skin, [0, -L + w * 0.8, 0.03]);
      continue;
    }
    add(
      T,
      leg,
      lathe(
        T,
        [
          [0, -L],
          [w * 0.78, -L],
          [w * 0.85, -L + 0.05],
          [w * 0.78, -L * 0.8],
          [w * 0.92, -L * 0.6],
          [0, -L * 0.58],
        ],
        { sz: 1.1 },
      ),
      spec.boots === 'bare' ? M.skin : M.boot,
    );
    const foot = new T.SphereGeometry(w * 0.95, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    foot.scale(0.85, 0.7, 1.9);
    add(T, leg, foot, spec.boots === 'bare' ? M.skin : M.boot, [0, -L, w]);
  }

  // ---------------- trup
  const t = J.torso,
    g = B.girth,
    top = spec.bare ? M.skin : M.top;
  if (golem) {
    // kameni trup: nekoliko velikih stena, svetle pukotine izmedju
    const rocks = [];
    for (const [x, y, z, r] of [
      [0, 0.12, 0, 0.24],
      [0, 0.36, 0.02, 0.27],
      [-0.17, 0.5, 0, 0.16],
      [0.17, 0.5, 0, 0.16],
    ]) {
      const d = new T.DodecahedronGeometry(r, 1);
      d.scale(1.15, 0.9, 0.85);
      d.translate(x, y, z);
      rocks.push(d);
    }
    add(T, t, merge(T, rocks), M.skin);
    add(T, t, new T.SphereGeometry(0.07, 16, 12), mat('glow', C('glow'), { glow: 4 }), [0, 0.32, 0.2]);
  } else {
    add(
      T,
      t,
      lathe(
        T,
        [
          [0, -0.12],
          [0.16, -0.12],
          [0.155, 0.02],
          [0.15, 0.12],
          [0.165, 0.28],
          [0.168, 0.4],
          [0.158, torsoH - 0.06],
          [0.1, torsoH],
          [0.05, torsoH + 0.02],
          [0, torsoH + 0.02],
        ],
        { sx: g, sz: 0.78, seg: 36 },
      ),
      top,
    );
    add(T, t, new T.CylinderGeometry(0.052, 0.06, 0.12, 16), M.skin, [0, torsoH + 0.03, 0.01]);
    if (spec.vest) {
      const v = lathe(
        T,
        [
          [0, 0],
          [0.168, 0],
          [0.172, 0.2],
          [0.172, 0.38],
          [0.12, torsoH - 0.02],
          [0, torsoH - 0.02],
        ],
        { sx: g * 1.03, sz: 0.82 },
      );
      add(T, t, v, mat(spec.vestKind ?? 'cloth', C(spec.vest)));
    }
    if (spec.belt) {
      const belt = new T.TorusGeometry(0.158, 0.02, 10, 40);
      belt.rotateX(Math.PI / 2);
      belt.scale(g, 2.2, 0.8);
      add(T, t, belt, mat('leather', C(spec.belt)), [0, -0.03, 0]);
    }
    if (spec.trimChest) {
      const ring = new T.TorusGeometry(0.11, 0.012, 8, 28, Math.PI);
      ring.rotateZ(Math.PI);
      add(T, t, ring, M.trim, [0, torsoH - 0.04, 0.09]);
    }
  }

  // ---------------- ruke
  for (const arm of [J.armL, J.armR]) {
    const up = armLen * 0.48,
      lo = armLen - up,
      w = (golem ? 0.085 : 0.058) * (0.7 + g * 0.3);
    const sleeve = spec.sleeves === 'none' ? M.skin : top;
    add(
      T,
      arm,
      lathe(T, [
        [0, -up - 0.03],
        [w * 0.9, -up - 0.03],
        [w * 1.05, -up * 0.5],
        [w * 1.15, -0.02],
        [0, 0.05],
      ]),
      golem ? M.skin : sleeve,
    );
    // podlaktica: zglob 'foreL'/'foreR' kad ga voxel model ima (bosovi: lakat u animaciji), inace blago savijena
    const foreName = arm === J.armL ? 'foreL' : 'foreR',
      foreJoint = byName.has(foreName);
    const fore = foreJoint ? joint(T, foreName, arm, [0, -up, 0]) : new T.Group();
    if (!foreJoint) {
      fore.position.set(0, -up, 0);
      fore.rotation.x = -0.28;
      arm.add(fore);
    } else J[foreName] = fore;
    fore.userData.hand = [0, -lo, 0.01];
    add(
      T,
      fore,
      lathe(T, [
        [0, -lo + 0.06],
        [w * 0.85, -lo + 0.06],
        [w * 0.9, -lo * 0.5],
        [w, 0],
        [0, 0.03],
      ]),
      golem ? M.skin : spec.sleeves === 'long' || !spec.sleeves ? sleeve : M.skin,
    );
    if (spec.cuffs)
      add(T, fore, new T.TorusGeometry(w * 0.95, 0.01, 8, 20), M.trim, [0, -lo + 0.07, 0], [Math.PI / 2, 0, 0]);
    const palm = golem ? new T.DodecahedronGeometry(w * 1.1, 0) : new T.SphereGeometry(w * 0.78, 16, 12);
    palm.scale(0.8, 1.05, 1.05);
    add(T, fore, palm, M.skin, [0, -lo + 0.02, 0.006]);
    arm.userData.hand = [0, -up - Math.cos(0.28) * lo, Math.sin(0.28) * lo];
  }

  // ---------------- glava
  const h = J.head,
    hs = 0.112 * B.head;
  buildHead(T, h, hs, spec, M, mat, C);

  // ---------------- delovi sa imenima iz voxel modela (dodaci, odeca, oruzje)
  const PARENT = {
    hips: J.hips,
    torso: J.torso,
    head: J.head,
    armL: J.armL,
    armR: J.armR,
    foreL: J.foreL,
    foreR: J.foreR,
  };
  const jointFor = (name, restOf = null) => {
    const p = byName.get(name);
    if (!p) return null;
    const parent = PARENT[p.parent] ?? J[p.parent];
    if (!parent) return null;
    let rest;
    if (restOf) rest = restOf;
    else if (/^(arm|fore)[LR]$/.test(p.parent)) rest = parent.userData.hand;
    else if (p.parent === 'head') rest = [0, hs * 1.15, 0];
    else if (p.parent === 'hips') rest = [0, 0, 0];
    else rest = [0, torsoH - 0.03, 0];
    const j = joint(T, name, parent, rest);
    J[name] = j;
    return j;
  };
  for (const item of spec.items ?? []) {
    const j = item.part ? (J[item.part] ?? jointFor(item.part, item.rest ? item.rest.map(k => k * hs) : null)) : null;
    let host = j ?? J[item.on ?? 'torso'];
    // kape, krune, rogovi i vence bez svog dela stoje na temenu (zglob glave je na vratu)
    if (!j && item.on === 'head' && HEADGEAR.has(item.kind)) {
      if (!J.headTop) {
        J.headTop = new T.Group();
        J.headTop.position.set(0, hs * 1.15, 0);
        J.head.add(J.headTop);
      }
      host = J.headTop;
    }
    ITEMS[item.kind]?.({ T, J, j: host, item, mat, C, M, md, part: byName.get(item.part), vs, hs, g, hipY, torsoH });
  }

  // fit: lik se uveca do visine voxel modela (bosovi su visestruko veci od junaka); primenjuje ga crtac (fitScale)
  const fitScale = fitK;
  return { root: J.root, uniforms, height: B.height * fitScale, fitScale };
}

// ---------------- glava: lobanja, lice, kosa, brada (bez kape: kapa je predmet)
function buildHead(T, h, hs, spec, M, mat, C) {
  const golem = spec.body === 'golem';
  if (golem) {
    const d = new T.DodecahedronGeometry(hs * 1.15, 1);
    d.scale(1.1, 0.95, 1);
    add(T, h, d, M.skin, [0, hs * 1.1, 0]);
    const eyeM = mat('glow', C('glow'), { glow: 5 });
    for (const sx of [-1, 1])
      add(T, h, new T.SphereGeometry(hs * 0.14, 10, 8), eyeM, [sx * hs * 0.38, hs * 1.15, hs * 0.92]);
    return;
  }
  if (spec.head === 'wolf') {
    // vucja/pasja glava: lobanja, njuska napred, crni nos, siljate usi, zute oci (donja vilica je zglob 'jaw')
    const skull = new T.SphereGeometry(hs, 28, 20);
    skull.scale(0.95, 0.95, 1.05);
    add(T, h, skull, M.skin, [0, hs * 1.15, 0]);
    add(
      T,
      h,
      taperedTube(
        T,
        [
          [0, hs * 1.1, hs * 0.5],
          [0, hs * 0.98, hs * 1.3],
          [0, hs * 0.92, hs * 1.75],
        ],
        hs * 0.5,
        hs * 0.26,
        { seg: 14, flat: 0.8 },
      ),
      spec.muzzle ? mat('fur', C(spec.muzzle)) : M.skin,
    );
    add(T, h, new T.SphereGeometry(hs * 0.15, 12, 10), mat('leather', C(spec.nose ?? 'nose')), [
      0,
      hs * 1.02,
      hs * 1.85,
    ]);
    for (const sx of [-1, 1]) {
      add(T, h, new T.SphereGeometry(hs * 0.12, 12, 10), mat('glow', C(spec.eyeGlow ?? 'eye'), { glow: 1.5 }), [
        sx * hs * 0.4,
        hs * 1.32,
        hs * 0.75,
      ]);
      add(
        T,
        h,
        taperedTube(
          T,
          [
            [sx * hs * 0.5, hs * 1.75, -hs * 0.05],
            [sx * hs * 0.62, hs * 2.2, -hs * 0.15],
            [sx * hs * 0.66, hs * 2.55, -hs * 0.25],
          ],
          hs * 0.26,
          hs * 0.02,
          { seg: 10, flat: 0.45 },
        ),
        M.skin,
      );
    }
    return;
  }
  if (spec.head === 'anteater') {
    const skull = new T.SphereGeometry(hs, 28, 20);
    skull.scale(0.95, 1, 1.05);
    add(T, h, skull, M.skin, [0, hs * 1.1, 0]);
    add(
      T,
      h,
      taperedTube(
        T,
        [
          [0, hs * 1.0, hs * 0.6],
          [0, hs * 0.75, hs * 1.6],
          [0, hs * 0.45, hs * 2.6],
        ],
        hs * 0.45,
        hs * 0.14,
        { seg: 18 },
      ),
      M.skin,
    );
    add(T, h, new T.SphereGeometry(hs * 0.16, 12, 10), mat('leather', C('nose')), [0, hs * 0.44, hs * 2.66]);
    for (const sx of [-1, 1]) {
      add(T, h, new T.SphereGeometry(hs * 0.11, 12, 10), M.iris, [sx * hs * 0.42, hs * 1.28, hs * 0.78]);
      const ear = new T.SphereGeometry(hs * 0.3, 12, 10);
      ear.scale(0.4, 1, 0.7);
      add(T, h, ear, M.skin, [sx * hs * 0.78, hs * 1.75, -hs * 0.1]);
    }
    return;
  }
  const skull = new T.SphereGeometry(hs, 36, 26);
  skull.scale(0.92, 1.1, 1);
  add(T, h, skull, M.skin, [0, hs * 1.16, 0]);
  const jaw = new T.SphereGeometry(hs * 0.8, 26, 18);
  jaw.scale(spec.female ? 0.9 : 1.02, 0.78, 0.95);
  add(T, h, jaw, M.skin, [0, hs * 0.55, hs * 0.18]);
  add(
    T,
    h,
    taperedTube(
      T,
      [
        [0, hs * 1.33, hs * 0.9],
        [0, hs * 1.12, hs * 1.05],
        [0, hs * 0.97, hs * 1.08],
      ],
      hs * 0.09,
      hs * 0.14,
      { seg: 10, radial: 10, flat: 0.8 },
    ),
    M.skin,
  );
  if (spec.oneEye) {
    add(T, h, new T.SphereGeometry(hs * 0.32, 20, 16), M.eyeW, [0, hs * 1.38, hs * 0.74]);
    add(T, h, new T.SphereGeometry(hs * 0.17, 16, 12), mat('eye', C('iris')), [0, hs * 1.38, hs * 1.0]);
    add(T, h, new T.SphereGeometry(hs * 0.08, 12, 10), M.iris, [0, hs * 1.38, hs * 1.1]);
  } else
    for (const sx of [-1, 1]) {
      add(T, h, new T.SphereGeometry(hs * 0.115, 14, 10), M.eyeW, [sx * hs * 0.33, hs * 1.28, hs * 0.82]);
      add(T, h, new T.SphereGeometry(hs * 0.068, 10, 8), M.iris, [sx * hs * 0.33, hs * 1.28, hs * 0.915]);
      const lid = new T.SphereGeometry(hs * 0.13, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.45);
      lid.rotateX(0.35);
      add(T, h, lid, M.skin, [sx * hs * 0.33, hs * 1.29, hs * 0.825]);
      add(
        T,
        h,
        taperedTube(
          T,
          [
            [sx * hs * 0.12, hs * 1.47, hs * 0.94],
            [sx * hs * 0.34, hs * 1.51, hs * 0.92],
            [sx * hs * 0.55, hs * 1.46, hs * 0.82],
          ],
          hs * 0.07,
          hs * 0.045,
          { flat: 0.55, seg: 10, radial: 8 },
        ),
        mat('hair', C(spec.brow ?? spec.hair?.color ?? 'hair')),
      );
      const ear = new T.SphereGeometry(hs * 0.21, 12, 10);
      ear.scale(0.45, 1, 0.75);
      add(T, h, ear, M.skin, [sx * hs * 0.93, hs * 1.16, 0]);
    }
  if (spec.lips) {
    const lip = new T.SphereGeometry(hs * 0.13, 14, 8);
    lip.scale(1.4, 0.45, 0.6);
    add(T, h, lip, mat('skin', C(spec.lips)), [0, hs * 0.78, hs * 0.93]);
  }
  // kosa
  const hair = spec.hair ?? {};
  if (hair.style !== 'bald') {
    const back = new T.SphereGeometry(hs * 1.07, 30, 16, Math.PI * 0.85, Math.PI * 1.3, 0, Math.PI * 0.62);
    back.scale(0.95, 1.1, 1.03);
    add(T, h, back, M.hair, [0, hs * 1.17, -hs * 0.04]);
    const crown = new T.SphereGeometry(hs * 1.06, 30, 12, 0, Math.PI * 2, 0, Math.PI * 0.3);
    crown.scale(0.96, 1.1, 1.03);
    add(T, h, crown, M.hair, [0, hs * 1.18, 0]);
    if (hair.style === 'long' || hair.style === 'wild') {
      const n = hair.style === 'wild' ? 14 : 10;
      for (let i = 0; i < n; i++) {
        const a = Math.PI * (0.55 + (i / (n - 1)) * 0.9),
          x = Math.cos(a) * hs * 0.9,
          z = Math.sin(a) * hs * 0.85 - hs * 0.1,
          len = hair.len ?? 2.4;
        add(
          T,
          h,
          taperedTube(
            T,
            [
              [x, hs * 1.5, z],
              [x * 1.1, hs * 0.6, z - hs * 0.15],
              [x * (hair.style === 'wild' ? 1.5 : 1.05), hs * (1.4 - len), z - hs * 0.3],
            ],
            hs * 0.22,
            hs * 0.05,
            { seg: 12, radial: 8 },
          ),
          M.hair,
        );
      }
    }
  }
  // brada i brkovi
  const beard = spec.beard;
  if (beard) {
    const bm = mat('hair', C(beard.color ?? 'beard'));
    for (const sx of [-1, 1])
      add(
        T,
        h,
        taperedTube(
          T,
          [
            [sx * hs * 0.04, hs * 0.92, hs * 1.02],
            [sx * hs * 0.36, hs * 0.86, hs * 0.97],
            [sx * hs * 0.7, hs * 0.66, hs * 0.75],
          ],
          hs * 0.16,
          hs * 0.04,
          { flat: 0.7, seg: 14, radial: 10 },
        ),
        bm,
      );
    if (beard.style !== 'stache') {
      const len = beard.style === 'long' ? 2.2 : 1.2;
      const b = taperedTube(
        T,
        [
          [0, hs * 0.85, hs * 0.75],
          [0, hs * 0.45, hs * 0.95],
          [0, hs * (0.6 - len * 0.55), hs * 0.85],
          [0, hs * (0.5 - len), hs * 0.6],
        ],
        hs * 0.62,
        hs * 0.08,
        { seg: 20, radial: 18, flat: 0.55 },
      );
      add(T, h, b, bm);
    }
  }
}

// ---------------- predmeti: odeca, dodaci, oruzje
// Oruzje duz najduze ose voxel dela, od drske ka vrhu.
function orient(T, obj, part) {
  if (!part) return 1;
  const s = part.size,
    ax = s.indexOf(Math.max(...s)),
    sign = s[ax] - part.pivot[ax] >= part.pivot[ax] ? 1 : -1;
  if (ax === 2) obj.rotation.x = (sign * Math.PI) / 2;
  else if (ax === 0) obj.rotation.z = (-sign * Math.PI) / 2;
  else if (sign < 0) obj.rotation.x = Math.PI;
  return s[ax];
}
function held(T, ctx, build) {
  const g = new T.Group();
  ctx.j.add(g);
  const len = orient(T, g, ctx.part) * ctx.vs * (ctx.item.scale ?? 1);
  build(g, Math.max(0.2, len));
  return g;
}
const shaft = (T, r0, r1, l, y0 = 0) => {
  const c = new T.CylinderGeometry(r1, r0, l, 14);
  c.translate(0, y0 + l / 2, 0);
  return c;
};

const ITEMS = {
  // ---- odeca na kukovima: suknja, haljina, ogrtac, kilt (zglob sa imenom dela)
  skirt(x) {
    const { T, j, item, mat, C, hipY, g } = x;
    const len = hipY * (item.len ?? 0.85),
      w = 0.16 * g;
    add(
      T,
      j,
      lathe(
        T,
        [
          [w * 1.0, 0.05],
          [w * 1.05, -0.05],
          [w * 1.35, -len * 0.5],
          [w * (item.flare ?? 1.7), -len],
          [w * (item.flare ?? 1.7) * 0.97, -len - 0.01],
        ],
        { sz: 0.82, seg: 40 },
      ),
      mat(item.mat ?? 'cloth', C(item.color), { side: T.DoubleSide }),
    );
    if (item.trim) {
      const ring = new T.TorusGeometry(w * (item.flare ?? 1.7), 0.012, 8, 40);
      ring.rotateX(Math.PI / 2);
      ring.scale(1, 1, 0.82);
      add(T, j, ring, mat('gold', C(item.trim)), [0, -len + 0.01, 0]);
    }
  },
  // ---- plast (ledja), isto kao Markov
  cape(x) {
    const { T, j, item, mat, C } = x;
    const L = item.len ?? 1.05,
      W = item.w ?? 0.5;
    const cape = new T.PlaneGeometry(W, L, 20, 20),
      p = cape.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i),
        y = p.getY(i) - L / 2,
        k = -y / L,
        a = (px / (W / 2)) * (1.25 - k * 0.45),
        R = 0.2 + k * 0.1;
      p.setXYZ(i, Math.sin(a) * R, y, -0.03 - Math.cos(a) * R - Math.sin(px * 40) * 0.014 * k);
    }
    cape.computeVertexNormals();
    add(T, j, cape, mat(item.mat ?? 'velvet', C(item.color), { side: T.DoubleSide }));
    if (item.collar) {
      const collar = new T.TorusGeometry(0.15, 0.035, 10, 32, Math.PI * 1.2);
      collar.rotateX(Math.PI / 2);
      collar.rotateY(-Math.PI * 0.1);
      collar.scale(1.25, 1, 0.9);
      add(T, j, collar, mat('fur', C(item.collar)), [0, 0.01, 0]);
    }
  },
  // ---- krzno lava preko glave i ramena (Herkul)
  lionHood(x) {
    const { T, j, mat, C, hs } = x;
    const fur = mat('fur', C('lion')),
      mane = mat('fur', C('mane'));
    const hood = new T.SphereGeometry(hs * 1.3, 30, 20, 0, Math.PI * 2, 0, Math.PI * 0.6);
    hood.scale(1, 0.95, 1.15);
    add(T, j, hood, fur, [0, hs * 0.1, -hs * 0.1]);
    const snout = new T.SphereGeometry(hs * 0.55, 20, 14);
    snout.scale(1, 0.6, 1.2);
    add(T, j, snout, fur, [0, hs * 0.6, hs * 1.0]);
    for (const sx of [-1, 1]) {
      add(T, j, new T.SphereGeometry(hs * 0.1, 10, 8), mat('eye', C('lionEye')), [sx * hs * 0.4, hs * 0.75, hs * 1.1]);
      add(T, j, new T.SphereGeometry(hs * 0.25, 12, 10), mane, [sx * hs * 0.9, hs * 0.5, hs * 0.2]);
    }
    const ring = new T.TorusGeometry(hs * 1.25, hs * 0.35, 12, 30);
    ring.rotateX(0.3);
    add(T, j, ring, mane, [0, -hs * 0.2, -hs * 0.05]);
  },
  // ---- kape i krune
  crown(x) {
    const { T, j, item, mat, C, hs } = x;
    const m = mat('gold', C(item.color ?? 'gold'));
    const band = new T.CylinderGeometry(hs * 0.98, hs * 0.95, hs * 0.35, 28, 1, true);
    add(T, j, band, m, [0, hs * 0.1, 0]);
    const n = item.points ?? 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2,
        c = new T.ConeGeometry(hs * 0.13, hs * (item.tall ?? 0.45), 8);
      add(T, j, c, m, [Math.sin(a) * hs * 0.95, hs * (0.3 + (item.tall ?? 0.45) / 2), Math.cos(a) * hs * 0.95]);
    }
    if (item.gem)
      add(T, j, new T.OctahedronGeometry(hs * 0.13), mat('glow', C(item.gem), { glow: 2 }), [0, hs * 0.12, hs]);
    if (item.rays) {
      const rm = mat('glow', C(item.rays), { glow: 2.5 });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2,
          ray = new T.ConeGeometry(hs * 0.07, hs * 0.8, 6);
        ray.translate(0, hs * 0.4, 0);
        const mesh = add(T, j, ray, rm, [Math.sin(a) * hs * 0.9, hs * 0.3, Math.cos(a) * hs * 0.9]);
        mesh.rotation.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5);
      }
    }
  },
  hood(x) {
    const { T, j, item, mat, C, hs } = x;
    const m = mat(item.mat ?? 'cloth', C(item.color), { side: T.DoubleSide });
    const hood = new T.SphereGeometry(hs * 1.22, 30, 20, 0, Math.PI * 2, 0, Math.PI * 0.62);
    hood.scale(1, 1.1, 1.1);
    add(T, j, hood, m, [0, hs * 0.05, -hs * 0.08]);
    if (item.tip)
      add(
        T,
        j,
        taperedTube(
          T,
          [
            [0, hs * 1.1, -hs * 0.1],
            [0, hs * 1.6, -hs * 0.6],
            [0, hs * 1.4, -hs * 1.4],
          ],
          hs * 0.6,
          hs * 0.08,
          { seg: 16 },
        ),
        m,
      );
  },
  cap(x) {
    const { T, j, item, mat, C, hs } = x;
    const m = mat(item.mat ?? 'velvet', C(item.color));
    const cap = new T.SphereGeometry(hs * 1.1, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5);
    cap.scale(1, 0.75, 1.05);
    add(T, j, cap, m, [0, hs * 0.05, 0]);
    if (item.brim) {
      const b = new T.CylinderGeometry(hs * 1.35, hs * 1.35, hs * 0.06, 30);
      add(T, j, b, mat('leather', C(item.brim)), [0, hs * 0.02, 0]);
    }
    if (item.tip)
      add(
        T,
        j,
        taperedTube(
          T,
          [
            [0, hs * 0.75, 0],
            [0, hs * 1.3, -hs * 0.4],
            [0, hs * 1.1, -hs * 1.1],
          ],
          hs * 0.45,
          hs * 0.07,
          { seg: 14 },
        ),
        m,
      );
    if (item.feather)
      add(
        T,
        j,
        taperedTube(
          T,
          [
            [hs * 0.6, hs * 0.5, 0],
            [hs * 0.8, hs * 1.3, -hs * 0.4],
            [hs * 0.9, hs * 1.7, -hs * 1.0],
          ],
          hs * 0.14,
          hs * 0.02,
          { flat: 0.3 },
        ),
        mat('plant', C(item.feather)),
      );
  },
  wreath(x) {
    const { T, j, item, mat, C, hs } = x;
    const ring = new T.TorusGeometry(hs * 0.98, hs * 0.11, 10, 36);
    ring.rotateX(Math.PI / 2);
    add(T, j, ring, mat('cloth', C(item.color ?? 'leaf')), [0, hs * 0.15, 0]);
    const fm = [item.flower, item.flower2].filter(Boolean).map(c => mat('velvet', C(c)));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      add(T, j, new T.SphereGeometry(hs * 0.14, 10, 8), fm[i % fm.length] ?? fm[0], [
        Math.sin(a) * hs,
        hs * 0.2,
        Math.cos(a) * hs,
      ]);
    }
  },
  helm(x) {
    const { T, j, item, mat, C, hs } = x;
    const m = mat('metal', C(item.color ?? 'steel'));
    const dome = new T.SphereGeometry(hs * 1.12, 30, 16, 0, Math.PI * 2, 0, Math.PI * 0.5);
    dome.scale(1, 1.05, 1.05);
    add(T, j, dome, m, [0, hs * 0.05, 0]);
    add(
      T,
      j,
      new T.TorusGeometry(hs * 1.1, hs * 0.06, 8, 30),
      mat('gold', C(item.trim ?? 'gold')),
      [0, hs * 0.05, 0],
      [Math.PI / 2, 0, 0],
    );
  },
  tophat(x) {
    const { T, j, item, mat, C, hs } = x;
    const m = mat('velvet', C(item.color));
    add(T, j, new T.CylinderGeometry(hs * 0.82, hs * 0.86, hs * 1.1, 26), m, [0, hs * 0.6, 0]);
    add(T, j, new T.CylinderGeometry(hs * 1.35, hs * 1.35, hs * 0.06, 28), m, [0, hs * 0.05, 0]);
    if (item.band)
      add(T, j, new T.CylinderGeometry(hs * 0.87, hs * 0.87, hs * 0.18, 26), mat('cloth', C(item.band)), [
        0,
        hs * 0.2,
        0,
      ]);
  },
  horns(x) {
    const { T, j, item, mat, C, hs } = x;
    const m = mat('stone', C(item.color ?? 'horn'));
    const big = item.big ?? 1;
    for (const sx of [-1, 1])
      add(
        T,
        j,
        taperedTube(
          T,
          [
            [sx * hs * 0.5, hs * 0.2, 0],
            [sx * hs * 1.3 * big, hs * 0.6, -hs * 0.2],
            [sx * hs * 1.8 * big, hs * 1.4 * big, -hs * 0.1],
            [sx * hs * 1.5 * big, hs * 2.0 * big, hs * 0.3],
          ],
          hs * 0.26,
          hs * 0.04,
          { seg: 20 },
        ),
        m,
      );
  },
  hornPair(x) {
    // jedan rog po zglobu (Azazel: hornL/hornR), unazad zakrivljen
    const { T, j, item, mat, C, hs } = x;
    const sx = item.side ?? 1;
    add(
      T,
      j,
      taperedTube(
        T,
        [
          [sx * hs * 0.45, hs * 0.2, hs * 0.2],
          [sx * hs * 0.7, hs * 0.9, -hs * 0.1],
          [sx * hs * 0.6, hs * 1.4, -hs * 0.8],
          [sx * hs * 0.35, hs * 1.3, -hs * 1.3],
        ],
        hs * 0.22,
        hs * 0.03,
        { seg: 18 },
      ),
      mat('stone', C(item.color ?? 'horn')),
    );
  },
  ears(x) {
    const { T, j, mat, C, hs, M } = x;
    for (const sx of [-1, 1]) {
      const e = new T.SphereGeometry(hs * 0.5, 16, 12);
      e.scale(0.35, 1, 0.8);
      e.rotateZ(sx * 0.6);
      add(T, j, e, M.skin, [sx * hs * 1.1, 0, 0]);
    }
    void mat;
    void C;
  },
  tuft(x) {
    const { T, j, mat, C, hs } = x;
    for (let i = 0; i < 5; i++)
      add(
        T,
        j,
        taperedTube(
          T,
          [
            [(i - 2) * hs * 0.15, 0, 0],
            [(i - 2) * hs * 0.25, hs * 0.5, -hs * 0.1],
            [(i - 2) * hs * 0.35, hs * 0.8, -hs * 0.35],
          ],
          hs * 0.1,
          hs * 0.02,
          { seg: 8, radial: 6 },
        ),
        mat('hair', C('hair')),
      );
  },
  braid(x) {
    const { T, j, item, mat, C, hs } = x;
    const sx = item.side ?? 1,
      m = mat('hair', C('hair'));
    for (let i = 0; i < 6; i++) {
      const s = new T.SphereGeometry(hs * (0.24 - i * 0.022), 12, 10);
      s.scale(1, 1.3, 1);
      add(T, j, s, m, [sx * hs * 0.85, -hs * (0.2 + i * 0.36), -hs * 0.25]);
    }
  },
  sprout(x) {
    const { T, j, mat, C, hs } = x;
    const leaf = mat('plant', C('leaf'));
    add(T, j, shaft(T, 0.006, 0.006, hs * 0.6), leaf);
    for (const sx of [-1, 1]) {
      const l = new T.SphereGeometry(hs * 0.22, 12, 8);
      l.scale(1, 0.25, 0.55);
      add(T, j, l, leaf, [sx * hs * 0.2, hs * 0.55, 0]);
    }
    add(T, j, new T.SphereGeometry(hs * 0.12, 10, 8), mat('velvet', C('flower')), [0, hs * 0.65, 0]);
  },
  // ---- krila (perje ili kozna): lepeza pera iz ramena
  wings(x) {
    const { T, j, item, mat, C } = x;
    const sx = item.side ?? 1,
      m = mat(item.mat ?? 'velvet', C(item.color ?? 'wing'), { side: T.DoubleSide });
    for (let i = 0; i < 6; i++) {
      const len = 0.55 - i * 0.05,
        f = new T.PlaneGeometry(0.11, len, 1, 6),
        p = f.attributes.position;
      for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin((p.getY(k) / len + 0.5) * Math.PI) * 0.02);
      f.translate(0, len / 2, 0);
      f.computeVertexNormals();
      const mesh = add(T, j, f, m, [sx * 0.06, -0.05, -0.14]);
      mesh.rotation.set(0, 0, -sx * (0.4 + i * 0.28));
    }
    if (item.glow)
      add(T, j, new T.SphereGeometry(0.03, 10, 8), mat('glow', C(item.glow), { glow: 3 }), [sx * 0.1, 0, -0.14]);
  },
  tail(x) {
    const { T, j, item, mat, C } = x;
    const m = mat(item.mat ?? 'fur', C(item.color ?? 'fur'));
    add(
      T,
      j,
      taperedTube(
        T,
        [
          [0, 0, -0.1],
          [0, -0.15, -0.35],
          [0, item.up ? 0.25 : -0.4, item.up ? -0.65 : -0.45],
          [0, item.up ? 0.6 : -0.6, item.up ? -0.6 : -0.4],
        ],
        item.thick ?? 0.05,
        item.thin ?? 0.02,
        { seg: 18 },
      ),
      m,
    );
    if (item.tuft) add(T, j, new T.SphereGeometry(0.06, 12, 10), mat('fur', C(item.tuft)), [0, -0.6, -0.4]);
  },
  pads(x) {
    const { T, j, item, mat, C } = x;
    const s = new T.SphereGeometry(0.1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    s.scale(1.1, 0.7, 1);
    add(T, j, s, mat(item.mat ?? 'metal', C(item.color ?? 'steel')), [(item.side ?? 1) * 0.02, 0.02, 0]);
  },
  halo(x) {
    const { T, j, item, mat, C, hs } = x;
    add(T, j, new T.TorusGeometry(hs * 1.6, hs * 0.06, 10, 48), mat('glow', C(item.color ?? 'glow'), { glow: 3 }), [
      0,
      hs * 0.6,
      -hs * 1.1,
    ]);
  },
  aura(x) {
    const { T, j, item, mat, C } = x;
    const ring = new T.TorusGeometry(0.5, 0.012, 8, 48);
    ring.rotateX(Math.PI / 2);
    add(T, j, ring, mat('glow', C(item.color ?? 'zap'), { glow: 3 }), [0, -x.hipY + 0.05, 0]);
  },
  pouch(x) {
    const { T, j, item, mat, C } = x;
    const s = new T.SphereGeometry(0.05, 14, 10);
    s.scale(1, 1.2, 0.8);
    add(T, j, s, mat('leather', C(item.color ?? 'leather')), [0.15, -0.05, 0.08]);
  },
  apron(x) {
    const { T, j, item, mat, C, hipY } = x;
    const a = new T.PlaneGeometry(0.22, hipY * 0.6, 4, 8);
    a.translate(0, -hipY * 0.3, 0.165);
    add(T, j, a, mat('cloth', C(item.color), { side: T.DoubleSide }));
  },
  scarf(x) {
    const { T, j, item, mat, C } = x;
    const r = new T.TorusGeometry(0.1, 0.04, 10, 28);
    r.rotateX(Math.PI / 2);
    r.scale(1.3, 1, 1.1);
    add(T, j, r, mat('velvet', C(item.color)), [0, 0.02, 0.01]);
    add(
      T,
      j,
      taperedTube(
        T,
        [
          [0.06, 0, 0.12],
          [0.1, -0.15, 0.15],
          [0.08, -0.3, 0.12],
        ],
        0.035,
        0.03,
        { flat: 0.4 },
      ),
      mat('velvet', C(item.color)),
    );
  },
  tails(x) {
    const { T, j, item, mat, C } = x;
    for (const sx of [-1, 1]) {
      const p = new T.PlaneGeometry(0.15, 0.45, 2, 6);
      p.translate(sx * 0.08, -0.62, -0.14);
      add(T, j, p, mat('cloth', C(item.color), { side: T.DoubleSide }));
    }
  },
  // ---- oruzje i predmeti u ruci (duz ose voxel dela)
  sword(x) {
    held(x.T, x, (g, L) => {
      const { T, mat, C, item } = x;
      add(T, g, shaft(T, 0.016, 0.016, L * 0.2, -L * 0.05), mat('leather', C(item.grip ?? 'leather')));
      const guard = new T.BoxGeometry(L * 0.28, 0.025, 0.04);
      add(T, g, guard, mat('gold', C(item.guard ?? 'gold')), [0, L * 0.15, 0]);
      // siroko secivo sa ostrim vrhom (romb u preseku)
      const blade = new T.CylinderGeometry(0.006, 0.05, L * 0.78, 4, 1);
      blade.scale(1, 1, 0.22);
      blade.translate(0, L * 0.16 + L * 0.39, 0);
      add(T, g, blade, mat('metal', C(item.color ?? 'blade')));
    });
  },
  axe(x) {
    held(x.T, x, (g, L) => {
      const { T, mat, C, item } = x;
      add(T, g, shaft(T, 0.02, 0.017, L, -L * 0.1), mat('wood', C(item.handle ?? 'wood')));
      const head = new T.CylinderGeometry(0.14, 0.14, 0.025, 24, 1, false, 0, Math.PI);
      head.rotateZ(Math.PI / 2);
      add(T, g, head, mat('metal', C(item.color ?? 'steel')), [0, L * 0.8, -0.02]);
    });
  },
  club(x) {
    held(x.T, x, (g, L) => {
      const { T, mat, C, item } = x;
      const c = lathe(T, [
        [0, -L * 0.05],
        [0.022, -L * 0.05],
        [0.03, L * 0.4],
        [0.07, L * 0.85],
        [0.06, L * 0.95],
        [0, L * 0.97],
      ]);
      add(T, g, c, mat('wood', C(item.color ?? 'wood')));
      for (let i = 0; i < 6; i++)
        add(T, g, new T.SphereGeometry(0.02, 8, 6), mat('wood', C(item.color ?? 'wood')), [
          Math.cos(i) * 0.06,
          L * (0.6 + i * 0.05),
          Math.sin(i) * 0.06,
        ]);
    });
  },
  staff(x) {
    held(x.T, x, (g, L) => {
      const { T, mat, C, item } = x;
      add(T, g, shaft(T, 0.018, 0.014, L, -L * 0.3), mat('wood', C(item.color ?? 'wood')));
      if (item.top)
        add(T, g, new T.SphereGeometry(0.06, 16, 12), mat('glow', C(item.top), { glow: 3 }), [0, L * 0.72, 0]);
      if (item.leaves)
        for (let i = 0; i < 5; i++) {
          const l = new T.SphereGeometry(0.05, 10, 8);
          l.scale(1, 0.3, 0.5);
          const m = add(T, g, l, mat('plant', C(item.leaves)), [
            Math.cos(i * 1.3) * 0.05,
            L * 0.62 + i * 0.02,
            Math.sin(i * 1.3) * 0.05,
          ]);
          m.rotation.y = i * 1.3;
        }
      if (item.snake)
        add(
          T,
          g,
          taperedTube(
            T,
            Array.from({ length: 10 }, (_, i) => [
              Math.cos(i * 1.4) * 0.035,
              L * (0.1 + i * 0.06),
              Math.sin(i * 1.4) * 0.035,
            ]),
            0.016,
            0.008,
            { seg: 40 },
          ),
          mat('leather', C(item.snake)),
        );
    });
  },
  scepter(x) {
    held(x.T, x, (g, L) => {
      const { T, mat, C, item } = x;
      add(T, g, shaft(T, 0.016, 0.016, L, -L * 0.3), mat('gold', C(item.color ?? 'gold')));
      add(T, g, new T.SphereGeometry(0.075, 20, 14), mat('glow', C(item.top ?? 'sun'), { glow: 4 }), [0, L * 0.72, 0]);
      for (let i = 0; i < 8; i++) {
        const ray = new T.ConeGeometry(0.012, 0.11, 6);
        ray.translate(0, 0.1, 0);
        const m = add(T, g, ray, mat('glow', C(item.top ?? 'sun'), { glow: 3 }), [0, L * 0.72, 0]);
        m.rotation.z = (i / 8) * Math.PI * 2;
      }
    });
  },
  bow(x) {
    held(x.T, x, (g, L) => {
      const { T, mat, C, item } = x;
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const k = i / 10 - 0.5;
        pts.push([0, k * L, 0.08 * (1 - 4 * k * k) - 0.02]);
      }
      add(T, g, taperedTube(T, pts, 0.012, 0.012, { seg: 30, radial: 8 }), mat('gold', C(item.color ?? 'silver')));
      add(T, g, shaft(T, 0.002, 0.002, L * 0.98, -L * 0.49), mat('cloth', '#f4f0e6'));
    });
  },
  dagger(x) {
    held(x.T, x, (g, L) => {
      const { T, mat, C, item } = x;
      add(T, g, shaft(T, 0.014, 0.014, L * 0.35, -L * 0.1), mat('leather', C('leather')));
      const blade = new T.CylinderGeometry(0.003, 0.022, L * 0.65, 4);
      blade.scale(1, 1, 0.3);
      blade.translate(0, L * 0.25 + L * 0.32, 0);
      add(T, g, blade, mat('metal', C(item.color ?? 'iron')));
    });
  },
  pick(x) {
    held(x.T, x, (g, L) => {
      const { T, mat, C, item } = x;
      add(T, g, shaft(T, 0.017, 0.017, L, -L * 0.15), mat('wood', C('wood')));
      add(
        T,
        g,
        taperedTube(
          T,
          [
            [-0.16, L * 0.75, 0],
            [0, L * 0.85, 0],
            [0.16, L * 0.75, 0],
          ],
          0.012,
          0.012,
          { seg: 12 },
        ),
        mat('metal', C(item.color ?? 'iron')),
      );
    });
  },
  rock(x) {
    const { T, j, mat, C, item } = x;
    const d = new T.DodecahedronGeometry(item.r ?? 0.22, 1);
    add(T, j, d, mat('stone', C(item.color ?? 'boulder')), [0, -0.05, 0.12]);
  },
  orb(x) {
    const { T, j, mat, C, item } = x;
    add(T, j, new T.SphereGeometry(0.08, 20, 14), mat('glow', C(item.color ?? 'light'), { glow: 4 }), [0, -0.02, 0.1]);
  },
  coil(x) {
    held(x.T, x, (g, L) => {
      const { T, mat, C } = x;
      const pts = [];
      for (let i = 0; i <= 60; i++)
        pts.push([Math.cos(i * 0.6) * 0.045, (i / 60) * L * 0.8, Math.sin(i * 0.6) * 0.045]);
      add(T, g, taperedTube(T, pts, 0.008, 0.008, { seg: 120, radial: 6 }), mat('gold', C('copper')));
      add(T, g, new T.SphereGeometry(0.05, 16, 12), mat('metal', C('silver')), [0, L * 0.85, 0]);
      add(T, g, new T.SphereGeometry(0.03, 12, 10), mat('glow', C('zap'), { glow: 5 }), [0, L * 0.95, 0]);
    });
  },
  torch(x) {
    held(x.T, x, (g, L) => {
      const { T, mat, C } = x;
      add(T, g, shaft(T, 0.02, 0.026, L * 0.9, -L * 0.2), mat('wood', C('wood')));
      const f = new T.ConeGeometry(0.05, 0.18, 12);
      add(T, g, f, mat('glow', C('fire'), { glow: 6 }), [0, L * 0.78, 0]);
      add(T, g, new T.SphereGeometry(0.035, 10, 8), mat('glow', C('fireW'), { glow: 8 }), [0, L * 0.72, 0]);
    });
  },
  horn(x) {
    held(x.T, x, (g, L) => {
      const { T, mat, C } = x;
      add(
        T,
        g,
        taperedTube(
          T,
          [
            [0, 0, 0],
            [0.04, L * 0.4, -0.02],
            [0.02, L * 0.8, 0.04],
          ],
          0.02,
          0.07,
          { seg: 20 },
        ),
        mat('stone', C('horn')),
      );
    });
  },
  distaff(x) {
    held(x.T, x, (g, L) => {
      const { T, mat, C } = x;
      add(T, g, shaft(T, 0.014, 0.012, L, -L * 0.3), mat('wood', C('wood')));
      const wool = new T.SphereGeometry(0.08, 16, 12);
      wool.scale(1, 1.6, 1);
      add(T, g, wool, mat('fur', C('wool')), [0, L * 0.6, 0]);
    });
  },
  spindle(x) {
    held(x.T, x, (g, L) => {
      const { T, mat, C } = x;
      add(T, g, shaft(T, 0.008, 0.008, L, -L * 0.1), mat('wood', C('wood')));
      const whorl = new T.SphereGeometry(0.045, 16, 10);
      whorl.scale(1, 0.5, 1);
      add(T, g, whorl, mat('fur', C('wool')), [0, L * 0.25, 0]);
      add(
        T,
        g,
        new T.TorusGeometry(0.05, 0.004, 6, 24),
        mat('glow', C('gold'), { glow: 1.5 }),
        [0, L * 0.5, 0],
        [Math.PI / 2, 0, 0],
      );
    });
  },
  cornucopia(x) {
    held(x.T, x, (g, L) => {
      const { T, mat, C } = x;
      add(
        T,
        g,
        taperedTube(
          T,
          [
            [0, 0, 0],
            [0.04, L * 0.35, 0.03],
            [0, L * 0.7, 0.1],
          ],
          0.02,
          0.1,
          { seg: 18 },
        ),
        mat('stone', C('horn')),
      );
      for (const [c, dx] of [
        ['apple', -0.03],
        ['grape', 0.04],
        ['wheat', 0],
      ])
        add(T, g, new T.SphereGeometry(0.035, 10, 8), mat('velvet', C(c)), [dx, L * 0.72, 0.12]);
    });
  },
  sheaf(x) {
    held(x.T, x, (g, L) => {
      const { T, mat, C } = x;
      for (let i = 0; i < 7; i++)
        add(
          T,
          g,
          taperedTube(
            T,
            [
              [Math.cos(i) * 0.01, 0, Math.sin(i) * 0.01],
              [Math.cos(i) * 0.05, L * 0.8, Math.sin(i) * 0.05],
            ],
            0.008,
            0.012,
            { seg: 6, radial: 5 },
          ),
          mat('plant', C('wheat')),
        );
      add(
        T,
        g,
        new T.TorusGeometry(0.035, 0.01, 6, 16),
        mat('cloth', C('ribbon')),
        [0, L * 0.3, 0],
        [Math.PI / 2, 0, 0],
      );
    });
  },
  blade(x) {
    held(x.T, x, (g, L) => {
      const { T, mat, C } = x;
      add(T, g, shaft(T, 0.016, 0.016, L * 0.22, -L * 0.05), mat('leather', C('grip')));
      const b = new T.CylinderGeometry(0.004, 0.04, L * 0.75, 4);
      b.scale(1, 1, 0.2);
      b.translate(0, L * 0.17 + L * 0.375, 0);
      add(T, g, b, mat('metal', C('steel')));
      add(T, g, shaft(T, 0.003, 0.003, L * 0.7, L * 0.2), mat('glow', C('ember'), { glow: 3 }));
    });
  },
  chain(x) {
    const { T, j, mat, C } = x;
    for (let i = 0; i < 4; i++)
      add(
        T,
        j,
        new T.TorusGeometry(0.018, 0.005, 6, 12),
        mat('metal', C('iron')),
        [0, -i * 0.03, 0.02],
        [0, i * 1.57, 0],
      );
  },
  // donja vilica sa zubima na zglobu 'jaw' (ugriz u animaciji); stil 'wolf' je duga njuska, inace ljudska
  jaw(x) {
    const { T, j, item, mat, C, hs, M } = x;
    const wolf = item.style === 'wolf';
    const jaw = wolf
      ? taperedTube(
          T,
          [
            [0, -hs * 0.05, hs * 0.2],
            [0, -hs * 0.12, hs * 0.9],
            [0, -hs * 0.12, hs * 1.4],
          ],
          hs * 0.38,
          hs * 0.18,
          { seg: 12, flat: 0.5 },
        )
      : new T.SphereGeometry(hs * 0.7, 20, 14);
    if (!wolf) jaw.scale(1, 0.55, 0.9);
    add(T, j, jaw, item.color ? mat('skin', C(item.color)) : M.skin, wolf ? [0, 0, 0] : [0, -hs * 0.1, hs * 0.3]);
    const tooth = mat('stone', C(item.teeth ?? 'tooth'));
    const n = wolf ? 6 : 5;
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * (wolf ? 0.9 : 1.6),
        c = new T.ConeGeometry(hs * 0.05, hs * 0.18, 6);
      const zz = wolf ? hs * (0.6 + Math.abs(a) * -0.3 + 0.6) : hs * 0.85;
      add(T, j, c, tooth, [Math.sin(a) * hs * (wolf ? 0.25 : 0.45), hs * 0.06, zz - Math.abs(a) * hs * 0.2]);
    }
  },
  fangs(x) {
    const { T, j, item, mat, C, hs } = x;
    for (const sx of [-1, 1]) {
      const c = new T.ConeGeometry(hs * 0.04, hs * 0.16, 6);
      c.rotateX(Math.PI);
      add(T, j, c, mat('stone', C(item.color ?? 'fang')), [sx * hs * 0.12, hs * 0.72, hs * 0.95]);
    }
  },
  tusks(x) {
    const { T, j, item, mat, C, hs } = x;
    for (const sx of [-1, 1])
      add(
        T,
        j,
        taperedTube(
          T,
          [
            [sx * hs * 0.35, hs * 0.6, hs * 0.8],
            [sx * hs * 0.45, hs * 0.95, hs * 1.0],
            [sx * hs * 0.4, hs * 1.25, hs * 0.95],
          ],
          hs * 0.09,
          hs * 0.02,
          { seg: 10 },
        ),
        mat('stone', C(item.color ?? 'tusk')),
      );
  },
  hammer(x) {
    held(x.T, x, (g, L) => {
      const { T, mat, C, item } = x;
      add(T, g, shaft(T, 0.025, 0.022, L, -L * 0.1), mat('wood', C(item.handle ?? 'wood')));
      const head = new T.BoxGeometry(0.26, 0.16, 0.16);
      add(T, g, head, mat('metal', C(item.color ?? 'iron')), [0, L * 0.82, 0]);
      for (const sx of [-1, 1])
        add(
          T,
          g,
          new T.CylinderGeometry(0.07, 0.08, 0.04, 8),
          mat('gold', C(item.trim ?? 'gold')),
          [sx * 0.13, L * 0.82, 0],
          [0, 0, Math.PI / 2],
        );
    });
  },
  scythe(x) {
    held(x.T, x, (g, L) => {
      const { T, mat, C, item } = x;
      add(T, g, shaft(T, 0.022, 0.02, L, -L * 0.25), mat('wood', C(item.handle ?? 'pole')));
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const a = (i / 10) * 1.6;
        pts.push([Math.sin(a) * 0.45, L * 0.72 + Math.cos(a) * 0.12 - 0.12, 0]);
      }
      add(
        T,
        g,
        taperedTube(T, pts, 0.035, 0.004, { seg: 24, radial: 6, flat: 0.15 }),
        mat('metal', C(item.color ?? 'silver')),
      );
      if (item.glow)
        add(T, g, taperedTube(T, pts, 0.012, 0.002, { seg: 24, radial: 6 }), mat('glow', C(item.glow), { glow: 3 }));
    });
  },
  broom(x) {
    const { T, j, mat, C } = x;
    const g = new T.Group();
    g.rotation.z = 0.5;
    g.position.set(0, 0.1, -0.2);
    j.add(g);
    add(T, g, shaft(T, 0.02, 0.02, 1.4, -0.7), mat('wood', C('wood')));
    for (let i = 0; i < 12; i++)
      add(
        T,
        g,
        taperedTube(
          T,
          [
            [0, -0.65, 0],
            [Math.cos(i) * 0.12, -0.95, Math.sin(i) * 0.12],
          ],
          0.012,
          0.02,
          { seg: 4, radial: 5 },
        ),
        mat('plant', C('straw')),
      );
  },
  bignose(x) {
    const { T, j, mat, C, hs } = x;
    add(
      T,
      j,
      taperedTube(
        T,
        [
          [0, hs * 1.3, hs * 0.85],
          [0, hs * 1.0, hs * 1.4],
          [0, hs * 0.7, hs * 1.55],
        ],
        hs * 0.2,
        hs * 0.1,
        { seg: 12 },
      ),
      mat('skin', C('nose')),
    );
    add(T, j, new T.SphereGeometry(hs * 0.08, 10, 8), mat('skin', C('wart')), [hs * 0.1, hs * 1.05, hs * 1.4]);
  },
  collar(x) {
    const { T, j, item, mat, C } = x;
    const c = new T.CylinderGeometry(0.2, 0.12, 0.22, 24, 1, true, Math.PI * 0.25, Math.PI * 1.5);
    c.rotateY(Math.PI);
    add(T, j, c, mat('velvet', C(item.color ?? 'frost'), { side: T.DoubleSide }), [0, 0.1, -0.02]);
  },
  // prazan zglob: deo voxel modela koji hyper model vec ima na glavi (brada, kosa), animacija ga sme pomerati
  beardPart() {},
  zap(x) {
    const { T, j, mat, C } = x;
    add(T, j, new T.OctahedronGeometry(0.04), mat('glow', C('spark'), { glow: 5 }), [0, 0.05, 0]);
  },
  tongue(x) {
    const { T, j, mat, C, hs } = x;
    add(
      T,
      j,
      taperedTube(
        T,
        [
          [0, hs * 0.44, hs * 2.7],
          [0, hs * 0.4, hs * 3.4],
        ],
        hs * 0.05,
        hs * 0.03,
        { seg: 8, radial: 6 },
      ),
      mat('skin', C('tongue')),
    );
  },
};
