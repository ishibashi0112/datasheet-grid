const { open, shot, BASE, interesting } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.goto(BASE + '/nopart');
  await page.waitForSelector('.ssg-root [role="row"][aria-rowindex]');
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => ({
    pageInfo: window.__nopart?.getPageInfo?.(),
    pager: document.querySelectorAll('.ssg-pager').length,
    rowcount: document.querySelector('[role="grid"]')?.getAttribute('aria-rowcount'),
    bar: document.querySelector('.ssg-bottom-bar, [class*="bottom-bar"]')?.textContent,
  }));
  console.log(JSON.stringify(info, null, 1));
  // try handle methods
  const r = await page.evaluate(() => {
    const g = window.__nopart;
    const out = {};
    try { out.setPage = g.setPage(2); } catch (e) { out.setPageErr = String(e); }
    try { out.setPageSize = g.setPageSize(20); } catch (e) { out.setPageSizeErr = String(e); }
    out.pageInfo2 = g.getPageInfo();
    try { out.state = g.getState(); } catch (e) { out.stateErr = String(e); }
    return out;
  });
  console.log(JSON.stringify(r));
  await page.waitForTimeout(500);
  await shot(page, 'nopart.png');
  console.log('--- console ---');
  console.log(interesting(logs).join('\n'));
  await browser.close();
})();
