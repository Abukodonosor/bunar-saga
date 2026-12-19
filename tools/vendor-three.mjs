// Vendor Three.js into public/vendor/three/ from an unpacked npm package, so the game loads it from our own server
// (no CDN) and without an import map: the bare `three` and `three/addons/...` imports of the addons are rewritten to
// relative paths. That also lets node tests import the pure parts of the Three backend.
//
//   cd <empty dir> && npm pack three@0.187.0 && tar xzf three-0.187.0.tgz
//   node tools/vendor-three.mjs <empty dir>/package
//
// Only the files the game uses are copied; add an addon to ADDONS when a new one is needed.
import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync } from 'node:fs';
import { dirname, join, relative, posix } from 'node:path';

const ADDONS = [
  'postprocessing/EffectComposer.js',
  'postprocessing/Pass.js',
  'postprocessing/MaskPass.js',
  'postprocessing/ShaderPass.js',
  'postprocessing/RenderPass.js',
  'postprocessing/UnrealBloomPass.js',
  'postprocessing/OutputPass.js',
  'shaders/CopyShader.js',
  'shaders/LuminosityHighPassShader.js',
  'shaders/OutputShader.js',
];

const pkg = process.argv[2];
if (!pkg) {
  console.error('usage: node tools/vendor-three.mjs <unpacked three package dir>');
  process.exit(1);
}
const meta = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8'));
if (meta.name !== 'three') throw new Error(`not the three package: ${meta.name}`);

const out = new URL('../public/vendor/three/', import.meta.url).pathname;
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'addons'), { recursive: true });

copyFileSync(join(pkg, 'build/three.core.js'), join(out, 'three.core.js'));
copyFileSync(join(pkg, 'build/three.module.js'), join(out, 'three.module.js'));
copyFileSync(join(pkg, 'LICENSE'), join(out, 'LICENSE'));
writeFileSync(join(out, 'VERSION'), `three ${meta.version} (npm), MIT\n`);

const rel = (fromFile, target) => {
  const r = relative(dirname(fromFile), target).split('\\').join(posix.sep);
  return r.startsWith('.') ? r : `./${r}`;
};
for (const a of ADDONS) {
  const dst = join(out, 'addons', a);
  mkdirSync(dirname(dst), { recursive: true });
  const src = readFileSync(join(pkg, 'examples/jsm', a), 'utf8')
    .replace(/from 'three'/g, `from '${rel(dst, join(out, 'three.module.js'))}'`)
    .replace(/from 'three\/addons\/([^']+)'/g, (_, p) => `from '${rel(dst, join(out, 'addons', p))}'`);
  if (/from 'three/.test(src)) throw new Error(`unresolved three import left in ${a}`);
  writeFileSync(dst, src);
}
console.log(`three ${meta.version} -> ${relative(process.cwd(), out)} (${ADDONS.length} addons)`);
