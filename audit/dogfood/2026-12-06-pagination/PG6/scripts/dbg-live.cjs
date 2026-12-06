const P = require('./pglib.cjs');
(async () => {
  for (const bar of ['custom', 'default', 'none']) {
    const { browser, page } = await P.open(5686, 'orders', { query: `delay=200&bar=${bar}` });
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForFunction(() => window.__log?.some((l) => l.name === 'loaded'));
    await page.waitForTimeout(400);
    await page.evaluate(() => window.__h.orders.setPage(3));
    await page.waitForTimeout(400);
    const live = await page.evaluate(() => [...document.querySelectorAll('[aria-live]')].map((e) => `${e.className}:${e.textContent}`).filter((s) => s.split(':')[1]));
    console.log(bar, JSON.stringify(live));
    await browser.close();
  }
})();
