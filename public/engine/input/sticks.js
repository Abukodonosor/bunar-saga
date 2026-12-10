// Dve palice (multi-touch): leva = hodanje, desna = smer napada; puštena desna = automatski napad.
// Svaka palica ima svoj pointerId, pa obe rade istovremeno. Centar palice je tamo gde palac sleti (u svojoj polovini
// ekrana) i klizi za palcem kad ode dalje od poluprecnika, pa palac nikad ne "ispadne" iz palice.
// createSticks je CISTO stanje (testira se u node-u); bindSticks je tanka DOM veza (Pointer Events + capture).

export const DEFAULTS = Object.freeze({ radius: 56, dead: 0.18, split: 0.5 });

export function createSticks(opts = {}) {
  let width = opts.width ?? 800; // samo sirina: deli ekran na levu i desnu polovinu
  const radius = opts.radius ?? DEFAULTS.radius;
  const dead = opts.dead ?? DEFAULTS.dead;
  const split = opts.split ?? DEFAULTS.split;
  const mk = () => ({ id: null, ox: 0, oy: 0, x: 0, y: 0, aim: null });
  const sides = { left: mk(), right: mk() };

  const sideOf = id => (sides.left.id === id ? sides.left : sides.right.id === id ? sides.right : null);

  // vektor palca od centra, deljen poluprecnikom; centar klizi ka palcu kad je dalje od poluprecnika
  const pull = s => {
    let dx = s.x - s.ox,
      dy = s.y - s.oy;
    const d = Math.hypot(dx, dy);
    if (d > radius) {
      s.ox = s.x - (dx / d) * radius;
      s.oy = s.y - (dy / d) * radius;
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

  return {
    resize(w) {
      width = w;
    },
    get radius() {
      return radius;
    },
    // novi dodir: zauzima slobodnu palicu svoje polovine; vraca 'left' | 'right' | null
    down(id, x, y) {
      if (sideOf(id)) return null;
      const name = x < width * split ? 'left' : 'right';
      const s = sides[name];
      if (s.id !== null) return null; // drugi prst na istoj polovini se ignorise
      Object.assign(s, { id, ox: x, oy: y, x, y, vx: 0, vy: 0, aim: null });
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
      Object.assign(s, { id: null, vx: 0, vy: 0, aim: null });
      return true;
    },
    cancelAll() {
      for (const s of Object.values(sides)) Object.assign(s, { id: null, vx: 0, vy: 0, aim: null });
    },
    // { mx, my } i, samo dok desna ima smer, { ax, ay }; y raste nadole (kao ekran)
    output() {
      const L = sides.left,
        R = sides.right;
      const out = { mx: L.id === null ? 0 : (L.vx ?? 0), my: L.id === null ? 0 : (L.vy ?? 0) };
      if (R.id !== null && R.aim) [out.ax, out.ay] = R.aim;
      return out;
    },
    // za crtanje: centar i polozaj palca (ogranicen na poluprecnik) svake palice
    snapshot() {
      const one = s => {
        if (s.id === null) return { on: false };
        const dx = s.x - s.ox,
          dy = s.y - s.oy,
          d = Math.hypot(dx, dy),
          k = d > radius ? radius / d : 1;
        return { on: true, ox: s.ox, oy: s.oy, kx: s.ox + dx * k, ky: s.oy + dy * k, aim: !!s.aim };
      };
      return { left: one(sides.left), right: one(sides.right) };
    },
    // trenutno zauzeta desna palica (za magije: salje se i smer nisana)
    aim() {
      const R = sides.right;
      return R.id !== null && R.aim ? { ax: R.aim[0], ay: R.aim[1] } : null;
    },
  };
}

// Poluprecnik po velicini ekrana: dovoljno velik za palac, ne preko pola visine.
export const radiusFor = (w, h) => Math.round(Math.max(40, Math.min(80, Math.min(w, h) * 0.15)));

// DOM: `layer` je element preko kog se vuku palice (ispod dugmadi). onInput(output) se zove pri svakoj promeni;
// slanje i prigusivanje radi pozivalac (timedSender). Vraca { sticks, destroy }.
export function bindSticks(layer, { onInput, radius, dead } = {}) {
  const rect = () => layer.getBoundingClientRect();
  let r = rect();
  const sticks = createSticks({
    width: r.width,
    radius: radius ?? radiusFor(r.width, r.height),
    dead,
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
      ring.classList.toggle('aiming', !!s.aim);
      if (!s.on) {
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
  const resize = () => {
    r = rect();
    sticks.resize(r.width);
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
  return {
    sticks,
    destroy() {
      for (const [n, f] of evs) layer.removeEventListener(n, f);
      removeEventListener('resize', resize);
      removeEventListener('blur', lost);
      for (const v of Object.values(vis)) v.ring.remove();
    },
  };
}
