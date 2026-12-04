const { open } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open();
  await page.getByRole('button', { name: '顧客の一覧を開く' }).click();
  await page.waitForSelector('.ssg-root [data-pane="center"].ssg-body-row');
  await page.evaluate(() => window.__assistant.execute('customers_set_view', { mode: 'replace', filters: [{ column: 'status', op: 'in', value: null, values: ['休眠'], to: null }], sort: [], search: null, hide: [], show: [] }));
  // アシスタントの欄を押した(フォーカスはグリッドの外)
  await page.locator('#assistant h2').click();
  const keys = await page.evaluate(() => { const g = window.__app.customerGrid.current; const n = g.getRowCounts().shown; return Array.from({ length: n }, (_, i) => g.getRowKey(i)); });
  const p = page.evaluate((keys) => window.__assistant.execute('customers_set_cells', { edits: keys.map((k) => ({ rowKey: k, column: 'status', value: '見込み' })) }), keys);
  await page.waitForSelector('[data-slot="alert-dialog-content"][data-open]');
  await page.locator('[data-slot="alert-dialog-content"]').getByRole('button', { name: '書く' }).click();
  console.log('write', JSON.stringify(await p).slice(0, 200));
  await page.waitForTimeout(300);
  console.log('counts', JSON.stringify(await page.evaluate(() => window.__app.customerGrid.current.getRowCounts())), 'active', await page.evaluate(() => document.activeElement?.tagName + '.' + document.activeElement?.className));
  await page.screenshot({ path: __dirname + '/shots/08b-zero.png' });
  const box = await page.locator('[data-slot="dialog-content"] .ssg-root').first().boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  console.log('after click active', await page.evaluate(() => document.activeElement?.tagName + '.' + document.activeElement?.className));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  console.log('dormant after ctrl+z', await page.evaluate(() => window.__app.getCustomers().filter((r) => r.status === '休眠').length), 'changes', await page.evaluate(() => window.__app.customerGrid.current.getChanges().rowCount));
  await browser.close();
})();
