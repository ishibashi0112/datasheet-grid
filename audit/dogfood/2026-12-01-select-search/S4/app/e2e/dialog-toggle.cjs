const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.click('text=ダイアログで開く');
  await page.waitForTimeout(600);
  const r = await page.evaluate(() => ['main', 'dialog'].map(sel => {
    const c = document.querySelector(`${sel} [data-row-key="IN-00001"] [data-ssg-col-key="__ssg_detail_toggle__"]`);
    const b = c?.querySelector('button');
    return { sel, cellStyle: c?.getAttribute('style'), cellW: c?.getBoundingClientRect().width, btn: b ? { w: b.getBoundingClientRect().width, h: b.getBoundingClientRect().height, label: b.getAttribute('aria-label'), vis: getComputedStyle(b).visibility, op: getComputedStyle(b).opacity, display: getComputedStyle(b).display } : null, html: c?.outerHTML.slice(0, 300) };
  }));
  console.log(JSON.stringify(r, null, 1));
  await shot(page, '15-dialog-toggle', { x: 80, y: 280, width: 300, height: 120 });
  await browser.close();
})();
