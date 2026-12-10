// Svaki model koji sadrzaj pominje mora da postoji (junaci, preobrazaji, cudovista, bosovi, prizvani, props mape).
// Simulacija i modeli se prave odvojeno; ovaj test hvata neslaganje imena pre nego sto se u igri pojavi zamena.
// Zone i projektili nisu voxel modeli (crta ih renderer prema vrsti), pa se ne proveravaju.
import test from 'node:test';
import assert from 'node:assert/strict';
import idx from '../public/content/index.js';

test('svi modeli koje sadrzaj pominje postoje u registru modela', () => {
  const models = new Set(idx.models.map(m => m.id)),
    miss = [];
  const want = (id, where) => id && !models.has(id) && miss.push(`${id} (${where})`);
  for (const h of idx.heroes) {
    want(h.model ?? h.id, `junak ${h.id}`);
    if (h.transform) want(h.transform.model ?? `${h.model ?? h.id}-t`, `preobrazaj ${h.id}`);
  }
  for (const u of [...idx.monsters, ...idx.bosses]) want(u.model ?? u.id, `jedinica ${u.id}`);
  // prizvani: efekti tipa summon (bilo gde u magijama, i u preobrazenim magijama)
  const walk = (o, where) => {
    if (!o || typeof o !== 'object') return;
    if (o.type === 'summon') want(o.unit?.model ?? o.model, where);
    for (const v of Object.values(o)) walk(v, where);
  };
  for (const h of idx.heroes) walk(h, `prizivanje ${h.id}`);
  for (const m of idx.maps) for (const p of m.props ?? []) want(p.model, `mapa ${m.id}`);
  assert.deepEqual(miss, []);
});
