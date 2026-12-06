const P = require('./pglib.cjs');
(async () => {
  const { browser, page, msgs } = await P.open(5686, 'orders', { query: 'delay=300&bar=default' });
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => window.__log?.some((l) => l.name === 'loaded'));
  await page.waitForTimeout(400);
  console.log('pager', await P.pagerButtons(page));
  console.log('info0', await P.pageInfo(page));
  await P.takeLog(page);
  await P.clickPager(page, 'ページ 3');
  console.log('after p3', await P.pageInfo(page), await P.visibleRows(page));
  const lg = (await P.takeLog(page)).filter((l) => l.name !== 'canEditCell');
  console.log('log', JSON.stringify(lg));
  console.log('pager', await P.pagerButtons(page));
  await page.screenshot({ path: '../shots/pg-orders-p3.png' });
  console.log(msgs);
  await browser.close();
})();
