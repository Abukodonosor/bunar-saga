// Klizaci zvuka (muzika, efekti) i "bez zvuka", samostalan DOM modul u stilu HUD-a (tamni kamen, zlatni rub).
// mountAudioSliders: za karticu podesavanja u predvorju. mountAudioToggle: mala ikonica u igri koja otvara iste
// klizace. Oba prate audio.onChange (npr. taster M) i vracaju { el, destroy }.
const STYLE_ID = 'au-style';
const CSS = `
.au-box{display:flex;flex-direction:column;gap:.25rem;font-size:.7rem;color:var(--cream,#ece3cc);pointer-events:auto}
.au-row{display:flex;align-items:center;gap:.4rem}
.au-row>span{min-width:4.2rem;letter-spacing:.03em}
.au-row>b{min-width:2.2rem;text-align:right;color:var(--gilt-hi,#e2c27f);font-weight:600}
.au-range{flex:1;-webkit-appearance:none;appearance:none;height:.32rem;border-radius:.2rem;cursor:pointer;
  background:linear-gradient(90deg,var(--gilt,#b4935a) var(--p,50%),var(--stone2,#2a2731) var(--p,50%));
  border:.06rem solid var(--gilt-lo,#6e5732);box-shadow:inset 0 0 .2rem #000}
.au-range::-webkit-slider-thumb{-webkit-appearance:none;width:.8rem;height:.8rem;transform:rotate(45deg);
  background:var(--gilt-hi,#e2c27f);border:.08rem solid var(--ink,#07060a);box-shadow:0 0 .3rem #000}
.au-range::-moz-range-thumb{width:.7rem;height:.7rem;transform:rotate(45deg);border-radius:0;
  background:var(--gilt-hi,#e2c27f);border:.08rem solid var(--ink,#07060a)}
.au-range:disabled{opacity:.45}
.au-mute{align-self:flex-start;font:inherit;color:inherit;cursor:pointer;padding:.12rem .5rem;
  background:var(--stone,#1b1920);border:.08rem solid var(--iron,#4a4552);border-radius:.15rem}
.au-mute.on{border-color:var(--red,#d24a3f);color:#f3b2ab}
.au-tog{position:relative;pointer-events:auto}
.au-tog>button{font:inherit;font-size:.8rem;width:1.8rem;height:1.8rem;cursor:pointer;color:var(--gilt-hi,#e2c27f);
  background:var(--stone,#1b1920);border:.08rem solid var(--gilt-lo,#6e5732);border-radius:.2rem;box-shadow:0 0 .4rem #000}
.au-tog>button.off{color:var(--red,#d24a3f)}
.au-tog>.au-pop{position:absolute;top:2.1rem;right:0;width:13rem;padding:.5rem .6rem;z-index:5;
  background:rgba(20,18,24,.94);border:.08rem solid var(--gilt-lo,#6e5732);box-shadow:0 .2rem .8rem #000}
`;

// zvucnik (konstantan SVG, bez korisnickog unosa)
const SPK = '<path d="M2 6h3l4-3v10l-4-3H2z" fill="currentColor"/>';
const ICON_ON = `<svg viewBox="0 0 16 16" width="1em" height="1em">${SPK}<path d="M11 5.2a3.6 3.6 0 0 1 0 5.6M12.6 3.4a6 6 0 0 1 0 9.2" stroke="currentColor" fill="none" stroke-width="1.3"/></svg>`;
const ICON_OFF = `<svg viewBox="0 0 16 16" width="1em" height="1em">${SPK}<path d="M11 5.5l4 5M15 5.5l-4 5" stroke="currentColor" stroke-width="1.4"/></svg>`;

export const DEFAULT_LABELS = { music: 'Muzika', sfx: 'Efekti', mute: 'Bez zvuka', unmute: 'Ukljuci zvuk' };

function ensureStyle(doc) {
  if (doc.getElementById(STYLE_ID)) return;
  const st = doc.createElement('style');
  st.id = STYLE_ID;
  st.textContent = CSS;
  doc.head.appendChild(st);
}

export function mountAudioSliders(container, audio, { labels = {} } = {}) {
  const doc = container.ownerDocument,
    L = { ...DEFAULT_LABELS, ...labels };
  ensureStyle(doc);
  const box = doc.createElement('div');
  box.className = 'au-box';
  const sliders = {};
  for (const key of ['music', 'sfx']) {
    const row = doc.createElement('label'),
      name = doc.createElement('span'),
      input = doc.createElement('input'),
      val = doc.createElement('b');
    row.className = 'au-row';
    name.textContent = L[key];
    Object.assign(input, { type: 'range', min: '0', max: '100', step: '5', className: 'au-range' });
    input.addEventListener('input', () => {
      const v = Number(input.value) / 100;
      if (key === 'music') audio.musicVolume(v);
      else audio.sfxVolume(v);
    });
    row.append(name, input, val);
    box.appendChild(row);
    sliders[key] = { input, val };
  }
  const mute = doc.createElement('button');
  mute.type = 'button';
  mute.className = 'au-mute';
  mute.addEventListener('click', e => {
    e.stopPropagation();
    audio.unlock?.();
    audio.setMuted(!audio.muted);
  });
  box.appendChild(mute);
  // strelice na klizacu ne smeju da pomeraju junaka ni da menjaju podesavanja igre
  box.addEventListener('keydown', e => e.stopPropagation());

  function sync() {
    const st = { music: audio.musicVolume(), sfx: audio.sfxVolume() };
    for (const key of ['music', 'sfx']) {
      const { input, val } = sliders[key],
        pct = Math.round(st[key] * 100);
      input.value = String(pct);
      input.style.setProperty('--p', `${pct}%`);
      input.disabled = audio.muted;
      val.textContent = `${pct}%`;
    }
    mute.textContent = audio.muted ? L.unmute : L.mute;
    mute.classList.toggle('on', audio.muted);
  }
  sync();
  const off = audio.onChange?.(sync);
  container.appendChild(box);
  return {
    el: box,
    sync,
    destroy() {
      off?.();
      box.remove();
    },
  };
}

// Mala ikonica za ekran igre: klik otvara/zatvara klizace; ikonica pokazuje da li je zvuk ugasen.
export function mountAudioToggle(container, audio, opts = {}) {
  const doc = container.ownerDocument;
  ensureStyle(doc);
  const wrap = doc.createElement('div'),
    btn = doc.createElement('button'),
    pop = doc.createElement('div');
  wrap.className = 'au-tog';
  btn.type = 'button';
  btn.title = (opts.labels && opts.labels.title) || 'Zvuk';
  pop.className = 'au-pop';
  pop.hidden = true;
  btn.addEventListener('click', e => {
    e.stopPropagation();
    pop.hidden = !pop.hidden;
  });
  pop.addEventListener('pointerdown', e => e.stopPropagation());
  wrap.append(btn, pop);
  const inner = mountAudioSliders(pop, audio, opts);
  const icon = () => {
    btn.innerHTML = audio.muted ? ICON_OFF : ICON_ON;
    btn.classList.toggle('off', audio.muted);
  };
  icon();
  const off = audio.onChange?.(icon);
  container.appendChild(wrap);
  return {
    el: wrap,
    destroy() {
      off?.();
      inner.destroy();
      wrap.remove();
    },
  };
}
