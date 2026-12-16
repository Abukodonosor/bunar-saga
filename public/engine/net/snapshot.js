// Snimci sveta za telefon u prikazu B (igra na telefonu): domacin salje samo okolinu junaka igraca, kvantizovano i
// ograniceno po velicini; telefon ih cuva u baferu i crta ~100 ms iza, glatko izmedju dva snimka. CISTO (bez DOM-a).
//
// Poruka (JSON, ravan niz da bude mala):
//   { k: 'snap', m: partija, t: vreme domacina (ms), q: redni broj, me: id mog junaka, mp: mapa (indeks niske),
//     s0?: prvi novi indeks u tabeli niski, sd?: [nove niske...], e: [ENTITET × STRIDE] }
// Entitet (STRIDE = 11 celih brojeva):
//   id, vrsta (TYPE), model (niska), x·16, z·16, smer (0..255), animacija (niska), animT (stotinke), zivot (0..100),
//   zastavice (FLAG), dodatak (junak: boja kao niska; jedinica/zgrada: poluprecnik·100; zona: poluprecnik·10)
// Tabela niski (modeli, animacije, boje, mapa) je po partiji: svaka niska se salje jednom, posle samo indeks.

import { TEMPO } from '../sim/tempo.js'; // animT je u sekundama igre, a predvidjanje izmedju snimaka u pravom vremenu

export const STRIDE = 11;
export const POS = 16; // 1/16 polja: dovoljno glatko, a i mapa od 4096 polja staje u 16 bita
export const ANG = 256;
export const BUDGET = 8000; // bajtova po snimku (JSON), najblizi entiteti prvi
export const RADIUS = 24; // polja oko junaka (telefon vidi ~20 polja u sirinu)
export const HZ = 12;
// Sirina pogleda telefona u prikazu B, kao mnozilac nekadasnjeg pogleda od 19 polja (phone/zoom.js je racuna iz zuma i
// mape). Dalji pogled trazi sire snimke. Budzet raste sporije od povrsine, jer najblizi entiteti idu prvi; osam telefona
// na najdaljem pogledu i dalje staje u propusni opseg sobe (server.cjs, ROOM_BW).
export const ZOOM_MIN = 0.9;
export const ZOOM_MAX = 3.6;
export const VIEW_DEFAULT = 1.3; // telefon koji jos nije javio zum gleda ovoliko (podrazumevani pogled opsade)
const zoomOf = z =>
  typeof z === 'number' && Number.isFinite(z) ? Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z)) : VIEW_DEFAULT;
export const radiusFor = z => Math.max(RADIUS, Math.round(15 * zoomOf(z) + 7));
export const budgetFor = z => Math.round(BUDGET * Math.min(1.35, Math.max(1, 0.75 + 0.25 * zoomOf(z))));
export const MAX_ENTS = 600;
export const MAX_STRINGS = 512;

export const TYPE = Object.freeze({ hero: 0, enemy: 1, summon: 2, structure: 3, projectile: 4, zone: 5 });
export const TYPES = ['hero', 'enemy', 'summon', 'structure', 'projectile', 'zone'];
export const FLAG = Object.freeze({
  dead: 1,
  boss: 2,
  elite: 4,
  fly: 8,
  transformed: 16,
  target: 32, // moja zakljucana meta
  me: 64,
  foe: 128, // strana neprijatelja
  stray: 256, // TD: lutalica van koridora (oznaka iznad glave)
});

const TAU = Math.PI * 2;
const STR_RE = /^[A-Za-z0-9_.#-]{0,40}$/;
const isNum = v => typeof v === 'number' && Number.isFinite(v);
const clampInt = (v, lo, hi) => (isNum(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : lo);

export const quantAngle = a => (isNum(a) ? ((Math.round((a / TAU) * ANG) % ANG) + ANG) % ANG : 0);
export const unquantAngle = q => (q / ANG) * TAU;

// ---------------- tabela niski (domacin: raste tokom partije; telefon: kopija koja stize u delovima)

export function createStringTable() {
  const list = [''],
    idx = new Map([['', 0]]);
  return {
    list,
    // indeks niske; nova niska se dodaje na kraj (losa ili predugacka postaje '')
    id(str) {
      const s = typeof str === 'string' && STR_RE.test(str) ? str : '';
      let i = idx.get(s);
      if (i === undefined) {
        if (list.length >= MAX_STRINGS) return 0;
        i = list.length;
        list.push(s);
        idx.set(s, i);
      }
      return i;
    },
  };
}

// duzina broja u JSON-u (bez razmaka): za tacno brojanje bajtova bez JSON.stringify po entitetu
const numLen = v => String(v).length;

// Entitet za kodiranje: { id, type: 'hero'|..., model, x, z, face, anim, animT, hp (0..1), flags, ex }
// ex je broj (poluprecnik) ili niska (boja junaka); tabela pretvara nisku u indeks.
function entInts(e, table) {
  const ex = typeof e.ex === 'string' ? table.id(e.ex) : clampInt(e.ex ?? 0, 0, 65535);
  return [
    clampInt(e.id, 0, 2 ** 31),
    TYPE[e.type] ?? TYPE.enemy,
    table.id(e.model ?? ''),
    clampInt(e.x * POS, 0, 65535 * 4),
    clampInt(e.z * POS, 0, 65535 * 4),
    quantAngle(e.face ?? 0),
    table.id(e.anim ?? 'idle'),
    clampInt((e.animT ?? 0) * 100, 0, 65535),
    clampInt((e.hp ?? 1) * 100, 0, 100),
    clampInt(e.flags ?? 0, 0, 511),
    ex,
  ];
}

// Kodira snimak. ents su vec poredjani po vaznosti (najblizi prvi); staje se kad bi poruka presla budzet.
// known = koliko niski tabele telefon vec ima (posle ovog snimka ima table.list.length).
// Vraca { msg, bytes, count, known }.
export function encodeSnap({ match = 0, t = 0, seq = 0, me = 0, map = '', ents = [], table, known = 0, budget }) {
  const max = budget ?? BUDGET;
  const mp = table.id(map);
  const head = { k: 'snap', m: match, t: Math.round(t), q: seq, me, mp };
  // {"k":"snap","m":..,"t":..,"q":..,"me":..,"mp":..,"e":[]} + mesto za "s0":..,"sd":[..]
  let bytes = JSON.stringify({ ...head, e: [] }).length + 16 + numLen(known);
  const strCost = from => {
    let n = 0;
    for (let i = from; i < table.list.length; i++) n += table.list[i].length + 3; // "..",
    return n;
  };
  let strBytes = strCost(known);
  const e = [];
  let count = 0;
  for (const ent of ents) {
    if (count >= MAX_ENTS) break;
    const before = table.list.length;
    const ints = entInts(ent, table);
    const addStr = strCost(before);
    let cost = 0;
    for (const v of ints) cost += numLen(v) + 1;
    if (bytes + strBytes + addStr + cost > max) {
      if (count > 0) break; // budzet je pun (prvi entitet - moj junak - ide uvek)
    }
    strBytes += addStr;
    bytes += cost;
    e.push(...ints);
    count++;
  }
  const msg = { ...head, e };
  if (table.list.length > known) {
    msg.s0 = known;
    msg.sd = table.list.slice(known);
  }
  const out = JSON.stringify(msg).length;
  return { msg, bytes: out, count, known: table.list.length };
}

// ---------------- telefon: provera i dekodiranje

// Tabela niski na telefonu: { match, list }. Vraca { frame } ili { gap: true } (fale niske: trazi ponovo) ili null.
export function createClientTable() {
  return { match: null, list: [''] };
}

export function decodeSnap(d, table) {
  if (!d || typeof d !== 'object' || d.k !== 'snap' || !Array.isArray(d.e)) return null;
  if (!Number.isInteger(d.m) || !isNum(d.t)) return null;
  if (table.match !== d.m) {
    table.match = d.m;
    table.list = [''];
  }
  if (Array.isArray(d.sd)) {
    const s0 = Number.isInteger(d.s0) ? d.s0 : -1;
    if (s0 < 0 || s0 > table.list.length) return { gap: true };
    table.list.length = s0; // sd od nule nosi i praznu nisku (indeks 0)
    for (const s of d.sd.slice(0, MAX_STRINGS - table.list.length))
      table.list.push(typeof s === 'string' && STR_RE.test(s) ? s : '');
  }
  const str = i => (Number.isInteger(i) && i >= 0 && i < table.list.length ? table.list[i] : null);
  const n = Math.min(MAX_ENTS, Math.floor(d.e.length / STRIDE));
  const ents = [];
  let missing = false;
  for (let k = 0; k < n; k++) {
    const o = k * STRIDE,
      a = d.e;
    if (!Number.isInteger(a[o])) continue;
    const ty = TYPES[a[o + 1]];
    if (!ty) continue;
    const model = str(a[o + 2]),
      anim = str(a[o + 6]);
    if (model === null || anim === null) missing = true;
    const flags = clampInt(a[o + 9], 0, 511);
    const ex = clampInt(a[o + 10], 0, 65535);
    ents.push({
      id: a[o],
      type: ty,
      model: model ?? '',
      x: clampInt(a[o + 3], 0, 65535 * 4) / POS,
      z: clampInt(a[o + 4], 0, 65535 * 4) / POS,
      face: unquantAngle(clampInt(a[o + 5], 0, ANG - 1)),
      anim: anim || 'idle',
      animT: clampInt(a[o + 7], 0, 65535) / 100,
      hp: clampInt(a[o + 8], 0, 100) / 100,
      flags,
      // junak: boja; ostali: poluprecnik (zona u desetinkama, jedinice u stotinkama)
      color: ty === 'hero' ? str(ex) || '#ffffff' : null,
      r: ty === 'zone' ? ex / 10 : ty === 'hero' ? 0.45 : ex / 100,
    });
  }
  if (missing) return { gap: true };
  return {
    frame: {
      match: d.m,
      t: d.t,
      seq: Number.isInteger(d.q) ? d.q : 0,
      me: Number.isInteger(d.me) ? d.me : null,
      map: str(d.mp) || '',
      ents,
    },
  };
}

// ---------------- telefon: interpolacija (crta se `delay` ms iza poslednjeg snimka)

const lerp = (a, b, k) => a + (b - a) * k;
export function lerpAngle(a, b, k) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return a + d * k;
}

// opts: delay (ms iza domacina), keep (koliko snimaka se cuva), extrap (najvise ms predvidjanja kad snimci kasne)
export function createInterp({ delay = 100, keep = 12, extrap = 200 } = {}) {
  let frames = [],
    offset = null; // vreme domacina - lokalno vreme (procena)

  function push(frame, localMs) {
    if (!frame) return false;
    const last = frames.at(-1);
    if (last && last.match !== frame.match) frames = [];
    else if (last && frame.t <= last.t) return false; // stari ili dupli snimak
    frames.push({ ...frame, byId: new Map(frame.ents.map(e => [e.id, e])) });
    if (frames.length > keep) frames.shift();
    // najmanje zakasneli snimak odredjuje sat; spor pad prati promene (telefon zaspao, mreza se smirila)
    const off = frame.t - localMs;
    offset = offset === null || off > offset ? off : offset + (off - offset) * 0.02;
    return true;
  }

  // a, b: isti entitet u snimku u trenutku ta i tb; k = polozaj izmedju njih
  function mix(a, b, k, rt, ta, tb) {
    if (!a) return { ...b };
    const sameAnim = a.anim === b.anim && b.animT >= a.animT;
    const useB = k >= 0.5;
    return {
      ...b,
      x: lerp(a.x, b.x, k),
      z: lerp(a.z, b.z, k),
      face: lerpAngle(a.face, b.face, k),
      hp: lerp(a.hp, b.hp, k),
      anim: sameAnim || useB ? b.anim : a.anim,
      animT: sameAnim
        ? lerp(a.animT, b.animT, k)
        : useB
          ? Math.max(0, b.animT - ((tb - rt) / 1000) * TEMPO)
          : a.animT + ((rt - ta) / 1000) * TEMPO,
    };
  }

  // stanje za crtanje u lokalnom trenutku nowMs: { t, me, map, ents } ili null dok nema snimaka
  function sample(nowMs) {
    if (!frames.length) return null;
    const rt = nowMs + offset - delay;
    const last = frames.at(-1);
    let a = null,
      b = null;
    for (let i = frames.length - 1; i >= 0; i--)
      if (frames[i].t <= rt) {
        a = frames[i];
        b = frames[i + 1] ?? null;
        break;
      }
    if (!a) {
      // jos nismo stigli do prvog snimka (tek je stigao): prikazi najstariji kakav jeste
      const f = frames[0];
      return { t: f.t, me: f.me, map: f.map, ents: f.ents.map(e => ({ ...e })) };
    }
    if (!b) {
      // snimci kasne: kratko predvidi kretanje iz poslednja dva, pa stani
      const prev = frames.at(-2);
      const ahead = Math.min(extrap, rt - last.t);
      const dt = prev ? last.t - prev.t : 0;
      const ents = last.ents.map(e => {
        const p = prev?.byId.get(e.id);
        if (!p || dt <= 0 || ahead <= 0 || e.flags & FLAG.dead) return { ...e };
        const k = ahead / dt;
        return { ...e, x: e.x + (e.x - p.x) * k, z: e.z + (e.z - p.z) * k, animT: e.animT + (ahead / 1000) * TEMPO };
      });
      return { t: rt, me: last.me, map: last.map, ents };
    }
    const k = (rt - a.t) / Math.max(1, b.t - a.t);
    const ents = [];
    for (const e of b.ents) ents.push(mix(a.byId.get(e.id), e, k, rt, a.t, b.t));
    // entitet koji je nestao iz novijeg snimka (otisao van kruga ili van budzeta) ostaje jos ovaj korak
    for (const e of a.ents) if (!b.byId.has(e.id)) ents.push({ ...e, stale: true });
    return { t: rt, me: b.me, map: b.map, ents };
  }

  return {
    push,
    sample,
    clear() {
      frames = [];
      offset = null;
    },
    get size() {
      return frames.length;
    },
    get offset() {
      return offset;
    },
  };
}
