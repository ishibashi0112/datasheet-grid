const { open } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('/pinned');
  const info = await page.evaluate(() => {
    const cells = [...document.querySelectorAll('[data-ssg-col-key="approvedAt"].ssg-body-cell')].slice(0, 6);
    return cells.map((c) => { const v = c.querySelector('.ssg-cell-value'); const cs = getComputedStyle(c); return { text: v?.textContent, scroll: v?.scrollWidth, client: v?.clientWidth, font: cs.fontSize + ' ' + cs.fontFamily.slice(0, 60), pad: cs.paddingLeft + '/' + cs.paddingRight, num: cs.fontVariantNumeric }; });
  });
  console.log(JSON.stringify(info, null, 1));
  await browser.close();
})();
