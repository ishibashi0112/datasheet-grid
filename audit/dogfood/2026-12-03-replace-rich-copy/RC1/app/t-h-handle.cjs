// ハンドル(ガイドの「社名を一括で直す」の書き方)・▸ の開閉・Ctrl+F / Ctrl+H・合計行
const h = require('./h.cjs');
(async () => {
  const { browser, page, logs } = await h.open();
  const log = (...a) => console.log(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '));
  const before = await h.rows(page);
  // H1: 検索バーを開く前にボタン(openFind → await replaceAll)
  await page.locator('[data-testid=fix-company]').click();
  await page.waitForTimeout(800);
  let r = await h.rows(page);
  log('H1 社名を一括で直す(初回):', await page.locator('[data-testid=message]').textContent().catch(() => null), '差分', h.diff(before, r).length, '残る (株)', r.filter(x => x.customer.includes('(株)')).length, await h.findState(page));
  // H2: 別の検索語で開いている状態からボタン
  await h.clickCell(page, 'SO-26-00001', 'item');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(400);
  await h.openReplace(page, '急ぎ', 'X');
  await page.locator('[data-testid=fix-company]').click();
  await page.waitForTimeout(800);
  r = await h.rows(page);
  log('H2 「急ぎ」で開いた状態からボタン:', await page.locator('[data-testid=message]').textContent().catch(() => null), '差分', h.diff(before, r).length, '急ぎ が変わった', r.filter(x => x.note === '株式会社').length, await h.findState(page));
  // H3: replaceNext を直接
  await h.clickCell(page, 'SO-26-00001', 'item');
  await page.keyboard.press('Escape');
  const res = await page.evaluate(async () => { const g = window.__rc1.grid(); g.openFind({ query: '有限会社', replace: true }); const a = g.replaceNext('(有)'); return a; });
  await page.waitForTimeout(300);
  log('H3 openFind 直後の replaceNext:', res, h.diff(before, await h.rows(page)).filter(s => s.includes('(有)')).length);
  // H4: ▸ の開閉と Ctrl+F / Ctrl+H
  await page.locator('input[aria-label="検索文字列"]').click();
  await page.keyboard.press('Control+f'); await page.waitForTimeout(200);
  log('H4 置換の段を開いたまま Ctrl+F:', await page.locator('input[aria-label="置換後の文字"]').count(), 'focus', (await h.findState(page)).focus);
  await page.locator('.ssg-find-bar-toggle').click(); await page.waitForTimeout(200);
  log('   ▸ を押す:', await page.locator('input[aria-label="置換後の文字"]').count(), await page.locator('.ssg-find-bar-toggle').getAttribute('aria-label'));
  await page.locator('.ssg-find-bar-toggle').click(); await page.waitForTimeout(200);
  log('   もう一度 ▸:', await page.locator('input[aria-label="置換後の文字"]').count(), 'focus', (await h.findState(page)).focus);
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  log('   Esc:', await page.locator('.ssg-find-bar').count(), 'activeElement', await page.evaluate(() => document.activeElement.className));
  // H5: グリッドの外(Mantine のボタン)にフォーカスで Ctrl+H
  await page.locator('[data-testid=fix-company]').focus();
  await page.keyboard.press('Control+h'); await page.waitForTimeout(200);
  log('H5 グリッドの外で Ctrl+H:', await page.locator('.ssg-find-bar').count());
  // H6: グローバルフィルターの欄で Ctrl+H
  await page.locator('input[placeholder="グローバルフィルター"]').click();
  await page.keyboard.press('Control+h'); await page.waitForTimeout(200);
  log('H6 グローバルフィルターの欄で Ctrl+H:', await page.locator('.ssg-find-bar').count());
  // H7: 合計行の文字は探さない
  await h.clickCell(page, 'SO-26-00001', 'item');
  await page.keyboard.press('Control+f'); await page.keyboard.type('2,000'); await page.waitForTimeout(400);
  log('H7 合計行の「2,000」:', await h.findState(page));
  await page.keyboard.press('Escape');
  // H8: セルを編集中に Ctrl+H
  await h.clickCell(page, 'SO-26-00003', 'item');
  await page.keyboard.press('F2'); await page.keyboard.press('Control+h'); await page.waitForTimeout(200);
  log('H8 編集中に Ctrl+H:', await page.locator('.ssg-find-bar').count(), 'editor', await page.locator('.ssg-cell-editor input').count());
  log('logs', logs);
  await browser.close();
})();
