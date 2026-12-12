// Mali DOM pomocnici telefona (ui.js i ekran izbora junaka, pick-screen.js): pravljenje elemenata i dugme na dodir.

// h('button', { class, text, style, onclick, ...atributi }, ...deca); null/undefined deca se preskacu
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v);
  }
  e.append(...kids.filter(x => x !== null && x !== undefined));
  return e;
}
// dugme koje reaguje na pointerdown (bez kasnjenja klika), ali ne pokrece palicu ispod
export function press(el, f) {
  el.addEventListener('pointerdown', e => {
    if (e.button > 0) return; // mis: samo levi taster
    e.preventDefault();
    e.stopPropagation();
    if (!el.disabled) f(e);
  });
  return el;
}
