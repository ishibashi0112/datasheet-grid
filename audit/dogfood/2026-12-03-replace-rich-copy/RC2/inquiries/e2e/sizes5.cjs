const { chromium } = require('playwright');
const zlib = require('zlib');
const BASE = 'http://localhost:3662';
(async () => {
  const browser = await chromium.launch();
  for (const name of process.argv.slice(2)) {
    const ctx = await browser.newContext();
    await ctx.addInitScript(() => { window.requestIdleCallback = () => 0; });
    const page = await ctx.newPage();
    const js = new Map();
    page.on('response', async (r) => { const url = r.url(); if (/\.js(\?|$)/.test(url)) { try { js.set(url, await r.body()); } catch {} } });
    await page.goto(`${BASE}/size/${name}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    let tot = 0;
    const rows = [];
    for (const [u, b] of js) { const g = zlib.gzipSync(b, { level: 9 }).length; tot += g; rows.push([u.replace(BASE, ''), b.length, g]); }
    console.log('==', name, (tot / 1024).toFixed(2));
    rows.sort((a, b) => b[2] - a[2]).forEach((r) => console.log('  ', r[0], r[1], (r[2] / 1024).toFixed(2)));
    await ctx.close();
  }
  await browser.close();
})();
