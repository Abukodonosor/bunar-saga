// Pomoc za Makefile: node tools/server-ctl.cjs free | info | status | stop (port iz PORT, podrazumevano 5577).
// `stop` gasi ISKLJUCIVO server ove igre: proces koji slusa na tom portu, a pokrenut je kao `node server.cjs` iz ovog
// foldera. Sve drugo na tom portu ostaje netaknuto.
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = fs.realpathSync(path.join(__dirname, '..'));
const PORT = Number(process.env.PORT) || 5577;

// PID-ovi koji slusaju na portu (samo procesi ovog korisnika; tudje sistem ne pokazuje)
function listeners(port) {
  let out;
  try {
    out = execFileSync('ss', ['-Hltnp', `sport = :${port}`], { encoding: 'utf8' });
  } catch {
    throw new Error('treba program `ss` (paket iproute2)');
  }
  return { busy: out.trim() !== '', pids: [...new Set([...out.matchAll(/pid=(\d+)/g)].map(m => Number(m[1])))] };
}
// da li je to server ove igre: argumenti su tacno `node server.cjs`, a radni folder je ovaj repo
function isGame(args, cwd, root = ROOT) {
  const script = args.slice(1).find(a => !a.startsWith('-'));
  return (
    /^node(js)?$/.test(path.basename(args[0] ?? '')) &&
    !!script &&
    path.resolve(cwd, script) === path.join(root, 'server.cjs')
  );
}
function gamePid(port) {
  for (const pid of listeners(port).pids)
    try {
      const args = fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0').filter(Boolean);
      if (isGame(args, fs.realpathSync(`/proc/${pid}/cwd`))) return pid;
    } catch {
      // proces je u medjuvremenu nestao ili nije nas
    }
  return null;
}
const lanIp = () =>
  Object.values(os.networkInterfaces())
    .flat()
    .find(i => i.family === 'IPv4' && !i.internal)?.address ?? null;

async function main(cmd) {
  const pid = gamePid(PORT),
    { busy } = listeners(PORT);
  if (cmd === 'free') {
    if (!busy) return;
    console.error(
      pid
        ? `Igra vec radi na portu ${PORT} (pid ${pid}). Ugasi je sa: make stop PORT=${PORT}`
        : `Port ${PORT} koristi drugi program. Izaberi drugi: make start PORT=...`,
    );
    process.exitCode = 1;
  } else if (cmd === 'info') {
    const ip = lanIp(),
      url = `http://${ip ?? 'localhost'}:${PORT}/`;
    console.log(`Na ovom racunaru:   http://localhost:${PORT}/`);
    if (!ip) return console.log('Nema mreze: telefoni i drugi racunari ne mogu da udju.');
    console.log(`Telefoni i ostali:  ${url}   (isti Wi-Fi)`);
    console.log(await require('qrcode').toString(url, { type: 'terminal', small: true }));
  } else if (cmd === 'status') {
    console.log(
      pid
        ? `Server: radi na portu ${PORT} (pid ${pid})`
        : busy
          ? `Server: ne radi (port ${PORT} drzi drugi program)`
          : `Server: ne radi na portu ${PORT}`,
    );
  } else if (cmd === 'stop') {
    if (!pid) {
      console.log(busy ? `Na portu ${PORT} nije server ove igre, ne diram ga.` : `Server ne radi na portu ${PORT}.`);
      return;
    }
    process.kill(pid, 'SIGTERM'); // server javi sobama i uredno zatvori veze
    for (let i = 0; i < 60; i++) {
      await new Promise(r => setTimeout(r, 100));
      if (gamePid(PORT) !== pid) return console.log(`Server ugasen (pid ${pid}).`);
    }
    console.error(`Server (pid ${pid}) se jos gasi. Probaj ponovo za par sekundi.`);
    process.exitCode = 1;
  } else throw new Error('upotreba: free | info | status | stop');
}

module.exports = { isGame };
if (require.main === module)
  main(process.argv[2]).catch(e => {
    console.error(e.message);
    process.exitCode = 1;
  });
