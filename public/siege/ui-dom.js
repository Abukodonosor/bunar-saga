// Mali DOM pomocnici za HUD: pravljenje elemenata i upis samo kad se vrednost promeni (HUD se osvezava svaki
// frejm, a pisanje u DOM bez promene bi stalno racunalo raspored).

export const $ = id => document.getElementById(id);
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

// el('div', 'klasa', 'tekst') ili el('div', 'klasa', [deca])
export function el(tag, cls = '', kids = null) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (Array.isArray(kids)) for (const k of kids) k && e.append(k);
  else if (kids !== null && kids !== undefined) e.textContent = String(kids);
  return e;
}

const memo = new WeakMap();
const last = (e, k) => memo.get(e)?.[k];
const remember = (e, k, v) => {
  let m = memo.get(e);
  if (!m) memo.set(e, (m = {}));
  m[k] = v;
};

export function setText(e, v) {
  const s = String(v ?? '');
  if (e && last(e, 't') !== s) ((e.textContent = s), remember(e, 't', s));
}
export function setHtml(e, v) {
  if (e && last(e, 'h') !== v) ((e.innerHTML = v), remember(e, 'h', v));
}
// CSS svojstvo ili promenljiva (--x)
export function setStyle(e, prop, v) {
  const s = String(v);
  if (!e || last(e, `s:${prop}`) === s) return;
  remember(e, `s:${prop}`, s);
  e.style.setProperty(prop, s);
}
export function setClass(e, cls, on) {
  if (e && e.classList.contains(cls) !== !!on) e.classList.toggle(cls, !!on);
}
export function setHidden(e, hidden) {
  if (e && e.hidden !== !!hidden) e.hidden = !!hidden;
}
// ponovo pokrene CSS animaciju elementa (npr. novi natpis)
export function replay(e, cls) {
  e.classList.remove(cls);
  void e.offsetWidth;
  e.classList.add(cls);
}
