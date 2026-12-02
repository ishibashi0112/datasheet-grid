const { open } = require('./t-common.cjs');
(async () => {
  for (const q of ['', '?dark']) {
    const { browser, page } = await open({ query: q });
    await page.locator('.ssg-shell').focus();
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('Control+End'); await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(200);
    const r = await page.evaluate(() => {
      const h = document.querySelector('.ssg-row-header-cell--new');
      const span = h.querySelector('span');
      const root = document.querySelector('.ssg-root');
      return { hdrColor: getComputedStyle(h).color, spanColor: getComputedStyle(span).color, accent: getComputedStyle(root).getPropertyValue('--ssg-accent'), hdrNormal: getComputedStyle(document.querySelector('.ssg-row-header-cell:not(.ssg-row-header-cell--new)')).color };
    });
    console.log(q || 'light', JSON.stringify(r));
    await browser.close();
  }
})();
