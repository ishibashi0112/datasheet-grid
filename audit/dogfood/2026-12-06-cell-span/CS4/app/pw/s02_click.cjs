const { open, cellBox } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const grid = '.invoice-grid';
  const probe = async (label, x, y) => {
    const hit = await page.evaluate(({ x, y }) => {
      const el = document.elementFromPoint(x, y);
      const cell = el?.closest('.ssg-body-cell');
      return { tag: el?.tagName, cls: el?.className, cellCol: cell?.getAttribute('data-ssg-col-key'), cellRow: cell?.closest('[data-row-key]')?.getAttribute('data-row-key') };
    }, { x, y });
    await page.mouse.click(x, y);
    await page.waitForTimeout(150);
    const st = await page.evaluate(() => { const g = window.__app.grid(); return { active: g.getActiveCell(), sel: g.getSelection(), scroll: g.getScrollPosition() }; });
    console.log(label, JSON.stringify(hit), '=> active', JSON.stringify(st.active), 'sel', JSON.stringify(st.sel?.ranges ?? st.sel), 'scroll', JSON.stringify(st.scroll));
  };
  const cust = await cellBox(page, 'INV-2026-0002-1', 'customer');
  console.log('customer INV2 box', cust);
  await probe('cust top', cust.x + 20, cust.y + 10);
  await probe('cust middle', cust.x + 100, cust.y + cust.h / 2);
  await probe('cust bottom edge', cust.x + 100, cust.y + cust.h - 3);
  const inv = await cellBox(page, 'INV-2026-0002-1', 'invoiceNo');
  await probe('invoice middle', inv.x + 50, inv.y + inv.h * 0.6);
  const sub = await cellBox(page, 'INV-2026-0002-S', 'itemCode');
  console.log('subtotal box', sub);
  for (const dx of [10, 230, 290, 400, sub.w - 3]) await probe('subtotal dx=' + dx, sub.x + dx, sub.y + sub.h / 2);
  // 上で切れた結合
  await page.evaluate(() => window.__app.grid().setScrollPosition({ top: 36 * 5 }));
  await page.waitForTimeout(400);
  const cust2 = await cellBox(page, 'INV-2026-0002-1', 'customer');
  console.log('after scroll customer box', cust2);
  await page.screenshot({ path: __dirname + '/shots/02_scrolled.png' });
  const bodyTop = await page.evaluate(() => document.querySelector('.invoice-grid .ssg-header-cell').getBoundingClientRect().bottom);
  await probe('cut-top visible part', cust2.x + 50, bodyTop + 20);
  await page.screenshot({ path: __dirname + '/shots/02_scrolled_click.png' });
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
