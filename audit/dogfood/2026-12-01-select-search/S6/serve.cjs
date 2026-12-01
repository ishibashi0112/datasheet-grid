// 静的サーバー(5616): / = app/dist, /mini/ = mini/dist, /v160/ = v160/dist
const http = require('http'); const fs = require('fs'); const path = require('path');
const roots = [['/mini/', path.join(__dirname, 'mini/dist')], ['/v160/', path.join(__dirname, 'v160/dist')], ['/', path.join(__dirname, 'app/dist')]];
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const [prefix, root] = roots.find(([p]) => url.startsWith(p));
  let file = path.join(root, url.slice(prefix.length));
  if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, 'index.html');
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(5616, () => console.log('listening 5616'));
