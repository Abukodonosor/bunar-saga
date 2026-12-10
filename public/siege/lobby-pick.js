// Izbor junaka u lobiju kao u klasiku zanra: junaci stoje u krugu oko fontane, a svaki igrac vodi malog "duha"
// (leva palica telefona ili WASD) i bira junaka tako sto stoji pored njega ~1 s. CISTA logika (bez DOM-a i
// crtanja): kretanje duha unutar trga i biranje po blizini sa vremenom zadrzavanja; testira se u node-u.

// Raspored junaka u krugu: prvi u listi stoji napred (ka kameri, +z), ostali naizmenicno levo-desno od njega, pa
// gotovi junaci (koji idu prvi u listi) zauzimaju prednju polovinu kruga. `gap` (rad) je prazan luk tacno napred:
// tuda duhovi ulaze na trg, a ostaje i pogled na fontanu. Junaci gledaju napolje, ali okrenuti ka kameri, da se i
// zadnji red vidi spreda.
export function heroRing(heroes, center, radius, gap = 0) {
  const n = heroes.length,
    step = (Math.PI * 2 - gap * 2) / Math.max(1, n),
    first = gap > 0 ? gap + step / 2 : 0;
  // mesta po luku od prednjeg (j = 0) okolo; redosled popunjavanja: naizmenicno sa oba kraja prednjeg dela
  const order = [];
  for (let lo = gap > 0 ? 0 : 1, hi = n - 1; order.length < n;) {
    if (!order.length && gap === 0) order.push(0);
    else if (order.length % 2 === (gap > 0 ? 0 : 1)) order.push(lo++);
    else order.push(hi--);
  }
  return heroes.map((h, i) => {
    const ang = Math.PI / 2 + first + order[i] * step,
      x = center.x + Math.cos(ang) * radius,
      z = center.z + Math.sin(ang) * radius;
    return { id: h.id, draft: !!h.draft, x, z, face: Math.atan2(x - center.x, z - center.z + radius * 1.2) };
  });
}

// opts: center {x,z}, plaza (poluprecnik trga), inner (fontana: duh ne ulazi), slots (iz heroRing), speed (polja/s),
// pickR (koliko blizu junaka), dwell (s stajanja do izbora)
export function createLobbyPick({ center, plaza = 9, inner = 2.6, slots = [], speed = 6, pickR = 1.4, dwell = 1 }) {
  const avatars = new Map(); // id -> { x, z, mx, my, face, near, t }

  function clampPos(a) {
    let dx = a.x - center.x,
      dz = a.z - center.z;
    const d = Math.hypot(dx, dz);
    if (d < 1e-6) ((dx = 0), (dz = 1));
    const k = d < 1e-6 ? inner : d < inner ? inner / d : d > plaza ? plaza / d : 1;
    if (k !== 1) ((a.x = center.x + dx * k), (a.z = center.z + dz * k));
  }
  const nearest = a => {
    let best = null,
      bd = pickR;
    for (const s of slots) {
      const d = Math.hypot(s.x - a.x, s.z - a.z);
      if (d <= bd) ((best = s), (bd = d));
    }
    return best;
  };

  return {
    avatars,
    slots,
    // novi duh stoji ispred fontane, malo razmaknut od ostalih
    join(id) {
      if (avatars.has(id)) return avatars.get(id);
      const i = avatars.size,
        x = center.x + ((i % 4) - 1.5) * 1.1,
        z = center.z + inner + 1.2 + Math.floor(i / 4) * 0.9;
      const a = { x, z, mx: 0, my: 0, face: 0, near: null, t: 0 };
      clampPos(a);
      avatars.set(id, a);
      return a;
    },
    leave: id => avatars.delete(id),
    // ulaz { mx, my } kao u partiji: mx desno, my dole na ekranu (= +z, kamera gleda ka -z)
    input(id, inp) {
      const a = avatars.get(id);
      if (!a || !inp) return;
      const mx = Number(inp.mx) || 0,
        my = Number(inp.my) || 0,
        m = Math.hypot(mx, my);
      const k = m > 1 ? 1 / m : 1;
      a.mx = mx * k;
      a.my = my * k;
    },
    // pomera duhove; current(id) = junak koga igrac vec ima. Vraca nove izbore [{ id, hero }].
    step(dt, current = () => null) {
      const picks = [];
      for (const [id, a] of avatars) {
        if (a.mx || a.my) {
          a.x += a.mx * speed * dt;
          a.z += a.my * speed * dt;
          a.face = Math.atan2(a.mx, a.my);
          clampPos(a);
        }
        const s = nearest(a),
          want = s && !s.draft && s.id !== current(id) ? s.id : null;
        if (want !== a.near) ((a.near = want), (a.t = 0));
        if (!want) continue;
        a.t += dt;
        if (a.t >= dwell) {
          picks.push({ id, hero: want });
          a.near = null;
          a.t = 0;
        }
      }
      return picks;
    },
    // 0..1 napredak izbora za crtanje prstena
    progress(id) {
      const a = avatars.get(id);
      return a?.near ? Math.min(1, a.t / dwell) : 0;
    },
  };
}
