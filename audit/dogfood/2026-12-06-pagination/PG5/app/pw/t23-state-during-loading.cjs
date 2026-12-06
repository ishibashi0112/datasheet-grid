const { open } = require('./common.cjs');
(async () => {
  for (const base of ['http://localhost:5685', 'http://localhost:5695']) {
    const { browser, page } = await open(`${base}/?delay=300&savefail=0`);
    await page.waitForFunction(() => window.__pg5.rows().length > 0, null, { timeout: 15000 });
    await page.waitForTimeout(300);
    await page.evaluate(() => window.__pg5.grid().setPage(7));
    await page.waitForTimeout(300);
    await page.goto(`${base}/?delay=2000&savefail=0`);
    await page.waitForTimeout(400);
    const during = await page.evaluate(() => { const g = window.__pg5.grid(); const s = g.getState(); return { state: [s.page, s.pageSize], info: g.getPageInfo() }; });
    await page.waitForFunction(() => window.__pg5.rows().length > 0, null, { timeout: 15000 });
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => window.__pg5.grid().getPageInfo().page);
    console.log(base, 'during loading', JSON.stringify(during), 'after', after);
    await page.evaluate(() => sessionStorage.clear());
    await browser.close();
  }
})();
