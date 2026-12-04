const { open } = require('./lib');
(async () => {
  const { browser, page, logs } = await open();
  await page.waitForFunction(() => window.__agentTools);
  const ex = (name, input) => page.evaluate(([n, i]) => window.__agentTools.execute(n, i), [name, input]);
  console.log('no selection ->', JSON.stringify(await ex('inventory_read_selection', {})));
  await page.locator('[role="gridcell"]').nth(2).click();
  await page.keyboard.press('Control+a');
  await page.waitForTimeout(300);
  const sel = await ex('inventory_read_selection', {});
  const cells = sel.rows.reduce((n, r) => n + r.cells.length, 0);
  console.log('Ctrl+A ->', JSON.stringify({ ok: sel.ok, selection: sel.selection, columns: sel.columns, rows: sel.rows.length, cells, truncated: sel.truncated, activeCell: sel.activeCell }));
  const gv = await ex('inventory_get_view', {});
  console.log('get_view sel ->', JSON.stringify({ activeCell: gv.activeCell, selection: gv.selection }));
  // 列の見出しを押して列を選ぶ(在庫数)
  await page.locator('[data-ssg-col-key="stock"][role="columnheader"] .ssg-header-label').click();
  await page.waitForTimeout(300);
  const sel2 = await ex('inventory_read_selection', {});
  console.log('column select ->', JSON.stringify({ selection: sel2.selection, columns: sel2.columns, rows: sel2.rows.length, truncated: sel2.truncated, first: sel2.rows[0] }));
  console.log(logs.join('\n'));
  await browser.close();
})();
