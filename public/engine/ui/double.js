// Dvostruki dodir ili klik na istu stvar, sopstvenim merenjem vremena: na telefonu je dupli tap browsera ugasen
// (no-zoom.js), a na racunaru `dblclick` promasi dugme koje je u medjuvremenu ponovo nacrtano. CISTO.
export const DOUBLE_MS = 400;

// tap(key) -> true kad je to drugi dodir iste stvari u roku od `ms` (posle toga brojanje krece iznova)
export function createDouble({ ms = DOUBLE_MS, now = () => performance.now() } = {}) {
  let last = null,
    at = -Infinity;
  return {
    tap(key) {
      const t = now(),
        hit = key === last && t - at <= ms;
      last = hit ? null : key;
      at = t;
      return hit;
    },
    reset() {
      last = null;
    },
  };
}
