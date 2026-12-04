// 最小再現: 範囲を選ぶ → Ctrl+H → 打つ → 「選んだ範囲だけ」
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('http://localhost:5663/min-next.html?mode=none');
  await page.waitForSelector('.ssg-root'); await page.waitForTimeout(400);
  const cells = page.locator('[data-ssg-col-key=maker][role=gridcell]');
  const a = await cells.nth(0).boundingBox(); const b = await cells.nth(2).boundingBox();
  await page.mouse.move(a.x + 10, a.y + 10); await page.mouse.down(); await page.mouse.move(b.x + 10, b.y + 10, { steps: 5 }); await page.mouse.up();
  const sel = () => page.evaluate(() => JSON.stringify(document.querySelector('.ssg-bar--bottom')?.textContent.match(/範囲 [A-Z0-9:]+/)?.[0]));
  console.log('1. 範囲を選んだ', await sel());
  await page.keyboard.press('Control+h');
  console.log('2. Ctrl+H', await sel());
  await page.keyboard.type('(株)'); await page.waitForTimeout(300);
  console.log('3. 打った', await sel(), await page.locator('.ssg-find-bar-count').textContent());
  await page.getByLabel('選んだ範囲だけ').check().catch(() => {});
  await page.waitForTimeout(200);
  console.log('4. チェック', 'checked=', await page.getByLabel('選んだ範囲だけ').isChecked(), '| 知らせ:', await page.locator('.ssg-find-bar-message').textContent(), '| 件数', await page.locator('.ssg-find-bar-count').textContent());
  await page.screenshot({ path: `${__dirname}/../shots/31-min-scope.png` });
  await browser.close();
})();
