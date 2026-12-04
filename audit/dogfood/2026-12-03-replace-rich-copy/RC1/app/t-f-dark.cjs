// ダークで検索バー・置換の段・選んだ範囲だけ・印を見る
const h = require('./h.cjs');
(async () => {
  const { browser, page, logs } = await h.open({ dsf: 2 });
  await page.getByText('ダーク', { exact: true }).click(); await page.waitForTimeout(500);
  await h.clickCell(page, 'SO-26-00001', 'customer');
  await h.clickCell(page, 'SO-26-00008', 'item', { modifiers: ['Shift'] });
  await page.keyboard.press('Control+h');
  await page.locator('.ssg-find-bar-check input').click();
  await page.locator('input[aria-label="検索文字列"]').click();
  await page.keyboard.type('(株)');
  await page.locator('input[aria-label="置換後の文字"]').click();
  await page.keyboard.type('株式会社');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  await page.screenshot({ path: h.SHOTS + 'f-dark.png', clip: { x: 0, y: 60, width: 1500, height: 420 } });
  // 固定列の下に置換の段 / スクロールしたとき
  await page.mouse.move(700, 500); await page.mouse.wheel(600, 0); await page.waitForTimeout(400);
  await page.screenshot({ path: h.SHOTS + 'f-dark-hscroll.png', clip: { x: 0, y: 60, width: 1500, height: 420 } });
  console.log(await h.findState(page), logs);
  await browser.close();
})();
