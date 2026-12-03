const { openMin } = require('./minlib.cjs');
(async () => {
  for (const v of ['110', 'cand']) {
    const { browser, page, logs } = await openMin(v, 'autosize', { query: process.env.Q || '' });
    // all columns autosize via first column menu
    const h = page.locator('[role="columnheader"][data-ssg-col-key="dcal"]').first();
    await h.hover(); await h.locator('button').last().click(); await page.waitForTimeout(200);
    await page.locator('[role="menuitem"]', { hasText: 'すべての列の幅を自動調整' }).click(); await page.waitForTimeout(600);
    const res = await page.evaluate(() => {
      const out = {};
      for (const k of ['dcal', 'dnat', 'txt', 'tm', 'dt']) {
        const hh = document.querySelector(`[role="columnheader"][data-ssg-col-key="${k}"]`);
        const cells = [...document.querySelectorAll(`[data-ssg-col-key="${k}"].ssg-body-cell`)];
        const trunc = cells.filter((c) => { const s = c.querySelector('.ssg-cell-value') || c; return s.scrollWidth > s.clientWidth + 0.5; }).map((c) => c.textContent);
        out[k] = { w: hh?.getBoundingClientRect().width, truncated: trunc.length, sample: trunc.slice(0, 3) };
      }
      return out;
    });
    console.log(v, JSON.stringify(res));
    await page.screenshot({ path: `${__dirname}/../shots/min-autosize-${v}.png` });
    await browser.close();
  }
})();
