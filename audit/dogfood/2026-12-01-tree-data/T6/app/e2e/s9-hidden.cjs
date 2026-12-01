// 9. 閉じた親の下へ移す・閉じたときアクティブセル / 選択が親へ移る・親の木の列の編集
const { launch, checkTree, shot, cellBox } = require('./lib.cjs');
const follows = process.argv[2] === 'row' ? '&follows=row' : '';
(async () => {
  const { browser, page, logs } = await launch({ query: '?initial=off' + follows }); // depth 2
  const info = () =>
    page.evaluate(() => {
      const g = window.__grid;
      const ac = g.getActiveCell();
      const el = ac && document.querySelector(`.ssg-body-row[data-pane="center"][data-row-index="${ac.row}"]`);
      return { ac, acKey: el?.getAttribute('data-row-key'), sel: JSON.stringify(g.getSelection()), rowSel: g.getSelectedRowKeys() };
    });
  const p = await page.evaluate(() => {
    const rows = window.__rows;
    const top = document.querySelector('.ssg-body-row[data-pane="center"][data-row-index="2"]').getAttribute('data-row-key'); // 部長(閉じている)
    const D1 = rows.find((r) => r.id === top);
    const top2 = document.querySelector('.ssg-body-row[data-pane="center"][data-row-index="3"]').getAttribute('data-row-key');
    const D2 = rows.find((r) => r.id === top2);
    const S1 = rows.find((r) => r.managerId === D1.id);
    return { D1, D2, S1 };
  });
  // D1 を開き、課長 S1 を行選択して、S1 の上司のセル → D2(閉じている)の社員番号
  await page.locator(`.ssg-body-row[data-row-key="${p.D1.id}"] .ssg-tree-toggle`).click();
  await page.waitForTimeout(300);
  await page.locator(`.ssg-body-row[data-pane="left"][data-row-key="${p.S1.id}"] .ssg-row-header-cell`).click();
  const b = await cellBox(page, p.S1.id, 'managerId');
  await page.mouse.click(b.x + 30, b.y + b.height / 2);
  console.log('移す前:', JSON.stringify(await info()));
  await page.keyboard.type(p.D2.employeeNo);
  await page.waitForTimeout(400);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  console.log('閉じた D2 の下へ移した後:', JSON.stringify(await info()), 'S1 view', await page.evaluate((k) => window.__grid.getViewRowIndex(k), p.S1.id), 'D2 閉じたまま?', await page.evaluate((k) => (window.__grid.getState().closedTreeRows ?? []).includes(k), p.D2.id));
  await checkTree(page, '閉じた親の下へ移した');
  await shot(page, `s9-into-closed${follows}`);
  // 元に戻す
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  console.log('元に戻した:', JSON.stringify(await info()), 'S1 view', await page.evaluate((k) => window.__grid.getViewRowIndex(k), p.S1.id));
  await checkTree(page, '元に戻す');

  // 閉じたときにアクティブセルと選択が親へ移る(範囲が親と子と外にまたがる)
  await page.evaluate((k) => window.__grid.setTreeRowOpen(k, true), p.S1.id);
  await page.waitForTimeout(300);
  const kid = await page.evaluate((k) => window.__rows.find((r) => r.managerId === k).id, p.S1.id);
  const kb = await cellBox(page, kid, 'title');
  await page.mouse.click(kb.x + 30, kb.y + kb.height / 2);
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowRight');
  console.log('閉じる前:', JSON.stringify(await info()), 'kid view', await page.evaluate((k) => window.__grid.getViewRowIndex(k), kid), 'S1 view', await page.evaluate((k) => window.__grid.getViewRowIndex(k), p.S1.id));
  await page.evaluate((k) => window.__grid.setTreeRowOpen(k, false), p.S1.id);
  await page.waitForTimeout(400);
  console.log('S1 を閉じた後:', JSON.stringify(await info()));
  await shot(page, `s9-close-with-selection${follows}`);
  // 範囲を親の外までまたがって選び、親を閉じる
  await page.evaluate((k) => window.__grid.setTreeRowOpen(k, true), p.S1.id);
  await page.waitForTimeout(300);
  const sb = await cellBox(page, p.S1.id, 'title');
  await page.mouse.click(sb.x + 30, sb.y + sb.height / 2);
  for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowUp');
  console.log('S1 から上へ 4 行の範囲:', JSON.stringify(await info()));
  await page.evaluate((k) => window.__grid.setTreeRowOpen(k, false), p.D1.id);
  await page.waitForTimeout(400);
  console.log('D1 を閉じた後:', JSON.stringify(await info()), 'D1 view', await page.evaluate((k) => window.__grid.getViewRowIndex(k), p.D1.id));
  await shot(page, `s9-close-range${follows}`);
  // 親の木の列を編集(印の右から入力欄)
  await page.evaluate((k) => window.__grid.setTreeRowOpen(k, true), p.D1.id);
  await page.waitForTimeout(300);
  const nb = await cellBox(page, p.D1.id, 'name');
  await page.mouse.dblclick(nb.x + nb.width - 30, nb.y + nb.height / 2);
  await page.waitForTimeout(300);
  const ed = await page.evaluate(() => document.querySelector('.ssg-cell-editor-input')?.getBoundingClientRect().toJSON());
  const tg = await page.locator(`.ssg-body-row[data-row-key="${p.D1.id}"] .ssg-tree-toggle`).boundingBox().catch(() => null);
  console.log('親の木の列のエディタ:', JSON.stringify(ed), '印', JSON.stringify(tg), 'セル', JSON.stringify(nb));
  await shot(page, `s9-edit-parent${follows}`);
  await page.keyboard.press('Escape');
  console.log('--- console');
  console.log(logs.join('\n'));
  await browser.close();
})();