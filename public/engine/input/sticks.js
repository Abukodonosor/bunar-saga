// Dve palice (multi-touch): leva = hodanje, desna = smer napada; puštena desna = automatski napad.
// Svaka palica ima svoj pointerId, pa obe rade istovremeno. Centar palice je tamo gde palac sleti (u svojoj polovini
// ekrana) i klizi za palcem kad ode dalje od poluprecnika, pa palac nikad ne "ispadne" iz palice.
// createSticks je CISTO stanje (testira se u node-u); bindSticks je tanka DOM veza (Pointer Events + capture).
//
// Podesavanja (menjaju se usred igre, setOptions): mode 'floating' (centar gde palac sleti) | 'fixed' (centar je uvek
// na istom mestu, `anchors`), radius, swap (levoruki: hodanje desno, nisan levo), aim (false = nema palice za nisan,
// junak samo automatski napada; ceo ekran je tada palica za hodanje). Imena 'left'/'right' su ULOGE (hodanje/nisan),
// a strana ekrana zavisi od swap.

export const DEFAULTS = Object.freeze({ radius: 56, dead: 0.18, split: 0.5 });
export const STICK_MODES = Object.freeze(['floating', 'fixed']);

export function createSticks(opts = {}) {
  let width = opts.width ?? 800; // samo sirina: deli ekran na levu i desnu polovinu
  let radius = opts.radius ?? DEFAULTS.radius;
  const dead = opts.dead ?? DEFAULTS.dead;
  const split = opts.split ?? DEFAULTS.split;
  let mode = STICK_MODES.includes(opts.mode) ? opts.mode : 'floating';
  let swap = !!opts.swap;
  let aimOn = opts.aim !== false;
  // centri nepokretnih palica po ulozi: { left: [x, y], right: [x, y] }
  let anchors = opts.anchors ?? null;
  const mk = () => ({ id: null, ox: 0, oy: 0, x: 0, y: 0, aim: null });
  const sides = { left: mk(), right: mk() };

  const sideOf = id => (sides.left.id === id ? sides.left : sides.right.id === id ? sides.right : null);
  const fixed = () => mode === 'fixed' && anchors;

  // vektor palca od centra, deljen poluprecnikom; centar klizi ka palcu kad je dalje od poluprecnika
  // (nepokretna palica ne klizi: palac van kruga daje pun otklon u tom smeru)
  const pull = s => {
    let dx = s.x - s.ox,
      dy = s.y - s.oy;
    const d = Math.hypot(dx, dy);
    if (d > radius) {
      if (!fixed()) {
        s.ox = s.x - (dx / d) * radius;
        s.oy = s.y - (dy / d) * radius;
      }
      dx = (dx / d) * radius;
      dy = (dy / d) * radius;
    }
    return [dx / radius, dy / radius];
  };

  const update = s => {
    const [vx, vy] = pull(s);
    const m = Math.hypot(vx, vy);
    if (s === sides.right) {
      // desna: samo smer; u mrtvoj zoni zadrzi poslednji smer (bez treperenja), a dok ga nema - auto napad
      if (m >= dead) s.aim = [vx / m, vy / m];
      s.vx = s.vy = 0;
      return;
    }
    // leva: mrtva zona pa glatko do 1
    const k = m < dead ? 0 : Math.min(1, (m - dead) / (1 - dead)) / m;
    s.vx = vx * k;
    s.vy = vy * k;
  };

  const release = s => Object.assign(s, { id: null, vx: 0, vy: 0, aim: null });

  return {
    resize(w) {
      width = w;
    },
    get radius() {
      return radius;
    },
    get options() {
      return { mode, radius, swap, aim: aimOn, anchors };
    },
    // promena usred igre: palica koju palac drzi se pusti samo kad joj se menja uloga ili nestane
    setOptions(o = {}) {
      if (o.radius > 0) radius = o.radius;
      if (STICK_MODES.includes(o.mode)) mode = o.mode;
      if (o.anchors !== undefined) anchors = o.anchors;
      if (o.swap !== undefined && !!o.swap !== swap) {
        swap = !!o.swap;
        release(sides.left);
        release(sides.right);
      }
      if (o.aim !== undefined) {
        aimOn = o.aim !== false;
        if (!aimOn) release(sides.right);
      }
    },
    // uloga za tacku ekrana: 'left' (hodanje) | 'right' (nisan)
    roleAt(x) {
      if (!aimOn) return 'left';
      const leftHalf = x < width * split;
      return leftHalf !== swap ? 'left' : 'right';
    },
    // novi dodir: zauzima slobodnu palicu svoje polovine; vraca 'left' | 'right' | null
    down(id, x, y) {
      if (sideOf(id)) return null;
      const name = this.roleAt(x);
      const s = sides[name];
      if (s.id !== null) return null; // drugi prst na istoj polovini se ignorise
      const [ox, oy] = fixed() ? anchors[name] : [x, y];
      Object.assign(s, { id, ox, oy, x, y, vx: 0, vy: 0, aim: null });
      if (fixed()) update(s); // nepokretna: vec prvi dodir daje smer
      return name;
    },
    move(id, x, y) {
      const s = sideOf(id);
      if (!s) return false;
      s.x = x;
      s.y = y;
      update(s);
      return true;
    },
    up(id) {
      const s = sideOf(id);
      if (!s) return false;
      release(s);
      return true;
    },
    cancelAll() {
      for (const s of Object.values(sides)) release(s);
    },
    // { mx, my } i, samo dok desna ima smer, { ax, ay }; y raste nadole (kao ekran)
    output() {
      const L = sides.left,
        R = sides.right;
      const out = { mx: L.id === null ? 0 : (L.vx ?? 0), my: L.id === null ? 0 : (L.vy ?? 0) };
      if (aimOn && R.id !== null && R.aim) [out.ax, out.ay] = R.aim;
      return out;
    },
    // za crtanje: centar i polozaj palca (ogranicen na poluprecnik) svake palice; nepokretna se vidi i kad miruje
    snapshot() {
      const one = (s, name) => {
        if (s.id === null) {
          if (fixed() && (name === 'left' || aimOn)) {
            const [ox, oy] = anchors[name];
            return { on: false, idle: true, ox, oy, kx: ox, ky: oy, aim: false };
          }
          return { on: false };
        }
        const dx = s.x - s.ox,
          dy = s.y - s.oy,
          d = Math.hypot(dx, dy),
          k = d > radius ? radius / d : 1;
        return { on: true, ox: s.ox, oy: s.oy, kx: s.ox + dx * k, ky: s.oy + dy * k, aim: !!s.aim };
      };
      return { left: one(sides.left, 'left'), right: one(sides.right, 'right') };
    },
    // trenutno zauzeta desna palica (za magije: salje se i smer nisana)
    aim() {
      const R = sides.right;
      return aimOn && R.id !== null && R.aim ? { ax: R.aim[0], ay: R.aim[1] } : null;
    },
  };
}

// Poluprecnik po velicini ekrana: dovoljno velik za palac, ne preko pola visine.
export const radiusFor = (w, h) => Math.round(Math.max(40, Math.min(80, Math.min(w, h) * 0.15)));

// Podrazumevani centri nepokretnih palica: dole, odmaknuto od ivice za poluprecnik i po; swap menja strane.
export function defaultAnchors(w, h, radius, swap = false) {
  const pad = Math.round(radius * 1.5 + 12);
  const lo = [pad, h - pad],
    hi = [w - pad, h - pad];
  return swap ? { left: hi, right: lo } : { left: lo, right: hi };
}

// DOM: `layer` je element preko kog se vuku palice (ispod dugmadi). onInput(output) se zove pri svakoj promeni;
// slanje i prigusivanje radi pozivalac (timedSender). opts: radius, dead, mode, swap, aim, size (mnozilac
// poluprecnika), anchors(w, h, radius, swap) -> { left, right }. Vraca { sticks, setOptions, destroy }.
export function bindSticks(layer, { onInput, radius, dead, mode, swap, aim, size, anchors } = {}) {
  const rect = () => layer.getBoundingClientRect();
  let r = rect();
  let cfg = { radius, mode, swap: !!swap, aim: aim !== false, size: size ?? 1, anchors: anchors ?? defaultAnchors };
  const radiusNow = () => Math.round((cfg.radius ?? radiusFor(r.width, r.height)) * cfg.size);
  const anchorsNow = R => cfg.anchors(r.width, r.height, R, cfg.swap);
  const R0 = radiusNow();
  const sticks = createSticks({
    width: r.width,
    radius: R0,
    dead,
    mode: cfg.mode,
    swap: cfg.swap,
    aim: cfg.aim,
    anchors: anchorsNow(R0),
  });
  const vis = {};
  for (const side of ['left', 'right']) {
    const ring = document.createElement('div');
    ring.className = `stick-ring stick-${side}`;
    const knob = document.createElement('div');
    knob.className = 'stick-knob';
    ring.append(knob);
    layer.append(ring);
    vis[side] = { ring, knob };
  }
  const draw = () => {
    const snap = sticks.snapshot();
    const R = sticks.radius;
    for (const side of ['left', 'right']) {
      const s = snap[side],
        { ring, knob } = vis[side];
      ring.classList.toggle('on', s.on);
      ring.classList.toggle('idle', !!s.idle);
      ring.classList.toggle('aiming', !!s.aim);
      if (!s.on && !s.idle) {
        ring.style.cssText = '';
        knob.style.transform = '';
        continue;
      }
      ring.style.cssText = `left:${s.ox - R}px;top:${s.oy - R}px;width:${2 * R}px;height:${2 * R}px`;
      knob.style.transform = `translate(${s.kx - s.ox}px, ${s.ky - s.oy}px)`;
    }
  };
  const pos = e => [e.clientX - r.left, e.clientY - r.top];
  const changed = () => (draw(), onInput?.(sticks.output()));
  const down = e => {
    if (e.target !== layer && !vis.left.ring.contains(e.target) && !vis.right.ring.contains(e.target)) return;
    r = rect();
    const side = sticks.down(e.pointerId, ...pos(e));
    if (!side) return;
    e.preventDefault();
    try {
      layer.setPointerCapture(e.pointerId);
    } catch {
      /* sinteticki dogadjaj bez aktivnog pokazivaca */
    }
    if (side === 'right') navigator.vibrate?.(5);
    changed();
  };
  const move = e => {
    if (sticks.move(e.pointerId, ...pos(e))) changed();
  };
  const up = e => {
    if (sticks.up(e.pointerId)) changed();
  };
  const apply = () => {
    const R = radiusNow();
    sticks.setOptions({ radius: R, mode: cfg.mode, swap: cfg.swap, aim: cfg.aim, anchors: anchorsNow(R) });
    changed();
  };
  const resize = () => {
    r = rect();
    sticks.resize(r.width);
    apply();
  };
  const lost = () => (sticks.cancelAll(), changed());
  const evs = [
    ['pointerdown', down],
    ['pointermove', move],
    ['pointerup', up],
    ['pointercancel', up],
    ['lostpointercapture', up],
  ];
  for (const [n, f] of evs) layer.addEventListener(n, f);
  addEventListener('resize', resize);
  addEventListener('blur', lost);
  draw();
  return {
    sticks,
    // podesavanja usred igre (mode, swap, aim, size, radius, anchors); pozivalac posle promene rasporeda zove relayout
    setOptions(o = {}) {
      cfg = { ...cfg, ...Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) };
      apply();
    },
    relayout: resize,
    // prst vise ne vodi palicu (postao je deo zuma sa dva prsta)
    drop: id => {
      if (sticks.up(id)) changed();
    },
    destroy() {
      for (const [n, f] of evs) layer.removeEventListener(n, f);
      removeEventListener('resize', resize);
      removeEventListener('blur', lost);
      for (const v of Object.values(vis)) v.ring.remove();
    },
  };
}
