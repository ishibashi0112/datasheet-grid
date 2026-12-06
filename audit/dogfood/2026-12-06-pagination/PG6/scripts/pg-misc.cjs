const P = require('./pglib.cjs');
(async () => {
  const res = {};
  {
    const { browser, page, msgs } = await P.open(5686, 'orders', { query: 'delay=200&bar=default' });
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForFunction(() => window.__log?.some((l) => l.name === 'loaded'));
    await page.waitForTimeout(400);
    const H = (fn, a) => page.evaluate(fn, a);
    // validate reject on page 2
    await H(() => window.__h.orders.setPage(1));
    await page.waitForTimeout(300);
    await P.clickCell(page, 1, 'qty'); // 行 51 = o52
    await page.keyboard.press('Enter');
    await page.keyboard.press('Control+a');
    await page.keyboard.type('-3');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    res.reject = { changes: await P.changes(page), editorOpen: await H(() => document.activeElement?.getAttribute('aria-label')), tooltip: await H(() => document.querySelector('.ssg-tooltip')?.textContent || [...document.querySelectorAll('[role="alert"],[class*="invalid"]')].map((e) => e.className + ':' + e.textContent).join('|')) };
    await page.keyboard.press('Escape');
    // revealRow / scrollToRow / getViewRowIndex → 別ページ
    await H(() => window.__h.orders.revealRow('o777', { columnKey: 'memo' }));
    await page.waitForTimeout(300);
    res.reveal = { info: await P.pageInfo(page), active: await H(() => window.__h.orders.getActiveCell()), idx: await H(() => window.__h.orders.getViewRowIndex('o777')) };
    await H(() => window.__h.orders.scrollToRow(1000));
    await page.waitForTimeout(300);
    res.scrollToRow = { info: await P.pageInfo(page) };
    const idx = await H(() => window.__h.orders.getViewRowIndex('o333'));
    await H((i) => window.__h.orders.selectCell(i, 1, { scrollIntoView: true }), idx);
    await page.waitForTimeout(300);
    res.selectCell = { idx, info: await P.pageInfo(page), active: await H(() => window.__h.orders.getActiveCell()), rowNumber: await H(() => window.__h.orders.getRowNumber('o333')), rowKey: await H((i) => window.__h.orders.getRowKey(i), idx) };
    res.visibleRange = await H(() => window.__h.orders.getVisibleRowRange());
    // setCellValues で別ページの行
    res.setCellValues = await H(() => window.__h.orders.setCellValues([{ rowKey: 'o1100', columnKey: 'memo', value: 'API で' }]));
    res.afterSet = { info: await P.pageInfo(page), changes: (await P.changes(page)).rows };
    // getExportData の rows オプション
    res.msgs = msgs;
    await browser.close();
  }
  {
    const { browser, page } = await P.open(5686, 'ssrm', { query: 'delay=200' });
    await page.waitForTimeout(1200);
    const H = (fn, a) => page.evaluate(fn, a);
    await H(() => window.__h.ssrm.setPage(36));
    await page.waitForTimeout(900);
    res.ssrm = { rowKey3600: await H(() => window.__h.ssrm.getRowKey(3600)), rowKey5: await H(() => window.__h.ssrm.getRowKey(5)), vis: await H(() => window.__h.ssrm.getVisibleRowRange()), counts: await H(() => window.__h.ssrm.getRowCounts()), exportData: await H(() => { const d = window.__h.ssrm.getExportData({ scope: 'page' }); return { rows: d.rows.length }; }) };
    await browser.close();
  }
  console.log(JSON.stringify(res, null, 1));
})();
