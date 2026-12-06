const { chromium } = require('playwright');
const zlib = require('zlib');
const BASE = 'http://localhost:3762';
(async () => {
  const pages = process.argv.slice(2);
  const browser = await chromium.launch();
  const sets = {};
  for (const p of pages) {
    const ctx = await browser.newContext();
    await ctx.addInitScript(() => { window.requestIdleCallback = () => 0; });
    const page = await ctx.newPage();
    const bodies = new Map();
    page.on('response', async (res) => { if (res.request().resourceType() === 'script') { try { bodies.set(res.url().split('/').pop(), await res.body()); } catch {} } });
    await page.goto(`${BASE}/size/${p}`);
    await page.waitForLoadState('networkidle'); await page.waitForTimeout(1200);
    sets[p] = [...bodies.values()].reduce((a, b) => a + zlib.gzipSync(b, { level: 9 }).length / 1024, 0);
    await ctx.close();
  }
  for (const p of pages) console.log(p, sets[p].toFixed(2), p !== 'blank' ? `(grid ${(sets[p] - sets.blank).toFixed(2)})` : '');
  await browser.close();
})();
