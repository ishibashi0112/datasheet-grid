// 並べ替え中に「選んだ範囲だけ」で 1 件ずつ置換 → 範囲が行に付いていくか
const h = require('./h.cjs');
(async () => {
  const { browser, page, logs } = await h.open();
  const log = (...a) => console.log(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '));
  await page.locator('[role=columnheader]', { hasText: '取引先' }).first().click({ modifiers: ['Shift'] }); await page.waitForTimeout(500);
  await page.evaluate(() => window.__rc1.grid().scrollToRow(305)); await page.waitForTimeout(500);
  const keyAt = (i) => page.evaluate((i) => document.querySelector(`.ssg-body-row[data-pane=center][data-row-index="${i}"]`)?.dataset.rowKey, i);
  const k311 = await keyAt(311), k315 = await keyAt(315), k316 = await keyAt(316);
  const selKeys = []; for (let i = 311; i <= 315; i++) selKeys.push(await keyAt(i));
  log('選ぶ行(view 311〜315):', selKeys, '316:', k316);
  const rb = await h.rows(page);
  log('その取引先:', selKeys.map(k => rb.find(r => r.id === k).customer), rb.find(r => r.id === k316).customer);
  await h.clickCell(page, k311, 'customer');
  await h.clickCell(page, k315, 'customer', { modifiers: ['Shift'] });
  await page.keyboard.press('Control+h');
  await page.locator('.ssg-find-bar-check input').click();
  await page.locator('input[aria-label="検索文字列"]').click(); await page.keyboard.type('(株)青葉');
  await page.locator('input[aria-label="置換後の文字"]').click(); await page.keyboard.type('株式会社青葉');
  await page.waitForTimeout(400);
  log('範囲の中の当たり:', await h.findState(page));
  await page.screenshot({ path: h.SHOTS + 'c3-before.png' });
  for (let i = 0; i < 5; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(300); log('  Enter', i + 1, await h.findState(page)); }
  await page.screenshot({ path: h.SHOTS + 'c3-after.png' });
  const r = await h.rows(page);
  const d = h.diff(rb, r);
  log('置換したセル:', d.map(s => s.slice(0, 11)), '選んでいない行:', d.map(s => s.slice(0, 11)).filter(k => !selKeys.includes(k)));
  log('logs', logs);
  await browser.close();
})();
