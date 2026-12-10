// Racunar: WASD/strelice hodanje, mis nisani (u odnosu na junaka na ekranu), levi klik zakljucava metu, Q/E/R/F ili
// 1-4 magije, Tab/I inventar, B prodavnica, Space napitak, Esc otkljucava metu. Pravi ISTE poruke kao telefon.
// createDesktop je CISTO jezgro (vreme i koordinate spolja); bindDesktop je tanka DOM veza.
import { createInputSender, MIN_INTERVAL } from './sender.js';
import { quantAim } from '../net/protocol.js';

const MOVE = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
};
const CAST = { KeyQ: 0, KeyE: 1, KeyR: 2, KeyF: 3, Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 };
const PANEL = { Tab: 'inv', KeyI: 'inv', KeyB: 'shop' };
export const KEYS = Object.freeze({ MOVE, CAST, PANEL, POTION: 'Space', UNLOCK: 'Escape' });

// opts:
//  send(msg)            - poruka ka domacinu (isti oblici kao telefon)
//  heroScreen()         - { x, y } junaka na ekranu (px), ili null
//  pick(x, y)           - id neprijatelja pod misem ili null (kamera/render)
//  potionSlot()         - mesto napitka u inventaru ili null (iz view-a)
//  onPanel(name)        - 'inv' | 'shop' | null (Esc): otvori/zatvori panel
//  aimMode              - 'hold' (desni taster drzi nisan; inace auto napad) | 'always' (mis uvek nisani)
//  aimDead              - px oko junaka gde mis ne nisani
export function createDesktop(opts) {
  const { send, heroScreen = () => null, pick = () => null, potionSlot = () => null, onPanel = () => {} } = opts;
  const aimMode = opts.aimMode ?? 'hold';
  const aimDead = opts.aimDead ?? 16;
  const sender = createInputSender({ send, minInterval: opts.minInterval ?? MIN_INTERVAL });
  const held = new Set();
  let mouse = null,
    rmb = false;

  const moveVec = () => {
    const dirs = new Set([...held].map(c => MOVE[c]).filter(Boolean));
    const x = (dirs.has('right') ? 1 : 0) - (dirs.has('left') ? 1 : 0);
    const y = (dirs.has('down') ? 1 : 0) - (dirs.has('up') ? 1 : 0);
    const m = Math.hypot(x, y) || 1; // dijagonala iste brzine kao prava linija
    return [x / m, y / m];
  };
  // smer od junaka ka misu, ili null (mis van prozora ili preblizu junaku)
  const mouseAim = () => {
    const h = heroScreen();
    if (!mouse || !h) return null;
    const dx = mouse.x - h.x,
      dy = mouse.y - h.y;
    return Math.hypot(dx, dy) < aimDead ? null : quantAim(dx, dy);
  };
  const output = () => {
    const [mx, my] = moveVec();
    const out = { mx, my };
    const aim = aimMode === 'always' || rmb ? mouseAim() : null;
    if (aim) [out.ax, out.ay] = aim;
    return out;
  };
  const push = now => sender.update(output(), now);

  return {
    output,
    flush: now => sender.flush(now),
    resend: now => sender.resend(now),
    // vraca { handled, due }: handled = pozivalac treba da uradi preventDefault; due = kad pozvati flush
    keyDown(code, now) {
      const repeat = held.has(code);
      held.add(code);
      if (MOVE[code]) return { handled: true, due: push(now) };
      if (repeat) return { handled: code in CAST || code in PANEL || code === 'Space', due: null };
      if (code in CAST) {
        const msg = { k: 'cast', slot: CAST[code] };
        const aim = mouseAim(); // magija ide ka misu i kad se ne drzi nisan
        if (aim) [msg.ax, msg.ay] = aim;
        send(msg);
        return { handled: true, due: null };
      }
      if (code in PANEL) {
        onPanel(PANEL[code]);
        return { handled: true, due: null };
      }
      if (code === 'Space') {
        const slot = potionSlot();
        if (Number.isInteger(slot)) send({ k: 'item', slot, act: 'use' });
        return { handled: true, due: null };
      }
      if (code === 'Escape') {
        send({ k: 'target', id: null });
        onPanel(null);
        return { handled: true, due: null };
      }
      return { handled: false, due: null };
    },
    keyUp(code, now) {
      held.delete(code);
      return MOVE[code] ? push(now) : null;
    },
    mouseMove(x, y, now) {
      mouse = { x, y };
      return push(now);
    },
    mouseLeave(now) {
      mouse = null;
      rmb = false;
      return push(now);
    },
    // button: 0 levi (meta), 2 desni (nisan u 'hold' modu)
    mouseDown(button, x, y, now) {
      mouse = { x, y };
      if (button === 2) {
        rmb = true;
        return push(now);
      }
      if (button === 0) {
        const id = pick(x, y);
        if (id !== null && id !== undefined) send({ k: 'target', id });
      }
      return null;
    },
    mouseUp(button, now) {
      if (button !== 2) return null;
      rmb = false;
      return push(now);
    },
    // prozor izgubio fokus: pusti sve tastere (inace junak hoda sam)
    blur(now) {
      held.clear();
      rmb = false;
      return push(now);
    },
  };
}

// DOM: tastatura na window-u, mis na `el` (platno igre). Vraca funkciju koja sve skida.
export function bindDesktop(el, core, now = () => performance.now()) {
  let timer = null;
  const arm = due => {
    if (due === null || due === undefined || timer) return;
    timer = setTimeout(
      () => {
        timer = null;
        arm(core.flush(now()));
      },
      Math.max(0, due - now()),
    );
  };
  const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '');
  const kd = e => {
    if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    const r = core.keyDown(e.code, now());
    if (r.handled) e.preventDefault();
    arm(r.due);
  };
  const ku = e => arm(core.keyUp(e.code, now()));
  const xy = e => {
    const r = el.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const mm = e => arm(core.mouseMove(...xy(e), now()));
  const md = e => arm(core.mouseDown(e.button, ...xy(e), now()));
  const mu = e => arm(core.mouseUp(e.button, now()));
  const ml = () => arm(core.mouseLeave(now()));
  const ctx = e => e.preventDefault(); // desni taster je nisan, ne meni
  const bl = () => arm(core.blur(now()));
  const L = [
    [window, 'keydown', kd],
    [window, 'keyup', ku],
    [window, 'blur', bl],
    [el, 'mousemove', mm],
    [el, 'mousedown', md],
    [window, 'mouseup', mu],
    [el, 'mouseleave', ml],
    [el, 'contextmenu', ctx],
  ];
  for (const [t, n, f] of L) t.addEventListener(n, f);
  return () => {
    clearTimeout(timer);
    for (const [t, n, f] of L) t.removeEventListener(n, f);
  };
}
