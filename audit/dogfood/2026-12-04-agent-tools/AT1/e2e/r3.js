const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 900, height: 500 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto('http://localhost:3681/repro', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__agentTools && window.__grid);
  const page2 = await ctx.newPage();
  await page2.goto('about:blank');
  await page2.bringToFront();
  await page.waitForTimeout(500);
  console.log('visibility of grid page:', await page.evaluate(() => document.visibilityState));
  const rafWorks = await page.evaluate(() => new Promise((res) => { let done = false; requestAnimationFrame(() => { done = true; res('raf fired'); }); setTimeout(() => { if (!done) res('raf NOT fired in 2s'); }, 2000); }));
  console.log('rAF in background:', rafWorks);
  const t0 = Date.now();
  const out = await page.evaluate(() => Promise.race([
    window.__agentTools.execute('grid_set_view', { mode: 'replace', filters: [], sort: [{ column: 'qty', direction: 'desc' }], search: null, hide: [], show: [] }).then((r) => ({ r })),
    new Promise((res) => setTimeout(() => res({ timeout: true }), 8000)),
  ]));
  console.log('set_view in background:', JSON.stringify(out), (Date.now() - t0) + 'ms');
  const t1 = Date.now();
  const out2 = await page.evaluate(() => Promise.race([
    window.__agentTools.execute('grid_set_cells', { edits: [{ rowKey: 1, column: 'name', value: 'bg' }] }).then((r) => ({ r })),
    new Promise((res) => setTimeout(() => res({ timeout: true }), 8000)),
  ]));
  console.log('set_cells in background:', JSON.stringify(out2), (Date.now() - t1) + 'ms');
  await page.bringToFront();
  await page.waitForTimeout(500);
  console.log('after front: rows name', await page.evaluate(() => window.__rows()[0].name));
  await browser.close();
})();
