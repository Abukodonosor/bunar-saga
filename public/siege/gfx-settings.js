// Odeljak Grafika u podesavanjima lobija: kvacice za opcije Three engine-a (senke, bloom, obrada boja, glatke ivice,
// trava, svici i iskre, magla pri tlu, sneg). Klik menja sliku odmah (r.setOptions), a renderer pamti izbor na uredjaju
// (common.js). Stil modela (set-models) vodi hud.js, jer ga menjaju i V, F4 i dugme uz zvuk.
import { GFX_OPTIONS } from '../render/common.js';

// r: renderer sa `options` i `setOptions`; doc: document (u testu lazni).
export function bindGfxSettings({ r, doc = globalThis.document }) {
  const root = doc.getElementById('gfx-opts');
  const paint = () => {
    const o = r.options;
    for (const k of GFX_OPTIONS) {
      const b = doc.getElementById(`gfx-${k}`);
      if (!b) continue;
      b.setAttribute('aria-checked', String(o[k]));
      b.classList.toggle('on', o[k]);
      b.querySelector('b').textContent = o[k] ? '☑' : '☐';
    }
  };
  root?.addEventListener('click', e => {
    const k = e.target.closest?.('[data-gfx]')?.dataset.gfx;
    if (!GFX_OPTIONS.includes(k)) return;
    r.setOptions({ [k]: !r.options[k] });
    paint();
  });
  paint();
  return { paint };
}
