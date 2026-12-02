const { launch } = require('./lib.cjs');
const rc = (page) => page.evaluate(() => Number(document.querySelector('[role="treegrid"]').getAttribute('aria-rowcount')) - 1);
(async () => {
  const { browser, page } = await launch({ query: '?initial=off&depth=all' });
  const g = page.getByPlaceholder('グローバルフィルター');
  const ceo = await page.evaluate(() => window.__rows.find((r) => r.title === '社長').id);
  await g.click(); await page.keyboard.type('開発第二部一課'); await page.waitForTimeout(800);
  await page.locator(`.ssg-body-row[data-row-key="${ceo}"] .ssg-tree-toggle`).click(); await page.waitForTimeout(300);
  console.log('閉じた: 見える', await rc(page));
  // 1 文字消して(別の絞り込みにして)から戻す
  await page.keyboard.press('Backspace'); await page.waitForTimeout(800);
  console.log('1 文字消す(開発第二部一): 見える', await rc(page));
  await page.keyboard.type('課'); await page.waitForTimeout(800);
  console.log('戻す(開発第二部一課): 見える', await rc(page));
  // 外して、ゆっくり打ち直す
  await g.fill(''); await page.waitForTimeout(800);
  await page.locator(`.ssg-body-row[data-row-key="${ceo}"]`).count();
  await g.click(); await page.keyboard.type('開発第二部一課', { delay: 400 }); await page.waitForTimeout(800);
  console.log('外してゆっくり打ち直す: 見える', await rc(page));
  await g.fill(''); await page.waitForTimeout(800);
  // 列フィルターでも: ハンドルの applyState で同じ条件
  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '開発第二部一課' } })); await page.waitForTimeout(800);
  console.log('applyState で同じ文字: 見える', await rc(page));
  await browser.close();
})();
