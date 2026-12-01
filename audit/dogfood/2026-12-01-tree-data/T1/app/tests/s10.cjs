const L = require('./lib.cjs');
(async () => {
  const { browser, context, page, logs } = await L.open();
  const g = (fn, ...a) => page.evaluate(fn, ...a);
  const toggle = async (k) => { await page.locator(`.ssg-body-row[data-pane="center"][data-row-key="${k}"] .ssg-tree-toggle`).click(); await page.waitForTimeout(400); };
  await toggle('sales-d1-s1'); // 開く
  await toggle('sales-d2'); // 閉じる
  await toggle('dev'); // 閉じる
  const st1 = (await L.appState(page)).state.closedTreeRows.slice().sort();
  const saved = await g(() => JSON.parse(localStorage.getItem('dept-budget-grid') || 'null'));
  console.log('保存された closedTreeRows', saved?.closedTreeRows?.length, '今', st1.length, '同じ?', JSON.stringify(saved?.closedTreeRows?.slice().sort()) === JSON.stringify(st1));
  console.log('保存された state の中身のキー', Object.keys(saved || {}));
  await page.reload();
  await page.waitForSelector('.ssg-body-row[data-pane="center"]');
  await page.waitForTimeout(600);
  const st2 = (await L.appState(page)).state.closedTreeRows.slice().sort();
  console.log('リロード後 同じ?', JSON.stringify(st1) === JSON.stringify(st2), st2.length);
  await L.check(page, 'リロード後');
  // 全部開く → リロード
  await page.getByTestId('expand-all').click();
  await page.waitForTimeout(500);
  const savedAll = await g(() => JSON.parse(localStorage.getItem('dept-budget-grid') || 'null'));
  console.log('全部開いた後の保存', savedAll?.closedTreeRows);
  await page.reload();
  await page.waitForSelector('.ssg-body-row[data-pane="center"]');
  await page.waitForTimeout(600);
  const st3 = (await L.appState(page)).state.closedTreeRows;
  console.log('全部開いてリロード後の閉じた数', st3.length, '(0 が期待。defaultOpenDepth=3 に戻らないこと)');
  // 全部閉じる → リロード
  await page.getByTestId('collapse-all').click();
  await page.waitForTimeout(500);
  await page.reload();
  await page.waitForSelector('.ssg-body-row[data-pane="center"]');
  await page.waitForTimeout(600);
  console.log('全部閉じてリロード後', (await L.appState(page)).state.closedTreeRows.length, await g(() => document.querySelectorAll('.ssg-body-row[data-pane="center"]').length));
  // 絞り込み中にリロード
  await page.getByTestId('expand-all').click();
  await page.waitForTimeout(300);
  await toggle('corp'); await toggle('corp');
  await g(() => window.__app.grid().applyState({ filters: { globalText: '企画' } }));
  await page.waitForTimeout(600);
  await toggle('sales');
  const duringSaved = await g(() => JSON.parse(localStorage.getItem('dept-budget-grid')).closedTreeRows.length);
  console.log('絞り込み中に営業本部を閉じた後の保存の閉じた数', duringSaved);
  await page.reload();
  await page.waitForSelector('.ssg-body-row[data-pane="center"]');
  await page.waitForTimeout(600);
  const rel = await L.appState(page);
  console.log('絞り込み中にリロード後: filter', rel.state.filters.globalText, '閉じた数', rel.state.closedTreeRows.length, '営業本部の aria-expanded', await g(() => document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="sales"]')?.getAttribute('aria-expanded')));
  await L.shot(page, '19-reload-filter.png');
  console.log(logs.join('\n'));
  await browser.close();
})();
