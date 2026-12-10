// Covek mravojed: dugacka cevasta njuska sa crnim vrhom, sitne okice, okrugle usi, siva-smedja krzna sa crnom
// prugom obrubljenom belim preko ramena, istrazivacki prsluk sa dzepovima i kolonijalni sesir, velike kandze i
// cupav prugast rep kao zastava. Lepljivi jezik je poseban deo sakriven u njusci: u napadu sevne napred.
// Varijanta 'mravojed-t' (kralj mravojeda): kruna umesto sesira, kraljevski plast sa hermelinom, veci.
import { model } from '../../../engine/voxel/builder.js';

const make = t =>
  model(
    t ? 'mravojed-t' : 'mravojed',
    {
      voxel: t ? 0.065 : 0.055,
      meta: { name: t ? 'Čovek mravojed (kralj mravojeda)' : 'Čovek mravojed', group: 'heroes' },
      palette: {
        fur: '#a3927c',
        furD: '#7a6b58',
        furL: '#c4b6a0',
        pale: '#ddd3c2',
        paleD: '#b8ad9a',
        stripe: '#2a2428',
        stripeW: '#f2ede2',
        nose: '#1d181c',
        eye: '#1b1420',
        white: '#fff8ee',
        blush: '#e39a8e',
        tongue: '#ef6f9a',
        tongueL: '#ff9cbc',
        tongueD: '#c04a74',
        claw: '#efe6d2',
        clawD: '#bfb39a',
        vest: '#c8a556',
        vestD: '#9c7d36',
        vestL: '#e4c77c',
        button: '#6b4a2b',
        shorts: '#8a7a52',
        shortsD: '#6a5c3c',
        boot: '#6b4428',
        bootD: '#4a2e1a',
        sock: '#e9e1cc',
        helm: '#e6d8a8',
        helmD: '#bfae78',
        helmL: '#f6ecc8',
        band: '#7a5232',
        gold: '#f2c14e',
        goldD: '#c8952e',
        goldL: '#ffe08a',
        ruby: '#d63a4a',
        sapph: '#3a6ad6',
        cape: '#7a2c8e',
        capeD: '#561e66',
        capeL: '#9a44b0',
        ermine: '#fbf8f0',
      },
    },
    m => {
      // ---- kukovi (koren), kratke pantalone i noge u cizmama
      const hips = m.part('hips', { size: [12, 3, 8], pivot: [6, 0, 4], at: [0, 8.5, 0] });
      hips.box(1, 0, 0, 10, 2, 7, 'shorts').box(1, 0, 0, 10, 0, 7, 'shortsD');
      for (const side of [-1, 1]) {
        const leg = m.part(side < 0 ? 'legL' : 'legR', {
          parent: 'hips',
          size: [5, 9, 7],
          pivot: [2.5, 9, 3],
          at: [6 + side * 2.7, 0.5, 4],
        });
        leg.box(0, 6, 0, 4, 8, 5, 'shorts').box(0, 6, 0, 4, 6, 5, 'shortsD'); // nogavica
        leg.box(1, 3, 1, 3, 5, 4, 'furD'); // krznena cevanica
        leg.box(0, 0, 0, 4, 2, 6, 'boot').box(0, 0, 0, 4, 0, 6, 'bootD').box(0, 3, 0, 4, 3, 5, 'sock');
        leg.box(1, 2, 6, 3, 2, 6, 'bootD').set(2, 1, 6, 'button');
      }
      // ---- trup: krzno, crna pruga sa belim obrubom preko ramena, prsluk sa dzepovima
      const torso = m.part('torso', { parent: 'hips', size: [14, 11, 9], pivot: [7, 0, 4.5], at: [6, 2, 4] });
      torso.box(1, 0, 0, 12, 10, 8, 'fur').box(0, 6, 1, 13, 10, 7, 'fur');
      torso.box(2, 0, 8, 11, 6, 8, 'furL'); // trbuh
      torso.paint(1, 0, 0, 1, 10, 8, 'furD').paint(12, 0, 0, 12, 10, 8, 'furD');
      // pruga: od grudi dijagonalno preko ramena ka ledjima
      for (let z = 0; z <= 8; z++) {
        const y = 10 - Math.floor((8 - z) / 3);
        torso.paint(0, y, z, 13, y, z, 'stripe').paint(0, y - 1, z, 13, y - 1, z, 'stripeW');
        if (y < 10) torso.paint(0, y + 1, z, 13, y + 1, z, 'stripeW');
      }
      // prsluk: dve prednje polovine i ledja, dzepovi sa dugmicima
      torso.box(1, 0, 8, 4, 8, 8, 'vest').box(9, 0, 8, 12, 8, 8, 'vest');
      torso.box(1, 0, 0, 12, 8, 0, 'vest').box(1, 0, 1, 1, 8, 7, 'vest').box(12, 0, 1, 12, 8, 7, 'vest');
      torso.box(1, 0, 0, 1, 8, 8, 'vestD').box(12, 0, 0, 12, 8, 8, 'vestD').box(1, 0, 0, 12, 0, 8, 'vestD');
      torso.box(4, 0, 8, 4, 8, 8, 'vestL').box(9, 0, 8, 9, 8, 8, 'vestL'); // rub prsluka
      for (const x of [2, 10]) {
        torso
          .box(x, 2, 8, x + 1, 4, 8, 'vestD')
          .box(x, 4, 8, x + 1, 4, 8, 'vestL')
          .set(x, 4, 8, 'button');
        torso.box(x, 6, 8, x + 1, 7, 8, 'vestD').set(x + (x < 5 ? 1 : 0), 7, 8, 'button');
      }
      if (t) torso.box(1, 0, 8, 1, 8, 8, 'gold').box(12, 0, 8, 12, 8, 8, 'gold').box(1, 0, 8, 12, 0, 8, 'goldD');
      // ---- glava: lobanja, dugacka cevasta njuska (prava, da u njoj stane jezik), crn vrh nosa
      const head = m.part('head', { parent: 'torso', size: [11, 10, 22], pivot: [5.5, 0, 4.5], at: [7, 10, 5] });
      head.ellipsoid(5.5, 4.5, 4.5, 5, 4.6, 4.6, 'fur');
      head.paint(0, 0, 0, 10, 2, 9, 'pale', 'fur'); // svetla brada
      head.paint(0, 7, 0, 10, 9, 9, 'furD', 'fur');
      head.cylinder('z', 5.5, 3.5, 2.1, 8, 11, 'fur').cylinder('z', 5.5, 3.5, 1.4, 12, 19, 'fur');
      head.paint(0, 0, 8, 10, 2, 19, 'pale', 'fur').paint(0, 5, 8, 10, 6, 19, 'furL', 'fur');
      head.box(4, 3, 20, 6, 3, 20, 'nose').box(5, 2, 20, 5, 4, 20, 'nose').box(4, 2, 19, 6, 4, 19, 'nose');
      head.set(5, 4, 20, 'white'); // sjaj na nosu
      // na prvi voxel spreda (lobanja je zaobljena, pa se oci "lepe" na povrsinu)
      const front = (x, y, c) => {
        for (let z = 9; z >= 0; z--) if (head.get(x, y, z)) return head.set(x, y, z, c);
      };
      // oci (sitne, sa sjajem) i rumeni obrazi
      for (const [x, y, c] of [
        [2, 5, 'eye'],
        [3, 5, 'eye'],
        [2, 6, 'white'],
        [3, 6, 'eye'],
        [7, 5, 'eye'],
        [8, 5, 'eye'],
        [7, 6, 'eye'],
        [8, 6, 'white'],
        [1, 4, 'blush'],
        [9, 4, 'blush'],
      ])
        front(x, y, c);
      // usi
      for (const x of [0, 9])
        head.box(x, 7, 3, x + 1, 9, 5, 'fur').box(x + (x ? 0 : 1), 8, 5, x + (x ? 0 : 1), 8, 5, 'blush');
      // ---- jezik: 1x1, ceo sakriven u njusci i glavi; u napadu klizi napred
      const tongue = m.part('tongue', {
        parent: 'head',
        size: [1, 1, 17],
        pivot: [0.5, 0.5, 16],
        at: [5.5, 3.5, 19.5],
      });
      tongue.box(0, 0, 0, 0, 0, 16, 'tongue');
      for (let z = 1; z < 15; z += 3) tongue.set(0, 0, z, 'tongueD');
      tongue.box(0, 0, 15, 0, 0, 16, 'tongueL');
      // ---- sesir (istrazivac) ili kruna (kralj)
      const hat = m.part('hat', { parent: 'head', size: [13, 6, 13], pivot: [6.5, 0, 6.5], at: [5.5, 8, 4.5] });
      if (!t) {
        hat.box(0, 0, 1, 12, 0, 11, 'helmD').box(1, 0, 0, 11, 0, 12, 'helmD'); // obod
        hat.ellipsoid(6.5, 1, 6.5, 4.4, 3.9, 4.4, 'helm');
        hat.box(0, 0, 0, 12, 0, 12, null).box(0, 0, 1, 12, 0, 11, 'helmD').box(1, 0, 0, 11, 0, 12, 'helmD');
        hat.paint(0, 1, 0, 12, 1, 12, 'band', 'helm').paint(0, 4, 0, 12, 5, 12, 'helmL', 'helm');
        hat.set(6, 5, 6, 'helmD');
      } else {
        hat.box(2, 0, 2, 10, 1, 10, 'gold').box(3, 0, 3, 9, 1, 9, null).box(2, 0, 2, 10, 0, 10, 'goldD');
        hat.box(3, 0, 3, 9, 0, 9, 'capeD');
        for (const [x, z] of [
          [2, 2],
          [6, 2],
          [10, 2],
          [2, 6],
          [10, 6],
          [2, 10],
          [6, 10],
          [10, 10],
        ])
          hat.box(x, 2, z, x, 3, z, 'gold').set(x, 4, z, 'goldL');
        hat.set(6, 1, 10, 'ruby').set(2, 1, 6, 'sapph').set(10, 1, 6, 'sapph').set(6, 1, 2, 'ruby');
        hat.set(4, 1, 10, 'goldL').set(8, 1, 10, 'goldL');
      }
      // ---- ruke: svetlo krzno, crna traka na zglobu, tri velike kandze
      for (const side of [-1, 1]) {
        const arm = m.part(side < 0 ? 'armL' : 'armR', {
          parent: 'torso',
          size: [5, 12, 6],
          pivot: [2.5, 11, 3],
          at: [7 + side * 8.6, 10, 4.5],
        });
        arm.box(0, 4, 0, 4, 11, 5, 'pale').box(side < 0 ? 0 : 4, 4, 0, side < 0 ? 0 : 4, 11, 5, 'paleD');
        arm.box(0, 4, 0, 4, 5, 5, 'stripe').box(0, 6, 0, 4, 6, 5, 'stripeW');
        arm.box(0, 9, 0, 4, 11, 5, 'vest').box(0, 9, 0, 4, 9, 5, 'vestD'); // naramenica prsluka
        arm.box(0, 2, 0, 4, 3, 5, 'furD');
        // kandze: zakrivljene napred i dole
        for (const x of [0, 2, 4]) {
          arm.box(x, 0, 3, x, 2, 3, 'claw').set(x, 0, 4, 'claw').set(x, 0, 5, 'clawD').set(x, 2, 3, 'clawD');
        }
      }
      // ---- cupav rep kao zastava: niz elipsoida od korena unazad i blago nagore, sa prugama
      const tail = m.part('tail', { parent: 'hips', size: [11, 23, 17], pivot: [5.5, 3, 16], at: [6, 1.5, 0.5] });
      const N = 12;
      for (let i = N; i >= 0; i--) {
        const k = i / N,
          z = 15 - k * 11,
          y = 3 + k * 11 + Math.sin(k * Math.PI) * 2,
          ry = 1.8 + k * 4.5,
          rx = 1.6 + k * 1.8;
        tail.ellipsoid(5.5, y, z, rx, ry, 2.2, i % 3 === 1 ? 'furD' : i === N ? 'furL' : 'fur');
      }
      tail.paint(0, 0, 0, 10, 5, 16, 'furD', 'fur').paint(0, 19, 0, 10, 22, 16, 'furL', 'fur');
      // ---- kralj: plast sa hermelinskim okovratnikom
      if (t) {
        const cape = m.part('cape', { parent: 'torso', size: [16, 15, 3], pivot: [8, 14, 2], at: [7, 11, -0.5] });
        cape.box(0, 0, 0, 15, 13, 1, 'cape').box(0, 0, 0, 0, 13, 1, 'capeD').box(15, 0, 0, 15, 13, 1, 'capeD');
        cape.box(1, 0, 0, 14, 1, 1, 'capeD').box(3, 2, 0, 3, 12, 0, 'capeL').box(12, 2, 0, 12, 12, 0, 'capeL');
        cape.box(0, 12, 0, 15, 14, 2, 'ermine');
        for (const x of [1, 5, 9, 13]) cape.set(x, 13, 2, 'stripe').set(x + 2, 12, 2, 'stripe');
        cape.box(0, 0, 0, 15, 0, 1, 'gold');
      }

      // ---- animacije
      const capeK = keys => (t ? { cape: keys } : {});
      m.anim('idle', {
        dur: 1.8,
        keys: {
          hips: [
            [0, { y: 0 }],
            [0.5, { y: -0.5 }],
          ],
          torso: [
            [0, { rx: 4 }],
            [0.5, { rx: 7 }],
          ],
          head: [
            [0, { rx: -3, ry: -6 }],
            [0.3, { rx: -6, ry: 0 }],
            [0.5, { rx: -1, ry: 6 }],
            [0.8, { rx: -5, ry: 0 }],
          ],
          // jezik povremeno "proba" vazduh
          tongue: [
            [0, { z: 0 }],
            [0.42, { z: 0 }],
            [0.5, { z: 4 }],
            [0.56, { z: 1 }],
            [0.6, { z: 4 }],
            [0.68, { z: 0 }],
          ],
          hat: [
            [0, { rz: 0 }],
            [0.5, { rz: 3 }],
          ],
          armL: [
            [0, { rx: -6, rz: -6 }],
            [0.5, { rx: -12, rz: -8 }],
          ],
          armR: [
            [0, { rx: -6, rz: 6 }],
            [0.5, { rx: -12, rz: 8 }],
          ],
          tail: [
            [0, { ry: -8, rx: 0 }],
            [0.5, { ry: 8, rx: -5 }],
          ],
          ...capeK([
            [0, { rx: 6 }],
            [0.5, { rx: 9 }],
          ]),
        },
      });
      m.anim('walk', {
        dur: 0.56,
        keys: {
          hips: [
            [0, { y: 0, rz: 4 }],
            [0.25, { y: 1.2, rz: 0 }],
            [0.5, { y: 0, rz: -4 }],
            [0.75, { y: 1.2, rz: 0 }],
          ],
          legL: [
            [0, { rx: 28 }],
            [0.5, { rx: -28 }],
          ],
          legR: [
            [0, { rx: -28 }],
            [0.5, { rx: 28 }],
          ],
          torso: [
            [0, { ry: 6, rx: 10, rz: -3 }],
            [0.5, { ry: -6, rx: 10, rz: 3 }],
          ],
          head: [
            [0, { rx: -8 }],
            [0.25, { rx: -3 }],
          ],
          armL: [
            [0, { rx: -30, rz: -6 }],
            [0.5, { rx: 24, rz: -6 }],
          ],
          armR: [
            [0, { rx: 24, rz: 6 }],
            [0.5, { rx: -30, rz: 6 }],
          ],
          tail: [
            [0, { ry: -14, rx: -4 }],
            [0.25, { ry: 0, rx: 6 }],
            [0.5, { ry: 14, rx: -4 }],
            [0.75, { ry: 0, rx: 6 }],
          ],
          hat: [
            [0, { rz: -3 }],
            [0.5, { rz: 3 }],
          ],
          ...capeK([
            [0, { rx: 14 }],
            [0.25, { rx: 22 }],
            [0.5, { rx: 14 }],
            [0.75, { rx: 22 }],
          ]),
        },
      });
      // napad: glava napred, jezik sevne do mete i vrati se (pogodak u 0.42)
      m.anim('attack', {
        dur: 0.65,
        loop: false,
        hit: 0.42,
        keys: {
          hips: [
            [0, { y: 0 }],
            [0.22, { y: 0.8 }],
            [0.42, { y: -0.8 }],
            [1, { y: 0 }],
          ],
          torso: [
            [0, { rx: 4 }],
            [0.22, { rx: -8 }],
            [0.42, { rx: 20 }],
            [0.75, { rx: 16 }],
            [1, { rx: 4 }],
          ],
          head: [
            [0, { rx: -3, z: 0 }],
            [0.22, { rx: -10, z: -1 }],
            [0.42, { rx: -6, z: 1.5 }],
            [0.75, { rx: -4, z: 1 }],
            [1, { rx: -3, z: 0 }],
          ],
          tongue: [
            [0, { z: 0, rx: 0 }],
            [0.26, { z: 0, rx: 0 }],
            [0.42, { z: 14, rx: 4 }],
            [0.54, { z: 13, rx: -6 }],
            [0.62, { z: 14, rx: 6 }],
            [0.85, { z: 0, rx: 0 }],
          ],
          armL: [
            [0, { rx: -6, rz: -6 }],
            [0.22, { rx: -50, rz: -30 }],
            [0.42, { rx: 20, rz: -20 }],
            [1, { rx: -6, rz: -6 }],
          ],
          armR: [
            [0, { rx: -6, rz: 6 }],
            [0.22, { rx: -50, rz: 30 }],
            [0.42, { rx: 20, rz: 20 }],
            [1, { rx: -6, rz: 6 }],
          ],
          legL: [
            [0.22, { rx: -8 }],
            [0.42, { rx: -24 }],
            [1, { rx: 0 }],
          ],
          legR: [
            [0.22, { rx: 8 }],
            [0.42, { rx: 20 }],
            [1, { rx: 0 }],
          ],
          tail: [
            [0, { rx: 0, ry: 0 }],
            [0.22, { rx: 10, ry: 0 }],
            [0.42, { rx: -18, ry: 10 }],
            [1, { rx: 0, ry: 0 }],
          ],
          ...capeK([
            [0, { rx: 6 }],
            [0.42, { rx: 30 }],
            [1, { rx: 6 }],
          ]),
        },
      });
      // cast: propinje se, kandze uvis, jezik ka nebu, rep se podigne: mravi dolaze
      m.anim('cast', {
        dur: 0.9,
        loop: false,
        hit: 0.5,
        keys: {
          hips: [
            [0, { y: 0 }],
            [0.4, { y: 2 }],
            [0.55, { y: -0.6 }],
            [1, { y: 0 }],
          ],
          torso: [
            [0, { rx: 4 }],
            [0.4, { rx: -14 }],
            [0.55, { rx: 6 }],
            [1, { rx: 4 }],
          ],
          head: [
            [0, { rx: -3 }],
            [0.4, { rx: -40 }],
            [0.75, { rx: -34 }],
            [1, { rx: -3 }],
          ],
          tongue: [
            [0, { z: 0 }],
            [0.36, { z: 0 }],
            [0.5, { z: 10 }],
            [0.62, { z: 8 }],
            [0.7, { z: 10 }],
            [0.9, { z: 0 }],
          ],
          armL: [
            [0, { rx: -6, rz: -6 }],
            [0.4, { rx: -150, rz: -30 }],
            [0.55, { rx: -140, rz: -40 }],
            [1, { rx: -6, rz: -6 }],
          ],
          armR: [
            [0, { rx: -6, rz: 6 }],
            [0.4, { rx: -150, rz: 30 }],
            [0.55, { rx: -140, rz: 40 }],
            [1, { rx: -6, rz: 6 }],
          ],
          tail: [
            [0, { rx: 0 }],
            [0.4, { rx: -30 }],
            [0.55, { rx: -20 }],
            [1, { rx: 0 }],
          ],
          hat: [
            [0, { rz: 0 }],
            [0.5, { rz: -6 }],
            [1, { rz: 0 }],
          ],
          ...capeK([
            [0, { rx: 6 }],
            [0.5, { rx: 25 }],
            [1, { rx: 6 }],
          ]),
        },
      });
    },
  );

export default make(false);
export const mravojedT = make(true);
