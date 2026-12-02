const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const g = (fn, ...a) => page.evaluate(fn, ...a);
  const rowOf = (id) => g((id) => window.__app.rows().find((r) => r.id === id), id);
  // 状態(select)を親で選ぶ
  await L.clickCell(page, 'sales-d1', 'status', { double: true });
  await page.waitForTimeout(400);
  const opts = await g(() => [...document.querySelectorAll('[role="option"]')].map((e) => e.textContent));
  console.log('select の候補', opts);
  await page.locator('[role="option"]').filter({ hasText: '凍結' }).first().click();
  await page.waitForTimeout(300);
  console.log('親の状態', (await rowOf('sales-d1')).status);
  await L.shot(page, '31-select-parent.png');
  // 絞り込み中の CSV
  await g(() => window.__app.grid().applyState({ filters: { columnFilters: { headcount: { kind: 'number', raw: '>=12', parsed: { mode: 'comparison', operator: '>=', value: 12 } } } }, sort: [{ columnKey: 'budget', direction: 'desc' }] }));
  await page.waitForTimeout(600);
  const csv = await g(() => window.__app.grid().exportCsv({ treeIndent: true, includeTotalRow: true }));
  const lines = csv.split('\r\n');
  console.log('絞り込み+並べ替えの CSV 行数', lines.length, '\n' + lines.slice(0, 7).join('\n') + '\n' + lines.slice(-2).join('\n'));
  const screen = await g(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].slice(0, 6).map((r) => `${r.querySelector('.ssg-cell-value')?.textContent}:${r.querySelector('[data-ssg-col-key="budget"]').textContent}`));
  console.log('画面', screen.join(' | '));
  // 消化率の列(getValue)の CSV
  console.log(logs.join('\n'));
  await browser.close();
})();
