// HUD i lobi velikog ekrana (vlasnik: HUD). main.js javlja stanje, ovaj modul crta HTML koji se cita sa kauca:
// timska traka (bunar, faza, vreme, ubistva, talas), kartice igraca (zivot, iskustvo, zlato, 4 magije sa
// hladjenjem), natpisi, traka bosa, zavrsni ekran, paneli za igraca na racunaru i traka gledaoca (kamera, brzina,
// igram/gledam). Donji desni ugao (~25% x 25%) ostaje slobodan za mini-mapu.
import { tx, getLang, nextLang, onLang } from './lang.js';
import { gateText, sideShort } from '../logic/sides.js';
import { alertText } from '../logic/boss-alerts.js';
import { nextGates } from '../engine/sim/td.js';
import { $, el, esc, setText, setHtml, setStyle, setClass, setHidden, replay } from './ui-dom.js';
import {
  clock,
  compact,
  pct,
  displayNames,
  heroClass,
  cdFrac,
  cdText,
  abilityMark,
  abilityTone,
  cycle,
} from './ui-format.js';
import { createHostPanels } from './ui-host.js';
import { createActionCol } from './action-col.js';
import { createVotePanel } from './vote-panel.js';
import { createTalentPanel } from './talent-panel.js';
import { treeView, isOpen } from '../engine/sim/talents.js';
import { minimapLayout } from './minimap.js';
import { createProgress } from './progress.js';
import { loadNick, nickField } from '../net/nick.js';
import { xpToNext } from '../engine/sim/heroes.js';
import { phaseOf } from '../engine/sim/director.js';
import { viewFor, voteView } from '../engine/sim/view.js';
import { realSec } from '../engine/sim/tempo.js';
import { bossesView } from '../engine/sim/bosses.js';
import { CAST_LABELS } from '../engine/input/desktop.js';
import { MODEL_STYLES, readModelStyle, saveModelStyle, nextModelStyle } from '../render/model-style.js';
import { PLAYER_CHOICES } from '../render/choices.js';

const store = () => {
  try {
    return globalThis.window?.localStorage ?? null; // u node-u nema prozora (i bez upozorenja)
  } catch {
    return null;
  }
};
const load = (k, ok, d) => (ok.includes(store()?.getItem(k)) ? store().getItem(k) : d);
const save = (k, v) => {
  try {
    store()?.setItem(k, v);
  } catch {
    // pamcenje nije obavezno
  }
};

// Opcije: content (registar), hostId (id racunara kao igraca), map (za klik na kulu prodavnice) i send(msg) za
// poruke racunara kao igraca (iste kao sa telefona; main.js: m => onMessage(HOST, m)).
// onLobby(a): dugmad lobija { k: 'host', v } | { k: 'bots', d } | { k: 'fill' } | { k: 'autoplay' } | { k: 'start' } |
//   { k: 'mode', v } (izabran mod igre; pamti se u localStorage 'tda.mode', main.js priprema njegovu mapu)
// onWatch(a): traka partije { k: 'speed', v } | 'pause' | 'auto' | 'free' | { k: 'follow', id } | 'host' | 'autoMe'
export function createHud(opts) {
  const { content, hostId, send = null, onLobby = () => {}, onWatch = () => {} } = opts;
  let map = opts.map ?? null;
  let bannerUntil = 0,
    bannerText = '',
    stage = '',
    gateMarks = [], // TD: ulazi koji se otvaraju sledeci (strelica na ivici ekrana)
    s0 = null, // poslednje stanje (za smer strelice kad je ulaz iza kamere)
    roomCode = '',
    room = null, // podesavanja sobe za prikaz
    link = '',
    mode = 'lobby',
    lastList = [],
    cardsKey = '',
    cards = new Map(), // id igraca -> elementi kartice
    endShown = false,
    hostView = null,
    hostViewAt = -1e9,
    mmKey = '',
    lobbyCfg = { hostPlays: false, botCount: 4, fillBots: false, bots: 0 },
    watchKey = '',
    gameMode = load(
      'tda.mode',
      content.modes.map(m => m.id),
      content.modes[0]?.id ?? 'opsada',
    ),
    fx = PLAYER_CHOICES.graphics ? load('tda.fx', ['low', 'high'], 'high') : 'high',
    // stil modela (render/model-style.js): 'pixel' (originalni voxel modeli, podrazumevano) ili 'wc3'
    models = readModelStyle(store()),
    // parry i kombo (docs/KOMBO.md): pravilo cele partije, bira ga domacin pre pocetka; podrazumevano iskljuceno
    kombo = load('tda.kombo', ['1', '0'], '0') === '1';
  // tezina 1..10 (content/levels); bira se samo otkljucana, po modu
  const gateArrows = []; // strelice ka ulazima koji se otvaraju sledeci (placeGates)
  const progress = createProgress({ max: content.levels.length, store: store() });
  const HOST_NAME = '#racunar'; // igrac za racunarom nema nadimak
  const badgeOf = p => (p.bot ? 0 : progress.badge(p.id === hostId ? HOST_NAME : p.name));
  let level = Math.min(progress.top(gameMode), Math.max(1, Math.round(+store()?.getItem('tda.level')) || 1));
  const levelName = n => `${n} · ${content.level(n).name}`;
  const flash = new Map(); // id igraca -> do kada kartica treperi (novi nivo)
  const host = createHostPanels({
    root: $('host-panels'),
    map,
    content,
    send: m => send?.(m),
    toScreen: (x, y, z) => opts.toScreen?.(x, y, z) ?? null,
  });
  const votePanel = createVotePanel({ root: $('host-panels'), send: m => send?.(m) });
  const talentPanel = createTalentPanel({ root: $('host-panels'), send: m => send?.(m) });
  // kolona akcija racunara (T G E F R) uz levu ivicu; klik je isto sto i taster
  const actCol = createActionCol({
    lang: getLang,
    onAct: id => (id === 'recall' ? send?.({ k: 'recall' }) : api.panel(id)),
  });
  $('host-panels').append(actCol.el);
  const actOpen = () => ({
    talents: talentPanel.open,
    build: host.buildOpen,
    shop: host.shopOpen,
    inv: host.invOpen,
  });
  let tree = { h: null, t: null }; // tekst stabla junaka racunara (isti dok traje partija)

  // ---------------- staticki tekstovi (data-t) i podesavanja
  function relabel() {
    document.documentElement.lang = getLang();
    for (const e of document.querySelectorAll('[data-t]')) setText(e, tx(e.dataset.t));
    for (const e of document.querySelectorAll('[data-ph]')) e.placeholder = tx(e.dataset.ph);
    setText($('set-lang-v'), tx('lang.name'));
    setText($('set-fx-v'), fx === 'low' ? tx('fxLow') : tx('fxHigh'));
    setText($('set-mode-v'), tx(`mode.${gameMode}`));
    drawLevels();
    setClass($('set-fx'), 'on', fx === 'high');
    drawModelStyles();
    setText($('set-kombo-v'), kombo ? tx('on') : tx('off'));
    setClass($('set-kombo'), 'on', kombo);
    if (mode === 'lobby') api.lobby(lastList);
    cardsKey = ''; // kartice se prave ponovo sa novim tekstovima
    endShown = false;
    host.relabel();
    if (roomCode) api.room(roomCode);
    if (room) api.roomInfo(room);
    setText($('room-copy'), tx('copy'));
  }
  // Stil modela u odeljku Grafika: po jedno dugme za svaki stil iz registra (render/model-style.js)
  function drawModelStyles() {
    // izbori sakriveni (render/choices.js): bez dugmadi stila, kvacica Grafike i dugmeta Efekti
    setHidden($('set-models').parentElement, !PLAYER_CHOICES.modelStyle);
    for (const b of document.querySelectorAll('#gfx-opts [data-gfx]')) setHidden(b, !PLAYER_CHOICES.graphics);
    setHidden($('gfx-opts'), !PLAYER_CHOICES.modelStyle && !PLAYER_CHOICES.graphics);
    setHidden($('set-fx'), !PLAYER_CHOICES.graphics);
    setHtml(
      $('set-models'),
      MODEL_STYLES.map(
        st =>
          `<button class="btn${st === models ? ' on' : ''}" role="radio" aria-checked="${st === models}" ` +
          `data-style="${st}">${esc(tx(`style.${st}`))}</button>`,
      ).join(''),
    );
  }
  function drawLevels() {
    const L = content.level(level);
    setText($('level-v'), levelName(level));
    setHtml(
      $('levels'),
      content.levels
        .map(x => {
          const open = progress.isOpen(gameMode, x.n);
          const cls = `btn lv${x.n === level ? ' on' : ''}${progress.won(gameMode) >= x.n ? ' won' : ''}`;
          return (
            `<button class="${cls}" data-level="${x.n}"${open ? '' : ' disabled'} ` +
            `title="${esc(open ? levelName(x.n) : tx('levelLocked', { n: x.n - 1 }))}">${open ? x.n : `<i>${x.n}</i>`}</button>`
          );
        })
        .join(''),
    );
    setText($('level-info'), levelInfo(L));
    setText($('set-all-v'), progress.all ? tx('on') : tx('off'));
    setClass($('set-all'), 'on', progress.all);
  }
  function levelInfo(L) {
    if (!L.surge) return tx('level.ref');
    const pc = v => Math.round(v * 100);
    return [
      tx('level.stats', { hp: pc((L.mods.hp ?? 1) - 1), dmg: pc((L.mods.dmg ?? 1) - 1) }),
      tx('level.waves', { c: pc(L.surge.champion), f: L.surge.flankEvery }),
      L.boss?.abilities.length ? tx('level.boss', { n: L.boss.abilities.length }) : '',
      tx('level.loot', { n: L.loot + 1 }),
    ]
      .filter(Boolean)
      .join(' · ');
  }
  const setLevel = n => {
    if (!progress.isOpen(gameMode, n)) return;
    level = n;
    save('tda.level', n);
    relabel();
    onLobby({ k: 'level', v: n });
  };
  const cycleMode = () => {
    gameMode = cycle(
      content.modes.map(m => m.id),
      gameMode,
      1,
    );
    save('tda.mode', gameMode);
    level = Math.min(level, progress.top(gameMode)); // svaki mod ima svoje otkljucane tezine
    relabel();
    onLobby({ k: 'mode', v: gameMode });
  };
  // samo u lobiju: partija koja je pocela ostaje sa pravilom sa kojim je pocela
  const toggleKombo = () => {
    if (mode !== 'lobby') return;
    kombo = !kombo;
    save('tda.kombo', kombo ? '1' : '0');
    relabel();
  };
  // izbor stila (dugme u Grafici) ili sledeci u krug (V u lobiju; dugme uz zvuk i F4 i u partiji)
  const setModels = st => {
    if (!PLAYER_CHOICES.modelStyle) return;
    models = saveModelStyle(st, store());
    drawModelStyles();
  };
  const toggleModels = () => setModels(nextModelStyle(models));
  const toggleFx = () => {
    if (!PLAYER_CHOICES.graphics) return;
    fx = fx === 'low' ? 'high' : 'low';
    save('tda.fx', fx);
    relabel();
  };
  $('settings').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'set-lang') nextLang();
    if (b.id === 'set-fx') toggleFx();
    if (b.dataset.style) setModels(b.dataset.style);
    if (b.id === 'set-kombo') toggleKombo();
    if (b.id === 'set-mode') cycleMode();
    if (b.dataset.level) setLevel(+b.dataset.level);
    if (b.id === 'set-all') {
      progress.setAll(!progress.all);
      level = Math.min(level, progress.top(gameMode));
      relabel();
    }
  });
  // dugmad lobija (igram / gledam, botovi) i trake partije: data-lobby / data-watch (+ data-v)
  $('lobby').addEventListener('click', e => {
    const kick = e.target.closest('[data-kick]');
    if (kick) return onLobby({ k: 'kick', id: kick.dataset.kick });
    const set = e.target.closest('[data-room]')?.dataset.room;
    if (set === 'public') onLobby({ k: 'room', v: { public: !room.public } });
    if (set === 'lock') onLobby({ k: 'room', v: { locked: !room.locked } });
    if (set === 'copy') copyLink();
    const b = e.target.closest('[data-lobby]');
    if (!b) return;
    const k = b.dataset.lobby;
    if (k === 'host') onLobby({ k, v: b.dataset.v === '1' });
    else if (k === 'bots') onLobby({ k, d: +b.dataset.v });
    else onLobby({ k });
  });
  // PIN i nadimak domacina se upisuju u polja; vazi ono sto prodje proveru (4-8 cifara, 2-16 znakova)
  $('room-pin').addEventListener('change', e => onLobby({ k: 'room', v: { pin: e.target.value.trim() || null } }));
  nickField($('host-nick'));
  $('host-nick').addEventListener('change', e => {
    onLobby({ k: 'nick', v: e.target.value });
    e.target.value = loadNick();
  });
  async function copyLink() {
    const b = $('room-copy');
    try {
      await navigator.clipboard.writeText(link);
      setText(b, tx('copied'));
    } catch {
      // bez dozvole (http na LAN-u): oznaci adresu da moze rucno da se kopira
      getSelection()?.selectAllChildren($('join-url'));
      setText(b, tx('copyManual'));
    }
    setTimeout(() => setText(b, tx('copy')), 2000);
  }
  // Traka partije ne sme da prekrije gornje ploce (statistika, bos): ako se seku, spusta se ispod njih. Merenje
  // rasporeda dva puta u sekundi (ne svaki frejm), radi i za uze ekrane i kad se pojavi traka bosa.
  let wbT = 0;
  function placeWatchbar() {
    const now = performance.now();
    if (now - wbT < 500) return;
    wbT = now;
    const bar = $('watchbar');
    bar.style.setProperty('--wb-top', '1.7rem');
    const b = bar.getBoundingClientRect();
    let top = 0;
    for (const el of document.querySelectorAll('#hud .top, #bossbar')) {
      if (el.hidden) continue;
      const r = el.getBoundingClientRect();
      if (r.width && r.right > b.left - 4 && r.left < b.right && r.bottom > b.top) top = Math.max(top, r.bottom + 6);
    }
    if (top) bar.style.setProperty('--wb-top', `${Math.round(top)}px`);
  }
  $('watchbar').addEventListener('click', e => {
    if (e.target.closest('#w-help')) return $('watchbar').classList.toggle('show-keys');
    const b = e.target.closest('[data-watch]');
    if (!b) return;
    const k = b.dataset.watch;
    onWatch(k === 'speed' ? { k, v: +b.dataset.v } : { k });
  });
  // klik na karticu junaka: kamera ga prati (gledalac)
  $('h-players').addEventListener('click', e => {
    const c = e.target.closest('.pcard');
    if (c?.dataset.id) onWatch({ k: 'follow', id: c.dataset.id });
  });
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '')) return; // nadimak i PIN se kucaju
    if (mode === 'lobby') {
      if (e.code === 'KeyL') nextLang();
      if (e.code === 'KeyG')
        setLevel(((level - 1 + (e.shiftKey ? -1 : 1) + progress.top(gameMode)) % progress.top(gameMode)) + 1);
      if (e.code === 'KeyF') toggleFx();
      if (e.code === 'KeyV') toggleModels();
      if (e.code === 'KeyY') cycleMode();
      return;
    }
    // 7/8/9: prvo zelja (kratko traje), pa poboljsanje nivoa
    if (mode === 'game' && (votePanel.key(e.code) || talentPanel.key(e.code) || host.key(e.code))) e.preventDefault();
  });

  // ---------------- natpis
  const banner = (text, ms, secs = 2.5, kind = 'info') => {
    bannerText = text;
    const b = $('banner');
    setText(b, text);
    b.dataset.kind = kind;
    b.hidden = false;
    replay(b, 'pop');
    bannerUntil = ms + secs * 1000;
  };

  // ---------------- kartice igraca
  function buildCards(list, s) {
    const root = $('h-players');
    root.textContent = '';
    cards = new Map();
    for (const p of list) {
      const h = s.players[p.id],
        isHost = p.id === hostId,
        names = displayNames(p.name, h.name);
      const lvl = el('span', 'lvl'),
        main = el('b', 'main', names.main),
        sub = el('small', 'sub', names.sub),
        tf = el('span', 'tf', `★ ${tx('transformed')}`),
        rank = badgeOf(p);
      if (rank) main.append(el('i', 'rank', `T${rank}`));
      const hpFill = el('i'),
        hpTxt = el('span'),
        hp = el('div', 'bar hp', [hpFill, hpTxt]);
      const xpFill = el('i'),
        xp = el('div', 'bar xp', [xpFill]);
      // kombo brojac (docs/KOMBO.md): tanka zlatna traka; bljesne na parry, izmicanje i zavrsni udarac
      const kbFill = el('i'),
        kb = el('div', 'bar kombo', [kbFill]);
      kb.hidden = !h.kombo;
      const gold = el('span', 'gold-chip'),
        abils = h.def.abilities.slice(0, 4).map((ab, i) => {
          const mk = el('span', 'mk', abilityMark(ab.name)),
            num = el('b', 'cdn'),
            a = el('div', `ab tone-${abilityTone(ab.tags)}${i === 3 ? ' ult' : ''}`, [
              mk,
              el('i', 'sweep'),
              num,
              isHost ? el('kbd', '', CAST_LABELS[i]) : null,
            ]);
          a.title = ab.name;
          return { a, num, wasReady: true };
        });
      const tal = el('span', 'tal-chip');
      tal.hidden = true;
      const dead = el('div', 'dead-ov'),
        card = el('div', `pcard${isHost ? ' me' : ''}`, [
          el('div', 'pc-head', [lvl, el('div', 'names', [main, sub]), tal, tf]),
          hp,
          xp,
          kb,
          el('div', 'pc-foot', [
            gold,
            el(
              'div',
              'abils',
              abils.map(x => x.a),
            ),
          ]),
          dead,
        ]);
      const tag = el('span', 'kb-tag', isHost ? tx('keyboard') : p.bot ? tx('bot') : '');
      tag.hidden = !isHost && !p.bot;
      const autoTag = el('span', 'auto-tag', tx('autoBadge'));
      card.append(tag, autoTag);
      card.dataset.id = p.id;
      setStyle(card, '--pc', p.color);
      root.append(card);
      cards.set(p.id, {
        card,
        lvl,
        tf,
        hpFill,
        hpTxt,
        xpFill,
        kb,
        kbFill,
        kbOk: h.kombo?.ok ?? 0,
        kbT: 0,
        gold,
        tal,
        abils,
        dead,
        autoTag,
        bot: !!p.bot,
      });
    }
  }
  function updateCards(list, s, ms, o) {
    const key = list.map(p => `${p.id}:${s.players[p.id].heroId}:${p.color}:${p.name}`).join('|');
    if (key !== cardsKey) ((cardsKey = key), buildCards(list, s));
    for (const p of list) {
      const h = s.players[p.id],
        c = cards.get(p.id);
      if (!c) continue;
      setText(c.lvl, h.level);
      setClass(c.card, 'transformed', h.transformed);
      setClass(c.card, 'dead', h.dead);
      setClass(c.card, 'low', !h.dead && h.hp / h.maxHp < 0.3);
      setClass(c.card, 'flash', (flash.get(h.id) ?? 0) > ms);
      // AUTO: bot vodi junaka igraca (botovi imaju svoju oznaku BOT); pracen junak je uokviren
      setHidden(c.autoTag, c.bot || !o.auto?.has(p.id));
      setClass(c.card, 'followed', o.cam === 'follow' && o.follow === p.id);
      setClass(c.card, 'pickable', !!o.spectating);
      setStyle(c.hpFill, 'width', `${pct(h.hp, h.maxHp)}%`);
      setText(c.hpTxt, `${Math.ceil(Math.max(0, h.hp))} / ${Math.ceil(h.maxHp)}`);
      const need = xpToNext(s, h.level);
      setStyle(c.xpFill, 'width', `${need > 0 ? pct(h.xp, need) : 100}%`);
      const k = h.kombo;
      if (k) {
        setStyle(c.kbFill, 'width', `${pct(k.n, s.kombo.max)}%`);
        setClass(c.kb, 'full', k.n >= s.kombo.max);
        if (k.ok > c.kbOk) ((c.kbOk = k.ok), (c.kbT = ms + 450));
        setClass(c.kb, 'hit', c.kbT > ms);
      }
      setText(c.gold, compact(h.gold));
      const tp = h.tal && !o.auto?.has(p.id) ? h.tal.points : 0;
      // racunar ima talente u koloni akcija (T), pa ih kartica pokazuje samo za druge igrace
      setText(c.tal, tp ? `★ ${tp}` : '');
      setHidden(c.tal, !tp || p.id === hostId);
      setText(c.dead, h.dead ? `✝ ${tx('respawn', { s: Math.ceil(realSec(Math.max(0, h.respawnT))) })}` : '');
      h.def.abilities.slice(0, 4).forEach((ab, i) => {
        const x = c.abils[i],
          cd = h.cds[i] ?? 0,
          ready = cd <= 0 && !h.dead && isOpen(h, i);
        setStyle(x.a, '--cd', cdFrac(cd, cd > 0 ? Math.max(cd, cdMaxOf(h, ab)) : 0).toFixed(3));
        setText(x.num, cdText(realSec(cd)));
        setClass(x.a, 'ready', ready);
        setClass(x.a, 'locked', !isOpen(h, i));
        if (ready && !x.wasReady) replay(x.a, 'pop');
        x.wasReady = ready;
      });
    }
  }
  // najduze hladjenje magije za ugao kruga: pamti se pri bacanju (cds skoci na pun iznos)
  const cdMax = new Map();
  function cdMaxOf(h, ab) {
    const k = `${h.id}:${ab.id}`,
      cd = h.cds[h.def.abilities.indexOf(ab)];
    if (!(cdMax.get(k) >= cd)) cdMax.set(k, cd);
    return cdMax.get(k);
  }

  // ---------------- boss
  // Traka bosa: svaki ziv boss u oblasti (dupli bosovi -> dve trake), faza kao tackice, oklop kao natpis.
  function updateBoss(s) {
    const list = bossesView(s);
    setHidden($('bossbar'), !list.length);
    if (!list.length) return;
    setClass($('bossbar'), 'many', list.length > 1);
    setHtml(
      $('bossbar'),
      list
        .map(b => {
          const pips = Array.from({ length: b.of }, (_, i) => `<em class="${i <= b.phase ? 'on' : ''}"></em>`).join('');
          const sub = b.immune ? tx('boss.immune') : b.guard === 'shut' ? tx('td.guard') : b.phaseName || b.title;
          return (
            `<div class="boss-row${b.immune ? ' immune' : ''}">` +
            `<b>${esc(b.name)}<span class="pips" title="${esc(tx('boss.phase', { n: b.phase + 1, of: b.of }))}">${pips}</span></b>` +
            `<small>${esc(sub)}</small>` +
            `<div class="meter boss"><i style="width:${pct(b.hp, b.maxHp)}%"></i>` +
            `<span>${esc(`${compact(b.hp)} / ${compact(b.maxHp)}`)}</span></div></div>`
          );
        })
        .join(''),
    );
  }

  // najava bosa: ime i titula preko sredine ekrana
  let introUntil = 0;
  function bossIntro(ev, ms) {
    setText($('bi-name'), ev.name);
    setText($('bi-title'), ev.title);
    $('boss-intro').hidden = false;
    replay($('boss-intro'), 'pop');
    introUntil = ms + 3500;
  }

  // ---------------- zavrsni ekran
  function showEnd(s, list) {
    $('end').hidden = false;
    $('end').dataset.result = s.over;
    setText($('end-title'), s.over === 'won' ? tx('won') : tx('lost'));
    // pobeda otkljucava sledecu tezinu ovog moda; partija samih botova se ne racuna
    const people = list.filter(p => !p.bot);
    const opened =
      s.over === 'won' && people.length
        ? progress.win(
            s.mode.id,
            s.difficulty,
            people.map(p => (p.id === hostId ? HOST_NAME : p.name)),
          )
        : null;
    setText($('end-level'), opened ? tx('levelOpened', { name: levelName(opened) }) : '');
    setText(
      $('end-stats'),
      `${tx('difficulty')} ${levelName(s.difficulty)} · ${tx('time')} ${clock(realSec(s.t))} · ${compact(s.kills ?? 0)} ${tx('kills')} · ${tx('wave')} ${s.dir?.wave ?? 0}`,
    );
    const head = ['', tx('statLevel'), tx('statKills'), tx('statDamage'), tx('statGold')];
    const rows = list.map(p => {
      const h = s.players[p.id],
        n = displayNames(p.name, h.name);
      return (
        `<tr style="--pc:${esc(p.color)}"><td class="who"><b>${esc(n.main)}</b>${n.sub ? `<small>${esc(n.sub)}</small>` : ''}</td>` +
        `<td>${h.level}</td><td>${compact(h.kills)}</td><td>${compact(h.dmgDone)}</td><td>${compact(h.gold)}</td></tr>`
      );
    });
    setHtml(
      $('end-table'),
      `<thead><tr>${head.map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody>`,
    );
  }

  // ---------------- traka partije: ko je racunar (igra / gleda), kamera, brzina, pauza
  function updateWatch(s, list, o) {
    const fname = () => {
      const h = s.players[o.follow];
      return h ? displayNames(list.find(p => p.id === o.follow)?.name ?? '', h.name).main : '';
    };
    const camText =
      o.cam === 'free' ? tx('camFree') : o.cam === 'follow' ? tx('camFollow', { name: fname() }) : tx('camAuto');
    const meHero = !!s.players[hostId];
    const key = [o.spectating, camText, o.speed, o.paused, o.canWarp, o.hostActive, meHero && o.auto?.has(hostId)].join(
      '|',
    );
    placeWatchbar();
    if (key === watchKey) return;
    watchKey = key;
    const bar = $('watchbar');
    bar.dataset.role = o.spectating ? 'watch' : 'play';
    setText($('w-role'), o.spectating ? tx('spectator') : tx('playing'));
    setText($('w-cam'), camText);
    setHidden($('w-cam'), !o.spectating);
    setHidden($('w-cams'), !o.spectating);
    for (const b of bar.querySelectorAll('[data-watch="speed"]')) {
      setClass(b, 'on', +b.dataset.v === o.speed);
      b.disabled = !o.canWarp;
    }
    for (const k of ['auto', 'free', 'follow']) setClass(bar.querySelector(`[data-watch="${k}"]`), 'on', o.cam === k);
    setClass($('w-pause'), 'on', !!o.paused);
    setText($('w-pause'), o.paused ? `▶ ${tx('resume')}` : `❚❚ ${tx('pause')}`);
    setText($('w-host'), o.spectating ? tx('switchPlay') : tx('switchWatch'));
    setHidden($('w-autome'), o.spectating || !meHero);
    setClass($('w-autome'), 'on', meHero && !!o.auto?.has(hostId));
    setText($('w-keys'), o.spectating ? tx('keysWatch') : tx('keysPlay'));
    setHidden($('w-paused'), !o.paused);
  }

  const api = {
    get banner() {
      return bannerText;
    },
    get stage() {
      return stage;
    },
    // izabrana tezina (1..10) za createSiege
    get difficulty() {
      return level;
    },
    // parry i kombo za createSiege({ kombo }) (localStorage 'tda.kombo')
    get kombo() {
      return kombo;
    },
    // stil modela (localStorage 'tda.models', render/model-style.js); vazi odmah, i u partiji
    get models() {
      return models;
    },
    cycleModels: toggleModels,
    // 'low' | 'high' (isto sto i localStorage 'tda.fx')
    get fx() {
      return fx;
    },
    // id moda igre (content.modes) za createSiege; menja ga dugme Mod i taster Y u lobiju
    get gameMode() {
      return gameMode;
    },
    // mapa partije (mod bira mapu): mini-mapa i klik na kulu prodavnice
    setMap(m) {
      map = m;
      mmKey = '';
      host.setMap(m);
    },
    room(code) {
      roomCode = code;
      setText($('room-code'), code);
      setText($('h-room'), `${tx('code')}: ${code}`);
    },
    // { name, public, pin, locked, max }
    roomInfo(cfg) {
      room = cfg;
      setText($('room-name'), cfg.name);
      setText($('room-public'), cfg.public ? tx('roomPublic') : `🔒 ${tx('roomPrivate')}`);
      setClass($('room-public'), 'on', cfg.public);
      setText($('room-lock'), cfg.locked ? tx('roomLocked') : tx('roomOpen'));
      setClass($('room-lock'), 'on', cfg.locked);
      $('room-pin-row').hidden = cfg.public;
      if (document.activeElement !== $('room-pin')) $('room-pin').value = cfg.pin ?? '';
    },
    joinUrl(url) {
      link = url;
      $('qr').src = `/qr?u=${encodeURIComponent(url)}`;
      setText($('join-url'), url);
    },
    show(m) {
      mode = m;
      $('lobby').hidden = m !== 'lobby';
      $('hud').hidden = m !== 'game';
      $('end').hidden = true;
      endShown = false;
      cardsKey = '';
      bannerUntil = 0;
      flash.clear();
      cdMax.clear();
      host.reset();
      actCol.update(null);
      votePanel.update(null);
      talentPanel.toggle(false);
      talentPanel.update(null, null);
      if (m === 'lobby') api.lobby(lastList);
    },
    // cfg: { hostPlays, botCount, fillBots, bots } (bots = koliko ce botova popuniti mesta na Enter)
    lobby(list, cfg = lobbyCfg) {
      lastList = list;
      lobbyCfg = cfg;
      setClass($('host-play'), 'on', cfg.hostPlays);
      setClass($('host-watch'), 'on', !cfg.hostPlays);
      setText($('bot-count'), cfg.botCount);
      setClass($('bot-fill'), 'on', cfg.fillBots);
      setText($('bot-fill-v'), cfg.fillBots ? tx('on') : tx('off'));
      // racunar koji samo gleda i botovi koji ce popuniti mesta: vidljivo u spisku, ali nisu igraci
      const extra = [];
      if (!cfg.hostPlays)
        extra.push(
          `<div class="seat ghost"><span class="who"><b>${esc(tx('keyboard'))}</b><small class="kb">${esc(tx('hostWatching'))}</small></span></div>`,
        );
      if (cfg.bots > 0)
        extra.push(
          `<div class="seat ghost"><span class="who"><b>${esc(tx('botsFill', { n: cfg.bots }))}</b></span></div>`,
        );
      const seats = list
        .map(p => {
          const def = content.hero(p.hero),
            isHost = p.id === hostId,
            n = displayNames(p.name, def?.name ?? p.hero),
            ok = isHost || p.ready,
            cls = heroClass(def);
          return (
            `<div class="seat" style="--pc:${esc(p.color)}"><span class="dot"></span>` +
            `<span class="who"><b>${esc(n.main)}</b>${n.sub ? `<small>${esc(n.sub)}</small>` : ''}${isHost ? `<small class="kb">${esc(tx('hostPlaying'))}</small>` : ''}</span>` +
            (badgeOf(p) ? `<i class="rank" title="${esc(tx('rankTitle'))}">T${badgeOf(p)}</i>` : '') +
            (p.auto ? `<span class="auto-tag in">${esc(tx('autoBadge'))}</span>` : '') +
            `<span class="cls ${cls}">${esc(tx(`class.${cls}`))}</span>` +
            `<span class="st ${ok ? 'ok' : ''}">${esc(ok ? tx('ready') : tx('picking'))}</span>` +
            (isHost || p.bot
              ? ''
              : `<button class="kick" data-kick="${esc(p.id)}" title="${esc(tx('kick'))}">✕</button>`) +
            `</div>`
          );
        })
        .join('');
      setHtml(
        $('lobby-list'),
        list.length || extra.length ? seats + extra.join('') : `<p class="hint">${esc(tx('empty'))}</p>`,
      );
      const phones = list.filter(p => p.id !== hostId);
      setText(
        $('lobby-hint'),
        !list.length && !cfg.bots ? tx('emptyAuto') : phones.length ? tx('waitReady') : tx('start'),
      );
    },
    // natpisi iz dogadjaja simulacije
    event(ev, s, ms) {
      if (ev.e === 'phase') ((stage = tx(ev.text)), banner(tx(ev.text), ms, 3, 'phase'));
      if (ev.e === 'wave' && ev.flank) banner(tx('flank', { n: ev.flank }), ms, 2.5, 'danger');
      if (ev.e === 'wave' && ev.final) banner(tx('phase.final'), ms, 3, 'danger');
      // TD: talas (boss, poslednji), ociscen talas sa nagradom, curenje (samo kad nema drugog natpisa)
      if (ev.e === 'wave' && ev.td)
        banner(
          ev.boss
            ? tx('td.bossWave', { n: ev.n, name: content.unit(ev.boss)?.name ?? ev.boss })
            : ev.n === ev.of
              ? tx('td.lastWave')
              : tx('td.wave', { n: ev.n, of: ev.of }),
          ms,
          2.5,
          ev.boss || ev.n === ev.of ? 'danger' : 'phase',
        );
      if (ev.e === 'maze' && ev.kind === 'cleared')
        banner(tx('td.cleared', { n: ev.n, gold: ev.gold }), ms, 2.5, 'good');
      if (ev.e === 'maze' && ev.kind === 'leak' && ms > bannerUntil) banner(tx('td.leak'), ms, 1.5, 'danger');
      if (ev.e === 'maze' && ev.kind === 'open' && ev.n > 1) banner(tx('td.open'), ms, 4, 'danger');
      const towerName = s.td?.byId.get(ev.id)?.def.name ?? '';
      if (ev.e === 'maze' && ev.kind === 'broken' && ms > bannerUntil)
        banner(tx('td.broken', { name: towerName }), ms, 1.5, 'danger');
      if (ev.e === 'maze' && ev.kind === 'closed') banner(tx('td.closed', { name: towerName }), ms, 3.5, 'danger');
      if (ev.e === 'maze' && ev.kind === 'strays') banner(tx('td.strays'), ms, 3, 'danger');
      if (ev.e === 'maze' && ev.kind === 'opened' && ms > bannerUntil) banner(tx('td.opened'), ms, 1.5, 'good');
      if (ev.e === 'teleport') banner(ev.to === 'main' ? tx('back') : tx('teleport'), ms, 2.5, 'phase');
      // zgrade uz staze (ENGINE 7.12): "Selo Brezje gori", "Predstraža u močvari pada", obnova
      if (ev.e === 'village' && ev.state === 'burning')
        banner(tx('village.burning', { name: ev.name }), ms, 3, 'danger');
      if (ev.e === 'village' && ev.state === 'destroyed')
        banner(tx('village.lost', { name: ev.name }), ms, 3, 'danger');
      if (ev.e === 'village' && ev.state === 'alive' && ms > bannerUntil)
        banner(tx('village.saved', { name: ev.name }), ms, 2.5, 'good');
      if (ev.e === 'outpost' && ev.phase === 'broken') banner(tx('outpost.broken', { name: ev.name }), ms, 3, 'danger');
      if (ev.e === 'outpost' && ev.phase === 'rebuilt' && ms > bannerUntil)
        banner(tx('outpost.rebuilt', { name: ev.name }), ms, 2.5, 'good');
      // bosovi: najava, faza, oklop (ptica), pad sa nagradom
      if (ev.e === 'boss') {
        // mehanika bosa: velika najava (sta uraditi) i objasnjenje cake pri prvoj upotrebi
        if (ev.kind === 'alert') banner(alertText(ev.text, getLang()), ms, Math.max(1.5, ev.t ?? 2), 'alert');
        else if (ev.kind === 'hint' && ms > bannerUntil) banner(ev.text, ms, 4, 'phase');
        if (ev.kind === 'enter') bossIntro(ev, ms);
        else if (ev.kind === 'phase' && ev.name)
          banner(`${content.unit(ev.boss)?.name ?? ''}: ${ev.name}`, ms, 3, 'danger');
        else if (ev.kind === 'armor') {
          const name = content.unit(ev.boss)?.name ?? '';
          banner(tx(ev.on ? 'boss.armorOn' : 'boss.armorOff', { name }), ms, 3.5, ev.on ? 'danger' : 'good');
        } else if (ev.kind === 'down') {
          const by = ev.item ? s.byId?.get(ev.to) : null;
          const drop = by
            ? ` · ${tx('boss.drop', { hero: by.name, item: content.item(ev.item)?.name ?? ev.item })}`
            : '';
          banner(`${tx('boss.down', { name: ev.name, gold: ev.gold })}${drop}`, ms, 4, 'good');
        }
      }
      if (ev.e === 'levelup') flash.set(ev.id, ms + 1400);
      if (ev.e === 'transform') {
        flash.set(ev.id, ms + 2500);
        banner(`${s.byId?.get(ev.id)?.name ?? ''}: ${tx('transform')}`, ms, 3, 'good');
      }
      if (ev.e === 'event') {
        if (ev.kind === 'wish') {
          const w = s.mode.wishes?.pool.find(x => x.id === ev.id);
          banner(`${tx('wish', { name: w?.name ?? ev.id })}: ${w?.desc ?? ''} (${tx('wishDur')})`, ms, 5, 'wish');
        } else if (ev.kind === 'vote')
          return; // ponudu i odbrojavanje pokazuje vote-panel.js
        else if (ev.destroyed)
          banner(
            `${ev.kind === 'iceTower' ? tx('phase.towers') : tx('barracks')}: ${tx('destroyed')}`,
            ms,
            2.5,
            'good',
          );
        else if (ev.start && ev.text) banner(tx(ev.text), ms, 3.5, 'phase');
      }
    },
    // o: { hostActive, spectating, auto (Set), speed, paused, canWarp, cam ('auto'|'follow'|'free'), follow (id) }
    update(s, ms, players, o = {}) {
      if (ms > bannerUntil && bannerText) ((bannerText = ''), ($('banner').hidden = true));
      if (introUntil && ms > introUntil) ((introUntil = 0), ($('boss-intro').hidden = true));
      const w = s.well,
        ph = phaseOf(s),
        E = s.dir?.event;
      setStyle($('h-well'), 'width', `${pct(w.hp, w.maxHp)}%`);
      setText($('h-well-hp'), `${compact(Math.ceil(Math.max(0, w.hp)))} / ${compact(Math.ceil(w.maxHp))}`);
      setClass($('h-wellbox'), 'low', w.hp / w.maxHp < 0.3);
      setText($('h-phase'), ph?.text ? tx(ph.text) : stage || tx('obj.siege'));
      setText(
        $('h-obj'),
        E
          ? `${tx(E.def.text)} · ${tx('eventLeft', { s: Math.ceil(realSec(Math.max(0, (E.def.dur || 0) - E.t))) })}`
          : tx(ph?.objective ?? 'obj.siege'),
      );
      setClass($('h-obj'), 'event', !!E);
      setText($('h-level'), s.difficulty);
      setText($('h-time'), clock(realSec(s.t)));
      setText($('h-kills'), compact(s.kills ?? 0));
      setText($('h-wave'), s.td ? s.td.wave : (s.dir?.wave ?? 0));
      // TD: talas i odbrojavanje gradnje (i telefonima kao `stage`)
      const td = s.td;
      if (td) {
        const of = s.mode.td?.waves?.count ?? 1,
          every = s.mode.td?.waves?.bossEvery ?? 0,
          next = td.wave + 1;
        // sledeca kapija: najava sa odbrojavanjem pred njenim talasom („Talas 3: otvara se SEVERNA kapija za 20 s")
        const gate = nextGates(s),
          gateMsg = gate
            ? gateText(
                getLang(),
                gate.n,
                gate.lanes.map(l => l.side),
                gate.t,
              )
            : '';
        stage =
          td.state === 'build'
            ? gate && gate.n === next
              ? gateMsg
              : tx('td.build', { n: next, s: Math.ceil(realSec(Math.max(0, td.t))) })
            : tx('td.wave', { n: td.wave, of });
        setText($('h-phase'), tx('td.wave', { n: td.wave, of }));
        setText(
          $('h-obj'),
          td.state === 'build'
            ? `${stage}${every && next % every === 0 ? ` · ${tx('td.bossNext')}` : ''}`
            : gate && gate.n === next
              ? gateMsg
              : tx('obj.td'),
        );
        setClass($('h-obj'), 'gate-next', !!gate && gate.n === next);
        gateMarks = gate ? gate.lanes : [];
        s0 = s;
      }
      const list = [...players.values()].filter(p => s.players[p.id]);
      updateCards(list, s, ms, o);
      updateBoss(s);
      updateWatch(s, list, o);
      // mini-mapa menja velicinu sa mapom i prozorom: paneli racunara stoje levo od nje (CSS --mm-w, --mm-h).
      // Racuna se istim pravilom kao minimap.js (ne meri DOM: platno je skriveno dok se prvi put ne nacrta).
      if (map?.size && mmKey !== `${innerWidth}x${innerHeight}`) {
        mmKey = `${innerWidth}x${innerHeight}`;
        const L = minimapLayout(map, innerWidth, innerHeight);
        setStyle(document.documentElement, '--mm-w', `${L.w + L.margin}px`);
        setStyle(document.documentElement, '--mm-h', `${L.h + L.margin}px`);
      }
      // paneli racunara kao igraca: pogled 10x u sekundi (isti kao telefonu)
      const me = s.players[hostId] && players.has(hostId) && o.hostActive !== false;
      const who = pid => players.get(pid)?.name || s.players[pid]?.name || '';
      votePanel.update(s.over ? null : voteView(s, me ? hostId : null), !!me, who);
      if (!me) (host.update(null), talentPanel.update(null, null), actCol.update(null));
      else if (ms - hostViewAt > 100) {
        hostViewAt = ms;
        hostView = viewFor(s, hostId);
        host.update(s.over ? null : hostView);
        const h = s.players[hostId];
        if (tree.h !== h) tree = { h, t: treeView(h) };
        talentPanel.update(tree.t, s.over ? null : hostView.talents);
        actCol.update(s.over ? null : hostView, actOpen());
      }
      if (s.over && !endShown) ((endShown = true), showEnd(s, list));
    },
    // --- racunar kao igrac (main.js ih vezuje za desktop ulaz)
    // desktop.onPanel: 'shop' | 'inv' | null
    panel: name => {
      if (name === 'talents') return talentPanel.toggle();
      if (!name) talentPanel.toggle(false);
      host.panel(name);
    },
    // klik na tlo { x, z } (posle pickGround): true = otvorena prodavnica, klik ne zakljucava metu
    // TD: otvorena traka kula uzima brojeve (izbor kule) pre magija; vrsta u ruci za krug na tlu
    // 7 8 9 prvo pripadaju otvorenom izboru (zelja, prva magija, poboljsanje)
    tdKey: code =>
      mode === 'game' &&
      !!hostView &&
      !(/^Digit[789]$/.test(code) && (hostView.vote || hostView.choice || hostView.talents?.first)) &&
      host.tdKey(code),
    get buildOpen() {
      return mode === 'game' && !!hostView && host.buildOpen;
    },
    groundClick: p => mode === 'game' && !!hostView && host.groundClick(p),
    placeSel: () => mode === 'game' && host.placeSel(),
    // TD: strelica na ivici ekrana prema ulazu koji se otvara sledeci, dok je izvan kadra (zove se svaki frejm)
    placeGates() {
      const list = mode === 'game' ? gateMarks : [];
      while (gateArrows.length < list.length) {
        const a = document.createElement('div');
        a.className = 'gate-arrow';
        a.innerHTML = '<i></i><b></b>';
        $('hud').append(a);
        gateArrows.push(a);
      }
      // okvir za strelice: ispod gornjih traka, iznad kartica i torbe, desno od kolone akcija
      const W = innerWidth,
        H = innerHeight,
        M = 44,
        top = 120,
        bottom = H - 200,
        left = 80,
        right = W - 80;
      gateArrows.forEach((a, k) => {
        const g = list[k],
          p = g ? opts.toScreen?.(g.x, 1, g.z) : null;
        const inside = p && p.x > M && p.y > M && p.x < W - M && p.y < H - M;
        a.hidden = !g || inside;
        if (a.hidden) return;
        // pravac od sredine okvira ka ulazu (iza kamere: po mapi), pa do ivice okvira
        const cx = (left + right) / 2,
          cy = (top + bottom) / 2;
        let dx = (p?.x ?? cx) - cx,
          dy = (p?.y ?? 0) - cy;
        if (!p) [dx, dy] = [g.x - (s0?.well?.x ?? g.x), g.z - (s0?.well?.z ?? g.z)];
        const k2 = Math.min((right - cx) / Math.max(1e-3, Math.abs(dx)), (bottom - cy) / Math.max(1e-3, Math.abs(dy)));
        a.style.left = `${Math.round(cx + dx * k2)}px`;
        a.style.top = `${Math.round(cy + dy * k2)}px`;
        a.querySelector('i').style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
        a.querySelector('b').textContent = sideShort(g.side, getLang());
      });
    },
    // da li se predmet na mestu i moze upotrebiti (Z X C V B N)
    canUse: i => !!hostView?.inventory?.[i]?.usable,
  };
  onLang(relabel);
  relabel();
  return api;
}
