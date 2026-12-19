// Natpisi iznad junaka: nivo (znacka do nadimka, zasija kad poraste), nadimak, stalna oznaka nepotrosenih poena
// talenta (zvezda; koliko ih je kaze levelMark u sim/talents.js) i plutajuci „LEVEL N!". Zvezda je dugme kad je
// pozivalac da `onPick` i stavka ima `pickable` (junak igraca za ovim racunarom): otvara izbor talenta/magije.
// Isti sloj crtaju veliki ekran i prikaz B (telefon ili racunar u tudjoj igri). Natpisi su HTML iznad platna: velicina
// je stalna u pikselima, pa se citaju i kad je kamera odaljena; stoje iznad trake zivota i ne pokrivaju junaka.

// Novi nivoi od proslog poziva: [{ id, level }]. prev: Map id -> nivo, menja se na mestu; prvo pojavljivanje junaka
// (pocetak partije, ponovni ulazak) nije novi nivo.
export function levelUps(prev, items) {
  const out = [];
  for (const { id, level } of items) {
    const was = prev.get(id);
    if (was !== undefined && level > was) out.push({ id, level });
    prev.set(id, level);
  }
  return out;
}

const BURST_MS = 2200;

// root: element preko celog platna. text: { level(n), pick(n) } prevod natpisa. onPick(id): klik na zvezdu.
export function createNameTags(root, { text, now = () => performance.now(), onPick = null }) {
  const tags = new Map(); // id -> { el, name, mark, burst, until }
  const levels = new Map();
  const make = cls => {
    const e = document.createElement('div');
    e.className = cls;
    return e;
  };
  const put = (e, v) => e.textContent !== v && (e.textContent = v);
  function tag(id) {
    let t = tags.get(id);
    if (t) return t;
    const el = make('ntag'),
      row = make('nt-row');
    t = { el, burst: make('nt-level'), mark: make('nt-mark'), name: make('nt-name'), lv: make('nt-lv'), until: 0 };
    t.burst.hidden = t.mark.hidden = true;
    t.mark.dataset.id = t.lv.dataset.id = id;
    row.append(t.lv, t.name);
    el.append(t.burst, t.mark, row);
    root.append(el);
    tags.set(id, t);
    return t;
  }
  if (onPick)
    root.addEventListener('click', e => {
      const m = e.target.closest?.('.nt-lv.click');
      if (m) onPick(Number(m.dataset.id) || m.dataset.id);
    });
  return {
    // items: [{ id, name, color, level, mark, pickable, pos: { x, y } | null }] (pos = tacka iznad trake zivota, CSS pikseli)
    update(items) {
      const t0 = now();
      for (const { id, level } of levelUps(levels, items)) {
        const t = tag(id);
        put(t.burst, text.level(level));
        t.burst.hidden = true;
        void t.el.offsetWidth; // animacija krece iznova i za dva nivoa zaredom
        t.burst.hidden = false;
        t.lv.classList.remove('flash');
        void t.lv.offsetWidth;
        t.lv.classList.add('flash');
        t.until = t0 + BURST_MS;
      }
      const seen = new Set();
      for (const it of items) {
        seen.add(it.id);
        const t = tag(it.id);
        t.el.hidden = !it.pos;
        if (!it.pos) continue;
        put(t.name, it.name || '');
        t.name.hidden = !it.name;
        t.name.style.color = it.color;
        // svoj junak: krug nivoa je dugme (stablo talenata) i nosi zvezdu kad ima poena; tudji: zvezda iznad imena
        const mine = !!(onPick && it.pickable);
        t.mark.hidden = !it.mark || mine;
        if (it.mark && !mine) put(t.mark, text.pick(it.mark));
        if (it.level) put(t.lv, it.mark ? `★ ${it.level}` : String(it.level));
        t.lv.hidden = !it.level;
        t.lv.style.borderColor = it.color;
        t.lv.classList.toggle('click', mine);
        t.lv.classList.toggle('pick', !!it.mark);
        if (!t.burst.hidden && t0 > t.until) t.burst.hidden = true;
        t.el.style.transform = `translate(${Math.round(it.pos.x)}px, ${Math.round(it.pos.y)}px) translate(-50%, -100%)`;
      }
      for (const [id, t] of tags) if (!seen.has(id)) (t.el.remove(), tags.delete(id), levels.delete(id));
    },
    clear() {
      for (const t of tags.values()) t.el.remove();
      tags.clear();
      levels.clear();
    },
  };
}
