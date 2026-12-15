// Snimci za telefone u prikazu B (docs/ENGINE.md 7.8, docs/KONTROLE.md): okolina junaka igraca iz stanja simulacije,
// najvise `hz` puta u sekundi po telefonu, ograniceno na `budget` bajtova (najblizi prvi). CISTO: testira se u node-u.
// main.js samo zove forPlayer(s, id, now) za telefone koji su javili { k: 'mode', v: 'B' } i salje poruku.
import { encodeSnap, createStringTable, FLAG, HZ, VIEW_DEFAULT, radiusFor, budgetFor } from '../engine/net/snapshot.js';

const STRUCT_MODEL = { barracks: 'barracks', iceTower: 'icetower' }; // isto kao draw.js

// oznaka oblika upozorenja u modelu zone (STR_RE: slova, cifre, crtica)
export function tgModel(tg) {
  if (tg.shape === 'cone') return `tg-k-${Math.round(tg.angle ?? 90)}`;
  if (tg.shape === 'line') return `tg-l-${Math.round((tg.w ?? 1) * 10)}`;
  return 'tg-c';
}

export function createSnapshotter({ content = null, hz = HZ } = {}) {
  const matches = new WeakMap(); // stanje simulacije -> { m, table }
  const per = new Map(); // id igraca -> { m, known, last, seq }
  let nextMatch = 1;
  const stats = { sent: 0, bytes: 0, max: 0, ents: 0 };
  const has = id => !!content?.model?.(id);

  const matchOf = s => {
    let m = matches.get(s);
    if (!m) matches.set(s, (m = { m: nextMatch++, table: createStringTable() }));
    return m;
  };

  // model junaka: preobrazen ima svoj model (kad postoji u sadrzaju), kao u draw.js
  const heroModel = h => {
    if (!h.transformed) return h.model;
    const t = h.def?.transform?.model ?? `${h.model}-t`;
    return !content || has(t) ? t : h.model;
  };

  // svi entiteti u oblasti tima sa kljucem vaznosti (manji = vazniji)
  function gather(s, me, radius) {
    const out = [],
      area = s.area ?? 'main',
      R2 = radius * radius;
    const here = e => (e.area ?? 'main') === area;
    const d2 = e => (e.x - me.x) ** 2 + (e.z - me.z) ** 2;
    const lock = me.target ?? null;
    const push = (e, key, ent) => out.push({ key, ent });
    for (const h of s.heroes ?? []) {
      if (!here(h) || (h.dead && (h.animT ?? 0) > 1.2)) continue;
      const d = d2(h),
        mine = h === me;
      if (!mine && d > R2 * 2.25) continue;
      push(h, mine ? -3 : Math.sqrt(d) * 0.5 - 1, {
        id: h.id,
        type: 'hero',
        model: heroModel(h),
        x: h.x,
        z: h.z,
        face: h.face,
        anim: h.anim,
        animT: h.animT,
        hp: h.maxHp > 0 ? h.hp / h.maxHp : 1,
        flags: (h.dead ? FLAG.dead : 0) | (h.transformed ? FLAG.transformed : 0) | (mine ? FLAG.me : 0),
        ex: h.color,
      });
    }
    const unit = (u, type) => {
      if (!here(u)) return;
      const d = d2(u),
        tg = lock !== null && u.id === lock;
      if (!tg && d > R2) return;
      const big = u.boss || u.elite;
      push(u, tg ? -2 : Math.sqrt(d) * (big ? 0.6 : 1), {
        id: u.id,
        type,
        model: u.model ?? u.kind,
        x: u.x,
        z: u.z,
        face: u.face,
        anim: u.anim,
        animT: u.animT,
        hp: u.maxHp > 0 ? Math.max(0, u.hp) / u.maxHp : 1,
        flags:
          (u.dead ? FLAG.dead : 0) |
          (u.boss ? FLAG.boss : 0) |
          (u.elite ? FLAG.elite : 0) |
          (u.fly ? FLAG.fly : 0) |
          (tg ? FLAG.target : 0) |
          (u.td?.stray ? FLAG.stray : 0) |
          (u.side === 1 ? FLAG.foe : 0),
        ex: Math.round((u.r ?? 0.4) * 100),
      });
    };
    for (const e of s.enemies ?? []) unit(e, 'enemy');
    for (const m of s.summons ?? []) unit(m, 'summon');
    for (const st of s.structures ?? []) {
      const gate = st.kind === 'gate'; // kapija zamka (ENGINE.md 7.10): srusena se i dalje crta (otvor)
      if (!here(st) || (st.dead && !gate)) continue;
      const d = d2(st),
        tg = lock !== null && st.id === lock;
      if (!tg && d > (radius + 6) ** 2) continue;
      push(st, tg ? -2 : Math.sqrt(d) * 0.7, {
        id: st.id,
        type: 'structure',
        model: STRUCT_MODEL[st.kind] ?? st.model ?? st.kind,
        x: st.x,
        z: st.z,
        face: st.rot ?? st.face ?? 0,
        anim: st.anim ?? 'idle',
        animT: st.animT ?? (s.t ?? 0) % 600,
        hp: st.maxHp > 0 ? Math.max(0, st.hp) / st.maxHp : 1,
        flags: (st.side === 0 ? 0 : FLAG.foe) | (tg ? FLAG.target : 0) | (st.dead || st.hp <= 0 ? FLAG.dead : 0),
        ex: Math.round((st.r ?? 1) * 100),
      });
    }
    // kule igraca (TD rezim): nasa strana, model po nivou
    for (const t of s.td?.towers ?? []) {
      const d = d2(t);
      if (d > (radius + 6) ** 2) continue;
      push(t, Math.sqrt(d) * 0.7, {
        id: t.uid,
        type: 'structure',
        model: t.model,
        x: t.x,
        z: t.z,
        face: 0,
        anim: t.anim ?? 'idle',
        animT: t.animT ?? 0,
        hp: Math.max(0, t.hp / t.maxHp),
        flags: t.broken ? FLAG.dead : 0,
        ex: Math.round((t.r ?? 1) * 100),
      });
    }
    for (const p of s.projectiles ?? []) {
      if (!here(p)) continue;
      const d = d2(p);
      if (d > R2) continue;
      push(p, Math.sqrt(d) + 2, {
        id: p.id,
        type: 'projectile',
        model: p.kind,
        x: p.x,
        z: p.z,
        face: p.dx || p.dz ? Math.atan2(p.dz, p.dx) : 0,
        anim: 'idle',
        animT: 0,
        hp: 1,
        flags: p.side === 1 ? FLAG.foe : 0,
        ex: 20,
      });
    }
    for (const z of s.zones ?? []) {
      if (!here(z)) continue;
      const d = d2(z);
      if (d > (radius + (z.r ?? 0)) ** 2) continue;
      // upozorenje odlozenog udara: model nosi oblik (tg-c krug, tg-k-<ugao> kupa, tg-l-<sirina x10> linija),
      // smer ide u `face`, a duzina linije u poluprecnik (telefon ga crta kao veliki ekran)
      const tg = z.tg;
      push(z, Math.max(0, Math.sqrt(d) - (z.r ?? 0)) + 1, {
        id: z.id,
        type: 'zone',
        model: tg ? tgModel(tg) : z.kind,
        x: z.x,
        z: z.z,
        face: tg ? Math.atan2(tg.dz, tg.dx) : 0,
        anim: 'idle',
        animT: 0,
        hp: z.dur > 0 ? Math.max(0, z.t / z.dur) : 1,
        flags: z.side === 1 ? FLAG.foe : 0,
        ex: Math.round((z.r ?? 1) * 10),
      });
    }
    out.sort((a, b) => a.key - b.key);
    return out.map(o => o.ent);
  }

  return {
    // poruka { k: 'snap', ... } za igraca `id` ili null (nije vreme, nema junaka)
    // zoom: koliko siroko telefon gleda (poruka { k: 'zoom' }); dalje = veci krug i budzet
    forPlayer(s, id, now, zoom = VIEW_DEFAULT) {
      const me = s?.players?.[id];
      if (!me) return null;
      const M = matchOf(s);
      let p = per.get(id);
      if (!p || p.m !== M.m) per.set(id, (p = { m: M.m, known: 0, last: -Infinity, seq: 0 }));
      if (now - p.last < 1000 / hz - 4) return null; // malo labavo: frejm od 16 ms ne sme da preskoci snimak
      p.last = now;
      p.seq++;
      const { msg, bytes, count, known } = encodeSnap({
        match: M.m,
        t: now,
        seq: p.seq,
        me: me.id,
        map: s.map?.id ?? '',
        ents: gather(s, me, radiusFor(zoom)),
        table: M.table,
        known: p.known,
        budget: budgetFor(zoom),
      });
      p.known = known;
      stats.sent++;
      stats.bytes += bytes;
      stats.max = Math.max(stats.max, bytes);
      stats.ents = count;
      return msg;
    },
    // telefon je (ponovo) usao u B ili mu fale niske: sledeci snimak salje celu tabelu
    reset(id) {
      per.delete(id);
    },
    stats: () => ({ ...stats, avg: stats.sent ? Math.round(stats.bytes / stats.sent) : 0 }),
  };
}
