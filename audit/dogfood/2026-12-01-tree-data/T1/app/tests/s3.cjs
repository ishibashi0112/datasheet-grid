const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ dsf: 2 });
  await page.locator('.ssg-body-row[data-pane="center"][data-row-key="sales-d1-s1"] .ssg-tree-toggle').click();
  await page.waitForTimeout(400);
  const cls = () => page.evaluate(() => document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="sales-d1-s1"] [data-ssg-col-key="budget"]').className);
  console.log('ホバー前', await cls());
  const box = await L.cellBox(page, 'sales-d1-s1', 'budget');
  await page.mouse.move(box.x + 10, box.y + 10);
  await page.waitForTimeout(300);
  console.log('ホバー中', await cls());
  await page.mouse.move(5, 5);
  // 各深さでの入力欄の位置
  for (const key of ['corp', 'sales', 'sales-d1-s1', 'sales-d1-s1-t1', 'sales-d2-s3']) {
    await L.clickCell(page, key, 'name');
    await page.keyboard.press('F2');
    await page.waitForTimeout(250);
    const ed = await page.evaluate((key) => {
      const a = document.activeElement;
      const c = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${key}"] [data-ssg-col-key="name"]`);
      const v = c.querySelector('.ssg-cell-value');
      const t = c.querySelector('.ssg-tree-toggle, .ssg-tree-spacer');
      const tb = t.getBoundingClientRect();
      const cs = getComputedStyle(a);
      return { key, tag: a.tagName, edLeft: a.getBoundingClientRect().left, padL: cs.paddingLeft, toggleL: tb.left, toggleR: tb.right, valueLeft: v?.getBoundingClientRect().left };
    }, key);
    console.log(JSON.stringify(ed));
    if (key === 'sales-d1-s1-t1') await L.shot(page, '07-leaf-editor.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
  }
  console.log(logs.join('\n'));
  await browser.close();
})();
