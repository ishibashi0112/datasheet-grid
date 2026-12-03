// 置換後の欄で Enter → Ctrl+Z(表を戻したつもり)→ Enter
const h = require('./h.cjs');
(async () => {
  const { browser, page, logs } = await h.open();
  const before = await h.rows(page);
  await h.clickCell(page, 'SO-26-00002', 'item');
  await page.keyboard.press('Control+h');
  await page.keyboard.insertText('(株)');
  await page.locator('input[aria-label="置換後の文字"]').click();
  await page.keyboard.insertText('株式会社'); // IME の確定と同じく 1 回の入力
  await page.waitForTimeout(400);
  await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  console.log('Ctrl+Z の後 置換後の欄:', JSON.stringify(await page.locator('input[aria-label="置換後の文字"]').inputValue()), '表の差分:', h.diff(before, await h.rows(page)));
  await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  console.log('もう一度 Enter:', h.diff(before, await h.rows(page)), await h.findState(page));
  await browser.close();
})();
