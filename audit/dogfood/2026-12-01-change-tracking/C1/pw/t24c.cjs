const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  for (const only of ['a', 'c', 'd']) {
    const page = await browser.newPage();
    const logs = [];
    page.on('console', (m) => logs.push(`[${m.type()}] ${m.text().split('\n')[0]}`));
    await page.goto('http://127.0.0.1:5621/min/nokey.html?only=' + only); await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(500);
    console.log(only, logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')));
    await page.close();
  }
  const page = await browser.newPage({ viewport: { width: 900, height: 500 } });
  await page.goto('http://127.0.0.1:5621/min/save.html?mode=keysnoreplace'); await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(300);
  const type = async (rk, ck, text) => { const b = await page.locator(`[data-row-key="${rk}"] .ssg-body-cell[data-ssg-col-key="${ck}"]`).first().boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.keyboard.type(text); await page.keyboard.press('Enter'); await page.waitForTimeout(80); };
  await type('a', 'qty', '10'); await type('b', 'qty', '20');
  await page.click('#save'); await page.waitForTimeout(150);
  await type('a', 'qty', '11');
  await page.waitForTimeout(1300);
  console.log('keysnoreplace', JSON.stringify(await page.evaluate(() => ({ a: window.__min.rows().find((r) => r.id === 'a').qty, server: window.__min.server().a.qty, changes: window.__min.ref.current.getChanges().rows.map((r) => [r.rowKey, r.columnKeys]) }))));
  await browser.close();
})();
