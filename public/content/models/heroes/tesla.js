// Nikola Tesla: visok i vitak vizionar u tamnom odelu od tri dela (sako sa skutovima, prsluk, bela kragna i
// kravata), uredno razdeljena tamna kosa i tanki brkovi. U desnoj ruci nosi mali Teslin kalem: bakarni namotaj,
// srebrni torus i plave varnice. Iz kalema u napadu izleti munja (sakrivena u namotaju dok miruje).
// Varijanta 'tesla-t' (elektro-vizionar): kalemovi na ramenima, svetleci plavi porub i prsten varnica oko struka.
import { model } from '../../../engine/voxel/builder.js';

const make = t =>
  model(
    t ? 'tesla-t' : 'tesla',
    {
      voxel: t ? 0.06 : 0.055,
      meta: { name: t ? 'Nikola Tesla (elektro-vizionar)' : 'Nikola Tesla', group: 'heroes' },
      palette: {
        skin: '#f0c9a8',
        skinD: '#d4a383',
        blush: '#eba08c',
        hair: '#2b2231',
        hairL: '#4a3c55',
        hairD: '#19141e',
        eye: '#1b1420',
        iris: '#5f86b8',
        white: '#f4f1ea',
        suit: '#3b4364',
        suitD: '#2a304b',
        suitL: '#525d84',
        vest: '#2c2838',
        vestL: '#433b55',
        shirt: '#f3eee2',
        shirtD: '#cfc8b8',
        tie: '#1c1a29',
        gold: '#f2c14e',
        goldD: '#c8952e',
        pants: '#30364f',
        pantsD: '#22273a',
        shoe: '#221c22',
        shoeL: '#544852',
        copper: '#d6803f',
        copperD: '#9a5225',
        copperL: '#f3a565',
        wood: '#7a5432',
        woodD: '#553a22',
        silver: '#c9d3dc',
        silverL: '#f2f7fa',
        silverD: '#8592a0',
        zap: '#6fdcff',
        zapL: '#dcf9ff',
        zapD: '#2f9fe8',
      },
    },
    m => {
      // ---- kukovi (koren) i noge: duge, vitke, uglancane cipele
      const hips = m.part('hips', { size: [10, 3, 6], pivot: [5, 0, 3], at: [0, 10.5, 0] });
      hips.box(1, 0, 0, 8, 2, 5, 'pants').box(1, 0, 0, 8, 0, 5, 'pantsD');
      for (const side of [-1, 1]) {
        const leg = m.part(side < 0 ? 'legL' : 'legR', {
          parent: 'hips',
          size: [4, 11, 7],
          pivot: [2, 11, 2.5],
          at: [5 + side * 2.2, 0.5, 3],
        });
        leg.box(0, 2, 0, 3, 10, 4, 'pants').box(side < 0 ? 0 : 3, 2, 0, side < 0 ? 0 : 3, 10, 4, 'pantsD');
        leg.box(1, 2, 4, 2, 9, 4, 'pantsD'); // pegla na nogavici
        leg.box(0, 0, 0, 3, 1, 5, 'shoe').box(1, 1, 6, 2, 1, 6, 'shoe').box(0, 0, 0, 3, 0, 6, 'shoe');
        leg.box(1, 1, 4, 2, 1, 6, 'shoeL');
      }
      // ---- trup: sako, prsluk sa dugmicima i lancicem sata, kragna i kravata
      const torso = m.part('torso', { parent: 'hips', size: [12, 12, 7], pivot: [6, 0, 3.5], at: [5, 2, 3] });
      torso.box(1, 0, 0, 10, 11, 6, 'suit');
      torso.box(0, 8, 1, 11, 11, 5, 'suit'); // ramena
      torso.paint(1, 0, 0, 1, 11, 6, 'suitD', 'suit').paint(10, 0, 0, 10, 11, 6, 'suitD', 'suit');
      torso.paint(0, 8, 1, 0, 11, 5, 'suitD').paint(11, 8, 1, 11, 11, 5, 'suitD');
      torso.box(2, 11, 1, 9, 11, 5, 'suitL'); // svetlo na ramenima
      torso.box(1, 0, 0, 10, 0, 6, 'suitD');
      torso.box(4, 1, 6, 7, 10, 6, 'vest'); // prsluk izmedju revera
      torso.box(5, 7, 6, 6, 11, 6, 'shirt');
      torso.box(5, 8, 6, 6, 10, 6, 'tie').set(5, 11, 6, 'tie').set(6, 11, 6, 'tie');
      torso.box(4, 11, 5, 4, 11, 6, 'shirt').box(7, 11, 5, 7, 11, 6, 'shirt'); // visoka kragna
      for (let y = 2; y <= 6; y += 2) torso.set(5, y, 6, 'vestL').set(6, y, 6, 'vestL'); // dugmici
      torso.set(4, 4, 6, 'gold').set(3, 5, 6, 'goldD').set(7, 4, 6, 'gold'); // lancic sata
      // reveri: svetla dijagonala od ramena ka struku
      for (let y = 4; y <= 10; y++) {
        const k = Math.max(0, Math.floor((y - 4) / 3));
        torso.set(3 - k, y, 6, 'suitL').set(8 + k, y, 6, 'suitL');
      }
      torso.set(2, 9, 6, 'white').set(2, 8, 6, 'zap'); // bela maramica i plavo pero u dzepu
      if (t) {
        torso.box(3, 1, 6, 3, 3, 6, 'zap').box(8, 1, 6, 8, 3, 6, 'zap');
        torso.box(1, 0, 6, 10, 0, 6, 'zapD');
      }
      // ---- skutovi sakoa (klate se u hodu)
      const tails = m.part('tails', { parent: 'torso', size: [10, 6, 2], pivot: [5, 6, 1], at: [6, 1, 0.5] });
      tails.box(0, 0, 0, 9, 5, 1, 'suit').box(0, 0, 0, 9, 0, 1, 'suitD').box(0, 0, 0, 0, 5, 1, 'suitD');
      tails.box(9, 0, 0, 9, 5, 1, 'suitD').box(4, 0, 0, 5, 2, 1, null); // prorez
      if (t) tails.box(0, 0, 0, 3, 0, 1, 'zap').box(6, 0, 0, 9, 0, 1, 'zap');
      // ---- glava: vitko lice, duboke oci, tanki brkovi; kosa razdeljena po sredini i zalizana na strane
      const head = m.part('head', { parent: 'torso', size: [10, 10, 10], pivot: [5, 0, 5], at: [6, 12, 3.5] });
      head.box(1, 0, 1, 8, 8, 8, 'skin').box(0, 1, 2, 9, 7, 7, 'skin');
      head.box(1, 0, 1, 8, 0, 8, 'skinD').box(3, 0, 1, 6, 0, 2, 'shirt'); // vrat u kragni
      head.box(2, 4, 8, 3, 5, 8, 'eye').box(6, 4, 8, 7, 5, 8, 'eye');
      head.set(3, 4, 8, 'iris').set(6, 4, 8, 'iris');
      head.set(2, 5, 8, 'white').set(7, 5, 8, 'white');
      head.box(2, 6, 8, 3, 6, 8, 'hair').box(6, 6, 8, 7, 6, 8, 'hair'); // obrve
      head.set(1, 3, 8, 'blush').set(8, 3, 8, 'blush');
      head.box(4, 3, 9, 5, 4, 9, 'skin').box(4, 3, 9, 5, 3, 9, 'skinD'); // nos
      head.box(3, 2, 9, 6, 2, 9, 'hairL').box(4, 2, 9, 5, 2, 9, 'hair'); // uredni brkovi
      head.box(4, 1, 8, 5, 1, 8, 'skinD'); // usta
      head.box(0, 3, 4, 0, 5, 5, 'skinD').box(9, 3, 4, 9, 5, 5, 'skinD'); // usi
      // kosa: kapa preko temena, potiljak, kratki zulufi; razdeljak po sredini je zleb (bez gornjeg sloja)
      head.box(1, 8, 1, 8, 9, 8, 'hair').box(1, 2, 0, 8, 8, 0, 'hair').box(0, 3, 1, 9, 8, 3, 'hair');
      head.box(0, 6, 1, 0, 8, 7, 'hair').box(9, 6, 1, 9, 8, 7, 'hair');
      head.box(4, 9, 1, 5, 9, 8, null).box(4, 8, 1, 5, 8, 8, 'hairD');
      head.box(2, 9, 3, 3, 9, 7, 'hairL').box(6, 9, 3, 7, 9, 7, 'hairL'); // sjaj zalizane kose
      head.box(0, 8, 2, 0, 8, 6, 'hairL').box(9, 8, 2, 9, 8, 6, 'hairL');
      head.box(1, 2, 0, 8, 3, 0, 'hairD');
      head.box(1, 9, 1, 1, 9, 8, null).box(8, 9, 1, 8, 9, 8, null).box(1, 9, 1, 8, 9, 1, null); // zaobljeno teme
      if (t) head.box(2, 9, 4, 3, 9, 6, 'zap').set(1, 8, 8, 'zapL').set(8, 8, 8, 'zapL'); // plavi odsjaj
      // ---- ruke: uske, bela manzetna
      for (const side of [-1, 1]) {
        const arm = m.part(side < 0 ? 'armL' : 'armR', {
          parent: 'torso',
          size: [3, 11, 4],
          pivot: [1.5, 10, 2],
          at: [6 + side * 7.5, 11, 3.5],
        });
        arm.box(0, 3, 0, 2, 10, 3, 'suit').box(side < 0 ? 0 : 2, 3, 0, side < 0 ? 0 : 2, 10, 3, 'suitD');
        arm.box(0, 10, 0, 2, 10, 3, 'suitL');
        arm.box(0, 3, 0, 2, 3, 3, t ? 'zap' : 'shirt'); // manzetna
        arm.box(0, 0, 0, 2, 2, 3, 'skin').box(0, 0, 0, 2, 0, 3, 'skinD');
      }
      // ---- Teslin kalem u desnoj ruci: drveno postolje, bakarni namotaj, srebrni torus
      const coil = m.part('coil', { parent: 'armR', size: [7, 11, 7], pivot: [3.5, 0, 3.5], at: [1.5, -1, 3.5] });
      coil.box(1, 0, 1, 5, 1, 5, 'wood').box(1, 0, 1, 5, 0, 5, 'woodD').box(2, 1, 5, 4, 1, 5, 'gold');
      coil.cylinder('y', 3.5, 3.5, 2, 2, 6, 'copper');
      for (let y = 2; y <= 6; y += 2) coil.paint(0, y, 0, 6, y, 6, 'copperD', 'copper');
      coil.paint(0, 3, 5, 6, 6, 6, 'copperL', 'copper');
      coil.ellipsoid(3.5, 8, 3.5, 3.2, 1.6, 3.2, 'silver');
      coil.paint(0, 9, 0, 6, 9, 6, 'silverL').paint(0, 7, 0, 6, 7, 6, 'silverD');
      // munja: sakrivena u namotaju, u napadu izlazi kroz torus
      const bolt = m.part('bolt', { parent: 'coil', size: [3, 6, 3], pivot: [1.5, 0, 1.5], at: [3.5, 2, 3.5] });
      for (const [x, y, z, c] of [
        [1, 0, 1, 'zapD'],
        [0, 1, 1, 'zap'],
        [0, 2, 1, 'zapL'],
        [1, 3, 1, 'zapL'],
        [2, 4, 1, 'zap'],
        [1, 5, 1, 'zapL'],
        [1, 2, 0, 'zap'],
        [1, 4, 2, 'zap'],
      ])
        bolt.set(x, y, z, c);
      // drugi deo munje (u miru sakriven u prvom), da udar bude dug i izlomljen
      const bolt2 = m.part('bolt2', { parent: 'bolt', size: [3, 6, 3], pivot: [1.5, 0, 1.5], at: [1.5, 0, 1.5] });
      for (const [x, y, z, c] of [
        [1, 0, 1, 'zapL'],
        [2, 1, 1, 'zap'],
        [2, 2, 1, 'zapL'],
        [1, 3, 1, 'zap'],
        [0, 4, 1, 'zapL'],
        [0, 5, 1, 'zapD'],
        [1, 2, 2, 'zap'],
      ])
        bolt2.set(x, y, z, c);
      // varnice koje kruze oko torusa
      const arcs = m.part('arcs', { parent: 'coil', size: [9, 3, 9], pivot: [4.5, 1, 4.5], at: [3.5, 8, 3.5] });
      for (const [x, y, z, c] of [
        [0, 0, 4, 'zap'],
        [0, 1, 3, 'zapL'],
        [8, 1, 5, 'zap'],
        [8, 2, 4, 'zapL'],
        [4, 2, 0, 'zapL'],
        [5, 1, 0, 'zap'],
        [3, 0, 8, 'zap'],
        [4, 1, 8, 'zapL'],
      ])
        arcs.set(x, y, z, c);
      // ---- elektro-vizionar: kalemovi na ramenima i prsten varnica oko struka
      if (t) {
        for (const side of [-1, 1]) {
          const sc = m.part(side < 0 ? 'shoulderL' : 'shoulderR', {
            parent: 'torso',
            size: [5, 9, 5],
            pivot: [2.5, 0, 2.5],
            at: [6 + side * 6, 11, 3.5],
          });
          sc.box(0, 0, 0, 4, 1, 4, 'goldD').box(0, 1, 0, 4, 1, 4, 'gold');
          sc.cylinder('y', 2.5, 2.5, 1.3, 2, 5, 'copper');
          sc.paint(0, 3, 0, 4, 3, 4, 'copperD')
            .paint(0, 5, 0, 4, 5, 4, 'copperD')
            .paint(0, 2, 3, 4, 5, 4, 'copperL', 'copper');
          sc.ellipsoid(2.5, 6.8, 2.5, 2.5, 1.6, 2.5, 'zap')
            .paint(0, 7, 0, 4, 8, 4, 'zapL')
            .paint(0, 5, 0, 4, 5, 4, 'zapD', 'zap');
          sc.set(2, 8, 2, 'white');
        }
        const aura = m.part('aura', { parent: 'hips', size: [21, 3, 17], pivot: [10.5, 1, 8.5], at: [5, 3, 3] });
        for (let a = 0; a < 360; a += 15) {
          if (a % 90 === 60) continue; // prekidi u prstenu, da izgleda kao varnice
          const x = Math.round(10 + Math.cos((a * Math.PI) / 180) * 10),
            z = Math.round(8 + Math.sin((a * Math.PI) / 180) * 8),
            y = (a / 15) % 3 === 0 ? 2 : (a / 15) % 3 === 1 ? 1 : 0;
          aura.set(x, y, z, a % 45 === 0 ? 'zapL' : 'zap');
        }
      }

      // ---- animacije: kalem se drzi uspravno (rx kalema ponistava rx ruke), varnice stalno krue
      // pun krug: poslednji kljuc na t=1 je 360 = 0, pa se petlja zatvara bez skoka
      const spin = Array.from({ length: 5 }, (_, i) => [i / 4, { ry: i * 90 }]);
      const shoulders = t
        ? {
            shoulderL: [
              [0, { rz: 18 }],
              [0.5, { rz: 23 }],
            ],
            shoulderR: [
              [0, { rz: -18 }],
              [0.5, { rz: -23 }],
            ],
          }
        : {};
      const aura = (y0, y1) =>
        t
          ? {
              aura: [
                [0, { ry: 0, y: y0 }],
                [0.25, { ry: 90, y: y1 }],
                [0.5, { ry: 180, y: y0 }],
                [0.75, { ry: 270, y: y1 }],
                [1, { ry: 360, y: y0 }],
              ],
            }
          : {};
      m.anim('idle', {
        dur: 1.8,
        keys: {
          hips: [
            [0, { y: 0 }],
            [0.5, { y: -0.4 }],
          ],
          torso: [
            [0, { rx: 0 }],
            [0.5, { rx: 2 }],
          ],
          head: [
            [0, { ry: -4, rx: 0 }],
            [0.5, { ry: 5, rx: -3 }],
          ],
          armR: [
            [0, { rx: -38, rz: 10 }],
            [0.5, { rx: -44, rz: 12 }],
          ],
          coil: [
            [0, { rx: 38 }],
            [0.5, { rx: 46 }],
          ],
          armL: [
            [0, { rx: 3, rz: -4 }],
            [0.5, { rx: -3, rz: -6 }],
          ],
          tails: [
            [0, { rx: 3 }],
            [0.5, { rx: 6 }],
          ],
          arcs: spin,
          ...shoulders,
          ...aura(0, 1),
        },
      });
      m.anim('walk', {
        dur: 0.6,
        keys: {
          hips: [
            [0, { y: 0 }],
            [0.25, { y: 1.1 }],
            [0.5, { y: 0 }],
            [0.75, { y: 1.1 }],
          ],
          legL: [
            [0, { rx: 30 }],
            [0.5, { rx: -30 }],
          ],
          legR: [
            [0, { rx: -30 }],
            [0.5, { rx: 30 }],
          ],
          torso: [
            [0, { ry: 5, rx: 4 }],
            [0.5, { ry: -5, rx: 4 }],
          ],
          armL: [
            [0, { rx: -28, rz: -4 }],
            [0.5, { rx: 26, rz: -4 }],
          ],
          armR: [
            [0, { rx: -30, rz: 10 }],
            [0.5, { rx: -48, rz: 10 }],
          ],
          coil: [
            [0, { rx: 34 }],
            [0.5, { rx: 50 }],
          ],
          tails: [
            [0, { rx: 12 }],
            [0.25, { rx: 20 }],
            [0.5, { rx: 12 }],
            [0.75, { rx: 20 }],
          ],
          head: [
            [0, { rx: -3 }],
            [0.25, { rx: -5 }],
          ],
          arcs: spin,
          ...shoulders,
          ...aura(0, 1.5),
        },
      });
      // napad: kalem visoko napred, munja izleti iz torusa i nagne se ka meti (pogodak u 0.42)
      m.anim('attack', {
        dur: 0.6,
        loop: false,
        hit: 0.42,
        keys: {
          hips: [
            [0, { y: 0 }],
            [0.22, { y: 0.6 }],
            [0.42, { y: -0.8 }],
            [1, { y: 0 }],
          ],
          torso: [
            [0, { rx: 0, ry: 0 }],
            [0.22, { rx: -6, ry: 14 }],
            [0.42, { rx: 8, ry: -8 }],
            [1, { rx: 0, ry: 0 }],
          ],
          head: [
            [0, { rx: 0 }],
            [0.42, { rx: 4 }],
            [1, { rx: 0 }],
          ],
          armR: [
            [0, { rx: -38, rz: 10 }],
            [0.22, { rx: -20, rz: 18 }],
            [0.42, { rx: -105, rz: 26 }],
            [0.7, { rx: -98, rz: 24 }],
            [1, { rx: -38, rz: 10 }],
          ],
          coil: [
            [0, { rx: 38 }],
            [0.22, { rx: 20 }],
            [0.42, { rx: 115 }],
            [0.7, { rx: 108 }],
            [1, { rx: 38 }],
          ],
          bolt: [
            [0, { y: 0, rx: 0, ry: 0 }],
            [0.26, { y: 0, rx: 0, ry: 0 }],
            [0.38, { y: 7, rx: 0, ry: 0 }],
            [0.46, { y: 7, rx: 55, ry: 30 }],
            [0.62, { y: 7, rx: 45, ry: -25 }],
            [0.76, { y: 7, rx: 0, ry: 0 }],
            [0.9, { y: 0, rx: 0, ry: 0 }],
          ],
          bolt2: [
            [0, { y: 0, rz: 0 }],
            [0.3, { y: 0, rz: 0 }],
            [0.42, { y: 6, rz: 20 }],
            [0.6, { y: 6, rz: -20 }],
            [0.74, { y: 0, rz: 0 }],
          ],
          arcs: [
            [0, { ry: 0, y: 0 }],
            [0.42, { ry: 540, y: 1.5 }],
            [1, { ry: 720, y: 0 }],
          ],
          armL: [
            [0, { rx: 0, rz: -4 }],
            [0.22, { rx: -30, rz: -20 }],
            [0.42, { rx: 15, rz: -24 }],
            [1, { rx: 0, rz: -4 }],
          ],
          legL: [
            [0.22, { rx: -8 }],
            [0.42, { rx: -22 }],
            [1, { rx: 0 }],
          ],
          legR: [
            [0.22, { rx: 8 }],
            [0.42, { rx: 18 }],
            [1, { rx: 0 }],
          ],
          tails: [
            [0, { rx: 4 }],
            [0.42, { rx: 30 }],
            [1, { rx: 4 }],
          ],
          ...shoulders,
          ...aura(0, 2),
        },
      });
      // cast: kalem uvis sa strane (ruka u stranu, kalem ostaje uspravan), munja pravo gore, poskok na prstima
      m.anim('cast', {
        dur: 0.9,
        loop: false,
        hit: 0.5,
        keys: {
          hips: [
            [0, { y: 0 }],
            [0.4, { y: 2.2 }],
            [0.55, { y: -0.5 }],
            [1, { y: 0 }],
          ],
          torso: [
            [0, { rx: 0 }],
            [0.4, { rx: -8 }],
            [0.55, { rx: 4 }],
            [1, { rx: 0 }],
          ],
          head: [
            [0, { rx: 0 }],
            [0.4, { rx: -14 }],
            [1, { rx: 0 }],
          ],
          armR: [
            [0, { rx: -38, rz: 10 }],
            [0.4, { rx: -10, rz: 100 }],
            [0.7, { rx: -8, rz: 95 }],
            [1, { rx: -38, rz: 10 }],
          ],
          coil: [
            [0, { rx: 38, rz: 0 }],
            [0.4, { rx: 10, rz: -100 }],
            [0.7, { rx: 8, rz: -95 }],
            [1, { rx: 38, rz: 0 }],
          ],
          armL: [
            [0, { rx: 0, rz: -4 }],
            [0.4, { rx: -120, rz: -30 }],
            [0.7, { rx: -110, rz: -34 }],
            [1, { rx: 0, rz: -4 }],
          ],
          bolt: [
            [0, { y: 0, ry: 0 }],
            [0.36, { y: 0, ry: 0 }],
            [0.5, { y: 7, ry: 0 }],
            [0.72, { y: 7, ry: 120 }],
            [0.88, { y: 0, ry: 120 }],
          ],
          bolt2: [
            [0, { y: 0 }],
            [0.4, { y: 0 }],
            [0.52, { y: 6 }],
            [0.7, { y: 6 }],
            [0.82, { y: 0 }],
          ],
          arcs: [
            [0, { ry: 0, y: 0 }],
            [0.5, { ry: 720, y: 2 }],
            [1, { ry: 1080, y: 0 }],
          ],
          tails: [
            [0, { rx: 4 }],
            [0.4, { rx: -4 }],
            [0.55, { rx: 22 }],
            [1, { rx: 4 }],
          ],
          ...shoulders,
          ...aura(0, 3),
        },
      });
    },
  );

export default make(false);
export const teslaT = make(true);
