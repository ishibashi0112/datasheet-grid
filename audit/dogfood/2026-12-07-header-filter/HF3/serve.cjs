const http = require('http'), fs = require('fs'), path = require('path')
const root = path.join(__dirname, 'serve')
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' }
http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0])
  let f = path.join(root, u)
  if (!f.startsWith(root)) { res.writeHead(403); return res.end() }
  if (u.endsWith('/') || !fs.existsSync(f)) f = path.join(root, u.split('/')[1] || '', 'index.html')
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end('nf') } res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); res.end(d) })
}).listen(5773, '127.0.0.1', () => console.log('serving on 5773'))
