const fs = require('fs'); const path = require('path'); const zlib = require('zlib');
const routes = ['v/base', 'v/none', 'v/menu', 'v/standard', 'v/notes', 'orders'];
const res = {};
for (const r of routes) {
  const html = fs.readFileSync(`.next/server/app/${r}.html`, 'utf8');
  const srcs = [...new Set([...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+\.js)"/g)].map((m) => m[1]))];
  // also chunks referenced from the RSC payload (client reference manifest) inside the HTML
  const extra = [...new Set([...html.matchAll(/(\/?_next\/static\/chunks\/[A-Za-z0-9_\-~.]+\.js)/g)].map((m) => m[1].startsWith('/') ? m[1] : '/' + m[1]))];
  const all = [...new Set([...srcs, ...extra])];
  let gz = 0, raw = 0; const files = {};
  for (const s of all) {
    const p = path.join('.next', s.replace('/_next/', ''));
    if (!fs.existsSync(p)) continue;
    const b = fs.readFileSync(p); const g = zlib.gzipSync(b, { level: 9 }).length;
    gz += g; raw += b.length; files[s] = g;
  }
  res[r] = { gz, raw, files };
  console.log(r.padEnd(12), 'files', Object.keys(files).length, 'gzip', (gz / 1024).toFixed(2), 'KB');
}
const base = res['v/base'];
for (const r of routes) {
  const only = Object.keys(res[r].files).filter((f) => !(f in base.files));
  const gone = Object.keys(base.files).filter((f) => !(f in res[r].files));
  console.log(r.padEnd(12), 'diff vs base', ((res[r].gz - base.gz) / 1024).toFixed(2), 'KB  new files', only.map((f) => `${path.basename(f)}=${(res[r].files[f] / 1024).toFixed(2)}`).join(' '), gone.length ? 'gone ' + gone.map((f) => `${path.basename(f)}=${(base.files[f] / 1024).toFixed(2)}`).join(' ') : '');
}
