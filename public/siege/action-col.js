// Kolona akcija igraca za racunarom (veliki ekran, WASD): jedna uska vertikalna kolona uz levu ivicu, ikonice jedna
// ispod druge, svaka sa jasnom ikonicom, znackom tastera, kratkim natpisom i brojacem: T talenti, G gradnja (samo TD),
// E prodavnica, F torba, R povratak. Stanja se vide: otvoreno (zlatno), trazi paznju (tacka i kratak sjaj), nedostupno
// (sivo). Klik je isto sto i taster. Uz ivicu, ne pokriva igru; skuplja se strelicom i to se pamti.
// actionModel je CIST (testira se u node-u); createActionCol samo crta i javlja klik (onAct(id)).
import { HUD_ICONS } from '../phone/hud-icons.js';
import { glyphEl } from '../phone/icons.js';

const TEXT = {
  sr: {
    talents: 'Talenti',
    build: 'Gradnja',
    shop: 'Prodavnica',
    inv: 'Torba',
    recall: 'Povratak',
    hide: 'Sakrij ikonice',
    show: 'Prikaži ikonice',
  },
  en: {
    talents: 'Talents',
    build: 'Build',
    shop: 'Shop',
    inv: 'Bag',
    recall: 'Recall',
    hide: 'Hide icons',
    show: 'Show icons',
  },
};
const ACTIONS = [
  { id: 'talents', key: 'T', icon: 'star' },
  { id: 'build', key: 'G', icon: 'tools' },
  { id: 'shop', key: 'E', icon: 'shop' },
  { id: 'inv', key: 'F', icon: 'bag' },
  { id: 'recall', key: 'R', icon: 'home' },
];
export const ACTION_KEYS = Object.fromEntries(ACTIONS.map(a => [a.id, a.key]));
export const COL_KEY = 'tda.actcol'; // localStorage: '0' = skupljena

// v = viewFor(s, host) ili null; open = { talents, build, shop, inv } sta je otvoreno.
// Vraca [{ id, key, title, count, attn, on, off }]; gradnja postoji samo u TD-u (u opsadi nema zabune).
export function actionModel(v, open = {}, lang = 'sr') {
  if (!v?.hero) return [];
  const t = k => TEXT[lang]?.[k] ?? TEXT.sr[k];
  const out = [];
  for (const a of ACTIONS) {
    const row = { id: a.id, key: a.key, icon: a.icon, title: `${t(a.id)} (${a.key})`, count: '', attn: false };
    row.on = !!open[a.id];
    row.off = false;
    if (a.id === 'talents') {
      const tp = v.talents?.points ?? 0;
      if (!v.talents) continue;
      row.count = tp > 0 ? String(tp) : '';
      row.attn = tp > 0 && (v.talents.can?.length ?? 0) > 0;
    } else if (a.id === 'build') {
      const td = v.td;
      if (!td) continue;
      row.count = td.cap ? `${td.towers}/${td.cap}` : String(td.towers ?? 0);
      row.attn = !open.build && (td.types ?? []).some(x => x.can);
    } else if (a.id === 'shop') {
      const near = !!v.shop?.inReach || (v.shops?.length ?? 0) > 0;
      row.attn = near && (v.shop?.items ?? []).some(x => x.canAfford);
    } else if (a.id === 'inv') {
      const n = (v.inventory ?? []).filter(Boolean).length;
      row.count = n ? `${n}/${(v.inventory ?? []).length}` : '';
    } else if (a.id === 'recall') {
      const r = v.recall;
      if (!r) continue;
      row.off = !r.can;
      row.count = r.state === 'cooldown' ? String(Math.ceil(r.t)) : '';
    }
    out.push(row);
  }
  return out;
}

const PULSE_MS = 2400; // koliko dugo traje sjaj kad nesto tek zatrazi paznju (posle ostaje samo tacka)

// opts: { onAct(id), lang: () => 'sr'|'en', store: localStorage, now }
export function createActionCol({
  onAct = () => {},
  lang = () => 'sr',
  store = globalThis.localStorage,
  now = () => performance.now(),
} = {}) {
  const el = document.createElement('div');
  el.className = 'act-col';
  el.hidden = true;
  const list = document.createElement('div');
  list.className = 'act-list';
  const fold = document.createElement('button');
  fold.type = 'button';
  fold.className = 'act-fold';
  el.append(list, fold);
  let shown = (() => {
    try {
      return store?.getItem(COL_KEY) !== '0';
    } catch {
      return true;
    }
  })();
  const btns = new Map(), // id -> { b, n, was, pulseUntil }
    stop = e => e.stopPropagation();
  el.addEventListener('pointerdown', stop);
  el.addEventListener('mousedown', stop);
  fold.addEventListener('click', e => {
    e.stopPropagation();
    shown = !shown;
    try {
      store?.setItem(COL_KEY, shown ? '1' : '0');
    } catch {
      // pamcenje nije obavezno
    }
    paint();
  });
  let last = [];
  function paint() {
    el.classList.toggle('folded', !shown);
    const t = k => TEXT[lang()]?.[k] ?? TEXT.sr[k];
    fold.textContent = shown ? '‹' : '›';
    fold.title = shown ? t('hide') : t('show');
    list.hidden = !shown;
    const at = now();
    const ids = new Set(last.map(r => r.id));
    for (const [id, x] of btns) if (!ids.has(id)) (x.b.remove(), btns.delete(id));
    for (const r of last) {
      let x = btns.get(r.id);
      if (!x) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `act act-${r.id}`;
        b.dataset.act = r.id;
        const k = document.createElement('kbd'),
          n = document.createElement('em'),
          lbl = document.createElement('span');
        k.textContent = r.key;
        lbl.className = 'lbl';
        b.append(glyphEl(HUD_ICONS[r.icon], 30), lbl, k, n);
        b.addEventListener('click', e => (e.stopPropagation(), onAct(r.id)));
        x = { b, n, lbl: b.querySelector('.lbl'), was: false, pulseUntil: 0 };
        btns.set(r.id, x);
      }
      list.append(x.b); // redosled kao u modelu
      if (r.attn && !x.was) x.pulseUntil = at + PULSE_MS; // tek sada trazi paznju: kratak sjaj
      x.was = r.attn;
      x.b.title = r.title;
      x.lbl.textContent = r.title.replace(/ \(.\)$/, '');
      x.b.disabled = r.off;
      x.b.setAttribute('aria-label', r.title);
      x.n.textContent = r.count;
      x.n.hidden = !r.count;
      x.b.classList.toggle('on', r.on);
      x.b.classList.toggle('off', r.off);
      x.b.classList.toggle('attn', r.attn);
      x.b.classList.toggle('pulse', r.attn && at < x.pulseUntil);
    }
  }
  return {
    el,
    update(v, open) {
      last = actionModel(v, open, lang());
      el.hidden = !last.length;
      paint();
    },
    get shown() {
      return shown;
    },
  };
}
