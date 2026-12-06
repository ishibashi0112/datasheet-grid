const P = require('./pglib.cjs');
(async () => {
  for (const port of [5696, 5686]) {
    const { browser, page } = await P.open(port, 'group');
    await page.waitForTimeout(800);
    if (port === 5686) await page.evaluate(() => window.__h.group.setPage(5)); else await page.evaluate(() => window.__h.group.scrollToRow(100, { align: 'start' }));
    await page.waitForTimeout(500);
    console.log(port, JSON.stringify(await P.visibleRows(page, 12)));
    await page.screenshot({ path: `../shots/grpnum-${port}.png` });
    await browser.close();
  }
})();
