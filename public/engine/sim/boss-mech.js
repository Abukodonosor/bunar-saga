// Biblioteka mehanika bosova (docs/BOSOVI.md): ponovo upotrebljivi delovi koje boss kombinuje po fazama, kao
// efekti magije u podacima (content/bosses). CISTO i deterministicki (s.rng, stalan redosled junaka).
//
//   alert  { text, t }                      veliki natpis i zvuk („POMERI SE!"), vibracija na telefonu
//   spread { pct, radius, t }               marker na svakom junaku; na kraju svaki eksplodira u krugu: sam junak
//                                           primi pct maks. zivota, svaki komsija u krugu dodaje jos jedan udarac
//   stack  { pct, radius, t }               marker na jednom junaku; steta pct * broj junaka se DELI na sve u krugu
//   orbs   { color, t, count, share, pct }  boss sija bojom; na podu kugle iste boje; ko pokupi kuglu (i ko stoji
//                                           do `share` polja od nekog sa kuglom) je zasticen, ostali na kraju
//                                           primaju pct maks. zivota (vise od 1 = smrtonosno)
//   safe   { count, radius, t, pct }        sigurni krugovi na podu; ko na kraju nije u nekom, prima pct
//
// Svaka mehanika najavi se natpisom (alert), ima marker (zona koja se crta i na telefonu) i vreme >= MIN_T.
// Smrtonosna kazna je kazna za neispostovanu mehaniku; prvi put je junak prezivi sa 1 zivota (lekcija).
import { damage, emit, dist2 } from './units.js';
import { markZone } from './effects.js';

export const MIN_T = 2; // najkrace vreme da se mehanika ispostuje (s); test proverava podatke
export const MECHS = ['alert', 'spread', 'stack', 'orbs', 'safe'];
const PICK_R = 1.3; // ovoliko blizu kugle = pokupljena

const heroesIn = (s, area) => s.heroes.filter(h => !h.dead && (h.area ?? 'main') === area);
const playersIn = (s, area) => Math.max(1, heroesIn(s, area).length);

// broj iz podataka koji raste sa brojem igraca i tezinom: broj | { base, perPlayer, hard: [tezina, dodatak] }
export function scaled(v, players, difficulty = 1) {
  if (typeof v === 'number') return v;
  if (!v || typeof v !== 'object') return 0;
  let n = (v.base ?? 0) + (v.perPlayer ?? 0) * players;
  for (const [from, add] of v.hard ?? []) if (difficulty >= from) n += add;
  return Math.max(v.min ?? 1, Math.round(n));
}

export const REACH = 8; // kugle i krugovi su do ovoliko polja od sredista junaka: stigne i spor junak za MIN_T
// tacka do REACH od sredista junaka (u areni), dalje od bosa bar `away`: dostupna svima na vreme
function spot(s, boss, away = 4) {
  const list = heroesIn(s, boss.area ?? 'main'),
    cx = list.length ? list.reduce((a, h) => a + h.x, 0) / list.length : boss.x,
    cz = list.length ? list.reduce((a, h) => a + h.z, 0) / list.length : boss.z,
    ar = s.areaRect;
  for (let k = 0; k < 40; k++) {
    const a = s.rng.next() * Math.PI * 2,
      r = 2 + s.rng.next() * (REACH - 2),
      x = cx + Math.cos(a) * r,
      z = cz + Math.sin(a) * r;
    if (ar && (x < ar[0] + 1.5 || z < ar[1] + 1.5 || x > ar[0] + ar[2] - 1.5 || z > ar[1] + ar[3] - 1.5)) continue;
    if ((x - boss.x) ** 2 + (z - boss.z) ** 2 < away * away) continue;
    if (s.nav.walkable(x, z)) return { x, z };
  }
  return { x: cx, z: cz };
}
// mehanike vaze samo u areni ili sobi (bos koji hoda stazom, npr. u Odbrani kulama, ostaje kakav je bio)
export const inArena = boss => (boss.area ?? 'main') !== 'main';

const alertOf = (s, boss, text, t) => {
  boss.alert = { text, until: (s.t ?? 0) + t }; // i telefonu kroz pogled (bossesView)
  emit(s, { e: 'boss', kind: 'alert', id: boss.id, boss: boss.kind, text, t, x: boss.x, z: boss.z });
};

// prva upotreba magije ili ulazak: kratko objasnjenje mehanike (natpis na velikom ekranu i telefonu)
export function hintOnce(s, boss, key, text) {
  if (!text) return;
  boss.hinted ??= new Set();
  if (boss.hinted.has(key)) return;
  boss.hinted.add(key);
  boss.hint = { text, until: (s.t ?? 0) + 6 }; // telefon cita objasnjenje iz pogleda
  emit(s, { e: 'boss', kind: 'hint', id: boss.id, boss: boss.kind, text, x: boss.x, z: boss.z });
}

// Pocetak mehanike (efekat magije). ctx: kontekst bacanja (caster = boss, ability = id magije).
export function startMech(s, ctx, eff) {
  const boss = ctx.caster,
    area = boss.area ?? 'main',
    t = Math.max(MIN_T, eff.t ?? MIN_T),
    key = `${ctx.ability ?? 'boss'}:${eff.type}`;
  if (eff.type === 'alert') return alertOf(s, boss, eff.text ?? 'move', eff.t ?? 2);
  if (!inArena(boss)) return;
  // jedna mehanika u isto vreme: dve sa suprotnim zahtevima (krug i kugla) bile bi nepostene; nova se odlaze
  if ((s.mechs ?? []).some(m => m.boss === boss && !m.done)) {
    (boss.mechQueue ??= []).push({ ctx, eff });
    return;
  }
  hintOnce(s, boss, ctx.ability ?? eff.type, eff.hint);
  const players = playersIn(s, area),
    diff = s.difficulty ?? 1;
  const m = { type: eff.type, boss, area, t, key, pct: eff.pct ?? 0.4, r: eff.radius ?? 3, zones: [] };
  if (eff.type === 'spread') {
    m.ids = heroesIn(s, area).map(h => h.id);
    for (const id of m.ids) m.zones.push(markZone(s, boss, { model: 'tg-spread', r: m.r, t, follow: id }));
    alertOf(s, boss, eff.text ?? 'spread', t);
  } else if (eff.type === 'stack') {
    // marker na junaku najdaljem od bosa (deterministicki): ostali moraju da dodju do njega
    const list = heroesIn(s, area);
    if (!list.length) return;
    const far = list.reduce((a, b) => (dist2(b, boss) > dist2(a, boss) ? b : a));
    m.ids = [far.id];
    m.zones.push(markZone(s, boss, { model: 'tg-stack', r: m.r, t, follow: far.id }));
    alertOf(s, boss, eff.text ?? 'stack', t);
  } else if (eff.type === 'orbs') {
    m.color = eff.color ?? 'blue';
    m.share = eff.share ?? 0;
    const n = scaled(eff.count ?? { perPlayer: 1 }, players, diff);
    for (let k = 0; k < n; k++) {
      const p = spot(s, boss, 5);
      m.zones.push(markZone(s, boss, { model: `orb-${m.color}`, r: 0.9, t, x: p.x, z: p.z }));
    }
    m.held = new Set();
    boss.glow = { color: m.color, until: (s.t ?? 0) + t };
    alertOf(s, boss, eff.text ?? `orb-${m.color}`, t);
  } else if (eff.type === 'safe') {
    const n = scaled(eff.count ?? { base: 1, perPlayer: 0.5 }, players, diff);
    for (let k = 0; k < n; k++) {
      const p = spot(s, boss, 4);
      m.zones.push(markZone(s, boss, { model: 'safe', r: m.r, t, x: p.x, z: p.z }));
    }
    alertOf(s, boss, eff.text ?? 'safe', t);
  }
  (s.mechs ??= []).push(m);
}

const within = (a, b, r) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 <= r * r;
// kazna: deo maksimalnog zivota; prvi put smrtonosna kazna za ovu mehaniku ostavlja 1 zivota (lekcija)
const punish = (s, m, h, pct) => damage(s, m.boss, h, h.maxHp * pct, { lesson: m.key, pure: true, mech: m.type });

export function tickMechs(s, dt) {
  const done = [],
    waiting = (s.mechWaiting ??= new Set()); // bosovi sa odlozenom mehanikom (stanje partije, redom ubacivanja)
  if (!s.mechs?.length && !waiting.size) return;
  for (const m of s.mechs ?? []) {
    m.t -= dt;
    // markeri prate junake
    for (const zn of m.zones)
      if (zn.stick !== undefined) {
        const h = s.byId.get(zn.stick);
        if (h && !h.dead) ((zn.x = h.x), (zn.z = h.z));
      }
    if (m.type === 'orbs')
      for (const zn of m.zones) {
        if (zn.taken) continue;
        const h = heroesIn(s, m.area).find(q => !m.held.has(q.id) && within(q, zn, PICK_R));
        if (!h) continue;
        zn.taken = true;
        zn.t = 0; // kugla nestaje
        m.held.add(h.id);
        h.aura = { color: m.color, until: (s.t ?? 0) + m.t + 1 };
        emit(s, { e: 'boss', kind: 'orb', id: h.id, color: m.color, x: h.x, z: h.z });
      }
    if (m.t > 0) continue;
    m.done = true;
    done.push(m);
    if (m.boss.dead) continue;
    const list = heroesIn(s, m.area);
    if (m.type === 'spread') {
      const marked = list.filter(h => m.ids.includes(h.id));
      for (const h of list) {
        const hits = marked.filter(o => within(o, h, m.r)).length;
        if (hits) punish(s, m, h, m.pct * hits);
      }
    } else if (m.type === 'stack') {
      const c = s.byId.get(m.ids[0]);
      if (c && !c.dead) {
        const group = list.filter(h => within(h, c, m.r));
        for (const h of group) punish(s, m, h, (m.pct * playersIn(s, m.area)) / group.length);
      }
    } else if (m.type === 'orbs') {
      const holders = list.filter(h => m.held.has(h.id));
      for (const h of list) if (!m.held.has(h.id) && !holders.some(o => within(o, h, m.share))) punish(s, m, h, m.pct);
      for (const h of holders) h.aura = null;
      emit(s, { e: 'boss', kind: 'blast', id: m.boss.id, color: m.color, x: m.boss.x, z: m.boss.z });
    } else if (m.type === 'safe') {
      const circles = m.zones;
      for (const h of list) if (!circles.some(zn => within(h, zn, m.r))) punish(s, m, h, m.pct);
      emit(s, { e: 'boss', kind: 'blast', id: m.boss.id, color: 'red', x: m.boss.x, z: m.boss.z });
    }
  }
  s.mechs = (s.mechs ?? []).filter(m => !m.done);
  // odlozena mehanika krece kad bos vise nema aktivnu (posle kratkog predaha od 1,5 s)
  for (const m of done) {
    const q = m.boss.mechQueue;
    if (q?.length && !m.boss.dead) {
      m.boss.mechWait = (s.t ?? 0) + 1.5;
      waiting.add(m.boss);
    }
  }
  for (const b of waiting) {
    if (b.dead || !b.mechQueue?.length) {
      waiting.delete(b);
      continue;
    }
    if ((s.t ?? 0) < b.mechWait || s.mechs.some(m => m.boss === b)) continue;
    const { ctx, eff } = b.mechQueue.shift();
    if (!b.mechQueue.length) waiting.delete(b);
    startMech(s, ctx, eff);
  }
}

// Pogled za bota i telefon: sta se upravo trazi od junaka (za taktiku i strelicu ka kugli)
export function mechView(s, h) {
  const out = [];
  for (const m of s.mechs ?? []) {
    if ((h.area ?? 'main') !== m.area) continue;
    if (m.type === 'orbs')
      out.push({
        type: 'orbs',
        t: m.t,
        color: m.color,
        held: m.held.has(h.id),
        orbs: m.zones.filter(z => !z.taken).map(z => ({ x: z.x, z: z.z })),
        holders: [...m.held]
          .map(id => s.byId.get(id))
          .filter(Boolean)
          .map(o => ({ x: o.x, z: o.z })),
        share: m.share,
      });
    else if (m.type === 'safe') out.push({ type: 'safe', t: m.t, r: m.r, at: m.zones.map(z => ({ x: z.x, z: z.z })) });
    else if (m.type === 'spread')
      out.push({
        type: 'spread',
        t: m.t,
        r: m.r,
        others: m.ids
          .filter(id => id !== h.id)
          .map(id => s.byId.get(id))
          .filter(o => o && !o.dead)
          .map(o => ({ x: o.x, z: o.z })),
      });
    else if (m.type === 'stack') {
      const c = s.byId.get(m.ids[0]);
      if (c) out.push({ type: 'stack', t: m.t, r: m.r, at: { x: c.x, z: c.z }, me: c === h });
    }
  }
  return out;
}

// Taktika za bota (i test „takticki bot"): tacka u koju junak mora sada, ili null. Redom po vaznosti: kugla (ili
// stati uz onog ko je ima), siguran krug, lanac (uz oznacenog), rasirivanje (dalje od suseda), pa izlazak iz
// upozorenja na tlu (odlozen udar bosa).
export function bossTactic(s, h) {
  const d = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
  const nearest = list => list.reduce((a, b) => (!a || d(b, h) < d(a, h) ? b : a), null);
  const ms = mechView(s, h);
  for (const m of ms) {
    if (m.type === 'orbs' && !m.held) {
      const orb = nearest(m.orbs),
        mate = m.share > 0 ? nearest(m.holders) : null;
      if (mate && (!orb || d(mate, h) < d(orb, h))) return d(mate, h) > m.share - 0.7 ? mate : null;
      if (orb) return orb;
    }
  }
  for (const m of ms)
    if (m.type === 'safe') {
      const c = nearest(m.at);
      if (c && d(c, h) > m.r - 0.7) return c;
    }
  for (const m of ms) if (m.type === 'stack' && !m.me && d(m.at, h) > m.r - 0.8) return m.at;
  for (const m of ms)
    if (m.type === 'spread') {
      const o = nearest(m.others);
      if (o && d(o, h) < m.r + 0.6) {
        const l = d(o, h) || 1;
        return { x: h.x + ((h.x - o.x) / l) * 3, z: h.z + ((h.z - o.z) / l) * 3 };
      }
    }
  // odlozen udar (upozorenje na tlu): izadji iz kruga ili kupe (dalje od centra), iz linije bocno
  for (const zn of s.zones) {
    if (!zn.tg || zn.area !== (h.area ?? 'main') || zn.side === h.side) continue;
    const vx = h.x - zn.x,
      vz = h.z - zn.z,
      l = Math.hypot(vx, vz) || 1,
      { shape, dx = 1, dz = 0 } = zn.tg;
    if (shape === 'circle' || shape === 'cone') {
      const r = zn.r + 1;
      const inCone =
        shape !== 'cone' || (vx * dx + vz * dz) / l >= Math.cos((((zn.tg.angle ?? 90) / 2 + 15) * Math.PI) / 180);
      if (l < r && inCone) return { x: zn.x + (vx / l) * (r + 0.5), z: zn.z + (vz / l) * (r + 0.5) };
    } else if (shape === 'line') {
      const along = vx * dx + vz * dz,
        side = vx * dz - vz * dx,
        half = (zn.tg.w ?? 2) / 2 + 1;
      if (along >= -1 && along <= (zn.tg.len ?? 6) + 1 && Math.abs(side) < half) {
        const sgn = side >= 0 ? 1 : -1;
        return { x: h.x + dz * sgn * (half + 0.5), z: h.z - dx * sgn * (half + 0.5) };
      }
    }
  }
  return null;
}
