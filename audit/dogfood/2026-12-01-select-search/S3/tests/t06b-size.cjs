const { chromium } = require('playwright');
const zlib = require('zlib');
const BASE = process.env.BASE || 'http://localhost:3613';
(async () => {
  const res = {};
  for (const p of ['/about', '/employees-basic', '/employees']) {
    const html = await (await fetch(BASE + p)).text();
    const srcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
    const uniq = [...new Set(srcs)];
    let total = 0;
    const list = [];
    for (const s of uniq) {
      const body = Buffer.from(await (await fetch(BASE + s)).arrayBuffer());
      const gz = zlib.gzipSync(body, { level: 9 }).length;
      total += gz;
      list.push([s, (gz / 1024).toFixed(2)]);
    }
    res[p] = { total, list };
    console.log(p, (total / 1024).toFixed(2), 'KB', uniq.length, 'scripts');
    list.forEach((l) => console.log('   ', l[0], l[1]));
  }
  const g = (p) => (res[p].total - res['/about'].total) / 1024;
  console.log('grid basic', g('/employees-basic').toFixed(2), 'with selectSearch', g('/employees').toFixed(2), 'diff', (g('/employees') - g('/employees-basic')).toFixed(2));
})();
