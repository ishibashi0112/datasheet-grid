const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const g = (fn, ...a) => page.evaluate(fn, ...a);
  const toggle = async (k) => { await page.locator(`.ssg-body-row[data-pane="center"][data-row-key="${k}"] .ssg-tree-toggle`).click(); await page.waitForTimeout(400); };
  // F. 閉じた中の未保存
  await toggle('sales-d1-s1');
  await L.clickCell(page, 'sales-d1-s1-t3', 'headcount');
  await page.keyboard.type('20');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await L.clickCell(page, 'sales-d1-s1-t3', 'name');
  await toggle('sales-d1-s1');
  const parentRow = await g(() => {
    const rows = [...document.querySelectorAll('.ssg-body-row[data-row-key="sales-d1-s1"]')];
    return rows.map((r) => ({ pane: r.dataset.pane, cls: r.className, hdr: r.querySelector('.ssg-row-header-cell')?.className, desc: r.querySelector('.ssg-row-header-cell')?.getAttribute('aria-description'), unsavedCells: r.querySelectorAll('.ssg-body-cell--unsaved').length }));
  });
  console.log('F 閉じた親の行', JSON.stringify(parentRow));
  console.log('F 閉じた後のアクティブセル', JSON.stringify(await g(() => { const gr = window.__app.grid(); return { ac: gr.getActiveCell(), viewOfParent: gr.getViewRowIndex('sales-d1-s1'), sel: gr.getSelection() }; })));
  await L.shot(page, '11-closed-unsaved.png');
  // 右クリック(閉じた親の人数のセル)
  const box = await L.cellBox(page, 'sales-d1-s1', 'headcount');
  await page.mouse.click(box.x + 20, box.y + 10, { button: 'right' });
  await page.waitForTimeout(400);
  console.log('F 親の右クリックのメニュー', await g(() => [...document.querySelectorAll('[role="menuitem"]')].map((e) => e.textContent)));
  await page.keyboard.press('Escape');
  // 行番号の右クリック
  const hb = await page.locator('.ssg-body-row[data-pane="left"][data-row-key="sales-d1-s1"] .ssg-row-header-cell').boundingBox();
  await page.mouse.click(hb.x + 10, hb.y + 10, { button: 'right' });
  await page.waitForTimeout(400);
  console.log('F 親の行番号の右クリックのメニュー', await g(() => [...document.querySelectorAll('[role="menuitem"]')].map((e) => e.textContent)));
  await page.keyboard.press('Escape');
  // 保存(失敗)→ 保存(成功)を閉じたまま
  await page.getByTestId('fail-switch').click({ force: true });
  await page.getByTestId('save').click();
  await page.waitForTimeout(1200);
  console.log('F 失敗後', await page.getByTestId('message').innerText(), await g(() => window.__app.grid().getChanges().cellCount));
  await page.getByTestId('fail-switch').click({ force: true });
  await page.getByTestId('save').click();
  await page.waitForTimeout(1200);
  console.log('F 成功後', await page.getByTestId('message').innerText(), await g(() => window.__app.grid().getChanges().cellCount));
  await L.check(page, 'F の後');
  console.log(logs.join('\n'));
  await browser.close();
})();
