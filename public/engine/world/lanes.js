// Koje staze su otvorene za dati broj igraca. CISTO.
// Mapa daje `order` svakoj stazi tako da je svaki pocetni niz ravnomerno rasporedjen (suprotne prvo);
// ovde samo uzimamo prvih max(2, min(broj staza, igraci)).
export function openLanes(map, players) {
  const lanes = [...(map.lanes ?? [])].sort((a, b) => a.order - b.order);
  const n = Math.min(lanes.length, Math.max(2, Math.floor(players) || 0));
  return lanes.slice(0, n);
}

// Najmanji ugaoni razmak (stepeni) izmedju otvorenih staza gledano od bunara: mera "ravnomernosti" za testove
// i editor (za k staza idealno je 360 / k).
export function minLaneGap(map, lanes) {
  const a = lanes
    .map(l => ((Math.atan2(l.spawn.z - map.well.z, l.spawn.x - map.well.x) * 180) / Math.PI + 360) % 360)
    .sort((p, q) => p - q);
  let gap = 360;
  for (let i = 0; i < a.length; i++) gap = Math.min(gap, (a[(i + 1) % a.length] - a[i] + 360) % 360 || 360);
  return gap;
}
