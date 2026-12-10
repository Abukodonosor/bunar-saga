// HUD i lobi velikog ekrana (vlasnik: HUD). main.js javlja stanje, ovaj modul crta HTML koji se cita sa kauca:
// timska traka (bunar, faza, vreme, ubistva, talas), kartice igraca (zivot, iskustvo, zlato, 4 magije sa
// hladjenjem), natpisi, traka bosa, zavrsni ekran i paneli za igraca na racunaru. Donji desni ugao (~25% x 25%)
// ostaje slobodan za mini-mapu.
import { tx, getLang, nextLang, onLang } from './lang.js';
import { $, el, esc, setText, setHtml, setStyle, setClass, setHidden, replay } from './ui-dom.js';
import {
  DIFFICULTIES,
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
import { minimapLayout } from './minimap.js';
import { xpToNext } from '../engine/sim/heroes.js';
import { phaseOf } from '../engine/sim/director.js';
import { viewFor } from '../engine/sim/view.js';

const HOST_KEYS = ['Q', 'E', 'R', 'F'];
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
export function createHud({ content, hostId, map = null, send = null }) {
  let bannerUntil = 0,
    bannerText = '',
    stage = '',
    roomCode = '',
    mode = 'lobby',
    lastList = [],
    cardsKey = '',
    cards = new Map(), // id igraca -> elementi kartice
    endShown = false,
    hostView = null,
    hostViewAt = -1e9,
    mmKey = '',
    difficulty = load('tda.diff', DIFFICULTIES, 'normal'),
    fx = load('tda.fx', ['low', 'high'], 'high');
  const flash = new Map(); // id igraca -> do kada kartica treperi (novi nivo)
  const host = createHostPanels({ root: $('host-panels'), map, content, send: m => send?.(m) });

  // ---------------- staticki tekstovi (data-t) i podesavanja
  function relabel() {
    document.documentElement.lang = getLang();
    for (const e of document.querySelectorAll('[data-t]')) setText(e, tx(e.dataset.t));
    setText($('set-lang-v'), tx('lang.name'));
    setText($('set-fx-v'), fx === 'low' ? tx('fxLow') : tx('fxHigh'));
    setText($('set-diff-v'), tx(`diff.${difficulty}`));
    for (const d of DIFFICULTIES) setClass($(`diff-${d}`), 'on', d === difficulty);
    for (const d of DIFFICULTIES) setText($(`diff-${d}`), tx(`diff.${d}`));
    setClass($('set-fx'), 'on', fx === 'high');
    if (mode === 'lobby') api.lobby(lastList);
    cardsKey = ''; // kartice se prave ponovo sa novim tekstovima
    endShown = false;
    host.relabel();
    if (roomCode) api.room(roomCode);
  }
  const setDifficulty = d => {
    if (!DIFFICULTIES.includes(d)) return;
    difficulty = d;
    save('tda.diff', d);
    relabel();
  };
  const toggleFx = () => {
    fx = fx === 'low' ? 'high' : 'low';
    save('tda.fx', fx);
    relabel();
  };
  $('settings').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'set-lang') nextLang();
    if (b.id === 'set-fx') toggleFx();
    if (b.dataset.diff) setDifficulty(b.dataset.diff);
  });
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (mode === 'lobby') {
      if (e.code === 'KeyL') nextLang();
      if (e.code === 'KeyG') setDifficulty(cycle(DIFFICULTIES, difficulty, e.shiftKey ? -1 : 1));
      if (e.code === 'KeyF') toggleFx();
      return;
    }
    if (mode === 'game' && host.key(e.code)) e.preventDefault();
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
        names = displayNames(isHost ? '' : p.name, h.name);
      const lvl = el('span', 'lvl'),
        main = el('b', 'main', names.main),
        sub = el('small', 'sub', names.sub),
        tf = el('span', 'tf', `★ ${tx('transformed')}`);
      const hpFill = el('i'),
        hpTxt = el('span'),
        hp = el('div', 'bar hp', [hpFill, hpTxt]);
      const xpFill = el('i'),
        xp = el('div', 'bar xp', [xpFill]);
      const gold = el('span', 'gold-chip'),
        abils = h.def.abilities.slice(0, 4).map((ab, i) => {
          const mk = el('span', 'mk', abilityMark(ab.name)),
            num = el('b', 'cdn'),
            a = el('div', `ab tone-${abilityTone(ab.tags)}${i === 3 ? ' ult' : ''}`, [
              mk,
              el('i', 'sweep'),
              num,
              isHost ? el('kbd', '', HOST_KEYS[i]) : null,
            ]);
          a.title = ab.name;
          return { a, num, wasReady: true };
        });
      const dead = el('div', 'dead-ov'),
        card = el('div', `pcard${isHost ? ' me' : ''}`, [
          el('div', 'pc-head', [lvl, el('div', 'names', [main, sub]), tf]),
          hp,
          xp,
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
      if (isHost) card.append(el('span', 'kb-tag', tx('keyboard')));
      setStyle(card, '--pc', p.color);
      root.append(card);
      cards.set(p.id, { card, lvl, tf, hpFill, hpTxt, xpFill, gold, abils, dead });
    }
  }
  function updateCards(list, s, ms) {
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
      setStyle(c.hpFill, 'width', `${pct(h.hp, h.maxHp)}%`);
      setText(c.hpTxt, `${Math.ceil(Math.max(0, h.hp))} / ${Math.ceil(h.maxHp)}`);
      const need = xpToNext(s, h.level);
      setStyle(c.xpFill, 'width', `${need > 0 ? pct(h.xp, need) : 100}%`);
      setText(c.gold, compact(h.gold));
      setText(c.dead, h.dead ? `✝ ${tx('respawn', { s: Math.ceil(Math.max(0, h.respawnT)) })}` : '');
      h.def.abilities.slice(0, 4).forEach((ab, i) => {
        const x = c.abils[i],
          cd = h.cds[i] ?? 0,
          ready = cd <= 0 && !h.dead;
        setStyle(x.a, '--cd', cdFrac(cd, cd > 0 ? Math.max(cd, cdMaxOf(h, ab)) : 0).toFixed(3));
        setText(x.num, cdText(cd));
        setClass(x.a, 'ready', ready);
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
  function updateBoss(s) {
    let boss = null;
    for (const e of s.enemies) if (e.boss && !e.dead && (e.area ?? 'main') === s.area) boss = e;
    setHidden($('bossbar'), !boss);
    if (!boss) return;
    setText($('boss-name'), content.unit(boss.kind)?.name ?? boss.kind);
    setStyle($('boss-fill'), 'width', `${pct(boss.hp, boss.maxHp)}%`);
    setText($('boss-hp'), `${compact(Math.ceil(boss.hp))} / ${compact(Math.ceil(boss.maxHp))}`);
  }

  // ---------------- zavrsni ekran
  function showEnd(s, list) {
    $('end').hidden = false;
    $('end').dataset.result = s.over;
    setText($('end-title'), s.over === 'won' ? tx('won') : tx('lost'));
    setText(
      $('end-stats'),
      `${tx('time')} ${clock(s.t)} · ${compact(s.kills ?? 0)} ${tx('kills')} · ${tx('wave')} ${s.dir?.wave ?? 0}`,
    );
    const head = ['', tx('statLevel'), tx('statKills'), tx('statDamage'), tx('statGold')];
    const rows = list.map(p => {
      const h = s.players[p.id],
        n = displayNames(p.id === hostId ? '' : p.name, h.name);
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

  const api = {
    get banner() {
      return bannerText;
    },
    get stage() {
      return stage;
    },
    // izabrana tezina ('easy' | 'normal' | 'hard' | 'extreme') za createSiege
    get difficulty() {
      return difficulty;
    },
    // 'low' | 'high' (isto sto i localStorage 'tda.fx')
    get fx() {
      return fx;
    },
    room(code) {
      roomCode = code;
      setText($('room-code'), code);
      setText($('h-room'), `${tx('code')}: ${code}`);
    },
    joinUrl(url) {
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
      if (m === 'lobby') api.lobby(lastList);
    },
    lobby(list) {
      lastList = list;
      setHtml(
        $('lobby-list'),
        list.length
          ? list
              .map(p => {
                const def = content.hero(p.hero),
                  isHost = p.id === hostId,
                  n = displayNames(isHost ? '' : p.name, def?.name ?? p.hero),
                  ok = isHost || p.ready,
                  cls = heroClass(def);
                return (
                  `<div class="seat" style="--pc:${esc(p.color)}"><span class="dot"></span>` +
                  `<span class="who"><b>${esc(n.main)}</b>${n.sub ? `<small>${esc(n.sub)}</small>` : ''}${isHost ? `<small class="kb">${esc(tx('keyboard'))}</small>` : ''}</span>` +
                  `<span class="cls ${cls}">${esc(tx(`class.${cls}`))}</span>` +
                  `<span class="st ${ok ? 'ok' : ''}">${esc(ok ? tx('ready') : tx('picking'))}</span></div>`
                );
              })
              .join('')
          : `<p class="hint">${esc(tx('empty'))}</p>`,
      );
      const phones = list.filter(p => p.id !== hostId);
      setText($('lobby-hint'), !list.length ? tx('empty') : phones.length ? tx('waitReady') : tx('start'));
    },
    // natpisi iz dogadjaja simulacije
    event(ev, s, ms) {
      if (ev.e === 'phase') ((stage = tx(ev.text)), banner(tx(ev.text), ms, 3, 'phase'));
      if (ev.e === 'wave' && ev.final) banner(tx('phase.final'), ms, 3, 'danger');
      if (ev.e === 'teleport') banner(ev.to === 'main' ? tx('back') : tx('teleport'), ms, 2.5, 'phase');
      if (ev.e === 'spawn' && ev.boss)
        banner(`${tx('boss')}: ${content.unit(ev.kind)?.name ?? ev.kind}`, ms, 3, 'danger');
      if (ev.e === 'kill' && ev.boss) banner(tx('bossDown'), ms, 3, 'good');
      if (ev.e === 'levelup') flash.set(ev.id, ms + 1400);
      if (ev.e === 'transform') {
        flash.set(ev.id, ms + 2500);
        banner(`${s.byId?.get(ev.id)?.name ?? ''}: ${tx('transform')}`, ms, 3, 'good');
      }
      if (ev.e === 'event') {
        if (ev.kind === 'vote') banner(tx('vote'), ms, 4, 'good');
        else if (ev.kind === 'wish') banner(tx('wish'), ms, 2.5, 'good');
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
    update(s, ms, players) {
      if (ms > bannerUntil && bannerText) ((bannerText = ''), ($('banner').hidden = true));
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
          ? `${tx(E.def.text)} · ${tx('eventLeft', { s: Math.ceil(Math.max(0, (E.def.dur || 0) - E.t)) })}`
          : tx(ph?.objective ?? 'obj.siege'),
      );
      setClass($('h-obj'), 'event', !!E);
      setText($('h-time'), clock(s.t));
      setText($('h-kills'), compact(s.kills ?? 0));
      setText($('h-wave'), s.dir?.wave ?? 0);
      const list = [...players.values()].filter(p => s.players[p.id]);
      updateCards(list, s, ms);
      updateBoss(s);
      // mini-mapa menja velicinu sa mapom i prozorom: paneli racunara stoje levo od nje (CSS --mm-w, --mm-h).
      // Racuna se istim pravilom kao minimap.js (ne meri DOM: platno je skriveno dok se prvi put ne nacrta).
      if (map?.size && mmKey !== `${innerWidth}x${innerHeight}`) {
        mmKey = `${innerWidth}x${innerHeight}`;
        const L = minimapLayout(map, innerWidth, innerHeight);
        setStyle(document.documentElement, '--mm-w', `${L.w + L.margin}px`);
        setStyle(document.documentElement, '--mm-h', `${L.h + L.margin}px`);
      }
      // paneli racunara kao igraca: pogled 10x u sekundi (isti kao telefonu)
      const me = s.players[hostId] && players.has(hostId);
      if (!me) host.update(null);
      else if (ms - hostViewAt > 100) {
        hostViewAt = ms;
        hostView = viewFor(s, hostId);
        host.update(s.over ? null : hostView);
      }
      if (s.over && !endShown) ((endShown = true), showEnd(s, list));
    },
    // --- racunar kao igrac (main.js ih vezuje za desktop ulaz)
    // desktop.onPanel: 'shop' | 'inv' | null
    panel: name => host.panel(name),
    // klik na tlo { x, z } (posle pickGround): true = otvorena prodavnica, klik ne zakljucava metu
    groundClick: p => mode === 'game' && !!hostView && host.groundClick(p),
    // desktop.potionSlot
    potionSlot: () => host.potionSlot(),
  };
  onLang(relabel);
  relabel();
  return api;
}
