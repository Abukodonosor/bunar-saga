// Cilj kamere prikaza B (telefon): junak je uvek u kadru. CISTO (testira se u node-u: test/phone-camera.test.js).
// - Granica je oblast u kojoj junak STOJI: igriva oblast mape, arena ili soba dogadjaja (arene i sobe su van igrive
//   oblasti, pa bi stara granica gurala kameru od junaka i on bi ostao uz ivicu, ispod trake).
// - Kamera se odmakne od ivice oblasti da ne gleda u prazno (najvise `margin` polja praznine), ali junak ostaje u
//   slobodnom delu ekrana: centar se od njega pomeri najvise KEEP_X sirine i KEEP_Z dubine pogleda; dalje od toga
//   kamera sme da gleda preko ivice (tamo je praznina/izmaglica), a junak ostaje vidljiv.
import { clampToRect } from '../engine/render/camera.js';

export const KEEP_X = 0.22; // deo sirine pogleda: junak ostaje izmedju mini-mape (levo) i magija (desno)
export const KEEP_Z = 0.16; // deo dubine pogleda: junak ostaje ispod gornje trake i iznad palceva
const inRect = (r, x, z) => x >= r[0] && z >= r[1] && x < r[0] + r[2] && z < r[1] + r[3];

// oblast u kojoj je tacka: arena ili soba (manje oblasti imaju prednost), pa igriva oblast; null = nijedna
export function boundsFor(map, x, z) {
  for (const a of [...(map?.arenas ?? []), ...(map?.rooms ?? [])]) if (a?.rect && inRect(a.rect, x, z)) return a.rect;
  return map?.play && inRect(map.play, x, z) ? map.play : null;
}

// cam: kamera (createCamera), w: sirina pogleda u poljima, aspect: sirina/visina ekrana, bounds: [x, z, w, h] ili null
export function aimAt(cam, x, z, w, aspect, bounds, margin = 2) {
  if (!bounds) return { x, z };
  const c = clampToRect(cam, x, z, w, aspect, bounds, margin),
    near = (v, at, d) => Math.min(at + d, Math.max(at - d, v));
  return { x: near(c.x, x, w * KEEP_X), z: near(c.z, z, (w / aspect) * KEEP_Z) };
}
