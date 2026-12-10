// HUD velikog ekrana (HTML preko canvasa). Osvezava DOM samo kad se tekst promeni.
import { t } from '../logic/i18n.js';
import { TOWER_TYPES } from '../logic/towers.js';
import { cursorInfo } from '../logic/game.js';
import { PLAYER_COLORS } from '../logic/chars.js';

const $ = id => document.getElementById(id);
const setText = (el, s) => {
  if (el.textContent !== s) el.textContent = s;
};
const setHtml = (el, s) => {
  if (el.innerHTML !== s) el.innerHTML = s;
};
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

export function createHud() {
  let toastUntil = 0;
  return {
    show(on) {
      $('hud').hidden = !on;
      if (!on) $('end').hidden = true;
    },
    toast(text, now, secs = 2.2) {
      setText($('toast'), text);
      $('toast').hidden = false;
      toastUntil = now + secs;
    },
    // names: Map id -> ime za prikaz; localId: igrac na tastaturi (ili null)
    update(game, now, { names = new Map(), localId = null } = {}) {
      setText($('hud-wave'), t('hud.wave', { n: Math.max(1, game.wave), total: game.waves }));
      setText($('hud-wishes'), `✦ ${game.wishes} ${t('hud.wishes')}`);
      const k = game.clean / game.cleanMax;
      $('hud-clean').style.width = `${Math.round(k * 100)}%`;
      $('hud-clean').classList.toggle('low', k < 0.35);
      setText($('hud-phase'), game.phase === 'build' ? t('hud.build', { s: Math.ceil(game.timer) }) : t('hud.waveOn'));
      if (now > toastUntil) $('toast').hidden = true;

      const info = localId ? cursorInfo(game, localId) : null;
      const keys = localId
        ? [
            `<span>${esc(t('hud.keys'))}</span>`,
            ...Object.values(TOWER_TYPES).map(
              (tw, i) =>
                `<span class="${info?.can[tw.id] ? '' : 'off'}"><span class="key">${i + 1}</span> ${esc(t(`tower.${tw.id}`))} ✦${tw.cost}</span>`,
            ),
            `<span class="${info?.sell ? '' : 'off'}"><span class="key">X</span> ${esc(t('hud.sell'))}${info?.sell ? ` +${info.sell}` : ''}</span>`,
            `<span class="${game.phase === 'build' ? '' : 'off'}"><span class="key">Enter</span> ${esc(t('hud.go'))}</span>`,
            `<span class="${info?.power?.ready ? '' : 'off'}"><span class="key">Q</span> ${esc(t(`power.${info?.power?.id}`))}${info?.power?.ready ? '' : ` ${info?.power?.cd ?? ''}s`}</span>`,
          ]
        : [];
      setHtml($('hud-keys'), keys.map(s => `<div class="pill">${s}</div>`).join(''));
      setHtml(
        $('hud-players'),
        [...game.players.values()]
          .map(
            p =>
              `<div class="p" style="border-color:${PLAYER_COLORS[p.color % PLAYER_COLORS.length]}">${esc(names.get(p.id) ?? p.name ?? '')}</div>`,
          )
          .join(''),
      );

      const over = game.phase === 'won' || game.phase === 'lost';
      $('end').hidden = !over;
      if (over) {
        setText($('end-title'), t(game.phase === 'won' ? 'end.won' : 'end.lost'));
        setText($('end-stats'), t('end.stats', { wave: game.wave, ...game.stats }));
      }
    },
  };
}
