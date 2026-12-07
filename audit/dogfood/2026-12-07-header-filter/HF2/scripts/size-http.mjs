// Collect the JS chunks each route loads (from the served HTML) and gzip them from .next/static
import fs from 'node:fs';
import zlib from 'node:zlib';
const BASE = 'http://localhost:3772';
const routes = { home: '/', orders: '/orders', 'no-part': '/variants/no-part', 'no-filtering': '/variants/no-filtering' };
const sets = {};
const gz = (s) => zlib.gzipSync(fs.readFileSync('.next' + s.replace('/_next', '')), { level: 9 }).length;
for (const [name, path] of Object.entries(routes)) {
  const html = await (await fetch(BASE + path)).text();
  sets[name] = [...new Set([...html.matchAll(/\/_next\/static\/chunks\/[^"'\s)\\]+\.js/g)].map((m) => m[0]))];
  const total = sets[name].reduce((a, s) => a + gz(s), 0);
  console.log(`${name}: ${sets[name].length} chunks, gzip ${(total / 1024).toFixed(2)} KB`);
}
for (const name of ['orders', 'no-part', 'no-filtering']) {
  const only = sets[name].filter((s) => !sets.home.includes(s));
  console.log(`${name} minus home: ${(only.reduce((a, s) => a + gz(s), 0) / 1024).toFixed(2)} KB in ${only.length} chunks`);
}
const diff = sets.orders.filter((s) => !sets['no-part'].includes(s));
const diff2 = sets['no-part'].filter((s) => !sets.orders.includes(s));
console.log('orders-only chunks:', diff.map((s) => s.split('/').pop() + ' ' + (gz(s) / 1024).toFixed(2)).join(', '));
console.log('no-part-only chunks:', diff2.map((s) => s.split('/').pop() + ' ' + (gz(s) / 1024).toFixed(2)).join(', '));
