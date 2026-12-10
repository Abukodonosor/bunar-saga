// Sposobnosti bosova (tipovi i brojke zivota su u mobs.MOB_TYPES). CISTO.
// Svaki boss na `every` sekundi koristi sposobnost; prvi put posle `first` sekundi od izlaska.
import { spawnMob } from './mobs.js';

export const BOSSES = {
  queen: { every: 6, first: 4, spawn: 2, minion: 'mud' }, // Kraljica radja blatnjake na svom polju
  stump: { every: 8, first: 5, range: 3, root: 3 }, // Panj ukorenjuje kule u dometu (ne pucaju)
  eagle: { every: 7, first: 3, shield: 2 }, // Gromoorao: oluja, ne prima stetu
};

// Zove se iz game.tick posle kretanja. Vraca dogadjaje ({ e: 'bossSkill', boss, x, z }).
export function updateBosses(state) {
  const events = [],
    born = [];
  for (const m of state.mobs) {
    const def = BOSSES[m.type];
    if (!m.boss || !def || m.hp <= 0) continue;
    m.skillAt ??= state.time + def.first;
    if (state.time < m.skillAt) continue;
    m.skillAt = state.time + def.every;
    if (m.type === 'queen')
      for (let k = 0; k < def.spawn; k++)
        born.push(
          spawnMob(state.grid, def.minion, m.at, { id: state.nextId++, hpMul: state.hpMul ?? 1, well: state.well }),
        );
    else if (m.type === 'stump') {
      for (const tw of state.towers)
        if (Math.hypot(tw.x + 0.5 - m.x, tw.y + 0.5 - m.z) <= def.range) tw.rootedUntil = state.time + def.root;
    } else if (m.type === 'eagle') m.shieldUntil = state.time + def.shield;
    events.push({ e: 'bossSkill', boss: m.type, x: m.x, z: m.z });
  }
  state.mobs.push(...born);
  return events;
}
