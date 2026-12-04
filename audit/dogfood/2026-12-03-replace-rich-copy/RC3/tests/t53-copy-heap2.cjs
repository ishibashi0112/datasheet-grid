const L = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5663/';
(async () => {
  const { browser, page } = await L.open(url);
  const cdp = await page.context().newCDPSession(page);
  const heap = async (label) => { await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(200); await cdp.send('HeapProfiler.collectGarbage'); const h = await cdp.send('Runtime.getHeapUsage'); console.log(`heap ${label}: ${(h.usedSize / 1048576).toFixed(1)} MB`); };
  await page.locator('[data-row-key="4"] [data-ssg-col-key="name"]').first().click();
  await heap('before');
  for (let i = 1; i <= 3; i++) { await page.keyboard.press('Control+a'); await page.keyboard.press('Control+c'); await page.waitForTimeout(1500); await heap(`after copy-all #${i}`); }
  await page.locator('[data-row-key="4"] [data-ssg-col-key="name"]').first().click();
  await page.keyboard.press('Control+c'); await page.waitForTimeout(500);
  await heap('after 1-cell copy');
  await page.evaluate(() => window.__rc3.handle().selectRange({ start: { row: 0, col: 1 }, end: { row: 3, col: 3 } }));
  await page.keyboard.press('Control+c'); await page.waitForTimeout(500);
  await heap('after small range copy');
  await browser.close();
})();
