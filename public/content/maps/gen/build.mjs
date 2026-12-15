/* global URL, console, process */
// Pravi public/content/maps/<id>.js iz generatora (posle: npx prettier --write na izlazni fajl).
// Upotreba: node public/content/maps/gen/build.mjs [dolina-osam | td-centar | td-hodnici]   (bez argumenta: dolina-osam)
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { mapToModule } from '../../../engine/world/format.js';

const NOTES = {
  'dolina-osam': 'Dolina osam staza (raspored siege-v3, docs/MAPA.md).',
  'td-centar': 'Bunar u sredini (zajednicka TD mapa, raspored td-v2, docs/MAPA.md odeljak 11).',
  'td-hodnici': 'Hodnici osam zastava (TD mapa, raspored td-v1, docs/MAPA.md odeljak 10).',
};
const id = process.argv[2] || 'dolina-osam';
if (!NOTES[id]) throw new Error(`nepoznata mapa '${id}' (${Object.keys(NOTES).join(', ')})`);
const { default: generate } = await import(`./${id}.gen.js`);
const out = fileURLToPath(new URL(`../${id}.js`, import.meta.url));
const text = mapToModule(
  generate(),
  `${NOTES[id]}\nNapravljeno generatorom gen/${id}.gen.js (node public/content/maps/gen/build.mjs ${id}).`,
);
writeFileSync(out, text);
console.log(`${out}: ${(text.length / 1024).toFixed(0)} KB`);
