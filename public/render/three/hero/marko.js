// Marko Kraljevic u realisticnoj fantaziji: krupan junak (siroka ramena, jak vrat), crvena vunena dolama sa zlatnim
// gajtanima i dugmadima, bela kosulja u V, plavi svileni pojas sa cvorom, tamnoplave cakshire, kozne cizme sa zlatnim
// porubom, somotski plast, krzneni kalpak sa crvenim vrhom, zlatnom kopcom i perjanicom, veliki crni brkovi i
// buzdovan od kovanog gvozdja na drvenoj drsci. Zglobovi i animacije su isti kao voxel model 'marko'.
import { createMaterials, humanoid, add, lathe, taperedTube, merge } from './kit.js';

export function buildMarko(THREE, shared) {
  const { mat, uniforms } = createMaterials(THREE, shared);
  const M = {
    skin: mat('skin', '#c98d68'),
    tunic: mat('cloth', '#9e1f1a'),
    gold: mat('gold', '#d8a640'),
    shirt: mat('cloth', '#ece6d8', { rep: 10 }),
    sash: mat('velvet', '#1f4f9a'),
    pants: mat('cloth', '#262c48'),
    boot: mat('leather', '#4e2c18'),
    fur: mat('fur', '#3e2817'),
    capRed: mat('velvet', '#a8231c'),
    cape: mat('velvet', '#5c1420', { side: THREE.DoubleSide }),
    hair: mat('hair', '#1d130c'),
    iron: mat('metal', '#8d949c'),
    wood: mat('wood', '#5e3c20'),
    plume: mat('hair', '#f3efe6', { rep: 1 }),
    eyeW: mat('eye', '#eee9e0'),
    iris: mat('eye', '#2a1d14'),
  };
  const J = humanoid(THREE, { height: 1.86, shoulders: 0.235, hips: 0.1, legRatio: 0.5, back: 0.14 });
  const { hipY, torsoH } = J.dims;
  const T = THREE;

  // ---------------- noge: siroke cakshire, cizme sa podignutim vrhom i zlatnim porubom
  for (const leg of [J.legL, J.legR]) {
    const L = hipY;
    add(
      T,
      leg,
      lathe(T, [
        [0.0, -L * 0.62],
        [0.066, -L * 0.62],
        [0.074, -L * 0.45],
        [0.086, -L * 0.2],
        [0.094, -0.04],
        [0.08, 0.02],
        [0.0, 0.03],
      ]),
      M.pants,
    );
    add(
      T,
      leg,
      lathe(
        T,
        [
          [0.0, -L],
          [0.06, -L],
          [0.066, -L + 0.06],
          [0.058, -L * 0.8],
          [0.07, -L * 0.6],
          [0.074, -L * 0.57],
          [0.0, -L * 0.57],
        ],
        { sz: 1.1 },
      ),
      M.boot,
    );
    // stopalo: izduzena polulopta napred, vrh malo podignut
    const foot = new T.SphereGeometry(0.07, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    foot.scale(0.85, 0.7, 1.9);
    add(T, leg, foot, M.boot, [0, -L, 0.07]);
    add(T, leg, new T.TorusGeometry(0.073, 0.01, 8, 28), M.gold, [0, -L * 0.6, 0], [Math.PI / 2, 0, 0]);
  }

  // ---------------- trup: kukovi, dolama sa skutom, grudi, ramena
  const t = J.torso;
  add(
    T,
    J.hips,
    lathe(
      T,
      [
        [0.0, -0.1],
        [0.13, -0.1],
        [0.15, -0.02],
        [0.15, 0.06],
        [0.0, 0.06],
      ],
      { sx: 1.15, sz: 0.85 },
    ),
    M.pants,
  );
  add(
    T,
    t,
    lathe(
      T,
      [
        [0.0, -0.36],
        [0.2, -0.36],
        [0.19, -0.2],
        [0.17, -0.04],
        [0.162, 0.04],
        [0.17, 0.16],
        [0.19, 0.3],
        [0.188, 0.42],
        [0.175, torsoH - 0.06],
        [0.12, torsoH - 0.005],
        [0.07, torsoH + 0.01],
        [0.0, torsoH + 0.01],
      ],
      { sx: 1.28, sz: 0.78, seg: 40 },
    ),
    M.tunic,
  );
  // kosulja u V i vrat
  const v = new T.ConeGeometry(0.075, 0.2, 3, 1, true);
  v.rotateZ(Math.PI);
  v.scale(1, 1, 0.3);
  add(T, t, v, M.shirt, [0, torsoH - 0.1, 0.13]);
  add(T, t, new T.CylinderGeometry(0.058, 0.066, 0.12, 20), M.skin, [0, torsoH + 0.03, 0.01]);
  // zlatni gajtani (lukovi preko grudi) i dugmad
  for (let i = 0; i < 5; i++) {
    const y = 0.1 + i * 0.07,
      w = 0.085 - i * 0.004;
    const pts = [];
    for (let k = 0; k <= 8; k++) {
      const a = -1 + (k / 8) * 2,
        x = a * w * 1.9;
      pts.push([x, y + Math.abs(a) * 0.012, 0.142 + (1 - a * a) * 0.012]);
    }
    add(T, t, taperedTube(T, pts, 0.007, 0.007, { seg: 16, radial: 6 }), M.gold);
    for (const sx of [-1, 1]) add(T, t, new T.SphereGeometry(0.012, 10, 8), M.gold, [sx * w * 1.9, y + 0.012, 0.146]);
  }
  // pojas: svileni obruc i cvor sa krajevima napred-desno
  // siroka svilena traka (spljosten obruc), ne naduvan prsten
  const sash = new T.TorusGeometry(0.166, 0.024, 12, 48);
  sash.rotateX(Math.PI / 2);
  sash.scale(1.27, 2.6, 0.8);
  add(T, t, sash, M.sash, [0, -0.04, 0]);
  add(T, t, new T.SphereGeometry(0.035, 14, 10), M.sash, [0.12, -0.04, 0.13]);
  for (const k of [0, 1])
    add(
      T,
      t,
      taperedTube(
        T,
        [
          [0.12, -0.05, 0.14],
          [0.13 + k * 0.02, -0.14, 0.15],
          [0.12 + k * 0.04, -0.24 - k * 0.04, 0.14],
        ],
        0.026,
        0.02,
        { flat: 0.35 },
      ),
      M.sash,
    );

  // ---------------- ruke: rukav dolame, zlatna manzetna, saka
  const armL = J.dims.armLen;
  for (const [arm, side] of [
    [J.armL, -1],
    [J.armR, 1],
  ]) {
    // nadlaktica (rukav sa misicem) i podlaktica blago savijena napred u laktu; rukav se siri ka manzetni
    const up = armL * 0.48;
    add(
      T,
      arm,
      lathe(
        T,
        [
          [0.0, -up - 0.03],
          [0.056, -up - 0.03],
          [0.064, -up * 0.6],
          [0.07, -up * 0.3],
          [0.066, -0.01],
          [0.0, 0.05],
        ],
        { sx: 0.95 },
      ),
      M.tunic,
    );
    const fore = new T.Group();
    fore.position.set(0, -up, 0);
    fore.rotation.x = -0.28;
    arm.add(fore);
    const lo = armL - up;
    add(
      T,
      fore,
      lathe(T, [
        [0.0, -lo + 0.07],
        [0.058, -lo + 0.07],
        [0.052, -lo * 0.5],
        [0.056, -0.02],
        [0.0, 0.03],
      ]),
      M.tunic,
    );
    add(T, fore, new T.TorusGeometry(0.057, 0.012, 8, 24), M.gold, [0, -lo + 0.075, 0], [Math.PI / 2, 0, 0]);
    // saka: dlan (spljostena elipsa), palac, zglobovi prstiju savijeni (pesnica koja drzi)
    const palm = new T.SphereGeometry(0.042, 18, 14);
    palm.scale(0.75, 1.05, 1.05);
    add(T, fore, palm, M.skin, [0, -lo + 0.025, 0.006]);
    const fingers = new T.CapsuleGeometry(0.02, 0.05, 6, 12);
    fingers.rotateZ(Math.PI / 2);
    add(T, fore, fingers, M.skin, [0, -lo - 0.008, 0.03]);
    const thumb = new T.CapsuleGeometry(0.012, 0.03, 6, 10);
    thumb.rotateX(0.6);
    add(T, fore, thumb, M.skin, [-side * 0.02, -lo + 0.03, 0.035]);
    arm.userData.hand = [0, -up - Math.cos(0.28) * lo, Math.sin(0.28) * lo];
  }

  // ---------------- glava: lobanja, vilica, nos, oci, obrve, usi, brkovi, kosa
  const h = J.head;
  const skull = new T.SphereGeometry(0.112, 40, 30);
  skull.scale(0.92, 1.1, 1.0);
  add(T, h, skull, M.skin, [0, 0.13, 0]);
  const jaw = new T.SphereGeometry(0.09, 30, 20);
  jaw.scale(1.02, 0.8, 0.95);
  add(T, h, jaw, M.skin, [0, 0.06, 0.02]);
  const nose = taperedTube(
    T,
    [
      [0, 0.15, 0.1],
      [0, 0.125, 0.118],
      [0, 0.108, 0.122],
    ],
    0.011,
    0.017,
    { seg: 10, radial: 10, flat: 0.8 },
  );
  add(T, h, nose, M.skin);
  // jagodice i brada daju oblik licu
  for (const sx of [-1, 1]) {
    const cheek = new T.SphereGeometry(0.03, 14, 10);
    add(T, h, cheek, M.skin, [sx * 0.05, 0.115, 0.075]);
  }
  const chin = new T.SphereGeometry(0.035, 16, 12);
  chin.scale(1.1, 0.9, 0.9);
  add(T, h, chin, M.skin, [0, 0.035, 0.07]);
  for (const sx of [-1, 1]) {
    // oko u duplji: belo malo, tamna zenica, kapak (koza) preko gornje polovine
    add(T, h, new T.SphereGeometry(0.0125, 14, 10), M.eyeW, [sx * 0.037, 0.143, 0.092]);
    add(T, h, new T.SphereGeometry(0.0075, 10, 8), M.iris, [sx * 0.037, 0.143, 0.1025]);
    const lid = new T.SphereGeometry(0.0145, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.45);
    lid.rotateX(0.35);
    add(T, h, lid, M.skin, [sx * 0.037, 0.144, 0.0925]);
    // gusta obrva
    add(
      T,
      h,
      taperedTube(
        T,
        [
          [sx * 0.012, 0.168, 0.106],
          [sx * 0.04, 0.172, 0.104],
          [sx * 0.064, 0.166, 0.094],
        ],
        0.009,
        0.006,
        { flat: 0.55, seg: 10, radial: 8 },
      ),
      M.hair,
    );
    const ear = new T.SphereGeometry(0.024, 12, 10);
    ear.scale(0.45, 1, 0.75);
    add(T, h, ear, M.skin, [sx * 0.104, 0.13, 0]);
    // brkovi: debeli koren pod nosom, savijaju se napolje i nadole, tanki vrhovi
    add(
      T,
      h,
      taperedTube(
        T,
        [
          [sx * 0.004, 0.095, 0.118],
          [sx * 0.04, 0.088, 0.112],
          [sx * 0.08, 0.072, 0.096],
          [sx * 0.112, 0.052, 0.072],
          [sx * 0.126, 0.036, 0.05],
        ],
        0.021,
        0.004,
        { flat: 0.7, seg: 22, radial: 12 },
      ),
      M.hair,
    );
  }
  // kosa pozadi ispod kalpaka
  // samo pozadi i sa strane (iza usiju), ispod kalpaka; lice ostaje cisto
  const hair = new T.SphereGeometry(0.119, 30, 16, Math.PI * 0.85, Math.PI * 1.3, Math.PI * 0.22, Math.PI * 0.5);
  hair.scale(0.95, 1.08, 1.02);
  add(T, h, hair, M.hair, [0, 0.13, -0.004]);

  // ---------------- kalpak: zglob 'cap' na vrhu glave (animacije ga ljuljaju)
  const capJ = new T.Object3D();
  capJ.name = 'cap';
  capJ.rotation.order = 'YXZ';
  capJ.userData.rest = [0, 0.2, -0.005];
  capJ.position.set(...capJ.userData.rest);
  h.add(capJ);
  add(
    T,
    capJ,
    lathe(
      T,
      [
        [0.0, -0.035],
        [0.123, -0.035],
        [0.132, 0.0],
        [0.128, 0.08],
        [0.118, 0.12],
        [0.0, 0.12],
      ],
      { sx: 0.98, seg: 48 },
    ),
    M.fur,
  );
  const top = new T.SphereGeometry(0.1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  top.scale(1, 0.55, 1);
  add(T, capJ, top, M.capRed, [0, 0.115, 0]);
  add(T, capJ, new T.TorusGeometry(0.026, 0.008, 10, 24), M.gold, [0.035, 0.09, 0.118], [0, 0, 0]);
  add(T, capJ, new T.SphereGeometry(0.016, 14, 10), M.gold, [0.035, 0.09, 0.122]);
  add(
    T,
    capJ,
    taperedTube(
      T,
      [
        [0.035, 0.1, 0.11],
        [0.04, 0.2, 0.08],
        [0.05, 0.29, 0.0],
        [0.058, 0.33, -0.1],
      ],
      0.022,
      0.004,
      { flat: 0.3, seg: 24, radial: 10 },
    ),
    M.plume,
  );

  // ---------------- plast: zakrivljena tkanina od ramena do listova, talasa se (zglob 'cape')
  const cape = new T.PlaneGeometry(0.5, 1.05, 24, 24);
  {
    const p = cape.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i) - 0.52, // vrh na zglobu
        k = -y / 1.05;
      // obavija ledja, siri se nadole, nabori po sirini
      // obavija ramena i ledja (luk oko trupa), nize se siri i pada ravnije; nabori po sirini
      const a = (x / 0.25) * (1.25 - k * 0.45),
        R = 0.2 + k * 0.1;
      p.setXYZ(i, Math.sin(a) * R, y, 0.1 - Math.cos(a) * R - Math.sin(x * 40) * 0.014 * k);
    }
    cape.computeVertexNormals();
  }
  add(T, J.cape, cape, M.cape);
  // okovratnik od krzna i zlatne kopce na ramenima
  const collar = new T.TorusGeometry(0.15, 0.035, 10, 32, Math.PI * 1.2);
  collar.rotateX(Math.PI / 2);
  collar.rotateY(-Math.PI * 0.1);
  collar.scale(1.25, 1, 0.9);
  add(T, J.cape, collar, M.fur, [0, 0.01, 0.13]);
  for (const sx of [-1, 1]) add(T, J.cape, new T.SphereGeometry(0.022, 12, 10), M.gold, [sx * 0.19, -0.01, 0.2]);

  // ---------------- buzdovan u desnoj ruci: drska duz +z iz sake, gvozdena glava sa perima
  const maceJ = new T.Object3D();
  maceJ.name = 'mace';
  maceJ.rotation.order = 'YXZ';
  maceJ.userData.rest = J.armR.userData.hand;
  maceJ.position.set(...maceJ.userData.rest);
  J.armR.add(maceJ);
  const handle = new T.CylinderGeometry(0.016, 0.02, 0.58, 16);
  handle.rotateX(Math.PI / 2);
  add(T, maceJ, handle, M.wood, [0, 0, 0.2]);
  for (const z of [-0.07, 0.47]) {
    const ring = new T.CylinderGeometry(0.026, 0.026, 0.035, 16);
    ring.rotateX(Math.PI / 2);
    add(T, maceJ, ring, M.gold, [0, 0, z]);
  }
  const headZ = 0.56;
  const ball = new T.SphereGeometry(0.06, 24, 18);
  ball.scale(1, 1, 1.25);
  const fl = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2,
      f = new T.BoxGeometry(0.012, 0.05, 0.13);
    f.translate(0, 0.07, 0);
    f.rotateZ(a);
    fl.push(f);
  }
  const spike = new T.ConeGeometry(0.02, 0.07, 12);
  spike.rotateX(Math.PI / 2);
  spike.translate(0, 0, 0.1);
  add(T, maceJ, merge(T, [ball, ...fl, spike]), M.iron, [0, 0, headZ]);

  return { root: J.root, uniforms, height: 1.86 + 0.25 };
}
