const h = require('./h.cjs');
(async () => {
  const { browser, page, logs } = await h.open();
  const log = (...a) => console.log(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '));
  const before = await h.rows(page);
  await h.clickCell(page, 'SO-26-00002', 'customer');
  // 佐藤 → 鈴木(E001 佐藤 花子 → 鈴木 花子 は候補に無い)
  await h.openReplace(page, '佐藤', '鈴木');
  log('佐藤 → 鈴木:', await h.findState(page));
  await h.replaceAllBtn(page);
  const r1 = await h.rows(page);
  const d = h.diff(before, r1);
  log('  後:', await h.findState(page), '担当の差分:', d.filter(s => s.includes('.rep')).length, [...new Set(d.filter(s => s.includes('.rep')).map(s => s.split(': ')[1]))], '残る E001:', r1.filter(r => r.rep === 'E001').length);
  // 全部当たりが消える置換 → フォーカスの行方
  await h.openReplace(page, '有限会社', '(有)');
  await h.replaceAllBtn(page);
  log('有限会社 → (有) 後:', await h.findState(page), 'activeElement:', await page.evaluate(() => document.activeElement.tagName + '.' + document.activeElement.className));
  const n = (await h.rows(page)).filter(r => r.customer.includes('有限会社')).length;
  await page.keyboard.press('Control+z'); await page.waitForTimeout(400);
  log('  そのまま Ctrl+Z: 有限会社 の行', n, '→', (await h.rows(page)).filter(r => r.customer.includes('有限会社')).length);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  log('  そのまま Esc: 検索バー', await page.locator('.ssg-find-bar').count());
  // 1 件だけの置換を「置換」ボタンで
  await h.openReplace(page, '急ぎ', '至急');
  const cntq = (await h.findState(page)).count;
  log('急ぎ:', cntq);
  await h.replaceAllBtn(page);
  log('  後 activeElement:', await page.evaluate(() => document.activeElement.tagName + '.' + document.activeElement.className));
  log('logs:', logs);
  await browser.close();
})();
