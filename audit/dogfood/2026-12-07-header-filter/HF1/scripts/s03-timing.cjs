const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const inp = L.input(page, 'name');
  await inp.click();
  const t0 = Date.now();
  await page.keyboard.type('ボルト', { delay: 30 });
  const t1 = Date.now();
  for (let i = 0; i < 30; i++) {
    const s = await page.evaluate(() => ({
      f: JSON.stringify(window.__grid.getState().filters.columnFilters),
      c: window.__grid.getRowCounts().shown,
      bar: document.querySelector('.ssg-bottom-bar, [class*="bottom-bar"]')?.textContent?.slice(0, 30),
      first: document.querySelector('.ssg-body-row [data-col-key="name"], .ssg-body-row')?.textContent?.slice(0, 40),
      log: (window.__filterLog || []).length,
    }));
    console.log(Date.now() - t1, JSON.stringify(s));
    await page.waitForTimeout(60);
  }
  await browser.close();
})();
