const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const g = (fn, ...a) => page.evaluate(fn, ...a);
  const st = () => g(() => { const gr = window.__app.grid(); return { ac: gr.getActiveCell(), s1: gr.getState().closedTreeRows.includes('sales-d1-s1'), d1: gr.getState().closedTreeRows.includes('sales-d1') }; });
  await L.clickCell(page, 'sales-d1-s1', 'name', { x: 80 });
  console.log('第一課の名前のセル', JSON.stringify(await st()));
  await page.keyboard.press('Alt+Shift+ArrowDown');
  await page.waitForTimeout(400);
  console.log('Alt+Shift+↓', JSON.stringify(await st()));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(100);
  console.log('↓↓ (Bチーム)', JSON.stringify(await st()));
  await page.keyboard.press('Alt+Shift+ArrowUp');
  await page.waitForTimeout(400);
  console.log('末端で Alt+Shift+↑', JSON.stringify(await st()));
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Alt+Shift+ArrowUp');
  await page.waitForTimeout(400);
  console.log('第一課で Alt+Shift+↑', JSON.stringify(await st()));
  // 印のクリックでアクティブセルは?
  await L.clickCell(page, 'sales-d2', 'manager');
  await page.locator('.ssg-body-row[data-pane="center"][data-row-key="sales-d1"] .ssg-tree-toggle').click();
  await page.waitForTimeout(400);
  console.log('別の行の印を押した(第一営業部を閉じる)', JSON.stringify(await st()), 'focus', await g(() => document.activeElement.className));
  // 範囲選択中に閉じる: 第二営業部の 課 3 行を選んで、第二営業部を閉じる
  await L.clickCell(page, 'sales-d2-s2', 'budget');
  await page.keyboard.down('Shift'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.up('Shift');
  console.log('選択', JSON.stringify(await g(() => window.__app.grid().getSelection())));
  await g(() => window.__app.grid().setTreeRowOpen('sales-d2', false));
  await page.waitForTimeout(400);
  console.log('親を閉じた後の選択', JSON.stringify(await g(() => ({ sel: window.__app.grid().getSelection(), ac: window.__app.grid().getActiveCell(), v: window.__app.grid().getViewRowIndex('sales-d2') }))));
  await g(() => window.__app.grid().setTreeRowOpen('sales-d2', true));
  await page.waitForTimeout(400);
  console.log('開き直した後の選択', JSON.stringify(await g(() => ({ sel: window.__app.grid().getSelection(), ac: window.__app.grid().getActiveCell() }))));
  // 選択が親より上と下にまたがる(営業本部〜第二営業部の第二課)を閉じる
  await L.clickCell(page, 'sales-d1', 'manager');
  await page.keyboard.down('Shift'); for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown'); await page.keyboard.up('Shift');
  const s0 = await g(() => window.__app.grid().getSelection());
  await g(() => window.__app.grid().setTreeRowOpen('sales-d1', false));
  await page.waitForTimeout(400);
  console.log('またがる選択', JSON.stringify(s0), '→ 第一営業部を閉じた後', JSON.stringify(await g(() => window.__app.grid().getSelection())));
  await L.shot(page, '26-select-collapse.png');
  console.log(logs.join('\n'));
  await browser.close();
})();
