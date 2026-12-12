// Testni profili headless Chrome-a koji su ostali u /tmp (tda-*): ispise ih i pita pre brisanja. Bez terminala samo
// ispise. Profil koji neki Chrome jos koristi se preskace.
const fs = require('fs');
const os = require('os');
const path = require('path');
const readline = require('readline');

const TMP = os.tmpdir();
const uid = process.getuid?.();
const inUse = dir => {
  try {
    return fs
      .readdirSync('/proc')
      .filter(p => /^\d+$/.test(p))
      .some(p => {
        try {
          return fs.readFileSync(`/proc/${p}/cmdline`, 'utf8').includes(dir);
        } catch {
          return false;
        }
      });
  } catch {
    return true; // ne moze da se proveri: ne diraj
  }
};
const found = fs
  .readdirSync(TMP)
  .filter(n => n.startsWith('tda-'))
  .map(n => path.join(TMP, n))
  .filter(p => {
    const st = fs.lstatSync(p);
    return st.isDirectory() && (uid === undefined || st.uid === uid);
  });
if (!found.length) console.log(`Nema testnih profila u ${TMP}.`);
else {
  const free = found.filter(p => !inUse(p));
  console.log(`Testni profili (${found.length}):`);
  for (const p of found) console.log(`  ${p}${free.includes(p) ? '' : '   (u upotrebi, ostaje)'}`);
  if (free.length && process.stdin.isTTY) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(`Obrisati ${free.length}? Upisi 'da': `, a => {
      rl.close();
      if (a.trim() !== 'da') return console.log('Nista nije obrisano.');
      for (const p of free) fs.rmSync(p, { recursive: true, force: true });
      console.log(`Obrisano: ${free.length}.`);
    });
  } else console.log('Nista nije obrisano.');
}
