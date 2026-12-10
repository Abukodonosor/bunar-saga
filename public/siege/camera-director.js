// Rezija kamere velikog ekrana (vlasnik: kamera). main.js samo zove lobby()/game() svaki frejm.
import { createCamera, updateCamera } from '../engine/render/camera.js';

export function createDirector({ map }) {
  const cam = createCamera({ bounds: map.play, x: map.well.x, z: map.well.z, minView: [30, 20] });
  return {
    cam,
    // lobby: kamera lagano kruzi iznad bunara
    lobby(t, dt, aspect) {
      updateCamera(cam, {
        points: [[map.well.x + Math.sin(t * 0.1) * 6, map.well.z + Math.cos(t * 0.1) * 4]],
        aspect,
        dt,
      });
    },
    // partija: uokviri zive junake u oblasti u kojoj je tim
    game(s, dt, aspect) {
      const pts = s.heroes.filter(h => !h.dead && (h.area ?? 'main') === s.area).map(h => [h.x, h.z]);
      updateCamera(cam, { points: pts.length ? pts : [[s.well.x, s.well.z]], aspect, dt });
    },
  };
}
