// Adresa koju telefon skenira (QR). Preuzeto iz Adventure Pack-a (qrlink.js): kad je stranica otvorena kao localhost,
// telefon to ne moze da otvori, pa uzimamo LAN IP racunara iz /info (ili proxy host iz X-Forwarded-*).
export const isLocalHost = h => /^(localhost|127\.\d+\.\d+\.\d+|\[?::1\]?|0\.0\.0\.0)$/i.test(h ?? '');

export function joinUrl({ origin, info = {}, room = null, path = '/pad/' }) {
  const u = new URL(origin);
  if (isLocalHost(u.hostname)) {
    const fw = info.forwarded;
    if (fw?.host) {
      u.protocol = `${fw.proto === 'https' ? 'https' : 'http'}:`;
      u.host = fw.host;
      if (!/:\d+$/.test(fw.host)) u.port = ''; // host bez porta: URL bi inace zadrzao port iz kontejnera
    } else if (info.ip && !isLocalHost(info.ip)) u.hostname = info.ip;
  }
  u.pathname = path;
  u.search = room ? `?room=${encodeURIComponent(room)}` : '';
  u.hash = '';
  return u.href;
}

export async function fetchJoinUrl(opts = {}) {
  let info = {};
  try {
    info = await (await fetch('/info')).json();
  } catch {
    /* bez /info: adresa ostaje kakva jeste */
  }
  return joinUrl({ origin: location.origin, info, ...opts });
}
