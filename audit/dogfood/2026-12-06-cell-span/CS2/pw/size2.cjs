const { chromium } = require('playwright');
const zlib = require('zlib');
const BASE = 'http://localhost:3762';
(async () => {
  const browser = await chromium.launch();
  const sets = {};
  for (const p of ['blank', 'nofeat', 'nospan', 'span']) {
    const ctx = await browser.newContext();
    // 暇なときの先読みを止める(最初に読む JS だけを見る)
    await ctx.addInitScript(() => { window.requestIdleCallback = () => 0; });
    const page = await ctx.newPage();
    const bodies = new Map();
    page.on('response', async (res) => { if (res.request().resourceType() === 'script') { try { bodies.set(res.url().split('/').pop(), await res.body()); } catch {} } });
    await page.goto(`${BASE}/size/${p}`);
    await page.waitForLoadState('networkidle'); await page.waitForTimeout(1500);
    sets[p] = new Map([...bodies].map(([k, b]) => [k, zlib.gzipSync(b, { level: 9 }).length / 1024]));
    await ctx.close();
  }
  const sum = (m) => [...m.values()].reduce((a, b) => a + b, 0);
  for (const p of Object.keys(sets)) console.log(p, sets[p].size, sum(sets[p]).toFixed(2));
  for (const p of ['nofeat', 'nospan', 'span']) {
    const extra = [...sets[p]].filter(([k]) => !sets.blank.has(k));
    console.log(p, 'extra', extra.map(([k, v]) => `${k}:${v.toFixed(1)}`).join(' '), 'sum', extra.reduce((a, [, v]) => a + v, 0).toFixed(2));
  }
  await browser.close();
})();
