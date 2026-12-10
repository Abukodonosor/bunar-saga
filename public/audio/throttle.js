// Ogranicavac glasova: 60 kula moze da opali u istom frejmu, a uho cuje samo par; visak samo pravi klipovanje.
// Vreme se ubacuje spolja (sekunde), pa se ponasanje testira bez sata.
export function createThrottle({ window = 0.1, perName = 4, maxVoices = 24 } = {}) {
  const starts = new Map(); // ime -> vremena pocetaka u poslednjem prozoru
  let ends = []; // kraj svakog glasa koji jos svira

  const prune = now => (ends = ends.filter(e => e > now));
  return {
    // max: koliko istih efekata u prozoru; prio: vazni zvuci (pobeda, boss) ne gube mesto zbog gungule
    allow(name, now, { len = 0.2, max = perName, prio = false } = {}) {
      prune(now);
      const recent = (starts.get(name) || []).filter(t => now - t < window);
      starts.set(name, recent);
      if (recent.length >= max) return false;
      if (!prio && ends.length >= maxVoices) return false;
      recent.push(now);
      ends.push(now + len);
      return true;
    },
    active: now => prune(now).length,
  };
}
