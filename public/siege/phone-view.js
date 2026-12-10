// Prevod pogleda simulacije (viewFor) u poruku `view` koju telefon prikazuje (docs/KONTROLE.md, odeljak 5).
// CISTO: testira se u node-u. Simulacija i telefon su pravljeni odvojeno; ovaj sloj je jedino mesto gde se njihovi
// oblici sreću, pa promena na jednoj strani menja samo ovaj fajl.
const Q = 255;
const up = (q, size) => Math.round((q * Q) / Math.max(1, size - 1)); // mreza simulacije (64) -> 0..255
const flat = (list, size) => list.flatMap(p => [up(p[0], size), up(p[1], size)]);
const POTION = it => it && it.usable && it.kind === 'consumable';

const pick = (list, f) => list.filter(f);
const flatQ = (list, size, extra) =>
  list.flatMap(p => (extra ? [up(p[0], size), up(p[1], size), extra(p)] : [up(p[0], size), up(p[1], size)]));
function mapV2(mm, size) {
  if (!mm.gates && !mm.barracks) return {};
  const others = mm.heroes.filter(p => p[3] !== 1);
  return {
    ac: others.map(p => p[2]), // boje saveznika, istim redom kao `al`
    bs: flatQ(mm.bosses || [], size),
    br: flatQ(mm.barracks || [], size),
    ic: flatQ(mm.ice || [], size),
    rn: flatQ(mm.ruins || [], size), // srusene kasarne i ledene kule
    tw: flatQ(mm.towers || [], size, p => p[2]), // [x, z, nivo]; nivo 0 = srusena
    ga: flatQ(
      pick(mm.gates || [], g => g[2] === 1),
      size,
    ),
    gb: flatQ(
      pick(mm.gates || [], g => g[2] !== 1),
      size,
    ),
    sh: flatQ(mm.shops || [], size),
    cs: mm.castle ? [mm.castle[0], mm.castle[1], mm.castle[2], mm.castle[3]].map(v => up(v, size)) : [],
    rm: (mm.rooms || []).flatMap(r => r.map(v => up(v, size))),
    ar: (mm.arenas || []).flatMap(r => r.map(v => up(v, size))),
  };
}

// v: viewFor(s, pid); ctx: { content, phase ('play' | 'won' | 'lost'), slot, color, stageText, msgText }
export function toPhoneView(v, ctx) {
  if (!v) return { k: 'view', phase: 'wait' };
  const { content } = ctx,
    h = v.hero,
    mm = v.minimap,
    size = mm.size;
  const statsOf = id => ({ ...(content.item(id)?.stats ?? {}) });
  const inv = v.inventory.map(it =>
    it
      ? { id: it.id, name: it.name, desc: it.desc, stats: statsOf(it.id), n: it.n, use: it.usable, sell: it.sell }
      : null,
  );
  const me = mm.heroes.find(p => p[3] === 1);
  const lock = v.target ? content.unit(v.target.kind) : null;
  return {
    k: 'view',
    phase: ctx.phase ?? 'play',
    slot: ctx.slot ?? 1,
    color: ctx.color ?? h.color,
    hero: {
      id: h.heroId,
      name: h.name,
      lvl: h.level,
      xp: h.xp,
      xpMax: h.xpNext,
      hp: h.hp,
      maxHp: h.maxHp,
      gold: h.gold,
      dead: h.dead,
      respawn: h.respawn,
      transformed: h.transformed,
    },
    abil: h.abilities.map(a => ({ name: a.name, cd: a.cd, cdMax: a.cdMax, lvl: h.level, on: a.ready })),
    inv,
    potion: (() => {
      const i = v.inventory.findIndex(POTION);
      return i < 0 ? null : i;
    })(),
    shop: {
      near: v.shop.inReach,
      items: v.shop.items.map(it => ({
        id: it.id,
        name: it.name,
        desc: it.desc,
        stats: statsOf(it.id),
        cost: it.cost,
        book: it.kind === 'book',
        can: it.canAfford,
      })),
    },
    map: {
      w: ctx.mapW,
      h: ctx.mapH,
      me: me ? [up(me[0], size), up(me[1], size)] : [],
      al: flat(
        mm.heroes.filter(p => p[3] !== 1),
        size,
      ),
      en: flat(mm.enemies, size),
      bo: [...flat(mm.structures, size), ...(mm.boss ? [up(mm.boss[0], size), up(mm.boss[1], size)] : [])],
      well: mm.well ? [up(mm.well[0], size), up(mm.well[1], size)] : [],
      shop: mm.shop ? [up(mm.shop[0], size), up(mm.shop[1], size)] : [],
      tg: [],
      // v2 (docs/ENGINE.md 7.8, 7.10): vrste oznaka da telefon crta razlicite oblike; parseView ih ogranicava
      ...mapV2(mm, size),
    },
    target: v.target
      ? { id: v.target.id, name: lock?.name ?? v.target.kind, hp: v.target.hp, maxHp: v.target.maxHp }
      : null,
    vote: v.vote
      ? {
          opts: v.vote.options.map(o => ({ id: o.id, name: o.name, desc: o.desc })),
          left: v.vote.t,
          mine: v.vote.mine,
          counts: v.vote.options.map(o => o.votes),
        }
      : null,
    well: v.well,
    stage: ctx.stageText ?? '',
    msg: ctx.msgText ?? '',
  };
}
