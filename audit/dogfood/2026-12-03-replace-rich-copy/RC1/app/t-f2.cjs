const h = require('./h.cjs');
(async () => {
  const { browser, page } = await h.open({ dsf: 2 });
  await h.clickCell(page, 'SO-26-00002', 'item');
  await h.openReplace(page, '佐藤', '鈴木');
  await h.replaceAllBtn(page);
  const b = await page.locator('.ssg-find-bar').boundingBox();
  await page.screenshot({ path: h.SHOTS + 'f2-msg.png', clip: { x: b.x - 10, y: b.y - 10, width: b.width + 20, height: b.height + 20 } });
  // 読み取り専用の当たりのとき
  await h.openReplace(page, 'SO-26-0001', 'X');
  await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  const b2 = await page.locator('.ssg-find-bar').boundingBox();
  await page.screenshot({ path: h.SHOTS + 'f2-skip1.png', clip: { x: b2.x - 10, y: b2.y - 10, width: b2.width + 20, height: b2.height + 20 } });
  await browser.close();
})();
