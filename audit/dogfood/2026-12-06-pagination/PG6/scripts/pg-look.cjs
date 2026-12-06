const L = require('./lib.cjs');
(async () => {
  for (const bar of ['custom', 'default', 'none']) {
    const { browser, page, msgs } = await L.open(5686, 'orders', { query: `delay=1500&bar=${bar}` });
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `../shots/pg-orders-${bar}-1-skeleton.png` });
    const s1 = await L.sig(page);
    await page.waitForFunction(() => window.__log.some((l) => l.name === 'loaded'));
    await page.waitForTimeout(500);
    await page.screenshot({ path: `../shots/pg-orders-${bar}-2-loaded.png` });
    const s2 = await L.sig(page);
    await page.getByRole('button', { name: '再読み込み' }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `../shots/pg-orders-${bar}-3-reloading.png` });
    const s3 = await L.sig(page);
    await page.waitForFunction(() => window.__log.filter((l) => l.name === 'loaded').length >= 2);
    await page.waitForTimeout(300);
    console.log(bar, JSON.stringify({ s1, s2, s3 }, null, 0).slice(0, 1500));
    console.log(msgs);
    await browser.close();
  }
})();
