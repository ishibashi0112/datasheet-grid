import fs from 'node:fs';
import zlib from 'node:zlib';
const routes = { orders: 'orders', 'no-part': 'variants/no-part', 'no-filtering': 'variants/no-filtering', home: 'index' };
const sets = {};
for (const [name, file] of Object.entries(routes)) {
  const html = fs.readFileSync(`.next/server/app/${file}.html`, 'utf8');
  const srcs = [...new Set([...html.matchAll(/\/_next\/static\/chunks\/[^"'\s)\\]+\.js/g)].map((m) => m[0]))];
  sets[name] = srcs;
  let total = 0;
  const rows = [];
  for (const s of srcs) {
    const buf = fs.readFileSync('.next' + s.replace('/_next', ''));
    const gz = zlib.gzipSync(buf, { level: 9 }).length;
    total += gz;
    rows.push([s.split('/').pop(), (buf.length / 1024).toFixed(1), (gz / 1024).toFixed(2)]);
  }
  console.log(`== ${name}: ${srcs.length} chunks, gzip total ${(total / 1024).toFixed(2)} KB`);
  if (process.argv[2] === '-v') for (const r of rows) console.log('   ', r.join('  '));
}
// unique to each vs home
const gz = (s) => zlib.gzipSync(fs.readFileSync('.next' + s.replace('/_next', '')), { level: 9 }).length;
for (const name of ['orders', 'no-part', 'no-filtering']) {
  const only = sets[name].filter((s) => !sets.home.includes(s));
  console.log(`${name} minus home: ${(only.reduce((a, s) => a + gz(s), 0) / 1024).toFixed(2)} KB in ${only.length} chunks`);
}
