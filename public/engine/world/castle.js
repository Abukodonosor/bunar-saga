// Zamak oko bunara: geometrija kapija iz podataka mape (docs/ENGINE.md 7.10, docs/MAPA.md). CISTO.
// Kapija { id, x, z, w, rot, lane }: (x, z) je sredina otvora u svetu, w sirina otvora u poljima, rot okret modela
// kapije (kao props: lice modela +z gleda ka (sin rot, cos rot), tj. napolje, ka stazi). Debljina je 2 polja (zid).
export const GATE_DEPTH = 2;

// Polja koja kapija zatvara: [[cx, cz], ...]. Simulacija ih daje nav.setBlock(gate.id, cells, MASK_ENEMY) dok je
// kapija ziva, a nav.clearBlock(gate.id) kad je srusena.
export function gateCells(gate) {
  const fx = Math.sin(gate.rot ?? 0),
    fz = Math.cos(gate.rot ?? 0),
    ax = fz,
    az = -fx,
    half = (gate.w ?? 4) / 2,
    R = Math.ceil(half + GATE_DEPTH) + 1,
    out = [];
  for (let cz = Math.floor(gate.z - R); cz <= gate.z + R; cz++)
    for (let cx = Math.floor(gate.x - R); cx <= gate.x + R; cx++) {
      const dx = cx + 0.5 - gate.x,
        dz = cz + 0.5 - gate.z,
        along = dx * fx + dz * fz,
        across = dx * ax + dz * az;
      if (Math.abs(across) < half && Math.abs(along) < GATE_DEPTH / 2) out.push([cx, cz]);
    }
  return out;
}

// Tacka ispred kapije (napolje), npr. gde cudovista stanu i napadaju, ili gde se crta indikator popravke.
export const gateFront = (gate, d = 1.6) => ({
  x: gate.x + Math.sin(gate.rot ?? 0) * d,
  z: gate.z + Math.cos(gate.rot ?? 0) * d,
});
