// Dugme za stil modela na velikom ekranu, uz dugmad za zvuk: radi i u lobiju i u PARTIJI. U partiji je V predmet u
// torbi, a podesavanja lobija su sakrivena, pa je ovo (i taster F4) jedini nacin da se stil promeni usred igre.
export const MODEL_STYLE_KEY_CODE = 'F4';
const ICON = { pixel: '▦', realistic: '◆', wc3: '⬢' };

// doc: document; box: element u koji ide dugme (kolona dugmadi za zvuk); get(): trenutni stil; cycle(): sledeci stil;
// label(stil): natpis za title/aria (jezik bira pozivalac). Vraca { sync, key(code) -> true ako je taster obradjen }.
export function createModelStyleButton(doc, box, { get, cycle, label = s => s }) {
  const b = doc.createElement('button');
  b.className = 'sound-btn model-style';
  b.type = 'button';
  b.addEventListener('click', e => {
    e.stopPropagation();
    cycle();
    sync();
    b.blur(); // Enter posle klika ne sme da pokrene partiju
  });
  box.appendChild(b);
  function sync() {
    const s = get(),
      t = `${label(s)} (F4)`;
    b.textContent = ICON[s] ?? '?';
    b.dataset.style = s;
    b.title = t;
    b.setAttribute('aria-label', t);
  }
  sync();
  return {
    sync,
    key(code) {
      if (code !== MODEL_STYLE_KEY_CODE) return false;
      cycle();
      sync();
      return true;
    },
  };
}
