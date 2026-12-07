const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto('http://localhost:5785/' + (process.argv[2] || ''));
  await page.waitForFunction(() => window.__mn5 && window.__mn5.log.some((e) => e.kind === 'loaded'), null, { timeout: 20000 });
  await page.waitForTimeout(500);
  const box = await page.locator('[data-row-key="H-000005"] [data-ssg-col-key="staff"]').boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'right' });
  await page.waitForTimeout(400);
  await page.screenshot({ path: '/tmp/dogfood-mn/MN5/shots/menu1.png' });
  const html = await page.evaluate(() => {
    const m = document.querySelector('.ssg-menu-panel');
    return m ? m.outerHTML : 'no menu';
  });
  console.log(html);
  console.log(logs.join('\n'));
  await browser.close();
})();
