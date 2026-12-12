// Glasanje za zelju na velikom ekranu: ponuda, veliko odbrojavanje i koliko je igraca glasalo (svima), a igrac na
// racunaru ovde i bira: klik (ili 7/8/9) oznaci, OK / Enter / drugi klik na istu potvrdi. Igra za to vreme tece.
// Podatak je voteView(s, pid) iz simulacije; glas ide istom porukom kao sa telefona.
import { tx } from './lang.js';
import { el, esc, setHtml, setHidden, setClass, setStyle, setText } from './ui-dom.js';
import { createDouble } from '../engine/ui/double.js';

const KEYS = ['Digit7', 'Digit8', 'Digit9'];

export function createVotePanel({ root, send = () => {} }) {
  const box = el('div', 'hp-vote panel-box'),
    title = el('b'),
    count = el('span', 'vt-count'),
    time = el('span', 'vt-time'),
    meter = el('i'),
    opts = el('div', 'choices'),
    foot = el('div', 'vt-foot');
  box.append(el('div', 'ph', [title, count, time]), el('div', 'vt-meter', [meter]), opts, foot);
  box.hidden = true;
  root.append(box);
  const dbl = createDouble();
  let view = null,
    can = false,
    who = () => '',
    mark = null;

  const key = v => v.options.map(o => o.id).join();
  const open = () => can && view && view.mine === null;
  function confirm() {
    if (!open() || mark === null) return false;
    send({ k: 'vote', option: mark });
    return true;
  }
  function choose(i) {
    if (!open() || !view.options[i]) return false;
    mark = i;
    if (dbl.tap(i)) confirm();
    draw();
    return true;
  }
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-vote]');
    if (!b) return;
    e.stopPropagation();
    if (b.dataset.vote === 'ok') confirm();
    else choose(+b.dataset.vote);
  });

  function draw() {
    setHidden(box, !view);
    if (!view) return;
    const mine = view.mine;
    setText(title, mine === null ? tx('vote.title') : `✓ ${view.options[mine]?.name ?? ''}`);
    setText(count, tx('vote.count', { n: view.voted, of: view.of }));
    setText(time, Math.ceil(view.t));
    setClass(box, 'hurry', view.t <= 4);
    setClass(box, 'can', open());
    setClass(box, 'done', mine !== null); // posle glasa: mala traka u uglu
    setStyle(meter, 'width', `${Math.round((100 * view.t) / Math.max(0.1, view.dur))}%`);
    setHtml(
      opts,
      view.options
        .map((o, i) => {
          const on = mine === i || (mine === null && mark === i);
          return (
            `<button class="choice ${on ? 'on' : ''}" data-vote="${i}">${can ? `<kbd>${i + 7}</kbd>` : ''}` +
            `<b>${esc(o.name)}</b><small>${esc(o.desc)}</small>` +
            `<i class="vt-votes">${esc((o.by ?? []).map(who).filter(Boolean).join(', '))}</i></button>`
          );
        })
        .join(''),
    );
    setHtml(
      foot,
      open()
        ? `<button class="buy ${mark === null ? 'no' : 'ok'}" data-vote="ok"${mark === null ? ' disabled' : ''}>OK</button>` +
            `<small>${esc(tx('vote.hint'))}</small>`
        : `<small>${esc(mine !== null ? tx('vote.sent') : tx('vote.phones'))}</small>`,
    );
  }

  return {
    // v = voteView(...) ili null; canVote = racunar ima svog junaka; nameOf(pid) = ko je glasao
    update(v, canVote, nameOf = who) {
      who = nameOf;
      if (!v || !view || key(v) !== key(view)) ((mark = null), dbl.reset());
      view = v;
      can = canVote;
      draw();
    },
    key(code) {
      if (code === 'Enter' || code === 'NumpadEnter') return confirm();
      const i = KEYS.indexOf(code);
      return i >= 0 && choose(i);
    },
  };
}
