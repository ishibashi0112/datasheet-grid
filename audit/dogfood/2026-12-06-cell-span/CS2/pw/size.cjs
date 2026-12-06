const { chromium } = require('playwright');
const zlib = require('zlib');
const BASE = 'http://localhost:3762';
(async () => {
  const browser = await chromium.launch();
  const result = {};
  for (const p of ['blank', 'nofeat', 'onlyspan', 'nospan', 'span']) {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const bodies = new Map();
    page.on('response', async (res) => {
      const url = res.url();
      if (res.request().resourceType() === 'script') {
        try { bodies.set(url, await res.body()); } catch {}
      }
    });
    await page.goto(`${BASE}/size/${p}`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);
    let total = 0;
    for (const b of bodies.values()) total += zlib.gzipSync(b, { level: 9 }).length;
    result[p] = { files: bodies.size, gzipKB: +(total / 1024).toFixed(2), urls: [...bodies.keys()].map((u) => u.split('/').pop()) };
    await ctx.close();
  }
  for (const [k, v] of Object.entries(result)) console.log(k, v.files, v.gzipKB);
  console.log('grid (nofeat - blank)', (result.nofeat.gzipKB - result.blank.gzipKB).toFixed(2));
  console.log('cellSpan alone (onlyspan - nofeat)', (result.onlyspan.gzipKB - result.nofeat.gzipKB).toFixed(2));
  console.log('standard (nospan - blank)', (result.nospan.gzipKB - result.blank.gzipKB).toFixed(2));
  console.log('cellSpan on top of standard (span - nospan)', (result.span.gzipKB - result.nospan.gzipKB).toFixed(2));
  await browser.close();
})();
