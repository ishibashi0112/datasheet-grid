const { chromium } = require('playwright');
const zlib = require('zlib');
(async () => {
  const browser = await chromium.launch();
  for (const path of ['/nofeat', '/nosearch', '/', '/min-sep']) {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const scripts = new Map();
    page.on('response', async (r) => {
      const u = r.url();
      if (u.endsWith('.js') || r.headers()['content-type']?.includes('javascript')) {
        try { scripts.set(u, await r.body()); } catch {}
      }
    });
    await page.goto('http://localhost:3652' + path, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    let raw = 0, gz = 0;
    for (const [u, b] of scripts) { raw += b.length; gz += zlib.gzipSync(b, { level: 9 }).length; }
    // open calendar to see lazy chunk
    const before = new Set(scripts.keys());
    const c = page.locator('.ssg-body-row[data-row-key="1"] [data-ssg-col-key="date"]').first();
    if (await c.count()) { await c.click(); await page.keyboard.press('Enter'); await page.waitForTimeout(800); }
    let lazy = 0; const lazyNames = [];
    for (const [u, b] of scripts) if (!before.has(u)) { lazy += zlib.gzipSync(b, { level: 9 }).length; lazyNames.push(u.split('/').pop()); }
    console.log(path, 'initial JS', scripts.size, 'files', (raw / 1024).toFixed(1), 'KB raw', (gz / 1024).toFixed(2), 'KB gzip(sum of files)', '| lazy after opening calendar', (lazy / 1024).toFixed(2), 'KB', lazyNames.join(','));
    await ctx.close();
  }
  await browser.close();
})();
