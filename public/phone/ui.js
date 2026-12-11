// Telefon kontroler za hero siege: svi ekrani (ulaz, cekanje, izbor junaka, igra, kraj) i paneli (torba, radnja,
// glasanje, smrt, izbor poboljsanja, podesavanja). Ne zna za mrezu: dobija send(msg) i view sa domacina (ili lazni
// view u public/dev/pad.html). Sve sto se prikazuje prolazi kroz parseView/parseViewExt i ide u DOM kao textContent.
// Dva prikaza igre (jedno dugme ih menja): A = kontroler (gleda se veliki ekran), B = igra na telefonu (game3d.js,
// polozeno, 3D iz snimaka domacina). Isti HUD i iste palice; B samo menja raspored (klasa .vb) i dodaje svet ispod.
import { parseView, QMAX, PICK_GROUPS } from '../engine/net/protocol.js';
import { bindSticks } from '../engine/input/sticks.js';
import { timedSender } from '../engine/input/sender.js';
import { parseRoomCode } from '../logic/net.js';
import { tr, toggleLang, onLang, getLang, setLang, LANGS } from './i18n.js';
import { statLines, shopBlock, cdFrac, fmtSec, mapRect, qToPx, tapToWorld, nearestIndex } from './logic.js';
import { parseViewExt, shopInReach, contextActions, quickSlots, itemMeta, recipeParts } from './view-ext.js';
import { iconEl, glyphEl } from './icons.js';
import { createPortraits } from './portrait.js';
import { filterHeroes, randomHero, initials, mergeHeroInfo } from './pick-logic.js';
import { HUD_ICONS } from './hud-icons.js';
import { abilityArc, stickAnchors } from './layout.js';
import {
  loadStickPrefs,
  saveStickPrefs,
  STICK_SIZES,
  loadView,
  saveView,
  loadGfx,
  saveGfx,
  GFX,
  loadPick,
  savePick,
} from './prefs.js';

const TAP_MS = 250, // kratak dodir u B (bez pomeranja) = izbor mete u svetu
  TAP_PX = 14;

const SCREENS = ['join', 'wait', 'pick', 'play', 'end'];

function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v);
  }
  e.append(...kids.filter(x => x !== null && x !== undefined));
  return e;
}
// dugme koje reaguje na pointerdown (bez kasnjenja klika), ali ne pokrece palicu ispod
function press(el, f) {
  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    if (!el.disabled) f(e);
  });
  return el;
}

export function createPhoneUI(root, opts = {}) {
  const send = opts.send ?? (() => {});
  const buzz = p => {
    try {
      navigator.vibrate?.(p);
    } catch {
      /* bez vibracije */
    }
  };
  let view = parseView({ k: 'view' }),
    screen = null,
    panel = null, // 'inv' | 'shop' | null
    invSel = null,
    myVote = null,
    tapMark = null, // { qx, qz, t } trenutni odziv na tap mini-mape
    lastLvl = 0,
    wasDead = false,
    toastTimer = null,
    ext = parseViewExt(null), // dopune v2 (prodavnice-kule, brzi napici, povratak, izbor, kapije, kule)
    shopSel = null, // id kule cija je prodavnica otvorena
    choiceSent = null, // izbor poslat za ovaj nivo (popup se skriva dok domacin ne javi novi)
    viewMode = opts.viewMode ?? loadView(), // 'A' | 'B'
    stickPrefs = loadStickPrefs(),
    gfxLevel = loadGfx(),
    g3d = null, // prikaz B (ucitava se tek kad zatreba)
    g3dLoading = null,
    lastGapAsk = 0,
    shopTitle = null,
    meta = new Map(); // id predmeta -> { icon, rarity, recipe } (7.11)

  // ---------------- kostur
  const scr = Object.fromEntries(SCREENS.map(s => [s, h('section', { class: `scr scr-${s}`, hidden: '' })]));
  const langBtn = () => press(h('button', { class: 'lang small', text: tr('lang') }), () => toggleLang());
  const toast = h('div', { class: 'toast', hidden: '' });
  root.classList.add('phone');
  root.append(...Object.values(scr), toast);

  // ulaz
  const codeIn = h('input', {
    class: 'code',
    maxlength: '4',
    autocomplete: 'off',
    autocapitalize: 'characters',
    spellcheck: 'false',
    inputmode: 'text',
  });
  const joinErr = h('p', { class: 'err' });
  const doJoin = () => {
    const room = parseRoomCode(codeIn.value);
    if (!room) return (joinErr.textContent = tr('join.bad'));
    joinErr.textContent = '';
    opts.onJoin?.(room);
  };
  codeIn.addEventListener('keydown', e => e.key === 'Enter' && doJoin());
  scr.join.append(
    h(
      'div',
      { class: 'card join' },
      h('h1', { class: 'logo', 'data-t': 'join.title' }),
      h('label', { 'data-t': 'join.code' }),
      codeIn,
      h('button', { class: 'big go', 'data-t': 'join.btn', onclick: doJoin }),
      joinErr,
      langBtn(),
    ),
  );

  // cekanje
  const waitText = h('p', { class: 'wait-text' });
  scr.wait.append(h('div', { class: 'card' }, h('div', { class: 'spinner' }), waitText));

  // ---------------- izbor junaka: kartice sa portretom (voxel model), filteri, detalj sa 3D pregledom i magijama
  // Dodir na karticu otvara detalj; tek "Izaberi" salje { k: 'pick' }. Izbor se pamti ('tda.pick') i posle
  // ponovnog ulaska salje sam (resendPick).
  let pickFilter = { group: 'all', cls: 'all' },
    pickDetail = null, // id junaka u detalju
    portraits = null; // createPortraits() tek kad zatreba
  const heroInfo = new Map(); // id -> { abilities, passive } (stize jednom, view.heroInfo)
  const cards = new Map(); // id -> { b, img, ini, taken }
  const getPortraits = () => (portraits ??= createPortraits());
  const heroGrid = h('div', { class: 'heroes' });
  const readyBtn = press(h('button', { class: 'big ready' }), () => {
    if (!view.pick) return showToast(tr('pick.none'));
    send({ k: 'ready', v: !view.ready });
    buzz(15);
  });
  const randomBtn = press(h('button', { class: 'random', 'data-t': 'pick.random' }), () => {
    const id = randomHero(filterHeroes(view.heroes, pickFilter), Math.random, view.pick);
    if (id) choose(id);
  });
  const pickCount = h('p', { class: 'dim' });
  const pickMine = h('b', { class: 'pick-mine' });
  const filters = h('div', { class: 'pick-filters' });
  const detail = h('div', { class: 'pick-detail', hidden: '' });
  scr.pick.append(
    h('div', { class: 'pick-top' }, h('h1', { class: 'logo', 'data-t': 'pick.title' }), langBtn(), gearBtn()),
    filters,
    heroGrid,
    h('div', { class: 'pick-bottom' }, h('div', { class: 'pick-who' }, pickMine, pickCount), randomBtn, readyBtn),
    detail,
  );
  function choose(id) {
    send({ k: 'pick', hero: id });
    savePick(id);
    buzz(15);
    closeDetail();
  }
  function closeDetail() {
    pickDetail = null;
    detail.hidden = true;
    portraits?.closePreview();
  }
  const heroById = id => view.heroes.find(x => x.id === id);
  const clsText = hr => (hr.cls ? tr(`pick.${hr.cls}`) : '');
  // portret: inicijali u boji druzine dok se model ne nacrta
  function portraitBox(hr, cls = 'pt') {
    const ini = h('span', { class: 'ini', text: initials(hr.name) });
    const img = h('img', { alt: '', hidden: '' });
    const box = h('span', { class: cls, style: `--hc:${hr.color ?? '#7a5a32'}` }, ini, img);
    if (hr.model)
      getPortraits()
        .get(hr.model)
        .then(url => url && ((img.src = url), (img.hidden = false), (ini.hidden = true)));
    return { box, img, ini };
  }
  function card(hr) {
    let c = cards.get(hr.id);
    if (!c) {
      const pt = portraitBox(hr);
      const taken = h('em', { class: 'taken', hidden: '' });
      const role = h('small');
      const badge = h('span', { class: 'cls' });
      const b = press(
        h('button', { class: 'hero-card', 'data-id': hr.id }, pt.box, h('b', { text: hr.name }), role, badge, taken),
        () => openDetail(hr.id),
      );
      c = { b, taken, role, badge };
      cards.set(hr.id, c);
    }
    c.role.textContent = hr.role;
    c.badge.textContent = clsText(hr);
    c.badge.className = `cls ${hr.cls ?? ''}`;
    c.badge.hidden = !hr.cls;
    c.taken.hidden = !hr.takenBy;
    c.taken.textContent = hr.takenBy ? `P${hr.takenBy} ${hr.takenName}`.trim() : '';
    c.b.classList.toggle('sel', view.pick === hr.id);
    c.b.classList.toggle('is-taken', !!hr.takenBy);
    return c.b;
  }
  function renderFilters() {
    const seg = (items, cur, f) =>
      h(
        'div',
        { class: 'seg' },
        ...items.map(([v, key]) => press(h('button', { class: v === cur ? 'on' : '', text: tr(key) }), () => f(v))),
      );
    const groups = PICK_GROUPS.filter(g => view.heroes.some(x => x.group === g));
    filters.hidden = !groups.length && !view.heroes.some(x => x.cls);
    filters.replaceChildren(
      seg(
        [['all', 'pick.all'], ...groups.map(g => [g, `grp.${g}`])],
        pickFilter.group,
        v => ((pickFilter = { ...pickFilter, group: v }), renderPick()),
      ),
      seg(
        [
          ['all', 'pick.all'],
          ['melee', 'pick.melee'],
          ['ranged', 'pick.ranged'],
        ],
        pickFilter.cls,
        v => ((pickFilter = { ...pickFilter, cls: v }), renderPick()),
      ),
    );
  }
  function openDetail(id) {
    pickDetail = id;
    renderDetail();
    buzz(10);
  }
  // dno detalja: menja se sa svakim pogledom (zauzet, izabran) bez ponovnog pokretanja 3D pregleda
  const pdFoot = h('div', { class: 'pd-foot' });
  function renderDetailFoot() {
    const hr = heroById(pickDetail);
    if (!hr) return closeDetail();
    const mine = view.pick === hr.id;
    const btn = press(
      h('button', { class: `big choose${mine ? ' on' : ''}`, text: tr(mine ? 'pick.chosen' : 'pick.choose') }),
      () => choose(hr.id),
    );
    pdFoot.replaceChildren(
      ...(hr.takenBy
        ? [h('em', { class: 'taken', text: tr('pick.takenBy', { slot: hr.takenBy, name: hr.takenName }) }), btn]
        : [btn]),
    );
  }
  function renderDetail() {
    const hr = pickDetail && heroById(pickDetail);
    detail.hidden = !hr;
    if (!hr) return portraits?.closePreview();
    const info = heroInfo.get(hr.id);
    const pv = h('div', { class: 'pv3d' }, portraitBox(hr, 'pt big').box, h('small', { 'data-t': 'pick.rotate' }));
    const abil = (a, tag, cls = '') =>
      h(
        'li',
        { class: cls },
        h('b', { text: a.name }),
        tag ? h('em', { text: tr(tag) }) : null,
        h('p', { text: a.desc }),
      );
    detail.replaceChildren(
      h(
        'div',
        { class: 'pd-head' },
        h(
          'div',
          {},
          h('h2', { text: hr.name }),
          h(
            'small',
            {},
            h('span', { class: `cls ${hr.cls ?? ''}`, text: clsText(hr) }),
            ` ${hr.role}${hr.group ? ` · ${tr(`grp.${hr.group}`)}` : ''}`,
          ),
        ),
        press(h('button', { class: 'close', text: '✕', 'aria-label': 'close' }), () => closeDetail()),
      ),
      h(
        'div',
        { class: 'pd-body' },
        pv,
        h(
          'ul',
          { class: 'pd-abils' },
          ...(info
            ? [
                info.passive ? abil(info.passive, 'pick.passive', 'passive') : null,
                ...info.abilities.map(a => abil(a, a.ult ? 'pick.ult' : null, a.ult ? 'ult' : '')),
              ]
            : [h('li', { class: 'dim', text: tr('pick.noInfo') })]),
        ),
      ),
      pdFoot,
    );
    renderDetailFoot();
    applyText();
    if (hr.model) getPortraits().preview(pv, hr.model);
  }

  // ---------------- igra: dve palice, cetiri magije oko desnog palca, sve ostalo iza malih ikonica gore
  const layer = h('div', { class: 'sticks' });
  const hint = (cls, key) => h('div', { class: `hint ${cls}` }, h('b', { 'data-t': key }));
  const hintL = hint('hint-l', 'hud.move');
  const hintR = hint('hint-r', 'hud.aim');
  hintR.append(h('small', { 'data-t': 'hud.auto' }));
  layer.append(hintL, hintR);

  const slotChip = h('span', { class: 'chip slot' });
  const transChip = h('span', { class: 'chip trans', text: '★', hidden: '' });
  const bar = cls => {
    const fill = h('i');
    const label = h('span');
    return { el: h('div', { class: `bar ${cls}` }, fill, label), fill, label };
  };
  const hpBar = bar('hp');
  const xpBar = bar('xp');
  const goldEl = h('span', { class: 'gold' });
  // mala ikonica: pixel slicica, natpis samo za citace ekrana, opcioni broj (badge) i traka napretka (meter)
  const ico = (cls, glyph, key, f) => {
    const b = press(
      h(
        'button',
        { class: `ico ${cls}`, 'data-tl': key },
        h('i', { class: 'sweep' }),
        glyph ? glyphEl(HUD_ICONS[glyph], 24) : null,
        h('em', { class: 'nb', hidden: '' }),
      ),
      f,
    );
    return b;
  };
  const badge = (b, text) => {
    const e = b.querySelector('.nb');
    e.textContent = text ?? '';
    e.hidden = !text;
  };
  const invBtn = ico('inv-btn', 'bag', 'hud.inv', () => openPanel('inv'));
  // prodavnica: uvek na istom mestu, svetli kad je kula-prodavnica (ili radnja kod bunara) u dometu; nikad se ne
  // otvara sama. Daleko od kule: kratka poruka umesto praznog panela.
  const shopBtn = ico('shop-btn', 'shop', 'hud.shop', () => {
    const near = shopInReach(ext, shopSel);
    if (ext.shops.length && !near) return showToast(tr('shop.towerFar'));
    if (near) shopSel = near.id;
    openPanel('shop');
    buzz(10);
  });
  const mapBtn = ico('map-btn', 'map', 'hud.mapBtn', () => openPanel('map'));
  mapBtn.append(h('b', { class: 'meter' }, h('i')));
  const toolsBtn = ico('tools-btn', 'tools', 'hud.tools', () => openPanel('acts'));
  // jedno dugme menja prikaz A <-> B (domacin saznaje preko { k: 'mode' })
  const modeBtn = ico('mode-btn', null, 'set.view', () => setMode(viewMode === 'B' ? 'A' : 'B'));
  const modeGlyphs = { A: glyphEl(HUD_ICONS.cube, 24), B: glyphEl(HUD_ICONS.pad, 24) };
  // brzi napici (view.quick, 7.2; stari domacin: jedan napitak) i povratak do bunara (7.3): jedan dodir, i u borbi
  const quick = h('span', { class: 'quick' });
  const recallBtn = ico('recall', 'home', 'hud.recall', () => {
    send({ k: 'recall' });
    buzz(20);
  });
  const gear = ico('gear', 'gear', 'set.title', () => toggleSettings());
  // auto: junak igra sam dok igrac ne dodirne palicu ili magiju (tada domacin sam gasi auto); telefon samo
  // prikazuje view.auto, a do sledeceg pogleda odmah pokaze novo stanje
  const autoBtn = press(h('button', { class: 'ico auto-btn', 'data-tl': 'hud.autoHint', text: 'AUTO' }), () => {
    send({ k: 'auto', v: !view.auto });
    view.auto = !view.auto;
    buzz(15);
    render();
  });
  const autoChip = h('span', { class: 'chip auto-chip', text: 'AUTO', hidden: '' });
  const icons = h(
    'div',
    { class: 'icons' },
    autoBtn,
    quick,
    recallBtn,
    toolsBtn,
    shopBtn,
    invBtn,
    mapBtn,
    modeBtn,
    gear,
  );
  const top = h(
    'div',
    { class: 'top' },
    h('div', { class: 'stat' }, slotChip, h('div', { class: 'bars' }, hpBar.el, xpBar.el), goldEl, transChip, autoChip),
    icons,
  );

  // zakljucana meta: mala kartica ispod trake, samo dok postoji (auto meta se ne prikazuje)
  const tgName = h('span', { class: 'tg-name' });
  const tgBar = bar('tg-hp');
  const tgOff = press(h('button', { class: 'tg-off', 'aria-label': 'unlock', text: '✕' }), () => {
    send({ k: 'target', id: null });
    tapMark = null;
    buzz(10);
  });
  const tgBox = h('div', { class: 'tgt' }, h('span', { class: 'tg-label' }), tgName, tgBar.el, tgOff);

  // traka bosa: ispod gornje trake (u oba prikaza), po jedan red za svakog bosa u oblasti (najvise 4)
  const bossBox = h('div', { class: 'bossb', hidden: '' });
  const bossRows = [];
  function bossRow(i) {
    if (bossRows[i]) return bossRows[i];
    const name = h('b', { class: 'bn' });
    const ph = h('small', { class: 'bp' });
    const b = bar('boss');
    const row = h('div', { class: 'brow' }, h('div', { class: 'bh' }, name, ph), b.el);
    bossBox.append(row);
    return (bossRows[i] = { row, name, ph, b });
  }

  // mini-mapa: u panelu iza ikonice mape (dodir na mapu bira metu)
  const mapCv = h('canvas', { class: 'minimap' });
  const wellBar = bar('well');
  mapCv.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    const b = mapCv.getBoundingClientRect();
    const r = mapRect(b.width, b.height, view.map.w, view.map.h);
    const p = tapToWorld(e.clientX - b.left, e.clientY - b.top, r, view.map.w, view.map.h);
    if (!p) return;
    send({ k: 'target', tap: p });
    const qx = (p.x / view.map.w) * QMAX,
      qz = (p.z / view.map.h) * QMAX;
    const i = nearestIndex([...view.map.en, ...view.map.bo], qx, qz, 40);
    const pts = [...view.map.en, ...view.map.bo];
    tapMark = i >= 0 ? { qx: pts[2 * i], qz: pts[2 * i + 1], t: performance.now() } : null;
    buzz(10);
    drawMap();
  });
  const mapPanel = h(
    'div',
    { class: 'panel mapp', hidden: '' },
    h('div', { class: 'ph' }, h('h2', { 'data-t': 'hud.mapBtn' }), closeBtn()),
    wellBar.el,
    h('div', { class: 'map-wrap' }, mapCv),
    h('small', { class: 'dim map-hint', 'data-t': 'hud.map' }),
  );
  // stvari u blizini (kapija, kula zamka): mali spisak ispod ikonice alata
  const acts = h('div', { class: 'acts' });
  const actsPanel = h('div', { class: 'panel actsp', hidden: '' }, acts);

  // magije: luk oko desnog palca (mesta racuna layout.js, isto kao centri palica)
  const abilBtns = [0, 1, 2, 3].map(i => {
    const name = h('span', { class: 'aname' });
    const cd = h('span', { class: 'acd' });
    const lvl = h('span', { class: 'badge lvl' });
    const star = h('span', { class: 'badge star', text: '★', hidden: '' });
    const b = h(
      'button',
      { class: `abil a${i}${i === 3 ? ' ult' : ''}` },
      h('i', { class: 'sweep' }),
      name,
      cd,
      lvl,
      star,
    );
    press(b, () => {
      const msg = { k: 'cast', slot: i };
      const aim = sticksApi?.sticks.aim();
      if (aim) Object.assign(msg, aim); // magija ide tamo gde desna palica nisani
      send(msg);
      buzz(i === 3 ? [20, 30, 40] : 15);
      b.classList.add('flash');
      setTimeout(() => b.classList.remove('flash'), 150);
    });
    return { b, name, cd, lvl, star };
  });
  const abil = h('div', { class: 'abils' }, ...abilBtns.map(a => a.b));
  // mesta magija po velicini ekrana (A ima vece dugmad: iza nema 3D sveta)
  function placeAbils() {
    const w = scr.play.clientWidth,
      hgt = scr.play.clientHeight;
    if (!w) return;
    const { btns } = abilityArc(w, hgt, { swap: stickPrefs.swap, big: viewMode === 'A' });
    btns.forEach((p, i) => {
      abilBtns[i].b.style.cssText += `;left:${p.x - p.r}px;top:${p.y - p.r}px;width:${2 * p.r}px;height:${2 * p.r}px`;
    });
  }

  const hud = h('div', { class: 'hud' }, top, bossBox, tgBox, abil);

  // torba
  const invGrid = h('div', { class: 'inv-grid' });
  const invCard = h('div', { class: 'item-card' });
  const invPanel = h(
    'div',
    { class: 'panel inv', hidden: '' },
    h('div', { class: 'ph' }, h('h2', { 'data-t': 'inv.title' }), h('span', { class: 'gold pgold' }), closeBtn()),
    h('div', { class: 'pbody' }, invGrid, invCard),
  );
  // radnja
  const shopFar = h('p', { class: 'far', 'data-t': 'shop.far' });
  const shopList = h('div', { class: 'shop-list' });
  const shopPanel = h(
    'div',
    { class: 'panel shop', hidden: '' },
    h(
      'div',
      { class: 'ph' },
      (shopTitle = h('h2', { 'data-t': 'shop.title' })),
      h('span', { class: 'gold pgold' }),
      closeBtn(),
    ),
    shopFar,
    shopList,
  );
  // glasanje
  const voteLeft = h('span', { class: 'vote-left' });
  const voteOpts = h('div', { class: 'vote-opts' });
  const voteOv = h(
    'div',
    { class: 'ov vote', hidden: '' },
    h('div', { class: 'vh' }, h('h2', { 'data-t': 'vote.title' }), voteLeft),
    voteOpts,
  );
  // smrt
  const deadText = h('p');
  const deadOv = h('div', { class: 'ov dead', hidden: '' }, h('h2', { 'data-t': 'dead.title' }), deadText);

  // izbor poboljsanja na nivou (7.4): tri kartice, ne pokriva palice
  const choiceTitle = h('h2');
  const choiceOpts = h('div', { class: 'choice-opts' });
  const choiceOv = h(
    'div',
    { class: 'ov choice', hidden: '' },
    choiceTitle,
    choiceOpts,
    h('small', { class: 'dim', 'data-t': 'choice.auto' }),
  );

  // podesavanja: mali panel, igra tece i palice rade dok je otvoren
  const setBody = h('div', { class: 'set-body' });
  const setPanel = h(
    'div',
    { class: 'panel settings', hidden: '' },
    h('div', { class: 'ph' }, h('h2', { 'data-t': 'set.title' }), closeSet()),
    setBody,
    h('small', { class: 'dim', 'data-t': 'set.note' }),
  );
  // prikaz B uspravno: zamoli da se telefon okrene (iOS Safari ne da zakljucavanje, pa samo ovo)
  const rotateOv = h(
    'div',
    { class: 'ov rotate' },
    h('div', { class: 'phone-icon' }),
    h('h2', { 'data-t': 'view.rotate' }),
    h('p', { 'data-t': 'view.rotateHint' }),
    press(h('button', { class: 'small', 'data-t': 'view.toA' }), () => setMode('A')),
  );
  const loadingOv = h('div', { class: 'ov loading3d', hidden: '' }, h('div', { class: 'spinner' }), h('p'));

  scr.play.append(layer, hud, deadOv, invPanel, shopPanel, mapPanel, actsPanel, voteOv, choiceOv, loadingOv, rotateOv);
  root.append(setPanel);

  // kraj
  const endTitle = h('h1', { class: 'logo' });
  scr.end.append(h('div', { class: 'card' }, endTitle, h('p', { class: 'dim', 'data-t': 'end.wait' })));

  function closeBtn() {
    return press(h('button', { class: 'close', text: '✕', 'aria-label': 'close' }), () => openPanel(null));
  }
  function gearBtn() {
    return press(h('button', { class: 'tb gear', text: '⚙', 'aria-label': 'settings' }), () => toggleSettings());
  }
  function closeSet() {
    return press(h('button', { class: 'close', text: '✕', 'aria-label': 'close' }), () => toggleSettings(false));
  }

  // ---------------- palice (iste u igri i na izboru junaka; podesavanja vaze za obe)
  const input = timedSender(m => send(m));
  let sticksApi = null;
  // centri nepokretnih palica: nisan pored luka magija (layout.js), da palac ne pritiska dugmad
  const anchorsFor = (w, hgt, R, swap) => stickAnchors(w, hgt, R, { swap, big: viewMode === 'A' });
  const stickOpts = () => ({
    mode: stickPrefs.mode,
    swap: stickPrefs.swap,
    aim: stickPrefs.aim,
    size: STICK_SIZES[stickPrefs.size],
    anchors: anchorsFor,
  });
  const ensureSticks = () => {
    if (!sticksApi && !scr.play.hidden)
      sticksApi = bindSticks(layer, {
        ...stickOpts(),
        onInput: out => {
          input.update(out);
          const s = sticksApi?.sticks.snapshot();
          hintL.hidden = !!s?.left.on || viewMode === 'B';
          hintR.hidden = !!s?.right.on || viewMode === 'B' || !stickPrefs.aim;
        },
      });
  };
  const applySticks = () => {
    sticksApi?.setOptions(stickOpts());
    for (const el of [scr.play]) {
      el.classList.toggle('swap', stickPrefs.swap);
      el.classList.toggle('no-aim', !stickPrefs.aim);
      el.classList.toggle('fixed-sticks', stickPrefs.mode === 'fixed');
    }
  };

  // kratak dodir u B (palica se nije pomerila): izbor mete u 3D svetu
  const taps = new Map();
  layer.addEventListener('pointerdown', e => {
    if (viewMode === 'B' && e.target === layer) taps.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp });
  });
  layer.addEventListener('pointerup', e => {
    const t0 = taps.get(e.pointerId);
    taps.delete(e.pointerId);
    if (!t0 || viewMode !== 'B' || !g3d) return;
    if (e.timeStamp - t0.t > TAP_MS || Math.hypot(e.clientX - t0.x, e.clientY - t0.y) > TAP_PX) return;
    tapWorld(e.clientX, e.clientY);
  });
  function tapWorld(x, y) {
    const p = g3d?.pick(x, y);
    if (!p) return null;
    if (p.id !== undefined) send({ k: 'target', id: p.id });
    else send({ k: 'target', tap: { x: Math.round(p.tap.x * 100) / 100, z: Math.round(p.tap.z * 100) / 100 } });
    buzz(10);
    return p;
  }

  // ---------------- prikaz A/B
  function setMode(m, { tell = true } = {}) {
    viewMode = m === 'B' ? 'B' : 'A';
    saveView(viewMode);
    if (tell) send({ k: 'mode', v: viewMode });
    if (viewMode === 'B') {
      // ceo ekran i polozeno gde browser dozvoljava (Android Chrome); iOS Safari dobija samo natpis "Okreni telefon"
      document.documentElement
        .requestFullscreen?.()
        .then(() => screen.orientation?.lock?.('landscape'))
        .catch(() => {});
      ensure3d();
    } else g3d?.stop();
    render();
    requestAnimationFrame(() => (placeAbils(), sticksApi?.relayout(), drawMap()));
  }
  function ensure3d() {
    if (g3d) {
      g3d.reset();
      if (screen === 'play') g3d.start();
      return Promise.resolve(g3d);
    }
    g3dLoading ??= (opts.load3d ?? (() => import('./game3d.js')))()
      .then(mod => {
        g3d = mod.createGame3D(scr.play, {
          gfx: gfxLevel,
          onGap: () => {
            // fale niske tabele (propusten snimak sa tabelom): zamoli domacina da posalje celu, najvise 1/s
            const now = performance.now();
            if (now - lastGapAsk > 1000) ((lastGapAsk = now), send({ k: 'mode', v: 'B' }));
          },
        });
        if (viewMode === 'B' && screen === 'play') g3d.start();
        // snimci koji su stigli dok se 3D ucitavao su propusteni (i tabela niski): zatrazi celu tabelu ponovo
        if (viewMode === 'B') send({ k: 'mode', v: 'B' });
        render();
        return g3d;
      })
      .catch(err => {
        g3dLoading = null;
        showToast(String(err?.message ?? err).slice(0, 80));
        setMode('A');
      });
    render();
    return g3dLoading;
  }

  // ---------------- podesavanja (palice, prikaz, grafika): menjaju se odmah, bez prekida igre
  const choiceRow = (label, items, cur, pick) =>
    h(
      'div',
      { class: 'set-row' },
      h('span', { text: tr(label) }),
      h(
        'div',
        { class: 'seg' },
        ...items.map(([v, key]) =>
          press(h('button', { class: v === cur ? 'on' : '', text: tr(key), 'data-v': String(v) }), () => pick(v)),
        ),
      ),
    );
  function renderSettings() {
    const p = stickPrefs;
    const setStick = patch => {
      stickPrefs = { ...stickPrefs, ...patch };
      saveStickPrefs(stickPrefs);
      applySticks();
      placeAbils();
      renderSettings();
    };
    setBody.replaceChildren(
      choiceRow(
        'set.stick',
        [
          ['floating', 'set.floating'],
          ['fixed', 'set.fixed'],
        ],
        p.mode,
        v => setStick({ mode: v }),
      ),
      choiceRow(
        'set.size',
        [
          ['s', 'set.sizeS'],
          ['m', 'set.sizeM'],
          ['l', 'set.sizeL'],
        ],
        p.size,
        v => setStick({ size: v }),
      ),
      choiceRow(
        'set.hands',
        [
          [false, 'set.right'],
          [true, 'set.left'],
        ],
        p.swap,
        v => setStick({ swap: v }),
      ),
      choiceRow(
        'set.aim',
        [
          [true, 'set.aimOn'],
          [false, 'set.aimOff'],
        ],
        p.aim,
        v => setStick({ aim: v }),
      ),
      choiceRow(
        'set.view',
        [
          ['A', 'view.toA'],
          ['B', 'view.toB'],
        ],
        viewMode,
        v => (setMode(v), renderSettings()),
      ),
      choiceRow(
        'set.gfx',
        GFX.map(g => [g, `set.gfx${g[0].toUpperCase()}${g.slice(1)}`]),
        gfxLevel,
        v => {
          gfxLevel = v;
          saveGfx(v);
          g3d?.setGfx(v);
          renderSettings();
        },
      ),
      choiceRow(
        'set.lang',
        LANGS.map(l => [l, `lang.${l}`]),
        getLang(),
        v => (setLang(v), renderSettings()),
      ),
    );
  }
  function toggleSettings(on = setPanel.hidden) {
    setPanel.hidden = !on;
    if (on) renderSettings();
  }

  // ---------------- prikaz
  function show(s) {
    if (screen === s) return;
    screen = s;
    for (const [k, el] of Object.entries(scr)) el.hidden = k !== s;
    sticksApi?.sticks.cancelAll();
    // izbor je gotov: oslobodi WebGL portreta (telefonu treba memorija za igru); slike portreta ostaju
    if (s !== 'pick') (closeDetail(), portraits?.dispose());
    input.update({ mx: 0, my: 0 });
    if (s === 'play')
      requestAnimationFrame(() => (ensureSticks(), applySticks(), placeAbils(), sticksApi?.relayout(), drawMap()));
    if (s === 'play' && viewMode === 'B') ensure3d();
    else g3d?.stop();
  }
  function applyText() {
    root.querySelectorAll('[data-t]').forEach(el => (el.textContent = tr(el.dataset.t)));
    root.querySelectorAll('.lang').forEach(el => (el.textContent = tr('lang')));
    // male ikonice: natpis za citace ekrana i dugi dodir (title)
    root.querySelectorAll('[data-tl]').forEach(el => {
      el.setAttribute('aria-label', tr(el.dataset.tl));
      el.title = tr(el.dataset.tl);
    });
  }
  function showToast(text) {
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast.hidden = true), 2200);
  }
  const setBar = (b, v, max, text) => {
    b.fill.style.width = `${Math.round((100 * v) / max)}%`;
    b.label.textContent = text;
  };

  function openPanel(p) {
    panel = panel === p ? null : p;
    if (panel !== 'inv') invSel = null;
    render();
  }

  // brze ikonice napitaka (7.2; stari domacin: jedan napitak) i povratak (7.3): jedan dodir
  function renderQuick() {
    quick.replaceChildren(
      ...quickSlots(ext, view)
        .filter(i => view.inv[i])
        .map(i => {
          const it = view.inv[i];
          const b = press(
            h(
              'button',
              { class: `ico qb q-${it.id}`, 'data-slot': String(i), 'aria-label': it.name },
              icon(it.id, 26),
              h('em', { class: 'nb', text: String(it.n ?? 1) }),
            ),
            () => {
              send({ k: 'item', slot: i, act: 'use' });
              buzz(20);
            },
          );
          return b;
        }),
    );
    const rc = ext.recall;
    const f = rc && rc.cdMax > 0 ? Math.min(1, rc.cd / rc.cdMax) : 0;
    recallBtn.style.setProperty('--p', f);
    recallBtn.classList.toggle('cooling', f > 0);
    recallBtn.classList.toggle('chan', !!rc?.chan);
    recallBtn.disabled = !!rc && (!rc.on || f > 0) && !rc.chan;
    badge(recallBtn, rc?.chan ? String(Math.ceil(rc.chan)) : f > 0 ? fmtSec(rc.cd) : '');
  }

  // prodavnica svetli kad je u dometu; alat (kapija, kula zamka) se vidi samo kad ima sta da se radi
  function renderActs() {
    const towerShops = ext.shops.length > 0;
    const near = shopInReach(ext, shopSel);
    // otvorena prodavnica se zatvara sama kad se junak udalji od kule
    if (towerShops && panel === 'shop' && !near) {
      panel = null;
      shopSel = null;
      showToast(tr('shop.towerFar'));
    }
    shopBtn.classList.toggle('near', towerShops ? !!near : view.shop.near);
    shopBtn.classList.toggle('on', panel === 'shop');
    const list = contextActions(ext, view.hero.gold);
    toolsBtn.hidden = !list.length;
    badge(toolsBtn, list.length > 1 ? String(list.length) : '');
    if (!list.length && panel === 'acts') panel = null;
    const btns = list.map(a =>
      press(
        h('button', {
          class: `act act-${a.msg?.k ?? 'info'}`,
          text: tr(a.key, a.params),
          ...(a.off ? { disabled: '' } : {}),
        }),
        () => {
          if (!a.msg) return; // samo obavestenje (TD: zasto se ovde ne gradi)
          send(a.msg);
          buzz(20);
        },
      ),
    );
    acts.replaceChildren(...btns);
  }

  // izbor poboljsanja: popup dok domacin nudi izbor; posle dodira ceka sledeci nivo
  function renderChoice() {
    const c = ext.choice;
    const key = c ? `${c.level}:${c.options.map(o => o.id).join(',')}` : null;
    choiceOv.hidden = !c || choiceSent === key;
    if (!c || choiceSent === key) return;
    choiceTitle.textContent = tr('choice.title', { n: c.level });
    choiceOpts.replaceChildren(
      ...c.options.map(o =>
        press(h('button', { class: 'choice-opt' }, h('b', { text: o.name }), h('span', { text: o.desc })), () => {
          send({ k: 'choose', option: o.id });
          choiceSent = key;
          buzz([20, 20, 20]);
          renderChoice();
        }),
      ),
    );
  }

  function renderPick() {
    renderFilters();
    const list = filterHeroes(view.heroes, pickFilter);
    heroGrid.replaceChildren(...list.map(card));
    const mine = heroById(view.pick);
    pickMine.textContent = mine ? mine.name : tr('pick.none');
    readyBtn.textContent = view.ready ? `✓ ${tr('pick.ready')}` : tr('pick.notReady');
    readyBtn.classList.toggle('on', view.ready);
    pickCount.textContent = view.total ? tr('pick.count', { n: view.count, total: view.total }) : '';
    if (pickDetail && !detail.hidden) renderDetailFoot();
  }

  function renderHud() {
    const hr = view.hero;
    slotChip.textContent = view.slot ? `P${view.slot}` : '';
    slotChip.hidden = !view.slot;
    slotChip.style.background = view.color;
    transChip.hidden = !hr.transformed;
    autoChip.hidden = !view.auto;
    autoBtn.classList.toggle('on', view.auto);
    scr.play.classList.toggle('auto-on', view.auto);
    setBar(hpBar, hr.hp, hr.maxHp, `${Math.ceil(hr.hp)}/${Math.ceil(hr.maxHp)}`);
    hpBar.el.classList.toggle('low', hr.hp / hr.maxHp < 0.3);
    setBar(xpBar, hr.xp, hr.xpMax, tr('hud.lv', { n: hr.lvl }));
    root.querySelectorAll('.gold').forEach(g => (g.textContent = `● ${hr.gold}`));
    // meta: kartica se vidi samo dok je meta zakljucana (ili tek trazena dodirom)
    const tg = view.target;
    tgBox.hidden = !tg && !tapMark;
    tgBox.classList.toggle('locked', !!tg);
    tgBox.querySelector('.tg-label').textContent = tg ? tr('target.title') : tr('target.auto');
    tgName.textContent = tg ? tg.name : tapMark ? tr('target.sent') : '';
    tgBar.el.hidden = !tg;
    tgOff.hidden = !tg;
    if (tg) setBar(tgBar, tg.hp, tg.maxHp, '');
    if (tg) tapMark = null;
    renderBoss();
    setBar(
      wellBar,
      view.well.hp,
      view.well.maxHp,
      `${tr('hud.well')} ${Math.round((100 * view.well.hp) / view.well.maxHp)}%`,
    );
    // bunar: traka na ikonici mape (crvena kad je slab), ceo natpis u panelu mape
    const wf = view.well.hp / view.well.maxHp;
    mapBtn.querySelector('.meter i').style.width = `${Math.round(100 * wf)}%`;
    mapBtn.classList.toggle('low', wf < 0.3);
    renderQuick();
    renderActs();
    renderChoice();
    // magije
    view.abil.forEach((a, i) => {
      const u = abilBtns[i];
      const f = cdFrac(a);
      u.b.style.setProperty('--p', f);
      u.b.classList.toggle('cooling', f > 0);
      u.b.disabled = !a.on;
      u.name.textContent = a.name || (i === 3 ? tr('abil.ult') : `${i + 1}`);
      u.cd.textContent = a.cd > 0 ? fmtSec(a.cd) : '';
      u.lvl.textContent = a.lvl ? String(a.lvl) : '';
      u.lvl.hidden = !a.lvl;
      u.star.hidden = !hr.transformed;
    });
    // smrt
    deadOv.hidden = !hr.dead;
    scr.play.classList.toggle('is-dead', hr.dead);
    deadText.textContent = tr('dead.respawn', { s: Math.ceil(hr.respawn) });
    if (hr.dead && !wasDead) buzz([80, 40, 80]);
    wasDead = hr.dead;
    if (lastLvl && hr.lvl > lastLvl) buzz([30, 30, 30]);
    lastLvl = hr.lvl;
  }

  // bosovi: ime, faza (ili oklop), zivot; meta ide ispod trake bosa
  function renderBoss() {
    const list = view.boss;
    bossBox.hidden = !list.length;
    hud.classList.toggle('has-boss', list.length > 0);
    bossRows.forEach((r, i) => (r.row.hidden = i >= list.length));
    list.forEach((bo, i) => {
      const r = bossRow(i);
      r.row.classList.toggle('immune', bo.im);
      r.name.textContent = bo.name;
      r.ph.textContent = bo.im ? tr('boss.immune') : bo.pn || tr('boss.phase', { n: bo.ph + 1, of: bo.of });
      setBar(r.b, bo.hp, 1, `${Math.round(bo.hp * 100)}%`);
    });
  }

  // ikonica, retkost i recept predmeta (7.11); bez podataka: opsta ikonica, obican
  const metaOf = id => meta.get(id) ?? { icon: id, rarity: 'obican', recipe: [] };
  const icon = (id, size) => iconEl(metaOf(id).icon, { size, rarity: metaOf(id).rarity });
  // "iz: Mac ✓, Stit" (✓ = deo je vec u torbi)
  function recipeLine(id) {
    const parts = recipeParts(metaOf(id).recipe, view.inv);
    if (!parts.length) return null;
    return h(
      'p',
      { class: 'recipe' },
      h('span', { text: `${tr('item.from')} ` }),
      ...parts.flatMap((q, i) => [
        i ? ', ' : '',
        h('span', { class: q.owned ? 'own' : '', text: q.owned ? `${q.name} ✓` : q.name }),
      ]),
    );
  }

  function itemCard(it, slot) {
    if (!it) return [h('p', { class: 'dim', 'data-t': 'inv.empty', text: tr('inv.empty') })];
    const lines = statLines(it.stats, tr);
    const parts = [
      h(
        'div',
        { class: `ic-head rar-${metaOf(it.id).rarity}` },
        icon(it.id, 40),
        h(
          'div',
          {},
          h('h3', { text: it.n > 1 ? `${it.name} ${tr('inv.count', { n: it.n })}` : it.name }),
          h('small', { class: 'rar', text: tr(`rar.${metaOf(it.id).rarity}`) }),
        ),
      ),
      it.desc ? h('p', { class: 'desc', text: it.desc }) : null,
      recipeLine(it.id),
      lines.length ? h('p', { class: 'gives', text: tr('inv.gives') }) : null,
      lines.length ? h('ul', {}, ...lines.map(l => h('li', { text: l }))) : null,
      it.use ? h('p', { class: 'dim', text: tr('inv.active') }) : null,
      h(
        'div',
        { class: 'row' },
        it.use
          ? press(h('button', { class: 'go', text: tr('inv.use') }), () => {
              send({ k: 'item', slot, act: 'use' });
              buzz(20);
            })
          : null,
        press(h('button', { class: 'sell', text: tr('inv.sell', { gold: it.sell }) }), () => {
          send({ k: 'item', slot, act: 'sell' });
          invSel = null;
          buzz(20);
        }),
      ),
    ];
    return parts.filter(Boolean);
  }

  function renderInv() {
    invGrid.replaceChildren(
      ...view.inv.map((it, i) =>
        press(
          h(
            'button',
            { class: `slot-btn${it ? ` rar-${metaOf(it.id).rarity}` : ' empty'}${invSel === i ? ' sel' : ''}` },
            it ? icon(it.id, 28) : null,
            h('b', { text: it ? it.name : '·' }),
            it && it.n > 1 ? h('small', { text: tr('inv.count', { n: it.n }) }) : null,
          ),
          () => ((invSel = i), render()),
        ),
      ),
    );
    if (invSel !== null && !view.inv[invSel]) invSel = null;
    invCard.replaceChildren(
      ...(invSel === null
        ? [h('p', { class: 'dim', text: tr('inv.title') + ': ' + view.inv.filter(Boolean).length + '/6' })]
        : itemCard(view.inv[invSel], invSel)),
    );
  }

  function renderShop() {
    // novi domacin: ponuda kule u dometu (7.1); stari: jedna radnja kod bunara (view.shop)
    const tower = ext.shops.length ? shopInReach(ext, shopSel) : null;
    const shop = tower ? { near: true, items: tower.items } : view.shop;
    if (tower) shopTitle.textContent = tower.name;
    shopFar.hidden = shop.near;
    const row = it => {
      const block = shopBlock(it, { ...view, shop });
      const why = block && block !== 'far' ? tr(`shop.${block}`) : '';
      return h(
        'div',
        { class: `shop-row rar-${metaOf(it.id).rarity}${block ? ' off' : ''}${it.book ? ' book' : ''}` },
        icon(it.id, 36),
        h(
          'div',
          { class: 'si' },
          h('b', { text: it.name }),
          h('span', { class: 'st', text: statLines(it.stats, tr).join(', ') }),
          it.desc ? h('small', { text: it.desc }) : null,
          recipeLine(it.id),
          why ? h('em', { text: why }) : null,
        ),
        press(h('button', { class: 'buy', text: `● ${it.cost}`, ...(block ? { disabled: '' } : {}) }), () => {
          send(tower ? { k: 'buy', item: it.id, shop: tower.id } : { k: 'buy', item: it.id });
          buzz(20);
        }),
      );
    };
    // dve kolone (predmeti | knjige): i sa punom torbom knjige se vide bez skrolovanja
    const col = (key, list) =>
      list.length ? h('div', { class: 'shop-col' }, h('h3', { text: tr(key) }), ...list.map(row)) : null;
    shopList.replaceChildren(
      ...[
        col(
          'shop.items',
          shop.items.filter(i => !i.book),
        ),
        col(
          'shop.books',
          shop.items.filter(i => i.book),
        ),
      ].filter(Boolean),
    );
  }

  function renderVote() {
    const v = view.vote;
    voteOv.hidden = !v;
    if (!v) return (myVote = null);
    const mine = v.mine ?? myVote;
    voteLeft.textContent = tr('vote.left', { s: Math.ceil(v.left) });
    voteOpts.replaceChildren(
      ...v.opts.map((o, i) =>
        press(
          h(
            'button',
            { class: `vote-opt${mine === i ? ' mine' : ''}` },
            h('b', { text: o.name }),
            h('span', { text: o.desc }),
            h('small', { text: tr('vote.votes', { n: v.counts[i] }) }),
            mine === i ? h('em', { text: tr('vote.mine') }) : null,
          ),
          () => {
            myVote = i;
            send({ k: 'vote', option: i });
            buzz(10);
            renderVote();
          },
        ),
      ),
    );
  }

  // mini-mapa: pikseli kao kockice, tamne konture (stil Adventure Pack-a)
  function drawMap() {
    if (screen !== 'play') return;
    const b = mapCv.getBoundingClientRect();
    if (!b.width) return;
    const dpr = Math.min(3, devicePixelRatio || 1);
    const cw = Math.round(b.width * dpr),
      ch = Math.round(b.height * dpr);
    if (mapCv.width !== cw || mapCv.height !== ch) [mapCv.width, mapCv.height] = [cw, ch];
    const g = mapCv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, b.width, b.height);
    const m = view.map;
    const r = mapRect(b.width, b.height, m.w, m.h);
    g.fillStyle = '#2f5d3a';
    g.fillRect(r.x0, r.y0, r.dw, r.dh);
    g.strokeStyle = '#ffffff14';
    g.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
      const x = Math.round(r.x0 + (r.dw * i) / 8) + 0.5,
        y = Math.round(r.y0 + (r.dh * i) / 8) + 0.5;
      g.beginPath();
      g.moveTo(x, r.y0);
      g.lineTo(x, r.y0 + r.dh);
      g.moveTo(r.x0, y);
      g.lineTo(r.x0 + r.dw, y);
      g.stroke();
    }
    const u = Math.max(3, Math.round(Math.min(r.dw, r.dh) / 60)); // velicina "piksela" mape
    const P = (pts, i) => qToPx(pts[i], pts[i + 1], r);
    const INK = '#0b0e1c';
    const dot = (p, i, size, fill) => {
      const [x, y] = P(p, i);
      g.fillStyle = INK;
      g.fillRect(Math.round(x - size / 2) - 1, Math.round(y - size / 2) - 1, size + 2, size + 2);
      g.fillStyle = fill;
      g.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size);
    };
    const all = (pts, size, fill) => {
      for (let i = 0; i + 1 < pts.length; i += 2) dot(pts, i, size, fill);
    };
    // oblici: svaka vrsta ima svoj oblik, ne samo boju (citljivo i za daltoniste i na suncu)
    const shape = (x, y, size, fill, path) => {
      g.beginPath();
      path(x, y, size / 2);
      g.lineWidth = 2;
      g.strokeStyle = INK;
      g.fillStyle = fill;
      g.fill();
      g.stroke();
    };
    const circle = (x, y, h) => g.arc(x, y, h, 0, Math.PI * 2);
    const diamond = (x, y, h) => (g.moveTo(x, y - h), g.lineTo(x + h, y), g.lineTo(x, y + h), g.lineTo(x - h, y));
    const tri = (x, y, h) => (g.moveTo(x, y - h), g.lineTo(x + h, y + h * 0.8), g.lineTo(x - h, y + h * 0.8));
    const each = (pts, f, step = 2) => {
      for (let i = 0; i + step - 1 < pts.length; i += step) f(...P(pts, i), i);
    };
    const rects = (pts, stroke, fill, lw) => {
      for (let i = 0; i + 3 < pts.length; i += 4) {
        const [x0, y0] = P(pts, i),
          [x1, y1] = P(pts, i + 2);
        if (fill) ((g.fillStyle = fill), g.fillRect(x0, y0, x1 - x0, y1 - y0));
        g.strokeStyle = stroke;
        g.lineWidth = lw;
        g.strokeRect(x0, y0, x1 - x0, y1 - y0);
      }
    };
    const v2 = m.ac.length || m.br.length || m.bs.length || m.ga.length || m.gb.length || m.cs.length;
    // staze: od svake kasarne (zive ili srusene) ka bunaru, da se vidi odakle horda dolazi
    if (m.well) {
      const [wx, wy] = P(m.well, 0);
      g.strokeStyle = '#f0d79a40';
      g.lineWidth = Math.max(2, u);
      g.lineCap = 'round';
      g.beginPath();
      each([...m.br, ...m.rn], (x, y) => (g.moveTo(x, y), g.lineTo(wx, wy)));
      g.stroke();
    }
    rects(m.ar, '#c08cf088', '#c08cf01a', 2); // arene
    rects(m.rm, '#ffffff55', '#ffffff0d', 1); // sobe dogadjaja
    rects(m.cs, '#e6dcc4', '#e6dcc422', 3); // zamak
    // kapije: zelena ziva, crvena srusena (kvadrat na zidini)
    all(m.ga, u * 2, '#4ee06a');
    all(m.gb, u * 2, '#ff3b30');
    if (m.well) {
      const [x, y] = P(m.well, 0);
      shape(x, y, u * 3.2, '#5ac8ff', circle);
    }
    if (m.shop && !m.sh.length) dot(m.shop, 0, u * 2, '#ffd23f');
    each(m.sh, (x, y) => shape(x, y, u * 2.2, '#ffd23f', circle));
    // nase kule: plavi kvadrat sa nivoom (tackice), srusena siva
    each(
      m.tw,
      (x, y, i) => {
        const lv = m.tw[i + 2];
        g.fillStyle = INK;
        g.fillRect(x - u - 1, y - u - 1, u * 2 + 2, u * 2 + 2);
        g.fillStyle = lv ? '#3a8dff' : '#5d6270';
        g.fillRect(x - u, y - u, u * 2, u * 2);
        g.fillStyle = '#ffffff';
        for (let k = 0; k < lv; k++) g.fillRect(x - u + 1 + k * Math.max(2, (u * 2) / 3), y - u - 3, 2, 2);
      },
      3,
    );
    // neprijateljske zgrade: kasarna = tamnocrven kvadrat, ledena kula = cijan trougao, srusene = sivi X
    all(m.br, u * 2 + 1, '#a02035');
    each(m.ic, (x, y) => shape(x, y, u * 2.6, '#8ff0ff', tri));
    g.strokeStyle = '#8a8f98';
    g.lineWidth = 2;
    each(m.rn, (x, y) => {
      g.beginPath();
      g.moveTo(x - u, y - u);
      g.lineTo(x + u, y + u);
      g.moveTo(x + u, y - u);
      g.lineTo(x - u, y + u);
      g.stroke();
    });
    all(m.en, u, '#ff5a4e'); // horda
    if (v2) each(m.bs, (x, y) => shape(x, y, u * 3.4, '#c040ff', diamond));
    else all(m.bo, u * 2, '#c08cf0');
    // saveznici u svojim bojama, ja najveci sa belim prstenom
    each(m.al, (x, y, i) => shape(x, y, u * 2, m.ac[i / 2] ?? '#e8eefc', circle));
    if (m.me) {
      const [x, y] = P(m.me, 0);
      g.beginPath();
      g.arc(x, y, u * 2.2, 0, Math.PI * 2);
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2;
      g.stroke();
      shape(x, y, u * 2.6, view.color, circle);
    }
    const ring = (qx, qz, color) => {
      const [x, y] = qToPx(qx, qz, r);
      g.strokeStyle = '#0b0e1c';
      g.lineWidth = 4;
      g.strokeRect(x - u * 2.5, y - u * 2.5, u * 5, u * 5);
      g.strokeStyle = color;
      g.lineWidth = 2;
      g.strokeRect(x - u * 2.5, y - u * 2.5, u * 5, u * 5);
    };
    if (m.tg) ring(m.tg[0], m.tg[1], '#ffd23f');
    else if (tapMark && performance.now() - tapMark.t < 1500) ring(tapMark.qx, tapMark.qz, '#ffffff');
    g.strokeStyle = '#0b0e1c';
    g.lineWidth = 3;
    g.strokeRect(r.x0 + 1.5, r.y0 + 1.5, r.dw - 3, r.dh - 3);
  }

  function render() {
    modeBtn.dataset.tl = viewMode === 'B' ? 'view.toA' : 'view.toB';
    if (modeBtn.lastChild !== modeGlyphs[viewMode]) modeBtn.append(modeGlyphs[viewMode]);
    modeGlyphs[viewMode === 'B' ? 'A' : 'B'].remove();
    applyText();
    if (screen === 'pick') renderPick();
    if (screen !== 'play') return;
    scr.play.classList.toggle('vb', viewMode === 'B');
    loadingOv.hidden = viewMode !== 'B' || !!g3d?.ready;
    loadingOv.lastChild.textContent = tr(g3d ? 'view.noSnap' : 'view.loading');
    renderHud();
    invPanel.hidden = panel !== 'inv';
    shopPanel.hidden = panel !== 'shop';
    mapPanel.hidden = panel !== 'map';
    actsPanel.hidden = panel !== 'acts';
    for (const [p, b] of [
      ['inv', invBtn],
      ['map', mapBtn],
      ['acts', toolsBtn],
    ])
      b.classList.toggle('on', panel === p);
    if (panel === 'inv') renderInv();
    if (panel === 'shop') renderShop();
    renderVote();
    drawMap();
  }

  function setView(raw) {
    const v = parseView(raw);
    if (!v) return false;
    const prevMsg = view.msg;
    view = v;
    ext = parseViewExt(raw);
    mergeHeroInfo(heroInfo, v.heroInfo);
    if (v.phase === 'pick' && v.pick) savePick(v.pick);
    meta = itemMeta(raw);
    if (!ext.choice) choiceSent = null;
    if (v.msg && v.msg !== prevMsg) showToast(v.msg);
    show(
      v.phase === 'pick'
        ? 'pick'
        : v.phase === 'play'
          ? 'play'
          : v.phase === 'won' || v.phase === 'lost'
            ? 'end'
            : 'wait',
    );
    if (screen === 'wait') waitText.textContent = tr('wait.host');
    if (screen === 'end') endTitle.textContent = tr(v.phase === 'won' ? 'end.won' : 'end.lost');
    render();
    return true;
  }

  onLang(() => {
    render();
    if (screen === 'end') endTitle.textContent = tr(view.phase === 'won' ? 'end.won' : 'end.lost');
  });
  addEventListener('resize', () => (placeAbils(), drawMap()));
  applyText();
  applySticks();
  // dok snimci tek stizu, natpis "cekam sliku" nestaje sam (bez novog pogleda)
  setInterval(() => {
    if (screen === 'play' && viewMode === 'B' && !loadingOv.hidden && g3d?.ready) loadingOv.hidden = true;
  }, 250);

  return {
    setView,
    showJoin(err = '') {
      joinErr.textContent = err;
      show('join');
    },
    showWait(key) {
      waitText.textContent = tr(key);
      show('wait');
    },
    setCode(code) {
      codeIn.value = code ?? '';
    },
    openPanel: p => ((panel = null), openPanel(p)),
    selectItem: i => ((invSel = i), render()),
    resendInput: () => input.resend(),
    // posle (ponovnog) ulaska: domacin mora znati prikaz (B = salje snimke, celu tabelu niski iznova)
    resendMode: () => send({ k: 'mode', v: viewMode }),
    // posle (ponovnog) ulaska: zapamceni junak (domacin ga prihvata samo na ekranu izbora)
    resendPick() {
      const id = loadPick();
      if (id) send({ k: 'pick', hero: id });
    },
    openHero: id => openDetail(id),
    // { k: 'snap' } sa domacina (prikaz B); size = bajtova poruke (za merenje)
    setSnap(d, size = 0) {
      if (viewMode === 'B') g3d?.push(d, size);
    },
    setMode: (m, o) => setMode(m, o),
    get mode() {
      return viewMode;
    },
    get g3d() {
      return g3d;
    },
    toggleSettings: on => toggleSettings(on),
    tapWorld: (x, y) => tapWorld(x, y),
    get stickPrefs() {
      return { ...stickPrefs };
    },
    get view() {
      return view;
    },
    // za testove u browseru: pomeraj palica bez DOM-a
    get sticks() {
      return sticksApi?.sticks ?? null;
    },
  };
}
