/* global URL, console */
// Pravi public/content/maps/dolina-osam.js iz generatora (posle: npx prettier --write na izlazni fajl).
// Upotreba: node public/content/maps/gen/build.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import generate from './dolina-osam.gen.js';
import { mapToModule } from '../../../engine/world/format.js';

const out = fileURLToPath(new URL('../dolina-osam.js', import.meta.url));
const text = mapToModule(
  generate(),
  'Dolina osam staza (raspored siege-v3, docs/MAPA.md).\nNapravljeno generatorom gen/dolina-osam.gen.js (node public/content/maps/gen/build.mjs).',
);
writeFileSync(out, text);
console.log(`${out}: ${(text.length / 1024).toFixed(0)} KB`);
