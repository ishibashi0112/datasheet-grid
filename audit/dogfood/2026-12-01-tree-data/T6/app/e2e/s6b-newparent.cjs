// 6b. 新しく親になった行は開く? 閉じる? applyState の無いキーは覚えている?
const { launch } = require('./lib.cjs');
const run = async (query, label, prep) => {
  const { browser, page } = await launch({ query });
  const p = await page.evaluate(() => {
    const rows = window.__rows;
    const leaf = rows.find((r) => r.title === '一般');
    const leaf2 = rows.filter((r) => r.title === '一般')[1];
    return { leaf, leaf2 };
  });
  if (prep) await prep(page, p);
  await page.waitForTimeout(300);
  const st0 = await page.evaluate(() => window.__grid.getState().closedTreeRows);
  await page.evaluate((p) => {
    window.__grid.applyRows([
      ...window.__rows,
      { ...p.leaf, id: 'X1', employeeNo: '999001', name: '追加 一', managerId: p.leaf.id },
      { ...p.leaf, id: 'NOPE', employeeNo: '999002', name: '新 部長', managerId: null },
      { ...p.leaf, id: 'X2', employeeNo: '999003', name: '新 部下', managerId: 'NOPE' },
    ]);
  }, p);
  await page.waitForTimeout(400);
  const r = await page.evaluate((p) => {
    const g = window.__grid;
    const closed = g.getState().closedTreeRows ?? [];
    return { leafClosed: closed.includes(p.leaf.id), nopeClosed: closed.includes('NOPE'), x1: g.getViewRowIndex('X1'), x2: g.getViewRowIndex('X2'), nopeView: g.getViewRowIndex('NOPE') };
  }, p);
  console.log(`${label}: 前の閉じた数 ${st0?.length ?? '-'} →`, JSON.stringify(r));
  await browser.close();
};
(async () => {
  await run('?initial=off&depth=all', 'depth=all(既定のまま)');
  await run('?initial=off', 'depth=2(既定のまま)');
  await run('?initial=off', 'depth=2 + applyState([])', (page) => page.evaluate(() => window.__grid.applyState({ closedTreeRows: [] })));
  await run('?initial=off', 'depth=2 + applyState([NOPE, 葉])', (page, p) => page.evaluate((p) => window.__grid.applyState({ closedTreeRows: ['NOPE', p.leaf.id] }), p));
  await run('?initial=off&depth=all', 'depth=all + applyState([NOPE, 葉])', (page, p) => page.evaluate((p) => window.__grid.applyState({ closedTreeRows: ['NOPE', p.leaf.id] }), p));
  await run('?initial=off&depth=all', 'depth=all + expandAll', (page) => page.evaluate(() => window.__grid.expandAllTreeRows()));
  await run('?initial=off&depth=all', 'depth=all + collapseAll', (page) => page.evaluate(() => window.__grid.collapseAllTreeRows()));
})();
