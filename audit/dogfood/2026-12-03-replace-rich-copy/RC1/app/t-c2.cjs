const h = require('./h.cjs');
(async () => {
  const { browser, page, logs } = await h.open();
  const log = (...a) => console.log(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '));
  await h.clickCell(page, 'SO-26-00001', 'customer');
  await h.openReplace(page, '(株)', '株式会社');
  // 2 番目の当たり = row2 customer, 3 番目 = row2 note
  await page.locator('input[aria-label="検索文字列"]').click();
  await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  log(await h.findState(page));
  const rects = await page.evaluate(() => { const c = document.querySelector('[data-row-key="SO-26-00002"] [data-ssg-col-key="note"]').getBoundingClientRect(); const b = document.querySelector('.ssg-find-bar').getBoundingClientRect(); return { cell: [c.left, c.top, c.right, c.bottom], bar: [b.left, b.top, b.right, b.bottom] }; });
  log('今の当たりのセルと検索バーの矩形:', rects);
  await page.screenshot({ path: h.SHOTS + 'c2-hidden-hit.png', clip: { x: 700, y: 100, width: 800, height: 260 } });
  // 選び直してからチェック(順番 3)
  await h.clickCell(page, 'SO-26-00011', 'customer');
  await h.clickCell(page, 'SO-26-00020', 'customer', { modifiers: ['Shift'] });
  await page.locator('.ssg-find-bar-check input').click();
  await page.waitForTimeout(400);
  log('選び直してチェック:', await h.findState(page), await page.locator('.ssg-find-bar-check input').isChecked());
  // 範囲の中で置換ボタンを何度か押して、範囲の最後で循環するか
  for (let i = 0; i < 12; i++) { await page.locator('.ssg-find-bar-text-btn', { hasText: /^置換$/ }).click({ timeout: 2000 }).catch(e => log('click fail', i)); await page.waitForTimeout(150); }
  log('範囲の中で置換を 12 回:', await h.findState(page));
  const r = await h.rows(page);
  log('row11-20 customer:', r.slice(10, 20).map(x => x.customer), 'row21:', r[20].customer, r[0].customer);
  log('logs:', logs);
  await browser.close();
})();
