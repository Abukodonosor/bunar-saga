// Razvojni server: servira public/ (bez kesa). Pokretanje: npm start -> http://localhost:8080/host/
const http = require('http'),
  fs = require('fs'),
  path = require('path');

const PORT = +process.env.PORT || 8080,
  ROOT = path.join(__dirname, 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function start(port = PORT) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    res.setHeader('Cache-Control', 'no-store');
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      res.statusCode = 400;
      return res.end('400');
    }
    if (pathname === '/health') {
      res.setHeader('Content-Type', 'application/json');
      return res.end(JSON.stringify({ ok: true }));
    }
    // staticki fajlovi: samo unutar public/
    const target = path.normalize(path.join(ROOT, pathname));
    if (target !== ROOT && !target.startsWith(ROOT + path.sep)) {
      res.statusCode = 404;
      return res.end('404');
    }
    if (!pathname.endsWith('/') && fs.existsSync(target) && fs.statSync(target).isDirectory()) {
      res.statusCode = 301;
      res.setHeader('Location', pathname + '/' + url.search);
      return res.end();
    }
    const file = pathname.endsWith('/') ? path.join(target, 'index.html') : target;
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.statusCode = 404;
      return res.end('404');
    }
    res.setHeader('Content-Type', TYPES[path.extname(file)] ?? 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(port, '0.0.0.0', () => resolve({ server, port: server.address().port })));
}

module.exports = { start };
if (require.main === module) start().then(({ port }) => console.log(`Veliki ekran: http://localhost:${port}/host/`));
