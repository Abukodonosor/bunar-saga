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
  ...(d.kind === 'outpost' || d.kind === 'house' ? { kind: d.kind, name: d.name } : {}),
  hp: d.hp,
  broken: d.broken,
  lvl: d.level,
  near: d.near,
  busy: d.repairing,
  repair: d.repairCost,
  upgrade: d.upgradeCost,
});

const pick = (list, f) => list.filter(f);
const flatQ = (list, size, extra) =>
  list.flatMap(p => (extra ? [up(p[0], size), up(p[1], size), extra(p)] : [up(p[0], size), up(p[1], size)]));
function mapV2(mm, size) {
  if (!mm.gates && !mm.barracks) return {};
  const others = mm.heroes.filter(p => p[3] !== 1);
  return {
    mk: flatQ(
      mm.heroes.filter(p => p[4]),
      size,
    ), // junaci sa nepotrosenim poenom (zvezdica)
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
    op: flatQ(mm.outposts || [], size, p => p[2]), // predstraze [x, z, ziva]
    vl: flatQ(mm.villages || [], size, p => p[2]), // sela [x, z, 0 zivo / 1 gori / 2 spaljeno]
    cs: mm.castle ? [mm.castle[0], mm.castle[1], mm.castle[2], mm.castle[3]].map(v => up(v, size)) : [],
    rm: (mm.rooms || []).flatMap(r => r.map(v => up(v, size))),
    ar: (mm.arenas || []).flatMap(r => r.map(v => up(v, size))),
    in: flatQ(mm.ins || [], size, p => p[2]), // ulazi [x, z, strana + 8 ako je sledeci]
  };
}

// v: viewFor(s, pid); ctx: { content, phase ('play' | 'won' | 'lost'), slot, color, stageText, msgText, auto }
export function toPhoneView(v, ctx) {
  if (!v) return { k: 'view', phase: 'wait' };
  const { content } = ctx,
    h = v.hero,
    mm = v.minimap,
    size = mm.size;
  const statsOf = id => ({ ...(content.item(id)?.stats ?? {}) });
  const inv = v.inventory.map(it =>
    it
      ? {
          id: it.id,
          name: it.name,
          desc: it.desc,
          stats: statsOf(it.id),
          n: it.n,
          use: it.usable,
          sell: it.sell,
          cd: it.cd,
        }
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
    abil: h.abilities.map(a => ({
      name: a.name,
      cd: a.cd,
      cdMax: a.cdMax,
      lvl: a.rank ?? h.level,
      on: a.ready,
      lock: a.locked,
    })),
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
    ...(h.kombo ? { kombo: h.kombo } : {}), // kontekstno dugme (parry, izmicanje, zavrsni); iskljuceno = nema polja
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
    // talent stablo: stanje u svakom pogledu, a tekst (ctx.tree) samo u prvoj poruci partije
    tal: v.talents
      ? {
          p: v.talents.points,
          got: v.talents.got,
          can: v.talents.can,
          need: v.talents.need,
          first: v.talents.first,
          left: v.talents.left,
        }
      : null,
    ...(ctx.tree ? { tree: ctx.tree } : {}),
    gates: (v.gates || []).map(defense),
    towers: (v.towers || []).map(defense),
    bld: v.bld || [],
    job: v.job ? { id: v.job.id, left: v.job.t } : null,
    // TD rezim: talas, gradnja ispred junaka, vrste kula, kula u blizini (telefon cita kroz parseViewExt)
    td: v.td
      ? {
          state: v.td.state,
          t: v.td.t,
          wave: v.td.wave,
          of: v.td.of,
          boss: v.td.boss,
          size: v.td.size,
          towers: v.td.towers,
          cap: v.td.cap,
          walls: v.td.walls,
          wallCap: v.td.wallCap,
          path: v.td.path,
          reach: v.td.reach,
          keep: v.td.keep,
          spot: v.td.spot,
          strays: v.td.strays ?? 0,
          lit: v.td.lit ?? [],
          next: v.td.next ? { n: v.td.next.n, t: v.td.next.t, sides: v.td.next.lanes.map(l => l.side) } : null,
          types: v.td.types,
          here: v.td.here
            ? {
                id: v.td.here.id,
                name: v.td.here.name,
                level: v.td.here.level,
                max: v.td.here.max,
                up: v.td.here.up,
                sell: v.td.here.sell,
                repair: v.td.here.repair,
                broken: v.td.here.broken,
                power: v.td.here.power,
                branches: v.td.here.branches,
              }
            : null,
          // izabrana kula (klik): panel uz nju; ceo oblik je mali, pa ide kakav jeste (parseViewExt ga proverava)
          sel: v.td.sel ?? null,
        }
      : null,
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
          dur: v.vote.dur,
          voted: v.vote.voted,
          of: v.vote.of,
          by: v.vote.options.map(o => (o.by ?? []).map(id => ctx.nameOf?.(id) || '').filter(Boolean)),
        }
      : null,
    // natpisi iznad junaka u prikazu B: [id entiteta, nadimak, boja, nivo, nepotroseni poeni]
    team: ctx.team ?? [],
    wish: v.wish ? { id: v.wish.id, name: v.wish.name, desc: v.wish.desc } : null,
    well: v.well,
    // bosovi u oblasti: ime, zivot kao udeo (0..1, dve decimale), faza n/of, oklop (ptica ziva)
    boss: (v.bosses ?? []).map(b => ({
      id: b.id,
      name: b.name,
      hp: Math.round((100 * b.hp) / Math.max(1, b.maxHp)) / 100,
      ph: b.phase,
      of: b.of,
      pn: b.phaseName,
      im: b.immune,
      al: b.alert?.text ?? '', // najava mehanike (kljuc natpisa)
      at: b.alert?.t ?? 0, // sekunde do udara
      hi: b.hint ?? '', // objasnjenje cake
    })),
    stage: ctx.stageText ?? '',
    msg: ctx.msgText ?? '',
    auto: ctx.auto === true, // bot domacina vodi ovog junaka (dugme Auto; gasi se na prvi dodir kontrola)
  };
}
