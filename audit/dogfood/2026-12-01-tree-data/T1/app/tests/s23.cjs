const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const g = (fn, ...a) => page.evaluate(fn, ...a);
  await L.clickCell(page, 'sales-d1', 'budget');
  console.log('親の集計のセルの onActiveCellChange', JSON.stringify(await g(() => window.__ac)));
  await L.clickCell(page, 'sales-d2-s3', 'budget');
  console.log('末端', JSON.stringify(await g(() => window.__ac)));
  // onTreeRowOpenChange が呼ばれる操作
  await g(() => { window.__open = []; });
  await page.locator('.ssg-body-row[data-pane="center"][data-row-key="sales-d1-s1"] .ssg-tree-toggle').click();
  await page.waitForTimeout(300);
  await L.clickCell(page, 'sales-d1-s1', 'name', { x: 80 });
  await page.keyboard.press('Alt+Shift+ArrowUp');
  await page.waitForTimeout(300);
  await g(() => window.__app.grid().setTreeRowOpen('sales-d1-s1', true));
  await g(() => window.__app.grid().collapseAllTreeRows());
  await g(() => window.__app.grid().revealRow('mfg-d2-s5-t4'));
  await page.waitForTimeout(300);
  await g(() => window.__app.grid().expandAllTreeRows());
  await g(() => window.__app.grid().applyState({ closedTreeRows: ['corp'] }));
  await page.waitForTimeout(300);
  console.log('onTreeRowOpenChange', JSON.stringify(await g(() => window.__open)));
  // 絞り込み中に印で開閉したとき
  await g(() => { window.__app.grid().expandAllTreeRows(); window.__open = []; });
  await g(() => window.__app.grid().applyState({ filters: { globalText: '企画' } }));
  await page.waitForTimeout(500);
  await page.locator('.ssg-body-row[data-pane="center"][data-row-key="sales"] .ssg-tree-toggle').click();
  await page.waitForTimeout(300);
  console.log('絞り込み中の印の開閉', JSON.stringify(await g(() => window.__open)), 'closedTreeRows に入った?', await g(() => window.__app.grid().getState().closedTreeRows.includes('sales')));
  console.log(logs.join('\n'));
  await browser.close();
})();
