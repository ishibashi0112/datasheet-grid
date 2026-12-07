const { chromium } = require('playwright');
const L = require('./lib');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await L.gotoGrid(page, '/orders?fail=0');
  const c = await L.clickCell(page, 'o-12', 'note', { button: 'right' });
  await page.waitForTimeout(200);
  await L.clickMenuItem(page, 'Paste');
  await page.waitForTimeout(300);
  const nb = await page.locator('.ssg-grid-notice').boundingBox();
  const gb = await page.locator('.ssg-root').boundingBox();
  console.log('cell', JSON.stringify(c), 'notice', JSON.stringify(nb), 'grid', JSON.stringify(gb));
  await page.screenshot({ path: `${L.SHOTS}/s12-notice.png`, clip: { x: 700, y: 480, width: 580, height: 180 } });
  for (const t of [1000, 2000, 3000, 4000, 6000]) { await page.waitForTimeout(t === 1000 ? 700 : 1000); console.log(t, 'ms notice', await page.locator('.ssg-grid-notice').count()); }
  await b.close();
})();
