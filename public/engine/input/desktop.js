// Racunar: WASD/strelice hodanje, mis nisani (u odnosu na junaka na ekranu), levi klik zakljucava metu, 1 2 3 4 magije
// (4 = ultimate), Z X C V B N predmeti iz torbe (mesta 1-6), R povratak, E ili Tab prodavnica, F ili I torba,
// T talenti, G ili H gradnja (TD: klik na tlo gradi izabranu), Space kontekstno dugme (parry, izmicanje, zavrsni udarac;
// docs/KOMBO.md), Esc otkljucava metu. Pravi ISTE poruke kao telefon, pa
// istu mapu koristi i racunar koji je domacin i racunar koji je usao u tudju igru. Gledalac ima svoju: createWatch.
// createDesktop i createWatch su CISTA jezgra (vreme i koordinate spolja); bindDesktop je tanka DOM veza.
// Tabela svih tastera: docs/KONTROLE.md, odeljak 2.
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
const CAST = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 };
const ITEM = { KeyZ: 0, KeyX: 1, KeyC: 2, KeyV: 3, KeyB: 4, KeyN: 5 }; // donji red: mesta torbe redom
const PANEL = { KeyE: 'shop', Tab: 'shop', KeyF: 'inv', KeyI: 'inv', KeyG: 'build', KeyH: 'build', KeyT: 'talents' };
export const KEYS = Object.freeze({ MOVE, CAST, ITEM, PANEL, RECALL: 'KeyR', GUARD: 'Space', UNLOCK: 'Escape' });
export const GUARD_LABEL = 'Space';
// Oznake za HUD (magija i mesto u torbi -> sta pise na tasteru)
export const CAST_LABELS = Object.freeze(['1', '2', '3', '4']);
export const ITEM_LABELS = Object.freeze(['Z', 'X', 'C', 'V', 'B', 'N']);

// Tasteri partije koji vaze i za igraca i za gledaoca (ne preklapaju se ni sa jednom mapom iznad ni sa WATCH):
// P pauza, zarez/tacka brzina, O igram/gledam, M zvuk.
export const GAME_KEYS = Object.freeze({
  KeyP: 'pause',
  Comma: 'slower',
  Period: 'faster',
  KeyO: 'toggleHost',
  KeyM: 'mute',
});
// Gledalac: WASD/strelice slobodna kamera, +/- zum, Tab (Shift+Tab) sledeci junak, 1-8 junak po mestu, Space auto.
const ZOOM = { Equal: -1, NumpadAdd: -1, Minus: 1, NumpadSubtract: 1 };
const SLOT = Object.fromEntries(
  [1, 2, 3, 4, 5, 6, 7, 8].flatMap(n => [
    [`Digit${n}`, n - 1],
    [`Numpad${n}`, n - 1],
  ]),
);
export const WATCH = Object.freeze({ MOVE, ZOOM, SLOT, NEXT: 'Tab', AUTO: 'Space' });

// opts:
//  send(msg)            - poruka ka domacinu (isti oblici kao telefon)
//  heroScreen()         - { x, y } junaka na ekranu (px), ili null
//  pick(x, y)           - id neprijatelja pod misem ili null (kamera/render)
//  canUse(i)            - da li predmet na mestu i moze da se upotrebi (iz view-a); inace se nista ne salje
//  active()             - false = racunar sada ne igra (gledalac): tasteri i mis se ne obradjuju
//  onPanel(name)        - 'inv' | 'shop' | 'build' | null (Esc): otvori/zatvori panel
//  onKey(code)          - prvi vidi taster (otvorena traka kula: brojevi biraju kulu); true = potrosen
//  aimMode              - 'hold' (desni taster drzi nisan; inace auto napad) | 'always' (mis uvek nisani)
//  aimDead              - px oko junaka gde mis ne nisani
export function createDesktop(opts) {
  const { send, heroScreen = () => null, pick = () => null, onPanel = () => {} } = opts;
  const canUse = opts.canUse ?? (() => true);
  const active = opts.active ?? (() => true);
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
      if (!active()) {
        held.clear();
        return { handled: false, due: null };
      }
      const repeat = held.has(code);
      held.add(code);
      if (MOVE[code]) return { handled: true, due: push(now) };
      if (!repeat && opts.onKey?.(code)) return { handled: true, due: null };
      if (repeat)
        return {
          handled: code in CAST || code in PANEL || code in ITEM || code === KEYS.RECALL || code === KEYS.GUARD,
          due: null,
        };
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
      if (code in ITEM) {
        const slot = ITEM[code];
        if (canUse(slot)) send({ k: 'item', slot, act: 'use' });
        return { handled: true, due: null };
      }
      if (code === KEYS.RECALL) {
        send({ k: 'recall' });
        return { handled: true, due: null };
      }
      if (code === KEYS.GUARD) {
        send({ k: 'guard' });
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
      if (!active()) return null;
      return MOVE[code] ? push(now) : null;
    },
    mouseMove(x, y, now) {
      mouse = { x, y };
      if (!active()) return null;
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
      if (!active()) return null;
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

// Tasteri partije zajednicki za igraca i gledaoca (GAME_KEYS): vraca ime radnje ili null.
export const gameKey = code => GAME_KEYS[code] ?? null;

// Gledalac (CISTO): tasteri -> radnje kamere, plus smer slobodne kamere iz drzanih tastera.
// keyDown(code, { shift }) vraca { handled, act } gde je act:
//   { k: 'free' }                 - pritisnut taster pomeranja: kamera postaje slobodna
//   { k: 'zoom', d: -1 | 1 }      - -1 blize, +1 dalje
//   { k: 'next', dir: 1 | -1 }    - prati sledeceg / prethodnog junaka
//   { k: 'slot', i }              - prati junaka na mestu i (0..7)
//   { k: 'auto' }                 - automatska kamera (svi junaci u kadru)
// pan() = [x, y] jedinicni smer (y nadole kao na ekranu), [0, 0] kad nista nije drzano.
export function createWatch() {
  const held = new Set();
  return {
    keyDown(code, { shift = false } = {}) {
      const repeat = held.has(code);
      held.add(code);
      if (MOVE[code]) return { handled: true, act: repeat ? null : { k: 'free' } };
      if (repeat) return { handled: code in ZOOM || code === WATCH.NEXT || code === WATCH.AUTO, act: null };
      if (code in ZOOM) return { handled: true, act: { k: 'zoom', d: ZOOM[code] } };
      if (code === WATCH.NEXT) return { handled: true, act: { k: 'next', dir: shift ? -1 : 1 } };
      if (code in SLOT) return { handled: true, act: { k: 'slot', i: SLOT[code] } };
      if (code === WATCH.AUTO) return { handled: true, act: { k: 'auto' } };
      return { handled: false, act: null };
    },
    keyUp(code) {
      held.delete(code);
    },
    blur() {
      held.clear();
    },
    pan() {
      const dirs = new Set([...held].map(c => MOVE[c]).filter(Boolean));
      const x = (dirs.has('right') ? 1 : 0) - (dirs.has('left') ? 1 : 0);
      const y = (dirs.has('down') ? 1 : 0) - (dirs.has('up') ? 1 : 0);
      const m = Math.hypot(x, y) || 1;
      return [x / m, y / m];
    },
  };
}

// Sledeci junak za pracenje (kruzno po redu `ids`), od trenutnog `cur` u smeru dir; null kad nema nijednog.
export function cycleFollow(ids, cur, dir = 1) {
  if (!ids.length) return null;
  const i = ids.indexOf(cur);
  if (i < 0) return dir > 0 ? ids[0] : ids[ids.length - 1];
  return ids[(i + dir + ids.length) % ids.length];
}

// Brzine gledanja i korak gore/dole (zarez/tacka, dugmad 1x 2x 4x).
export const SPEEDS = Object.freeze([1, 2, 4]);
export function stepSpeed(cur, dir) {
  const i = Math.max(0, SPEEDS.indexOf(cur));
  return SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, i + dir))];
}

// Pomeranje slobodne kamere ivicom ekrana: [x, y] u -1..1 kad je mis unutar `edge` px od ivice, inace [0, 0].
export function edgePan(x, y, w, h, edge = 14) {
  if (!(w > 0 && h > 0) || x < 0 || y < 0 || x > w || y > h) return [0, 0];
  const ax = x < edge ? -1 : x > w - edge ? 1 : 0,
    ay = y < edge ? -1 : y > h - edge ? 1 : 0;
  return [ax, ay];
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
