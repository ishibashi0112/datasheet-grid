const { open } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open(`http://localhost:5675/?presence=off`);
  await page.locator('input[placeholder*=グローバル]').fill('鍵当番');
  await page.waitForTimeout(800);
  const keys = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane=center]')].sort((a, b) => a.dataset.rowIndex - b.dataset.rowIndex).slice(0, 4).map((r) => r.dataset.rowKey));
  console.log('first rows under filter', keys);
  await page.locator(`.ssg-body-row[data-row-key="${keys[0]}"] [data-ssg-col-key="memo"]`).click();
  await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.type('x'); await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  console.log('after Enter active', await page.evaluate(() => document.querySelector('.ssg-body-cell[id$=active-cell]')?.closest('[data-row-key]')?.getAttribute('data-row-key')));
  await browser.close();
})();
