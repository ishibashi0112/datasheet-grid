// 5b. 絞り込みの間の開閉は控え(getState は絞り込む前のまま)・通知・全選択 1 回
const { launch, checkTree, shot } = require('./lib.cjs');
const Q = '開発第二部一課';
(async () => {
  const { browser, page, logs } = await launch({ query: '?initial=off&depth=all' });
  const hdr = page.locator('.ssg-header-row .ssg-row-checkbox, .ssg-row-checkbox[aria-label*="すべて"]').first();
  await hdr.click();
  await page.waitForTimeout(200);
  console.log('絞り込み無し・全部開いた状態の全選択 1 回:', await page.evaluate(() => [window.__grid.getSelectedRowCount(), window.__grid.getRowSelection().type]));
  await page.getByRole('button', { name: '全部閉じる' }).click();
  await page.waitForTimeout(300);
  console.log('全部閉じた後も選択数:', await page.evaluate(() => window.__grid.getSelectedRowCount()));
  await hdr.click();
  await page.waitForTimeout(200);
  console.log('もう 1 回押す:', await page.evaluate(() => window.__grid.getSelectedRowCount()));
  await page.getByRole('button', { name: '全部開く' }).click();
  await page.waitForTimeout(300);
  const st0 = await page.evaluate(() => [window.__openLog.length, window.__stateLog.length]);
  await page.getByPlaceholder('グローバルフィルター').click();
  await page.keyboard.type(Q);
  await page.waitForTimeout(800);
  const sec = await page.evaluate((Q) => window.__rows.find((r) => r.department === Q && r.title === '係長').id, Q);
  const st1 = await page.evaluate(() => [window.__openLog.length, window.__stateLog.length]);
  await page.locator(`.ssg-body-row[data-row-key="${sec}"] .ssg-tree-toggle`).click();
  await page.waitForTimeout(300);
  const st2 = await page.evaluate(() => [window.__openLog.length, window.__stateLog.length, window.__openLog.slice(-1)]);
  console.log('絞り込み中に開いていた係長を閉じた: getState に入る?', await page.evaluate((k) => (window.__grid.getState().closedTreeRows ?? []).includes(k), sec));
  console.log('  通知 [openChange, stateChange] 絞る前', JSON.stringify(st0), '絞った後', JSON.stringify(st1), '閉じた後', JSON.stringify(st2));
  // 絞り込み中に全部閉じる → 外す
  await page.getByRole('button', { name: '全部閉じる' }).click();
  await page.waitForTimeout(300);
  console.log('絞り込み中に全部閉じる: 見える行', await page.evaluate(() => document.querySelector('[role="treegrid"]').getAttribute('aria-rowcount')), 'getState の閉じた数', await page.evaluate(() => (window.__grid.getState().closedTreeRows ?? []).length));
  await page.getByPlaceholder('グローバルフィルター').fill('');
  await page.waitForTimeout(800);
  await checkTree(page, '外した後(全部開いた状態へ戻る?)');
  console.log('  係長は開いている?', await page.evaluate((k) => !(window.__grid.getState().closedTreeRows ?? []).includes(k), sec), '閉じた数', await page.evaluate(() => (window.__grid.getState().closedTreeRows ?? []).length));
  // もう一度絞り込む: 前回の絞り込み中の開閉は残っている?
  await page.getByPlaceholder('グローバルフィルター').click();
  await page.keyboard.type(Q);
  await page.waitForTimeout(800);
  console.log('もう一度同じ文字で絞る: 見える行', await page.evaluate(() => document.querySelector('[role="treegrid"]').getAttribute('aria-rowcount')));
  // 絞り込み中に expandAll
  await page.getByRole('button', { name: '全部閉じる' }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: '全部開く' }).click();
  await page.waitForTimeout(300);
  console.log('絞り込み中に 全部閉じる→全部開く: 見える行', await page.evaluate(() => document.querySelector('[role="treegrid"]').getAttribute('aria-rowcount')));
  // 絞り込み中の revealRow で当たっていない子(絞り込みで外れた行)
  const out = await page.evaluate(() => window.__rows.find((r) => r.department === '開発第二部二課').id);
  await page.evaluate((k) => window.__grid.revealRow(k), out);
  await page.waitForTimeout(300);
  console.log('絞り込みで外れた行の revealRow: view', await page.evaluate((k) => window.__grid.getViewRowIndex(k), out));
  // 絞り込み中に上司を変えて、当たった行を当たっていない親の下へ
  await shot(page, 's5b-filter');
  console.log('--- console');
  console.log(logs.join('\n'));
  await browser.close();
})();
