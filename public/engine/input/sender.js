// Slanje `in` poruka (palice ili tastatura): samo pri promeni posle kvantizacije, najvise jednom na minInterval ms,
// sa rastucim seq. CISTO: vreme se prosledjuje spolja, pa se testira bez tajmera.
import { quantStick, quantAim } from '../net/protocol.js';

export const MIN_INTERVAL = 50; // 20 poruka u sekundi

export function makeIn(out) {
  const [mx, my] = quantStick(out?.mx ?? 0, out?.my ?? 0);
  const aim = out && out.ax !== undefined ? quantAim(out.ax, out.ay) : null;
  return aim ? { mx, my, ax: aim[0], ay: aim[1] } : { mx, my };
}
const same = (a, b) => !!a && !!b && a.mx === b.mx && a.my === b.my && a.ax === b.ax && a.ay === b.ay;

// send(msg) dobija { k: 'in', mx, my, ax?, ay?, seq }
export function createInputSender({ send, minInterval = MIN_INTERVAL }) {
  let last = { mx: 0, my: 0 }, // domacin pocinje od mirovanja: nula se ne salje
    lastT = -Infinity,
    pending = null,
    seq = 0;
  const emit = (q, now) => {
    seq = seq >= 1e9 ? 1 : seq + 1;
    last = q;
    lastT = now;
    pending = null;
    send({ k: 'in', ...q, seq });
  };
  return {
    // novo stanje ulaza; vraca vreme (ms) kada treba pozvati flush ako je poruka zadrzana, inace null
    update(out, now) {
      const q = makeIn(out);
      if (same(q, last)) {
        pending = null; // vratili smo se na poslato: nema sta da se salje
        return null;
      }
      if (now - lastT >= minInterval) {
        emit(q, now);
        return null;
      }
      pending = q;
      return lastT + minInterval;
    },
    // posalji zadrzano kad istekne pauza; vraca vreme sledeceg pokusaja ili null
    flush(now) {
      if (!pending) return null;
      if (now - lastT < minInterval) return lastT + minInterval;
      emit(pending, now);
      return null;
    },
    // posle ponovnog povezivanja: posalji trenutno stanje bez obzira na promenu
    resend(now) {
      emit(pending ?? last, now);
    },
    get seq() {
      return seq;
    },
    get last() {
      return last;
    },
  };
}

// Tanka veza sa tajmerom za browser: update odmah, zadrzano salje setTimeout.
export function timedSender(send, minInterval = MIN_INTERVAL, now = () => performance.now()) {
  const s = createInputSender({ send, minInterval });
  let timer = null;
  const arm = due => {
    if (due === null || timer) return;
    timer = setTimeout(
      () => {
        timer = null;
        arm(s.flush(now()));
      },
      Math.max(0, due - now()),
    );
  };
  return {
    update: out => arm(s.update(out, now())),
    resend: () => s.resend(now()),
    get last() {
      return s.last;
    },
  };
}
