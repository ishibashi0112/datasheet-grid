const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const g = (fn, ...a) => page.evaluate(fn, ...a);
  const rowOf = (id) => g((id) => window.__app.rows().find((r) => r.id === id), id);
  // A. 親の集計のセル(第一課の予算)
  await L.clickCell(page, 'sales-d1-s1', 'budget');
  const tip = await page.evaluate(() => {
    const c = document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="sales-d1-s1"] [data-ssg-col-key="budget"]');
    return { title: c.getAttribute('title'), desc: c.getAttribute('aria-description'), ro: c.getAttribute('aria-readonly'), cls: c.className, tip: c.querySelector('[data-ssg-tooltip]')?.getAttribute('data-ssg-tooltip') };
  });
  console.log('A 集計のセルの属性', tip);
  // ポインタを乗せたときのツールチップ
  const box = await L.cellBox(page, 'sales-d1-s1', 'budget');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(900);
  console.log('A ホバーのツールチップ', await page.evaluate(() => [...document.querySelectorAll('[role="tooltip"], .ssg-tooltip')].map((e) => e.textContent)));
  await L.shot(page, '04-agg-hover.png');
  await page.keyboard.press('F2');
  await page.waitForTimeout(200);
  console.log('A F2 後のエディタ', await page.evaluate(() => !!document.querySelector('.ssg-cell-editor, input.ssg-editor, [class*="editor"] input')));
  await page.keyboard.type('5');
  await page.waitForTimeout(200);
  console.log('A 打った後のエディタ', await page.evaluate(() => document.activeElement?.tagName + ' ' + document.activeElement?.className));
  await page.keyboard.press('Escape');
  await L.clickCell(page, 'sales-d1-s1', 'budget', { double: true });
  console.log('A ダブルクリック後のエディタ', await page.evaluate(() => document.activeElement?.tagName + ' ' + document.activeElement?.className));
  await page.keyboard.press('Escape');
  await page.keyboard.press('Delete');
  await page.waitForTimeout(200);
  console.log('A Delete 後の rows の値', (await rowOf('sales-d1-s1')).budget, await g(() => window.__app.grid().getChanges().cellCount));
  await L.shot(page, '05-agg-after-keys.png');

  // B. 親の自分の値の列(責任者)を直す
  await L.clickCell(page, 'sales-d1', 'manager');
  await page.keyboard.type('森 太郎');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('B 第一営業部の責任者', (await rowOf('sales-d1')).manager, await g(() => window.__app.grid().getChanges().cellCount));
  // 親の名前(木の列)を F2 で直す: 入力欄の位置
  await L.clickCell(page, 'sales-d1', 'name');
  await page.keyboard.press('F2');
  await page.waitForTimeout(250);
  const ed = await page.evaluate(() => {
    const a = document.activeElement;
    const c = document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="sales-d1"] [data-ssg-col-key="name"]');
    const v = c.querySelector('.ssg-cell-value');
    const t = c.querySelector('.ssg-tree-toggle');
    return { tag: a.tagName, value: a.value, edLeft: a.getBoundingClientRect().left, cellLeft: c.getBoundingClientRect().left, valueLeft: v?.getBoundingClientRect().left, toggleRight: t?.getBoundingClientRect().right };
  });
  console.log('B 木の列の入力欄', ed);
  await L.shot(page, '06-tree-editor.png');
  await page.keyboard.press('End');
  await page.keyboard.type('(東日本)');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('B 名前', (await rowOf('sales-d1')).name);
  await L.check(page, 'B の後');
  console.log(logs.join('\n'));
  await browser.close();
})();
