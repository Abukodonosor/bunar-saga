// Crtanje huba: livada oko velikog bunara, kapije zona (zakljucane sive, ociscene sa zvezdom), postolja cuvara i
// cuvari igraca. Samo cita stanje huba (logic/hub.js) i napredak.
import { fromAscii } from '../logic/grid.js';
import { PORTALS } from '../logic/hub.js';
import { hex } from './common.js';
import * as scene from './scene.js';

const ZONE_COLOR = { dolina: '#f2c14e', mocvara: '#5fa36a', suma: '#2f7a3e', planina: '#9fb7d8' };
const C = { stone: hex('#b9b2a4'), dark: hex('#6f6a62'), gold: hex('#ffd23f'), grey: hex('#8a8a8a') };

// Mreza za teren/bunar: kapije i postolja su za logiku huba posebni znaci, za crtanje terena obicna trava.
export const hubGrid = rows => fromAscii(rows.map(r => r.replace(/[1-4DMSP]/g, '.')));

// Polja jedne kapije (npr. 'MM') -> centar i sirina.
function portalSpots(rows) {
  const spots = {};
  rows.forEach((row, y) =>
    [...row].forEach((c, x) => {
      const zone = PORTALS[c];
      if (!zone) return;
      spots[zone] ??= { xs: [], y };
      spots[zone].xs.push(x);
    }),
  );
  return Object.entries(spots).map(([zone, s]) => ({
    zone,
    x: (Math.min(...s.xs) + Math.max(...s.xs) + 1) / 2,
    z: s.y + 0.5,
    w: s.xs.length,
  }));
}

export function drawHub(r, hub, grid, { t, progressInfo, colors, sprite, path = new Set(), terrainOpts = {} }) {
  scene.drawTerrain(r, grid, path, terrainOpts);
  scene.drawWell(r, grid, 1, t, terrainOpts.theme);
  const top = scene.TILE_TOP;
  for (const p of portalSpots(hub.rows)) {
    const info = progressInfo(p.zone),
      col = info.unlocked ? hex(ZONE_COLOR[p.zone]) : C.grey;
    // ploca na tlu u boji zone
    r.shape('box', p.x, top, p.z, p.w - 0.1, 0.05, 0.9, 0, col);
    // luk kapije iza ploce
    for (const s of [-1, 1]) r.shape('box', p.x + (s * p.w) / 2, top, p.z - 0.45, 0.25, 1.6, 0.25, 0, C.stone);
    r.shape('box', p.x, top + 1.6, p.z - 0.45, p.w + 0.5, 0.3, 0.32, 0, col);
    if (!info.unlocked) r.shape('box', p.x, top + 0.9, p.z - 0.45, 0.35, 0.4, 0.12, 0, C.dark); // katanac
    if (info.cleared) r.shape('oct', p.x, top + 2.0 + Math.sin(t * 2) * 0.1, p.z - 0.45, 0.4, 0.4, 0.4, t, C.gold);
    if (hub.countdown?.zone === p.zone && !hub.countdown.locked)
      r.ring(p.x, p.z, 1.2 + (t % 1) * 0.4, col, 0.9, top + 0.03);
  }
  // postolja: kamen + bledi lik cuvara koga postolje daje
  hub.rows.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (c < '1' || c > '4') return;
      const ch = +c - 1;
      r.shape('cyl', x + 0.5, top, y + 0.5, 0.9, 0.3, 0.9, 0, C.stone);
      r.sprite(
        x + 0.5,
        top + 0.3 + Math.sin(t * 2 + ch) * 0.05,
        y + 0.5,
        0.8,
        1.0,
        sprite.charRect(ch),
        [0.75, 0.75, 0.8, 1],
      );
    }),
  );
  let k = 0;
  for (const p of hub.players.values()) {
    const x = p.x + 0.5,
      z = p.y + 0.5,
      onPedestal = hub.rows[p.y][p.x] >= '1' && hub.rows[p.y][p.x] <= '4',
      bob = Math.abs(Math.sin(t * 5 + k++)) * 0.12;
    r.blob(x, z, 0.4, 0.35, top + 0.015);
    r.ring(x, z, 0.5, hex(colors[p.color % colors.length]), 0.9, top + 0.02);
    r.sprite(x, top + (onPedestal ? 0.3 : 0) + bob, z, 1.2, 1.5, sprite.charRect(p.ch));
  }
}
