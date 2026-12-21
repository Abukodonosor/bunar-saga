// Ziva scena naslovne strane: noc, Bunar sa plavim sjajem, zamak i junaci oko njega, istim voxel engine-om kao igra.
// Uvozi samo modele koje crta (ne ceo sadrzaj igre). Ucitava se tek kad naslovna vec radi (title.js), na racunaru koji
// to moze; ostali imaju sliku iste scene (tools/title-shots.cjs je pravi odavde).
import { createRenderer } from '../render/three/renderer.js';
import { MAT } from '../render/common.js';
import { lookAt, multiply, perspective } from '../render/mat4.js';
import { createVoxelRenderer } from '../render/three/voxel.js';
import { followModelStyle } from '../render/model-style.js';
import well from '../content/models/props/well.js';
import fenjer from '../content/models/props/fenjer.js';
import * as trees from '../content/models/props/drvece.js';
import * as castle from '../content/models/props/zamak.js';
import * as ruins from '../content/models/props/rusevine.js';
import * as camp from '../content/models/props/tabor.js';
import marko from '../content/models/heroes/marko.js';
import perun from '../content/models/heroes/perun.js';
import vesna from '../content/models/heroes/vesna.js';
import tesla from '../content/models/heroes/tesla.js';
import biberce from '../content/models/heroes/biberce.js';
import mravojed from '../content/models/heroes/mravojed.js';

const prop = id => [trees, castle, ruins, camp].flatMap(m => Object.values(m)).find(m => m?.id === id);
// stalan raspored bez slucajnosti: scena i slika su uvek iste
const rnd = n => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

const WATER = [0.3, 0.75, 1];
const MOOD = {
  sun: [1, 1, 1],
  amb: [1, 1, 1],
  light: [0.45, -0.6, 0.5], // mesec je iza zamka, pa junaci imaju svetlu ivicu
  sky: [0.085, 0.1, 0.17],
  fog: [0.07, 0.08, 0.15],
  grade: {
    tone: 1,
    expo: 1.5,
    sat: 0.82,
    con: 0.25,
    shadow: [0.85, 0.92, 1.2],
    high: [1.08, 1, 0.9],
    vig: 0.5,
    vigColor: [0.01, 0.01, 0.025],
    bloom: 0.8,
    bloomThr: 0.75,
    fog: 0.5,
    fogColor: [0.12, 0.14, 0.22],
    ssao: 0.4,
  },
};
const LOOK = {
  sun: [0.42, 0.45, 0.58],
  ambSky: [0.15, 0.17, 0.25],
  ambGround: [0.08, 0.07, 0.1],
  fogNear: 1e4,
  fogFar: 2e4,
  vignette: 0,
};

// model, x, z, okret (0 = ka kameri), velicina
const CAST = [
  [perun, -3.3, 1.1, 0.5, 1.25],
  [marko, -5.1, 2.3, 0.55, 1.3],
  [vesna, 3.2, 1.2, -0.5, 1.2],
  [tesla, 5, 2.2, -0.6, 1.25],
  [biberce, -1.9, 3, 0.25, 1.2],
  [mravojed, 2.1, 3.1, -0.3, 1.2],
];
const PROPS = [
  ['kapija', 0, -13, 0, 1.7],
  ['kula-zamak', -6.6, -13, 0, 1.9],
  ['kula-zamak', 6.6, -13, 0, 1.9],
  ['kula-zamak', -14, -15, 0, 1.7],
  ['kula-zamak', 14, -15, 0, 1.7],
  ['barjak', -4.4, -8.6, 0, 1.2],
  ['barjak', 4.4, -8.6, 0, 1.2],
  ['stub', -7.6, -2.6, 0.3, 1.1],
  ['stub', 7.6, -2.6, -0.2, 1.1],
  ['stub-srusen', -7.4, 4.4, 0.7, 1],
  ['zid-rusevina', 8.2, 3.6, -0.5, 1],
  ['zar', -4.6, -3.4, 0, 1.1],
  ['zar', 4.6, -3.4, 0, 1.1],
];
const TREES = ['jela', 'bor', 'suvo-drvo', 'jela'];

// opts.shift: koliko je Bunar pomeren od sredine slike [x, y] (-1..1); opts.zoom: manja vrednost = blize
export function createTitleScene(canvas, { shift = [0, 0], zoom = 1, gfx = 'medium' } = {}) {
  const r = createRenderer(canvas);
  r.setGfx(gfx);
  r.setPost({ outline: 0.7 });
  r.setMood(MOOD);
  const vox = createVoxelRenderer(r);
  followModelStyle(vox); // junaci oko Bunara u stilu koji je igrac izabrao
  const props = PROPS.map(([id, ...rest]) => [prop(id), ...rest]).filter(p => p[0]);
  // suma sa strane i iza, da ivice slike ne budu prazne
  for (let i = 0; i < 46; i++) {
    const side = i % 2 ? 1 : -1,
      x = side * (10.5 + rnd(i) * 17),
      z = 3 - rnd(i + 50) * 21;
    if (Math.abs(x) < 17 && z < -10) continue;
    props.push([prop(TREES[i % TREES.length]), x, z, rnd(i + 90) * 6, 1.5 + rnd(i + 130) * 1.1]);
  }
  const lights = new Float32Array(16 * 4),
    lightCol = new Float32Array(16 * 3);
  let nl = 0;
  const light = (x, y, z, rad, c, k) => {
    lights.set([x, y, z, rad], nl * 4);
    lightCol.set([c[0] * k, c[1] * k, c[2] * k], nl * 3);
    nl++;
  };

  function background(t) {
    // mesec sa oreolom, zvezde, planine
    const mx = -17,
      my = 22,
      mz = -60;
    r.glow('ball', mx, my, mz, 7, 7, 7, 0, [0.75, 0.85, 1], 0.9);
    for (let i = 0; i < 2; i++)
      r.glow('ball', mx, my - i * 2, mz, 11 + i * 5, 11 + i * 5, 4, 0, [0.25, 0.32, 0.5], 0.06);
    for (let i = 0; i < 90; i++) {
      const s = 0.1 + rnd(i + 7) * 0.16;
      const a = 0.35 + 0.5 * rnd(i + 3) * (0.6 + 0.4 * Math.sin(t * (0.4 + rnd(i)) + i));
      r.glow('box', -55 + rnd(i + 300) * 110, 8 + rnd(i + 400) * 34, -62, s, s, 0.1, 0, [0.8, 0.88, 1], a);
    }
    for (let i = 0; i < 13; i++) {
      const x = -48 + i * 8,
        h = 9 + rnd(i + 20) * 9;
      r.shape('pyr', x, -1, -44 + rnd(i) * 6, 17, h, 14, 0.78, [0.16, 0.18, 0.26], 1, 0, 0, 0.2, MAT.stone);
    }
  }

  function ground() {
    r.shape('box', 0, -0.5, -14, 110, 0.5, 70, 0, [0.2, 0.26, 0.2], 1, 0, 0, 0, MAT.grass);
    r.shape('cyl', 0, -0.06, 0, 15, 0.1, 15, 0, [0.42, 0.42, 0.46], 1, 0, 0, 0, MAT.cobble);
    r.shape('box', 0, -0.08, -8, 4.2, 0.1, 12, 0, [0.4, 0.39, 0.41], 1, 0, 0, 0, MAT.cobble);
    r.shape('box', 0, -0.08, 11, 4.2, 0.1, 12, 0, [0.4, 0.39, 0.41], 1, 0, 0, 0, MAT.cobble);
  }

  // zamak iza kapije: zidine, tri kule sa krovovima i topli prozori
  const WALL = [0.2, 0.2, 0.25],
    ROOF = [0.13, 0.08, 0.13],
    WARM = [1, 0.62, 0.25];
  function keep(t) {
    const wall = (x, z, w, h, d) => {
      r.shape('box', x, 0, z, w, h, d, 0, WALL, 1, 0, 0, 0, MAT.stone);
      for (let i = 0; i < w / 1.2; i++)
        r.shape('box', x - w / 2 + 0.6 + i * 1.2, h, z + d / 2 - 0.3, 0.66, 0.6, 0.6, 0, WALL, 1, 0, 0, 0, MAT.stone);
    };
    wall(-10.4, -14.6, 6.5, 3.4, 1.4);
    wall(10.4, -14.6, 6.5, 3.4, 1.4);
    wall(0, -31, 15, 7, 5);
    const tower = (x, z, w, h) => {
      r.shape('hex', x, 0, z, w, h, w, 0.2, WALL, 1, 0, 0, 0, MAT.stone);
      r.shape('hex', x, h, z, w * 1.22, 0.7, w * 1.22, 0.2, WALL, 1, 0, 0, 0, MAT.stone);
      r.shape('cone', x, h + 0.7, z, w * 1.3, w * 1.35, w * 1.3, 0, ROOF);
      for (let i = 0; i < 3; i++) {
        const k = 0.75 + 0.2 * Math.sin(t * 1.3 + x + i * 2);
        r.shape(
          'box',
          x + (i - 1) * w * 0.22,
          h * (0.5 + i * 0.16),
          z + w * 0.47,
          0.32,
          0.66,
          0.2,
          0,
          WARM,
          1,
          0,
          0,
          k,
        );
      }
    };
    tower(-7.6, -30, 4, 9.6);
    tower(7.6, -30, 4, 8.4);
    tower(-2.6, -33, 3.4, 12.6);
    tower(2.4, -34, 5, 14.6);
  }

  function wellGlow(t) {
    const pulse = 0.85 + 0.15 * Math.sin(t * 1.4);
    r.shape('cyl', 0, 0.75, 0, 3.9, 0.05, 3.9, t * 0.1, WATER, 0.9, 0, 0, 0.6, MAT.water);
    // stub svetla i krugovi na vodi
    for (let i = 0; i < 9; i++) {
      const w = 3 - i * 0.3;
      r.glow('cyl', 0, 0.8, 0, w, 2 + i * 1.5, w, t * 0.2 + i * 0.35, WATER, 0.028 * pulse);
    }
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.22 + i / 3) % 1;
      r.ring(0, 0, 0.3 + k * 1.6, [0.8, 0.95, 1], (1 - k) * 0.6, 0.83);
    }
    // iskre koje se dizu iz Bunara (zelje)
    for (let i = 0; i < 34; i++) {
      const k = (t * (0.05 + rnd(i) * 0.06) + rnd(i + 40)) % 1,
        a = rnd(i + 80) * 6.28 + t * 0.35,
        d = (0.3 + rnd(i + 120)) * (1 - k * 0.35),
        s = 0.06 + rnd(i + 5) * 0.09;
      r.glow(
        'box',
        Math.cos(a) * d,
        0.9 + k * 10,
        Math.sin(a) * d,
        s,
        s,
        s,
        a,
        [0.6, 0.9, 1],
        Math.sin(k * 3.14) * 0.95,
      );
    }
    light(0, 2.2, 0.4, 11, WATER, 1.9 * pulse);
    light(0, 6, -2, 15, WATER, 0.5 * pulse);
  }

  function fireflies(t) {
    for (let i = 0; i < 38; i++) {
      const x = (rnd(i + 200) - 0.5) * 26 + Math.sin(t * 0.3 + i) * 0.9,
        y = 0.5 + rnd(i + 230) * 3.6 + Math.sin(t * 0.5 + i * 2) * 0.35,
        z = -6 + rnd(i + 260) * 13 + Math.cos(t * 0.27 + i) * 0.9,
        a = Math.max(0, Math.sin(t * (0.7 + rnd(i)) + i * 1.7));
      r.glow('ball', x, y, z, 0.07, 0.07, 0.07, 0, [1, 0.85, 0.35], a);
      r.glow('ball', x, y - 0.07, z, 0.22, 0.22, 0.22, 0, [0.9, 0.6, 0.15], a * 0.22);
    }
  }

  function camera(t, aspect) {
    // uska slika (telefon): dalje, da oba reda junaka stanu u sirinu
    const dist = (aspect < 1 ? 29 : 17.5) * zoom,
      a = Math.sin(t * 0.07) * 0.09,
      fovy = 0.72,
      target = [0, 3.3, -3],
      eye = [Math.sin(a) * dist, 4 + Math.sin(t * 0.11) * 0.25, Math.cos(a) * dist - 1];
    const v = lookAt(eye, target),
      p = perspective(fovy, aspect, 0.4, 140);
    p[8] = -shift[0]; // pomeraj slike, bez krivljenja perspektive
    p[9] = -shift[1];
    return { vp: multiply(p, v), eye, right: v.right, up: v.up, near: 0.4, far: 140, fovy, cx: 0, cz: -4, viewW: 26 };
  }

  return {
    r,
    draw(t) {
      const aspect = r.resize();
      r.begin();
      r.setLook(LOOK);
      nl = 0;
      background(t);
      ground();
      keep(t);
      vox.add(well, 0, 0, 0, 0, 'idle', t, { scale: 1.25 });
      wellGlow(t);
      for (const [md, x, z, rot, s] of props) {
        vox.add(md, x, 0, z, rot, 'idle', t + x, { scale: s });
        if (md.id !== 'zar') continue;
        const k = 1 + 0.18 * Math.sin(t * 9 + x) * Math.sin(t * 5.3);
        light(x, 1.9, z, 6.5, WARM, 1.5 * k);
      }
      for (const [x, z] of [
        [-6.3, 5.4],
        [6.6, 5.2],
      ]) {
        vox.add(fenjer, x, 0, z, 0, 'idle', t, { scale: 1.2 });
        light(x, 1.8, z, 5, WARM, 1);
      }
      const near = aspect < 1 ? 0.7 : 1; // uska slika: junaci blize Bunaru
      for (const [md, cx, z, rot, s] of CAST) {
        const x = cx * near;
        vox.add(md, x, 0.04, z, rot, 'idle', t + x, { scale: s });
        r.blob(x, z, 0.75, 0.5, 0.06);
      }
      light(0, 4, -10, 9, WARM, 0.8); // kapija
      fireflies(t);
      r.setLights(lights, lightCol, nl);
      r.draw(camera(t, aspect));
    },
    dispose() {
      r.gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
