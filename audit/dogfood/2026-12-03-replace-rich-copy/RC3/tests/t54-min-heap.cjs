const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext(); await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:5663' });
  const page = await ctx.newPage();
  await page.goto('http://localhost:5663/min-next.html?mode=none&n=300000');
  await page.waitForSelector('.ssg-root'); await page.waitForTimeout(500);
  const cdp = await ctx.newCDPSession(page);
  const heap = async (label) => { await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(200); await cdp.send('HeapProfiler.collectGarbage'); const h = await cdp.send('Runtime.getHeapUsage'); console.log(`heap ${label}: ${(h.usedSize / 1048576).toFixed(1)} MB`); };
  await page.locator('[data-ssg-col-key=maker][role=gridcell]').first().click();
  await heap('before');
  await page.keyboard.press('Control+a'); await page.keyboard.press('Control+c'); await page.waitForTimeout(1500);
  console.log('clip len', await page.evaluate(async () => (await navigator.clipboard.readText()).length));
  await heap('after copy-all (copyHeaders なし・copyFormat なし)');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await heap('after Esc');
  await browser.close();
})();
