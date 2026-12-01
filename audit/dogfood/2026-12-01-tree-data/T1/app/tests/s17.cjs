const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const g = (fn, ...a) => page.evaluate(fn, ...a);
  const rowOf = (id) => g((id) => window.__app.rows().find((r) => r.id === id), id);
  // 3. コピー(親と子にまたがる)
  await page.locator('.ssg-body-row[data-pane="center"][data-row-key="sales-d1-s1"] .ssg-tree-toggle').click();
  await page.waitForTimeout(400);
  await L.clickCell(page, 'sales-d1-s1', 'name', { x: 80 });
  await page.keyboard.down('Shift'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.up('Shift');
  await page.keyboard.press('Control+C');
  await page.waitForTimeout(300);
  console.log('3 コピー', JSON.stringify(await g(() => navigator.clipboard.readText())));
  await page.keyboard.press('Escape');
  // 2. 検索で集計のセルに当たるか
  await page.keyboard.press('Control+F');
  await page.waitForTimeout(200);
  await page.keyboard.insertText('730,900,000');
  await page.waitForTimeout(600);
  console.log('2 集計の文字で検索', await g(() => document.querySelector('.ssg-find-bar')?.innerText.replace(/\s+/g, ' ')));
  await page.keyboard.press('Escape');
  // 5. 印のツールチップ
  const tb = await page.locator('.ssg-body-row[data-pane="center"][data-row-key="sales-d1-s2"] .ssg-tree-toggle').boundingBox();
  await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2);
  await page.waitForTimeout(1000);
  console.log('5 印のツールチップ', await g(() => [...document.querySelectorAll('.ssg-tooltip, [role="tooltip"]')].map((e) => e.textContent)));
  await L.shot(page, '28-toggle-tooltip.png');
  // 10. 編集中に印を押す / 全部閉じるを押す
  await L.clickCell(page, 'sales-d1-s1-t2', 'budget');
  await page.keyboard.type('777');
  await page.waitForTimeout(150);
  const tb1 = await page.locator('.ssg-body-row[data-pane="center"][data-row-key="sales-d1-s1"] .ssg-tree-toggle').boundingBox();
  await page.mouse.click(tb1.x + tb1.width / 2, tb1.y + tb1.height / 2);
  await page.waitForTimeout(500);
  console.log('10a 編集中に親の印を押した', JSON.stringify({ val: (await rowOf('sales-d1-s1-t2')).budget, closed: await g(() => window.__app.grid().getState().closedTreeRows.includes('sales-d1-s1')), editor: await g(() => !!document.querySelector('.ssg-cell-editor')), ac: await g(() => window.__app.grid().getActiveCell()) }));
  await L.shot(page, '29-edit-then-toggle.png');
  await g(() => window.__app.grid().setTreeRowOpen('sales-d1-s1', true));
  await page.waitForTimeout(300);
  await L.clickCell(page, 'sales-d1-s1-t3', 'budget');
  await page.keyboard.type('888');
  await page.waitForTimeout(150);
  await page.getByTestId('collapse-all').click();
  await page.waitForTimeout(500);
  console.log('10b 編集中に「全部閉じる」', JSON.stringify({ val: (await rowOf('sales-d1-s1-t3')).budget, editor: await g(() => !!document.querySelector('.ssg-cell-editor')), ac: await g(() => window.__app.grid().getActiveCell()), rows: await g(() => document.querySelectorAll('.ssg-body-row[data-pane="center"]').length) }));
  await L.shot(page, '30-edit-then-collapseall.png');
  // 10c 編集中に Alt+Shift+↑ (木の列でない)
  await page.getByTestId('expand-all').click();
  await page.waitForTimeout(300);
  await L.clickCell(page, 'sales-d1-s1-t4', 'name', { x: 120 });
  await page.keyboard.press('F2');
  await page.keyboard.type('X');
  await page.keyboard.press('Alt+Shift+ArrowUp');
  await page.waitForTimeout(300);
  console.log('10c 木の列の編集中に Alt+Shift+↑', JSON.stringify({ editor: await g(() => !!document.querySelector('.ssg-cell-editor')), val: await g(() => document.activeElement.value) }));
  await page.keyboard.press('Escape');
  console.log(logs.join('\n'));
  await browser.close();
})();
