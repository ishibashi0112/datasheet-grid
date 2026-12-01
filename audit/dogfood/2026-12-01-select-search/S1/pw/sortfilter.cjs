const { open, shot, clickCell, sleep, listState, rows, changeCount, cellSel, MAIN } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.evaluate(() => {
    const h = window.__s1.handle();
    const codes = ['C-0100', 'C-0002', 'C-0050', 'C-1999', 'C-0002', 'C-0777'];
    h.applyRows((prev) => prev.map((r, i) => (i < codes.length ? { ...r, customer: codes[i] } : r)));
  });
  await sleep(200);
  const header = page.locator(`${MAIN} [role="columnheader"]`).filter({ hasText: '得意先' }).first();
  const hb = await header.boundingBox();
  await page.mouse.click(hb.x + hb.width / 2, hb.y + hb.height / 2, { button: 'right' });
  await sleep(300);
  await shot(page, '11-colmenu');
  const items = await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"],[role="menuitemradio"]')].map((e) => e.textContent));
  console.log('menu items', JSON.stringify(items));
  await page.locator('[role^="menuitem"]', { hasText: '昇順' }).first().click();
  await sleep(400);
  const vis = async () => page.evaluate((sel) => [...document.querySelectorAll(sel + ' .ssg-body-row[data-pane="center"]')].sort((a, b) => +a.dataset.rowIndex - +b.dataset.rowIndex).slice(0, 8).map((r) => r.querySelector('[data-ssg-col-key="customer"]')?.textContent), MAIN);
  console.log('sorted asc', JSON.stringify(await vis()));
  // フィルター
  await page.mouse.click(hb.x + hb.width / 2, hb.y + hb.height / 2, { button: 'right' });
  await sleep(300);
  const filt = page.locator('[role^="menuitem"]', { hasText: 'フィルター…' }).first();
  console.log('filter item', await filt.textContent());
  await filt.click();
  await sleep(500);
  await shot(page, '12-filter-popover');
  const fp = await page.evaluate(() => {
    const p = document.querySelector('.ssg-filter-popover, [class*="filter-popover"]');
    return p ? { cls: p.className, text: p.textContent.slice(0, 400), inputs: [...p.querySelectorAll('input')].map((i) => i.type + ':' + (i.placeholder || i.getAttribute('aria-label'))) } : null;
  });
  console.log('filter popover', JSON.stringify(fp));
  console.log(logs.join('\n'));
  await browser.close();
})();
