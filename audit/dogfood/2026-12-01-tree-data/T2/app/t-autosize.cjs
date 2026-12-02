const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open('?arrive=0&reveal=flushSync');
  const hdr = await page.evaluate(() => {
    const h = [...document.querySelectorAll('[role=columnheader]')].find((e) => e.textContent.trim().startsWith('名前'));
    const r = h.getBoundingClientRect();
    const handle = h.querySelector('[class*=resize]');
    return { x: r.x, y: r.y, w: r.width, h: r.height, html: h.outerHTML.slice(0, 600), handle: handle && handle.className };
  });
  console.log(JSON.stringify(hdr));
  await page.click('[data-testid=reveal]');
  await L.settle(page, 500);
  // 上へ戻す(深い行は画面の外)
  await page.keyboard.press('Control+Home');
  await L.settle(page, 300);
  const before = await page.evaluate(() => window.__t2.grid().getState().columnWidths);
  const t = Date.now();
  await page.mouse.dblclick(hdr.x + hdr.w - 2, hdr.y + hdr.h / 2);
  await L.settle(page, 300);
  console.log('autosize took ~', Date.now() - t, 'ms');
  const after = await page.evaluate(() => window.__t2.grid().getState().columnWidths);
  console.log('widths before', JSON.stringify(before), 'after', JSON.stringify(after));
  await page.click('[data-testid=reveal]');
  await L.settle(page, 500);
  const fit = await page.evaluate(() => {
    const cell = document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="deep-file"] .ssg-tree-cell');
    const name = cell.querySelector('.truncate');
    return { cellW: cell.getBoundingClientRect().width, nameScroll: name.scrollWidth, nameClient: name.clientWidth, cut: name.scrollWidth > name.clientWidth };
  });
  console.log('deep file fit', JSON.stringify(fit));
  await L.shot(page, 'autosize-deep');
  // 全部開いた状態で
  await page.click('[data-testid=expand-all]');
  await L.settle(page, 400);
  const t2 = Date.now();
  const hdr2 = await page.evaluate(() => {
    const h = [...document.querySelectorAll('[role=columnheader]')].find((e) => e.textContent.trim().startsWith('名前'));
    const r = h.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  });
  await page.mouse.dblclick(hdr2.x + hdr2.w - 2, hdr2.y + hdr2.h / 2);
  await L.settle(page, 300);
  console.log('autosize(expandAll) took ~', Date.now() - t2, 'ms', JSON.stringify(await page.evaluate(() => window.__t2.grid().getState().columnWidths)));
  console.log('LOGS\n' + logs.join('\n'));
  await browser.close();
})();
