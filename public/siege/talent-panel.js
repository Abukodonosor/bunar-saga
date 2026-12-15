// Talenti na racunaru (taster T): isto stablo kao na telefonu, klik pokaze opis, „Uzmi" ili drugi klik uzme. Dok
// nema prve magije, otvoren je mali izbor od tri (7 8 9, pa Enter ili isti taster). Igra za to vreme tece.
import { tx } from './lang.js';
import { el, esc, setHtml, setHidden } from './ui-dom.js';
import { createDouble } from '../engine/ui/double.js';
import { branches, nodeLabel, firstPicks } from '../engine/ui/talents.js';

const KEYS = ['Digit7', 'Digit8', 'Digit9'];

export function createTalentPanel({ root, send = () => {} }) {
  const box = el('div', 'hp-tal panel-box'),
    firstBox = el('div', 'hp-first panel-box');
  box.hidden = firstBox.hidden = true;
  root.append(firstBox, box);
  const dbl = createDouble();
  let tree = null,
    tal = null,
    open = false,
    sel = null,
    mark = null;

  const take = i => {
    if (!tal?.can.includes(i)) return false;
    send({ k: 'talent', node: tree[i].id });
    return true;
  };
  const pickFirst = i => {
    mark = i;
    if (dbl.tap(`f${i}`)) take(i);
    draw();
  };
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-tal]');
    if (!b) return;
    const a = b.dataset.tal;
    if (a === 'close') open = false;
    else if (a === 'take') take(sel);
    else if (a === 'ok') mark !== null && take(mark);
    else if (a === 'first') return pickFirst(+b.dataset.i);
    else {
      sel = +a;
      if (dbl.tap(sel)) take(sel);
    }
    draw();
  });

  function draw() {
    const list = tree && tal ? firstPicks(tree, tal) : [];
    setHidden(firstBox, !list.length);
    setHidden(box, !open || !tree || !tal);
    if (list.length)
      setHtml(
        firstBox,
        `<div class="ph"><b>${esc(tx('tal.first'))}</b><span class="vt-time">${Math.ceil(tal.left)}</span></div>` +
          `<div class="choices">${list
            .map(
              ({ n, i }, k) =>
                `<button class="choice ${mark === i ? 'on' : ''}" data-tal="first" data-i="${i}"><kbd>${k + 7}</kbd>` +
                `<b>${esc(n.name)}</b><small>${esc(n.desc)}</small></button>`,
            )
            .join('')}</div>` +
          `<div class="vt-foot"><button class="buy ${mark === null ? 'no' : 'ok'}" data-tal="ok"${mark === null ? ' disabled' : ''}>OK</button>` +
          `<small>${esc(tx('tal.firstHint'))}</small></div>`,
      );
    else mark = null;
    if (box.hidden) return;
    const n = sel === null ? null : tree[sel],
      can = n && tal.can.includes(sel);
    setHtml(
      box,
      `<div class="ph"><b>${esc(tx('tal.title'))}</b><span class="lvl-chip">${esc(tx('tal.points', { n: tal.points }))}</span>` +
        `<button class="x" data-tal="close">✕</button></div>` +
        `<div class="tal-cols">${branches(tree, tal)
          .map(
            col =>
              `<div class="tal-col">${col
                .map(
                  ({ i, n: x, got, need, state }) =>
                    `<button class="tal-n ${state} t-${x.type} ${sel === i ? 'sel' : ''}" data-tal="${i}" title="${esc(x.desc)}">` +
                    `<b>${esc(nodeLabel(x))}</b>${x.max > 1 ? `<small>${got}/${x.max}</small>` : ''}` +
                    `${state === 'locked' && need > 1 ? `<small>${esc(tx('tal.lvl', { n: need }))}</small>` : ''}</button>`,
                )
                .join('')}</div>`,
          )
          .join('')}</div>` +
        `<div class="tal-info">${
          n
            ? `<div><b>${esc(n.name)}</b><p>${esc(n.desc)}</p></div>` +
              `<button class="buy ${can ? 'ok' : 'no'}" data-tal="take"${can ? '' : ' disabled'}>${esc(tx(can ? 'tal.take' : 'tal.no'))}</button>`
            : `<p>${esc(tx('tal.hint'))}</p>`
        }</div>`,
    );
  }

  return {
    // t = treeView(h) (isti niz dok traje partija), v = talentsView(h) ili null (racunar ne igra)
    update(t, v) {
      if (t !== tree) sel = mark = null;
      tree = v ? t : null;
      tal = v;
      draw();
    },
    toggle(v = !open) {
      open = v;
      draw();
    },
    get open() {
      return open;
    },
    key(code) {
      const list = tree && tal ? firstPicks(tree, tal) : [];
      if (!list.length) return false;
      if (code === 'Enter' || code === 'NumpadEnter') return mark !== null && take(mark);
      const k = KEYS.indexOf(code);
      if (k < 0 || !list[k]) return false;
      pickFirst(list[k].i);
      return true;
    },
  };
}
