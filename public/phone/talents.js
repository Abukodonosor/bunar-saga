// Talenti na telefonu (docs/TALENTI.md): izbor prve magije (tri kartice gore, igra tece) i ekran stabla sa 5 grana.
// Dodir na cvor pokaze opis, a „Uzmi" ili dupli dodir ga uzme. Domacin odlucuje; telefon samo salje { k: 'talent' }.
import { h, press } from './dom.js';
import { tr } from './i18n.js';
import { glyphEl } from './icons.js';
import { abilityGlyph } from './ability-icons.js';
import { createDouble } from '../engine/ui/double.js';
import { branches, nodeLabel, firstPicks } from '../engine/ui/talents.js';

export function createTalents({ send, buzz, close }) {
  let tree = null,
    tal = null,
    sel = null, // izabrani cvor stabla
    mark = null, // oznacena prva magija
    drawn = '';
  const taps = createDouble();

  // ---- ekran stabla
  const points = h('span', { class: 'tal-p' });
  const cols = h('div', { class: 'tal-cols' });
  const info = h('div', { class: 'tal-info' });
  const panel = h(
    'div',
    { class: 'panel tal', hidden: '' },
    h('div', { class: 'ph' }, h('h2', { 'data-t': 'tal.title' }), points, close),
    cols,
    info,
  );

  // ---- prva magija
  const firstLeft = h('b', { class: 'vote-left' });
  const firstOk = press(h('button', { class: 'vote-ok', text: 'OK' }), () => takeFirst());
  const firstOpts = h('div', { class: 'vote-opts' });
  const first = h(
    'div',
    { class: 'ov vote first', hidden: '' },
    h('div', { class: 'vh' }, h('h2', { 'data-t': 'tal.first' }), firstLeft, firstOk),
    firstOpts,
    h('small', { class: 'dim', 'data-t': 'tal.firstHint' }),
  );

  const take = i => {
    if (!tal?.can.includes(i)) return;
    send({ k: 'talent', node: tree[i].id });
    buzz([15, 20, 15]);
  };
  const icon = (n, size) => (n.icon ? glyphEl(abilityGlyph(n.icon, n.el), size) : null);

  function pickFirst(i) {
    mark = i;
    buzz(10);
    if (taps.tap(`f${i}`)) takeFirst();
    else renderFirst(false);
  }
  function takeFirst() {
    if (mark === null) return;
    take(mark);
  }
  function renderFirst(hideFirst) {
    const list = tree && tal ? firstPicks(tree, tal) : [];
    first.hidden = !list.length || hideFirst;
    if (!list.length) return (mark = null);
    if (firstOpts.childElementCount !== list.length)
      firstOpts.replaceChildren(
        ...list.map(({ n, i }) =>
          press(
            h(
              'button',
              { class: 'vote-opt', 'data-i': String(i) },
              icon(n, 28),
              h('b', { text: n.name }),
              h('span', { text: n.desc }),
            ),
            () => pickFirst(i),
          ),
        ),
      );
    for (const b of firstOpts.children) b.classList.toggle('mine', +b.dataset.i === mark);
    firstOk.disabled = mark === null;
    firstLeft.textContent = String(Math.ceil(tal.left));
  }

  function renderPanel() {
    if (!tree || !tal) return;
    // pogled stize 10x/s: cvorovi se prave ponovo samo kad se stanje promeni (prst je mozda bas na njima)
    const key = JSON.stringify([tal.p, tal.got, tal.can, sel, tr('tal.title')]);
    if (key === drawn) return;
    drawn = key;
    points.textContent = tr('tal.points', { n: tal.p });
    points.classList.toggle('on', tal.p > 0);
    cols.replaceChildren(
      ...branches(tree, tal).map((list, b) =>
        h(
          'div',
          { class: `tal-col b${b}` },
          ...list.map(({ i, n, got, need, state }) =>
            press(
              h(
                'button',
                { class: `tal-n ${state} t-${n.type}${sel === i ? ' sel' : ''}`, 'data-i': String(i) },
                n.type === 'unlock' ? icon(n, 22) : null,
                h('b', { text: nodeLabel(n) }),
                n.max > 1 ? h('small', { text: `${got}/${n.max}` }) : null,
                state === 'locked' && need > 1 ? h('small', { text: tr('tal.lvl', { n: need }) }) : null,
              ),
              () => {
                sel = i;
                buzz(8);
                if (taps.tap(i)) take(i);
                renderPanel();
              },
            ),
          ),
        ),
      ),
    );
    const n = sel === null ? null : tree[sel];
    const can = n && tal.can.includes(sel);
    info.replaceChildren(
      ...(n
        ? [
            h('div', {}, h('b', { text: n.name }), h('span', { text: n.desc })),
            press(
              h('button', { class: 'go', text: tr(can ? 'tal.take' : 'tal.no'), ...(can ? {} : { disabled: '' }) }),
              () => take(sel),
            ),
          ]
        : [h('span', { class: 'dim', text: tr('tal.hint') })]),
    );
  }

  return {
    panel,
    first,
    // pogled domacina: tree samo kad stigne nov (jednom po partiji), tal u svakom
    setView(view) {
      if (view.tree) ((tree = view.tree), (sel = mark = null), (drawn = ''), firstOpts.replaceChildren());
      tal = view.tal;
    },
    render(open, { hideFirst = false } = {}) {
      panel.hidden = !open || !tree || !tal;
      if (!panel.hidden) renderPanel();
      renderFirst(hideFirst);
    },
    get points() {
      return tree && tal && !tal.first ? tal.p : 0;
    },
    // moze li se poen sada potrositi (dugme svetli samo tada)
    get ready() {
      return !!(tree && tal && !tal.first && tal.p > 0 && tal.can.length);
    },
    get picking() {
      return !first.hidden;
    },
    // tastatura: i-ta od tri ponudjene magije, pa potvrda
    markFirst(i) {
      const b = firstOpts.children[i];
      if (b) pickFirst(+b.dataset.i);
    },
    confirmFirst: takeFirst,
    glyph: slot => {
      const n = tree?.find(x => x.type === 'unlock' && x.slot === slot);
      return n?.icon ? abilityGlyph(n.icon, n.el) : null;
    },
    select: i => ((sel = i), (drawn = '')),
  };
}
