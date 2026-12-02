// 入力行での Ctrl+D / Ctrl+R / Ctrl+;(最小)
const { openMin, activeMin } = require('./min-lib.cjs');
(async () => {
  const { browser, page } = await openMin('n=5');
  const st = () => page.evaluate(() => ({ rows: window.__min.rows().length, newRow: document.querySelector('.ssg-body-row--new')?.getAttribute('data-ssg-new-row'), text: [...document.querySelectorAll('.ssg-body-row--new')].map((r) => r.innerText.replace(/\s+/g, ' ')).join(' / ') }));
  await page.evaluate(() => window.__min.grid().focusNewRow()); await page.waitForTimeout(200);
  console.log('active', JSON.stringify(await activeMin(page)));
  await page.keyboard.press('Control+d'); await page.waitForTimeout(300);
  console.log('Ctrl+D on empty new row (code):', JSON.stringify(await st()));
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Control+r'); await page.waitForTimeout(300);
  console.log('Ctrl+R on empty new row (name):', JSON.stringify(await st()));
  // 下書きにしてから Ctrl+D
  await page.keyboard.type('N'); await page.keyboard.press('Tab'); await page.waitForTimeout(100);
  await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab'); await page.waitForTimeout(100);
  console.log('draft, active', JSON.stringify(await activeMin(page)), JSON.stringify(await st()));
  await page.keyboard.press('Control+d'); await page.waitForTimeout(300);
  console.log('Ctrl+D on draft (code):', JSON.stringify(await st()));
  // 比較: 最後のデータの行で Ctrl+D
  const b = await page.locator('.ssg-body-row[data-row-key="r5"] [data-ssg-col-key="code"]').first().boundingBox();
  await page.mouse.click(b.x + 10, b.y + 10); await page.keyboard.press('Control+d'); await page.waitForTimeout(300);
  console.log('Ctrl+D on r5:', await page.evaluate(() => window.__min.rows()[4].code));
  await browser.close();
})();
