// TD: najkraci put cudovista kroz lavirint kao traka na tlu (veliki ekran i telefon u prikazu B). Plavo = slobodan put,
// crveno = zatvoren put, sa obelezenom kulom koju cudovista ruse. lanes: [{ open, line: [x, z, ...], target }]
const FREE = [0.4, 0.82, 1],
  SHUT = [1, 0.28, 0.2];
export function drawPaths(r, lanes, heightAt, t) {
  for (const L of lanes ?? []) {
    const c = L.open ? FREE : SHUT,
      p = L.line ?? [];
    let run = 0;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const dx = p[i + 2] - p[i],
        dz = p[i + 3] - p[i + 1],
        len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      const rot = Math.atan2(dx, dz),
        at = (k, half, w, a) => {
          const x = p[i] + dx * k,
            z = p[i + 1] + dz * k;
          r.decal(x, heightAt(x, z) + 0.09, z, w, half, rot, 5, 0, c, a, true);
        };
      // duza deonica u komadima, da prati visinu tla; svetle crtice putuju u smeru kretanja
      const n = Math.max(1, Math.ceil(len / 4));
      for (let k = 0; k < n; k++) at((k + 0.5) / n, len / n / 2 + 0.15, 0.28, 0.4);
      for (let d = 3 - ((run + 300 - t * 3) % 3); d < len; d += 3) at(d / len, 0.45, 0.4, 0.8);
      run += len;
    }
    if (L.open || !L.target) continue;
    const { x, z } = L.target,
      y = heightAt(x, z) + 0.1,
      k = 1.5 + 0.2 * Math.sin(t * 6);
    r.decal(x, y, z, k, k, 0, 4, t * 0.8, c, 1, true);
    r.glow('pyr', x, y + 4.4 + Math.sin(t * 5) * 0.2, z, 0.7, 0.8, 0.7, 0, c, 0.9, Math.PI);
  }
}
