const { open, shot, visibleRows, pageInfo } = require('./common.cjs');
(async () => {
  const url = process.argv[2] || 'http://localhost:5685/?delay=1500&savefail=0';
  const { browser, page, logs } = await open(url);
  await page.waitForTimeout(400);
  await shot(page, 't01-skeleton.png');
  const busy = await page.evaluate(() => ({
    ariaBusy: document.querySelector('[role="grid"],[role="treegrid"]')?.getAttribute('aria-busy'),
    rootLoading: !!document.querySelector('.ssg-root--loading'),
    bottomText: document.querySelector('.ssg-bottom-bar, [class*="bottom-bar"]')?.textContent,
    pager: document.querySelector('.ssg-pager')?.outerHTML?.slice(0, 600),
  }));
  console.log('loading:', JSON.stringify(busy, null, 1));
  await page.waitForFunction(() => window.__pg5.rows().length > 0, null, { timeout: 10000 });
  await page.waitForTimeout(500);
  await shot(page, 't01-loaded.png');
  console.log('pageInfo', JSON.stringify(await pageInfo(page)));
  const rows = await visibleRows(page);
  console.log('rows count', rows.length, JSON.stringify(rows.slice(0, 4)), JSON.stringify(rows.slice(-2)));
  const pager = await page.evaluate(() => document.querySelector('.ssg-pager')?.outerHTML);
  console.log('pager', pager);
  console.log('LOGS\n' + logs.join('\n'));
  await browser.close();
})();
