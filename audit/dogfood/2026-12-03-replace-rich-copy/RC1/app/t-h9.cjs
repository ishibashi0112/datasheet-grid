const h = require('./h.cjs');
(async () => {
  const { browser, page } = await h.open();
  await page.evaluate(() => { window.__kd = []; window.addEventListener('keydown', (e) => { if (e.key === 'h' && e.ctrlKey) window.__kd.push((document.activeElement.getAttribute('aria-label') || document.activeElement.className) + ' prevented=' + e.defaultPrevented); }); });
  await h.clickCell(page, 'SO-26-00002', 'item');
  await page.keyboard.press('Control+f');
  await page.keyboard.type('急ぎ');
  await page.keyboard.press('Control+h'); await page.waitForTimeout(200);
  console.log('検索の欄で Ctrl+H → 置換の段:', await page.locator('input[aria-label="置換後の文字"]').count());
  await page.locator('input[aria-label="置換後の文字"]').click();
  await page.keyboard.press('Control+h'); await page.waitForTimeout(200);
  await page.locator('.ssg-find-bar-check input').focus();
  await page.keyboard.press('Control+h'); await page.waitForTimeout(200);
  await page.locator('.ssg-find-bar-text-btn', { hasText: 'すべて置換' }).focus();
  await page.keyboard.press('Control+h'); await page.waitForTimeout(200);
  console.log(await page.evaluate(() => window.__kd));
  await browser.close();
})();
