// Telefon je kontroler, ne stranica: bez zumiranja (pinch, dupli tap), bez selekcije teksta i bez povlacenja za
// osvezavanje. Viewport (user-scalable=no) i CSS touch-action vecina browsera postuje, ali iOS Safari ignorise
// user-scalable i i dalje zumira na pinch i dupli tap - zato ovde i JS: gesture* dogadjaji (samo Safari) i drugi
// dodir u kratkom roku. Dve palice istovremeno nisu "gesture" za Safari dok je touch-action: none, pa igra radi.
// Liste (junaci, prodavnica, torba) i dalje skroluju: pomeranje prsta se ne blokira, samo zum.

export const DOUBLE_TAP_MS = 350;

const TAPPABLE = 'button, a, input, select, textarea, label, [role="button"]';

// doc: document (ili lazni objekat sa addEventListener u testu); now: sat (test). Vraca funkciju za skidanje.
export function blockZoom(doc = globalThis.document, { now = () => Date.now() } = {}) {
  if (!doc?.addEventListener) return () => {};
  const off = [];
  const on = (type, fn, opts) => {
    doc.addEventListener(type, fn, opts);
    off.push(() => doc.removeEventListener(type, fn, opts));
  };
  const stop = e => e.preventDefault();
  // iOS Safari: pinch zum (pokrece se i kad je user-scalable=no)
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) on(t, stop, { passive: false });
  // pinch preko ctrl+tocak (desktop, Android Chrome sa misem) i dvoklik zum
  on('wheel', e => e.ctrlKey && e.preventDefault(), { passive: false });
  on('dblclick', stop, { passive: false });
  // dupli tap: drugi kraj dodira jednim prstom u kratkom roku se ponisti (Safari tada ne zumira). Dugme ipak dobije
  // svoj klik, da brzo tapkanje po filteru ili +/- i dalje radi.
  let last = -Infinity;
  on(
    'touchend',
    e => {
      if (e.touches?.length || (e.changedTouches?.length ?? 1) > 1) return; // drugi prst jos na ekranu: palice
      const t = now();
      if (t - last < DOUBLE_TAP_MS) {
        e.preventDefault();
        const el = e.target?.closest?.(TAPPABLE);
        if (el && typeof el.click === 'function') el.click();
        last = -Infinity;
      } else last = t;
    },
    { passive: false },
  );
  // dugi pritisak: bez menija za kopiranje / selekcije (palice se drze dugo)
  on('contextmenu', stop);
  on('selectstart', e => !e.target?.closest?.('input, textarea, [data-select]') && e.preventDefault());
  return () => off.forEach(f => f());
}
