// Portal (teleport): kameni krug od ploca sa urezanim prstenom runa koje svetle, sest uspravnih kamenova sa
// runama i mahovinom, ljubicasti bazen u sredini; iznad lebde prsten runa, vrtlog i kristal.
import { model } from '../../../engine/voxel/builder.js';
import { fam, mottle, noise } from '../monsters/kit.js';

export default model(
  'portal',
  {
    voxel: 0.06,
    meta: { name: 'Portal', group: 'props' },
    palette: {
      ...fam('stone', '#8a8f9a', 0.72, 1.2),
      ...fam('moss', '#6aa84f', 0.74, 1.25),
      ...fam('rune', '#7af0ff', 0.7, 1.2),
      ...fam('magic', '#b07aff', 0.7, 1.25),
      glow: '#f2fdff',
    },
  },
  m => {
    const c = m.part('circle', { size: [44, 18, 44], pivot: [22, 0, 22], at: [0, 0, 0] });
    // ---- pod: kamene ploce, prsten runa, ljubicasti bazen
    for (let z = 0; z < 44; z++)
      for (let x = 0; x < 44; x++) {
        const d = Math.hypot(x + 0.5 - 22, z + 0.5 - 22);
        if (d > 15.5) continue;
        const n = noise(Math.floor(x / 3), 0, Math.floor(z / 3));
        let col = n < 0.33 ? 'stone' : n < 0.66 ? 'stoneL' : 'stoneD';
        if (d > 9.6 && d < 11) col = Math.floor(Math.atan2(z - 22, x - 22) * 6) % 2 ? 'rune' : 'runeD';
        else if (d < 6) col = d < 2.2 ? 'glow' : d < 4 ? 'magicL' : 'magic';
        else if (d > 14.6) col = 'stoneD';
        c.set(x, 0, z, col);
      }
    // ---- sest uspravnih kamenova (front ostaje otvoren), runa na unutrasnjoj strani, mahovina na vrhu
    for (let a = 0; a < 6; a++) {
      const ang = ((a + 0.5) / 6) * Math.PI * 2 + Math.PI / 2,
        cx = Math.round(22 + Math.cos(ang) * 17),
        cz = Math.round(22 + Math.sin(ang) * 17),
        h = 12 + (a % 3) * 2,
        inX = Math.abs(Math.cos(ang)) > Math.abs(Math.sin(ang));
      const [hx, hz] = inX ? [1, 2] : [2, 1];
      c.box(cx - hx, 0, cz - hz, cx + hx, h, cz + hz, 'stone');
      c.box(cx - hx + 1, h + 1, cz - hz + 1, cx + hx - 1, h + 1, cz + hz - 1, 'stone');
      c.paint(cx - hx, h - 1, cz - hz, cx + hx, h + 1, cz + hz, 'moss').paint(
        cx - hx,
        0,
        cz - hz,
        cx + hx,
        1,
        cz + hz,
        'stoneD',
      );
      // runa: na strani okrenutoj ka sredini
      const ix = inX ? cx - Math.sign(Math.cos(ang)) * (hx + 0) : cx,
        iz = inX ? cz : cz - Math.sign(Math.sin(ang)) * (hz + 0);
      for (const [dy, dl] of [
        [4, 0],
        [5, 0],
        [6, 0],
        [7, 0],
        [6, -1],
        [5, 1],
        [8, 1],
        [8, -1],
      ])
        c.set(inX ? ix : ix + dl, dy, inX ? iz + dl : iz, dy % 2 ? 'rune' : 'runeL');
    }
    mottle(c, 'stone', 'stoneD', 'stoneL', 0.2);
    mottle(c, 'moss', 'mossD', 'mossL', 0.3);
    // ---- prsten runa koji lebdi i kruzi (12 kockica: petlja ry 0-30 bez skoka)
    const runes = m.part('runes', { parent: 'circle', size: [28, 3, 28], pivot: [14, 0, 14], at: [22, 2, 22] });
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2,
        x = Math.floor(14 + Math.cos(ang) * 12.5),
        z = Math.floor(14 + Math.sin(ang) * 12.5);
      runes.box(x, 0, z, x, 1 + (a % 2), z, a % 2 ? 'runeL' : 'rune');
    }
    // ---- vrtlog: tanak ljubicasti prsten sa svetlim tackama (sestostruka simetrija)
    const swirl = m.part('swirl', { parent: 'circle', size: [18, 1, 18], pivot: [9, 0, 9], at: [22, 6, 22] });
    for (let z = 0; z < 18; z++)
      for (let x = 0; x < 18; x++) {
        const d = Math.hypot(x + 0.5 - 9, z + 0.5 - 9),
          ang = Math.atan2(z + 0.5 - 9, x + 0.5 - 9);
        if (d > 6.2 && d < 8.4) swirl.set(x, 0, z, Math.sin(ang * 6 + d) > 0.5 ? 'glow' : 'magic');
      }
    // ---- kristal u sredini
    const core = m.part('core', { parent: 'circle', size: [5, 9, 5], pivot: [2.5, 0, 2.5], at: [22, 8, 22] });
    for (let y = 0; y < 9; y++) {
      const r = y < 4 ? 0.8 + y * 0.5 : 2.6 - (y - 4) * 0.5;
      core.cylinder('y', 2.5, 2.5, r, y, y, y === 4 ? 'glow' : y % 2 ? 'rune' : 'runeL');
    }

    m.anim('idle', {
      dur: 2.4,
      keys: {
        runes: [
          [0, { ry: 0, y: 0 }],
          [0.5, { ry: 15, y: 1 }],
          [0.995, { ry: 30, y: 0 }],
        ],
        swirl: [
          [0, { ry: 0, y: 0 }],
          [0.5, { ry: -30, y: 1.5 }],
          [0.995, { ry: -60, y: 0 }],
        ],
        core: [
          [0, { y: 0, ry: 0 }],
          [0.5, { y: 2, ry: 45 }],
          [0.995, { y: 0, ry: 90 }],
        ],
      },
    });
  },
);
