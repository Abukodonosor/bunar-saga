// Prevod pogleda simulacije (viewFor) u poruku `view` koju telefon prikazuje (docs/KONTROLE.md, odeljak 5).
// CISTO: testira se u node-u. Simulacija i telefon su pravljeni odvojeno; ovaj sloj je jedino mesto gde se njihovi
// oblici sreću, pa promena na jednoj strani menja samo ovaj fajl.
const Q = 255;
const up = (q, size) => Math.round((q * Q) / Math.max(1, size - 1)); // mreza simulacije (64) -> 0..255
const flat = (list, size) => list.flatMap(p => [up(p[0], size), up(p[1], size)]);
const POTION = it => it && it.usable && it.kind === 'consumable';
// kapija ili kula zamka -> dugmad „Popravi" / „Unapredi" (null cena = dugme se ne prikazuje)
const defense = d => ({
  id: d.id,
  hp: d.hp,
  broken: d.broken,
  lvl: d.level,
  near: d.near,
  busy: d.repairing,
  repair: d.repairCost,
  upgrade: d.upgradeCost,
});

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
    // kule-prodavnice u dometu; kupovina { k: 'buy', item, shop: id }
    shops: (v.shops || []).map(sh => ({
      id: sh.id,
      kind: sh.kind,
      name: sh.name,
      far: sh.far,
      items: sh.items.map(it => {
        const d = content.item(it.id);
        return {
          id: it.id,
          name: d?.name ?? it.id,
          desc: d?.desc ?? '',
          stats: statsOf(it.id),
          cost: it.cost,
          book: it.book,
          can: it.canAfford,
          owned: it.owned ?? 0,
          // recept: „iz: Mac + Prsten brzine", `have` = deo je vec u torbi
          from: (it.from ?? []).map(p => ({ id: p.id, name: content.item(p.id)?.name ?? p.id, have: p.have })),
        };
      }),
    })),
    quick: v.quick ?? [],
    recall: v.recall ?? null,
    choice: v.choice
      ? {
          lvl: v.choice.level,
          left: v.choice.t,
          more: v.choice.more,
          opts: v.choice.options.map(o => ({
            id: o.id,
            name: o.ability ? `${o.name}: ${o.ability}` : o.name,
            desc: o.desc,
          })),
        }
      : null,
    gates: (v.gates || []).map(defense),
    towers: (v.towers || []).map(defense),
    job: v.job ? { id: v.job.id, left: v.job.t } : null,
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
