const L = require('./lib.cjs');
(async () => {
  for (const scheme of ['light', 'dark']) {
    const { browser, page } = await L.open();
    if (scheme === 'dark') { await page.click('[data-testid=toggle-scheme]'); await page.waitForTimeout(300); }
    await page.click('[data-testid=add]'); await page.waitForTimeout(300);
    const r = await page.evaluate(() => {
      const root = document.querySelector('.ssg-root');
      const cs = getComputedStyle(root);
      const hdr = document.querySelector('.ssg-row-header-cell--new');
      const span = hdr.querySelector('span');
      const cell = document.querySelector('.ssg-body-row--new [data-ssg-col-key="productCode"]');
      const normal = document.querySelector('.ssg-body-row:not(.ssg-body-row--new) [data-ssg-col-key="productCode"]');
      const ph = document.querySelector('.ssg-new-row-placeholder');
      return {
        accent: cs.getPropertyValue('--ssg-accent').trim(),
        unsaved: cs.getPropertyValue('--ssg-unsaved-indicator').trim(),
        markColor: getComputedStyle(span).color, markFont: getComputedStyle(span).fontSize, hdrColor: getComputedStyle(hdr).color,
        newCellBg: getComputedStyle(cell).backgroundColor, normalBg: getComputedStyle(normal).backgroundColor,
        placeholder: ph ? getComputedStyle(ph).color : null, readonlyText: cs.getPropertyValue('--ssg-readonly-text').trim(),
      };
    });
    console.log(scheme, JSON.stringify(r, null, 1));
    await browser.close();
  }
})();
