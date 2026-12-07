const { open } = require('./lib.cjs');
(async () => {
  for (const path of ['/variants/no-part', '/variants/no-filtering', '/orders']) {
    const { browser, page, logs } = await open(path);
    await page.waitForTimeout(1500);
    const info = await page.evaluate(() => ({
      filterRow: document.querySelectorAll('.ssg-header-filter-row').length,
      cells: [...document.querySelectorAll('.ssg-header-filter-cell')].map((c) => c.getAttribute('data-ssg-header-filter-key') + ':' + c.textContent.trim() + '|' + (c.querySelector('input')?.value ?? '')),
      counts: window.__hf2.grid.getRowCounts(),
      bottom: document.querySelector('.ssg-bottom-bar')?.textContent,
      top: document.querySelector('.ssg-top-bar')?.textContent,
      state: window.__hf2.grid.getState().filters,
    }));
    console.log('=====', path);
    console.log(JSON.stringify(info, null, 1));
    console.log(logs.join('\n'));
    await page.screenshot({ path: `shots/01${path.replace(/\//g, '_')}.png` });
    await browser.close();
  }
})();
