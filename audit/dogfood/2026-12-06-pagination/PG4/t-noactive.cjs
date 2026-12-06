// アクティブセルが無いままページ送りで 3 ページ目 → Shift+Tab で表へ → 矢印
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto('http://localhost:5684/');
  await page.waitForFunction(() => window.__pg4?.main.current && !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(500);
  const pager = page.locator('.app > .grid-wrap .ssg-pager');
  await pager.locator('.ssg-pager-button--page[aria-label="ページ 3"]').focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('active after page 3:', JSON.stringify(await page.evaluate(() => window.__pg4.main.current.getActiveCell())));
  // ‹ まで Shift+Tab
  let n = 0;
  while (n < 10) {
    await page.keyboard.press('Shift+Tab'); n++;
    const c = await page.evaluate(() => document.activeElement.className);
    if (!c.includes('ssg-pager')) break;
  }
  console.log('after', n, 'Shift+Tab focus:', await page.evaluate(() => document.activeElement.className));
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(200);
  const a = await page.evaluate(() => { const g = window.__pg4.main.current; const a = g.getActiveCell(); return { a, key: a && g.getRowKey(a.row), page: g.getPageInfo().page }; });
  console.log('ArrowDown ->', JSON.stringify(a));
  await page.screenshot({ path: 'shots/42-noactive-arrow.png' });
  await browser.close();
})();
