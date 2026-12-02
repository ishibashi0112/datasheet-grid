const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const measure = () => page.evaluate(() => {
    const out = {};
    for (const k of ['day', 'staffId', 'start', 'approvedAt', 'note']) {
      const hh = document.querySelector(`[role="columnheader"][data-ssg-col-key="${k}"]`);
      const cells = [...document.querySelectorAll(`[data-ssg-col-key="${k}"].ssg-body-cell`)];
      const trunc = cells.filter((c) => { const s = c.querySelector('.ssg-cell-value') || c; return s.scrollWidth > s.clientWidth + 0.5; }).map((c) => c.textContent);
      const c0 = cells[0]; const cs = c0 && getComputedStyle(c0);
      out[k] = { w: hh?.getBoundingClientRect().width, truncated: trunc.length, of: cells.length, sample: trunc.slice(0, 3), font: cs && `${cs.fontFamily.slice(0, 40)} ${cs.fontSize} pad ${cs.paddingLeft}/${cs.paddingRight}` };
    }
    return out;
  });
  const autosizeAll = async () => {
    const h = page.locator('[role="columnheader"][data-ssg-col-key="kind"]').first();
    await h.hover(); await h.locator('button').last().click(); await page.waitForTimeout(200);
    await page.locator('[role="menuitem"]', { hasText: 'すべての列の幅を自動調整' }).click(); await page.waitForTimeout(800);
  };
  await autosizeAll();
  console.log('top:', JSON.stringify(await measure(), null, 1));
  await page.evaluate(() => window.__app.grid().scrollToBottom()); await page.waitForTimeout(400);
  console.log('bottom:', JSON.stringify(await measure()));
  await shot(page, 'autosize-bottom');
  await browser.close();
})();
