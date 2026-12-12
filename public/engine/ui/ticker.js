// Otkucaji koji rade i kad je tab domacina u pozadini: browser tada gasi requestAnimationFrame i usporava tajmere
// stranice, a radnik (Worker) ne. Bez toga bi igra svima stala cim domacin otvori drugi tab.
export function createTicker(onTick, ms = 50) {
  let w = null;
  return {
    start() {
      if (w || typeof Worker === 'undefined') return;
      const src = URL.createObjectURL(
        new Blob([`setInterval(() => postMessage(0), ${ms})`], { type: 'text/javascript' }),
      );
      w = new Worker(src);
      w.onmessage = onTick;
      URL.revokeObjectURL(src);
    },
    stop() {
      w?.terminate();
      w = null;
    },
  };
}
