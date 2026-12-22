// Telefon kontroler za hero siege: svi ekrani (ulaz, cekanje, izbor junaka, igra, kraj) i paneli (torba, radnja,
// glasanje, smrt, izbor poboljsanja, podesavanja). Ne zna za mrezu: dobija send(msg) i view sa domacina (ili lazni
// view u public/dev/pad.html). Sve sto se prikazuje prolazi kroz parseView/parseViewExt i ide u DOM kao textContent.
// Dva prikaza igre (jedno dugme ih menja): A = kontroler (gleda se veliki ekran), B = igra na telefonu (game3d.js,
// polozeno, 3D iz snimaka domacina). Isti HUD i iste palice; B samo menja raspored (klasa .vb) i dodaje svet ispod.
import { parseView, QMAX } from '../engine/net/protocol.js';
import { bindSticks } from '../engine/input/sticks.js';
import { timedSender } from '../engine/input/sender.js';
import { parseRoomCode } from '../logic/net.js';
import { NAME_MAX } from '../logic/names.js';
import { saveNick, nickField } from '../net/nick.js';
import { createPinch, pinchZone, zoomLimits, clampZoom, stepZoom, viewScale, BASE, WHEEL } from './zoom.js';
import { logoSvg } from '../lobby/logo.js';
import { createTdPanel } from '../engine/ui/td-panel.js';
import kule from '../content/td/kule.js';
import { kip } from '../content/td/sinergije.js';
import { tr, toggleLang, onLang, getLang, setLang, LANGS } from './i18n.js';
import { statLines, shopBlock, cdFrac, fmtSec, mapRect, qToPx, tapToWorld, nearestIndex } from './logic.js';
import { parseViewExt, shopInReach, contextActions, itemMeta, recipeParts } from './view-ext.js';
import { iconEl, glyphEl } from './icons.js';
import { createPickScreen } from './pick-screen.js';
import { HUD_ICONS } from './hud-icons.js';
import { h, press } from './dom.js';
import { abilityArc, stickAnchors, inventoryGrid, topBarH, komboBtn } from './layout.js';
import { createTdSel } from '../engine/ui/td-sel.js';
import { sideShort, gateText } from '../logic/sides.js';
import { alertText } from '../logic/boss-alerts.js';
import { createTalents } from './talents.js';
import { createNameTags } from '../engine/ui/name-tags.js';
import { createDesktop, bindDesktop, CAST_LABELS, ITEM_LABELS, GUARD_LABEL } from '../engine/input/desktop.js';
import { createDouble } from '../engine/ui/double.js';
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
  loadZoom,
  saveZoom,
} from './prefs.js';
import { MODEL_STYLES, readModelStyle, saveModelStyle } from '../render/model-style.js';
import { PLAYER_CHOICES } from '../render/choices.js';

const TAP_MS = 250, // kratak dodir u B (bez pomeranja) = izbor mete u svetu
  TAP_PX = 14;

const SCREENS = ['join', 'wait', 'pick', 'play', 'end'];

export function createPhoneUI(root, opts = {}) {
  const send = opts.send ?? (() => {});
  // racunar u tudjoj igri: isti ekran kao prikaz B, a umesto palica tastatura i mis (ista mapa kao domacin)
  const desk = opts.desk === true;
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
    lastShut = null, // kula koju cudovista ruse (poruka samo kad se promeni)
    shopSel = null, // id kule cija je prodavnica otvorena
    choiceSent = null, // izbor poslat za ovaj nivo (popup se skriva dok domacin ne javi novi)
    viewMode = desk ? 'B' : (opts.viewMode ?? loadView()), // 'A' | 'B'
    stickPrefs = loadStickPrefs(),
    gfxLevel = PLAYER_CHOICES.graphics ? loadGfx() : 'auto', // sakriven izbor: automatski kvalitet
    g3d = null, // prikaz B (ucitava se tek kad zatreba)
    g3dLoading = null,
    tdMap = false, // u Odbrani kulama je podrazumevani pogled dalji (lavirint)
    zoom = loadZoom(),
    zoomSent = BASE, // sirina pogleda koju domacin zna (bez poruke racuna sa podrazumevanom)
    lastGapAsk = 0,
    lastStrays = 0, // TD: broj lutalica u proslom pogledu
    shopTitle = null,
    meta = new Map(); // id predmeta -> { icon, rarity, recipe } (7.11)

  // ---------------- kostur
  const scr = Object.fromEntries(SCREENS.map(s => [s, h('section', { class: `scr scr-${s}`, hidden: '' })]));
  const langBtn = () => press(h('button', { class: 'lang small', text: tr('lang') }), () => toggleLang());
  const toast = h('div', { class: 'toast', hidden: '' });
  root.classList.add('phone');
  root.classList.toggle('desk', desk);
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
  const nickIn = nickField(h('input', { class: 'nick', maxlength: String(NAME_MAX), spellcheck: 'false' }));
  const pinIn = h('input', { class: 'code pin', maxlength: '8', inputmode: 'numeric', autocomplete: 'off' });
  const pinRow = h('div', { class: 'pin-row', hidden: '' }, h('label', { 'data-t': 'join.pin' }), pinIn);
  pinIn.addEventListener('input', () => (pinIn.value = pinIn.value.replace(/\D/g, '')));
  const doJoin = () => {
    const room = parseRoomCode(codeIn.value);
    if (!room) return (joinErr.textContent = tr('join.bad'));
    if (!saveNick(nickIn.value)) return (joinErr.textContent = tr('join.nickBad'));
    joinErr.textContent = '';
    if (pinRow.hidden) return opts.onJoin?.(room);
    if (!/^\d{4,8}$/.test(pinIn.value)) return (joinErr.textContent = tr('join.pinBad'));
    opts.onPin?.(pinIn.value);
  };
  for (const e of [codeIn, nickIn, pinIn]) e.addEventListener('keydown', ev => ev.key === 'Enter' && doJoin());
  // isti nacrtan naslov kao na pocetnoj; tekst je za citace ekrana
  const logo = h('h1', { class: 'title' }, h('span', { class: 'sr', 'data-t': 'join.title' }));
  logo.insertAdjacentHTML('beforeend', logoSvg(['BUNAR SAGA'], 'pl'));
  scr.join.append(
    logo,
    h(
      'div',
      { class: 'card join' },
      h('label', { 'data-t': 'join.nick' }),
      nickIn,
      h('label', { 'data-t': 'join.code' }),
      codeIn,
      pinRow,
      h('button', { class: 'big go', 'data-t': 'join.btn', onclick: doJoin }),
      joinErr,
      langBtn(),
    ),
  );

  // cekanje
  const waitText = h('p', { class: 'wait-text' });
  scr.wait.append(h('div', { class: 'card' }, h('div', { class: 'spinner' }), waitText));

  // ---------------- izbor junaka: veliki 3D junak, magije, trake, traka portreta (pick-screen.js)
  const pickScr = createPickScreen(scr.pick, {
    send,
    buzz,
    savePick,
    showToast: t => showToast(t),
    topButtons: () => [langBtn(), gearBtn()],
  });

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
  // cekic: u TD modu traka za gradnju kula, inace popravke kapija i kula zamka
  const toolsBtn = ico('tools-btn', 'tools', 'hud.tools', () => (ext.td ? openTd() : openPanel('acts')));
  // jedno dugme menja prikaz A <-> B (domacin saznaje preko { k: 'mode' })
  const modeBtn = ico('mode-btn', null, 'set.view', () => setMode(viewMode === 'B' ? 'A' : 'B'));
  const modeGlyphs = { A: glyphEl(HUD_ICONS.cube, 24), B: glyphEl(HUD_ICONS.pad, 24) };
  // povratak do bunara (7.3): jedan dodir, i u borbi
  const recallBtn = ico('recall', 'home', 'hud.recall', () => {
    send({ k: 'recall' });
    buzz(20);
  });
  // talenti: zasvetli kad ima poen koji moze da se potrosi
  const talBtn = ico('tal-btn', 'star', 'tal.title', () => openPanel('tal'));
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
  const icons = h('div', { class: 'icons' }, autoBtn, recallBtn, talBtn, toolsBtn, shopBtn, mapBtn, modeBtn, gear);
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
  // najava mehanike bosa („POMERI SE!") i objasnjenje cake; ne primaju dodire
  const bossAlert = h('div', { class: 'boss-alert', hidden: '' }),
    bossHint = h('div', { class: 'boss-hint', hidden: '' });
  let lastAlert = '';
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
  // mala providna mini-mapa u uglu, uvek vidljiva; dodir je uvecava (panel u kom se bira meta)
  const miniCv = h('canvas');
  const miniBox = press(h('button', { class: 'mini', 'data-tl': 'hud.mapBtn' }, miniCv), () => openPanel('map'));
  // stvari u blizini (kapija, kula zamka): mali spisak ispod ikonice alata
  const tdInfo = new Map([...kule, kip].map(d => [d.id, d]));
  const tdp = createTdPanel({
    send: m => (send(m), buzz(15)),
    info: id => tdInfo.get(id),
    lang: getLang,
    keys: desk,
    onClose: () => toolsBtn.classList.remove('on'),
  });
  // panel izabrane kule (tap na kulu u B ili klik na racunaru): uz desni palac, levo od magija i torbe, ispod trake
  // gore; ne seze u donju polovinu gde su palci, a dugmad zuma su na drugoj strani (kod mini-mape)
  const tds = createTdSel({
    send: m => (send(m), buzz(15)),
    lang: getLang,
    keys: desk,
    place: (sel, box) => {
      const w = root.clientWidth || innerWidth,
        hh = root.clientHeight || innerHeight,
        swap = stickPrefs.swap;
      box.classList.toggle('touch', !desk);
      if (hh > w) {
        Object.assign(box.style, { left: '12px', right: '12px', width: 'auto', top: `${topBarH(w, hh) + 70}px` });
        return;
      }
      const arc = abilityArc(w, hh, { swap }),
        bag = inventoryGrid(w, hh, { swap }),
        bw = box.offsetWidth || 380;
      const x = swap ? Math.max(arc.right, bag.right) + 8 : Math.min(arc.left, bag.left) - 8 - bw;
      Object.assign(box.style, { left: `${Math.max(8, Math.round(x))}px`, right: '', top: `${topBarH(w, hh) + 4}px` });
    },
  });
  // najava sledece kapije (TD): mala traka ispod gornjeg reda ikonica
  const gateNote = h('div', { class: 'gate-note', hidden: '' });
  function openTd(on = !tdp.open) {
    if (on && panel) openPanel(null);
    if (on) tds.close(); // dok se gradi, panel kule ne smeta
    tdp.toggle(on);
    toolsBtn.classList.toggle('on', tdp.open);
  }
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
    if (desk) b.append(h('kbd', { text: CAST_LABELS[i] }));
    return { b, name, cd, lvl, star };
  });
  const abil = h('div', { class: 'abils' }, ...abilBtns.map(a => a.b));
  // kontekstno dugme (docs/KOMBO.md): parry / izmicanje / zavrsni; domacin bira sta radi, telefon samo salje
  // { k: 'guard' }. Prsten = kombo brojac, crveno = najavljen udarac pada na junaka, zeleno = uspeh.
  const komboName = h('span', { class: 'kname' }),
    komboN = h('em', { class: 'kn' });
  const komboB = h('button', { class: 'kombo', hidden: '' }, h('i', { class: 'sweep' }), komboName, komboN);
  if (desk) komboB.append(h('kbd', { text: GUARD_LABEL }));
  let komboOk = null,
    komboFlash = null;
  press(komboB, () => {
    send({ k: 'guard' });
    buzz(15);
    komboB.classList.add('flash');
    setTimeout(() => komboB.classList.remove('flash'), 150);
  });
  function renderKombo() {
    const k = view.kombo;
    komboB.hidden = !k;
    if (!k) return void (komboOk = null);
    const f = k.cdMax > 0 ? Math.min(1, k.cd / k.cdMax) : 0;
    komboB.style.setProperty('--p', f);
    komboB.style.setProperty('--k', k.n / k.max);
    komboB.classList.toggle('cooling', f > 0);
    komboB.classList.toggle('threat', k.threat && k.mode !== 'fin');
    komboB.classList.toggle('full', k.n >= k.max);
    komboB.dataset.mode = k.mode;
    komboName.textContent = tr(`kombo.${k.mode}`);
    komboN.textContent = k.n ? String(k.n) : '';
    // uspeh (parry, izmicanje) ili zavrsni: brojac uspeha je porastao od proslog pogleda
    if (komboOk !== null && k.ok > komboOk) {
      buzz(k.last === 'fin' ? [40, 30, 80] : [30, 20, 60]);
      komboB.classList.add('ok');
      clearTimeout(komboFlash);
      komboFlash = setTimeout(() => komboB.classList.remove('ok'), 450);
    }
    komboOk = k.ok;
  }
  // torba: 6 mesta tik iznad magija. Kratak dodir na napitak = popij; ostalo (ili duze drzanje napitka) otvara malu
  // karticu sa opisom i prodajom. Dugmad stoje, menja im se samo sadrzaj (pogled stize 10x/s).
  const HOLD_MS = 450;
  const bagBtns = Array.from({ length: 6 }, (_, i) => {
    const b = h('button', { class: 'bag-slot', 'data-slot': String(i) });
    let held = null;
    const info = () => {
      if (!view.inv[i]) return;
      invSel = i;
      panel = 'inv';
      render();
    };
    const drop = () => {
      clearTimeout(held);
      held = null;
    };
    press(b, () => {
      if (!view.inv[i]) return;
      if (!view.inv[i].use) return panel === 'inv' && invSel === i ? openPanel(null) : info();
      drop();
      held = setTimeout(() => {
        held = null;
        info();
      }, HOLD_MS);
    });
    b.addEventListener('pointerup', () => {
      if (held === null) return;
      drop();
      if (!view.inv[i]?.use) return;
      send({ k: 'item', slot: i, act: 'use' });
      buzz(20);
      b.classList.add('flash');
      setTimeout(() => b.classList.remove('flash'), 150);
    });
    b.addEventListener('pointercancel', drop);
    b.addEventListener('pointerleave', drop);
    return { b, key: null };
  });
  const bag = h('div', { class: 'bag' }, ...bagBtns.map(x => x.b));
  function renderBag() {
    bagBtns.forEach((s, i) => {
      const it = view.inv[i],
        cd = it?.cd > 0 ? fmtSec(it.cd) : '',
        key = it ? `${it.id}:${it.n}:${cd}:${it.use}` : '';
      s.b.classList.toggle('sel', panel === 'inv' && invSel === i);
      if (s.key === key) return;
      s.key = key;
      s.b.className = `bag-slot${it ? ` rar-${metaOf(it.id).rarity}${it.use ? ' use' : ''}${cd ? ' cooling' : ''}` : ' empty'}`;
      s.b.setAttribute('aria-label', it?.name ?? tr('inv.empty'));
      s.b.replaceChildren(
        ...[
          it ? icon(it.id, 32) : null,
          it && (it.use || it.n > 1) ? h('em', { class: 'nb', text: String(it.n) }) : null,
          cd ? h('span', { class: 'bag-cd', text: cd }) : null,
          desk ? h('kbd', { text: ITEM_LABELS[i] }) : null,
        ].filter(Boolean),
      );
    });
  }
  // mesta magija po velicini ekrana (A ima vece dugmad: iza nema 3D sveta)
  function placeAbils() {
    const w = scr.play.clientWidth,
      hgt = scr.play.clientHeight;
    if (!w) return;
    const { btns } = abilityArc(w, hgt, { swap: stickPrefs.swap, big: viewMode === 'A' });
    btns.forEach((p, i) => {
      abilBtns[i].b.style.cssText += `;left:${p.x - p.r}px;top:${p.y - p.r}px;width:${2 * p.r}px;height:${2 * p.r}px`;
    });
    inventoryGrid(w, hgt, { swap: stickPrefs.swap, big: viewMode === 'A' }).slots.forEach((p, i) => {
      bagBtns[i].b.style.cssText = `left:${p.x}px;top:${p.y}px;width:${p.s}px;height:${p.s}px`;
    });
    const kb = komboBtn(w, hgt, { swap: stickPrefs.swap, big: viewMode === 'A' });
    Object.assign(komboB.style, {
      left: `${kb.x - kb.r}px`,
      top: `${kb.y - kb.r}px`,
      width: `${2 * kb.r}px`,
      height: `${2 * kb.r}px`,
    });
  }

  const hud = h('div', { class: 'hud' }, top, miniBox, bossBox, tgBox, bag, abil, komboB);

  // kartica predmeta iz torbe (mesta su na ekranu, iznad magija)
  const invCard = h('div', { class: 'item-card' });
  const invPanel = h(
    'div',
    { class: 'panel inv', hidden: '' },
    h('div', { class: 'ph' }, h('h2', { 'data-t': 'inv.title' }), h('span', { class: 'gold pgold' }), closeBtn()),
    invCard,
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
  // glasanje za zelju: traka ispod ikonica; igra tece, palice i magije ostaju slobodne. Dodir samo oznaci, a OK ili
  // dupli dodir potvrdi; posle potvrde ostaje samo jedan red (sta si izabrao, koliko ih je glasalo, odbrojavanje).
  const voteTitle = h('h2');
  const voteCount = h('span', { class: 'vote-count' });
  const voteLeft = h('b', { class: 'vote-left' });
  const voteOk = press(h('button', { class: 'vote-ok', text: 'OK' }), () => confirmVote());
  const voteOpts = h('div', { class: 'vote-opts' });
  const voteHint = h('small', { class: 'dim', 'data-t': 'vote.hint' });
  const voteOv = h(
    'div',
    { class: 'ov vote', hidden: '' },
    h('div', { class: 'vh' }, voteTitle, voteCount, voteLeft, voteOk),
    voteOpts,
    voteHint,
  );
  const voteTaps = createDouble();
  let voteKey = null, // ponuda koja je nacrtana
    voteMark = null; // oznacena, jos nepotvrdjena zelja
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

  const talents = createTalents({ send, buzz, close: closeBtn() });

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

  scr.play.append(
    layer,
    hud,
    deadOv,
    invPanel,
    shopPanel,
    mapPanel,
    actsPanel,
    tdp.el,
    tds.el,
    gateNote,
    bossAlert,
    bossHint,
    talents.panel,
    talents.first,
    voteOv,
    choiceOv,
    loadingOv,
    rotateOv,
  );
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
  // ---------------- tastatura i mis (samo racunar)
  const keyboard = desk
    ? createDesktop({
        send,
        active: () => screen === 'play',
        heroScreen: () => g3d?.heroScreen() ?? null,
        // otvorena traka kula: klik na tlo gradi; inace metu salje tapWorld (neprijatelj ili najblizi tacki)
        pick: (x, y) => {
          const g = tdp.open ? g3d?.ground(x, y) : null;
          if (g && tdp.groundClick(g)) return null;
          if (!tapTower(x, y)) tapWorld(x, y);
          return null;
        },
        // 7 8 9 prvo pripadaju otvorenom izboru (zelja, prva magija, poboljsanje)
        onKey: code =>
          !(/^Digit[789]$/.test(code) && (view.vote || talents.picking || ext.choice)) &&
          (tdp.key(code) || tds.key(code)),
        canUse: i => !!view.inv[i]?.use,
        onPanel: deskPanel,
      })
    : null;
  if (keyboard) {
    bindDesktop(layer, keyboard);
    addEventListener('keydown', e => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '')) return;
      if (screen === 'pick' ? pickScr.key(e.code) : screen === 'play' && deskKey(e.code)) e.preventDefault();
    });
  }
  function deskPanel(name) {
    if (name === 'shop') {
      const near = shopInReach(ext, shopSel);
      if (ext.shops.length && !near) return showToast(tr('shop.towerFar'));
      if (near) shopSel = near.id;
      return openPanel('shop');
    }
    if (name === 'inv') {
      const i = view.inv.findIndex(Boolean);
      if (i < 0) return showToast(tr('inv.empty'));
      const open = panel !== 'inv';
      openPanel('inv');
      if (open) ((invSel = i), render());
      return;
    }
    if (name === 'build' && ext.td) return openTd();
    if (!name && tdp.open) return openTd(false);
    const p = { talents: 'tal', build: 'acts' }[name];
    if (p) return openPanel(p);
    if (panel) openPanel(null); // Esc
  }
  // 7 8 9 i Enter: zelja, pa prva magija, pa poboljsanje nivoa (isti red kao na racunaru domacina); F2 Auto
  function deskKey(code) {
    if (code === 'F2') {
      send({ k: 'auto', v: !view.auto });
      return true;
    }
    const enter = code === 'Enter' || code === 'NumpadEnter',
      i = ['Digit7', 'Digit8', 'Digit9'].indexOf(code);
    if (!enter && i < 0) return false;
    if (view.vote && (view.vote.mine ?? myVote) === null) {
      if (enter) confirmVote();
      else if (view.vote.opts[i]) markVote(i);
      return true;
    }
    if (talents.picking) {
      if (enter) talents.confirmFirst();
      else talents.markFirst(i);
      return true;
    }
    if (i >= 0 && !choiceOv.hidden && ext.choice?.options[i]) {
      pickChoice(ext.choice.options[i].id);
      return true;
    }
    return false;
  }

  const ensureSticks = () => {
    if (desk) return;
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

  const taps = new Map();

  // ---------------- zum prikaza B: dugmad + i −, dva prsta van palica, tocak na racunaru (zoom.js)
  const limits = () => zoomLimits(tdMap);
  const shownZoom = () => clampZoom(zoom, limits());
  function setZoom(z, { save = true } = {}) {
    const lim = limits(),
      v = clampZoom(z, lim);
    if (save) saveZoom((zoom = v));
    const w = viewScale(v, tdMap);
    g3d?.setZoom(w);
    // domacin siri snimke po sirini pogleda; salje se na desetinku, ne za svaki pomeraj prsta
    const q = Math.round(w * 10) / 10;
    if (q !== zoomSent) send({ k: 'zoom', v: (zoomSent = q) });
    zoomIn.disabled = v <= lim.min + 0.01;
    zoomOut.disabled = v >= lim.max - 0.01;
  }
  const zoomBtn = (cls, text, key, dir) =>
    press(h('button', { class: `zoom-btn ${cls}`, text, 'data-tl': key }), () => {
      setZoom(stepZoom(shownZoom(), dir, limits()));
      buzz(8);
    });
  // odaljavanje je vaznije (veliko dugme, prvo), priblizavanje je sporedno
  const zoomOut = zoomBtn('out', '−', 'zoom.out', 1),
    zoomIn = zoomBtn('in', '+', 'zoom.in', -1);
  scr.play.append(h('div', { class: 'zoom-btns' }, zoomOut, zoomIn));
  const pinch = createPinch({
    zone: () => pinchZone(layer.clientWidth, layer.clientHeight, { swap: stickPrefs.swap }),
    get: shownZoom,
    set: z => setZoom(z),
    limits,
  });
  // capture: zum vidi prste pre palica, a prst koji pripada zumu palice ne dobijaju
  const onLayer = (type, f) => layer.addEventListener(type, f, { capture: true });
  onLayer('pointerdown', e => {
    if (desk || viewMode !== 'B' || e.target !== layer) return;
    const r = pinch.down(e.pointerId, e.clientX, e.clientY, e.timeStamp);
    if (!r) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    if (r.drop === null) return;
    sticksApi?.drop(r.drop);
    taps.clear(); // ovo nije bio dodir na metu
  });
  onLayer('pointermove', e => pinch.move(e.pointerId, e.clientX, e.clientY) && e.stopImmediatePropagation());
  for (const t of ['pointerup', 'pointercancel'])
    onLayer(t, e => pinch.up(e.pointerId) && e.stopImmediatePropagation());
  if (desk) onLayer('wheel', e => setZoom(stepZoom(shownZoom(), Math.sign(e.deltaY), limits(), WHEEL)));

  // kratak dodir u B (palica se nije pomerila): izbor mete u 3D svetu
  layer.addEventListener('pointerdown', e => {
    if (!desk && viewMode === 'B' && e.target === layer)
      taps.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp });
  });
  layer.addEventListener('pointerup', e => {
    const t0 = taps.get(e.pointerId);
    taps.delete(e.pointerId);
    if (!t0 || viewMode !== 'B' || !g3d) return;
    if (e.timeStamp - t0.t > TAP_MS || Math.hypot(e.clientX - t0.x, e.clientY - t0.y) > TAP_PX) return;
    if (!tapTower(e.clientX, e.clientY)) tapWorld(e.clientX, e.clientY);
  });
  // TD, traka gradnje zatvorena: tap na kulu ili zid otvara panel uz desni palac (true = tap je potrosen); tap
  // pored zatvara otvoren panel i ide dalje kao obican tap (meta)
  function tapTower(x, y) {
    if (!ext.td || tdp.open || !g3d?.pickTower) return false;
    const p = g3d.pickTower(x, y);
    if (p) {
      tds.pickAt(p);
      buzz(10);
      return true;
    }
    if (tds.open) tds.close();
    return false;
  }
  // panel glasanja ili izbora zauzima gornju polovinu prikaza B: kamera tada pokazuje junaka nize (ne ispod panela)
  function focusBelow() {
    g3d?.setFocus?.(!voteOv.hidden || !choiceOv.hidden ? 0.2 : 0);
  }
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
    if (desk) m = 'B'; // racunar nema kontroler bez slike
    viewMode = m === 'B' ? 'B' : 'A';
    if (!desk) saveView(viewMode);
    if (tell) send({ k: 'mode', v: viewMode });
    if (viewMode === 'B' && desk) ensure3d();
    else if (viewMode === 'B') {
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
          // granice zuma zavise od mape; zapamceni zum ostaje, a ovde se samo ogranici
          onMap: map => {
            tdMap = map.mode === 'td';
            setZoom(zoom, { save: false });
          },
          onGap: () => {
            // fale niske tabele (propusten snimak sa tabelom): zamoli domacina da posalje celu, najvise 1/s
            const now = performance.now();
            if (now - lastGapAsk > 1000) ((lastGapAsk = now), send({ k: 'mode', v: 'B' }));
          },
        });
        const box = h('div', { class: 'ntags' });
        g3d.canvas.after(box);
        const tags = createNameTags(box, {
          text: { level: n => tr('lvl.up', { n }), pick: n => `★ ${n > 1 ? `${n} · ` : ''}${tr('lvl.pick')}` },
        });
        g3d.onFrame = (ents, toScreen) => {
          const at = new Map(ents.filter(e => e.type === 'hero').map(e => [e.id, e]));
          tags.update(
            view.team.map(m => {
              const e = at.get(m.id);
              return { ...m, pos: e && !(e.flags & 1) ? toScreen(e.x, e.z, 2.7) : null };
            }),
          );
        };
        setZoom(zoom, { save: false });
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
      // grafika i stil modela: sakriveni izbori (render/choices.js), kod ostaje
      ...(PLAYER_CHOICES.graphics
        ? [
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
          ]
        : []),
      ...(PLAYER_CHOICES.modelStyle
        ? [
            choiceRow(
              'set.models',
              MODEL_STYLES.map(s => [s, `set.style.${s}`]),
              readModelStyle(),
              v => {
                g3d?.setModelStyle(saveModelStyle(v));
                renderSettings();
              },
            ),
          ]
        : []),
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
    if (s !== 'pick') pickScr.hide();
    input.update({ mx: 0, my: 0 });
    if (s === 'play')
      requestAnimationFrame(() => (ensureSticks(), applySticks(), placeAbils(), sticksApi?.relayout(), drawMap()));
    if (s === 'play' && viewMode === 'B') ensure3d();
    else g3d?.stop();
  }
  function applyText() {
    root.querySelectorAll('[data-t]').forEach(el => (el.textContent = tr(el.dataset.t)));
    nickIn.placeholder = tr('join.nick');
    root.querySelectorAll('.lang').forEach(el => (el.textContent = tr('lang')));
    // male ikonice: natpis za citace ekrana i dugi dodir (title)
    root.querySelectorAll('[data-tl]').forEach(el => {
      el.setAttribute('aria-label', tr(el.dataset.tl));
      el.title = tr(el.dataset.tl);
    });
  }
  function showToast(text, ms = 2200) {
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast.hidden = true), ms);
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

  // povratak (7.3): hladjenje i kanalisanje na ikonici
  function renderRecall() {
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
    tdp.update(ext.td, view.hero.gold);
    const sel = tdp.open ? null : (ext.td?.sel ?? null);
    tds.update(sel, view.hero.gold);
    g3d?.setSel?.(sel);
    g3d?.setLit?.(ext.td?.lit ?? []);
    g3d?.setBuild?.(tdp.open ? ext.td?.spot : null, ext.td?.size, { reach: ext.td?.reach, keep: ext.td?.keep });
    // linije puta kroz lavirint: na zahtev, a zatvorena staza uvek
    g3d?.setPath?.(ext.td?.path?.lanes.filter(l => ext.td.path.on || !l.open) ?? []);
    g3d?.setBuildings?.(ext.bld);
    const shut = ext.td?.path?.lanes.find(l => !l.open)?.target?.name ?? null;
    if (shut && shut !== lastShut) showToast(tr('td.shut', { name: shut }), 3500);
    lastShut = shut;
    // najava sledeceg ulaza pred njegov talas (prikazi A i B), na jeziku telefona
    const nx = ext.td?.next,
      soon = nx && nx.n === ext.td.wave + 1 && nx.sides.length > 0;
    gateNote.hidden = !soon;
    if (soon) gateNote.textContent = gateText(getLang(), nx.n, nx.sides, nx.t);
    // guzva u koridoru: lutalice izlaze na bok (kratko, kad se pojave)
    const strays = ext.td?.strays ?? 0;
    if (strays > 0 && !lastStrays) showToast(tr('td.strays'), 3000);
    lastStrays = strays;
    toolsBtn.hidden = !list.length && !ext.td;
    // TD: cekic je gradnja; broj kula na njemu i mala tacka kad ima zlata za neku kulu (opsada: popravke kapija)
    const td = ext.td,
      tl = td ? 'hud.build' : 'hud.tools';
    if (toolsBtn.dataset.tl !== tl) {
      toolsBtn.dataset.tl = tl;
      toolsBtn.title = tr(tl);
      toolsBtn.setAttribute('aria-label', tr(tl));
    }
    badge(
      toolsBtn,
      td ? (td.cap ? `${td.towers}/${td.cap}` : String(td.towers)) : list.length > 1 ? String(list.length) : '',
    );
    toolsBtn.classList.toggle('attn', !!td && !tdp.open && td.types.some(x => x.can));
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

  function pickChoice(id) {
    const c = ext.choice;
    if (!c) return;
    send({ k: 'choose', option: id });
    choiceSent = `${c.level}:${c.options.map(o => o.id).join(',')}`;
    buzz([20, 20, 20]);
    renderChoice();
  }
  // izbor poboljsanja: popup dok domacin nudi izbor; posle dodira ceka sledeci nivo
  function renderChoice() {
    const c = ext.choice;
    const key = c ? `${c.level}:${c.options.map(o => o.id).join(',')}` : null;
    // prvo zelja (krace traje), pa izbor nivoa: dva prozora se nikad ne preklapaju
    const voting = view.vote && (view.vote.mine ?? myVote) === null;
    choiceOv.hidden = !c || choiceSent === key || !!voting || talents.picking || panel === 'tal';
    focusBelow();
    if (choiceOv.hidden) return;
    choiceTitle.textContent = tr('choice.title', { n: c.level });
    choiceOpts.replaceChildren(
      ...c.options.map(o =>
        press(h('button', { class: 'choice-opt' }, h('b', { text: o.name }), h('span', { text: o.desc })), () =>
          pickChoice(o.id),
        ),
      ),
    );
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
    renderRecall();
    renderBag();
    renderActs();
    talents.render(panel === 'tal', { hideFirst: !!view.vote });
    talBtn.hidden = !view.tal;
    talBtn.classList.toggle('near', talents.ready);
    badge(talBtn, talents.points ? String(talents.points) : '');
    renderChoice();
    renderKombo();
    // magije
    view.abil.forEach((a, i) => {
      const u = abilBtns[i];
      const f = cdFrac(a);
      u.b.style.setProperty('--p', f);
      u.b.classList.toggle('cooling', f > 0);
      u.b.disabled = !a.on;
      u.b.classList.toggle('locked', a.lock);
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
    // mehanika bosa: najava (velika, gore u sredini, sa odbrojavanjem) i objasnjenje cake (sitno ispod)
    const al = list.find(b => b.al),
      hi = list.find(b => b.hi)?.hi ?? '';
    bossAlert.hidden = !al;
    if (al) bossAlert.textContent = `${alertText(al.al, getLang())} ${al.at > 0 ? Math.ceil(al.at) : ''}`.trim();
    if (al && al.al + al.id !== lastAlert) buzz([60, 40, 60]);
    lastAlert = al ? al.al + al.id : '';
    bossHint.hidden = !hi || !!al;
    bossHint.textContent = hi;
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
    const v = view.vote,
      key = v ? v.opts.map(o => o.id).join() : null;
    if (key !== voteKey) {
      voteKey = key;
      myVote = voteMark = null;
      voteTaps.reset();
      // dugmad se prave jednom po ponudi: pogled stize 10x/s, a prst je mozda bas na njima
      voteOpts.replaceChildren(
        ...(v?.opts ?? []).map((o, i) =>
          press(h('button', { class: 'vote-opt' }, h('b', { text: o.name }), h('span', { text: o.desc }), h('i')), () =>
            markVote(i),
          ),
        ),
      );
      if (v) buzz([20, 30, 20]);
    }
    voteOv.hidden = !v;
    focusBelow();
    if (!v) return;
    const mine = v.mine ?? myVote,
      done = mine !== null;
    voteOv.classList.toggle('done', done);
    voteOv.classList.toggle('hurry', v.left <= 4);
    voteTitle.textContent = done ? tr('vote.mine', { name: v.opts[mine]?.name ?? '' }) : tr('vote.title');
    voteCount.textContent = tr('vote.count', { n: v.voted, of: v.of });
    voteLeft.textContent = tr('vote.left', { s: Math.ceil(v.left) });
    voteOk.hidden = done;
    voteOk.disabled = voteMark === null;
    voteOpts.hidden = voteHint.hidden = done;
    [...voteOpts.children].forEach((b, i) => {
      b.classList.toggle('mine', voteMark === i);
      b.lastChild.textContent = v.by[i].length ? v.by[i].join(', ') : '●'.repeat(v.counts[i]);
    });
  }
  function markVote(i) {
    voteMark = i;
    buzz(10);
    if (voteTaps.tap(i)) confirmVote();
    else renderVote();
  }
  function confirmVote() {
    if (voteMark === null || myVote !== null || !view.vote) return;
    myVote = voteMark;
    send({ k: 'vote', option: myVote });
    buzz([15, 20, 15]);
    renderVote();
  }

  // mini-mapa: pikseli kao kockice, tamne konture (stil Adventure Pack-a)
  function drawMap() {
    if (screen !== 'play') return;
    drawMapOn(miniCv, true);
    drawMapOn(mapCv);
  }
  function drawMapOn(mapCv, mini = false) {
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
    g.fillStyle = mini ? '#1c2b22aa' : '#2f5d3a';
    g.fillRect(r.x0, r.y0, r.dw, r.dh);
    g.strokeStyle = '#ffffff14';
    g.lineWidth = 1;
    for (let i = 1; i < 8 && !mini; i++) {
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
    // ulazi cudovista: ljubicast romb sa slovom strane; sledeci je veci, narandzast, sa pulsirajucim prstenom
    const pulse = (Math.sin(performance.now() / 180) + 1) / 2;
    each(
      m.in ?? [],
      (x, y, i) => {
        const v = m.in[i + 2],
          next = v >= 8,
          k = next ? 1.7 : 1;
        if (next) {
          g.beginPath();
          g.arc(x, y, u * (2 + pulse * 1.3), 0, Math.PI * 2);
          g.strokeStyle = `rgba(255, 150, 40, ${0.9 - pulse * 0.6})`;
          g.lineWidth = 2;
          g.stroke();
        }
        shape(x, y, u * 2.2 * k, next ? '#ff9628' : '#b07aff', diamond);
        const lx = Math.min(
            r.x0 + r.dw - u * 1.6,
            Math.max(r.x0 + u * 1.6, x + (x < r.x0 + r.dw / 2 ? 2.4 : -2.4) * u * k),
          ),
          ly = Math.min(
            r.y0 + r.dh - u * 1.4,
            Math.max(r.y0 + u * 1.4, y + (y < r.y0 + r.dh / 2 ? 2.4 : -2.4) * u * k),
          );
        g.font = `bold ${Math.round(u * (mini ? 1.8 : 2.4))}px sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = 3;
        g.strokeStyle = INK;
        g.strokeText(sideShort(v & 7, getLang()), lx, ly);
        g.fillStyle = next ? '#ffb35a' : '#d6c2ff';
        g.fillText(sideShort(v & 7, getLang()), lx, ly);
      },
      3,
    );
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
    // predstraze uz staze: mali plavi kvadrat (srusena crvena); sela: zelena / narandzasta (gori) / siva tacka
    const sq = (x, y, h) => g.rect(x - h, y - h, h * 2, h * 2);
    const hut = (x, y, h) => (
      g.moveTo(x - h, y + h),
      g.lineTo(x - h, y),
      g.lineTo(x, y - h),
      g.lineTo(x + h, y),
      g.lineTo(x + h, y + h)
    );
    each(m.op ?? [], (x, y, i) => shape(x, y, u * 1.6, m.op[i + 2] ? '#3a8dff' : '#e2453c', sq), 3);
    each(
      m.vl ?? [],
      (x, y, i) => shape(x, y, u * 2.2, ['#5fd06a', '#ff9628', '#6d6a70'][m.vl[i + 2]] ?? '#5fd06a', hut),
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
    // zlatna zvezdica iznad junaka sa nepotrosenim poenom
    g.textAlign = 'center';
    g.font = `900 ${Math.round(u * 4)}px sans-serif`;
    each(m.mk, (x, y) => {
      g.lineWidth = 3;
      g.strokeStyle = INK;
      g.strokeText('★', x, y - u * 1.6);
      g.fillStyle = '#ffd23f';
      g.fillText('★', x, y - u * 1.6);
    });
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
    if (screen === 'pick') pickScr.render(view);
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
      ['map', mapBtn],
      ['acts', toolsBtn],
      ['tal', talBtn],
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
    const prevMsg = view.msg,
      prevWish = view.wish?.name;
    view = v;
    ext = parseViewExt(raw);
    if (v.phase === 'pick' && v.pick) savePick(v.pick);
    meta = itemMeta(raw);
    talents.setView(v);
    if (!ext.choice) choiceSent = null;
    if (v.wish && v.wish.name !== prevWish)
      showToast(`${tr('wish.done', { name: v.wish.name })}: ${v.wish.desc}`, 4500);
    else if (v.msg && v.msg !== prevMsg && !v.wish) showToast(v.msg);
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
    // soba trazi PIN (wrong = prethodni je bio pogresan)
    showPin(wrong = false) {
      pinRow.hidden = false;
      pinIn.value = '';
      joinErr.textContent = wrong ? tr('join.pinWrong') : '';
      show('join');
      pinIn.focus();
    },
    showJoin(err = '') {
      pinRow.hidden = true;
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
    selectTalent: i => (talents.select(i), render()),
    selectItem: i => ((invSel = i), render()),
    resendInput: () => (keyboard ? keyboard.resend(performance.now()) : input.resend()),
    // posle (ponovnog) ulaska: domacin mora znati prikaz (B = salje snimke, celu tabelu niski iznova)
    resendMode: () => {
      send({ k: 'mode', v: viewMode });
      if (zoomSent !== BASE) send({ k: 'zoom', v: zoomSent });
    },
    // posle (ponovnog) ulaska: zapamceni junak (domacin ga prihvata samo na ekranu izbora)
    resendPick() {
      const id = loadPick();
      if (id) send({ k: 'pick', hero: id });
    },
    openHero: id => pickScr.openHero(id),
    openAbil: k => pickScr.openAbil(k),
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
    get zoom() {
      return shownZoom();
    },
    toggleSettings: on => toggleSettings(on),
    tapWorld: (x, y) => tapWorld(x, y),
    openTowers: id => (openTd(true), tdp.choose(id)), // za proveru (dev stranica, slike)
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
