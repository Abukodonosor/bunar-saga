// Perun u realisticnom stilu, prototip "herojske fantazije" (docs/REALISTICNI-MODELI.md, put 1): krupan ratnik
// (1,95 m, siroka ramena), vajano lice sa ocima, kapcima i obrvama, bakarna kosa i puna brada sa pletenicama, hrastov
// venac, polirani oklop sa urezima preko pancira, slojeviti naramenici sa zlatnim rubom, plavi vez i plast sa krznom,
// i velika dvostrana sekira sa runama munje koje svetle. Zglobovi su isti kao voxel model 'perun' (hips, legL, legR,
// torso, padL, padR, armL, armR, cape, head, beard, axe), pa ga pokrecu iste animacije.
import { createMaterials, humanoid, add, lathe, taperedTube, joint } from './kit.js';
import { sculptHead, headPoint, strands, rnd } from './sculpt.js';

const HEAD = { r: 0.128, sx: 0.86, sy: 1.1, sz: 0.98, face: { nose: 1.1, brow: 1.2, jaw: 1.25, chin: 1.1 } };
const HY = 0.14; // centar glave iznad zgloba vrata

export function buildPerun(THREE, shared) {
  const T = THREE;
  const { mat, uniforms } = createMaterials(T, shared);
  const DS = { side: T.DoubleSide };
  const M = {
    skin: mat('skin', '#d39c7c'),
    lip: mat('skin', '#a8604f'),
    hair: mat('hair', '#b8531f'),
    hairDeep: mat('hair', '#6e2a10'),
    plate: mat('plate', '#aab6c6'),
    plateIn: mat('plate', '#aab6c6', DS),
    mail: mat('mail', '#7f8ca0', DS),
    gold: mat('gold', '#d8a63e'),
    leather: mat('leather', '#5a3620'),
    boot: mat('leather', '#3f2616'),
    tabard: mat('velvet', '#2f58b0', DS),
    cape: mat('velvet', '#24409a', DS),
    fur: mat('fur', '#6e5d4a'),
    wood: mat('wood', '#6b4528'),
    steel: mat('metal', '#b9c4d2'),
    leaf: mat('velvet', '#3f8a3a'),
    rune: mat('glow', '#8fd8ff', { glow: 2.2 }),
    eyeW: mat('eye', '#ece7df'),
    iris: mat('eye', '#4f74a0'),
    pupil: mat('eye', '#0b0b10'),
  };
  const J = humanoid(T, { height: 1.95, shoulders: 0.27, hips: 0.11, legRatio: 0.5, neck: 0.07, back: 0.16 });
  const { hipY: L, torsoH } = J.dims;
  const t = J.torso;

  // ---------------- noge: pancir na butinama, ploca spreda, stitnik kolena, nagolenica, cizma i celicna stopa
  for (const leg of [J.legL, J.legR]) {
    const side = leg === J.legL ? -1 : 1;
    add(
      T,
      leg,
      lathe(T, [
        [0, -L * 0.52],
        [0.08, -L * 0.52],
        [0.09, -L * 0.3],
        [0.1, -0.06],
        [0.09, 0.02],
        [0, 0.03],
      ]),
      M.mail,
    );
    const cuisse = new T.LatheGeometry(
      [
        [0.08, -L * 0.48],
        [0.096, -L * 0.36],
        [0.106, -L * 0.18],
        [0.104, -0.07],
      ].map(([r, y]) => new T.Vector2(r, y)),
      24,
      -Math.PI * 0.42,
      Math.PI * 0.84,
    );
    cuisse.computeVertexNormals();
    add(T, leg, cuisse, M.plateIn);
    const knee = new T.SphereGeometry(0.058, 24, 16);
    knee.scale(1, 0.85, 0.75);
    add(T, leg, knee, M.plate, [0, -L * 0.51, 0.05]);
    const wing = new T.CylinderGeometry(0.04, 0.04, 0.008, 20);
    wing.rotateZ(Math.PI / 2);
    add(T, leg, wing, M.plate, [side * 0.06, -L * 0.51, 0.03]);
    add(T, leg, new T.SphereGeometry(0.012, 10, 8), M.gold, [0, -L * 0.51, 0.095]);
    add(
      T,
      leg,
      lathe(T, [
        [0, -L * 0.9],
        [0.062, -L * 0.9],
        [0.07, -L * 0.76],
        [0.074, -L * 0.66],
        [0.064, -L * 0.55],
        [0, -L * 0.54],
      ]),
      M.plate,
    );
    add(T, leg, new T.TorusGeometry(0.068, 0.006, 8, 28), M.gold, [0, -L * 0.56, 0], [Math.PI / 2, 0, 0]);
    add(
      T,
      leg,
      lathe(T, [
        [0, -L],
        [0.068, -L],
        [0.072, -L + 0.05],
        [0.066, -L * 0.9],
        [0, -L * 0.89],
      ]),
      M.boot,
    );
    const foot = new T.SphereGeometry(0.075, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    foot.scale(0.9, 0.7, 1.9);
    add(T, leg, foot, M.plate, [0, -L, 0.075]);
    for (let i = 0; i < 3; i++) {
      const band = new T.TorusGeometry(0.06 - i * 0.008, 0.004, 6, 24, Math.PI);
      band.scale(1.1, 0.9, 1);
      add(T, leg, band, M.gold, [0, -L + 0.01, 0.06 + i * 0.045], [0, 0, 0]);
    }
  }

  // ---------------- kukovi: pancir (sukanja), plavi vez spreda i pozadi, ploce struka i kais sa kopcom
  add(
    T,
    J.hips,
    new T.LatheGeometry(
      [
        [0.17, 0.04],
        [0.185, -0.1],
        [0.205, -0.24],
        [0.208, -0.27],
      ].map(([r, y]) => new T.Vector2(r, y)),
      40,
    ).scale(1.2, 1, 1),
    M.mail,
  );
  // vez: siri se nadole, srednji vrh na porubu, nabori; zlatni rub prati tkaninu, munja spreda
  for (const z of [1, -1]) {
    const tab = (u, v) => {
      // u: -1..1 preko sirine, v: 0 (kais) .. 1 (porub)
      const w = 0.09 + v * 0.045,
        x = u * w,
        y = 0.04 - v * 0.48 - (1 - Math.abs(u)) * 0.05 * v ** 4;
      return [x, y, z * (0.19 + 0.015 * Math.cos(u * 2.4) + v * 0.035) + Math.sin(v * 14 + u * 4) * 0.005 * v];
    };
    const panel = new T.PlaneGeometry(1, 1, 10, 16),
      p = panel.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...tab(p.getX(i) * 2, 0.5 - p.getY(i)));
    panel.computeVertexNormals();
    add(T, J.hips, panel, M.tabard);
    const line = (a, b, n = 10) =>
      Array.from({ length: n + 1 }, (_, k) => tab(...a.map((v, q) => v + (b[q] - v) * (k / n))));
    const off = q => [q[0], q[1], q[2] + z * 0.004];
    for (const [a, b] of [
      [
        [-1, 0],
        [-1, 1],
      ],
      [
        [1, 0],
        [1, 1],
      ],
      [
        [-1, 1],
        [0, 1],
      ],
      [
        [0, 1],
        [1, 1],
      ],
    ])
      add(T, J.hips, taperedTube(T, line(a, b).map(off), 0.0065, 0.0065, { seg: 14, radial: 6 }), M.gold);
    if (z > 0)
      add(
        T,
        J.hips,
        bolt(T, 0.11, 0.006),
        M.gold,
        tab(0, 0.45).map((v, q) => v + (q === 2 ? 0.006 : 0)),
      );
  }
  for (let i = 0; i < 2; i++) {
    const band = new T.LatheGeometry(
      [
        [0.178 + i * 0.012, 0.075 - i * 0.055],
        [0.192 + i * 0.012, 0.02 - i * 0.055],
      ].map(([r, y]) => new T.Vector2(r, y)),
      40,
    ).scale(1.22, 1, 1);
    band.computeVertexNormals();
    add(T, J.hips, band, M.plateIn);
    const rim = new T.TorusGeometry(0.192 + i * 0.012, 0.004, 6, 48);
    rim.rotateX(Math.PI / 2);
    rim.scale(1.22, 1, 1);
    add(T, J.hips, rim, M.gold, [0, 0.02 - i * 0.055, 0]);
  }
  const belt = new T.TorusGeometry(0.178, 0.02, 10, 48);
  belt.rotateX(Math.PI / 2);
  belt.scale(1.22, 1.7, 1.02);
  add(T, J.hips, belt, M.leather, [0, 0.085, 0]);
  const buckle = new T.CylinderGeometry(0.038, 0.038, 0.014, 28);
  buckle.rotateX(Math.PI / 2);
  add(T, J.hips, buckle, M.gold, [0, 0.085, 0.2]);
  add(T, J.hips, bolt(T, 0.05, 0.006), M.rune, [0, 0.085, 0.209]);

  // ---------------- trup: grudni oklop sa misicima i grebenom, zlatni rub, okovratnik, munja na grudima
  const chest = lathe(
    T,
    [
      [0, -0.12],
      [0.168, -0.12],
      [0.165, 0],
      [0.162, 0.08],
      [0.178, 0.2],
      [0.2, 0.33],
      [0.206, 0.42],
      [0.19, torsoH - 0.08],
      [0.13, torsoH - 0.02],
      [0.078, torsoH],
      [0, torsoH],
    ],
    { sx: 1.26, sz: 0.82, seg: 64 },
  );
  {
    const p = chest.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      if (z <= 0) continue;
      let d = 0.008 * Math.exp(-((x / 0.014) ** 2)) * (y > -0.05 && y < 0.46 ? 1 : 0); // greben
      for (const s of [-1, 1]) d += 0.024 * Math.exp(-(((x - s * 0.095) / 0.075) ** 2) - ((y - 0.35) / 0.065) ** 2);
      for (const s of [-1, 1])
        for (const yy of [0.2, 0.12, 0.04])
          d += 0.007 * Math.exp(-(((x - s * 0.045) / 0.03) ** 2) - ((y - yy) / 0.03) ** 2);
      p.setZ(i, z + d * Math.min(1, z / 0.08));
    }
    chest.computeVertexNormals();
  }
  add(T, t, chest, M.plate);
  const hem = new T.TorusGeometry(0.168, 0.008, 8, 56);
  hem.rotateX(Math.PI / 2);
  hem.scale(1.26, 1, 0.82);
  add(T, t, hem, M.gold, [0, -0.115, 0]);
  add(
    T,
    t,
    lathe(T, [
      [0.092, torsoH - 0.06],
      [0.104, torsoH - 0.025],
      [0.088, torsoH + 0.035],
      [0.08, torsoH + 0.06],
    ]),
    M.plateIn,
  );
  add(T, t, new T.TorusGeometry(0.1, 0.007, 8, 32), M.gold, [0, torsoH - 0.035, 0], [Math.PI / 2, 0, 0]);
  add(T, t, new T.CylinderGeometry(0.062, 0.072, 0.12, 24), M.skin, [0, torsoH + 0.04, 0.01]);
  add(T, t, bolt(T, 0.13, 0.012), M.gold, [0, 0.31, 0.19]);
  const halo = new T.TorusGeometry(0.075, 0.004, 8, 40);
  add(T, t, halo, M.rune, [0, 0.31, 0.188]);

  // ---------------- naramenici: kupola i dva nize polozena luka, zlatni rub i greben
  for (const [pad, side] of [
    [joint(T, 'padL', t, [-0.27, torsoH - 0.03, 0]), -1],
    [joint(T, 'padR', t, [0.27, torsoH - 0.03, 0]), 1],
  ]) {
    // isti nagib i pomeraj za plocu, njen rub i greben (inace rub stoji pored ploce)
    const place = (g, i) => (g.rotateZ(-side * 0.45), g.translate(side * (0.02 + i * 0.016), 0.02 - i * 0.04, 0), g);
    for (let i = 0; i < 3; i++) {
      const r = 0.115 + i * 0.01,
        th0 = i ? Math.PI * 0.4 : 0,
        th1 = i ? Math.PI * 0.56 : Math.PI * 0.5,
        g = new T.SphereGeometry(r, 36, i ? 6 : 16, 0, Math.PI * 2, th0, th1 - th0);
      g.scale(1.05, 0.78, 1.05);
      add(T, pad, place(g, i), M.plateIn);
      // zlatni rub tacno na donjoj ivici ploce
      const er = r * Math.sin(th1),
        rim = new T.TorusGeometry(1, 0.005 / er, 6, 48);
      rim.rotateX(Math.PI / 2);
      rim.scale(er * 1.05, er, er * 1.05);
      rim.translate(0, r * Math.cos(th1) * 0.78, 0);
      add(T, pad, place(rim, i), M.gold);
    }
    // greben preko kupole, od napred ka nazad, lezi na povrsini
    const crest = new T.TorusGeometry(0.115, 0.007, 8, 32, Math.PI);
    crest.rotateY(Math.PI / 2);
    crest.scale(1, 0.78, 1.05);
    add(T, pad, place(crest, 0), M.gold);
  }

  // ---------------- ruke: pancir rukav, lakatni stitnik, stitnik podlaktice, oklopna rukavica
  const armLen = J.dims.armLen,
    up = armLen * 0.48,
    lo = armLen - up,
    bend = 0.3;
  for (const [arm, side] of [
    [J.armL, -1],
    [J.armR, 1],
  ]) {
    add(
      T,
      arm,
      lathe(T, [
        [0, -up - 0.02],
        [0.064, -up - 0.02],
        [0.072, -up * 0.55],
        [0.08, -up * 0.25],
        [0.076, -0.02],
        [0, 0.05],
      ]),
      M.mail,
    );
    const fore = new T.Group();
    fore.position.set(0, -up, 0);
    fore.rotation.x = -bend;
    arm.add(fore);
    const cop = new T.SphereGeometry(0.052, 22, 14);
    cop.scale(1, 0.8, 1);
    add(T, fore, cop, M.plate, [0, 0, -0.01]);
    const fan = new T.CylinderGeometry(0.038, 0.038, 0.007, 20);
    fan.rotateZ(Math.PI / 2);
    add(T, fore, fan, M.plate, [side * 0.05, 0, -0.005]);
    add(
      T,
      fore,
      lathe(T, [
        [0, -lo + 0.08],
        [0.056, -lo + 0.08],
        [0.06, -lo * 0.55],
        [0.068, -0.07],
        [0.062, -0.035],
        [0, -0.035],
      ]),
      M.plate,
    );
    for (const y of [-lo + 0.088, -0.07])
      add(T, fore, new T.TorusGeometry(0.064, 0.005, 6, 24), M.gold, [0, y, 0], [Math.PI / 2, 0, 0]);
    add(
      T,
      fore,
      lathe(T, [
        [0.06, -lo + 0.045],
        [0.072, -lo + 0.1],
      ]),
      M.plateIn,
    );
    const palm = new T.SphereGeometry(0.045, 18, 14);
    palm.scale(0.75, 1.05, 1.05);
    add(T, fore, palm, M.leather, [0, -lo + 0.025, 0.006]);
    // oklopni prsti: zakrivljene ploce preko pesnice (tri trake), zlatan zglob
    for (let f = 0; f < 3; f++) {
      const plateF = new T.CylinderGeometry(0.034, 0.034, 0.068, 16, 1, true, -Math.PI * 0.1, Math.PI * 1.1);
      plateF.rotateZ(Math.PI / 2);
      add(T, fore, plateF, M.plateIn, [0, -lo + 0.01 - f * 0.016, 0.012 + f * 0.006]);
    }
    const thumb = new T.CapsuleGeometry(0.012, 0.03, 6, 10);
    thumb.rotateX(0.6);
    add(T, fore, thumb, M.leather, [-side * 0.024, -lo + 0.03, 0.035]);
    arm.userData.hand = [0, -up - Math.cos(bend) * lo, Math.sin(bend) * lo];
  }

  // ---------------- glava: vajano lice, oci, kapci, obrve, usi, kosa, brkovi, hrastov venac
  const h = J.head,
    at = (x, y, z, out = 0) => {
      const p = headPoint(x, y, z, HEAD),
        l = Math.hypot(...p) || 1;
      return [p[0] * (1 + out / l), p[1] * (1 + out / l) + HY, p[2] * (1 + out / l)];
    };
  add(T, h, sculptHead(T, HEAD), M.skin, [0, HY, 0]);
  for (const s of [-1, 1]) {
    const e = at(s * 0.33, 0.15, 0.93, -0.012);
    add(T, h, new T.SphereGeometry(0.0145, 18, 14), M.eyeW, e);
    add(T, h, new T.SphereGeometry(0.0078, 14, 10), M.iris, [e[0], e[1], e[2] + 0.0098]);
    add(T, h, new T.SphereGeometry(0.0036, 10, 8), M.pupil, [e[0], e[1], e[2] + 0.0148]);
    const lid = new T.SphereGeometry(0.0158, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.42);
    lid.rotateX(0.5);
    add(T, h, lid, M.skin, e);
    add(
      T,
      h,
      strands(T, [
        {
          pts: [at(s * 0.1, 0.3, 0.96, 0.006), at(s * 0.32, 0.33, 0.92, 0.008), at(s * 0.56, 0.27, 0.8, 0.006)],
          r0: 0.009,
          r1: 0.005,
          flat: 0.5,
        },
      ]),
      M.hair,
    );
    const ear = new T.SphereGeometry(0.026, 14, 10);
    ear.scale(0.42, 1, 0.72);
    add(T, h, ear, M.skin, at(s, 0.04, -0.05, -0.004));
  }
  // usne vidljive ispod brkova
  const lip = new T.CapsuleGeometry(0.009, 0.03, 4, 10);
  lip.rotateZ(Math.PI / 2);
  add(T, h, lip, M.lip, at(0, -0.46, 0.97, 0.003));
  // kosa: kapa preko temena i potiljka, pramenovi od cela preko temena i sa strane do ramena
  const capG = new T.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.56);
  capG.rotateX(-0.42);
  {
    const p = capG.attributes.position;
    for (let i = 0; i < p.count; i++)
      p.setXYZ(i, ...headPoint(p.getX(i), p.getY(i), p.getZ(i), { ...HEAD, r: HEAD.r * 1.035 }));
    capG.computeVertexNormals();
  }
  add(T, h, capG, M.hairDeep, [0, HY, -0.004]);
  const locks = [];
  for (let i = 0; i < 26; i++) {
    const a = -0.95 + (i / 25) * 1.9,
      x = Math.sin(a) * 0.55;
    locks.push({
      pts: [
        at(x, 0.58, 0.8, 0.004),
        at(x * 0.9, 1, 0.1, 0.012),
        at(x * 1.1, 0.4, -0.9, 0.014),
        [x * 0.12, -0.05, -0.12],
      ],
      r0: 0.014,
      r1: 0.006,
      flat: 0.55,
    });
  }
  for (let i = 0; i < 30; i++) {
    const a = Math.PI * (0.38 + (i / 29) * 1.24),
      sx = Math.sin(a),
      cz = Math.cos(a),
      j = rnd(i);
    locks.push({
      pts: [
        at(sx, 0.55, cz, 0.006),
        at(sx * 1.05, 0.1, cz, 0.018),
        [sx * (0.135 + j * 0.02), -0.08 - j * 0.04, cz * 0.13 - 0.02],
        [sx * (0.15 + j * 0.03), -0.2 - j * 0.08, cz * 0.12 - 0.05],
      ],
      r0: 0.015,
      r1: 0.005,
      flat: 0.6,
    });
  }
  add(T, h, strands(T, locks), M.hair);
  // brkovi: od nosa preko ugla usana nadole
  for (const s of [-1, 1])
    add(
      T,
      h,
      taperedTube(
        T,
        [
          at(s * 0.04, -0.3, 1, 0.006),
          at(s * 0.2, -0.36, 0.95, 0.01),
          at(s * 0.34, -0.5, 0.86, 0.012),
          at(s * 0.36, -0.7, 0.72, 0.01),
        ],
        0.016,
        0.005,
        { flat: 0.6, seg: 18, radial: 10 },
      ),
      M.hair,
    );
  // hrastov venac: zlatan obruc, lisce i zirovi
  const crown = new T.TorusGeometry(1, 0.006 / HEAD.r, 8, 64);
  crown.rotateX(Math.PI / 2 + 0.12);
  crown.scale(HEAD.r * HEAD.sx * 1.06, HEAD.r * 1.06, HEAD.r * HEAD.sz * 1.08);
  add(T, h, crown, M.gold, [0, HY + 0.06, -0.006]);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2,
      leaf = new T.SphereGeometry(0.02, 10, 6);
    leaf.scale(0.55, 0.22, 1);
    leaf.rotateY(a + Math.PI / 2 + 0.5);
    leaf.rotateX(0.3);
    add(T, h, leaf, M.leaf, [
      Math.sin(a) * HEAD.r * HEAD.sx * 1.08,
      HY + 0.063 - Math.cos(a) * 0.012,
      Math.cos(a) * HEAD.r * HEAD.sz * 1.1,
    ]);
    if (i % 4 === 0)
      add(T, h, new T.SphereGeometry(0.008, 10, 8), M.gold, [
        Math.sin(a + 0.2) * HEAD.r * HEAD.sx * 1.12,
        HY + 0.057,
        Math.cos(a + 0.2) * HEAD.r * HEAD.sz * 1.14,
      ]);
  }

  // ---------------- brada (zglob 'beard'): puna, duza u sredini, dve pletenice sa zlatnim prstenovima
  const bRest = [0, 0.03, 0.08],
    beardJ = joint(T, 'beard', h, bRest),
    rel = p => [p[0] - bRest[0], p[1] - bRest[1], p[2] - bRest[2]];
  const beard = [];
  for (let i = 0; i < 34; i++) {
    const u = -1 + (i / 33) * 2,
      a = u * 1.3,
      j = rnd(i + 40),
      len = 0.16 + (1 - Math.abs(u)) * 0.09 + j * 0.03,
      A = at(Math.sin(a), -0.42 - 0.2 * (1 - Math.abs(u)), Math.cos(a), 0.004);
    beard.push({
      pts: [rel(A), rel([A[0] * 1.08, A[1] - 0.06, A[2] + 0.02]), rel([A[0] * 0.75, A[1] - len, A[2] * 0.72 + 0.03])],
      r0: 0.017,
      r1: 0.005,
      flat: 0.7,
    });
  }
  add(T, beardJ, strands(T, beard), M.hair);
  for (const s of [-1, 1]) {
    const top = rel(at(s * 0.18, -0.85, 0.75, 0.01));
    const braid = [];
    for (let k = 0; k < 6; k++)
      braid.push({
        pts: [
          [top[0], top[1] - k * 0.022, top[2] + 0.004],
          [top[0], top[1] - k * 0.022 - 0.02, top[2]],
        ],
        r0: 0.012,
        r1: 0.008,
      });
    add(T, beardJ, strands(T, braid, { seg: 4, radial: 8 }), M.hair);
    for (const k of [1, 4])
      add(
        T,
        beardJ,
        new T.TorusGeometry(0.012, 0.004, 6, 16),
        M.gold,
        [top[0], top[1] - k * 0.022 - 0.01, top[2]],
        [Math.PI / 2, 0, 0],
      );
  }

  // ---------------- plast: tezak somot do listova sa naborima, krzneni okovratnik i kopce sa munjom
  const cape = new T.PlaneGeometry(0.62, 1.22, 28, 28);
  {
    const p = cape.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i) - 0.6,
        k = -y / 1.22,
        a = (x / 0.31) * (1.3 - k * 0.45),
        R = 0.24 + k * 0.12;
      p.setXYZ(i, Math.sin(a) * R, y, 0.12 - Math.cos(a) * R - Math.sin(x * 34) * 0.02 * k);
    }
    cape.computeVertexNormals();
  }
  add(T, J.cape, cape, M.cape);
  const collar = new T.TorusGeometry(0.15, 0.05, 12, 36, Math.PI * 1.25);
  collar.rotateX(Math.PI / 2);
  collar.rotateY(-Math.PI * 0.125);
  collar.scale(1.25, 1, 0.9);
  add(T, J.cape, collar, M.fur, [0, 0.045, 0.13]);
  for (const s of [-1, 1]) {
    const clasp = new T.CylinderGeometry(0.03, 0.03, 0.012, 24);
    clasp.rotateX(Math.PI / 2);
    add(T, J.cape, clasp, M.gold, [s * 0.22, -0.01, 0.24]);
    add(T, J.cape, bolt(T, 0.04, 0.004), M.rune, [s * 0.22, -0.01, 0.247]);
  }

  // ---------------- sekira (zglob 'axe' u desnoj ruci): drska duz +z, dva sciva u ravni y-z, rune munje
  const axeJ = joint(T, 'axe', J.armR, J.armR.userData.hand);
  const handle = new T.CylinderGeometry(0.019, 0.023, 1.0, 16);
  handle.rotateX(Math.PI / 2);
  add(T, axeJ, handle, M.wood, [0, 0, 0.38]);
  for (let k = 0; k < 7; k++)
    add(T, axeJ, new T.TorusGeometry(0.024, 0.005, 6, 16), M.leather, [0, 0, -0.06 + k * 0.035]);
  for (const z of [-0.12, 0.24, 0.6]) {
    const ring = new T.CylinderGeometry(0.027, 0.027, 0.03, 16);
    ring.rotateX(Math.PI / 2);
    add(T, axeJ, ring, M.gold, [0, 0, z]);
  }
  const pommel = new T.ConeGeometry(0.025, 0.07, 12);
  pommel.rotateX(-Math.PI / 2);
  add(T, axeJ, pommel, M.gold, [0, 0, -0.16]);
  const socket = new T.CylinderGeometry(0.036, 0.036, 0.16, 16);
  socket.rotateX(Math.PI / 2);
  add(T, axeJ, socket, M.steel, [0, 0, 0.74]);
  const spike = new T.ConeGeometry(0.03, 0.14, 12);
  spike.rotateX(Math.PI / 2);
  add(T, axeJ, spike, M.steel, [0, 0, 0.89]);
  for (const s of [1, -1]) {
    const blade = axeBlade(T);
    if (s < 0) blade.rotateZ(Math.PI);
    add(T, axeJ, blade, M.steel, [0, 0, 0.74]);
    const rune = taperedTube(
      T,
      [
        [0.013, s * 0.06, 0.66],
        [0.013, s * 0.12, 0.74],
        [0.013, s * 0.15, 0.7],
        [0.013, s * 0.22, 0.8],
      ],
      0.005,
      0.003,
      { seg: 16, radial: 6 },
    );
    add(T, axeJ, rune, M.rune);
    const runeB = rune.clone();
    runeB.scale(-1, 1, 1);
    add(T, axeJ, runeB, M.rune);
  }

  return { root: J.root, uniforms, height: 1.95 };
}

// Munja kao ravan zlatni/svetleci znak (x-y ravan, debljina d ka +z), visine hgt.
function bolt(T, hgt, d) {
  const s = new T.Shape(),
    k = hgt / 2;
  s.moveTo(-0.1 * k, k);
  s.lineTo(0.45 * k, k);
  s.lineTo(0.05 * k, 0.12 * k);
  s.lineTo(0.42 * k, 0.12 * k);
  s.lineTo(-0.35 * k, -k);
  s.lineTo(-0.05 * k, -0.15 * k);
  s.lineTo(-0.4 * k, -0.15 * k);
  s.closePath();
  const g = new T.ExtrudeGeometry(s, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: d * 0.3,
    bevelSize: d * 0.3,
    bevelSegments: 1,
  });
  g.computeVertexNormals();
  return g;
}

// Jedno scivo dvostrane sekire sa bradom: oblik u ravni (u = od drske napolje, v = duz drske), izvucen u debljinu
// sa zakosenim ivicama; u svet: u -> +y, v -> +z, debljina -> x (centrirano).
function axeBlade(T) {
  const s = new T.Shape();
  s.moveTo(0.03, -0.06);
  s.quadraticCurveTo(0.1, -0.08, 0.17, -0.2);
  s.lineTo(0.26, -0.24);
  s.quadraticCurveTo(0.35, -0.02, 0.27, 0.2);
  s.lineTo(0.2, 0.16);
  s.quadraticCurveTo(0.1, 0.08, 0.03, 0.06);
  s.closePath();
  const depth = 0.016,
    g = new T.ExtrudeGeometry(s, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.01,
      bevelSegments: 3,
      curveSegments: 16,
    });
  g.applyMatrix4(new T.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  g.translate(-depth / 2, 0, 0);
  g.computeVertexNormals();
  return g;
}
