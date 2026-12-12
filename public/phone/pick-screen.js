// Ekran izbora junaka na telefonu (docs/KONTROLE.md 7.3): veliki 3D junak preko ekrana (prevlacenje ili strelice
// menjaju junaka, sporo vucenje ga okrece), cetiri magije kao ikonice (dodir = opis), trake vrednosti, traka
// portreta po druzinama i veliko "Izaberi" (posle izbora "Izabran" i "Spreman"). Odluke su ciste
// (pick-carousel.js, pick-logic.js); ovde je samo DOM, a 3D i portreti su u portrait.js (jedno WebGL platno).
// Tek "Izaberi" salje { k: 'pick' }; izbor se pamti ('tda.pick') da ga telefon posalje posle ponovnog ulaska.
import { h, press } from './dom.js';
import { tr, getLang } from './i18n.js';
import { glyphEl } from './icons.js';
import { abilityGlyph } from './ability-icons.js';
import { createPortraits } from './portrait.js';
import { randomHero, initials, mergeHeroInfo } from './pick-logic.js';
import { wrapIndex, orderHeroes, groupRuns, gestureAxis, swipeStep, statRanges, statBars } from './pick-carousel.js';

const TURN = 0.6; // stepeni okreta po pikselu vucenja
// vrednost pored trake: zivot i snaga celi, domet i brzina na jednu decimalu (srpski sa zarezom)
const fmtStat = (key, v) => {
  const s = String(key === 'range' || key === 'speed' ? Math.round(v * 10) / 10 : Math.round(v));
  return getLang() === 'sr' ? s.replace('.', ',') : s;
};

// sec: <section> ekrana; deps: { send, buzz, savePick, showToast, topButtons: () => [dugmad u zaglavlju] }.
// Tekstovi sa data-t / data-tl se prevode u ui.js (applyText) posle svakog render-a.
export function createPickScreen(sec, deps) {
  const { send, buzz, savePick, showToast } = deps;
  const info = new Map(); // id -> { abilities, passive, stats } (stize jednom, view.heroInfo)
  let view = null,
    list = [], // junaci po druzinama
    sig = '', // potpis spiska (traka se pravi iznova samo kad se spisak promeni)
    cur = -1,
    abilSel = null, // otvoren opis magije: 0..3, 'p' (pasiva) ili null
    ranges = null,
    portraits = null,
    stage = null,
    stageOpen = false,
    swiped = false; // posle prvog poteza hint nestaje
  const getPortraits = () => (portraits ??= createPortraits());

  // ---------------- kostur
  const yours = h('small', { class: 'pk-yours' });
  const slotChip = h('span', { class: 'pk-slot' });
  const head = h(
    'header',
    { class: 'pk-head' },
    slotChip,
    h('div', { class: 'pk-title' }, h('h1', { 'data-t': 'pick.title' }), yours),
    ...deps.topButtons(),
  );

  const name = h('h2', { class: 'pk-name' });
  const role = h('p', { class: 'pk-role' });
  const cls = h('span', { class: 'cls' });
  const taken = h('em', { class: 'pk-taken', hidden: '' });
  const idx = h('span', { class: 'pk-idx' });
  const fallback = h('div', { class: 'pk-fallback' }); // bez WebGL-a: veliki portret ili inicijali
  const hint = h('p', { class: 'pk-hint', 'data-t': 'pick.swipe' });
  const popName = h('b');
  const popTag = h('em');
  const popDesc = h('p');
  const pop = h('div', { class: 'pk-pop', hidden: '' }, h('div', { class: 'pk-pop-head' }, popName, popTag), popDesc);
  press(pop, () => openAbil(null));
  const arrow = (dir, key, text) =>
    press(h('button', { class: `pk-arrow ${dir > 0 ? 'next' : 'prev'}`, 'aria-label': '', 'data-tl': key, text }), () =>
      go(cur + dir, dir),
    );
  const stageEl = h(
    'div',
    { class: 'pk-stage' },
    fallback,
    h('div', { class: 'pk-fx' }),
    h('div', { class: 'pk-info' }, name, role, h('div', { class: 'pk-tags' }, cls, taken)),
    idx,
    arrow(-1, 'pick.prev', '‹'),
    arrow(1, 'pick.next', '›'),
    hint,
    pop,
  );

  const abilRow = h('div', { class: 'pk-abils' });
  const statsEl = h('div', { class: 'pk-stats' });
  const strip = h('div', { class: 'pk-strip' });

  const randBtn = press(
    h(
      'button',
      { class: 'pk-rand', 'data-tl': 'pick.random' },
      h('span', { class: 'pk-die', text: '⚄' }),
      h('small', { 'data-t': 'pick.random' }),
    ),
    () => {
      // nasumican slobodan junak: pokaze ga i odmah izabere (kao do sada)
      const id = randomHero(list, Math.random, view?.pick ?? null);
      const j = list.findIndex(x => x.id === id);
      if (j < 0) return;
      go(j, j > cur ? 1 : -1);
      choose();
    },
  );
  function choose() {
    const hr = list[cur];
    if (!hr || view?.pick === hr.id) return;
    send({ k: 'pick', hero: hr.id });
    savePick(hr.id);
    buzz(25);
  }
  const chooseBtn = press(h('button', { class: 'big pk-choose' }), choose);
  const readyBtn = press(h('button', { class: 'pk-ready' }), () => {
    if (!view?.pick) return showToast(tr('pick.none'));
    send({ k: 'ready', v: !view.ready });
    buzz(15);
  });
  const foot = h('footer', { class: 'pk-foot' }, randBtn, chooseBtn, readyBtn);

  sec.append(
    head,
    h('div', { class: 'pk-main' }, stageEl, h('div', { class: 'pk-side' }, abilRow, statsEl, strip, foot)),
  );

  // ---------------- prevlacenje preko pozornice
  let drag = null; // { id, x, y, t, lx, axis }
  stageEl.addEventListener('pointerdown', e => {
    if (e.target.closest('button, .pk-pop')) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), lx: e.clientX, axis: null };
    stageEl.setPointerCapture?.(e.pointerId);
  });
  stageEl.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.axis ??= gestureAxis(e.clientX - drag.x, e.clientY - drag.y);
    if (drag.axis === 'x') {
      stage?.hold(true);
      stage?.turn((e.clientX - drag.lx) * TURN);
    }
    drag.lx = e.clientX;
  });
  const endDrag = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    stage?.hold(false);
    if (e.type === 'pointercancel') return;
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    const step = swipeStep({ dx, dy, ms: performance.now() - d.t, width: stageEl.clientWidth });
    if (step) go(cur + step, step);
    else if (!d.axis && abilSel !== null) openAbil(null); // dodir pozornice zatvara opis
    if (d.axis) hideHint();
  };
  stageEl.addEventListener('pointerup', endDrag);
  stageEl.addEventListener('pointercancel', endDrag);

  function hideHint() {
    if (swiped) return;
    swiped = true;
    hint.classList.add('gone');
  }

  // ---------------- junak na pozornici
  function go(i, dir = 0) {
    if (!list.length) return;
    const j = wrapIndex(i, list.length);
    if (j === cur) return;
    cur = j;
    abilSel = null;
    if (dir) (hideHint(), buzz(8));
    showHero(dir);
  }

  function showHero(dir = 0) {
    const hr = list[cur];
    if (!hr) return;
    name.textContent = hr.name;
    role.textContent = [hr.role, hr.group ? tr(`grp.${hr.group}`) : ''].filter(Boolean).join(' · ');
    cls.hidden = !hr.cls;
    cls.className = `cls ${hr.cls ?? ''}`;
    cls.textContent = hr.cls ? tr(`pick.${hr.cls}`) : '';
    idx.textContent = `${cur + 1} / ${list.length}`;
    stageEl.style.setProperty('--gc', hr.color ?? '#7a5a32');
    renderAbils();
    renderStats();
    renderFoot();
    markStrip(true);
    if (stage) {
      stage.show(hr.model, dir);
      stage.warm([list[wrapIndex(cur + 1, list.length)].model, list[wrapIndex(cur - 1, list.length)].model]);
    } else renderFallback(hr);
  }

  function renderFallback(hr) {
    const { box } = portraitBox(hr, 'pt big');
    fallback.replaceChildren(box);
  }

  // portret: inicijali u boji druzine dok se model ne nacrta
  function portraitBox(hr, klass = 'pt') {
    const ini = h('span', { class: 'ini', text: initials(hr.name) });
    const img = h('img', { alt: '', hidden: '' });
    const box = h('span', { class: klass, style: `--hc:${hr.color ?? '#7a5a32'}` }, ini, img);
    if (hr.model)
      getPortraits()
        .get(hr.model)
        .then(url => url && ((img.src = url), (img.hidden = false), (ini.hidden = true)));
    return { box };
  }

  // ---------------- magije: pasiva (mala) i cetiri ikonice; dodir otvara opis preko pozornice
  function abilOf(k) {
    const i = info.get(list[cur]?.id);
    if (!i) return null;
    return k === 'p' ? i.passive : i.abilities[k];
  }
  function renderAbils() {
    const i = info.get(list[cur]?.id);
    const slots = ['p', 0, 1, 2, 3];
    abilRow.replaceChildren(
      ...slots.map(k => {
        const a = i ? (k === 'p' ? i.passive : i.abilities[k]) : null;
        const ult = a?.ult === true;
        const b = press(
          h(
            'button',
            {
              class: `pk-ab${k === 'p' ? ' passive' : ''}${ult ? ' ult' : ''}${abilSel === k ? ' on' : ''}`,
              'aria-label': a?.name ?? '',
              ...(a ? {} : { disabled: '' }),
            },
            glyphEl(abilityGlyph(a?.icon, a?.el), k === 'p' ? 28 : 34),
            h('i', { text: k === 'p' ? 'P' : ult ? '★' : String(k + 1) }),
          ),
          () => openAbil(abilSel === k ? null : k),
        );
        return b;
      }),
    );
    renderPop();
  }
  function openAbil(k) {
    abilSel = k;
    for (const [n, b] of [...abilRow.children].entries()) b.classList.toggle('on', ['p', 0, 1, 2, 3][n] === k);
    if (k !== null) buzz(8);
    renderPop();
  }
  function renderPop() {
    const a = abilSel === null ? null : abilOf(abilSel);
    pop.hidden = !a;
    if (!a) return;
    popName.textContent = a.name;
    popTag.textContent =
      abilSel === 'p' ? tr('pick.passive') : a.ult ? tr('pick.ult') : tr('pick.abil', { n: abilSel + 1 });
    popTag.className = abilSel === 'p' ? 'passive' : a.ult ? 'ult' : '';
    popDesc.textContent = a.desc;
  }

  // ---------------- trake vrednosti
  function renderStats() {
    const bars = statBars(info.get(list[cur]?.id)?.stats, ranges ?? {});
    statsEl.hidden = !bars.length;
    statsEl.replaceChildren(
      ...bars.map(b =>
        h(
          'div',
          { class: `pk-stat s-${b.key}` },
          h('span', { text: tr(b.label) }),
          h('b', {}, h('i', { style: `width:${Math.round(b.frac * 100)}%` })),
          h('em', { text: b.key === 'diff' ? tr(`pick.diff${b.value}`) : fmtStat(b.key, b.value) }),
        ),
      ),
    );
  }

  // ---------------- traka portreta po druzinama
  const stripBtns = new Map(); // id -> { b, tag }
  function buildStrip() {
    stripBtns.clear();
    strip.replaceChildren(
      ...groupRuns(list).map(run =>
        h(
          'div',
          { class: 'pk-grp', style: `--gc:${list[run.from].color ?? '#7a5a32'}` },
          h('span', { class: 'pk-grp-name', text: run.group ? tr(`grp.${run.group}`) : '' }),
          h(
            'div',
            { class: 'pk-grp-row' },
            ...list.slice(run.from, run.from + run.n).map((hr, k) => {
              const tag = h('em', { class: 'pk-tk', hidden: '' });
              const b = h('button', { class: 'pk-pt', 'aria-label': hr.name }, portraitBox(hr).box, tag);
              // klik (ne pointerdown): prst koji skroluje traku ne bira junaka
              b.addEventListener('click', () => go(run.from + k, run.from + k > cur ? 1 : -1));
              stripBtns.set(hr.id, { b, tag });
              return b;
            }),
          ),
        ),
      ),
    );
  }
  function markStrip(scroll = false) {
    for (const hr of list) {
      const s = stripBtns.get(hr.id);
      if (!s) continue;
      s.b.classList.toggle('cur', hr === list[cur]);
      s.b.classList.toggle('mine', hr.id === view?.pick);
      s.b.classList.toggle('taken', !!hr.takenBy);
      s.tag.hidden = !hr.takenBy && hr.id !== view?.pick;
      s.tag.textContent = hr.id === view?.pick ? '✓' : hr.takenBy ? `P${hr.takenBy}` : '';
    }
    const b = stripBtns.get(list[cur]?.id)?.b;
    if (scroll && b && strip.clientWidth)
      strip.scrollTo({ left: b.offsetLeft - (strip.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
  }

  // ---------------- dno: Nasumicno, Izaberi / Izabran, Spreman
  function renderFoot() {
    const hr = list[cur];
    const mine = !!hr && view?.pick === hr.id;
    chooseBtn.textContent = tr(mine ? 'pick.chosen' : 'pick.choose');
    chooseBtn.classList.toggle('chosen', mine);
    chooseBtn.disabled = !hr;
    readyBtn.hidden = !view?.pick;
    readyBtn.textContent = view?.ready ? `✓ ${tr('pick.ready')}` : tr('pick.notReady');
    readyBtn.classList.toggle('on', !!view?.ready);
    taken.hidden = !hr?.takenBy;
    taken.textContent = hr?.takenBy ? tr('pick.takenBy', { slot: hr.takenBy, name: hr.takenName }) : '';
    stageEl.classList.toggle('is-mine', mine);
    const p = view?.heroes.find(x => x.id === view.pick);
    const count = view?.total ? tr('pick.count', { n: view.count, total: view.total }) : '';
    // broj spremnih prvi (ime izabranog se vidi i na pozornici i u traci, pa sme da se skrati)
    yours.textContent = [count, p ? tr('pick.yours', { name: p.name }) : ''].filter(Boolean).join(' · ');
    slotChip.hidden = !view?.slot;
    slotChip.textContent = view?.slot ? `P${view.slot}` : '';
    slotChip.style.background = view?.color ?? '';
  }

  async function openStage() {
    if (stageOpen) return;
    stageOpen = true;
    const s = await getPortraits().stage(stageEl);
    if (!stageOpen) return;
    stage = s;
    fallback.hidden = !!s;
    if (s && list[cur]) s.show(list[cur].model);
    else if (list[cur]) renderFallback(list[cur]);
  }

  return {
    // tastatura (racunar): strelice ili A/D menjaju junaka, Enter ga izabere, pa sledeci Enter = spreman
    key(code) {
      const d = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[code];
      if (d) return (go(cur + d, d), true);
      if (code !== 'Enter' && code !== 'NumpadEnter') return false;
      if (view?.pick !== list[cur]?.id) choose();
      else send({ k: 'ready', v: !view.ready });
      return true;
    },
    // novi pogled sa domacina (10x/s): spisak i tekstovi; DOM se menja samo gde treba
    render(v) {
      view = v;
      mergeHeroInfo(info, v.heroInfo);
      if (v.heroInfo?.length) ranges = statRanges([...info.values()]);
      const next = orderHeroes(v.heroes);
      const s = next.map(x => x.id).join(',');
      const prevId = list[cur]?.id;
      list = next;
      if (s !== sig) {
        sig = s;
        buildStrip();
        // pocetak: moj izbor, inace prvi slobodan
        const want = prevId ?? v.pick ?? list.find(x => !x.takenBy)?.id;
        cur = Math.max(
          0,
          list.findIndex(x => x.id === want),
        );
        showHero(0);
      } else {
        // isti spisak: samo oznake (zauzet, moj, spreman) i tekstovi koji su mozda tek stigli
        if (v.heroInfo?.length) (renderAbils(), renderStats());
        renderFoot();
        markStrip(false);
      }
      openStage();
    },
    // ekran izbora nije vise vidljiv: WebGL se oslobadja (slike portreta ostaju)
    hide() {
      stageOpen = false;
      stage = null;
      fallback.hidden = false;
      portraits?.dispose();
    },
    // dev stranica i testovi: skok na junaka i otvoren opis magije
    openHero(id) {
      const j = list.findIndex(x => x.id === id);
      if (j >= 0) go(j);
    },
    openAbil: k => openAbil(k),
  };
}
