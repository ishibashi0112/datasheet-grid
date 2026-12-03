const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open('http://localhost:5663/?rows=2000');
  const st = () => page.evaluate(() => ({ open: !!document.querySelector('.ssg-find-bar'), replaceRow: !!document.querySelector('.ssg-find-bar input[aria-label="置換後の文字"]'), expanded: document.querySelector('.ssg-find-bar-toggle')?.getAttribute('aria-expanded'), focus: document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.className }));
  await page.locator('[data-row-key="1"] [data-ssg-col-key="name"]').first().click();
  await page.keyboard.press('Control+f'); console.log('Ctrl+F', JSON.stringify(await st()));
  await page.keyboard.type('箱');
  await page.keyboard.press('Control+h'); console.log('Ctrl+H in search input', JSON.stringify(await st()));
  await page.keyboard.press('Control+f'); console.log('Ctrl+F in search input', JSON.stringify(await st()));
  await page.keyboard.press('Escape'); console.log('Esc', JSON.stringify(await st()));
  await page.keyboard.press('Control+h'); console.log('Ctrl+H from grid', JSON.stringify(await st()));
  await page.locator('.ssg-find-bar input[aria-label="置換後の文字"]').click();
  await page.keyboard.press('Control+h'); console.log('Ctrl+H in replace input', JSON.stringify(await st()));
  await page.locator('.ssg-bar--top input').click();
  await page.keyboard.press('Control+h'); console.log('Ctrl+H in global filter', JSON.stringify(await st()));
  await browser.close();
})();
