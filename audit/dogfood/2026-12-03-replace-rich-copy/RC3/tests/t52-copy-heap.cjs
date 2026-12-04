// 全部の行のコピーの後のヒープ(点線が出ている間 / Esc の後)
const L = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5663/';
(async () => {
  const { browser, page } = await L.open(url);
  const cdp = await page.context().newCDPSession(page);
  const heap = async (label) => { await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(200); await cdp.send('HeapProfiler.collectGarbage'); const h = await cdp.send('Runtime.getHeapUsage'); console.log(`heap ${label}: ${(h.usedSize / 1048576).toFixed(1)} MB`); };
  await page.locator('[data-row-key="4"] [data-ssg-col-key="name"]').first().click();
  await heap('before');
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(2000);
  await heap('after Ctrl+A Ctrl+C (dotted line)');
  console.log('copy range overlay', await page.locator('.ssg-copy-range, [class*=copy-range]').count());
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await heap('after Esc');
  await page.locator('[data-row-key="4"] [data-ssg-col-key="name"]').first().click();
  await page.waitForTimeout(300);
  await heap('after click');
  await browser.close();
})();
