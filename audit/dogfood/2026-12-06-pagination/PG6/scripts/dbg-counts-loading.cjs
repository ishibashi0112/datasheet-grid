const P = require('./pglib.cjs');
(async () => {
  const { browser, page } = await P.open(5686, 'orders', { query: 'delay=1500&bar=default' });
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForTimeout(400);
  console.log('initial loading', await page.evaluate(() => window.__h.orders.getRowCounts()));
  await page.waitForFunction(() => window.__log?.some((l) => l.name === 'loaded'));
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: '再読み込み' }).click();
  await page.waitForTimeout(300);
  console.log('reloading', await page.evaluate(() => [window.__h.orders.getRowCounts(), document.querySelector('.ssg-root').className]));
  await browser.close();
})();
