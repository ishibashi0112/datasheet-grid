const { open, save } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.getByRole('button', { name: '顧客の一覧を開く' }).click();
  await page.waitForSelector('.ssg-root [data-pane="center"].ssg-body-row');
  // 人が「休眠」で絞り込んでいる(AI の道具でも同じ)
  await page.evaluate(() => window.__assistant.execute('customers_set_view', { mode: 'replace', filters: [{ column: 'status', op: 'in', value: null, values: ['休眠'], to: null }], sort: [], search: null, hide: [], show: [] }));
  // 人がセルを選んでおく(フォーカスはグリッド)
  await page.locator('[data-slot="dialog-content"] [data-pane="center"].ssg-body-row').first().locator('[role="gridcell"]').nth(2).click();
  const keys = await page.evaluate(() => { const g = window.__app.customerGrid.current; return [0, 1, 2].map((i) => g.getRowKey(i)); });
  // AI が 3 社を見込みに(confirm は「書く」)
  const p = page.evaluate((keys) => window.__assistant.execute('customers_set_cells', { edits: keys.map((k) => ({ rowKey: k, column: 'status', value: '見込み' })) }), keys);
  await page.waitForSelector('[data-slot="alert-dialog-content"][data-open]');
  await page.locator('[data-slot="alert-dialog-content"]').getByRole('button', { name: '書く' }).click();
  const res = await p;
  await page.waitForTimeout(300);
  const st = await page.evaluate(() => ({ active: document.activeElement?.tagName + '.' + document.activeElement?.className + ' ' + (document.activeElement?.getAttribute('aria-label') || ''), counts: window.__app.customerGrid.current.getRowCounts() }));
  console.log('write', JSON.stringify(res), JSON.stringify(st));
  await page.screenshot({ path: __dirname + '/shots/08-after-write.png' });
  // 人がそのまま Ctrl+Z
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  const after1 = await page.evaluate((keys) => keys.map((k) => window.__app.getCustomers().find((r) => r.id === k).status), keys);
  console.log('ctrl+z (focus as left)', JSON.stringify(after1));
  if (after1.includes('見込み')) {
    // グリッドの空いた所を押してから Ctrl+Z
    const box = await page.locator('[data-slot="dialog-content"] .ssg-scroll-container').first().boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    const act2 = await page.evaluate(() => document.activeElement?.className);
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(300);
    const after2 = await page.evaluate((keys) => keys.map((k) => window.__app.getCustomers().find((r) => r.id === k).status), keys);
    console.log('ctrl+z after clicking empty grid', act2, JSON.stringify(after2));
  }
  await browser.close();
})();
