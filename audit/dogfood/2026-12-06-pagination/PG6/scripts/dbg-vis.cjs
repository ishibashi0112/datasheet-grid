const P = require('./pglib.cjs');
(async () => {
  for (const port of [5696, 5686]) {
    const { browser, page } = await P.open(port, 'orders', { query: 'delay=200&bar=default' });
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForFunction(() => window.__log?.some((l) => l.name === 'loaded'));
    await page.waitForTimeout(400);
    const H = (fn, a) => page.evaluate(fn, a);
    await H(() => window.__h.orders.selectCell(332, 1, { scrollIntoView: true }));
    await page.waitForTimeout(400);
    const vis = await H(() => window.__h.orders.getVisibleRowRange());
    const shown = await P.visibleRows(page, 40);
    const sc = await H(() => { const s = document.querySelector('.ssg-scroll-container'); return [s.scrollTop, s.clientHeight]; });
    // 実際に見えている行(スクロール容器の矩形の中)
    const really = await H(() => { const s = document.querySelector('.ssg-scroll-container').getBoundingClientRect(); return [...document.querySelectorAll('[data-pane="left"].ssg-body-row')].filter((r) => { const b = r.getBoundingClientRect(); return b.top >= s.top + 80 && b.bottom <= s.bottom - 30; }).map((r) => r.textContent.slice(0, 4)); });
    console.log(port, JSON.stringify(vis), 'scroll', sc, 'really', really.join(','));
    await browser.close();
  }
})();
