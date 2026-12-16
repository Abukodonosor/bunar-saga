// Zajednicko za sve jedinice (junaci, neprijatelji, prizvani, zgrade): animacija, statusi, steta, lecenje, smrt.
// Strane: 0 = tim (junaci, prizvani), 1 = zlo (neprijatelji, bosovi, kasarne, kule).

export const emit = (s, ev) => s.events.push(ev);

export function setAnim(u, anim, lock = 0) {
  if (u.anim !== anim) {
    u.anim = anim;
    u.animT = 0;
  } else if (lock) u.animT = 0; // isti napad ponovo: animacija krece iz pocetka
  if (lock) u.animLock = lock;
}

// Prostorni hesevi i mapa id -> jedinica za tekucu oblast (glavno bojiste ili arena).
export function rebuild(s) {
  s.dirty = false;
  const [friends, foes] = s.hash;
  friends.clear();
  foes.clear();
  s.byId.clear();
  const a = s.area;
  for (const h of s.heroes) {
    s.byId.set(h.id, h);
    if (!h.dead && h.area === a) friends.insert(h);
  }
  for (const m of s.summons) {
    s.byId.set(m.id, m);
    if (!m.dead && m.area === a) friends.insert(m);
  }
  for (const e of s.enemies) {
    s.byId.set(e.id, e);
    if (!e.dead && e.area === a) foes.insert(e);
  }
  for (const st of s.structures) {
    s.byId.set(st.id, st);
    if (!st.dead && st.area === a) foes.insert(st);
  }
}

export const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;

// --- statusi ---------------------------------------------------------------------------------------------

export function addStatus(s, u, id, dur, v = 0, src = null) {
  const def = s.rules.statuses[id];
  if (!def || u.dead || dur <= 0) return false;
  // bosovi i zgrade ne mogu da se omamljuju i vezuju (inace ih jedna magija drzi zauvek)
  if ((u.boss || u.type === 'structure') && (def.stun || def.root)) dur *= u.type === 'structure' ? 0 : 0.3;
  if (dur <= 0) return false;
  const cur = u.statuses.find(x => x.id === id);
  if (cur) {
    cur.t = Math.max(cur.t, dur);
    cur.v = Math.max(cur.v, v);
    if (src) cur.src = src;
  } else u.statuses.push({ id, t: dur, v, src, dotT: 0.5 });
  refreshFlags(s, u);
  return true;
}

export const hasStatus = (u, id) => u.statuses.some(x => x.id === id);

export function removeStatus(s, u, id) {
  const i = u.statuses.findIndex(x => x.id === id);
  if (i >= 0) {
    u.statuses.splice(i, 1);
    refreshFlags(s, u);
  }
}

// Zastavice iz statusa se racunaju jednom pri promeni, ne u svakom upitu.
export function refreshFlags(s, u) {
  let stun = false,
    root = false,
    silence = false,
    slow = 0,
    free = 1, // TD: koliko brzine ostaje kad se razlicita usporenja nadovezuju
    miss = 0,
    vuln = 0,
    armor = 0;
  for (const st of u.statuses) {
    const d = s.rules.statuses[st.id];
    if (d.stun) stun = true;
    if (d.root) root = true;
    if (d.silence) silence = true;
    if (d.slow) ((slow = Math.max(slow, st.v || d.slow)), (free *= 1 - (st.v || d.slow)));
    if (d.miss) miss = Math.max(miss, d.miss);
    if (d.vuln) vuln += d.vuln;
    if (d.armor) armor += d.armor;
  }
  u.stun = stun;
  u.root = root;
  u.silence = silence;
  const cap = u.side === 1 ? s.rules.slowCap : null;
  // bos se usporava do nesto vise od pola granice, da ostane opasan
  u.slow = cap ? Math.min(u.boss ? cap * 0.6 : cap, 1 - free) : Math.min(0.9, slow);
  u.miss = miss;
  u.vuln = vuln;
  u.armorMod = armor;
}

export function tickStatuses(s, u, dt) {
  if (u.statuses.length) {
    let changed = false;
    for (let i = u.statuses.length - 1; i >= 0; i--) {
      const st = u.statuses[i],
        d = s.rules.statuses[st.id];
      if (d.dot && st.v > 0) {
        st.dotT -= dt;
        if (st.dotT <= 1e-6) {
          st.dotT += 0.5;
          damage(s, st.src, u, st.v * 0.5, { dot: true });
          if (u.dead) return;
        }
      }
      st.t -= dt;
      if (st.t <= 1e-6) {
        u.statuses.splice(i, 1);
        changed = true;
      }
    }
    if (changed) refreshFlags(s, u);
  }
  if (u.buffs.length) for (let i = u.buffs.length - 1; i >= 0; i--) if ((u.buffs[i].t -= dt) <= 0) u.buffs.splice(i, 1);
  if (u.shieldT > 0 && (u.shieldT -= dt) <= 0) u.shield = 0;
}

export function buffSum(u, stat) {
  let v = 0;
  for (const b of u.buffs) if (b.stat === stat) v += b.v;
  return v;
}

// --- steta, lecenje, smrt -----------------------------------------------------------------------------

export const armorMult = a => {
  const x = Math.max(-10, a);
  return 1 / (1 + 0.05 * x);
};

// Ko dobija zaslugu: prizvani i projektili rade za svog vlasnika.
export const creditOf = src => (src ? src.owner || src : null);

export function damage(s, src, u, amount, opts = {}) {
  if (!u || u.dead || !(amount > 0)) return 0;
  if (u.immune) {
    if (!opts.dot) emit(s, { e: 'hit', id: u.id, x: u.x, z: u.z, n: 0, immune: true });
    return 0;
  }
  // pure: tacna steta (kazna mehanike bosa je deo maksimalnog zivota), bez oklopa i modifikatora tezine
  let amt = opts.pure ? amount : amount * (1 + (u.vuln || 0)) * armorMult((u.armor || 0) + (u.armorMod || 0));
  if (!opts.pure && u.guard && s.hooks.guard) amt *= s.hooks.guard(s, src, u); // dvostruki stit TD bosova (td-towers.js)
  if (!opts.pure && u.side === 0) amt *= s.mods.dmgTaken || 1;
  // lekcija: prvi smrtonosni udarac jedne mehanike/magije bosa junak prezivi sa 1 zivota (uci caku)
  if (opts.lesson && u.type === 'hero' && amt >= u.hp + (u.shield || 0)) {
    u.learned ??= new Set();
    if (!u.learned.has(opts.lesson)) {
      u.learned.add(opts.lesson);
      amt = Math.max(0, u.hp - 1 + (u.shield || 0));
      emit(s, { e: 'boss', kind: 'lesson', id: u.id, key: opts.lesson, x: u.x, z: u.z });
    }
  }
  if (u.shield > 0) {
    const a = Math.min(u.shield, amt);
    u.shield -= a;
    amt -= a;
  }
  amt = Math.min(amt, u.hp);
  u.hp -= amt;
  if (s.tele && u.type === 'hero' && s.hooks.teleTaken) s.hooks.teleTaken(s, s.tele, u, amt); // kombo.js
  const c = creditOf(src);
  if (c && c.type === 'hero') {
    c.dmgDone += amt;
    if (u.dmgBy) u.dmgBy[c.id] = (u.dmgBy[c.id] || 0) + amt;
  }
  if (!opts.dot || amt >= 1)
    emit(s, { e: 'hit', id: u.id, x: u.x, z: u.z, n: Math.round(amt), src: src ? src.id : 0, combo: opts.combo || 0 });
  if (u.hp <= 0.001) kill(s, u, src);
  else if (u.type === 'hero' && amt > 0 && !opts.dot && s.hooks.passive) s.hooks.passive(s, u, 'damaged', src);
  return amt;
}

export function heal(s, src, u, amount) {
  if (!u || u.dead || !(amount > 0)) return 0;
  const a = Math.min(amount * (s.mods.heal ?? 1), u.maxHp - u.hp);
  if (a <= 0) return 0;
  u.hp += a;
  emit(s, { e: 'heal', id: u.id, x: u.x, z: u.z, n: Math.round(a) });
  return a;
}

export function kill(s, u, src) {
  if (u.dead) return;
  u.dead = true;
  u.hp = 0;
  u.deadT = 0;
  u.statuses.length = 0;
  refreshFlags(s, u);
  setAnim(u, 'death');
  const killer = creditOf(src);
  emit(s, { e: 'kill', id: u.id, kind: u.kind, x: u.x, z: u.z, by: killer ? killer.id : 0, boss: !!u.boss });
  s.hooks.onKill(s, u, killer);
  if (killer && killer.type === 'hero' && killer.side !== u.side && s.hooks.passive)
    s.hooks.passive(s, killer, 'kill', u);
}
