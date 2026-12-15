// Kamera prikaza B (phone/cam-aim.js): junak je u slobodnom delu ekrana svuda: u svim coskovima i uz sve ivice
// igrive oblasti, u svakoj areni i sobi dogadjaja, na 844x390 i 740x360, na podrazumevanom i najdaljem zumu.
// Slobodan deo: desno od mini-mape i dugmadi zuma, levo od magija i torbe, ispod gornje trake, iznad palceva.
import test from 'node:test';
import assert from 'node:assert/strict';
import siegeMap from '../public/content/maps/dolina-osam.js';
import tdMap from '../public/content/maps/td-centar.js';
import { createCamera, updateCamera } from '../public/engine/render/camera.js';
import { aimAt, boundsFor } from '../public/phone/cam-aim.js';
import { abilityArc, inventoryGrid, topBarH } from '../public/phone/layout.js';
import { viewScale, zoomLimits } from '../public/phone/zoom.js';

const VIEW = [19, 9]; // isto kao phone/game3d.js
const SIZES = [
  [844, 390],
  [740, 360],
];

function freeRect(w, h) {
  const arc = abilityArc(w, h),
    bag = inventoryGrid(w, h);
  return { x0: 164, x1: Math.min(arc.left, bag.left) - 8, y0: topBarH(w, h), y1: h * 0.85 };
}

// polozaj junaka na ekranu (pikseli) posle smirivanja kamere
function onScreen(map, x, z, w, h, scale) {
  const aspect = w / h,
    vw = VIEW.map(v => v * scale);
  const cam = createCamera({ minView: vw, maxView: vw, margin: 1, smooth: 6 });
  const width = Math.max(vw[0], vw[1] * aspect);
  for (let k = 0; k < 8; k++)
    updateCamera(cam, { points: [aimAt(cam, x, z, width, aspect, boundsFor(map, x, z), 2)], aspect, dt: 5 });
  const v = cam.vp,
    y = 1; // sredina tela junaka
  const cw = v[3] * x + v[7] * y + v[11] * z + v[15];
  const nx = (v[0] * x + v[4] * y + v[8] * z + v[12]) / cw,
    ny = (v[1] * x + v[5] * y + v[9] * z + v[13]) / cw;
  return { px: ((nx + 1) / 2) * w, py: ((1 - ny) / 2) * h };
}

// tacke: uglovi, sredine ivica i sredina pravougaonika (malo unutra)
function probes(r, inset = 1) {
  const [x, z, w, h] = r,
    xs = [x + inset, x + w / 2, x + w - inset],
    zs = [z + inset, z + h / 2, z + h - inset];
  return xs.flatMap(px => zs.map(pz => [px, pz]));
}

for (const [name, map, td] of [
  ['dolina-osam', siegeMap, false],
  ['td-centar', tdMap, true],
]) {
  test(`${name}: junak u slobodnom delu ekrana u coskovima, uz ivice, u arenama i sobama`, () => {
    const lim = zoomLimits(td),
      scales = [viewScale(1, td), viewScale(lim.max, td)];
    const areas = [map.play, ...(map.arenas ?? []).map(a => a.rect), ...(map.rooms ?? []).map(r => r.rect)].filter(
      Boolean,
    );
    let n = 0;
    for (const [w, h] of SIZES) {
      const f = freeRect(w, h);
      for (const scale of scales)
        for (const r of areas)
          for (const [x, z] of probes(r)) {
            const p = onScreen(map, x, z, w, h, scale);
            const at = `${w}x${h} zum ${scale.toFixed(2)} (${x}, ${z})`;
            assert.ok(p.px >= f.x0 && p.px <= f.x1, `${at}: x ${p.px.toFixed(0)} van [${f.x0}, ${f.x1.toFixed(0)}]`);
            assert.ok(p.py >= f.y0 && p.py <= f.y1, `${at}: y ${p.py.toFixed(0)} van [${f.y0}, ${f.y1.toFixed(0)}]`);
            n++;
          }
    }
    assert.ok(n >= 30, `${n} polozaja`);
  });
}

test('granica je oblast u kojoj junak stoji (arena i soba imaju prednost pred igrivom oblascu)', () => {
  const a = siegeMap.arenas[0].rect;
  assert.deepEqual(boundsFor(siegeMap, a[0] + 2, a[1] + 2), a);
  assert.deepEqual(boundsFor(siegeMap, 100, 150), siegeMap.play);
  assert.equal(boundsFor(siegeMap, -5, -5), null);
});
