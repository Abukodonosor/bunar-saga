// Napredak po tezinama, pamti se u browseru domacina (localStorage): sledeca tezina se otkljucava pobedom na
// prethodnoj, posebno za svaki mod; „otkljucaj sve" je za probu i ne brise osvojeno. Uz ime igraca stoji najveca
// tezina na kojoj je pobedio. CISTO: skladiste se prosledjuje (testira se u node-u).
const KEY = 'tda.levels';

const clean = (o, max) => {
  const out = {};
  if (o && typeof o === 'object' && !Array.isArray(o))
    for (const [k, v] of Object.entries(o).slice(-200))
      if (Number.isInteger(v) && v >= 1) out[String(k).slice(0, 40)] = Math.min(max, v);
  return out;
};
const nameKey = n =>
  String(n ?? '')
    .trim()
    .toLocaleLowerCase()
    .slice(0, 40);

export function createProgress({ max = 10, store = globalThis.localStorage } = {}) {
  let st = { won: {}, names: {}, all: false };
  try {
    const d = JSON.parse(store?.getItem(KEY) ?? 'null');
    if (d) st = { won: clean(d.won, max), names: clean(d.names, max), all: d.all === true };
  } catch {
    // pokvaren zapis: krece se od pocetka
  }
  const save = () => {
    try {
      store?.setItem(KEY, JSON.stringify(st));
    } catch {
      // pamcenje nije obavezno
    }
  };
  const won = mode => st.won[mode] ?? 0;
  const top = mode => (st.all ? max : Math.min(max, won(mode) + 1));
  return {
    max,
    won,
    top, // najveca tezina koja sme da se izabere
    isOpen: (mode, n) => Number.isInteger(n) && n >= 1 && n <= top(mode),
    get all() {
      return st.all;
    },
    setAll(v) {
      st.all = !!v;
      save();
    },
    // pobeda: names = imena ljudi u partiji (bez botova). Vraca tezinu koja se ovom pobedom otkljucala, ili null.
    win(mode, n, names = []) {
      for (const x of names) {
        const k = nameKey(x);
        if (k) st.names[k] = Math.max(st.names[k] ?? 0, n);
      }
      const opened = n > won(mode) && n < max ? n + 1 : null;
      st.won[mode] = Math.max(won(mode), n);
      save();
      return opened;
    },
    // oznaka uz ime: najveca tezina na kojoj je pobedio (0 = jos nijedna)
    badge: name => st.names[nameKey(name)] ?? 0,
  };
}
