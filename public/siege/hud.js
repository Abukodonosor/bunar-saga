// HUD i lobby velikog ekrana (vlasnik: HUD). main.js javlja stanje, ovaj modul crta HTML.
import { tx } from './lang.js';

const $ = id => document.getElementById(id);
const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

export function createHud({ content, hostId }) {
  let bannerUntil = 0,
    bannerText = '',
    stage = '';
  for (const [id, key] of [
    ['t-title', 'title'],
    ['t-join', 'join'],
    ['t-code', 'code'],
    ['t-players', 'players'],
    ['t-host', 'hostPlays'],
    ['t-again', 'again'],
    ['h-well-label', 'well'],
  ])
    $(id).textContent = tx(key);
  const banner = (text, ms, secs = 2.5) => {
    bannerText = text;
    $('banner').textContent = text;
    $('banner').hidden = false;
    bannerUntil = ms + secs * 1000;
  };
  return {
    get banner() {
      return bannerText;
    },
    get stage() {
      return stage;
    },
    room(code) {
      $('room-code').textContent = code;
      $('h-room').textContent = `${tx('code')}: ${code}`;
    },
    joinUrl(url) {
      $('qr').src = `/qr?u=${encodeURIComponent(url)}`;
      $('join-url').textContent = url;
    },
    show(mode) {
      $('lobby').hidden = mode !== 'lobby';
      $('hud').hidden = mode !== 'game';
      $('end').hidden = true;
    },
    lobby(list) {
      $('lobby-list').innerHTML = list.length
        ? list
            .map(p => {
              const hero = content.hero(p.hero)?.name ?? p.hero,
                name = p.id === hostId ? tx('keyboard') : p.name || hero,
                ok = p.id === hostId || p.ready;
              return `<div class="seat" style="border-color:${p.color}"><span>${esc(name)}</span><span>${esc(hero)}</span><span class="st ${ok ? 'ok' : ''}">${esc(ok ? tx('ready') : tx('picking'))}</span></div>`;
            })
            .join('')
        : `<p class="hint">${esc(tx('empty'))}</p>`;
      const phones = list.filter(p => p.id !== hostId);
      $('lobby-hint').textContent = !list.length ? tx('empty') : phones.length ? tx('waitReady') : tx('start');
    },
    // natpisi iz dogadjaja simulacije
    event(ev, s, ms) {
      if (ev.e === 'phase') stage = tx(ev.text);
      if (ev.e === 'wave' && ev.final) banner(tx('phase.final'), ms);
      if (ev.e === 'teleport') banner(ev.to === 'main' ? tx('back') : tx('teleport'), ms);
      if (ev.e === 'spawn' && ev.boss) banner(`${tx('boss')}: ${content.unit(ev.kind)?.name ?? ev.kind}`, ms, 3);
      if (ev.e === 'transform') banner(`${s.byId?.get(ev.id)?.name ?? ''}: ${tx('transform')}`, ms);
      if (ev.e === 'event') {
        if (ev.kind === 'vote') banner(tx('vote'), ms, 4);
        else if (ev.kind === 'wish') banner(tx('wish'), ms);
        else if (ev.destroyed)
          banner(`${ev.kind === 'iceTower' ? tx('phase.towers') : 'Kasarna'}: ${tx('destroyed')}`, ms);
        else if (ev.start && ev.text) banner(tx(ev.text), ms, 3.5);
      }
    },
    update(s, ms, players) {
      if (ms > bannerUntil) ((bannerText = ''), ($('banner').hidden = true));
      const w = s.well;
      $('h-well').style.width = `${Math.round((100 * Math.max(0, w.hp)) / w.maxHp)}%`;
      $('h-phase').textContent = stage || tx('obj.siege');
      const mm = Math.floor(s.t / 60),
        ss = String(Math.floor(s.t % 60)).padStart(2, '0');
      $('h-stats').textContent = `${mm}:${ss} · ${s.kills ?? 0} ${tx('kills')}`;
      $('h-players').innerHTML = [...players.values()]
        .filter(p => s.players[p.id])
        .map(p => {
          const h = s.players[p.id],
            k = Math.max(0, h.hp / h.maxHp);
          return `<div class="p" style="border-color:${p.color}">${esc(p.id === hostId ? tx('keyboard') : p.name || h.name)} · ${esc(h.name)} · ${tx('levelup')} ${h.level}<div class="bar"><div style="width:${Math.round(k * 100)}%"></div></div></div>`;
        })
        .join('');
      if (s.over) {
        $('end').hidden = false;
        $('end-title').textContent = s.over === 'won' ? tx('won') : tx('lost');
        $('end-stats').textContent = `${mm}:${ss} · ${s.kills ?? 0} ${tx('kills')}`;
      }
    },
  };
}
