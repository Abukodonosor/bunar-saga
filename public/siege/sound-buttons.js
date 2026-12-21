// Vidljiva dugmad za zvuk na velikom ekranu (lobi i partija): muzika i efekti posebno. Izbor pamti audio (localStorage).
// Tasteri: J = muzika, K = efekti ; M gasi sve (desktop.js GAME_KEYS).
export const SOUND_KEYS = { music: 'KeyJ', sfx: 'KeyK' };

const ICON = { music: '♫', sfx: '🔊' };
const TITLE = {
  music: on => `Muzika: ${on ? 'uključena' : 'isključena'} (J)`,
  sfx: on => `Zvučni efekti: ${on ? 'uključeni' : 'isključeni'} (K)`,
};

// doc: document; audio: createAudio(). Vraca { box, sync, key(code) -> true ako je taster obradjen }; u `box` ide i
// dugme stila modela (model-style-button.js).
export function createSoundButtons(doc, audio) {
  const box = doc.createElement('div');
  box.className = 'sound-btns';
  const btn = {};
  for (const k of ['music', 'sfx']) {
    const b = doc.createElement('button');
    b.className = `sound-btn ${k}`;
    b.type = 'button';
    b.textContent = ICON[k];
    b.addEventListener('click', e => {
      e.stopPropagation();
      toggle(k);
      b.blur(); // Enter/razmak posle klika ne sme ponovo da prebaci (Enter pokrece partiju)
    });
    box.appendChild(b);
    btn[k] = b;
  }
  doc.body.appendChild(box);
  const isOn = k => (k === 'music' ? audio.musicOn : audio.sfxOn);
  function sync() {
    for (const k of ['music', 'sfx']) {
      const on = isOn(k);
      btn[k].classList.toggle('off', !on);
      btn[k].setAttribute('aria-pressed', String(on));
      btn[k].title = TITLE[k](on);
      btn[k].setAttribute('aria-label', TITLE[k](on));
    }
  }
  function toggle(k) {
    audio.unlock?.();
    if (k === 'music') audio.setMusicOn(!audio.musicOn);
    else audio.setSfxOn(!audio.sfxOn);
    sync();
  }
  sync();
  return {
    box,
    sync,
    key(code) {
      const k = code === SOUND_KEYS.music ? 'music' : code === SOUND_KEYS.sfx ? 'sfx' : null;
      if (k) toggle(k);
      return !!k;
    },
  };
}
