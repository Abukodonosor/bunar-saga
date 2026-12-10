// Veliki ekran: za sada samo scena (teren, mreza, bunar, kapije).
import { createRenderer } from '../render/gl.js';
import { fitCamera } from '../render/mat4.js';
import { drawTerrain, drawWell, drawGates, pathCells } from '../render/scene.js';
import { loadMap } from '../logic/maps.js';

const canvas = document.getElementById('view');
let r;
try {
  r = createRenderer(canvas);
} catch (e) {
  const box = document.getElementById('error');
  box.textContent = `Grafika ne moze da se pokrene: ${e.message}`;
  box.hidden = false;
  throw e;
}
const map = loadMap('dolina'),
  g = map.grid,
  path = pathCells(g);

function frame(ms) {
  const t = ms / 1000,
    cam = fitCamera({ w: g.w, h: g.h, aspect: r.resize() });
  r.begin();
  drawTerrain(r, g, path);
  drawGates(r, g);
  drawWell(r, g, 1, t);
  r.draw(cam);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
